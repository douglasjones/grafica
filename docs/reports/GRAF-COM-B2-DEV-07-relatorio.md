# GRAF-COM-B2-DEV-07 — superfície HTTP do custo congelado (`CB1-E17`/`CB1-E18`) e escopo `commercial.pricing`

**Relatório de entrega — implementação concluída, contrato elevado à R9**

| Campo | Valor |
| --- | --- |
| SPEC | `GRAF-COM-B2-DEV-07` — expor o **custo congelado** por HTTP (`PC-1`) e provisionar o escopo de **preço** (`PC-2`), conforme a proposta de contrato do `DEV-06` §7 |
| Produto | GPROS Gráfica (`02-products/gpros-grafica`) |
| Contrato de referência | `docs/reports/GRAF-COM-B1-ARQ-02.md` — revisão **R9**, **criada por esta entrega** (§0.6, §5.8, §5.8.1, §13.11, §17.11, §19, §20.7) |
| Fases anteriores | F1–F5 concluídas · F6-A (motor de preço) verde · F6-B (`CB1-E12`…`CB1-E16`) verde · `B2-DEV-01`…`DEV-06` concluídas |
| Data | 20 de novembro de 2026 |
| Natureza desta entrega | **implementação**: **5** arquivos em `backend/app` (3 novos, 2 alterados), **1** migration nova em `migrations-core`, **3** arquivos de teste (**1** novo, **2** emendados), o contrato **R9** e **16** artefatos de evidência |
| Veredito | **CONCLUÍDO** — `PC-1` entregue e contratada, `PC-2(a)` provisionada, `PC-3 = A` respeitada, `T-PC-01`…`T-PC-10` verdes e **quatro** controles negativos executados |
| `DEV-07-P05` | **encerrado** em 20/nov/2026 — migration aplicada **isolada** no `gpros_grafica_dev` (*batch* **22**), três camadas conferidas (§12) |
| Fase seguinte | `DEV-08` (operação de preço, `POST …/cost-snapshots/{id}/price`) — **não iniciada** |

---

## §1. Veredito

**A fase foi entregue.** O `DEV-06` terminou em STOP técnico porque a *primeira operação de preço* não tinha insumo alcançável por HTTP: o preço só pode ser formado sobre uma linha de `quote_item_cost_snapshots`, e **nenhum caminho HTTP produzia essa linha**. A saída aprovada foi inverter a ordem — entregar **primeiro** a superfície do **custo** (`PC-1`) e provisionar o escopo do **preço** (`PC-2`), deixando a operação de preço para o `DEV-08`.

| Entrega | Estado |
| --- | --- |
| `CB1-E17` — `POST /api/v1/commercial/configurations/{id}/cost-snapshots` → **`201`** | **entregue**: congela o custo da versão ativa e grava o snapshot (`T-PC-01`) |
| `CB1-E18` — `GET /api/v1/commercial/cost-snapshots/{id}` → **`200`** | **entregue**: devolve o registro gravado **sem recalcular** (`T-PC-02`) |
| `PC-2 = (a)` — escopo dedicado `commercial.pricing` | **provisionado** por migration, idempotente, **sem rota** (a rota é do `DEV-08`) |
| `PC-3 = A` — custo **não** publica preço | **cumprido**: `0` escritas em `quote_item_price_snapshots`, nenhuma chave de preço no corpo (`T-PC-09`) |
| `C-1` — “snapshot recusa × snapshot registra” | **resolvida** (`DEV-07-D01`, §5): custo bloqueado é **registro** (`201` com `result`/`cost_hash`/`calculated_at` nulos), não recusa |
| `C-2` — “o `POST` altera a configuração?” | **resolvida**: o `POST` **congela** e **nunca** altera configuração, ficha ou motor (`T-PC-01`) |
| Contrato `GRAF-COM-B1-ARQ-02` **R9** | **escrita sobre o código entregue** (§17.11 da R9), não projetada |
| Matriz `T-PC-01`…`T-PC-10` | **10 testes / 176 asserções**, verde, com **4** controles negativos |

**O que esta entrega deliberadamente não fez:** rota de preço (`DEV-08`), rota de `drift` (`P-B1-18` segue parcialmente cumprida), listagem de snapshots, `PUT`/`PATCH`/`DELETE`, publicação de `blockers` (`DEV-07-P01`) e correção encadeada via `supersedes_id` (`DEV-07-P03`). Nenhuma dessas ausências é esquecimento: cada uma está registrada como decisão de contrato com nome e consequência (§9).

### 1.1 Medições de contenção

| Verificação | Comando | Resultado |
| --- | --- | --- |
| Arquivos tocados por esta fase | `find backend/app backend/tests backend/database frontend -newermt '2026-11-20 00:00' -type f` | **9** — **nenhum** em `frontend/`: 5 em `backend/app`, 1 migration, 3 testes (§3.1) |
| Rotas comerciais publicadas | `php artisan route:list --path=api/v1/commercial --json` | **19** (17 medidas no `DEV-06` + **2**), sendo **2** com `cost-snapshots` (§3.2) |
| Suíte oficial (estado final) | `infrastructure/tests/run-suites.sh suites` | unit **36/477** · feature **486/8601** · full **522/9078**; `steps_failed=0 suite_exit=0` |
| Delta atribuível a esta fase | `phpunit tests/Feature --exclude-filter=CostSnapshotHttpTest` | **476/8425** sem a classe nova × **486/8601** com ela ⇒ **+10 testes / +176 asserções** |
| Migration aplicada no **dev** | `php artisan migrate:status \| grep pricing` | **`Ran`** — *batch* **22**, `2026-11-20 13:43:58`, aplicada na execução operacional autorizada **`DEV-07-P05`** (§12); na fase de implementação estava **`Pending`** |
| Linha `commercial.pricing` no **dev** | `SELECT … FROM modules WHERE slug = 'commercial.pricing'` | **ausente** antes (6 escopos comerciais `32`,`33`,`34`,`42`,`43`,`44`) · **`id 45`** depois: `level 3`, `parent_id 31`, **`route NULL`**, `is_active 1`, `order 7` (§12.2) |
| Nenhuma escrita de preço | `T-PC-09` + tabela `quote_item_price_snapshots` | **0** linhas criadas; `price_hash` não existe nesta superfície |
| `HEAD` | `git rev-parse --short HEAD` | `20e2c6b` — **o mesmo** do início; sem commit, push ou deploy |

