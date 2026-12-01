# GRAF-COM-B1-HOM-ENV-02 — Provisionamento controlado do ambiente local

**Produto:** GPROS Gráfica · **Módulo:** Comercial (`GRAF-COM-B1`) · **Fase:** `HOM-ENV-02`
**Base obrigatória:** `docs/reports/GRAF-COM-B1-HOM-ENV-01-relatorio.md`, §9 (plano aprovado)
**Ambiente:** exclusivamente o Compose `gpros-grafica-dev` (containers `gpros_grafica_dev_*`)
**Banco:** `gpros_grafica_dev` (MySQL 8.0, container `gpros_grafica_dev_mysql`)
**Executor:** Cline (skill `senior-fullstack-developer`) · **Data:** 17/11/2026

| Controle | Valor |
|---|---|
| Objetivo | Aplicar **quatro** migrations já existentes (CB1-E01…E06) para desbloquear a homologação FE-01 |
| Veredito | **CONCLUÍDO — os 9 critérios de aceite atendidos** |
| STOP acionado | **Não** (um desvio de *protocolo de medição* do executor, D-1, sem efeito em dados) |
| Rollback executado | **Não** (não houve motivo; nenhum rollback automático previsto) |
| Migrations aplicadas | **4** (batches **16, 17, 18, 19**, uma por arquivo) |
| Migrations pendentes | **8 → 8** preservadas (lista no §6.2) |
| Arquivos de produto alterados | **0** (nenhum código, `.env`, config ou migration editado) |
| Commit / push / deploy | **Nenhum** |
| Âmbito não tocado | `FE-01-HOM-02`, B2, E07, E08 — **não iniciados** |

---

## §1 Estado inicial (medido antes de qualquer escrita)

Contexto conferido no §9.1 antes da primeira escrita:

| Verificação | Esperado (§9) | Medido | Situação |
|---|---|---|---|
| Containers do Compose `gpros-grafica-dev` | 7 `Up` | 7 `Up` (backend, frontend, mysql *healthy*, nginx, redis *healthy*, scheduler, worker) | **OK** |
| Porta publicada | só nginx `127.0.0.1:8090` | `127.0.0.1:8090->80/tcp` | **OK** |
| Versão do Laravel | 11.x | `Laravel Framework 11.51.0` | **OK** |
| `git rev-parse HEAD` | `20e2c6b` | `20e2c6bfea7acaf5685a3459e8d8f780c025f40c` | **OK** |
| `git status --porcelain` | 276 entradas | **276** (`39 M` + `237 ??`) | **OK** |

Linha de base do banco (§9.2), obtida por `SELECT` somente-leitura:

| Métrica | Esperado | Medido | Situação |
|---|---|---|---|
| `modules` | 22 | **22** | **OK** |
| `group_module_permissions` total | 62 | **62** | **OK** |
| concessões vivas do grupo 2 (gestor) | 18 | **18** | **OK** |
| `group_template_permissions` | 15 | **15** | **OK** |
| `migrations` | 96 | **96** | **OK** |
| `MAX(batch)` | 15 | **15** | **OK** |
| `technical_sheets` | 10 | **10** | **OK** |
| `technical_sheet_versions` | 12 (8 `active`) | **12** (8 `active`) | **OK** |
| `catalog_items` | 5 | **5** | **OK** |
| `companies` / `users` | 1 / 1 | **1 / 1** | **OK** |
| `migrate:status` | 96 `Ran` / 12 `Pending` | **96 / 12** | **OK** |
| `quote_item_configurations` + `…_choices` | ausentes | **0 de 2 existentes** | **OK** |

Módulos `commercial*` no estado inicial (4 linhas, todos sob o módulo raiz `commercial`, id **31**):

```
31  commercial               level 2  parent NULL  route NULL          order 2
32  commercial.customers     level 3  parent 31    route /clientes     order 1
33  commercial.catalog       level 3  parent 31    route /catalogo     order 2
34  commercial.categories    level 3  parent 31    route NULL          order 3
```

