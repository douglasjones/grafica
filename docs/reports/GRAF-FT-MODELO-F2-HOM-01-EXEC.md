# GRAF-FT-MODELO-F2-HOM-01 — Homologação técnica da F2 (ciclo editorial do modelo produtivo)

**Produto:** GPROS Gráfica
**Fase homologada:** **F2** da SPEC `GRAF-FT-MODELO-F2` (endpoints de publicação do modelo produtivo), contrato `GRAF-FT-MODELO-F2-CONTRATO-01`
**Documento:** `GRAF-FT-MODELO-F2-HOM-01-EXEC.md` — revisão **R0**
**Data:** 25/11/2026
**Natureza:** homologação **documental** — consolidação de evidência existente, **sem reexecução de testes**, **sem alteração de código de produto**, **sem F3**, **sem commit/push/deploy**
**Base de código:** branch `main`, HEAD `d9b03b1` (working tree com as alterações da F2 **não commitadas**)
**Veredito:** **APTO COM RESSALVAS** — 15 endpoints no módulo (6 novos), `ProductionModelsWorkflowTest` **22 testes / 395 asserções** verde, suíte `feature` **533/9.468** e `full` **569/9.947** verdes; porém **12 desvios contratuais** (`D-01`…`D-12`), **nenhum** dos 8 controles negativos executado e **4 casos** da matriz `T-F2` sem prova (incluindo o de concorrência) impedem o aceite pleno. Homologação **condicionada** às pendências de §10 — bloqueiam `HOM01-P01`, `P02`, `P03`, `P04`, `P06` e `P08`.

---

## §0. Controle do documento

### 0.1 Escopo

Este documento **não implementa, não corrige e não reexecuta** nada. Ele:

1. inventaria o que a F2 entregou (arquivos, rotas, comportamento);
2. confere o entregue **contra o contrato congelado** `GRAF-FT-MODELO-F2-CONTRATO-01`, linha a linha;
3. mapeia os **10 critérios de aceite** (`AC-F2-01`…`AC-F2-10`) e os **8 controles negativos** (`NC-F2-01`…`NC-F2-08`) do contrato;
4. consolida a evidência de execução **já existente** (logs de 24–25/11/2026) e diz **o que ela prova e o que ela não prova**;
5. emite veredito e lista as pendências que precisam de decisão gerencial/engenharia.

### 0.2 Regras de contenção aplicadas nesta rodada

| Regra | Situação |
|---|---|
| Alterar código de produto, regra ou arquitetura | **não** — nenhum arquivo em `backend/app/**` foi tocado |
| Executar F3 (telas/consumo) | **não** — F3 não iniciada |
| `commit` / `push` / `deploy` | **não** — nenhum |
| Alterar dados (dev, testes, homologação) | **não** — nenhuma escrita em banco nesta rodada |
| Reexecutar testes | **não** — evidência apenas consolidada e arquivada |
| Criar/alterar migration, seeder, dependência | **não** |

Único efeito desta rodada: **documentos e cópias de log** em `docs/reports/` e `docs/reports/evidence/GRAF-FT-MODELO-F2-HOM-01/` (Anexo A).

### 0.3 Fontes usadas

| Fonte | Uso |
|---|---|
| `docs/reports/GRAF-FT-MODELO-F2-CONTRATO-01.md` | contrato congelado (rotas §2.1–§2.10, auditoria §5.4, arquivos §6, matriz de prova §7, decisões §8) |
| `docs/reports/GRAF-FT-MODELO-F1-HOM-01-EXEC.md` | linha de base de regressão (módulo `23/304`; suítes `36/479` · `511/9.043` · `547/9.522`) |
| `backend/app/Modules/ProductionModels/**` | código de produção da F2 (leitura integral dos arquivos citados em §2.2) |
| `backend/tests/Feature/ProductionModelsWorkflowTest.php` | único artefato de prova da F2 (1.441 linhas, 22 métodos) |
| `/private/tmp/f2-run4.log`, `f2-mod.log`, `f2-feature.log`, `f2-full.log`, `f2test.sh` | execução registrada em 25/11/2026 08:43–08:47 (arquivada em `evidence/…`) |

### 0.4 Limitações declaradas da evidência

- **Não há selo do runner oficial.** Os logs foram produzidos por `phpunit` direto dentro do container isolado (`/private/tmp/f2test.sh`, imagem `gpros-grafica-runtime:local`), **não** por `infrastructure/tests/run-suites.sh`: não existe, no diretório de evidência nem em `/private/tmp`, resumo do runner (`steps_failed=` / `suite_exit=` / `suites_ran=`) para esta fase.
- **Não há JUnit por arquivo** desta execução; a atribuição do delta de asserções (§3.4) é parcialmente inferida.
- **Nenhum controle negativo da F2 foi executado** — não existe log de mutação/reversão para `NC-F2-01`…`NC-F2-08`.
- Os logs de falha das iterações anteriores (`run1`…`run3`) foram preservados como histórico (`evidence/…/historico/`), mas **não** substituem o protocolo de controle negativo.

---

## §1. Veredito

### 1.1 Veredito por dimensão

| Dimensão | Situação | Leitura |
|---|---|---|
| Implementação funcional | **APTO** | 6 rotas novas presentes, 15 endpoints no módulo, máquina de estados com transação, tranca, segregação e auditoria |
| Conformidade com o contrato congelado | **RESSALVA** | **12 desvios** observáveis (`D-01`…`D-12`): método do `/status` (`D-01`), permissão da rota de revisão (`D-02`), hash descartado no `reject` (`D-03`), envelope `422` e mensagem (`D-04`), campo do diagnóstico (`D-05`), resposta do `publish` (`D-06`), campos aditivos incompletos (`D-07`), nomes de evento de auditoria (`D-08`), `/integrity` em arquivado (`D-09`), `message` no envelope de sucesso (`D-10`), nome/numeração do teste (`D-11`), dimensão dos artefatos (`D-12`) |
| Prova automatizada (caminho HTTP) | **APTO com lacunas** | 22/22 testes verdes pelo caminho de produto; **4 casos** da matriz `T-F2` sem teste dedicado; numeração `T-F2` **permutada** |
| Controles negativos | **NÃO PROVADO** | 0 de 8 executados |
| Concorrência (`AC-F2-08`) | **NÃO PROVADO** | `T-F2-19` (duas conexões, `publish` × `createNextRevision`) **não existe**; a tranca existe no código mas não é exercitada por prova |
| Regressão | **APTO** | `feature 533/9.468` e `full 569/9.947` sem falhas; `ProductionModelsModuleTest` segue `23/304` (herdado intacto) |
| Contenção da fase | **APTO** | nenhuma migration, nenhum slug novo, nenhum model/tabela, nenhuma dependência, nenhum arquivo de `frontend/` |

### 1.2 Veredito final

**APTO COM RESSALVAS** — a F2 **funciona** e está **provada pelo caminho HTTP** para o ciclo editorial completo, mas **não é homologável como aderente ao contrato** sem as decisões abaixo. O aceite pleno exige:

