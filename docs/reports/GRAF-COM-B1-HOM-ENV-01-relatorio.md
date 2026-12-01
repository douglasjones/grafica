# GRAF-COM-B1 · HOM-ENV-01 — Diagnóstico do ambiente de provisionamento dos contratos comerciais (CB1-E01…E06)

| Item | Valor |
|---|---|
| **SPEC / entrega** | GRAF-COM-B1-HOM-ENV-01 |
| **Natureza** | **Diagnóstico somente leitura.** Nenhuma migration, escrita, correção, commit, build ou suíte |
| **Pergunta central** | Qual é o **procedimento correto e aprovado** para provisionar no ambiente de desenvolvimento local Docker os contratos comerciais **CB1-E01…E06** (migrations, módulos, permissões) — sem aplicar nada |
| **Ambiente auditado** | Docker Compose `gpros-grafica-dev` (`infrastructure/dev/docker-compose.dev.yml`), banco `gpros_grafica_dev` |
| **Data** | 17 de novembro de 2026 |
| **Commit base (HEAD)** | `20e2c6b` — *docs(commercial): consolidate cost rule HTTP and fixes evidence (C2)* |
| **Veredito** | **APTO A EXECUTAR — com plano de 4 arquivos, 4 execuções e backup prévio.** Nenhuma condição de STOP disparou. Três decisões gerenciais (D-1…D-3, §12) precisam ser tomadas **antes** de rodar |

---

## 0. Controle de revisão

| Revisão | Data | Conteúdo | Veredito |
|---|---|---|---|
| **R0** | 17/11/2026 | Diagnóstico integral ENV-01…ENV-07, plano operacional não executado, decisões e pendências | **APTO A EXECUTAR** (com D-1…D-3) |

**Convenção de leitura do documento** — cada afirmação recebe uma marca:

- **[F]** **Fato medido**: lido no arquivo, executado como consulta somente-leitura, ou observado no container. Reproduzível pelos comandos citados.
- **[I]** **Inferência**: dedução a partir do código/framework, **não** executada nesta fase. Declarada como tal para não virar fato por repetição.
- **[R]** **Recomendação**: proposta de engenharia, sujeita a decisão do Gerente.

---

## 1. Objetivo, escopo e natureza da entrega

O `GRAF-COM-B1-FE-01-HOM-01` registrou que a homologação de interface dos contratos comerciais parou porque, no banco de desenvolvimento, **os endpoints de configuração por item não existem**. Este diagnóstico responde **como** provisionar o que falta, **em que ordem**, **com qual comando oficial**, **o que exatamente cada arquivo escreve**, **qual é o estado real do banco** e **qual é o plano de reversão** — para que a execução posterior seja um ato autorizado de poucos minutos, e não uma descoberta em tempo real.

**O que este relatório entrega:** identificação do mecanismo oficial de migrations; análise arquivo a arquivo das 4 migrations de CB1-E01…E06; estado real (medido) do banco `gpros_grafica_dev`; modelo de permissão e procedimento de concessão; análise de impacto/idempotência/repetição/rollback; plano operacional com comandos prontos (**não executados**); análise da prova de isolamento multiempresa (`HOM01-P03`); riscos, decisões, pendências e parecer.

**Contratos cobertos** (`CB1-E01`…`CB1-E06`, conforme `GRAF-COM-B1-ARQ-02` §5.2, linhas 1264-1269):

| ID | Método | Rota real | Permissão |
|---|---|---|---|
| `CB1-E01` | `GET` | `/api/v1/commercial/configurations/permissions` | `commercial.configurations,view` |
| `CB1-E02` | `GET` | `/api/v1/commercial/configurations/options` | `commercial.configurations,view` |
| `CB1-E03` | `GET` | `/api/v1/commercial/configurations` | `commercial.configurations,view` |
| `CB1-E04` | `POST` | `/api/v1/commercial/configurations` | `commercial.configurations,create` |
| `CB1-E05` | `GET` | `/api/v1/commercial/configurations/{id}` | `commercial.configurations,view` |
| `CB1-E06` | `PUT` | `/api/v1/commercial/configurations/{id}` | `commercial.configurations,update` |

**[F]** Não há `DELETE` nesse grupo: o grupo `Route::prefix('api/v1/commercial/configurations')` (`app/Modules/Commercial/Routes/api.php:116-152`) declara exatamente `permissions`, `options`, `/`, `POST /`, `GET|PUT /{id}`, `POST /{id}/preview` (F5, permissão `update`) e `POST /{id}/copy` (F5, permissão `create`). Cada rota depende de **duas** condições no ambiente: (a) as duas tabelas novas existirem; (b) o perfil do usuário ter `commercial.configurations` com a habilidade correspondente.


---

## 2. Limites, contenções e o que **não** foi executado

| Contenção | Situação |
|---|---|
| Execução de migration (`migrate`, `--path`, `--force`, `--step`) | **Não executada.** Nenhum passo do plano foi rodado |
| Escrita de qualquer natureza no banco (`INSERT`/`UPDATE`/`DELETE`/`DDL`/`TRUNCATE`) | **Não executada.** Todas as consultas foram `SELECT`/`SHOW`/`information_schema` |
| Backup/restore, importação de dump | **Não executado** (o plano o inclui como pré-requisito, §9.3) |
| Alteração de código de produto, teste, configuração, infraestrutura, `frontend/` | **Nenhuma** |
| `migrate:reset`/`fresh`/`refresh`, `db:wipe`, `docker compose down -v` | **Não executados** e **proibidos** no plano (§9.10) |
| Suíte de testes, `tsc`, `next build`, roteiro CDP | **Não executados** — nada executável mudou |
| Credenciais | Nenhuma senha lida, impressa ou versionada; `DB_USERNAME` redigido nas saídas |
| Commit / push / deploy | **Nenhum** |
| Único arquivo criado nesta fase | Este relatório |

**Fora de escopo declarado:** aplicar as 12 migrations pendentes em bloco; provisionar dados de catálogo (atributos/opções — §11/A-3); implementar `CB1-E09`/`CB1-E11`/`F5`/`F6`/`F7`/`B2`; decidir as lacunas `D-0…D-9` do `GRAF-COM-B1-F4-HTTP-01`; criar segunda empresa (§10 apenas compara alternativas, sem criar dado).

---

## 3. Fontes e método

**CodeGraph (obrigatório pelo `AGENTS.md`):** `mcp__codegraph.codegraph_explore` foi consultado com nomes concretos (`CoreMigrationPaths CoreMigrateCommand ResolvesCoreMigrationPath ProvisionCoreCommand EnsureModulePermission PermissionService hasPermission`), para mapear o caminho de decisão de migração e de autorização **antes** de qualquer leitura direta. Índice considerado atualizado (`.codegraph/` presente; `HEAD` inalterado durante a fase). Ferramentas convencionais (`read_files`, `search_codebase`, `run_commands`) foram usadas **depois**, apenas para complementar o que o índice não devolve (conteúdo integral das migrations, saída real do MySQL).

**Arquivos lidos (íntegros):** `backend/bootstrap/app.php`; `backend/app/Support/Migrations/CoreMigrationPaths.php`; `backend/app/Console/Commands/Migrations/{CoreMigrateCommand,CoreStatusCommand,CoreRollbackCommand,CoreResetCommand,ResolvesCoreMigrationPath}.php`; `backend/app/Console/Commands/ProvisionCoreCommand.php`; `backend/app/Http/Middleware/EnsureModulePermission.php`; `backend/app/Modules/Permissions/Services/PermissionService.php`; `backend/app/Modules/Permissions/Services/MenuService.php` (filtro de menu); `backend/app/Modules/Auth/Middleware/CompanyContext.php`; `backend/tests/Support/VerifiesCompanyIsolation.php`; as 4 migrations de `2026_11_04_120000` a `2026_11_05_120100`; `vendor/laravel/framework/.../Database/{Connection.php,Migrations/Migrator.php}` (semântica de `--pretend`); `infrastructure/dev/docker-compose.dev.yml`; `infrastructure/dev/README.md`; `docker-compose.yml` da raiz (para provar que **não** é o ambiente em uso); `docs/reports/GRAF-COM-B1-FE-01-HOM-01-relatorio.md`.

**Medições executadas (somente leitura):** `docker ps` com rótulos de projeto Compose; `docker compose version`; `php artisan --version`; `php artisan migrate:status` no container `gpros_grafica_dev_backend`; `printenv` (ambiente do container); `SHOW CREATE TABLE` de `modules`, `group_module_permissions`, `group_template_permissions`, `migrations`; `SELECT` em `migrations`, `modules`, `groups`, `group_templates`, `group_module_permissions`, `group_template_permissions`, `companies`, `users`, `user_company_access`, `plans`, `catalog_items`, `catalog_item_attributes`, `catalog_attribute_options`, `technical_sheets`, `technical_sheet_versions` e `information_schema.tables`; `git log`, `git rev-parse`, `git status --porcelain`, `git diff --stat`.

