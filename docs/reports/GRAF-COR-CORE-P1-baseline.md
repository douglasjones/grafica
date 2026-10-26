# GRAF-COR-CORE-P1 — Proteção e baseline do Core SaaS (diagnóstico)

- **SPEC:** GRAF-COR-CORE-P1 — Proteção e baseline do Core SaaS
- **Natureza:** diagnóstico **somente-leitura**. Nenhuma implementação, nenhum commit, nenhum push, nenhum deploy.
- **Produto/repositório:** GPROS Gráfica — `<repo>`
- **Data de execução:** 15/10/2026
- **Branch/HEAD no início da sessão:** `main` / `06ed875` — `feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)`; `origin/main...main` = `0 / 1` (1 commit local à frente, não publicado)
- **Ferramentas de CodeGraph utilizadas:** `codegraph explore "EnsureModulePermission EnsureCompanyAdmin CompanyContext CoreMigrationPaths DatabaseSeeder"` (29 símbolos em 5 arquivos) e `codegraph explore "EnsureSuperAdmin EnsureAdmin middleware alias"`; `codegraph status` para aferição do índice. **Contingência registrada:** a ferramenta MCP `codegraph_explore` **não está exposta** no ambiente desta sessão (lista de tools sem servidor MCP de CodeGraph); as consultas foram feitas pela CLI `codegraph` 1.4.1 (`$(command -v codegraph)`), cujo índice foi confirmado atualizado (294 arquivos) antes das leituras diretas complementares.

---

## 1. Escopo executado

| # | Item verificado | Método | Resultado |
|---|---|---|---|
| 1 | Prova de isolamento do ambiente de teste | `docker inspect/ps`, `network inspect`, `volume ls`, bootstrap do Laravel no runner | **Passou** (com 1 ressalva — ver F-1) |
| 2 | Suíte de testes (Unit / Feature / completa) | execução **serial** em banco descartável `gpros_sanit` | **Unit OK**, **Feature OK**, **Full OK** |
| 3 | 17 testes estruturais direcionados do Core | execução serial (`php vendor/bin/phpunit --filter`) | **17/17 OK** |
| 4 | Verificação estática do frontend | `npx tsc --noEmit`, `npm run build` | **EXIT=0** nos dois |
| 5 | Migrations e caminho operacional | `migrate:status`, contagem de arquivos, `CoreMigrationPaths` | **60 Ran / 0 Pending**; legado (87) preservado e inexecutável |
| 6 | Inventário de rotas e proteções (§4) | `route:list --json` + análise programática + leitura dos middlewares | **106 rotas; 0 autenticadas sem contexto de empresa** |
| 7 | Provisionamento × domínio Contratos | consulta ao banco provisionado + leitura da cadeia de seeders | **Nenhum registro `contracts` provisionado** (1 ressalva — ver F-2) |
| 8 | Neutralização do `DatabaseSeeder` | teste dedicado + verificação **operacional** (`db:seed` com digest antes/depois) | **No-op comprovado** |

**Nada foi implementado.** O único arquivo criado no repositório é este relatório. Todos os artefatos de evidência (logs, JSON de rotas, `env` do runner) ficam **fora do repositório**, em `/private/tmp/gpros-core-p1/`.

---

## 2. Ambiente e prova de isolamento (§3.5)

### 2.1 Banco e rede descartáveis

| Item | Evidência |
|---|---|
| Container do banco | `gpros_sanit_mysql` — `Up 23 hours (healthy)`, expõe apenas `3306/tcp, 33060/tcp` **sem publicação de porta** |
| Rede | `gpros_sanit_network` — `internal=true` (sem rota para fora); membros: `gpros_sanit_mysql` e `gpros_grafica_backend` (ver **F-1**) |
| Volume | `gpros_sanit_mysql_data` (dedicado ao sanit) |
| Bancos existentes na instância descartável | `gpros_sanit`, `information_schema`, `performance_schema` — **nenhum banco do produto persistente** |
| Projeto Compose do sanit | `gpros-grafica-sanit` (separado do projeto `gpros-grafica`) |
| Stack persistente do produto | `docker compose ps` falha com `required variable DB_PASS is missing` (sem `.env`), e `gpros_mysql` (projeto `gpros-crm-base`) está `Exited` há 4 semanas → **o banco persistente do produto não está em execução** |

### 2.2 Runner efêmero (invocação validada)

