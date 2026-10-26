# GRAF-COR-R3-B — Relatório de entrega: autorização por empresa em `GET/PUT /api/v1/company/services`

| Item | Valor |
|---|---|
| SPEC | **GRAF-COR-R3-B** — Implementação da autorização por empresa |
| Origem | Engenharia GPROS Gráfica (autorização do Gerente para a R3) |
| Referências | GRAF-AUD-01, GRAF-COR-R3, GRAF-COR-R3-A (diagnóstico) |
| Data da execução | 14 de outubro de 2026 |
| Produto | GPROS Gráfica |
| Natureza da entrega | **Alteração de código, não commitada.** 2 arquivos rastreados modificados, 2 arquivos novos (1 middleware, 1 teste) e 1 relatório |
| Escopo funcional | `GET /api/v1/company/services` e `PUT /api/v1/company/services/{id}` |
| Head no início e no fim | `06ed875` (branch `main`) — **sem commit, sem push, sem deploy** |
| Ambiente de validação | runner Docker efêmero (`gpros-grafica-runtime:local`) contra banco descartável `gpros_sanit` (MySQL 8.0, rede `internal`, sem porta publicada) |
| Status | Implementado, testado e documentado. **STOP final respeitado** (aguardando avaliação da Engenharia e QA do Gerente) |

## 1. Resumo da implementação

A vulnerabilidade confirmada na GRAF-COR-R3-A (`Company/Routes/api.php:19–20` sem qualquer middleware de autorização e `UpdateCompanyServiceRequest::authorize()` retornando `true`) foi corrigida com um **middleware dedicado de autorização por empresa**, aplicado exclusivamente às duas rotas de serviços da empresa:

1. **`App\Http\Middleware\EnsureCompanyAdmin`** (novo) — nega salvo quando existe vínculo `user_company_access` do usuário autenticado com a empresa corrente, com `is_active = true`, `deleted_at IS NULL` e `role = 'admin'`. Nega com **HTTP 403** e corpo `{"message":"Acesso negado."}`.
2. **Alias `company.admin`** registrado em `backend/bootstrap/app.php`, preservando todos os aliases existentes.
3. **Aplicação apenas nas duas rotas** (`->middleware('company.admin')` linha a linha), preservando a cadeia `token.expiration → auth:sanctum → company.context → password.changed → company.admin → controller` e **sem** aplicar o middleware ao grupo inteiro.

A decisão de autorização é **sempre lida do banco no momento da requisição** (`user_company_access`), nunca de `users.role` global nem de `token.abilities['role']` (que é um instantâneo do login). Não há bypass para `superadmin`. A empresa nunca é aceita do cliente: vem do contexto estabelecido por `company.context` (`$request->attributes->get('company_id')`, derivado de `personal_access_tokens.company_id`).

Nenhum outro arquivo do produto foi tocado: `CompanyServiceController`, `UpdateCompanyServiceRequest`, `CompanyContext`, `AuthService`, `EnsureModulePermission`, `EnsureAdmin` e `UserCompanyAccess` permanecem **inalterados**, e **não** foram criadas migrations, seeders, papéis ou permissões.

## 2. Arquivos criados e modificados

### 2.1 Criados

| Arquivo | Linhas | Papel |
|---|---|---|
| `backend/app/Http/Middleware/EnsureCompanyAdmin.php` | 54 | Middleware de autorização administrativa por empresa (alias `company.admin`) |
| `backend/tests/Feature/CompanyServiceAuthorizationTest.php` | 652 | 20 casos de integração cobrindo as 19 linhas da matriz da SPEC §4 |
| `docs/reports/GRAF-COR-R3-B-relatorio-entrega.md` | este arquivo | Relatório de entrega |

### 2.2 Modificados

| Arquivo | Alteração | Linhas alteradas |
|---|---|---|
| `backend/bootstrap/app.php` | +1 linha: alias `'company.admin' => \App\Http\Middleware\EnsureCompanyAdmin::class` | 1 (inserção pura) |
| `backend/app/Modules/Company/Routes/api.php` | `->middleware('company.admin')` nas rotas `GET /services` e `PUT /services/{id}` | 2 (substituição linha a linha) |

Diferença total no código de produção: **3 linhas**.

### 2.3 Não modificados (conferido por `git status` e leitura direta)

`CompanyServiceController` · `UpdateCompanyServiceRequest` · `CompanyContext` · `AuthService` · `EnsureModulePermission` · `EnsureAdmin` · `EnsureSuperAdmin` · `EnsurePasswordChanged` · `UserCompanyAccess` · `frontend/**` · `backend/database/migrations-core/**` · `backend/database/seeders/**` · módulo Demands/M4.1 · correção R1 · Contratos/Kanban.

## 3. Diff das alterações

Saída real de `git --no-pager diff -- backend/bootstrap/app.php backend/app/Modules/Company/Routes/api.php` (único diff de arquivos rastreados; o restante são arquivos novos):

