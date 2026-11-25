# GRAF-FT-MODELO-F2-FIX-01-EXEC — Execução do FIX-01 da F2 (alinhamento da prova ao contrato corrigido)

**Produto:** GPROS Gráfica · **Módulo:** Modelos Produtivos (F2 — publicação, suspensão e arquivamento)
**SPECs de referência:** `docs/reports/GRAF-FT-MODELO-F2-CONTRATO-01.md` (contrato congelado, §2, §3, §4, §5, §7) e `docs/reports/GRAF-FT-MODELO-F2-HOM-01-EXEC.md` (homologação que abriu `D-01`…`D-12` e `C-1`…`C-3`)
**Rodada:** `GRAF-FT-MODELO-F2-FIX-01` — **fase de teste**
**Data:** 25/11/2026
**Veredito:** **CONCLUÍDO (FIX-01)** — a prova da F2 adere ao contrato corrigido: **30 casos / 659 asserções** verdes no caminho HTTP real, **12 controles negativos executados** (11 falsificam; 1 não falsifica e por isso é registrado como pendência), **1 lacuna de prova fechada** durante a rodada e **1 pendência de falsificação** (`FIX01-P01`). Nenhum arquivo de produção foi alterado nesta rodada.

---

## §0. Controle do documento

### 0.1 Objetivo

A homologação da F2 (`HOM-01`) fechou com **22 casos / 395 asserções** verdes e **12 desvios contratuais** (`D-01`…`D-12`), **3 contradições internas** do contrato (`C-1`…`C-3`), **nenhum** dos 8 `NC-F2` executado e **4 casos** da matriz `T-F2` sem prova (`T-F2-09`, `T-F2-19`, `T-F2-21`, `T-F2-22`). A rodada `FIX-01` corrigiu o código para o contrato; **esta execução** fecha a outra metade: alinhar `ProductionModelsWorkflowTest.php` ao contrato corrigido, provar cada correção pelo caminho de produto e demonstrar que os testes **não são tautológicos**.

### 0.2 Escopo e contenção

| Dimensão | Nesta rodada |
|---|---|
| Arquivo alterado | **somente** `backend/tests/Feature/ProductionModelsWorkflowTest.php` (+2 asserções em `T-F2-22`, §6 `F-02`) e este relatório |
| Código de produção | **não tocado** (nenhuma correção nova; as mutações dos `NC` foram revertidas e provadas por `shasum -a 256` + `diff` vazio) |
| Migration / seeder | nenhuma |
| `frontend/` | não tocado |
| Dependências | nenhuma |
| Commit / push / deploy | **nenhum** |
| Banco `dev` | não consultado nesta rodada (os testes rodam no banco oficial de testes) |
| F3 (telas) | **não iniciado** |

### 0.3 Veredito por item

| Item | Resultado |
|---|---|
| Alinhamento dos 22 `T-F2` ao contrato §7.2 | **OK** — 22/22 implementados; 3 com nome de função diferente do texto do contrato (§3.2), por mapeamento documentado |
| Casos complementares (`C-F2-1`…`C-F2-8`) | **OK** — 8/8, cobrindo §2.10 (matriz de habilidades), §3.2 (vagas), §2.9 (campos aditivos), §4.2 (ordem dos bloqueios) e §5.4 (auditoria) |
| Prova direcionada | **OK (30 testes, 659 asserções)** |
| Regressão F1 | **OK (23 testes, 304 asserções)** |
| Suíte oficial | **OK** (`unit` 36/479, `feature` 541/9.732, `full` 577/10.211; `steps_failed=0 suite_exit=0`) — §5.3 |
| Controles negativos | **12 execuções**; **11 falsificam** o teste pretendido; **1 não falsifica** (`NC-F2-01` do contrato — tranca do modelo) → `FIX01-P01` |
| Restauração do código de produção | **OK** — `shasum` idêntico antes/depois nos 3 arquivos de serviço/hasher + `Routes/api.php` (arquivo próprio), `diff` vazio e verde reexecutado em cada controle |
| `php -l` | **OK** — 6 arquivos, `No syntax errors detected` (§5.4) |

---

## §1. Ponto de partida (medido, não estimado)

| Medida | Homologação (`HOM-01`) | Esta rodada |
|---|---|---|
| `ProductionModelsWorkflowTest` | **22 / 395** | **30 / 659** |
| `ProductionModelsModuleTest` (F1) | 23 / 304 | **23 / 304** (intacto) |
| Suíte `feature` | 533 / 9.468 | **541 / 9.732** |
| Suíte `full` | 569 / 9.947 | **577 / 10.211** |

O delta de **+8 casos** corresponde a `T-F2-18` (`test_modelo_arquivado_bloqueia_todas_as_escritas`, que substitui a prova parcial de 5 de 8 escritas), `T-F2-16`, `T-F2-17`, `T-F2-19`, `T-F2-21`, `T-F2-22` e `C-F2-7`/`C-F2-8`; `C-F2-4` reutiliza `test_status_transitions_guard_suspend_resume_and_archive`, que na homologação carregava o rótulo `T-F2-18`. O delta de asserções (**+264**) vem dos casos novos e das asserções acrescentadas aos casos existentes (mensagens congeladas, ausência de `code`/`errors`, estado persistido e nenhuma escrita).

