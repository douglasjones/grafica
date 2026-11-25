# GRAF-FT-MODELO-F2-CONTRATO-01 — Contrato de implementação da F2 (publicação, suspensão e arquivamento de modelos produtivos)

**Produto:** GPROS Gráfica (`02-products/gpros-grafica`) · **Fase:** `GRAF-FT-MODELO-F2-CONTRATO-01` (contrato de implementação da F2 do GRAF-FT-MODELO)
**Natureza:** **documentação apenas** — nenhum arquivo de código, migration, seeder, rota ou `frontend/` foi criado ou alterado nesta fase.
**Veredito:** **CONTRATO FECHADO COM 9 DECISÕES A VALIDAR** — **6 endpoints novos** (15 no total), máquina de estados da revisão (`draft → in_review → published → archived`) e do modelo (`draft → published ⇄ suspended → archived`) especificada linha a linha, catálogo dos **22** códigos `model.*` congelado com `path` e mensagem, `content_hash` com canonicalização determinística, matriz de **22 testes** + **8 controles negativos** + **10 critérios de aceite** e **9 decisões** (`D-F2-01`…`D-F2-09`) que o Gerente precisa validar antes da execução. **A F2 não foi implementada.**

---

## §0. Controle do documento

### 0.1 Objetivo

Transformar o contrato de publicação da R1 (`GRAF-FT-MODELO-03.md` §3 e §4) em **SPEC executável** para a F2, sem inferir regra de negócio: onde a R1 não decide, este documento **abre decisão** (`D-F2-xx`) em vez de escolher por conta própria.

| Pergunta | Onde é respondida |
|---|---|
| O que a F2 herda pronto e não pode reinterpretar? | §1 |
| Quais endpoints existem, com que payload, e o que devolvem em cada erro? | §2 |
| Qual é a máquina de estados e quais transições são ilegais? | §3 |
| Quais são as 22 regras de integridade, com `path` e mensagem? | §4 |
| Como concorrência, hash e auditoria são resolvidos? | §5 |
| Que arquivos nascem e quais são tocados, linha a linha? | §6 |
| Que testes provam que funciona, e como se prova que não são tautológicos? | §7 |
| O que **não** foi decidido e depende do Gerente? | §8 |
| Como executar, na ordem, com validação e contenção? | §9 |

### 0.2 Fontes verificadas nesta rodada (leitura de código, não de memória)