```diff
diff --git a/backend/app/Modules/Company/Routes/api.php b/backend/app/Modules/Company/Routes/api.php
index c25a8fa..57d0b08 100644
--- a/backend/app/Modules/Company/Routes/api.php
+++ b/backend/app/Modules/Company/Routes/api.php
@@ -16,8 +16,8 @@
         Route::post('/check-cnpj', [CompanyCnpjController::class, 'checkDuplicate']);
         Route::get('/settings', [CompanySettingsController::class, 'show'])->middleware('module.permission:settings.parametros,view');
         Route::put('/settings', [CompanySettingsController::class, 'update'])->middleware('module.permission:settings.parametros,update');
-        Route::get('/services', [CompanyServiceController::class, 'index']);
-        Route::put('/services/{id}', [CompanyServiceController::class, 'update']);
+        Route::get('/services', [CompanyServiceController::class, 'index'])->middleware('company.admin');
+        Route::put('/services/{id}', [CompanyServiceController::class, 'update'])->middleware('company.admin');
         Route::get('/documents', [CompanyDocumentController::class, 'index'])->middleware('module.permission:settings.cnpjs,view');
         Route::post('/documents', [CompanyDocumentController::class, 'store'])->middleware('module.permission:settings.cnpjs,create');
         Route::put('/documents/{id}', [CompanyDocumentController::class, 'update'])->middleware('module.permission:settings.cnpjs,update');
diff --git a/backend/bootstrap/app.php b/backend/bootstrap/app.php
index 2a31102..8c87451 100644
--- a/backend/bootstrap/app.php
+++ b/backend/bootstrap/app.php
@@ -57,6 +57,7 @@
             'admin' => \App\Http\Middleware\EnsureAdmin::class,
             'superadmin' => \App\Http\Middleware\EnsureSuperAdmin::class,
             'company.context' => \App\Modules\Auth\Middleware\CompanyContext::class,
+            'company.admin' => \App\Http\Middleware\EnsureCompanyAdmin::class,
             'password.changed' => \App\Http\Middleware\EnsurePasswordChanged::class,
             'force.https' => \App\Http\Middleware\ForceHttps::class,
             'security.headers' => \App\Http\Middleware\SecurityHeaders::class,
```

Resumo: `2 files changed, 3 insertions(+), 2 deletions(-)`.

Os dois arquivos novos têm conteúdo integral disponível no repositório:
`backend/app/Http/Middleware/EnsureCompanyAdmin.php` (54 linhas, transcrito no §4.1) e
`backend/tests/Feature/CompanyServiceAuthorizationTest.php` (652 linhas, 20 casos — trechos decisivos no §4.3 e §6).

## 4. Evidência do mecanismo de autorização

### 4.1 Middleware (arquivo novo, conteúdo integral)

```php
<?php

namespace App\Http\Middleware;

use App\Modules\Auth\Models\UserCompanyAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * SPEC GRAF-COR-R3-B — autorização administrativa por empresa.
 *
 * Exige vínculo administrativo ATIVO do usuário autenticado com a empresa
 * corrente. A empresa e o usuário NUNCA vêm do cliente: a empresa é a
 * estabelecida por `company.context` (derivada do token) e o usuário é o
 * autenticado por `auth:sanctum`.
 *
 * O papel é lido do banco a cada requisição (`user_company_access.role`),
 * ignorando `users.role` global e `token.abilities['role']` (instantâneo do
 * login). Não há bypass para `superadmin`.
 */
class EnsureCompanyAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $companyId = (int) $request->attributes->get('company_id');

        if (!$user || $companyId <= 0) {
            return $this->deny();
        }

        $isCompanyAdmin = UserCompanyAccess::query()
            ->where('user_id', $user->id)
            ->where('company_id', $companyId)
            ->where('is_active', true)
            ->whereNull('deleted_at')
            ->where('role', 'admin')
            ->exists();

        if (!$isCompanyAdmin) {
            return $this->deny();
        }

        return $next($request);
    }

    private function deny(): Response
    {
        return response()->json([
            'message' => 'Acesso negado.',
        ], 403);
    }
}
```

Conformidade com as instruções de forma da SPEC §3.1: usuário por `$request->user()`; empresa por `$request->attributes->get('company_id')`; consulta a `UserCompanyAccess` por `user_id`, `company_id`, `is_active = true`, `deleted_at IS NULL`, `role = 'admin'`; nega se qualquer requisito falhar; chama `$next($request)` somente após autorizar. Nenhum ID ou papel fornecido pelo cliente é aceito — o middleware sequer lê o corpo da requisição.

### 4.2 Cadeia efetiva de middlewares (saída real de `php artisan route:list --path=company/services -v`)

