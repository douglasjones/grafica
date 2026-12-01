# M3.2 — Núcleo SaaS operacional GPROS Gráfica

## 1. Resultado

O núcleo SaaS existente passou a **operar sobre o banco limpo da M3.1**: o caminho
`backend/database/migrations-core/` tornou-se o caminho operacional padrão (sem `--path`), as
tabelas de infraestrutura dos drivers efetivamente adotados foram criadas, o provisionamento
mínimo de desenvolvimento (empresa, grupo, administrador de teste, módulos e permissões) foi
executado de forma idempotente e o fluxo de autenticação + multiempresa + permissões foi
validado por testes automatizados e por **chamadas HTTP reais** contra o backend em execução.

Nenhuma funcionalidade de negócio nova foi criada. Nenhum dado do Facilities foi importado.
Nenhuma alteração foi feita no projeto `gpros-crm-base`, no Compose legado ou no banco oficial.

| Indicador | Valor medido |
|---|---|
| Caminho operacional de migrations | `database/migrations-core` (**58** migrations: 57 da M3.1 + 1 de infraestrutura) |
| Migrations históricas preservadas | **87** em `database/migrations` — nenhuma alterada, nenhuma executada |
| Comandos de migration com caminho sobrescrito | **5** (`migrate`, `migrate:reset`, `migrate:rollback`, `migrate:status`, `make:migration`) |
| Migrations executadas nesta etapa | **1** (`2026_10_12_000001_create_core_infrastructure_tables`, **215,43 ms `DONE`**) |
| `php artisan migrate` (2ª e 3ª execuções) | `Nothing to migrate.` (2×) |
| `migrate:status` no caminho operacional | **58 `Ran`** (57 em `[1]` + 1 em `[2]`), **0 `Pending`**, 0 arquivo do Facilities |
| `migrate --path=database/migrations` | **recusado** — `RuntimeException` + `exit_code=1` (mensagem única) |
| `make:migration` | 1 arquivo criado em `migrations-core`, **0** no caminho legado |
| Tabelas no banco descartável `gpros_sanit` | **29 → 33** (29 da M3.1 + `sessions`, `password_reset_tokens`, `jobs`, `failed_jobs`) |
| Provisionamento executado | **3×** com contagens idênticas (idempotente) |
| Registros provisionados | empresa 1 · usuário 1 · grupo 1 · acesso 1 · módulos **21** · permissões **16** · serviço 1 · serviço/empresa 1 · templates 3 · planos 2 |
| Credenciais de teste | senha de **24 bytes** gerada por `Str::password`, arquivo JSON `0600` **fora do repositório**, `md5` inalterado na reexecução |
| Testes automatizados | **83 testes / 377 asserções** — 0 falhas novas; **33 erros pré-existentes** (§10-A) |
| Smoke HTTP (servidor embutido + `curl`) | **15 / 15 `PASS`** (0 `FAIL`) |
| Integridade final | 33 tabelas · 58 migrations · **0** tabelas Facilities · **0** permissões/acessos órfãos · **0** tokens residuais · **0** e-mails/CNPJs duplicados |
| Alterações no `gpros-crm-base` | **nenhuma** |
| Commits / push / deploy | **nenhum** |
| Credenciais expostas neste relatório | **0** (nenhuma senha reproduzida) |

**[ERRATA ERR-01 — C-05 — 2026-11-16]** Os números de **contrato** do catálogo são: **11** slugs criados por `migrate` · **22** slugs do `CoreModuleSeeder` (9 módulos + 13 funcionalidades) · **25** no núcleo completo · **25** slugs únicos nos dois caminhos juntos (**11 ∪ 22**, interseção **8** — `D-09`). O valor **21** da tabela acima é **medição histórica** desta rodada (anterior às migrations de `productive`, de 2026-10-20) e **não** é critério de aceite; **16** é medição de `group_module_permissions` de **um** grupo e **não** é número de contrato (`DG-09`). Critério de aceite verificável: `docs/reports/GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` §7 (`T-PI-01`). A linha medida **não** foi reescrita de propósito: medição se preserva, norma se acrescenta. **R1 (2026-11-16, fase `G2-VAL-01`):** o literal da **união** foi corrigido de **22** para **25** (`11 + 22 − 8`, interseção **8** — `D-09`), valor medido em schema isolado (`migrate` cria 11 · seeder declara 22 · só-migration 3 · só-seeder 14) e idêntico ao catálogo congelado por `T-SC-08`; nenhuma exigência mudou — ver `GRAF-COM-B1-F7-H2-D3-ERR-01-errata-contratual.md` §0.3 e §5.5.

## 2. Método, instrumentos e contingência CodeGraph

### 2.1 CodeGraph — indisponível (contingência registrada, AGENTS.md)

A primeira ação de descoberta foi a consulta obrigatória ao CodeGraph. Retorno literal:

```
$ codegraph status
CodeGraph Status
ℹ Project: /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica
⚠ Not initialized

$ codegraph explore 'AuthController,LoginController,migrations-core,session,cache,queue,ModuleFunctionalitySeeder'
✗ CodeGraph isn't available here — no .codegraph/ index exists in .../gpros-grafica.
  If you are an AI agent: continue with your usual tools; indexing is the user's decision,
  do not run it yourself.
```

A ferramenta MCP não está disponível nesta sessão e o índice `.codegraph/` não existe nesta
cópia (não foi executado `codegraph init`/`sync`, por ser decisão do proprietário). Aplicou-se
a contingência do SPEC §6 — leitura direta + varredura estática do framework em `vendor/` —
e a limitação está registrada em §12.

### 2.2 Reaproveitamento das etapas anteriores