---

## §2. O que o contrato corrigido exige, onde está hoje e qual caso trava

Todas as linhas abaixo foram **verificadas no código desta árvore** (não deduzidas do relatório anterior).

| ID | Correção | Estado verificado | Caso que trava |
|---|---|---|---|
| `D-01` | Método do `/status` | `Route::patch('/{id}/status')` (`Routes/api.php`), mantido por **errata**: o corpo de §2.6 e a tela chamam a transição parcial | `C-F2-4` |
| `D-02` | `/revisions` exige `create` (§2.10 linha 399) | `module.permission:productive.technical_sheets,create` na rota de abertura de revisão | `C-F2-7` |
| `D-03` | `reject` **preserva** `content_hash` (§2.5, `I-R6`) | hash não é limpo na devolução; o teste assere igualdade antes/depois | `T-F2-22` |
| `D-04` | `422` com mensagem congelada (§2.8) | `IntegrityBlockedException::MESSAGE = 'A revisão não está íntegra.'` | `T-F2-07`, `T-F2-13` |
| `D-05` | Campo do diagnóstico é `ready` (§2.7; `C-1`) | `'ready' => $blockers === []` (`ProductionModelPublicationService:578`), `'ready' => false` na exceção (`IntegrityBlockedException:89`), `'ready' => true` no controller (`ProductionModelController:259`) | `T-F2-20` |
| `D-06` | `publish` responde o `detail()` do **modelo** | o teste assere `data.published_revision_id`/`data.status` do modelo, não o envelope de revisão | `T-F2-08`, `T-F2-09` |
| `D-07` | Campos aditivos de §2.9 | `published_revision_number`, `suspended_by`, `archived_by` (`detail()`), `submitted_by`, `published_by` (`revision()`), `has_pending_review` (`summary()`) | `C-F2-2`, `T-F2-16`, `T-F2-17`, `C-F2-6` |
| `D-08` | Ações de auditoria de §5.4 | `ProductionModelPublicationService`: `.submitted` (228), `.published` (337), `.rejected` (417), `.suspended` (485), `.resumed` (497), `.archived` (505) — as 6 de §5.4 — mais `.revision_created` (152) na abertura | `C-F2-6` |
| `D-09` | `GET /integrity` de modelo arquivado é **`200`** | leitura não é bloqueada pelo guard de escrita | `T-F2-18` |
| `D-10` | Envelope de sucesso | mantém `message` (errata de `C-3`); o teste lê `data` e **não** exige a chave `code` | todos os casos de escrita |
| `D-11` | Rótulos e docblock do arquivo | cabeçalho documenta a rodada `FIX-01` e a correspondência `T-F2` × `C-F2` (linhas 41–52) | §3 deste relatório |
| `D-12` | Dimensão dos artefatos | `PublicationService` **792** linhas, `ContentHasher` **214**, `IntegrityBlockedException` **94** — registro, sem impacto contratual | — |

**Contradições `C-1`…`C-3`:** `C-1` resolvida pelo **corpo** de §2.7 (`ready`; o `can_publish` do texto de `T-F2-20` é errata); `C-2` resolvida pelo envelope herdado (`data.model` + `data.revision`, `content_hash: null` no nascimento); `C-3` resolvida pela manutenção de `message` no envelope (a F1 já o entregava). As três decisões estão declaradas no cabeçalho do arquivo de teste (linhas 41–52), para que o próximo leitor não reabra a dúvida.

---

## §3. Matriz de prova (30 casos, caminho HTTP real)

### 3.1 `T-F2` — os 22 do contrato §7.2