Nenhum dos dois escopos de custo (`commercial.configurations`, `commercial.cost_rules`) existia, o que confirma que a migration A era realmente necessária (e não um *no-op*).

---

## §2 Hashes SHA-256 dos quatro arquivos

Conferidos **no host** e **dentro do container** (bind mount `backend/` → `/var/www/html`) — idênticos, logo o arquivo executado é o arquivo do repositório:

| # | Arquivo | SHA-256 (host = container) |
|---|---|---|
| A | `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` | `b47566f75eb0f38f84e0668a33ae0b3b24fa2eb40943d046cd8cd24fe1047646` |
| B | `2026_11_04_120100_provision_commercial_cost_rules_permissions.php` | `b71ad6eeded457cc8171d0e1edaf7b172e4e26313149a297411b842fb09f9a1c` |
| C | `2026_11_05_120000_create_quote_item_configurations_table.php` | `bf27f87d4d9a5a41f09913c2cdab414f49dc7fa1b19e4d0c2c35b4b1df83d8db` |
| D | `2026_11_05_120100_create_quote_item_configuration_choices_table.php` | `46f24f52e83a95442deca021c7f200aa4bd415de53373e0b17f394a614a030b5` |

Os mesmos quatro hashes foram reconferidos **depois** da execução: **inalterados** — as migrations não foram editadas para “fazer passar”, e nenhum arquivo herdado foi tocado.


---

## §3 Backup e integridade

Gerado **antes** da primeira escrita, por `mysqldump` executado **dentro** do container `gpros_grafica_dev_mysql` e gravado **fora do repositório**:

| Item | Valor |
|---|---|
| Arquivo | `/tmp/gpros-hom-env02/gpros_grafica_dev-pre-batch16-20261117-120044.sql` |
| Tamanho | **204.550 bytes** |
| SHA-256 | `76d637cf586ed67d161e4c8a568107e70f6cc015ef9381859cee4cb530d751dd` |
| Comando | `mysqldump -uroot --single-transaction --routines --triggers --databases gpros_grafica_dev` |
| Credencial | lida do ambiente do container (`MYSQL_PWD`), **não transcrita** neste relatório |
| Retenção | preservado até o encerramento da homologação FE-01 (ver §12, P-2) |

Verificações de integridade (todas executadas, todas aprovadas):

| Verificação | Resultado |
|---|---|
| Arquivo existe e não está vazio | 204.550 bytes |
| Cabeçalho do banco | `CREATE DATABASE /*!32312 IF NOT EXISTS*/ \`gpros_grafica_dev\`` (**banco correto**) |
| Tabelas no dump | **44** `CREATE TABLE` = **44** tabelas no `information_schema` (nenhuma faltando) |
| Dados críticos presentes | 4 `INSERT INTO` para `modules`, `group_module_permissions`, `group_template_permissions`, `migrations` |
| Linhas de `modules` no dump | **22** (compatível com a linha de base) |
| Trailer do dump | `-- Dump completed on 2026-11-17 15:00:45` (**dump completo**, sem truncamento) |

> Restauração **não** foi executada nesta fase. O arquivo existe para o caso de catástrofe durante a homologação, conforme §9.1 do HOM-ENV-01.

---

## §4 Execução individual das migrations

Mecanismo oficial do produto (comando `migrate` sobrescrito, que resolve `database/migrations-core`), sempre **com `--path=<um arquivo>`**, sempre **com `--force`**, sempre no container `gpros_grafica_dev_backend`. Nenhuma chamada sem `--path`.

### §4.1 Migration A — escopos de navegação (`2026_11_04_120000`)

```
INFO  Running migrations.
2026_11_04_120000_provision_commercial_cost_scopes_navigation ... 48.98ms DONE
local.INFO: gpros.provision.commercial_navigation
  {"migration":"M-A","modules_created":2,"modules_updated":0,
   "modules_reactivated":0,"parent_module_created":0}
```

