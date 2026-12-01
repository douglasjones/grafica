# GRAF-COM-03-A — Levantamento do módulo comercial (Orçamentos) do GPROS Gráfica

**Revisão:** R0 (levantamento inicial) · **Data:** 30-nov-2026 · **Natureza:** exclusivamente leitura
**Objeto:** o que existe hoje no produto para *vender*: catálogo, configuração comercial, regras de custo,
política de preço e orçamento — rotas, endpoints, tabelas, serviços, fluxo, pré-requisitos, aderência aos
tipos de linha, atritos, partes reutilizáveis, estado do repositório e documentos de projeto.

---

## §0 Controle do documento

| Item | Valor |
| --- | --- |
| Escopo | Módulo `backend/app/Modules/Commercial` + telas `frontend/app/(main)/{catalogo,configuracoes-comerciais,orcamentos}` + migrations `migrations-core` do comercial |
| Método | `codegraph_explore` (descoberta) → leitura direta dos arquivos citados → `grep`/`wc` de contagem. **Nenhum** teste, build, migration ou consulta ao banco foi executado |
| Conferência numérica | Rodada de fechamento (30-nov-2026): reconferidos por comando — módulo **95 arquivos / 17.375 linhas**, com **13.498** em Services+Support+Controllers+Models (6.892+3.447+1.514+1.645) e 9/14/18/28/8 por camada; **47** rotas em `Routes/api.php` (6+7+7+9+2+4+5+7 verbos, com os 8 `grep -c 'Route::'` = 55 incluindo os `Route::prefix`); 15 tabelas em 14 migrations + 9 de provisionamento (`ls` em `migrations-core`); `docs/reports` com **114** entradas `GRAF-COM*`, **115** arquivos com `GRAF-COM` no nome e **862** arquivos em **64** diretórios de evidência; git `main` em `f36cbb8` com **48** `M` + **340** `??` = **388**. Citações de linha corrigidas nesta rodada: §§1.1–1.3, 3.8, 4.1, 4.3, 5.1, 6, 7, 8.1, 8.2, 9.1, 9.3, 11 e 13.2 |
| Ferramentas CodeGraph usadas | `codegraph_explore` nas consultas `QuoteService QuoteController QuoteItemCostSnapshotService CompositionAssembler`, `PricingService PricingMechanism PricingHasher`, `ItemConfigurationService ItemCostRuleService CostRuleValidator`, `QuoteItemSourceGate QuoteItemMeasureResolver`, `CatalogItem CatalogCategory ItemCostEffectRule` |
| Arquivos lidos | 95 arquivos PHP do módulo comercial (contagem) e ~12 arquivos do frontend comercial — leitura integral dos centrais (`orcamentos/page.tsx`, `catalogo/page.tsx`, `lib/commercialQuote.ts`, `services/quoteService.ts`), `grep`/`wc` nos demais; ver §5, §6, §12 e §13 |
| Limite 1 | **Banco não consultado.** Nenhuma afirmação sobre *dados* (`dev`, homologação, produção) — apenas sobre *código e migrations* |
| Limite 2 | **Migrations não aplicadas nem verificadas em runtime.** O que se afirma é o que o `up()` *faria*; se já rodou no ambiente é **não verificado** |
| Limite 3 | **Testes não executados.** As contagens de teste citadas vêm de nomes de arquivos/classes, não de execução |
| Limite 4 | **Documentos de projeto não relidos por inteiro.** Os identificadores de decisão (`P-B1-18`, `D-AUD-01`, `D-B1-09`) foram tomados do **código** e dos relatórios que os citam; o texto integral de `GRAF-COM-B1-ARQ-02.md` e `GRAF-COM-B2-UX-01-…md` não foi reconferido nesta rodada |
| Entregável | este único `.md`. Nenhum arquivo de código, migration, teste, configuração ou `frontend/` foi alterado |

### §0.1 Índice

| § | Conteúdo |
| --- | --- |
| 1 | Veredito executivo — o que existe, o que não existe, cinco achados decisivos |
| 2 | Navegação e permissões — menu, catálogo como hub, inventário de telas |
| 3 | Superfície HTTP — 47 rotas em 8 prefixos, endpoint a endpoint |
| 4 | Backend por papel — 14 serviços, Support, 9 controllers, 18 models |
| 5 | Dados — 15 tabelas, 14 migrations de tabela + 9 de provisionamento, legado reaproveitado |
| 6 | O fluxo do orçamento, passo a passo (Passo 0 … 9) |
| 7 | Pré-requisitos em cadeia e códigos de erro |
| 8 | A dependência da política de preço |
| 9 | Congelamento: snapshots, hashes e *drift* |
| 10 | Os “seis tipos de linha” — situação real e aderência |
| 11 | Classificação dos atritos (I/F/C/D, severidade A/M/B) |
| 12 | O que é reaproveitável (nota de reúso) |
| 13 | Estado do repositório e documentos de projeto |
| 14 | Resolvido × aberto, e as lacunas que este diagnóstico acrescenta |
| 15 | Síntese em uma página |
| 16 | Declarações finais |

---

## §1 Veredito executivo

**O comercial do GPROS hoje é um *rascunho de custeio com preço formado*, não um orçamento comercializável.**
A cadeia técnica está completa e é rigorosa — catálogo → configuração por versão de ficha → custo pelo motor
da ficha → política de markup → preço congelado —, mas **para na borda comercial**: não há número de
orçamento, desconto, vigência, envio, aprovação, nem cliente obrigatório.

### §1.1 O que existe e funciona (medido no código)

| Camada | Situação | Evidência |
| --- | --- | --- |
| Módulo backend | **95 arquivos / 17.375 linhas** no total, sendo **13.498** nas quatro camadas centrais (§4); 9 controllers, 14 services, 18 models, 28 requests, 8 presenters | `find backend/app/Modules/Commercial -name '*.php'` |
| Superfície HTTP | **47 rotas** em 8 prefixos, todas com `module.permission` por operação | `backend/app/Modules/Commercial/Routes/api.php` |
| Persistência | **15 tabelas** comerciais novas + `clients`/`client_addresses`/`client_contacts` reaproveitadas | §5 |
| Custo por item | Motor da ficha técnica (L3) com **snapshot de custo** persistido (`cost_hash`) | `Services/QuoteItemCostSnapshotService.php` |
| Preço por item | Fórmula única `preço = custo × (1 + markup)` com **snapshot de preço** (`price_hash`) | `Support/Pricing/PricingMechanism.php`, `Services/QuoteItemPriceSnapshotService.php` |
| Prévia sem gravar | `POST /commercial/quotes/preview` devolve custo + preço com `persisted: false` | `Services/QuoteItemPreviewService.php:92-122` |
| Isolamento | `forCompany()` em todos os serviços; `company_id` nunca vem do corpo | `Requests/StoreQuoteRequest.php:43`, `StoreQuoteItemRequest.php:55` |

### §1.2 O que **não** existe

| Ausência | Constatação |
| --- | --- |
| **Tipo de linha do orçamento** | `grep -rn 'tipo de linha' backend/app/Modules/Commercial` → **0**. `QuoteItem` tem uma única forma: *configuração comercial + quantidade* (`Models/QuoteItem.php:10`) |
| **Numeração comercial** | `Requests/StoreQuoteRequest.php:49` — “A numeração de orçamento não existe nesta entrega.” |
| **Desconto** | `StoreQuoteRequest.php:50-51` — `discount_percent`/`discount_value` recusados explicitamente |
| **Vigência** | `StoreQuoteRequest.php:52` — `valid_until` recusado |
| **Envio / aprovação / negociação** | `Models/Quote.php:45,54,61-64` — `STATUSES` fechado em `draft` e `discarded` |
| **Edição do cabeçalho** | `Routes/api.php:298-300` — “Sem `PUT`/`PATCH` do cabeçalho e sem `DELETE` do orçamento” |
| **Edição de item** | Não há `PUT` de item: corrigir é `DELETE` + `POST` (`Routes/api.php:318` e `:322`) |
| **Tela de índice das configurações** | `frontend/app/(main)/configuracoes-comerciais` **não tem `page.tsx`** — só `[id]`, `nova`, `precificacao` e os componentes |

### §1.3 Os cinco achados decisivos