---

## §2. O que a SPEC pede e o que foi entregue

| Item do encargo | Situação | Onde está a prova |
| --- | --- | --- |
| Expor o custo congelado por HTTP (`PC-1`) | **feito** — `POST` `201` + `GET` `200` | §3.2, `T-PC-01`/`T-PC-02` |
| Congelar sem recalcular na leitura | **feito** — a leitura só busca o registro | `T-PC-02` |
| Custo bloqueado não pode virar recusa | **feito** — `DEV-07-D01` | §5, `T-PC-05` |
| Provisionar escopo de preço (`PC-2`) por migration | **feito** — `commercial.pricing`, 3 camadas, idempotente | §3.5, `dev07-migration-idempotency.json` |
| Não publicar preço nesta fase (`PC-3`) | **feito** — nenhuma chave, nenhuma escrita | `T-PC-09` |
| Isolamento multiempresa nas duas rotas | **feito** — `forCompany` no `find`, `404` para empresa estrangeira | `T-PC-08`, `NC-1` |
| Corpo fechado (sem chave inventada) | **feito** — `ACCEPTED_KEYS` | `T-PC-03`, `NC-3` |
| Contrato atualizado (R9) | **feito** — §5.8/§5.8.1/§13.11/§17.11/§20.7 | §8 |
| Sem `frontend/`, sem dependência nova, sem commit | **cumprido** | §10 |


---

## §3. O que foi entregue

### 3.1 Arquivos

| Arquivo | Estado | Linhas | Papel |
| --- | --- | --- | --- |
| `backend/app/Modules/Commercial/Controllers/CostSnapshotController.php` | **novo** | 158 | controller fino: `store` (`201`) + `show` (`200`) + `refusal()` (tradução de `CostSnapshotRefused` para o envelope de §11.2) |
| `backend/app/Modules/Commercial/Requests/StoreCostSnapshotRequest.php` | **novo** | 134 | corpo **fechado** em `quantity`; `ACCEPTED_KEYS`/`REJECTED_KEYS` (**15** chaves com mensagem própria) |
| `backend/app/Modules/Commercial/Presenters/CostSnapshotPresenter.php` | **novo** | 58 | **8** campos explícitos, nenhum `toArray()` |
| `backend/app/Modules/Commercial/Services/QuoteItemCostSnapshotService.php` | alterado | +17 | **`find()`** com `forCompany` e `404` indistinguível (§6.4) |
| `backend/app/Modules/Commercial/Routes/api.php` | alterado | 2 rotas | `POST …/configurations/{id}/cost-snapshots` e `GET …/cost-snapshots/{id}` |
| `backend/database/migrations-core/2026_11_20_120000_provision_commercial_pricing_scope.php` | **novo** | 412 | `PC-2(a)`: escopo `commercial.pricing` em 3 camadas, idempotente, `down()` inerte |
| `backend/tests/Feature/CostSnapshotHttpTest.php` | **novo** | 725 | `T-PC-01`…`T-PC-10` (**10** testes / **176** asserções) |
| `backend/tests/Feature/ItemCostSnapshotTest.php` | alterado | +21 | `T-SN-02` emendado: de “nenhuma rota” para “**estas duas, e só estas**” |
| `backend/tests/Feature/BusinessDomainLegacyRemovalTest.php` | alterado | +4 | catálogo de slugs com `commercial.pricing` |

**[FATO] O `git diff` de `Routes/api.php` (+87 linhas alteradas) não é desta fase.** O arquivo recebeu as rotas da **F6** (política de preço) nas fases anteriores e ainda não foi commitado; o recorte desta entrega são as **duas** rotas de `cost-snapshots` e os dois blocos de comentário que as documentam (`api.php:152-178`). O mesmo vale para `QuoteItemCostSnapshotService` (+45 no diff acumulado), cujo **delta real desta fase** é o método `find()` (`:209-220`). O relatório separa os dois para não atribuir à R9 o que é da R7/F6.

### 3.2 Rotas publicadas

`php artisan route:list --path=api/v1/commercial --json` → **19** rotas; **2** com `cost-snapshots` (`docs/reports/evidence/GRAF-COM-B2-DEV-07/dev07-routes.json`):

| Método | URI | Middleware terminal | Resposta |
| --- | --- | --- | --- |
| `POST` | `api/v1/commercial/configurations/{id}/cost-snapshots` | `EnsureModulePermission:commercial.configurations,update` | `201` |
| `GET\|HEAD` | `api/v1/commercial/cost-snapshots/{id}` | `EnsureModulePermission:commercial.configurations,view` | `200` |