1. **`HOM01-P01`** — decisão do Gerente/Engenharia sobre os desvios `D-01`…`D-09`: **errata de contrato** (recomendado para `D-01`, `D-05`, `D-06`, `D-07`, `D-10`, `D-12`) ou **correção de código** (recomendado para `D-02`, `D-03`, `D-04`, `D-09`, que envolvem permissão, prova de conteúdo, contrato de erro e histórico).
2. **`HOM01-P02`** — execução dos **8 `NC-F2`** com reversão provada (`shasum` + `diff` vazio) e log da falha coletado **antes** de restaurar.
3. **`HOM01-P03`** — criação de `T-F2-19` (concorrência com duas conexões reais) e dos casos ausentes `T-F2-09`, `T-F2-21`, `T-F2-22` (contrato §7.2).
4. **`HOM01-P04`** — selo das suítes pelo runner oficial (`run-suites.sh`), com JUnit, substituindo os logs avulsos.
5. **`HOM01-P05`** — explicação contábil do delta de **+30 asserções** não atribuídas (§3.4).

Enquanto 1–4 não fecharem, a F2 permanece **não homologada** para consumo pela F3/F6: as telas dependem justamente dos envelopes `422`, do retorno do `publish` e dos campos aditivos que hoje divergem do contrato (`D-04`, `D-06`, `D-07`).

---

## §2. Objeto homologado

### 2.1 Superfície HTTP (15 endpoints no módulo; 6 novos na F2)

| # | Método | Rota | Permissão exigida | Handler | Origem |
|---|---|---|---|---|---|
| 1 | `POST` | `/api/v1/production-models` | `…,create` | `store` | F1 |
| 2 | `POST` | `/api/v1/production-models/from-technical-sheet` | `…,create` | `promote` | F1 |
| 3 | `GET` | `/api/v1/production-models` | `…,view` | `index` | F1 |
| 4 | `GET` | `/api/v1/production-models/options` | `…,view` | `options` | F1 |
| 5 | `GET` | `/api/v1/production-models/permissions` | `…,view` | `permissions` | F1 |
| 6 | `GET` | `/api/v1/production-models/{id}` | `…,view` | `show` | F1 |
| 7 | `PUT` | `/api/v1/production-models/{id}` | `…,update` | `update` | F1 + guarda `archived` |
| 8 | `PUT` | `/api/v1/production-models/{id}/revisions/{revisionId}` | `…,update` | `updateRevision` | F1 + guarda `archived` |
| 9 | `DELETE` | `/api/v1/production-models/{id}` | `…,delete` | `destroy` | F1 + guardas `archived`/`in_review` |
| **10** | **`POST`** | **`/{id}/revisions`** | **`…,update`** ⚠️ contrato §2.10 pede `create` | `storeRevision` | **F2** |
| **11** | **`POST`** | **`/{id}/revisions/{revisionId}/submit`** | `…,update` | `submitRevision` | **F2** |
| **12** | **`POST`** | **`/{id}/revisions/{revisionId}/publish`** | `…,update` | `publishRevision` | **F2** |
| **13** | **`POST`** | **`/{id}/revisions/{revisionId}/reject`** | `…,update` | `rejectRevision` | **F2** |
| **14** | **`PATCH`** ⚠️ contrato §2.6 pede `POST` | **`/{id}/status`** | `…,update` | `changeStatus` | **F2** |
| **15** | **`GET`** | **`/{id}/integrity`** | `…,view` | `integrity` | **F2** |

Prefixo comum: `/api/v1/production-models`, grupo com `company.context` + `password.changed` + `module.permission:productive.technical_sheets,<habilidade>`.
Fonte: `backend/app/Modules/ProductionModels/Routes/api.php` — `grep -c 'Route::'` = **16** (1 grupo + 15 rotas); `grep -c 'module.permission'` = **16** (15 rotas + 1 menção em docblock, `:13`).


### 2.2 Arquivos da F2 (12 de produção + 1 de teste)

| Arquivo | Linhas | Situação no Git | Mtime |
|---|---|---|---|
| `Controllers/ProductionModelController.php` | 366 | `M` | 25/11/2026 08:33 |
| `Models/ProductionModel.php` | 161 | `M` | 24/11/2026 16:34 |
| `Models/ProductionModelRevision.php` | 160 | `M` | 24/11/2026 16:34 |
| `Presenters/ProductionModelPresenter.php` | 421 | `M` | 24/11/2026 16:39 |
| `Routes/api.php` | 95 | `M` | 25/11/2026 08:34 |
| `Services/ProductionModelService.php` | 735 | `M` | 24/11/2026 16:37 |
| `Services/ProductionModelPublicationService.php` | 785 | `??` (novo) | 25/11/2026 08:35 |
| `Support/ProductionModelIntegrityService.php` | 460 | `??` (novo) | 24/11/2026 16:34 |
| `Support/ProductionModelContentHasher.php` | 214 | `??` (novo) | 24/11/2026 16:38 |
| `Exceptions/IntegrityBlockedException.php` | 83 | `??` (novo) | 25/11/2026 08:33 |
| `Requests/ChangeProductionModelStatusRequest.php` | 48 | `??` (novo) | 24/11/2026 16:30 |
| `Requests/RejectProductionModelRevisionRequest.php` | 45 | `??` (novo) | 24/11/2026 16:30 |
| `backend/tests/Feature/ProductionModelsWorkflowTest.php` | 1.441 | `??` (novo) | 25/11/2026 08:45 |

**Total:** 6 arquivos modificados (herdados, tocados cirurgicamente) + 6 arquivos novos de produção + 1 arquivo novo de teste.
Nenhum arquivo de `frontend/`, `backend/database/` ou `composer.*` recebeu mtime da execução da F2 (verificação por `find … -newermt '2026-11-25 00:00'` no módulo e no teste: **5 arquivos** com data de 25/11 — `Controller` 08:33, `IntegrityBlockedException` 08:33, `Routes` 08:34, `PublicationService` 08:35 e o teste 08:45 — todos da F2).

### 2.3 Comportamento implementado (leitura do código)