---

## 4. ENV-01 — Mecanismo migratório oficial (qual é e como se chega nele)

### 4.1 O ambiente **não** é o `docker-compose.yml` da raiz

**[F]** O host executa **dois** stacks Docker distintos, e o rótulo de projeto Compose prova qual governa o desenvolvimento:

```
gpros_grafica_dev_*   → projeto gpros-grafica-dev  → infrastructure/dev/docker-compose.dev.yml   (7 serviços)
gpros_grafica_tests_mysql → projeto gpros-grafica-tests → infrastructure/tests/docker-compose.tests.yml
```

**[F]** O `docker-compose.yml` da raiz declara containers `gpros_mysql`/`gpros_backend`/`gpros_frontend` — **nenhum deles está em execução**; ele é herança do projeto de origem e o próprio `infrastructure/dev/README.md` (§2) e o cabeçalho do `docker-compose.dev.yml` registram: *“NÃO é o `docker-compose.yml` da raiz … aquele arquivo NÃO deve ser usado por este produto (SPEC GRAF-INF-DEF-01 §4.6)”*.

**[R]** Todo comando operacional desta fase (e das próximas) deve mirar o projeto `gpros-grafica-dev`. Usar a raiz apontaria para um MySQL inexistente e para outro volume.

### 4.2 Identidade do ambiente, medida em execução

**[F]** `docker exec gpros_grafica_dev_backend printenv`:

| Variável | Valor observado | Consequência |
|---|---|---|
| `APP_ENV` | `local` | `migrate` **não** pede confirmação de produção; `gpros:provision-core` está liberado |
| `APP_URL` | `http://127.0.0.1:8090` | entrada única pelo nginx (`gpros_grafica_dev_nginx`) |
| `DB_CONNECTION` | `mysql` | — |
| `DB_HOST` | `mysql` | resolução pela rede interna `gpros_grafica_dev_network` (MySQL **não** publica porta) |
| `DB_DATABASE` | `gpros_grafica_dev` | banco de desenvolvimento do produto |
| `LOG_CHANNEL` | `stderr` | `Log::info`/`Log::warning` das migrations saem no **stderr do processo** → aparecem na saída do `exec` e em `docker compose logs backend` |
| `QUEUE_CONNECTION` | `database` | worker consome a fila; irrelevante para migration |

**[F]** Esses valores vêm do **processo**, não de `backend/.env`: `Illuminate\Support\Env::getRepository()` monta o repositório com `$builder->immutable()->make()` (`vendor/laravel/framework/src/Illuminate/Support/Env.php:62`) e `LoadEnvironmentVariables` carrega o arquivo com `->safeLoad()` sobre esse repositório **imutável** (linhas 29 e 84-92) — chave já presente no ambiente **não** é sobrescrita. Os valores da tabela acima são, portanto, os do Compose (o que também foi medido diretamente), o que garante que nenhum comando “vaze” para outro banco.

### 4.3 O comando: `migrate` do produto, não o do framework

**[F]** `backend/bootstrap/app.php:42-50` registra cinco comandos que **sobrescrevem** os do Laravel:

```
CoreMigrateCommand      → nome Artisan: migrate
CoreResetCommand        → nome Artisan: migrate:reset
CoreRollbackCommand     → nome Artisan: migrate:rollback
CoreStatusCommand       → nome Artisan: migrate:status
CoreMakeMigrationCommand→ nome Artisan: make:migration
```

**[F]** Cada um estende o comando do framework e usa o trait `ResolvesCoreMigrationPath`, que substitui `getMigrationPaths()` por `CoreMigrationPaths::resolve($this->option('path'), $this->usingRealPath(), $this->migrator->paths())`.

**[F]** `CoreMigrationPaths::resolve()` (linhas 65-84):

- **sem `--path`** → `[core()]` + caminhos registrados no `Migrator`, cada um passando por `guard()`; `core()` = `base_path('database/migrations-core')`;
- **com `--path`** → cada valor vira `base_path($path)` (relativo) ou o próprio caminho (absoluto real), passado por `guard()`;
- `guard()` compara com `base_path('database/migrations')` e **lança `RuntimeException`** com `LEGACY_REFUSED_MESSAGE` se for o diretório legado.

**[F]** `--path` aceita **arquivo** ou diretório: o valor atravessa `realpath()`, e o `Migrator` trata caminhos terminados em `.php` como arquivo único (`$this->files->glob($path.'/*_*.php')` só é usado para diretórios). **É isso que permite aplicar uma migration por vez** sem sair do comando oficial.

### 4.4 O registro é **um só**

**[F]** `SHOW CREATE TABLE migrations`: `id`, `migration`, `batch` — tabela única, `AUTO_INCREMENT=99`, **96 linhas**. Ambos os diretórios compartilham o mesmo repositório; a separação é **só de diretório**, não de tabela.

**[F]** Estado do repositório de migrations: `migrations-core` com **108 arquivos**; `database/migrations` com **87 congeladas** (recusadas por `guard()`); **96 registradas**, **0 órfãs** (nenhum registro sem arquivo correspondente em `migrations-core`) ⇒ **12 pendentes**, e nenhuma aplicação parcial.

**[F]** Granularidade de batch: cada **execução** de `migrate` cria **um** batch com todos os arquivos aplicados nela. Logo `--path=<um arquivo>` ⇒ **batch 1:1 com o arquivo** (16, 17, 18, 19 no plano de §9), o que dá reversão cirúrgica por arquivo.

### 4.5 O procedimento já documentado no repositório

**[F]** `infrastructure/dev/README.md` §5 registra que a inicialização do schema é **passo manual autorizado** e oferece exatamente dois comandos:

```bash
$DC exec backend php artisan gpros:provision-core      # provisionamento do núcleo (catálogo, template, gestor)
$DC exec backend php artisan migrate --force           # apenas o schema versionado
```

**[F]** `$DC` é definido no mesmo README §4:

```bash
export DC="docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml --env-file $HOME/.config/gpros-grafica-core/dev/env.dev"
```

**[F]** O `--env-file` existe no host (`~/.config/gpros-grafica-core/dev/env.dev`, permissão `600`) e declara exatamente quatro variáveis: `DEV_APP_KEY`, `DEV_HTTP_PORT` (**8090**), `DEV_MYSQL_APP_PASSWORD` e `DEV_MYSQL_ROOT_PASSWORD` — nomes verificados; os dois segredos **não** foram transcritos para este relatório. `docker compose` é **v5.0.2** (Docker 29.2.1), e a porta publicada é só a do nginx (`127.0.0.1:8090`).

**[I]** Consequência para esta entrega: **não é preciso inventar procedimento**. O caminho aprovado é `$DC exec backend php artisan migrate …`; o que falta é **estreitar** o `migrate` para os 4 arquivos de CB1-E01…E06, porque o `migrate` puro aplicaria **12** (ver §8.4 e D-1).


---

## 5. ENV-02 — Análise arquivo a arquivo das quatro migrations

As quatro estão `Pending` e **não** foram aplicadas. A ordem dos nomes de arquivo é a ordem correta de execução (A → B → C → D), e cada uma depende da anterior pelo conteúdo, não pelo timestamp.

### 5.1 Quadro-resumo

| # | Arquivo (`database/migrations-core/`) | Tipo | Escreve em | `down()` | Idempotente? |
|---|---|---|---|---|---|
| **A** | `2026_11_04_120000_provision_commercial_cost_scopes_navigation.php` | provisionamento (camada 1) | `modules` | **vazio** (R1: reversão não destrutiva) | **Sim** (insert-if-absent + update só de campos canônicos) |
| **B** | `2026_11_04_120100_provision_commercial_cost_rules_permissions.php` | provisionamento (camadas 2 e 3) | `group_template_permissions`, `group_module_permissions` | **vazio** | **Sim** (insert-if-absent nas duas camadas) |
| **C** | `2026_11_05_120000_create_quote_item_configurations_table.php` | schema (DDL) | nova tabela `quote_item_configurations` | `dropIfExists` | **Não** (`Schema::create` falha se a tabela existir) |
| **D** | `2026_11_05_120100_create_quote_item_configuration_choices_table.php` | schema (DDL) | nova tabela `quote_item_configuration_choices` | `dropIfExists` | **Não** (idem) |

### 5.2 M-A — `provision_commercial_cost_scopes_navigation`

**Objetivo [F]:** garantir os dois **escopos de permissão** de custo comercial como módulos de **nível 3** sob `commercial`:

| slug | nome | `order` | `route` | `is_active` |
|---|---|---|---|---|
| `commercial.configurations` | Configurações de item | 4 | **`NULL`** (de propósito) | preservado; **nunca** reativa |
| `commercial.cost_rules` | Regras de custo | 5 | **`NULL`** (de propósito) | preservado; **nunca** reativa |

**Por que `route = NULL` [F]:** `MenuService::getUserMenu` monta o menu com `is_active = 1` **e** (`level <= 2` **ou** (`level = 3` **e** `route NOT NULL`)) — módulos de nível 3 sem rota existem **apenas** para a matriz de perfis (`users.cadastro`, `settings.cnpjs` seguem o mesmo padrão). Consequência: aplicar M-A **não altera a barra lateral** de nenhum usuário; altera a **matriz de perfis**.

**Fluxo [F]:**

1. **R0 — early return.** Se `modules` está vazia, não escreve nada e retorna (base sem catálogo).
2. **Bootstrap da raiz** (H2-P02/A1, FIX-01). Se o catálogo é **inicial** (nenhuma das três testemunhas `dashboard`/`adm`/`cpanel` existe), cria a raiz `commercial` na mesma transação, conta em `parent_module_created` e registra `parent_module_bootstrapped`. **Não se aplica a este banco** (§6.2: `commercial` = id 31, já provisionado).
3. **P3.** Catálogo provisionado **sem** a raiz `commercial` → `RuntimeException`, nada é escrito.
4. **P5a/P5b.** Slug ocupado por **outro pai** → `RuntimeException`, sem escrever nada; nunca “adota” módulo de outro lugar.
5. **Insert/update.** Escopo inexistente → `INSERT`; existente → `UPDATE` de nome/ícone/ordem (nunca `is_active`).
6. **Log.** Uma linha `Log::info('gpros.provision.commercial_navigation', …)` com contadores (DP-SC-07).

**[F] Efeito esperado no banco atual:** `modules` 22 → **24** linhas; `modules_created = 2`; `modules_updated = 0`; `parent_module_created = 0`; `modules_reactivated = 0`; nenhuma linha `…_anomaly` (isto é, `anomalies = []`).

**[F] `down()` é vazio** — decisão R1/R6 do F2-08 §3.3: reverter o **registro** sem destruir concessões já feitas por administradores. Reversão funcional = `is_active = 0` (A2) ou restauração do dump (§9.3).


### 5.3 M-B — `provision_commercial_cost_rules_permissions`

**Objetivo [F]:** conceder os dois escopos em **duas camadas**, sem tocar em nenhum outro perfil:

- **Camada 2 — template `admin`** (`group_templates.slug = 'admin'`): 1 linha por escopo em `group_template_permissions`, insert-if-absent. Efeito: **empresas criadas no futuro** a partir desse template já nascem com os escopos (`cloneActiveTemplatesToCompany`).
- **Camada 3 — grupo gestor (G-4R):** identificação **por nome *e* template** — `LOWER(name) IN ('admin','administrador')` **e** (`group_template_id` = template admin **ou** `NULL`), apenas grupos **vivos**, lidos com `get()` (nunca `first()`), copiando as flags do **pai** (`commercial`). A checagem de existência **ignora `deleted_at`**, para não colidir com `uq_group_module_permissions_group_module` (§6.5).

**Ordem interna e desfechos [F]:**

| Situação | Desfecho |
|---|---|
| raiz `commercial` ausente | **`RuntimeException`** dentro da transação → nada é escrito e a migration **não** é registrada |
| raiz com `level != 2` | anomalia `parent_level_anomalous` (segue) |
| escopos ausentes (M-B antes de M-A) | anomalia `scope_modules_absent` + `return` (nenhuma concessão órfã) |
| nenhum gestor, existindo grupos | anomalia `no_manager_group` (segue) |
| gestor sem linha do pai | `managers_skipped_no_parent` + anomalia `manager_without_parent_row` |
| gestor com template estranho | `managers_skipped_foreign_template` + anomalia `manager_foreign_template` |

Anomalias → **um** `Log::warning('gpros.provision.commercial_navigation_anomaly')`; sempre, ao final, **um** `Log::info('gpros.provision.commercial_navigation')` com `template_rows`, `managers_total`, `managers_granted`, `managers_skipped_no_parent`, `managers_skipped_foreign_template`, `modules_reactivated = 0`.

**[F] Contadores esperados neste banco:** `template_rows = 2`, `managers_total = 1`, `managers_granted = 2`, ambos os `skipped = 0`, `anomalies = []`.

**[F] `down()` é vazio** — mesma razão de A.

### 5.4 M-C — `create_quote_item_configurations_table`

**[F]** `Schema::create('quote_item_configurations')` com:

- `id`; `company_id` → `companies` **`cascadeOnDelete`**;
- `catalog_item_id` → `catalog_items` **`restrictOnDelete`**;
- `technical_sheet_version_id` → `technical_sheet_versions` **`restrictOnDelete`**;
- `status` varchar(20) default `draft`; `width_m`/`height_m` decimal(10,4) nullable; `linked_to_quote_item` boolean default `false`;
- `created_by`/`updated_by` → `users` `nullOnDelete`; `archived_at` nullable; `created_at`/`updated_at`;
- índices `quote_item_configurations_company_item_index` (`company_id`,`catalog_item_id`) e `quote_item_configurations_company_status_index` (`company_id`,`status`).

**[F]** Todas as tabelas referenciadas **existem** no banco (§6.4) ⇒ a DDL é aplicável sem dependência pendente.

### 5.5 M-D — `create_quote_item_configuration_choices_table`

**[F]** `Schema::create('quote_item_configuration_choices')` com `id`; `company_id` → `companies` (**`cascadeOnDelete`**); `quote_item_configuration_id` → `quote_item_configurations` (**`cascadeOnDelete`**, FK nomeada `quote_item_configuration_choices_configuration_foreign`); `catalog_item_attribute_id` → `catalog_item_attributes` (**obrigatório**, `restrictOnDelete`); `catalog_attribute_option_id` → `catalog_attribute_options` (**nullable**, `restrictOnDelete`); `value_text` (255, nullable), `value_number` decimal(15,4) nullable, `value_boolean` nullable, `created_at`/`updated_at`; `unique(quote_item_configuration_id, catalog_item_attribute_id)` = `quote_item_configuration_choices_config_attribute_unique`; índice `quote_item_configuration_choices_company_attribute_index` (`company_id`,`catalog_item_attribute_id`).

**[F]** Depende de **C** (FK para `quote_item_configurations`) e das tabelas de catálogo de atributos (existem, mas vazias — §11/A-3).

### 5.6 O que **não** está nessas quatro migrations

**[F]** Não há, em nenhuma das quatro: criação de usuário, alteração de empresa, alteração de outro perfil, `DELETE`, `TRUNCATE`, mudança de coluna de tabela existente, seeder, dependência nova ou `frontend/`. M-A escreve **somente** `modules`; M-B **somente** as duas tabelas de concessão; C/D **somente** duas tabelas novas.


---

## 6. ENV-03 — Estado real do banco de desenvolvimento (medido, 17/11/2026)

### 6.1 Identidade

**[F]** Um único banco de desenvolvimento: container `gpros_grafica_dev_mysql` (imagem `mysql:8.0`, versão **8.0.46**), volume `gpros_grafica_dev_mysql_data`, banco `gpros_grafica_dev`, **sem porta publicada** (acesso só por `docker exec`). Um único `mysqldump` disponível dentro do container (necessário ao backup de §9.3).

**[F]** Conteúdo: **1 empresa** (`id=2`, “GPROS Gráfica (Teste)”, CNPJ `11222333000181`, `status = 'active'`, sem soft delete), **1 usuário** (`id=2`), **1 acesso** usuário↔empresa (`user_company_access` id 3: user 2 → company 2, `is_active = 1`), **4 grupos** (1 vivo: id 2 “Administrador”), **3 templates** de perfil (`admin` id 2, `financeiro` id 3, `colaborador` id 4), **2 planos** (`essencial` id 2, `enterprise` id 3).

### 6.2 Módulos

**[F]** `modules` = **22 linhas**. Árvore comercial hoje:

| id | parent | nível | slug | nome | `is_active` | `order` | `route` |
|---|---|---|---|---|---|---|---|
| 31 | — | 2 | `commercial` | Comercial | 1 | 2 | `NULL` |
| 32 | 31 | 3 | `commercial.customers` | Clientes | 1 | 1 | `/clientes` |
| 33 | 31 | 3 | `commercial.catalog` | Catálogo | 1 | 2 | `/catalogo` |
| 34 | 31 | 3 | `commercial.categories` | Categorias | 1 | 3 | `NULL` |

**[F]** Os dois escopos de custo **não existem**. `modules` **não tem** `deleted_at` (só `is_active`) e o `slug` é único (`modules_slug_unique`) — fatos que tornam o passo “insert-if-absent” de M-A suficiente e sem risco de duplicidade.

