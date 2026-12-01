# GRAF-COM-B1-FE-01-HOM-DATA-01 — preparação do dado mínimo de catálogo (atributos e opções)

**Produto:** GPROS Gráfica · **Módulo:** Comercial (`GRAF-COM-B1`) · **Fase:** `HOM-DATA-01`
**Papel da fase:** pré-requisito de dado de `FE-01-HOM-02` (homologação funcional de `CB1-E03`…`CB1-E06`)
**Base obrigatória:** `docs/reports/GRAF-COM-B1-HOM-ENV-01-relatorio.md` §P-4 (pendência que esta fase deveria fechar) e `GRAF-COM-B1-HOM-ENV-02-relatorio.md` (ambiente provisionado)
**Ambiente:** exclusivamente o Compose `gpros-grafica-dev` (containers `gpros_grafica_dev_*`)
**Banco:** `gpros_grafica_dev` (MySQL 8.0, container `gpros_grafica_dev_mysql`) — acesso **somente leitura**
**Executor:** Cline (skill `senior-fullstack-developer`) · **Data:** 17/11/2026

| Controle | Valor |
|---|---|
| Objetivo | Prover o dado mínimo de **atributos/opções** de catálogo para homologar `CB1-E03`…`CB1-E06` |
| Veredito | **STOP** — a preparação **não foi executada**; **4 bloqueios materiais** (`D-1`…`D-4`, §8) exigem decisão antes de qualquer escrita |
| Escritas no banco | **0** — nenhum `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`; nenhuma transação aberta |
| Arquivos de produto alterados | **0** (nenhum código, `.env`, config, seeder ou migration) |
| Arquivos criados | **1** (este relatório) |
| Migrations aplicadas / criadas | **0 / 0** — as **8** pendentes do DEV seguem pendentes |
| Permissões alteradas | **0** |
| Commit / push / deploy / build | **Nenhum** |
| Suítes executadas | **Nenhuma** (nada executável mudou; não havia o que regredir) |
| Âmbito não tocado | `FE-01-HOM-02`, B2, `CB1-E07`/`E08`, F4-HTTP, F5/F6/F7 — **não iniciados** |

## §0 — Leitura executiva (para o Gerente)

A fase foi encomendada para criar, no DEV, o dado de catálogo que falta (hoje `catalog_item_attributes = 0`,
`catalog_attribute_options = 0`) e assim desbloquear `CB1-E03`…`CB1-E06`. A **investigação foi concluída**, o
**desenho do dataset mínimo está pronto** (§5) e os **payloads estão escritos e prontos para rodar** (§5.4) —
mas **a escrita não pode ser feita** sem decisão, por quatro razões independentes e todas verificáveis no
código e no banco atuais:

1. **`D-1` — conteúdo é decisão comercial, não de engenharia.** Nenhum contrato, seeder ou comando do
   repositório define **quais** características um item do DEV deve ter nem **quais** valores de opção são
   válidos. O DEV tem `0` atributos e `0` opções; os únicos nomes/valores existentes são **exemplos de
   contrato** (`Acabamento`/`Fosco`/`Brilhante` em `GRAF-COM-02.1` §4.1) e **fixtures de teste descartáveis**
   (`FUNC-01`/`FUNC-02`, banco `gpros_grafica_tests`). Criar opção com valor que não existe em lugar nenhum
   do dado do DEV seria **inventar regra comercial** — proibido pelo encargo desta fase.
2. **`D-2` — o único caminho autorizado reescreve o registro existente.** Não existe endpoint, comando ou
   seeder dedicado a atributos: a única superfície é o payload aninhado de `POST`/`PUT`
   `/api/v1/catalog/items[/{id}]` (§3.1). Criar atributos no item elegível **exige `PUT` no item**, que
   regrava `catalog_items.updated_at`/`updated_by` daquela linha e **insere** um evento
   `catalog_item.updated` em `audit_log`. Isso colide com o critério "nenhum registro preexistente alterado".
3. **`D-3` — o dado criado não seria descartável pela via autorizada.** As migrations
   `2026_11_05_120200_create_item_cost_effect_rules_table` e `…120300_create_item_cost_effect_rule_options_table`
   **não estão aplicadas** no DEV (8 pendentes, §2.5). A guarda `assertOptionsNotReferenced()` do
   `CatalogItemService` consulta `item_cost_effect_rule_options` **antes** de remover atributo/opção; com a
   tabela ausente a remoção responde **`500` (`SQLSTATE 42S02`)**, comprovado por `SELECT` (§7.2). Ou seja: o
   dado de homologação nasceria **irreversível** — só removeria por SQL manual (proibido) ou por migration
   (fora do escopo).
4. **`D-4` — a alternativa "zero toque" não é operável.** Criar um **item novo** por `POST` (com
   atributos/opções inline, sem tocar em linha preexistente) resolveria `D-2`, mas esse item nasce com
   **`0` versões ativas** e toda configuração responderia `422 configuration.item_without_active_version`;
   torná-lo configurável exigiria criar ficha + versão + **ativação**, que passa pelo portão de aptidão R-16
   (`activate()` avalia a aptidão antes de ativar) — ou seja: etapas, operação, recurso e material com custo —
   muito além de "dados mínimos" e fora do escopo (§6.2).

**O que se entrega em vez da escrita:** o dataset mínimo **projetado e justificado** (§5), com **dois
vocabulários candidatos** (`V-1` só dado do DEV, 5 de 6 fluxos; `V-2` vocabulário canônico de B1 já existente
no repositório, 6 de 6), o **payload exato** de cada um, a **pegada medida** da escrita (§7.1) e a **lista de
decisões** (§8) para o Gerente responder em bloco. Respondido `D-1`…`D-4`, a execução é um `PUT` (§5.4).

---

## §1 — Objetivo, método e limites

### §1.1 O que a fase deveria entregar

Fechar a pendência **`P-4`** de `GRAF-COM-B1-HOM-ENV-01`: *"Prover dado de catálogo **com atributos/opções**
(hoje `catalog_item_attributes = 0`) para a homologação funcional de `CB1-E03`/`CB1-E04`"*, com o mínimo
necessário para seis fluxos:

| # | Fluxo a homologar em `FE-01-HOM-02` | Dependência de dado |
|---|---|---|
| 1 | **Rascunho** — `POST /api/v1/commercial/configurations` cria em `draft` | item ativo com **exatamente 1** versão ativa |
| 2 | **Retomada** — `GET /configurations` + `GET /configurations/{id}` e continuidade da edição | 1 configuração `draft` persistida |
| 3 | **Edição substitutiva** — `PUT /configurations/{id}` troca o conjunto de escolhas | ≥ 1 opção **alternativa** no mesmo atributo, ou 1 atributo opcional que passe a ser escolhido |
| 4 | **Seleção atributo/opção** — `choices[]` com `catalog_item_attribute_id` + `catalog_attribute_option_id` | ≥ 1 atributo `single_select` com ≥ 1 opção |
| 5 | **Validação de incompatibilidade** — `422` com `code` de §11.1 | ≥ 2 atributos `single_select` (para `choice_foreign_option`), 1 `is_required` (para `required_choice_missing`) |
| 6 | **Preservação da versão técnica** — `PUT` não troca `technical_sheet_version_id` | item com 1 versão ativa (comparado antes/depois) |

### §1.2 Método

1. **CodeGraph** (`codegraph_explore`) para localizar `CatalogItemService::syncAttributes`/`syncOptions`,
   `ItemConfigurationService::resolveActiveVersion`/`resolveChoices`, `ItemConfigurationOptionsService` e o
   caminho `ItemConfigurationController` → serviço.
2. **Leitura direta** dos modelos, requests, controller, rotas e das 5 migrations do módulo para confirmar
   contrato, colunas e chaves.
3. **Medição no banco** por `docker exec gpros_grafica_dev_mysql … mysql -e "SELECT …"` (somente leitura),
   usando as credenciais do próprio container (`MYSQL_PWD`/`MYSQL_USER`), **sem imprimir segredo**.
4. **Nenhuma escrita** e **nenhuma chamada HTTP** nesta rodada: não houve login, não houve `PUT`, não houve
   criação de item.

### §1.3 Limites autoimpostos (e cumpridos)

Sem código de produto · sem migration · sem seeder · sem permissão · sem `frontend/` · sem alteração de dado
preexistente · sem commit/push/deploy · sem build de frontend (nada de `frontend/` foi tocado).


---

## §2 — Estado medido do ambiente (não presumido)

### §2.1 Stack e identidade

| Item | Medido |
|---|---|
| Containers `gpros_grafica_dev_*` | 7 `Up` (backend, frontend, mysql *healthy*, nginx, redis *healthy*, scheduler, worker) |
| `HEAD` | `20e2c6b` |
| `git status --porcelain` | **277** entradas herdadas antes desta rodada · **278** ao final (**+1** = este relatório) |
| Empresa / usuário / grupo | `companies = 1` · usuário **2** `admin@gpros-grafica.test` (`admin`, `active`, `company_id = 2`) · grupo **2** |
| Concessões vivas do grupo 2 | **20** (`modules = 24`) |
| `audit_log` | **158** linhas (nenhuma criada nesta fase) |

O usuário 2 tem `commercial.catalog` e `commercial.configurations` com **1/1/1/1** em
`group_module_permissions`, portanto **autorização não é o bloqueio**: o caminho técnico está aberto e a
ausência de dado é a única lacuna funcional.

### §2.2 Catálogo — o que existe

```
catalog_categories            1   (id 1 · "teste" · company 2 · active)
catalog_items                 5   (id 1 inativo; 3, 4, 5 e 6 ativos)
catalog_item_attributes       0   ← LACUNA DESTA FASE
catalog_attribute_options     0   ← LACUNA DESTA FASE
```

| Item | `code` | Nome | Modalidade | Unidade | Status | `updated_at` |
|---|---|---|---|---|---|---|
| 1 | `0001` | Ptoduto teste | `standardized` | `unit` | `inactive` | 2026-10-20 12:23:47 |
| **3** | `HML04B-DIG` | Cartao de visita 4/4 - impressao digital (04.B) | `standardized` | `thousand` | `active` | 2026-10-21 10:20:48 |
| 4 | `HML04B-ACM` | Placa ACM 3mm sob medida (04.B) | `standardized` | `square_meter` | `active` | 2026-10-21 10:20:48 |
| **5** | `HML04B-LUM` | Letreiro luminoso em LED (04.B) | `standardized` | `unit` | `active` | 2026-10-21 10:20:48 |
| 6 | `HML04B-ADE` | Adesivacao veicular completa (04.B) | `standardized` | `unit` | `active` | 2026-10-21 10:20:48 |

Todos os itens ativos têm `created_by = updated_by = 2` e foram criados em 2026-10-21 10:20:35 — mesma
origem, mesma rodada de testes da BASE-04.B. Os itens **3 a 6** têm
`description = "Item de homologacao da SPEC GRAF-BASE-04.B."` e `notes = NULL` (relevante para o `PUT` de
substituição, §5.4); o item 1 tem `description = "tesgte"`.

### §2.3 Fichas técnicas — elegibilidade para configuração

O `POST` de configuração exige **exatamente uma** versão ativa (§3.3). Medido por item, considerando apenas
fichas não descartadas:

| Item | Versões **ativas** | Fichas | Elegível para `CB1-E03`? |
|---|---|---|---|
| **3** | **1** (versão 35, ficha 30; rascunho v2 id 44) | 1 | **SIM** |
| 4 | **4** (36, 211, 212, 213) | 5 (31, 180, 181, 182, 183) | NÃO → `422 item_multiple_active_versions` |
| **5** | **1** (versão 37, ficha 32) | 1 | **SIM** |
| 6 | **2** (32 e 38) | 3 (28, 33 e 29 descartada) | NÃO → `422 item_multiple_active_versions` |
| 1 | 0 | 0 | NÃO → `422 item_without_active_version` (e `inactive`) |