As duas compartilham a pilha de §5.1 — `api`, `EnsureTokenNotExpired`, `auth:sanctum`, `CompanyContext`, `EnsurePasswordChanged` — e `/{id}` é numérico (`whereNumber('id')`). **Nenhuma** rota `PUT`/`PATCH`/`DELETE`, nenhuma listagem, nenhuma rota de `drift` e nenhuma rota de preço: o escopo `commercial.pricing` **não** é exercido por nenhuma rota hoje (§3.5).

### 3.3 Corpo e resposta

| Regra | Implementação |
| --- | --- |
| Corpo fechado | `{ "quantity": "1000.5000" }`; qualquer outra chave ⇒ `422` **sem** `code` (erro de transporte, não de domínio) |
| `quantity` | `required`, `numeric`, `gt:0`, regex `^\d{1,10}(\.\d{1,4})?$` — notação científica é recusada porque o motor trabalha com string decimal (C7) |
| `company_id` no corpo | **recusado** com mensagem própria; a empresa vem de `company.context` (§8.4/§8.6) |
| Saída do motor no corpo (`result`, `cost_hash`, `composition_hash`, `calculated_at`, `blockers`, `insumos`…) | **recusadas**: aceitá-las seria aceitar custo declarado pelo cliente |
| `supersedes_id` | **recusado** (`DEV-07-P03`) |
| `data` do `201`/`200` | **8** campos: `id`, `quote_item_configuration_id`, `technical_sheet_version_id`, `quantity` (string, escala 4), `result`, `cost_hash`, `composition_hash`, `calculated_at` (ISO-8601) |
| `message` | só no `POST` (`"Custo do item congelado com sucesso."`); leitura não é ato ⇒ `GET` sem `message`; nunca `204` |
| Recusas | `409 version.not_active` → `errors.status`; `422 cost.blocked` → `errors.calculation_blockers`; `404` para configuração/snapshot inexistente **ou** de outra empresa |

### 3.4 O que o serviço faz e o que o controller **não** faz

O `POST` chama `QuoteItemCostSnapshotService::snapshot()` — que já existia desde a `F5` e **não** foi reimplementado: ele resolve empresa → configuração → versão ativa → motor de custo → persistência → auditoria. O controller **não** calcula, **não** consulta banco e **não** decide se o snapshot é gravável: ele só traduz o veredito (`CostSnapshotRefused`) para HTTP. A leitura usa o `find()` novo, cuja única regra é `forCompany($companyId)` — o `404` é o mesmo para “não existe” e “é de outra empresa”.

### 3.5 Migration `PC-2(a)` — escopo `commercial.pricing`

| Camada | Efeito medido (banco de **teste**) |
| --- | --- |
| 1 — módulo | **1** linha em `modules`: `id 1851`, `slug commercial.pricing`, `name "Formação de preço"`, `level 3`, `parent_id 9`, `order 7`, **`route NULL`**, `is_active 1` |
| 2 — template | **1** linha em `group_template_permissions` (template `admin`) |
| 3 — concessão G-4R | **1** linha em `group_module_permissions` (`id 16903`, `can_view/create/update = 1`, **`can_delete = 0`**) |

`up()` executada **duas vezes** com leitura das três camadas entre elas ⇒ **`idempotent: true`**, com os mesmos ids, os mesmos `created_at`/`updated_at` e **nenhuma** linha duplicada (`dev07-migration-idempotency.json`). `down()` é **inerte**: a reversão funcional é `is_active = 0` (mecanismo R-1), porque apagar escopo concedido quebraria a matriz de perfis.

**Risco assumido e medido:** nenhuma rota usa o escopo hoje ⇒ reverter é `is_active = 0`, sem quebrar chamada alguma. O inverso — rota viva pedindo escopo inexistente — seria `403` para todos, e é por isso que o escopo nasceu **antes** da rota (`P-B1-27`, `DEV-07-P04`).

**Banco de desenvolvimento (`DEV-07-P05`, §12).** As linhas acima são a medição do banco de **teste** (ids `1851`/`16903`). No `gpros_grafica_dev` os mesmos três registros existem com ids próprios da base — módulo **`45`**, template **`12164`**, concessão **`15787`** —, porque o `up()` resolve por **slug**, não por `id` fixo: é a prova de que o predicado homologado alcança qualquer base que já tenha o escopo `commercial`.

---

## §4. Matriz `T-PC-01`…`T-PC-10` — o que cada teste prende

`backend/tests/Feature/CostSnapshotHttpTest.php` — **`OK (10 tests, 176 assertions)`** no runner oficial. `dev07-t-pc.log` é a primeira execução e `dev07-t-pc-final.log` é a **última**, refeita **depois** das quatro reversões dos controles negativos (`shasum` idêntico ao backup em `/tmp/dev07-post-final-sha.txt`).