| Fonte | Uso nesta etapa |
|---|---|
| `backend/database/migrations-core/` (M3.1) | base do caminho operacional; nenhuma das 57 migrations foi alterada |
| `docs/m3_1_inicializacao_banco_limpo.md` | decisões pendentes **D-M3.1-1/D-M3.1-3/D-M3.1-4** resolvidas por esta SPEC; inventário de tabelas/colunas |
| `infrastructure/sanitization/docker-compose.sanit.yml` | ambiente MySQL descartável já existente (**não** foi recriado, **não** foi alterado) |
| `$HOME/.config/gpros-grafica-sanit/env.mysql` | credencial do usuário de aplicação do ambiente descartável (nunca impressa) |
| `backend/database/seeders/*` (legado) | referência de dados para os seeders adaptados do núcleo (§6) |
| Testes existentes (`tests/Feature/*`) | convenções de teste (`DatabaseTransactions`, `postJson`, `PersonalAccessToken`) |
| Imagem `gpros-crm-base-backend:latest` | runner efêmero (mesmo procedimento da M3.1) |

### 2.3 Instrumentos desta etapa (todos fora do repositório, em `/tmp/gpros_m32/`)

| Instrumento | Função |
|---|---|
| `run.sh` | orquestra as etapas (`prepare`, `refresh`, `baseline`, `init`, `migrations`, `guard`, `make`, `provision`, `idempotence`, `tests`, `smoke`, `final`) e acumula tudo em `run.log` |
| `tools/http_smoke.sh` | smoke HTTP real dentro do runner (15 verificações com `curl` contra o servidor embutido) |
| `tools/db_report.php` | relatório de integridade no contexto real da aplicação (`/out/db_report.json`) |
| `out/core-credentials.json` | credenciais de teste geradas (fora do repositório, modo `0600`, removidas ao final) |
| `out/http_smoke.log`, `out/php_server.log`, `out/db_report.json` | evidências das medições citadas neste relatório |
| `runner.env` | variáveis do runner efêmero (fora do repositório; **removido** por higiene ao final) |
| `backend/` | cópia de trabalho do backend (`rsync`); o repositório foi apenas lido |


## 3. Arquivos criados e modificados

| Arquivo | Ação | Papel |
|---|---|---|
| `backend/app/Support/Migrations/CoreMigrationPaths.php` | criado | política de caminho: padrão `migrations-core`, recusa explícita do caminho legado |
| `backend/app/Console/Commands/Migrations/ResolvesCoreMigrationPath.php` | criado | trait que aplica a política aos comandos sobrescritos |
| `backend/app/Console/Commands/Migrations/CoreMigrateCommand.php` | criado | `migrate` sobre o caminho operacional |
| `backend/app/Console/Commands/Migrations/CoreResetCommand.php` | criado | `migrate:reset` sobre o caminho operacional |
| `backend/app/Console/Commands/Migrations/CoreRollbackCommand.php` | criado | `migrate:rollback` sobre o caminho operacional |
| `backend/app/Console/Commands/Migrations/CoreStatusCommand.php` | criado | `migrate:status` sobre o caminho operacional |
| `backend/app/Console/Commands/Migrations/CoreMakeMigrationCommand.php` | criado | `make:migration` gravando em `migrations-core` (fluxo único) |
| `backend/app/Providers/CoreMigrationServiceProvider.php` | criado | bindings dos comandos sobrescritos no container |
| `backend/bootstrap/providers.php` | modificado | registra `CoreMigrationServiceProvider` (1 linha) |
| `backend/bootstrap/app.php` | modificado | `->withCommands([...])` substitui os 5 comandos homônimos do framework |
| `backend/database/migrations-core/2026_10_12_000001_create_core_infrastructure_tables.php` | criado | `sessions`, `password_reset_tokens`, `jobs`, `failed_jobs` (só o que faltava) |
| `backend/database/seeders/CoreModuleSeeder.php` | criado | módulos/funcionalidades válidos do núcleo (derivado de `ModuleSeeder`/`ModuleFunctionalitySeeder`/`ModuleFixSeeder`) |
| `backend/database/seeders/CoreAvailableServicesSeeder.php` | criado | serviço contratável do núcleo (derivado de `AvailableServicesSeeder`) |
| `backend/database/seeders/CoreProvisionSeeder.php` | criado | provisionamento mínimo idempotente (empresa/grupo/usuário/acessos/permissões) |
| `backend/app/Console/Commands/ProvisionCoreCommand.php` | criado | comando `gpros:provision-core` (guardas de ambiente, senha segura, credenciais fora do repo) |
| `backend/tests/Unit/CoreMigrationPathsTest.php` | criado | 9 testes da política de caminho/recusa do legado/preservação das 87 |
| `backend/tests/Feature/CoreSaasBootstrapTest.php` | criado | 10 testes de migrations, provisionamento, login, empresa, permissões, negações, logout e integridade |
| `backend/database/migrations-core/README.md` | modificado | política operacional, tabelas de infraestrutura e provisionamento (documentação de R-M3.1-5/D-M3.1-4) |
| `backend/README-ARCH.md` | modificado | seção “Migrations e provisionamento (SPEC M3.2)” |
| `AGENTS.md` (raiz) | modificado | regra permanente: caminho operacional, caminho histórico congelado e provisionamento |
| `docs/m3_2_nucleo_saas_operacional.md` | criado | este relatório |

**Não alterados:** as 87 migrations de `backend/database/migrations/`, os seeders legados
(`ModuleSeeder`, `UserSeeder`, `MasterCompanySeeder`, `DatabaseSeeder`…), modelos, controllers,
rotas e configurações de negócio, o `docker-compose.yml`, o Compose do ambiente descartável e
qualquer arquivo do projeto `gpros-crm-base`.

