# GRAF-COM-B1-F2-01 — PREPARAÇÃO TÉCNICA DA PERSISTÊNCIA COMERCIAL

**Projeto:** Agiliza — GPROS Gráfica · **Módulo:** Comercial (B1) / F2
**Contrato de origem:** `docs/reports/GRAF-COM-B1-ARQ-02.md` **R2** (§§6.2, 9, 10.1, 10.3, 19)
**Natureza desta entrega:** **análise e preparação** — nenhum código, migration, model, presenter, factory, seeder, dado ou dependência foi criado/alterado
**Ambiente:** macOS · containers `gpros-grafica-dev` (backend/MySQL 8.0 de dev) — **somente leitura**
**Data:** 4 de novembro de 2026
**Idioma:** pt-BR

## 0. Controle do documento

| Campo | Valor |
| --- | --- |
| Documento entregue | `docs/reports/GRAF-COM-B1-F2-01-preparacao.md` |
| Escopo | Preparação fechada da **F2** (persistência L2): M1–M5, models, presenters/factories, ordem, validação e rollback |
| Fora de escopo | F3–F7; qualquer código de produto; migrations executadas; seeders; banco; Docker; build/deploy; `git add`/commit/push |
| Ferramentas de descoberta | `codegraph_explore` (2 consultas — §0.1) + leituras dirigidas + comandos de inspeção `git`/`ls`/`grep`/`sed` |
| Executado nesta rodada | 5 comandos `git`, 12 leituras de contrato, 10 arquivos de código/schema inspecionados, 3 consultas de contagem |
| **NÃO executado** | Nenhum `php`, `phpunit`, `artisan`, `node`, `tsc`, `docker` (nem `docker exec`), nenhum `git add`/commit/push, nenhuma escrita em banco, nenhum arquivo de `backend/` ou `frontend/` tocado |
| Parecer | **F2 BLOQUEADA** — ver §8: **dois bloqueios independentes**, **B-1** (gate de autorização §10.3, item 1) e **B-2** (estrutura do M4 `item_cost_effect_rule_options`, **L-01** → **F2-D01**) |

### 0.1 Descoberta de código (CodeGraph)

Conforme `AGENTS.md`, a descoberta começou pelo índice de código:

| Consulta | Objetivo | Resultado |
| --- | --- | --- |
| `codegraph_explore` — "quote_item_configurations ItemCostEffectRule QuoteItemCostSnapshot QuoteItemConfiguration quote commercial persistence" | localizar qualquer código existente do agregado comercial do B1 | **44 símbolos / 6 arquivos**, **nenhum** dos cinco objetos procurados. Confirmado por `grep` independente em `backend/`: **0** ocorrências de `quote_item_configurations`, `item_cost_effect_rules` ou `quote_item_cost_snapshots`. Resultado esperado — **F2 não existe ainda** |
| `codegraph_explore` — "CatalogItemService forCompany CatalogItemPresenter module permission Commercial Routes audit" | confirmar as convenções de L2 (model, `forCompany`, presenter) | **66 símbolos / 4 arquivos**; convenções confirmadas: model `extends Model` + `TracksUserAudit` + `scopeForCompany` **próprio** (não o trait `BelongsToCompany`), `$fillable` explícito, `casts()` como método |

O índice estava **atualizado** (as duas consultas releem o disco; nenhum aviso de índice defasado), logo `codegraph sync` **não** foi necessário.

Complemento por leitura dirigida (somente para o que o índice não cobre): migrations de `migrations-core` (catálogo, fichas, materiais, recursos), `CoreModuleSeeder`, `CatalogModuleTest`, `BusinessDomainLegacyRemovalTest`, `CoreContractStructureTest`, `run-suites.sh`, `CoreMigrationPaths`, `phpunit.xml`, `TracksUserAudit`, `BelongsToCompany`.

### 0.2 Convenção de leitura deste relatório

| Marca | Significado |
| --- | --- |
| **[R2 §x]** | afirmação extraída literalmente do contrato, com a seção |
| **[CÓDIGO]** | fato verificado no repositório (arquivo citado) |
| **[LACUNA]** | o contrato **não** define; **não** foi preenchido por inferência |
| **[RECOMENDAÇÃO]** | proposta técnica **não aprovada** — depende do Gerente |
| **[STOP]** | condição de parada da §6 do encargo |


## 1. Estado Git

### 1.1 Pré-condições do encargo

| # | Pré-condição | Verificação | Resultado |
| --- | --- | --- | --- |
| 1 | Branch `main` | `git rev-parse --abbrev-ref HEAD` | **`main`** ✓ (tracking `main...origin/main [ahead 12]`) |
| 2 | Commit F1 = `be65f6c56e48857e5b80111e1d049feab8452923` | `git rev-parse HEAD` | **`be65f6c56e48857e5b80111e1d049feab8452923`** — hash **idêntico** ✓ |
| 3 | Contrato R2 disponível | `grep '^##'` + `wc -l` do documento | `docs/reports/GRAF-COM-B1-ARQ-02.md`, **2.321 linhas**, mtime 4-nov 09:08, `Revisão vigente = R2` (§0) ✓ |
| 4 | `migrations-core` atual | `ls \| wc -l` | **96 migrations + `README.md`** = 97 entradas ✓ (coerente com `AGENTS.md`); última: `2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` |
| 5 | `migrations` legado congelado | `ls \| wc -l` | **87** migrations históricas — **não** serão tocadas ✓ |

`HEAD` do F1:

```
be65f6c (HEAD -> main) feat(technical-sheets): consolida R13 e nucleo L3 de custos
32b0c0b docs(reports): consolida relatorios tecnicos, auditorias e evidencias de QA
30a1704 feat(fichas-tecnicas): consolida fichas tecnicas e motor de custos
9e9d94e feat(processos): consolida processos e operacoes produtivas
016b331 feat(recursos): consolida modulo de recursos produtivos
```

### 1.2 Working tree e índice

| Item | Medição |
| --- | --- |
| Índice (staged) | **vazio** — `git diff --cached --stat` sem saída |
| Modificados (`M`) | **14** |
| Não rastreados (`??`) | **169** na medição inicial (**170** com este relatório, criado depois) |
| Diff acumulado | `14 files changed, 1048 insertions(+), 109 deletions(-)` |
| Origem | entregas **anteriores** não commitadas (B0, R13-F2/F3, relatórios) — **nenhuma** desta rodada |

Os 14 modificados: `AGENTS.md`, `backend/app/Services/Audit/AuditLogService.php`, 8 arquivos de `frontend/app/(main)/fichas-tecnicas/**` + `frontend/components/super-agent/**` (3), `frontend/lib/superAgent.ts`, `frontend/package.json`, `frontend/services/technicalSheetService.ts`, `frontend/styles/ui-kit.css`. Os não rastreados concentram-se em `docs/reports/` (**160**), `backend/tests/` (3), `frontend/` (6).

### 1.3 Avaliação frente à condição de STOP

A §6 do encargo para se “o estado Git impedir preservar alterações existentes”. **Não impede**: a F2 é **puramente aditiva** (5 `Schema::create` + models novos em `Commercial/Models/`), **nenhum** dos 14 modificados está na lista de arquivos da F2 (§7) e **nenhum** não rastreado colide com os nomes da F2. Registro, porém, a pendência de higiene **F2-R08**: o commit da F2 deve conter **apenas** os arquivos de §7 — os 183 itens pré-existentes precisam de commit próprio.

### 1.4 Linha de base de regressão herdada

Do `GRAF-COM-B1-F1-05-validacao-final.md` (commit `be65f6c`), a linha de base oficial que a F2 **não pode alterar**:

| Suíte | Testes | Asserções |
| --- | --- | --- |
| `unit` | **31** | **409** |
| `feature` | **219** | **3.743** |
| `full` | **250** | **4.152** |

## 2. Matriz completa das cinco tabelas

### 2.0 Regras transversais aplicadas a todas as cinco