| Linha | Teste | O que prova, em concreto | Controle que a ataca |
| --- | --- | --- | --- |
| `T-PC-01` | `test_t_pc_01_post_freezes_the_cost_and_returns_201` | `POST` devolve **`201`** com os **8** campos na ordem do contrato, `result` igual ao envelope do motor e **uma** linha persistida | `NC-2`, `NC-4` |
| `T-PC-02` | `test_t_pc_02_get_returns_the_frozen_record_without_recalculation` | `GET` devolve **exatamente** o `data` do `POST`; a leitura não recalcula | `NC-4` |
| `T-PC-03` | `test_t_pc_03_invented_fields_are_rejected_without_writing` | chave inventada ⇒ `422` **sem** `code`; `company_id` no corpo é recusado com mensagem própria; **zero** escrita | `NC-3` |
| `T-PC-04` | `test_t_pc_04_quantity_contract_rejects_invalid_decimals` | `0`, negativo, 5 casas, notação científica e ausência ⇒ `422`; `1000`, `250.5`, `0.0001` ⇒ `201` | `NC-4` |
| `T-PC-05` | `test_t_pc_05_blocked_cost_is_frozen_with_null_result_and_201` | custo bloqueado por D-2 **grava** e responde **`201`**, com `result`/`cost_hash`/`calculated_at` nulos **em conjunto** e `composition_hash` presente | `NC-2` |
| `T-PC-06` | `test_t_pc_06_inactive_version_is_refused_with_409_and_writes_nothing` | versão pinada inativa ⇒ **`409 version.not_active`** com `errors.status` e **nenhuma** linha gravada | — |
| `T-PC-07` | `test_t_pc_07_update_freezes_and_view_reads` | `update` congela (`201`), `view` só lê (`200`); ator sem `update` recebe `403` no `POST` e `200` no `GET` do próprio snapshot | `NC-4` |
| `T-PC-08` | `test_t_pc_08_snapshots_are_isolated_by_company` | snapshot de outra empresa ⇒ **`404` idêntico** ao inexistente | `NC-1`, `NC-4` |
| `T-PC-09` | `test_t_pc_09_surface_is_append_only_and_writes_no_price` | dois `POST` idênticos ⇒ **duas** linhas com hashes iguais; **zero** escrita em `quote_item_price_snapshots` | `NC-4` |
| `T-PC-10` | `test_t_pc_10_published_contract_is_closed` | as duas rotas existem — e **só** elas — com as permissões de §5.8, `/{id}` numérico e corpo fechado (`ACCEPTED_KEYS`/`REJECTED_KEYS`) | `NC-2`, `NC-3`, `NC-4` |

**[FATO] Emenda de `T-SN-02`, declarada.** O `T-SN-02` (§13.5) afirmava que o snapshot **não** tinha rota (`assertSame([], …)`). Com `CB1-E17`/`CB1-E18` a asserção ficaria falsa **por construção**, então ela passou a exigir **exatamente** as duas rotas novas — nenhum outro `path` é aceito. É a **única** linha da matriz anterior tocada por esta fase, e a mudança **endurece** a prova: de “nenhuma rota” para “estas duas, e só estas”.

---

## §5. Decisão `DEV-07-D01` — custo bloqueado é **registro**, não recusa

O plano do `DEV-06` previa `422` quando o motor devolvesse pendência (D-2: material com custo zero). A implementação **corrigiu** a expectativa, e a correção virou contrato:

| Situação | `422 cost.blocked` (plano do DEV-06) | **`201` com nulos** (entregue, `DEV-07-D01`) |
| --- | --- | --- |
| O que o registro guarda | **nada** | a **composição** (`composition_hash`) e o **fato** de o custo ter sido pedido e não ter sido calculável |
| O que o cliente sabe depois | que o motor bloqueia — informação que ele já obtém em `CB1-E07` (`preview`) | que **este** item de orçamento foi congelado naquele estado, e que qualquer recálculo futuro pode diferir |
| Auditoria | perde o ato | preserva o ato, com `quantity`, versão, hashes e `created_by` |
| Onde a causa continua pública | `errors.calculation_blockers` do `preview` | idem — o snapshot **não** publica `blockers` (`DEV-07-P01`) |

**[DECISÃO] Por que o `201` é o certo.** O snapshot é a **verdade do orçamento** (§6.1): se o custo não pôde ser calculado, a verdade é “não calculável neste estado”, e ela **precisa** existir como registro — um `422` faria o ato desaparecer justamente no caso em que o registro é mais necessário (item bloqueado que precisa ser orçado com pendência declarada). A legibilidade não se perde: `result`, `cost_hash` e `calculated_at` vêm **nulos em conjunto** e `composition_hash` permanece, o padrão `NUL-10` que o presenter cumpre por construção.

**[FATO] O que continua sendo recusa.** `409 version.not_active` — a versão pinada deixou de ser a ativa, então **não há** composição a congelar (`T-PC-06`). É a **única** recusa do `POST` que não é erro de transporte ou de domínio de entrada; `404` de configuração e `422` de corpo são anteriores ao congelamento.


---

## §6. Controles negativos — `NC-1`…`NC-4`

Cada controle **muta** uma linha do código de produção, roda a matriz inteira no runner oficial, **mede as falhas** e **reverte** o arquivo. Nenhuma mutação sobreviveu: `shasum -a 256` + `diff` contra `/tmp/dev07-nc-backup/` deu **vazio** nos quatro casos, e o caso alvo voltou a `OK (10 tests, 176 assertions)`.

| Controle | Mutação | Falhas | Linhas atacadas | Arquivo revertido |
| --- | --- | --- | --- | --- |
| `NC-1` | `forCompany($companyId)` removido de `find()` | **1** (`164` asserções) | `T-PC-08` — *Expected response status code [404] but received 200* (`CostSnapshotHttpTest.php:467`) | `QuoteItemCostSnapshotService` |
| `NC-2` | `blockers` publicado no presenter (nono campo) | **3** (`142`) | `T-PC-01`, `T-PC-05`, `T-PC-10` | `CostSnapshotPresenter` |
| `NC-3` | `company_id` em `ACCEPTED_KEYS` | **2** (`139`) | `T-PC-03`, `T-PC-10` | `StoreCostSnapshotRequest` |
| `NC-4` | `store` respondendo `200` em vez de `201` | **8** (`90`) | `T-PC-01`, `02`, `04`, `05`, `07`, `08`, `09`, `10` | `CostSnapshotController` |