## 4. §1 — Fluxo de migrations seguro para o novo produto

### 4.1 Implementação

- **Política única** em `CoreMigrationPaths`: `CORE_RELATIVE = database/migrations-core`,
  `LEGACY_RELATIVE = database/migrations`, `resolve()` (respeita `--path` e recusa o legado) e
  `LEGACY_REFUSED_MESSAGE`.
- **Sobrescrita dos 5 comandos** cujo comportamento depende do caminho. `migrate:fresh` e
  `migrate:refresh` não precisam de subclasse: apenas encaminham `--path` para `migrate` /
  `migrate:reset` / `migrate:rollback`, que já são os comandos do produto.
- **Registro em `bootstrap/app.php`** com `->withCommands([...])`. O framework resolve comandos
  por *nome* via `ContainerCommandLoader` a partir de um `commandMap` preenchido por
  `#[AsCommand(name: …)]`; os comandos da aplicação são resolvidos **depois** dos do pacote
  (o `Artisan` roda os *bootstrappers* no construtor e recebe os comandos da app na sequência
  `resolveCommands($this->commands)->setContainerCommandLoader()`), portanto a entrada do
  produto vence para `migrate`, `migrate:reset`, `migrate:rollback`, `migrate:status` e
  `make:migration`.
- **Bindings no container**: o `MigrationServiceProvider` do framework injeta dependências
  apenas nas classes originais; as subclasses quebravam por autowiring
  (`Illuminate\Container\EntryNotFoundException`). Resolvido em
  `App\Providers\CoreMigrationServiceProvider` mapeando `migrator`, `events`,
  `migration.creator` e `composer`. Ajuste descoberto na execução (§10-B).

### 4.2 Comportamento observado (evidência de execução)

| Comando | Resultado |
|---|---|
| `php artisan migrate --pretend` | lista **apenas** `2026_10_12_000001_create_core_infrastructure_tables` (4 `CREATE TABLE`) |
| `php artisan migrate --force` | `2026_10_12_000001_create_core_infrastructure_tables … 215.43ms DONE` |
| `php artisan migrate --force` (2ª e 3ª) | `INFO Nothing to migrate.` |
| `php artisan migrate:status` | 58 linhas `Ran` (batch `[1]` = 57 da M3.1, batch `[2]` = infraestrutura), **0 `Pending`** |
| `php artisan migrate --path=database/migrations` | `RuntimeException: O caminho "database/migrations" contém as 87 migrations históricas…` · `exit_code_legado=1` |
| `php artisan migrate --path=database/migrations-core --pretend` | `INFO Nothing to migrate.` (caminho explícito aceito) |
| `php artisan make:migration smoke_core_path_check` | criado em `database/migrations-core/…` · `arquivos_smoke_no_legado=0` |
| `php artisan about --only=environment,drivers` | `Cache database · Queue database · Session database · Database mysql` |

### 4.3 Garantias

1. **As 87 migrations históricas permanecem intactas** — teste automatizado confere contagem
   exata (87 em `database/migrations`, 58 em `migrations-core`) e nenhum arquivo foi movido.
2. **Nenhuma migration exclusiva do Facilities é executada** — `migrate:status` não lista
   `create_work_sites_table`, `create_employees_table` nem `create_implantation_tasks_table`;
   o `--path` do legado é recusado.
3. **Histórico preservado** (tabela `migrations`): 58 registros, 0 de origem Facilities; nenhuma
   tabela recriada ou apagada — a migration de infraestrutura usa `Schema::hasTable()`.
4. **Fluxo único para migrations novas** — `make:migration` grava em `migrations-core`; nada é
   criado no diretório legado (duplicação zero).

## 5. §2 — Infraestrutura Laravel (drivers efetivamente usados)

### 5.1 Verificação das configurações

| Serviço | Configuração lida | Driver/valor adotado | Precisa de tabela? |
|---|---|---|---|
| Sessão | `config/session.php` → `env('SESSION_DRIVER','database')` | `database` (SaaS multiusuário) | **sim** → `sessions` |
| Cache | `config/cache.php` → `env('CACHE_DRIVER','database')` | `database` | `cache`/`cache_locks` **já existiam** (M3.1) → nada criado |
| Filas | `config/queue.php` → `env('QUEUE_CONNECTION','database')` + `QUEUE_FAILED_DRIVER=database-uuids` | `database` | **sim** → `jobs`, `failed_jobs` |
| Recuperação de senha | `config/auth.php` → broker `users`, tabela `password_reset_tokens` | broker de banco | **sim** → `password_reset_tokens` |
| Tokens de API | Sanctum (`personal_access_tokens`) | `database` | já existia (M3.1) |

Nenhum serviço externo foi instalado ou adotado (sem Redis/Memcached/SQS), conforme a restrição
da SPEC. Os *defaults* do produto permanecem exatamente os do repositório — a SPEC pediu para
**criar as tabelas necessárias aos drivers adotados**, não para trocar drivers.

### 5.2 Tabelas criadas (somente as que faltavam)

`2026_10_12_000001_create_core_infrastructure_tables.php` (`Schema::hasTable()` antes de cada
`Schema::create()`, portanto idempotente e sem recriar nada):

| Tabela | Origem do DDL |
|---|---|
| `sessions` | stub oficial do Laravel (`id`, `user_id`, `ip_address`, `user_agent`, `payload`, `last_activity` + índices) |
| `password_reset_tokens` | stub oficial (`email` PK, `token`, `created_at`) |
| `jobs` | stub oficial do driver `database` (`queue`, `payload`, `attempts`, `reserved_at`, `available_at`, `created_at`) |
| `failed_jobs` | stub oficial do driver `database-uuids` (`uuid` único, `connection`, `queue`, `payload`, `exception`, `failed_at`) |