```text
  GET|HEAD  api/v1/company/services App\Modules\Company\Controllers\CompanyServiceController@index
            ⇂ api
            ⇂ App\Http\Middleware\EnsureTokenNotExpired
            ⇂ Illuminate\Auth\Middleware\Authenticate:sanctum
            ⇂ App\Modules\Auth\Middleware\CompanyContext
            ⇂ App\Http\Middleware\EnsurePasswordChanged
            ⇂ App\Http\Middleware\EnsureCompanyAdmin
  PUT       api/v1/company/services/{id} App\Modules\Company\Controllers\CompanyServiceController@update
            ⇂ api
            ⇂ App\Http\Middleware\EnsureTokenNotExpired
            ⇂ Illuminate\Auth\Middleware\Authenticate:sanctum
            ⇂ App\Modules\Auth\Middleware\CompanyContext
            ⇂ App\Http\Middleware\EnsurePasswordChanged
            ⇂ App\Http\Middleware\EnsureCompanyAdmin

                                                            Showing [2] routes
```

A cadeia exigida pela SPEC §3.3 está comprovada nas duas rotas:
`token.expiration → auth:sanctum → company.context → password.changed → company.admin → controller`.
As demais rotas do mesmo grupo (`/profile`, `/cnpj/{cnpj}`, `/check-cnpj`, `/settings`, `/documents*`) continuam com a lista de middlewares original — o novo middleware **não** foi aplicado ao grupo.

### 4.3 Conformidade com as 12 decisões obrigatórias (SPEC §2)

| # | Regra | Implementação | Evidência |
|---|---|---|---|
| 1 | Autenticado por Sanctum | Middleware roda após `auth:sanctum` | `test_get_services_without_authentication_returns_401`, `test_put_service_without_authentication_returns_401` |
| 2 | Empresa vem só de `company.context` | `$request->attributes->get('company_id')` (gravado por `CompanyContext:52` a partir de `personal_access_tokens.company_id`) | `test_put_service_by_company_admin_writes_only_current_company` (empresa B intacta) |
| 3 | Consulta ao banco a cada requisição | `UserCompanyAccess::query()->...->exists()` sem cache | `test_role_changed_from_admin_to_user_after_login_is_denied_with_stale_token` |
| 4 | Vínculo do usuário autenticado e da empresa atual | `where('user_id', $user->id)->where('company_id', $companyId)` | `test_admin_of_company_a_with_user_role_in_company_b_authenticated_in_b_is_denied` |
| 5 | `is_active = true` | `where('is_active', true)` | `test_link_deactivated_after_login_is_denied` |
| 6 | `deleted_at IS NULL` | `whereNull('deleted_at')` | `test_link_with_deleted_at_is_denied`, `test_link_removed_after_login_is_denied` |
| 7 | Papel exatamente `admin` | `where('role', 'admin')` (igualdade, não lista) | `test_superadmin_link_role_is_denied`, `test_get_services_by_regular_user_returns_403` |
| 8 | `users.role` global não autoriza | O middleware não lê `$user->role` | `test_global_superadmin_with_user_link_role_is_denied` |
| 9 | `token.abilities['role']` não autoriza | O middleware não lê o token | `test_superadmin_link_role_is_denied` e `test_role_changed_..._stale_token` (asserções provam que o token afirma `superadmin`/`admin` e o acesso é negado) |
| 10 | `superadmin` sem bypass | `role = 'admin'` é igualdade estrita; sem ramos `match`/`in_array` | `test_superadmin_link_role_is_denied` (vínculo `superadmin` → 403) e `test_global_superadmin_with_user_link_role_is_denied` |
| 11 | 403 com `"Acesso negado."` | `deny()` único | Todos os casos de negação do middleware afirmam `message = Acesso negado.` |
| 12 | GET e PUT com a mesma proteção | Mesmo alias nas duas rotas | Todo caso negativo executa GET **e** PUT, com verificação de ausência de escrita |

### 4.4 Instrumentos deliberadamente **não** usados

`EnsureAdmin` e `EnsureSuperAdmin` (leem `users.role` global) · `module.permission:settings.parametros` (acoplaria a decisão a grupo/permissão de módulo, com herança de papel não equivalente) · `token.abilities['role']` · `actingAs` nos testes · qualquer bypass de `superadmin`.

## 5. Comprovação de isolamento do banco de testes

Condição obrigatória da SPEC §5. Verificação feita **antes** de qualquer execução com escrita:

| Verificação | Comando | Resultado real |
|---|---|---|
| Conexão real usada pelo PHPUnit | `config('database.default')` impresso pelo runner com `APP_ENV=testing` | `connection=mysql database=gpros_sanit env=testing` |
| Banco exclusivamente descartável | `docker inspect gpros_sanit_mysql` (`MYSQL_DATABASE`) | `MYSQL_DATABASE=gpros_sanit` (≠ `gpros` do Compose persistente) |
| Sem compartilhamento de porta | `docker inspect …NetworkSettings.Ports` | `{"3306/tcp":null,"33060/tcp":null}` — **nenhuma porta publicada** |
| Sem compartilhamento de rede | `docker network inspect gpros_sanit_network` | `internal=true driver=bridge`; contém apenas `gpros_sanit_mysql` + `gpros_grafica_backend` (não usado) |
| Sem volume compartilhado | `docker inspect …Mounts` | volume dedicado `gpros_sanit_mysql_data → /var/lib/mysql` |
| Stack persistente fora do caminho | `docker network inspect gpros_network` | **não existe** (`network … not found`) — o Compose persistente não está no ar |
| Sem configuração apontando para produção | `backend/.env` | **não existe** (apenas `.env.example`); a configuração do runner vem de `--env-file` gerado fora do repositório |
| Outros projetos intocados | `interno_db` / `interno_web` | listados como running, em rede `interno_default`, e **nunca** referenciados por comando algum |