**Conclusão medida:** só **dois** itens servem de base para `FE-01-HOM-02` — **item 3**
(`HML04B-DIG`, lote base `1.0000` milheiro) e **item 5** (`HML04B-LUM`, lote base `1.0000` unidade). O item 3 é
o mesmo usado pelo lado negativo da `FE-01-HOM-01` (`/configuracoes-comerciais/nova?item=3`), o que preserva a
rastreabilidade entre as fases; o item 5 é o único outro elegível e serve de controle cruzado.

### §2.4 Variáveis de ficha técnica — nenhum vínculo reutilizável

`technical_sheet_variables` tem **11** linhas, **todas** com `source = 'manual'` e
`catalog_item_attribute_id = NULL`:

| Versão (item) | Variáveis medidas |
|---|---|
| 32 — item 3, histórica | Quantidade de cores = `4/0` |
| **35 — item 3, ativa** | **Cores = `4/0`** · **Formato final = `90x48 mm`** |
| 36 — item 4, ativa | Espessura = `3 mm` · Acabamento = `Fosco` |
| 37 — item 5, ativa | Largura = `1,20 m` · Altura = `0,40 m` · Iluminacao = `LED branco` |
| 38 — item 6, ativa | Modelo do veiculo = `SUV` · Area aplicada = `6,5 m2` |
| 43 — item 6, rascunho | Quantidade de cores = `4/0` |

Existe a **coluna** de ligação (`catalog_item_attribute_id`), mas **nenhum vínculo**: a promoção de uma
variável de ficha a característica de catálogo é decisão de modelagem, não um dado existente (§4.3).

### §2.5 Configurações e migrations

```
quote_item_configurations            0
quote_item_configuration_choices     0
migrations aplicadas               100   (de 108 disponíveis em migrations-core)
migrations pendentes                 8   ← inclui as duas tabelas de regra de custo
```

Pendentes: `2026_11_05_120200_create_item_cost_effect_rules_table`,
`2026_11_05_120300_create_item_cost_effect_rule_options_table`,
`2026_11_05_120400_create_quote_item_cost_snapshots_table`,
`2026_11_11_120000_create_pricing_policies_table`,
`2026_11_11_120100_create_pricing_policy_versions_table`,
`2026_11_11_120100_provision_commercial_pricing_policies_permission`,
`2026_11_11_120200_create_pricing_policy_item_markups_table`,
`2026_11_11_120300_create_quote_item_price_snapshots_table`.

Colisão direta com esta fase: `item_cost_effect_rules` e `item_cost_effect_rule_options` **não existem** no
DEV (`SELECT COUNT(*)` → `ERROR 1146`), e é a segunda que a guarda de remoção de opção consulta (§7.2).


---

## §3 — Contrato aplicável (o que existe, medido no código)

### §3.1 Escrita de atributos/opções — única superfície

`backend/app/Modules/Commercial/Routes/api.php` (linhas 49–76):

| Método | Rota | Permissão | Request |
|---|---|---|---|
| `POST` | `/api/v1/catalog/items` | `commercial.catalog,create` | `StoreCatalogItemRequest` |
| `PUT` | `/api/v1/catalog/items/{id}` | `commercial.catalog,update` | `UpdateCatalogItemRequest` (herda **todas** as regras) |

**Não existe** rota, controller, comando `artisan`, seeder ou migration de seed dedicada a atributos e opções
— confirmado por varredura das rotas do módulo e por ausência de qualquer arquivo de seed com
`catalog_item_attributes`. A árvore só entra **aninhada** no payload do item:

```json
{
  "catalog_category_id": 1,
  "code": "HML04B-DIG",
  "name": "…",
  "modality": "standardized",
  "unit": "thousand",
  "status": "active",
  "attributes": [
    {
      "name": "Acabamento",
      "is_required": true,
      "value_type": "single_select",
      "options": ["Fosco", "Brilhante"]
    }
  ]
}
```

Regras do contrato (`StoreCatalogItemRequest::rules()`, linhas 32–54):

| Campo | Regra |
|---|---|
| `catalog_category_id`, `code`, `name`, `modality`, `unit` | **obrigatórios** no `POST` **e** no `PUT` (o `Update` herda) — o `PUT` é **substituição**, não `PATCH` |
| `attributes` | `sometimes`, **`array`, `max:20`** |
| `attributes.*.id` | `nullable`, `integer` — presente = atualizar; ausente = criar |
| `attributes.*.name` | `required`, `string`, `max:120`; **único por item** (comparação sem acento de caixa, `mb_strtolower`) |
| `attributes.*.is_required` | `sometimes`, `boolean` (padrão `false`) |
| `attributes.*.value_type` | `nullable`, `in:text,number,single_select,boolean`; **sem a chave** o serviço infere `single_select` se houver opções e `text` se não houver |
| `attributes.*.options` | `sometimes`, `array`, **`max:30`**; cada opção `string`, `max:120`; duplicadas (sem caixa) são **descartadas em silêncio** |

Regras de negócio do serviço (`syncAttributes`/`syncOptions`, linhas 387–536):

- `single_select` **exige** ≥ 1 opção (`"Informe ao menos uma opção para características do tipo seleção única."`);
- `text`/`number`/`boolean` **recusam** lista de opções preenchida (`"Características do tipo … não aceitam lista
  de opções."`) e limpam resíduo de tipagem anterior;
- `id` informado e não pertencente ao item → `422` `"A característica informada não pertence a este item."`;
- opção casa por **valor** (não por `id`): renomear uma opção cria outra e **remove** a antiga;
- o que sai do payload é **removido fisicamente** (`delete()`), com as guardas `assertAttributesNotReferenced`
  → `assertOptionsNotReferenced` antes do `DELETE` (§7.2);
- `position` das opções é **derivada da ordem do array** (`position + 1`);
- toda a sincronização roda **dentro da transação** do `store`/`update`.

### §3.2 Leitura para o workspace de configuração

`GET /api/v1/commercial/configurations/options` (`ItemConfigurationOptionsService`, CB1-08) devolve **o que pode
ser configurado**: itens `active` da empresa com **≥ 1 versão ativa**, cada um com `active_versions` e a árvore
`attributes` + `attributes.options` (ordenada por `position`, depois `id`). Regras que importam aqui:

- item com **0** versões ativas → **fora** da lista;
- item com **2+** versões ativas → **listado**, mas a criação responde `422 item_multiple_active_versions`
  (pendência `F3-CF-02-P03` decide o critério de exibição; hoje não escolhe por conta própria);
- **modalidade não filtra a lista** (o serviço não olha `modality`).

Consequência medida para `FE-01-HOM-02`: os itens **3** e **5** já aparecem em `/options` **sem nenhuma
característica** (`attributes: []`), e o `POST` de configuração aceita `choices` vazio (`sometimes`, §3.3) —
logo **3 dos 6 fluxos são homologáveis hoje, sem atributo algum**: rascunho, retomada e preservação de versão.
O dado desta fase é pré-requisito **real** apenas dos fluxos 3, 4 e 5 (edição substitutiva, seleção
atributo/opção e validação de incompatibilidade).

### §3.3 Escrita de configuração — o que o dado precisa satisfazer

`ItemConfigurationService::resolveActiveVersion()` (linha 544) exige **exatamente uma** versão ativa por item,
senão:

| Código (`ItemCostCodes`) | HTTP | Quando |
|---|---|---|
| `configuration.item_not_found` | 404 | item inexistente, de outra empresa, ou inativo |
| `configuration.item_without_active_version` | 422 | nenhuma ficha com versão `active` |
| `configuration.item_multiple_active_versions` | 422 | ≥ 2 fichas com versão `active` |

Validação de escolhas (`resolveChoices`, mesmos códigos §11.1):

| Código | HTTP | Quando | Dado necessário para provar |
|---|---|---|---|
| `configuration.required_choice_missing` | 422 | atributo `is_required` sem escolha | 1 atributo `is_required = true` |
| `configuration.choice_type_mismatch` | 422 | valor incompatível com `value_type` | 1 atributo `single_select` (enviar `value_text`) |
| `configuration.choice_foreign_option` | 422 | opção que não pertence ao atributo | **≥ 2** atributos com opções |
| `configuration.choice_foreign_attribute` | 422 | atributo que não pertence ao item | qualquer `catalog_item_attribute_id` alheio |
| `configuration.measure_missing` | 422 | regra por área sem largura/altura | regra de custo — **não existe** no DEV (§2.5) |

Os dois últimos exigem apenas **um** atributo (basta um id alheio); os três primeiros exigem o conjunto mínimo
da §5.

A camada 1 (`StoreQuoteItemConfigurationRequest`) só exige `catalog_item_id`; `choices` é
`sometimes|array|max:50`, e cada escolha exige `catalog_item_attribute_id` — `option_id` e
`catalog_attribute_option_id` são as duas grafias aceitas da mesma opção, e as quatro colunas de valor
(`value_text`/`value_number`/`value_boolean`) não têm regra de tipo na camada 1: **qual delas vale é decisão do
tipo do atributo**, na camada 2. É por isso que `choice_type_mismatch` só pode ser provado com um atributo de
tipo conhecido no banco.


---

## §4 — A lacuna (o que falta e por que não foi criado)

### §4.1 O dado não existe

`catalog_item_attributes = 0` e `catalog_attribute_options = 0` (§2.2). Nenhum dos 5 itens tem qualquer
característica; a coluna "Características" da listagem de catálogo mostra "Sem características" em todas as
linhas (`frontend/app/(main)/catalogo/page.tsx:65`).

### §4.2 Não existe caminho dedicado

Varredura das superfícies do módulo: **nenhuma** rota `/catalog/attributes`, **nenhum** `Controller`/`Service`
de atributo, **nenhum** `Command` de seed e **nenhuma** migration de seed de características. O único caminho é
o payload aninhado do item (§3.1), usado igualmente pela **API** e pela **tela** (`CatalogItemForm.tsx` monta a
mesma árvore e envia por `POST`/`PUT`) — ou seja: os dois caminhos autorizados convergem para a **mesma escrita
na linha do item**.

### §4.3 Não existe vínculo reutilizável com a ficha técnica

As 11 variáveis de ficha têm `catalog_item_attribute_id = NULL` (§2.4). Existe coluna, não existe vínculo. A
"promoção" de uma variável (`Cores = 4/0`) a característica de catálogo é uma decisão de modelagem, não um
dado a ser copiado — e nem o contrato do item nem o da ficha preveem essa cópia.

### §4.4 Não existe vocabulário normativo de nomes e valores

| Onde procurar | O que existe | Serve como norma? |
|---|---|---|
| `GRAF-COM-02.1` §4.1 (contrato do catálogo) | exemplo `Acabamento` com opções `Fosco`/`Brilhante` | **exemplo**, não catálogo oficial |
| `GRAF-COM-B1-FUNC-01`/`FUNC-02` (fixtures) | `Laminação`/`Soft Touch`, `Acabamento`/`Fosco` | **fixtures descartáveis** do banco de testes |
| `technical_sheet_variables` do DEV | `Cores = 4/0`, `Formato final = 90x48 mm`, `Acabamento = Fosco`… | **dado real do DEV**, mas da ficha, não do catálogo |
| `catalog_item_attributes` do DEV | **nada** (0 linhas) | — |

Sem uma lista oficial, criar `Acabamento = Brilhante` no DEV é **inventar** um valor comercial que ninguém
aprovou. É esse o bloqueio `D-1`: a engenharia sabe **como** gravar (§3.1) e **o que** precisa ser gravado para
cada fluxo (§5.1), mas não pode decidir **qual** vocabulário é o correto.


---

## §5 — Dataset mínimo projetado (não aplicado)

### §5.1 Requisitos por fluxo

| Fluxo | Atributos | Opções | Observação |
|---|---|---|---|
| 1. Rascunho | **0** | **0** | já homologável hoje (§3.2) |
| 2. Retomada | **0** | **0** | já homologável hoje (§3.2) |
| 3. Edição substitutiva | 1 característica opcional com opções | **≥ 2** na mesma característica | trocar `Fosco` → `Brilhante` no `PUT` |
| 4. Seleção | 1 `single_select` | ≥ 1 | `option_id` + `catalog_attribute_option_id` |
| 5. Incompatibilidade | **2** `single_select`, **1** `is_required` | ≥ 1 cada | cobre 3 dos 5 códigos |
| 6. Preservação de versão | **0** | **0** | já homologável hoje (§3.2) |

