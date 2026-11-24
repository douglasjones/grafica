# GRAF-FT-MODELO-F1-HOM-01 — Homologação da F1 em DEV (relatório de execução)

**Produto:** GPROS Gráfica (`02-products/gpros-grafica`) · **Fase:** `GRAF-FT-MODELO-F1-HOM-01` (homologação local da F1 — modelos produtivos)
**Data da execução:** 24/11/2026 · **Revisão:** **R0**
**Veredito:** **APTO para homologação gerencial** — migration aplicada no **DEV** (`batch 23`, `DONE` em 1s), **6 tabelas** com **19 FKs** e integridade preservada, **9 endpoints** presentes e respondendo (401 sem token; 200/404/405/422 com token), cobertura de `GET /options` acrescentada (**2 testes / 18 asserções**), módulo em **23 testes / 304 asserções** e suítes oficiais em **547 testes / 9.522 asserções** com `steps_failed=0` / `suite_exit=0`.
**Sem** commit, push, deploy ou build de imagem. **Sem** `frontend/`. **Sem** `F2`. Nenhum arquivo rastreado foi modificado (`M` idêntico ao baseline).

---

## §0. Controle do documento

| Item | Valor |
|---|---|
| Contrato de referência | `docs/reports/GRAF-FT-MODELO-03.md` — **§5.5 Contrato HTTP (F1)**, tabela de rotas (linha 867: `GET /options`), §5.5.1/§5.5.2, `C-01`…`C-12`, `E-03`, `E-08` |
| Entrega homologada | `docs/reports/GRAF-FT-MODELO-F1-EXEC.md` (**CONCLUÍDO R0** — 21 testes / 286 asserções; suítes 545 / 9.504) |
| Código auditado (somente leitura, exceto o teste) | `backend/app/Modules/ProductionModels/` (15 arquivos), `backend/database/migrations-core/2026_11_24_100000_create_production_models_tables.php` (248 linhas), `backend/tests/Feature/ProductionModelsModuleTest.php` (1.767 linhas) |
| Ambiente | **DEV** — projeto Compose `gpros-grafica-dev`, nginx `127.0.0.1:8090`, MySQL **8.0.46**, banco `gpros_grafica_dev` |
| Banco de testes | `gpros_grafica_tests` (container `gpros_grafica_tests_mysql`, sem porta publicada) — usado **somente** pelo runner oficial |
| Natureza desta fase | **homologação**: provisionar o DEV, aplicar a migration, provar integridade, exercitar a superfície HTTP, acrescentar a cobertura ausente de `GET /options` e reexecutar a regressão — **sem** reescrever a F1 |
| Evidências | `docs/reports/evidence/GRAF-FT-MODELO-F1-HOM-01/` (`01`…`17`) |
| Blocos do relatório | §0 controle · §1 objetivo · §2 ponto de partida · §3 ambiente DEV · §4 baseline do banco · §5 impacto da migration · §6 aplicação · §7 integridade · §8 superfície HTTP · §9 cobertura acrescentada · §10 regressão · §11 riscos/pendências/veredito |

## §1. Objetivo e escopo

Homologar **em ambiente de desenvolvimento local** a F1 já executada: provar que a migration das seis tabelas entra em um banco **com dados reais de DEV** sem efeito colateral, que os **nove endpoints** do recurso existem e respondem conforme o contrato (§5.5), que o único endpoint sem cobertura automatizada — `GET /options` — passa a ter teste de contrato, e que a regressão completa continua verde.

**Fechado nesta fase (e somente isto):**

1. baseline Git + inventário de containers/volumes/redes antes de qualquer mudança;
2. parada do ambiente de testes (exclusão mútua DEV × TESTE) e subida do DEV pelo caminho oficial (`infrastructure/dev/dev-up.sh`);
3. leitura **somente leitura** do banco DEV antes da migration (versão, tabelas, migrations, dependências, contagens, nomes longos de índice, ausência de `production_model%`);
4. análise de impacto da migration (aditiva? FKs compatíveis? colação? nomes de constraint dentro do limite?);
5. aplicação da migration **no DEV** com `php artisan migrate --force`;
6. dump de integridade pós-migration (6 tabelas, 19 FKs, índices/unicidades, colunas proibidas ausentes, contagens preservadas, tabelas novas vazias) e `route:list` do recurso;
7. **smoke HTTP** no DEV (não autenticado e autenticado), somente leitura;
8. **cobertura de `GET /options`** acrescentada ao arquivo de teste do módulo (2 casos, 18 asserções);
9. **regressão**: `ProductionModelsModuleTest` isolado + fluxo oficial completo `infrastructure/tests/run-suites.sh all`;
10. devolução do ambiente ao estado inicial (tudo parado, volumes preservados).