**Não criada:** `job_batches` — o código do produto não usa `Bus::batch` (varredura em `app/`:
0 ocorrências de `Bus::batch`, `ShouldQueue` ou `dispatch(`). Decisão registrada em **D-M3.2-1**.

### 5.3 Evidência

- `migrate --pretend` mostrou exatamente 4 `CREATE TABLE` + 4 índices/unique (log em Anexo A).
- Migração aplicada em **215,43 ms**; segunda e terceira execuções: `Nothing to migrate.`
- Bancos: `29 → 33` tabelas; `information_schema` confirma as 4 novas.
- `php artisan about --only=drivers`: `Cache database · Queue database · Session database`.

## 6. §3 — Provisionamento mínimo

### 6.1 Composição (reuso × adaptação × exclusão)

| Seeder | Situação | Justificativa |
|---|---|---|
| `PlanSeeder` | **reusado verbatim** | planos `essencial`/`enterprise` são config de SaaS, idempotentes por `slug` |
| `GroupTemplateSeeder` | **reusado verbatim** | templates de perfil (Admin/Financeiro/Colaborador) usados pela UI de perfis; ignora módulos inexistentes |
| `ModuleSeeder` + `ModuleFunctionalitySeeder` + `ModuleFixSeeder` | **adaptados** → `CoreModuleSeeder` | remove módulos sem lastro no núcleo (financeiro/analytics) e normaliza hierarquia/rotas; mantém literalmente nomes, slugs, rotas, ícones, ordens, níveis e `role_required` |
| `AvailableServicesSeeder` | **adaptado** → `CoreAvailableServicesSeeder` | mantém apenas `comercial` (`is_required`), o serviço cujo módulo existe |
| `CompanySeeder`, `MasterCompanySeeder`, `UserSeeder`, `UserCompanyAccessSeeder`, `GroupSeeder`, `GroupModulePermissionSeeder`, `ModuleFixSeeder`(DML) | **substituídos** por `CoreProvisionSeeder` | continham IDs fixos e credenciais do legado (`admin@teste.com.br` / `123456`), proibidas por esta etapa |
| `RoleSeeder` | **excluído** | papéis são do Facilities (`Vigilante`, `Porteiro`, `Recepcionista`); `roles` fica vazia (FK `contract_services.role_id` é anulável) |
| `ServiceSeeder`, `ClientSegmentSeeder` | **excluídos** | dados operacionais/comerciais fictícios do Facilities (limpeza, portaria, segmentos) — proibidos nesta etapa |
| `DatabaseSeeder` | **inalterado e não executado** | pertence ao fluxo legado; não foi alterado para não afetar o produto atual |

Criado exclusivamente: **1** empresa de teste, **1** usuário administrador de teste, **1** grupo
administrativo com **16** permissões (todos os módulos permissionáveis, exceto o Cpainel, que é
exclusivo de `superadmin`), **21** módulos (10 módulos + 11 funcionalidades), **1** serviço
contratável habilitado para a empresa, **3** templates e **2** planos. Nenhum cliente, contrato,
proposta, ocorrência, segmento ou serviço operacional foi criado.

### 6.2 Comando `gpros:provision-core`

- **Guarda de ambiente:** bloqueia fora de `local`, `development` e `testing`
  (`exit code 1` e nenhum registro criado — coberto por teste automatizado).
- **Credenciais:** senha gerada por `Str::password(24)`; arquivo JSON gravado **fora do
  repositório** (recusa explícita de caminho dentro de `base_path()`/raiz do repositório),
  permissão `0600`; a senha só é impressa com `--show-password`.
- **Opções:** `--company-name`, `--company-cnpj`, `--admin-name`, `--admin-email`,
  `--credentials-file`, `--reset-password`.

### 6.3 Idempotência (3 execuções medidas)

| Execução | Resultado | Contagens |
|---|---|---|
| 1ª | cria tudo | `empresas=1 usuarios=1 grupos=1 acessos=1 modulos=21 permissoes=16 servicos=1 servicos_empresa=1 templates=3 planos=2` |
| 2ª (sem `--reset-password`) | `Senha … preservada`; `md5` do arquivo de credenciais inalterado (`2122677b…`) | **idênticas** |
| 3ª | idem 2ª | **idênticas** |

`--reset-password` foi exercitado na suíte automatizada: gera nova senha, reescreve o arquivo,
mantém todas as contagens e preserva a capacidade de login com a senha nova.

## 7. §4 — Inicialização e validação funcional (8 itens)

Execução em **runner efêmero** (`docker run --rm`, imagem local `gpros-crm-base-backend:latest`,
`--network gpros_sanit_network`, sem publicar portas), contra o MySQL descartável `gpros_sanit`
já existente. Dois níveis de prova: **testes automatizados** (`php vendor/bin/phpunit`, mesma
conexão do backend) e **HTTP real** (`php -S` em `127.0.0.1:8080` + `curl`, 15 verificações).