| Regra | Fundamento | Aplicação |
| --- | --- | --- |
| Migrations em `backend/database/migrations-core` | [CÓDIGO] `App\Support\Migrations\CoreMigrationPaths` + `AGENTS.md` (“Fluxo obrigatório de migrations”) | `php artisan make:migration` já grava no diretório correto; **jamais** em `database/migrations` |
| Somente `Schema::create` (aditivo) | [R2 §9] “criação das tabelas” | nenhum `alter`/`drop` em tabela existente; nenhum `Type` novo, nenhum enum de banco |
| `company_id` em **todas** as cinco | [R2 §9.1/§9.2/§9.3/§9.4/§9.5] + [R2 §17] isolamento | FK `companies`, coluna obrigatória, **primeira** coluna dos índices compostos |
| Chave primária `id` `bigint unsigned` auto-incremento | [CÓDIGO] 96 migrations de `migrations-core` usam `$table->id()` | `$table->id()` |
| `timestamps()` | [R2 §9.2/§9.3/§9.4] “timestamps”; [R2 §9.5] ressalva de append-only | ver [LACUNA] L-07 para o snapshot |
| Precisão decimal | [R2 §9.2–§9.5] literal (`10,4` / `15,4` / `12,4` / `16,6`) | **exatamente** a escala do contrato — nenhum arredondamento declarado na migration |
| Nomes de índice explícitos | [CÓDIGO] MySQL 8.0 limita o identificador a **64** caracteres. Medidos nos nomes automáticos: M3 `unique(code)` = **88**, M3 `unique(precedence)` = **94**, M3 `index(is_active)` = **92**, M2 `unique` = **93**, M2 `index (company_id, catalog_item_attribute_id)` = **75**, M3 `index (company_id, technical_sheet_version_id)` = **66**, M5 `index (company_id, quote_item_configuration_id)` = **70** e o `unique` proposto do M4 = **89** — **8 nomes acima do limite** | `->index([...], 'nome_curto')` / `->unique([...], 'nome_curto')` **obrigatório** (constraint **C-01**) |
| Sem `SoftDeletes` | [R2 §9.5] snapshots append-only; [R2 §6.1] configuração encerra por `status`/`archived_at` | nenhuma das cinco recebe `softDeletes()` |

### 2.1 M1 — `quote_item_configurations` [R2 §9.2]

**Finalidade** [R2 §9.1/§5.3]: representar **uma** configuração de item com **uma** versão de ficha fixada; a configuração nasce ligada a um item do catálogo e referencia **exatamente uma** `technical_sheet_version`.

| # | Coluna | Tipo R2 | Nulo | FK / alvo | Índice |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | — | PK | PK |
| 2 | `company_id` | [R2 §9.1] obrigatório por isolamento | **não** | → `companies` | compõe os 3 índices |
| 3 | `catalog_item_id` | FK | **não** | → `catalog_items` | `(company_id, catalog_item_id)` (auto) |
| 4 | `technical_sheet_version_id` | FK | **não** [R2 §5.3 “sempre preenchido”] | → `technical_sheet_versions` | — |
| 5 | `status` | `varchar(20)` default `'draft'` | não | vocabulário `draft`/`ready`/`archived` [R2 §9.2] | `(company_id, status)` (auto) |
| 6 | `width_m` | `decimal(10,4)` | sim | — | — |
| 7 | `height_m` | `decimal(10,4)` | sim | — | — |
| 8 | `linked_to_quote_item` | `boolean` default `false` | não | — | — |
| 9 | `created_by` | FK `users` | **não declarado** [LACUNA] | → `users` | — |
| 10 | `updated_by` | FK `users` | **não declarado** [LACUNA] | → `users` | — |
| 11 | `archived_at` | `timestamp` | sim | — | — |
| 12 | `created_at` / `updated_at` | `timestamps()` | — | — | — |

**Constraints declaradas:** `unique (company_id, id)` [R2 §9.2] · “índices: só `(company_id, catalog_item_id)` e `(company_id, status)`” [R2 §9.2].
**Contradição detectada → L-05:** um `unique (company_id, id)` **é** um índice; a frase “só …” colide com a constraint listada na mesma seção. O `unique` também é **funcionalmente nulo** (o `id` já é único globalmente) e serve apenas como índice de cobertura para consultas por empresa.

**Regras de exclusão:** [R2 §9.2] **não** declara `ON DELETE` para **nenhuma** das 5 FKs (`catalog_item_id`, `technical_sheet_version_id`, `company_id`, `created_by`, `updated_by`) → **L-04**. Reversibilidade: tabela própria, `down()` = `dropIfExists` (§4.4).

**Observação de integridade (não é lacuna, é consequência):** com `technical_sheet_version_id` em `cascadeOnDelete`, descartar uma versão apagaria configurações **já ligadas a proposta** — o que contraria [R2 §5.3] (“versão fixada”) e o histórico de custo do M5. [RECOMENDAÇÃO] `restrictOnDelete()` nas duas FKs de negócio.

### 2.2 M2 — `quote_item_configuration_choices` [R2 §9.3]

**Finalidade** [R2 §9.3/§5.4]: uma escolha por atributo — 1 linha por `catalog_item_attribute_id`, com **exatamente uma** das quatro colunas de valor preenchida.

| # | Coluna | Tipo R2 | Nulo | FK / alvo | Índice |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | — | PK | PK |
| 2 | `company_id` | [R2 §9.1] | **não** | → `companies` | compõe os índices |
| 3 | `quote_item_configuration_id` | FK **`cascadeOnDelete` explícito** [R2 §9.3] | não | → `quote_item_configurations` | **`cascade` declarado** |
| 4 | `catalog_item_attribute_id` | FK | não | → `catalog_item_attributes` [CÓDIGO: tabela existe] | `unique (quote_item_configuration_id, catalog_item_attribute_id)` (auto) |
| 5 | `catalog_attribute_option_id` | FK | **sim** [R2 §9.3 — uma das quatro] | → `catalog_attribute_options` [CÓDIGO] | — |
| 6 | `value_text` | `varchar(255)` | sim | — | — |
| 7 | `value_number` | `decimal(15,4)` | sim | — | — |
| 8 | `value_boolean` | `boolean` | sim | — | — |
| 9 | `created_at` / `updated_at` | `timestamps()` | — | — | — |

**Constraints:** `unique (quote_item_configuration_id, catalog_item_attribute_id)` + `index (company_id, catalog_item_attribute_id)` [R2 §9.3].
**Nomes:** o `unique` composto mede **93** caracteres → exige nome explícito (**C-01**).
**Lacunas:** `ON DELETE` de `catalog_item_attribute_id`/`catalog_attribute_option_id` → **L-04**; nulabilidade de `company_id` não escrita (assume-se obrigatória pela §17) → **L-06**.


### 2.3 M3 — `item_cost_effect_rules` [R2 §9.4]

**Finalidade** [R2 §5.6/§9.4]: regra declarativa que altera o custo de **um** item em **uma** versão de ficha — sem código executável e sem expressão livre.

| # | Coluna | Tipo R2 | Nulo | FK / alvo | Observação |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `id()` | — | PK | — |
| 2 | `company_id` | [R2 §9.1] | não | → `companies` | isolamento |
| 3 | `catalog_item_id` | FK | não | → `catalog_items` | escopo da regra |
| 4 | `technical_sheet_version_id` | FK | não | → `technical_sheet_versions` | escopo da regra |
| 5 | `code` | `varchar(40)` | não | — | único por escopo |
| 6 | `name` | `varchar(120)` | não | — | rótulo |
| 7 | `is_active` | `boolean` default `true` | não | — | inativação lógica |
| 8 | `precedence` | `unsignedSmallInteger` | **não declarado** → **L-08** | — | usado no `unique` abaixo; ordem de aplicação [R2 §5.6 “precedence livre”] |
| 9 | `condition_type` | `varchar(40)` | não | — | vocabulário de [R2 §5.6] |
| 10 | `catalog_item_attribute_id` | FK | sim | alvo **não escrito** → **L-09**; [RECOMENDAÇÃO] `catalog_item_attributes` | condição `attribute_option_in` |
| 11 | `compare_option_id` | FK | sim | alvo **não escrito** → **L-09**; [RECOMENDAÇÃO] `catalog_attribute_options` | idem |
| 12 | `compare_number_min` | `decimal(15,4)` | sim | — | condição numérica |
| 13 | `compare_number_max` | `decimal(15,4)` | sim | — | condição numérica |
| 14 | `compare_boolean` | `boolean` | sim | — | condição booleana |
| 15 | `measure_field` | `varchar(20)` | sim | — | `width`/`height`/`quantity` [R2 §5.6] |
| 16 | `effect_type` | `varchar(40)` | não | — | vocabulário de [R2 §5.6] |
| 17 | `target_stage_id` | FK | sim | → `technical_sheet_stages` | efeito por etapa |
| 18 | `target_material_link_id` | FK | sim | → `technical_sheet_stage_materials` | efeito por material |
| 19 | `stage_key` | `varchar(40)` | sim | — | alvo por chave (`stage_key`), sem FK |
| 20 | `value_material_id` | FK | sim | alvo **não escrito** → **L-09**; [RECOMENDAÇÃO] `materials` | `set_primary_material` |
| 21 | `value_resource_id` | FK | sim | alvo **não escrito** → **L-09**; [RECOMENDAÇÃO] `productive_resources` | `set_primary_resource` |
| 22 | `consumption_source` | `varchar(10)` | sim | — | `technical`/`declared` [R2 §5.6] |
| 23 | `value_quantity` | `decimal(12,4)` | sim | — | `set_consumption` |
| 24 | `value_unit` | `varchar(20)` | sim | — | `set_consumption` |
| 25 | `factor_material_unit` | `decimal(16,6)` | sim | — | `set_material_factor` |
| 26 | `factor_base_unit` | `decimal(16,6)` | sim | — | `set_material_factor` |
| 27 | `value_minutes` | `decimal(10,4)` | sim | — | `set_setup_time` — ver risco **F2-R05** |
| 28 | `quantity` | `decimal(10,4)` | sim | — | `set_material_quantity` |
| 29 | `is_primary` | `boolean` | sim | — | `set_primary_resource`/`material` |
| 30 | `effect_payload` | `json` | sim | — | efeito composto |
| 31 | `notes` | `varchar(255)` | sim | — | — |
| 32 | `created_by` / `updated_by` | FK `users` | não declarado → **L-06** | → `users` | auditoria |
| 33 | `created_at` / `updated_at` | `timestamps()` | — | — | — |