**Fora de escopo (não tocado):** `F2` (publicar/arquivar/suspender, `content_hash`, `submitted_*`/`published_*`), frontend de modelos (`F3`/`F4`), cálculo de custo do modelo, `CB1-*`, `preview`, novas permissões (o módulo usa `productive.technical_sheets`, `E-03`), qualquer alteração em `technical_sheet_*`, `migrations` congelado, commit/push/deploy/build.

## §2. Ponto de partida medido

| Item | Situação inicial (medida) | Evidência |
|---|---|---|
| HEAD / branch | `20e2c6bfea7acaf5685a3459e8d8f780c025f40c` / `main` | `01-baseline-git.txt` |
| Working tree | **44** arquivos rastreados modificados (` M`) + **317** não rastreados (`??`) — herdados das entregas anteriores; módulo, migration e teste da F1 estão **untracked** | `01` |
| Containers | todos **parados** (`gpros_grafica_tests_mysql` `Exited (137)`, DEV `Exited` há 5 h); nenhum `Up` | `02-containers-antes.txt` |
| Volumes | `gpros_grafica_dev_mysql_data` e `gpros_grafica_tests_mysql_data` presentes | `02` |
| Banco DEV | MySQL **8.0.46**, `utf8mb4` / `utf8mb4_0900_ai_ci`, **53** tabelas, **109** migrations, `batch_max` **22**, **0** tabelas `production_model%` | `05-baseline-dev-db.txt` |
| Dependências da migration | `companies`, `users`, `materials`, `productive_processes`, `productive_operations`, `productive_resources` existem, todas InnoDB/`utf8mb4_unicode_ci`, `id` `bigint unsigned NOT NULL auto_increment` | `05`, `07-tipos-id-pais.txt` |
| Rotas do recurso em DEV | medidas **depois** da migration (§8) — a rota é publicada pelo *glob* de `bootstrap/app.php`, independente do schema | `10-route-list-dev.txt` |
| Teste do módulo | 21 testes / 286 asserções verdes (F1-EXEC), **sem** cobertura de `GET /options` | F1-EXEC §5 |
| Suítes oficiais (linha de base desta fase) | **545** testes / **9.504** asserções, `steps_failed=0` | F1-EXEC §6 |

O baseline foi capturado **antes** de qualquer subida de container, migration ou escrita — é ele que permite provar, ao final, que só o teste do módulo e a documentação mudaram (§11).

## §3. Ambiente DEV

Subida pelo caminho padronizado (o script recusa quando o ambiente de testes está ativo — SPEC GRAF-INFRA-01-B):

```bash
infrastructure/dev/dev-up.sh
```

| Verificação | Resultado |
|---|---|
| Containers do projeto `gpros-grafica-dev` | 7 (`backend`, `worker`, `scheduler`, `nginx`, `mysql`, `redis`, `frontend`) — todos `Up`; MySQL e Redis `healthy` |
| Porta publicada | apenas nginx: `127.0.0.1:8090->80/tcp` (backend, worker, scheduler e frontend **sem** porta publicada) |
| Banco | `gpros_grafica_dev` no container `gpros_grafica_dev_mysql` |
| Credenciais | fora do repositório: `~/.config/gpros-grafica-core/dev/env.dev` (Compose) e `~/.config/gpros-grafica-core/core-credentials.json` (login de homologação — **nunca** impresso em evidência) |

Evidência: `04-dev-up.txt`. Antes da subida, o ambiente de testes foi encerrado **sem** `-v` (volume `gpros_grafica_tests_mysql_data` preservado) — `03-teste-parado.txt`.

## §4. Baseline do banco DEV (pré-migration, somente leitura)

Todas as consultas desta etapa foram `SELECT` em `information_schema`/`SHOW` — nenhuma escrita, nenhum DDL:

- versão **8.0.46**, charset `utf8mb4`, collation padrão `utf8mb4_0900_ai_ci`;
- **53** tabelas; **109** migrations; maior `batch` = **22**;
- **nenhuma** tabela com prefixo `production_model` (o recurso não existia no banco de DEV);
- contagens de preservação registradas: `companies` 1, `users` 1, `groups` 4, `productive_processes` 11, `productive_operations` 9, `productive_resources` 3, `materials` 5, `technical_sheets` 11, `technical_sheet_versions` 13, `audit_log` 210;
- **12** nomes de índice já existentes com mais de 60 caracteres — nomes longos já são a realidade deste banco (contexto do §7.6).