| ID | Caso | Linha | O que trava |
|---|---|---|---|
| `T-F2-01` | `test_nova_revisao_clona_conteudo_da_publicada` | 72 | abertura clona o conteúdo das 5 tabelas, `revision_number = publicado + 1`, hash nasce `null` |
| `T-F2-02` | `test_segundo_rascunho_responde_409_e_nao_500` | 184 | colisão de vaga → `409 draft_revision_exists` com a mensagem congelada, sem `code` |
| `T-F2-03` | `test_nova_revisao_exige_revisao_publicada` | 133 | modelo sem publicada → `409`, nada criado |
| `T-F2-04` | `test_nova_revisao_em_modelo_arquivado_responde_409` | 241 | arquivado é terminal também para a abertura de revisão |
| `T-F2-05` | `test_submit_move_para_in_review_e_grava_hash` | 270 | `in_review`, `submitted_by/at`, hash de 64 hex, auditoria `production_model.submitted` |
| `T-F2-06` | `test_submit_exige_rascunho` | 389 | já em análise → `409 revision_in_review` |
| `T-F2-07` | `test_submit_bloqueado_por_integridade_lista_os_codigos` | 326 | `422` com `errors.integrity_blockers` na **ordem de §4.2** e nenhuma escrita |
| `T-F2-08` | `test_publish_arquiva_anterior_e_atualiza_modelo` | 476 | anterior `archived`, modelo aponta para a nova, `count(published) = 1`, resposta é o `detail()` do modelo |
| `T-F2-09` | `test_primeiro_publish_nao_arquiva_ninguem` | 545 | primeira publicação não tem anterior a arquivar |
| `T-F2-10` | `test_publish_do_proprio_autor_responde_403` | 618 | segregação (§5.6) com `SEGREGATION_MESSAGE`, sem escrita |
| `T-F2-11` | `test_publish_exige_in_review` | 646 | rascunho e publicada → `409 not_in_review` |
| `T-F2-12` | `test_publish_detecta_conteudo_alterado` | 585 | `409 content_changed` quando o conteúdo muda depois do envio (`I-R5`) |
| `T-F2-13` | `test_publish_bloqueado_por_integridade_nao_escreve` | 671 | `422` + nenhuma escrita (o modelo mantém a revisão anterior) |
| `T-F2-14` | `test_reject_devolve_para_rascunho` | 751 | `draft`, `draft_guard = 1`, `submitted_*` nulos, **hash preservado** (`I-R6`) |
| `T-F2-15` | `test_reject_exige_motivo_e_audita` | 806 | `422` de motivo, `403` de segregação, auditoria `production_model.rejected` |
| `T-F2-16` | `test_suspender_modelo_publicado` | 967 | `/status {suspended}`: estado, `suspended_at/by`, motivo, revisão publicada intacta |
| `T-F2-17` | `test_retomar_modelo_suspenso` | 1050 | `/status {published}`: limpa `suspended_*`, `production_model.resumed` |
| `T-F2-18` | `test_modelo_arquivado_bloqueia_todas_as_escritas` | 1123 | `/revisions`, `/submit`, `/publish`, `/reject`, `PUT` do cadastro, `PUT` do conteúdo, `DELETE` e `/status` → `409` com a mensagem de cada porta; `GET` e `/integrity` seguem `200` |
| `T-F2-19` | `test_publish_e_abertura_de_revisao_nao_geram_deadlock` | 1230 | serialização ordenada pelo `lockModel`: nas **duas** ordens uma operação vence e a outra recebe `409` de estado — nunca `500` nem revisão duplicada (§5.7) |
| `T-F2-20` | `test_integridade_e_leitura_pura` | 1297 | revisão viva, `ready`, `blockers`, nenhuma escrita e **nenhuma** linha de auditoria |
| `T-F2-21` | `test_segunda_chamada_dos_comandos_nao_reescreve_estado` | 1360 | as **6** repetições de §5.6: `/revisions`, `/submit`, `/publish`, `/reject`, `/status` (3 variantes) e `/integrity` idempotente — todas com `409`/resposta idêntica e estado preservado |
| `T-F2-22` | `test_hash_e_estavel_e_sensivel_a_alteracao_de_conteudo` | 1454 | mesmo conteúdo ⇒ mesmo hash (inclusive **entre revisões diferentes**); 1 decimal a mais ⇒ hash novo; o hash do `publish` confere com o do `submit` |

### 3.2 Divergências de nome (registradas, sem renomear)

O contrato §7.2 nomeia três casos de forma diferente do entregue. Renomear não alteraria a prova e quebraria as referências de auditoria publicadas no `HOM-01`; a correspondência fica documentada, e o rótulo `T-F2-xx` no docblock de cada método é a chave de leitura.

| Contrato §7.2 (literal) | Entregue | Observação |
|---|---|---|
| `test_publish_e_nova_revisao_nao_geram_deadlock` | `test_publish_e_abertura_de_revisao_nao_geram_deadlock` | mesmo objeto (concorrência na vaga), ver `F-03` |
| `test_segunda_chamada_de_cada_endpoint_responde_409` | `test_segunda_chamada_dos_comandos_nao_reescreve_estado` | o entregue assere o **estado** além do status |
| `test_hash_e_estavel_e_sensivel` | `test_hash_e_estavel_e_sensivel_a_alteracao_de_conteudo` | nome mais específico |

### 3.3 Desvios entre a **prescrição de teste** do contrato e o entregue

| `T-` | Prescrição de §7.2 | Entregue | Situação |
|---|---|---|---|
| `T-F2-18` | 7 escritas (`PUT /{id}`, `PUT /{rev}`, `DELETE /{id}`, `/revisions`, `/submit`, `/publish`, `/status`) | **8** escritas (as 7 + `/reject`) | **excede** o contrato |
| `T-F2-19` | duas conexões reais (`DB::connection()`), entrelaçamento `publish` × `createNextRevision` | serialização **ordenada** nas duas ordens, com `409` no perdedor — sem segunda conexão | **abaixo** do prescrito → `FIX01-P03` |
| `T-F2-20` | `can_publish: true` | `ready` (§2.7 vale; `C-1`) | **errata de texto** |
| `T-F2-21` | as 6 repetições de §5.6 | as 6 (5 comandos + `GET /integrity` idempotente) | **cumpre** |

