# GRAF-COM-B1-F2-09 — PERSISTÊNCIA L2 DO COMERCIAL (M1–M5 + MODELS) — RELATÓRIO

## 0. Controle do documento

| Item | Valor |
| --- | --- |
| Documento | `docs/reports/GRAF-COM-B1-F2-09-relatorio.md` |
| SPEC executada | **GRAF-COM-B1-F2-09** — persistência L2 do Comercial B1 (contratos **F2-01…F2-08**, arquitetura **GRAF-COM-B1-ARQ-02 R3**) |
| Fase | **F2** (schema + models) |
| Data da execução | **2026-11-05** (evidências entre 09:36 e 09:38, `-03`) |
| Ambiente | containers `gpros_grafica_tests_*` (banco **isolado** `gpros_grafica_tests`) e `gpros_grafica_dev_*` (**somente leitura**) |
| Banco alterado | **apenas** `gpros_grafica_tests` (batch **13**); `dev` **intocado** (0 tabelas, 0 migrations `2026_11_05`, último batch **15**) |
| Entregáveis | **5 migrations** + **4 models** = **9 arquivos**, **918 linhas** |
| Evidências | **12 arquivos** em `docs/reports/evidence/GRAF-COM-B1-F2/` |
| Veredito | **F2 IMPLEMENTADA — AGUARDANDO HOMOLOGAÇÃO** (§10) |

### 0.1 Ferramentas de análise utilizadas (`AGENTS.md`)

| Ordem | Ferramenta | Uso |
| --- | --- | --- |
| 1 | **`codegraph_explore`** (MCP) | descoberta dos 4 models novos e do padrão `scopeForCompany`/`TracksUserAudit` no módulo Commercial; retornou os arquivos na íntegra e o sinal **“⚠️ no covering tests found”** para os 4 — coerente com a ausência de teste automatizado nesta fase (§8) |
| 2 | `read_files` | leitura dos 5 migrations, dos 4 models, das migrations-base referenciadas (`catalog_items`, `technical_sheet_stages`, `technical_sheet_stage_materials`, `materials`, `productive_resources`, `users`, `companies`) e dos relatórios F2-02…F2-05 |
| 3 | `run_commands` | `php -l`, `php artisan migrate` / `migrate:rollback` / `migrate:status` no container runtime, consultas `information_schema` (somente leitura) e `infrastructure/tests/run-suites.sh suites` |

### 0.2 Convenção de marcadores

`[FATO]` medido e reproduzível · `[DECISÃO]` escolha registrada com dono · `[DIVERGÊNCIA]` afastamento declarado de documento anterior · `[PENDÊNCIA]` aberta para o Gerente ou fase seguinte · `[STOP]` condição que interromperia a fase.

---

## 1. Escopo executado

| Item do encargo | Situação |
| --- | --- |
| 5 migrations aditivas (`Schema::create` das 5 tabelas) | **entregues** (§2.1–§2.5) |
| Nenhuma tabela existente alterada | **cumprido** — 0 `Schema::table`, 0 `ALTER` |
| Nenhuma FK composta | **cumprido** — 30 FKs, **30** de uma coluna (V-03) |
| Models das tabelas | **4 de 5** entregues; o 5º (`ItemCostEffectRuleOption`) fica para a F4 por **F2-D01** (`[DIVERGÊNCIA]` §7 **D-3**) |
| Aplicação em banco **isolado** | **cumprido** — `gpros_grafica_tests`, batch **13** |
| `down()` executável | **cumprido** — `migrate:rollback --step=5` removeu tudo (§5.3) |
| Prova de comportamento do schema | **cumprida** — smoke transacional **34/34** (§5.4) e controle negativo **2/2** (§6) |
| Suíte oficial sem regressão | **cumprida** — `unit 31/409 · feature 249/4.061 · full 280/4.470`, `steps_failed=0` (§5.7) |
| Banco de **dev** | **não tocado** (§5.6) |
| Escrita de aplicação (services, controllers, rotas, requests, presenters, factories) | **não feita** — fora do escopo (§8) |
| `frontend/`, dependências, seeders, permissões | **não tocados** (§2.7) |
| Commit / push / deploy / build | **nenhum** |
| Fases **F3–F7** | **não iniciadas** |

---

## 2. Entregáveis técnicos

Todos os arquivos estão em `backend/`; os 5 migrations em **`backend/database/migrations-core/`** (fluxo único do produto, SPEC M3.2), timestamps `2026_11_05_1200xx` **espaçados em 100 s** para ordem determinística.

### 2.1 M1 — `2026_11_05_120000_create_quote_item_configurations_table.php` (80 linhas)

Cabeçalho da configuração do item personalizável (**ARQ-02 §9.2**).

| Grupo | Colunas |
| --- | --- |
| Chave | `id` |
| Fronteira multiempresa | `company_id` → `companies` **`cascade`** (FK-01) |
| Origem | `catalog_item_id` → `catalog_items` **`restrict`** (FK-02); `technical_sheet_version_id` → `technical_sheet_versions` **`restrict`** (FK-03) — a versão **pinada na criação** não pode desaparecer |
| Estado | `status` `varchar(20)` default `'draft'`; `linked_to_quote_item` `boolean` default `false`; `archived_at` `timestamp` NULL |
| Medidas | `width_m` / `height_m` `decimal(10,4)` **NULL** (obrigatoriedade é regra do item — §8.2 item 7) |
| Auditoria | `created_by` / `updated_by` **NULL** + **`nullOnDelete`** (FK-04/FK-05); `created_at` / `updated_at` **`timestamp` NOT NULL** |
| Índices | `quote_item_configurations_company_item_index` (`company_id`,`catalog_item_id`); `quote_item_configurations_company_status_index` (`company_id`,`status`) |