**Conjunto mínimo:** **2 características** em **1 item**, totalizando **3 opções**. Um item só (item **3**) basta
— a segunda característica existe para provar `choice_foreign_option`, não para provar multisseleção.

### §5.2 Desenho mínimo (o mesmo nas duas variantes de conteúdo)

| Característica | `value_type` | `is_required` | Opções | Papel na homologação |
|---|---|---|---|---|
| **A** | `single_select` | **`true`** | 2 | prova seleção (fluxo 4), `required_choice_missing` e a troca de opção na edição substitutiva (fluxo 3) |
| **B** | `single_select` | `false` | 1 | prova `choice_foreign_option` (opção de B enviada em A) sem quebrar o `POST` por ausência |

`choice_foreign_attribute` e `choice_type_mismatch` não exigem mais dado do que isso: o primeiro dispara com
**qualquer** id alheio (§3.3) e o segundo com `value_text` enviado a um atributo `single_select`.

### §5.3 Duas variantes de conteúdo (decisão do Gerente)

| | **V-1 — só dado do DEV** | **V-2 — vocabulário canônico de B1 (recomendada)** |
|---|---|---|
| Característica A | `Cores` (obrigatória) — de `technical_sheet_variables` v35 do item 3 | `Acabamento` (obrigatória) — nome do exemplo de contrato `COM-02.1` §4.1 |
| Opções de A | `4/0` | `Fosco` (valor **real** na v36 do DEV) e `Brilhante` (valor do exemplo de contrato) |
| Característica B | `Formato final` (opcional) — da v35 | `Laminação` (opcional) — fixture canônica de B1 |
| Opções de B | `90x48 mm` | `Soft Touch` |
| Valores inventados pelo executor | **0** | **0** (todos vêm de artefato entregue: contrato `COM-02.1` §4.1, dado do DEV ou fixture de B1) |
| Fluxos cobertos | **5 de 6** — não há troca de opção em A (só existe 1 opção) | **6 de 6** |
| Risco | característica de catálogo com valor de ficha técnica (semântica diferente) | nome/valor de *exemplo* de contrato virando dado de DEV |

**Recomendação:** **V-2 no item 3**, por ser a única que fecha os 6 fluxos **sem** que o executor invente valor
algum, e porque `Acabamento` é justamente o exemplo do contrato do catálogo (`GRAF-COM-02.1` §4.1). `V-1` é o
plano B, caso o Gerente prefira que nenhuma palavra venha de exemplo de contrato.

### §5.4 Payload exato (pronto para executar, não executado)

`PUT /api/v1/catalog/items/3` · `Authorization: Bearer <token do usuário 2>` · `Content-Type: application/json`

Corpo do **V-2** (o `PUT` é substituição: os campos do item vão **idênticos** aos atuais, §2.2):

```json
{
  "catalog_category_id": 1,
  "code": "HML04B-DIG",
  "name": "Cartao de visita 4/4 - impressao digital (04.B)",
  "description": "Item de homologacao da SPEC GRAF-BASE-04.B.",
  "modality": "standardized",
  "unit": "thousand",
  "status": "active",
  "notes": null,
  "attributes": [
    { "name": "Acabamento", "is_required": true,  "value_type": "single_select", "options": ["Fosco", "Brilhante"] },
    { "name": "Laminação", "is_required": false, "value_type": "single_select", "options": ["Soft Touch"] }
  ]
}
```

Corpo do **V-1**: idêntico, trocando as duas entradas de `attributes` por
`{"name":"Cores","is_required":true,"value_type":"single_select","options":["4/0"]}` e
`{"name":"Formato final","is_required":false,"value_type":"single_select","options":["90x48 mm"]}`.

> **Armadilha do `PUT` de substituição (medida).** O item 3 **tem** descrição
> (`Item de homologacao da SPEC GRAF-BASE-04.B.`, `description` **não** nula; `notes` é `NULL`). Enviar
> `"description": null` **apagaria** o texto, porque o `PUT` reescreve a linha inteira e `description` é
> `nullable`. Os campos do item devem ir **exatamente** como estão no banco: confirmar por
> `GET /api/v1/catalog/items/3` **imediatamente antes** de enviar, e conferir a descrição na resposta `200`.

Resposta esperada: `200` com `attributes_count: 2` e as **3** opções, criadas por
`syncAttributes`/`syncOptions` dentro da transação do `update` — mais **1** linha nova em `audit_log`
(`catalog_item.updated`).


---

## §6 — Mecanismos de escrita: o que existe, o que colide

### §6.1 M-1 — `PUT` no item existente (único caminho autorizado)

**Como funciona:** `PUT /api/v1/catalog/items/3` com `attributes[]` (§5.4); `syncAttributes` cria o que não tem
`id` e `syncOptions` cria as opções.
**Vantagem:** usa exatamente a superfície que o produto oferece à tela e à API; nada de SQL.
**Colisão:** regrava a linha do item (timestamps + auditoria) → viola o critério "nenhum registro preexistente
alterado" (§7.1). É o mecanismo do `D-2`.

### §6.2 M-2 — `POST` de item novo com características inline

**Como funciona:** `POST /api/v1/catalog/items` com um item novo (`code` livre, categoria 1) e `attributes[]`.
**Vantagem:** não toca em linha preexistente — o critério "preexistente" fica intacto.
**Colisão:** o item novo nasce sem ficha técnica → `0` versões ativas → **todo** `POST` de configuração
responde `422 configuration.item_without_active_version` (`resolveActiveVersion`, §3.3). Para torná-lo
configurável seria preciso criar ficha + versão + **ativar**; a ativação passa pelo portão de aptidão R-16
(etapas, operação, recurso e material com custo) e ainda acrescentaria uma nona versão ativa à linha de base do
DEV. É o `D-4`.