**Constraints declaradas** [R2 §9.4]: `unique (company_id, catalog_item_id, technical_sheet_version_id, code)` · `unique (…, precedence)` · `index (…, is_active)`.
**Nomes:** medidos — `unique(code)` = **88**, `unique(precedence)` = **94**, `index(is_active)` = **92** → exigem nome explícito (**C-01**), senão o MySQL rejeita (`1059 Identifier name too long`). Na coluna “Índice” da tabela, `(company_id, technical_sheet_version_id)` mede **66** (também > 64); `(company_id, catalog_item_id)` = **55** e `(company_id, effect_type)` = **51** cabem.
**Lacunas:** `ON DELETE` das **11 FKs** → **L-04**; alvo das 4 FKs de coluna `*_id` “soltas” (`catalog_item_attribute_id`, `compare_option_id`, `value_material_id`, `value_resource_id`) → **L-09**; nulabilidade de `precedence` → **L-08**.

### 2.4 M4 — `item_cost_effect_rule_options` (R2 §9.1 — **somente o nome**)

> **O §9 documenta por seção apenas quatro das cinco tabelas:** §9.2 = M1, §9.3 = M2, §9.4 = M3, §9.5 = **M5**. O **M4 não tem seção**: aparece **uma única vez** na tabela do §9.1, com a finalidade “apoio de `attribute_option_in`”.

| Item exigido para implementar | Estado no contrato |
| --- | --- |
| Nome da tabela | **definido** (`item_cost_effect_rule_options`) |
| Finalidade | **inferida** apenas pelo nome e por [R2 §5.6] (`attribute_option_in` = “escolha ∈ conjunto”) |
| Colunas | **AUSENTE** — nenhuma coluna, tipo, escala, nulabilidade ou default é citada |
| Chave primária | **AUSENTE** |
| FKs (inclusive para `item_cost_effect_rules`) | **AUSENTE** |
| `company_id` | **AUSENTE** — apesar de [R2 §9.1] exigir isolamento em todas as tabelas do bloco |
| `timestamps` | **AUSENTE** |
| Constraints / índices | **AUSENTE** |
| `ON DELETE` | **AUSENTE** |

**Varredura de confirmação:** `grep -n "item_cost_effect_rule_options"` no `GRAF-COM-B1-ARQ-02.md` retorna **exatamente 2 linhas**, ambas de **nome**: `:908` (§5.6, vocabulário do efeito `attribute_option_in` → “tabela de apoio `item_cost_effect_rule_options`”) e `:1595` (§9.1, tabela das cinco migrations → “apoio de `attribute_option_in`”). **Nenhuma** seção, anexo ou tabela descreve colunas, chaves ou índices. Também **não** existe em `GRAF-COM-01-B` nem no código ([CÓDIGO] 0 ocorrências em `backend/`).

**[STOP] L-01 — bloqueio material da F2.** Sem colunas definidas, implementar o M4 exigiria **inventar schema**, o que a §2 do encargo proíbe (“Não criar campos ou comportamentos não especificados”). Como as cinco migrations são entregues **em conjunto** (M4 depende do M3 e o M3 depende do M4 para o efeito `attribute_option_in`), a F2 **não é parcialmente implementável** sem autorização de recorte.

**[RECOMENDAÇÃO] F2-D01 — estrutura mínima proposta (não aprovada):** `id` (`id()`) · `company_id` FK `companies` · `item_cost_effect_rule_id` FK `item_cost_effect_rules` `cascadeOnDelete` · `catalog_attribute_option_id` FK `catalog_attribute_options` `restrictOnDelete` · `timestamps()` · `unique (item_cost_effect_rule_id, catalog_attribute_option_id)` com nome curto · `index (company_id, catalog_attribute_option_id)` com nome curto. Racional: é a menor estrutura que atende “escolha ∈ conjunto” mantendo isolamento, integridade referencial e unicidade do conjunto. **Cabe ao Gerente aprovar, alterar ou declarar que o M4 não pertence à F2.**


### 2.5 M5 — `quote_item_cost_snapshots` [R2 §9.5 → §6.2]

**Atenção de status:** o §9.5 não traz colunas — remete ao §6.2, cuja tabela é, no próprio contrato, rotulada **[RECOMENDAÇÃO]**. É a única das cinco cuja estrutura é recomendada, não especificada (**L-12**). A F2 a cria; **não** implementa hash nem gravação (isso é F4/F5). A coluna `insumos` mantém o nome em português do contrato (**L-14**) — renomear quebraria o contrato.

| # | Coluna | Tipo R2 | Nulo | FK / alvo | Observação |
| --- | --- | --- | --- | --- | --- |
| 1 | `id` | `bigint` | — | PK | `$table->id()` |
| 2 | `company_id` | FK | não | → `companies` | isolamento |
| 3 | `quote_item_configuration_id` | FK | **não declarado** → **L-06** | → `quote_item_configurations` | “origem” |
| 4 | `catalog_item_id` | FK | **não declarado** | → `catalog_items` | rastreabilidade |
| 5 | `technical_sheet_id` | FK | **não declarado** | → `technical_sheets` | rastreabilidade |
| 6 | `technical_sheet_version_id` | FK | **não declarado** | → `technical_sheet_versions` | rastreabilidade |
| 7 | `quantity` | `decimal(12,4)` | **não declarado** | — | quantidade calculada |
| 8 | `composition_hash` | `char(64)` | **não declarado** | — | hash da estrutura (§6.3) |
| 9 | `cost_hash` | `char(64)` | **não declarado** | — | hash de custos + resultado (§6.3) |
| 10 | `applied_rules` | `json` | **não declarado** | — | `[{id, code, name, precedence}]` |
| 11 | `substitutions` | `json` | **não declarado** | — | `[{stage_sequence, from_material_id, to_material_id, rule_id}]` |
| 12 | `measures` | `json` | **não declarado** | — | `{width_m, height_m, area_m2, consumption_source}` |
| 13 | `insumos` | `json` | **não declarado** | — | custo **congelado** |
| 14 | `blockers` | `json` | **não declarado** | — | vazio quando `ready` |
| 15 | `result` | `json` | **não declarado** | — | envelope de `result` (§5.4) |
| 16 | `calculated_at` | `timestamp` | **não declarado** | — | do motor |
| 17 | `created_by` | FK | **não declarado** | → `users` | `TracksUserAudit` |
| 18 | `supersedes_id` | FK nullable | **sim** (explícito) | → `quote_item_cost_snapshots` (auto) | correção explícita (§6.5) |

**Índices [R2 §6.2]:** `(company_id, quote_item_configuration_id)`, `(company_id, catalog_item_id)`, `(company_id, composition_hash)` — medidos: **70** (acima do limite de 64 → **C-01**), **58** e **59**. Nome explícito nos três (`qic_snapshots_config_index`, `qic_snapshots_item_index`, `qic_snapshots_hash_index`).
**Append-only [R2 §9.5/§6.5]:** nenhum `PUT`, nenhum `DELETE`, nenhum `softDeletes`; `supersedes_id` encadeia a correção em vez de sobrescrever.
**Lacunas:** nulabilidade de **15 colunas** (itens 3 a 17) → **L-06**; presença de `created_at`/`updated_at` → **L-07**; `ON DELETE` das 7 FKs → **L-04**.