Procedimento: **o mesmo da R1**, ainda disponível e reutilizado — imagem `gpros-grafica-runtime:local`, `docker run --rm` (nenhum container persistente criado), credenciais em `/private/tmp/gpros-r3b/runner.env` (modo `0600`, fora do repositório, removido ao final), montagens `backend/ → /var/www/html` e `frontend/ → /var/www/frontend:ro` (necessária para `CoreContractStructureTest`). Migrations: o banco já estava migrado **exclusivamente** por `migrations-core` (`migrate:status` → 60 migrations `Ran`, incluindo `2026_10_12_162929_create_commercial_demands_table`); nenhuma migration nova foi criada ou executada.

Nenhum container foi reiniciado, parado ou modificado; nenhum volume, rede ou serviço novo foi criado; o Mac e a VPS não foram reiniciados.

## 6. Matriz de testes e resultados reais

### 6.1 Matriz da SPEC §4 (19 cenários → 20 métodos, todos aprovados)

| # | Cenário (SPEC §4) | Método do teste | Esperado | Obtido |
|---|---|---|---|---|
| 1 | GET sem autenticação | `test_get_services_without_authentication_returns_401` | 401 | **401** |
| 2 | PUT sem autenticação | `test_put_service_without_authentication_returns_401` | 401 | **401** + zero linhas escritas |
| 3 | GET por usuário comum | `test_get_services_by_regular_user_returns_403` | 403 | **403** + `Acesso negado.` |
| 4 | PUT por usuário comum | `test_put_service_by_regular_user_returns_403_without_writing` | 403, sem escrita | **403** + assinatura de `company_module_settings` idêntica antes/depois |
| 5 | GET por administrador da empresa | `test_get_services_by_company_admin_returns_200` | 200 | **200** + serviço presente em `data` |
| 6 | PUT válido por administrador | `test_put_service_by_company_admin_writes_only_current_company` | 200, escrita só na empresa atual | **200** + empresa A `is_enabled=1` e empresa B permanece `is_enabled=0` |
| 7 | Administrador de A com papel `user` em B, autenticado em B | `test_admin_of_company_a_with_user_role_in_company_b_authenticated_in_b_is_denied` | 403 | **200 em A** e **403 em B** (troca real via `/auth/switch-company`), sem escrita em B |
| 8 | `users.role = superadmin`, vínculo `user` | `test_global_superadmin_with_user_link_role_is_denied` | 403 | **403** (GET e PUT) |
| 9 | Vínculo `role = superadmin` | `test_superadmin_link_role_is_denied` | 403 | **403** (GET e PUT), com token afirmando `superadmin` |
| 10 | Vínculo revogado após login | `test_link_deactivated_after_login_is_denied` | 403 | **403** (`is_active=false`) |
| 11 | Vínculo removido após login | `test_link_removed_after_login_is_denied` | 403 | **403** (linha excluída) |
| 12 | Vínculo com `deleted_at` preenchido | `test_link_with_deleted_at_is_denied` | 403 | **403** + `Acesso negado.` |
| 13 | Papel alterado de `admin` para `user` após login | `test_role_changed_from_admin_to_user_after_login_is_denied_with_stale_token` | 403 mesmo com token antigo | **403** + asserção de que o token ainda diz `admin` |
| 14 | Token revogado | `test_revoked_token_returns_401` | 401 | **401** + `personal_access_tokens` sem a linha |
| 15 | Empresa suspensa ou excluída | `test_suspended_company_after_login_is_denied` e `test_soft_deleted_company_after_login_is_denied` | 403 | **403** nos dois casos |
| 16 | Senha com troca obrigatória | `test_admin_with_mandatory_password_change_receives_423` | 423 | **423** + `needsPasswordChange: true` |
| 17 | Serviço inexistente, com admin autorizado | `test_missing_service_returns_404_for_authorized_admin` | 404 | **404** + zero escrita |
| 18 | Desativação de serviço obrigatório, com admin autorizado | `test_disabling_required_service_returns_403_business_rule_for_authorized_admin` | 403 da regra de negócio | **403** + `Módulo obrigatório não pode ser desativado` + linha preservada em `is_enabled=1` |
| 19 | Alteração de serviço não obrigatório, com admin autorizado | `test_updating_optional_service_persists_for_authorized_admin` | 200 e persistência correta | **200** + 1 linha por empresa/serviço, `is_enabled` convergindo para 0 no segundo PUT |

Saldo: **20 métodos, 95 asserções, 0 falhas, 0 erros.**

