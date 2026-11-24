# GRAF-FT-MODELO-03 — Modelos produtivos: regras corrigidas, matriz de responsabilidades e SPEC da F1

**Especificação. Nenhuma implementação nesta fase: sem código de produto, sem migration aplicada, sem endpoint publicado, sem tela.**

| Campo | Valor |
|---|---|
| **Documento** | `GRAF-FT-MODELO-03` |
| **Tipo** | SPEC de fechamento (regras + matriz de responsabilidades + contrato de publicação + SPEC executável da F1) |
| **Produto** | GPROS Gráfica — Cadastros técnicos > Fichas técnicas |
| **Revisão** | **R1** — 24 de novembro de 2026 (revisão final da SPEC da F1, para aprovação do Gerente) |
| **Revisão anterior** | **R0** — 24 de novembro de 2026 (mesma data); delta integral em §0.6 |
| **Base** | `GRAF-FT-MODELO-02` (R0, 24/11/2026) — planejamento funcional e técnico |
| **Situação** | Aguardando autorização do Gerente para executar a **F1** (§5). A R1 corrigiu o schema (§5.3), o contrato do `PUT` e da exclusão (§5.5), o reuso de permissão (§5.2.1) e os critérios de aceite (§5.9) |
| **Escopo** | (1) regras funcionais corrigidas; (2) matriz **final** de responsabilidades por campo; (3) separação entre **integridade do modelo** e **aptidão da ficha**; (4) contrato de **publicação** com autorização e auditoria; (5) **SPEC da F1** — persistência do modelo e da revisão + promoção de ficha ativa |
| **Fora de escopo** | F2 (publicação), F3 (compatibilidade), F4 (aplicação), F5 (confirmação), F6 (telas); qualquer alteração em motor de custo, aptidão, permissões, Comercial/B2 |
| **Veredito** | **APTO PARA EXECUTAR A F1** — 16 correções de regra fechadas com fundamento em código; SPEC da F1 auditada linha a linha contra as 7 migrations e o contrato real das fichas (**11 correções de revisão**, §0.6); **6 pendências gerenciais** (`P-01`…`P-06`), **1 decisão de contrato pendente** (`P-07`) e **1 observação herdada** (`P-08`), **nenhuma** bloqueia a F1 |

---

## §0. Controle do documento

### 0.1 Objetivo

Fechar as lacunas que o `GRAF-FT-MODELO-02` deixou explicitamente para uma SPEC — e apenas elas:

1. **Regras funcionais corrigidas** onde o planejamento descreveu um comportamento que o código não tem (derivação de fator, aptidão como gate de promoção, valores "recalculados").
2. **Matriz final de responsabilidades** — quem confirma o quê, com a eliminação das confirmações redundantes.
3. **Separação integridade × aptidão** — o modelo não pode depender de regras que exigem um item do catálogo.
4. **Contrato de publicação** — solicitante, publicador, auditoria, estados e transições, **sem** presumir perfil ou permissão nova.
5. **SPEC executável da F1** — a única fase autorizada a começar: persistência do modelo e da revisão, incluindo promoção de ficha ativa.

### 0.2 Fontes verificadas nesta rodada

Todas as afirmações de código abaixo foram conferidas **nesta rodada**. O índice do CodeGraph estava atualizado (a exploração devolveu o código lido do disco, não cache).

| Ferramenta | Uso |
|---|---|
| `codegraph_explore` | `TechnicalSheetService` (`createVersion` :475, `cloneChildren` :597, `updateVersion` :669, `syncStages` :1051, `discardVersion` :911, `delete` :442, `conflict` :1941), `TechnicalSheetReadinessService`, `ValidatesVersionPayload`, blast radius do `TechnicalSheetService` (17 chamadores), `TechnicalSheetStage::setupCostMode`, `PermissionService::hasPermission` (25 chamadores), `EnsureModulePermission`; na R1: `TechnicalSheetStage` (blast radius: 53 chamadores, 3 suítes) e os 6 models `TechnicalSheet*` |
| leitura direta | `bootstrap/app.php`, `CoreModuleSeeder.php`, `AuditLogService.php`, `TechnicalSheetStage.php`, `TechnicalSheetVariable.php`, `Material.php`, `ProductiveResource.php`, `ProductiveOperation.php`, `ProductiveProcess.php`, `TestCase.php`, `TechnicalSheetsModuleTest.php`, `GRAF-FT-MODELO-02.md` (§3.2, §4, §5, §6, §8, §9); na R1: as **7 migrations** de fichas (`2026_10_21_100000…100600`) e `add_setup_cost_mode_to_technical_sheet_stages`, `TechnicalSheetController` (`permissions` :72, `destroyVersion` :297), `TechnicalSheets/Routes/api.php`, `ValidatesVersionPayload` (regras completas), `CompanyController` |
| `grep` | códigos de bloqueio de R-16 (15, verbatim), `production_model` em `backend/` → **0 ocorrências**, `infrastructure/tests/run-suites.sh` presente; na R1: `softDeletes`/`deleted_at` nas migrations de fichas, constantes de vocabulário (`SETUP_COST_MODES`, `OUTSOURCED_BASES`, `CONSUMPTION_MODES`), `->delete()` em `CompanyController` |