```
docker run --rm --network gpros_sanit_network --env-file <fora-do-repo>/runner.env \
  -e APP_ENV=testing \
  -v "<repo>/backend":/var/www/html -v "<repo>/frontend":/var/www/frontend:ro \
  -w /var/www/html gpros-grafica-runtime:local php vendor/bin/phpunit --colors=never
```

- Imagem: `gpros-grafica-runtime:local` — `sha256:3686b36b1f3f31bc8a731f83e0fd29c38b291fc67e5d56ba5c7e7410afed96fc` (criada em 11/09/2026).
- Runtime confirmado no runner: **PHP 8.3.33**, **PHPUnit 11.5.55**, `connection=mysql`, `host=gpros_sanit_mysql`, `database=gpros_sanit`, `env=testing`, `versao=1.0.0`.
- Credenciais: `--env-file` apontando para `/private/tmp/gpros-core-p1/runner.env` (chmod 600, gerado a partir de `$HOME/.config/gpros-grafica-sanit/env.mysql`), **nunca** impressas em log e **fora** do repositório.
- **Obrigatoriedade do mount do frontend:** 7 testes leem fontes do frontend em `/var/www/frontend`. Sem esse mount a suíte falha com `Expected source file to be readable: ../frontend/...` (5 falhas em `ContractsLegacyRemovalTest`, 2 em `CoreContractStructureTest`) — ver §4.2.

### 2.3 Estado do banco descartável

- **32 tabelas** (núcleo SaaS + comercial + infraestrutura Laravel).
- **0 tabelas** cujo nome começa com `contract` → o domínio legado Contratos **não existe** no caminho limpo.
- Não existe tabela `module_functionalities`: as funcionalidades são linhas de `modules` com `level = 3` (confirmado no inventário de §5.5).

### 2.4 Ressalva de isolamento (F-1) — leitura obrigatória junto com §3.5

O isolamento **contra o exterior** é integral: rede `internal=true`, MySQL descartável sem porta publicada, banco do produto persistente ausente da instância. O que **não** está isolado é o perímetro interno: o container `gpros_grafica_backend` (projeto `gpros-grafica`, `Up 22 hours` durante a sessão, `127.0.0.1:8099 → 8000/tcp`) está anexado a `gpros_sanit_network` com `APP_ENV=local`, `DB_HOST=gpros_sanit_mysql` e `DB_DATABASE=gpros_sanit` — ou seja, o backend de desenvolvimento consome o **mesmo** banco usado pelos testes. Detalhamento e recomendações em **§8-F-1**.

---

## 3. Resultados dos testes

### 3.1 Suítes completas (execução **serial** contra `gpros_sanit`)

| Suíte | Comando | Resultado | Log |
|---|---|---|---|
| Unit | `php vendor/bin/phpunit tests/Unit --colors=never` | **OK (19 testes, 263 asserções)** | `out/unit.log` |
| Feature | `php vendor/bin/phpunit tests/Feature --colors=never` | **OK (110 testes, 1405 asserções)** | `out/feature2.log` |
| Completa | `php vendor/bin/phpunit --colors=never` | **OK (129 testes, 1668 asserções)** — `EXIT=0`, `Time: 00:07.295` | `out/full2.log` |

Consistência aritmética: `19 + 110 = 129` testes e `263 + 1405 = 1668` asserções — a suíte completa equivale exatamente à soma de Unit + Feature.

### 3.2 Testes estruturais direcionados (execução serial, um processo por classe)

| Classe de teste | Resultado |
|---|---|
| `CoreSaasBootstrapTest` | OK (10 testes, 99 asserções) |
| `ContractsLegacyRemovalTest` | OK (10 testes, 806 asserções) |
| `DatabaseSeederNeutralizationTest` | OK (5 testes, 64 asserções) |
| `CoreMigrationPathsTest` | OK (9 testes, 25 asserções) |
| `CoreContractStructureTest` | OK (9 testes, 237 asserções) |
| `AuthModuleTest` | OK (16 testes, 83 asserções) |
| `PermissionsModuleTest` | OK (13 testes, 50 asserções) |
| `UserResetPasswordTest` | OK (2 testes, 11 asserções) |
| `CpanelCompanyCreationTest` | OK (3 testes, 19 asserções) |
| `CpanelGroupTemplateTest` | OK (3 testes, 13 asserções) |
| `CompanyServiceAuthorizationTest` | OK (20 testes, 95 asserções) |
| `CompanyServiceControllerTest` | OK (3 testes, 13 asserções) |
| `CompanySettingsTest` | OK (2 testes, 16 asserções) |
| `CompanyProfileTest` | OK (4 testes, 17 asserções) |
| `CompanyDocumentTest` | OK (10 testes, 40 asserções) |
| `CommercialDemandsTest` | OK (6 testes, 70 asserções) |
| `ClientCreationTest` | OK (2 testes, 8 asserções) |