- **`createNextRevision`** — clona o conteúdo da revisão publicada para um novo `draft` (`revision_number = max + 1`, `draft_guard = 1`, `source_*` nulos, `content_hash = null`), em transação; `409` para modelo nunca publicado, rascunho existente, revisão em análise e modelo arquivado.
- **`submit`** — `draft → in_review`, grava `submitted_at`/`submitted_by` e **recalcula e persiste** `content_hash`; roda o portão de integridade antes de qualquer escrita (`422` via `IntegrityBlockedException`).
- **`publish`** — ordem do contrato §2.4: estado → segregação (`403` se `submitted_by === ator`) → hash reconferido (`409`) → integridade **reexecutada** (`422`); arquiva a publicada anterior, promove a alvo, atualiza o ponteiro do modelo e **mantém** `suspended` quando o modelo estava suspenso.
- **`reject`** — `in_review → draft`, `draft_guard = 1`, limpa `submitted_*` **e `content_hash`** (ver `D-03`), exige `reason` (3…500) e autor ≠ solicitante.
- **`changeStatus`** — `suspended` exige modelo publicado; `published` (retomada) exige modelo suspenso e limpa `suspended_*`; `archived` é terminal, exige `reason`, grava `archived_at`/`archived_by`.
- **`integrity`** — leitura pura; resolve a revisão viva (`in_review` → `draft` mais recente → publicada), devolve `model_id`, `revision_id`, `revision_number`, `revision_status`, `ready`, `blockers`; **`409` em modelo arquivado** (ver `D-09`).
- **Guardas herdadas (arquivado é terminal)** — `ProductionModelService.php:260`, `:315`, `:391`, `:406`, com `ARCHIVED_LOCKED_MESSAGE` (:68), `ARCHIVED_DELETE_MESSAGE` (:70) e `IN_REVIEW_DELETE_MESSAGE` (:72).
- **Hash determinístico** — canonicalização + `hash`/`store`/`matches` em `ProductionModelContentHasher` (214 linhas), com `content_hash` proibido em **todos** os requests que aceitam conteúdo (5 arquivos, incluindo o novo `RejectProductionModelRevisionRequest:38`), logo nunca forjável pelo cliente.

---

## §3. Evidência de execução consolidada

### 3.1 Execuções registradas (25/11/2026)

| Log | Comando (equivalente) | Resultado | Tempo | Arquivo |
|---|---|---|---|---|
| `f2-run4.log` | `phpunit --filter ProductionModelsWorkflowTest` | **OK (22 tests, 395 assertions)** | 00:03.014 | `evidence/…/f2-run4.txt` |
| `f2-mod.log` | `phpunit --filter ProductionModelsModuleTest` | **OK (23 tests, 304 assertions)** | 00:01.959 | `evidence/…/f2-mod.txt` |
| `f2-feature.log` | `phpunit tests/Feature` | **OK (533 tests, 9468 assertions)** | 00:29.954 | `evidence/…/f2-feature.txt` |
| `f2-full.log` | `phpunit` (unit + feature) | **OK (569 tests, 9947 assertions)** | 00:31.688 | `evidence/…/f2-full.txt` |

Runtime: **PHP 8.3.33**, **PHPUnit 11.5.55**. Harness: `docker run --rm --network gpros_grafica_tests_network --env-file ~/.config/gpros-grafica-tests/runner.env -e APP_ENV=testing … php vendor/bin/phpunit` (`evidence/…/f2test.sh`).
Ordem cronológica verificada por mtime: teste `08:45:34` → `run4` `08:45:42` → `mod` `08:45:50` → `feature` `08:46:29` → `full` `08:47:07`. **Todas as execuções posteriores à última edição do teste.**


### 3.2 Histórico de iterações (evidência incidental, não protocolo de NC)

| Log | Resultado | Leitura |
|---|---|---|
| `run1` (1ª) | `Tests: 22, Assertions: 49, **Failures: 21**` | primeira execução do arquivo novo contra a implementação em curso |
| `run2` (2ª) | `Tests: 22, Assertions: 384, Errors: 1, Failures: 1` | defeitos residuais na implementação |
| `run3` (3ª) | `Tests: 22, Assertions: 388, Failures: 1` | 1 defeito restante |
| `run4` (4ª) | **`OK (22 tests, 395 assertions)`** | estado final |

Isso **mostra** que o artefato não nasceu verde (detectou defeitos reais durante a construção), mas **não substitui** `NC-F2-01`…`NC-F2-08`: um teste que já falhou antes de existir código não prova que ele detecta a remoção de cada regra específica depois de pronto.

### 3.3 Regressão contra a linha de base da F1

| Suíte | F1 (`GRAF-FT-MODELO-F1-HOM-01-EXEC.md`, linha 231) | F2 (25/11) | Delta |
|---|---|---|---|
| `unit` | 36 / 479 | 36 / 479 | 0 / 0 |
| `feature` | 511 / 9.043 | 533 / 9.468 | **+22 / +425** |
| `full` | 547 / 9.522 | 569 / 9.947 | **+22 / +425** |
| `ProductionModelsModuleTest` | 23 / 304 | 23 / 304 | 0 / 0 |

**Zero falhas, zero erros** nas três suítes, o que confirma que os 6 arquivos herdados tocados (`Controller`, `Presenter`, `Routes`, `Models`, `Service`) **não regrediram** os 23 testes da F1.

### 3.4 Delta de asserções — o que fecha e o que não fecha

- O delta de **+22 testes** é **exatamente** o arquivo novo (`ProductionModelsWorkflowTest`, 22 métodos).
- O arquivo novo executa **395** asserções; o delta medido é **+425**. Sobram **+30 asserções** sem atribuição.
- Nenhum outro arquivo de teste do módulo foi criado/editado nas datas da F2 (`ProductionModelsModuleTest` = 24/11 14:29, anterior; os demais `M` em `backend/tests` têm mtime de 16–20/11, de fases anteriores).
- **Conclusão:** as +30 asserções vêm de arquivos de teste **fora do escopo da F2** que estavam no working tree, ou de uma medição de base ligeiramente diferente. Sem JUnit por arquivo não é possível atribuir; fica como `HOM01-P05`. **Não é indício de regressão** (não há falha), mas é uma lacuna de rastreabilidade.

### 3.5 O que a evidência **não** cobre

1. **Nenhum dos 8 controles negativos** (§5).
2. **Concorrência**: `lockForUpdate` existe no código, mas não há teste com duas conexões (`grep 'lockForUpdate|DB::connection|deadlock'` no teste = **0**).
3. **Permissões**: nenhum teste assere `403` por ausência de habilidade nas 6 rotas novas (`grep 'assertStatus(403)'` só encontra os dois casos de **segregação**, linhas 437 e 608).
4. **`PUT`/`DELETE` em modelo arquivado**: o teste cobre `/revisions`, `/submit`, `/publish`, `/reject` e `/integrity`, mas **não** `PUT /{id}`, `PUT /{rev}` nem `DELETE /{id}` exigidos por `T-F2-18`.
5. **Ausência de chaves `code`/`errors`** nos `409` (`F2-E-13`): **0** ocorrências de `assertJsonMissingPath` no arquivo.
6. **Isolamento**: coberto para `GET /{id}`, `GET /integrity`, `POST /revisions`, `PATCH /status` e `submit` com `revisionId` estrangeiro (todas `404`, linhas 968–980, mais estado alheio intacto nas linhas 985–992). **Não** coberto: `publish` e `reject` com revisão estrangeira.


---

## §4. Critérios de aceite `AC-F2-01`…`AC-F2-10`

Legenda de status: **PROVADO** (existe prova executada e verde do critério, no caminho HTTP) · **PARCIAL** (prova existe mas cobre só parte do critério) · **NÃO PROVADO** (sem prova executada).