## §5. Análise de impacto da migration

Arquivo: `backend/database/migrations-core/2026_11_24_100000_create_production_models_tables.php` (**248** linhas).

| Verificação | Resultado |
|---|---|
| Operações de schema | **6** `Schema::create` (uma por tabela) e **nada mais**: `grep -E 'Schema::table\|->drop\|->change\|->rename\|DB::statement'` → **0 ocorrências** ⇒ **puramente aditiva** |
| Tabelas existentes alteradas | **nenhuma** — sem `ALTER`, sem `DROP`, sem `UPDATE` em tabela pré-existente |
| `down()` | remove **somente** as seis tabelas criadas |
| Alvos das FKs | `companies`, `users`, `materials`, `productive_processes`, `productive_operations`, `productive_resources` — todos existentes, com `id` `bigint unsigned` (compatível) |
| Colação/engine | as seis nascem InnoDB com `utf8mb4_unicode_ci` — **idêntica** às tabelas de dependência medidas no §4 |
| Nomes de constraint | 18 nomes explícitos entre 27 e 55 caracteres + 2 FKs geradas pelo Laravel com **63** caracteres (limite MySQL: 64) — ver §7.6 |
| Colunas proibidas pelo contrato (`C-03`/`C-04`) | **ausentes** por construção (`outsourced_cost`, `catalog_item_attribute_id`) — confirmado em `information_schema` (§7.5) |
| Risco para dados existentes | **nenhum identificado** — nada é lido, alterado ou renomeado; o único efeito é a criação de seis tabelas vazias |
| Gate de STOP | **não acionado** (sem divergência de schema, sem risco de perda de dados) |

## §6. Aplicação da migration no DEV

```bash
docker exec gpros_grafica_dev_backend php artisan migrate --force
```

| Resultado | Valor |
|---|---|
| Migration | `2026_11_24_100000_create_production_models_tables` … **DONE** (1s) |
| Batch | **23** (o anterior era 22) |
| Migrations no banco após | **110** (109 + 1) |
| Tabelas após | **59** (53 + 6) |
| Erros/avisos | nenhum |

`migrate:status` registra a migration como `Ran` no batch 23. Evidência: `08-migrate-dev.txt`.

## §7. Integridade pós-migration

Fonte: `09-integridade-seis-tabelas.txt` (dump único, executado após o `migrate`).

### 7.1 As seis tabelas nascem com o mesmo perfil das dependências

`production_models`, `production_model_revisions`, `production_model_stages`, `production_model_stage_resources`, `production_model_stage_materials`, `production_model_variables` — todas **InnoDB** / `utf8mb4_unicode_ci`, exatamente como as seis tabelas de dependência medidas no §4.

### 7.2 Dezenove FKs apontando para alvos reais

| Alvo | FKs |
|---|---|
| `companies` | 6 (uma por tabela — o agregado inteiro é isolado por empresa) |
| `users` | 4 (`created_by`/`updated_by` em `production_models` e em `production_model_revisions`) |
| `production_models` | 1 (`revisions.production_model_id`) |
| `production_model_revisions` | 3 (`stages`, `variables` e a própria cadeia de revisão) |
| `production_model_stages` | 2 (`stage_resources` e `stage_materials` por `production_model_stage_id`) |
| `productive_processes` / `productive_operations` / `productive_resources` / `materials` | 1 cada (alvos de negócio do roteiro) |

Total medido: **19** (esperado 19). As duas FKs de filho de etapa usam nome curto explícito (`pm_stage_resources_stage_fk`, `pm_stage_materials_stage_fk`, 27 caracteres) — decisão da F1, preservada.

### 7.3 Índices e unicidades do contrato

Conferidos no dump: `production_models_company_code_unique` (`company_id, code`), `production_models_company_status_index`, `production_models_company_process_index`, `production_model_revisions_model_draft_unique` (`production_model_id, draft_guard`), `..._model_published_unique` (`production_model_id, published_guard`), `..._model_number_unique` (`production_model_id, revision_number`), `..._company_model_status_index`, `..._company_source_version_index`, `production_model_stages_revision_sequence_unique`, `production_model_variables_revision_name_unique`, `production_model_stage_resources_stage_resource_unique`, `production_model_stage_materials_stage_material_unique`, além dos índices de companhia de cada tabela filha. As três unicidades de revisão (`draft_guard`/`published_guard`/`revision_number`) são o mecanismo que sustenta "um rascunho e uma publicada por modelo" **no banco**, não só no serviço.

### 7.4 Nada de pré-existente foi tocado