### 6.2 Autenticação e prova de "sem escrita"

- **Autenticação real**: todos os 20 casos autenticam pelo endpoint `POST /api/v1/auth/login`; o caso 7 troca de empresa pelo endpoint real `POST /api/v1/auth/switch-company`; o caso 14 revoga pelo endpoint real `POST /api/v1/auth/logout`. **Nenhum** caso usa `actingAs`.
- **Prova de ausência de escrita em requisições negadas**: além das asserções de status, os casos negativos comparam uma *impressão digital* (`md5` de `service_id:is_enabled` ordenados por serviço) de `company_module_settings` antes e depois da requisição, e os casos 2, 14, 15, 17 afirmam contagem zero de linhas para o serviço alvo. Nenhuma requisição negada alterou `company_module_settings`.
- **Contexto multiempresa**: os casos 6 e 7 usam duas empresas reais; em ambos a empresa não corrente permaneceu intacta.

### 6.3 Execuções reais (runner efêmero, banco descartável `gpros_sanit`)

| # | Comando | Saída literal | Exit |
|---|---|---|---|
| 1 | `php -l` nos 4 arquivos tocados | `No syntax errors detected` (4/4) | **0** |
| 2 | `php artisan route:list --path=company/services -v` | 2 rotas, ambas com `EnsureCompanyAdmin` no fim da cadeia | **0** |
| 3 | `php artisan migrate:status` | 60 migrations `Ran` (todas de `migrations-core`) | **0** |
| 4 | `php vendor/bin/phpunit tests/Feature/CompanyServiceAuthorizationTest.php` | `OK (20 tests, 95 assertions)` | **0** |
| 5 | `php vendor/bin/phpunit tests/Feature/CompanyServiceControllerTest.php` | `OK (3 tests, 13 assertions)` | **0** |
| 6 | `php vendor/bin/phpunit tests/Unit` | `OK (18 tests, 252 assertions)` | **0** |
| 7 | `php vendor/bin/phpunit tests/Feature` | `OK (100 tests, 597 assertions)` | **0** |
| 8 | `php vendor/bin/phpunit` (suíte completa) | `OK (118 tests, 849 assertions)` | **0** |
| 9 | `php /out/snapshot.php` (antes e depois da suíte) | ver §6.4 | **0** |

### 6.4 Integridade do banco de testes (antes × depois da suíte completa)

| Tabela | Antes | Depois |
|---|---|---|
| `companies` | 1 · `0230ce01fc90a538b72ec71811a7f336` | idêntico |
| `users` | 1 · `cb41f5b03e793bc251d9552c4d93d1e4` | idêntico |
| `user_company_access` | 1 · `ca061b557631a4fe26786f970416feb2` | idêntico |
| `available_services` | 1 · `53bf543a3cd4476ebd263834854908c9` | idêntico |
| `company_module_settings` | 1 · `43575f7d90411276a8a50062eb0147c0` | idêntico |
| `personal_access_tokens` | 1 · `a1688852960969f124030994c6c8897d` | idêntico |
| `modules` | 23 · `8ab5ac92ab1e2701fbd39544e32616ad` | idêntico |
| `group_module_permissions` | 18 · `2252b5fb94b5fbe707a66c37fae8852f` | idêntico |
| `plans` | 2 · `07787261cc57037194df92b91e7baa2b` | idêntico |
| `groups` | 1 · `4abfa7e7ad3ae076a201e95305ca0af8` | idêntico |

`diff digest-before.txt digest-after.txt` → **sem diferença** (`GLOBAL_DIGEST=99d33a6759899dd06f2e283c457fb6bc` nos dois lados). Os 20 casos novos usam `DatabaseTransactions`, portanto todo estado criado é revertido.

## 7. Resultados da regressão

### 7.1 `CompanyServiceControllerTest` (teste pré-existente preservado)

`OK (3 tests, 13 assertions)` — exit `0`. Os 3 casos continuam aprovados **sem qualquer adaptação**, o que confirma que administradores legítimos seguem com acesso e que a regra de negócio de serviço obrigatório permanece intacta (`Módulo obrigatório não pode ser desativado` com 403).

### 7.2 Suítes completas (baseline × depois, mesmo ambiente)

| Suíte | Antes (baseline, sem as alterações) | Depois | Exit (depois) | Delta |
|---|---|---|---|---|
| `tests/Unit` | `OK (18 tests, 252 assertions)` | `OK (18 tests, 252 assertions)` | 0 | 0 (nenhuma regressão) |
| `tests/Feature` | `OK (80 tests, 502 assertions)` | `OK (100 tests, 597 assertions)` | 0 | +20 testes, +95 asserções (arquivo novo) |
| Suíte completa | — | `OK (118 tests, 849 assertions)` | 0 | 118/118 |

Nenhum teste existente foi removido, enfraquecido ou renomeado; o único arquivo de teste **novo** é o da R3-B. A suíte completa inclui `DatabaseSeederNeutralizationTest` (R1) e os testes de M4.1, todos verdes no mesmo run. Não houve falha de regressão.