### 3.4 `C-F2` — casos complementares (8)

| ID | Caso | Linha | Cláusula | Por que é complementar (e não `T-F2`) |
|---|---|---|---|---|
| `C-F2-1` | `test_next_revision_rejects_when_review_is_pending` | 216 | §3.2 | vaga ocupada **em análise** (o `T-F2-02` cobre só rascunho) |
| `C-F2-2` | `test_pending_review_is_reported_in_listing_and_detail` | 419 | §2.1/§2.9 | `has_pending_review` na listagem **e** no detalhe |
| `C-F2-3` | `test_publish_keeps_suspended_model_suspended` | 711 | §2.4 | publicar não retoma modelo suspenso |
| `C-F2-4` | `test_status_transitions_guard_suspend_resume_and_archive` | 870 | §2.6/§3.3 | vocabulário fechado de `/status` e transições ilegais (`D-01`) |
| `C-F2-5` | `test_integrity_diagnostic_matches_submit_blockers` | 1552 | §2.7/§4.2 | diagnóstico == bloqueios do `submit`, mesma ordem e mesmo `path` |
| `C-F2-6` | `test_editorial_cycle_is_audited_and_company_scoped` | 1603 | §5.4 | as 6 ações do catálogo, na ordem, com autor e escopo de empresa |
| `C-F2-7` | `test_rotas_exigem_a_habilidade_do_contrato` | 1708 | §2.10 | matriz rota × habilidade (`view`/`create`/`update`/`delete`), inclusive `D-02` |
| `C-F2-8` | `test_segregacao_nao_isenta_superadmin` | 1822 | §5.2 item 3 | segregação é regra de **pessoa**, sem exceção de papel |

**Total:** 22 `T-F2` + 8 `C-F2` = **30 casos**, nenhuma duplicação de rótulo (`grep -c "public function test_"` → 30; 30 rótulos únicos nos docblocks).

---

## §4. Controles negativos — a prova não é tautológica

### 4.1 Protocolo

Cada controle segue o **mesmo** roteiro, executado por script (`/tmp/nc-f2.sh`, `/tmp/nc-f2-09.sh`, `/tmp/nc-f2-c.sh` + o aplicador `/tmp/ncf2.py`; o texto integral dos quatro foi copiado para `docs/reports/evidence/GRAF-FT-MODELO-F2-FIX-01/protocolo-nc-f2.txt`, porque `/tmp` não é versionado):

1. `shasum -a 256` dos 3 arquivos de produção (**antes**);
2. aplicação de **uma** mutação ancorada em texto exato (se a âncora não casar, o script aborta com `MUTACAO_FALHOU` — nunca muta "parecido");
3. `php -l` no arquivo mutado;
4. execução de `ProductionModelsWorkflowTest` → log `nc-f2-XX-mutado.log`;
5. restauração por cópia do original;
6. `shasum -a 256` (**depois**) + `diff` do arquivo contra o original;
7. reexecução → log `nc-f2-XX-revertido.log` (**tem de voltar verde**).

Um controle **vale** quando: o mutante falha em ≥ 1 teste **nomeado** (aquele que deveria travá-lo) e a reversão volta a `OK (30 tests, 659 assertions)` com SHA-256 idêntico e `diff` vazio.

### 4.2 Resultados (12 execuções)

A coluna **Contrato §7.3** diz qual controle o documento pede; **Mutação executada** é o que o script realmente aplicou. Quatro execuções são **extras** (não estão em §7.3) e existem para cobrir as vagas de trabalho, o hash do corpo HTTP e a matriz de habilidades.