**Total direcionado: 17/17 classes OK** (logs `out/f_<Classe>.log`, gerados entre 09:46:29 e 09:47:02, todos com código de saída 0).

### 3.3 Frontend

| Verificação | Comando | Resultado |
|---|---|---|
| Tipagem estrita | `npx tsc --noEmit` | `TSC_EXIT=0`, **sem nenhuma saída** (nenhum erro) |
| Build de produção | `npm run build` | **EXIT=0**, `✓ Compiled successfully`, 33 rotas geradas, **sem warnings/erros** |

### 3.4 Migrations

| Item | Valor |
|---|---|
| Arquivos em `backend/database/migrations-core/` | **60** |
| Registros executados (`migrations`) | **60 `Ran` / 0 `Pending`**, maior `batch = 4` |
| Migrations do domínio Contratos (históricas, preservadas) | **11** (`create_contracts_table`, `create_contract_services_table`, 4 expansões, 3 ajustes de nulabilidade, 1 normalização de status, 1 fechamento) + **1** migration de remoção |
| Arquivos em `backend/database/migrations/` (legado congelado) | **87** — preservados, **não executados** (recusa explícita por `CoreMigrationPaths`) |

---

## 4. Artefatos de execução (não são regressões do produto)

### 4.1 Concorrência — banco descartável compartilhado por dois processos

Na primeira tentativa, `tests/Feature` e a suíte completa foram disparadas **em paralelo** contra o mesmo schema `gpros_sanit` (`out/feature.log`, 09:41:08):

```
Tests: 110, Assertions: 1396, Errors: 1, Failures: 1.
 - SQLSTATE[23000]: Integrity constraint violation: 1452
   Cannot add or update a child row: a foreign key constraint fails
   (`gpros_sanit`.`users`, CONSTRAINT `users_company_id_foreign` ...)
 - SQLSTATE[40001]: Serialization failure: 1213
   Deadlock found when trying to get lock ... insert into `personal_access_tokens`
```

**Refutação:** reexecutada **serialmente** (`out/feature2.log`), a suíte Feature passa limpa — `OK (110 testes, 1405 asserções)`. O erro é artefato de **dois processos concorrentes escrevendo no mesmo banco** (registros apagados/recriados por uma transação enquanto a outra os referencia), exatamente o efeito amplificado pelo **F-1**. **Diretriz:** nunca executar duas suítes simultaneamente contra `gpros_sanit`.

### 4.2 Invocação incompleta — mount do frontend ausente

Uma segunda rodada da suíte completa via `php artisan test` **sem** o mount `-v "<repo>/frontend":/var/www/frontend:ro` (`out/full2-artefato-mount-errado.log`) produziu `Tests: 7 failed, 114 warnings, 8 passed (1594 assertions)` em 6,39s, com causas explícitas:

```
FAILED Tests\Unit\CoreContractStructureTest > menu contract is shared ...
  Expected source file to be readable: ../frontend/services/menuService.ts
FAILED Tests\Unit\CoreContractStructureTest > contracts placeholder page ...
  Expected source file to be readable: ../frontend/app/(main)/comercial/clientes/[clientId]/page.tsx
FAILED Tests\Feature\ContractsLegacyRemovalTest > client page keeps exac...
  A página de detalhe do cliente deve existir
  Failed asserting that file "/var/www/frontend/app/(main)/comercial/clientes/[clientId]/page.tsx" exists.
```

---

## 5. Proteções do Core (critérios §4)

### 5.1 Inventário de rotas e de middleware

`php artisan route:list --json` → **106 rotas** (102 em `api/v1`), das quais **6 públicas** e **100 autenticadas**.

Rotas públicas (as únicas sem `auth:sanctum`):

| Método | URI | Middleware |
|---|---|---|
| `GET|HEAD` | `/` | `web` |
| `POST` | `api/v1/auth/login` | `api`, `ThrottleRequests:login` |
| `GET|HEAD` | `api/v1/health` | `api` |
| `GET|HEAD` | `sanctum/csrf-cookie` | `web` |
| `GET|HEAD` | `storage/{path}` | *(vazio)* |
| `GET|HEAD` | `up` | *(vazio)* |