### §6.3 M-3 — `POST` do item novo **e** reaproveitar ficha existente

**Como funciona:** apontar uma ficha já ativa (ex.: 30, do item 3) para o item novo.
**Colisão:** `technical_sheets.catalog_item_id` é do item original; reatribuir a ficha **roubaria** a versão
ativa do item 3 e quebraria o item 3 para `FE-01-HOM-02`. Rejeitado — não é dado mínimo, é refatoração de
dado.

### §6.4 M-4 — SQL direto (`INSERT` em `catalog_item_attributes`/`catalog_attribute_options`)

**Colisão:** o encargo exige **mecanismo autorizado**; SQL manual contorna `assertAttributeContract`,
`resolveValueType`, a transação e a auditoria, e cria dado sem lastro em nenhuma superfície do produto.
Rejeitado. Também não haveria `position` coerente nem `updated_by`.

### §6.5 M-5 — Seeder dedicado / comando `artisan`

**Colisão:** exigiria **código novo** (arquivo de seed ou comando), proibido nesta fase. O `CoreModuleSeeder`
não cria catálogo; nenhum seeder do repositório cria atributos (§4.2). Rejeitado.

**Conclusão:** sobra **M-1** (com `D-2`/`D-3`) ou **M-2+M-4** (impraticável). Não há caminho que atenda
simultaneamente *"mecanismo autorizado"*, *"zero alteração de registro preexistente"* e *"dado operável"*.

---

## §7 — Impacto e reversibilidade da escrita

### §7.1 Pegada medida de M-1 no item 3

| Objeto | Antes (medido) | Depois do `PUT` | Natureza |
|---|---|---|---|
| `catalog_items` linha 3 | `updated_at = 2026-10-21 10:20:48`, `updated_by = 2` | `updated_at` = instante do `PUT`, `updated_by = 2` | **UPDATE em linha preexistente** |
| `catalog_item_attributes` | 0 | **2** | `INSERT` |
| `catalog_attribute_options` | 0 | **3** | `INSERT` |
| `audit_log` | 158 | **159** | `INSERT` (`catalog_item.updated`, `origin = 'api'`, antes/depois com `attributes_count 0 → 2`) |
| `technical_sheet_versions` | 12 (8 ativas) | **12 (8 ativas)** | inalterado — o catálogo não toca a ficha |
| `quote_item_configurations` | 0 | **0** | inalterado |

Nenhum outro item, ficha, variável, grupo, permissão ou usuário é tocado: a escrita é escopada por
`company_id = 2` e `catalog_item_id = 3`.

> **`D-HD-02` — armadilha de substituição (medida, não corrigida).** Como `PUT` reescreve a linha inteira e
> `description` é `nullable`, um payload com `"description": null` **apaga** o texto atual do item 3
> (`Item de homologacao da SPEC GRAF-BASE-04.B.`). O mesmo vale para `name`, `status`, `modality`, `unit` e
> `notes`. O payload do §5.4 já traz os valores reais, e a mitigação é `GET` antes do `PUT` + conferência na
> resposta `200`.

### §7.2 Reversibilidade — **defeito medido**

O caminho natural de desfazer seria `PUT` com `attributes: []`. Ele **não funciona hoje no DEV**:

```
$ docker exec gpros_grafica_dev_mysql … mysql -e "SELECT COUNT(*) FROM item_cost_effect_rule_options;"
ERROR 1146 (42S02) at line 1: Table 'gpros_grafica_dev.item_cost_effect_rule_options' doesn't exist
```

Fluxo do defeito (`CatalogItemService`, linhas 463–471 e 551–567):

```
syncAttributes → removableIds ≠ [] → assertAttributesNotReferenced(item, …)
              → assertOptionsNotReferenced(companyId, optionIds)
              → ItemCostEffectRuleOption::query()->where(…)->count()
              → QueryException (SQLSTATE 42S02)  →  sem tratamento  →  HTTP 500
```

Isto é: **criar** funciona (não há remoção, a guarda não roda), **remover** responde `500`. O dado de
homologação nasceria **não descartável** pela via autorizada. Registrado como **`D-HD-01`** (defeito de
ambiente, não de produto: o código está correto para o schema completo; o DEV é que tem 8 migrations
pendentes).

Saídas possíveis — todas fora do escopo desta fase:

| Saída | Custo | Observação |
|---|---|---|
| Aplicar `2026_11_05_120200` + `…120300` no DEV | baixo | é migration, **proibida** nesta fase; é a mesma dupla que o F4-HTTP precisa |
| Remover por `DELETE` manual | baixo | **proibido** (SQL de escrita) |
| Deixar o dado no DEV "para sempre" | zero | aceitável **se** o Gerente aceitar dado residual de homologação no DEV |

### §7.3 O que **não** é risco

Não há risco de: alterar ficha técnica, ativar versão, mexer em permissões, criar configuração, mover
`catalog_item_id` de ficha, ou afetar o item 5. O alcance do `PUT` é o item 3 e sua árvore (§7.1).


---

## §8 — Decisões requeridas (STOP) e recomendação

A execução é **um `PUT`** (§5.4) depois destas quatro respostas. Formato de resposta única: `D-1=a, D-2=sim,
D-3=b, D-4=V-2`.

### `D-1` — Qual item recebe o dado?

| Opção | Consequência |
|---|---|
| **(a) item 3 `HML04B-DIG`** *(recomendada)* | é o item do lado negativo da `FE-01-HOM-01`; 1 versão ativa; lote base milheiro |
| (b) item 5 `HML04B-LUM` | também elegível; 1 versão ativa; unidade — só muda a unidade exibida |
| (c) os dois | dobra a pegada (2 `UPDATE` + 2 eventos de auditoria) sem cobrir fluxo novo |

Itens **4** e **6** estão fora: `422 item_multiple_active_versions` (§2.3).

### `D-2` — Autoriza a única escrita possível (reescrever a linha do item)?