| # | Item da SPEC | Como foi validado | Resultado |
|---|---|---|---|
| 1 | Inicialização do backend Laravel | `php artisan --version` → `Laravel Framework 11.51.0` (PHP 8.3.33); `php artisan about --only=environment,drivers`; `/up` respondeu `200` | **OK** |
| 2 | Autenticação do usuário de teste | `POST /api/v1/auth/login` com as credenciais **geradas pelo provisionamento** (`admin@gpros-grafica.test`) → `200` + `data.token`; token vinculado à empresa (`personal_access_tokens.company_id`) | **OK** (HTTP + teste) |
| 3 | Identificação da empresa autorizada | `GET /api/v1/auth/me` → `200`, `data.company.id` = empresa do token, `data.company.cnpj` conferido; `app('company_id')` populado por `company.context` | **OK** (HTTP + teste) |
| 4 | Carregamento das permissões e módulos | `GET /api/v1/me/modules` → `200`; módulos visíveis: `dashboard, comercial, clients, contracts, adm, users, settings`; Cpainel **não** exposto ao papel `admin`; `GET /api/v1/users` (protegido por `module.permission:users.cadastro,view`) → `200` | **OK** (HTTP + teste) |
| 5 | Negação de acesso sem autenticação | `401` em `/api/v1/auth/me`, `/api/v1/me/modules`, `/api/v1/users` e `/api/v1/diagnostic` | **OK** (HTTP + teste) |
| 6 | Negação a empresa não autorizada | `POST /api/v1/auth/switch-company` com empresa inexistente → `403`; com empresa existente **sem vínculo** do usuário → `403`; a empresa autorizada continuou acessível | **OK** (HTTP + teste) |
| 7 | Logout e encerramento da sessão | `POST /api/v1/auth/logout` → `200`; token removido (`tokens_restantes=0`); `GET /api/v1/auth/me` com o token antigo → `401` | **OK** (HTTP + teste) |
| 8 | Integridade dos registros após os testes | `db_report` (§8): 0 órfãos, 0 tokens residuais, 0 duplicados, 0 tabelas Facilities, contagens provisionadas intactas; `DatabaseTransactions` reverte tudo o que a suíte cria | **OK** (HTTP + teste) |

Resumo do smoke HTTP (`out/http_smoke.log`): `PASS=15 FAIL=0`.

Testes do núcleo desta etapa, isolados (`php vendor/bin/phpunit --filter
'CoreMigrationPathsTest|CoreSaasBootstrapTest'`): **`OK (19 tests, 112 assertions)`**.
O restante da suíte confirma `83 testes / 377 asserções`, **0 falhas novas** e os 33 erros
pré-existentes descritos em §10-A.

## 8. §4 — Integridade medida após os testes

Saída de `tools/db_report.php` (`out/db_report.json`), no contexto real da aplicação:

| Métrica | Valor |
|---|---|
| Tabelas | **33** (`tabelas_total`) |
| Migrations aplicadas | **58** |
| Migrations exclusivas do legado na tabela `migrations` | **0** |
| Tabelas exclusivas de Facilities presentes | **0** (`facilities_tabelas_presentes: []`) |
| Módulos sem lastro no núcleo (financeiro/analytics/…) | **0** (`modulos_invalidos: []`) |
| Permissões órfãs (`group_module_permissions` sem módulo) | **0** |
| Acessos órfãos (`user_company_access` sem usuário/empresa) | **0** |
| Tokens residuais | **0** |
| E-mails/CNPJs duplicados | **0 / 0** |
| Linhas por tabela | `companies 1 · users 1 · groups 1 · user_company_access 1 · modules 21 · group_module_permissions 16 · available_services 1 · company_module_settings 1 · group_templates 3 · group_template_permissions 26 · plans 2` |
| Tabela de infraestrutura | `sessions` / `cache` com poucas linhas de **runtime** (ver nota) · `jobs 0 · failed_jobs 0 · password_reset_tokens 0` |

As linhas em `sessions`/`cache` são **estado de execução** gerado pelos próprios smokes HTTP
(1 sessão por execução do smoke + chaves de rate-limit do `throttle:login`); a medição do
`db_report` ocorreu com `sessions 2 · cache 2` e a contagem final após a última execução ficou
em `sessions 3 · cache 2`. Não são dados de negócio e não foram removidas (a etapa proíbe apagar
dados criados).

## 9. Restrições da SPEC — como foram respeitadas

| Restrição | Situação observada |
|---|---|
| Não alterar o projeto `gpros-crm-base` | nenhum arquivo, container ou volume do projeto base foi tocado (imagem local usada apenas como runner; origem somente leitura) |
| Não acessar produção ou VPS | nenhum acesso; todas as medições são locais |
| Não importar dumps | nenhum dump/importação executada; banco criado apenas por migrations + provisionamento |
| Não recriar o banco descartável | `gpros_sanit_mysql` permaneceu no ar durante toda a etapa; volume `gpros_sanit_mysql_data` preservado |
| Não apagar tabelas ou dados já criados | nenhum `DROP`/`DELETE` de estrutura; migrations de infraestrutura só criam o ausente (`hasTable`); nenhum dado da M3.1 removido |
| Não alterar funcionalidades comerciais | nenhum arquivo de módulo comercial (`Clients`, `Company`, `Cpanel`, `Permissions`) foi modificado; seeders legados intactos |
| Não executar commit, push ou deploy | `HEAD` inalterado (`f2af7b1`); nenhum commit/push |
| Não realizar nova auditoria geral de migrations ou Docker | apenas o necessário para o fluxo (nenhum inventário/auditoria nova) |
| Sem Compose legado / sem interferir em outros projetos | o Compose do repositório **não** foi iniciado; o runner usa a rede interna `gpros_sanit_network`; outros containers em execução (`interno_web`, `appcrm_web`, `interno_db`, `appcrm_db`) não foram afetados |
| Sem expor portas | `docker-compose.sanit.yml` não publica portas e o runner não usou `-p`; nenhuma porta do MySQL descartável foi exposta |
| Credenciais fora do Git | arquivo JSON em `/tmp/gpros_m32/out/` (modo `0600`), removido ao final; nenhum `.env`/segredo versionado |

## 10. Achados reais da execução

**A. 33 erros pré-existentes em testes legados (`plan_id` obrigatório) — não causados por esta etapa.**
A suíte atual tem **83 testes**; `33` deles falham ao criar uma empresa de teste com
`Company::create([...])` **sem `plan_id`** (e com a chave `'plan' => 'basic'`, coluna que não
existe no modelo atual):