**[FATO] O que cada número ensina.** `NC-1` falha **só** no isolamento — o `forCompany` não é redundante com o `auth:sanctum`, e o teste de `404` é o único que o percebe. `NC-2` derruba o contrato exato dos oito campos **e** o caso bloqueado, porque o nono campo aparece tanto no `201` quanto no `200`. `NC-3` quebra a recusa de `company_id` **e** a definição publicada do corpo fechado. `NC-4` é o mais abrangente: **oito** das dez linhas asserem `201`, o que mostra que o status não está preso a um caso isolado — e é a razão de o controle ter sido acrescentado depois (`DEV-07-P02`, fechado).

**[FATO] Runner.** As quatro execuções usaram o **único** caminho válido — `/tmp/dev07-run.sh`, que roda o container `gpros-grafica-runtime:local` na rede `gpros_grafica_tests_network` com `APP_ENV=testing` e MySQL de teste. `docker exec gpros_grafica_dev_backend php vendor/bin/phpunit` (banco de **desenvolvimento**) produz resultado **falso** e foi descartado explicitamente.

---

## §7. Aceite — as doze afirmações da R9, medidas do lado do código

Espelho de `§20.7` do contrato, com a **fonte** de cada número neste relatório:

| # | Afirmação | Medido aqui | Evidência |
| --- | --- | --- | --- |
| **1** | a matriz `T-PC` está verde | `OK (10 tests, 176 assertions)` | `dev07-t-pc-final.log` |
| **2** | nada em volta regrediu | `ItemCostSnapshot\|ItemCostRule` = `OK (45 tests, 746 assertions)`; par exato = `24/319`; `ItemCost` = `OK (60 tests, 892 assertions)` | `dev07-neighborhood.log`, `dev07-itemcost-all.log` |
| **3** | a suíte oficial está verde no estado final | unit `36/477`, feature `486/8601`, full `522/9078`, `steps_failed=0 suite_exit=0` | `dev07-suites-final.log` |
| **4** | a superfície comercial cresceu exatamente duas rotas | **19** rotas em `api/v1/commercial`; **2** com `cost-snapshots` | `dev07-routes.json` |
| **5** | `PC-2(a)` foi provisionada idempotentemente | `idempotent: true`; **1/1/1** nas três camadas | `dev07-migration-idempotency.json` |
| **6** | a superfície não publica preço | **0** escritas em `quote_item_price_snapshots` (`T-PC-09`) | `dev07-t-pc-final.log` |
| **7** | os testes não são tautológicos | **14** falhas somadas nos **quatro** controles, cada um revertido com `diff` vazio | `nc1.log`…`nc4.log` |
| **8** | a matriz `§13.10` fecha com as dez novas | `8 + 29 + 6 + 10 + 21 + 9 + 6 + 5 = 94` (**89** novos + **5** regressões) | `GRAF-COM-B1-ARQ-02.md` §13.10/§13.11 |
| **9** | o delta da suíte é exatamente o desta fase | feature `486/8601` **menos** a linha de base sem a classe `476/8425` = **+10 testes / +176 asserções** | `dev07-baseline-feature.log` |
| **10** | Markdown do contrato íntegro | `git diff --check` exit **0** | §10 deste relatório |
| **11** | nada fora de `docs/` foi **alterado** pela revisão | `git status` + `shasum -a 256` dos quatro arquivos mutados nos NC contra `/tmp/dev07-nc-backup/sha.txt` | **0** alterações de **conteúdo** em `backend/` ou `frontend/`: os **4** arquivos de `backend/app` têm `mtime` de 20-nov **13:0x** porque o ciclo aplicar→reverter do `NC-1`…`NC-4` toca o arquivo, mas os **quatro** `shasum` são **idênticos** ao backup e o `diff` é **vazio** |
| **12** | nada foi commitado, publicado ou implantado | `HEAD = 20e2c6b`; **nenhum** `migrate` no banco de desenvolvimento | §10 deste relatório |

**[FATO] A linha 9 é a única que a R9 não tinha, e é a mais frágil de todas se não for medida assim.** Um `+10/+176` “no total” não prova nada — a suíte pode ter ganhado dez testes em outro lugar e perdido dez aqui. A prova é a **linha de base**: a mesma suíte `feature` **sem** `CostSnapshotHttpTest` dá `476/8425`, e a diferença é exatamente `10/176`, o tamanho da matriz. Está registrada em `dev07-baseline-feature.log`.


---

## §8. Impacto no contrato — R9 de `GRAF-COM-B1-ARQ-02.md`

A R9 é a primeira revisão da série que **documenta código já entregue**: ela não implementou nada e alterou **um único** arquivo (`docs/reports/GRAF-COM-B1-ARQ-02.md`). O recorte medido:

| Seção | O que a R9 acrescenta |
| --- | --- |
| §0.6 / cabeçalho | linha **R9** no histórico e estado do documento atualizado |
| §5 | `CB1-E17`/`CB1-E18` na série, que passa a `CB1-E01`…`CB1-E18` **sem renumerar nada** |
| **§5.8** (nova) | `POST …/configurations/{id}/cost-snapshots` (`201`) e `GET …/cost-snapshots/{id}` (`200`); corpo fechado em `quantity`; oito campos ordenados; `409` como única recusa de estado; `DEV-07-D01` (custo bloqueado **grava**) |
| **§5.8.1** (nova) | `PC-2(a)` — escopo `commercial.pricing` provisionado (três camadas, `route = NULL`, `can_delete = 0`) e **sem rota**; `PC-3 = A` (custo **não** publica preço) |
| §6.4 | `P-B1-18` **parcialmente cumprida**: o adiamento foi consumido para `snapshot` e **mantido** para `drift` |
| §13.5 / §13.10 / §13.11 | emenda de `T-SN-02`; F5 **11 → 21**; total **84 → 94**; matriz `T-PC-01`…`T-PC-10` com `NC-1`…`NC-4` |
| §17.11 | `R9-1`…`R9-7` |
| §18 | `P-B1-25`, `P-B1-26`, `P-B1-27` |
| §19 / §20.1 / §20.2 / §20.7 / §21 | F5 deixa de ser pré-requisito da **leitura**; critérios **57–64**; aceite medido; declaração que distingue “documenta” de “implementa” |