1. **A unidade do orçamento não é a “linha”, é a configuração comercial.** Um item de orçamento só existe se
   houver `quote_item_configuration` **não arquivada**, com a versão da ficha técnica **fixada na criação** da
   configuração (o cliente nunca escolhe a versão; ela é derivada, `ItemConfigurationService::resolveActiveVersion`
   `:560-586`) — o `POST /{id}/items` recebe `quote_item_configuration_id` (**obrigatório**) e `catalog_item_id`
   (**obrigatório**, e tem de ser o pinado) (`StoreQuoteItemRequest.php:82-83`; `QuoteItemSourceGate::resolve`).
   Toda “linha livre” (texto, serviço avulso, frete, desconto) é **impossível** hoje.
2. **O preço nunca é digitado.** `unit_price`, `commercial_unit_price`, `total_price`, `markup_percent`,
   `markup_source` e os dois hashes são recusados no corpo (`StoreQuoteItemRequest.php:59-66`). O vendedor
   **não pode** dar desconto nem ajustar preço — só escolher a versão da política.
3. **A política de preço é escolhida por identificador de versão na tela.** Sem ela: `422 pricing.policy_missing`
   (`Support/Pricing/PricingCodes.php`, `Services/PricingService.php:158-196`). A tela aceita digitar a versão
   no campo “Versão da política (identificação interna)”
   (`frontend/lib/commercialQuote.ts:844-858`) — sinal de que o caminho feliz depende de combinado prévio.
4. **O fluxo tem dupla ação obrigatória**: “Simular” (`#quote-preview-submit`,
   `frontend/app/(main)/orcamentos/page.tsx:1711`) e depois “Incluir item” (`handleSubmitItem`,
   `page.tsx:676`). A prévia **não** inclui; a inclusão **não** reaproveita a prévia.
5. **O módulo só é operável por quem já entendeu a cadeia.** Não há tela de índice de configurações nem item de
   menu para configurações/regras/precificação: esses escopos nascem com `route = NULL`
   (`migrations-core/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php:158,175,272`;
   `2026_11_20_120000_provision_commercial_pricing_scope.php:183,200`). A entrada é o botão **“Precificação”**
   do catálogo (`frontend/app/(main)/catalogo/page.tsx:418`) e o **“Configurar”** do item
   (`catalogo/page.tsx:342`).

---

## §2 Navegação e permissões

### §2.1 O que aparece no menu

`MenuService::getUserMenu` publica nível 3 **apenas com rota própria** — foi por isso que Orçamentos precisou de
uma migration de navegação (`migrations-core/2026_11_25_120200_publish_commercial_quotes_navigation.php:11-16`).

| Escopo (`modules.slug`) | Rota publicada | Origem | Observação |
| --- | --- | --- | --- |
| `commercial.customers` | `/clientes` | `CoreModuleSeeder.php:183` | |
| `commercial.catalog` | `/catalogo` | `CoreModuleSeeder.php:184` | **é o hub do comercial** (§2.2) |
| `commercial.categories` | `null` | `CoreModuleSeeder.php:185` | sem item de menu; entra pelo catálogo |
| `commercial.configurations` | `null` | `2026_11_04_120000_*:158,175` | sem item de menu |
| `commercial.cost_rules` | `null` | `2026_11_04_120000_*:272` | sem item de menu |
| `commercial.pricing` | `null` | `2026_11_20_120000_*:183,200` | sem item de menu |
| `commercial.pricing_policies` | `null` | `2026_11_11_120100_*` | entra pelo botão “Precificação” |
| `commercial.quotes` | **`/orcamentos`** | `2026_11_25_120200_*:99,109` | único escopo comercial com menu publicado |

### §2.2 O catálogo é o hub (e isso é uma decisão, não um acidente)

Três atalhos vivem no cabeçalho de `/catalogo`, todos com comentário de contrato no próprio código:

| Botão | `id` | Destino | Linha |
| --- | --- | --- | --- |
| Categorias | — | `/catalogo/categorias` | `catalogo/page.tsx:405` |
| **Precificação** | `catalog-pricing-link` | `/configuracoes-comerciais/precificacao` | `catalogo/page.tsx:418` |
| **Orçamentos** | `catalog-quotes-link` | `/orcamentos` | `catalogo/page.tsx:432` |
| Novo item | — | `/catalogo/novo` | `catalogo/page.tsx:441` |
| **Configurar** (por linha da grade) | — | `/configuracoes-comerciais/nova?item={id}` | `catalogo/page.tsx:342` |
| Abrir item | — | `/catalogo/{id}` | `catalogo/page.tsx:352` |

Também há caminhos de entrada a partir da ficha técnica — depois de criar a ficha, a tela oferece “configurar o
item comercial”: `fichas-tecnicas/page.tsx:614`, `fichas-tecnicas/[id]/page.tsx:631`,
`fichas-tecnicas/nova/page.tsx:359`.

### §2.3 Telas existentes (inventário de `frontend/app/(main)`)

| Rota | Arquivo | Linhas | Papel |
| --- | --- | --- | --- |
| `/catalogo` | `catalogo/page.tsx` | 618 | grade + hub comercial |
| `/catalogo/novo`, `/catalogo/[id]` | `catalogo/CatalogItemForm.tsx` | 983 | formulário de item (unidade, modalidade, atributos) |
| `/catalogo/categorias` | `catalogo/categorias/page.tsx` | — | CRUD de categorias |
| `/configuracoes-comerciais/nova` | `.../nova/page.tsx` (48) → `ItemConfigurationWorkspace.tsx` (1.408) | 1.456 | **workspace** da configuração: ficha, medidas, regras de custo, salvar/copiar/arquivar |
| `/configuracoes-comerciais/[id]` | `.../[id]/page.tsx` (48) → mesmo workspace | 1.456 | reedição da configuração |
| (sem rota) | `SavedItemConfigurationsPanel.tsx` | 388 | lista de configurações do item — **embutida** no workspace (`ItemConfigurationWorkspace.tsx:985`) |
| (sem rota) | `ItemCostRulesSection.tsx` | 1.522 | regras de custo (`CB1-E09`…`CB1-E11`) |
| (sem rota) | `ItemConfigurationPreviewPanel.tsx` | 572 | prévia de custo da configuração |
| `/configuracoes-comerciais/precificacao` | `precificacao/page.tsx` | 481 | lista de políticas + criar |
| `/configuracoes-comerciais/precificacao/nova`, `/[id]` | subpastas | — | criação e detalhe da política |
| `/orcamentos` | `orcamentos/page.tsx` | **1.984** | lista + detalhe + prévia + inclusão de item, **tudo em um arquivo** |

---

## §3 Superfície HTTP (47 rotas, 8 prefixos)

Todas as rotas passam pelo mesmo *stack*: `token.expiration`, `auth:sanctum`, `company.context`,
`password.changed` + `module.permission:<escopo>,<ação>`. Nenhuma aceita `company_id` no corpo.

### §3.1 `/api/v1/customers` — escopo `commercial.customers` (6)

| Método | Rota | Ação | Permissão |
| --- | --- | --- | --- |
| GET | `/permissions` | `permissions` | view |
| GET | `/` | `index` | view |
| POST | `/` | `store` | create |
| GET | `/{id}` | `show` | view |
| PUT | `/{id}` | `update` | update |
| PATCH | `/{id}/status` | `updateStatus` | update |

`Routes/api.php:21-44`. Reaproveita `clients`/`client_addresses`/`client_contacts` (ver §6.3).

### §3.2 `/api/v1/catalog/items` — escopo `commercial.catalog` (7)

| Método | Rota | Ação |
| --- | --- | --- |
| GET | `/permissions` | `permissions` |
| GET | `/options` | `options` (unidades, modalidades, categorias — vocabulário publicado) |
| GET | `/` | `index` |
| POST | `/` | `store` |
| GET | `/{id}` | `show` |
| PUT | `/{id}` | `update` |
| PATCH | `/{id}/status` | `updateStatus` (ativar/inativar) |

`Routes/api.php:52-78`.

### §3.3 `/api/v1/catalog/categories` — escopo `commercial.categories` (7)

`GET /permissions`, `GET /options`, `GET /`, `POST /`, `GET /{id}`, `PUT /{id}`, `PATCH /{id}/status`
(`Routes/api.php:80-106`).

### §3.4 `/api/v1/commercial/configurations` — escopo `commercial.configurations` (9)

| Método | Rota | Ação | Permissão | Contrato |
| --- | --- | --- | --- | --- |
| GET | `/permissions` | `permissions` | view | `CB1-05` |
| GET | `/options` | `options` | view | fichas/unidades/recursos/modos de preparação |
| GET | `/` | `index` | view | |
| POST | `/` | `store` | create | `CB1-08` |
| GET | `/{id}` | `show` | view | |
| PUT | `/{id}` | `update` | update | |
| POST | `/{id}/preview` | `preview` | **update** | `CB1-E07` — roda o motor sem gravar |
| POST | `/{id}/copy` | `copy` | **create** | `CB1-E08` — cópia é configuração nova |
| POST | `/{id}/cost-snapshots` | `store` (CostSnapshotController) | update | `CB1-E17` — **congela** o custo |