Contagens após a migration, **idênticas** ao baseline do §4: `companies` 1, `users` 1, `groups` 4, `productive_processes` 11, `productive_operations` 9, `productive_resources` 3, `materials` 5, `technical_sheets` 11, `technical_sheet_versions` 13, `audit_log` 210. As **seis tabelas novas estão vazias** (`0` linhas em todas).

### 7.5 Colunas proibidas ausentes

A consulta do item 7 do dump (colunas `outsourced_cost` e `catalog_item_attribute_id` nas seis tabelas) voltou **vazia** — `C-03`/`C-04` respeitados no schema, não apenas no serviço.

### 7.6 Nomes de constraint longos (item 6 do dump = 2)

O item 6 foi escrito como "deve ser 0" e devolveu **2**:

```
production_model_stage_resources_productive_resource_id_foreign     63
production_model_variables_production_model_revision_id_foreign    63
```

Ambos têm **63** caracteres contra o limite de **64** do MySQL 8.0/InnoDB e foram **criados com sucesso** — o item 5 do dump lista os dois nomes íntegros e o item 3 mostra as FKs apontando para `productive_resources.id` e `production_model_revisions.id`. Portanto: **não é violação**, é o corte arbitrário em 60 da minha própria consulta (o limite real é 64, e o banco já tinha **12** nomes acima de 60 antes desta fase). Análise completa em `15-limite-nomes-constraints.txt`; a margem restante de **1 caractere** vira pendência `HOM01-P01`.

## §8. Superfície HTTP — nove endpoints

### 8.1 Rotas registradas (DEV)

`php artisan route:list --path=production-models` → **9 rotas** sob `api/v1/production-models`, exatamente o conjunto do §5.5 do contrato (`10-route-list-dev.txt`):

| Método | Rota | Habilidade (`module.permission:productive.technical_sheets,*`) |
|---|---|---|
| `GET\|HEAD` | `/api/v1/production-models` | `view` |
| `POST` | `/api/v1/production-models` | `create` |
| `POST` | `/api/v1/production-models/from-technical-sheet` | `create` |
| `GET\|HEAD` | `/api/v1/production-models/options` | `view` |
| `GET\|HEAD` | `/api/v1/production-models/permissions` | `view` |
| `GET\|HEAD` | `/api/v1/production-models/{id}` | `view` |
| `PUT` | `/api/v1/production-models/{id}` | `update` |
| `DELETE` | `/api/v1/production-models/{id}` | `delete` |
| `PUT` | `/api/v1/production-models/{id}/revisions/{revisionId}` | `update` |

### 8.2 Smoke no DEV — sem token (portão de autenticação)

As **nove** rotas responderam **401** sem `Authorization` — nenhuma ficou fora do bloco `token.expiration` + `auth:sanctum` + `company.context` + `password.changed`.

### 8.3 Smoke no DEV — autenticado, somente leitura

| Chamada | Resultado medido | Leitura |
|---|---|---|
| `GET /production-models` | `200`, `meta.total = 0`, `data = []` | listagem vazia — nenhum modelo em DEV (F2 ausente) |
| `GET /production-models/options` | `200`, **envelope de uma chave só** (`data`), `0` itens | contrato §5.5: só `published`; sem publicação, vazio |
| `GET /production-models/permissions` | `200`, `{view:true, create:true, update:true, delete:false}` | reflete o grupo real do ator de homologação |
| `GET /production-models/999999` | `404`, `"Modelo produtivo não encontrado."` | recurso inexistente sem vazar existência de outra empresa |
| `GET /production-models/from-technical-sheet` | `405` | a rota existe apenas como `POST` |
| `POST /production-models` com payload vazio | `422`, erros em `application_scope`, `code`, `name`, `productive_process_id`, `revision`, `revision.base_quantity`, `revision.base_unit`, `revision.stages`, `revision.variables` | validação do `StoreProductionModelRequest` ativa **sem** gravar nada |

Evidência: `11-smoke-http-dev.txt`. O smoke não usou credencial em texto claro em evidência (o script lê o JSON de credenciais fora do repositório e imprime apenas método, rota e status). `meta.total` foi `0` antes e **depois** do smoke — nenhuma escrita de negócio no DEV.

### 8.4 Escritas: onde foram homologadas

`POST /production-models`, `PUT /production-models/{id}`, `PUT .../revisions/{revisionId}`, `POST .../from-technical-sheet` e `DELETE` foram homologados **pela suíte de contrato** (§9/§10), que sobe a aplicação real (HTTP kernel + MySQL real) e cobre criação com rascunho, promoção de versão, substituição total de conteúdo, remoção intencional de coleções, exclusão com cascata (§5.5.2), recusa de exclusão de modelo publicado, `403`, isolamento multiempresa, `company_id` não autoritativo, rollback de escrita parcial e auditoria — tudo em `DatabaseTransactions`, sem deixar rastro.