### 8.1 Errata de medição registrada na própria R9

**[FATO] O número `54 tests, 740 assertions` não se reproduz.** A linha 2 de §20.7 o atribuía ao filtro de vizinhança. Medições de 20-nov-2026 no runner oficial:

| Filtro | Resultado |
| --- | --- |
| par explícito `ItemCostSnapshotTest\|ItemCostRuleEvaluationTest` | `24/319` (`8/140` + `16/179`) |
| `ItemCostSnapshot\|ItemCostRule` (reexecutado 2×) | **`45/746`** |
| `ItemCost` | `60/892` |

Nenhum filtro produz `54/740`. A linha foi **substituída** por `45/746` e o texto **registra a correção em vez de apagá-la** (§20.7 e nota em §13.11). **Nenhuma** decisão `R9-1`…`R9-7`, rota, permissão, campo ou contagem de testes muda: é correção de número, não de desenho.

### 8.2 Coerência final do documento

| Verificação | Resultado |
| --- | --- |
| `git diff --check -- docs/reports/GRAF-COM-B1-ARQ-02.md` | **exit 0** |
| ocorrências de “três controles” / “Três provas” | **0** — atualizadas para **quatro** (e `quatorze` falhas / **oito** linhas na nota de §20.7) |
| resíduo `54 tests` | **0** como afirmação vigente; **1** menção, na errata que a corrige |
| contagem da matriz | `8 + 29 + 6 + 10 + 21 + 9 + 6 + 5 = 94` idêntico em §13.10, §19.1, §20.2 e §20.7 |
| arquivo tocado pela R9 | **1** (`GRAF-COM-B1-ARQ-02.md`); os outros **2** `M` em `docs/reports` são herdados (`F2-08`, `F3-SC-runbook`) |

---

## §9. Decisões e pendências

| ID | Assunto | Estado |
| --- | --- | --- |
| `DEV-07-D01` | custo bloqueado (D-2) **grava** e responde `201` com nulos — contra o `422` do plano do `DEV-06` | **decidido e implementado** (§5; `T-PC-05`) |
| `DEV-07-P01` | `blockers` **fora** da resposta (o nono campo seria contrato novo) | **aberto** — contrato `P-B1-25`; a causa continua pública em `CB1-E07` |
| `DEV-07-P02` | `NC-4` (`201` → `200`): o status era asserido por **uma** linha só? | **fechado** — 8 falhas provam que é asserido pela matriz |
| `DEV-07-P03` | `supersedes_id` recusado: correção encadeada (§6.5) **sem rota** nesta entrega | **aberto** — contrato `P-B1-26`; histórico é *append-only* |
| `DEV-07-P04` | escopo `commercial.pricing` provisionado e **sem rota** | **aberto por desenho** — contrato `P-B1-27`; pré-requisito do `DEV-08`, não autoriza escrita de preço |
| `DEV-07-P05` | migration **não** aplicada no banco de desenvolvimento | **encerrado** — aplicada em `gpros_grafica_dev` na execução operacional autorizada de 20/nov/2026: *batch* **22**, contadores do log conferidos (`modules_created 1`, `template_rows 1`, `managers_granted 1`, `modules_reactivated 0`) e três camadas verificadas (§12) |

**[FATO] Nenhuma das seis reabre decisão anterior.** `D-B1-10`/`D-B1-11` continuam pendentes no contrato, o `drift` continua sem rota, a **F6** continua não iniciada e a operação de **preço** continua sem implementação.

---

## §10. Contenção

| Verificação | Resultado |
| --- | --- |
| arquivos desta fase | **9** (§3.1), sendo **5** em `backend/app`, **1** migration e **3** testes |
| `frontend/` | **0** arquivos desta fase (as **30** entradas em `git status` são herdadas) |
| código revertido dos NC | `git diff` **vazio** nos quatro arquivos; `shasum -a 256` idêntico a `/tmp/dev07-nc-backup/` |
| `git status --porcelain` (global) | **337** entradas — **22** `M` + **38** `??` em `backend`, **30** em `frontend/`, **246** em `docs/`: **todas herdadas** exceto os 9 arquivos desta fase e este relatório |
| `HEAD` | `20e2c6b` — **o mesmo** do início |
| banco de **desenvolvimento** | migrado **depois**, na execução autorizada `DEV-07-P05` (§12): **+1** migration (`batch 22`), **+1** módulo, **+1** linha de template e **+1** concessão; **49** outras tabelas com contagem idêntica |
| banco de **teste** | migration aplicada **2×** com `idempotent: true` |
| commit / push / deploy / build | **nenhum** |

### 10.1 Evidências

`docs/reports/evidence/GRAF-COM-B2-DEV-07/` — **16** arquivos:

| Artefato | Conteúdo |
| --- | --- |
| `dev07-t-pc.log` / `dev07-t-pc-final.log` | matriz `T-PC` (`10/176`): a primeira execução e a **última**, refeita após as reversões dos NC |
| `dev07-neighborhood.log` | filtro de vizinhança `ItemCostSnapshot\|ItemCostRule` = `45/746` |
| `dev07-itemcost-all.log` | filtro amplo `ItemCost` = `60/892` |
| `dev07-baseline-feature.log` | suíte `feature` **sem** a classe nova = `476/8425` (linha de base do delta) |
| `dev07-suites.log` / `dev07-suites-final.log` | suíte oficial antes e no estado final (`36/477`, `486/8601`, `522/9078`) |
| `nc1.log`…`nc4.log` | os quatro controles negativos, com a lista de falhas de cada um |
| `dev07-routes.json` | as **19** rotas de `api/v1/commercial` com middleware |
| `dev07-migration-idempotency.json` / `.log` | as três camadas lidas antes e depois da segunda `up()` |
| `dev07-migrate.log` / `dev07-infra.log` | aplicação no banco de **teste** e preparação do runner |

**[FATO] Os `.log` não são versionados** — `*.log` está no `.gitignore`, como nas fases anteriores. O que fica versionável são os dois `.json` (rotas e idempotência); os demais são reproduzíveis pelos comandos registrados em §1.1 e §6.

---

## §11. Veredito e fronteira

**`CONCLUÍDO (DEV-07)`.** A superfície HTTP do custo congelado existe exatamente como `PC-1` aprovou — duas rotas, dois status, oito campos, corpo fechado, empresa do contexto —, o escopo `commercial.pricing` está provisionado e concedido de forma idempotente (`PC-2(a)`) e a decisão `PC-3` (“custo não publica preço”) está medida em `T-PC-09`. A matriz `T-PC-01`…`T-PC-10` está verde (`10/176`), o delta da suíte é exatamente o dela (`+10/+176` sobre a linha de base `476/8425`) e os **quatro** controles negativos provam que os testes não são tautológicos. A R9 documenta esse código sem alterá-lo, com a errata de medição registrada.

**[DECISÃO] O que esta entrega não faz:** não cria rota de `drift`, não corrige snapshot (`supersedes_id` recusado), não publica `blockers`, não implementa **preço** (`quote_item_price_snapshots` intacta) e não aplicou migration em desenvolvimento **durante a fase**. A aplicação no `gpros_grafica_dev` foi feita **depois**, em execução operacional autorizada e separada (`DEV-07-P05`, §12), para não misturar ato de implementação com ato de ambiente. O `DEV-08` **não** foi iniciado: o escopo `commercial.pricing` existe justamente para que ele nasça sem `403` para todos, mas nascer é decisão da fase seguinte, com autorização própria.

| Declaração | Estado |
| --- | --- |
| implementação de produto | **5** arquivos em `backend/app` + **1** migration + **3** testes |
| `frontend/` | **não tocado** |
| schema novo | **nenhum** — a migration é de **provisionamento** (dados de módulo/permissão), não de estrutura |
| dependências | **nenhuma** nova |
| commit / push / deploy | **não executados** |
| `DEV-08` | **não iniciado** |


---

## §12. `DEV-07-P05` — aplicação da migration no banco de **desenvolvimento**

Execução operacional pontual, **autorizada pelo Gerente depois** do encerramento da implementação, com escopo fechado: **somente** a migration `2026_11_20_120000_provision_commercial_pricing_scope` no banco `gpros_grafica_dev`. Não fez parte desta execução: `migrate` geral, alteração manual de migration/permissão, criação de snapshot comercial, mudança de código, suíte completa, commit, push, deploy e `DEV-08`.

| Item | Medição |
| --- | --- |
| Ambiente | host **DEV** (MacBook Air M1) · containers `gpros_grafica_dev_*` · `APP_ENV=local` |
| Banco | **`gpros_grafica_dev`** · MySQL **8.0.46** · container `gpros_grafica_dev_mysql` (`@@hostname 7b4482c1e85b`) · usuário `gpros_grafica_dev` |
| Migration | `2026_11_20_120000_provision_commercial_pricing_scope` |
| Comando | `php artisan migrate --path=database/migrations-core/2026_11_20_120000_provision_commercial_pricing_scope.php --no-interaction` |
| Saída | `INFO Running migrations.` → `DONE (69.84ms)` |
| *Batch* | **22** — com **1** linha só (`SELECT … WHERE batch = 22`), isto é, **nenhuma** outra migration no mesmo lote |
| Pendentes depois | `migrate:status \| grep -c Pending` → **0** |

### 12.1 Pré-condições conferidas **antes** da escrita (STOP)

| Verificação | Antes | Leitura |
| --- | --- | --- |
| `migrate:status \| grep -c Pending` | **1** | a única pendente era exatamente a migration alvo — não havia fila alheia a respeitar |
| `modules WHERE slug = 'commercial.pricing'` | **0** linhas | sem colisão de slug (P5b não dispararia) |
| Escopos comerciais existentes | `31` `commercial` (level 2) + `32`,`33`,`34`,`42`,`43`,`44` (level 3, `order` 1–6) | `order 7` livre; pai `commercial` presente e íntegro |
| Grupo gestor | `groups` **2** · `Administrador` · `company_id 2` · `group_template_id 2` (`admin`) · ativo | exatamente **um** nome protegido ⇒ `managers_total` esperado **1** |
| Linha do gestor no pai | `group_module_permissions` **14910** (`group 2` × `module 31`, `1/1/1/1`, viva) | a herança das flags existe — a camada 3 não precisaria inventar nada |
| Template `admin` | **7** linhas comerciais (`11937`…`12163`) | *insert-if-absent* sobre base consistente |
| Contagens | `modules 25` · `group_template_permissions 18` · `group_module_permissions 65` · `migrations 108` | linha de base para o delta (§12.3) |