## 8. Correções feitas durante a implementação (transparência)

A primeira execução do arquivo novo retornou `AUTH_EXIT=2` (`1 error`, `3 failures`). **Nenhuma das causas estava no código de produção** — todas eram do próprio artefato de teste, e todas foram corrigidas:

| # | Sintoma | Causa real | Correção |
|---|---|---|---|
| 1 | `ErrorException: Undefined variable $before` no caso 6 | Erro de edição **meu** na montagem do arquivo: a asserção final da empresa B foi substituída por uma linha residual | Asserção `assertDatabaseHas` da empresa B restaurada |
| 2 | Caso 12 retornava 200 (esperado 403) | `UserCompanyAccess` **não** inclui `deleted_at` no `$fillable`, então `update(['deleted_at' => ...])` era **silenciosamente ignorado** — o vínculo continuava utilizável | `forceFill(['deleted_at' => now()])->save()` (comentário explicativo no teste) |
| 3 | Caso 7 retornava 200 no teste com token de B | O guard `sanctum` é um `RequestGuard` memoizado no `AuthManager` e `RequestGuard::user()` cacheia o usuário resolvido; no PHPUnit todas as requisições do mesmo método compartilham a instância da aplicação, então a 2ª requisição reutilizava a identidade da 1ª | `$this->app['auth']->forgetGuards()` antes da requisição com o token novo — **procedimento já documentado e usado no projeto** em `CoreSaasBootstrapTest:283–290` |
| 4 | Caso 14 retornava 200 após `/auth/logout` | Mesma causa do item 3 | Mesmo `forgetGuards()` + asserção de que a linha do token sumiu de `personal_access_tokens` |

Ponto de atenção honesto: o item 3 é uma limitação do **harness** do PHPUnit (uma aplicação por método de teste), não do produto — em HTTP real cada requisição é um ciclo novo. Sem o `forgetGuards()`, o teste mediria cache do framework em vez de autorização; com ele, mede o comportamento real, exatamente como o teste equivalente da R1/M3.2 já fazia.

Após as correções: `OK (20 tests, 95 assertions)`, exit `0`.

## 9. Riscos residuais

| # | Risco | Avaliação | Encaminhamento |
|---|---|---|---|
| R-B1 | Se o frontend voltar a consumir `/api/v1/company/services` (o service `frontend/services/companyService.ts` está órfão, com 0 importadores), usuários não-admin receberão 403 e a UI precisa tratar isso | Baixo (endpoint hoje sem consumidor; a tela de "serviços" usa `serviceCatalogService` → `/api/v1/services`) | Fora do escopo da R3-B (alteração de frontend é proibida pela SPEC §7). Registrar para o Gerente |
| R-B2 | O endpoint `/api/v1/services` (usado pela aba "serviços" de `configuracoes`) não foi auditado aqui | Não é a R3 (escopo restrito às rotas `company/services`); a R3-A não registrou achado nele | Se houver preocupação, abrir análise própria |
| R-B3 | Vínculos com papel `manager` ou `superadmin` ficam **sem** acesso a estas rotas | Comportamento **desejado** (decisões 7 e 10 da SPEC §2) | Se a Engenharia quiser incluir `manager`, requer SPEC nova — não foi implementado por conta própria |
| R-B4 | Custo de 1 consulta extra a `user_company_access` por acesso às 2 rotas, sem cache | Desprezível; é exatamente o que garante revogação imediata de papel/ações (teste 13) | Manter sem cache |
| R-B5 | `UserCompanyAccess` não usa o trait `SoftDeletes`, então **fora** deste middleware o `deleted_at` continua sendo ignorado em consultas diretas ao model | Pré-existente, não introduzido nem agravado por esta entrega | Registrar como dívida técnica; corrigir exigiria SPEC própria (fora do escopo) |
| R-B6 | Não há verificação de `module.permission:settings.parametros` nesta rota | Decisão explícita da SPEC §2/§3.4 (não usar esse middleware) | — |
| R-B7 | A validação foi feita por suíte PHPUnit em banco isolado; não foi executada bateria HTTP real contra servidor embutido | A SPEC §6 pede suíte isolada e regressão, ambas cumpridas | Disponibilizar-se para validação HTTP real se o Gerente exigir |
| R-B8 | Nenhuma alteração de frontend/menu: nenhum aviso visual foi adicionado para o 403 | Esperado (SPEC §7 proíbe alterar frontend) | — |

## 10. Estado do Git antes e depois

Capturado no início e no fim da sessão (`git status --porcelain`, `git rev-parse --short HEAD`):