### 6.3 Migrations

**[F]** `migrations` = **96 registradas**, último batch **15**. `migrations-core` = **108 arquivos** ⇒ **12 pendentes**, exatamente:

| # | Pending | Tabela criada | Escopo desta entrega |
|---|---|---|---|
| 1 | `2026_11_04_120000_provision_commercial_cost_scopes_navigation` | — (módulos) | **SIM (A)** |
| 2 | `2026_11_04_120100_provision_commercial_cost_rules_permissions` | — (concessões) | **SIM (B)** |
| 3 | `2026_11_05_120000_create_quote_item_configurations_table` | `quote_item_configurations` | **SIM (C)** |
| 4 | `2026_11_05_120100_create_quote_item_configuration_choices_table` | `quote_item_configuration_choices` | **SIM (D)** |
| 5 | `2026_11_05_120200_create_item_cost_effect_rules_table` | `item_cost_effect_rules` | não (`CB1-E09`) |
| 6 | `2026_11_05_120300_create_item_cost_effect_rule_options_table` | `item_cost_effect_rule_options` | não (`CB1-E09`) |
| 7 | `2026_11_05_120400_create_quote_item_cost_snapshots_table` | `quote_item_cost_snapshots` | não |
| 8 | `2026_11_11_120000_create_pricing_policies_table` | `pricing_policies` | não |
| 9 | `2026_11_11_120100_create_pricing_policy_versions_table` | `pricing_policy_versions` | não |
| 10 | `2026_11_11_120100_provision_commercial_pricing_policies_permission` | — (concessão) | não |
| 11 | `2026_11_11_120200_create_pricing_policy_item_markups_table` | `pricing_policy_item_markups` | não |
| 12 | `2026_11_11_120300_create_quote_item_price_snapshots_table` | `quote_item_price_snapshots` | não |

**[F]** **0 registros órfãos** (nenhuma linha em `migrations` sem arquivo correspondente em `migrations-core`) ⇒ **não há aplicação parcial** a reconciliar; o estado é “nada aplicado, nada perdido”.

### 6.4 Tabelas

**[F]** `information_schema.tables`: **9 das 9** tabelas das migrations pendentes estão **ausentes** (`quote_item_configurations`, `quote_item_configuration_choices`, `item_cost_effect_rules`, `item_cost_effect_rule_options`, `quote_item_cost_snapshots`, `pricing_policies`, `pricing_policy_versions`, `pricing_policy_item_markups`, `quote_item_price_snapshots`). Nenhuma tabela órfã com nome dessas famílias.

**[F]** Alvos de FK de C e D **existem**: `companies`, `users`, `catalog_items` (**5 linhas**), `technical_sheet_versions` (**12 linhas**, das quais **8 com `status='active'`**), `technical_sheets` (**10**), `catalog_item_attributes` (**0 linhas**), `catalog_attribute_options` (**0 linhas**).

**[F]** As 4 linhas `commercial.*` do grupo 2 estão hoje **todas** com `can_view = can_create = can_update = can_delete = 1` — é esse conjunto de flags que M-B copia para os dois escopos novos (herdando do pai `commercial`, que também está `1/1/1/1`).

### 6.5 Permissões

**[F]** Grupos: apenas **`id=2` “Administrador”** está vivo (empresa 2, `group_template_id = 2` = template `admin`, `is_active = 1`). Os outros três (`2920`, `3253`, `3254`) têm `deleted_at` preenchido — inclusive dois perfis de QA (`QA-R11 Perfil …`). M-B filtra por `whereNull('deleted_at')` ⇒ **nenhum deles é candidato a gestor**.

**[F]** `group_module_permissions`: **62 linhas** no total, assim distribuídas — **18 vivas** para o grupo 2 (`Administrador`) e **44 já soft-deleted**, todas de dois perfis de QA (`3253`, `3254`, 22 cada) que também estão soft-deleted. Para o grupo 2, **0 linhas soft-deleted** ⇒ não há revogação explícita prévia que M-B possa colidir ou reviver.

**[F]** `group_template_permissions`: **15 linhas** para o template 2 e **nenhuma** para os escopos de custo.

**[F]** Índices relevantes: `uq_group_module_permissions_group_module` **único em (`group_id`,`module_id`)** — repetir a concessão daria erro de duplicidade, e é precisamente por isso que M-B consulta a existência **ignorando `deleted_at`** (se houvesse linha *trashed*, ela seria reutilizada/ignorada em vez de recriada). `uq_template_module` único em (`group_template_id`,`module_id`) — mesma lógica na camada 2.

### 6.6 Conclusão do estado

**[F]** O banco está em estado **limpo e consistente**: provisionamento de núcleo concluído (`commercial` e o perfil gestor existem), nenhuma tabela comercial nova criada, nenhuma migration em estado parcial. **[I]** É o melhor cenário possível para aplicar A→B→C→D: nenhum caminho de “reconciliação” precisa ser percorrido.


---

## 7. ENV-04 — Modelo de permissão e procedimento de concessão

### 7.1 As duas condições cumulativas de um `200`

**[F]** Toda rota de `ItemConfigurationController` passa por `module.permission:commercial.configurations,{ability}` → `EnsureModulePermission::handle()` (linhas 18-48), que exige, nesta ordem:

1. usuário autenticado **com `group_id`** e `company_id` no token (senão `403 {"message":"Forbidden"}`);
2. **módulo existente e ativo**: `Module::where('slug', …)->where('is_active', true)->first()` (senão `403 {"message":"Forbidden"}`);
3. `role_required` do módulo atendido (nos dois escopos de custo é `NULL` ⇒ **não** restringe);
4. `PermissionService::hasPermission($companyId, $groupId, $slug, $ability)` (senão `403 {"message":"Você não possui permissão para acessar esta funcionalidade."}`).

**[R] Isso dá um diagnóstico gratuito na verificação:** as duas mensagens são **diferentes**. `"Forbidden"` = escopo **não provisionado** (migration A não aplicada); *“Você não possui permissão…”* = escopo provisionado e **concessão ausente**. É possível distinguir as duas causas sem consultar o banco.

### 7.2 A “habilidade” é coluna, não registro

**[F]** `hasPermission` começa por `permissionColumn($action)`; `null` ⇒ `false`. As habilidades aceitas são exatamente quatro: `view` → `can_view`, `create` → `can_create`, `update` → `can_update`, `delete` → `can_delete`.

**[F]** Consequência direta: **não existe registro individual de “skill”**. A dupla (slug do módulo, habilidade) resolve para **uma coluna booleana** da linha `(company_id, group_id, module_id)` em `group_module_permissions`. Não há tabela de funcionalidades por perfil a “cadastrar”, nem seeder de habilidades a rodar: provisionar o **módulo** (A) + **uma linha** com as flags (B) já habilita todas as combinações do contrato.

### 7.3 Ordem de resolução efetiva

**[F]** `PermissionService::hasPermission` (linhas 546-585):

1. coluna válida? (senão `false`);
2. módulo existe e `is_active`? (senão `false`);
3. **concessão viva** daquele módulo para o grupo ⇒ devolve a coluna;
4. **revogação explícita** (`hasRevokedPermission`, linha *soft-deleted*) do módulo ⇒ `false` (prevalece sobre a herança — correção F3-SC-R06);
5. **herança do pai** (`parent_id`) ⇒ devolve a coluna do pai;
6. nada disso ⇒ `false`.

**[F]** **Não há atalho de superadmin nem de administrador de tenant dentro de `hasPermission`.** O único portão adicional de papel é o `role_required` do módulo, avaliado no middleware — e os dois escopos de custo nascem com `role_required = NULL`. Portanto, **um administrador de empresa sem a linha de concessão é negado exatamente como qualquer outro usuário**; é isso que explica o `403` observado no `FE-01-HOM-01`.

### 7.4 Como a concessão chega ao perfil gestor — e por que ela **não** pode ser feita pela tela

**[F]** `PermissionService::saveGroupPermissions` (chamado por `PUT /api/v1/groups/{id}/permissions`) e as demais escritas de perfil começam por `guardAdministratorGroup($group)`, que faz:

```php
if ($templateSlug === 'admin' || in_array($groupName, ['admin','administrador'], true)) {
    abort(422, 'O perfil Administrador não pode ser alterado ou removido.');
}
```

**[F]** O único perfil vivo deste banco é **`id=2`, nome “Administrador”, `group_template_id=2` (template `admin`)** ⇒ **as duas condições de proteção são verdadeiras**. Logo:

- `PUT /groups/2/permissions` responde **422** — a tela Perfis **não** consegue marcar os escopos novos;
- a concessão **tem** de vir de **migration** (M-B, camada 3) — e é exatamente o que ela faz;
- **[R]** se, em algum momento, a concessão precisar ser alterada, o caminho é uma **nova migration autorizada**, não a tela. Conceder ao Administrador por SQL avulso criaria divergência entre banco e contrato versionado.

### 7.5 Procedimento de concessão, consolidado

| Camada | Mecanismo | Alvo | Nesta fase |
|---|---|---|---|
| 1 — escopo | migration **A** | `modules` (2 linhas nível 3) | aplica |
| 2 — template | migration **B** | `group_template_permissions` do template `admin` | aplica |
| 3 — perfil gestor | migration **B** | `group_module_permissions` do grupo 2 | aplica |
| 4 — demais perfis | tela Perfis (`PUT /groups/{id}/permissions`) | grupos não protegidos | **nenhuma ação necessária** |

**[F]** Não há passo manual de concessão no plano: com a árvore atual (§6.2) e o perfil gestor único (§6.5), a camada 3 resolve o acesso do Administrador **sem intervenção humana** e sem tocar em nenhum outro perfil.


---

## 8. ENV-05 — Impacto, idempotência, repetição e rollback

### 8.1 Impacto por entidade

| Entidade | A | B | C | D |
|---|---|---|---|---|
| `companies` | não toca | não toca | só FK | só FK |
| `users` | não toca | não toca | FK opcional | não toca |
| `groups` | não toca | **só lê** (filtro de gestor) | não toca | não toca |
| `group_templates` | não toca | **só lê** (`slug = admin`) | não toca | não toca |
| `modules` | **+2 linhas** | **só lê** | não toca | não toca |
| `group_template_permissions` | — | **+2 linhas** | — | — |
| `group_module_permissions` | — | **+2 linhas** (grupo 2) | — | — |
| tabelas novas | — | — | **+1** | **+1** |

**[F]** Nenhuma linha existente é apagada, nenhuma coluna de tabela existente é alterada, nenhum outro perfil recebe ou perde acesso. O único efeito visível fora do módulo comercial é a matriz de perfis passar a exibir dois escopos novos.

### 8.2 Idempotência real (medida no código)

- **A** — `insert` quando o slug não existe, `update` de `name`/`route`/`icon`/`order` quando existe, **nunca** `is_active`. Reexecutar após rollback produz exatamente os mesmos contadores. **[F]**
- **B** — `insert-if-absent` nas **duas** camadas, checando existência **ignorando `deleted_at`**; nunca `UPDATE` de flags. Reexecutar é seguro. **[F]**
- **C/D** — `Schema::create`; reexecutar **sem** rollback falha com *table already exists*. **[I]** comportamento padrão do framework, não escolha do produto.

**[R]** A e B toleram repetição; C e D exigem rollback antes de nova tentativa. Se C falhar no meio, o caminho é `migrate:rollback --path=<C> --step=1` (ou `DROP TABLE` + remoção da linha de `migrations`, **apenas com autorização**) — nunca “rodar de novo em cima”.

### 8.3 Estado parcial: como se sai

**[I]** MySQL **não** tem DDL transacional. A e B são DML e estão em `DB::transaction` (atômico): se falharem, nada fica escrito e nada é registrado. C e D são `CREATE TABLE` únicos: falha ⇒ tabela não criada **e** migration não registrada.

**[F]** Como não há nenhum registro órfão (§6.3), hoje **não existe** estado parcial a reconciliar: qualquer falha futura parte de um estado conhecido e o `migrate:status` volta a mostrá-la como `Pending`.

### 8.4 O `migrate` puro aplicaria 12, não 4

**[F]** `$DC exec backend php artisan migrate` (ou `migrate --force`, como sugere o README §5) pega **todos** os pendentes: além das 4 desta entrega, as 8 de `CB1-E09`, snapshots de custo e políticas de preço (§6.3, itens 5-12), criando 7 tabelas fora do escopo da homologação de E01…E06.

**[R]** Por isso o plano aplica **arquivo por arquivo** com `--path` (mecanismo oficial, §4.3). Vantagens: (a) escopo exato; (b) **um batch por arquivo** ⇒ rollback cirúrgico; (c) verificação entre etapas, com a possibilidade de parar sem resíduo. Ver **D-1** (§12) para a alternativa “aplicar os 12”.


### 8.5 Rollback

**[F]** `migrate:rollback` do produto é `CoreRollbackCommand` (mesma política de `--path`). Com um batch por arquivo:

| Alvo | Comando | Efeito real |
|---|---|---|
| **D** | `migrate:rollback --path=<D> --step=1` | `DROP TABLE quote_item_configuration_choices` (perde escolhas criadas, se houver) |
| **C** | `migrate:rollback --path=<C> --step=1` | `DROP TABLE quote_item_configurations` (perde configurações criadas, se houver) |
| **B** | `migrate:rollback --path=<B> --step=1` | **só remove o registro** (`down()` vazio): as 4 linhas de concessão **permanecem** |
| **A** | `migrate:rollback --path=<A> --step=1` | **só remove o registro**: os 2 módulos **permanecem** |

**[F]** D depende de C (FK) ⇒ a ordem de reversão é **D → C**. A e B são independentes entre si no `down()`, mas a reversão **funcional** delas é outra coisa:

- **reversão funcional de A** (§3.4/A2 do F2-08): `UPDATE modules SET is_active = 0 WHERE slug IN (…)` — desativa sem destruir a linha, e as concessões continuam gravadas;
- **reversão funcional de B**: `DELETE`/soft delete das linhas de concessão **do grupo gestor** — exige autorização, porque apaga ato administrativo;
- **reversão total**: restaurar o dump de §9.3 (única forma de voltar ao estado exato, incluindo `AUTO_INCREMENT`).

**[R]** Nunca usar `migrate:reset`, `migrate:fresh`, `migrate:refresh` ou `db:wipe` como “solução de reversão”: derrubam o schema inteiro do desenvolvimento (96 migrations, empresa, usuário, catálogo, fichas técnicas) para desfazer 4 arquivos aditivos.

### 8.6 `--pretend` **não** serve de dry-run para A/B

**[F]** `Migrator::getQueries()` executa a migration dentro de `Connection::pretend()`, e `Connection` em modo pretend devolve **valor padrão** para toda consulta (`select()` → `[]`, `insert()` → `true`, `insertGetId()` → `0`).

**[I]** Consequência exata: em M-A, `DB::table('modules')->count()` vale `0` em pretend ⇒ o **early-return R0** dispara e o comando não imprime **nenhuma** query, dando a impressão falsa de “nada a fazer”; em M-B, `first()` devolve `null` ⇒ o caminho tomado é fictício. Para **C/D** (só `Schema::create`) o `--pretend` é fiel e útil.

**[R]** Verificação de A/B é feita por **SQL somente-leitura antes e depois** (§9.2/§9.6), não por `--pretend`. Registrar isso evita “prova” falsa em relatório futuro.

### 8.7 Risco do *working tree*: migrations não commitadas

**[F]** `git status --porcelain` mostra as duas migrations de provisionamento **modificadas** em relação a `HEAD` (`20e2c6b`):

```
2026_11_04_120000_provision_commercial_cost_scopes_navigation.php  | 148 ++++++++++++++-----
2026_11_04_120100_provision_commercial_cost_rules_permissions.php  |  17 ++++-
2 files changed, 146 insertions(+), 19 deletions(-)
```

**[F]** O conteúdo aplicado seria o do **working tree** (bind mount `backend/` → `/var/www/html`), que contém o FIX-01/H2-P02 (bootstrap da raiz + `RuntimeException` em vez de P3 silencioso), ainda **não commitado**. Contagem no início desta fase: **275** entradas em `git status --porcelain` (backend 53, frontend 22, docs 199, raiz 1).

**[R]** Isso **não** bloqueia a execução (o estado é coerente e é o que os testes da fase anterior validaram), mas torna o batch 16+ **irreproduzível a partir de `HEAD`** enquanto o commit não existir. Recomendação: commitar o lote comercial **antes** de aplicar (§12, P-3), ou registrar no relatório de execução o `git rev-parse HEAD` + `shasum -a 256` dos 4 arquivos aplicados.


---

## 9. Plano operacional — procedimento aprovado (pronto para rodar)

> **Nada nesta seção foi executado.** É o roteiro que a próxima fase (aplicação autorizada) deve seguir **na ordem**, com verificação entre etapas. Todos os comandos rodam **no Mac**, na raiz do repositório.

### 9.1 Passo 0 — contexto da sessão (**RODE NO MAC**)