`[FATO]` **13 colunas, 8 `NOT NULL` / 5 `NULL`, 5 FKs, 2 índices.** **Sem** coluna de custo/preço (DA-03 / §4.9 proibição 1) e **sem** `unique (company_id, id)` (alternativa **C** da F2-05).

### 2.2 M2 — `2026_11_05_120100_create_quote_item_configuration_choices_table.php` (83 linhas)

Uma linha por característica técnica escolhida (**ARQ-02 §9.3**).

| Grupo | Colunas |
| --- | --- |
| Chave | `id` |
| Fronteira | `company_id` → `companies` **`cascade`** (FK-06) |
| Vínculo | `quote_item_configuration_id` → `quote_item_configurations` **`cascade`** (FK-07) — o único `ON DELETE` escrito pela própria ARQ-02 |
| Catálogo | `catalog_item_attribute_id` **`restrict`** (FK-08); `catalog_attribute_option_id` **NULL** + **`restrict`** (FK-09) |
| Valor | `value_text` `varchar(255)`; `value_number` `decimal(15,4)`; `value_boolean` `boolean` — **as três NULL** (a invariante “exatamente uma coluna por `value_type`” é do serviço — NUL-06, sem `CHECK`) |
| Tempo | `created_at` / `updated_at` **NOT NULL** |
| Unicidade | `unique (quote_item_configuration_id, catalog_item_attribute_id)` → `..._config_attribute_unique` |
| Índice | `..._company_attribute_index` (`company_id`,`catalog_item_attribute_id`) |

`[FATO]` **10 colunas, 6 `NOT NULL` / 4 `NULL`, 4 FKs, 1 `unique`, 1 índice.** **Três nomes de FK explícitos** (`..._configuration_foreign`, `..._attribute_foreign`, `..._option_foreign`) porque os automáticos medem **68 / 66 / 68** caracteres e estouram o limite de **64** do MySQL 8.0 (F2-03 **C-02**) — ver defeito **D-1** (§7).

### 2.3 M3 — `2026_11_05_120200_create_item_cost_effect_rules_table.php` (123 linhas)

Regra “condição → efeito” sobre a **composição** do item (**ARQ-02 §9.4**). Nenhuma coluna monetária: o efeito é estrutural (troca de material, quantidade, recurso extra, etapa adicional).

| Grupo | Colunas |
| --- | --- |
| Chave / fronteira | `id`; `company_id` **`cascade`** (FK-10) |
| Origem | `catalog_item_id` **`restrict`** (FK-11); `technical_sheet_version_id` **`cascade`** (FK-12) — `[DIVERGÊNCIA]` aprovada (§3.4) |
| Identidade | `code` `varchar(40)`; `name` `varchar(120)`; `is_active` default `true`; `precedence` `unsignedSmallInteger` **sem default** |
| Condição | `condition_type` `varchar(40)`; `catalog_item_attribute_id` (FK-13); `compare_option_id` (FK-14); `compare_number_min` / `compare_number_max` `decimal(15,4)`; `compare_boolean`; `measure_field` `varchar(20)` |
| Efeito — alvo | `effect_type` `varchar(40)`; `target_stage_id` (FK-15); `target_material_link_id` (FK-16); `stage_key` `varchar(40)` |
| Efeito — valor | `value_material_id` (FK-17); `value_resource_id` (FK-18); `consumption_source` `varchar(10)`; `value_quantity` `decimal(12,4)`; `value_unit` `varchar(20)`; `factor_material_unit` / `factor_base_unit` `decimal(16,6)`; `value_minutes` `decimal(10,4)`; `quantity` `decimal(10,4)`; `is_primary`; `effect_payload` `json` |
| Texto / auditoria | `notes` `varchar(255)`; `created_by` / `updated_by` **NULL** + `nullOnDelete` (FK-19/FK-20); `created_at` / `updated_at` **NOT NULL** |
| Unicidade | `..._company_item_version_code_unique`; `..._company_item_version_precedence_unique` |
| Índice | `..._company_item_version_active_index` (`company_id`,`catalog_item_id`,`technical_sheet_version_id`,`is_active`) |

`[FATO]` **35 colunas, 12 `NOT NULL` / 23 `NULL`, 11 FKs, 2 `unique`, 1 índice.** As **23** condicionais são NULL por desenho (**NUL-04**): os 9 `effect_type` × 7 `condition_type` compartilham a mesma forma de linha.

### 2.4 M4 — `2026_11_05_120300_create_item_cost_effect_rule_options_table.php` (67 linhas)

Tabela de apoio do efeito `attribute_option_in` (**F2-02**, ARQ-02 §9.1.1).

| Coluna | Definição |
| --- | --- |
| `id` | PK |
| `company_id` | NOT NULL, `companies` **`cascade`** (FK-21) |
| `item_cost_effect_rule_id` | NOT NULL, `item_cost_effect_rules` **`cascade`** (FK-22) |
| `catalog_attribute_option_id` | NOT NULL, `catalog_attribute_options` **`restrict`** (FK-23 — **DD-01**) |
| `created_at` / `updated_at` | **NOT NULL** |
| `unique` | `item_cost_effect_rule_options_rule_option_unique` (`item_cost_effect_rule_id`,`catalog_attribute_option_id`) |
| índice | `item_cost_effect_rule_options_company_option_index` (`company_id`,`catalog_attribute_option_id`) |