`D-2 = sim` aceita que `catalog_items.updated_at` mude e que **1** evento `catalog_item.updated` entre no
`audit_log` (§7.1) — não existe alternativa operável (`M-2`…`M-5`, §6). `D-2 = não` encerra a fase em STOP
permanente: o dado **não** pode ser criado sem essa escrita.

### `D-3` — Como tratar a irreversibilidade (`D-HD-01`)?

| Opção | Efeito |
|---|---|
| **(a) aceitar dado residual no DEV** | o dado fica; reversão quando as migrations 120200/120300 forem aplicadas |
| (b) autorizar aplicar as duas migrations pendentes **antes** | remove o `500` de remoção, mas é migration — fora do escopo desta fase; habilita também o F4-HTTP |
| (c) autorizar `DELETE` manual de reversão | contorna o mecanismo autorizado — **não recomendado** |

Sem resposta, o dado nasceria sem saída (`D-3` é o bloqueio mais duro depois de `D-2`).

### `D-4` — Qual vocabulário?

**`V-2`** (`Acabamento`: `Fosco`/`Brilhante`; `Laminação`: `Soft Touch`) — fecha **6 de 6** fluxos.
**`V-1`** (`Cores`: `4/0`; `Formato final`: `90x48 mm`) — só dado do DEV, fecha **5 de 6**.
**(c) outro vocabulário** — o Gerente informa nomes e valores; o payload é o mesmo (§5.4).

### Recomendação do executor

`D-1=a · D-2=sim · D-3=a · D-4=V-2` — é o menor conjunto que fecha os 6 fluxos, com pegada de **3 `INSERT` de
dado + 1 `INSERT` de auditoria + 1 `UPDATE` de timestamp** e **zero** alteração de ficha, versão, permissão ou
configuração. Se o Gerente quiser **zero** alteração de linha preexistente, o veredito correto é STOP
permanente e `FE-01-HOM-02` deve ser reescopada para os 3 fluxos que **não** dependem de atributo (§3.2).

---

## §9 — Contenção, validação e integridade da rodada

### §9.1 Checklist de contenção (todos verificados)

| # | Critério | Resultado |
|---|---|---|
| 1 | Nenhum `INSERT`/`UPDATE`/`DELETE` | **cumprido** — só `SELECT` |
| 2 | Nenhum arquivo de produto alterado | **cumprido** — nenhuma entrada de `backend/`/`frontend/` tocada nesta rodada; as 277 entradas herdadas incluem `CatalogItemService.php` (**+98** linhas, a guarda DD-01) com `mtime` de **11/11 08:36**, anterior à rodada |
| 3 | Nenhuma migration criada ou aplicada | **cumprido** — 100 aplicadas / 8 pendentes, inalterado |
| 4 | Nenhuma permissão alterada | **cumprido** — 20 concessões vivas do grupo 2, inalterado |
| 5 | Nenhum dado preexistente alterado | **cumprido** — `updated_at` dos itens 3 e 5 ainda `2026-10-21 10:20:48` |
| 6 | Nenhuma chamada HTTP de escrita | **cumprido** — nenhuma sessão iniciada |
| 7 | `frontend/` intocado | **cumprido** |
| 8 | Commit / push / deploy / build | **nenhum** |

### §9.2 Como "sem escrita" foi provado

- `catalog_item_attributes` e `catalog_attribute_options` seguem em **0** linhas;
- `catalog_items` linhas 3 e 5 com `updated_at` inalterado;
- `audit_log` segue em **158** linhas;
- `migrations` segue em **100** linhas;
- `quote_item_configurations`/`…_choices` seguem em **0**;
- nenhum processo `php artisan` de escrita executado nesta fase (só `mysql -e "SELECT …"`).

### §9.3 O que **não** foi validado (e por quê)

| Item | Motivo |
|---|---|
| `PUT` de fato (200 + árvore criada) | não autorizado neste turno (`D-2` em aberto) |
| Remoção pela API | impossível hoje (`D-HD-01`) — provado por `SELECT`, não por chamada |
| Homologação dos 6 fluxos | é `FE-01-HOM-02` — **não iniciada** por definição |
| Suíte/`tsc`/`build` | nada executável mudou; não havia regressão a medir |


---

## §10 — Pendências, não escopo e veredito

### §10.1 Pendências desta fase

| ID | Pendência | Bloqueia |
|---|---|---|
| **`HOM-DATA-01-P01`** | Responder `D-1`…`D-4` (§8) | **toda** a escrita desta fase |
| **`HOM-DATA-01-P02`** | `D-HD-01`: aplicar `2026_11_05_120200`/`…120300` no DEV (migration — outra fase) para tornar o dado removível | reversão do dado e F4-HTTP |
| **`HOM-DATA-01-P03`** | `FE-01-HOM-02` pode começar **agora** nos 3 fluxos que não dependem de atributo (§3.2); os outros 3 esperam esta fase | cronograma de HOM-02 |
| **`HOM-DATA-01-P04`** | Nenhum teste cobre `syncAttributes`/`syncOptions`; o primeiro `PUT` real será também a primeira execução do caminho | confiança na execução |
| **`HOM-DATA-01-P05`** | Se `D-2=não`, reescopar `FE-01-HOM-02` para os 3 fluxos sem atributo e registrar a limitação | aceite da homologação |
| **`HOM-DATA-01-P06`** | Itens 4 e 6 com 2+ versões ativas seguem hostis a `CB1-E03` (`422`) — herança da BASE-04.B, não desta fase | uso de outros itens em HOM-02 |

### §10.2 Não escopo (não iniciado)

`FE-01-HOM-02` · B2 · `CB1-E07`/`E08` · F4-HTTP · F5 · F6 · F7 · permissões · migrations · `frontend/` · commit.

### §10.3 Recomendação final