`Routes/api.php:119-161`.

### §3.5 `/api/v1/commercial/cost-snapshots` — leitura do congelado (2)

| Método | Rota | Ação | Permissão |
| --- | --- | --- | --- |
| GET | `/{id}` | `show` | `commercial.configurations,view` |
| POST | `/{id}/price` | `calculate` (PriceCalculationController) | **`commercial.pricing,create`** |

`Routes/api.php:182-192`. `POST /{id}/price` **não grava nada** (`PC-3 = A`, `Routes/api.php:189-192`).

### §3.6 `/api/v1/commercial/cost-rules` — escopo `commercial.cost_rules` (4)

`GET /`, `POST /`, `PUT /{id}`, `PATCH /{id}/status` (`Routes/api.php:211-227`). Sem `DELETE`; `PUT` é
substituição integral (`D-3` da ARQ-02); `PATCH /{id}/status` liga/desliga sem apagar.

### §3.7 `/api/v1/commercial/pricing-policies` — escopo `commercial.pricing_policies` (5)

`GET /permissions`, `GET /`, `POST /` (política + versão 1), `GET /{id}`, `POST /{id}/versions`
(`Routes/api.php:247-266`). Sem `PUT`/`PATCH`/`DELETE`: versão publicada não se edita nem se apaga.

### §3.8 `/api/v1/commercial/quotes` — escopo `commercial.quotes` (7)

| Método | Rota | Ação | Permissão | Observação |
| --- | --- | --- | --- | --- |
| GET | `/` | `index` | view | paginado, `QuotePresenter::toSummaryArray` |
| POST | `/` | `store` | create | `201`, `customer_id` **opcional** |
| POST | `/preview` | `preview` | **view** | simula sem gravar; `200` mesmo com custo bloqueado |
| GET | `/{id}` | `show` | view | itens com hashes |
| POST | `/{id}/items` | `storeItem` | create | grava custo **e** preço no mesmo ato |
| DELETE | `/{id}/items/{item}` | `destroyItem` | create | remove a linha |
| PATCH | `/{id}/discard` | `discard` | create | descarte **lógico** |

`Routes/api.php:302-330`. `POST /preview` está declarado **antes** de `GET /{id}` para não ser capturado como
identificador (`whereNumber`).

---

## §4 Backend por papel (13.498 linhas em Services + Support + Controllers + Models)

### §4.1 Serviços (14)

| Serviço | Linhas | Papel |
| --- | --- | --- |
| `ItemConfigurationService.php` | **993** | ciclo da configuração: escreve só `draft` (`:157`, `:438`) e `archived` (`archive()`, `:352-383`); `ready` existe no vocabulário mas **nenhum caminho o grava**; fixa a **versão da ficha** (`resolveActiveVersion`, `:560-586`), resolve escolhas, cópia |
| `ItemCostRuleService.php` | **839** | CRUD das regras de custo (`CB1-E09`…`CB1-E11`), precedência e validação de alvo |
| `CostRuleValidator.php` | **738** | validação do payload normalizado das regras (29 colunas) |
| `CatalogItemService.php` | 657 | CRUD do item de catálogo + `options()` (vocabulário publicado) |
| `QuoteService.php` | **582** | orçamento: criar rascunho, `addItem`, `removeItem`, `discard`, `lockQuote`, totais |
| `PricingPolicyService.php` | 581 | políticas e versões (publicação imutável) |
| `QuoteItemCostSnapshotService.php` | **501** | congela custo, `cost_hash`, detecção de *drift* |
| `CustomerService.php` | 453 | cliente (tabela `clients` legada) |
| `PricingService.php` | **393** | escolhe o markup, aplica `PricingMechanism`, devolve `PriceResult` |
| `CompositionAssembler.php` | **345** | monta a composição (etapas/materiais/recursos) e chama o motor L3 |
| `CatalogCategoryService.php` | 279 | categorias |
| `QuoteItemPreviewService.php` | 245 | prévia custo+preço **sem gravar** |
| `QuoteItemPriceSnapshotService.php` | 190 | congela preço, `price_hash` |
| `ItemConfigurationOptionsService.php` | 96 | `items()` — opções de item para a tela (`:43`) |

### §4.2 Support (17 arquivos)

| Grupo | Arquivos | Destaque |
| --- | --- | --- |
| `Support/Cost/` | `ItemCostEffectApplier.php` (**1.032**), `CostRuleConditionEvaluator.php` (408), `ItemCostRuleMatcher.php`, `QuoteItemMeasureResolver.php`, `CostSnapshotRefused.php` | `ItemCostEffectApplier` é o **motor de efeitos**: aplica `add_stage`, `replace_material`, `add_resource`, `remove_resource`, `set_quantity`… na composição |
| `Support/Pricing/` | `PricingMechanism.php` (193), `PricingHasher.php`, `PriceResult.php`, `PricingCodes.php`, `PricingException.php`, `PriceSnapshotRefused.php` | fórmula **única** de preço e canonicalização do hash |
| `Support/Quote/` | `QuoteCodes.php` (163), `QuoteException.php`, `QuoteItemSourceGate.php` | códigos de erro do orçamento + **portão** que decide se a configuração pode virar item |
| `Support/` | `CostRuleVocabulary.php` (322), `ItemCostCodes.php` (258), `ItemConfigurationException.php` | vocabulário fechado de efeitos/códigos |

### §4.3 Controllers (9) e Models (18)

Controllers: `ItemConfigurationController` (292), `QuoteController` (250), `PricingPolicyController` (174),
`CostSnapshotController` (158), `CatalogItemController` (151), `ItemCostRuleController` (150),
`CatalogCategoryController` (140), `PriceCalculationController`, `CustomerController`.