| Item | Antes | Depois |
|---|---|---|
| HEAD | `06ed875` | `06ed875` (inalterado) |
| Branch | `main` | `main` |
| Arquivos rastreados modificados | **6**: `Clients/Services/ClientService.php`, `database/seeders/CoreModuleSeeder.php`, `database/seeders/DatabaseSeeder.php`, `tests/Unit/CoreContractStructureTest.php`, `frontend/components/layout/Sidebar.tsx`, `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` | **8** = os mesmos 6 + `backend/bootstrap/app.php` + `backend/app/Modules/Company/Routes/api.php` |
| Arquivos novos (untracked) | **11 entradas**: `Modules/Demands/`, migration M4.1 `create_commercial_demands_table.php`, `ClientCreationTest.php`, `CommercialDemandsTest.php`, `DatabaseSeederNeutralizationTest.php`, 4 relatórios (`GRAF-AUD-01`, `GRAF-COR-R1`, `GRAF-COR-R3-A`, `M4.1`), `frontend/app/(main)/comercial/demandas/`, `frontend/services/commercialDemandService.ts` | **14** = as mesmas 11 + `EnsureCompanyAdmin.php` + `CompanyServiceAuthorizationTest.php` + `GRAF-COR-R3-B-relatorio-entrega.md` |
| Alterações pré-existentes preservadas | — | **Sim**: nenhuma foi tocada, revertida ou removida |
| `git add` / `git commit` / `git push` | Nenhum | **Nenhum** |

Delta exato atribuível a esta entrega: `2 files changed, 3 insertions(+), 2 deletions(-)` em arquivos rastreados, mais 3 arquivos novos (middleware, teste e este relatório).

## 11. Confirmação de ausência de commit, push e deploy

- **Nenhum** `git add`, `git commit`, `git push`, `git stash` ou alteração de branch foi executado. `HEAD` continua exatamente em `06ed875`.
- **Nenhum** deploy foi executado; nenhum container de aplicação foi criado, reiniciado, parado ou reconstruído.
- **Nenhuma** migration, seeder, papel ou permissão foi criada ou executada.
- **Nenhuma** alteração em frontend/menu, Contratos, Kanban, Demands/M4.1 ou na correção R1.
- O runner de testes foi efêmero (`docker run --rm`) e o arquivo de credenciais (`/private/tmp/gpros-r3b/runner.env`, fora do repositório, modo `0600`) foi removido ao final.
- Nenhum arquivo temporário ou de evidência foi gravado dentro do repositório: os artefatos de log ficaram em `/private/tmp/gpros-r3b/`.

## 12. Pendências de QA do Gerente

1. **Validar o critério de aceite 10** (regressão aprovada) contra o ambiente oficial do Gerente, se desejado — aqui foi aprovada no ambiente isolado.
2. **Decidir sobre `manager`** (R-B3): hoje `role = 'manager'` no vínculo **não** acessa as duas rotas. Se o produto exigir, é necessário SPEC nova.
3. **Decidir sobre o service órfão do frontend** (R-B1): `frontend/services/companyService.ts` não tem importadores; se for reativado, tratar 403 na UI.
4. **Registrar a dívida técnica R-B5** (`UserCompanyAccess` sem `SoftDeletes`) no backlog.
5. **Autorizar (ou não) a publicação no repositório remoto** — nada foi comitado; a árvore de trabalho local é a única fonte das alterações.
6. Confirmar se desejam validação HTTP real adicional (R-B7) antes do aceite final.

## 13. STOP final

Implementação, testes e documentação concluídos. **PARADO conforme a SPEC §10.**

Não foi iniciada R2, M4.2 ou qualquer outra tarefa. Aguardando avaliação técnica da Engenharia e posterior QA/autorização do Gerente antes de qualquer atualização do repositório remoto.

## Anexo A — Rastreabilidade da descoberta (CodeGraph) e arquivos consultados

**Ferramentas CodeGraph efetivamente utilizadas** (exigência do `AGENTS.md`):

| Ferramenta | Chamada | Retorno |
|---|---|---|
| `codegraph status` (CLI) | no início e no fim | `Files: 297 · Nodes: 3.353 · Edges: 6.035` (10,10 MB, `node:sqlite` + WAL) e **`✓ Index is up to date`** |
| `codegraph explore` (CLI) | `'EnsureAdmin CompanyContext EnsureModulePermission EnsureCompanyAdmin'` | 22 símbolos em 5 arquivos; blast radius de `CompanyContext` (frontend) com 2 callers e **sem testes de cobertura** |
| `codegraph explore` (CLI) | `'UserCompanyAccess'` | 29 símbolos em 5 arquivos; `UserCompanyAccess` com **24 callers** (incl. `CompanyContext`, `AuthService`, `EnsureAdmin`, `EnsureModulePermission`) e cobertura em 11 arquivos de teste |
| `codegraph explore` (CLI) | `'CompanyServiceControllerTest'` | 19 símbolos em 5 arquivos; cadeia até `Controller` (26 callers) |

**Contingência registrada**: a ferramenta MCP `mcp__codegraph.codegraph_explore` **não estava disponível nesta sessão**; conforme o `AGENTS.md`, a descoberta foi feita pelo CLI equivalente (`codegraph explore`), e a leitura direta/greps só ocorreram **depois** do retorno do CodeGraph, para complementar lacunas (schema de tabelas, formato de resposta de login, rate limiter). O CodeGraph relata índice **atualizado**; os arquivos novos criados nesta entrega (`EnsureCompanyAdmin.php`, `CompanyServiceAuthorizationTest.php`) foram indexados no ciclo seguinte, sem impactar a análise.