- **Batch 16**, um único arquivo.
- Contadores **exatamente** os previstos no §9.3: `modules_created = 2`, todo o resto **zero** (nada foi reativado nem alterado).
- **Nenhuma** linha de anomalia/`warning` na saída.
- `modules` 22 → **24**; linhas novas: **42** `commercial.configurations` (`order` 4) e **43** `commercial.cost_rules` (`order` 5), ambas `level 3`, `parent_id 31`, `is_active 1`, `is_permissionable 1`, **`route NULL`** — ou seja, os escopos existem para a matriz de perfis e **não** publicam item de menu.


### §4.2 Migration B — concessões do gestor (`2026_11_04_120100`)

```
INFO  Running migrations.
2026_11_04_120100_provision_commercial_cost_rules_permissions ... 22.35ms DONE
local.INFO: gpros.provision.commercial_navigation
  {"migration":"M-B","modules_reactivated":0,"template_rows":2,"managers_total":1,
   "managers_granted":2,"managers_skipped_no_parent":0,
   "managers_skipped_foreign_template":0}
```

- **Batch 17**, um único arquivo.
- `template_rows = 2` (camada 2), `managers_total = 1` (grupo **2**, `admin`), `managers_granted = 2` (camada 3), **0** saltos por pai ausente e **0** saltos por template estrangeiro.
- **Nenhuma** linha de anomalia. Nenhuma linha *soft-deleted* criada: `group_module_permissions` com `deleted_at` continua em **44**, o mesmo total do estado inicial.
- Concessões resultantes, com as mesmas flags do pai `commercial` (**1/1/1/1**):

| Módulo | Grupo 2 | Template 2 |
|---|---|---|
| `commercial.customers` | 1/1/1/1 | (pré-existente) |
| `commercial.catalog` | 1/1/1/1 | (pré-existente) |
| `commercial.categories` | 1/1/1/1 | (pré-existente) |
| **`commercial.configurations`** | **1/1/1/1** | **1/1/1/1** |
| **`commercial.cost_rules`** | **1/1/1/1** | **1/1/1/1** |


### §4.3 Migration C — `quote_item_configurations` (`2026_11_05_120000`)

`--pretend` executado primeiro (não escreve nada), para registrar o DDL pretendido:

```
⇂ create table `quote_item_configurations` (... `status` varchar(20) not null default 'draft', ...)
⇂ ... `..._company_id_foreign`                  ... references `companies` (`id`) on delete cascade
⇂ ... `..._catalog_item_id_foreign`             ... references `catalog_items` (`id`) on delete restrict
⇂ ... `..._technical_sheet_version_id_foreign`  ... references `technical_sheet_versions` (`id`) on delete restrict
⇂ ... `..._created_by_foreign`                  ... references `users` (`id`) on delete set null
⇂ ... `..._updated_by_foreign`                  ... references `users` (`id`) on delete set null
⇂ add index `quote_item_configurations_company_item_index`(`company_id`, `catalog_item_id`)
⇂ add index `quote_item_configurations_company_status_index`(`company_id`, `status`)
```

Aplicação real:

```
2026_11_05_120000_create_quote_item_configurations_table ... 845.25ms DONE
```

- **Batch 18**, um único arquivo; `migrations` 98 → **99**; tabela criada.
- `SHOW CREATE TABLE` confirmou **5 FKs** com as ações previstas (`CASCADE`, `RESTRICT`, `RESTRICT`, `SET NULL`, `SET NULL`) e `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci` — idêntico ao `--pretend`.

### §4.4 Migration D — `quote_item_configuration_choices` (`2026_11_05_120100`)

`--pretend` registrou 1 `create table` + 4 FKs + 1 `unique` + 1 índice, todos reconferidos no schema real:

```
2026_11_05_120100_create_quote_item_configuration_choices_table ... 291.18ms DONE
```

- **Batch 19**, um único arquivo; `migrations` 99 → **100**.
- Integridade: **4 FKs** (`company_id` → `companies` CASCADE; `quote_item_configuration_id` → `quote_item_configurations` CASCADE; `catalog_item_attribute_id` → `catalog_item_attributes` RESTRICT; `catalog_attribute_option_id` → `catalog_attribute_options` RESTRICT), `unique quote_item_configuration_choices_config_attribute_unique` e índice `quote_item_configuration_choices_company_attribute_index` presentes.