```bash
cd /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica
export DC="docker compose -p gpros-grafica-dev -f infrastructure/dev/docker-compose.dev.yml --env-file $HOME/.config/gpros-grafica-core/dev/env.dev"
$DC ps                                  # esperado: mysql/redis/backend/worker/scheduler/nginx/frontend Up
$DC exec backend php artisan --version  # esperado: Laravel Framework 11.51.0 [F]
git rev-parse --short HEAD              # esperado: 20e2c6b [F]
git status --porcelain | wc -l          # baseline: 276 (275 herdadas + este relatório)
```

**[R]** Abortar se: algum container estiver `Exited`, o `HEAD` não for `20e2c6b`, ou o número de entradas do `git status` não for compatível com o baseline (registrar o valor real no relatório de execução).

### 9.2 Passo 1 — snapshot somente-leitura **antes** (**RODE NO MAC**)

```bash
DBPASS=$(grep -E '^DEV_MYSQL_ROOT_PASSWORD=' "$HOME/.config/gpros-grafica-core/dev/env.dev" | cut -d= -f2-)

$DC exec -T -e MYSQL_PWD="$DBPASS" mysql mysql -uroot -N -B gpros_grafica_dev -e "
SELECT 'modules', COUNT(*) FROM modules
UNION ALL SELECT 'gmp_total', COUNT(*) FROM group_module_permissions
UNION ALL SELECT 'gmp_grupo2', COUNT(*) FROM group_module_permissions WHERE group_id=2 AND deleted_at IS NULL
UNION ALL SELECT 'gtp', COUNT(*) FROM group_template_permissions
UNION ALL SELECT 'migrations', COUNT(*) FROM migrations
UNION ALL SELECT 'sheets', COUNT(*) FROM technical_sheets
UNION ALL SELECT 'ts_versions', COUNT(*) FROM technical_sheet_versions
UNION ALL SELECT 'catalog_items', COUNT(*) FROM catalog_items;"
```

**Esperado [F]:** `modules=22`, `gmp_total=62`, `gmp_grupo2=18`, `gtp=15`, `migrations=96`, `sheets=10`, `ts_versions=12`, `catalog_items=5`. Anotar (é a linha de base do “antes”).

```bash
$DC exec -T -e MYSQL_PWD="$DBPASS" mysql mysql -uroot -N -B gpros_grafica_dev -e "
SELECT id, slug, level, parent_id, is_active, route FROM modules WHERE slug LIKE 'commercial%' ORDER BY id;"

$DC exec -T -e MYSQL_PWD="$DBPASS" mysql mysql -uroot -N -B information_schema -e "
SELECT table_name FROM tables WHERE table_schema='gpros_grafica_dev'
AND table_name IN ('quote_item_configurations','quote_item_configuration_choices');"
```

**Esperado:** 4 linhas `commercial*` (31-34) e **nenhuma** das duas tabelas.

### 9.3 Passo 2 — backup do banco (**RODE NO MAC**)

```bash
mkdir -p /tmp/gpros-hom-env01
$DC exec mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction --routines --triggers --databases gpros_grafica_dev' \
  > /tmp/gpros-hom-env01/gpros_grafica_dev-pre-batch16-$(date +%Y%m%d-%H%M%S).sql
ls -lh /tmp/gpros-hom-env01/ && shasum -a 256 /tmp/gpros-hom-env01/*.sql
```

**[R]** O dump vai para **fora do repositório** (`/tmp`), porque o `.sql` não deve entrar no `git status` (já há **276** entradas pendentes). **Só continuar** se o arquivo existir, não estiver vazio e o `shasum` ficar registrado. Restauração (somente em caso de desastre, com autorização):

```bash
# NÃO rodar sem autorização explícita
$DC exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot' < /tmp/gpros-hom-env01/<arquivo>.sql
```

### 9.4 Passo 3a — aplicar **A** (escopos) (**RODE NO MAC**)

```bash
$DC exec backend php artisan migrate --path=database/migrations-core/2026_11_04_120000_provision_commercial_cost_scopes_navigation.php --force
```

**Esperado:** saída `DONE`/`… provision_commercial_cost_scopes_navigation …… Nms  DONE`, **sem** `RuntimeException`; nos logs do container, **uma** linha `gpros.provision.commercial_navigation` (chaves reais de `Log::info` em `…_120000_*.php:208-214`) com `modules_created=2`, `modules_updated=0`, `modules_reactivated=0`, `parent_module_created=0`; **nenhuma** linha `gpros.provision.commercial_navigation_anomaly` (`anomalies=[]` só aparece no `Log::warning`, que deve estar ausente).

```bash
$DC logs --tail=20 backend | grep -i 'commercial_navigation' || true
```

**Verificação imediata [F] esperada:** `modules=24`; `commercial.configurations` e `commercial.cost_rules` com `level=3`, `parent_id=31`, `route=NULL`, `is_active=1`, `is_permissionable=1`.

### 9.5 Passo 3b — aplicar **B** (concessões) (**RODE NO MAC**)

```bash
$DC exec backend php artisan migrate --path=database/migrations-core/2026_11_04_120100_provision_commercial_cost_rules_permissions.php --force
$DC logs --tail=20 backend | grep -i 'commercial_navigation' || true
```

**Esperado:** `template_rows=2`, `managers_total=1`, `managers_granted=2`, `managers_skipped_no_parent=0`, `managers_skipped_foreign_template=0`, `modules_reactivated=0`, **sem** `…_anomaly`.

**Verificação imediata [F] esperada:** `gmp_total=64` (62+2), `gmp_grupo2=20` (18+2, sendo as 2 novas com as 4 flags herdadas do pai `commercial`), `gtp=17` (15+2), **nenhuma** linha soft-deleted criada.


### 9.6 Passo 3c — aplicar **C** e **D** (schema) (**RODE NO MAC**)

Opcional (e aqui **fiel**, §8.6): conferir o DDL que será emitido.

```bash
$DC exec backend php artisan migrate --path=database/migrations-core/2026_11_05_120000_create_quote_item_configurations_table.php --pretend
$DC exec backend php artisan migrate --path=database/migrations-core/2026_11_05_120100_create_quote_item_configuration_choices_table.php --pretend
```

Aplicar, **uma de cada vez**:

```bash
$DC exec backend php artisan migrate --path=database/migrations-core/2026_11_05_120000_create_quote_item_configurations_table.php --force
$DC exec backend php artisan migrate --path=database/migrations-core/2026_11_05_120100_create_quote_item_configuration_choices_table.php --force
```

**Esperado:** dois `DONE`, sem mensagem de FK.

### 9.7 Passo 4 — verificação final (**RODE NO MAC**)

```bash
$DC exec backend php artisan migrate:status | tail -20
```

**Esperado [F]:** as 4 desta entrega como **`Ran`**, com **batches distintos** (16, 17, 18, 19) e as 8 restantes ainda `Pending`; total de `migrations` = **100**.

```bash
$DC exec -T -e MYSQL_PWD="$DBPASS" mysql mysql -uroot -N -B gpros_grafica_dev -e "
SELECT 'modules', COUNT(*) FROM modules
UNION ALL SELECT 'gmp_total', COUNT(*) FROM group_module_permissions
UNION ALL SELECT 'gmp_grupo2', COUNT(*) FROM group_module_permissions WHERE group_id=2 AND deleted_at IS NULL
UNION ALL SELECT 'gtp', COUNT(*) FROM group_template_permissions
UNION ALL SELECT 'migrations', COUNT(*) FROM migrations
UNION ALL SELECT 'sheets', COUNT(*) FROM technical_sheets
UNION ALL SELECT 'ts_versions', COUNT(*) FROM technical_sheet_versions
UNION ALL SELECT 'catalog_items', COUNT(*) FROM catalog_items;"

$DC exec -T -e MYSQL_PWD="$DBPASS" mysql mysql -uroot -N -B gpros_grafica_dev -e "
SELECT m.slug, p.can_view, p.can_create, p.can_update, p.can_delete
FROM group_module_permissions p JOIN modules m ON m.id = p.module_id
WHERE p.group_id = 2 AND p.deleted_at IS NULL AND m.slug LIKE 'commercial%' ORDER BY m.slug;"
```

**Esperado [F]:** `modules=24`, `gmp_total=64`, `gmp_grupo2=20`, `gtp=17`, `migrations=100`, `sheets=10`, `ts_versions=12`, `catalog_items=5`; e as 4 linhas `commercial.*` do grupo 2 com as mesmas flags do pai `commercial` (hoje `1/1/1/1`).

**[R] Critério de parada:** se `sheets`, `ts_versions` ou `catalog_items` mudarem de valor, algo fora do escopo escreveu no banco ⇒ parar e investigar antes de qualquer outra ação.

### 9.8 Passo 5 — prova de efeito sem escrever (opcional, **RODE NO MAC**)