**Por que não em DEV:** (a) o ator provisionado do DEV tem `delete = false` (§8.3), o que impediria fechar o ciclo `create → update → delete` e deixaria um modelo de teste órfão no banco de desenvolvimento; (b) publicar modelo é `F2` e não existe endpoint; (c) escrita em banco de desenvolvimento compartilhado sem autorização do Gerente não é ato desta fase. Registrado como `HOM01-P05`.

## §9. Cobertura acrescentada — `GET /options`

Era o único endpoint do §5.5 sem caso próprio (`GET /options` estava coberto apenas pela afirmação "devolve vazio por não haver publicação"). Foram acrescentados **2 testes** e **2 helpers** em `backend/tests/Feature/ProductionModelsModuleTest.php` (1.632 → **1.767** linhas; 21 → **23** testes):

| Teste | O que prova | Asserções |
|---|---|---|
| `test_options_lists_only_published_models_with_contract_envelope` | envelope de **uma chave só** (`data`); lista **apenas** modelos `published` da **própria** empresa (o rascunho da empresa não aparece e o `published` de **outra** empresa também não); **ordem exata dos campos** `id, code, name, status, revision_id, revision_number, application_scope`; valores publicados (`status=published`, `revision_number` da revisão publicada, `application_scope` do cabeçalho); isolamento reverso (o "intruso" não vê o modelo da empresa original) | 14 |
| `test_options_requires_view_permission` | `403` para perfil **sem** `productive.technical_sheets,view` (com `can_create` apenas) e **sem** a chave `data` na resposta; `200` + `data` vazio para perfil com `view` | 4 |

**Como o estado `published` é semeado:** por `UPDATE` direto em `production_models.status` e nas guardas de `production_model_revisions`, em `DatabaseTransactions` — **mesma técnica do `T-F1-15` já existente** (`test_delete_rejects_model_with_published_revision`), porque **não existe** endpoint de publicação (é `F2`). Nenhuma coluna, regra, presenter ou rota foi criada para o teste passar; o `UPDATE` morre no `rollBack`.

**Helpers novos:** `createModelWithHeader()` (código único por modelo, porque `production_models_company_code_unique` é `company_id + code`) e `publishModelFixture()` (o `UPDATE` acima). Nenhum teste existente foi enfraquecido, renomeado ou removido — a mudança é **estritamente aditiva**.

**Verificação:** `php -l` limpo e `ProductionModelsModuleTest` isolado → `OK (23 tests, 304 assertions)` (`16-phpunit-production-models.txt`), exatamente **+2 testes / +18 asserções** sobre os 21 / 286 da F1-EXEC. Prova por teste (JUnit, `--filter test_options`): **14** asserções no primeiro caso e **4** no segundo, `errors=0 failures=0 skipped=0` — `16b-options-junit.txt`. O `stack trace` que aparece no meio da saída do módulo é o dump **esperado** da exceção injetada por `test_write_failure_rolls_back_partial_content` (rollback proposital), não uma falha.

## §10. Regressão — suítes oficiais

Ambiente: DEV **parado**; stack de testes exclusivo (`gpros-grafica-tests`), MySQL sem porta publicada, rede `internal`. Comando único:

```bash
infrastructure/tests/run-suites.sh all
```

| Etapa do runner | Resultado |
|---|---|
| 1/5 subida do MySQL de testes + provas de isolamento | ok — `internal=true`, membros `[gpros_grafica_tests_mysql]`, `ports` ausente, nenhum container persistente na rede |
| 2/5 migrations oficiais (`database/migrations-core`) no banco de testes | `migrate` **EXIT=0**, `migrate-status` **EXIT=0** (`14c-tests-migrate-status.txt`) |
| 3/5 provisionamento oficial do Core | `provision` **EXIT=0** |
| 4/5 verificações fail-closed | `checks` **EXIT=0** — `tabelas=59`, `modulos=26` |
| 5/5 suítes (serial) | `unit` **OK (36 tests, 479 assertions)** · `feature` **OK (511 tests, 9.043 assertions)** · `full` **OK (547 tests, 9.522 assertions)** |
| Prova de isolamento final | aprovada (nenhuma porta publicada, rede `internal`, `gpros_grafica_backend` ausente da rede) |
| Resultado | **`steps_failed=0 suite_exit=0`** |