```
SQLSTATE[HY000]: General error: 1364 Field 'plan_id' doesn't have a default value
(SQL: insert into `companies` (`name`, `cnpj`, `status`, `settings`, `updated_at`, `created_at`) …)
```

Arquivos/linhas: `AuthModuleTest.php:374`, `CompanyDocumentTest.php:269`,
`CompanyProfileTest.php:133`, `CpanelCompanyCreationTest.php:20/34/79/103`,
`CompanySettingsTest.php:18/33/69`, `CompanyServiceControllerTest.php:122`.
A causa é independente desta etapa: o schema aprovado na M3.1 (`migrations-core`, migration
`normalize_companies_plan_status_and_main_document`, cópia **fiel** da histórica) tem
`companies.plan_id` `NOT NULL` e não tem a coluna `plan` — os *fixtures* é que continuam no
formato antigo. **Não corrigi os testes** (fora do escopo desta SPEC): ver **D-M3.2-2**.
Observação relevante: com o banco provisionado, outras verificações que dependem de módulos
passaram a funcionar (a M3.1 entregou o banco sem dados, o que fazia mais testes falharem).

**B. Subclasses de comando precisaram de bindings explícitos.**
`php artisan migrate` resolvia `CoreMigrateCommand` mas o container lançava
`Illuminate\Container\EntryNotFoundException` — o framework registra as dependências
(`migrator`, `migration.creator`, `composer`) apenas para as classes originais. Corrigido com
`CoreMigrationServiceProvider` (novo arquivo) e reconfirmado: os 5 nomes resolvem para as classes
do produto.

**C. `RequestGuard` cacheia o usuário dentro do mesmo teste (artefato do harness).**
Após o `logout`, a segunda requisição no **mesmo teste** voltava `200` porque o guard `sanctum`
(`Illuminate\Auth\RequestGuard`) mantém `$this->user` e o harness reutiliza a mesma instância de
aplicação entre requisições (`setRequest()` não zera o cache). Em **HTTP real** (servidor
embutido, requisições independentes) o comportamento correto é observado: `logout` → `401`. O
teste foi ajustado com `$this->app['auth']->forgetGuards()` e comentário explicativo; o
`assertDatabaseMissing` do token continua garantindo a invalidação.

**D. `auto_increment` com lacuna.**
Os IDs provisionados são `2` (empresa, grupo, usuário) por causa de uma tentativa anterior
abortada por **A/B** (nenhuma linha duplicada foi criada). Cosméticos, sem efeito funcional.

**E. Falha de teste dependente do frontend (harness).**
`tests/Unit/CoreContractStructureTest::test_menu_contract_is_shared_without_freezing_module_entries`
lê `../frontend/services/menuService.ts`. Como o runner monta apenas o backend, a leitura falhava;
o runner passou a montar `frontend/` em `/var/www/frontend:ro` e o teste passou. Nenhuma alteração
de produto foi necessária.

## 11. Pendências e decisões solicitadas à Gerência

| ID | Pendência | Impacto | Opções |
|---|---|---|---|
| **D-M3.2-1** | `job_batches` **não** foi criada (nenhum uso de `Bus::batch` no código). | baixo — só aparece se o produto passar a usar batch de jobs | (a) manter assim (recomendado) ou (b) criar preventivamente para completar o driver |
| **D-M3.2-2** | **33 erros pré-existentes** na suíte legada por `Company::create()` sem `plan_id` (§10-A). | médio — mascara o restante da suíte | (a) autorizar ajuste pontual dos *fixtures* em etapa própria ou (b) manter como dívida registrada |
| **D-M3.2-3** | Módulos `financeiro`/`analytics` (e filhos) **omitidos** do provisionamento, com `available_services` reduzida a `comercial`, porque suas tabelas não existem no núcleo limpo. | baixo | (a) manter (recomendado) e reintroduzir quando as tabelas existirem ou (b) reinstituir módulos sem tabela (não recomendado) |
| **D-M3.2-4** | Rótulo do módulo `contracts` = **“Propostas”** com rota `/comercial/contratos` (herdado literalmente do legado, que era inconsistente). | baixo (cosmético de menu) | (a) manter por fidelidade ao legado ou (b) renomear para “Contratos”, alinhando rótulo, rota, tabela e telas |
| **D-M3.2-5** | `password_reset_tokens` foi criada (broker `users` configurado), embora a recuperação hoje seja **administrativa** (`POST /api/v1/users/{id}/reset-password`). | baixo | (a) manter a tabela/broker prontos (recomendado) ou (b) remover a tabela |
| **D-M3.2-6** | Política de sessão: mantido `SESSION_DRIVER=database` (SaaS multiusuário) e criada `sessions`; a suíte usa `array` (`phpunit.xml`). | baixo | (a) manter (recomendado) ou (b) fixar `file` para reduzir I/O no banco |
| **D-M3.2-7** | Herdadas da M3.1, ainda abertas: **D-M3.1-2** (`shift_info`/`scale_info` em 4 colunas) e **D-M3.1-5** (`uq_contracts_company_id` excluído). | baixo | decidir remoção/retenção — nenhuma bloqueia o núcleo |

**Resolvidas por esta etapa:** D-M3.1-1 (tabelas de framework — criadas apenas as dos drivers
adotados), D-M3.1-3 (kit de provisionamento — comando idempotente + seeders adaptados) e
D-M3.1-4 (política do caminho legado — caminho limpo é o padrão e o legado é recusado).

## 12. Riscos