| AC | Critério | Prova prevista no contrato (§7.4) | Prova existente | Status |
|---|---|---|---|---|
| `AC-F2-01` | Publicar exige duas pessoas distintas | `T-F2-10`, `NC-F2-03`, `NC-F2-05` | `test_publish_requires_a_user_other_than_the_submitter` (`403`, revisão segue `in_review`; linha 437) e `test_reject_requires_reason_and_segregation` (linha 608) | **PARCIAL** — funcional provado; **NC-03/NC-05 ausentes** (sem prova de que a regra é o que barra, nem de que `super_admin` não é exceção) |
| `AC-F2-02` | Bloqueio diz **o que falta** (código + caminho + mensagem) | `T-F2-07`, `T-F2-13` | `test_submit_is_blocked_by_integrity_and_writes_nothing`: `data.blockers.0.code`, `data.blockers.0.path`, `errors.integrity_blockers[0]` (1 item), nada gravado, 0 linhas de auditoria (linhas 232–262) | **PARCIAL** — só **1** bloqueio; a lista **ordenada** de §4.2 não é asserida; o checklist está em `errors` como **string** e o objeto em `data` (`D-04`) |
| `AC-F2-03` | Exatamente **uma** revisão publicada; a anterior vira histórica | `T-F2-08`, `T-F2-09` | `test_publish_promotes_revision_and_archives_previous`: anterior `archived` + `published_guard = null`, nova `published` + guard 1, `count(published) = 1` (linhas 346–392) | **PROVADO** (substituição). Ressalva: `T-F2-09` (**primeiro** publish não arquiva ninguém) **não existe** |
| `AC-F2-04` | Arquivado é histórico: nenhuma escrita, leitura preservada | `T-F2-18`, `NC-F2-06` | `test_archived_model_rejects_every_write_and_stays_readable`: `/revisions`, `/submit`, `/publish`, `/reject`, `/integrity` → `409`; `GET /{id}` → `200`; nenhuma revisão nova; `options` deixa de oferecer (linhas 729–782) | **PARCIAL** — `PUT /{id}`, `PUT /{rev}` e `DELETE /{id}` **não** testados; `/integrity` responde **`409`** onde o contrato manda `200` (`D-09`) |
| `AC-F2-05` | Suspender/retomar não altera o conteúdo publicado | `T-F2-16`, `T-F2-17` | `test_status_transitions_guard_suspend_resume_and_archive` (`suspended_at`/`suspended_by`, limpeza na retomada) + `test_publish_keeps_suspended_model_suspended` (publicar não retoma) | **PROVADO** |
| `AC-F2-06` | Conteúdo não muda entre submissão e publicação (ou recusa) | `T-F2-12`, `T-F2-22`, `NC-F2-04` | `test_publish_is_blocked_when_content_changed_after_submit`: `UPDATE` direto após `submit` → `409` `content_changed`, nada muda; `submit` confere o hash com `hasher->matches` (linhas 209–214, 395–424) | **PARCIAL** — `T-F2-22` (**hash estável** para reescrita idêntica e **sensível** a 1 decimal) **não existe**; `NC-F2-04` ausente |
| `AC-F2-07` | Rascunho rejeitado volta editável **sem perder conteúdo** | `T-F2-14` | `test_reject_returns_revision_to_draft_and_clears_proof`: `status = draft`, `is_editable = true`, `draft_guard = 1`, `submitted_*` nulos, reenvio e publicação seguem funcionando (o conteúdo permanece íntegro, senão o portão barraria) | **PROVADO** — com a ressalva de que a **prova de conteúdo** é descartada (`D-03`), o que não é exigido por este AC mas contraria §2.5 |
| `AC-F2-08` | Dois requests simultâneos nunca `500` nem duas revisões de trabalho | `T-F2-02`, `T-F2-19`, `NC-F2-01` | `test_next_revision_rejects_when_draft_exists` (`409`, segunda chamada **não** cria linha) e `test_next_revision_rejects_when_review_is_pending` — **sequenciais** | **NÃO PROVADO** — `T-F2-19` (duas conexões reais, `publish` × `createNextRevision`) **não existe**; `NC-F2-01` ausente. A tranca (`lockForUpdate`) não é exercitada por prova |
| `AC-F2-09` | Todo ato deixa rastro com autor, antes/depois e motivo | `T-F2-15`, `T-F2-16`, §5.4 | `test_editorial_cycle_is_audited_and_company_scoped`: `user_id` do ator, `before`/`after` com `published_revision_id`, `archived_revision_id`, `revision_number` (linhas 894–962); `archived_by` e razão em `after_json` (linhas 709–717) | **PROVADO** funcionalmente / **RESSALVA**: nomes de evento e entidade divergem do catálogo §5.4 (`D-08`) — consultas por `production_model.submitted`/`.rejected` **não encontram** nada |
| `AC-F2-10` | Nenhum slug novo, nenhuma migration, nenhum dado alterado | §0.6, `T-F2-18` (leitura), §1.4 | `git status` sem migration/seeder no módulo; permissão reutilizada (`productive.technical_sheets`); `ProductionModelsModuleTest` **23/304** intacto; nenhuma escrita em banco nesta homologação | **PROVADO** |


---

## §5. Controles negativos `NC-F2-01`…`NC-F2-08`

**Situação global: 0 de 8 executados.** Não existe log de mutação/reversão para a F2 em `/private/tmp` nem em `docs/reports/evidence/`. Os 4 logs de execução são execuções **normais** do teste (§3.1) — inclusive as iterações falhas de `run1`…`run3`, que são defeitos de construção, **não** controles negativos.

| NC | Mutação prevista | O que provaria | Situação | AC afetado que fica sem prova |
|---|---|---|---|---|
| `NC-F2-01` | Remover a tranca de revisão de trabalho (`lockForUpdate` / `draft_guard`) | que é a tranca que impede duas revisões de trabalho | **não executado** | `AC-F2-08` |
| `NC-F2-02` | Neutralizar a reexecução de integridade no `publish` | que publicar revalida e **não** confia no `submit` | **não executado** | `AC-F2-02`/`AC-F2-06` (parte) |
| `NC-F2-03` | Desligar a segregação (`submitted_by === ator`) | que o `403` vem da segregação e não de outra guarda | **não executado** | `AC-F2-01` |
| `NC-F2-04` | Fazer `matches()` devolver sempre `true` | que a detecção de conteúdo alterado vem do hash | **não executado** | `AC-F2-06` |
| `NC-F2-05` | Tratar `super_admin` como isento da segregação | que **não** há isenção | **não executado** | `AC-F2-01` |
| `NC-F2-06` | Remover a guarda de `archived` de uma escrita | que o `409` de arquivado vem da guarda, em **cada** escrita | **não executado** | `AC-F2-04` |
| `NC-F2-07` | Recalcular `revision_number` com `count()` em vez de `max()` | que a numeração é monotônica após rejeição | **não executado** | `AC-F2-07` (numeração) |
| `NC-F2-08` | Fazer `submit` gravar `content_hash` derivado do payload | que o hash é o do **conteúdo persistido** e não do corpo HTTP | **não executado** | `AC-F2-06` |