`[FATO]` **6 colunas, 6 `NOT NULL` / 0 `NULL`, 3 FKs, 1 `unique`, 1 índice.** Nome explícito `item_cost_effect_rule_options_option_foreign` (automático = **65** > 64). **Sem model nesta fase** (`[DIVERGÊNCIA]` **D-3**, §7).

### 2.5 M5 — `2026_11_05_120400_create_quote_item_cost_snapshots_table.php` (95 linhas)

Fotografia **append-only** do custo (**ARQ-02 §6.2/§9.5**): composição efetiva, insumos com custo congelado e envelope do motor. Depois de gravado é a verdade do orçamento; a correção é um **novo** snapshot com `supersedes_id`, nunca `UPDATE`.

| Grupo | Colunas |
| --- | --- |
| Fronteira | `company_id` **`cascade`** (FK-24) |
| Origem (todas `restrict`) | `quote_item_configuration_id` (FK-25), `catalog_item_id` (FK-26), `technical_sheet_id` (FK-27), `technical_sheet_version_id` (FK-28) |
| Entrada | `quantity` `decimal(12,4)` NOT NULL; `composition_hash` `char(64)` NOT NULL |
| Conteúdo (5 JSON, NOT NULL sem default — NUL-09) | `applied_rules`, `substitutions`, `measures`, `insumos`, `blockers` |
| Envelope (3 nulos em conjunto — NUL-10) | `cost_hash` `char(64)` NULL; `result` `json` NULL; `calculated_at` `timestamp` NULL |
| Auditoria / linhagem | `created_by` NULL + `nullOnDelete` (FK-29); `supersedes_id` → própria tabela NULL + `nullOnDelete` (FK-30) |
| Tempo | **apenas** `created_at` NOT NULL — **sem `updated_at`** (**F2-D07**) |
| Índices | `..._company_configuration_index`, `..._company_item_index`, `..._company_hash_index` |

`[FATO]` **19 colunas, 14 `NOT NULL` / 5 `NULL`, 7 FKs, 0 `unique`, 3 índices.** Os `restrict` de origem são **ativos** (não inertes): `technical_sheets` e `technical_sheet_versions` têm exclusão física no repositório.

### 2.6 Models (4 arquivos, 470 linhas)

| Model | Tabela | Trait de auditoria | `$attributes` (espelho do default) | Casts destacados | Relações |
| --- | --- | --- | --- | --- | --- |
| `QuoteItemConfiguration` (119) | `quote_item_configurations` | **`TracksUserAudit`** (`created_by`/`updated_by` existem) | `status = draft`, `linked_to_quote_item = false` | `decimal:4` nas medidas, `boolean`, `datetime` | `company`, `catalogItem`, `technicalSheetVersion`, `choices()` (`orderBy id`), `costSnapshots()`; helpers `isArchived()` |
| `QuoteItemConfigurationChoice` (76) | `quote_item_configuration_choices` | **nenhuma** (a tabela não tem autoria) | — | `decimal:4`, `boolean` | `company`, `configuration`, `attribute`, `option`; helper `usesOption()` |
| `ItemCostEffectRule` (155) | `item_cost_effect_rules` | **`TracksUserAudit`** | `is_active = true` | `integer` em `precedence`, `decimal:4/6`, `array` em `effect_payload` | `company`, `catalogItem`, `technicalSheetVersion`, `attribute`, `compareOption`, `targetStage`, `targetMaterialLink`, `valueMaterial`, `valueResource` |
| `QuoteItemCostSnapshot` (120) | `quote_item_cost_snapshots` | **nenhuma** — o trait gravaria `updated_by`, coluna inexistente | — | `decimal:4`, `array` nos 6 JSON, `datetime` | `company`, `configuration`, `catalogItem`, `technicalSheet`, `technicalSheetVersion`, `supersedes`; `const UPDATED_AT = null`; helper `hasResult()` |

Os 4 expõem **`scopeForCompany(Builder, int $companyId)`** no mesmo formato de `CatalogItem` — `company_id` é fronteira e nenhuma leitura deve dispensá-lo. Nenhum model inventa vocabulário fechado (`condition_type`, `effect_type`, `status` do snapshot ficam com a camada funcional — F4/F5).

`[FATO]` `codegraph_explore` sinalizou **“no covering tests found”** para os 4 models — esperado: a fase não entrega teste automatizado (ver §8 e §9 **F2-P03**).

### 2.7 Arquivos que **não** foram tocados

| Área | Situação |
| --- | --- |
| `frontend/` | **intocado** |
| Tabelas existentes (incluindo as **15** com `unique (company_id, id)`) | **intocadas** — nenhum `ALTER` |
| `services`, `controllers`, `requests`, `routes`, `presenters`, `factories`, `policies` | **nenhum criado/alterado** |
| `CoreModuleSeeder` / permissões / `module.permission` | **intocados** |
| `composer.json` / `package.json` / lockfiles | **intocados** (nenhuma dependência) |
| `GRAF-COM-B1-ARQ-02.md` e relatórios F2-01…F2-08 | **não editados** (citados como contrato) |
| `infrastructure/` | **intocado** |

---

## 3. Decisões aplicadas