Cobertura de proteção nas 100 rotas autenticadas:

| Middleware | Rotas | Efeito |
|---|---|---|
| `Illuminate\Auth\Middleware\Authenticate:sanctum` | 100 | exige token Sanctum válido |
| `token.expiration` (`EnsureTokenNotExpired`) | 100 | expira/recusa token vencido (401 `Token expirado.`) |
| `company.context` (`CompanyContext`) | 100 | empresa **derivada do token**, vínculo ativo e empresa ativa (403) |
| `password.changed` (`EnsurePasswordChanged`) | 98 | força troca de senha antes de operar |
| `module.permission` (`EnsureModulePermission`) | 65 | módulo ativo + papel + permissão por empresa/grupo |
| `superadmin` (`EnsureSuperAdmin`) | 25 | `users.role === 'superadmin'` |
| `company.admin` (`EnsureCompanyAdmin`) | 2 | `user_company_access.role === 'admin'` **na empresa corrente** |
| `admin` (`EnsureAdmin`) | 1 | `users.role ∈ {admin, superadmin}` |
| `ThrottleRequests:login` | 1 | rate limit do login |

**Resultado do critério-chave: `rotas autenticadas sem company.context = 0`.** Não existe rota autenticada operando sem contexto de empresa derivado do token.

Pilha padrão observada nas rotas de módulo (ordem de execução):

```
api → token.expiration → auth:sanctum → company.context → password.changed → module.permission:<slug>,<ability>
```

Aliases registrados em `backend/bootstrap/app.php` (linhas 56–66): `admin`, `superadmin`, `company.context`, `company.admin`, `password.changed`, `force.https`, `security.headers`, `token.expiration`, `module.permission`. Middleware **globais** (`append`): `ForceHttps`, `EnsureTokenNotExpired`, `SecurityHeaders`. As rotas dos módulos são carregadas por `glob(base_path('app/Modules/*/Routes/api.php'))` com validação estrita de caminho (linhas 20–40) — não há registro de rota fora do padrão `app/Modules/<Módulo>/Routes/api.php`.

### 5.2 Semântica das proteções (verificada no código)

**`CompanyContext`** (`backend/app/Modules/Auth/Middleware/CompanyContext.php`) — a proteção mais importante do isolamento multiempresa:
1. `$companyId` vem **exclusivamente** de `$request->user()->currentAccessToken()->company_id` — **nunca** de payload, query, header ou rota;
2. exige `user_company_access` **ativo** para `(user_id, company_id)` → 403 `Acesso negado`;
3. exige empresa existente, **não excluída** (`deleted_at IS NULL`) e com `status = 'active'` → 403 `Empresa suspensa ou cancelada.`;
4. publica a empresa verificada em `app()->instance('company_id', …)` e `$request->attributes->set('company_id', …)`, consumidos pelos middlewares e serviços seguintes.

**`EnsureModulePermission`** (`backend/app/Http/Middleware/EnsureModulePermission.php`) — autorização funcional:
- exige usuário autenticado **com `group_id`** e `company_id > 0`, senão 403;
- resolve o módulo por `slug` **com `is_active = true`** (módulo inexistente ou inativo ⇒ 403);
- valida o papel exigido pelo módulo (`modules.role_required`): aceita igualdade e concede a `superadmin` acesso a papéis `admin`/`superadmin`; o papel é lido de `token.abilities['role']` com fallback para `users.role`;
- delega a decisão final a `PermissionService::hasPermission($companyId, $groupId, $moduleSlug, $ability)` — permissão **por empresa + grupo + módulo + habilidade** (`view|create|update|delete`).

**`EnsureCompanyAdmin`** (`backend/app/Http/Middleware/EnsureCompanyAdmin.php`, criado na GRAF-COR-R3-B):
- lê o papel **do banco a cada requisição** (`user_company_access.role = 'admin'`, ativo, não excluído) na **empresa corrente**;
- **ignora deliberadamente** `users.role` global e `token.abilities['role']` (instantâneo do login) — não há escalada por token antigo;
- **não** possui bypass para `superadmin` (superadmin da plataforma não administra serviços da empresa alheia por essa rota).

**`EnsureSuperAdmin`** / **`EnsureAdmin`** — papéis globais de plataforma: `superadmin` (Cpainel) e `admin|superadmin` (diagnóstico).