| Execução | Log | Contrato §7.3 | Mutação executada | Falhas | Testes que quebraram |
|---|---|---|---|---|---|
| `E-01` | `nc-f2-c1-mutado.log` | `NC-F2-01` | remover o `lockForUpdate()` do `publish()` (**literal do contrato**) | **0 — não falsifica** | — → `F-01`, `FIX01-P01` |
| `E-02` | `nc-f2-01-mutado.log` | — (extra) | colisão de vaga traduzida em `500` **e** pré-checagem de rascunho desligada | 3 | `T-F2-02`, `T-F2-19`, `T-F2-21` |
| `E-03` | `nc-f2-02-mutado.log` | `NC-F2-02` | chamada ao portão de integridade removida do `publish` | 1 | `T-F2-13` |
| `E-04` | `nc-f2-03-mutado.log` | `NC-F2-03` | `submitted_by` nunca compara igual (segregação inerte) | 2 | `T-F2-10`, `C-F2-8` |
| `E-05` | `nc-f2-04-mutado.log` | `NC-F2-04` | `matches()` sempre verdadeiro (revalidação de hash inerte) | 2 | `T-F2-12`, `T-F2-22` |
| `E-06` | `nc-f2-05-mutado.log` | `NC-F2-05` | `superadmin` isento da segregação | 1 | `C-F2-8` (e **não** `T-F2-10` → `F-05`) |
| `E-07` | `nc-f2-06-mutado.log` | `NC-F2-06` | guarda `archived_is_terminal` removida | 4 | `T-F2-04`, `C-F2-4`, `T-F2-18`, `T-F2-21` |
| `E-08` | `nc-f2-c7-mutado.log` | `NC-F2-07` | `reject` não devolve `draft_guard = 1` | 1 | `T-F2-14` |
| `E-09` | `nc-f2-c8-mutado.log` | `NC-F2-08` | `id` da revisão na canonicalização do hash | 1 | `T-F2-22` — **só depois** das 2 asserções novas (`F-02`) |
| `E-10` | `nc-f2-07-mutado.log` | — (extra) | `revision_number` sem `+ 1` | 24 | cascata em todos os fluxos que abrem revisão |
| `E-11` | `nc-f2-08-mutado.log` | — (extra) | hash calculado do corpo HTTP em vez do conteúdo persistido | 30 | todos |
| `E-12` | `nc-f2-09-mutado.log` | — (extra) | as 15 rotas do módulo achatadas em `view` (§2.10) | 1 | `C-F2-7` |

**Restauração:** nas 12 execuções o `shasum -a 256` pós-reversão é idêntico ao anterior — `5d2f464…6641` (`ProductionModelPublicationService`), `6274f26…1fa8` (`ProductionModelService`), `0e0185a…7cc6` (`ProductionModelContentHasher`), `d6593ad…e05d` (`Routes/api.php`) — o `diff` sai vazio e o teste volta a `OK (30 tests, 659 assertions)`. O `diff` entre `nc-f2-sha-antes.txt` e `nc-f2-sha-depois.txt` acusa **apenas** a linha de cabeçalho do primeiro arquivo; os 4 SHA-256 são iguais.

### 4.3 Leitura dos controles

- **7 dos 8 controles do contrato falsificam** o teste que deveriam falsificar. O oitavo (`E-01`) **não falsifica** e é o achado mais importante da rodada (`F-01`).
- **`E-11` quebra os 30 casos** porque um hash derivado do corpo HTTP deixa de casar com o hash do conteúdo persistido em qualquer caminho — é a prova de que a integridade de conteúdo está exercitada, não decorada.
- **`E-09` só falsifica por causa desta rodada:** sem as duas asserções acrescentadas em `T-F2-22` (hash do rascunho == hash da revisão publicada, linhas 1497–1506), incluir `id` na canonicalização **passava verde** (`F-02`).
- **`E-06` falsifica, mas não no teste que o contrato previa:** `NC-F2-05` deveria quebrar `T-F2-10`; quebra `C-F2-8`. Motivo: `T-F2-10` usa dois usuários comuns, então isentar `superadmin` não altera o resultado dele. O controle continua válido (a regra é provada por `C-F2-8`), mas a expectativa do contrato precisa de errata (`F-05`).

---

## §5. Resultados medidos

Todas as linhas abaixo saem de log gravado em `docs/reports/evidence/GRAF-FT-MODELO-F2-FIX-01/`. Nenhum número é estimado.

### 5.1 Artefato direcionado (estado final)

| Comando | Resultado | Log |
|---|---|---|
| `phpunit tests/Feature/ProductionModelsWorkflowTest.php` | **`OK (30 tests, 659 assertions)`**, exit `0` | `f2fix-direcionado.log` |

### 5.2 Regressão do F1 (herdado intacto)

| Comando | Resultado | Log |
|---|---|---|
| `phpunit tests/Feature/ProductionModelsModuleTest.php` | **`OK (23 tests, 304 assertions)`**, exit `0` | `f2fix-f1.log` |

O `23/304` é exatamente o número herdado registrado no `HOM-01` §68 — a rodada não tocou no módulo de cadastro.

### 5.3 Suíte oficial (`infrastructure/tests/run-suites.sh suites`)

| Suíte | Resultado | Duração |
|---|---|---|
| `unit` | `EXIT=0` — **36 testes / 479 asserções** | 5 s |
| `feature` | `EXIT=0` — **541 testes / 9.732 asserções** | 91 s |
| `full` | `EXIT=0` — **577 testes / 10.211 asserções** | 44 s |

`steps_failed=0`, `suite_exit=0`, `suites_ran=1` (log `suite-oficial-suites.log`). A execução foi feita com a árvore **sem mutação pendente** — o protocolo garante que cada restauração precede a rodada seguinte, e o teste direcionado do §5.1 rodou depois da cadeia completa.

### 5.4 Lint

`php -l` em **6 arquivos** — artefato de teste + os 5 que sofreram mutação (`ProductionModelPublicationService`, `ProductionModelService`, `ProductionModelContentHasher`, `IntegrityBlockedException`, `Routes/api.php`): **`No syntax errors detected`** nos seis, exit `0` (`f2fix-lint.txt`).