**Arquivos lidos diretamente** (além dos criados/modificados): `AGENTS.md`; `backend/bootstrap/app.php`; `backend/app/Modules/Company/Routes/api.php`; `backend/app/Modules/Company/Controllers/CompanyServiceController.php`; `backend/app/Modules/Company/Requests/UpdateCompanyServiceRequest.php`; `backend/app/Http/Middleware/EnsureAdmin.php`; `EnsureModulePermission.php`; `EnsurePasswordChanged.php`; `EnsureTokenNotExpired.php`; `backend/app/Modules/Auth/Middleware/CompanyContext.php`; `backend/app/Modules/Auth/Services/AuthService.php`; `backend/app/Modules/Auth/Controllers/AuthController.php`; `backend/app/Modules/Auth/Requests/SwitchCompanyRequest.php`; `backend/app/Modules/Auth/Models/User.php`; `UserCompanyAccess.php`; `Company.php`; `backend/config/database.php`; `backend/config/sanctum.php`; `backend/phpunit.xml`; `backend/tests/TestCase.php`; `backend/tests/Feature/CompanyServiceControllerTest.php`; `backend/tests/Feature/CoreSaasBootstrapTest.php` (precedente de `forgetGuards`); `backend/database/migrations-core/2026_04_22_16000{1,2}_*.php`; `2026_04_27_1400{00,10}_*.php`; `2026_04_27_130000_add_is_default_to_user_company_access_table.php`; `2026_05_04_180000_add_must_change_password_to_users_table.php`; `docs/reports/GRAF-COR-R1-relatorio-entrega.md` (procedimento de ambiente isolado).

**Arquivos de ambiente inspecionados (somente leitura)**: `.env.example`, `docker-compose.yml`, `docker ps`, `docker inspect gpros_sanit_mysql`, `docker network inspect gpros_sanit_network`.

## Anexo B — Comandos de reprodução (ambiente isolado)

```bash
# 1. Isolamento (somente leitura)
docker inspect gpros_sanit_mysql --format '{{json .NetworkSettings.Ports}}'
docker network inspect gpros_sanit_network --format 'internal={{.Internal}}'

# 2. Runner efêmero (credenciais fora do repositório, modo 0600, removidas ao final)
docker run --rm --network gpros_sanit_network \
  --env-file /private/tmp/gpros-r3b/runner.env -e APP_ENV=testing \
  -v <repo>/backend:/var/www/html \
  -v <repo>/frontend:/var/www/frontend:ro \
  -w /var/www/html gpros-grafica-runtime:local \
  php vendor/bin/phpunit tests/Feature/CompanyServiceAuthorizationTest.php --colors=never

# 3. Sintaxe e rotas
php -l app/Http/Middleware/EnsureCompanyAdmin.php
php artisan route:list --path=company/services -v

# 4. Regressão
php vendor/bin/phpunit tests/Feature/CompanyServiceControllerTest.php --colors=never
php vendor/bin/phpunit tests/Unit --colors=never
php vendor/bin/phpunit tests/Feature --colors=never
php vendor/bin/phpunit --colors=never
```

## Anexo C — Critérios de aceite da SPEC §8

| # | Critério | Situação | Evidência |
|---|---|---|---|
| 1 | Middleware dedicado criado | **Atendido** | `backend/app/Http/Middleware/EnsureCompanyAdmin.php` (§4.1) |
| 2 | Alias registrado corretamente | **Atendido** | `bootstrap/app.php` + `route:list` (§4.2) |
| 3 | GET e PUT protegidos | **Atendido** | diff (§3) + `route:list` + casos 3–19 |
| 4 | Autorização baseada no vínculo atual do banco | **Atendido** | casos 3, 10, 11, 12, 13 |
| 5 | Nenhum bypass global de superadmin | **Atendido** | casos 8 e 9 |
| 6 | Nenhuma escrita em requisição negada | **Atendido** | assinaturas de `company_module_settings` e contagens zero (§6.2) |
| 7 | Contexto multiempresa preservado | **Atendido** | casos 6 e 7 (empresa B intacta) |
| 8 | Regras de negócio existentes preservadas | **Atendido** | casos 17, 18, 19 + `CompanyServiceControllerTest` 3/3 |
| 9 | Testes executados em ambiente comprovadamente isolado | **Atendido** | §5 |
| 10 | Regressão aprovada ou bloqueio documentado | **Atendido** | Unit 18/18 · Feature 100/100 · total 118/118 (§7) |
| 11 | Nenhuma alteração fora do escopo | **Atendido** | §2.3 e §10 |
| 12 | Nenhum commit, push ou deploy | **Atendido** | §11 |

---

*Relatório produzido em português do Brasil, preservando nomes técnicos e código no idioma original. Nenhuma correção foi aplicada além do escopo autorizado da R3-B.*