### 3.1 F2-02 (M4) — alternativa de isolamento **B** e 6 colunas todas `NOT NULL`

FKs **simples** com validação de pertencimento na **L2** (serviço), não FK composta; a alternativa **A** (FK composta `(company_id, id)`) exigiria `ALTER` em tabela existente e foi descartada. Aplicado exatamente como decidido, inclusive **sem** o quinto model (§7 **D-3**) e **sem** `unique (company_id, id)`.

### 3.2 F2-03 (FKs) — 30 FKs, 16 `restrict` / 8 `cascade` / 6 `set null`

| Política | FKs | Onde |
| --- | --- | --- |
| `cascade` (8) | FK-01, FK-06, FK-07, FK-10, FK-12, FK-21, FK-22, FK-24 | 5 `company_id` + configuração→choices + versão→regras + regra→options |
| `restrict` (16) | FK-02, FK-03, FK-08, FK-09, FK-11, FK-13…FK-18, FK-23, FK-25…FK-28 | origens de snapshot, catálogo e alvos de efeito |
| `set null` (6) | FK-04, FK-05, FK-19, FK-20, FK-29, FK-30 | 5 colunas de autoria + `supersedes_id` |

Nenhuma coluna `NOT NULL` é alvo de `set null`; **nenhuma FK ficou sem política** (condição de aceite do encargo §6 da F2-03).

### 3.3 F2-04 (nulabilidade) — 46 `NOT NULL` / 37 `NULL`, zero `CHECK`, zero backfill

Aplicado NUL-00…NUL-11. Dois pontos que **exigiram** escrita explícita em vez do helper:

1. **`timestamps()` não foi usado.** O helper cria `created_at`/`updated_at` **nullable**; a matriz ratificada exige **NOT NULL** (NUL-00 item 4). As colunas são declaradas como `$table->timestamp(...)`.
2. **`result`, `cost_hash` e `calculated_at` são `NULL`** (decisão **P-01** ratificada): o motor devolve `result: null` quando bloqueado, e proibir o nulo impediria registrar orçamento bloqueado. A invariante “os três nulos **ou** os três preenchidos” é de **F5**.

### 3.4 F2-03 §6.1 — `M3.technical_sheet_version_id` com `cascade` (divergência aprovada)

A política geral manda `restrict` nas origens. Para as **regras** aplica-se a exceção registrada na F2-03 §6.1: a regra **pertence** à versão da ficha (não é referência histórica de orçamento) e deve desaparecer com ela. Nos **snapshots** (M5) a mesma coluna permanece **`restrict`** — ali é história.

### 3.5 F2-05 (índices) — alternativa **C**: o par `(company_id, id)` **não** é criado

Nenhuma das 5 tabelas recebe `unique (company_id, id)` **nem** `index (company_id, id)`: 0 consumidores declarados na L2 e nenhuma FK composta que o exija. **Aplicado** conforme a recomendação, com a ratificação da emenda ainda pendente (**F2-D04-P01** → §9 **F2-P01**). Foram mantidos índices **com função**: `company_id` como prefixo em todas as tabelas (V-02: 2/1/3/1/3).

### 3.6 F2-D07 — M5 **sem** `updated_at`

Tabela append-only: não existe `PUT`. Consequências no model: `const UPDATED_AT = null` (mantém o `created_at` automático e remove a coluna ausente do `INSERT`) e **sem** `TracksUserAudit` (o trait gravaria `updated_by`). O `created_by` é preenchido pelo escritor (F5).

### 3.7 F2-D01 / DD-01 — `restrict` na opção do catálogo

`item_cost_effect_rules.catalog_attribute_option_id`, `compare_option_id` e `item_cost_effect_rule_options.catalog_attribute_option_id` usam **`restrict`**: opção em uso **não** pode ser apagada do catálogo (o produto apaga opções fisicamente). O efeito é **fail-closed** interino — o catálogo precisa da guarda **DD-01** (validar antes de excluir) na fase que o escrever. **Fora do escopo do schema.**

### 3.8 `$attributes` espelhando `default` do schema (2 models)

`QuoteItemConfiguration` (`status = draft`, `linked_to_quote_item = false`) e `ItemCostEffectRule` (`is_active = true`) declaram `$attributes` com o mesmo valor do `default` da coluna. Sem isso, uma instância recém-criada em memória reportaria `null` até o `fresh()`, e o serviço de escrita (**F4**) decidiria com estado irreal. Os demais defaults (`created_at`, etc.) são do banco e não precisam de espelho.

---

## 4. Conformidade com as matrizes ratificadas

### 4.1 Colunas — F2-04 × medido (`information_schema.columns`)

| Tabela | F2-04 | Medido | `NOT NULL` | `NULL` |
| --- | --- | --- | --- | --- |
| `quote_item_configurations` | 13 | **13** | 8 | 5 |
| `quote_item_configuration_choices` | 10 | **10** | 6 | 4 |
| `item_cost_effect_rules` | 35 | **35** | 12 | 23 |
| `item_cost_effect_rule_options` | 6 | **6** | 6 | 0 |
| `quote_item_cost_snapshots` | 18 | **19** | 14 | 5 |
| **Total** | **82** | **83** | **46** | **37** |

`[FATO]` A única diferença (**+1 coluna em M5, +1 `NOT NULL`**) é **`created_at`**, criada porque a F2-D07 decidiu manter `created_at` e remover `updated_at`; a F2-04 havia deixado os dois de fora da contagem, aguardando a F2-D07 (§9 da F2-04, P-06). **Nenhuma coluna foi criada, removida ou reinterpretada por decisão desta fase** → defeito **D-2** (§7), sem impacto de contrato.