### 2.6 Isolamento multiempresa — consolidado

| Tabela | `company_id` no contrato | Obrigatoriedade | Índice iniciando por `company_id` |
| --- | --- | --- | --- |
| M1 `quote_item_configurations` | §9.1/§9.2 | [LACUNA] L-06 (não escrita; obrigatória por §17) | sim — os 3 índices |
| M2 `..._choices` | §9.1/§9.3 | [LACUNA] L-06 | sim — `(company_id, catalog_item_attribute_id)` |
| M3 `item_cost_effect_rules` | §9.1/§9.4 | [LACUNA] L-06 | sim — os 3 índices |
| M4 `item_cost_effect_rule_options` | **ausente** | **indefinida** → **L-01** | **indefinido** |
| M5 `quote_item_cost_snapshots` | §9.1/§6.2 | [LACUNA] L-06 | sim — os 3 índices |

**Limite de prova na F2:** [R2 §13.6/§18] o harness `VerifiesCompanyIsolation` (B0.3) atua **por HTTP**; a F2 não entrega rota alguma, logo o isolamento da F2 só pode ser provado **no schema** (coluna obrigatória + índices liderados por `company_id` + `SHOW CREATE TABLE`). A prova por endpoint (T-IS-01/02/03, §13.6) é **da F3**.

### 2.7 Regras de exclusão e reversibilidade — consolidado

| Tabela | `ON DELETE` declarado | [LACUNA] | Reversibilidade |
| --- | --- | --- | --- |
| M1 | **nenhum** (5 FKs) | L-04 | `down()` = `dropIfExists` |
| M2 | **`cascade`** em `quote_item_configuration_id` (§9.3) | L-04 nas outras 3 | idem |
| M3 | **nenhum** (11 FKs) | L-04 | idem |
| M4 | **nenhum** (3 FKs propostas) | L-01/L-04 | idem |
| M5 | **nenhum** (7 FKs, incl. auto-referência `supersedes_id`) | L-04 | idem |

**[RECOMENDAÇÃO] F2-D02 — política de exclusão coerente com o produto:**

| FK | Política proposta | Racional |
| --- | --- | --- |
| `company_id` (×5) | `cascadeOnDelete` | [CÓDIGO] convenção do projeto para dados de empresa |
| `technical_sheet_version_id` em M1/M3/M5 | `restrictOnDelete` | versões nunca são excluídas (inativação); `cascade` apagaria configuração já ligada a proposta |
| `catalog_item_id` em M1/M3/M5 | `restrictOnDelete` | item é desativado por `status`, nunca excluído (§3 do `GRAF-COM-02`) |
| `quote_item_configuration_id` em M2 | **`cascade`** (já no contrato) | escolhas não existem sem a configuração |
| `quote_item_configuration_id` em M5 | `restrictOnDelete` | snapshot é append-only: apagar a configuração não pode apagar histórico |
| `catalog_item_attribute_id` em M2 | `restrictOnDelete` | atributo é dado de catálogo |
| `catalog_attribute_option_id` em M2/M4 | `restrictOnDelete` | opção é dado de catálogo |
| `created_by`/`updated_by` | `nullOnDelete` + `nullable` | [CÓDIGO] padrão de `TracksUserAudit` no projeto |
| `supersedes_id` | `nullOnDelete` (auto-referência) | já nullable no contrato |

**Nota de reversibilidade operacional:** `down()` destrutivo é aceitável **só** porque as cinco tabelas nascem vazias na F2. Depois do F5 (snapshots reais) o rollback passa a destruir histórico — a partir dali o rollback só vale em banco de teste.


## 3. Inventário de models, presenters e factories

### 3.1 Models — **4 previstos, todos inexistentes**

| # | Model | Tabela | Existe? | Observação |
| --- | --- | --- | --- | --- |
| 1 | `Models/QuoteItemConfiguration.php` | `quote_item_configurations` | **não** | [R2 §10.1] nome exato |
| 2 | `Models/QuoteItemConfigurationChoice.php` | `quote_item_configuration_choices` | **não** | [R2 §10.1] |
| 3 | `Models/ItemCostEffectRule.php` | `item_cost_effect_rules` | **não** | [R2 §10.1] — **sem** prefixo `Quote`, conforme o contrato |
| 4 | `Models/QuoteItemCostSnapshot.php` | `quote_item_cost_snapshots` | **não** | [R2 §10.1] |
| — | — | `item_cost_effect_rule_options` (**M4**) | **não nomeado** | [R2 §10.1] **não** cria model para o M4 → **L-02** |

**Diretório de destino:** `backend/app/Modules/Commercial/Models/` (L2), que hoje tem **7** models (`CatalogCategory`, `CatalogItem`, `CatalogItemAttribute`, `CatalogAttributeOption`, `Customer`, `CustomerAddress`, `CustomerContact`). Nenhum nome colide. [R2 §10.1 FATO] “todos os arquivos criados ficam em `app/Modules/Commercial/**`”.

**Convenção obrigatória do model** [CÓDIGO + CodeGraph]:

| Elemento | Padrão observado nos 7 models | Aplicação na F2 |
| --- | --- | --- |
| Base | `extends Model` | igual |
| Auditoria | `use TracksUserAudit;` + `$fillable` com `created_by`/`updated_by` | igual |
| `SoftDeletes` | presente em `CatalogItem`/`Customer` | **não** — [R2 §9.5] append-only / encerramento por `status` |
| Escopo de empresa | **`scopeForCompany(Builder, int $companyId)` escrito no próprio model** | igual — **não** usar o trait `BelongsToCompany`, que [CÓDIGO] é usado por **0** models (registrado como `B0-P03`, código morto) |
| Casts | método `protected function casts(): array` | igual (`json` → `array`, `decimal:4`, `datetime`) |
| Constantes de vocabulário | `const STATUS_*` + `array` de rótulos | `status` (M1) e `is_active` |

### 3.2 Presenters — **1 fundamentado por nome; 0 com resposta definida** (ver **L-03**)

| Candidato | Fundamento no contrato | Resposta HTTP definida? | Situação |
| --- | --- | --- | --- |
| `QuoteItemConfigurationPresenter` | **nomeado** em [R2 §5.3] | **não** — o envelope do M1 é entregue pela **F3** (CB1-10, §5.2) | **F2-D06** |
| `QuoteItemConfigurationChoicePresenter` | **não nomeado** em nenhuma seção | não | **não criar** (inventaria API) |
| `ItemCostEffectRulePresenter` | **não nomeado** — “presenters/factories” é genérico em [R2 §10.1] | não (§5.2 CB1-13/14 são F4) | **não criar** |
| `QuoteItemCostSnapshotPresenter` | **não nomeado**; snapshots são **internos** (§6.4 leitura via F5) | não | **não criar** |

**Diretório:** `backend/app/Modules/Commercial/Presenters/` (hoje **3**: `CatalogCategoryPresenter`, `CatalogItemPresenter`, `CustomerPresenter` — todos **acoplados a um controller existente**).

**Risco de antecipação:** presenter sem rota = classe morta — exatamente o padrão que o B0 registrou como defeito (`B0-P03`, trait sem uso). Criar presenter na F2 viola também a §2 do encargo (“não antecipar F3–F7”), pois o **formato de resposta** das entidades é justamente o que a F3 especifica (§5.3/§5.5).

### 3.3 Factories — **sem fundamento no contrato e sem uso no projeto**

| Fato | Medição |
| --- | --- |
| Factories no projeto | **1** — `backend/database/factories/UserFactory.php` |
| Factories por módulo | **0** |
| Testes que usam `factory(` | **0 arquivos** |
| Testes que usam `::create(` | **19 arquivos** |

[R2 §10.1] cita “presenters/factories” **sem nomear nenhum** e [R2 §13/§18] não prevê factory em nenhuma fase. [RECOMENDAÇÃO] **não criar factories na F2** (seriam código morto, contra a convenção medida); se a F7 precisar de massa de dados, isso pertence à F7, que é quem escreve os feature tests (§10.1).

### 3.4 Seeder e permissões — conflito de fase a resolver (**L-10**)