Models (18): `CatalogCategory`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`, `Customer`,
`CustomerAddress`, `CustomerContact`, `ItemCostEffectRule`, `ItemCostEffectRuleOption`, `PricingPolicy`,
`PricingPolicyItemMarkup`, `PricingPolicyVersion`, `Quote`, `QuoteItem`, `QuoteItemConfiguration`,
`QuoteItemConfigurationChoice`, `QuoteItemCostSnapshot`, `QuoteItemPriceSnapshot`. Faixa medida: **31** linhas
(`CatalogAttributeOption`) a **167** (`ItemCostEffectRule`); os maiores são `ItemCostEffectRule` (167), `Quote` (154)
e `CatalogItem` (144).

---

## §5 Dados: tabelas e migrations

### §5.1 As 15 tabelas comerciais novas (14 migrations)

| # | Migration | Tabela |
| --- | --- | --- |
| 1 | `2026_10_20_140000_create_catalog_categories_table` | `catalog_categories` |
| 2 | `2026_10_20_140100_create_catalog_items_table` | `catalog_items` |
| 3 | `2026_10_20_140200_create_catalog_item_attributes_table` | `catalog_item_attributes` |
| 4 | `2026_10_20_140300_create_catalog_attribute_options_table` | `catalog_attribute_options` |
| 5 | `2026_11_05_120000_create_quote_item_configurations_table` | `quote_item_configurations` |
| 6 | `2026_11_05_120100_create_quote_item_configuration_choices_table` | `quote_item_configuration_choices` |
| 7 | `2026_11_05_120200_create_item_cost_effect_rules_table` | `item_cost_effect_rules` |
| 8 | `2026_11_05_120300_create_item_cost_effect_rule_options_table` | `item_cost_effect_rule_options` |
| 9 | `2026_11_05_120400_create_quote_item_cost_snapshots_table` | `quote_item_cost_snapshots` |
| 10 | `2026_11_11_120000_create_pricing_policies_table` | `pricing_policies` |
| 11 | `2026_11_11_120100_create_pricing_policy_versions_table` | `pricing_policy_versions` |
| 12 | `2026_11_11_120200_create_pricing_policy_item_markups_table` | `pricing_policy_item_markups` |
| 13 | `2026_11_11_120300_create_quote_item_price_snapshots_table` | `quote_item_price_snapshots` |
| 14 | `2026_11_25_120000_create_commercial_quotes_tables` | `quotes` + `quote_items` |

Todas em `backend/database/migrations-core` (caminho único do produto — `php artisan migrate` sem `--path`).

### §5.2 Migrations de provisionamento (permissão/navegação) — 9

`2026_10_20_120300_align_commercial_navigation_menu` (agrupador “Comercial” sem rota; `/clientes` no item),
`2026_10_20_140400_provision_commercial_catalog_navigation`,
`2026_10_20_150100_hide_commercial_categories_from_navigation`,
`2026_11_04_120000_provision_commercial_cost_scopes_navigation`,
`2026_11_04_120100_provision_commercial_cost_rules_permissions`,
`2026_11_11_120100_provision_commercial_pricing_policies_permission`,
`2026_11_20_120000_provision_commercial_pricing_scope`,
`2026_11_25_120100_provision_commercial_quotes_permission`,
`2026_11_25_120200_publish_commercial_quotes_navigation`.

### §5.3 Tabelas legadas reaproveitadas pelo comercial

`clients` (→ `customers`), `client_addresses`, `client_contacts`, com três migrations de adaptação em maio/2026
(`2026_05_07_170020/30/40_alter_*`) e `2026_07_15_000001_align_clients_commercial_flow`. **Consequência:**
cliente comercial **não** tem tabela própria — é o cadastro de clientes do sistema.

---

## §6 O fluxo do orçamento, passo a passo (com evidência)

### Passo 0 — Pré-requisito de catálogo

`catalog_items` ativo, com `unit` ∈ `{unit, thousand, square_meter, linear_meter, service}`
(`Models/CatalogItem.php:29-37,58-64`) e `modality` ∈ `{standardized, customizable}` (`:25-27,48-51`).
Item inativo não entra em configuração (`ItemConfigurationService.php:540`, `$requireActive`); a configuração em si
não tem estado “ativo”: nasce `draft` e o único outro estado é `archived`.

### Passo 1 — Configuração comercial (uma por combinação item × ficha × medidas)

`POST /api/v1/commercial/configurations` → `ItemConfigurationService::create` (`:145-183`). O serviço **deriva no
servidor** `technical_sheet_version_id` (`ItemConfigurationController.php:33-34`; `D-B1-09`) — a tela não escolhe
a versão: escolhe a **ficha** e o servidor fixa a **versão ativa**
(`ItemConfigurationService.php:560-586`, `where('status', STATUS_ACTIVE)`).
`status` nasce `draft` (`ItemConfigurationService.php:157`) e não vem do cliente (`ItemConfigurationController.php:33-34`).

**Achado:** a transição `draft → archived` existe no serviço (`archive()`, `:352-383`) mas **não tem rota** —
o próprio controller declara a ausência (`ItemConfigurationController.php:36-39`). Logo, por HTTP, a
configuração **nunca sai de `draft`** e **nunca é arquivada**. Isso não bloqueia o orçamento (o portão só recusa
`archived`, `QuoteItemSourceGate.php:55-57`), mas impede descartar uma configuração errada.

### Passo 2 — Regras de custo (opcional, mas é o que muda a conta)

`/api/v1/commercial/cost-rules` (4 rotas, §3.6). Regras ligadas por `effect_type` (`add_stage`,
`replace_material`, `add_resource`, `remove_resource`, `set_quantity`…) com condição e precedência; avaliadas por
`ItemCostRuleMatcher`/`CostRuleConditionEvaluator` e aplicadas por `ItemCostEffectApplier` (1.032 linhas) sobre a
composição. O conjunto aplicado entra no `rule_set_hash` do snapshot
(`QuoteItemCostSnapshotService::ruleSetHash`, `:231`).

### Passo 3 — Política de precificação publicada

`POST /api/v1/commercial/pricing-policies` cria política **com versão 1**; `POST /{id}/versions` publica versão
nova (`Routes/api.php:247-266`). A versão é **imutável** — não há `PUT`/`DELETE`. Sem versão publicada,
qualquer item é recusado com `422 pricing.policy_missing`.

### Passo 4 — Abrir o rascunho

`POST /api/v1/commercial/quotes` (`QuoteController::store`, `:127-145`) → `QuoteService::create` (`:104-133`) em
`DB::transaction` (`:106`), com `subtotal = total = 0.00`, `currency = BRL`, `status = draft`
(`Models/Quote.php:97`). `customer_id` é **opcional** (`StoreQuoteRequest.php:65`).

Na tela: diálogo “Abrir orçamento” (`orcamentos/page.tsx:1260`), com o texto
“O rascunho nasce vazio, com total zero, moeda BRL e situação de rascunho”
(`lib/commercialQuote.ts:755`).

### Passo 5 — Escolher a configuração do item na tela

`handlePreview` na tela parte do bloco “Incluir item” (`#quote-item-form`, `page.tsx:1502`), cujo `select` de
configuração é `#quote-item-configuration` (`page.tsx:1527`) — alimentado por
`GET /api/v1/commercial/configurations`. A política vem do `SearchableSelect` `#quote-item-policy` (`page.tsx:1598`)
ou, quando a lista de políticas não está disponível (`policiesState !== 'ready'`), de um campo numérico com o **mesmo
id** (`page.tsx:1613`) — os dois ramos são exclusivos. O campo de quantidade é `#quote-item-quantity`
(`page.tsx:1672`).

### Passo 6 — Simular (não grava)

`POST /api/v1/commercial/quotes/preview` (`QuoteController::preview`, `:114-119`) →
`QuoteItemPreviewService::preview` (`:92-122`):

1. `QuoteItemSourceGate::resolve` (`QuoteItemSourceGate.php:51`) — porta **única** de insumo;
2. `CompositionAssembler::trace` (`:100`) roda o motor L3 da ficha;
3. devolve envelope com `'persisted' => false` (`:112`), `cost.ready`, `cost.status`, `cost.blockers[]`,
   `cost.total`, `cost.unit_cost` e o preço formado.

HTTP é **200 mesmo com custo bloqueado** (`QuoteController.php:104-108`): o motivo vai em `data.cost.blockers`.
Na tela, `handlePreview` (`page.tsx:731`) preenche o painel `#quote-preview` (`page.tsx:1755`) com quantidade,
custo total, custo unitário, data, preço total, preço unitário, markup e política
(`page.tsx:1764-1826`), e mostra os bloqueadores em `#quote-preview-blockers` (`page.tsx:1831`).

### Passo 7 — Incluir o item (grava custo **e** preço)

`POST /api/v1/commercial/quotes/{id}/items` (`Routes/api.php:318`) → `QuoteService::addItem` (`:226`), tudo em
uma transação com **lock do orçamento**:

| Ordem | Ação | Linha |
| --- | --- | --- |
| 1 | `lockQuote` (`SELECT … FOR UPDATE`) | `QuoteService.php:234,451` |
| 2 | exige `draft` — senão `quote.not_draft` | `:236-238` |
| 3 | `QuoteItemSourceGate::resolve` (404 / `quote.configuration_archived` / `quote.catalog_item_*`) | `:51-62` |
| 4 | `QuoteItemCostSnapshotService::snapshot` → congela custo + `cost_hash` | `:251-257` |
| 5 | `QuoteItemPriceSnapshotService::freeze` → congela preço + `price_hash` | `:259-265` |
| 6 | `QuoteItem::create` com os **dois** `snapshot_id` | `:267-276` |
| 7 | `totalsFor` recalcula subtotal/total **do zero** (sem incremental) | `:278`, `:520` |

**Se o custo estiver bloqueado, o passo 4 é onde a escrita para:** `QuoteItemCostSnapshotService.php:259-267`
lança `CostSnapshotRefused` — `versionNotActive` (409) quando o bloqueio é D-5, `notComputable` (422) nos demais
(R-16 / D-2). Logo a prévia pode dizer “não há número” e a inclusão recusa com o **mesmo** motivo; nenhum item
entra sem custo e sem preço.

### Passo 8 — Ler o resultado congelado

`GET /api/v1/commercial/quotes/{id}` devolve, por item: `quantity`, `cost_hash`, `price_hash`,
`pricing_policy_version_id`, `markup_percent`, `markup_source`, `total_price`, `unit_price`,
`commercial_unit_price`, `cost_created_at`, `cost_calculated_at`, `price_calculated_at`
(`Presenters/QuotePresenter.php:127-152`). Custo isolado por snapshot: `GET /commercial/cost-snapshots/{id}`.

### Passo 9 — Corrigir / descartar

- Corrigir item **não existe**: remove (`DELETE /{id}/items/{item}`, `QuoteService::removeItem` `:335-390`) e inclui
  de novo — o novo item nasce com **snapshot novo** (§9).