> **STOP** — `FE-01-HOM-02` **não** deve ser declarada bloqueada por inteiro, e esta fase **não** deve ser
> considerada concluída. O veredito é **STOP com plano pronto**: o dado mínimo está desenhado, justificado e
> com payload escrito (§5), mas **não pode ser gravado** sem as decisões `D-1`…`D-4` (§8), porque (i) o conteúdo
> é decisão comercial, (ii) o único caminho autorizado altera a linha do item e a auditoria, e (iii) o dado
> nasceria irreversível enquanto as duas migrations de regra de custo estiverem pendentes no DEV.
>
> **Próximo passo recomendado:** o Gerente responde `D-1=a · D-2=sim · D-3=a · D-4=V-2`; o executor roda **um
> `PUT`** (§5.4), mede a pegada real contra a prevista no §7.1 e entrega `HOM-DATA-01` como **CONCLUÍDO**; em
> paralelo, `FE-01-HOM-02` pode cobrir desde já rascunho, retomada e preservação de versão.


---

## Anexo A — Medições brutas (somente leitura)

```sql
-- identidade e linha de base
SELECT (SELECT COUNT(*) FROM companies) c, (SELECT COUNT(*) FROM users) u,
       (SELECT COUNT(*) FROM modules) m, (SELECT COUNT(*) FROM audit_log) a,
       (SELECT COUNT(*) FROM group_module_permissions WHERE group_id=2 AND deleted_at IS NULL) gm,
       (SELECT COUNT(*) FROM catalog_items) it;
-- → 1  1  24  158  20  5

-- catálogo
SELECT COUNT(*) FROM catalog_categories;          -- → 1
SELECT COUNT(*) FROM catalog_item_attributes;     -- → 0
SELECT COUNT(*) FROM catalog_attribute_options;   -- → 0

-- versões ativas por item (fichas não descartadas)
SELECT ts.catalog_item_id, COUNT(*) FROM technical_sheet_versions tv
  JOIN technical_sheets ts ON ts.id = tv.technical_sheet_id
 WHERE tv.status='active' AND ts.deleted_at IS NULL
 GROUP BY ts.catalog_item_id ORDER BY ts.catalog_item_id;
-- → 3:1   4:4   5:1   6:2

-- itens alvo
SELECT id, code, created_at, updated_at, created_by, updated_by FROM catalog_items WHERE id IN (3,5);
-- → 3 HML04B-DIG 2026-10-21 10:20:35 2026-10-21 10:20:48 2 2
-- → 5 HML04B-LUM 2026-10-21 10:20:35 2026-10-21 10:20:48 2 2

-- migrations
SELECT COUNT(*) FROM migrations;                  -- → 100
-- arquivos em migrations-core: 109 (108 migrations + README)

-- defeito D-HD-01
SELECT COUNT(*) FROM item_cost_effect_rule_options;
-- → ERROR 1146 (42S02): Table 'gpros_grafica_dev.item_cost_effect_rule_options' doesn't exist
```

Pendentes (8): `2026_11_05_120200_create_item_cost_effect_rules_table`,
`…120300_create_item_cost_effect_rule_options_table`, `…120400_create_quote_item_cost_snapshots_table`,
`…2026_11_11_120000_create_pricing_policies_table`, `…120100_create_pricing_policy_versions_table`,
`…120100_provision_commercial_pricing_policies_permission`, `…120200_create_pricing_policy_item_markups_table`,
`…120300_create_quote_item_price_snapshots_table`.

Conferência de que nenhuma escrita ocorreu — repetida **depois** de toda a investigação:

```
catalog_item_attributes 0 · catalog_attribute_options 0 · quote_item_configurations 0
quote_item_configuration_choices 0 · audit_log 158 · migrations 100
catalog_items.updated_at (itens 3 e 5) = 2026-10-21 10:20:48
```

## Anexo B — Referências de código

| Arquivo | Papel nesta fase |
|---|---|
| `backend/app/Modules/Commercial/Services/CatalogItemService.php` | `syncAttributes` (387), `syncOptions` (478), `assertOptionsNotReferenced` (551), `assertAttributesNotReferenced` (586) |
| `backend/app/Modules/Commercial/Requests/StoreCatalogItemRequest.php` | regras do payload (32–54); `UpdateCatalogItemRequest` herda todas |
| `backend/app/Modules/Commercial/Routes/api.php` | `POST`/`PUT` de itens com `commercial.catalog,create`/`,update` (49–76) |
| `backend/app/Modules/Commercial/Services/ItemConfigurationService.php` | `resolveActiveVersion` (544), `resolveChoices` (591) |
| `backend/app/Modules/Commercial/Services/ItemConfigurationOptionsService.php` | `/configurations/options`: itens ativos com ≥1 versão ativa |
| `backend/app/Modules/Commercial/Requests/StoreQuoteItemConfigurationRequest.php` | camada 1: `catalog_item_id` obrigatório, `choices` opcional (máx. 50) |
| `backend/app/Modules/Commercial/Support/ItemCostCodes.php` | 19 códigos `configuration.*` de §11.1 |
| `frontend/app/(main)/catalogo/CatalogItemForm.tsx` | edição da árvore pela tela (mesmo `PUT`) |

Ferramentas de investigação usadas: **`codegraph_explore`** (localização de `CatalogItemService`,
`ItemConfigurationService`, `ItemConfigurationOptionsService` e do caminho controller→serviço), leitura direta
de arquivos e `docker exec … mysql -e "SELECT …"` para medição.

## Anexo C — Declarações

1. **Nenhum registro foi criado, alterado ou removido** no banco `gpros_grafica_dev` nesta fase.
2. **Nenhum arquivo de produto** (backend, frontend, config, migration, seeder) foi alterado; o único arquivo
   criado é este relatório.
3. **Nenhuma migration** foi criada ou aplicada; as **8** pendentes seguem pendentes.
4. **Nenhuma permissão** foi concedida, revogada ou alterada.
5. **Nenhum commit, push, deploy ou build** foi executado.
6. `FE-01-HOM-02` **não foi iniciada**, e os 6 fluxos de §1.1 continuam sem homologação desta fase.
7. O defeito **`D-HD-01`** (remoção de atributo/opção → `500` por tabela ausente) e a armadilha
   **`D-HD-02`** (`PUT` de substituição apaga `description` se ela for enviada como `null`) foram **medidos**,
   não corrigidos: `D-HD-01` só se corrige por migration (fora do escopo) e `D-HD-02` é comportamento do
   contrato atual, mitigado no payload do §5.4.