**`EnsureTokenNotExpired`** — remove o token vencido e responde 401 `Token expirado.`; o mesmo comportamento é reforçado no handler de `AuthenticationException` em `bootstrap/app.php` (linhas 77–98), que também normaliza 401 `Não autenticado.` e 403 JSON para `AuthorizationException`.

### 5.3 Rotas administrativas (papel global / papel por empresa)

**`superadmin` — 25 rotas, todas em `api/v1/cpanel/*`:** `available-services`, `cnpj/{cnpj}`, `companies` (list/create/check-cnpj/{id}/update/cancel/reactivate/suspend), `companies/{id}/documents` (list/create/update), `companies/{id}/impersonate`, `dashboard`, `group-templates` (+`modules`, `{id}`, duplicate), `plans`.

**`company.admin` — 2 rotas:** `GET api/v1/company/services`, `PUT api/v1/company/services/{id}` (autorização administrativa **por empresa**, via `user_company_access`).

**`admin` — 1 rota:** `GET api/v1/diagnostic` (`route:list` mostra `EnsureAdmin` = 1; a rota exige `admin|superadmin`).

Pilha das rotas administrativas por empresa (verificada no JSON):

```
api > token.expiration > auth:sanctum > company.context > password.changed > company.admin
```

### 5.4 Rotas autenticadas **sem** `module.permission` (7) — verificação de lacuna

| Rota | Middleware adicional | Justificativa |
|---|---|---|
| `POST api/v1/auth/change-password` | — (sem `password.changed`) | precisa funcionar com `must_change_password = true` |
| `POST api/v1/auth/logout` | — (sem `password.changed`) | encerrar sessão deve ser sempre possível |
| `GET api/v1/auth/me` | `password.changed` | identidade/sessão do próprio usuário |
| `POST api/v1/auth/switch-company` | `password.changed` | troca de empresa do próprio usuário (revalida vínculo) |
| `GET api/v1/me/modules` | `password.changed` | árvore de navegação do próprio usuário (filtrada por permissão) |
| `POST api/v1/company/check-cnpj` | `password.changed` | consulta de CNPJ no cadastro da empresa corrente |
| `GET api/v1/company/cnpj/{cnpj}` | `password.changed` | idem |

Todas continuam sob `token.expiration + auth:sanctum + company.context (+ password.changed onde aplicável)` e operam apenas sobre o próprio usuário/empresa corrente. **Não foi identificada lacuna de autorização** nesse conjunto: nenhuma delas lê identificadores de empresa/usuário do cliente.

### 5.5 Provisionamento × domínio Contratos

**Cadeia oficial de provisionamento (verificada no código):**

```
php artisan gpros:provision-core   (App\Console\Commands\ProvisionCoreCommand — bloqueado fora de local/development/testing)
  └─ CoreProvisionSeeder
       ├─ PlanSeeder
       ├─ CoreModuleSeeder
       ├─ CoreAvailableServicesSeeder
       └─ GroupTemplateSeeder
```

**Estado do banco provisionado (`gpros_sanit`, inventário somente-leitura — `out/inventory2.log`):**

| Verificação | Resultado |
|---|---|
| Tabelas totais | **32** |
| Tabelas `contract%` | **0** |
| Tabela `module_functionalities` | **não existe** (funcionalidades são linhas de `modules` com `level = 3`) |
| Linhas em `modules` | **19** — `nivel1=3`, `nivel2=7`, `nivel3=9` |
| Módulos com slug `contract%` | **0** |
| Módulos fora do escopo (`financeiro`, `analytics`, `contracts`) | **0** |
| Banco persistente `gpros` dentro da instância descartável | **não** |

Módulos provisionados (slug → `role_required`): nível 1 — `comercial` (—), `adm` (`admin`), `cpanel` (`superadmin`); nível 2 — `clients` (—), `users` (`admin`), `manage-companies` (`superadmin`), `dashboard` (—), `settings` (`admin`), `global-settings` (`superadmin`), `demands` (—); nível 3 — `demands.levantamento`, `settings.empresa`, `users.cadastro`, `clients.cadastro`, `users.perfis`, `settings.cnpjs`, `clients.contatos`, `clients.enderecos`, `settings.parametros` (todos com `role_required` vazio e `is_active = true`).

> Observação de inventário: a consulta não retornou valores de parentesco (coluna de pai nula/ausente em todas as linhas), de modo que a hierarquia funcional é aferida por `level` + prefixo do slug (`users.cadastro` → `users`, `clients.contatos` → `clients`, `settings.cnpjs` → `settings`).