### 5.5 Delta contra o `HOM-01`

| Métrica | `HOM-01` | `FIX-01` | Delta |
|---|---|---|---|
| `ProductionModelsWorkflowTest` | 22 / 395 | **30 / 659** | **+8 / +264** |
| suíte `feature` | 533 / 9.468 | **541 / 9.732** | **+8 / +264** |
| suíte `full` | 569 / 9.947 | **577 / 10.211** | **+8 / +264** |

O delta é **idêntico nas três linhas**, o que fecha o resíduo de `+30` asserções que o `HOM-01` §185 não conseguia atribuir: agora toda asserção nova tem dono (8 casos `C-F2` + as 2 asserções de `T-F2-22`), sem sobra.

### 5.6 Estado do repositório

| Item | Situação |
|---|---|
| `backend/tests/Feature/ProductionModelsWorkflowTest.php` | **`??` (novo, não versionado)**, 2.357 linhas, 30 métodos `test_` |
| Código de produção do módulo | `M` em 6 arquivos + `??` em `Exceptions/`, `Requests/`, `Support/`, `ProductionModelPublicationService` — **herdado da F2 e não commitado**; a rodada **não** acrescentou alteração (SHA-256 idênticos antes/depois das 12 execuções, §4.2) |
| Migrations / `frontend/` / dependências | **intocados** |
| Commit / push / deploy | **não executados** |

---

## §6. Achados

`F-01` e `F-02` são **defeitos da prova**, não do produto. Nenhum dos dois autoriza mudar código de produção nesta rodada.

### `F-01` — o `NC-F2-01` do contrato não falsifica nada

O contrato §7.3 pede “remover `lockForUpdate` do `publish()`” esperando que `T-F2-19` quebre com `500`/deadlock. Executado ao pé da letra (`E-01`), o resultado é **`OK (30 tests, 659 assertions)`** — nenhum caso falha. Conclusão: **nenhum dos 30 casos observa a presença da tranca**; o que `T-F2-19` e `T-F2-21` observam é o **resultado** da serialização (`409` no perdedor, nenhuma revisão duplicada), e esse resultado é o mesmo com e sem `lockForUpdate` quando as duas operações rodam em sequência dentro da transação de teste.

Isso não é regressão desta rodada e não invalida `T-F2-19` (que continua provando o contrato de estado e a ausência de `500`); o que fica **sem prova** é a **necessidade** da tranca. Duas saídas, ambas fora do escopo de teste: (a) aceitar a prova por resultado e reescrever o `NC-F2-01` do contrato como “colisão de vaga → `500`” — que é o `E-02`, e esse falsifica 3 casos; ou (b) construir o caso com duas conexões reais (`FIX01-P03`) para que remover a tranca faça o perdedor explodir. Registrado como **`FIX01-P01`**.

### `F-02` — `T-F2-22` não guardava a identidade do hash entre revisões (fechado nesta rodada)

Primeira execução dos controles de contrato (`nc-f2-c-rodada1-657.txt`, arquivo com **657** asserções): `NC-F2-c8` — incluir o `id` da revisão na canonicalização do hash — devolvia **`OK (30 tests, 657 assertions)`**, isto é, **passava verde**. O caso de hash provava “mesmo conteúdo ⇒ mesmo hash” apenas **dentro da mesma revisão**; nada exigia que o rascunho clonado e a revisão publicada (conteúdo igual, `id` diferente) tivessem hash igual — exatamente o que `NC-F2-08` precisa quebrar.

Correção aplicada **no artefato de teste**, sem tocar produção: duas asserções novas em `T-F2-22` (linhas 1497–1506) — o hash do rascunho clonado tem de ser **igual** ao da revisão publicada — mais o comentário que amarra a asserção ao `NC-F2-08`. Reexecução (`nc-f2-c-rodada2-659.txt`): `NC-F2-c8` passa a **`Tests: 30, Assertions: 649, Failures: 1`** em `test_hash_e_estavel_e_sensivel_a_alteracao_de_conteudo`, e a reversão volta a `OK (30 tests, 659 assertions)`. O total do arquivo sobe de **657 → 659** (+2 asserções), coerente com o §5.5.

### `F-03` — `T-F2-19` não usa duas conexões, como o §7.2 prescreve

O contrato pede `DB::connection()` duplicada para entrelaçar `publish` × `createNextRevision`. O entregue prova a serialização **ordenada** nas duas ordens e o `409` do perdedor, mas dentro de uma única conexão — logo não há concorrência real a serializar (é a causa raiz de `F-01`). Declarado no docblock do caso e em §3.3; encaminhado como `FIX01-P03`.

### `F-04` — três nomes de caso divergem do §7.2