**Delta exato sobre a linha de base da F1-EXEC** (545 / 9.504): **+2 testes / +18 asserções** — o número exato dos dois casos de `GET /options` do §9. Nenhum teste removido, renomeado, marcado como `skip`/`incomplete` ou enfraquecido: a suíte só cresceu.

Evidências: `14-suites-oficiais.txt` (log integral do runner), `14b-suites-summary.txt` (resumo), `14c-tests-migrate-status.txt`, `16-phpunit-production-models.txt` (módulo isolado).

### 10.1 Incidente de protocolo (ambiente, não produto)

A primeira execução desta fase usou `infrastructure/tests/run-suites.sh **suites**`. Esse modo **não** sobe o MySQL de testes nem migra (o `case` só executa `prepare_common` + `prepare_runner` + `step_suites`), então as três suítes falharam imediatamente com `PDOException: SQLSTATE[HY000] [2002] php_network_getaddresses: getaddrinfo for gpros_grafica_tests_mysql failed` — **12 erros** em `unit`, **510** em `feature`, **522** em `full`, `suite_exit=2`.

- **Causa:** ambiente de testes desligado (o container `gpros_grafica_tests_mysql` estava parado), **não** defeito de código: nenhuma asserção foi executada, todos os erros são de conexão.
- **Correção:** reexecutar pelo fluxo completo (`all`), que sobe, isola, migra, provisiona, checa e então roda as suítes — resultado da §10.
- **Evidência preservada** em `13-suites-sem-infra-falha.txt` (registro do tropeço, para que a leitura do relatório não encontre depois um log órfão sem explicação) e pendência **`HOM01-P02`** (o modo `suites` deveria exigir/avisar que a stack precisa estar de pé).

### 10.2 O que a regressão cobre do recurso homologado

O `feature` inclui o `ProductionModelsModuleTest` inteiro (§9) e todas as suítes vizinhas que compartilham `productive.technical_sheets`, provisionamento de escopos, fichas técnicas, custo e comercial — nenhuma regressão apareceu. O `checks` do runner confirma `tabelas=59` no banco de testes, ou seja, a migration das seis tabelas está aplicada **também** no banco de testes (além do DEV do §6).

## §11. Riscos, pendências, contenção e veredito

### 11.1 Pendências (nenhuma bloqueia a homologação)

| ID | Tipo | Descrição | Encaminhamento |
|---|---|---|---|
| `HOM01-P01` | schema | as FKs `production_model_stage_resources_productive_resource_id_foreign` e `production_model_variables_production_model_revision_id_foreign` têm **63** caracteres (limite 64). Legais hoje, mas **1 caractere** de margem | qualquer rename futuro nessas tabelas/colunas precisa de nome explícito na FK (`->foreign(..., 'nome_curto')`) |
| `HOM01-P02` | infra | `run-suites.sh suites` não sobe/migra a stack de testes e falha com 510 erros de conexão (§10.1) | fazer o modo `suites` exigir a stack de pé (ou imprimir aviso explícito) — mudança em `infrastructure/tests`, fora do escopo desta fase |
| `HOM01-P03` | dados de DEV | o grupo do ator provisionado em DEV tem `delete = false` para `productive.technical_sheets` (medido no §8.3) | decidir se o provisionamento de DEV deve conceder `delete` (senão a exclusão de modelo nunca é homologável manualmente em DEV) |
| `HOM01-P04` | contrato | `GET /options` só devolve algo quando existe modelo `published`, e publicação é **`F2`** (inexistente). Em DEV o endpoint responde `{data: []}` | homologar `/options` com dado real **quando a F2 entrar**; hoje o filtro é provado por fixture (§9) |
| `HOM01-P05` | escopo | **nenhuma** escrita de negócio foi executada em DEV (decisão fundamentada no §8.4) | autorizar, se o Gerente quiser, uma rodada de escrita controlada com `delete` habilitado |
| `HOM01-P06` | processo | a árvore continua com **44** `M` + **317** `??` não commitados; o módulo, a migration e o teste da F1 estão **untracked** desde a F1-EXEC | separar o commit da F1 (mensagem sugerida no F1-EXEC §9) antes de abrir a F2 |
| `HOM01-P07` | produto | não existe frontend de modelos (`F3`/`F4`): `GET /options` ainda **não tem consumidor** | a cobertura acrescentada é a garantia de contrato que a F4 vai consumir |
| `HOM01-P08` | documentação de código | o docblock de `ProductionModelService::updateRevision` (`Services/ProductionModelService.php:261`) anuncia `PUT /production-models/{id}/revisions/{revisionId}/content`, mas a rota real é `PUT /{id}/revisions/{revisionId}` (`Routes/api.php:41`, confirmada no §8.1). **Comentário desatualizado, sem efeito de comportamento** | corrigir junto com a F2 (esta fase não altera código de produto) |