**Leitura:** sem os 8 controles, o verde da suíte prova **que os caminhos felizes e os erros previstos acontecem**, mas **não** prova **de onde vem** cada recusa. Uma guarda redundante (por exemplo, `409` disparado pela verificação de estado antes da segregação) produziria o mesmo verde com a regra central removida — exatamente o cenário que os `NC` existem para eliminar.

Os padrões de NC já usados nas fases anteriores deste produto (mutação → rodar seleção → **coletar o log da falha** → restaurar → provar `shasum` idêntico e `diff` vazio) são reutilizáveis; a pendência é **execução**, não método.

---

## §6. Matriz `T-F2` do contrato × prova existente

O arquivo novo rotula **22 métodos** com identificadores `T-F2-xx`, mas a numeração **não corresponde** à do contrato §7.2 (`D-11`). O mapa abaixo é o oficial para esta homologação.

| Contrato | Caso | Método em `ProductionModelsWorkflowTest` | Status |
|---|---|---|---|
| `T-F2-01` | nova revisão copia conteúdo | `test_next_revision_copies_published_content_as_new_draft` | **OK** (rótulo igual) |
| `T-F2-02` | segundo rascunho `409` | `test_next_revision_rejects_when_draft_exists` | **OK** (rotulado `T-03`) |
| `T-F2-03` | exige publicada; modelo suspenso aceito | `test_next_revision_requires_published_revision` | **PARCIAL** — o caso "modelo suspenso aceito" não é asserido |
| `T-F2-04` | arquivado `409` | `test_next_revision_rejects_archived_model` | **OK** (rotulado `T-05`) |
| `T-F2-05` | `submit` → `in_review` + hash persistido | `test_submit_moves_draft_to_review_with_content_hash` | **OK** (rotulado `T-06`) |
| `T-F2-06` | `submit` exige rascunho | `test_submit_rejects_revision_that_is_not_draft` | **OK** (rotulado `T-08`) |
| `T-F2-07` | `submit` bloqueado lista códigos | `test_submit_is_blocked_by_integrity_and_writes_nothing` | **PARCIAL** — 1 código/caminho, sem ordem nem múltiplos (§4/`D-04`) |
| `T-F2-08` | `publish` arquiva a anterior | `test_publish_promotes_revision_and_archives_previous` | **OK** (rotulado `T-10`) |
| `T-F2-09` | **primeiro** `publish` não arquiva ninguém | — | **AUSENTE** |
| `T-F2-10` | `publish` do próprio autor `403` | `test_publish_requires_a_user_other_than_the_submitter` | **OK** (rotulado `T-12`) |
| `T-F2-11` | `publish` exige `in_review` | `test_publish_rejects_revision_that_is_not_in_review` | **OK** (rotulado `T-13`) |
| `T-F2-12` | conteúdo alterado `409` | `test_publish_is_blocked_when_content_changed_after_submit` | **OK** (rotulado `T-11`) |
| `T-F2-13` | `publish` revalida integridade | `test_publish_reruns_integrity_and_blocks_inactivated_resource` | **OK** com nota: o rollback é provado por estado (`published_guard`, hash não nulo), não por contagem de auditoria |
| `T-F2-14` | `reject` devolve a rascunho **preservando o hash** | `test_reject_returns_revision_to_draft_and_clears_proof` | **DIVERGE** — o hash é **limpo** (`D-03`); o teste assere o comportamento errado como correto |
| `T-F2-15` | `reject` motivo + auditoria | `test_reject_requires_reason_and_segregation` | **OK** com nota: evento `rejected` fora do catálogo (`D-08`) |
| `T-F2-16` | suspender | `test_status_transitions_guard_suspend_resume_and_archive` | **OK** (combinado) |
| `T-F2-17` | retomar | idem | **OK** (combinado) |
| `T-F2-18` | arquivado bloqueia **todas** as escritas; `GET` de integridade `200` | `test_archived_model_rejects_every_write_and_stays_readable` | **PARCIAL** — 5 de 8 escritas; `PUT`/`PUT rev`/`DELETE` ausentes; `/integrity` `409` (`D-09`) |
| `T-F2-19` | duas conexões, `publish` × `createNextRevision` (deadlock) | — | **AUSENTE** |
| `T-F2-20` | integridade é leitura pura e devolve `can_publish` | `test_integrity_diagnostic_resolves_live_revision` | **PARCIAL** — pureza provada (sem escritas/auditoria); devolve `ready`, não `can_publish`; sem asserção sobre ordem/contagem em `audit_log` |
| `T-F2-21` | segunda chamada de cada endpoint não duplica estado (`409`) | — | **AUSENTE** (coberto só para `/revisions`) |
| `T-F2-22` | hash estável para reescrita idêntica e sensível a 1 decimal | — | **AUSENTE** (o rótulo `T-22` do arquivo pertence a outro caso) |

**Resumo:** 13 casos `OK` (com notas), 4 `PARCIAL`, 1 `DIVERGE`, 4 `AUSENTES` (`T-F2-09`, `T-F2-19`, `T-F2-21`, `T-F2-22`).


---

## §7. Desvios contratuais (`D-01`…`D-12`)

Cada desvio tem **fonte verificável** (arquivo:linha do código × linha do contrato). Encaminhamento: **ERRATA** (o contrato absorve o entregue), **CORRIGIR** (o código adere ao contrato) ou **REGISTRO** (sem impacto contratual).