---

## §5 Critérios por etapa (checados antes de seguir para a próxima)

Nenhuma etapa avançou sem que **todos** os critérios da anterior estivessem aprovados:

| Etapa | Critério | Esperado | Medido | Situação |
|---|---|---|---|---|
| A | batch | 16, isolado | 16 (`…120000`) | **OK** |
| A | `modules` | 24 | 24 | **OK** |
| A | escopos criados | 2, `route NULL` | ids 42/43, `route NULL` | **OK** |
| A | anomalias | 0 | 0 | **OK** |
| B | batch | 17, isolado | 17 (`…120100`) | **OK** |
| B | `group_module_permissions` total | 64 | 64 | **OK** |
| B | concessões vivas grupo 2 | 20 | 20 | **OK** |
| B | `group_template_permissions` | 17 | 17 (todas no template 2) | **OK** |
| B | linhas *soft-deleted* novas | 0 | 0 (total segue 44) | **OK** |
| B | anomalias | 0 | 0 | **OK** |
| C | batch | 18, isolado | 18 | **OK** |
| C | tabela | `quote_item_configurations` | criada, 5 FKs, 2 índices | **OK** |
| C | `migrations` | 99 | 99 | **OK** |
| D | batch | 19, isolado | 19 | **OK** |
| D | tabela | `quote_item_configuration_choices` | criada, 4 FKs, `unique` + índice | **OK** |
| D | `migrations` | 100 | 100 | **OK** |

---

## §6 Contagens finais e status das migrations

### §6.1 Contagens (§9.7) — antes → depois

| Métrica | Antes | Depois | Esperado (§9.7) | Situação |
|---|---|---|---|---|
| `modules` | 22 | **24** | 24 | **OK** |
| `group_module_permissions` (total) | 62 | **64** | 64 | **OK** |
| concessões vivas do grupo gestor (id 2) | 18 | **20** | 20 | **OK** |
| `group_module_permissions` *soft-deleted* | 44 | **44** | inalterado | **OK** |
| `group_template_permissions` | 15 | **17** | 17 | **OK** |
| `migrations` | 96 | **100** | 100 | **OK** |
| `MAX(batch)` | 15 | **19** | 16…19 | **OK** |
| `technical_sheets` | 10 | **10** | preservado | **OK** |
| `technical_sheet_versions` | 12 (8 `active`) | **12** (8 `active`) | preservado | **OK** |
| `catalog_items` | 5 | **5** | preservado | **OK** |
| `companies` / `users` | 1 / 1 | **1 / 1** | preservado | **OK** |
| `quote_item_configurations` | ausente | **existe, 0 linhas** | criada e vazia | **OK** |
| `quote_item_configuration_choices` | ausente | **existe, 0 linhas** | criada e vazia | **OK** |

### §6.2 `migrate:status` final

**100 `Ran` / 8 `Pending`** (antes: 96 / 12). As **8** migrations restantes foram preservadas como pendentes, exatamente as previstas:

```
2026_11_05_120200_create_item_cost_effect_rules_table .............. Pending
2026_11_05_120300_create_item_cost_effect_rule_options_table ....... Pending
2026_11_05_120400_create_quote_item_cost_snapshots_table ........... Pending
2026_11_11_120000_create_pricing_policies_table .................... Pending
2026_11_11_120100_create_pricing_policy_versions_table ............. Pending
2026_11_11_120100_provision_commercial_pricing_policies_permission . Pending
2026_11_11_120200_create_pricing_policy_item_markups_table ......... Pending
2026_11_11_120300_create_quote_item_price_snapshots_table .......... Pending
```

Nenhuma delas foi executada, e nenhum `migrate` foi chamado sem `--path`.

---

## §7 Prova HTTP de leitura no CB1-E01

Executada porque **havia sessão de teste autorizada** (credenciais provisionadas do ambiente dev, gravadas **fora do repositório** em `~/.config/gpros-grafica-core/core-credentials.json`).