| Arquivo | O que foi conferido |
|---|---|
| `backend/app/Modules/ProductionModels/Services/ProductionModelService.php` | `options()` :108-117, `find()` :122-141, `findRevision()` :146-161, `create()` :168, `update()` :223, `replaceRevisionContent()` :272-341, `delete()` :350-394, `insertRevision()` :403-428, `writeContent()` :435-504, `assertProcessOwned()` :509, `assertTargetsOwned()` :529, `ownedIds()` :605, `contentCounts()` :625 |
| `.../Services/ProductionModelPromotionService.php` | `promote()` :48 (único método público) — a F2 **não** o altera |
| `.../Controllers/ProductionModelController.php` | 9 ações em :42, :63, :75, :90, :99, :120, :141, :160, :180 + `__construct` :34 |
| `.../Presenters/ProductionModelPresenter.php` | `detail()` :56-83, `revisionEnvelope()` :90-102, `summary()` :109-140, `option()` :150, `revision()` :218-265, `stage()` :270, `resource()` :311, `material()` :333, `variable()` :360 |
| `.../Routes/api.php` | 9 rotas, ordem literal antes de `/{id}`, `module.permission:productive.technical_sheets,{ability}` |
| `.../Models/ProductionModel.php` | `STATUSES` :42-47, `STATUS_LABELS` :52-57, `$fillable` :59-73 (inclui `suspended_*`/`archived_*`), `isPublished()` :130-134, escopo `forCompany` :96 |
| `.../Models/ProductionModelRevision.php` | `STATUSES` :40-44 (**sem `in_review`**), `STATUS_LABELS` :49-53, `$fillable` :55-74 (inclui `submitted_*`, `published_*`, `content_hash`), `isDraft()` :102-105 |
| `backend/database/migrations-core/2026_11_24_100000_create_production_models_tables.php` | `status` `string(20)` :58 e :85, `draft_guard`/`published_guard` :86-87, `submitted_*`/`published_*` :88-91, `content_hash string(64)` :98, unicidades :103-118 |
| `backend/tests/Feature/ProductionModelsModuleTest.php` | **23** testes (:53 … :1245), `createFixture()` :1271-1378, `technicalSheetsModule()` :1384, `createModel()` :1583, `createModelWithHeader()` :1603, `publishModelFixture()` :1627-1639, mensagem asserida do `DELETE` :816-819, `/options` :1184-1238 |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetReadinessService.php` | forma do relatório `{ready, blockers[{code,message,path}]}` :41, estilo das mensagens (`sprintf('Etapa %d: …', $sequence)`) :133-221, `blocker()` :290 |
| `backend/app/Modules/TechnicalSheets/Services/TechnicalSheetService.php` | `activationBlocked()` :1036-1043 (`422` + `errors.calculation_blockers`, sem `code`) |
| `backend/app/Modules/TechnicalSheets/Controllers/TechnicalSheetController.php` | `versionCost()` :208-246 (409 de estado com `errors.status`; 422 com `calculation_blockers`) |
| `backend/app/Services/Audit/AuditLogService.php` | `log()` :31-55 — `origin` é o **8º** parâmetro, default `ORIGIN_API` :14 |
| `backend/app/Support/Models/TracksUserAudit.php` | `creating`/`updating` gravam `created_by`/`updated_by` automaticamente |
| `docs/reports/GRAF-FT-MODELO-03.md` | §2.8 :399-410, §3.1 :455-473, §3.2 :474-511, §3.4 :528-548, §4.2 :571-581, §4.3 :583-600, §4.4 :602-616, §4.5 :618-629, §5.5 :860-939, §5.6 :941-955, §5.9 :995-1049, §5.10 :1051-1059, §6 :1074-1087, §7 :1089-1102 |

### 0.3 Método

1. Ler o **código real** da F1 (não o relatório) e extrair o que já está pronto: colunas, guards, mensagens, envelopes.
2. Cruzar cada afirmação da R1 com o código; quando o código **não** sustenta a R1, o fato é registrado em §1.5.
3. Onde a R1 decide → contrato fechado, com linha exata. Onde a R1 **não** decide → `D-F2-xx` em §8, com opções e recomendação; a SPEC de §9 depende da validação.
4. Congelar tudo o que o teste assere (status HTTP, mensagens, `path` de bloqueio, ordem de bloqueios) para que o teste não "descubra" o contrato durante a execução.

### 0.4 Convenção de identificadores

| Prefixo | Significado |
|---|---|
| `T-F2-xx` | teste de feature da F2 |
| `NC-F2-xx` | controle negativo (mutação do código de produto que deve fazer um teste falhar) |
| `AC-F2-xx` | critério de aceite da fase |
| `D-F2-xx` | **decisão pendente do Gerente** — bloqueia a execução (§8) |
| `P-F2-xx` | pendência/observação da fase (§10) |
| `model.*` | código interno de integridade (payload de checklist, **não** campo de envelope — `F2-E-09`) |
| `production_model.*` | identificador interno de decisão de erro (§2.8.1) — **não** é `code` de envelope (`F2-E-13`) |
| `F2-E-xx` | decisão de **engenharia** desta SPEC, revogável pelo Gerente sem refazer a fase |

### 0.4.1 As 13 decisões de engenharia (`F2-E-01`…`F2-E-13`)

São decisões **de engenharia**, tomadas dentro do que a R1 permite e revogáveis pelo Gerente sem refazer a fase. Não se confundem com as `D-F2-xx`, que são do Gerente e bloqueiam a execução.

| ID | Decisão | Onde |
|---|---|---|
| `F2-E-01` | incluir `GET /{id}/integrity` como oráculo de leitura sem efeito colateral | §2.1, §2.7 |
| `F2-E-02` | `archived` é **terminal**: não há desarquivamento | §3.3 |
| `F2-E-03` | `archived` bloqueia **toda** escrita, inclusive o `PUT /{id}` herdado | §3.3, §6.2 |
| `F2-E-04` | **nenhuma** migration nem alteração de schema: todas as colunas existem | §1.4, §6.1 |
| `F2-E-05` | gate de integridade sempre em lote (≤ 7 consultas, nenhuma em laço) | §4.3 |
| `F2-E-06` | hash com **ponto único** de gravação (`ProductionModelContentHasher::store()`), chamado **só** por `submit()`; a F1 não muda e um rascunho pode conviver com hash `null` | §5.3 |
| `F2-E-07` | ordem de tranca fixa: **modelo antes de revisão** | §5.1 |
| `F2-E-08` | a F2 não toca `frontend/` | §7.5 |
| `F2-E-09` | checklist viaja em `errors.integrity_blockers`, **nunca** como `code` de envelope | §2.8 |
| `F2-E-10` | **nenhum** slug novo de permissão: reusa `productive.technical_sheets` | §2.1, §2.10 |
| `F2-E-11` | a F2 publica **estrutura**, não custo — preço/margem é F4/F5 | §4.4 |
| `F2-E-12` | violação de unicidade **nunca** vira `500`: é traduzida para `409` | §5.1 |
| `F2-E-13` | o `409` mantém o envelope da F1 (**só** `message`, sem `code`); o identificador `production_model.*` é nome interno e a asserção é sobre a **mensagem** congelada | §2.8.1 |

### 0.5 Declaração de não implementação

Nenhuma linha de `backend/` ou `frontend/` foi alterada. Nada foi executado (nem suíte, nem `php -l`, nem build), porque não há artefato executável novo. Não há commit, push nem deploy. As contagens de teste citadas em §0.6 são **medidas de fases anteriores**, não medições desta rodada.

### 0.6 Linha de base herdada (medida, não estimada)

| Fato | Valor | Origem |
|---|---|---|
| Commit da F1 | `d9b03b1` (`feat(production-models): implement and validate F1`) | `git log` do módulo |
| `ProductionModelsModuleTest` | **23 testes / 304 asserções** | `GRAF-FT-MODELO-F1-HOM-01-EXEC.md` §5 |
| Suítes oficiais | **547 testes / 9.522 asserções**, `steps_failed=0`, `suite_exit=0` | idem §10 |
| Endpoints publicados | **9** (8 de recurso + `/permissions`) | `Routes/api.php` |
| Migration aplicada | **dev** (`batch 23`, `DONE` em 1s) **e** banco de testes — as 6 tabelas existem nos dois | `GRAF-FT-MODELO-F1-HOM-01-EXEC.md` §4 |
| `backend/` no `git status` | nada pendente do módulo: `App/Modules/ProductionModels/*` e `ProductionModelsModuleTest` **limpos**; a árvore tem **44** arquivos `M` + **311** `??` de **outras fases** (Comercial/F3–F4 e artefatos de fases anteriores), herdados e alheios a esta SPEC, além deste `.md` | `git status --porcelain` nesta rodada |

Consequência para a F2: o baseline de teste a bater é **23/304**; qualquer número diferente precisa ser explicado no relatório da fase.

---

## §1. Contratos herdados

### 1.1 O que a F1 entrega pronto (não se reimplementa)

| Herdado | Onde | Garantia que a F2 usa |
|---|---|---|
| 6 tabelas com `status` `string(20)`, `draft_guard`/`published_guard`, `submitted_*`/`published_*`, `suspended_*`/`archived_*`, `content_hash` | migration `2026_11_24_100000` :23-118 | **nenhuma migration na F2** (`F2-E-04`): toda coluna de estado já existe |
| Unicidade `(company_id, code)` no modelo | :103-118 | herdada: a F1 já responde `422` de validação com `code.unique` (`Já existe um modelo com este código nesta empresa.`); a F2 não cria modelo, logo não a reimplementa nem a reescreve |
| Unicidade por modelo: `production_model_revisions_model_draft_unique` e `…_model_published_unique` | :105-114 | segunda linha de defesa das invariantes `I-R1`/`I-R2` (§3.1) |
| `ProductionModelService` com `find/replaceRevisionContent/insertRevision/writeContent/delete/options` | :122-504 | a F2 **reusa** a escrita de conteúdo em vez de reescrevê-la |
| `assertProcessOwned()`/`assertTargetsOwned()`/`ownedIds()` | :509-605 | validação de pertença na **escrita** (409/422) |
| `ProductionModelPromotionService::promote()` | :48 | promoção de ficha técnica → modelo, já auditada; a F2 não a toca |
| `ProductionModelPresenter` com `detail/revisionEnvelope/summary/option/revision/stage/resource/material/variable` | :56-360 | envelope de resposta; a F2 só **acrescenta** campos |
| 9 rotas com `module.permission:productive.technical_sheets,{view\|create\|update\|delete}` | `Routes/api.php` | a F2 **não** cria escopo de permissão novo |
| `TracksUserAudit` nos 3 models | `ProductionModel`/`…Revision`/`…Stage` | `created_by`/`updated_by` automáticos |
| `AuditLogService::log(..., $origin)` | :31-55 | auditoria com `origin = api` sem tocar no serviço |
| 23 testes / 304 asserções | `ProductionModelsModuleTest` | prova de que a F2 não regride a F1 |

### 1.2 Herança documental (R1) e como cada regra aterrissa

| Regra da R1 | Linha | Como a F2 a cumpre |
|---|---|---|
| Permissão `productive.technical_sheets,update` para todo ato de estado | §2.2 | middleware da rota (§2.1) — sem permissão nova |
| `draft → in_review` só com integridade limpa | §3.1 :455-473 | `POST …/submit` + gate de §4 |
| `in_review → published` **por usuário diferente do solicitante** | §3.1, §3.4 :528-548 | 403 `production_model.segregation_required` (§2.4, §5.2) |
| `published → archived` só quando outra revisão é publicada | §4.3 :583-600 | `publish()` arquiva a anterior no mesmo ato (§3.4) |
| Revisão publicada é **imutável** | §3.1, §4.3 | `replaceRevisionContent` já recusa não-rascunho (409) |
| Uma revisão publicada por modelo | §4.3, R1 §5.6 | ponteiro `published_revision_id` + `published_guard` (§3.1 `I-R1`, §2.4) |
| Modelo `archived` é terminal | §4.3 | 409 `production_model.archived_is_terminal` em todo ato (§3.3) |
| Suspender/retomar | §4.3 :583-600 | `POST /{id}/status` com `suspended`/`published` (§2.6, §3.3) |
| Auditoria obrigatória dos 6 atos | §4.4 :602-616 | 7 eventos `production_model.*` (§5.4) |
| Isolamento multiempresa em tudo | `B0.3`, §5.6 | `forCompany()` em toda consulta + 404 (§2.8) |
| Revalidação **no ato da publicação** | §4.2 :571-581 | hash + gate reexecutado (§5.3) |
| 22 códigos `model.*` | §3.2 :474-511 | catálogo congelado em §4.1 |
| Checklist fora do envelope de erro (`F2-E-09`) | §7 :1089-1102 | 422 com `errors.integrity_blockers`, sem `code` (§2.8) |

### 1.3 O que a F2 **não** herda e precisa criar

| Lacuna | Por que não existe hoje | Artefato previsto |
|---|---|---|
| Estado `in_review` na revisão | `ProductionModelRevision::STATUSES` :40-44 tem só `draft/published/archived`; a coluna `status` é `string(20)` e aceita o valor, mas o model **não o conhece** | constante `STATUS_IN_REVIEW` + rótulo "Em revisão" (§6.2) |
| Gate de integridade do modelo | `TechnicalSheetReadinessService` serve à versão de ficha e lê `TechnicalSheetVersion`; **não** se aplica a `ProductionModelRevision` (proibido reutilizar) | `ProductionModelIntegrityService` (§4) |
| Hash de conteúdo | coluna `content_hash` :98 existe e **nunca é escrita** (nenhuma ocorrência em `backend/app`) | `ProductionModelContentHasher` (§5.3) |
| Transições de estado | nenhuma ação escreve `status`, `submitted_*`, `published_*`, `suspended_*`, `archived_*` (a F1 só cria rascunho e edita conteúdo) | `ProductionModelPublicationService` (§3) |
| Ato de criar a **próxima** revisão | `insertRevision()` :403-428 só é chamado pela promoção de ficha (revisão 1) — é público **para** reuso (docblock :396-400) | `POST /{id}/revisions` (§2.2), que **reusa** `insertRevision()` sem alterá-lo |
| Segregação solicitante × publicador | não há coluna/checagem de "quem publica" | 403 + `published_by` (§5.2) |
| Filtro de `status` em `/options` | `options()` :108-117 filtra só `published_revision_id IS NOT NULL` | `+ where('status', published)` (§1.6) |
| Rastro de estado na resposta | `detail()` :56-83 e `revision()` :218-265 não expõem `submitted_*`/`published_*`/`suspended_*`/`archived_*`/`content_hash` | campos aditivos (§2.9) |

### 1.4 Colunas ociosas hoje (medido) — a F2 é quem as passa a escrever

| Tabela | Coluna | Escrita hoje |
|---|---|---|
| `production_models` | `status` | só `draft` no `create()` (:168) |
| `production_models` | `published_revision_id` | **nunca** (só o fixture de teste, :1627-1639) |
| `production_models` | `published_at`, `suspended_at`, `suspended_by` | **nunca** |
| `production_models` | `archived_at`, `archived_by` | **nunca** |
| `production_model_revisions` | `status` | só `draft` |
| `production_model_revisions` | `draft_guard`, `published_guard` | só `draft_guard = 1` no `insertRevision()` (:403-428) |
| `production_model_revisions` | `submitted_at`, `submitted_by`, `published_at`, `published_by` | **nunca** |
| `production_model_revisions` | `content_hash` | **nunca** |
| — | **não existem** colunas de motivo (`suspended_reason`) nem de encadeamento (`superseded_by_revision_id`), e a etapa **não** tem `outsourced_cost` | `X-F2-08`: motivo e encadeamento vivem **só na auditoria** (§5.5); a etapa terceirizada não tem custo próprio no modelo |

Nenhuma dessas colunas exige migration: todas existem na migration `2026_11_24_100000`. **`F2-E-04` é categórico: a F2 não altera schema.**

### 1.5 Divergências entre a R1 e o código (fatos, não opiniões)

| ID | Fato medido | Impacto na F2 |
|---|---|---|
| `X-F2-01` | `ProductionModelRevision::STATUSES` (:40-44) **não** contém `in_review`, mas a R1 §3.1 exige o estado | a F2 acrescenta a constante e o rótulo; **sem migration** (a coluna é `string(20)`) |
| `X-F2-02` | `delete()` (:350-394) bloqueia **qualquer** revisão com `status != draft`, com **uma** mensagem, asserida no teste :816-819 | a mensagem existente é **intocável** para o caso `published`; o caso `in_review` recebe mensagem própria (§1.6) |
| `X-F2-03` | `options()` (:108-117) filtra `published_revision_id IS NOT NULL` sem olhar `status` | um modelo **suspenso** apareceria como opção selecionável; a F2 acrescenta o filtro de `status` |
| `X-F2-04` | A R1 §4.4 lista **9** `action` (8 linhas — `suspended`/`resumed`/`archived` na mesma) e afirma que a promoção grava `created` + `revision_created`; no código há **4** ações distintas em **5** chamadas (`created` ×2, `updated`, `revision_content_replaced`, `deleted`) e **`revision_created` não existe** | a F2 acrescenta **7** ações novas (`revision_created`, `submitted`, `published`, `rejected`, `suspended`, `resumed`, `archived`) → 11 no total; `updated` e `revision_content_replaced`, que a R1 não lista, **permanecem** |
| `X-F2-05` | `content_hash` existe na tabela e não tem escritor | o hash nasce na F2; nenhuma fase anterior dependia dele |
| `X-F2-06` | `revision()` do presenter (:218-265) devolve `status`/`status_label`/`is_editable` derivados de `isDraft()` | com `in_review`, `is_editable` já vem `false` sem alteração — o presenter só precisa do rótulo novo no model |
| `X-F2-07` | O docblock de `update()` (:261) ainda diz "rascunho (F2)" para a checagem de status, embora a F1 já a implemente | corrigir o texto é ajuste documental de 1 linha (`HOM01-P08`) |
| `X-F2-08` | **não existem** colunas `suspended_reason` nem `superseded_by_revision_id`, e `production_model_stages` **não** tem `outsourced_cost` (só `outsourced_cost_basis` e `outsourced_supplier_name`) | o motivo de suspensão/arquivamento e o encadeamento "revisão arquivada → revisão nova" ficam **apenas** na auditoria; o catálogo de §4 **não** pode ter código de custo terceirizado |

### 1.6 Ajustes obrigatórios em código herdado (mínimos e justificados)

| Ajuste | Arquivo/linha | Por quê |
|---|---|---|
| `STATUS_IN_REVIEW = 'in_review'` + `STATUS_LABELS` "Em revisão" | `Models/ProductionModelRevision.php` :40-53 | sem a constante, o estado não existe para o model nem para o presenter |
| `isInReview()` (auxiliar) | idem, junto de `isDraft()` :102-105 | leitura de estado sem string solta |
| `options()` com `->where('status', ProductionModel::STATUS_PUBLISHED)` | `ProductionModelService.php` :110-116 | `X-F2-03`; mantém :1184-1238 verde (o fixture já grava `status = published`) |
| Guarda `archived` em `update()` | `ProductionModelService.php` :223-268 | `F2-E-03`: arquivado é histórico; o `PUT /{id}` herdado não pode alterar nome/código/escopo |
| Guarda `archived` em `replaceRevisionContent()` | idem :272-348 | mesma razão: conteúdo de modelo arquivado não muda (mensagem própria de §2.8.1) |
| Guarda `archived` em `delete()` | idem :350-394 | evita apagar o histórico de um modelo arquivado; **antes** dos splits de `published`/`in_review` |
| Split da guarda do `delete()` | `ProductionModelService.php` :359-370 | preserva a mensagem asserida (`published`) e cria a do `in_review` (`D-F2-02`) |
| Docblock de `update()` (:261) | idem | `HOM01-P08` |
| Campos aditivos no presenter | `Presenters/ProductionModelPresenter.php` :56-83 e :218-265 | sem eles a tela não mostra quem submeteu/publicou/suspendeu |
| `isSuspended()`/`isArchived()` no model | `Models/ProductionModel.php`, junto de `isPublished()` :130-134 | evita `status === 'suspended'` espalhado no serviço |

Nada mais da F1 é tocado: `PromotionService`, `writeContent`, `insertRevision`, `assertTargetsOwned`, `ownedIds`, requests e rotas existentes ficam **byte a byte** iguais; em `ProductionModelService` a F2 só **acrescenta** as guardas de `archived` e o split do `delete()` listados acima, sem reescrever nenhuma linha existente de `update()`/`replaceRevisionContent()` além do `if` de guarda.

---

## §2. Endpoints, payloads e envelopes

### 2.1 Superfície HTTP da F2 (9 → 15 endpoints)

Todas as rotas entram no **mesmo grupo** (`token.expiration`, `auth:sanctum`, `company.context`, `password.changed`) e usam `productive.technical_sheets` — **nenhum slug novo** (`F2-E-10`). As rotas novas vão **antes** de `Route::get('/{id}')` e `Route::put('/{id}')`, para não colidir com `/{id}`.

| # | Método | URI | `module.permission` | Ação do controller | Sucesso |
|---|---|---|---|---|---|
| 1 | `POST` | `/api/v1/production-models/{id}/revisions` | `…,create` | `storeRevision` | `201` |
| 2 | `POST` | `/api/v1/production-models/{id}/revisions/{revisionId}/submit` | `…,update` | `submitRevision` | `200` |
| 3 | `POST` | `/api/v1/production-models/{id}/revisions/{revisionId}/publish` | `…,update` | `publishRevision` | `200` |
| 4 | `POST` | `/api/v1/production-models/{id}/revisions/{revisionId}/reject` | `…,update` | `rejectRevision` | `200` |
| 5 | `POST` | `/api/v1/production-models/{id}/status` | `…,update` | `changeStatus` | `200` |
| 6 | `GET` | `/api/v1/production-models/{id}/integrity` | `…,view` | `integrity` | `200` |

Todos com `->whereNumber('id')`; as três com revisão também com `->whereNumber('revisionId')`.

**`F2-E-01` (rota 6):** o `GET /integrity` não está literalmente na R1, mas sem ele a tela (F6) só conseguiria descobrir pendências **tentando submeter** — o que é escrita e dispararia auditoria a cada consulta. É leitura pura, sem efeito colateral, e serve de oráculo aos testes.

### 2.2 `POST /{id}/revisions` — abrir a próxima revisão

**Corpo:** vazio (`{}` é aceito; qualquer campo enviado é ignorado — não há `Request` novo, usa `Illuminate\Http\Request`).

| Pré-condição | Falha |
|---|---|
| modelo existe na empresa (`forCompany`) | `404` |
| modelo **não** está `archived` | `409` `production_model.archived_is_terminal` |
| modelo tem `published_revision_id` (já foi publicado) | `409` `production_model.no_published_revision` |
| nenhuma revisão viva em `draft` | `409` `production_model.draft_revision_exists` |
| nenhuma revisão viva em `in_review` | `409` `production_model.revision_in_review` |

**Efeito (transação única):** cria a revisão `number = max(number) + 1`, `status = draft`, `draft_guard = 1`, `source_technical_sheet_version_id = null`, clonando o **conteúdo** da revisão publicada (etapas, recursos, materiais, variáveis) — `D-F2-01`. A escrita usa o `insertRevision()` **herdado e intocado** (`ProductionModelService` :403-428, público exatamente para reuso), alimentado por `contentOfRevision()`; `content_hash` nasce `null` e só é gravado no `submit` (§5.3, `F2-E-06`). Emite `production_model.revision_created`.

**Resposta `201`:** envelope de revisão (`revisionEnvelope()` :90-102), com `data.model_id`, `data.number`, `data.status = "draft"`, `data.is_editable = true`, `data.content_hash` (64 hex).

### 2.3 `POST /{id}/revisions/{revisionId}/submit` — enviar para aprovação

**Corpo:** vazio.

| Pré-condição | Falha |
|---|---|
| modelo e revisão da empresa | `404` |
| modelo `archived` | `409` `production_model.archived_is_terminal` |
| revisão `status = draft` | `409` `production_model.revision_not_draft` |
| integridade limpa (§4) | `422` + `errors.integrity_blockers` |

**Efeito:** `status = in_review`, `draft_guard = null`, `submitted_at = now()`, `submitted_by = auth()->id()`, `content_hash` **recalculado** e persistido. Emite `production_model.submitted`.

**Resposta `200`:** envelope de revisão com `status = "in_review"`, `status_label = "Em revisão"`, `is_editable = false`, `submitted_by`, `submitted_at`, `content_hash`, `integrity = {ready: true, blockers: []}`.

### 2.4 `POST /{id}/revisions/{revisionId}/publish` — publicar

**Corpo:** vazio.

| Ordem | Pré-condição | Falha |
|---|---|---|
| 1 | modelo e revisão da empresa | `404` |
| 2 | modelo `archived` | `409` `production_model.archived_is_terminal` |
| 3 | revisão `status = in_review` | `409` `production_model.revision_not_in_review` |
| 4 | `submitted_by !== auth()->id()` | `403` `production_model.segregation_required` |
| 5 | hash atual === `content_hash` persistido | `409` `production_model.content_changed` |
| 6 | integridade **reexecutada agora** limpa | `422` + `errors.integrity_blockers` |

**Efeito, na mesma transação:**
1. revisão anteriormente publicada → `status = archived`, `published_guard = null` (o encadeamento "arquivada → substituta" fica **só na auditoria**, `X-F2-08`);
2. revisão alvo → `status = published`, `published_guard = 1`, `published_at`, `published_by = auth()->id()`;
3. modelo → `status = published`, `published_revision_id = <nova>`, `published_at`; se o modelo estava `suspended`, ele **continua** `suspended` (publicar conteúdo não retoma a operação — retomar é `POST /status {published}`, `D-F2-03`);
4. `production_model.published` (com `archived_revision_id` no `after` quando houve substituição — **não** há evento separado para o arquivamento da revisão anterior).

**Resposta `200`:** `detail()` do modelo (§2.9) — nunca o envelope de revisão, para a tela atualizar o ponteiro sem segunda chamada.

### 2.5 `POST /{id}/revisions/{revisionId}/reject` — devolver para rascunho

**Corpo:** `{ "reason": string }` — **obrigatório** (`D-F2-05`), `string|min:3|max:500`; gravado **só na auditoria** (`after.reason`), nunca em coluna (não existe coluna de motivo na revisão; `F2-E-04` proíbe criar).

| Pré-condição | Falha |
|---|---|
| modelo e revisão da empresa | `404` |
| modelo `archived` | `409` `production_model.archived_is_terminal` |
| revisão `status = in_review` | `409` `production_model.revision_not_in_review` |
| `submitted_by !== auth()->id()` | `403` `production_model.segregation_required` (quem enviou não devolve a si mesmo) |

**Efeito:** `status = draft`, `draft_guard = 1`, `submitted_at = null`, `submitted_by = null`, `content_hash` mantido (o conteúdo não muda). Emite `production_model.rejected`.

**Resposta `200`:** envelope de revisão com `status = "draft"`, `is_editable = true`.

`reason` é condicional (`D-F2-05`): **obrigatório** em `reject` (3…500) e em `archived`, **opcional** em `suspended`. Logo, `reason` ausente, vazio ou com menos de 3 caracteres no `reject` → `422` de validação do Laravel (`errors.reason`), e o motivo vai para `after.reason` na auditoria. Se o Gerente responder `D-F2-05` com a opção (b) — sempre opcional —, a única mudança é `required` → `nullable` no request e a asserção `422` de `T-F2-15` sai; a auditoria passa a gravar `after.reason = null` (o campo nunca é omitido, para o consumidor do `audit_log` não distinguir "não informado" de "esquecido").

### 2.6 `POST /{id}/status` — suspender, retomar, arquivar

**Corpo:** `{ "status": "suspended"|"published"|"archived", "reason": string|null, max 500 }` — `reason` é gravado **apenas na auditoria** (`after.reason`), porque não existe coluna de motivo (`X-F2-08`, `F2-E-04`). Obrigatoriedade (`D-F2-05`): **`required` quando `status = archived`**, **`nullable` quando `status = suspended`**, ignorado em `published` (retomada não pede justificativa; se vier, vai para `after.reason`).

| `status` pedido | `reason` | Validação |
|---|---|---|
| `suspended` | opcional (3…500) | `nullable\|string\|min:3\|max:500` |
| `published` (retomar) | ignorado | nada além do `max` |
| `archived` | **obrigatório** (3…500) | `422` se ausente, vazio ou com menos de 3 caracteres |
| valor fora do vocabulário | — | `422` (`in:suspended,published,archived`) |

**Pré-condição de estado por transição:**

| `status` pedido | Exige | Falha |
|---|---|---|
| `suspended` | modelo `published` com `published_revision_id` | `409` `production_model.model_not_published` |
| `published` (**retomar**) | modelo `suspended` | `409` `production_model.model_not_suspended` |
| `archived` | modelo **não** arquivado (`published`, `suspended` ou `draft`) | modelo já arquivado → `409` `production_model.archived_is_terminal` (o guard de §3.3 responde **antes** da validação de estado pedido) |

**Efeito por transição:**

| De → Para | Escrita | Auditoria |
|---|---|---|
| `published → suspended` | `status`, `suspended_at`, `suspended_by` | `production_model.suspended` (+ `reason`) |
| `suspended → published` | `status = published`, `suspended_at = null`, `suspended_by = null` | `production_model.resumed` |
| `published\|suspended\|draft → archived` | `status`, `archived_at`, `archived_by` | `production_model.archived` (+ `reason`) |

**Resposta `200`:** `detail()` do modelo.

### 2.7 `GET /{id}/integrity?revision_id={n}` — checklist sem escrita

- `revision_id` **opcional**: ausente → revisão viva (`in_review`, senão `draft` mais recente, senão a publicada).
- `404` se o modelo for de outra empresa ou se `revision_id` não pertencer ao modelo.
- **Sem efeito colateral**: nenhuma escrita, nenhum `Log`, nenhum evento de auditoria (`T-F2-20`).

**Resposta `200`** (envelope de leitura puro, só `data`):

```json
{
  "data": {
    "model_id": 41,
    "revision_id": 57,
    "revision_status": "draft",
    "ready": false,
    "blockers": [
      { "code": "model.stage_material_inactive", "message": "Etapa 1: o material 'Lona 440g' está ausente ou inativo.", "path": "stages.0.materials.0.material_id" },
      { "code": "model.material_base_unit_factor_missing", "message": "Etapa 1: informe o fator entre a unidade do material e a unidade de saída.", "path": "stages.0.materials.0.base_unit_factor" }
    ]
  }
}
```

`ready` é `true` **se e somente se** `blockers === []`. O objeto é o **mesmo** que o `422` devolve em `errors.integrity_blockers` (§2.8) — uma única fonte para a tela.

### 2.8 Envelopes: sucesso e erro

| Situação | Status | Corpo |
|---|---|---|
| sucesso de escrita | `200`/`201` | `{ "data": … }` — **só** `data` (sem `message`, `meta`, `errors`) |
| sucesso de leitura | `200` | `{ "data": … }` |
| não encontrado / outra empresa | `404` | `{ "message": "…" }` |
| sem permissão (`view`/`create`/`update`) | `403` | `{ "message": … }` do middleware `module.permission` |
| segregação solicitante × publicador | `403` | `{ "message": "A publicação e a devolução exigem um usuário diferente do solicitante." }` |
| estado inválido / conflito | `409` | `{ "message": … }` — **sem** `errors` e **sem** `code` (padrão da F1, asserido em :821-824); a mensagem exata de cada caso está em §2.8.1 |
| bloqueio de integridade | `422` | `{ "message": "A revisão não está íntegra.", "errors": { "integrity_blockers": [ … ] } }` — a **mesma** mensagem no `submit` e no `publish`, porque o gate é o mesmo |
| validação de `status`/`reason` | `422` | validação padrão do Laravel (`errors.status`) |

**`F2-E-09` respeitado:** o checklist viaja em `errors.integrity_blockers`, **nunca** como `code` de envelope — o `code` interno (`model.*`) serve à UI e ao teste, não ao contrato de erro. Isso espelha `activationBlocked()` :1036-1043 (`errors.calculation_blockers`, sem `code`).
### 2.8.1 Catálogo congelado de mensagens (`403`/`409`)

O envelope de erro da F1 é `{ "message": "…" }` — **não há `code`**. Portanto o identificador `production_model.*` usado neste documento é **nome interno** (constante do serviço, prefixo dos testes e chave de leitura da tela); o que o cliente recebe e o que os testes asserem é o par **status + mensagem exata** abaixo. Congelar a mensagem é o que substitui o `code` e mantém a F2 compatível com a F1 (`F2-E-13`).

| Identificador interno | HTTP | Onde é emitido | Mensagem exata (asserida) |
|---|---|---|---|
| `segregation_required` | `403` | `publish`, `reject` | `A publicação e a devolução exigem um usuário diferente do solicitante.` |
| `archived_is_terminal` | `409` | escrita sobre modelo `archived`: `POST /revisions`, `/submit`, `/publish`, `/reject`, `/status`, e os herdados `PUT /{id}` / `DELETE /{id}` | `Modelo arquivado não pode ser alterado. Ele é histórico.` |
| `archived_is_terminal` | `409` | `DELETE /{id}` sobre modelo `archived` | `Modelo arquivado não pode ser excluído. Ele é histórico.` |
| `no_published_revision` | `409` | `POST /{id}/revisions` | `O modelo ainda não possui revisão publicada.` |
| `draft_revision_exists` | `409` | `POST /{id}/revisions` (inclusive quando quem recusa é o índice `draft_guard`) | `Já existe um rascunho deste modelo. Continue a partir dele.` |
| `revision_in_review` | `409` | `POST /{id}/revisions` (inclusive pelo índice `published_guard`) | `Já existe uma revisão deste modelo em análise.` |
| `revision_not_draft` | `409` | `submit` (e 2ª chamada de `submit`) | `Somente revisão em rascunho pode ser enviada para análise.` |
| `revision_not_in_review` | `409` | `publish`, `reject` (e 2ª chamada de qualquer um dos dois) | `Somente revisão em análise pode ser publicada ou devolvida para rascunho.` |
| `content_changed` | `409` | `publish` | `O conteúdo da revisão mudou depois do envio para análise. Envie novamente.` |
| `model_not_published` | `409` | `POST /status` com `status = suspended` em modelo não publicado (ou já suspenso) | `Somente modelo publicado pode ser suspenso.` |
| `model_not_suspended` | `409` | `POST /status` com `status = published` em modelo não suspenso | `Somente modelo suspenso pode ser retomado.` |

Regras de uso deste catálogo:

1. **Um identificador, uma mensagem** — exceto `archived_is_terminal`, que tem duas variantes por ato (`alterar` × `excluir`); ambas usam a **mesma** frase-base, o que mantém o identificador semanticamente único.
2. Toda mensagem é **constante no serviço** (nunca interpolada com dado do usuário), para o teste asserir igualdade exata e a tela (F6) poder comparar sem prefixo mágico.
3. Mensagens da F1 (`Somente revisão em rascunho pode ser editada.`, `Modelo com revisão publicada não pode ser excluído. Use o arquivamento.`) **não** são tocadas (`X-F2-04`); a F2 só acrescenta o par `archived_is_terminal` **antes** delas (§3.3).
4. `404` segue a F1 (`Modelo produtivo não encontrado.` / `Revisão do modelo não encontrada.`) — a F2 não cria mensagem de `404`.
5. Onde este documento escrever `409 production_model.x`, leia-se: HTTP `409` + a mensagem da linha correspondente desta tabela.

### 2.9 Campos aditivos na resposta (nada é renomeado nem removido)

| Onde | Campo novo | Tipo | Origem |
|---|---|---|---|
| `detail()` :56-83 | `suspended_at`, `suspended_by`, `archived_at`, `archived_by`, `published_revision_number` | `string\|null`, `int\|null`, `string\|null`, `int\|null`, `int\|null` | model |
| `summary()` :109-140 | `has_pending_review` (revisão viva em `in_review`) | `bool` | revisões |
| `revision()` :218-265 | `submitted_at`, `submitted_by`, `published_at`, `published_by`, `content_hash` | `string\|null`/`int\|null`/`string(64)\|null` | revisão |
| `revisionEnvelope()` :90-102 | `integrity` (só nas respostas de `submit`) | `{ready, blockers}` | serviço de integridade |

Nenhum campo existente muda de nome, tipo ou posição de chave: `/options` (:150) fica **intocado** além do filtro de `status` no serviço (§1.6), e o teste :1216-1229 continua verde.

### 2.10 Permissão e isolamento por rota

| Rota | `view` | `create` | `update` | Isolamento |
|---|---|---|---|---|
| 1 (`/revisions`) | — | **exige** | — | modelo de outra empresa → `404` |
| 2, 3, 4 (`submit`/`publish`/`reject`) | — | — | **exige** | idem, e revisão de outro modelo → `404` |
| 5 (`/status`) | — | — | **exige** | idem |
| 6 (`/integrity`) | **exige** | — | — | idem |

O isolamento é sempre por `ProductionModel::forCompany($companyId)` (`ProductionModel` :96) + checagem de que `revision.production_model_id === model.id` — **nunca** por `revision.company_id` isolado, para não abrir caminho para revisão órfã.

---

## §3. Máquina de estados

### 3.1 Revisão — `draft → in_review → published → archived`

```
            submit (integridade limpa + hash)
   draft ───────────────────────────────────► in_review
     ▲                                             │
     │            reject (outro usuário)           │ publish (outro usuário,
     └─────────────────────────────────────────────┤  integridade revalidada)
                                                   ▼
                                              published ──── nova publicação ───► archived
                                                                                 (terminal)
```

Invariantes (todas asseridas por teste):

| ID | Invariante |
|---|---|
| `I-R1` | existe **no máximo uma** revisão viva com `status = published` por modelo (`published_guard` único) |
| `I-R2` | existe **no máximo uma** revisão viva com `status = draft` por modelo (`draft_guard` único) |
| `I-R3` | revisão `published` é **imutável**: `PUT …/revisions/{id}` responde `409` e nenhuma linha de conteúdo muda |
| `I-R4` | revisão `archived` é **imutável e terminal**: nenhuma transição sai dela |
| `I-R5` | `submitted_by` é sempre o ator do `submit`; `published_by` é sempre o ator do `publish`, e são **pessoas diferentes** |
| `I-R6` | `content_hash` é gravado no `submit` e **reconferido** no `publish` |

### 3.2 Tabela de transições (incluindo as ilegais, com resposta congelada)

| De | Evento | Para | Quem | Resposta ilegal |
|---|---|---|---|---|
| (novo) | `POST /revisions` | `draft` | `create` | ver §2.2 |
| `draft` | `submit` | `in_review` | `update` | `409 production_model.revision_not_draft` se não for draft |
| `draft` | `publish` | — | — | `409 production_model.revision_not_in_review` |
| `draft` | `reject` | — | — | `409 production_model.revision_not_in_review` |
| `in_review` | `publish` | `published` | `update`, **outro usuário** | `403 production_model.segregation_required`; `409 production_model.content_changed`; `422 blockers` |
| `in_review` | `reject` | `draft` | `update`, **outro usuário** | `403 production_model.segregation_required` |
| `in_review` | `submit` | — | — | `409 production_model.revision_not_draft` |
| `in_review` | `PUT` conteúdo | — | — | `409` (`replaceRevisionContent` já bloqueia — herdado) |
| `published` | `publish` | — | — | `409 production_model.revision_not_in_review` |
| `published` | `submit`/`reject` | — | — | `409 production_model.revision_not_draft` / `production_model.revision_not_in_review` |
| `published` | nova publicação de outra revisão | `archived` | `update` | efeito colateral do publish (§2.4) |
| `archived` | qualquer evento | — | — | `409` de estado (nunca muda) |

### 3.3 Modelo — `draft → published ⇄ suspended → archived`

```
                    publish (revisão 1)
        draft ──────────────────────────► published ◄────────┐
          │                                  │  │           │ resume
          │ archive                          │  └── suspend ─┘
          ▼                                  │
       archived ◄────────────────────────────┘
                             archive
```

| De | Evento | Para | Observação |
|---|---|---|---|
| `draft` | `publish` (1ª revisão) | `published` | `published_revision_id` preenchido |
| `draft` | `archive` | `archived` | permitido: modelo nunca publicado também pode ser arquivado (§2.6) |
| `published` | `suspend` | `suspended` | `suspended_*` gravados; `/options` deixa de listar |
| `suspended` | `resume` | `published` | `suspended_*` limpos |
| `suspended` | `publish` de nova revisão | `suspended` (**mantém**) | §2.4, passo 3 |
| `published`/`suspended` | `archive` | `archived` | terminal |

**Terminalidade (`F2-E-02`):** `archived` **não** volta. Não há rota de desarquivamento nem de restauração — a R1 §4.3 :583-600 não prevê reativação e o `DELETE` já é proibido para modelo publicado (:816-819). Arquivar por engano é recuperável **só** por `UPDATE` de banco (ato de suporte), e isso precisa ser dito ao usuário na confirmação da tela (F6).

**`archived` bloqueia tudo (`F2-E-03`):** todas as rotas de escrita da F2 e o `PUT /{id}` da F1 passam a responder `409 production_model.archived_is_terminal` com a mensagem:

> `Modelo arquivado não pode ser alterado. Ele é histórico.`

Isso exige uma checagem nova em `update()` (cabeçalho, `PUT /{id}`), em `replaceRevisionContent()` (`PUT /{id}/revisions/{revisionId}`) e em `delete()` (`DELETE /{id}`) — junto do split de `delete()` (`D-F2-02`), é o conjunto completo de mudanças de comportamento em código herdado listado em §1.6. Justificativa: sem ela, editar o cabeçalho de um modelo arquivado violaria `I-R4` por via indireta, e um modelo arquivado ainda em rascunho poderia ser **excluído**, apagando o histórico que o arquivamento existe para preservar.

### 3.4 `publish()` — ordem exata dos passos (pseudocódigo)

```php
DB::transaction(function () use ($companyId, $id, $revisionId) {
    $model = ProductionModel::forCompany($companyId)->lockForUpdate()->findOrFail($id);   // 1
    $rev   = ProductionModelRevision::where('production_model_id', $model->id)
               ->lockForUpdate()->findOrFail($revisionId);                                // 2

    $this->assertNotArchived($model);                          // 3 → 409 terminal
    $this->assertStatus($rev, Revision::STATUS_IN_REVIEW);     // 4 → 409 production_model.revision_not_in_review
    $this->assertDistinctActor($rev->submitted_by);            // 5 → 403 production_model.segregation_required
    $this->assertHashUnchanged($rev);                          // 6 → 409 production_model.content_changed

    $blockers = $this->integrity->evaluate($model, $rev);      // 7 → 422 integrity_blockers
    if ($blockers !== []) {
        throw new IntegrityBlockedException($blockers);
    }

    $previous = ProductionModelRevision::where('production_model_id', $model->id)
        ->where('status', Revision::STATUS_PUBLISHED)
        ->whereKeyNot($rev->id)
        ->first();

    if ($previous !== null) {                                  // 8 arquiva a anterior
        $previous->update([
            'status'          => Revision::STATUS_ARCHIVED,
            'published_guard' => null,
        ]);
    }

    $rev->update([                                             // 9 publica a nova
        'status'          => Revision::STATUS_PUBLISHED,
        'published_guard' => 1,
        'published_at'    => now(),
        'published_by'    => Auth::id(),
    ]);

    $model->update([                                           // 10 ponteiro do modelo
        'status'                => $model->isSuspended()
            ? ProductionModel::STATUS_SUSPENDED
            : ProductionModel::STATUS_PUBLISHED,
        'published_revision_id' => $rev->id,
        'published_at'          => now(),
    ]);

    $this->audit->log(/* … production_model.published … */);    // 11 auditoria (§5.4)
});
```

Passos 1-2 são os **únicos** locks da F2, sempre nesta ordem: **modelo antes de revisão** (§5.1). O `IntegrityBlockedException` é capturado no controller e convertido no `422` de §2.8 — o serviço **não** monta resposta HTTP.

### 3.5 `submit()` e `createNextRevision()` — diferenças que importam

| Aspecto | `submit` | `createNextRevision` |
|---|---|---|
| Lock | modelo + revisão | modelo **apenas** (a revisão nova ainda não existe) |
| Gate de integridade | **sim** (é o portão) | **não** (o rascunho nasce incompleto por definição) |
| `draft_guard` | `null` (libera a vaga) | `1` (ocupa a vaga) |
| `content_hash` | gravado pelo `store()` | **não** grava: nasce `null`; quem produz o hash comparado no `publish` é o `submit` |
| Escrita do conteúdo | `writeContent()` (F1) | `insertRevision()` (F1, :403-428) — **mesmo** caminho, nenhuma linha nova |
| Falha de unicidade | não se aplica | `draft_guard`/`in_review` → `409` **antes** do `INSERT` (evita `500` por `UniqueConstraintViolationException`) |

**Ordem obrigatória no `createNextRevision`:** checar `draft` vivo → `409 production_model.draft_revision_exists`; checar `in_review` vivo → `409 production_model.revision_in_review`; **só então** inserir. A segunda linha de defesa é o índice único, e o controller **não** pode deixar a exceção de banco virar `500` (`T-F2-02` assere `409`, não `500`).

---

## §4. Regras de integridade — os 22 códigos `model.*`

### 4.1 Catálogo congelado

Os `path` seguem a **posição no payload de conteúdo** (`stages.{i}`, `resources.{j}`, `materials.{k}`, 0-based), como em R-16; as mensagens usam a **`sequence`** da etapa (1-based) — mesma assimetria proposital do serviço de aptidão (`TechnicalSheetReadinessService` :133-221), para o checklist abrir o campo certo e falar a língua do usuário.

**Cabeçalho**

| # | Código | Condição | `path` | Mensagem |
|---|---|---|---|---|
| 1 | `model.no_revisions` | modelo sem nenhuma revisão viva | `revisions` | `O modelo não possui revisão.` |
| 2 | `model.no_process` | processo ausente, inexistente ou `status != active` | `productive_process_id` | `O processo produtivo do modelo está ausente ou inativo.` |
| 3 | `model.no_application_scope` | `application_scope` vazio no modelo | `application_scope` | `O modelo não possui aplicação declarada.` |
| 4 | `model.no_base_quantity` | `base_quantity <= 0` | `base_quantity` | `A quantidade base da revisão deve ser maior que zero.` |
| 5 | `model.base_unit_unusable` | `base_unit` fora do vocabulário de unidades | `base_unit` | `A unidade de saída da revisão não é reconhecida.` |
| 6 | `model.no_stages` | revisão sem etapas | `stages` | `A revisão não possui etapas.` |

**Etapa** (`stages.{i}`)

| # | Código | Condição | `path` | Mensagem |
|---|---|---|---|---|
| 7 | `model.stage_operation_foreign` | operação existe, mas `company_id` ≠ empresa | `stages.{i}.productive_operation_id` | `Etapa %d: a operação informada pertence a outra empresa.` |
| 8 | `model.stage_operation_inactive` | operação existe, da empresa, `status != active` | `stages.{i}.productive_operation_id` | `Etapa %d: a operação '%s' está inativa.` |
| 9 | `model.stage_setup_time_missing` | `setup_time_minutes` nulo | `stages.{i}.setup_time_minutes` | `Etapa %d: informe o tempo de preparação.` |
| 10 | `model.stage_setup_cost_missing` | `setup_cost_mode ∈ {stage, stage_plus_resource}` **e** `setup_cost` nulo | `stages.{i}.setup_cost` | modalidade `stage`: `Etapa %d: informe o custo fixo de preparação.` · modalidade `stage_plus_resource`: `Etapa %d: a modalidade etapa + recursos também cobra o custo fixo da etapa; informe-o.` |
| 11 | `model.stage_run_time_missing` | `run_time_minutes` nulo | `stages.{i}.run_time_minutes` | `Etapa %d: informe o tempo de execução por unidade.` |
| 12 | `model.stage_primary_resource_missing` | `is_outsourced = false` **e** nenhum recurso com `is_primary` | `stages.{i}.resources` | `Etapa %d: defina o recurso principal.` |
| 13 | `model.stage_outsourced_basis_missing` | `is_outsourced = true` **e** `outsourced_cost_basis` nulo | `stages.{i}.outsourced_cost_basis` | `Etapa %d: informe a base de cobrança do serviço terceirizado.` |

**Recurso da etapa** (`stages.{i}.resources.{j}`)

| # | Código | Condição | `path` | Mensagem |
|---|---|---|---|---|
| 14 | `model.stage_resource_foreign` | recurso existe, mas é de outra empresa | `stages.{i}.resources.{j}.productive_resource_id` | `Etapa %d: o recurso informado pertence a outra empresa.` |
| 15 | `model.stage_resource_inactive` | recurso inexistente, `company_id` ≠ empresa ou `status != active` | `stages.{i}.resources.{j}.productive_resource_id` | `Etapa %d: o recurso '%s' está ausente ou inativo.` |

**Material da etapa** (`stages.{i}.materials.{k}`)

| # | Código | Condição | `path` | Mensagem |
|---|---|---|---|---|
| 16 | `model.stage_material_foreign` | material existe, mas é de outra empresa | `stages.{i}.materials.{k}.material_id` | `Etapa %d: o material informado pertence a outra empresa.` |
| 17 | `model.stage_material_inactive` | material inexistente ou `status != active` | `stages.{i}.materials.{k}.material_id` | `Etapa %d: o material '%s' está ausente ou inativo.` |
| 18 | `model.material_quantity_missing` | `quantity` nula ou `<= 0` | `stages.{i}.materials.{k}.quantity` | `Etapa %d: informe o consumo do material.` |
| 19 | `model.material_unit_missing` | `unit` vazia | `stages.{i}.materials.{k}.unit` | `Etapa %d: informe a unidade de consumo do material.` |
| 20 | `model.material_unit_factor_missing` | `unit` ≠ unidade do cadastro, **mesma dimensão**, `material_unit_factor` nulo | `stages.{i}.materials.{k}.material_unit_factor` | `Etapa %d: informe o fator entre a unidade de consumo e a unidade do cadastro do material.` |
| 21 | `model.material_base_unit_factor_missing` | `unit` ≠ `base_unit` da revisão, **mesma dimensão**, `base_unit_factor` nulo | `stages.{i}.materials.{k}.base_unit_factor` | `Etapa %d: informe o fator entre a unidade do material e a unidade de saída.` |
| 22 | `model.incompatible` | `unit` e `base_unit` de **dimensões diferentes** | `stages.{i}.materials.{k}.unit` | `Etapa %d: a unidade de consumo é incompatível com a unidade de saída.` |

**Total: 22 códigos** — 6 de cabeçalho, 7 de etapa, 2 de recurso, 7 de material. **A numeração do catálogo é a ordem de emissão** de §4.2: um código nunca sai fora de sequência, e `stages.{i}.outsourced_basis_missing` é o 13 por ser o último do bloco de etapa.

### 4.2 Ordem determinística de emissão

O relatório é uma **lista ordenada** (o teste assere a sequência exata):

```
1   model.no_revisions            (se aplicável, nada mais é avaliado)
2   model.no_process
3   model.no_application_scope
4   model.no_base_quantity
5   model.base_unit_unusable
6   model.no_stages                (se aplicável, nada mais é avaliado)
    ── bloco da etapa, por `sequence` crescente (i = 0, 1, 2…):