- `PATCH /{id}/discard` → `QuoteService::discard` (`:407-440`), lógico: `status = discarded`
  (`Models/Quote.php:54`, `:152`), sem exclusão física.

---

## §7 Pré-requisitos em cadeia (o que precisa existir antes do orçamento)

A ordem **é** o contrato: cada camada só aceita o insumo da anterior. Falhar em qualquer elo produz um `code`
próprio, e é isso que a tela usa para orientar o próximo passo.

| # | Camada | Precisa existir | Onde é exigido | `code` quando falta |
| --- | --- | --- | --- | --- |
| 1 | Empresa + escopo | `commercial.quotes` (view/create) + `commercial.configurations` (view) + `commercial.pricing` (create) | middleware `module.permission` de cada rota | `403` |
| 2 | Ator | token com `company.context` e senha trocada | stack de middleware (`Routes/api.php:21-23`, repetido nos 8 prefixos) | `401`/`403` |
| 3 | Catálogo | item **ativo**, unidade e modalidade válidas | `ItemConfigurationService.php:540` | `422` de validação |
| 4 | Ficha técnica | ficha com **versão ativa** (módulo `TechnicalSheets`) | `ItemConfigurationService::resolveActiveVersion` (`:560-586`) | 422 no `create` da configuração |
| 5 | Configuração | `quote_item_configurations` **não arquivada**, do item pinado | `QuoteItemSourceGate.php:51-62` | `404 configuration.not_found`, `422 quote.configuration_archived`, `422 quote.catalog_item_mismatch`, `422 quote.catalog_item_not_found` |
| 6 | Custo calculável | composição sem bloqueadores de aptidão (R-16) e sem insumo de custo zero (D-2) | `CompositionAssembler::trace` → `TechnicalSheetCostService::evaluateEffectiveComposition` (`TechnicalSheetCostService.php:217`, chamado em `CompositionAssembler.php:131`); recusa em `QuoteItemCostSnapshotService.php:259-267` | prévia: `200` com `cost.blockers[]` e `ready:false`; **escrita: `422`** (`CostSnapshotRefused::notComputable`) ou `409` (`versionNotActive`) — o item **não** entra |
| 7 | Política de preço | versão **publicada** informada por id | `PricingService::quoteForCompany` (`:158-183`) | `422 pricing.policy_missing`, `422 pricing.policy_version_invalid`, `404 pricing.policy_not_found`, `422 pricing.policy_incomplete`, `422 pricing.cost_unavailable` |
| 8 | Orçamento | `quote` existente da empresa, `status = draft` | `QuoteService.php:236-238` | `404 quote.not_found`, `409 quote.not_draft` |

### §7.1 Códigos de erro que a tela consome

**Orçamento** (`Support/Quote/QuoteCodes.php`): `quote.not_found` (`:58`), `quote.not_draft` (`:61`),
`quote.not_editable` (`:64`), `quote.item_not_found` (`:67`), `quote.catalog_item_not_found` (`:70`),
`quote.catalog_item_mismatch` (`:73`), `quote.customer_not_found` (`:76`), `quote.configuration_archived` (`:86`).

**Precificação** (`Support/Pricing/PricingCodes.php`): seis códigos — `pricing.policy_missing` (`:50`),
`pricing.policy_incomplete` (`:53`), `pricing.policy_version_invalid` (`:56`),
`pricing.policy_not_found` (`:59`), `pricing.cost_unavailable` (`:62`), `pricing.invalid_result` (`:65`).

**Configuração**: família `configuration.*` (`Support/ItemConfigurationException.php`) — inclui
`configuration.not_found` (404 indistinguível entre inexistente e de outra empresa) e a família de conflito
estrutural.

### §7.2 O caminho mínimo, em ordem, para o primeiro orçamento com valor

1. Cadastrar **categoria** → 2. Cadastrar **item** com unidade e modalidade → 3. Criar **ficha técnica** com
etapas, materiais e recursos → 4. Ativar a **versão** da ficha → 5. **Configurar** o item comercial apontando a
ficha → 6. (opcional) Criar **regras de custo** → 7. Criar **política** de precificação com markup → 8. Abrir
**orçamento** → 9. Selecionar configuração + quantidade → 10. **Simular** → 11. **Incluir item**.

São **onze passos, quatro telas e dois módulos** (comercial + fichas técnicas) antes do primeiro número — e os
últimos três exigem escolher uma **versão de política** por identificador.

---

## §8 A dependência da política de preço (o ponto mais frágil do fluxo)

### §8.1 Como o preço é formado

`PricingService::quoteForCompany($companyId, $costSnapshotId, $policyVersionId)` (`:158-183`) resolve os dois por
identificador e delega a `quote()` (`:85-143`):

| Passo | Regra | Linha |
| --- | --- | --- |
| 1 | o custo congelado precisa existir e ser utilizável | `:166-168` → `pricing.cost_unavailable` |
| 2 | **sem `policyVersionId`: recusa** (não há política padrão implícita) | `:170-172` → `pricing.policy_missing` |
| 3 | a versão precisa existir e ser da empresa | `:174-180` → `pricing.policy_not_found` |
| 4 | o markup precisa ser resolvido para **aquele item** ou para a política | `effectiveMarkup` (`:283-306`) → `pricing.policy_incomplete` quando não há markup aplicável |
| 5 | `PricingMechanism` aplica a fórmula única (`:97-104`) e o resultado é **reconferido** | `assertReproducible` (`:359-392`) → `pricing.invalid_result` |

O resultado (`PriceResult`) carrega `markup_percent`, `markup_source`, `total_price`, `unit_price`,
`commercial_unit_price` e `price_hash`. Nada disso vem do cliente: todos esses campos são **recusados** no
`StoreQuoteItemRequest` (`:59-66`).

### §8.2 Por que é frágil

- **A escolha da política é do operador, não do sistema.** O `POST /items` aceita
  `pricing_policy_version_id` **opcional** (`StoreQuoteItemRequest.php:85`); sem ele, `422 pricing.policy_missing`.
  A tela tem dois campos para isso: o `select` de política (`page.tsx:1591`) e o campo de **versão por
  identificador interno** (`lib/commercialQuote.ts:844-858`), este último existindo porque a lista de políticas
  pode não estar disponível para o perfil.
- **A política não é versionada por item sem redundância.** O markup pode vir do item (`pricing_policy_item_markups`)
  ou da política; quando não vem de nenhum dos dois, `pricing.policy_incomplete` — não há herança silenciosa.
- **Publicar política nova não reprocessa orçamento existente.** O preço está no snapshot (§9): mudar a política
  só afeta o **próximo** item. Não há tela nem rota de “reprecificar”.
- **`commercial.pricing` é escopo separado** (provisionado por `2026_11_20_120000_*`): quem não o tem **não simula
  preço**, ainda que veja o orçamento — `POST /cost-snapshots/{id}/price` exige `commercial.pricing,create` e
  **não grava nada** (`Routes/api.php:185-192`).

---

## §9 Congelamento: snapshots, hashes e *drift*

### §9.1 Dois snapshots por item (append-only)

| Snapshot | Colunas materiais | Serviço |
| --- | --- | --- |
| `quote_item_cost_snapshots` | `quantity`, `composition_hash`, **`cost_hash`**, `applied_rules`, `substitutions`, `measures`, `insumos`, `blockers`, `result`, `calculated_at`, `supersedes_id` | `QuoteItemCostSnapshotService` (`snapshot() :90`, `persist() :246`) |
| `quote_item_price_snapshots` | `pricing_policy_version_id`, `markup_percent`, `markup_source`, `total_price`, `unit_price`, `commercial_unit_price`, **`policy_hash`**, **`price_hash`**, `calculated_at`, `supersedes_id` | `QuoteItemPriceSnapshotService` (`freeze() :65`, `persist() :140`) |

`quote_items` **não guarda número**: guarda os dois `snapshot_id` (`QuoteItem::create` em `QuoteService.php:272-273`).
Consequência prática: o valor exibido no orçamento é sempre o valor **daquele** snapshot — reconfigurar o item,
mudar a política ou corrigir a ficha **não** altera orçamento já incluído. Correção é snapshot novo
(`supersedes_id`).

### §9.2 O que os hashes provam

- `cost_hash` = hash canônico da composição + medidas + insumos + regras aplicadas (`composition_hash` +
  `rule_set_hash`, `QuoteItemCostSnapshotService::ruleSetHash :231`).
- `policy_hash`/`price_hash` = canonicalização da política e do resultado (`Support/Pricing/PricingHasher.php`),
  reconferida por `PricingService::assertReproducible` (`:359-392`) — se o resultado não reproduz o hash, é
  `pricing.invalid_result` e **nada** é gravado.