Complemento do núcleo: `group_module_permissions = 14`, `group_templates = 3`, `group_template_permissions = 20`, `companies = 1`, `users = 1`, `user_company_access = 1`, `personal_access_tokens = 0`.

**Migrations do domínio Contratos:** 11 migrations históricas em `migrations-core` (`create_contracts_table`, `create_contract_services_table`, 4 de expansão, 3 de nulabilidade, 1 de normalização de status, 1 de fechamento) **preservadas** + 1 migration de remoção (`2026_10_14_172439_remove_contracts_legacy_domain.php`), que preserva o `down()` de forma fiel para reversibilidade. Resultado no banco: **nenhuma tabela `contract*`**.

**Achado F-2 — seeders legados ainda descrevem o domínio Contratos (dormente):** `backend/database/seeders/ModuleSeeder.php` (linha 25) e `backend/database/seeders/ModuleFunctionalitySeeder.php` (linhas 20–23) ainda contêm os registros de `contracts`. Esses seeders **não são executados** pela cadeia oficial (`DatabaseSeeder` neutralizado; `CoreProvisionSeeder` não os referencia) e o banco confirma **0 módulos** de contrato. Risco: baixo (código morto em relação ao fluxo), porém é a única superfície legada remanescente do domínio Contratos no repositório além dos rótulos cosméticos do frontend (§6). Nenhuma ação foi tomada — é item de decisão para a Engenharia.

### 5.6 Neutralização do `DatabaseSeeder`

**Implementação (`backend/database/seeders/DatabaseSeeder.php`):** o método `run()` está **vazio** e o docblock documenta a decisão (SPEC GRAF-COR-R1 / M3.2): o seeder de demonstração não pode ser acionado por `php artisan db:seed`, cujo uso padrão é do provisionamento do núcleo. Os seeders de demonstração continuam no repositório para uso explícito por classe.

**Teste dedicado:** `DatabaseSeederNeutralizationTest` — **OK (5 testes, 64 asserções)**, cobrindo: `run()` vazio, ausência de `$this->call(...)` no arquivo, existência da documentação da decisão e a ausência de registros de demonstração no banco pós-`db:seed`.

**Verificação operacional (não apenas estrutural):** execução real de `php artisan db:seed` no runner isolado (saída `INFO Seeding database.`, EXIT=0) com **digest global do banco calculado antes e depois**:

| Momento | `GLOBAL_DIGEST` (11 tabelas: `companies`, `users`, `user_company_access`, `modules`, `plans`, `available_services`, `group_templates`, `group_template_permissions`, `group_module_permissions`, `company_module_settings`, `roles`) |
|---|---|
| antes | `416d5d58ad843e4034cd8b462629a0c7` |
| depois | `416d5d58ad843e4034cd8b462629a0c7` |

**Resultado: `db:seed` é operacionalmente um no-op** — nenhuma linha criada, alterada ou removida. Não há como `php artisan db:seed` reintroduzir dados de demonstração nem o domínio Contratos.

**Risco residual (aceito, sem implementação):** `php artisan db:seed --class=UserSeeder` (ou qualquer classe de demonstração) continua executável por **comando explícito**, já que as classes foram preservadas intencionalmente. Não é acionável pelo fluxo oficial de provisionamento (`gpros:provision-core`).

---