7   model.stage_operation_foreign      (precede o inativo: nunca os dois)
8   model.stage_operation_inactive
9   model.stage_setup_time_missing
10  model.stage_setup_cost_missing
11  model.stage_run_time_missing
12  model.stage_primary_resource_missing
13  model.stage_outsourced_basis_missing
    ── bloco do recurso, por `id` crescente (j = 0, 1, 2…):
14  model.stage_resource_foreign       (precede o inativo: nunca os dois)
15  model.stage_resource_inactive
    ── bloco do material, por `id` crescente (k = 0, 1, 2…):
16  model.stage_material_foreign       (precede o inativo: nunca os dois)
17  model.stage_material_inactive
18  model.material_quantity_missing
19  model.material_unit_missing
20  model.material_unit_factor_missing
21  model.material_base_unit_factor_missing
22  model.incompatible
```

**Como a ordem se lê:** primeiro os 6 códigos de cabeçalho (1→6, e `no_revisions`/`no_stages` são **curto-circuitos**: interrompem a avaliação porque sem revisão ou sem etapa não há o que percorrer); depois, **para cada etapa** em `sequence` crescente, os 7 códigos do bloco da etapa (`7`→`13`) e, dentro dela, **para cada recurso** (14→15) e **para cada material** (16→22) — de modo que o relatório de uma etapa sai completamente antes da próxima. Logo a sequência de números emitidos é **não decrescente**, propriedade que `T-F2-07` assere diretamente e que permite à tela (F6) comparar dois relatórios sem reordenar nada.

Regras de precedência que **precisam** ser lidas com atenção:

| Situação | O que é emitido | O que **não** é emitido |
|---|---|---|
| operação/recurso/material **de outra empresa** | o código `*_foreign` | o `*_inactive` correspondente (nunca os dois) |
| recurso/material **inexistente** (`null` na relação) | `*_inactive` ("ausente ou inativo") | o `*_foreign` |
| material com `unit` de dimensão incompatível | `model.incompatible` | os dois códigos de fator (não há fator possível) |
| etapa terceirizada (`is_outsourced = true`) | `model.stage_outsourced_basis_missing` se faltar a base | `primary_resource_missing` |
| modelo sem revisão | `no_revisions` **apenas** | todos os demais |

### 4.3 Algoritmo e custo de consulta (`F2-E-05`: sempre em lote)

`ProductionModelIntegrityService::evaluate(ProductionModel $model, ProductionModelRevision $revision): array`

1. 1 consulta do processo (`productive_processes` por id, **sem** filtro de empresa, para distinguir "de outro dono" de "inativo").
2. Etapas da revisão com `resources` e `materials` **eager-loaded** e `orderBy('sequence')` — 3 consultas no total (etapas, recursos, materiais).
3. `whereIn` de ids em `productive_operations`, `productive_resources`, `materials` — 3 consultas, **sem** `company_id`, para poder classificar estrangeiro.
4. Nenhuma consulta dentro de laço. Custo fixo: **≤ 7 consultas**, independente do número de etapas.

`UnitVocabulary` (vocabulário puro de unidades) é **reusado**; `TechnicalSheetReadinessService` **não** (`F2-E-04`) — o primeiro é um helper sem estado, o segundo é dono de outro agregado.

### 4.4 O que o gate **não** verifica (e por quê)

| Não verifica | Motivo |
|---|---|
| Custo, preço, margem, quantidade de lote econômico | a F2 publica **estrutura**, não custo: cálculo é F4/F5 (`F2-E-11`, DA-03 da R1) |
| Suficiência de capacidade do recurso | não há regra aprovada; `capacity_review_required` é do BASE-02.1 e não se aplica ao modelo |
| Ficha técnica de origem existir | procedência `source_*` é histórica e sobrevive ao arquivamento (`R1-04`) |
| Variáveis sugeridas | são descritivas (`C-05`/`C-12`); vazio é válido |
| `notes`, `label`, `is_parallelizable`, `outsourced_supplier_name` | descritivos, não bloqueiam |
| Duplicidade de etapas/materiais | garantida por índice único na escrita (F1), não no gate |

## §5. Concorrência, hash de conteúdo e auditoria

### 5.1 Tranca: o que é travado, em que ordem

| Operação | Trancas (nesta ordem, **sempre**) | Motivo |
|---|---|---|
| `POST /{id}/revisions` | `production_models` (`lockForUpdate`) → depois `production_model_revisions` da empresa | a numeração `max(number)+1` e a unicidade de rascunho são globais ao modelo |
| `POST /{id}/revisions/{rev}/submit` | `production_models` → revisão | além do estado da revisão, é preciso garantir que o modelo não foi arquivado no meio |
| `POST /{id}/revisions/{rev}/publish` | `production_models` → revisão | muda modelo (`published_revision_id`) **e** revisão |
| `POST /{id}/revisions/{rev}/reject` | `production_models` → revisão | mesmo motivo do `submit`: `archived` é terminal e fecha a escrita |
| `POST /{id}/status` | `production_models` | só o modelo muda |

Regra rígida (`F2-E-07`): **toda escrita da F2 trava o modelo antes da revisão, nunca o inverso.** Vale inclusive para `submit` e `reject`, que a rigor só mudariam a revisão: o guard de `archived` (§3.3) lê o modelo e precisa lê-lo **na mesma tranca**, senão um arquivamento concorrente entra entre a leitura e a escrita e a revisão muda de estado dentro de um modelo arquivado. Inverter a ordem em uma única rota é condição suficiente para deadlock entre `publish` e `createNextRevision` — o teste `T-F2-19` cobre exatamente esse par. Nenhuma dessas transações toca `technical_sheets` nem tabelas de custo, então não há risco de deadlock cruzado com a F1 nem com o módulo de fichas.

**Segunda linha de defesa (não substitui a tranca):** `draft_guard = 1` e `published_guard = 1` — índices únicos já criados na F1. Se a aplicação errar a ordem, o banco recusa com `23000`; o controller traduz para `409` (`production_model.draft_revision_exists` / `production_model.revision_in_review`), **nunca** deixa virar `500`.

### 5.2 Segregação de funções — onde exatamente ela mora

`submitted_by !== auth()->id()` ⇒ `403 production_model.segregation_required`, **antes** do gate de integridade e **antes** de qualquer escrita. Três detalhes que o implementador não pode improvisar:

1. Compara-se com `auth()->id()` **do request atual**, não com `$request->user()->id` cacheado por outro guard.
2. `submitted_by` é gravado no `submit`; se estiver `null` (dado legado ou escrita direta no banco), a resposta é `403` — **fail closed**.
3. Um usuário `super_admin` **não** é exceção: a regra é de segregação de funções, não de permissão. `NC-F2-05` prova isso.

### 5.3 `content_hash` — especificação canônica

**Coluna:** `production_model_revisions.content_hash` (já existe, `string(64)`, nullable na F1).

**Cobertura:** exatamente os insumos do gate de §4 — **nada além**:

```
model.productive_process_id
model.application_scope
revision.base_quantity
revision.base_unit
revision.notes
revision.stages[]      → sequence, productive_operation_id, label,
                          setup_time_minutes, setup_cost, setup_cost_mode,
                          run_time_minutes, is_parallelizable, is_outsourced,
                          outsourced_cost_basis, outsourced_supplier_name, notes,
                          resources[] → productive_resource_id, quantity, is_primary, notes,
                          materials[] → material_id, consumption_mode, quantity, unit,
                                        material_unit_factor, base_unit_factor,
                                        waste_percent, notes