| Fonte | O que diz |
| --- | --- |
| [R2 §9.6] | `CoreModuleSeeder` recebe **duas linhas** (`commercial.configurations`, `commercial.cost_rules`), após `:183-185` |
| [CÓDIGO] estado atual do bloco `'commercial' =>` (`CoreModuleSeeder.php:183-186`) | **3 tuplas**, ordem 1/2/3: `commercial.customers` → `/clientes`, `commercial.catalog` → `/catalogo`, `commercial.categories` → `null`. As duas novas entrariam como ordem **4** e **5**, com `route` **nula** (§9.6: nenhum item de menu novo). Nota: o próprio contrato cita o intervalo como “:183-185” (§9.6) e como “:182-186” (`:1162`) — divergência cosmética de referência, sem efeito de conteúdo |
| [R2 §10.1] | fase **F2** — coluna “Alterados”: `CoreModuleSeeder.php` |
| [R2 §19] | **F3** — condição de saída: “`D-B1-07` no `CoreModuleSeeder`”, com pré-requisito “F2 verde + autorização específica” |
| [R2 §15.2/:2145] | `D-B1-07` = **APROVADA** (o conteúdo está decidido; a **fase** não) |
| [CÓDIGO] `BusinessDomainLegacyRemovalTest::...core_tables_are_preserved` | `assertSame(self::CORE_MODULE_SLUGS, modules.slug)` após `provisionCore()` — **conjunto exato**: as 2 linhas novas **quebram** o teste até a constante ser atualizada (**2º arquivo alterado**) |
| [CÓDIGO] `CoreContractStructureTest` | varre o **fonte** do seeder: literais `'slug' => '…'` contra lista aprovada + presença de slugs obrigatórios. As funcionalidades entram como tuplas posicionais (`['Configurações de item', 'commercial.configurations', n, null]`) e **não** casam com o regex — ainda assim o teste deve ser **reavaliado** por disciplina |
| [CÓDIGO] `CatalogModuleTest` (seeda), `DatabaseSeederNeutralizationTest` (lista de seeders permitidos), `ProductiveMenuIntegrationTest`, `MaterialsModuleTest`, `ProductiveProcesses/ResourcesModuleTest` | apenas **consomem** o seeder — não fixam o conjunto de slugs |

**[RECOMENDAÇÃO] F2-D05:** manter o seeder **fora da F2** e cumpri-lo na **F3** (é lá que as rotas passam a exigir `module.permission`). Efeito colateral positivo: a F2 fica **sem alteração de arquivo existente** (100% aditiva) e não mexe em dois testes verdes.


## 4. Dependências e ordem das migrations

### 4.1 Grafo de dependências (por FK)

| Migration | Depende de (tabelas já existentes) | Depende de (migrations da F2) |
| --- | --- | --- |
| **M1** `quote_item_configurations` | `companies`, `catalog_items`, `technical_sheet_versions`, `users` | — |
| **M2** `quote_item_configuration_choices` | `companies`, `catalog_item_attributes`, `catalog_attribute_options` | **M1** (`cascade`) |
| **M3** `item_cost_effect_rules` | `companies`, `catalog_items`, `technical_sheet_versions`, `technical_sheet_stages`, `technical_sheet_stage_materials`, `catalog_item_attributes`, `catalog_attribute_options`*, `materials`*, `productive_resources`*, `users` (*só se **L-09** for fechada como recomendado) | — |
| **M4** `item_cost_effect_rule_options` | `companies`, `catalog_attribute_options` | **M3** |
| **M5** `quote_item_cost_snapshots` | `companies`, `catalog_items`, `technical_sheets`, `technical_sheet_versions`, `users`, **própria tabela** (`supersedes_id`) | **M1** |

**Restrições de ordem obrigatórias:** `M1 ≺ M2` · `M3 ≺ M4` · `M1 ≺ M5`. Nenhuma outra.
**Verificação de existência [CÓDIGO]** — todas as 11 tabelas-pai confirmadas em `migrations-core`:

| Tabela-pai | Migration que a cria |
| --- | --- |
| `companies` | `2026_04_22_160000_create_companies_table.php` |
| `users` | `2026_04_22_160001_create_users_table.php` |
| `catalog_items` | `2026_10_20_140100_create_catalog_items_table.php` |
| `catalog_item_attributes` | `2026_10_20_140200_create_catalog_item_attributes_table.php` |
| `catalog_attribute_options` | `2026_10_20_140300_create_catalog_attribute_options_table.php` |
| `materials` | `2026_10_20_160100_create_materials_table.php` |
| `productive_resources` | `2026_10_20_170000_create_productive_resources_table.php` |
| `technical_sheets` | `2026_10_21_100000_create_technical_sheets_table.php` |
| `technical_sheet_versions` | `2026_10_21_100100_create_technical_sheet_versions_table.php` |
| `technical_sheet_stages` | `2026_10_21_100200_create_technical_sheet_stages_table.php` |
| `technical_sheet_stage_materials` | `2026_10_21_100400_create_technical_sheet_stage_materials_table.php` |
**Colisão de nome [CÓDIGO]:** `grep -rln "quote_"` em `migrations-core` + `migrations` = **0 arquivos** → nenhuma das cinco tabelas existe, nem no legado congelado.

### 4.2 Ordem e nomes de arquivo propostos

Timestamp escolhido **posterior** ao último existente (`2026_10_26_120000`), respeitando o grafo e o nome exigido no §9.1:

| Ordem | Arquivo em `backend/database/migrations-core/` | Tabela |
| --- | --- | --- |
| 1 | `2026_11_04_120000_create_quote_item_configurations_table.php` | M1 |
| 2 | `2026_11_04_120100_create_quote_item_configuration_choices_table.php` | M2 |
| 3 | `2026_11_04_120200_create_item_cost_effect_rules_table.php` | M3 |
| 4 | `2026_11_04_120300_create_item_cost_effect_rule_options_table.php` | M4 — nome **idêntico** ao §9.1 |
| 5 | `2026_11_04_120400_create_quote_item_cost_snapshots_table.php` | M5 |

[RECOMENDAÇÃO] gerar com `php artisan make:migration` (grava em `migrations-core` por decisão do produto) e conferir se o prefixo numérico não colide com o mesmo segundo.

### 4.3 Restrições técnicas obrigatórias na escrita

| # | Constraint | Fundamento |
| --- | --- | --- |
| **C-01** | **Nome explícito em todo índice/unique** que passe de ~50 caracteres. Medidos (nomes automáticos): M3 `unique(code)` = **88**, M3 `unique(precedence)` = **94**, M3 `index(is_active)` = **92**, M2 `unique` = **93**, M2 `index (company_id, catalog_item_attribute_id)` = **75**, M3 `index (company_id, technical_sheet_version_id)` = **66**, M5 `index (company_id, quote_item_configuration_id)` = **70** e o `unique` proposto do M4 = **89** — **8 nomes acima de 64**, o limite do MySQL 8.0. Nomes curtos sugeridos: `ice_rules_code_unique`, `ice_rules_precedence_unique`, `ice_rules_active_index`, `ice_rules_tsv_index`, `qic_choices_attr_unique`, `qic_choices_attr_index`, `qic_snapshots_config_index`, `ice_rule_options_rule_option_unique` | erro `1059 Identifier name too long` aborta a migration |
| **C-02** | Coluna de FK com o **mesmo tipo** da PK pai (`bigint unsigned`), via `foreignId(...)->constrained()` | todas as PKs do projeto são `$table->id()` |
| **C-03** | `onDelete` **explícito** em toda FK (sem depender do default do banco) | §2.7 + L-04 |
| **C-04** | Vocabulário em `varchar` + constantes do model — **nenhum** `enum` de banco | [CÓDIGO] nenhuma migration de `migrations-core` usa `enum`; [R2 §9.2–§9.4] declara `varchar` |
| **C-05** | `down()` = `Schema::dropIfExists(...)` **sem** `dropForeign` manual | padrão das 96 migrations existentes |
| **C-06** | Nenhum `DB::statement`/SQL cru | aditivo e portável |

### 4.4 Ordem de reversão

`down()` executa na ordem **inversa** das dependências: **M5 → M4 → M3 → M2 → M1**. Como toda FK da F2 aponta para: (a) tabelas que **não** são da F2, ou (b) tabelas criadas **antes** na sequência — o `dropIfExists` de cada uma é seguro sem `dropForeign` prévio. A auto-referência de `supersedes_id` não impede o `drop`.

```sql
-- sequência efetiva de migração (php artisan migrate --force)
M1 create → M2 create → M3 create → M4 create → M5 create

-- sequência efetiva de rollback (php artisan migrate:rollback --step=5)
M5 down → M4 down → M3 down → M2 down → M1 down
```