Só leitura, com o token de uma sessão real (o mesmo login usado no `FE-01-HOM-01`). O endpoint é `GET /api/v1/commercial/configurations/permissions` (`app/Modules/Commercial/Routes/api.php:119-120`, exige `commercial.configurations,view`) e a entrada HTTP única é o nginx em `127.0.0.1:8090` (README §2):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" \
  -H 'Accept: application/json' http://127.0.0.1:8090/api/v1/commercial/configurations/permissions
```

**Esperado:** `200` (antes: `403`). Se vier `403` com *“Você não possui permissão…”*, a concessão (B) não chegou ao grupo; se vier `403 {"message":"Forbidden"}`, o escopo (A) não está ativo (§7.1). **[R]** Não confundir este `200` com homologação funcional: é apenas prova de autorização — a homologação de `CB1-E01…E06` é a fase seguinte (`FE-01-HOM-02`).

### 9.9 O que fazer se uma etapa falhar

| Falha | Diagnóstico provável | Ação |
|---|---|---|
| A: `RuntimeException` “catálogo provisionado sem a raiz `commercial`” | banco sem a raiz (não é o caso aqui) | rodar `gpros:provision-core` **somente com autorização** |
| A: `RuntimeException` “slug já existe com outro pai” | drift de catálogo | inspecionar por `SELECT`; **não** editar slug por SQL |
| B: `RuntimeException` (raiz ausente) | A não aplicada | aplicar A primeiro |
| B: anomalia `scope_modules_absent` | ordem invertida | aplicar A e repetir B |
| C/D: *table already exists* | execução anterior parcial | `migrate:rollback --path=<C/D> --step=1` e repetir |
| qualquer: `SQLSTATE` de FK | tabela alvo ausente | verificar §6.4; não prosseguir |

**[R]** Em qualquer falha: **não** tentar `migrate:fresh`, **não** rodar `migrate` completo “para ver se resolve”, **não** editar dados por SQL avulso. Registrar a saída, o `migrate:status` e o log, e parar.

### 9.10 Proibições explícitas nesta fase

**[R]** Não executar, em nenhuma hipótese:

- `php artisan migrate` **sem** `--path` (aplicaria as 12, §8.4);
- `migrate:fresh`, `migrate:refresh`, `migrate:reset`, `db:wipe`, `$DC down -v`;
- `--path=database/migrations` (bloqueado por `CoreMigrationPaths::guard()`, §4.3);
- SQL de escrita (`INSERT`/`UPDATE`/`DELETE`/`ALTER`) manual para “adiantar” A ou B;
- `gpros:provision-core` (idempotente, mas fora do escopo desta homologação).


---

## 10. `HOM01-P03` — isolamento multiempresa: como fechar sem inventar dados

### 10.1 O fato medido

**[F]** O ambiente de desenvolvimento tem **uma** empresa (`id=2`), **um** usuário (`id=2`, `role='admin'`, `company_id=2`, `group_id=2`), **um** vínculo em `user_company_access` e **um** perfil vivo. Logo **não existe** caminho HTTP para produzir a prova “empresa A não vê dado da empresa B” no dev: qualquer escrita de dado comercial fica na empresa 2.

**[F]** Também não é possível criar a segunda empresa pelo `cpanel`, que é o caminho de produto: `Route::prefix('api/v1/cpanel')` inteiro está sob o middleware `superadmin`, que faz `if (!$user || $user->role !== 'superadmin') → 403` (`app/Http/Middleware/EnsureSuperAdmin.php:13-20`) — e o único usuário tem `role='admin'`.

### 10.2 As três alternativas

| Opção | O que é | Custo | Risco | Veredito |
|---|---|---|---|---|
| **O-1** — segundo dado real no dev | criar empresa 2 + usuário + vínculo + perfil por SQL | médio | alto: dado de teste permanente no banco de desenvolvimento; exige escrever fora do fluxo de migration | **não recomendada** |
| **O-2** — promover o usuário a `superadmin` e usar `POST /cpanel/companies` | caminho de produto | baixo | alto: altera `users.role` do único usuário do dev e cria empresa/planos pelo cpanel; reverte mal (a empresa criada fica) | **não recomendada nesta fase** |
| **O-3** — harness de testes `VerifiesCompanyIsolation` | prova automatizada no banco de **testes** (`gpros_grafica_tests_mysql`), nunca no dev | baixo | nenhum para o dev | **recomendada** |

### 10.3 Por que O-3 é o caminho aprovado

**[F]** `backend/tests/Support/VerifiesCompanyIsolation.php` (301 linhas, entregue no **B0.3**) já faz exatamente o que falta, e faz **sem tocar no dev**: `createIsolationCompany()` (empresa), `createIsolationActor()` (perfil + `user_company_access` + `GroupModulePermission` + token **por login real**), `asIsolationActor()` (com `forgetGuards()`, que evita falso verde de `RequestGuard`), `assertOwnRecordIsAccessible`, `assertForeignRecordIsNotAccessible` (**404** por padrão), `assertIndexIsScopedToOwnCompany`, `assertClientCompanyIdIsNotAuthoritative` e `assertStoreIgnoresClientCompanyId`.

**[F]** O padrão já tem consumidor: `CompanyIsolationHarnessTest` roda contra `/api/v1/customers` com duas empresas, e o **controle negativo** do B0 (removendo `forCompany(...)` de `CustomerService`) faz o harness falhar — logo a prova é sensível a regressão, não tautológica.

**[R] Encaminhamento:** `HOM01-P03` fecha em **teste de feature** com o harness, no escopo comercial — um `ItemConfigurationCompanyIsolationTest` (nome a definir na fase), cobrindo `POST` (ignora `company_id` do cliente), `GET /{id}` de configuração estrangeira (**404**), `GET /` (lista só a própria empresa) e o `GET /{id}` da empresa dona (**200**). Isso entrega a prova **no mesmo padrão já homologado** e mantém o dev com um único tenant.

**[R]** Se o Gerente exigir a prova **no navegador** (evidência visual de duas empresas), isso é uma fase própria, com autorização explícita para (a) promover um usuário de QA a `superadmin` **ou** (b) criar a segunda empresa por `POST /cpanel/companies` e depois **remover** o dado; nesse caso o relatório dessa fase precisa registrar o dado criado, o dado removido e o `sha` do dump de antes/depois (§9.3).

### 10.4 O que **não** fazer

**[R]** Não “reaproveitar” a empresa 2 com dois usuários e dois perfis como se fossem duas empresas: `CompanyContext` resolve a empresa pelo **`company_id` gravado no token** (`currentAccessToken()->company_id`), apenas validado contra `user_company_access` e contra `companies.status = 'active'` — dois perfis/usuários da mesma empresa continuam com o **mesmo** `company_id` no `$request`, e o teste passaria mesmo com `forCompany()` removido. Seria pior que não testar. A prova de isolamento exige **dois `company_id` distintos**, cada um com token emitido por login real — exatamente o que `createIsolationActor()` faz.


---

## 11. Riscos, limitações e pendências

### 11.1 Riscos identificados

| ID | Risco | Severidade | Mitigação no plano |
|---|---|---|---|
| **A-1** | `--path` de **um arquivo** cria **um batch por arquivo**: um `rollback --step` sem `--path` desfaria 1 arquivo só, e um `rollback` “cego” por batch pode pegar o arquivo errado | baixa | rollback sempre com `--path` + `--step=1` explícitos (§8.5) |
| **A-2** | Migrations A/B aplicadas a partir do **working tree não commitado** (FIX-01/H2-P02) ⇒ batch 16+ irreproduzível a partir de `HEAD` | média | registrar `HEAD` + `shasum` no relatório de execução; ideal: commitar antes (P-3) |
| **A-3** | Catálogo comercial **sem atributos** (`catalog_item_attributes = 0`, `catalog_attribute_options = 0`) ⇒ a homologação funcional de `CB1-E03`/`CB1-E04` (escolhas de configuração) não tem insumo | média | **não** bloqueia a aplicação das migrations; é decisão de dado da fase seguinte (P-4) |
| **A-4** | ~~Nenhuma versão ativa de ficha técnica~~ — **descartado por medição**: `technical_sheet_versions` tem **8** versões com `status='active'` (12 no total), logo `CB1-E02` tem insumo | — | nenhuma ação necessária |
| **A-5** | `env.dev` fica **fora** do repositório (`$HOME/.config/gpros-grafica-core/dev/env.dev`); sem ele o Compose aborta antes de qualquer container | baixa | Passo 0 verifica `$DC ps` antes de tudo |
| **A-6** | Uso indevido de `migrate` completo “para garantir” | alta | proibição explícita (§9.10) + verificação por contagem no §9.7 |
| **A-7** | `--pretend` dar falso “nada a fazer” em A/B | média | §8.6: prova por SQL antes/depois, não por pretend |

### 11.2 Fatos que reduzem risco (medidos)

- **[F]** `PermissionService` e `MenuService` **não usam cache**: `grep 'Cache::\|remember('` nos dois arquivos = **0**. Logo a concessão passa a valer **na requisição seguinte**, sem `cache:clear`, sem reiniciar container.
- **[F]** `bootstrap/cache/` contém apenas `packages.php` e `services.php` — **não** há `config.php` (sem `config:cache`), ⇒ nenhuma configuração congelada a invalidar.
- **[F]** `modules.slug` é único e `modules` não tem soft delete ⇒ o `insert-if-absent` de A não gera duplicidade nem “módulo fantasma”.
- **[F]** `0` registros órfãos em `migrations` ⇒ nenhuma reconciliação de estado parcial (§8.3).

### 11.3 Pendências

| ID | Pendência | Dono | Bloqueia? |
|---|---|---|---|
| **P-1** | Autorização explícita para executar o plano de §9 (aplicação de 4 migrations no banco de desenvolvimento) | Gerente | **sim** — nada foi executado |
| **P-2** | `HOM-02`: homologação funcional de `CB1-E01…E06` sobre as tabelas criadas | fase seguinte | não |
| **P-3** | Commitar o lote comercial (4 migrations) antes de aplicar, ou aceitar A-2 com registro de `HEAD`+`shasum` | Gerente | não (decisão) |
| **P-4** | Prover dado de catálogo **com atributos/opções** (hoje `catalog_item_attributes = 0`) para a homologação funcional de `CB1-E03`/`CB1-E04` — as 8 versões ativas de ficha técnica já cobrem `CB1-E02` | fase `HOM-02` | não (bloqueia P-2) |
| **P-5** | `HOM01-P03`: prova de isolamento multiempresa pelo harness (§10.3) | fase seguinte | não |
| **P-6** | As **8** migrations restantes (custos E09, snapshots, políticas de preço) continuam `Pending` por escopo (§8.4) | decisão de fase | não |
| **P-7** | Política de retenção do dump em `/tmp/gpros-hom-env01/` (fora do repositório, some ao reiniciar o Mac) | Gerente | não |


---

## 12. Decisões

### D-1 — Aplicar **arquivo por arquivo** (`--path`) em vez de `migrate` completo

**Recomendação: arquivo por arquivo.** O `migrate` sem `--path` aplicaria **12** migrations (§6.3), criando 7 tabelas de `CB1-E09`, snapshots e políticas de preço — fora do escopo “E01…E06” desta homologação — e num **único batch**, o que impede rollback cirúrgico. O `--path` é o mecanismo oficial do produto (§4.3), gera 1 batch por arquivo e permite parar entre etapas.

**Custo aceito:** 4 execuções em vez de 1, e 4 batches (16-19) em vez de um. **Ganho:** escopo exato, rollback por arquivo e verificação entre passos.

### D-2 — Escopo de provisionamento: **2 escopos + 2 tabelas**, e **nada além**

**Recomendação: manter o escopo.** `CB1-E01…E06` dependem de `commercial.configurations` (permissão), `quote_item_configurations` e `quote_item_configuration_choices` (dados). `commercial.cost_rules` entra **junto** porque é provisionado pela mesma migration B e é pré-requisito declarado da tela do gestor (B2) — aplicá-lo agora é mais barato e não tem efeito colateral (reverte-se sem tocar dado). **Não** incluir as 8 restantes: elas pertencem a `CB1-E09`/políticas de preço, que ainda estão em definição contratual.

### D-3 — Nada de seeder ou concessão manual; a concessão vem da migration

**Recomendação: só migrations.** (a) O perfil gestor **não pode** ser alterado pela tela: `guardAdministratorGroup` responde **422** para o grupo 2 (§7.4) — logo a tela não é caminho, e SQL avulso criaria divergência entre banco e contrato versionado. (b) Não há seeder a rodar: as habilidades são **colunas** de uma linha, não registros (§7.2), e `gpros:provision-core` é idempotente mas fora do escopo (§9.10). (c) Repetir A/B é seguro (§8.2), o que torna a operação reversível por reexecução.

### D-4 (delegada ao Gerente) — Prova de isolamento multiempresa

Não é decisão desta fase, mas registrada para não se perder: **O-3 (harness)** é a recomendação desta análise (§10.2), por não escrever no banco de desenvolvimento. Se o Gerente quiser prova de navegador com duas empresas, isso exige uma fase própria com autorização de escrita e remoção do dado de teste.

---

## 13. Parecer final

**APTO A EXECUTAR — sem ressalva bloqueante.**

**[F]** O procedimento aprovado existe, é único e está documentado no próprio produto: `php artisan migrate --path=database/migrations-core/<arquivo> --force` dentro do container `backend` do projeto Compose `gpros-grafica-dev` (§4). Não é preciso `docker-compose.yml` da raiz (legado, §4.1), não é preciso alterar `.env`, não é preciso reinstalar nada.

**[F]** O estado do banco é o melhor possível para a operação: 96 migrations aplicadas, **12 pendentes, 0 órfãs**, nenhuma das 9 tabelas novas existente, raiz `commercial` (id 31) e perfil gestor (id 2) já presentes (§6). As quatro migrations são **aditivas** e o pior caso de efeito colateral é **zero** (§8.1).

**[F]** A necessidade do provisionamento foi confirmada por código, não por sintoma: `POST`/`GET` de `/api/v1/commercial/configurations` exige `commercial.configurations` + `view` via `module.permission` (§7.1), o escopo **não existe** em `modules` e o grupo gestor **não tem** a linha de concessão (§6.2/§6.5) — o `403` do `FE-01-HOM-01` tem causa estrutural, e ela é exatamente o que A+B corrigem.

**[R] Condições para a execução** (todas já no §9):

1. backup do banco **antes** (Passo 2) com `shasum` registrado;
2. snapshot somente-leitura **antes** (Passo 1) para provar o delta 22→24, 18→20, 15→17, 96→100;
3. **nunca** `migrate` sem `--path`, e **nunca** `reset`/`fresh`/`db:wipe`/`down -v`;
4. verificação **entre** A, B, C e D, com parada em caso de anomalia (§9.9);
5. registrar `git rev-parse HEAD` + `shasum -a 256` dos 4 arquivos aplicados (A-2).

**[R] Fora do parecer:** a homologação **funcional** de `CB1-E01…E06` (P-2) depende de dado de catálogo com atributos (A-3/P-4); a prova de isolamento (P-5) depende de decisão do Gerente (§12/D-4). Nenhuma das duas impede aplicar as migrations — ambas são fases seguintes.

**[F] Encerramento desta fase:** nenhum comando de escrita foi executado; nenhum container foi reiniciado; nenhuma migration foi aplicada; `git status` recebeu **apenas** este relatório (§14). O ambiente de desenvolvimento permanece exatamente no estado em que o `FE-01-HOM-01` o deixou.

---

## 14. Validação desta entrega

| Verificação | Resultado |
|---|---|
| Este relatório é o **único** arquivo criado na fase | `git status --porcelain` → 1 linha nova (`?? docs/reports/GRAF-COM-B1-HOM-ENV-01-relatorio.md`), 275 → 276 entradas; por diretório, **backend 53 · frontend 22 · docs 200** (199 herdadas + este relatório) **· raiz 1** (`AGENTS.md`) |
| Nenhuma migration aplicada | `migrations` = **96** (lido antes e depois; `migrate:status` devolve **96** `Ran` e **12** `Pending`, os mesmos 12 de §6.3) |
| Linha de base reconferida no fechamento do documento | `modules=22`, `gmp_total=62`, `gmp_grupo2=18`, `gtp=15` (**todas** do template 2; 0 em outros templates), `migrations=96`, `sheets=10`, `ts_versions=12` (8 `status='active'`), `catalog_items=5`, `MAX(batch)=15` |
| Nenhuma escrita no banco de desenvolvimento | apenas `SELECT`/`SHOW`/`information_schema`; `mysqldump` executado **somente** como rascunho de comando, **não** executado |
| Nenhum arquivo de código/migration/frontend tocado | `git diff --stat` nos 4 arquivos de migration e em `backend/app` = sem alteração desta fase |
| Containers intactos | `docker ps` antes/depois: mesmos 7 serviços do projeto `gpros-grafica-dev` `Up` |
| Sem commit, push ou deploy | `HEAD` = `20e2c6b` (inalterado) |
| Convenções do relatório | **[F]** fato medido, **[I]** inferência, **[R]** recomendação — usadas em todas as seções |

**[R] Revisão do documento:** nenhuma seção foi escrita sem medição prévia; onde havia possibilidade de interpretação (mensagens de `403`, comportamento de `--pretend`, efeito de `route = NULL` no menu), a afirmação foi ancorada em arquivo:linha ou em `SELECT` registrado acima.