### 4.2 FKs — F2-03 × medido (`information_schema.referential_constraints`)

| Política | Esperado (F2-03 §2.6) | Medido |
| --- | --- | --- |
| `CASCADE` | 8 | **8** |
| `RESTRICT` | 16 | **16** |
| `SET NULL` | 6 | **6** |
| **Total** | **30** | **30** |

`ON UPDATE` é **`NO ACTION`** em todas as 30 (nenhuma cascata de atualização). Maior nome de constraint: **62** caracteres (`item_cost_effect_rule_options_item_cost_effect_rule_id_foreign`) — dentro do limite de 64, com margem de 2.

### 4.3 Índices e unicidade

| Classe | Medido |
| --- | --- |
| `UNIQUE` de negócio (`non_unique = 0`, fora da PK) | **4** — M2 `config_attribute_unique`, M3 `code_unique`, M3 `precedence_unique`, M4 `rule_option_unique` |
| `UNIQUE` declaradas (`table_constraints`) | **4** |
| Índices não únicos | **31** (8 declarados + 23 gerados pelas FKs cujo prefixo não é coberto) |
| `unique (company_id, id)` | **0** |

### 4.4 Verificações V-01…V-04 da F2-05 (§9.2)

| # | Critério | Resultado |
| --- | --- | --- |
| **V-01** | Nenhum índice com colunas exatamente `(company_id, id)` | **PASS** (0 linhas) |
| **V-02** | Cada tabela com ≥ 1 índice iniciado por `company_id` | **PASS** — 2 / 1 / 3 / 1 / 3 |
| **V-03** | Todas as FKs simples (1 coluna) | **PASS** — 30/30, **0** compostas |
| **V-04** | `company_id` obrigatório nas 5 | **PASS** — `is_nullable = NO` nas 5 |
| V-05 | Isolamento por aplicação (`VerifiesCompanyIsolation`) | **não executável** nesta fase — não existe endpoint/rota (§9 **F2-P04**) |

---

## 5. Execução e evidências

Toda a execução ocorreu em **containers do runtime** (`docker exec`), nunca no host, e **somente** contra o banco de testes isolado `gpros_grafica_tests`.

### 5.1 Lint — `01-lint.txt` (2026-11-05 09:36:53)

`php -l` nos **9 arquivos**: **9/9** `No syntax errors detected`.

### 5.2 Aplicação — `02-migrate-status.txt` (09:37:46)

`php artisan migrate:status` (recorte `2026_11_05`) e `SELECT migration, batch FROM migrations` mostram as **5** linhas em **batch 13**, todas `Ran`. Nenhuma outra migration foi criada ou reaplicada.

### 5.3 `down()` e reaplicação — `07-rollback-reaplicacao.txt` (09:37:03)

| Passo | Resultado |
| --- | --- |
| `migrate:rollback --step=5 --force` | as 5 revertidas (66,51 / 20,23 / 76,89 / 17,09 / 21,18 ms), na ordem inversa correta |
| Estado após rollback | **`tabelas_restantes=0`**, **`migrations_11_05=0`** |
| `migrate --force` | as 5 reaplicadas (340,90 / 281,03 / 824,41 / 165,62 / 455,05 ms) |

`[FATO]` Os `down()` são **`Schema::dropIfExists`** apenas: **nenhum dado de outra tabela é apagado**, e o rollback não falha com registros presentes.

### 5.4 Smoke transacional — `06-smoke-transacional.txt` (09:37:38)

Executado por `php artisan tinker --execute` com `APP_ENV=testing`; o script roda em **transação** e o `finally` garante `ROLLBACK` mesmo em exceção. **`RESUMO 34/34 checagens OK`**, `RESIDUO_F2=0 RESIDUO_APOIO=0`.

| Bloco | Checagens | Prova |
| --- | --- | --- |
| M1 (7) | `status` default `draft` (memória **e** banco), `linked_to_quote_item` default `false`, cast `decimal:4`, `created_at`/`updated_at`, `created_by` honrado | `$attributes` + defaults funcionam |
| M2 (6) | `usesOption()` **true/false**, cast `decimal:4`, `value_text`, **unique (config, atributo) barra duplicata**, `choices` carrega 3 | unicidade e cast corretos |
| M3 (6) | `is_active` default `true`, casts `decimal:4`/`decimal:6`, `effect_payload` como array, `targetMaterialLink` = 2192, **unique de precedência barra duplicata** | relação e unicidade compostas |
| M4 (2) | opção criada, **unique (regra, opção) barra duplicata** | apoio íntegro |
| M5 (9) | `created_at` gravado, **`updated_at` ausente no model**, cast `array`, `quantity` `"1000.0000"`, snapshot **bloqueado** com `[null,null,null]` em `result`/`cost_hash`/`calculated_at`, `supersedes` carrega o anterior, `created_by` nulo aceito, `hasResult()` coerente | NUL-09/NUL-10 e append-only |
| **`ON DELETE` (4)** | **`RESTRICT`** apaga configuração com snapshot ⇒ **falha**; **`CASCADE`** regra→`rule_options` ⇒ **0**; **`CASCADE`** configuração→`choices` ⇒ **0**; **`RESTRICT`** preserva a versão da ficha ⇒ **1** | as políticas de F2-03 são **efetivas** |