## 5. Plano de testes e rollback

### 5.0 Princípio

A F2 **não** entrega rota, controller, service ou tela: a superfície verificável é **a migration e o schema**. Nenhum critério da F2 pode ser provado por HTTP — a §13.6 (isolamento por endpoint) é **F3/F7**. Logo o plano é **schema-first**, executado **no ambiente exclusivo de testes** (`gpros_grafica_tests`, container `gpros_grafica_tests_mysql`, imagem `gpros-grafica-runtime:local`, sem porta publicada) — [CÓDIGO] `infrastructure/tests/run-suites.sh` linhas 27-32.

### 5.1 V-01 — Sintaxe dos arquivos

```
php -l backend/database/migrations-core/<cada uma das 5>
php -l backend/app/Modules/Commercial/Models/<cada um dos 4>
```
**Aceite:** 9/9 “No syntax errors detected” (10 se o presenter for aprovado na F2).

### 5.2 V-02 — Migração no ambiente exclusivo

```
infrastructure/tests/run-suites.sh infra      # sobe/verifica o MySQL de testes
infrastructure/tests/run-suites.sh migrate    # php artisan migrate --force + migrate:status
```
Antes de aplicar, ler o SQL **sem** executar: `php artisan migrate --pretend`.
**Aceite:** as **5** migrations novas aparecem como `Ran`; `migrate:status` sem `Pending`; `steps_failed=0`; nenhuma migration antiga reaplicada; nenhuma menção a `database/migrations` (legado congelado).

### 5.3 V-03 — Estrutura resultante (índices, FKs e isolamento)

Consultas ao MySQL de **testes** (`information_schema`), nunca ao container de dev:

| # | Consulta | Aceite |
| --- | --- | --- |
| 1 | `SELECT table_name FROM information_schema.tables WHERE table_schema='gpros_grafica_tests' AND table_name IN (5 nomes)` | **5 linhas** |
| 2 | `SELECT table_name, is_nullable FROM information_schema.columns WHERE table_schema='gpros_grafica_tests' AND column_name='company_id' AND (table_name LIKE 'quote_item%' OR table_name LIKE 'item_cost%')` | **5 linhas, todas `NO`** |
| 3 | `SELECT table_name, constraint_name, referenced_table_name, delete_rule FROM information_schema.referential_constraints rc JOIN information_schema.key_column_usage k ON k.constraint_name=rc.constraint_name AND k.table_schema=rc.constraint_schema WHERE k.table_schema='gpros_grafica_tests' AND k.table_name IN (5 nomes)` | toda FK com `delete_rule` **explícita** e igual a **F2-D02** |
| 4 | `SELECT table_name, index_name, CHAR_LENGTH(index_name) len FROM information_schema.statistics WHERE table_schema='gpros_grafica_tests' AND table_name IN (5 nomes) GROUP BY table_name, index_name HAVING len > 64` | **0 linhas** (**C-01**) |
| 5 | `SELECT table_name, column_name, column_type FROM information_schema.columns WHERE table_schema='gpros_grafica_tests' AND numeric_scale IS NOT NULL AND table_name IN (5 nomes)` | escalas **`10,4` / `15,4` / `12,4` / `16,6`** exatamente como o contrato |

**Aceite adicional:** `SHOW CREATE TABLE` das 5 anexado como evidência da fase.

### 5.4 V-04 — Reversibilidade (rollback + reaplicação)

```
php artisan migrate:rollback --step=5   # só as 5 novas são as últimas do batch
# SQL 1 do V-03 → 0 linhas
php artisan migrate --force
# SQL 1 do V-03 → 5 linhas
```
**Aceite:** o `rollback` desfaz **exatamente** as 5 (nenhuma migration anterior é desfeita) e a reaplicação produz `SHOW CREATE TABLE` **idêntico** ao do V-03 (`diff` vazio). É a prova de que o `down()` é completo e reexecutável.

### 5.5 V-05 — Regressão da suíte oficial

```
infrastructure/tests/run-suites.sh suites
```
**Aceite (linha de base §1.4, commit `be65f6c`):** `unit 31/409` · `feature 219/3.743` · `full 250/4.152` · `steps_failed=0` · `suite_exit=0` · `EXIT=0`. Delta precisa ser **explicado por arquivo e por teste**; delta não explicado = **STOP** (não se ajusta o teste para passar).

### 5.6 V-06 — Não intrusão

```
git status --porcelain        # deve conter SÓ os arquivos de §7 desta fase
git diff --stat -- backend/app/Modules/TechnicalSheets backend/app/Modules/Commercial/Controllers \\
                    backend/app/Modules/Commercial/Services backend/app/Modules/Commercial/Routes \\
                    backend/app/Modules/Commercial/Requests frontend/ composer.json composer.lock
```
**Aceite:** nenhuma alteração em `TechnicalSheets/**`, `Controllers`, `Services`, `Routes`, `Requests`, `frontend/**` ou dependências; nenhuma migration em `database/migrations`; nenhum arquivo pré-existente alterado **fora** dos condicionais de **F2-D05**.

### 5.7 V-07 (opcional — exige autorização) — teste de schema

**F2-OP-01** [RECOMENDAÇÃO]: `backend/tests/Feature/CommercialPersistenceSchemaTest.php` usando `Schema::hasTable`, `Schema::getIndexes`, `Schema::getForeignKeys` + asserção de `company_id` obrigatório nas 5 tabelas. **Não** está previsto em [R2 §13/§10.1] (**L-11**) — criá-lo é **adição de escopo**; é, porém, o único modo de a suíte oficial cobrir a F2 daqui para frente.

### 5.8 Rollback de emergência (se a implementação falhar)

| Situação | Ação |
| --- | --- |
| Erro em qualquer uma das 5 durante `migrate` | corrigir o arquivo → `migrate:rollback --step=<aplicadas>` → `migrate --force`; **nunca** `migrate:fresh` (apagaria o ambiente) |
| Erro `1059 Identifier name too long` | aplicar **C-01** (nome curto explícito) e reaplicar |
| Suíte vermelha por mudança de comportamento | **STOP**: a F2 não altera comportamento — reverter a causa |
| Banco de **dev** | **não** é tocado até autorização; a prova ocorre no ambiente exclusivo e a aplicação em dev é passo declarado à parte |

### 5.9 Critério de aceite da fase

[R2 §10] aceite da F2 = **`php artisan migrate` aplica as 5** + **suíte existente verde**; [R2 §19] gate de saída da F2 = **`migrate` limpo + `down()` testado**. Somado a §5.3/§5.4, o pacote de evidência é: `php -l` (V-01) · `migrate`+`migrate:status` (V-02) · `information_schema`+`SHOW CREATE TABLE` (V-03) · `rollback`+reaplicação (V-04, que é o `down()` testado) · suíte (V-05) · `git status` (V-06).


## 6. Riscos e lacunas

### 6.1 Lacunas do contrato (o que a R2 **não** define)

