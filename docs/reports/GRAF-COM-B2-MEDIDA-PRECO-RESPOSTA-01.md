# Medida e preço no Comercial — resposta de leitura de código

**Método:** leitura do código na branch `backup/comercial-2026-11-30` (`e83279f`), sem execução de
migrations, sem suíte, sem alteração de código. Todas as referências são `arquivo:linha`.
**Data:** 01/12/2026.

---

## A) Uma medida diferente exige nova configuração comercial ou é definida no orçamento?

**Resposta: exige nova configuração.** O orçamento **não** possui campo de medida: cada linha de
orçamento aponta para **uma** `quote_item_configurations` (FK obrigatória) e a medida só existe na
configuração.

### A.1 Onde a medida é declarada e gravada

| Fato | Referência |
| --- | --- |
| Colunas declaradas na configuração (`width_m`, `height_m`, `decimal(10,4)`) | `backend/database/migrations-core/2026_11_05_120000_create_quote_item_configurations_table.php:50-51` |
| Mesmos campos no model (`$fillable` + cast `decimal:4`) | `backend/app/Modules/Commercial/Models/QuoteItemConfiguration.php:53-54`, `:76-77` |
| Entrada HTTP da configuração aceita a medida | `backend/app/Modules/Commercial/Requests/StoreQuoteItemConfigurationRequest.php:82` (mensagens `:106-107`) |
| Gravação na criação / na edição | `backend/app/Modules/Commercial/Services/ItemConfigurationService.php:158`, `:291-292`, `:849` |
| `area_m2` é **derivada**, nunca persistida | `backend/app/Modules/Commercial/Support/Cost/QuoteItemMeasureResolver.php:48-55` (via `QuoteItemConfigurationPresenter::areaM2()` `:280`) |

### A.2 Como a medida é lida pelo motor de custo

- `QuoteItemMeasureResolver::measure()` — `QuoteItemMeasureResolver.php:65` — responde uma medida por
  `measure_field`; campo desconhecido devolve `null`.
- `requireArea()` — `QuoteItemMeasureResolver.php:86-99` — sem largura ou altura a resposta é
  `422 configuration.measure_missing` (não se assume medida padrão).
- Vocabulário fechado: `width_m`, `height_m`, `area_m2` — `backend/app/Modules/Commercial/Support/CostRuleVocabulary.php:179-193`.
- As medidas entram na composição por `backend/app/Modules/Commercial/Services/CompositionAssembler.php:151`
  e ficam **congeladas** no snapshot de custo (`measures` JSON —
  `backend/database/migrations-core/2026_11_05_120400_create_quote_item_cost_snapshots_table.php:61`).

### A.3 O que o orçamento aceita (não há medida aqui)

- As **quatro** chaves aceitas no item de orçamento são `quote_item_configuration_id`,
  `catalog_item_id`, `quantity` e `pricing_policy_version_id` —
  `backend/app/Modules/Commercial/Requests/StoreQuoteItemRequest.php:42-48`, com
  `quote_item_configuration_id` **obrigatório** (`:82`).
- `quote_items` guarda as FKs da configuração, do snapshot de custo e do snapshot de preço, e
  **nenhuma** coluna de largura/altura/área —
  `backend/database/migrations-core/2026_11_25_120000_create_commercial_quotes_tables.php:78-109`
  (FKs em `:89-97`).
- Portão único do insumo (inclusão de item **e** prévia): `QuoteItemSourceGate::resolve()`
  `backend/app/Modules/Commercial/Support/Quote/QuoteItemSourceGate.php:51-62` (404 de configuração
  inexistente/de outro tenant, 422 de arquivada, 422 de item divergente do pinado), chamado em
  `backend/app/Modules/Commercial/Services/QuoteService.php:245-249`; o custo e o preço são
  congelados a partir dela (`:251-265`) e a linha é gravada em `:267-276`.

### A.4 Caminho de reuso quando a medida muda

- Configuração já usada por orçamento é imutável por desenho:
  `ItemConfigurationService::assertNotLocked()` — `ItemConfigurationService.php:975-979` — responde
  `409 configuration.locked` (`backend/app/Modules/Commercial/Support/ItemCostCodes.php:73`, `:149`,
  `:176`); é chamado em `:284` (update) e `:357` (archive).
- O reuso previsto é a **cópia** `POST /api/v1/commercial/configurations/{id}/copy`
  (`backend/app/Modules/Commercial/Routes/api.php:150` → `ItemConfigurationService::copy()` `:421-441`),
  que preserva as medidas da origem e **revalida** item/versão/escolhas no estado atual.

### A.5 Observações factuais (sem recomendação)

1. A flag `linked_to_quote_item` — que sustenta o bloqueio acima — **nunca é gravada como `true` pelo
   código de produção**: só aparece como `false` em `ItemConfigurationService.php:160` e `:441`, e como
   `true` apenas em testes (`backend/tests/Feature/ItemConfigurationServiceTest.php:793`,
   `backend/tests/Feature/ItemConfigurationHttpTest.php:591`, ambos por `forceFill`). Hoje, portanto,
   nada bloqueia a edição de uma configuração já usada.