`[FATO]` O smoke exercita as 4 políticas **nas duas direções** (o que apaga e o que barra) e prova que `updated_at` **não** é enviado no `INSERT` do snapshot.

### 5.5 Medição do schema — `03`, `04`, `05`

| Arquivo | Fonte | Conteúdo |
| --- | --- | --- |
| `03-schema-colunas.txt` | `information_schema.columns` | 83 linhas — tipo, `is_nullable`, `column_default`, `extra` das 5 tabelas |
| `04-schema-fks.txt` | `information_schema.referential_constraints` + `key_column_usage` | as 30 FKs com `delete_rule` e `on_update` |
| `05-schema-indices.txt` | `information_schema.statistics` + `table_constraints` | 4 `UNIQUE` de negócio, 31 índices não únicos, ordem das colunas |

### 5.6 Banco de dev **não** tocado — `10-dev-nao-tocado.txt` (09:36:58)

`dev_tabelas_f2=0` · `dev_migrations_11_05=0` · `dev_ultimo_batch=15`.

`[FATO]` A verificação foi feita **no mesmo instante** da aplicação no banco de testes; o último batch de dev (15) é anterior e não contém nenhuma migration `2026_11_05`. A aplicação das migrations no `dev` é **ato de deploy** e permanece fora desta fase.

### 5.7 Suíte oficial — `09-suites.txt`

`infrastructure/tests/run-suites.sh suites` (execução serial, estado final):

| Suíte | Resultado |
| --- | --- |
| unit | `EXIT=0` — `OK (31 tests, 409 assertions)` — 3 s |
| feature | `EXIT=0` — `OK (249 tests, 4.061 assertions)` — 17 s |
| full | `EXIT=0` — `OK (280 tests, 4.470 assertions)` — 14 s |
| **Resumo** | **`steps_failed=0 suite_exit=0 suites_ran=1`** |

`[FATO]` Números **idênticos** à linha de base do F3 (`31/409 · 249/4.061 · 280/4.470`): **zero regressão e zero teste novo** — a fase não acrescenta teste automatizado (§8) e não altera código de aplicação.

### 5.8 Inventário — `11-inventario-arquivos.txt` (09:38:18)

`wc -l` = **918** linhas (80 + 83 + 123 + 67 + 95 migrations = **448**; 119 + 76 + 155 + 120 models = **470**). Os **9** SHA-256 finais estão registrados e são **os mesmos** do bloco “antes” do controle negativo (§6.4). `git status --porcelain` mostra os 9 como **`??`** (arquivos novos, **não** commitados).

### 5.9 Conformidade F2-05 — `12-conformidade-f2-05.txt` (09:38:58)

**V-01 PASS** · **V-02 PASS** (2/1/3/1/3 índices iniciados por `company_id`) · **V-03 PASS** (30 FKs, 30 simples, **0** compostas) · **V-04 PASS** (`company_id` `NO` nas 5).

### 5.10 Índice das evidências

| Arquivo | Bytes | O que prova |
| --- | --- | --- |
| `01-lint.txt` | 1.077 | sintaxe dos 9 arquivos |
| `02-migrate-status.txt` | 1.351 | as 5 no batch 13 |
| `03-schema-colunas.txt` | 10.334 | 83 colunas, nulabilidade, defaults |
| `04-schema-fks.txt` | 7.288 | 30 FKs com `delete_rule` |
| `05-schema-indices.txt` | 8.312 | 4 uniques + índices |
| `06-smoke-transacional.txt` | 5.203 | comportamento real (34/34) |
| `07-rollback-reaplicacao.txt` | 1.191 | `down()` limpo e reaplicação |
| `08-controle-negativo.txt` | 7.725 | 2 mutações → 2 detecções + restauração |
| `09-suites.txt` | 341 | suíte oficial sem regressão |
| `10-dev-nao-tocado.txt` | 154 | `dev` intocado |
| `11-inventario-arquivos.txt` | 3.125 | linhas, hashes e `git status` |
| `12-conformidade-f2-05.txt` | 2.105 | V-01…V-04 |

### 5.11 Reconferência final independente (após a redação deste relatório)

`[FATO]` Consulta refeita ao vivo nos dois bancos, para garantir que o estado do relatório é o estado do sistema:

| Verificação | `gpros_grafica_tests` | `gpros_grafica_dev` |
| --- | --- | --- |
| 5 tabelas existem | **5** | **0** |
| migrations `2026_11_05_12*` | **5**, todas em **batch 13** | **0** |
| último batch | **13** | **15** |
| `UNIQUE` de negócio (fora da PK) | **4** (0+1+2+1+0) | — |
| índices não únicos | **31** (6+3+11+2+9) | — |

`[FATO]` Os 9 arquivos permanecem com os mesmos SHA-256 de `11-inventario-arquivos.txt` (nenhuma mutação residual do controle negativo) e `git status` mostra os 9 como `??`, sem nenhum arquivo temporário (`/tmp/gpros-f2-*`) sob o repositório.


---

## 6. Controle negativo — `08-controle-negativo.txt`

Objetivo: provar que o smoke de **34/34** não é tautológico, isto é, que ele **detecta** schema divergente do contrato **F2-03**.

### 6.1 Procedimento