`test_publish_e_nova_revisao_nao_geram_deadlock`, `test_segunda_chamada_de_cada_endpoint_responde_409` e `test_hash_e_estavel_e_sensivel` são os nomes do contrato; o entregue usa variantes (mapeadas em §3.2). **Não** renomeados, para não romper as referências de auditoria já publicadas no `HOM-01`; o rótulo `T-F2-xx` no docblock é a chave estável.

### `F-05` — `NC-F2-05` falsifica o caso errado

O contrato espera que isentar `superadmin` da segregação quebre `T-F2-10`. Quebra `C-F2-8` (`test_segregacao_nao_isenta_superadmin`), e `T-F2-10` continua verde porque usa **dois usuários comuns** — a isenção de papel privilegiado não muda o desfecho deles. O controle segue válido (a regra está provada por `C-F2-8`); o que precisa de errata é a coluna “deve falhar” de §7.3.

---

## §7. Pendências

| ID | Pendência | Bloqueia? | Encaminhamento |
|---|---|---|---|
| `FIX01-P01` | `NC-F2-01` do contrato **não falsifica** nenhum caso (`F-01`): a presença de `lockForUpdate` no `publish` não é observável por teste serial | **Aceite pleno de `AC-F2-08`** | Decisão gerencial entre (a) errata do controle para a variante `E-02` (colisão → `500`, falsifica 3 casos) ou (b) implementar `FIX01-P03` |
| `FIX01-P02` | Errata do `GRAF-FT-MODELO-F2-CONTRATO-01.md`: §7.3 (`NC-F2-05` deve falhar `C-F2-8`, não `T-F2-10`) e §7.2 (nomes reais; prescrição de duas conexões em `T-F2-19`; `can_publish` × `ready` em `T-F2-20`) | Não (prova já entregue) | Fase documental do contrato, fora deste escopo |
| `FIX01-P03` | `T-F2-19` prova serialização **ordenada**, não entrelaçamento real (`F-03`) — exige fixtures comitadas fora da transação de teste | Melhora de robustez | Nova rodada de teste; é a saída (b) de `FIX01-P01` |
| `FIX01-P04` | **Commit pendente** da F2 + FIX-01: `ProductionModelsWorkflowTest.php` está `??` e os 6 arquivos de produção seguem `M`/`??` | Rastreabilidade | Mensagem sugerida: `test(production-models): cobre contrato corrigido de publicação (F2/FIX-01)` |
| `FIX01-P05` | As evidências `.log` **não são versionáveis**: `.gitignore:62` ignora `*.log`; o diretório tem **51** arquivos, dos quais os `.log` ficam fora do commit | Auditoria | Rodadas futuras gravam `.txt`/`.json` (nesta rodada os artefatos-chave foram duplicados como `.txt`) |
| `FIX01-P06` | `nc-f2-chain.txt` é cópia de `/tmp/final-run.out` (execução do protocolo), não um log nativo do `phpunit` | Documentação | Proveniência declarada no §10 |

---

## §8. Aderência aos critérios de aceite

| AC | Critério (contrato §7.4) | Prova nesta rodada | Situação |
|---|---|---|---|
| `AC-F2-01` | Publicar exige duas pessoas distintas | `T-F2-10`, `E-04` (2 falhas), `E-06` (`C-F2-8`) | **PROVADO** — com a nota de `F-05` |
| `AC-F2-02` | Publicar exige estrutura completa, e o bloqueio diz o que falta | `T-F2-07` (ordem de §4.2), `T-F2-13`, `E-03` | **PROVADO** |
| `AC-F2-03` | Uma única revisão publicada; a anterior vira histórica | `T-F2-08`, `T-F2-09` | **PROVADO** |
| `AC-F2-04` | Modelo arquivado é histórico: nenhuma escrita, leitura preservada | `T-F2-18` (8 escritas), `E-07` (4 falhas) | **PROVADO** |
| `AC-F2-05` | Suspender e retomar não altera o conteúdo publicado | `T-F2-16`, `T-F2-17`, `C-F2-3` | **PROVADO** |
| `AC-F2-06` | Conteúdo não muda entre submissão e publicação (ou a publicação recusa) | `T-F2-12`, `T-F2-22` (com as 2 asserções de `F-02`), `E-05`, `E-09` | **PROVADO** |
| `AC-F2-07` | Rascunho rejeitado volta a ser editável sem perder conteúdo | `T-F2-14` (`draft_guard = 1`, hash preservado), `E-08` | **PROVADO** |
| `AC-F2-08` | Dois requests simultâneos nunca produzem `500` nem duas revisões de trabalho | `T-F2-02`, `T-F2-19`, `T-F2-21`, `E-02` (3 falhas) | **PROVADO no resultado**; a **necessidade** da tranca não é falsificável hoje (`F-01`) |
| `AC-F2-09` | Todo ato de estado deixa rastro com autor, antes/depois e motivo | `T-F2-05`, `T-F2-15`, `T-F2-16`, `C-F2-6` (6 ações do catálogo, em ordem) | **PROVADO** |
| `AC-F2-10` | Nenhum slug novo, nenhuma migration, nenhum dado existente alterado | `C-F2-7` (15 rotas × habilidades de §2.10), `E-12`; `git status` sem migration | **PROVADO** |