| Passo | Requisição | Resultado |
|---|---|---|
| 1 | `POST http://127.0.0.1:8090/api/v1/auth/login` (JSON com `email` + `password` do provisionamento) | **200**, envelope `{"data":{"token","user","company","needsPasswordChange":false}}` |
| 2 | `GET http://127.0.0.1:8090/api/v1/commercial/configurations/permissions` com `Authorization: Bearer <token>` | **200** |

Corpo da resposta do **CB1-E01** (íntegro, sem mascaramento — não contém dado sensível):

```json
{"data":{"view":true,"create":true,"update":true}}
```

Leitura do resultado: o escopo `commercial.configurations` **resolvia negado** antes da fase (módulo inexistente ⇒ `hasPermission` falso ⇒ `module.permission` → 403) e agora resolve **`view`/`create`/`update` = `true`** para o grupo gestor, pelo caminho real do middleware — prova de que a concessão da migration B está efetiva **em HTTP**, não apenas na tabela.

Higiene aplicada:

- A senha foi levada ao `curl` por arquivo temporário `chmod 600` (`payload-login.json`), **nunca** por argumento de linha de comando, e **removido** ao final da etapa.
- O token de acesso foi usado apenas em variável de shell e **não** foi transcrito; o arquivo de resposta do login (que o continha) foi **removido**. Não há token, senha ou hash de senha neste relatório.
- Única chamada de escrita em todo o procedimento: `POST /auth/login` (autenticação, não grava dado comercial). Nenhum `POST`/`PUT`/`DELETE` de negócio foi disparado.

---

## §8 Integridade estrutural das tabelas criadas

| Verificação | C | D |
|---|---|---|
| Tabela existe | sim | sim |
| Linhas (deve ser 0) | **0** | **0** |
| FKs | **5** | **4** |
| Índices | `PRIMARY`, `…_company_id_foreign`, `…_catalog_item_id_foreign`, `…_technical_sheet_version_id_foreign`, `…_created_by_foreign`, `…_updated_by_foreign`, `…_company_item_index`, `…_company_status_index` | `PRIMARY`, `…_company_id_foreign`, `…_configuration_foreign`, `…_attribute_foreign`, `…_option_foreign`, `…_config_attribute_unique`, `…_company_attribute_index` |
| Charset / engine | `utf8mb4` / `InnoDB` | `utf8mb4` / `InnoDB` |
| Ações de FK conferidas | CASCADE (company), RESTRICT (item, versão), SET NULL (created/updated) | CASCADE (company, configuração), RESTRICT (atributo, opção) |

Nenhum dado de catálogo, ficha técnica, versão, usuário, empresa ou concessão foi criado, alterado ou excluído por SQL manual: a única escrita no banco veio das quatro migrations.

---

## §9 Desvios, STOP e achados

### §9.1 STOP formalmente acionado

**Nenhum.** Não houve divergência de ambiente, de baseline, de hash, falha de backup, erro de migration, anomalia de concessão nem estado parcial. Nenhum rollback foi executado e nenhum se fez necessário.

### §9.2 D-1 — desvio de *protocolo de medição* do executor (sem efeito em dados)

Na verificação imediatamente após a migration C, duas medições (aplicação e consulta) foram disparadas **em paralelo**; a consulta venceu a corrida e leu o estado **anterior** (`migrations = 98`, tabela ausente) enquanto a migration ainda concluía (`845,25 ms`). A leitura foi repetida de forma **sequencial** e mostrou o estado correto (`batch 18`, `migrations = 99`, tabela criada, `SHOW CREATE TABLE` íntegro).

- **Natureza:** artefato de medição do executor, **não** de produto. Nenhuma escrita duplicada, nenhum estado parcial: `migrations` tem exatamente **4** linhas novas (batches 16–19), sem duplicata e sem linha órfã.
- **Correção de protocolo:** a partir daí, aplicação e verificação passaram a ser estritamente sequenciais (A, B, D foram medidas assim desde o início; C foi remedida).
- **Registro:** mantido aqui por transparência, porque a primeira leitura **seria** interpretada como STOP se não fosse reexaminada.

### §9.3 A-1 — onde as anomalias de provisionamento aparecem neste ambiente