| ID | Risco | Probabilidade / impacto | Mitigação |
|---|---|---|---|
| R-M3.2-1 | Reativar o caminho legado (`--path=database/migrations`) | baixa / alto | recusa explícita em `CoreMigrationPaths`; regra em `AGENTS.md` e `README-ARCH.md`; teste dedicado |
| R-M3.2-2 | Nova migration criada fora do caminho operacional | baixa / médio | `make:migration` sobrescrito grava em `migrations-core`; teste verifica o legado vazio |
| R-M3.2-3 | Provisionamento rodar em produção | baixa / alto | comando bloqueado fora de `local/development/testing` (com teste); credenciais fora do repositório |
| R-M3.2-4 | Divergência entre `migrations-core` e `database/migrations` ao evoluir o schema | média / médio | legado é histórico congelado (não recebe migrations novas); política documentada no `README.md` do diretório |
| R-M3.2-5 | Suíte legada com 33 erros mascarar regressões do núcleo | média / médio | erros isolados por causa (`plan_id`) e registrados em D-M3.2-2; os 19 testes novos do núcleo passam integralmente |

## 13. Critérios de aceite da SPEC

| Critério | Evidência | Status |
|---|---|---|
| Fluxo padrão de migrations seguro para o novo produto | `migrate` sem `--path` executa `migrations-core`; legado recusado; `make:migration` no fluxo único (§4) | **Atendido** |
| Backend Laravel inicializando corretamente | Laravel 11.51.0 / PHP 8.3.33; `/up` `200`; `about` com drivers corretos (§7, item 1) | **Atendido** |
| Autenticação funcional | login do usuário provisionado `200` + token; logout `200` e token invalidado (`401`) (§7, itens 2 e 7) | **Atendido** |
| Empresa e permissões aplicadas corretamente | `/auth/me` identifica a empresa do token; `/me/modules` filtra por permissão; Cpainel não exposto ao `admin`; `401` sem token e `403` para empresa não autorizada (§7, itens 3–6) | **Atendido** |
| Provisionamento mínimo reproduzível | 3 execuções com contagens idênticas; credenciais seguras fora do Git (§6) | **Atendido** |
| Testes executados e resultados registrados | 83 testes / 377 asserções; 19 testes novos do núcleo verdes; 33 erros pré-existentes isolados e documentados; smoke HTTP 15/15 (§7, §8, §10-A) | **Atendido com ressalva registrada** |
| Nenhum impacto nos demais projetos | `gpros-crm-base`, Compose legado, banco oficial e outros containers intocados (§9) | **Atendido** |

## 14. Reprodução das medições

```bash
# 0) instrumentos fora do repositório
mkdir -p /tmp/gpros_m32/tools /tmp/gpros_m32/out   # scripts descritos em §2.3

# 1) preparar cópia de trabalho + runner.env (credenciais do ambiente descartável)
bash /tmp/gpros_m32/run.sh prepare

# 2) fluxo padrão de migrations, recusa do legado e make:migration
bash /tmp/gpros_m32/run.sh migrations guard make

# 3) provisionamento (3 execuções, para provar idempotência)
bash /tmp/gpros_m32/run.sh provision idempotence provision

# 4) suíte automatizada (mesma conexão do backend)
bash /tmp/gpros_m32/run.sh tests

# 5) HTTP real + relatório de integridade
bash /tmp/gpros_m32/run.sh smoke

# 6) estado final do banco descartável
bash /tmp/gpros_m32/run.sh final
```

Cada etapa grava em `/tmp/gpros_m32/run.log`; evidências adicionais em `/tmp/gpros_m32/out/`
(`http_smoke.log`, `db_report.json`, `php_server.log`). O runner usa `docker run --rm` na rede
`gpros_sanit_network`, sem publicar portas e sem alterar o repositório (a aplicação é copiada
por `rsync` para `/tmp/gpros_m32/backend`).

## 15. STOP, restrições e encerramento

- Nenhuma condição de STOP foi acionada: não houve risco a outro projeto, perda de dados,
  mudança relevante na arquitetura aprovada nem impossibilidade de validar a autenticação.
- `HEAD` permanece `f2af7b1`; **nenhum commit/push** foi executado.
- Os instrumentos temporários com segredo (`/tmp/gpros_m32/runner.env`), o arquivo de credenciais
  de teste e a cópia de trabalho da aplicação foram **removidos** ao final; os scripts e logs de
  evidência permanecem em `/tmp/gpros_m32/` (`run.sh`, `tools/`, `run.log`, `out/`), sem qualquer
  credencial.
- **Aguarda-se QA da Gerência.** Não houve avanço para backup/restauração/importação nem
  execução de M2.8/M2.10.

## Anexo A — Log da execução (evidência, truncado)