| ID | Lacuna | Onde | Efeito na F2 | Decisão |
| --- | --- | --- | --- | --- |
| **L-01** | Estrutura da tabela **M4** `item_cost_effect_rule_options`: 0 colunas, 0 PK, 0 FK, 0 `company_id`, 0 índices definidos | §9.1 (nome) e §5.6 (finalidade) | **[STOP] bloqueia a F2** — implementar exigiria inventar schema | **F2-D01** |
| **L-02** | O M4 **não tem model** previsto (nem nome sugerido) | §10.1 | sem model, a tabela fica órfã no código | **F2-D01** |
| **L-03** | “presenters/factories” citados **sem nome**; só `QuoteItemConfigurationPresenter` é nomeado (§5.3), e sem envelope definido (envelope é F3) | §10.1 vs §5.3 | criar presenter na F2 gera classe morta e antecipa F3 | **F2-D06** |
| **L-04** | `ON DELETE` não declarado em **26 das 27 FKs** das cinco tabelas (a única exceção é o `cascade` do M2; `company_id` ×5, `created_by`/`updated_by` e as FKs de negócio incluídas) | §9.2–§9.5, §6.2 | política escolhida por engano pode apagar configuração/histórico | **F2-D02** |
| **L-05** | `unique (company_id, id)` (M1) contradiz “índices: **só** `(company_id, catalog_item_id)` e `(company_id, status)`” | §9.2 | dúvida sobre criar 2 ou 3 índices | **F2-D04** |
| **L-06** | Nulabilidade não escrita em **15 colunas do M5** (itens 3–17), em `created_by`/`updated_by` (M1/M3), em `company_id` (×5) e em `precedence` | §6.2, §9.2–§9.4 | `NOT NULL` sem default em coluna que a F4/F5 não preenche **quebra o insert** futuro | **F2-D03** |
| **L-07** | M5: `timestamps()` **ou** apenas `created_at`? O §9.5 diz “sem `updated_at` significativo” | §9.5/§6.2 | escolha errada exige migration corretiva na F5 | **F2-D07** |
| **L-08** | Nulabilidade de `precedence` (M3) não declarada, e ela participa de um `unique` | §9.4 | `NULL` em `unique` do MySQL permite duplicatas — ordem indefinida | **F2-D03** |
| **L-09** | Alvo de 4 FKs “soltas” do M3 não escrito (`catalog_item_attribute_id`, `compare_option_id`, `value_material_id`, `value_resource_id`) | §9.4 | FK para a tabela errada = integridade falsa | **F2-D03** |
| **L-10** | Fase do `CoreModuleSeeder` conflita: §10.1 = **F2**, §19 = **F3**, §9.6 = sem fase | §10.1 × §19 × §9.6 | alterar seeder na F2 quebra 1 teste e antecipa F3 | **F2-D05** |
| **L-11** | Nenhum ID de teste da matriz §13 cobre a F2 | §13 | aceite fica só em `migrate` + suíte verde | **F2-OP-01** |
| **L-12** | A estrutura do M5 é **[RECOMENDAÇÃO]** no próprio contrato (não normativa) | §6.2 | divergência futura pode alegar “era só sugestão” | registrar no aceite |
| **L-13** | §10.1 não lista os arquivos do **M4** entre os “criados” da F2 (lista só 4 models + 5 migrations genéricas + presenters/factories) | §10.1 | conflito com a própria tabela do §9.1 (que inclui o M4) | **F2-D01** |
| **L-14** | Coluna `insumos` (M5) é o único nome em português no schema | §6.2 | manter literal (renomear quebraria o contrato) | sem decisão |

### 6.2 Riscos de implementação

| ID | Risco | Prob. | Impacto | Mitigação |
| --- | --- | --- | --- | --- |
| **F2-R01** | Inventar schema do M4 e ter de refazê-lo depois | **alta** se L-01 não for fechada | médio | **F2-D01** antes de qualquer código |
| **F2-R02** | `cascade` em `technical_sheet_version_id`/`quote_item_configuration_id` apagar configuração ou histórico | média | **alto** (perda de dado) | **F2-D02** + V-03 item 3 |
| **F2-R03** | Nome de índice > 64 caracteres abortar a migration (`1059`) | **alta** se C-01 for ignorada | médio | nomes explícitos medidos (§4.3) |
| **F2-R04** | `value_minutes decimal(10,4)` (M3) × `setup_time_minutes decimal(10,2)` (schema da ficha) → truncamento silencioso na F4 | média | médio | registrar para a F4; **não** “corrigir” a escala agora (é contrato) |
| **F2-R05** | Nulabilidade errada no M5 obrigar migration corretiva na F5 | média | médio | **F2-D03** |
| **F2-R06** | Seeder na F2 quebrar `BusinessDomainLegacyRemovalTest` (conjunto exato de slugs) | **alta** se D05 = “na F2” | baixo/médio | **F2-D05** → mover para F3 |
| **F2-R07** | 4 models (e eventual presenter) sem uso até F5 = código morto temporário | **certa** | baixo | aceito: são o objeto da fase; registrar no relatório da F2 |
| **F2-R08** | Commit contaminado por 14 `M` + 169 `??` pré-existentes | **alta** | médio | `git add` **nominal** (só §7) + `git status` antes de commitar |
| **F2-R09** | Aplicar em dev antes da prova no ambiente exclusivo | baixa | médio | ordem obrigatória §5.2 → §5.4 → §5.5 → só então dev, com autorização |
| **F2-R10** | Iniciar a F2 sem **autorização específica** (§10.3 item 1) | — | **alto** (viola o gate) | este relatório **não** autoriza execução |
| **F2-R11** | F2 ser lida como “pronta” e F3 começar sobre schema não homologado | média | alto | parecer §8 é explícito: **bloqueada** |

### 6.3 O que **não** é lacuna (para evitar retrabalho)

| Ponto | Situação |
| --- | --- |
| Precisões decimais | todas escritas no contrato (`10,4`/`15,4`/`12,4`/`16,6`) |
| Vocabulários (`status`, `condition_type`, `effect_type`, `consumption_source`, `measure_field`) | escritos em §5.6/§9.2 — viram constantes do model, não `enum` de banco |
| Índices declarados | escritos em §9.2/§9.3/§9.4/§6.2 (o que falta é apenas `ON DELETE`, nulabilidade e o M4) |
| Append-only do M5 | decidido (§9.5/§6.5) — `supersedes_id` em vez de `UPDATE` |
| Isolamento por `company_id` | decidido (§9.1/§17) — falta apenas a **nulabilidade** escrita (L-06) |
| Fronteira com a ficha técnica (L3) | decidida: a F2 **não** altera `TechnicalSheets/**`; só referencia `technical_sheet_versions`/`technical_sheets` por FK |
| Dependências novas | **nenhuma** necessária (só `Schema`/`Model` do framework) |


## 7. Lista fechada de arquivos para a implementação

### 7.1 Núcleo — 9 arquivos (indiscutível)

**Criados — migrations (5)**, em `backend/database/migrations-core/`:

1. `2026_11_04_120000_create_quote_item_configurations_table.php`
2. `2026_11_04_120100_create_quote_item_configuration_choices_table.php`
3. `2026_11_04_120200_create_item_cost_effect_rules_table.php`
4. `2026_11_04_120300_create_item_cost_effect_rule_options_table.php` ← **depende de F2-D01** (o §10.1 **não** lista este arquivo — **L-13**)
5. `2026_11_04_120400_create_quote_item_cost_snapshots_table.php`

**Criados — models (4)**, em `backend/app/Modules/Commercial/Models/`:

6. `QuoteItemConfiguration.php`
7. `QuoteItemConfigurationChoice.php`
8. `ItemCostEffectRule.php`
9. `QuoteItemCostSnapshot.php`

### 7.2 Condicionais (só entram com decisão explícita)

| # | Arquivo | Condição | Efeito de incluir |
| --- | --- | --- | --- |
| 10 | `backend/app/Modules/Commercial/Models/ItemCostEffectRuleOption.php` | **F2-D01** aprovado **e** autorização para model do M4 | o M4 deixa de ficar sem model (fecha **L-02**) |
| 11 | `backend/app/Modules/Commercial/Presenters/QuoteItemConfigurationPresenter.php` | **F2-D06** = “criar na F2” | presenter **sem rota** (código morto até F3) |
| 12 | `backend/database/seeders/CoreModuleSeeder.php` (**alterado**) | **F2-D05** = “seeder na F2” (contra a recomendação) | +2 linhas em `'commercial' =>`; exige também o item 13 |
| 13 | `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` (**alterado**) | consequência obrigatória do item 12 | atualiza `CORE_MODULE_SLUGS` (senão a suíte fica vermelha) |
| 14 | `backend/tests/Feature/CommercialPersistenceSchemaTest.php` | **F2-OP-01** autorizado | cobertura automática de schema da F2 |
| 15 | `backend/database/factories/*Factory.php` | **F2-D06** = “criar factories” | [CÓDIGO] 0 testes usam `factory(` — seria código morto |

### 7.3 Explicitamente **fora** da F2 (proibições desta fase)

| Caminho | Por quê |
| --- | --- |
| `backend/app/Modules/Commercial/Services/**` | [R2 §10.1] é F3/F4/F5 |
| `backend/app/Modules/Commercial/Controllers/**`, `Requests/**`, `Routes/api.php` | F3/F4 |
| `backend/app/Modules/TechnicalSheets/**` | é L3 (F1, concluída) — a F2 **não** toca |
| `backend/database/migrations/**` (87 congeladas) | `AGENTS.md` + `CoreMigrationPaths` |
| `frontend/**` (qualquer arquivo) | a F2 não tem UI |
| `composer.json` / `composer.lock` / `frontend/package.json` | nenhuma dependência nova |
| `docker-compose*.yml`, `infrastructure/**` | fora de escopo |
| Qualquer `UPDATE`/`INSERT` de dado | a F2 só cria estrutura |


## 8. Parecer

### 8.1 Veredito