**Leitura:** 10 de 10 critérios com prova; `AC-F2-08` fica marcado porque a prova é por **resultado observável** — o que é legítimo para o contrato (o critério fala de desfecho, não de mecanismo), mas deixa a tranca sem controle negativo (`FIX01-P01`).

---

## §9. Declarações

1. **Escopo respeitado.** A rodada mexeu **apenas** em `backend/tests/Feature/ProductionModelsWorkflowTest.php` (+2 asserções e o comentário que as justifica, em `T-F2-22`) e neste relatório. **Nenhum** arquivo de código de produção foi alterado — prova por SHA-256 idêntico antes/depois das 12 execuções de mutação (§4.2) e por `diff` vazio nas restaurações.
2. **Sem migration, sem `frontend/`, sem dependência, sem configuração.** Nada de schema, seed, `composer.json`/`package.json` ou infraestrutura foi tocado.
3. **Sem commit, push ou deploy.** A árvore continua com a F2 não commitada (`??` no teste, `M`/`??` nos 6 arquivos de produção) — `FIX01-P04`.
4. **F3 não iniciado.** Nenhum trabalho de implementação além do alinhamento da prova.
5. **Números medidos, não estimados.** §5 sai de log; §4.2 sai de log por execução; §1 vem do `HOM-01` (baseline) e do §5.3 (estado atual).
6. **Limitação declarada.** `AC-F2-08` é provado por **desfecho** (`409`, nenhuma revisão duplicada), não por mecanismo; a necessidade do `lockForUpdate` não é falsificável no desenho atual (`F-01`, `FIX01-P01`/`P03`).
7. **Versionamento das evidências.** `.gitignore:62` ignora `*.log`; os artefatos-chave foram duplicados como `.txt` e o `nc-f2-chain.txt` declara a proveniência (`FIX01-P05`/`P06`).

---

## §10. Evidências

Diretório: `docs/reports/evidence/GRAF-FT-MODELO-F2-FIX-01/` (51 arquivos).

| Evidência | Prova |
|---|---|
| `protocolo-nc-f2.txt` | texto integral dos 3 scripts de controle + o aplicador de mutação (reprodutibilidade) |
| `f2fix-direcionado.log` | `OK (30 tests, 659 assertions)` — estado final do artefato |
| `f2fix-f1.log` | `OK (23 tests, 304 assertions)` — regressão do F1 |
| `f2fix-lint.txt` | `php -l` limpo nos 6 arquivos |
| `suite-oficial-suites.log` | `unit 36/479`, `feature 541/9.732`, `full 577/10.211`, `steps_failed=0 suite_exit=0` |
| `nc-f2-01-mutado.log` … `nc-f2-09-mutado.log` | falhas por mutação (§4.2, `E-02`…`E-12`) |
| `nc-f2-c1-mutado.log` | `OK (30 tests, 659 assertions)` — o `NC-F2-01` do contrato **não** falsifica (`F-01`) |
| `nc-f2-c7-mutado.log`, `nc-f2-c8-mutado.log` | `Failures: 1` cada — `NC-F2-07` e `NC-F2-08` do contrato |
| `nc-f2-*-revertido.log` (12) | `OK (30 tests, 659 assertions)` após cada restauração |
| `nc-f2-*-restauracao.txt` (12) | SHA-256 + `diff … vazio` por arquivo mutado |
| `nc-f2-sha-antes.txt`, `nc-f2-sha-depois.txt`, `nc-f2-09-sha-antes.txt` | SHA-256 iguais antes/depois (`diff` só acusa o cabeçalho do primeiro) |
| `nc-f2-rodada1-completa.txt`, `nc-f2-09-rodada1.txt` | rodada inicial (antes das 2 asserções de `F-02`) |
| `nc-f2-c-rodada1-657.txt` | `NC-F2-c8` **verde** com 657 asserções (`F-02`, antes da correção) |
| `nc-f2-c-rodada2-659.txt` | `NC-F2-c8` com 1 falha após a correção (`F-02`, fechado) |
| `nc-f2-chain.txt` | execução completa do protocolo, `CHAIN_DONE` ao final (cópia de `/tmp/final-run.out`, `FIX01-P06`) |
| `f2fix-direcionado-resumo.txt` | resumo (`exit` + linha `OK`) da execução direcionada final |
| `f1-regressao-production-models-module.log` | execução de F1 registrada na fase anterior (mantida) |

---

**Fim do relatório.** Veredito: **FIX-01 CONCLUÍDO PARA AVALIAÇÃO** — 30 casos (`22 T-F2` + `8 C-F2`), 30/659 verde, suíte oficial verde, 7 de 8 controles negativos do contrato falsificando e `1` explicitamente registrado como não falsificável (`F-01`). O aceite pleno depende de `FIX01-P01`.