Nenhuma divergência ⇒ **prosseguiu**. (Os `STOP` previstos eram: outra migration pendente, slug ocupado, pai `commercial` ausente, mais de um gestor ou gestor sem linha no pai.)

### 12.2 Resultado das três camadas (depois)

| Camada | Registro | Flags |
| --- | --- | --- |
| **1 — `modules`** | **`id 45`** · `slug commercial.pricing` · `name "Formação de preço"` · `level 3` · `parent_id 31` · **`route NULL`** · `is_active 1` · `order 7` | — |
| **2 — `group_template_permissions`** | **`id 12164`** · `group_template_id 2` (`admin`) · `module_id 45` | `can_view 1` · `can_create 1` · `can_update 1` · **`can_delete 0`** |
| **3 — `group_module_permissions`** | **`id 15787`** · `group_id 2` (`Administrador`) · `company_id 2` · `module_id 45` · `created_by NULL` · `deleted_at NULL` | `can_view 1` · `can_create 1` · `can_update 1` · **`can_delete 0`** |

**Confirmado:** `commercial.pricing` **ativo**, **`route NULL`** (não há item de menu — `MenuService::getUserMenu` não tem rota para publicar) e **concessão a um único grupo**, o `Administrador` (`group_id 2` da empresa `2`, template `admin`), com `can_delete = 0` nas duas camadas de permissão, como §5.8 exige.

### 12.3 Ausência de outras alterações

| Prova | Medição |
| --- | --- |
| Contagem de **todas as 53 tabelas** antes × depois (`SHOW TABLES` → `COUNT(*)` por tabela, ordenado) | **exatamente 4 linhas mudaram**: `modules 25→26`, `group_template_permissions 18→19`, `group_module_permissions 65→66`, `migrations 108→109`. **As outras 49 ficaram idênticas** — inclusive `pricing_policies` (2), `pricing_policy_versions` (3), `quote_item_cost_snapshots` (**0**), `quote_item_price_snapshots` (**0**), `item_cost_effect_rules` (1), `technical_sheets` (10), `audit_log` (202), `users` (1) e `companies` (1) |
| Registro da migration | `migrations` **109** linhas; nova linha `id 111`, `batch 22`; a anterior continua `2026_11_11_120300_create_quote_item_price_snapshots_table` (`batch 21`) |
| Contadores do `up()` | `modules_created 1` · **`modules_updated 0`** · `template_rows 1` · `managers_total 1` · `managers_granted 1` · `managers_skipped_no_parent 0` · `managers_skipped_foreign_template 0` · **`modules_reactivated 0`** (invariante) · **nenhuma** linha `gpros.provision.commercial_navigation_anomaly` |
| Escopo exercido por rota | `php artisan route:list --path=api/v1/commercial` → **19** rotas (as mesmas do §3.2); as **5** que contêm “pricing” são todas `pricing-policies` (escopo `commercial.pricing_policies`, F6-B) — **nenhuma** rota usa `commercial.pricing` e **não** existe `…/cost-snapshots/{id}/price` (`DEV-08`) |
| Código | `grep -rn "'commercial.pricing'" backend/app backend/routes` → **0**; a única ocorrência no repositório é o catálogo esperado do teste `BusinessDomainLegacyRemovalTest.php:77` |
| Repositório | `HEAD` **`20e2c6b`** (o mesmo) · `git status --porcelain` **337** entradas, **60** em `backend/`: **todas herdadas** — nenhuma alteração de código nesta execução, além deste relatório |
| Caches do Laravel | `cache` (27) e `sessions` (16) idênticos antes × depois |

**Sobre o log:** o contêiner roda com `LOG_CHANNEL=stderr`, então a linha estruturada `gpros.provision.commercial_navigation` sai **no próprio output do comando** (é de lá que vêm os contadores acima) e **não** é gravada em `storage/logs/laravel.log` — `grep` nesse arquivo devolve `0`, e isso **não** é falha de logging.

### 12.4 Veredito

**`DEV-07-P05` ENCERRADO.** A migration `2026_11_20_120000_provision_commercial_pricing_scope` foi aplicada **isolada** no banco `gpros_grafica_dev` (`batch 22`, `2026-11-20 13:43:58`), com as três camadas conferidas — `commercial.pricing` **ativo**, **sem rota de menu**, concedido **somente** ao grupo `Administrador` (`can_view/create/update = 1`, `can_delete = 0`) — e com prova de que **nada mais** mudou (só as **4** tabelas de provisionamento no delta de 53, `migrate:status` com **0** pendentes, **19** rotas comerciais inalteradas e `HEAD` intacto). O escopo segue **sem consumidor** até o `DEV-08`: nasce pronto para a rota de preço, exatamente como `PC-2(a)` decidiu.

| Declaração | Estado |
| --- | --- |
| migrations executadas no DEV | **1** — `2026_11_20_120000_provision_commercial_pricing_scope` (`batch 22`) |
| `migrate` geral | **não executado** |
| alteração manual de migration/permissão | **nenhuma** — apenas o efeito do `up()` |
| snapshots comerciais no DEV | **nenhum** criado (`quote_item_cost_snapshots` e `quote_item_price_snapshots` em **0**) |
| código modificado | **nenhum**; só este relatório foi atualizado |
| testes completos / build | **não executados** |
| commit / push / deploy | **não executados** |
| `DEV-08` | **não iniciado** |