| ID | Desvio | Contrato | Entregue | Encaminhamento |
|---|---|---|---|---|
| `D-01` | Método do `/status` | §2.1 linha 215 e §2.6: **`POST /{id}/status`** | `Routes/api.php:71` → **`Route::patch('/{id}/status')`**; docblock do controller (`:305`) diz `PATCH` | **ERRATA** (recomendado) — `PATCH` é melhor para transição parcial, mas a tela F3/F6 chama o método: precisa de errata explícita |
| `D-02` | Permissão da rota 1 | §2.10 linha 399: `/revisions` exige **`create`** | `Routes/api.php:47` → `module.permission:productive.technical_sheets,update` (comentário `:40-46` justifica) | **CORRIGIR** (recomendado) — abre revisão quem hoje só tem `update`; manter exige **ERRATA** (mudança de autorização) |
| `D-03` | `reject` descarta a prova de conteúdo | §2.5 linha 285 e `I-R6`: `content_hash` **mantido** | `ProductionModelPublicationService.php:409-425` limpa `content_hash`; o teste assere isso como correto (`test_reject_returns_revision_to_draft_and_clears_proof`, `:554`) | **CORRIGIR** — a F2 **perde a prova** de que o rascunho devolvido é o conteúdo analisado |
| `D-04` | Envelope `422` e mensagem | §2.8 linha 355: `{ message: "A revisão não está íntegra.", errors: { integrity_blockers: [...] } }` | `IntegrityBlockedException::render()` (`:68-82`) devolve `message`+`errors`+**`data{ready,blockers}`**; mensagem **"A revisão do modelo não está íntegra para avançar."** (`:31`) | **ERRATA para o `data`** (útil à tela) + **CORRIGIR a mensagem** (o contrato congela a mensagem) |
| `D-05` | Campo do diagnóstico | `T-F2-20` (linha 858) exige **`can_publish`**; §2.7 (linhas 322-343) especifica **`ready`** | `PublicationService::integrity()` devolve `ready` + `revision_number` (chave extra) | **ERRATA** — o próprio contrato se contradiz (`C-1`); `ready` está correto e alinhado a `TechnicalSheetReadinessService` |
| `D-06` | Resposta do `publish` | §2.4 linha 272: **`detail()` do modelo** ("nunca o envelope de revisão") | `Controller:275-278` devolve `revisionEnvelope` | **CORRIGIR** — a tela F6 depende do ponteiro do modelo; hoje precisa de segunda chamada |
| `D-07` | Campos aditivos de §2.9 incompletos | `detail()`: `suspended_by`, `archived_by`, `published_revision_number`; `revision()`: `submitted_by`, `published_by`; `revisionEnvelope()`: `integrity` no `submit` | `Presenter::detail()` (`:63-83`) traz `suspended_at`/`archived_at` mas **não** os três campos; `revision()` (`:277-286`) traz `content_hash`+`has_content_hash` e **não** `submitted_by`/`published_by`; `revisionEnvelope()` (`:91-103`) **não** traz `integrity` | **CORRIGIR** — são os campos que a F6 precisa (quem suspendeu/arquivou/publicou) e o contrato os lista nominalmente |
| `D-08` | Catálogo de auditoria | §5.4 linhas 741-747: `production_model.submitted`, `production_model.rejected` | `PublicationService:228` → `production_model.revision_submitted`; `:412` → `production_model.revision_rejected` (os outros 5 batem) | **CORRIGIR** — quem consultar `audit_log` pelos nomes do contrato **não encontra** esses dois atos |
| `D-09` | Diagnóstico em modelo arquivado | `T-F2-18` (linha 856): `GET /{id}` e `GET /{id}/integrity` seguem **`200`** | `PublicationService::integrity()` bloqueia com `409 archived_is_terminal`; o teste assere `409` (`:752-757`) | **CORRIGIR** — leitura em histórico é diagnóstico, não escrita |
| `D-10` | `message` no envelope de sucesso | §2.8 linha 348: sucesso de escrita é `{ "data": … }` — **só** `data` (sem `message`) | As 5 escritas devolvem `{data, message}` (`Controller:226-229`, `:250-253`, `:275-278`, `:298-301`, `:329-332`) | **ERRATA** (recomendado) — a mensagem por transição é útil e a F1 já devolvia `message`; mas a divergência é de contrato e precisa de decisão |
| `D-11` | Arquivo e rótulos de teste | §6.3: `backend/tests/Feature/ProductionModelsPublicationTest.php`, ~1.150 linhas, os 22 `T-F2` | Entregue `ProductionModelsWorkflowTest.php` (1.441 linhas); rótulos `T-F2-01…22` **permutados** (contrato `T-F2-09` = primeiro publish; impl `T-F2-09` = revisão pendente na lista); docblock `:29` afirma cobrir "os 22 testes `T-F2-01`…`T-F2-22`" quando **4 não existem** (§6) | **REGISTRO** + ajuste do docblock — não impede aceite, mas **induz erro de auditoria** (o arquivo previsto no contrato não existe) |
| `D-12` | Dimensão dos artefatos vs estimativa | §6.1: `ContentHasher` ~95 linhas, `IntegrityBlockedException` ~45 | `ContentHasher` **214**, `IntegrityBlockedException` **83**, `PublicationService` **785** | **REGISTRO** — estimativa não é contrato; o excesso vem de docblock e helpers de auditoria, sem segunda responsabilidade no arquivo |

### 7.1 Impacto dos desvios no aceite

- **Bloqueiam aderência ao contrato**: `D-02` (autorização), `D-03` (prova de conteúdo), `D-04` (mensagem congelada), `D-06` (resposta do `publish`), `D-07` (campos que a tela exige), `D-08` (rastro de auditoria), `D-09` (leitura em histórico).
- **Bloqueiam apenas a formalização**: `D-01`, `D-05`, `D-10`, `D-11`, `D-12`.
- **Nenhum desvio é de segurança de dados**: toda consulta passa por `forCompany`; `content_hash` é `prohibited` em todos os requests que aceitam conteúdo (não forjável pelo cliente); nenhuma rota ficou sem `module.permission`.

### 7.2 Contradições internas do contrato encontradas

| ID | Contradição | Leitura recomendada |
|---|---|---|
| `C-1` | §2.7 especifica `ready`; `T-F2-20` exige `can_publish` | vale o **corpo** (§2.7); corrigir o texto do `T-F2-20` |
| `C-2` | §2.2 linha 236 descreve a resposta `201` com `data.model_id`/`data.number`/`data.content_hash` (64 hex), mas a linha 234 diz que o hash **nasce `null`** e o `revisionEnvelope()` herdado devolve `data.model` + `data.revision` | o entregue (`content_hash: null`) está tecnicamente correto; §2.2 descreve um shape que não existe desde a F1 |
| `C-3` | §2.8 exige envelope "**só** `data`", mas §2.2/§2.3/§2.5 descrevem respostas com `message` e a F1 já entrega `message` | `D-10` precisa de decisão única — e ela se aplica à F1 também |


---

## §8. Roteiro de prova por endpoint (evidência existente)

Cada linha indica **a operação**, **o resultado esperado pelo contrato**, **o que o teste assere** e **o critério de aceite** que a linha alimenta. `✔` = existe prova verde; `✖` = sem prova; `~` = prova parcial.