| Passo | Ação |
| --- | --- |
| 1 | `shasum -a 256` dos **9** arquivos (linha de base, gravada em `/tmp/gpros-f2-shasum-antes.txt`) |
| 2 | **NC-1**: em M2, o FK `quote_item_configuration_choices_configuration_foreign` de `->cascadeOnDelete()` para `->restrictOnDelete()` |
| 3 | **NC-2**: em M3, a `unique` de precedência rebaixada para `index` **não único** (mesmo nome) |
| 4 | `migrate:rollback --step=5` + `migrate` com os arquivos mutados |
| 5 | Prova de que a mutação **chegou ao schema** (`information_schema`) |
| 6 | Execução do smoke **sem alteração** e coleta do log de falha |
| 7 | Restauração + `shasum -a 256 -c` (byte a byte) + `migrate:rollback`/`migrate` + smoke novamente |

### 6.2 Prova de que as mutações atingiram o schema efetivo

| Consulta | Linha de base | Com mutação |
| --- | --- | --- |
| `referential_constraints` do FK de `configuration` | **`CASCADE`** (`04-schema-fks.txt`) | **`RESTRICT`** |
| `statistics.non_unique` do índice de precedência | **`0`** = UNIQUE (`05-schema-indices.txt`) | **`1`** = índice comum |

### 6.3 Detecção (2 mutações → 2 detecções)

| Mutação | Forma de detecção | Saída |
| --- | --- | --- |
| **NC-2** (unique → index) | **falha explícita** da checagem | `[FALHA] M3 unique precedence por item/versao => false` |
| **NC-1** (cascade → restrict) | **aborto por exceção de integridade** na checagem `CASCADE: apagar configuracao remove choices` | `SQLSTATE[23000] … 1451 Cannot delete or update a parent row` em `delete from quote_item_configurations where id = 2` |

`[FATO]` O `finally` do script rodou **mesmo em exceção**: `RESIDUO_F2=0 RESIDUO_APOIO=0` — o controle negativo **não deixou resíduo** no banco.

### 6.4 Restauração provada

`shasum -a 256 -c /tmp/gpros-f2-shasum-antes.txt` → **9/9 `OK`**; `migrate:rollback --step=5` + `migrate` limpos; o smoke volta a **`RESUMO 34/34 checagens OK`**. Os hashes finais de `11-inventario-arquivos.txt` são **idênticos** aos da linha de base.

`[FATO]` Conclusão: **as 34 checagens do §5.4 são sensíveis ao contrato de F2-03 e F2-05** — a evidência positiva não é circular.

---

## 7. Defeitos encontrados na própria entrega

### D-1 — Nome automático de FK acima de 64 caracteres (bloqueante na primeira execução)

`[FATO]` Na primeira aplicação, M2 falhou ao criar as FKs: os nomes automáticos medem **68** (`quote_item_configuration_choices_quote_item_configuration_id_foreign`), **66** (`…_catalog_item_attribute_id_foreign`) e **68** (`…_catalog_attribute_option_id_foreign`) caracteres, acima do limite de **64** do MySQL 8.0. Como **DDL no MySQL não é transacional**, a tabela ficou criada **sem as FKs** (tabela “órfã”), e a reaplicação passou a acusar “table already exists”.

| Correção | Detalhe |
| --- | --- |
| Nomes explícitos | `quote_item_configuration_choices_configuration_foreign` (54), `quote_item_configuration_choices_attribute_foreign` (50), `quote_item_configuration_choices_option_foreign` (47) e, em M4, `item_cost_effect_rule_options_option_foreign` (44) |
| Limpeza | `DROP TABLE` da tabela órfã seguido de `migrate` limpo |
| Prevenção | maior nome final hoje = **62** (`item_cost_effect_rule_options_item_cost_effect_rule_id_foreign`) — margem de **2** caracteres; qualquer coluna nova nessas tabelas precisa de nome explícito se o automático passar de 64 |

`[PENDÊNCIA]` **F2-P05**: a SPEC não traz regra de nomenclatura para o caso; o padrão adotado (sufixo `_foreign` com o nome lógico da coluna) deve ser **ratificado** para as próximas tabelas do Comercial.

### D-2 — Divergência de contagem na matriz F2-04 (82 → 83 colunas)

`[FATO]` A F2-04 contava **82** colunas e **45** `NOT NULL`; o schema tem **83** e **46**. A diferença é **exatamente** `quote_item_cost_snapshots.created_at`, que a F2-04 deixou fora da contagem pendente da **F2-D07** (P-06 daquela fase). Com a F2-D07 decidida (mantém `created_at`, remove `updated_at`), a coluna existe e é `NOT NULL`. **Nenhuma coluna a mais foi criada por escolha desta fase**; a emenda da matriz é a **F2-P02**.

### D-3 — Quinto model não entregue (decisão preservada)

`[DIVERGÊNCIA]` `ItemCostEffectRuleOption` (M4) **não** foi modelado, conforme **F2-D01** (item C2 aberto). Consequência prática: a tabela é atingida **apenas** por SQL/query builder; o smoke a exercitou assim. Risco: em **F4** a primeira escrita precisa criar o model — **F2-P06**.

### D-4 — Protocolo do smoke: falha de FK **aborta** antes do `RESUMO`

`[FATO]` No NC-1, a exceção de integridade interrompeu o script **antes** da linha `RESUMO`, de modo que a única linha `[FALHA]` visível foi a do NC-2. **Não houve falso verde** (o `artisan` saiu com erro e o log foi transcrito integralmente), mas o protocolo passou a exigir a leitura de **`RESUMO` + linhas `[FALHA]` + exceção** — nunca só do resumo. Registrado como observação de método, no mesmo espírito do **D-2 do F3**.