## 6. Frontend — verificação e resíduos cosméticos

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` | **EXIT=0** (saída vazia) |
| `npm run build` | **EXIT=0**, `✓ Compiled successfully`, **33 rotas** |

**Resíduos textuais remanescentes do domínio Contratos** (nenhum deles cria entidade, rota, tabela ou chamada de API de contrato — são rótulos/textos de status de proposta comercial):

| Arquivo:linha | Conteúdo | Natureza |
|---|---|---|
| `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx:163` | `contrato_fechado: { label: 'Contrato fechado', … }` | rótulo de status |
| `frontend/app/(main)/comercial/clientes/page.tsx:542` | `contrato_fechado: 'fechado'` | mapeamento de filtro de status |
| `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx:739, 2027` | "Informe a data de inicio do contrato." / "Data de inicio do contrato" | label de campo |
| `frontend/app/(main)/comercial/demandas/page.tsx:665` | "… conclua quando a demanda estiver pronta para virar contrato." | texto explicativo |
| `frontend/app/(main)/configuracoes/page.tsx:1108` | "… para uso em propostas, contratos e configurações comerciais." | texto explicativo |
| `frontend/services/proposalService.ts:9` | comentário documentando que `type = 2` (contrato) pertencia ao domínio removido na GRAF-COR-R2-D | **documentação da remoção** |

A cobertura desses pontos é feita por `ContractsLegacyRemovalTest` (**OK, 10 testes / 806 asserções**), que valida a preservação exata da estrutura da página de cliente e do menu compartilhado, e por `CoreContractStructureTest` (**OK, 9 testes / 237 asserções**).

---

## 7. Estado final da sessão

| Item | Estado |
|---|---|
| Arquivos do repositório alterados por este diagnóstico | **nenhum**, exceto este relatório (novo, não rastreado) |
| `git status --porcelain docs/reports` | `?? docs/reports/GRAF-COR-CORE-P1-baseline.md` |
| HEAD / branch | `06ed875` / `main` — `origin/main...main` = `0 1` (**1 commit local à frente**, não publicado) |
| Sujeira pré-existente apurada antes deste trabalho | **39** entradas (6 `D`, 13 `M`, 20 `??`); a entrada mais recente datava de **15/10 09:29** (`GRAF-AUD-02`), anterior ao início desta sessão |
| Sujeira após o diagnóstico | **40** entradas (as 39 anteriores + este relatório) |
| `backend/.phpunit.result.cache` | **ignorado** por `backend/.gitignore:13`; reescrito pelo runner durante os testes (sem impacto no versionamento) |
| Docker ao final | `gpros_sanit_mysql` **healthy** (rede descartável); `gpros_grafica_backend` **running** (ver **F-1**) |
| Commits / push / deploy | **não realizados** |

---

## 8. Achados e recomendações (nenhum item implementado)

### F-1 — Consumidor persistente dentro do perímetro do banco descartável ⚠️ *(achado principal)*

Evidência literal:

```
docker inspect gpros_grafica_backend
  STATUS=running  RESTARTS=0  PROJECT=gpros-grafica
  PORTS={"8000/tcp":[{"HostIp":"127.0.0.1","HostPort":"8099"}]}
  NETS=gpros_grafica_local + gpros_sanit_network
  APP_ENV=local  APP_DEBUG=true  DB_CONNECTION=mysql
  DB_HOST=gpros_sanit_mysql  DB_PORT=3306  DB_DATABASE=gpros_sanit

docker network inspect gpros_sanit_network → INTERNAL=true
  CONTAINERS=gpros_grafica_backend gpros_sanit_mysql