### §9.3 *Drift*: existe no serviço, **não** na tela

`QuoteItemCostSnapshotService::drift()` (`:157`) recomputa a composição a partir da configuração atual e compara com
o snapshot gravado, devolvendo se o preço ainda é reproduzível. **Não há rota HTTP para o drift** — a decisão
`P-B1-18` (registrada nos relatórios do B1) adiou a exposição: `snapshot` foi exposto (`GET /cost-snapshots/{id}`),
`drift` segue sem rota. Portanto, hoje, **o produto não avisa o operador que um orçamento ficou desatualizado.**

---

## §10 Os “seis tipos de linha” — situação real

### §10.1 O construto não existe

| Busca | Resultado |
| --- | --- |
| `grep -rn 'tipo de linha' backend/app/Modules/Commercial` | **0** |
| `QuoteItem` | classe única, sem `type`/`kind`/`line_type` no `$fillable` |
| `quote_items` | criada por `2026_11_25_120000_create_commercial_quotes_tables.php`, com FKs para `catalog_item_id`, `quote_item_configuration_id`, os dois snapshots — **nenhuma coluna de tipo** |

**Não há taxonomia de linha no código, na API nem no schema.** Um item de orçamento é sempre: *configuração
comercial (que fixa item + ficha + versão) + quantidade*.

### §10.2 O que a configuração consegue representar hoje

A variedade que existe está **antes** do orçamento, no catálogo e na ficha técnica:

| Eixo | Valores possíveis | Efeito no item de orçamento |
| --- | --- | --- |
| Unidade do **item** (comercial) | `unit`, `thousand`, `square_meter`, `linear_meter`, `service` (`CatalogItem::UNITS`, `:58-64`) | define a **unidade comercial** do preço (`commercial_unit_price`) e o rótulo “1 Milheiro = 1.000 Unidade (un)” |
| Modalidade | `standardized` (padronizado), `customizable` (personalizável) (`:48-51`) | personalizável abre **escolhas** (`quote_item_configuration_choices`) que alteram a composição |
| Unidade **interna** da ficha | 11 unidades em 6 dimensões (`TechnicalSheets/Support/UnitVocabulary.php:37-69`) | só converte por fator dentro da mesma dimensão (R-05) |
| Preparação | `stage`, `resource`, `stage_plus_resource` | muda o custo, não o formato do item |
| Regras de custo | 5+ `effect_type` | muda a composição, não o formato do item |

Ou seja: **a variação é de conteúdo, não de natureza da linha**. Não existe “linha de texto”, “linha de serviço
avulso”, “linha de frete”, “linha de desconto”, “linha de subtotal” nem “linha de observação”.

### §10.3 Aderência medida aos seis tipos que um orçamento gráfico costuma ter

| # | Tipo de linha típico | Existe? | Como seria hoje | Bloqueio |
| --- | --- | --- | --- | --- |
| 1 | **Produto padronizado** (catálogo, preço de tabela) | **Sim** | item `standardized` + configuração + política | nenhum — é o caminho feliz |
| 2 | **Produto personalizado** (medidas/atributos) | **Sim, parcial** | item `customizable` + `quote_item_configuration_choices` | escolhas são por configuração; não há UI de escolha no orçamento — a configuração já vem pronta |
| 3 | **Serviço** (hora, diária, serviço avulso) | **Parcial** | `unit = service` no catálogo **e** a ficha precisa de composição de recursos | serviço sem ficha técnica não existe; `service` é unidade, não tipo |
| 4 | **Material avulso / insumo vendido** | **Não** | — | exigiria configuração + ficha; não há linha livre |
| 5 | **Frete / entrega / instalação** | **Não** | — | sem linha livre e sem campo de frete no cabeçalho |
| 6 | **Desconto / acréscimo / ajuste** | **Não** | — | `discount_percent`/`discount_value` são **explicitamente recusados** (`StoreQuoteRequest.php:50-51`) |

**Resumo:** **1 de 6** tipos plenamente suportados, **2 de 6** parciais, **3 de 6** ausentes — e os três ausentes
são justamente os que dão flexibilidade comercial (frete, desconto, linha livre).

---

## §11 Classificação dos atritos

Quatro classes: **[I] interface**, **[F] fluxo**, **[C] conceito**, **[D] dado ausente**. Severidade: **A** (impede
trabalho), **M** (custa tempo/troca de contexto), **B** (incômodo).

| ID | Classe | Sev. | Atrito | Evidência |
| --- | --- | --- | --- | --- |
| AT-01 | I | **A** | **Não existe rota de índice para configurações comerciais.** `app/(main)/configuracoes-comerciais` não tem `page.tsx`: só `nova`, `[id]` e `precificacao`. A lista de configurações salvas é um **painel embutido no workspace** (`SavedItemConfigurationsPanel.tsx`, montado em `ItemConfigurationWorkspace.tsx:985`), alimentado por “rascunhos do item” — logo só se lista **por item**. A entrada é o botão “Configurar” da grade do catálogo (`catalogo/page.tsx:342`). | §2.3; `ItemConfigurationWorkspace.tsx:985` |
| AT-02 | I | **A** | **Tela de orçamentos é monolítica**: lista + detalhe + formulário de item + prévia no mesmo arquivo de **1.984 linhas** (`orcamentos/page.tsx`), sem rota de detalhe própria. Não há deep link para um orçamento. | `page.tsx:1085,1387,1451,1502,1755` |
| AT-03 | F | **A** | **Duas ações para incluir**: “Simular” (`handlePreview :731`) e “Incluir item” (`handleSubmitItem :676`). O número só aparece na prévia; incluir sem simular é possível e grava direto. | `page.tsx:1711` |
| AT-04 | I | **M** | **A versão da política é pedida por identificador interno** quando a lista não está disponível — campo numérico “versão da política” para o operador. | `lib/commercialQuote.ts:844-858` |
| AT-05 | F | **A** | **Configuração nunca sai de `draft`**: `archive()` existe (`ItemConfigurationService.php:352-383`), rota não (`ItemConfigurationController.php:36-39` declara a ausência de propósito). Pior: `STATUS_READY` está no vocabulário (`QuoteItemConfiguration.php:35,44`) e no filtro da listagem (`ItemConfigurationIndexRequest.php:52`), mas **nenhum caminho de produção grava `ready`** — estado morto. Configuração errada fica para sempre e a lista cresce sem fim. | §6 Passo 1; §14.3 `D-03A-02` |
| AT-06 | F | **M** | **Corrigir item = remover e incluir de novo** (nenhum `PUT` de item). REMOVE+ADD gera **snapshot novo** e, portanto, **preço novo**: a correção muda o histórico em vez de ajustar. | `Routes/api.php:318` e `:322`; §9.1 |
| AT-07 | I | M | **Quantidade não é editável no item incluído** — só `handleRemoveItem` (`page.tsx:773`). Erro de digitação custa remover+incluir. | `page.tsx:773` |
| AT-08 | F | **A** | **Item exige configuração preexistente.** Para vender algo novo é preciso sair do orçamento, ir ao Catálogo, criar configuração (que exige ficha técnica ativa) e voltar. O rascunho não guarda o contexto. | §6 Passos 1-5; `AT-01` |
| AT-09 | D | **A** | **Sem desconto, frete, instalação ou linha livre.** `discount_percent`/`discount_value` são **recusados** no request do orçamento; não há campo no cabeçalho nem coluna no item. Qualquer negociação sai do sistema. | `StoreQuoteRequest.php:50-51`; §10.3 |
| AT-10 | D | M | **Cliente é opcional e não há como editar o cabeçalho**: sem `PUT /quotes/{id}`, não se corrige cliente, título nem validade. | `StoreQuoteRequest.php:65`; §3.3 |
| AT-11 | F | **M** | **Orçamento não avisa quando fica desatualizado**: `drift()` existe no serviço (`:157`) e **não tem rota**. As datas do snapshot são publicadas (`cost_created_at`, `cost_calculated_at`, `price_calculated_at` em `QuotePresenter.php:150-152`), mas o limite de defasagem (`P-AUD-07`) segue aberto — logo não há regra nem aviso. Mudou a ficha, a regra ou o material? O número antigo continua parecendo válido. | §9.3 |
| AT-12 | C | **A** | **“Custo não é preço”.** O painel mostra custo, a prévia mostra preço, e o elo é a **política + versão**. Quem pensa em “preço do orçamento” não encontra o campo; quem não escolhe política recebe `422 pricing.policy_missing`. O próprio código sente o problema e escreve a lição na tela. | `lib/itemConfigurationPreview.ts:528` |
| AT-13 | C | M | **Duas unidades, duas escalas.** A quantidade do item é a **quantidade da ficha** (unidade-base); o preço sai na **unidade comercial** do item (`milheiro`). “1000 un” vs “R$ 1,0945/milheiro” exige conversão mental; a dica existe, mas a tela pede o número na escala da ficha. | `lib/commercialQuote.ts:864` (`QUOTE_ITEM_QUANTITY_HINT`); `QuotePresenter.php:141-145` |
| AT-14 | C | M | **Seis escopos para uma tarefa**: `commercial.quotes`, `commercial.configurations`, `commercial.pricing`, `commercial.pricing_policies`, `commercial.cost_rules`, `commercial.catalog`. Perfis com escopo parcial enxergam metade do fluxo. | §2.1 |
| AT-15 | I | B | **Os atalhos “Precificação” e “Orçamentos” aparecem sempre no catálogo**, inclusive para quem não tem o escopo — o destino explica o estado restrito. É decisão consciente e comentada, mas o comentário ficou **desatualizado**: diz que `commercial.quotes` “nasce com `route = NULL`”, quando a migration de 25/11 já publica `/orcamentos` no menu. | `catalogo/page.tsx:410-434` × §2.1 |
| AT-16 | D | M | **Sem número de orçamento, validade, envio ou aprovação.** `Quote::STATUSES = {draft, discarded}` (`Models/Quote.php:45,54,61-64`): o ciclo termina em “rascunho” ou “descartado”. Não há como o orçamento virar proposta. | `Models/Quote.php:45,54,61-64` |
| AT-17 | D | B | **Sem tipo de linha** (§10): qualquer necessidade fora de “produto configurado + quantidade” não tem representação. | §10.1 |
| AT-18 | F | B | **Catálogo exige categoria primeiro** (item sem categoria é recusado) e as **categorias ficam ocultas do menu** por migration de 20/10/2026 — o cadastro de categoria só é alcançável pelo link do próprio catálogo. | `2026_10_20_150100_hide_commercial_categories_from_navigation.php` |