```
$ bash /tmp/gpros_m32/run.sh baseline
==================== 0. host: baseline do banco descartavel ====================
senha_recebida_bytes=40
tabelas=29
migrations_aplicadas=57
empresas=0 usuarios=0 modulos=0

$ bash /tmp/gpros_m32/run.sh init
==================== 1. backend Laravel inicializa ====================
Laravel Framework 11.51.0
  Environment ..... local          Drivers
  PHP Version ..... 8.3.33           Cache ...... database
  Database ........ mysql            Queue ...... database
  Debug Mode ...... ENABLED          Session .... database

$ bash /tmp/gpros_m32/run.sh migrations
==================== 2. fluxo padrao de migrations (database/migrations-core) ====================
   INFO  Running migrations.
  2026_10_12_000001_create_core_infrastructure_tables ...
  ⇂ create table `sessions` (...) ⇂ alter table `sessions` add index `sessions_user_id_index`(`user_id`)
  ⇂ create table `password_reset_tokens` (...)
  ⇂ create table `jobs` (...) ⇂ alter table `jobs` add index `jobs_queue_index`(`queue`)
  ⇂ create table `failed_jobs` (...) ⇂ alter table `failed_jobs` add unique `failed_jobs_uuid_unique`(`uuid`)
   INFO  Running migrations.
  2026_10_12_000001_create_core_infrastructure_tables .......... 215.43ms DONE
   INFO  Nothing to migrate.
  (migrate:status)  2026_10_12_000001_create_core_infrastructure_tables ........ [2] Ran

$ bash /tmp/gpros_m32/run.sh guard
==================== 3. caminho legado recusado / caminho core explicito aceito ====================
  RuntimeException: O caminho "database/migrations" contém as 87 migrations históricas (inclui
  Facilities) e está desativado neste produto. Use o caminho operacional padrão
  "database/migrations-core" — o equivalente a `php artisan migrate` sem `--path`. Detalhes em
  docs/m3_2_nucleo_saas_operacional.md.
exit_code_legado=1
   INFO  Nothing to migrate.        # --path=database/migrations-core (aceito)

$ bash /tmp/gpros_m32/run.sh make
==================== 4. make:migration cria no caminho operacional (unico fluxo) ====================
   INFO  Migration [database/migrations-core/2026_10_12_154637_smoke_core_path_check.php] created successfully.
2026_10_12_154637_smoke_core_path_check.php
arquivos_smoke_no_legado=0
   INFO  Nothing to migrate.

$ bash /tmp/gpros_m32/run.sh provision
==================== 5. provisionamento minimo ====================
  Database\Seeders\PlanSeeder ..................................... 19 ms DONE
  Database\Seeders\CoreModuleSeeder ............................... 64 ms DONE
  Database\Seeders\CoreAvailableServicesSeeder ..................... 6 ms DONE
  Database\Seeders\GroupTemplateSeeder ............................ 97 ms DONE
   INFO  Provisionamento do núcleo SaaS concluído (idempotente).
  Empresa .......................... #2 GPROS Gráfica (Teste) (11222333000181)
  Grupo administrativo ...................................... #2 Administrador
  Administrador .................................. #2 admin@gpros-grafica.test
  Módulos ativos .......................................................... 21
  Permissões do grupo ..................................................... 16
empresas=1 usuarios=1 grupos=1 acessos=1 modulos=21 permissoes=16 servicos=1 servicos_empresa=1 templates=3 planos=2
600 /out/core-credentials.json

$ bash /tmp/gpros_m32/run.sh idempotence
==================== 6. provisionamento idempotente (2a execucao) ====================
2122677b685b69c30b5645f4f4f93106  /out/core-credentials.json
   INFO  Provisionamento do núcleo SaaS concluído (idempotente).
  Senha .................... preservada (use --reset-password para gerar nova)
2122677b685b69c30b5645f4f4f93106  /out/core-credentials.json

$ bash /tmp/gpros_m32/run.sh tests
==================== 7. testes automatizados ====================
Tests: 83, Assertions: 377, Errors: 33.      # 33 erros pré-existentes (plan_id) — §10-A

$ bash /tmp/gpros_m32/run.sh smoke
==================== 8. HTTP local (servidor embutido + curl) e integridade ====================
backend /up: 200
usuario de teste: admin@gpros-grafica.test
PASS  health publico (HTTP 200)
PASS  login do usuario de teste (HTTP 200)
empresa autorizada no token: #2 | role=admin | needsPasswordChange=false
PASS  empresa identificada no login (HTTP 2)
PASS  me identifica empresa autorizada (HTTP 200)
PASS  empresa do /me == empresa do token (HTTP 2)
PASS  modulos do usuario de teste (HTTP 200)
modulos visiveis: dashboard,comercial,clients,contracts,adm,users,settings
PASS  menu contem o modulo clients
PASS  menu contem o modulo contracts
PASS  Cpainel nao exposto ao papel admin
PASS  negacao: /auth/me sem token (HTTP 401)
PASS  negacao: /me/modules sem token (HTTP 401)
PASS  negacao: /users sem token (HTTP 401)
PASS  negacao: empresa inexistente (HTTP 403)
PASS  logout (HTTP 200)
PASS  token invalidado apos logout (HTTP 401)

resumo http smoke: PASS=15 FAIL=0

$ bash /tmp/gpros_m32/run.sh final
==================== 9. host: estado final do banco descartavel ====================
tabelas=33
migrations_aplicadas=58
legado_na_tabela_migrations=0
tokens_restantes=0
permissoes_orfas=0
modulos_sem_lastro=0
sessoes=2 cache=2 jobs=0 failed_jobs=0 password_reset_tokens=0
```

## Anexo B — Rastreabilidade com as etapas anteriores

| Etapa | Entrega | Como a M3.2 se apoia |
|---|---|---|
| M2.8-A/B | classificação A/B/C/D e plano de saneamento | origem das 30 exclusões do caminho limpo (mantidas intactas) |
| M2.10-A | consolidação de domínio (DD-1/DD-2/DD-3) | módulos/serviços do Facilities omitidos do provisionamento (§6.1) |
| M2.10-C/E | MySQL descartável `gpros_sanit_mysql` (`gpros_sanit`) sem portas | único banco usado nesta etapa; **não** recriado |
| M2.10-F | auditoria de origem do banco | confirmação de que as tabelas de framework não existiam (D-M3.1-1) |
| M3.1 | caminho limpo `migrations-core` (57 migrations, 29 tabelas) | base direta: 87 preservadas, 57 aplicadas, histórico mantido |
| **M3.2 (esta)** | caminho operacional padrão + infraestrutura + provisionamento mínimo + validação funcional | núcleo SaaS operando com autenticação, multiempresa e permissões |