### Sem defeito — script de smoke não versionado

`[PENDÊNCIA]` `/tmp/gpros-f2-smoke.php` **não é versionado** (**F2-P03**): a evidência `06` é reproduzível apenas pela transcrição. Nenhum arquivo temporário foi gravado em `docs/` nem versionado.

---

## 8. O que **não** foi feito (e por quê)

| Item | Motivo |
| --- | --- |
| **Teste automatizado versionado** (PHPUnit das 5 tabelas) | a fase pediu schema + models + prova de aplicação; a prova foi o smoke (§5.4) e o controle negativo (§6) — **→ F2-P03** |
| **Model `ItemCostEffectRuleOption`** | **F2-D01** (C2 aberto) — **→ F2-P06** |
| Services, controllers, requests, rotas, presenters, policies | escopo de **F4/F5** |
| Factories / seeders / dados de exemplo | fora do escopo; **nenhum dado de negócio criado** |
| Endpoint e prova `VerifiesCompanyIsolation` | V-05 depende de rota — **→ F2-P04** |
| Permissões / `module.permission` | **F2** não publica escopo funcional |
| Frontend | **não tocado** |
| Migrations no banco **`dev`** | **ato de deploy** (§5.6) |
| Commit, push, deploy, build | **nenhum** |
| F3–F7 | não iniciadas |

---

## 9. Pendências e condições de STOP

| ID | Pendência | Dono | Impacto se não resolvida |
| --- | --- | --- | --- |
| **F2-P01** | Ratificar a **alternativa C** de índices (F2-05, sem `unique (company_id, id)`) — emenda **F2-D04-P01** | Gerente | emenda futura custaria **nova migration** com `ALTER` nas 5 tabelas |
| **F2-P02** | Emendar a matriz F2-04 para **83 colunas / 46 `NOT NULL`** (`created_at` do snapshot) | Gerente | documento e banco divergem por 1 coluna (§7 **D-2**) |
| **F2-P03** | Transformar o smoke em **teste versionado** (`tests/Feature/Commercial/…`) | F2 (emenda) | evidência só por transcrição; regressão futura sem guarda |
| **F2-P04** | Provar **V-05** (isolamento por aplicação) quando houver rota | F4/F5 | índices e `scopeForCompany` provados; isolamento **não** exercitado |
| **F2-P05** | Ratificar a **regra de nome de FK** (> 64 caracteres) | Gerente | próxima tabela repete o defeito **D-1** |
| **F2-P06** | Criar o model `ItemCostEffectRuleOption` em F4 (**F2-D01**-C2) | F4 | primeira escrita em M4 sem model |
| **F2-P07** | Guarda **DD-01** no catálogo (validar antes de excluir opção em uso) | Catálogo | `restrict` devolve erro 1451 em vez de mensagem de negócio |
| **F2-P08** | Aplicar as 5 migrations no **`dev`** no deploy e conferir o batch | Deploy | schema ausente em `dev` até o deploy |

### Condições de STOP avaliadas

| Condição do encargo | Situação |
| --- | --- |
| Migration falha em banco limpo | **não ocorreu** (após **D-1**) |
| `down()` não remove | **não ocorreu** (§5.3) |
| FK composta criada | **não ocorreu** (0 de 30) |
| Coluna/tabela existente alterada | **não ocorreu** (0 `ALTER`) |
| Suíte com regressão | **não ocorreu** (§5.7) |
| Banco de dev tocado | **não ocorreu** (§5.6) |
| Divergência de contrato **não declarada** | **não ocorreu** — §3.4, §3.5, §7 **D-2** e **D-3** estão declarados |

`[STOP]` **Nenhuma condição de STOP foi acionada.**

---

## 10. Veredito

> **F2 IMPLEMENTADA — AGUARDANDO HOMOLOGAÇÃO.**

| Critério de aceite da SPEC F2-09 | Resultado |
| --- | --- |
| 5 tabelas criadas exatamente como F2-02…F2-05 | **SIM** — 83 colunas, 30 FKs (16/8/6), 4 uniques, 0 composta (**D-2** declarado) |
| Nenhuma alteração em estrutura existente | **SIM** — 0 `ALTER` |
| `down()` funcional e reaplicável | **SIM** — `tabelas_restantes=0` → reaplicação limpa |
| Models coerentes (casts, defaults, relações, `scopeForCompany`) | **SIM** — 4 de 4; o 5º por **F2-D01** |
| Comportamento provado (defaults, uniques, `ON DELETE`, `supersedes`, nulabilidade) | **SIM** — smoke **34/34** transacional |
| Prova não tautológica | **SIM** — 2 mutações → 2 detecções + restauração SHA-256 |
| Sem regressão | **SIM** — suíte oficial `280/4.470`, `steps_failed=0` |
| Banco de dev intocado | **SIM** — 0 tabelas, 0 migrations `2026_11_05` |
| Sem commit / push / deploy / build | **SIM** |
| Evidências completas | **SIM** — **12** arquivos |

**Mensagem de commit sugerida** (não executada):
`feat(commercial): cria schema L2 do item personalizável e snapshot de custo (GRAF-COM-B1 F2-09)`

**Próximo passo:** homologação do Gerente sobre **F2-P01**, **F2-P02** e **F2-P05** (três ratificações documentais) e liberação da **F3**; **F2-P03** (teste versionado) precisa entrar antes de qualquer alteração futura nessas tabelas.