### 11.2 Riscos remanescentes

| Risco | Avaliação |
|---|---|
| Migration em ambiente de homologação/produção | **baixo** — puramente aditiva, seis `CREATE TABLE`, nenhum `ALTER`/`DROP`; o `down()` remove só as seis tabelas. Ainda assim, aplicar em homologação/produção é **ato de deploy**, não desta fase |
| Divergência DEV × banco de testes | **baixa** — o mesmo arquivo de migration foi aplicado nos dois (`batch 23` no DEV; `checks`=59 tabelas no banco de testes) e as 23 suítes verdes usam o segundo |
| Publicação acidental | **nula nesta fase** — não há endpoint de publicação; as guardas `draft_guard`/`published_guard` já existem no schema para quando a F2 chegar |
| Isolamento multiempresa | **coberto** por teste (`test_model_is_isolated_per_company`) e pelo smoke (`404` para id inexistente/de outra empresa) |
| Nomes de constraint no limite | ver `HOM01-P01` (sem efeito hoje) |

### 11.3 Declarações de contenção

- **Arquivo de produto:** **nenhum** tocado. O único arquivo de código alterado nesta fase é o **teste** `backend/tests/Feature/ProductionModelsModuleTest.php` (2 testes + 2 helpers, estritamente aditivos).
- **Prova de contenção:** `git status --porcelain` no fim tem **44** linhas ` M` e **318** `??`. As 44 ` M` são **idênticas** ao baseline (o `diff` das duas listas é vazio). As 318 `??` contra as 317 do §2 são explicadas por **um** item: este relatório (`docs/reports/GRAF-FT-MODELO-F1-HOM-01-EXEC.md`); a pasta de evidências já contava como **uma** entrada não rastreada no próprio baseline, e os arquivos criados dentro dela não alteram a contagem. Ou seja: **zero** arquivo rastreado modificado e **zero** arquivo de produto criado (`17-ambiente-final.txt`).
- **Sem** commit, push, deploy, build de imagem ou `frontend/`.
- **Sem** `F2`, `F3`/`F4`, `CB1-*`, `preview`, cálculo de custo do modelo, migration nova, permissão nova, mudança em `technical_sheet_*` ou em `database/migrations` (congelado).
- **Banco:** DEV migrado **uma vez** (ato de homologação autorizado pelo encargo) e **nenhum dado de negócio** criado, alterado ou apagado (`meta.total = 0` antes e depois; contagens do §7.4 idênticas). Banco de testes recebeu a migration pelo runner oficial.
- **Credenciais:** lidas de `~/.config/gpros-grafica-core/` (fora do repositório); nenhuma senha ou token impresso em evidência; o smoke imprime apenas método, rota e status.
- **Ambiente devolvido ao estado inicial:** **0** containers `gpros_grafica_*` vivos e **0** redes do projeto (`gpros_grafica_dev_network`/`gpros_grafica_tests_network` removidas pelo `down`), com os **6** volumes preservados (`gpros_grafica_dev_*` + `gpros_grafica_tests_mysql_data`) — `17-ambiente-final.txt`. **Diferença em relação ao baseline, declarada:** no §2 os containers existiam apenas *parados* (`Exited`); o `compose down` os **removeu** (comportamento padrão do `down`, sem `-v`) e o próximo `infrastructure/dev/dev-up.sh` os recria a partir dos mesmos volumes — nenhum dado foi perdido. Os containers legados de **outros produtos** (`gpros_nginx`, `gpros_mysql`, `gpros_backend`, … , parados há 2 meses) não foram tocados.

### 11.4 Índice de evidências