| Endpoint | Operação (ordem do ciclo) | Esperado | Prova (teste) | AC | Situação |
|---|---|---|---|---|---|
| `POST /{id}/revisions` | modelo publicado, sem rascunho, autor com `update` | `201`, `draft` copiado, `content_hash = null`, `is_editable = true` | `test_next_revision_copies_published_content_as_new_draft` | `AC-F2-03` (parte) | `✔` |
| " | segundo `POST` seguido | `409` + `Modelo já tem uma revisão em rascunho.`; **nenhuma** linha nova | `test_next_revision_rejects_when_draft_exists` | `AC-F2-08` (sequencial) | `✔` |
| " | revisão em análise ocupando a vaga | `409` + mensagem de análise pendente | `test_next_revision_rejects_when_review_is_pending` | `AC-F2-08` (sequencial) | `✔` |
| " | modelo nunca publicado | `409` `no_published_revision` | `test_next_revision_requires_published_revision` | `AC-F2-03` | `✔` |
| " | modelo arquivado | `409` `archived_is_terminal` | `test_next_revision_rejects_archived_model` | `AC-F2-04` | `✔` |
| " | modelo/revisão de outra empresa | `404` | `test_editorial_cycle_is_audited_and_company_scoped` (`:970`) | `AC-F2-10` (isolamento) | `✔` |
| " | **hábil `create` ausente** | `403` (§2.10) | — | `AC-F2-01` (autorização) | `✖` + `D-02` |
| `POST …/submit` | rascunho íntegro, autor | `200`, `in_review`, `submitted_by/at`, `content_hash` 64 hex | `test_submit_moves_draft_to_review_with_content_hash` | `AC-F2-02`/`AC-F2-06` | `✔` (`integrity` ausente na resposta: `D-07`) |
| " | rascunho com material inativo/ausente | `422`, `errors.integrity_blockers`, `data.blockers[]` com `code`/`path`/`message`; **nada** gravado, **zero** auditoria | `test_submit_is_blocked_by_integrity_and_writes_nothing` | `AC-F2-02` | `~` (1 bloqueio; sem ordem) |
| " | revisão em análise ou publicada | `409` `revision_not_draft` | `test_submit_rejects_revision_that_is_not_draft` | `AC-F2-02` (estado) | `✔` |
| " | `revisionId` de outro modelo | `404` `Revisão do modelo não encontrada.` | `test_editorial_cycle_is_audited_and_company_scoped` (`:976-980`) | `AC-F2-10` | `✔` |
| `POST …/publish` | revisão em análise, ator ≠ solicitante, hash confere, íntegra | `200`, revisão `published`, anterior `archived`, `count(published) = 1` | `test_publish_promotes_revision_and_archives_previous` | `AC-F2-03` | `✔` (resposta divergente: `D-06`) |
| " | mesmo ator do `submit` | `403` `segregation_required`; revisão continua `in_review` | `test_publish_requires_a_user_other_than_the_submitter` | `AC-F2-01` | `✔` |
| " | conteúdo alterado entre submit e publish | `409` `content_changed`; nada muda | `test_publish_is_blocked_when_content_changed_after_submit` | `AC-F2-06` | `✔` |
| " | revisão já publicada / rascunho | `409` `revision_not_in_review` | `test_publish_rejects_revision_that_is_not_in_review` | `AC-F2-02` (estado) | `✔` |
| " | recurso inativado **depois** do submit | `422` do portão reexecutado; estado íntegro (rollback) | `test_publish_reruns_integrity_and_blocks_inactivated_resource` | `AC-F2-02`/`AC-F2-06` | `✔` |
| " | modelo suspenso | `200`; modelo **continua** `suspended` | `test_publish_keeps_suspended_model_suspended` | `AC-F2-05` | `✔` |
| `POST …/reject` | revisão em análise, outro usuário, `reason` 3…500 | `200`, `draft`, `is_editable`, `draft_guard = 1`, `submitted_*` nulos | `test_reject_returns_revision_to_draft_and_clears_proof` | `AC-F2-07` | `✔` com `D-03` (hash limpo) |
| " | `reason` ausente/curto; mesmo ator | `422 errors.reason`; `403` `segregation_required` | `test_reject_requires_reason_and_segregation` | `AC-F2-07`/`AC-F2-01` | `✔` |
| `PATCH /{id}/status` | `{suspended}` em modelo publicado | `200`, `suspended_at/by`, revisão intacta | `test_status_transitions_guard_suspend_resume_and_archive` | `AC-F2-05` | `✔` |
| " | `{published}` em modelo suspenso | `200`, limpa `suspended_*` | idem | `AC-F2-05` | `✔` |
| " | `{archived}` com `reason` | `200`, `archived_at/by`, motivo em `after_reason`/`after` | idem | `AC-F2-09` | `✔` (`D-01` método, `D-08` nomes) |
| " | `{suspended}` sem publicação; `{published}` sem suspensão | `409` `model_not_published` / `model_not_suspended` | idem | `AC-F2-05` | `✔` |
| `GET /{id}/integrity` | modelo completo, revisão viva | `200`, `ready = true`, `blockers = []`, **zero** escrita/auditoria | `test_integrity_diagnostic_resolves_live_revision` | `AC-F2-02` | `~` (`ready` × `can_publish`, `D-05`) |
| " | modelo incompleto | `200`, mesmos bloqueios do `submit`, mesma ordem | `test_integrity_diagnostic_matches_submit_blockers` | `AC-F2-02` | `✔` |
| " | modelo arquivado | `200` (§2.7/`T-F2-18`) | teste assere **`409`** (`:752-757`) | `AC-F2-04` | `✖` + `D-09` |
| `GET /{id}` (regressão) | modelo arquivado | `200`, conteúdo preservado | `test_archived_model_rejects_every_write_and_stays_readable` | `AC-F2-04` | `✔` |


---

## §9. Contenção da fase — o que **não** mudou

| Verificação | Resultado |
|---|---|
| Migrations novas | **nenhuma** — `git status --porcelain backend/database` sem entrada da F2; o módulo usa colunas existentes (`F2-E-04`) |
| Seeder / slug de permissão | **nenhum** — catálogo de slugs inalterado; as 6 rotas usam `productive.technical_sheets` |
| Model / tabela / presenter novos | **nenhum** — o presenter herdado recebeu só campos aditivos |
| Dependência (`composer.json` / `package.json`) | **intocados** |
| `frontend/` | **nenhum** arquivo tocado pela F2 (o diff em `frontend/` no working tree é herdado de fases anteriores) |
| Arquivos "intocados, byte a byte" (§6.2) | `PromotionService`, `writeContent()`, `assertTargetsOwned()`, `ownedIds()`, os 4 requests da F1; `replaceRevisionContent()` recebeu **só** a guarda de `archived` |
| `ProductionModelsModuleTest` | **23/304** antes e depois — nenhuma edição no arquivo |
| Telas consumindo as rotas novas | **nenhuma** — F3/F6 não iniciadas |
| Dados de produção/homologação | **intocados** — nenhuma escrita em banco nesta rodada |

### 9.1 Diff conceitual por arquivo herdado

| Arquivo | O que a F2 acrescentou | Risco de regressão |
|---|---|---|
| `Routes/api.php` | 6 rotas no prefixo herdado, mesmo bloco de middleware | baixo — rotas literais antes de `/{id}` |
| `Controller` | 6 métodos novos, zero mudança nos 8 herdados | baixo |
| `Service` | 4 guardas de `archived` (3 escritas + `delete` com split `published` × `in_review`) | **médio** — `delete()` mudou de mensagem para modelo em análise; coberto pelo teste do arquivado e pelos 23 testes da F1 |
| `Models` | `STATUS_IN_REVIEW` + `isInReview()`/`isSuspended()`/`isArchived()` | baixo |
| `Presenter` | campos aditivos + envelope | baixo — nada renomeado |

---

## §10. Pendências