O container do backend **não tem `backend/.env`** (o ambiente vem do processo, conforme §4.2 do HOM-ENV-01) e o canal de log resolve para `stderr`; `storage/logs/laravel.log` está **estagnado desde 22/10** e é de propriedade de `root`, portanto não recebe escrita. Consequência prática: as linhas `local.INFO`/`local.WARNING` de provisionamento **saem na saída do comando** (foram capturadas nas evidências), não em arquivo.

- **Efeito na fase:** nenhum — as duas linhas `local.INFO` de A e B foram lidas diretamente da saída, e **não** houve `WARNING`/anomalia em nenhuma das duas.
- **Encaminhamento:** o mesmo fato já registrado em `HOM-ENV-01` (§9.5) deve ser considerado pelo runbook; para auditoria em homologação/produção, o canal precisa apontar para arquivo ou para o coletor.

### §9.4 A-2 — migrations de provisionamento continuam não commitadas

As migrations **A** e **B** (e também **C**/**D**) seguem como `??`/`M` na árvore de trabalho: o banco está nos batches 16–19, mas `HEAD` (`20e2c6b`) **não** contém esses arquivos. Reproduzir este ambiente a partir do `HEAD` **não** reproduz o estado atual.

- **Risco:** perda do provisionamento em um `wipe`/reclone, e impossibilidade de outra pessoa reproduzir a homologação.
- **Encaminhamento:** commit das quatro migrations (pendência **P-1**), com o `up` exatamente nos hashes do §2.

---

## §10 Proibições — verificação item a item

| Proibição | Situação | Evidência |
|---|---|---|
| `migrate` sem `--path` | **não executado** | as 4 chamadas reais e as 2 de `--pretend` usaram `--path=database/migrations-core/<arquivo>` |
| `migrate:reset` / `fresh` / `refresh` | **não executados** | nenhuma chamada; `migrations` preservou as 96 linhas anteriores |
| `db:wipe`, `docker compose down -v` | **não executados** | containers seguem `Up`; banco com 100 migrations |
| Seeders | **não executados** | nenhum `db:seed`/`gpros:provision-core` na fase |
| SQL manual de escrita | **não executado** | somente `SELECT`, `SHOW CREATE TABLE` e `information_schema` |
| Reinício de containers | **não executado** | `docker ps` de abertura e de fechamento com os mesmos *uptimes* crescentes |
| Alteração de código/permissões avulsas | **não executada** | 4 migrations com SHA-256 inalterado; `git status` final = inicial |
| Dados comerciais de teste | **não criados** | as 2 tabelas novas com **0** linhas; nenhum `POST`/`PUT` de negócio |
| `commit` / `push` / `deploy` | **não executados** | `HEAD` = `20e2c6b` antes e depois |
| Início de `FE-01-HOM-02`, B2, E07, E08 | **não iniciado** | fase encerrada no relatório |

---

## §11 Estado do Git

| Momento | `git status --porcelain` | Composição | `HEAD` |
|---|---|---|---|
| Abertura | **276** | 39 `M` + 237 `??` | `20e2c6bfea7acaf5685a3459e8d8f780c025f40c` |
| Fechamento | **277** | 39 `M` + 238 `??` | `20e2c6bfea7acaf5685a3459e8d8f780c025f40c` |

- A **única** entrada nova é `?? docs/reports/GRAF-COM-B1-HOM-ENV-02-relatorio.md` — este relatório.
- **Nenhum** arquivo herdado foi alterado: `39 M` antes e depois, com os mesmos caminhos.
- As 4 migrations permanecem **não commitadas** (ver §9.4, A-2), exatamente como estavam: o hash de cada arquivo não mudou.
- Sem `commit`, `push` ou `deploy`. Nenhum arquivo de `frontend/`, `backend/app/`, `config/`, `composer.json`/`package.json` ou infraestrutura foi tocado.

---

## §12 Pendências

| ID | Pendência | Bloqueia | Encaminhamento |
|---|---|---|---|
| **P-1** | As 4 migrations (A–D) continuam fora do `HEAD`; o ambiente provisionado não é reproduzível a partir do repositório | Reprodução por terceiros e qualquer `wipe` | Commit das 4 migrations, com `up` idêntico aos hashes do §2 (mensagem sugerida: `feat(commercial): provisiona escopos de custo e tabelas de configuração de item (GRAF-COM-B1 HOM-ENV-02)`) |
| **P-2** | Backup em `/tmp/gpros-hom-env02/` (temporário por natureza) | Recuperação durante a homologação | Preservar até o encerramento do FE-01; se a homologação se estender, mover para `~/.config/gpros-grafica-core/backups/` com o `shasum` do §3 |
| **P-3** | Canal de log do dev vai para `stderr`; `storage/logs/laravel.log` está estagnado e é de `root` | Auditoria por arquivo de anomalias de provisionamento em homologação/produção | Configurar canal de arquivo/coletor antes do deploy (A-1) |
| **P-4** | O ambiente de testes (`testing`) não foi tocado: as suítes continuam com o banco de testes próprio | Nada nesta fase; a suíte oficial não foi executada porque nenhum código mudou | Rodar `infrastructure/tests/run-suites.sh suites` quando houver alteração de código na fase seguinte |
| **P-5** | `HOM01-P03` (prova de isolamento) segue encaminhada para o *harness* de testes, não para o dev | Homologação multiempresa | Executar `VerifiesCompanyIsolation` na fase de testes, não no banco de dev |
| **P-6** | E01 verificado apenas como **leitura de permissões**; nenhum fluxo de escrita (criar/editar configuração) foi exercitado | Homologação funcional do FE-01 | Deixar para `FE-01-HOM-02`, que é a fase autorizada para escrita de negócio |

---

## §13 Consumo de tokens e custo

**Limitação declarada:** o executor não tem medidor de tokens nem de custo monetário exposto pelo ambiente; qualquer número exato seria invenção. O que é verificável e fica registrado como base de rateio:

| Métrica observável | Valor |
|---|---|
| Chamadas de ferramenta nesta fase | ~24 (comandos de shell, leitura/edição do relatório, 1 consulta ao CodeGraph) |
| Comandos de shell executados | 20 lotes (0 com saída interativa pendente) |
| Arquivos de evidência produzidos | **23** em `/tmp/gpros-hom-env02/` (**312 KB**, incluindo o dump de 204.550 bytes) |
| Arquivos versionados criados | **1** (este relatório) |
| Arquivos versionados alterados | **0** |
| Retrabalho por erro | 1 (D-1, remedição de C) + 2 correções de comando do próprio executor (variável de shell não expandida em `zsh` e diretório de evidência ainda inexistente na primeira chamada) |

Não houve chamada a modelo externo, *script* pago, API de terceiro ou serviço cobrado por uso: o custo da fase é apenas o do próprio agente executor.

---

## §14 Declarações finais

1. As **quatro** migrations foram aplicadas **individualmente**, pelo mecanismo oficial do produto, na ordem exigida, cada uma no seu batch (**16, 17, 18, 19**).
2. Os **9 critérios de aceite** da SPEC foram atendidos e estão demonstrados por medição (§5, §6, §8).
3. **Nenhum** arquivo de código, configuração, migration, `.env`, seeder ou `frontend/` foi criado ou alterado; os hashes dos 4 arquivos executados são idênticos antes e depois.
4. **Nenhum** dado comercial de teste foi criado; as duas tabelas novas estão vazias e o catálogo/fichas técnicas estão preservados nas contagens originais.
5. **Nenhum** rollback, reset, `fresh`, `refresh`, `db:wipe`, seeder, SQL manual de escrita, reinício de container, `commit`, `push` ou `deploy` foi executado.
6. Nenhuma credencial, token, senha ou hash de senha aparece neste relatório; os artefatos temporários que as continham foram removidos.
7. O backup prévio permanece disponível em `/tmp/gpros-hom-env02/` com o SHA-256 registrado (§3).
8. **`FE-01-HOM-02`, B2, E07 e E08 não foram iniciados.** A fase encerra neste relatório.