revision.variables[]   → name, value_type, suggested_value, unit, position, notes
```

**Fora da cobertura, de propósito:** `id`, `company_id`, `production_model_revision_id`, `production_model_stage_id`, `created_at`, `updated_at`, `created_by`, `updated_by`, `deleted_at`, `status`, `number`, `source_*`. Motivo: `PUT /{rev}` **apaga e reinsere** as linhas-filhas (comportamento da F1), logo os ids mudam sem que o conteúdo mude — se o hash dependesse deles, qualquer rascunho submetido nasceria "alterado". Idem `name`/`code` do modelo: mudam e **não** invalidam, porque o gate não os lê.

**O cliente não pode forjar o hash:** os quatro requests da F1 já declaram `'content_hash' => ['prohibited']` (`StoreProductionModelRequest` :52, `UpdateProductionModelRequest` :52, `UpdateProductionModelRevisionRequest` :58, `PromoteTechnicalSheetRequest` :50). Os dois requests novos de §6.1 seguem a mesma regra, e `submit` nem recebe corpo — o hash é **sempre** derivado no servidor.

**Canonicalização (determinística, sem ambiguidade):**

| Tipo | Regra |
|---|---|
| decimal | `number_format((float) $v, 4, '.', '')` — 4 casas fixas; `null` permanece `null` (**`null` ≠ `0`**, distinção que o gate usa) |
| booleano | `true` / `false` (nunca `0`/`1`) |
| texto | `trim()`; `''` → `null` em colunas anuláveis |
| ordem das etapas | `sequence` crescente |
| ordem de recursos/materiais/variáveis | por **chave de negócio** (`productive_resource_id`, `material_id`, `name`) — **nunca** por `id`, **nunca** pela ordem do payload |
| serialização | `json_encode($canonical, JSON_UNESCAPED_UNICODE \| JSON_UNESCAPED_SLASHES \| JSON_PRESERVE_ZERO_FRACTION)` |
| digest | `hash('sha256', $json)` → 64 hex minúsculos |

**Ponto único de gravação (`F2-E-06`):** `ProductionModelContentHasher::store(ProductionModelRevision $revision): string` — público e idempotente, chamado **exatamente uma vez** no código de produção: dentro de `submit()`. **Nenhuma linha da F1 é tocada** para isso, e a criação da revisão (`createNextRevision`) **não** grava hash — apenas herda `null`. Isso é seguro porque

1. `publish()` só é alcançável a partir de `in_review`, e o `submit` — que sempre recalcula — é quem produz o hash comparado;
2. um rascunho rejeitado volta a aceitar `PUT` e, no `submit` seguinte, o hash é recalculado de novo.

Isso dispensa backfill para os modelos já existentes (hash `null` em rascunho é estado válido) e mantém `writeContent`/`replaceRevisionContent` byte a byte como a F1 deixou.

**Revalidação no `publish`:** recalcula na hora e compara com o persistido. Divergência ⇒ `409 production_model.content_changed`. Cenários que disparam: `PUT` no conteúdo depois do `submit` (não deveria acontecer — `submit` trava o rascunho), edição do **modelo** em `application_scope`/`productive_process_id`, ou alteração direta no banco. `T-F2-22` prova que reescrever os mesmos valores **não** muda o hash (é o teste anti-falso-positivo).

### 5.4 Auditoria — os 7 eventos novos

`AuditLogService::log(?int $userId, ?int $companyId, string $action, Request $request, string $entity = 'auth', ?int $entityId = null, ?array $before = null, ?array $after = null, string $origin = self::ORIGIN_API)` — a F1 já chama exatamente assim em **5** pontos (`ProductionModelPromotionService` :109; `ProductionModelService` :195, :248, :328, :386), sempre **dentro** da transação. A F2 mantém esse padrão: o evento só existe se a escrita existir (não há log de tentativa frustrada, e isso é deliberado — falha de negócio não é ato administrativo).

| # | `action` | `entity` | `entity_id` | `before` | `after` |
|---|---|---|---|---|---|
| 1 | `production_model.revision_created` | `production_model_revision` | revisão nova | — | `revision_number`, `cloned_from_revision_id`, `stages_count`, `resources_count`, `materials_count`, `variables_count` |
| 2 | `production_model.submitted` | `production_model_revision` | revisão | `status: draft` | `status: in_review`, `submitted_by`, `content_hash` |
| 3 | `production_model.published` | `production_model_revision` | revisão | `status: in_review` | `status: published`, `published_by`, `content_hash`, `archived_revision_id`, `previous_published_revision_id` |
| 4 | `production_model.rejected` | `production_model_revision` | revisão | `status: in_review` | `status: draft`, `reason` |
| 5 | `production_model.suspended` | `production_model` | modelo | `status: published` | `status: suspended`, `reason` |
| 6 | `production_model.resumed` | `production_model` | modelo | `status: suspended` | `status: published` |
| 7 | `production_model.archived` | `production_model` | modelo | `status: <anterior>` | `status: archived`, `reason` |

Convenções:

- **`revision_created` grava contadores, não conteúdo:** clonar uma revisão pode significar dezenas de linhas filhas; guardar o payload inteiro no `audit_log` estouraria a coluna e não serve a nenhuma leitura humana. O `before`/`after` traz `stages_count`, `resources_count`, `materials_count` e `variables_count` — o conteúdo em si continua auditável pelo `updated`/`revision_content_replaced` herdados.
- `origin` fica no **padrão** (`ORIGIN_API`) — a F2 é humana por definição; `agent`/`whatsapp` só existirão com o Comercial (`R1` DA-07/DA-08).
- `reason` (motivo) **só existe aqui** — não há coluna (`X-F2-08`). Perder o motivo é aceitável; inventar coluna, não (`F2-E-04`).
- **`GET /{id}/integrity` não audita.** É leitura pura, precisa ser chamável pelo checklist quantas vezes for necessário, e auditoria de leitura não é requisito da R1.
- Os 4 eventos herdados (`created`, `updated`, `revision_content_replaced`, `deleted`) **não** são renomeados nem removidos (`X-F2-04`).

### 5.5 Matriz de corrida — o que acontece com dois requests simultâneos

| Corrida | Perdedor recebe | Garantia |
|---|---|---|
| 2 × `POST /revisions` | `409 production_model.draft_revision_exists` | tranca do modelo + `draft_guard` |
| 2 × `POST /publish` (mesma revisão) | `409 production_model.revision_not_in_review` | tranca do modelo → segunda transação relê `status = published` |
| `publish` × `reject` | um vence; o outro recebe `409 production_model.revision_not_in_review` | tranca da revisão |
| `publish` × `POST /status → archived` | `409 production_model.archived_is_terminal` **ou** `409 production_model.revision_not_in_review` | mesma tranca de modelo, ordem idêntica |
| `submit` × `PUT /{rev}` | `PUT` recebe `409` com a mensagem **herdada** da F1 (`Somente revisão em rascunho pode ser editada.`, `ProductionModelService` :298) | tranca da revisão no `submit` |
| `POST /status → suspended` × `publish` | consistente: ambos leem o modelo travado | tranca do modelo |

Sem `lockForUpdate` não há garantia — `SELECT` comum sob `REPEATABLE READ` leria o estado antigo e o perdedor sobrescreveria. `T-F2-19` exercita `publish × createNextRevision` com duas conexões.

**Sobre o `409 production_model.revision_conflict` da R1 (§4.3 :600):** ele é **genérico** e a F2 o **especializa** — cada motivo real tem mensagem própria em §2.8.1 (`revision_not_in_review`, `revision_not_draft`, `draft_revision_exists`), que a tela consegue explicar sem adivinhar. Se o Gerente preferir a resposta única da R1, é uma troca de **constante de mensagem** no serviço, não de desenho; o que **não** se aceita é `500`, escrita dupla ou um `code` novo só para o `409` (isso quebraria o envelope asserido da F1 — `F2-E-13`).

### 5.6 Retry e idempotência

| Endpoint | Repetir a mesma chamada |
|---|---|
| `POST /revisions` | **não** idempotente: a segunda recebe `409 production_model.draft_revision_exists` (efeito colateral visível, não duplicação) |
| `POST /submit` | 2ª chamada → `409 production_model.revision_not_draft` (a revisão já está `in_review`) |
| `POST /publish` | 2ª chamada → `409 production_model.revision_not_in_review` |
| `POST /reject` | 2ª chamada → `409 production_model.revision_not_in_review` |
| `POST /status` (mesmo destino) | `suspended → suspended` → `409 production_model.model_not_published` (exige `published`); `archived → archived` → `409 production_model.archived_is_terminal`; `published → published` (retomar sem estar suspenso) → `409 production_model.model_not_suspended` |
| `GET /integrity` | idempotente e sem efeito colateral |

Nenhum endpoint aceita `Idempotency-Key` — não há precedente no produto e a R1 não pede. `T-F2-21` assere as seis segundas chamadas.

---

## §6. Arquivos previstos (o que a F2 cria e o que ela toca)

### 6.1 Arquivos novos de produção

| # | Arquivo | Linhas previstas | Responsabilidade |
|---|---|---|---|
| 1 | `backend/app/Modules/ProductionModels/Services/ProductionModelPublicationService.php` | ~370 | `createNextRevision()`, `submit()`, `publish()`, `reject()`, `changeStatus()` — transações, trancas (§5.1), segregação (§5.2), auditoria (§5.4) — mais `contentOfRevision()` (~30 linhas), que mapeia a revisão publicada para o array de conteúdo que o `insertRevision()` herdado consome |
| 2 | `backend/app/Modules/ProductionModels/Services/ProductionModelIntegrityService.php` | ~260 | `evaluate()` com os 22 códigos (§4), em lote (§4.3) |
| 3 | `backend/app/Modules/ProductionModels/Support/ProductionModelContentHasher.php` | ~95 | canonicalização + `hash`/`store`/`matches` (§5.3) |
| 4 | `backend/app/Modules/ProductionModels/Exceptions/IntegrityBlockedException.php` | ~45 | carrega a lista de bloqueios e serializa o envelope `422` (§2.8) |
| 5 | `backend/app/Modules/ProductionModels/Requests/RejectProductionModelRevisionRequest.php` | ~60 | `reason` **obrigatório**, `string\|min:3\|max:500` (§2.5) |
| 6 | `backend/app/Modules/ProductionModels/Requests/ChangeProductionModelStatusRequest.php` | ~65 | `status in {suspended,published,archived}`; `reason` `required_if:status,archived\|nullable\|string\|min:3\|max:500` (§2.6) |

`submit` **não** tem request próprio: o corpo é vazio e qualquer campo é ignorado (§2.3), logo o controller usa `Illuminate\Http\Request` — criar um FormRequest vazio seria arquivo sem regra.

`Support/` e `Exceptions/` são diretórios novos **neste módulo**, mas o padrão existe no repositório (`TechnicalSheets/Support/Cost/…`, exceções de domínio em `App\Exceptions`). Nenhum deles altera `composer.json` — o autoload é `App\` (PSR-4).

**Não** serão criados: migration, seeder, model, presenter novo, rota de exclusão de revisão, comando de console, teste de unidade de apresentação. `F2-E-04` confirma que todas as colunas já existem.

### 6.2 Arquivos herdados tocados (diff mínimo, linha a linha)

| # | Arquivo | Linhas hoje | Mudança | Justificativa |
|---|---|---|---|---|
| 1 | `Routes/api.php` | 57 | +6 rotas (→ ~85 linhas); rotas literais (`/…/submit`, `/…/publish`, `/…/reject`, `/…/integrity`) **antes** de `/{id}` | evitar que `{id}` capture o segmento literal |
| 2 | `Controllers/ProductionModelController.php` | 201 | +6 métodos `storeRevision()`, `submitRevision()`, `publishRevision()`, `rejectRevision()`, `changeStatus()`, `integrity()` (→ ~420); nomes com sufixo `Revision` para não colidir com `store`/`update` herdados | tradução HTTP → serviço; nenhuma regra de negócio no controller |
| 3 | `Services/ProductionModelService.php` | 688 | **só** guardas: `update()`, `replaceRevisionContent()` e `delete()` recebem `production_model.archived_is_terminal` (**~3 linhas cada**); `delete()`: split `published` × `in_review` (`D-F2-02`); docblock de `update()` (`X-F2-07`). `create()` **não** muda (cria modelo novo, nunca arquivado) e `insertRevision()` **não** muda (a F2 só o chama, com o conteúdo clonado) | `F2-E-02`/`F2-E-03` (arquivado é terminal e bloqueia toda escrita) — soma ~12 linhas |
| 4 | `Models/ProductionModel.php` | 135 | `isSuspended()`, `isArchived()` ao lado de `isPublished()` :130-134 | leitura de estado sem string solta |
| 5 | `Models/ProductionModelRevision.php` | 138 | `STATUS_IN_REVIEW`, entrada em `STATUSES` e `STATUS_LABELS`, `isInReview()` | **confirmado**: hoje o vocabulário só tem `draft`/`published`/`archived` (:33-53), logo o estado `in_review` não existe para o código |
| 6 | `Presenters/ProductionModelPresenter.php` | 383 | campos aditivos de §2.9 em `detail()` :56-83, `revisionEnvelope()` :90-102 (chave `integrity`) e no bloco de revisão :218-265 | a tela precisa mostrar quem submeteu/publicou/suspendeu e o resultado do gate |

**Intocados, byte a byte:** `PromotionService`, `writeContent()`, `replaceRevisionContent()`, `assertTargetsOwned()`, `ownedIds()`, os 4 requests da F1, `options()` (ver `X-F2-03` — a mudança de `options()` está em §1.6 e é **opcional**, dependendo de `D-F2-09`), `ProductionModelsModuleTest` (as 23 asserções herdadas continuam passando sem edição).

### 6.3 Arquivo de teste novo

| Arquivo | Linhas previstas | Conteúdo |
|---|---|---|
| `backend/tests/Feature/ProductionModelsPublicationTest.php` | ~1.150 | os 22 `T-F2` de §7.2, `DatabaseTransactions` + `Auth::forgetGuards()` entre trocas de ator (armadilha herdada do F3-SC-R06) |

Não haverá teste de unidade separado para o hasher: `T-F2-22` já o exercita pelo caminho HTTP, e a F1 estabeleceu que o teste de feature é o nível de prova do módulo.

---

## §7. Matriz de prova

### 7.1 O que já está provado e o que falta

A F1 fecha com **23 testes / 304 asserções** em `ProductionModelsModuleTest.php` (commit `d9b03b1`), e a suíte completa em **547 testes / 9.522 asserções**. Nada disso cobre publicação: o arquivo tem **23 métodos de teste** e **nenhuma** chamada a `/submit`, `/publish`, `/reject`, `POST /status` ou `/integrity` dos modelos (a única ocorrência de `/status` é da rota de versão de ficha técnica, :1728), e a busca no índice (CodeGraph) não apontou teste algum fora dele. A matriz abaixo é, portanto, **autoral**, e a F2 nasce sem rede de segurança herdada para o assunto.

### 7.2 Os 22 `T-F2` (feature, caminho HTTP real)

| # | Teste | Prova |
|---|---|---|
| `T-F2-01` | `test_nova_revisao_clona_conteudo_da_publicada` | `POST /{id}/revisions` em modelo publicado: `revision_number = max+1`, `status = draft`, `draft_guard = 1`, etapas/recursos/materiais/variáveis clonados (contagem e igualdade de valores), `source_*` nulo, `content_hash = null` (o hash nasce no `submit`, §5.3) |
| `T-F2-02` | `test_segundo_rascunho_responde_409_e_nao_500` | duas chamadas seguidas → `409 production_model.draft_revision_exists`; a segunda **não** cria linha; `assertStatus(409)` (não `500`) |
| `T-F2-03` | `test_nova_revisao_exige_revisao_publicada` | modelo em `draft` (nunca publicado) → `409 production_model.no_published_revision`; **modelo `suspended` é aceito** (tem publicada) e `publish` mantém `suspended` (§2.4, passo 3) |
| `T-F2-04` | `test_nova_revisao_em_modelo_arquivado_responde_409` | `production_model.archived_is_terminal` (§3.3) |
| `T-F2-05` | `test_submit_move_para_in_review_e_grava_hash` | `status = in_review`, `draft_guard = null`, `submitted_by`/`submitted_at` preenchidos, `content_hash` de 64 hex |
| `T-F2-06` | `test_submit_exige_rascunho` | revisão publicada/arquivada → `409 production_model.revision_not_draft` |
| `T-F2-07` | `test_submit_bloqueado_por_integridade_lista_os_codigos` | fixture deliberadamente incompleta → `422`, `errors.integrity_blockers` com os `code`/`path`/`message` de §4 na **ordem** de §4.2; nada foi escrito |
| `T-F2-08` | `test_publish_arquiva_anterior_e_atualiza_modelo` | publicação feliz: revisão anterior `archived` + `published_guard = null`, nova `published` + `published_guard = 1`, modelo `published_revision_id` e `status = published` |
| `T-F2-09` | `test_primeiro_publish_nao_arquiva_ninguem` | sem revisão anterior: `published_revision_id` setado, nenhuma linha `archived` criada |
| `T-F2-10` | `test_publish_do_proprio_autor_responde_403` | `submitted_by = auth()->id()` → `403 production_model.segregation_required`; revisão continua `in_review` |
| `T-F2-11` | `test_publish_exige_in_review` | `draft`/`published`/`archived` → `409 production_model.revision_not_in_review` |
| `T-F2-12` | `test_publish_detecta_conteudo_alterado` | alteração por `UPDATE` direto após o `submit` → `409 production_model.content_changed`; nada muda |
| `T-F2-13` | `test_publish_bloqueado_por_integridade_nao_escreve` | integridade quebrada entre submit e publish → `422` e **rollback total** (modelo e revisões idênticos ao estado anterior) |
| `T-F2-14` | `test_reject_devolve_para_rascunho` | `status = draft`, `draft_guard = 1`, `submitted_*` nulos, hash preservado, e `PUT /{rev}` volta a funcionar |
| `T-F2-15` | `test_reject_exige_motivo_e_audita` | sem `reason` → `422` (contrato adotado de `D-F2-05`); com `reason` → evento `production_model.rejected` com o motivo em `after.reason`; nada é escrito no caso `422` |
| `T-F2-16` | `test_suspender_modelo_publicado` | `POST /status {suspended}`: `status`, `suspended_at`, `suspended_by`; revisão publicada intacta |
| `T-F2-17` | `test_retomar_modelo_suspenso` | `{published}` em modelo suspenso: limpa `suspended_at`/`suspended_by`, `published_revision_id` preservado |
| `T-F2-18` | `test_modelo_arquivado_bloqueia_todas_as_escritas` | após `{archived}`: `PUT /{id}`, `PUT /{rev}`, `DELETE /{id}`, `POST /revisions`, `POST /submit`, `POST /publish`, `POST /status` → `409` com a mensagem de `archived_is_terminal` (§2.8.1; no `DELETE` a variante "não pode ser excluído"); `GET /{id}` e `GET /{id}/integrity` continuam `200` |
| `T-F2-19` | `test_publish_e_nova_revisao_nao_geram_deadlock` | duas conexões reais (segunda `DB::connection()`), `publish` × `createNextRevision` intercalados: nenhum `500`, nenhum deadlock, um vence e o outro recebe `409` |
| `T-F2-20` | `test_integridade_e_leitura_pura` | `GET /{id}/integrity` em modelo completo → `200` com `can_publish: true`, lista vazia; em modelo incompleto → `200` com os códigos; **nenhuma** linha de `audit_log` nova |
| `T-F2-21` | `test_segunda_chamada_de_cada_endpoint_responde_409` | as 6 repetições de §5.6 |
| `T-F2-22` | `test_hash_e_estavel_e_sensivel` | reescrever o **mesmo** conteúdo via `PUT` → hash idêntico ao do `submit` anterior; mudar **um** decimal (4ª casa de `setup_cost`) → hash diferente e `publish` recusa com `production_model.content_changed` |

Todos rodam com `DatabaseTransactions`, criam empresa + perfil + `GroupModulePermission` próprios (padrão do `VerifiesCompanyIsolation`), usam **login real** e `Auth::forgetGuards()` em cada troca de ator — sem isso o `RequestGuard` devolve o usuário anterior e `T-F2-10` passa por engano.

**Convenção de asserção de erro (`F2-E-13`):** onde a coluna "Prova" escreve `409 production_model.x`, o teste assere **HTTP `409` + a mensagem exata** de §2.8.1 (`assertJsonPath('message', …)`), e assere também a **ausência** das chaves `code` e `errors` (`assertJsonMissingPath`). O identificador entre backticks existe para rastrear a origem no serviço; ele **não** é contrato de resposta.

### 7.3 Os 8 `NC-F2` (controles negativos — provam que os testes não são tautológicos)

Cada controle é uma **mutação temporária no código de produção**, reversão provada por `shasum -a 256` + `diff` vazio, e o log da falha **coletado antes** de restaurar (regra herdada do `D-2` da F3).

| # | Mutação | Deve falhar | Leitura da falha |
|---|---|---|---|
| `NC-F2-01` | remover `lockForUpdate` do `publish()` | `T-CONC-03` | a publicação passa a travar a revisão antes de obter a trava do modelo — violação da ordem de aquisição de `F2-E-07` —, prova de que é a trava do modelo que serializa. `T-F2-19` permanece como prova de **desfecho** (`409` e nenhuma revisão duplicada), que é idêntico com e sem a trava e por isso não falsifica o mecanismo (errata `CONC01-P01`) |
| `NC-F2-02` | remover a chamada ao gate no `publish()` | `T-F2-13` | `200` onde se esperava `422` |
| `NC-F2-03` | tornar `submitted_by` comparável a `null` (nunca igual) | `T-F2-10` | `200` onde se esperava `403` |
| `NC-F2-04` | remover a revalidação de hash no `publish()` | `T-F2-12` | `200` onde se esperava `409 production_model.content_changed` |
| `NC-F2-05` | introduzir `bypass` de `super_admin` na segregação | `T-F2-10` (variante `super_admin`) | `403` que deixa de aparecer |
| `NC-F2-06` | remover a guarda `production_model.archived_is_terminal` | `T-F2-18` | escritas voltam a funcionar em modelo arquivado |
| `NC-F2-07` | não devolver `draft_guard = 1` no `reject()` | `T-F2-14` (+ `T-F2-02` na sequência reject→revisions) | `PUT` falha e/ou segundo rascunho é aceito |
| `NC-F2-08` | incluir `id` na canonicalização do hash | `T-F2-22` | hash muda sem o conteúdo mudar |

`NC-F2-05` é o único que **introduz** comportamento que hoje não existe (o `bypass`); os outros sete **removem ou invertem** uma regra existente. Ele é necessário porque `T-F2-10` e `AC-F2-01` só provam "dois atores diferentes" — sem o `NC`, um `bypass` de perfil privilegiado passaria como se fosse a regra funcionando.

### 7.4 Os 10 `AC-F2` (critérios de aceite do Gerente)

| # | Critério | Onde se prova |
|---|---|---|
| `AC-F2-01` | Publicar exige duas pessoas distintas | `T-F2-10`, `NC-F2-03`, `NC-F2-05` |
| `AC-F2-02` | Publicar exige estrutura completa, e o bloqueio **diz o que falta** (código + caminho + mensagem) | `T-F2-07`, `T-F2-13` |
| `AC-F2-03` | Existe exatamente **uma** revisão publicada por modelo, e a anterior vira histórica | `T-F2-08`, `T-F2-09` |
| `AC-F2-04` | Modelo arquivado é **histórico**: nenhuma escrita, leitura preservada | `T-F2-18`, `NC-F2-06` |
| `AC-F2-05` | Suspender e retomar não altera o conteúdo publicado | `T-F2-16`, `T-F2-17` |
| `AC-F2-06` | Conteúdo não muda entre submissão e publicação (ou a publicação recusa) | `T-F2-12`, `T-F2-22`, `NC-F2-04` |
| `AC-F2-07` | Rascunho rejeitado volta a ser editável sem perder conteúdo | `T-F2-14` |
| `AC-F2-08` | Dois requests simultâneos nunca produzem `500` nem duas revisões de trabalho | `T-F2-02`, `T-F2-19`, `NC-F2-01` |
| `AC-F2-09` | Todo ato de estado deixa rastro auditável com autor, antes/depois e motivo | `T-F2-15`, `T-F2-16`, §5.4 |
| `AC-F2-10` | Nenhum slug novo de permissão, nenhuma migration, nenhum dado existente alterado | §0.6, `T-F2-18` (leitura), §1.4 |

### 7.5 Ordem de execução da prova

1. `./vendor/bin/phpunit --filter ProductionModelsPublicationTest` — os 22 `T-F2`.
2. `./vendor/bin/phpunit --filter ProductionModelsModuleTest` — os **23 testes / 304 asserções** herdados (regressão F1, sem nenhuma alteração de asserção).
3. `infrastructure/tests/run-suites.sh suites` — suíte oficial completa. A linha de base **histórica** do módulo é **547/9.522** (`F1-HOM-01` §10); o número atual da árvore é **maior**, porque outras fases acrescentaram testes depois. O critério da F2 é **não perder nenhuma asserção herdada** e explicar qualquer delta — nunca "bater 547".
4. Os 8 `NC-F2`, um por vez, com reversão provada.
5. `php -l` nos 6 arquivos herdados e nos 6 novos.

Sem `tsc`/`next build`: a F2 não toca `frontend/` (`F2-E-08`).

---

## §8. Decisões pendentes do Gerente (`D-F2-01`…`D-F2-09`)

Nenhuma destas decisões pode ser tomada por engenharia: todas mudam **comportamento observável** ou criam **estrutura nova**. A F2 não começa antes de as nove estarem respondidas (§9, passo 0).

| # | Pergunta | Opções | Recomendação | Impacto se decidido ao contrário |
|---|---|---|---|---|
| `D-F2-01` | De onde nasce o conteúdo da revisão nova? | (a) revisão **publicada atual**; (b) última publicada mesmo já arquivada; (c) rascunho vazio | **(a)** — é o que a R1 descreve e o que o usuário espera ("partir do que está valendo") | (c) transforma `POST /revisions` em "criar do zero" e esvazia a utilidade do endpoint; (b) traz conteúdo que ninguém está usando |
| `D-F2-02` | Qual mensagem o `DELETE /{id}` devolve quando a revisão viva está `in_review`? | (a) texto novo ("Modelo com revisão em análise não pode ser excluído."); (b) reusar a mensagem de `published` | **(a)**, preservando a de `published` **byte a byte** (asserida pela F1) | (b) mente para o usuário e quebra a leitura do erro |
| `D-F2-03` | `POST /status {published}` em modelo suspenso | (a) retoma o que estava publicado; (b) exige publicar uma revisão nova | **(a)** — suspender não é despublicar | (b) obrigaria a criar revisão para voltar a operar, com risco de conteúdo divergente |
| `D-F2-04` | Como registrar "esta revisão foi substituída por aquela"? | (a) só auditoria (`X-F2-08`); (b) coluna nova `superseded_by_revision_id` (migration) | **(a)** — `F2-E-04`; o rastro existe no `after` de `production_model.published` | (b) é uma fase nova (migration + apresentação), não um ajuste da F2 |
| `D-F2-05` | `reason` é obrigatório? | (a) obrigatório em `reject` e `archived`, opcional em `suspended`; (b) sempre opcional; (c) sempre obrigatório | **(a)** — rejeitar e arquivar são atos que precisam de justificativa; suspender é operacional | (b) auditoria sem motivo, contra `AC-F2-09`; (c) atrito em suspensão emergencial |
| `D-F2-06` | A segregação vale para `super_admin`? | (a) vale, sem exceção; (b) `super_admin` publica o que submeteu | **(a)** | (b) cria o "publicador único" que a segregação existe para impedir |
| `D-F2-07` | O gate roda no `submit`, no `publish` ou nos dois? | (a) nos dois; (b) só no `publish`; (c) só no `submit` | **(a)** — falha cedo para quem submete e nunca publica conteúdo quebrado | (b) o autor descobre o problema depois, sem ser ele quem corrige; (c) integridade pode quebrar entre submit e publish |
| `D-F2-08` | Permissão do `GET /{id}/integrity` | (a) `...,view`; (b) `...,update` | **(a)** — é leitura | (b) impede o checklist de ser usado por quem só consulta |
| `D-F2-09` | `options()` passa a listar só modelos `published`? (`X-F2-03`) | (a) sim, filtrar; (b) manter todos e deixar a tela decidir | **(a)** | (b) mantém modelo suspenso/arquivado sendo oferecido como origem — `X-F2-03` continua vivo |

---

## §9. Ordem de execução (SPEC executável)

| Passo | O que fazer | Portão de saída |
|---|---|---|
| 0 | Receber as 9 respostas de §8 | todas respondidas, por escrito |
| 1 | `Models/ProductionModelRevision.php`: `STATUS_IN_REVIEW`, `STATUSES`, `STATUS_LABELS`, `isInReview()`; `Models/ProductionModel.php`: `isSuspended()`, `isArchived()` | `php -l` limpo; `ProductionModelsModuleTest` **23/304** intacto |
| 2 | `Support/ProductionModelContentHasher.php` (§5.3) | `T-F2-22` verde isolado |
| 3 | `Services/ProductionModelIntegrityService.php` + `Exceptions/IntegrityBlockedException.php` (§4) | `T-F2-20` verde; os 22 códigos cobertos |
| 4 | `Services/ProductionModelPublicationService.php`: `createNextRevision`, `submit`, `reject` | `T-F2-01`…`T-F2-07`, `T-F2-14`, `T-F2-15` |
| 5 | `publish()` (§3.4) + guardas de `archived` no serviço herdado (§6.2) | `T-F2-08`…`T-F2-13`, `T-F2-18` |
| 6 | `changeStatus()` + `Presenters` (campos aditivos) | `T-F2-16`, `T-F2-17` |
| 7 | Rotas + controller (6 endpoints) | `T-F2-21`; contrato de §2 conferido rota a rota |
| 8 | `T-F2-19` (concorrência real) e suíte oficial completa | **nenhuma** asserção herdada perdida (a linha de base 547/9.522 é **histórica**, §7.5), delta explicado, `steps_failed=0` |
| 9 | Os 8 `NC-F2`, um por vez, com reversão provada por `shasum` + `diff` | 8/8 falhas esperadas, código restaurado |

Contenção obrigatória em todos os passos: nenhuma migration, nenhum seeder, nenhum slug de permissão, nenhum arquivo de `frontend/`, nenhuma dependência em `composer.json`, nenhum commit. Se um passo exigir qualquer um desses, **para** e volta ao Gerente.

---

## §10. Observações e pendências (`P-F2-xx`)

| # | Observação | Encaminhamento |
|---|---|---|
| `P-F2-01` | Rascunhos existentes têm `content_hash = null`; isso é estado válido (§5.3), mas significa que **nenhum** modelo atual pode ser publicado sem passar por `submit` | nenhum — o fluxo normal já passa pelo `submit` |
| `P-F2-02` | A F2 não audita leitura; `GET /integrity` é invisível para a trilha | aceitável enquanto não houver requisito de auditoria de leitura |
| `P-F2-03` | A etapa terceirizada do modelo **não tem custo próprio** (`X-F2-08`): o gate exige só a base de cobrança | resolver no F4/F5 (custo), não na F2 |
| `P-F2-04` | Nada em `frontend/` consome os 6 endpoints: a tela é F4/F6 | a F2 é infrastructure-only por desenho |
| `P-F2-05` | A árvore de trabalho já tem alterações não commitadas de fases anteriores; o commit da F2 precisa ser separado | `HOM01-P08` |
| `P-F2-06` | Os `NC-F2` são manuais (não há runner de mutação no repositório) | mesmo procedimento das fases anteriores: mutar, rodar, coletar log, restaurar, provar com `shasum` |
| `P-F2-07` | `X-F2-01` (falta `in_review` no vocabulário do model) e `X-F2-02` (mensagem única do `delete()` para todo estado ≠ `draft`) **são fechadas pela própria F2** (§1.6); o que continua aberto é apenas a redação do docblock de `update()` (`X-F2-07`) | corrigir junto do commit da F2 |
| `P-F2-08` | Verificação estrutural do documento (não do produto): `§0`…`§10` em ordem e sem §5 duplicado; `### 2.8.1` uma única vez, entre §2.8 e `## §3`; **toda** tabela com contagem de colunas igual ao cabeçalho (4 células tinham um pipe literal não escapado em `nullable\|string\|…` e foram corrigidas); nenhum identificador `production_model.*` fora do catálogo de §2.8.1 (exceto eventos de auditoria e o genérico `revision_conflict` da R1, discutido em §5.5); nenhuma referência remanescente a `§6.3`/`§6.4`; `content_hash` nunca descrito como gravado na criação | nenhum — feito nesta rodada, só neste `.md` |

### 10.1 Declaração de contenção

Este documento é **contrato**, não implementação: nenhum arquivo de código foi criado, alterado ou removido nesta rodada; nenhuma migration, seeder, rota, permissão, dependência ou arquivo de `frontend/` foi tocado; nenhuma suíte foi executada (nada executável mudou); nenhum commit, push ou deploy foi feito. As únicas alterações são neste arquivo `.md`.

A F2 **não** está iniciada: ela começa no passo 1 de §9, depois das nove decisões de §8. A F3 (provisionamento), a F4/F5 (custo e simulador) e a F6 (tela) continuam não iniciadas.