| ID | Pendência | Bloqueia | Dono sugerido |
|---|---|---|---|
| `HOM01-P01` | Decidir `D-01`…`D-12`: **errata** (`D-01`, `D-04` parcial, `D-05`, `D-10`, `D-11`, `D-12`) × **correção** (`D-02`, `D-03`, `D-04` mensagem, `D-06`, `D-07`, `D-08`, `D-09`) | **sim** — aceite pleno | Gerente + Engenharia |
| `HOM01-P02` | Executar os **8 `NC-F2`** com reversão provada (`shasum` + `diff` vazio) e log da falha coletado **antes** de restaurar | **sim** — `AC-F2-01`, `02`, `04`, `06`, `08` | Engenharia |
| `HOM01-P03` | Criar `T-F2-09`, `T-F2-19`, `T-F2-21`, `T-F2-22`; completar `T-F2-03`, `T-F2-07`, `T-F2-18`, `T-F2-20`; acrescentar `403` de habilidade nas 6 rotas e `PUT`/`DELETE` em arquivado | **sim** — `AC-F2-08` | Engenharia |
| `HOM01-P04` | Selar as suítes pelo runner oficial (`infrastructure/tests/run-suites.sh suites`) com JUnit desta execução, substituindo os logs de `/private/tmp` | **sim** — rastreabilidade oficial | Engenharia |
| `HOM01-P05` | Explicar as **+30 asserções** de delta não atribuídas (§3.4) | não (informativo) | Engenharia |
| `HOM01-P06` | Errata das contradições `C-1`, `C-2`, `C-3` no contrato | sim (junto de `P01`) | Gerente |
| `HOM01-P07` | Separar o commit da F2 do working tree herdado (368 entradas em `git status`) antes de qualquer `push`; mensagem sugerida: `feat(production-models): ciclo editorial de revisão com hash, segregação e arquivamento (GRAF-FT-MODELO-F2)` | não (processo) | Engenharia |
| `HOM01-P08` | Se `D-03` for decidido pela manutenção do hash no `reject`, reescrever `test_reject_returns_revision_to_draft_and_clears_proof` (hoje ele **trava** o comportamento divergente) | sim (`D-03`) | Engenharia |


---

## §11. Declarações

1. **Nada foi executado nesta rodada.** Nenhum teste, build, migration ou comando de escrita em banco. Toda cifra deste documento vem de log já existente (§3.1) ou de leitura de arquivo.
2. **Nada foi alterado em código de produto, teste, contrato, migration, seeder, dependência ou `frontend/`.** O único efeito é documental (Anexo A).
3. **Nenhum `commit`, `push` ou `deploy`.** O working tree segue com as alterações da F2 não commitadas (HEAD `d9b03b1`, branch `main`; **368** entradas em `git status` no momento da coleta — `evidence/…/00-git-contexto.txt`; **369** agora, com este documento e o diretório de evidência, que são os únicos artefatos novos desta rodada).
4. **F3 não foi iniciada.** Nenhuma tela consome os 6 endpoints.
5. **O veredito é técnico, não de liberação de operação.** Ele diz que a F2 **funciona e está provada** no caminho HTTP, com **12 desvios contratuais** e **4 casos de prova ausentes**; liberar (ou não) é decisão do Gerente.
6. **Nenhuma evidência foi fabricada.** Onde não havia prova, o documento marca `✖`/`~` e abre pendência — inclusive contra o próprio contrato (`C-1`…`C-3`) e contra o docblock do teste (`D-11`).

---

## Anexo A — Índice de evidências

Diretório: `docs/reports/evidence/GRAF-FT-MODELO-F2-HOM-01/`

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `00-git-contexto.txt` | HEAD `d9b03b15a7041e91d41e094c377058c401588728`, branch `main`, 368 entradas em `git status`, lista dos 12 arquivos da F2 | coleta em 25/11/2026 |
| `f2-run4.txt` | `OK (22 tests, 395 assertions)` — `ProductionModelsWorkflowTest` | `/private/tmp/f2-run4.log` |
| `f2-mod.txt` | `OK (23 tests, 304 assertions)` — `ProductionModelsModuleTest` | `/private/tmp/f2-mod.log` |
| `f2-feature.txt` | `OK (533 tests, 9468 assertions)` — suíte `feature` | `/private/tmp/f2-feature.log` |
| `f2-full.txt` | `OK (569 tests, 9947 assertions)` — suíte completa | `/private/tmp/f2-full.log` |
| `f2test.sh` | harness do container isolado usado nas execuções | `/private/tmp/f2test.sh` |
| `historico/f2-run1-falhas-iniciais.txt` | falhas da primeira execução (construção): `22/49`, **21 failures** | `/private/tmp` |
| `historico/f2-run2-falhas.txt` | `22/384`, 1 error, 1 failure | `/private/tmp` |
| `historico/f2-run3-falhas.txt` | `22/388`, 1 failure | `/private/tmp` |

Os três arquivos de `historico/` são **registro de iteração**, não controle negativo (§3.2).

## Anexo B — Como reproduzir (`HOM01-P02`/`P03`/`P04`)

```bash
# 1) prova do módulo (esperado: 22/22 no arquivo novo, 23/23 no herdado)
#    mesmo harness de /private/tmp/f2test.sh (evidence/…/f2test.sh)
docker run --rm --network gpros_grafica_tests_network \
  --env-file "$HOME/.config/gpros-grafica-tests/runner.env" -e APP_ENV=testing \
  -v "$PWD/backend":/var/www/html \
  -v "$PWD/frontend":/var/www/frontend:ro \
  -v "$PWD/infrastructure/tests/checks":/var/www/checks:ro \
  -v "$HOME/.config/gpros-grafica-tests/credentials":/run/gpros-creds \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit --filter ProductionModelsWorkflowTest --colors=never

# 2) suíte oficial selada (HOM01-P04)
infrastructure/tests/run-suites.sh suites
```

**Protocolo de controle negativo (obrigatório para `NC-F2-01`…`NC-F2-08`):** registrar `shasum -a 256` do arquivo alvo → aplicar a mutação → rodar a seleção **capturando o log da falha** → restaurar → provar `shasum` idêntico e `diff` vazio → rodar de novo e obter verde. Sem o log da falha **antes** da restauração, o NC é inválido (defeito já registrado como `D-2` na entrega F3 do `GRAF-COM-B1`).

---

## Anexo C — Histórico do documento

| Revisão | Data | Autor | Mudança |
|---|---|---|---|
| `R0` | 25/11/2026 | Engenharia (homologação técnica) | emissão inicial: inventário, 10 `AC`, 8 `NC`, matriz `T-F2`, 12 desvios, veredito **APTO COM RESSALVAS**. Conferência pós-escrita: contagens de linha dos 13 arquivos, mtimes, linhas de rota/guarda citadas (`Routes/api.php`, `ProductionModelService.php`), presença dos 9 arquivos de evidência e `grep` de `lockForUpdate`/`prohibited`/`assertJsonMissingPath` revalidados contra o código/logs |

**Fim do documento.**