### §11.1 Os cinco atritos que decidem a experiência

1. **AT-01 + AT-08** — o insumo do orçamento mora em outra tela, que não tem menu próprio.
2. **AT-05** — configuração sem ciclo de vida: cresce e nunca é limpa.
3. **AT-12 + AT-04** — a política de preço é um conceito técnico cobrado do operador, por identificador.
4. **AT-09 + AT-16** — o orçamento não negocia (sem desconto/frete) e não conclui (sem número/envio).
5. **AT-11** — o número gravado pode estar errado sem ninguém saber.

---

## §12 O que é reaproveitável (com nota de reúso)

### §12.1 Backend — núcleo sólido, feito para ser chamado

| Peça | Onde | Nota |
| --- | --- | --- |
| **Motor de custo L3** (`TechnicalSheetCostComposition` + `Projector` + `InsumoResolver`) | `TechnicalSheets/Support/Cost/` | **5/5** — puro, sem HTTP, sem `company_id` implícito; calcula composição montada fora da versão |
| **`CompositionAssembler`** | `Commercial/Services/CompositionAssembler.php` (345 linhas) | **5/5** — pipeline de 10 passos: portão → medidas → regras → motor → ponte HTTP. É a peça que qualquer novo consumidor de custo deve reusar |
| **`QuoteItemSourceGate`** | `Commercial/Support/Quote/QuoteItemSourceGate.php` | **5/5** — porta única de insumo; já pronta para um segundo consumidor |
| **Snapshots + hashes** (`Cost`/`Price` snapshot services, `PricingHasher`) | `Services/`, `Support/Pricing/` | **5/5** — append-only, com `supersedes_id` e reconferência de hash; serve a proposta, pedido, contrato |
| **`PricingService` + `PricingMechanism`** | `Services/PricingService.php`, `Support/Pricing/PricingMechanism.php` | **4/5** — a fórmula única é reusável; o que falta é *resolver* a política automaticamente |
| **`ItemCostRuleMatcher` + `CostRuleConditionEvaluator` + `ItemCostEffectApplier`** | `Commercial/Support/Cost/` (83 + 1.032 linhas; serviço de 839) | **4/5** — motor de regras completo, independente de orçamento |
| **`UnitVocabulary`** (11 unidades, 6 dimensões) | `TechnicalSheets/Support/UnitVocabulary.php` | **5/5** — conversão só intra-dimensão; base para qualquer apresentação de unidade |
| **`PermissionService` + `module.permission`** | Core | **5/5** — autorização por escopo já cobre comercial |
| **`CompanyContext`/`forCompany`** | Core | **5/5** — multiempresa por construção; nenhum `company_id` de payload |
| **Padrão Controller/Request/Presenter/Exception** | `Commercial/**` | **5/5** — não há regra no controller; `code` + `errors` + `status` no envelope |

### §12.2 Frontend — biblioteca pronta, telas frágeis

| Peça | Onde | Nota |
| --- | --- | --- |
| **Leitores de contrato** (`readCommercialQuote`, `readCommercialQuoteList`, `readCommercialQuotePreview`, `readQuoteCost`, `readCommercialQuoteItem`) | `lib/commercialQuote.ts:213-485` | **5/5** — validam o payload e devolvem `null`/default; nenhuma tela precisa conhecer a forma crua |
| **Formatadores** (`formatQuoteMoney :506`, `formatQuoteUnitPrice :516`, `formatQuoteMarkup :523`, `formatQuoteQuantity :530`, `formatQuoteInstant :534`, `formatQuoteDate :545`) | `lib/commercialQuote.ts` | **5/5** — pt-BR, milhar, `—` para vazio; reusáveis em proposta e pedido |
| **Rótulos e vocabulário** (`quoteStatusLabel :560`, `markupSourceLabel :576`, `QUOTE_BREADCRUMB :704`) | idem | **5/5** — fonte única de texto |
| **Validação de entrada** (`quoteQuantityFromInput :608`, `parseQuoteIdInput :629`, `buildQuoteItemPayload :650`) | idem | **4/5** — `buildQuoteItemPayload` é o único ponto que monta o payload do item |
| **Tratamento de erro** (`describeQuoteError :680`) | idem | **5/5** — traduz `quote.*`/`pricing.*` para texto acionável |
| **`DataGrid`** (padrão de grid) + `cpanel-tabs` (padrão de abas) | `components/ui/`, `styles/ui-kit.css` | **5/5** — qualquer tela nova herda |
| **`SearchableSelect`** com grupos e busca sem acento | `components/ui/SearchableSelect.tsx` | **5/5** — já usado com grupo/descrição na ficha técnica |
| **`workspace` de configuração** (`ItemConfigurationWorkspace`, 1.408 linhas; 3 entradas: `create`, `edit`, `copy`) | `app/(main)/configuracoes-comerciais/` | **4/5** — bem estruturado e reusável como padrão de “tela de composição”; o que falta é **rota de índice** (AT-01) |
| **Página de orçamentos** | `app/(main)/orcamentos/page.tsx` | **1/5** — monolito; a lógica já está em `lib/`, o JSX é que precisa ser fatiado |

### §12.3 O que **não** se deve reusar

- **A prévia da configuração** (`QuoteItemPreviewService`, exposta em `POST /quotes/preview` e em
  `POST /configurations/{id}/preview`) como se fosse preço: ela devolve **custo** — a lição está escrita em
  `frontend/lib/itemConfigurationPreview.ts:528` (`PREVIEW_NOT_SALE_PRICE_NOTE = 'Custo calculado não é preço de venda.'`).
- **`QuoteService::totalsFor`** fora do orçamento: recalcula do zero a partir de `quote_items`, acoplado ao agregado.
- **Qualquer tentativa de derivar preço na tela** — o preço só existe no snapshot.

---

## §13 Estado do repositório e documentos de projeto

### §13.1 Git (medido em 30/11/2026, nesta rodada)

| Item | Valor |
| --- | --- |
| Branch | `main` |
| HEAD | `f36cbb8` — `2026-11-25` — “feat(production-models): complete F2 publication workflow and concurrency validation” |
| Arquivos modificados (não commitados) | **48** |
| Arquivos não rastreados | **340** |
| Total de entradas pendentes | **388** |

**Leitura:** o Comercial inteiro — código, migrations, testes e telas — está **fora do Git**. A árvore tem 388
entradas pendentes herdadas de várias fases. Não existe, portanto, ponto de retorno versionado para o módulo, e a
documentação (§13.2) é hoje a **única** fonte de rastreabilidade.