| Fonte | Fato verificado |
|---|---|
| `backend/bootstrap/app.php:21-38` | as rotas de módulo são **auto-descobertas** por `glob(base_path('app/Modules/*/Routes/api.php'))` — um módulo novo **não** exige registro em provider |
| `backend/database/seeders/CoreModuleSeeder.php:196-206` | `productive` tem **6** entradas (`technical_sheets`, `materials`, `material_categories`, `resources`, `processes`, `operations`). **Não existe** `productive.production_models` |
| `backend/app/Services/Audit/AuditLogService.php:14,20,32-41` | `log(?int $userId, ?int $companyId, string $action, Request $request, string $entity='auth', ?int $entityId=null, ?array $before=null, ?array $after=null, string $origin=self::ORIGIN_API): void`; `ORIGIN_API='api'`, `ORIGIN_SYSTEM='system'`; grava `company_id, tenant_cnpj, user_id, action, entity, entity_id, before_json, after_json, origin, ip, user_agent, created_at` |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php:62-272` | **15** códigos: `version.no_stages`, `version.base_unit_mismatch`, `version.commercial_unit_factor_missing`, `item.inactive`, `stage.operation_inactive`, `stage.setup_time_missing`, `stage.setup_cost_missing`, `stage.run_time_missing`, `stage.primary_resource_missing`, `stage.resource_inactive`, `outsourced.cost_missing`, `outsourced.basis_missing`, `stage.material_inactive`, `material.material_unit_factor_missing`, `material.base_unit_factor_missing` |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetStage.php:17,36,41,62,153,161,169` | `SETUP_COST_MODES` (3), `SETUP_COST_MODE_LABELS`, `SETUP_COST_MODE_LEGACY='stage'`, `SETUP_COST_MODES_REQUIRING_DECLARED_COST` (= `stage`, `stage_plus_resource`), `setupCostMode()` normaliza, `chargesResourceSetupCost()`, `chargesDeclaredSetupCost()`; docblock: **"`is_parallelizable` é descritivo e não altera cálculo (I-10)"** |
| `backend/app/Modules/TechnicalSheets/Models/TechnicalSheetVariable.php:27-64` | `SOURCES` = `manual`/`catalog_attribute`; `VALUE_TYPES` = `text`/`number`/`boolean`/`single_select`; `MANUAL_VALUE_TYPES` = `text`/`number`/`boolean` |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php:1941-1947` | `conflict()` → **409** com `{message, errors:{status:[…]}}` |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php:475-560` | `createVersion`: `lockForUpdate`, 404 de ficha, recusa de segunda versão `draft`, `draft_guard=1`, `last_version_number+1`, `cloneChildren` quando há origem |
| `backend/app/Modules/TechnicalSheets/Routes/api.php:20-45` | padrão de rota: `prefix('api/v1/…')` + `['token.expiration','auth:sanctum','company.context','password.changed']` + `module.permission:{slug},{ability}` + `whereNumber` |
| `backend/app/Modules/{Materials,ProductiveResources,ProductiveProcesses}` | três módulos **separados**; `Material::STATUS_ACTIVE` (`reference_cost` `decimal:4`), `ProductiveResource::STATUS_ACTIVE` (`fixed_setup_cost` `decimal:4`, `speed_unit`), `ProductiveOperation::STATUS_ACTIVE`, `ProductiveProcess::STATUS_ACTIVE` |
| `backend/app/Http/Middleware/EnsureModulePermission.php` | portão único: empresa do contexto + `group_id` + módulo `is_active` + `role_required` + `PermissionService::hasPermission($companyId,$groupId,$slug,$ability)`; sem permissão → **403** com mensagem acionável |
| `backend/tests/Feature/TechnicalSheetsModuleTest.php:20,35,921,1117,1164` | convenções de teste: `DatabaseTransactions`, `createTechnicalSheetsUser([...])`, `asUser()` com `forgetGuards()`, `sheetPayload()`, `assertJsonPath` |
| `backend/database/migrations-core/` | **109** migrations; as 6 de fichas em `2026_10_21_100000…100500`; `production_model` inexistente |
| `backend/database/migrations-core/2026_10_21_100200…100500` **(R1)** | **as quatro tabelas-filhas têm `company_id`** com `cascade` para `companies` e **não** têm `created_by`/`updated_by` (só `timestamps`); índices: `(company_id, productive_operation_id)` em etapas, `(company_id, productive_resource_id)` em recursos, `(company_id, material_id)` em materiais; `quantity`/`unit`/`waste_percent` são **NOT NULL** (`waste_percent` default `0`, `unit` `string(20)`) |
| `backend/database/migrations-core/2026_10_21_100100` **(R1)** | versão da ficha **sem `softDeletes`** (não existe `deleted_at` em versão; `softDeletes()` está só em `technical_sheets` :42); `active_guard`/`draft_guard` `tinyInteger null` + únicos `(technical_sheet_id, active_guard)` e `(…, draft_guard)`; `base_quantity decimal(12,4)` e `base_unit string(20)` **NOT NULL** |
| `backend/database/migrations-core/2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages.php` **(R1)** | `setup_cost_mode` **não** nasceu na migration de etapas: foi acrescentada depois (coluna aditiva, default `stage`) — o modelo pode criá-la direto na tabela base |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php:669-709, 442-470, 911-943` **(R1)** | `updateVersion` e `delete` rodam em `DB::transaction`; `delete` recusa ficha com versão já ativada (**409**) e grava `technical_sheet.deleted`; `discardVersion` só aceita versão **editável** (rascunho) → **versão `active` nunca é apagada**, logo a procedência do modelo não pode ficar órfã |
| `backend/app/Modules/TechnicalSheets/Requests/Concerns/ValidatesVersionPayload.php` **(R1)** | escalas reais: `setup_time_minutes` ≤ `999999.99`, `setup_cost`/`outsourced_cost` ≤ `99999999999.9999`, `run_time_minutes` ≤ `999999.9999`, `quantity` da etapa ≤ `999999.9999` / do material ≤ `99999999.9999`, fatores ≤ `9999999999.999999`, `waste_percent` 0–100, `stage.notes`/material `notes` `max:2000`, `variables.name` 2–80, `variables.value` `max:255`, `variables.notes` `max:2000` — este último **maior que a coluna `varchar(255)`** (observação `P-08`) |
| `backend/app/Modules/TechnicalSheets/Controllers/TechnicalSheetController.php:72-85, 297-310` **(R1)** | existe `GET /permissions` que devolve `{view,create,update,delete}` via `PermissionService::hasPermission` — padrão a espelhar no módulo novo |
| `backend/database/migrations-core/2026_10_21_100600_provision_technical_sheets_navigation.php` **(R1)** | cria o escopo **nível 3** `productive.technical_sheets` sob `productive`, rota `/fichas-tecnicas`, ordem 6, e **replica por grupo** as permissões de `productive.processes` com `can_delete` **copiado da origem** (não forçado) |
| `backend/app/Modules/Cpanel/Controllers/CompanyController.php` **(R1)** | nenhum caminho de produto apaga `companies` (só configurações de módulo e tokens) → o `cascade` de `company_id` é salvaguarda, não operação |

### 0.3 Método

Cada regra deste documento tem **âncora**: uma linha de código, uma decisão já aprovada (`D1`–`D8`, `DA-03`, `DA-05`, `DA-07`, `DA-08`, `D-2`) ou uma pendência nomeada. Onde a âncora não existe, a regra **não** é inventada — vira pendência com dono (`P-xx`) ou decisão de engenharia explicitada (`E-xx`), sempre revogável pelo Gerente.

### 0.4 Convenção de identificadores

| Prefixo | Significado |
|---|---|
| `C-xx` | Correção de regra do `MODELO-02` (§1) |
| `M1…M8` | Checagem de integridade/publicação, herdada do `MODELO-02` §4.6 e reancorada em §3 |
| `R-16` | As 15 regras de aptidão da ficha (`TechnicalSheetReadinessService`) — **intocadas** |
| `E-xx` | Decisão de **engenharia** tomada por este documento (o Gerente pode revogar) |
| `P-xx` | Pendência para o **Gerente** |
| `S-F1-xx` | STOP contratual da F1 |
| `T-F1-xx` | Teste previsto da F1 |
| `NC-F1-xx` | Controle negativo previsto da F1 |
| `AC-F1-xx` | Critério de aceite da F1 |

### 0.5 Declaração de não implementação

Este documento **não** cria tabela, migration, model, endpoint, rota, teste, permissão, seeder ou tela. Ele **não** altera `TechnicalSheetService`, `TechnicalSheetReadinessService`, `TechnicalSheetCostService`, `Cost/*`, `CompositionHasher`, `CoreModuleSeeder`, `PermissionService` nem o frontend. Nenhuma migration é escrita ou executada, nenhum banco é consultado e nenhuma suíte é rodada. A única alteração no repositório é este arquivo `.md`.

### 0.6 Ajustes da revisão R1 — SPEC da F1 auditada contra o schema real

A R0 foi escrita com base no código de serviço das fichas e em §0.2. A R1 refez a verificação **contra as 7 migrations reais e o contrato efetivo dos endpoints** e encontrou 11 pontos em que a SPEC não sobreviveria à implementação. Nenhum deles altera decisão funcional — todos são **consistência, contrato ou contagem**.

| # | O que a R0 dizia | Correção na R1 | Onde |
|---|---|---|---|
| **R1-01** | `created_by`/`updated_by` via `TracksUserAudit` em **todas** as tabelas | falso em relação à ficha: as quatro tabelas-filhas têm só `company_id` + `timestamps`. O trait fica **só** em `production_models` e `production_model_revisions` | §5.3 |
| **R1-02** | `company_id` "em todas as tabelas", sem detalhar | declarado tabela a tabela, com `cascade` para `companies`, **regra de coerência pai/filho** (mesma empresa) verificada no serviço e índice `(company_id, …)` em cada tabela | §5.3 |
| **R1-03** | revisão sem guardas de unicidade; `submitted_*`/`published_*` só "gravados na F2" | `draft_guard`/`published_guard` + 2 índices únicos, espelhando `technical_sheet_versions`; as 4 colunas de ato criadas **já na F1** (como `content_hash`), para a F2 não precisar de migration nova | §5.3 |
| **R1-04** | procedência (`source_*`) sem regra de escrita | **imutável**, gravada só pela promoção, **sem FK**, com justificativa verificada (`discardVersion` só apaga rascunho ⇒ versão `active` nunca some) e índice de leitura | §5.3 / §5.4 |
| **R1-05** | coleção ausente no `PUT` **remove** o conteúdo | coleção ausente → **`422`**; remoção intencional exige coleção **vazia** (`[]`). Divergência consciente do `nullable\|array` da ficha, que **não** é alterada | §5.5 / §5.6 |
| **R1-06** | "substituição total" sem dizer o que acontece com `id`/`sequence` | `id` de filho, `sequence`, `company_id`, `status` e `source` são **`prohibited`**; `sequence` é derivada da ordem do array (1..n); ids de filhos são novos a cada gravação e voltam na resposta | §5.5 |
| **R1-07** | `DELETE` "somente se nunca publicado" | contrato fechado: `draft` **e** `published_revision_id` nulo **e** nenhuma revisão não-`draft` **e** nenhuma referência externa; transacional, auditado (`production_model.deleted`), `409`/`404`/`403` com o envelope real do produto — **sem** campo `code` inventado | §5.5 |
| **R1-08** | reuso de `productive.technical_sheets` afirmado, sem alcance | nova §5.2.1 com o escopo verificado (nível 3, rota `/fichas-tecnicas`), ordem de resolução do `hasPermission` (inclusive revogação explícita), matriz por template e a consequência de `can_delete` copiado da origem | §5.2.1 |
| **R1-09** | pré-condição "versão viva (`deleted_at` nulo)" | `technical_sheet_versions` **não tem** `deleted_at` (o lixo existe só em `technical_sheets`) — pré-condição corrigida | §5.4 |
| **R1-10** | catálogo `model.*` com `material_waste_missing` e sem `stage_operation_foreign` | `model.stage_operation_foreign` acrescentado (o §2.4 já o citava) e `model.material_waste_missing` removido (coluna `NOT NULL default 0`: "ausente" não é representável); nota dos códigos que a F1 já impede no write | §3.2 / §3.4 |
| **R1-11** | "13 famílias", "16 testes, 5 NC, 6 AC", "7 eventos", "8 endpoints" | 22 códigos; **21 testes, 8 NC, 10 AC**; **9 ações** de auditoria em 6 linhas; **9 endpoints** (inclui `/permissions`); pendências `P-07`/`P-08` | §3.1, §3.4, §4.4, §5.5, §5.9, §6, §10.1 |

> **Por que a R1 existe:** o `GRAF-COM-B1-F4-HTTP-01` parou porque a SPEC nomeava códigos que não existiam no catálogo do produto e campos que nenhum caminho gravava. A R1 aplica a mesma disciplina aqui, antes da execução e não depois.

### 0.7 O que a R1 **não** mudou

Preservado integralmente, para não reabrir o que já está decidido:

| Bloco | Situação |
|---|---|
| `C-01`…`C-16` (§1) | **intocadas** — nenhuma regra funcional revista |
| Matriz de responsabilidades (§2) | **intocada** — 17 → 10 obrigatórias + 4 condicionais, 6 confirmações eliminadas |
| Separação integridade × aptidão (§3) | **intocada** — R-16 e o motor de custo seguem fora do escopo |
| Contrato de publicação (§4) | **intocado** — ator com `update` distinto do solicitante, segregação, estados e transições |
| Promoção de ficha ativa (§5.4) | **intocada** — decisão, pré-condições funcionais e payload iguais; muda só a nota de schema |
| Decisões `E-01`…`E-06` | **mantidas**; a R1 acrescenta `E-07`/`E-08` (§7), ambas revogáveis |
| Pendências `P-01`…`P-06` | **mantidas**; a R1 acrescenta `P-07` (decisão de contrato sobre `code` no envelope) e `P-08` (observação herdada de `variables.notes`) — nenhuma bloqueia a F1 |
| Escopo e contenção (§5.1) | **intocados** — 17 arquivos novos, nenhum arquivo de ficha/frontend/seeder |
| F2 a F6 | **não reabertas**: a R1 não decidiu publicação, compatibilidade, aplicação, confirmação nem tela |

---
## §1. Regras funcionais corrigidas

### 1.1 Quadro-resumo das correções

| # | O que o `MODELO-02` dizia | Correção | Âncora |
|---|---|---|---|
| **C-01** | promover ficha ativa **e apta** (R-16 verde); publicar modelo "exige a mesma aptidão R-16" | aptidão **não** é gate de promoção nem de integridade; é gate da **ficha** | §1.2 |
| **C-02** | `material_unit_factor`/`base_unit_factor` = **RECALCULADO** | são **declarados** (o produto não os deriva); viram sugestão + confirmação condicional | colunas `decimal(16,6)`; regras `material.*_factor_missing` |
| **C-03** | `outsourced_cost` = **EXCLUSIVO DO ESPECIALISTA** | **não existe** no modelo (garantia de schema) | `M4` deixa de ser checagem e passa a ser invariante |
| **C-04** | `catalog_item_attribute_id` = **RECALCULADO** | **não existe** no modelo (garantia de schema) | `M5` idem |
| **C-05** | `value` = CONFIRMADO | vira `suggested_value`, **anulável**, com nome diferente | `technical_sheet_variables.value` é `NOT NULL` na ficha |
| **C-06** | 4 × `notes` + `outsourced_supplier_name` = CONFIRMADO | **confirmação eliminada** (transporte direto, sem ato) | §2.5 |
| **C-07** | `commercial_unit_factor`, `effective_from`, `status`, `origin_version_id` = **RECALCULADO** | **não transportados** e **não derivados** — não existem no modelo | §1.8 |
| **C-08** | 5 estados **no modelo** (`draft/in_review/published/suspended/archived`) | aplicabilidade no **modelo** (4) × edição na **revisão** (4) | §1.9 |
| **C-09** | publicar reusa as 15 regras de R-16 | mapa código a código: 12 viram `model.*`, 3 não se aplicam | §3.3 |
| **C-10** | `setup_cost_mode` copiado como está | copiado **normalizado** por `setupCostMode()` | `TechnicalSheetStage:153` |
| **C-11** | `is_parallelizable` COPIADO | copiado, mas declarado **descritivo** (sem efeito na conta) | docblock `:17`; `CompositionStage` |
| **C-12** | variável de atributo do item: nada dizia | convertida em **variável manual de texto** com o valor como sugestão | §1.5 |
| **C-13** | precedência §3.3 falava só do campo confirmado | campo **ausente** no modelo nunca apaga campo da ficha | §1.12 |
| **C-14** | `M6` = "família + observação de uso" | campo único `application_scope` (texto obrigatório), sem vínculo a `CatalogCategory` | §1.13 |
| **C-15** | transição por "Aprovador" | ator = usuário com `update`, distinto do solicitante | `CoreModuleSeeder` — sem habilidade de aprovação |
| **C-16** | segregação "habilitável depois" | segregação **ligada desde a F2**, sem exceção silenciosa | §4.5 |

### 1.2 C-01 — Aptidão da ficha não é critério de promoção (corrige §9.3 e §6.3)

**O que o planejamento dizia.** Duas passagens condicionavam o modelo à aptidão da ficha: a mitigação de risco da F1 (*"promoção só de versão `active` e **apta** (R-16 verde)"*, §9.3) e o fecho do §6.3 (*"a publicação exige a mesma aptidão R-16 da ficha"*).

**Por que está errado.** Três razões independentes:

1. **Aptidão é veredito derivado, nunca persistido.** O próprio §5.3 do `MODELO-02` afirma isso para a compatibilidade, e o `TechnicalSheetReadinessService` calcula `ready`/`blockers` a cada leitura, sem coluna de estado. Amarrar a promoção a um veredito derivado cria um gate que **expira sozinho**: a versão estava apta na promoção e deixa de estar no dia seguinte sem que nada tenha acontecido no modelo.
2. **A aptidão depende do item do catálogo.** `version.base_unit_mismatch` (:82), `version.commercial_unit_factor_missing` (:88) e `item.inactive` (:97) só existem porque há um `catalog_item_id`. O modelo **não tem item** (§3.1). Exigir R-16 verde para promover é exigir que a ficha seja avaliável *como ficha* para poder servir de modelo.
3. **No caso de referência o gate é inatingível.** As 5 versões ativas medidas em `GRAF-BASE-04.C1.H01` respondem **422** por `material.zero_cost` (D-2, custo de material em `0.0000` no dev). Um gate de aptidão reprovaria **todas** — inclusive a ficha que motivou o recurso.

**Regra corrigida.**

- **Promoção (F1)** exige apenas: versão **`active`**, **viva** e da **mesma empresa**. Nada mais.
- **Integridade do modelo (F2)** é um catálogo **próprio** (`model.*`, §3.3), que **não chama** `TechnicalSheetReadinessService`.
- **Aptidão (R-16)** continua sendo, exclusivamente, o portão da **ficha** — `activate` e `calculate` não mudam. `TechnicalSheetReadinessService` permanece **intocado** (X2).

> Um modelo pode ser publicado descrevendo uma composição que, aplicada a um item, ainda produzirá bloqueios de aptidão. Isso não é defeito: é a diferença entre "o roteiro é coerente" e "este produto está pronto para custear". A segunda pergunta é da ficha e depende de dados que o modelo não possui.

### 1.3 C-02 — Os fatores de unidade são declarados, não derivados

**O que o planejamento dizia.** `material_unit_factor` e `base_unit_factor` eram classificados **RECALCULADO**, com a justificativa *"depende da unidade do cadastro do material"* e *"depende do rendimento entre unidade de consumo e `base_unit`"*.

**Por que está errado.** Nada no produto calcula esses fatores. Ambos são colunas `decimal(16,6) nullable` em `technical_sheet_stage_materials`, com validação de payload `gt:0`, e a aptidão apenas **cobra a declaração** quando ela é necessária:

| Regra | Quando dispara | Consequência |
|---|---|---|
| `material.material_unit_factor_missing` (:254) | unidade de consumo ≠ unidade do material | bloqueia até alguém declarar |
| `material.base_unit_factor_missing` (:272) | unidade do material ≠ unidade base da versão | bloqueia até alguém declarar |

O motor **usa** o fator (`CompositionMaterialLink`) — não o infere. Classificar como "derivado na ficha" prometia uma conversão automática que não existe e que, se existisse, seria invenção de engenharia (`MODELO-02` §5.4: "sistema nunca converte unidade de dimensão diferente").

**Regra corrigida.** `material_unit_factor` e `base_unit_factor` são **SUGESTÃO** com **confirmação condicional do especialista**:

| Situação na aplicação (F4/F5) | Ato exigido |
|---|---|
| `unit` de consumo == unidade do material do cadastro | nenhum — campo transportado como valor informativo, sem confirmação |
| `unit` ≠ unidade do cadastro | confirmação **obrigatória** do especialista (o valor do modelo é sugestão) |
| unidade do material ≠ `base_unit` da revisão | confirmação **obrigatória** do especialista |
| dimensão incompatível | **não é confirmação**: `production_model.incompatible` (§3.4), sem conversão |

O modelo **guarda** o valor do modelo como sugestão (§5.3, colunas `nullable`) — inclusive `null`, que significa "o modelo não sugere; a ficha declara".

### 1.4 C-03 — `outsourced_cost` não existe no modelo (M4 vira invariante de schema)

O `MODELO-02` criou a categoria **EXCLUSIVO DO ESPECIALISTA** exatamente para este campo e a checagem **M4** ("nenhum campo exclusivo com valor") para garantir que o modelo não o carregue.

**Correção:** a garantia passa a ser **estrutural**. As tabelas de conteúdo do modelo (§5.3) **não têm** coluna `outsourced_cost`. Não há o que checar, não há o que esquecer, e nenhuma revisão futura pode "acidentalmente" transportar preço de terceiro sem uma migration visível.

| Item | Antes | Depois |
|---|---|---|
| `outsourced_cost` no modelo | campo com valor proibido por checagem | **coluna inexistente** |
| `M4` | checagem bloqueante de publicação | **invariante de schema** (teste `T-F1-11`) |
| Custo de terceiro | risco de herança entre produtos | declarado **só na ficha** (`is_outsourced` + `outsourced_cost`, regra `outsourced.cost_missing`) |

> Consequência funcional honesta: aplicar um modelo que tem etapa terceirizada **sempre** abre `outsourced.cost_missing` na ficha. É o comportamento correto — o valor do contrato com o terceiro não se herda entre produtos.

### 1.5 C-04 e C-12 — Variável de atributo do item: garantia de schema + conversão documentada

**C-04.** `catalog_item_attribute_id` aponta para uma característica **do item** (`catalog_item_attributes`). O modelo não tem item; portanto a coluna **não existe** no modelo. `M5` deixa de ser checagem e vira invariante estrutural.

**C-12 — o que acontece ao promover uma versão que tem variável de atributo.** O `MODELO-02` classificava esse campo como "RECALCULADO" e não dizia o que ocorre com a variável. Duas saídas possíveis: recusar a promoção ou converter. Recusar tornaria o recurso inutilizável em fichas que usam particularidade de item — justamente as que mais precisam de modelo. A regra adotada é **conversão explícita, com a perda declarada**:

| Situação na versão de origem | Resultado na revisão do modelo |
|---|---|
| `source = manual`, `value_type ∈ MANUAL_VALUE_TYPES` | variável copiada; `value` → `suggested_value` |
| `source = catalog_attribute`, `value_type ∈ MANUAL_VALUE_TYPES` | variável copiada como **manual**; `catalog_item_attribute_id` **descartado**; `value` → `suggested_value` |
| `value_type = single_select` (só existe com atributo — `MANUAL_VALUE_TYPES` o exclui) | `value_type` → **`text`**; `value` → `suggested_value`; opções **não** transportadas |

O que se perde: o vínculo com o atributo e a lista fechada de opções. O que se preserva: nome, tipo (degradado para texto quando necessário), unidade, posição e **o valor como sugestão**. Nada é inventado, e a perda é verificável por teste (`T-F1-09`).

> **Por que não transportar as opções:** exigiria uma tabela de opções do modelo e um vínculo a `catalog_attributes` — ou seja, reintroduzir no modelo o item que `D4`/`DP-M02` retiraram. Fica registrado como decisão aberta se algum dia o produto quiser "particularidade tipada" no modelo (`P-05`).

### 1.6 C-05 — `value` vira `suggested_value` e é anulável

Na ficha, `technical_sheet_variables.value` é `string(255) NOT NULL` — a versão **precisa** de valor para ser ativada. No modelo o valor é **sugestão**: pode não existir ("esta particularidade existe, o valor é do trabalho").

O nome **muda** de propósito. Se a coluna se chamasse `value`, qualquer aplicador (F4) copiaria "o valor" para "o valor" e o `D1` ("operador informa as particularidades") viraria letra morta. `suggested_value` obriga o aplicador a decidir o que fazer, e o checklist de confirmação do §2 exige o ato.

### 1.7 C-06 — Texto livre não é parâmetro: 6 confirmações eliminadas

O `MODELO-02` marcava como **CONFIRMADO** os quatro campos `notes` (cabeçalho, etapa, recurso, material), o `notes` da variável e o `outsourced_supplier_name`. Confirmar um texto livre:

- **não verifica nada** — não existe valor correto a conferir;
- **incha o checklist da F5** — 6 dos 17 itens não mudam tempo, dinheiro nem estrutura;
- **é exatamente a "confirmação desnecessária"** que este encargo manda eliminar.

**Regra:** `notes` (4 níveis) e `outsourced_supplier_name` são **transporte direto** — copiados, editáveis na ficha, **sem ato de confirmação** e **fora** do checklist da F5. Consequência: **6 confirmações eliminadas** (4 `notes` + `notes` da variável + fornecedor), e o checklist fica só com o que altera tempo, dinheiro ou estrutura.

### 1.8 C-07 — O que o modelo não tem não é "recalculado"

`commercial_unit_factor`, `effective_from`, `status` e `origin_version_id` eram classificados **RECALCULADO**, o que pressupõe um passo de cálculo na aplicação. Não há passo nenhum: são campos da **ficha**, nascem vazios/nulos e são resolvidos por ela.

| Campo | Onde vive de fato | Quem resolve |
|---|---|---|
| `commercial_unit_factor` | versão da ficha | quem edita a versão declara; `version.commercial_unit_factor_missing` bloqueia se faltar |
| `effective_from` | versão da ficha | ato de ativação (`activate`) |
| `status` | versão da ficha | ciclo de vida da ficha (`changeVersionStatus`) |
| `origin_version_id` | versão da ficha | decisão de cópia da ficha (`createVersion`) |

**Regra:** categoria única **NÃO TRANSPORTADO** — sem promessa de derivação, sem checkbox, sem aviso na tela. A F4 apenas **não escreve** nesses campos.

### 1.9 C-08 — Aplicabilidade no modelo, edição na revisão (corrige §4.2)

O `MODELO-02` punha os cinco estados no **modelo**, incluindo `in_review`. Isso cria um estado impossível de representar: *"modelo publicado com uma revisão nova em revisão"*. Se o estado do modelo virasse `in_review`, o modelo **deixaria de ser aplicável** enquanto a revisão 2 estivesse em análise — punindo o uso por causa do trabalho de manutenção, o oposto do `D4`.

**Correção:** dois eixos independentes.

| Eixo | Onde vive | Estados | Pergunta que responde |
|---|---|---|---|
| **Aplicabilidade** | `production_models.status` | `draft`, `published`, `suspended`, `archived` | este modelo pode ser aplicado hoje? |
| **Edição** | `production_model_revisions.status` | `draft`, `in_review`, `published`, `archived` | esta fotografia do conteúdo pode ser editada/aprovada? |

Derivação do estado do modelo (nunca digitado pelo usuário):

| Situação das revisões | `production_models.status` |
|---|---|
| nenhuma revisão `published` | `draft` |
| existe revisão `published`, sem suspensão/arquivamento | `published` |
| suspensão explícita | `suspended` (coluna própria, §4.3) |
| arquivamento explícito | `archived` |

**Consequência prática:** um modelo `published` pode ter, ao mesmo tempo, uma revisão `draft` ou `in_review` — e continua aplicável na revisão publicada. A revisão nova só substitui a anterior **depois** de publicada (§4.4).

### 1.10 C-09 e C-10 — Publicação não reusa R-16; modalidade de preparação é normalizada

**C-09** está detalhado no §3 (mapa com os 15 códigos). Resumo: 12 códigos de R-16 têm equivalente `model.*`; 3 (`version.base_unit_mismatch`, `version.commercial_unit_factor_missing`, `item.inactive`) **não existem** no modelo porque dependem do item.

**C-10.** `setup_cost_mode` decide **se** o custo de preparação é cobrado (`chargesDeclaredSetupCost()` :161 e `chargesResourceSetupCost()` :169) — é parâmetro de engenharia, não decoração. Duas regras:

1. **Promoção normaliza** a modalidade com `TechnicalSheetStage::setupCostMode()` (:153), nunca copiando o valor bruto. Registros legados (`NULL` ou valor fora do vocabulário) resolvem para `stage` (`SETUP_COST_MODE_LEGACY` :36) — a mesma normalização que `cloneChildren` já aplica; sem ela a promoção criaria uma modalidade diferente da que a ficha usa, e o total mudaria de valor sem ninguém tocar em nada.
2. **Confirmação é do especialista** (§2.4), porque mudar a modalidade muda a conta de todas as fichas que aplicarem o modelo.

### 1.11 C-11 — `is_parallelizable` e `outsourced_supplier_name` são descritivos

O docblock de `TechnicalSheetStage:17` é explícito: *"`is_parallelizable` é descritivo e não altera cálculo (I-10)"*. Confirmado no motor: `CompositionStage` **não** carrega `isParallelizable`. O mesmo vale para `outsourced_supplier_name` — nenhum campo de fornecedor entra em `CompositionStage` nem em `TechnicalSheetCostComposition`.

**Regra:** ambos são copiados como **transporte direto** (estrutura/documentação) e o modelo **não** promete efeito de custo. Se algum dia o motor usar `is_parallelizable`, o transporte precisa ser revisto — registrado como `P-06`.

### 1.12 C-13 — Precedência na reaplicação (ajuste de §3.3)

O `MODELO-02` §3.3 dizia "campo CONFIRMADO já confirmado prevalece". Isso deixa uma lacuna: e o campo que o modelo **não traz**?

**Regra corrigida, em três linhas:**

| Situação | Resultado |
|---|---|
| Campo **transportado pelo modelo**, já confirmado na ficha | o valor da **ficha** prevalece; o modelo não reescreve |
| Campo **não transportado** pelo modelo, já preenchido na ficha | **preservado** — aplicar modelo nunca apaga dado existente |
| Campo transportado, ainda não confirmado | recebe o valor do modelo como sugestão e volta a "pendente de confirmação" |

A segunda linha é a que faltava: aplicar nunca é "limpar e escrever"; é "escrever onde o modelo tem o que dizer".

### 1.13 C-14, C-15 e C-16 — Três simplificações de contrato

| # | Antes | Depois | Por quê |
|---|---|---|---|
| **C-14** | `M6` = "justificativa/escopo de aplicação (família, observação de uso)" | campo único `application_scope` (string 255, **obrigatório**) | não existe vínculo decidido com `CatalogCategory`; criar um seria inventar critério de compatibilidade. O escopo é **texto humano** nesta fase |
| **C-15** | transição `in_review → published` por "Aprovador" | por usuário com a habilidade `update` do módulo, **distinto do solicitante** | o produto **não tem** habilidade de aprovação: `CoreModuleSeeder` só declara `productive.technical_sheets` com as 4 habilidades. Presumir um "Aprovador" seria presumir perfil/permissão nova |
| **C-16** | segregação "habilitável depois" | **ligada desde a F2**, sem bypass silencioso | segregação opcional não é segregação; e a exceção precisaria de mecanismo novo. Ver §4.5 |

---

## §2. Matriz final de responsabilidades

### 2.1 Quem responde por quê

Quatro responsáveis, sem sobreposição. A regra de atribuição é única: **o responsável é quem tem o conhecimento, não quem tem o cargo**.

| Papel | Natureza do conhecimento | Campos que confirma | O que **não** faz |
|---|---|---|---|
| **SISTEMA** (`S`) | recupera do cadastro e do vínculo: operação, recurso, material, unidade do material, custo de referência | **nenhuma confirmação** — se o dado estiver ausente ou inativo, gera **bloqueio**, nunca pergunta | não pergunta o que já sabe; não pede "confirmar operação" |
| **OPERADOR** (`O`) | condição **operacional/factual** do trabalho: quanto se produz, em que unidade, com que arranjo, com que particularidade | `base_quantity`, `base_unit`, `quantity` do recurso, `suggested_value` da variável | não responde por parâmetro técnico de engenharia |
| **ESPECIALISTA** (`E`) | parâmetro **técnico** que muda tempo, dinheiro ou estrutura | `setup_time_minutes`, `setup_cost`, `setup_cost_mode`, `run_time_minutes`, `quantity`/`unit`/`waste_percent`/fatores do material, `outsourced_cost_basis` | não responde por condição do trabalho |
| **TRANSPORTE DIRETO** (`—`) | estrutura e documentação: não há o que validar | nada | não gera pendência nem checklist |

> **Por que só quatro:** qualquer quinta categoria reintroduz a zona cinzenta que o `MODELO-02` §3.1 tentou eliminar. "CONFIRMADO sem dono" não existe mais: todo campo confirmável tem papel e motivo.

### 2.2 Critério de classificação (aplicado campo a campo)

| Pergunta | Se sim | Se não |
|---|---|---|
| O valor muda **tempo, dinheiro ou estrutura** da composição? | exige confirmação | transporte direto |
| Depende de um **fato deste trabalho** (lote, unidade de saída, particularidade)? | **OPERADOR** | — |
| Depende de **parâmetro de engenharia** (tempo, consumo, perda, fator, preparação)? | **ESPECIALISTA** | — |
| O sistema **já sabe** pelo cadastro? | **SISTEMA** (sem confirmação) | — |

Só existe uma terceira possibilidade (confirmação **condicional**) quando o próprio dado determina a necessidade: `setup_cost` só é exigível nas modalidades que cobram custo declarado; os fatores só são exigíveis quando as unidades divergem.

### 2.3 Cabeçalho da revisão

| Campo | Transporte | Quem confirma | Obrigatória | Se ausente/diverge | Âncora |
|---|---|---|---|---|---|
| `base_quantity` | sugestão | **O** | sim | ficha pede o lote do trabalho; `model.no_base_quantity` bloqueia a publicação | `M7` |
| `base_unit` | sugestão | **O** | sim | ficha pede a unidade de saída; dimensão incompatível = `production_model.incompatible` | `M3`, C1 |
| `notes` | direto | — | não | copiado, editável | C-06 |
| `commercial_unit_factor` | **não transportado** | — | — | declarado na ficha | C-07 |
| `effective_from` / `status` / `origin_version_id` | **não transportados** | — | — | atos da ficha | C-07 |

### 2.4 Etapa

| Campo | Transporte | Quem confirma | Obrigatória | Se ausente/diverge | Âncora |
|---|---|---|---|---|---|
| `sequence` | direto | — | — | ordem canônica 1..n, única (payload) | integridade |
| `productive_operation_id` | referência | — | — | operação inativa → `model.stage_operation_inactive`; de outra empresa → `model.stage_operation_foreign` | `M1`, `M2` |
| `label` | direto | — | — | copiado | §3.2 `MODELO-02` |
| `setup_time_minutes` | sugestão | **E** | sim | `model.stage_setup_time_missing` | R-16 `stage.setup_time_missing` |
| `setup_cost` | sugestão | **E** | **condicional**: só em `stage` e `stage_plus_resource` | `model.stage_setup_cost_missing` quando a modalidade cobra | `SETUP_COST_MODES_REQUIRING_DECLARED_COST` :62 |
| `setup_cost_mode` | sugestão **normalizada** | **E** | sim | valor fora do vocabulário → normaliza para `stage` (C-10) | `setupCostMode()` :153 |
| `run_time_minutes` | sugestão | **E** | sim | `model.stage_run_time_missing` | R-16 `stage.run_time_missing` |
| `is_parallelizable` | direto | — | — | copiado; **sem efeito na conta hoje** | C-11 |
| `is_outsourced` | direto | — | — | copiado; na ficha abre `outsourced.cost_missing` | C-03 |
| `outsourced_cost` | **não existe** | — | — | excluído por schema | C-03 / `M4` |
| `outsourced_cost_basis` | sugestão | **E** | **condicional**: etapa terceirizada | `model.outsourced_basis_missing` | R-16 `outsourced.basis_missing` |
| `outsourced_supplier_name` | direto | — | — | copiado, editável, sem efeito | C-06/C-11 |
| `notes` | direto | — | — | copiado | C-06 |

### 2.5 Recurso da etapa

| Campo | Transporte | Quem confirma | Obrigatória | Se ausente/diverge | Âncora |
|---|---|---|---|---|---|
| `productive_resource_id` | referência | — | — | inativo → `model.stage_resource_inactive`; de outra empresa → `model.stage_resource_foreign` | `M2` |
| `quantity` | sugestão | **O** | sim | arranjo do trabalho (quantas máquinas simultâneas) | `MODELO-02` §3.2 |
| `is_primary` | direto | — | — | no máximo 1 por etapa (regra de payload); nenhum → `model.stage_primary_resource_missing` | R-16 `stage.primary_resource_missing` |
| `notes` | direto | — | — | copiado | C-06 |

### 2.6 Material da etapa

| Campo | Transporte | Quem confirma | Obrigatória | Se ausente/diverge | Âncora |
|---|---|---|---|---|---|
| `material_id` | referência | — | — | inativo → `model.stage_material_inactive`; de outra empresa → `model.stage_material_foreign` | `M2` |
| `consumption_mode` | direto | — | — | `per_unit` × `per_batch` muda a fórmula | `MODELO-02` §3.2 |
| `quantity` | sugestão | **E** | sim | consumo técnico | R-16 sem código próprio (aptidão não cobra consumo; o modelo cobra em `model.material_quantity_missing`) |
| `unit` | sugestão | **E** | sim | `model.material_unit_missing`; dimensão incompatível com `base_unit` → `production_model.incompatible` | `M3`, `M8` |
| `material_unit_factor` | sugestão | **E** | **condicional**: `unit` ≠ unidade do cadastro | `model.material_unit_factor_missing` | C-02 |
| `base_unit_factor` | sugestão | **E** | **condicional**: unidade do material ≠ `base_unit` | `model.material_base_unit_factor_missing` | C-02 |
| `waste_percent` | sugestão | **E** | sim | perda é parâmetro técnico | `MODELO-02` §3.2 |
| `notes` | direto | — | — | copiado | C-06 |

### 2.7 Variável

| Campo | Transporte | Quem confirma | Obrigatória | Se ausente/diverge | Âncora |
|---|---|---|---|---|---|
| `name` | direto | — | — | copiado | — |
| `value_type` | direto (normalizado) | — | — | `single_select` → `text` (C-12) | `VALUE_TYPES` :48 |
| `suggested_value` | sugestão | **O** | sim | a ficha exige `value` não nulo para ativar; o operador declara o real | C-05, `D1` |
| `unit` | direto | — | — | copiado | — |
| `position` | direto | — | — | ordem; default 0 | `syncVariables` |
| `notes` | direto | — | — | copiado | C-06 |
| `catalog_item_attribute_id` | **não existe** | — | — | descartado na promoção (C-12) | C-04 / `M5` |
| **efeito sobre custo** | **não existe** | — | — | `DA-05`: variável é descritiva, no modelo e na ficha | `DA-05` |

### 2.8 O que o sistema recupera e nunca pergunta

| Dado | Origem | Se ausente/inativo |
|---|---|---|
| Nome/código da operação | `productive_operations` | bloqueio `model.stage_operation_*` |
| Nome/código do recurso, `fixed_setup_cost`, `speed_unit` | `productive_resources` | bloqueio `model.stage_resource_*` |
| Nome/código do material, `reference_cost`, unidade do cadastro | `materials` | bloqueio `model.stage_material_*` |
| Dimensão das unidades | `UnitVocabulary` (11 unidades, 6 dimensões) | `model.base_unit_unusable` |
| Processo produtivo da operação | `productive_processes` | `model.no_process` |
| Custo vigente de material/recurso | `reference_cost`/`hourly_cost` no momento do cálculo | **nada** — D-2: o motor lê sempre o cadastro |

**Regra dura:** nenhum desses dados vira pergunta ao usuário. Pedir "confirme o custo do material" seria duplicar o motor e contradizer o D-2.

### 2.9 Contagem final: 17 → 10 obrigatórias + 4 condicionais

| Papel | Antes (`MODELO-02` §3.2) | Depois |
|---|---|---|
| OPERADOR | 6 (`base_quantity`, `base_unit`, `quantity` do recurso, `value`, 2 × `notes`) | **4** (`base_quantity`, `base_unit`, `quantity` do recurso, `suggested_value`) |
| ESPECIALISTA | 11 | **6 obrigatórias** (`setup_time`, `setup_cost_mode`, `run_time`, `quantity`/`unit`/`waste_percent` do material) **+ 4 condicionais** (`setup_cost`, `outsourced_cost_basis`, `material_unit_factor`, `base_unit_factor`) |
| CONFIRMAÇÃO ELIMINADA | — | **6** (4 × `notes`, `notes` da variável, `outsourced_supplier_name`) |
| EXCLUSIVO DO ESPECIALISTA | 1 (`outsourced_cost`) | **0** — campo inexistente (C-03) |
| **Total de confirmações** | **17** | **10 obrigatórias + 4 condicionais** |

O ganho não é cosmético: cada confirmação obrigatória é um item do checklist da F5 e um motivo legítimo para a versão não ativar. Confirmação que não verifica nada é atrito puro.

### 2.10 Registro da confirmação — decisão de engenharia `E-01`

**Pergunta (`DP-M04` do `MODELO-02`):** como representar "campo confirmado"? (a) tabela por campo; (b) `json` de confirmações na versão; (c) coluna por campo.

**Decisão `E-01`: (b) `json` de confirmações no cabeçalho da versão da ficha**, coluna aditiva `model_confirmations json nullable`, criada na **F5** (não na F1, que não confirma nada).

| Motivo | Detalhe |
|---|---|
| Volume | 14 confirmações × N etapas gerariam milhares de linhas sem consulta que as peça |
| Leitura | confirmações são sempre lidas **em conjunto** com a procedência da aplicação (§4.4), nunca isoladas |
| Forma | `{"stages.1.run_time_minutes": {"by": 12, "at": "2026-11-24T12:00:00-03:00"}, "header.base_quantity": {...}}` — preserva **quem** e **quando** por campo |
| Risco aceito | não é consultável por SQL agregado ("quantos confirmaram perda?"); se isso for necessário, a F5 evolui para a opção (a) com migração de dados |

Por que **não** (a) agora: tabela por campo exige FK por nível (cabeçalho/etapa/recurso/material/variável) e uma linha por confirmação; o custo de schema é imediato e o benefício de consulta não existe nesta fase.

> `E-01` é decisão de engenharia, como o `MODELO-02` previu para `DP-M04`. O Gerente pode revogá-la; nesse caso muda a F5, **não** a F1.

### 2.11 Quem age em cada momento

| Momento | Ator | Ato exigido | O que **não** acontece |
|---|---|---|---|
| Promoção da ficha (F1) | especialista | escolher versão ativa + código/nome/processo | nenhuma confirmação de campo (o modelo nasce como cópia fiel) |
| Publicação do modelo (F2) | publicador | aprovar integridade `model.*` | nenhuma pergunta sobre item — o modelo não tem item |
| Aplicação na ficha (F4) | operador | escolher modelo compatível | nada é sobrescrito em campo já preenchido (C-13) |
| Confirmação (F5) | O e E, **cada um no que é seu** | confirmar campo a campo, com valor à vista | **não existe "confirmar tudo"** |
| Ativação da versão | usuário da ficha | portão R-16 — **inalterado** | confirmação aberta **não** bloqueia ativação por si só: quem bloqueia é a aptidão |

> A última linha é uma decisão explícita: uma confirmação pendente **não** vira bloqueio de ativação por si mesma. O `MODELO-02` §9.1 (F5) prometia o contrário ("rascunho com pendência confirmável não ativa enquanto houver confirmação aberta"). Isso acoplaria o ciclo de vida da ficha ao recurso de modelo e criaria um bloqueio que nenhuma regra de R-16 conhece. A garantia de revisão humana vem do **checklist visível** na tela (F6), não de um gate novo no backend.

---

## §3. Integridade do modelo × aptidão da ficha

### 3.1 Princípio

**Aptidão** pergunta: *"esta ficha, deste item, com estes custos, pode ser calculada e ativada?"* — depende de `catalog_item_id`, de `reference_cost` e de unidades comerciais.

**Integridade** pergunta: *"este roteiro descreve uma composição coerente, aplicável a algum item?"* — depende só de operações, recursos, materiais e unidades, todos **de cadastro**.

São perguntas diferentes, com insumos diferentes, avaliadas em momentos diferentes, por atores diferentes. Misturá-las foi a origem do `C-01`.

| | Aptidão (R-16) | Integridade (modelo) |
|---|---|---|
| Serviço | `TechnicalSheetReadinessService::evaluate` — **intocado** | `ProductionModelIntegrityService` (novo, F2) |
| Insumo | versão **com** item e custos | revisão **sem** item |
| Portão de | `activate` / `calculate` da ficha | `publish` do modelo (F2) |
| Persistência | nenhuma (derivado) | nenhuma (derivado) |
| Códigos | 15 (`version.*`, `item.*`, `stage.*`, `material.*`, `outsourced.*`) | **22** códigos `model.*` (§3.2) |
| Reaproveitamento | — | **zero** chamada ao serviço de aptidão |

### 3.2 Catálogo `model.*` (vocabulário fechado da F2)

Todos com `code`, `message` (pt-BR) e `path` apontando para o nó do payload/da revisão — mesmo envelope de R-16, para que a tela (F6) reuse o componente de checklist.

| Código | Condição | `path` |
|---|---|---|
| `model.no_revisions` | modelo sem nenhuma revisão | — |
| `model.no_process` | revisão sem `productive_process_id` | `productive_process_id` |
| `model.no_stages` | revisão sem etapas | `stages` |
| `model.no_base_quantity` | `base_quantity` nula ou ≤ 0 | `base_quantity` |
| `model.base_unit_unusable` | `base_unit` fora de `UnitVocabulary` | `base_unit` |
| `model.no_application_scope` | `application_scope` vazio | `application_scope` |
| `model.stage_operation_inactive` | operação ausente ou inativa | `stages.{i}.productive_operation_id` |
| `model.stage_operation_foreign` | operação de outra empresa | `stages.{i}.productive_operation_id` |
| `model.stage_setup_time_missing` | preparação ausente | `stages.{i}.setup_time_minutes` |
| `model.stage_setup_cost_missing` | modalidade cobra custo declarado e `setup_cost` ausente | `stages.{i}.setup_cost` |
| `model.stage_run_time_missing` | tempo de execução ausente | `stages.{i}.run_time_minutes` |
| `model.stage_primary_resource_missing` | etapa sem recurso principal | `stages.{i}.resources` |
| `model.stage_resource_inactive` | recurso ausente ou inativo | `stages.{i}.resources.{j}.productive_resource_id` |
| `model.stage_resource_foreign` | recurso de outra empresa | idem |
| `model.stage_material_inactive` | material ausente ou inativo | `stages.{i}.materials.{j}.material_id` |
| `model.stage_material_foreign` | material de outra empresa | idem |
| `model.outsourced_basis_missing` | etapa terceirizada sem base de custo | `stages.{i}.outsourced_cost_basis` |
| `model.material_quantity_missing` | consumo ausente | `stages.{i}.materials.{j}.quantity` |
| `model.material_unit_missing` | unidade de consumo ausente | `stages.{i}.materials.{j}.unit` |
| `model.material_unit_factor_missing` | consumo ≠ cadastro sem fator | `stages.{i}.materials.{j}.material_unit_factor` |
| `model.material_base_unit_factor_missing` | material ≠ `base_unit` sem fator | `stages.{i}.materials.{j}.base_unit_factor` |
| `model.incompatible` | dimensão de unidade incompatível (§3.5) | `stages.{i}.materials.{j}.unit` |

> **São 22 códigos** (`R1-11`; ver contagem em §3.4).
>
> Duas correções da R1 neste catálogo: **`model.stage_operation_foreign` foi acrescentado** (o §2.4 e o M1 já exigiam "mesma empresa" para operação — sem ele a checagem não tinha nome) e **`model.material_waste_missing` foi removido**: `waste_percent` é `NOT NULL default 0` (§5.3), logo "perda ausente" **não é representável** e o código nunca dispararia.
>
> **A F1 não implementa este catálogo.** Ela garante apenas que os dados necessários existam para que a F2 possa avaliá-lo — e que nenhuma coluna proibida (C-03/C-04) exista no schema.
>
> **Códigos que a F1 já impede na gravação (por validação, não por aptidão):** `no_base_quantity` (`gt:0`), `base_unit_unusable` (`Rule::in(UnitVocabulary::codes())`), `no_application_scope` (`required`), `material_quantity_missing` (`required`), `material_unit_missing` (`required`) e `outsourced_basis_missing` quando `is_outsourced = true` (§5.6). Os demais dependem de estado de cadastro (operação/recurso/material inativo ou de outra empresa) e são da F2.

**Transporte dos códigos (`E-07`):** `{code, message, path}` é o formato do **payload de integridade** (lista de bloqueios), como em R-16 — **não** do envelope de erro HTTP. O envelope do produto carrega **status + mensagem** (`TechnicalSheetService::conflict()` :1941-1948 devolve `{message, errors:{status:[…]}}`, sem campo `code`) e a F1 **não** inventa um.

### 3.3 M1…M8 reancorados

| ID | Definição original (`MODELO-02` §4.6) | Situação após as correções |
|---|---|---|
| **M1** | operação existe, ativa, mesma empresa | mantida → `model.stage_operation_inactive` |
| **M2** | recurso/material existem, ativos, mesma empresa | mantida → `model.stage_resource_*`, `model.stage_material_*` |
| **M3** | unidades coerentes (dimensão) | mantida → `model.incompatible` |
| **M4** | nenhum campo exclusivo do especialista com valor | **deixa de ser checagem**: coluna inexistente (C-03) → invariante `T-F1-11` |
| **M5** | nenhuma referência a atributo de item | **deixa de ser checagem**: coluna inexistente (C-04) → invariante `T-F1-11` |
| **M6** | família + observação de uso | **substituída** por `application_scope` obrigatório (C-14) |
| **M7** | `base_quantity` > 0 e `base_unit` válida | mantida → `model.no_base_quantity`, `model.base_unit_unusable` |
| **M8** | fator declarado quando há divergência de unidade | mantida → `model.material_unit_factor_missing`, `model.material_base_unit_factor_missing` |

Resultado: **6 checagens** (M1, M2, M3, M7, M8, `application_scope`) + **2 invariantes de schema** (M4, M5) + **1 campo novo** (C-14). Nenhuma checagem depende de item.

### 3.4 Tradução dos 15 códigos de R-16

| # | Código de R-16 | No modelo |
|---|---|---|
| 1 | `version.no_stages` | `model.no_stages` |
| 2 | `version.base_unit_mismatch` | **não se aplica** — compara com unidade **do item** |
| 3 | `version.commercial_unit_factor_missing` | **não se aplica** — campo não transportado (C-07) |
| 4 | `item.inactive` | **não se aplica** — modelo não tem item |
| 5 | `stage.operation_inactive` | `model.stage_operation_inactive` |
| 6 | `stage.setup_time_missing` | `model.stage_setup_time_missing` |
| 7 | `stage.setup_cost_missing` | `model.stage_setup_cost_missing` (mesma condição de modalidade) |
| 8 | `stage.run_time_missing` | `model.stage_run_time_missing` |
| 9 | `stage.primary_resource_missing` | `model.stage_primary_resource_missing` |
| 10 | `stage.resource_inactive` | `model.stage_resource_inactive` |
| 11 | `outsourced.cost_missing` | **não se aplica** ao modelo (C-03); na ficha continua igual |
| 12 | `outsourced.basis_missing` | `model.outsourced_basis_missing` |
| 13 | `stage.material_inactive` | `model.stage_material_inactive` |
| 14 | `material.material_unit_factor_missing` | `model.material_unit_factor_missing` |
| 15 | `material.base_unit_factor_missing` | `model.material_base_unit_factor_missing` |

**12 de 15** mapeiam; **3 não se aplicam** por dependerem do item ou de campo não transportado. Os outros **10** códigos do catálogo (§3.2) não existem em R-16 porque o modelo valida **estrutura**, não apenas suficiência para cálculo: `no_revisions`, `no_process`, `no_base_quantity`, `base_unit_unusable`, `no_application_scope`, `stage_operation_foreign`, `stage_resource_foreign`, `stage_material_foreign`, `material_quantity_missing` e `material_unit_missing` — **12 + 10 = 22**. A contagem bate com a tabela de §3.2 e com o `R1-11`.

### 3.5 `model.incompatible` — onde a pergunta mora

Dimensão de unidade é assunto **do modelo** (ele declara `unit` de consumo e `base_unit`), mas a comparação completa depende do cadastro do material.

| Comparação | Momento | Quem decide | Código |
|---|---|---|---|
| `unit` de consumo × `base_unit` da revisão (dimensões distintas) | publicação do modelo | integridade | `model.incompatible` |
| `unit` de consumo × unidade do cadastro do material | publicação do modelo | integridade | fator exigível (`model.material_unit_factor_missing`) |
| unidade do material × `base_unit` da **ficha** | aplicação/ativação | aptidão | `material.base_unit_factor_missing` |
| unidade do item × `base_unit` da ficha | aplicação/ativação | aptidão | `version.base_unit_mismatch` |

Nenhuma conversão é feita em nenhum dos quatro casos — o produto não converte entre dimensões (`MODELO-02` §5.4). `model.incompatible` é **bloqueio de publicação**, não aviso.

---

## §4. Contrato de publicação

### 4.1 Por que existe

O `MODELO-02` §9.1 (F2) dizia *"publicar exige perfil autorizado"* sem dizer qual, e `DP-M03` ficou aberta. Esta seção fecha a lacuna **sem** criar permissão nova.

### 4.2 Quem publica

| Ato | Habilidade exigida | Permissão nova? |
|---|---|---|
| Criar/editar revisão (`draft`) | `productive.technical_sheets,update` | nenhuma |
| Enviar para revisão (`draft → in_review`) | `productive.technical_sheets,update` | nenhuma |
| **Publicar** (`in_review → published`) | `productive.technical_sheets,update` **+ usuário distinto do solicitante** | nenhuma |
| Arquivar | `productive.technical_sheets,update` | nenhuma |
| Suspender/retomar aplicabilidade | `productive.technical_sheets,update` | nenhuma |

Base verificada: `CoreModuleSeeder` declara o módulo `productive` com 6 funcionalidades e **não** existe habilidade de aprovação (nem `approve`, nem perfil `Aprovador`). Criar uma exigiria entrada no seeder, decisão de matriz de perfis e impactaria a tela de Perfis — **outra fase**. A segregação vem do **fato verificável** (usuário diferente), não de um papel inventado.

### 4.3 Estados e transições

**Modelo** (`production_models.status`, derivado — §1.9): `draft` · `published` · `suspended` · `archived`. Colunas de controle: `suspended_at`, `suspended_by`, `archived_at`, `archived_by`, `published_revision_id`.

**Revisão** (`production_model_revisions.status`):

| De | Para | Condição | Efeito |
|---|---|---|---|
| `draft` | `in_review` | integridade `model.*` **sem bloqueio**; `submitted_by`/`submitted_at` gravados | revisão trava para edição de conteúdo |
| `in_review` | `published` | ator ≠ `submitted_by`, com `update`; revalidação de integridade **no ato** | `published_revision_id` do modelo passa a apontar para ela; a anterior vira `archived` |
| `in_review` | `draft` | retorno pelo solicitante ou por quem publica | limpa `submitted_*` (devolução registrada em auditoria) |
| `published` | `archived` | nova revisão publicada | histórico preservado, nunca apagado |

Regras duras:

- **Publicação revalida** a integridade no momento do ato (o cadastro pode ter mudado desde a submissão: material inativado, recurso suspenso). Não se publica com base em veredito velho.
- **Uma revisão `published` por modelo.** Concorrência tratada por `lockForUpdate` no modelo + recusa `409` (`production_model.revision_conflict`).
- **`archived` é terminal** para a revisão: não volta a `published`.

### 4.4 Auditoria (obrigatória em todo ato)

Via `AuditLogService::log(...)` — assinatura verificada (§0.2), com `origin` explícito:

| `action` | `entity` | `origin` | `before` → `after` |
|---|---|---|---|
| `production_model.created` | `production_model` | `api` (F1) | `null` → `{code, name, process_id, source_version_id}` |
| `production_model.deleted` | `production_model` | `api` (F1) | `{code, revision_count, stages_count}` → `null` |
| `production_model.revision_created` | `production_model_revision` | `api` | `null` → `{number, status}` |
| `production_model.submitted` | `production_model_revision` | `api` | `{status: draft}` → `{status: in_review, submitted_by}` |
| `production_model.published` | `production_model_revision` | `api` | `{status: in_review}` → `{status: published, published_by, revision_id}` |
| `production_model.rejected` | `production_model_revision` | `api` | `{status: in_review}` → `{status: draft}` |
| `production_model.suspended` / `resumed` / `archived` | `production_model` | `api` | `{status}` → `{status}` |

A promoção da F1 grava **dois** eventos (`created` + `revision_created`) com `entity_id` reais, e a exclusão grava **um** (`deleted`). O `origin` fica `api` porque o ato é humano por HTTP; `ORIGIN_SYSTEM` fica reservado a rotina automática, que **não** existe nesta fase. São **9 ações** de auditoria em **6** linhas, das quais **3** (`created`, `revision_created`, `deleted`) nascem na F1 e **6** pertencem à F2.

### 4.5 Segregação administrativa (C-16)

Ligada desde a F2: `in_review → published` **exige** `publisher_id ≠ submitted_by`. Sem exceção configurável, sem "modo rápido", sem bypass de administrador nesta fase.

| Caso | Resultado |
|---|---|
| mesmo usuário tenta publicar o que submeteu | **403** `production_model.segregation_required` |
| usuário sem `update` | **403** do `EnsureModulePermission` (mensagem padrão) |
| modelo de outra empresa | **404** (`forCompany`), nunca 403 — não se confirma existência |
| único usuário com `update` na empresa | **publicação impossível** — situação real e declarada, não contornada por bypass |

A última linha é uma **limitação assumida**. Ela é o custo de não ter perfil de aprovador: em empresas com um único gestor, é preciso um segundo usuário com a habilidade. Registrada como `P-02`.

## §5. SPEC executável da F1 — modelo e revisão persistidos

### 5.1 Objetivo, escopo e limite

**Objetivo:** dar existência física ao modelo produtivo — criar, listar, ler, editar e excluir o **modelo** e a sua **revisão de trabalho** — e permitir que uma **ficha técnica ativa** seja promovida a modelo (§5.4). Ao final da F1 existe conteúdo real no banco, criável por uma ficha de referência e por payload completo.

| Dentro da F1 | Fora da F1 |
|---|---|
| 6 tabelas + 6 models | publicação, `model.*`, segregação (§4 → **F2**) |
| endpoints de CRUD do modelo e da revisão | compatibilidade / aplicação (§3.5, **F3/F4**) |
| promoção de versão `active` | confirmação por campo (`model_confirmations` → **F5**) |
| auditoria dos atos | telas (**F6**) |
| — | qualquer mudança em R-16, motor de custo, `CompositionHasher`, Comercial |

**Declaração de contenção:** a F1 **não** toca `TechnicalSheetService`, `TechnicalSheetReadinessService`, `TechnicalSheetCostService`, `Cost/*`, `CompositionHasher`, `CoreModuleSeeder`, `PermissionService`, `AuditLogService` (apenas **usa** `log()`), nenhum arquivo de `frontend/`.

### 5.2 Onde o código mora — decisão `E-02`

Três opções foram consideradas:

| Opção | Veredito |
|---|---|
| novo módulo `app/Modules/ProductionModels/` | **escolhida** |
| dentro de `app/Modules/TechnicalSheets/` | recusada: o modelo não é ficha; misturar perpetua o acoplamento que C-01 desfaz |
| dentro de `ProductiveProcesses` | recusada: processo é cadastro, modelo é composição |

| Elemento | Caminho |
|---|---|
| Models | `backend/app/Modules/ProductionModels/Models/*` |
| Controllers | `backend/app/Modules/ProductionModels/Controllers/*` |
| Requests | `backend/app/Modules/ProductionModels/Requests/*` |
| Services | `backend/app/Modules/ProductionModels/Services/*` |
| Rotas | `backend/app/Modules/ProductionModels/Routes/api.php` |
| Rotas de teste | `backend/tests/Feature/ProductionModelsModuleTest.php` |

**Permissão (`E-03`):** o módulo usa `productive.technical_sheets` com as habilidades existentes (`view`, `create`, `update`, `delete`). **Nenhum slug novo** — criar `productive.production_models` exigiria entrada em `CoreModuleSeeder`, propagação na matriz de perfis e mudança de tela de Perfis (fora do escopo). Reaproveitar o slug garante que quem administra fichas administra modelos, que é exatamente a regra do `DA-07` para este recurso.

#### 5.2.1 Alcance verificado do reuso — **nenhuma permissão nova nesta fase**

A afirmação acima foi conferida no código e na migration que provisiona o escopo, não presumida:

| Fato | Verificação |
|---|---|
| o escopo existe e alcança as rotas | `productive.technical_sheets` é **nível 3** sob `productive`, `route = /fichas-tecnicas`, `order = 6`, criado por `2026_10_21_100600_provision_technical_sheets_navigation.php`; as rotas de fichas vivem sob o **mesmo** `module.permission:productive.technical_sheets` no `TechnicalSheets/Routes/api.php` |
| a decisão é de um ponto único | `EnsureModulePermission` consulta `PermissionService::hasPermission($companyId, $groupId, $module, $action)`, cuja ordem de resolução é **super_admin → concessão viva do grupo → revogação explícita (`onlyTrashed`) → herança do escopo-pai** (`F3-SC-R06`) |
| o grupo gestor já recebeu o escopo | no provisionamento, a migration **replica por grupo** as permissões de `productive.processes`, com `can_delete` **copiado da origem** — não forçado |
| o cliente descobre as habilidades | `GET /api/v1/production-models/permissions` devolve `{view, create, update, delete}` exatamente como `TechnicalSheetController::permissions` (:72-85) faz hoje |
| nada precisa ser semeado | **zero** linha nova em `modules`, `CoreModuleSeeder`, `GroupTemplateSeeder` ou matriz de Perfis; **zero** item de menu (a F1 não tem tela — §5.10) |

**Consequências aceitas e declaradas:**

1. empresa cujo grupo recebeu o escopo **sem** `can_delete` (porque herdou de um `productive.processes` com `can_delete = 0`) recebe **`403`** no `DELETE` — comportamento correto do produto, não defeito da F1; a F1 **não** eleva `can_delete` para si;
2. perfil que teve o escopo **explicitamente revogado** na tela de Perfis continua sem acesso, mesmo herdando do pai — o módulo novo herda a correção do `F3-SC-R06` sem código adicional;
3. se o Gerente quiser escopo próprio por módulo no futuro, é migration de provisionamento + matriz (F6), **não** mudança da F1 — registrado como `P-01`.

### 5.3 Schema — 6 tabelas novas (migration aditiva em `migrations-core`)

Convenções obrigatórias (cada uma **verificada** nas 7 migrations reais de fichas — §0.2):

- `id` bigint unsigned auto-increment e `timestamps()` em todas as tabelas;
- **`company_id` nas 6 tabelas**, `foreignId()->constrained('companies')->cascadeOnDelete()`, como em `technical_sheet_*`: toda filha carrega a empresa, o que permite índice por empresa e leitura escopada sem `join`;
- **coerência de empresa pai/filho** é regra de **aplicação**: o serviço copia o `company_id` do pai e nunca aceita `company_id` do cliente (§5.5). A FK só garante que a empresa existe; ela não garante que a filha é da mesma empresa do pai. Teste obrigatório: `T-F1-19`;
- **atribuição de autor:** `TracksUserAudit` (`created_by`/`updated_by`) **só** em `production_models` e `production_model_revisions`. As quatro tabelas-filhas ficam com `company_id` + `timestamps`, exatamente como `technical_sheet_stages`, `technical_sheet_stage_resources`, `technical_sheet_stage_materials` e `technical_sheet_variables` — o autor da gravação está na revisão (R1-01);
- **tipos, tamanhos e escalas rigorosamente iguais aos de `technical_sheet_*`** (equivalência abaixo) — a promoção (§5.4) é cópia campo a campo, e escala divergente exigiria conversão, que é exatamente o que **C-02** proíbe;
- **sem `softDeletes`** (`archived` é estado explícito, `E-04`), como na ficha, onde o lixo existe **só** em `technical_sheets`;
- referências a cadastro (`productive_processes`, `productive_operations`, `productive_resources`, `materials`) usam `restrictOnDelete()`, como na ficha: cadastro inativado nunca apaga composição. Nenhum caminho de produto apaga `companies` (`CompanyController` só mexe em configuração de módulo e token), logo o `cascade` de empresa é salvaguarda, não operação de rotina.

**Equivalência de coluna com a ficha (a promoção é cópia, não conversão):**

| Modelo | Ficha | Tipo idêntico |
|---|---|---|
| `production_model_revisions.base_quantity` / `base_unit` | `technical_sheet_versions.base_quantity` / `base_unit` | `decimal(12,4)` / `string(20)` |
| `production_model_stages.setup_time_minutes` / `setup_cost` / `run_time_minutes` | `technical_sheet_stages` (mesmos nomes) | `decimal(10,2)` / `decimal(15,4)` / `decimal(10,4)` |
| `production_model_stages.setup_cost_mode` | idem | `string(24)`, default `stage` |
| `production_model_stage_resources.quantity` | idem | `decimal(10,4)`, default `1` |
| `production_model_stage_materials.quantity` / `unit` / `*_unit_factor` / `waste_percent` | idem | `decimal(12,4)` / `string(20)` / `decimal(16,6)` / `decimal(5,2)` default `0` |
| `production_model_variables.name` / `suggested_value` / `position` | idem (`value` → `suggested_value`) | `string(80)` / `string(255)` / `unsignedSmallInteger` |

**`setup_cost_mode` pode nascer na migration base.** Na ficha a coluna chegou depois (`2026_10_26_120000_add_setup_cost_mode_to_technical_sheet_stages`); no modelo novo não há histórico a preservar, então ela entra direto em `production_model_stages` com `default 'stage'` — o resultado final é idêntico ao da ficha.

**Coluna nula ≠ regra fraca.** Toda coluna que a ficha aceita nula continua nula no modelo; a obrigatoriedade de §2.4–§2.6 é **regra de integridade derivada** (F2, códigos `model.*`), não restrição de coluna. Motivo: promovendo uma versão `active`, esses campos já vêm preenchidos pela aptidão (R-16), e um modelo criado por payload pode nascer incompleto de propósito — o que não se admite é ele ser **publicado** incompleto (§4).

**(1) `production_models`**

| Coluna | Tipo | Regra |
|---|---|---|
| `code` | `string(40)` | obrigatório; único por empresa (`production_models_company_code_unique`, espelhando `technical_sheets_company_code_unique`) |
| `name` | `string(160)` | obrigatório |
| `productive_process_id` | `unsignedBigInteger` FK → `productive_processes` (`restrictOnDelete`) | obrigatório |
| `application_scope` | `string(255)` | obrigatório (C-14) |
| `status` | `string(20)` default `draft` | valores de §1.9; **derivado**, nunca editável por payload |
| `published_revision_id` | `unsignedBigInteger null` | preenchido na **F2**; **sem** FK declarada (ciclo `models ↔ revisions` na ordem da migration) — integridade no serviço de publicação |
| `suspended_at`/`suspended_by`, `archived_at`/`archived_by` | `timestamp null` / `unsignedBigInteger null` | F2 |
| índices | `(company_id, status)`, `(company_id, productive_process_id)` | listagem e filtro |

**(2) `production_model_revisions`**

| Coluna | Tipo | Regra |
|---|---|---|
| `production_model_id` | FK → `production_models` (`cascadeOnDelete`) | obrigatório |
| `revision_number` | `unsignedSmallInteger` | começa em 1; único por modelo (`production_model_revisions_model_number_unique`) |
| `status` | `string(20)` default `draft` | `draft`/`published`/`archived` (§4.3); **derivado**, nunca editável por payload |
| `draft_guard` / `published_guard` | `tinyInteger null` | guardas de unicidade, **espelhando `technical_sheet_versions`**: `null` quando não se aplica e `1` no estado que deve ser único; únicos `(production_model_id, draft_guard)` e `(production_model_id, published_guard)` garantem **uma revisão em rascunho por modelo** e **uma publicada por modelo** sem depender só do serviço (R1-03) |
| `submitted_by` / `submitted_at`, `published_by` / `published_at` | `unsignedBigInteger null` / `timestamp null` | colunas criadas **já na F1** (como `content_hash`), gravadas na **F2**; criar agora evita migration nova no meio da F2 |
| `base_quantity` | `decimal(12,4)` | obrigatório, `> 0` (mesma escala de `technical_sheet_versions.base_quantity`) |
| `base_unit` | `string(20)` | obrigatório, em `UnitVocabulary` |
| `notes` | `text null` | transporte direto (C-06) |
| `source_technical_sheet_id` | `unsignedBigInteger null` | procedência: ficha de origem |
| `source_technical_sheet_version_id` | `unsignedBigInteger null` | procedência: versão de origem |
| `content_hash` | `string(64) null` | preenchido na **F2** no ato de publicar; a F1 cria nulo |
| índices | `(company_id, production_model_id, status)`, `(company_id, source_technical_sheet_version_id)` | leitura por modelo e rastreio reverso da origem |

**Procedência (`source_*`) é imutável e não tem FK** (R1-04). Regras, todas testáveis:

1. os dois campos são `prohibited` no payload (§5.5) — só a **promoção** (§5.4) os grava, dentro da transação;
2. `PUT`/`DELETE` nunca os zeram nem os trocam; republicar a partir de outra ficha é **modelo novo**;
3. **sem FK** para `technical_sheets`/`technical_sheet_versions`, porque a promoção precisa sobreviver ao arquivamento da ficha de origem e a F1 não pode impor `restrict` que impeça operação legítima da ficha. O que impede órfão de fato: `discardVersion` só apaga **rascunho** e `delete` de ficha já é `409` quando existe versão ativada (`TechnicalSheetService` :442-470, :911-943) — **versão `active` nunca é apagada**;
4. mesmo assim, o `GET` do modelo devolve `source_missing: true` quando a origem não resolver, em vez de falhar (leitura tolerante, sem `join` obrigatório).

**(3) `production_model_stages`**

| Coluna | Tipo | Regra |
|---|---|---|
| `production_model_revision_id` | FK (`cascadeOnDelete`) | obrigatório |
| `sequence` | `unsignedSmallInteger` | 1..n, único por revisão (`production_model_stages_revision_sequence_unique`) |
| `productive_operation_id` | FK → `productive_operations` (`restrictOnDelete`) | obrigatório |
| `label` | `string(120) null` | cópia (mesmo tamanho da ficha) |
| `setup_time_minutes` | `decimal(10,2) null` | obrigatório por integridade |
| `setup_cost` | `decimal(15,4) null` | obrigatório **condicional** (modalidade) |
| `setup_cost_mode` | `string(24)` default `stage` | **normalizado** por `setupCostMode()` (C-10), como na ficha |
| `run_time_minutes` | `decimal(10,4) null` | obrigatório por integridade |
| `is_parallelizable` | `boolean` default `false` | descritivo (C-11, `P-06`) |
| `is_outsourced` | `boolean` default `false` | — |
| `outsourced_cost_basis` | `string(20) null` | obrigatório **condicional** (terceirizada) |
| `outsourced_supplier_name` | `string(160) null` | transporte direto |
| `notes` | `text null` | transporte direto |
| índices | `(company_id, productive_operation_id)`, `(productive_operation_id)` | espelho exato de `technical_sheet_stages`: a leitura por empresa e a checagem de operação em uso |
| **ausente por decisão** | — | `outsourced_cost` (C-03) — a coluna da ficha **não** é copiada |

**(4) `production_model_stage_resources`**

| Coluna | Tipo | Regra |
|---|---|---|
| `production_model_stage_id` | FK (`cascadeOnDelete`) | obrigatório |
| `productive_resource_id` | FK → `productive_resources` (`restrictOnDelete`) | obrigatório; único por etapa (`production_model_stage_resources_stage_resource_unique`) |
| `quantity` | `decimal(10,4)` default `1` | obrigatório, `> 0` |
| `is_primary` | `boolean` default `false` | no máximo **1** por etapa |
| `notes` | `text null` | transporte direto |
| índices | `(company_id, productive_resource_id)` | espelho de `technical_sheet_stage_resources`: recurso em uso por empresa (checagem de `restrict` antes de inativar cadastro) |

**(5) `production_model_stage_materials`**

| Coluna | Tipo | Regra |
|---|---|---|
| `production_model_stage_id` | FK (`cascadeOnDelete`) | obrigatório |
| `material_id` | FK → `materials` (`restrictOnDelete`) | obrigatório; único por etapa (`production_model_stage_materials_stage_material_unique`) |
| `consumption_mode` | `string(20)` default `per_unit` | `per_unit`/`per_batch` |
| `quantity` | `decimal(12,4)` | obrigatório, `> 0` |
| `unit` | `string(20)` | obrigatório, em `UnitVocabulary` |
| `material_unit_factor` | `decimal(16,6) null` | **declarado** (C-02) |
| `base_unit_factor` | `decimal(16,6) null` | **declarado** (C-02) |
| `waste_percent` | `decimal(5,2)` default `0` | `0..100` (mesma escala da ficha) |
| `notes` | `text null` | transporte direto |
| índices | `(company_id, material_id)` | espelho de `technical_sheet_stage_materials`: material em uso por empresa |

**(6) `production_model_variables`**

| Coluna | Tipo | Regra |
|---|---|---|
| `production_model_revision_id` | FK (`cascadeOnDelete`) | obrigatório |
| `name` | `string(80)` | obrigatório; único por revisão (`production_model_variables_revision_name_unique`) |
| `source` | `string(20)` default `manual` | espelha a ficha; **não** varia por modelo |
| `value_type` | `string(20)` default `text` | `text`/`number`/`boolean` (sem `single_select`, C-12) |
| `suggested_value` | `string(255) null` | **sugestão** — a ficha é quem decide o valor (C-05) |
| `unit` | `string(20) null` | unidade declarada, quando `value_type = number` |
| `position` | `unsignedSmallInteger` default `0` | ordem de apresentação |
| `notes` | `string(255) null` | transporte direto (mesmo tamanho da ficha) |
| **ausentes por decisão** | — | `catalog_item_attribute_id` (C-04), tabela de opções (C-12), qualquer vínculo de custo (`DA-05`) |
| índices | só o único `(production_model_revision_id, name)` | a variável é lida sempre pela revisão; índice adicional por empresa seria redundante com `company_id` já presente e nunca é usado como filtro isolado |

**(7) Restrições de integridade que o schema garante (e que os testes devem provar)**

| Restrição | Mecanismo | Falha observável |
|---|---|---|
| `code` único por empresa | `unique(company_id, code)` | `422` na validação (`distinct`/`unique` no `Request`), **nunca** `500` de constraint |
| `revision_number` único por modelo | `unique(production_model_id, revision_number)` | `422` |
| 1 rascunho e 1 publicada por modelo | `draft_guard`/`published_guard` | `409` (`model.version_conflict`, §3.2) devolvido pelo serviço **antes** do banco |
| `sequence` única por revisão | `unique(revision_id, sequence)` | `422`; o serviço deriva `1..n` da ordem do array (§5.5), então o erro só aparece em payload malformado |
| recurso/material único por etapa | únicos de §(4)/§(5) | `422` (`stages.*.resources.*…`), como na ficha |
| filha sempre na empresa do pai | regra de serviço (`company_id` copiado do pai) + `T-F1-19` | `404` na leitura de modelo de outra empresa; **não** há escrita entre empresas |
| cadastro não some debaixo da composição | `restrictOnDelete()` nas 4 FKs de cadastro | `409`/erro de FK ao tentar apagar operação/recurso/material em uso |
| apagar modelo leva revisões e conteúdo | `cascadeOnDelete()` de `production_models` → revisões → etapas → recursos/materiais, e revisão → variáveis | órfão impossível |
| apagar empresa leva tudo | `cascadeOnDelete()` em `company_id` | salvaguarda (nenhum caminho de produto apaga empresa) |

`down()` da migration: `dropIfExists` na ordem inversa de FK. Nenhuma tabela existente é alterada — a migration é **puramente aditiva**, requisito para rodar em base com dados.

### 5.4 Promoção de ficha ativa a modelo (o caminho de entrada)

`POST /api/v1/production-models/from-technical-sheet` — cria modelo + revisão 1 + conteúdo, em **uma transação**.

**Pré-condições (todas verificadas dentro do `lockForUpdate`):**

| # | Condição | Falha |
|---|---|---|
| 1 | versão existe, é da empresa do contexto e a **ficha** dela não está descartada (`technical_sheets.deleted_at` nulo — `technical_sheet_versions` **não** tem `deleted_at`, R1-09) | **404** |
| 2 | versão `status = active` | **409** `production_model.source_not_active` |
| 3 | `code` do modelo livre na empresa | **422** (validação de unicidade) |
| 4 | `productive_process_id` informado, ativo, da empresa | **422** |

> **Não** se exige aptidão (C-01), não se exige `catalog_item_id`, não se exige revisão anterior. Uma versão `active` que responda 422 ao `/cost` **pode** ser promovida: o modelo descreve o roteiro, e o custo é do item.

**Payload:**

```json
{
  "technical_sheet_version_id": 32,
  "code": "MOD-CARTAZ-4P",
  "name": "Cartaz 4 páginas — offset",
  "productive_process_id": 7,
  "application_scope": "Cartazes A3–A0 em papel couché, tiragens acima de 500"
}
```

**Cópia (ordem determinística):** cabeçalho (`base_quantity`, `base_unit`, `notes`) → etapas por `sequence` → recursos por `id` → materiais por `id` → variáveis por `position` → normalizações obrigatórias (C-10 modalidade, C-12 variável de atributo, C-05 `value` → `suggested_value`).

**Procedência gravada:** `source_technical_sheet_id` + `source_technical_sheet_version_id` na revisão. Sem isso não há como responder "de onde veio este modelo" na F3/F6.

**Não copiado (nunca):** `commercial_unit_factor`, `effective_from`, `status`, `origin_version_id` (C-07); `outsourced_cost` (C-03); `catalog_item_attribute_id` (C-04); `catalog_item_id` (o modelo não tem item); qualquer tabela de opções.

### 5.5 Contrato HTTP (F1)

Prefixo: `/api/v1/production-models`. Todas as rotas com o grupo de middleware padrão de módulo (`token.expiration`, `auth:sanctum`, `company.context`, `password.changed`) + `module.permission:productive.technical_sheets,{ability}` — mesmo bloco de `TechnicalSheets/Routes/api.php:20-45`.

| Método | Rota | Habilidade | Retorno | Observação |
|---|---|---|---|---|
| `GET` | `/api/v1/production-models` | `view` | `200 {data:[…], meta:{current_page, per_page, total, last_page}}` | filtros `search` (code/name), `status`, `productive_process_id`; ordenação `name`/`code`/`created_at` |
| `GET` | `/api/v1/production-models/options` | `view` | `200 {data:[{id,code,name,status,revision_id,revision_number,application_scope}]}` | só modelos `published` (alimentará o seletor da F4); F1 devolve vazio por não haver publicação |
| `GET` | `/api/v1/production-models/{id}` | `view` | `200 {data:{…, revisions:[…]}}` | inclui a revisão de trabalho **com** o conteúdo completo |
| `POST` | `/api/v1/production-models` | `create` | `201 {data:{…}}` | cria modelo **+** revisão 1 `draft` com conteúdo no mesmo payload |
| `PUT` | `/api/v1/production-models/{id}` | `update` | `200 {data:{…}}` | edita **cabeçalho do modelo** (`code`, `name`, `productive_process_id`, `application_scope`); não toca conteúdo |
| `PUT` | `/api/v1/production-models/{id}/revisions/{revisionId}` | `update` | `200 {data:{…}}` | edita conteúdo da revisão `draft`; **substituição total** (§5.5.1) |
| `DELETE` | `/api/v1/production-models/{id}` | `delete` | `204` | exclui modelo e, em cascata, revisões e conteúdo — **somente** se nunca publicado (§5.5.2) |
| `GET` | `/api/v1/production-models/permissions` | `view` | `200 {data:{view,create,update,delete}}` | espelho de `TechnicalSheetController::permissions`; é o que permite à F6 esconder ação sem tentar e receber `403` (§5.2.1) |
| `POST` | `/api/v1/production-models/from-technical-sheet` | `create` | `201 {data:{…}}` | §5.4 |

**São 9 endpoints** (8 de recurso + `/permissions`).

**Decisões de contrato (explícitas, para não repetir o problema do `F4-HTTP-01`):**

| Tema | Decisão |
|---|---|
| Semântica do `PUT` de conteúdo | **substituição total estrita**: coleção **ausente** → **`422`**; coleção **presente e vazia** (`[]`) → remoção **intencional** do conteúdo. Não existe `PATCH` parcial na F1, e o cliente nunca "esquece" uma coleção sem que isso seja erro. Motivo: com 3 níveis aninhados, `PUT` parcial é ambíguo (campo ausente ≠ campo nulo). Detalhe em §5.5.1; travado por `T-F1-06`/`T-F1-07`. |
| Chaves desconhecidas no payload | **descartadas em silêncio**, como já ocorre nas fichas (`normalized()` percorre só `COLUMNS`) — comportamento herdado e documentado, não corrigido aqui |
| `404` x `403` | recurso de outra empresa → **404** sempre (`forCompany`); sem permissão → **403** do middleware |
| Empresa no payload | **nunca** aceita: `company_id` vem do contexto (`company.context`), jamais do corpo |
| Status no payload | **ignorado**: `status` do modelo é derivado (§1.9) e o da revisão só muda por ato de F2 |
| Modelo já publicado | `DELETE` → **409** `production_model.published_cannot_delete`; use arquivamento (F2) |
| Revisão não-`draft` | `PUT` de conteúdo → **409** `production_model.revision_not_editable` |
| Duas revisões `draft` | impossível: `draft_guard` é **único no banco** (`R1-03`) e a F1 cria **uma** revisão por modelo; a segunda nasce na F2 |

#### 5.5.1 `PUT` de conteúdo — contrato fechado

**Payload completo é obrigatório.** As **quatro** coleções precisam estar presentes: `stages` e `variables` (nível da revisão) e, dentro de cada etapa, `resources` e `materials`.

| Situação | Resultado |
|---|---|
| `stages` ausente | **`422`** (`The stages field is required.`) |
| `stages: []` | aceito — conteúdo zerado; a revisão existe e fica incompleta por **integridade** (F2 barra a publicação), não por validação |
| `stages[i].resources` ausente | **`422`** |
| `stages[i].resources: []` / `materials: []` | aceito — etapa sem recurso / sem material |
| `variables` ausente | **`422`**; `variables: []` = revisão sem variáveis |
| escalar opcional ausente (`label`, `setup_cost`, `notes`, fatores…) | gravado `NULL` — determinístico, porque o payload é completo |
| `stages[i].id`, `resources[j].id`, `materials[j].id`, `variables[k].id` | **`422`** (`prohibited`): os ids dos filhos são **recriados** |
| `stages[i].sequence` | **`422`** (`prohibited`): a `sequence` é **derivada da ordem do array** (1..n) |
| `company_id`, `status`, `source_*`, `content_hash`, `published_revision_id`, `revision_number` | **`422`** (`prohibited`) |
| falha de validação em qualquer nível | **`422`** e **zero escrita** (nada é apagado antes de o payload ser aceito) |

**Algoritmo (uma transação):** `lockForUpdate` na revisão → `status === draft` (senão `409`) → validar o payload inteiro → apagar o conteúdo atual (etapas por `delete()` com cascata em recursos/materiais; variáveis por `delete()`) → reinserir na ordem do array com `sequence = índice + 1` → devolver a revisão reidratada no mesmo shape do `GET`.

**Por que apagar-e-reinserir:** os ids de filho **mudam a cada gravação**, e payload idêntico produz conteúdo idêntico (o oposto de um merge por id, que exigiria o cliente guardar ids de netos). Custo aceito e declarado: `updated_at` dos filhos muda sempre; `created_by` do filho não existe (§5.3), o autor da gravação está na revisão. A F6 nunca referencia id de filho — ela envia o formulário inteiro, exatamente como o editor de versão da ficha faz.

**Divergência consciente da ficha (`E-08`):** `ValidatesVersionPayload` usa `nullable|array` nas coleções, o que torna "ausente" e "vazio" indistinguíveis. A ficha **não** é alterada (§5.1); o modelo nasce com a regra estrita.

#### 5.5.2 `DELETE` de modelo — contrato fechado

O `DELETE` é **físico** (cascata), nunca arquivamento, e só existe para modelo **nunca publicado**:

| # | Condição (verificada no serviço, dentro da transação) | Falha |
|---|---|---|
| 1 | modelo existe e é da empresa do contexto | `404` |
| 2 | `published_revision_id` nulo | `409` — use arquivamento (F2) |
| 3 | nenhuma revisão com `status != draft` (nem `published`, nem `archived`) | `409` |
| 4 | nenhuma referência externa ao modelo (F1: nenhuma; a checagem existe para as F3–F5 e devolve `409` em vez de estourar FK) | `409` |
| 5 | habilidade `delete` (§5.2.1 — `can_delete = 0` ⇒ `403`) | `403` |

**Transação e auditoria:** `lockForUpdate` no modelo → apagar revisões (a cascata leva etapas, recursos, materiais e variáveis) → apagar o modelo → gravar `production_model.deleted` com `code`, `revision_count`, `stages_count`. Tudo ou nada: falha em qualquer passo desfaz.

**Por que não `softDeletes` (`E-04`):** o produto já usa estado explícito para composição (`archived` na F2); lixo em tabela com `code` único por empresa criaria colisão de unicidade com o registro descartado. É também o motivo de a F1 só apagar o que **nunca** produziu efeito.

#### 5.5.3 Envelope de erro e o que **não** se inventa

| Status | Corpo | Origem |
|---|---|---|
| `422` | `{message, errors:{campo:[…]}}` | validação Laravel (`Requests`) |
| `403` | `{message}` | `EnsureModulePermission` |
| `404` | `{message}` | `ModelNotFoundException` / escopo de empresa |
| `409` | `{message, errors:{status:[message]}}` | `conflict()` do serviço, **idêntico** a `TechnicalSheetService::conflict()` |

**Não há campo `code` no envelope** (`E-07`). Os rótulos `production_model.*` usados neste documento são **identificadores internos** de decisão e de asserção de teste; o que o cliente recebe é **status + mensagem**. Quem quiser `code` no envelope precisa de errata **global** de contrato — decisão do Gerente, não desta fase (`P-07`).

### 5.6 Validação (`Requests`)

| Request | Regras |
|---|---|
| `StoreProductionModelRequest` | `code` `required\|string\|max:40` + `Rule::unique('production_models','code')->where('company_id', …)`; `name` `required\|string\|max:160`; `productive_process_id` `required\|integer\|min:1` (pertença no serviço); `application_scope` `required\|string\|max:255`; `revision` **`required\|array`** — o modelo nasce **com** conteúdo, senão a F1 criaria modelo vazio que a própria F2 recusaria (`model.no_revisions`); `revision.*` conforme a linha do `PUT` |
| `UpdateProductionModelRequest` | as mesmas, sem `unique` (`->ignore($model->id)`); `prohibited`: `company_id`, `status`, `published_revision_id`, `source_*`, `content_hash` |
| `UpdateProductionModelRevisionRequest` | **coleções obrigatórias** (`E-08`): `stages` `required\|array`, `variables` `required\|array`, `stages.*.resources` `required\|array`, `stages.*.materials` `required\|array`; `prohibited`: `id` em qualquer nível, `stages.*.sequence`, `company_id`, `status`, `source_*`, `content_hash`, `revision_number`; `base_quantity` `required\|numeric\|gt:0\|max:99999999.9999`; `base_unit` `required\|string` + `Rule::in(UnitVocabulary::codes())`; `stages.*.setup_cost_mode` `required\|string` + `Rule::in(TechnicalSheetStage::SETUP_COST_MODES)`; `setup_time_minutes` `nullable\|numeric\|min:0\|max:999999.99`; `setup_cost` `nullable\|numeric\|min:0\|max:99999999999.9999` **`required_if` a modalidade estiver em `SETUP_COST_MODES_REQUIRING_DECLARED_COST`**; `run_time_minutes` `nullable\|numeric\|min:0\|max:999999.9999`; `is_parallelizable`/`is_outsourced` `nullable\|boolean`; `outsourced_cost_basis` `nullable` + `Rule::in(TechnicalSheetStage::OUTSOURCED_BASES)` **`required_if is_outsourced = true`**; `outsourced_supplier_name` `nullable\|string\|max:160`; `stages.*.resources.*.productive_resource_id` `required\|integer\|min:1`; `quantity` `required\|numeric\|gt:0\|max:9999.9999`; `is_primary` `nullable\|boolean` + regra de `after` (**≤ 1 por etapa**); `stages.*.materials.*.consumption_mode` `required\|string` + `Rule::in(TechnicalSheetStageMaterial::CONSUMPTION_MODES)`; `quantity` `required\|numeric\|gt:0\|max:99999999.9999`; `unit` `required\|string` + `Rule::in(UnitVocabulary::codes())`; `material_unit_factor`/`base_unit_factor` `nullable\|numeric\|gt:0\|max:9999999999.999999`; `waste_percent` `required\|numeric\|min:0\|max:100`; `variables.*.name` `required\|string\|min:2\|max:80\|distinct`; `value_type` `required\|string\|in:text,number,boolean`; `suggested_value` `nullable\|string\|max:255`; `unit` `nullable` + `Rule::in(UnitVocabulary::codes())`; `notes` `nullable\|string\|max:255` (**não** 2000, ao contrário da ficha — `P-08`) |
| `PromoteTechnicalSheetRequest` | `technical_sheet_version_id` `required\|integer\|min:1`; `code`/`name`/`productive_process_id`/`application_scope` como acima; `prohibited`: `company_id`, `status`, `source_*` |

`UnitVocabulary::codes()` é método real de `app/Modules/TechnicalSheets/Support/UnitVocabulary.php` (**11 unidades, 6 dimensões** — verificado em execução) — não se inventa vocabulário novo. Os vocabulários de etapa vêm das constantes reais de `TechnicalSheetStage` (`SETUP_COST_MODES` = `stage`/`resource`/`stage_plus_resource`, `SETUP_COST_MODES_REQUIRING_DECLARED_COST`, `OUTSOURCED_BASES`) e de `TechnicalSheetStageMaterial` (`CONSUMPTION_MODES`), sempre por **leitura** — nenhum desses arquivos é alterado (§5.1). `Concerns/ValidatesVersionPayload` é a **referência** de escalas e mensagens, mas **não** é reutilizado: ele valida `value` (o modelo tem `suggested_value`), `catalog_item_attribute_id` e `single_select`, chaves que o modelo não possui — e alterá-lo seria mexer em arquivo da ficha (§5.1).

**Modalidade de preparação é normalizada, nunca recusada por valor estranho:** o payload aceita só as três modalidades (`Rule::in`), e o serviço ainda aplica `normalizeSetupCostMode()` na leitura — legado desconhecido cai em `stage`, como na ficha (C-10).

Pertença de alvo (`productive_process_id`, `productive_operation_id`, `productive_resource_id`, `material_id`) é validada **no serviço**, com `where company_id` — não apenas `exists`, que aceitaria id de outra empresa. (Lição explícita do `D-5` do `F4-HTTP-01`: validador que "confia na composição" deixa passar id estrangeiro.)

### 5.7 Arquivos previstos (nenhum existe hoje)

| # | Arquivo | Natureza |
|---|---|---|
| 1 | `backend/database/migrations-core/2026_11_24_XXXXXX_create_production_models_tables.php` | migration aditiva (6 tabelas) |
| 2 | `backend/app/Modules/ProductionModels/Models/ProductionModel.php` | model |
| 3 | `.../Models/ProductionModelRevision.php` | model |
| 4 | `.../Models/ProductionModelStage.php` | model |
| 5 | `.../Models/ProductionModelStageResource.php` | model |
| 6 | `.../Models/ProductionModelStageMaterial.php` | model |
| 7 | `.../Models/ProductionModelVariable.php` | model |
| 8 | `.../Services/ProductionModelService.php` | CRUD + listagem + exclusão guardada |
| 9 | `.../Services/ProductionModelPromotionService.php` | promoção de ficha ativa (§5.4) |
| 10 | `.../Controllers/ProductionModelController.php` | as **9** ações de §5.5 (inclui `permissions` e `from-technical-sheet`) |
| 11 | `.../Requests/StoreProductionModelRequest.php` | validação |
| 12 | `.../Requests/UpdateProductionModelRequest.php` | validação |
| 13 | `.../Requests/UpdateProductionModelRevisionRequest.php` | validação |
| 14 | `.../Requests/PromoteTechnicalSheetRequest.php` | validação |
| 15 | `.../Presenters/ProductionModelPresenter.php` | envelope `data` |
| 16 | `.../Routes/api.php` | rotas (auto-descobertas por `bootstrap/app.php:21-38`) |
| 17 | `backend/tests/Feature/ProductionModelsModuleTest.php` | testes `T-F1-*` |

**17 arquivos**, todos novos. Nenhum `frontend/`, nenhum seeder, nenhum provider, nenhuma alteração em módulo existente.

### 5.8 Dependências

| Dependência | Situação |
|---|---|
| `UnitVocabulary` | **existe** (11 unidades, 6 dimensões) |
| `TracksUserAudit` | **existe** — `created_by`/`updated_by` automáticos |
| `AuditLogService::log(...)` com `origin` | **existe** desde `B0.1` |
| `EnsureModulePermission` + `PermissionService` | **existe** |
| `TechnicalSheetStage::setupCostMode()` / `SETUP_COST_MODES` | **existe** — reuso de leitura, sem alterar o arquivo |
| Models `TechnicalSheet*` (leitura da versão de origem) | **existe** — leitura, sem alteração |
| Migrations | nenhuma nova fora a de §5.3 |
| Composer/npm | **nenhuma** dependência nova |

Nenhuma dependência está pendente. Por isso a F1 é executável **agora**, ao contrário do `F4-HTTP-01`, que parou por contrato faltante.

### 5.9 Testes, controles negativos e critérios de aceite

**21 testes**, **8 controles negativos** e **10 critérios de aceite** — os números fechados da F1 (`R1-11`).

| ID | Teste | Prova |
|---|---|---|
| **T-F1-01** | `POST /production-models` cria modelo + revisão 1 `draft` com conteúdo completo | `201`, contagens por tabela, `status` derivado `draft`, `draft_guard = 1` |
| **T-F1-02** | promoção de versão `active` copia cabeçalho, etapas, recursos, materiais e variáveis | valores idênticos aos da origem, **incluindo escalas** (`1.8590` continua `1.8590`) |
| **T-F1-03** | promoção de versão **não** `active` (rascunho) | `409`, **zero** escrita |
| **T-F1-04** | promoção de versão de **outra empresa** | `404`, **zero** escrita |
| **T-F1-05** | `PUT` de conteúdo substitui coleções por completo | etapa removida deixa de existir; etapa nova nasce com `sequence` derivada (1..n) |
| **T-F1-06** | `PUT` com `stages` **ausente** | **`422`** e o conteúdo anterior **intacto** (R1-05; nenhuma linha apagada) |
| **T-F1-07** | `PUT` com `stages: []` | aceito — remoção **intencional** do conteúdo, contagens zero |
| **T-F1-08** | `PUT` com `id`, `sequence`, `company_id`, `status` ou `source_*` no payload | **`422`** em cada caso (`prohibited`), **zero** escrita |
| **T-F1-09** | promoção de versão com variável `catalog_attribute` + `single_select` | vira `text` manual, `suggested_value` preenchido, **sem** vínculo de atributo |
| **T-F1-10** | `setup_cost_mode` legado (`NULL`/valor inválido) na origem | revisão do modelo guarda `stage` (C-10) |
| **T-F1-11** | invariantes de schema (M4/M5) | colunas `outsourced_cost` e `catalog_item_attribute_id` **não existem** em nenhuma tabela do modelo |
| **T-F1-12** | isolamento multiempresa na leitura/escrita | modelo de A invisível em B (`404` em `GET`/`PUT`/`DELETE`), listagem filtrada |
| **T-F1-13** | autorização | sem `create` → `403` no `POST`; sem `delete` → `403` no `DELETE` |
| **T-F1-14** | `DELETE` de modelo nunca publicado | `204` + cascata real (0 linhas em todas as tabelas filhas) |
| **T-F1-15** | `DELETE` de modelo publicado (semeado como `published`) | `409`, nada removido |
| **T-F1-16** | auditoria da promoção e da exclusão | eventos com `entity_id`, `company_id`, `origin='api'`; exclusão grava `production_model.deleted` com contagens |
| **T-F1-17** | `application_scope` obrigatório | `422` sem o campo; `422` com string vazia |
| **T-F1-18** | alvo estrangeiro no payload (`material_id` de outra empresa) | `422`, **zero** escrita |
| **T-F1-19** | isolamento **das filhas** (R1-02) | `company_id` de toda filha é o do pai; nenhuma linha é criada com empresa do payload, mesmo enviando `company_id` forjado; `GET` de modelo de outra empresa não devolve conteúdo |
| **T-F1-20** | rollback transacional | falha no meio da gravação (ex.: material inválido na 3ª etapa) → **nenhuma** linha criada/alterada, nem na promoção nem no `PUT` |
| **T-F1-21** | `GET /permissions` | devolve `{view,create,update,delete}` coerente com o perfil; perfil com `can_delete = 0` recebe `403` real no `DELETE` (§5.2.1) |

**Controles negativos** (prova de que os testes não são tautológicos):

| ID | Mutação | Espera-se |
|---|---|---|
| **NC-F1-01** | remover a checagem de `status = active` na promoção | `T-F1-03` falha |
| **NC-F1-02** | copiar `setup_cost_mode` bruto (sem `normalizeSetupCostMode()`) | `T-F1-10` falha |
| **NC-F1-03** | aceitar `company_id` do payload | `T-F1-19` falha |
| **NC-F1-04** | trocar `where company_id` por `find(id)` na validação de alvo | `T-F1-18` falha |
| **NC-F1-05** | remover a checagem de publicação no `DELETE` | `T-F1-15` falha |
| **NC-F1-06** | afrouxar `stages`/`variables` para `nullable\|array` (como na ficha) | `T-F1-06` falha |
| **NC-F1-07** | remover `prohibited` de `id`/`sequence` | `T-F1-08` falha |
| **NC-F1-08** | tirar o `lockForUpdate`/transação do `PUT` e apagar antes de validar | `T-F1-20` falha |

**Critérios de aceite:**

| ID | Critério |
|---|---|
| **AC-F1-01** | **21** testes `T-F1-*` verdes e **8** controles negativos aplicados e revertidos com `diff` vazio |
| **AC-F1-02** | suíte oficial (`infrastructure/tests/run-suites.sh suites`) sem regressão: `steps_failed=0`, `suite_exit=0` |
| **AC-F1-03** | `php -l` limpo nos **17** arquivos; nenhum arquivo de `frontend/` no `git status` da fase |
| **AC-F1-04** | **regressão de fichas:** `TechnicalSheetsModuleTest`, `TechnicalSheetCostCalculationTest` e `TechnicalSheetCostCompositionEquivalenceTest` verdes **sem edição** — prova de que a F1 não acoplou. Complemento declarado: `createVersion`/`updateVersion` (usados pela promoção) **não têm teste hoje** (`P-04`), então a F1 cobre o caminho com `T-F1-01`/`T-F1-02` a partir do próprio módulo |
| **AC-F1-05** | **isolamento de entidades relacionadas:** nenhuma filha criada/alterada com empresa diferente do pai; `GET`/`PUT`/`DELETE` de modelo de outra empresa devolve `404`; a listagem nunca vaza nome, código ou conteúdo de outro tenant (`T-F1-12`, `T-F1-19`) |
| **AC-F1-06** | **payload incompleto não apaga nada:** `PUT` sem `stages`/`variables`/`resources`/`materials` devolve `422` e o conteúdo permanece **byte a byte** o anterior (`T-F1-06`, `T-F1-08`) |
| **AC-F1-07** | **rollback transacional provado:** falha induzida no meio da promoção e no meio do `PUT` não deixa linha parcial em nenhuma das 6 tabelas (`T-F1-20`) |
| **AC-F1-08** | **contrato de erro conferido:** `409` devolve `{message, errors:{status:[…]}}`, `422` devolve `errors` por campo, `403`/`404` devolvem `message` — **nenhum** campo `code` inventado (§5.5.3) |
| **AC-F1-09** | migration aplicada **só** no banco de testes; `dev` intocado (aplicação é ato de deploy) e `down()` executado no teste de rollback de schema |
| **AC-F1-10** | relatório com evidências versionadas e **nenhuma pendência nova** além de `P-07`/`P-08`; nenhum arquivo da ficha, `frontend/`, seeder ou `composer`/`npm` tocado |

### 5.10 Limites declarados da F1

1. **Sem UI.** O modelo só existe por API (`curl`/teste). A tela é F6.
2. **Sem publicação.** Todo modelo nasce `draft`; `options` devolve vazio. Nada aplicável.
3. **Sem segunda revisão.** `revision_number` sempre 1 na F1; `draft_guard`/`published_guard` já nascem no schema (`R1-03`) para a F2 não precisar de migration nova; a F2 cria a próxima revisão.
4. **Sem exclusão de publicado.** `DELETE` físico só em modelo **nunca publicado** (§5.5.2) — arquivamento é F2.
5. **Sem aptidão.** Nenhuma chamada a `TechnicalSheetReadinessService`.
6. **Sem confirmação.** Nenhuma coluna `model_confirmations` é criada na F1 (F5).
7. **Lacuna herdada:** não há teste hoje cobrindo `createVersion`/`updateVersion` da ficha; a F1 não os cria (fora do escopo), mas registra o buraco como `P-04`.

### 5.11 STOPs da F1

| ID | STOP | Situação |
|---|---|---|
| **S-F1-01** | autorização do Gerente para executar a F1 | **aberto** — bloqueia o início |
| **S-F1-02** | aprovação do schema de §5.3 (6 tabelas, `company_id` + coerência pai/filho, guards de unicidade da revisão, `source_*` imutável **sem FK**, colunas proibidas, restrições de integridade `(7)`) | **aberto** |
| **S-F1-03** | decisão sobre o `DELETE` físico de modelo em `draft` nunca publicado (§5.5.2, permitido aqui) | **aberto** |
| **S-F1-04** | reuso de `productive.technical_sheets` (`E-03`, verificado em §5.2.1) em vez de slug novo | **aberto** |

Nenhum outro STOP: os insumos técnicos estão todos verificados (§0.2). `E-08` (**`PUT`** estrito, coleções obrigatórias) é decisão de engenharia revogável pelo Gerente, **não** STOP: revogá-la só afrouxa validação — nenhum artefato muda de nome.

---

## §6. Pendências para o Gerente

| ID | Pendência | Por que não foi decidida aqui | Bloqueia a F1? |
|---|---|---|---|
| **P-01** | `application_scope` é texto livre: aceitar que a "compatibilidade" do modelo com um item seja descritiva (humana) e não mecânica | decidir critério de compatibilidade é decisão de produto; a F3 vai precisar de um critério verificável e ele **não** pode ser inventado agora | **não** |
| **P-02** | segregação exige dois usuários com `update`: empresas com um único gestor **não conseguem publicar** | resolver exige perfil/habilidade nova (seeder + matriz de perfis) ou bypass administrativo — ambos fora do escopo declarado | **não** (F2) |
| **P-03** | confirmação pendente **não** bloqueia a ativação da versão (§2.11); a garantia é o checklist visível, não um gate | o `MODELO-02` §9.1 prometia o contrário; escolher entre "gate" e "checklist" é decisão gerencial | **não** (F5) |
| **P-04** | não existe teste cobrindo `createVersion`/`updateVersion` da ficha; a promoção da F1 depende desse comportamento | criar cobertura é entrega própria (F1 pode ser aceita sem ela, com risco registrado) | **não** |
| **P-05** | particularidade **tipada** no modelo (atributo + opções) — hoje degradada para texto (C-12) | exigiria tabela de opções e vínculo a `catalog_attributes`, reintroduzindo item no modelo | **não** |
| **P-06** | `is_parallelizable` é descritivo; se o motor passar a usá-lo, o transporte precisa ser revisto | depende de mudança de motor, não de modelo | **não** |
| **P-07** | envelope de erro do produto **não** tem campo `code` (`{message, errors}`), enquanto este documento nomeia decisões como `production_model.*` | padronizar `code` no envelope é errata **global** de contrato (afeta fichas, comercial e todo o resto), não decisão da F1 | **não** |
| **P-08** | `ValidatesVersionPayload` aceita `variables.notes` até 2000 caracteres, mas a coluna é `varchar(255)` — o modelo **não** reproduz o furo (`max:255`) | corrigir a ficha é alteração fora do escopo (§5.1); fica registrado como observação herdada | **não** |

**Nenhuma dessas pendências bloqueia a F1.** A F1 não publica, não aplica, não confirma e não valida compatibilidade — ela apenas persiste conteúdo e o traz de uma ficha ativa. `P-07`/`P-08` são registro, não decisão pendente de execução.

## §7. Decisões de engenharia (`E-xx`)

| ID | Decisão | Onde | Revogável por quem |
|---|---|---|---|
| **E-01** | confirmações em `json` na versão da ficha (`model_confirmations`), não tabela por campo | §2.10 | Gerente (muda F5, não F1) |
| **E-02** | módulo novo `app/Modules/ProductionModels/` | §5.2 | Gerente |
| **E-03** | reuso de `productive.technical_sheets` (`view/create/update/delete`), sem slug novo | §5.2 | Gerente — ver `S-F1-04` |
| **E-04** | **sem** `softDeletes` no modelo: `archived` é estado explícito, e `DELETE` só é permitido em `draft` nunca publicado | §5.3 / §5.5 | Gerente — ver `S-F1-03` |
| **E-05** | `PUT` de conteúdo é **substituição total** (sem `PATCH`, sem merge por id) | §5.5 | Gerente |
| **E-06** | `content_hash` existe no schema desde a F1, preenchido só na F2 | §5.3 | — (sem efeito na F1) |
| **E-07** | identidade de erro: `{code, message, path}` é o formato do **checklist de integridade**, não do envelope HTTP; o envelope entrega status + mensagem e a F1 não inventa `code` | §3.2 / §5.5.3 | Gerente — ver `P-07` |
| **E-08** | `PUT` de conteúdo exige as 4 coleções (divergência consciente do `nullable\|array` da ficha), para que "ausente" nunca apague conteúdo | §5.5.1 | Gerente |

Todas são revogáveis sem refazer a F1, exceto `E-02` (caminho de arquivos) e `E-03` (permissão), que afetam rotas e testes.

## §8. Rastreabilidade das 16 correções

| Correção | Seção | Efeito em artefato |
|---|---|---|
| C-01 | §1.2 | remove gate de aptidão da promoção (F1) e da publicação (F2) |
| C-02 | §1.3 | fatores `nullable` no schema (F1); confirmação condicional (F5) |
| C-03 | §1.4 | coluna `outsourced_cost` **ausente** (F1, `T-F1-11`); M4 vira invariante |
| C-04 | §1.5 | coluna `catalog_item_attribute_id` **ausente** (F1, `T-F1-11`); M5 vira invariante |
| C-05 | §1.6 | `suggested_value` `varchar(255) null` (F1) |
| C-06 | §1.7 | 6 confirmações eliminadas; `notes`/fornecedor = transporte direto (F5) |
| C-07 | §1.8 | 4 campos **não** copiados (F1, `T-F1-02`) |
| C-08 | §1.9 | dois `status` (F1); transições (F2) |
| C-09 | §3.4 | catálogo `model.*` com 12/15 mapeados e **22** códigos totais (F2) |
| C-10 | §1.10 | normalização na promoção (F1, `T-F1-10`) |
| C-11 | §1.11 | `is_parallelizable` copiado sem efeito; `P-06` |
| C-12 | §1.5 | conversão de variável de atributo (F1, `T-F1-09`) |
| C-13 | §1.12 | precedência na reaplicação (F4) |
| C-14 | §1.13 | `application_scope` `varchar(255)` obrigatório (F1, `T-F1-17`) |
| C-15 | §4.2 | segregação por usuário distinto, sem habilidade nova (F2) |
| C-16 | §4.5 | segregação ligada desde a F2, sem bypass (F2) |

## §9. Não escopo e limitações assumidas

### 9.1 Nada disto foi feito nesta fase

| Item | Situação |
|---|---|
| Migration, tabela, model, controller, request, rota, presenter, teste | **nenhum** criado |
| `TechnicalSheetService`, `TechnicalSheetReadinessService`, `TechnicalSheetCostService`, `Cost/*` | **intocados** |
| `CompositionHasher`, motor de custo, R-16 | **intocados** |
| `CoreModuleSeeder`, `PermissionService`, `AuditLogService`, middleware | **intocados** |
| `frontend/` | **intocado** |
| Permissão, perfil ou habilidade nova | **nenhuma** |
| Dependência nova (`composer`/`npm`) | **nenhuma** |
| Commit, push, deploy, build, suíte | **nenhum / nenhuma** |

A única alteração no repositório é este arquivo `.md`.

### 9.2 Limitações declaradas (não são defeitos)

1. **Modelo sem item.** Por decisão `D4`/`DP-M02`, o modelo não conhece produto. Consequência: não há como o modelo afirmar "serve para este item" — a compatibilidade é descritiva (`P-01`).
2. **Custo nunca vem do modelo.** `reference_cost`/`hourly_cost` são lidos do cadastro no cálculo (D-2). O modelo transporta tempo e consumo; `outsourced_cost` não existe nele.
3. **Particularidade degradada a texto** em modelos vindos de ficha com atributo (C-12, `P-05`).
4. **Publicação exige duas pessoas** com `update` (C-15, `P-02`).
5. **Sem gate de confirmação na ativação** (C-13/§2.11, `P-03`).
6. **Sem `PATCH` parcial de conteúdo** (`E-05`).

### 9.3 Riscos residuais

| Risco | Mitigação declarada |
|---|---|
| modelo publicado fica "velho" (cadastro muda depois) | a publicação **revalida** integridade no ato (§4.3); a F3 tratará a deriva |
| promoção em massa polui o catálogo de modelos | `code` único por empresa + listagem filtrável; curadoria é humana |
| `PUT` com coleção **vazia** apaga conteúdo por engano do cliente | comportamento documentado (§5.5/§5.5.1) + `T-F1-07` explícito; coleção **ausente** devolve `422` (`T-F1-06`) — sem merge silencioso |
| isolamento quebrado por `find()` em vez de `where company_id` | `T-F1-12` + `T-F1-18` + `NC-F1-04` |

## §10. Veredito, próximo passo e declarações

### 10.1 Veredito

**APTO PARA EXECUTAR A F1.**

- **16 correções de regra fechadas** (`C-01`…`C-16`), cada uma com âncora em código ou decisão já aprovada.
- **Matriz de responsabilidades fechada** (§2): **17 → 10 obrigatórias + 4 condicionais**, com **6 confirmações eliminadas** e **0 campos exclusivos**.
- **Integridade separada da aptidão** (§3): catálogo `model.*` próprio com **22** códigos, 12 dos 15 códigos de R-16 mapeados, **R-16 intocado**.
- **Contrato de publicação fechado** (§4): ator com `update` distinto do solicitante, **9 ações** de auditoria em 6 linhas, 4 transições, sem permissão nova (§5.2.1 verificada).
- **SPEC da F1 executável** (§5): 6 tabelas, **9 endpoints**, 17 arquivos, **21 testes**, **8** controles negativos, **10** critérios de aceite.
- **Pendências registradas** (`P-01`…`P-08`): **3** gerenciais abertas (`P-01`, `P-02`, `P-03`) de F2/F5, **1** decisão de contrato (`P-07`) e **1** observação herdada (`P-08`) — **nenhuma** bloqueia a F1.

### 10.2 Próximo passo

1. Gerente decide **`S-F1-01`…`S-F1-04`** (§5.11) — em especial o schema (§5.3) e o reuso de `productive.technical_sheets` (`E-03`).
2. Com autorização, executar a F1 exatamente como §5.7–§5.9: 17 arquivos, **21 testes**, **8** controles negativos, **10** critérios de aceite, suíte oficial sem regressão.
3. **F2 a F6 não começam** sem autorização própria. A F2 depende de `P-02` (segregação) para ser operável por um único gestor.

### 10.3 Declarações finais

| # | Declaração |
|---|---|
| 1 | Este documento é **especificação**. Nenhum código de produto, migration, seeder, permissão, tela, dependência ou teste foi criado. |
| 2 | A única alteração **desta fase** é `docs/reports/GRAF-FT-MODELO-03.md` (novo, não versionado). O `docs/reports/GRAF-FT-MODELO-02.md` já estava não versionado **antes** desta rodada e não foi tocado por ela. |
| 3 | Toda afirmação sobre o código foi verificada nesta rodada (§0.2); nenhuma linha de código foi alterada como parte da verificação. |
| 4 | As 16 correções **não** alteram comportamento existente: elas corrigem o que o `MODELO-02` descrevia, não o que o produto faz. R-16, motor de custo e fichas seguem idênticos. |
| 5 | As decisões `E-01`…`E-08` são de engenharia e revogáveis pelo Gerente; as pendências `P-01`…`P-08` são do Gerente e nenhuma bloqueia a F1 (`P-07`/`P-08` são registro). |
| 6 | Sem commit, sem push, sem deploy, sem build e sem execução de suíte nesta fase — nada executável foi tocado. |
| 7 | A F1 **não** foi iniciada. Aguarda `S-F1-01`. |
| 8 | A R1 é **revisão documental**: mudou schema (§5.3), contrato do `PUT`/`DELETE` (§5.5), alcance do reuso de permissão (§5.2.1), testes e critérios (§5.9) e contagens — **sem** tocar em decisão funcional (`C-01`…`C-16`) nem em arquivo de produto. |

---

**Fim do documento — `GRAF-FT-MODELO-03` R1 (24/11/2026).**