> **VEREDITO: F2 NÃO INICIÁVEL — BLOQUEADA**
>
> Dois bloqueios **independentes**, na ordem em que devem ser resolvidos:

| # | Bloqueio | Natureza | Fecha com |
| --- | --- | --- | --- |
| **B-1** | **Gate §10.3, item 1:** “nenhuma fase começa sem **autorização específica** do Gerente — a homologação da arquitetura autoriza a *sequência*, não a execução de cada fase”. O encargo autorizou **preparação**, não implementação | **processual** (não técnica) | autorização nominal para executar a F2 |
| **B-2** | **L-01:** o contrato **não define a estrutura** do M4 `item_cost_effect_rule_options` (0 colunas / 0 PK / 0 FK / 0 índices), e as 5 migrations são indivisíveis no escopo | **material de contrato** | **F2-D01** aprovada (ou M4 declarado fora da F2) |

### 8.2 Pré-condições atendidas

| Pré-condição do encargo | Situação |
| --- | --- |
| Branch `main` | ✅ |
| Commit F1 = `be65f6c…` | ✅ hash idêntico |
| Contrato R2 disponível | ✅ |
| `migrations-core` operacional e atual | ✅ 96 migrations, nenhuma colisão de nome |
| Estado Git permite preservar alterações | ✅ (nada staged; F2 aditiva; 183 itens pré-existentes intocáveis) |
| Contrato define integralmente as 5 tabelas | ❌ **B-2** |
| Autorização específica para executar | ❌ **B-1** |

### 8.3 Decisões necessárias antes da implementação

| ID | Decisão | [RECOMENDAÇÃO] | Bloqueia? |
| --- | --- | --- | --- |
| **F2-D01** | Estrutura do M4 `item_cost_effect_rule_options` | proposta do §2.4 (`id`, `company_id`, `item_cost_effect_rule_id` cascade, `catalog_attribute_option_id` restrict, `timestamps`, 1 unique + 1 index com nome curto) | **SIM — B-2** |
| **F2-D02** | Política `ON DELETE` das **26 FKs abertas** (+3 do M4 proposto) | tabela do §2.7 (`cascade` só em `company_id` e nas escolhas; `restrict` nas demais de negócio; `nullOnDelete` em auditoria/`supersedes_id`) | sim (decide a escrita) |
| **F2-D03** | Nulabilidade (M5 × **15**, `created_by`/`updated_by`, `company_id` ×5, `precedence`) + alvo das 4 FKs soltas do M3 | `company_id` **NOT NULL**; JSON/hashes do M5 **NOT NULL** exceto `supersedes_id`; `precedence` **NOT NULL**; FKs soltas → `catalog_item_attributes`, `catalog_attribute_options`, `materials`, `productive_resources` | sim |
| **F2-D04** | `unique (company_id, id)` existe ou vira índice? | **não** criar o `unique` (redundante com a PK); criar `index (company_id, id)` | não (cosmético de índice) |
| **F2-D05** | `CoreModuleSeeder` na F2 (§10.1) ou na F3 (§19)? | **F3** — mantém a F2 100% aditiva | não, se aprovado “F3” |
| **F2-D06** | Presenters/factories na F2? | **nenhum** na F2; `QuoteItemConfigurationPresenter` na F3 (onde o envelope nasce) | não |
| **F2-D07** | M5 com `timestamps()` ou só `created_at`? | `created_at` + `calculated_at` (append-only); sem `updated_at` | não |
| **F2-OP-01** | Criar `CommercialPersistenceSchemaTest`? | **sim**, se o Gerente aceitar 1 arquivo de teste fora do §10.1 | não |

### 8.4 Caminho para desbloquear (mínimo)

1. **Gerente aprova F2-D01** (estrutura do M4) — fecha **B-2**; alternativamente **declara o M4 fora da F2** e a fase passa a 4 migrations.
2. **Ratifica F2-D02, F2-D03, F2-D04, F2-D07** — as recomendações já estão escritas aqui, nenhuma exige nova análise.
3. **Decide F2-D05 e F2-D06** (seeder e presenters/factories).
4. **Emite autorização específica** de execução da F2 (§10.3, item 1) — fecha **B-1**.

Com 1–4 fechados, a F2 executa **em uma única rodada aditiva**: os 9 arquivos do §7.1 (+ condicionais aprovados), provados por V-01…V-06 (§5) e **sem tocar** em `TechnicalSheets/**`, `frontend/**`, controllers, rotas, services ou dependências.

### 8.5 Declaração de não-ação

Nesta rodada **não** foram executados: `php`, `phpunit`, `artisan`, `node`, `tsc`, `next build`, `docker`/`docker exec`, `git add`/`commit`/`push`/`merge`, nenhuma escrita em banco de dev ou de teste, nenhuma alteração em `backend/**` ou `frontend/**`. O **único** arquivo produzido é este relatório. A F2 **não** foi iniciada; F3–F7 seguem intocadas.


## Anexo A — Evidências de leitura e medição

### A.1 Comandos de inspeção executados (somente leitura)

| Comando | Resultado |
| --- | --- |
| `git rev-parse --abbrev-ref HEAD` | `main` |
| `git rev-parse HEAD` | `be65f6c56e48857e5b80111e1d049feab8452923` |
| `git diff --cached --stat` | vazio (nada staged) |
| `git status --porcelain=v1` | 14 `M` + 169 `??` |
| `git diff --stat` | `14 files changed, 1048 insertions(+), 109 deletions(-)` |
| `ls backend/database/migrations-core \| wc -l` | 97 (96 migrations + `README.md`) |
| `ls backend/database/migrations \| wc -l` | 87 (congelado) |
| `grep -rln "quote_" migrations-core migrations` | **0** arquivos (sem colisão de nome) |
| `grep -n 'item_cost_effect_rule_options' GRAF-COM-B1-ARQ-02.md` | **2** linhas (`:908`, `:1595`) — só o **nome** |
| `grep '^### 9\.' GRAF-COM-B1-ARQ-02.md` | §9.1–§9.6; **M4 sem seção** |
| `ls backend/app/Modules/Commercial/Models` | 7 models (nenhum dos 4 da F2) |
| `ls backend/app/Modules/Commercial/Presenters` | 3 presenters (todos ligados a controller existente) |
| `ls backend/database/factories` | 1 (`UserFactory.php`) |
| `grep -rln 'factory(' backend/tests` | **0** arquivos |
| `grep -rln '::create(' backend/tests` | 19 arquivos |
| `${#nome}` dos 8 índices > 64 caracteres | **88 / 94 / 92 / 93 / 75 / 66 / 70 / 89** (limite MySQL: **64**); os que cabem: 58 / 49 / 46 / 55 / 51 / 58 / 59 |
| `grep -rln 'CoreModuleSeeder' backend/tests` | 8 arquivos; **1** com `assertSame` de conjunto exato (`BusinessDomainLegacyRemovalTest:135`) |
| `grep -n 'migrate\|phpunit' infrastructure/tests/run-suites.sh` | modos `infra`/`migrate`/`provision`/`checks`/`suites`/`verify`/`teardown`; `php artisan migrate --force` + phpunit `tests/Unit`, `tests/Feature`, full |
| `grep -l "Schema::create('productive_resources'"` | `2026_10_20_170000_create_productive_resources_table.php` |

### A.2 Seções do contrato consultadas

`GRAF-COM-B1-ARQ-02.md` (R2): §0 (revisão vigente) · §5.2 (endpoints, CB1-08…CB1-15) · §5.3 (envelope da configuração e o nome do presenter) · §5.6/`:900`/`:908` (vocabulário de efeitos e `item_cost_effect_rule_options`) · §6.2 (estrutura do snapshot) · §6.5 (imutabilidade/`supersedes_id`) · §9.1–§9.6 (as cinco migrations e o seeder) · §10 (aceite da fase) · §10.1 (arquivos previstos) · §10.2 (regra de corte) · **§10.3 (gate de implementação)** · §13.6 (isolamento por endpoint) · §15.2/`:2145` (`D-B1-07` **aprovada**) · §17 (isolamento) · §19 (`:2217`, gate da F3).

### A.3 Ferramentas CodeGraph utilizadas

| Ferramenta | Chamadas | Observação |
| --- | --- | --- |
| `codegraph_explore` | **2** | índice atualizado (fonte relida do disco na própria chamada); `codegraph sync` não foi necessário |

---

**Fim do relatório.** Preparação da F2 concluída; **implementação não iniciada** por **B-1** (gate §10.3) e **B-2** (L-01, estrutura do M4).