### §13.2 Documentos de projeto do Comercial (`docs/reports/`, 114 entradas `GRAF-COM*` no nível raiz)

Contagem medida em 30-nov-2026: **114** entradas `GRAF-COM*` em `docs/reports/` (`ls -1d`), **115** arquivos com
`GRAF-COM` no nome em toda a árvore (`find -name '*GRAF-COM*' -type f` — o 115º é
`docs/reports/evidence/GRAF-COM-B1-FE-01/GRAF-COM-B1-FE-01-evidencias.md`) e **862** arquivos dentro dos **64**
diretórios `evidence/*GRAF-COM*`.

| Documento | Papel |
| --- | --- |
| `GRAF-COM-01-A-DIAGNOSTICO.md` | diagnóstico anterior do Comercial |
| `GRAF-COM-01-B-ARQUITETURA.md` | arquitetura do Comercial (R1) — DA-03 (nada de precificação presumida) e DA-07/DA-08 (autonomia A/B/C) |
| `GRAF-COM-B0-SPEC.md`, `GRAF-COM-B0-relatorio.md` | fundação transversal: `AuditLogService.origin`, convenções de módulo, prova de isolamento |
| **`GRAF-COM-B1-ARQ-02.md`** | **contrato técnico do B1** — §5 rotas, §8 códigos, §11 erros, `D-B1-*`, `CB1-*` |
| `GRAF-COM-B1-ARQ-DEC-01`, `ARQ-FIX-02`, `ARQ-02-R6.2`, `GRAF-COM-B1-DIAG-01.md` | decisões, correções e diagnóstico do contrato |
| `GRAF-COM-B1-F2-01…09` (9 docs) | autorização, FKs, nulabilidade, índices, seeder, fechamento de segurança |
| `GRAF-COM-B1-F3-*` e `F3-SC-*` (**20** docs: 2 + 9 `CF-*` + 9 `SC-*`, com o **runbook operacional**) | escopos, provisionamento, matriz de perfis, homologação contábil (`CF-*`) e segurança (`SC-*`) |
| `GRAF-COM-B1-F4-*` (**6** docs) | regras de custo — inclui o STOP contratual do `F4-HTTP-01` e a entrega do `F4-HTTP-02` |
| `GRAF-COM-B1-F5-*`, `F6-*`, `F7-*` (**16** docs: 2 + 3 + 11) | prévia/cópia, testes unitários, fechamento e as rodadas `F7-H*` |
| `GRAF-COM-B1-FE-*`, `UX-*`, `UI-*` (**10** docs: 7 + 2 + 1) | telas e homologação de frontend |
| **`GRAF-COM-B2-UX-01-proposta-experiencia-formacao-preco.md`** | **UX da proposta e formação de preço** — a referência de experiência |
| `GRAF-COM-B2-DEV-01…08`, `B2-ORC-*` (**14** docs: 9 + 5) | desenvolvimento e homologação do orçamento |

---

## §14 O que já está resolvido e o que continua aberto

### §14.1 Resolvido no código (não reabrir)

| Tema | Situação |
| --- | --- |
| Multiempresa | `forCompany` em todos os serviços; `company_id` só do `CompanyContext`; 404 para registro estrangeiro |
| Autorização por escopo | 8 escopos comerciais provisionados por migration, com `DELETE`/arquivamento fora do contrato |
| Congelamento de preço | snapshot de custo + snapshot de preço, hashes reconferidos, `supersedes_id` |
| Prévia = escrita | prévia e escrita passam pelo **mesmo** `QuoteItemSourceGate` (`QuoteItemSourceGate.php:9-16` explica por quê) |
| Preço digitado | impossível: `unit_price`, `markup_percent`, hashes e totais são **recusados** no request |
| Unidade | conversão só dentro da mesma dimensão (R-05), validada nos dois lados |
| Ficha técnica | versão fixada no servidor; nunca escolhida pela tela |

### §14.2 Aberto e herdado (bloqueia o Comercial como produto)

| ID | Aberto | Impacto no comercial |
| --- | --- | --- |
| `P-B1-18` | `drift` sem rota | orçamento desatualizado em silêncio (AT-11) |
| `D-AUD-01` | resolveu o arquivamento como recusa, mas… | …a configuração não tem rota de arquivar (AT-05) |
| `F4-HTTP-02` §6.1 `P01` | desvio declarado: a dimensão “insumo **usado pela versão**” (§5.6.6) **não** foi implementada no cadastro de regras | regra de custo não consegue mirar “o que a versão usa”; o contrato segue aberto |
| `B2-*` | sem numeração, desconto, vigência, envio | orçamento não vira proposta (AT-09, AT-16) |
| `R1-P03` | categoria A/B/C de autonomia por ferramenta | sem aprovação, escrita de agente cairia em `deny` |
| `§13.1` | 388 entradas não commitadas | sem ponto de retorno |

### §14.3 Lacunas que este diagnóstico acrescenta

| ID | Lacuna | Severidade |
| --- | --- | --- |
| `D-03A-01` | **Sem rota de índice de configurações** (AT-01) | **A** |
| `D-03A-02` | **Sem ciclo de vida da configuração** — nasce `draft`, nunca arquiva (AT-05) | **A** |
| `D-03A-03` | **Sem tipo de linha** e sem meios de linha não-produto (frete, desconto, avulso) (AT-09, AT-17) | **A** |
| `D-03A-04` | **Sem edição de item nem de cabeçalho** — corrigir é apagar e recriar (AT-06, AT-07, AT-10) | M |
| `D-03A-05` | **Política de preço escolhida por identificador** pelo operador (AT-04, AT-12) | M |
| `D-03A-06` | **Sem orçamento → proposta** (número, validade, envio, aprovação) | **A** (para o produto) |

---

## §15 Síntese em uma página

1. **A engenharia está pronta; o comercial não está.** Custo, regra, snapshot, hash e autorização por escopo estão
   resolvidos com rigor incomum. O que falta é o que o cliente vê.
2. **O orçamento não é editável** — é uma sequência de inclusões congeladas. Não há `PUT` de item nem de cabeçalho,
   e corrigir significa remover e incluir (novo preço, não o preço anterior corrigido).
3. **O orçamento não negocia e não conclui.** Sem desconto, frete, linha livre, validade, número ou envio, o ciclo
   termina em “rascunho” ou “descartado”.
4. **O insumo mora fora do orçamento** e não tem índice próprio: configuração só se lista por item, a partir do
   catálogo, e depende de ficha técnica ativa.
5. **A política de preço é o elo abstrato** — o operador precisa informar a versão, e sem ela o item é recusado com
   `422 pricing.policy_missing`. Publicar política nova não reprecifica nada.
6. **Nada avisa quando o número envelhece**: `drift()` existe e não tem rota.
7. **Os seis tipos de linha não existem como construto**; a variedade está na configuração. Aderência medida: 1 de 6
   plena, 2 de 6 parciais, 3 de 6 ausentes.
8. **O reúso é alto**: motor de custo, snapshots, portão de insumo, regras, `lib/commercialQuote.ts` e `DataGrid`
   servem a qualquer próxima tela — o que não se deve reusar é a página de orçamentos como está.

---

## §16 Declarações finais

| Declaração | Situação |
| --- | --- |
| Natureza da entrega | **Exclusivamente leitura e análise.** Um único arquivo criado: este `.md` |
| Código de produto alterado | **Nenhum** |
| Migrations criadas ou aplicadas | **Nenhuma** |
| Testes, build, `tsc`, suíte ou roteiro executados | **Nenhum** |
| Banco de dados consultado | **Não** |
| `frontend/` alterado | **Não** |
| Commit, push, deploy | **Não** |
| Ferramenta de descoberta | `codegraph_explore` (5 consultas, §0) e, em complemento, `read_files`, `grep` e `wc` |
| Contagens apresentadas | Rotas (47), serviços (14), controllers (9), models (18), requests (28), presenters (8), tabelas (15), migrations (14 + 9), linhas de código e entradas de Git medidas por `grep`/`wc`/`git status` nesta rodada |

**O que este documento não decide.** Não propõe arquitetura, não escolhe entre “linha digitada” e “linha
configurada”, não autoriza desenvolvimento e não substitui o contrato (`GRAF-COM-B1-ARQ-02`) nem a UX de referência
(`GRAF-COM-B2-UX-01`). Ele responde a uma pergunta só: **o que existe hoje, onde, e o que atrapalha.**