2. `quote_items` não tem índice único sobre `quote_item_configuration_id` (só os índices
   `(company_id, quote_id)` e `(company_id, catalog_item_id)` —
   `2026_11_25_120000_create_commercial_quotes_tables.php:107-108`): a mesma configuração pode ser
   reutilizada em várias linhas e vários orçamentos.
3. Duas medidas diferentes para o mesmo item implicam duas configurações e, portanto, duas linhas de
   orçamento — não existe "medida da linha".

---

## B) O catálogo e as configurações guardam unidade e preço de venda?

**Resposta: não.** O catálogo guarda a **unidade de venda** (enum), não preço; a configuração guarda
medidas e escolhas, não preço. Preço existe apenas em snapshots e na política de precificação.

### B.1 `catalog_items` — colunas reais

`backend/database/migrations-core/2026_10_20_140100_create_catalog_items_table.php:27-48`:
`id`, `company_id`, `catalog_category_id`, `code`, `name`, `description`, `modality`
(`standardized|customizable`, `:35`), `unit` (`unit|thousand|square_meter|linear_meter|service`,
`:36`), `status`, `notes`, `created_by`, `updated_by`, `timestamps`, `softDeletes`
(`:41-42`), mais `unique(company_id, code)` e quatro índices (`:44-48`).
**Não há** `price`, `unit_price`, `sale_price`, `cost` ou equivalente.
O `unit` de `:36` é a **unidade de venda** (base da conversão comercial), não um valor.

### B.2 Demais tabelas de catálogo

- `catalog_categories` (`2026_10_20_140000`), `catalog_item_attributes` (`2026_10_20_140200` +
  `2026_10_20_150000`) e `catalog_attribute_options` (`2026_10_20_140300`): busca por `price` em
  `backend/database/migrations-core/*catalog*.php` → **0 ocorrências** de `price` em qualquer linha
  (as 3 linhas com "valor" são comentários do `value_type` em `2026_10_20_150000:9,14,15`); não há
  `ALTER` posterior sobre `catalog_items` em `migrations-core`. As opções têm `value` (`:25`) e
  `position` (`:26`).
- `quote_item_configurations` (`2026_11_05_120000:38-69`): `company_id`, `catalog_item_id`,
  `technical_sheet_version_id`, `status`, `width_m`, `height_m`, `linked_to_quote_item`,
  `archived_at`, autoria e timestamps — **sem** preço ou custo.
- `quote_item_configuration_choices` (`2026_11_05_120100:36-66`): `catalog_item_attribute_id`,
  `catalog_attribute_option_id`, `value_text`/`value_number`/`value_boolean` — **sem** preço.

### B.3 Onde o preço realmente mora

| Tabela | Colunas de preço | Referência |
| --- | --- | --- |
| `quote_item_price_snapshots` | `markup_percent` `decimal(9,4)`, `markup_source`, `total_price` `decimal(12,2)`, `unit_price` `decimal(16,6)`, `commercial_unit_price` `decimal(16,6)` **nullable**, `policy_hash`, `price_hash`, `calculated_at`, `supersedes_id` | `backend/database/migrations-core/2026_11_11_120300_create_quote_item_price_snapshots_table.php:57-62` |
| `pricing_policy_item_markups` | `markup_percent` `decimal(9,4)` por `catalog_item_id` | `backend/database/migrations-core/2026_11_11_120200_create_pricing_policy_item_markups_table.php:44-47` |
| `quotes` | `currency` `char(3)` (default `BRL`), `subtotal` e `total` `decimal(14,2)` | `backend/database/migrations-core/2026_11_25_120000_create_commercial_quotes_tables.php:62-64` |
| `quote_items` | nenhuma coluna monetária — só as FKs para configuração, snapshot de custo e snapshot de preço | `2026_11_25_120000_create_commercial_quotes_tables.php:89-97` |

- `unit_price` = preço por **unidade base**; `commercial_unit_price` = preço por **unidade comercial**
  (ex.: milheiro) — `backend/app/Modules/Commercial/Models/QuoteItemPriceSnapshot.php:21-24`,
  expostos por `backend/app/Modules/Commercial/Presenters/QuotePresenter.php:143-145`.
- Preço **não** é entrada de cliente: `StoreQuoteItemRequest.php:54-70` (lista fechada de rejeições)
  recusa `unit_price`, `commercial_unit_price`, `total_price`, `markup_percent` e `markup_source`
  (`:59-63`); a rota de cálculo segue a mesma regra —
  `backend/app/Modules/Commercial/Requests/CalculateItemPriceRequest.php:19`.
- A escrita do preço é o congelamento a partir do snapshot de custo + versão da política:
  `QuoteService.php:259-265` (`priceSnapshots->freeze(...)`).