| Arquivo | Conteúdo |
|---|---|
| `01-baseline-git.txt` | HEAD, branch e `git status` completo antes de qualquer ação (44 `M` / 317 `??`) |
| `02-containers-antes.txt` | `docker ps -a`, volumes e redes antes da fase (tudo parado) |
| `03-teste-parado.txt` | parada do ambiente de testes (exclusão mútua DEV × TESTE) |
| `04-dev-up.txt` | subida do DEV pelo `dev-up.sh` (7 containers `Up`) |
| `05-baseline-dev-db.txt` | banco DEV antes da migration (53 tabelas, 109 migrations, dependências, contagens) |
| `06-nomes-constraints.txt` | nomes de constraint da migration e seus comprimentos |
| `07-tipos-id-pais.txt` | tipo do `id` das seis tabelas de destino das FKs |
| `08-migrate-dev.txt` | `migrate --force` no DEV (`DONE`, batch 23) |
| `09-integridade-seis-tabelas.txt` | integridade pós-migration (6 tabelas, 19 FKs, índices, contagens, colunas proibidas) |
| `10-route-list-dev.txt` | `route:list` do recurso — **9** rotas |
| `11-smoke-http-dev.txt` | smoke HTTP no DEV: 9 × 401 sem token + 200/404/405/422 autenticado, sem escrita |
| `11-smoke-http-dev.py` | roteiro do smoke (lê credenciais de fora do repositório em tempo de execução; nenhum segredo no arquivo) |
| `12-dev-down.txt` | parada do DEV antes da regressão (sem `-v`) |
| `13-suites-sem-infra-falha.txt` | execução pelo modo `suites` sem a stack de pé (§10.1) — ambiente, não produto |
| `14-suites-oficiais.txt` | log integral de `run-suites.sh all` |
| `14b-suites-summary.txt` | resumo do runner (`steps_failed=0 suite_exit=0`) |
| `14c-tests-migrate-status.txt` | `migrate:status` do banco de testes |
| `15-limite-nomes-constraints.txt` | análise do item 6 do dump 09 (nomes de 63 caracteres × limite 64) |
| `16-phpunit-production-models.txt` | módulo isolado: `OK (23 tests, 304 assertions)` |
| `16b-options-junit.txt` | JUnit dos dois casos de `GET /options`: **14** + **4** asserções (`errors=0`, `failures=0`, `skipped=0`) |
| `17-ambiente-final.txt` | estado final: 0 containers, 6 volumes, `M` idêntico ao baseline, HEAD inalterado |

### 11.5 Como reproduzir

```bash
# 0. DEV parado; stack de testes parada (mutuamente exclusivos)
# 1. subir o DEV
infrastructure/dev/dev-up.sh

# 2. aplicar a migration no DEV (idempotente: já aplicada, não roda de novo)
docker exec gpros_grafica_dev_backend php artisan migrate --force
docker exec gpros_grafica_dev_backend php artisan migrate:status | grep production_models

# 3. rotas + smoke (somente leitura)
docker exec gpros_grafica_dev_backend php artisan route:list --path=production-models
python3 docs/reports/evidence/GRAF-FT-MODELO-F1-HOM-01/11-smoke-http-dev.py

# 4. parar o DEV e rodar a regressão oficial
docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml \
  --env-file "$HOME/.config/gpros-grafica-core/dev/env.dev" down
infrastructure/tests/run-suites.sh all      # exige steps_failed=0 e suite_exit=0
```

O roteiro do smoke está preservado em `11-smoke-http-dev.py` (sem segredo algum no arquivo): ele lê `~/.config/gpros-grafica-core/core-credentials.json` **em tempo de execução**, fora do repositório, e imprime apenas método, rota e status — o resultado medido está em `11-smoke-http-dev.txt`.

### 11.6 Veredito

**APTO para homologação gerencial (`HOM-01`, R0).**

| Critério do encargo | Resultado |
|---|---|
| Migration aplicada no DEV e verificada | **APTO** — `DONE` em 1s, `batch 23`, 59 tabelas, 110 migrations (§6) |
| Seis tabelas íntegras (FKs, índices, unicidades, colunas proibidas) | **APTO** — 19 FKs, **8** restrições `UNIQUE` + índices de companhia conferidos, contagens preservadas, tabelas novas vazias (§7) |
| Nove endpoints presentes e respondendo | **APTO** — 9 rotas; 401 × 9 sem token; 200/404/405/422 autenticado (§8) |
| Cobertura de `GET /options` | **APTO** — 2 testes / 18 asserções, aditivos, no caminho de produto (§9) |
| Regressão | **APTO** — módulo `23/304`; `unit 36/479` · `feature 511/9.043` · `full 547/9.522`; `steps_failed=0 suite_exit=0` (§10) |
| Contenção | **APTO** — zero arquivo rastreado modificado, sem commit/push/deploy, ambiente devolvido ao estado inicial (§11.3) |

**Pendências abertas:** `HOM01-P01`…`P08` (§11.1) — todas de schema futuro, infraestrutura de teste, permissão de DEV, contrato da F2, escopo de escrita, higiene de commit, frontend e um docblock desatualizado; **nenhuma** bloqueia esta homologação nem exige refazer a F1.

**Próximo passo sugerido:** homologação gerencial deste relatório → commit isolado da F1 (`HOM01-P06`) → abrir a `F2` (publicação/arquivamento), que é quem dará dado real ao `GET /options` (`HOM01-P04`).