```

Interpretação: o **backend persistente de desenvolvimento** (`Up 22 hours`, porta publicada em `127.0.0.1:8099`) está anexado à rede descartável `gpros_sanit_network` e **apontado para o banco descartável `gpros_sanit`** com `APP_ENV=local`/`APP_DEBUG=true`. Três consequências relevantes:

1. **O banco descartável não tem apenas consumidores efêmeros** — há um processo de longa duração, com credenciais de escrita e superfície HTTP, no mesmo perímetro.
2. **Explicação mais provável da amplificação do artefato de concorrência (§4.1)**: três sessões (dev + duas suítes) escrevendo no mesmo schema.
3. **A prova de isolamento §3.5 permanece válida no que afirma** — `internal=true` na rede e MySQL sem porta publicada (`PORTS={"3306/tcp":null,"33060/tcp":null}`) garantem **zero acesso externo ao host/Internet**, e a stack persistente de banco (`gpros`) não existe nessa instância (`database do Compose persistente presente neste banco = não`); **porém precisa ser qualificada**: o isolamento é total contra o exterior, mas **não contra o próprio backend de desenvolvimento**.

Os resultados desta SPEC **não são invalidados**: as execuções bem-sucedidas foram seriais e nenhuma outra suíte concorria por recursos.

**Recomendações (decisão da Engenharia, sem implementar nesta fase):** (a) durante execuções isoladas, **parar/detachar** `gpros_grafica_backend` ou reconfigurá-lo para o banco persistente (`gpros_mysql`/`gpros`) quando a stack persistente estiver ativa; (b) opcionalmente, usar **nome de banco exclusivo por execução** (`gpros_sanit_<run>`) para eliminar colisão de schema; (c) manter **execução serial** das suítes.

### F-2 — Seeders legados ainda descrevem o domínio Contratos (dormente)

`backend/database/seeders/ModuleSeeder.php:25` e `ModuleFunctionalitySeeder.php:20–23` contêm registros de `contracts`. Não são executados pela cadeia oficial (banco: **0** módulos `contract%`; `DatabaseSeeder` neutralizado). Risco baixo — código morto em relação ao fluxo, único resíduo legado estrutural remanescente além dos textos cosméticos do frontend (§6). **Sem ação tomada.**

### F-3 — Rotas autenticadas sem `module.permission`

As 7 rotas de §5.4 são utilitárias (sessão/identidade/CNPJ do próprio usuário) e todas preservam `company.context`. **Nenhuma lacuna de autorização identificada**; não há recomendação obrigatória.

### F-4 — `php artisan test` (harness) em runner isolado gera 7 falsas falhas + 114 warnings

Sem o mount `frontend→/var/www/frontend:ro`, os testes estruturais do frontend falham e o harness emite warnings de `.env`. **Diretriz:** usar `php vendor/bin/phpunit` com os dois mounts (padrão de `run-suites.sh`).

### F-5 — Demais containers do host não participam do perímetro

`interno_web` (`Up 26 hours`, `0.0.0.0:8094`) e `interno_db` (`Up 26 hours`, `0.0.0.0:3310`) existem no host, porém **não** estão anexados a `gpros_sanit_network` — sem acesso ao banco descartável.

### F-6 — `db:seed` é no-op, mas `--class=` continua acionável

Confirmado em §5.6. Nenhuma ação necessária; registro de risco residual.

---

## 9. Evidências (todas fora do repositório)

Diretório base: `/private/tmp/gpros-core-p1/`

| Artefato | Conteúdo |
|---|---|
| `run-suites.sh` | script da invocação validada (rede descartável + dois mounts) |
| `runner.env` (`chmod 600`) | credenciais do banco descartável (origem: `$HOME/.config/gpros-grafica-sanit/env.mysql`) — nunca versionadas |
| `out/unit.log`, `out/feature2.log`, `out/full2.log` | suítes Unit / Feature / completa (execução serial, OK) |
| `out/feature.log` | **artefato de concorrência** (FK `users_company_id_foreign` + deadlock 1213) |
| `out/full2-artefato-mount-errado.log` | **artefato de invocação** (7 falhas por ausência do mount do frontend) |
| `out/f_*.log` (17 arquivos) | execuções direcionadas por classe de teste (09:46:29–09:47:02) |
| `out/routes.json` (44.286 bytes) / `out/routes.err` (vazio) | inventário de rotas e middleware |
| `out/inventory2.log` | inventário do núcleo no banco (tabelas, módulos, permissões) |
| `out/frontend-tsc.log` / `out/frontend-build.log` | verificação estática e build do frontend |
| `analyze-routes.js`, `inventory.php` | scripts de análise somente-leitura |

---

## 10. Conclusão e parecer

| Critério (§4 / §3.5) | Situação | Evidência |
|---|---|---|
| Ambiente de teste isolado e reproduzível | **Atendido**, com a ressalva **F-1** | §2, §8-F-1 |
| Suíte completa verde em execução limpa | **Atendido** — 129 testes / 1668 asserções, EXIT=0 | §3.1 |
| Testes estruturais do Core | **Atendido** — 17/17 classes OK | §3.2 |
| Frontend íntegro (tipagem + build) | **Atendido** — EXIT=0 em ambos | §3.3, §6 |
| Migrations: caminho operacional único e legado congelado | **Atendido** — 60 Ran / 0 Pending; 87 legadas preservadas | §3.4 |
| Toda rota autenticada com contexto de empresa | **Atendido** — 0 rotas autenticadas sem `company.context` | §5.1 |
| Autorização administrativa por empresa | **Atendido** — `EnsureCompanyAdmin` lê o papel do banco na empresa corrente | §5.2 |
| Domínio Contratos ausente do caminho limpo | **Atendido** — 0 tabelas/módulos; resíduo dormente **F-2** | §5.5 |
| `db:seed` não reintroduz dados de demonstração | **Atendido e comprovado operacionalmente** | §5.6 |

**Parecer:** o baseline do Core SaaS está **verde e reproduzível** no ambiente descartável, com todos os critérios de proteção satisfeitos e evidência empírica registrada. Os dois pontos que requerem decisão da Engenharia são **F-1** (backend persistente de desenvolvimento apontando para o banco descartável, dentro do mesmo perímetro de rede) e **F-2** (seeders legados ainda descrevendo o domínio Contratos). **Nenhuma implementação, correção, commit, push ou deploy foi executado.**

**⏹ STOP — aguardando avaliação da Engenharia.**





