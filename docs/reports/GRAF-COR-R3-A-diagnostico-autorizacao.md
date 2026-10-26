# GRAF-COR-R3-A — DIAGNÓSTICO DO MECANISMO DE AUTORIZAÇÃO POR EMPRESA — RELATÓRIO

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Documento | **GRAF-COR-R3-A** — diagnóstico técnico de autorização por empresa |
| Referência | GRAF-COR-R3 — STOP técnico (risco **R3** de `GRAF-AUD-01`) |
| Rotas analisadas | `GET /api/v1/company/services` · `PUT /api/v1/company/services/{id}` |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Repositório | `<repo>` — branch `main`, HEAD `06ed875` |
| Natureza | **SOMENTE LEITURA.** Nenhum arquivo de produto foi criado, alterado ou removido. O **único** arquivo escrito nesta etapa é este relatório |
| Proibições cumpridas | Sem implementação de middleware; sem alteração de rotas/controllers/frontend; sem alteração de migrations, seeders, banco ou permissões; sem container/rede/volume; sem commit/push/deploy; **nenhum teste, migration, seeder ou comando de escrita executado** |
| Data | 14/10/2026 |
| Entregável | Este arquivo (`docs/reports/GRAF-COR-R3-A-diagnostico-autorizacao.md`) |
| Próximo passo | **STOP obrigatório**: aguardar a Engenharia definir a SPEC de implementação (§10) |

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** neste executor (nenhuma ferramenta MCP exposta na sessão) → **contingência registrada** conforme `AGENTS.md`: usada a CLI `codegraph` |
| `codegraph status` | **297 arquivos / 3.353 nós / 6.035 arestas** (10,10 MB, `node:sqlite` + WAL) — **`✓ Index is up to date`** |
| `codegraph explore` (CLI) — 1ª chamada | `AuthService CompanyContext EnsureAdmin EnsureModulePermission CompanyServiceController` → 32 símbolos / 5 arquivos |
| `codegraph explore` (CLI) — 2ª chamada | `CompanyServiceController` → 19 símbolos / 5 arquivos; confirmou **1 único caller**: `backend/app/Modules/Company/Routes/api.php` |
| `codegraph explore` (CLI) — 3ª chamada | `EnsureModulePermission` → 34 símbolos / 3 arquivos (usado por vários módulos + testes de `Module`) |
| Limitação do índice | `codegraph.json` **exclui `database/`** → migrations, seeders e o schema de `user_company_access` **não** estão no índice; leitura direta usada como complemento obrigatório |
| Divergência registrada | O CodeGraph reportou “⚠️ no covering tests found” para `CompanyServiceController`, mas **existe** `backend/tests/Feature/CompanyServiceControllerTest.php` (índice não associou o teste à classe). Evidência obtida por leitura direta |

Ferramentas CodeGraph usadas: **`codegraph status`** e **`codegraph explore`** (CLI). Complementos convencionais: leitura direta de arquivos, buscas regex e comandos **somente leitura** (`grep`, `find`, `wc`, `sed -n`, `git status`, `git log --no-pager`). Nenhum comando de escrita foi executado.

### 0.2 Escopo e não-escopo

**Dentro do escopo (executado):** inspeção de identidade/contexto, autorização por empresa, rotas/dependências, verificação de ambiente de teste e produção deste relatório.

**Fora do escopo (respeitado):** implementação do middleware, alteração de rotas/controllers, alteração de frontend, alteração de R1/R2/M4.1, migrations/seeders/banco/permissões, containers/redes/volumes, commit/push/deploy.

> **UI/UX — fora de escopo por decisão da SPEC (§3.3):** a SPEC determina expressamente “Não realizar análise de UI/UX nem modificar frontend”. A skill `senior-ui-ux-engineer` foi acionada nesta etapa, porém **delimitada** a: (a) registrar a existência/ausência de consumidor de interface das rotas (evidência funcional, §1.6); (b) registrar que já existe um estado de interface para negação de acesso (`ForbiddenAccess`), sem propor redesign, sem especificar tela e sem alterar arquivo de frontend. Nenhuma recomendação visual, de componente ou de navegação é emitida aqui.

---

## 1. Evidências (arquivos e linhas)

### 1.1 Registro das rotas

`backend/app/Modules/Company/Routes/api.php`:

| Linha | Conteúdo |
|---|---|
| 10–11 | `Route::prefix('api/v1/company')->middleware(['token.expiration', 'auth:sanctum', 'company.context', 'password.changed'])->group(function () {` |
| **19** | `Route::get('/services', [CompanyServiceController::class, 'index']);` — **sem nenhum middleware de autorização** |
| **20** | `Route::put('/services/{id}', [CompanyServiceController::class, 'update']);` — **sem nenhum middleware de autorização** |
| 13–14 | `/profile` → `module.permission:settings.empresa,view,update` (padrão do próprio arquivo) |
| 17–18 | `/settings` → `module.permission:settings.parametros,view,update` |
| 21–25 | `/documents` → `module.permission:settings.cnpjs,view,create,update,delete` |

Conclusão de leitura: **as duas rotas são as únicas do grupo que não recebem nenhum middleware de autorização** — coincide com o registro de R3 em `docs/reports/GRAF-AUD-01-inventario-heranca.md:411` (“`GET/PUT company/services` **sem gate de módulo ou papel**”).

### 1.2 `CompanyServiceController` e `UpdateCompanyServiceRequest`

`backend/app/Modules/Company/Controllers/CompanyServiceController.php`:

| Linha | Evidência |
|---|---|
| 13–57 | `index()` — `$companyId = (int) app('company_id')` (**linha 15**); lê `available_services` + `leftJoin company_module_settings` filtrando pelo `company_id` do **contexto**; **nenhuma checagem de papel/permissão** |
| 16, 28–30 | `Schema::hasColumn('available_services','description')` — tolerância a schema legado |
| 59–94 | `update(UpdateCompanyServiceRequest $request, int $id)`; **linha 63**: `$companyId = (int) app('company_id')`; **69–71** `abort(404)` se o serviço não existe/está inativo; **73–77** `403` "Módulo obrigatório não pode ser desativado"; **79–89** `updateOrInsert` em `company_module_settings` |
| 8–9 | `use DB`, `use Schema` — **sem** `Gate`, **sem** `Policy`, **sem** consulta a `user_company_access` |

`backend/app/Modules/Company/Requests/UpdateCompanyServiceRequest.php`:

| Linha | Evidência |
|---|---|
| 9–12 | `authorize(): bool { return true; }` — **autorização delegada a zero middleware hoje** |
| 16–18 | `'is_enabled' => ['required','boolean']` — único campo aceito; **o cliente não controla empresa, papel nem permissão** |

Consequência factual: como a empresa-alvo vem de `app('company_id')` (instância criada por `CompanyContext` a partir do **token**), **a rota não permite escrever em outra empresa** mesmo sem gate; o que falta é a **autorização administrativa na empresa atual**.

### 1.3 Middlewares existentes

`backend/bootstrap/app.php` (aliases, linhas 51–60):

| Alias | Classe |
|---|---|
| `admin` | `App\Http\Middleware\EnsureAdmin` |
| `superadmin` | `App\Http\Middleware\EnsureSuperAdmin` |
| `company.context` | `App\Modules\Auth\Middleware\CompanyContext` |
| `password.changed` | `App\Http\Middleware\EnsurePasswordChanged` |
| `token.expiration` | `App\Http\Middleware\EnsureTokenNotExpired` |
| `module.permission` | `App\Http\Middleware\EnsureModulePermission` |

Não existe **nenhum** middleware de “administrador da empresa”. `backend/app/Http/Middleware/` contém apenas: `EnsureAdmin`, `EnsureModulePermission`, `EnsurePasswordChanged`, `EnsureSuperAdmin`, `EnsureTokenNotExpired`, `ForceHttps`, `SecurityHeaders`.

**`EnsureAdmin.php` (linhas 10–21)** — descartado pela Engenharia (decisão 1); confirmado na leitura:

```php
// EnsureAdmin.php:11-20 (evidência)
$user = $request->user();
if (! $user || ! in_array($user->role, ['admin', 'superadmin'], true)) {
    abort(403, 'Acesso negado.');
}
```

Usa **`users.role` global** e não consulta vínculo com empresa alguma → **não é autorização por empresa**.

**`EnsureSuperAdmin.php` (linhas 11–22)**: `$user->role !== 'superadmin'` → `403`. Também **global**.

**`EnsureModulePermission.php` (linhas 18–66)**:

| Linha | Evidência |
|---|---|
| 21 | `$companyId = (int) $request->attributes->get('company_id')` — depende de `company.context` ter rodado antes |
| 23–25 | `!$user \|\| !$user->group_id \|\| $companyId <= 0` → `403` |
| 27–34 | resolve `Module` por `slug` + `is_active` e aplica `userCanAccessRole($user, $module->role_required)` |
| 36–45 | `PermissionService::hasPermission($companyId, $user->group_id, $moduleSlug, $ability)` → `403` se ausente (tabela `group_module_permissions`) |
| 56–57 | `$tokenRole = $user->currentAccessToken()?->abilities['role'] ?? null; $userRole = $tokenRole ?: $user->role;` |
| 63–66 | `match ('superadmin') => in_array($requiredRole, ['admin','superadmin'], true)` — **bypass de superadmin**; `'admin' => $userRole === 'admin'`; `'user'` → livre |

Observação factual (verificada, sem emitir decisão): `settings.parametros` é uma **funcionalidade nível 3** filha de `settings` e **herda `role_required = 'admin'`** do pai (`CoreModuleSeeder.php:119–127` define `settings` com `'role_required' => 'admin'`; `ModuleFunctionalitySeeder.php:63` copia `'role_required' => $parent->role_required`). Ainda assim, esse middleware **não é equivalente** ao gate exigido, por três motivos verificados no código:

1. compara `role_required` contra `tokenRole` — a **fotografia** de `user_company_access.role` gravada no login (`EnsureModulePermission.php:56–57`), não o vínculo atual;
2. exige adicionalmente `users.group_id` **e** uma linha em `group_module_permissions` (`:23–25, :36–45`) — um administrador legítimo da empresa cujo grupo não tenha a permissão cadastrada receberia `403`;
3. concede **bypass automático a `superadmin`** (`:63–66`), o que conflita com a decisão 6 da Engenharia.

Isso é consistente com a decisão 2 (o `module.permission` de `settings.parametros` **não substitui** a autorização de administrador da empresa).

**`CompanyContext.php` (linhas 13–55)** — o **único** mecanismo de autorização por empresa já existente:

| Linha | Evidência |
|---|---|
| 15–19 | sem usuário → segue adiante (a autenticação é do `auth:sanctum`) |
| 21–22 | `$companyId = (int) ($token?->company_id ?? 0)` — **a empresa vem do token, nunca da requisição** |
| 24–28 | sem token ou `company_id <= 0` → `403` "Empresa não definida no token." |
| 30–37 | `UserCompanyAccess::where('user_id')->where('company_id',$companyId)->where('is_active',true)->exists()` → falso ⇒ `403` "Acesso negado" |
| 39–49 | `companies` com `deleted_at IS NULL` e `status = 'active'` → senão `403` "Empresa suspensa ou cancelada." |
| 51–52 | `app()->instance('company_id', $companyId)` e `$request->attributes->set('company_id', $companyId)` |

**`EnsurePasswordChanged.php`**: respondendo **`423`** quando `must_change_password` é verdadeiro — precedência já vigente no grupo.

### 1.4 Identidade e contexto (autenticação)

`backend/app/Modules/Auth/Services/AuthService.php`:

| Linha | Evidência |
|---|---|
| 25–67 | `login()`: `User::where('email')` + `Hash::check`; sucesso ⇒ `defaultAccess()` + `createToken()`; resposta com `user` (payload com `company_id` **e** `role`), `company`, `needsPasswordChange` |
| 57, 162–198 | `defaultAccess()`: vínculo `is_active=true` **e** `is_default=true` com empresa `status='active'` e `deleted_at NULL`; fallback = primeiro vínculo ativo; se há vínculo mas nenhuma empresa ativa ⇒ `AuthorizationException('Empresa suspensa ou cancelada.')`; se não há vínculo ⇒ `ValidationException` "Usuário sem empresa vinculada." |
| 74–95 | `switchCompany()`: `resolveAccess($user,$companyId)` → **deleta o token atual (l.78)** → cria **novo** token com o novo contexto |
| 141–160 | `resolveAccess()`: exige vínculo `is_active=true` do usuário **naquela** empresa (`AuthorizationException('Forbidden')` se não houver) + `ensureCompanyIsAccessible()` |
| 207–215 | `createToken()`: **`$user->tokens()->delete()`** — apaga **todos** os tokens do usuário antes de emitir o novo (**sessão única**) |
| 217–228 | `persistTokenCompanyContext()`: grava `personal_access_tokens.company_id` = empresa do vínculo e `abilities` = `{user_id, role (= user_company_access.role), name, email}` |
| 299–310 | `ensureCompanyIsAccessible()`: empresa inexistente/soft-deleted ⇒ `Forbidden`; `status !== 'active'` ⇒ "Empresa suspensa ou cancelada." |

`backend/app/Modules/Auth/Models/User.php`: usa `HasApiTokens` (Sanctum). `backend/config/sanctum.php:50`: **`'expiration' => 480`** (minutos).

`EnsureTokenNotExpired.php` (linhas 14–37): token com idade ≥ 480 min ⇒ **deleta o token** e responde **`401` "Token expirado."**

`bootstrap/app.php` (tratamento de exceções, linhas 76–105): `AuthenticationException` em `api/*` ⇒ **`401`** "Não autenticado." (ou "Token expirado." quando aplicável); `AuthorizationException|AccessDeniedHttpException` ⇒ **`403`** com a mensagem da exceção.

### 1.5 `user_company_access.role` — estrutura e significado

`backend/database/migrations-core/2026_04_22_160002_create_user_company_access_table.php`:

| Linha | Evidência |
|---|---|
| 12–22 | `company_id` (FK `companies`), `user_id` (FK `users`), **`role` = `string` `default('user')`** (l.16), `is_active` `boolean default true` (l.17), timestamps, `created_by`, `updated_by`, `softDeletes()` (l.21) |
| 22 | `unique(['user_id','company_id'])` — **um vínculo por usuário × empresa** |
| 23–24 | índices `idx_uca_company`, `idx_uca_is_active` |

**Conclusão factual: `role` é `VARCHAR` livre com default `'user'` — não é `ENUM` e não há constraint de domínio.**

Valores efetivamente gravados pelo código (todos os escritores conhecidos):

| Escritor | Arquivo:linha | Valor |
|---|---|---|
| `UserCompanyAccessSeeder` | `backend/database/seeders/UserCompanyAccessSeeder.php:18` | `'admin'` |
| `MasterCompanySeeder` | `backend/database/seeders/MasterCompanySeeder.php:36,51` | `'admin'` (`is_default=true`) |
| `CoreProvisionSeeder` | `...,:71` (`admin_role ?? 'admin'`), `:198` | `'admin'` (configurável) |
| `CompanyController::store` (Cpainel cria empresa + admin) | `backend/app/Modules/Cpanel/Controllers/CompanyController.php:231–239` | `'admin'` |
| `UserController::store` | `backend/app/Modules/Auth/Controllers/UserController.php:82–88` | `$role` validado **ou** `inferRoleFromGroup()` |
| `UserController::update` | `...,:129–135` | idem (propaga para o vínculo) |
| `UserController::inferRoleFromGroup` | `...,:209–216` | `'superadmin'` / `'admin'` / `'user'` (por nome do grupo, `mb_strtolower`) |
| Testes | `CpanelCompanyCreationTest.php:126–132`, `AuthModuleTest.php:391–397`, `CompanyServiceControllerTest.php:139–145` | `'admin'`, `'superadmin'` |

Relação entre os campos (evidenciada, não presumida):

| Campo | Onde | Papel no sistema |
|---|---|---|
| `users.role` | `migrations-core/2026_04_22_160001_create_users_table.php:20` (`string default 'user'`) | papel **global**; é o que `EnsureAdmin`, `EnsureSuperAdmin` e `GroupPolicy` verificam |
| `user_company_access.role` | tabela acima | papel **por empresa**; **fonte** de `token.abilities['role']` no login |
| `tokenRole` (`abilities['role']`) | `AuthService:223` | **fotografia** do vínculo no instante do login; lido por `EnsureModulePermission:56` |
| `users.group_id` → `groups.company_id` | `EnsureModulePermission:23,36–41` | grupo/perfil **da empresa**, base de `PermissionService::hasPermission` |
| `company_id` do token | `AuthService:220` | empresa do contexto autorizado; consumido por `CompanyContext:22` |

**Não existe no código qualquer reconhecimento explícito de “administrador da empresa”** além de: (a) `user_company_access.role = 'admin'` (valor gravado por **todos** os escritores do núcleo) e (b) `users.role ∈ {admin, superadmin}` (global, **rejeitado** pela Engenharia). O único consumidor de `UserCompanyAccess` em middleware é `CompanyContext` (existência do vínculo); em política, `BasePolicy`.

`backend/app/Modules/Permissions/Policies/BasePolicy.php:17–34`: exige `GroupPolicy::authorize($user)` — e `GroupPolicy.php:9–11` faz `in_array($user->role, ['admin','superadmin'], true)` (papel **global**) — **e** existência de vínculo ativo na empresa do contexto. O padrão de policy vigente **também** depende do papel global e, por isso, **não atende** às decisões 1 e 3 da Engenharia.

### 1.6 Consumidores das rotas

| Verificação | Comando/evidência | Resultado |
|---|---|---|
| Caller backend de `CompanyServiceController` | `grep -rn "CompanyServiceController" backend` | **Apenas** `backend/app/Modules/Company/Routes/api.php:6,19,20` |
| Chamadas `/company/services` no repositório | `grep -rn "company/services"` | `frontend/services/companyService.ts:16,21` (service) e `backend/tests/Feature/CompanyServiceControllerTest.php` (teste) |
| Importadores de `companyService` | `grep -rn "companyService" frontend --include='*.ts' --include='*.tsx'` | **Nenhum** além do próprio arquivo (l.14 e l.25) ⇒ **service órfão, 0 consumidores** |
| Tela de “módulos contratados” | inspeção de `frontend/app/(main)/configuracoes/` | a aba `servicos` usa **`serviceCatalogService`** (`GET/POST/PUT/DELETE /api/v1/services`) — recurso **diferente** |
| Rotas do catálogo de serviços da empresa | `backend/app/Modules/Settings/Routes/api.php:9–12` | `module.permission:settings.parametros,view,create,update,delete` |
| Tabelas afetadas | `grep -rn "available_services\|company_module_settings" backend/app` | `MenuService:74–79,110`, `PermissionService:198–202`, `CompanyController:158,274,322,361,426,433`, `AvailableServiceController:13`, `CompanyServiceController` |

**Confirmação (§3.3 da SPEC):** a ausência de consumidor **de interface** procede — nenhuma página/tela chama `/company/services`; existe apenas um **service TypeScript dormente**. Nenhum outro fluxo backend depende **dessas rotas** (dependem apenas das **tabelas**, por caminhos próprios).

O impacto funcional do R3 é indireto, porém real: o `PUT` altera `company_module_settings`, que **filtra o menu** (`MenuService:74–79`) e **as permissões efetivas** (`PermissionService:198–202`); logo, hoje um usuário comum pode desabilitar módulos da própria empresa. O `GET` expõe o catálogo global e o estado contratado da empresa.

### 1.7 Testes existentes relevantes

| Arquivo | Linha | Conteúdo |
|---|---|---|
| `backend/tests/Feature/CompanyServiceControllerTest.php` | 14–16 | `extends TestCase` + **`DatabaseTransactions`** (banco **persistente migrado**, não `:memory:`) |
| idem | 120–153 | `createAuthenticatedAdmin()`: cria `Company`, `User` (`role='admin'`) e `UserCompanyAccess` (`role='admin'`, `is_active=true`) e faz **login real** em `/api/v1/auth/login` |
| idem | 18–58 | `test_index_returns_is_required_flag_from_database` → `assertOk()` |
| idem | 60–98 | `test_cannot_disable_required_service` → `403` "Módulo obrigatório não pode ser desativado" |
| idem | 100–118 | `test_available_services_seeder_is_idempotent_and_marks_required_modules` (não usa HTTP) |
| `backend/tests/Feature/CpanelCompanyCreationTest.php` | 107–148 | helper `createUserWithAccess(string $accessRole)` — parametriza `role` em `users` **e** em `user_company_access` |
| `backend/tests/Feature/AuthModuleTest.php` | 372–408 | helper `createUserWithAccess(bool $default)` (`role='admin'` nos dois lugares) + `login()` |
| `backend/tests/Feature/CompanyProfileTest.php` | 107–128 | precedente de teste **403** por falta de permissão (`module.permission`) |
| `backend/tests/Feature/PermissionsModuleTest.php` | 78 | precedente de **403** de autorização |
| `backend/tests/TestCase.php` | 16–31 | helper `planId()` (FK `companies.plan_id`) |
| **Ausência** | — | **Não existe** nenhum teste de autorização para `/company/services` (nem 401, nem 403 por papel/vínculo) — apenas o teste de regra de negócio do módulo obrigatório |

Métodos de linha verificados: `CompanyServiceControllerTest.php` é o **único** teste que toca essas rotas, e o faz **já autenticado como admin** — por isso a futura mudança de autorização **não** deve quebrá-lo (§7.1).

---

## 2. Modelo atual de autenticação e autorização

### 2.1 Autenticação (identidade)

1. `POST /api/v1/auth/login` → `AuthService::login()` valida credenciais e resolve o **vínculo padrão** (`defaultAccess()`), considerando empresa ativa e não excluída.
2. `createToken()` **apaga todos os tokens anteriores do usuário** (`AuthService.php:212`) e cria **um** token Sanctum com `expires_at` compatível com `sanctum.expiration = 480 min`.
3. O token carrega o contexto de empresa em duas partes: `personal_access_tokens.company_id` (coluna) e `abilities = {user_id, role, name, email}` — `role` copiado de `user_company_access.role` (`AuthService.php:217–228`).
4. `EnsureTokenNotExpired` invalida tokens vencidos (`401`); `auth:sanctum` resolve o usuário; sem token válido → `401`.

**Fonte da identidade para autorização:** o **próprio token**. Não há header de empresa, não há parâmetro de empresa aceito na requisição e não há impersonação.

### 2.2 Contexto de empresa

`CompanyContext` é o componente que materializa a empresa corrente no request. Ele:
- deriva `company_id` **exclusivamente do token** (`$token->company_id`);
- valida **existência de vínculo ativo** em `user_company_access` para (usuário, empresa do token);
- valida que a empresa está **ativa** e **não excluída**;
- publica a empresa em `app()->instance('company_id', …)` e em `$request->attributes`.

Esse é o **único** ponto do sistema em que “empresa corrente” é decidida, e é o mesmo valor consumido pela controller (`app('company_id')`).

### 2.3 Cadeia de autorização vigente

| Camada | Componente | O que verifica | Resultado |
|---|---|---|---|
| 1 | `token.expiration` | idade do token | `401` se expirado |
| 2 | `auth:sanctum` | token existente e válido | `401` se ausente/inválido |
| 3 | `company.context` | vínculo ativo + empresa ativa | `403` se não houver |
| 4 | `password.changed` | troca de senha pendente | `423` |
| 5 | `module.permission:<slug>,<ability>` | módulo ativo + `role_required` (via **token**) + `group_module_permissions` | `403` |
| 6 | `admin` / `superadmin` | `users.role` **global** | `403` |
| 7 | `FormRequest::authorize()` | — | `UpdateCompanyServiceRequest` retorna `true` |
| 8 | Policy (`BasePolicy`) | `GroupPolicy` (papel **global**) + vínculo ativo | `403` |

Nas rotas `GET/PUT /api/v1/company/services`, **as camadas 5, 6, 7 e 8 estão ausentes/inócuas**: a rota passa direto de `password.changed` para a controller. Portanto a autorização efetiva **hoje** é apenas “token válido + vínculo ativo na empresa do token + empresa ativa” (camadas 1–4) — ou seja, **qualquer usuário vinculado, inclusive `user`, pode ler e alterar o contrato de módulos da própria empresa**.

### 2.4 Papéis e escopos coexistindo (fato, não decisão)

Existem **dois** conceitos de papel, sem sincronização automática entre eles:

| Papel | Escopo | Quem grava | Quem consome |
|---|---|---|---|
| `users.role` | **global** (todo o SaaS) | `UserController`, `CoreProvisionSeeder`, testes | `EnsureAdmin`, `EnsureSuperAdmin`, `GroupPolicy` |
| `user_company_access.role` | **por empresa** | seeders de núcleo, `UserController`, Cpainel, testes | `AuthService` → **token** → `EnsureModulePermission` |

Os escritores de `UserController` e `CoreProvisionSeeder` **copiam o mesmo valor para os dois campos**, mas **não existe garantia estrutural** de coerência (nenhuma FK, nenhum `ENUM`, nenhum observer) — um `UPDATE` direto em qualquer das duas colunas os deixa divergentes. Essa é a principal fragilidade de qualquer proposta baseada em “papel” (§3.5).

O que **existe** e é confiável como fonte de autorização por empresa é, por consequência: `user_company_access.role` **lida do banco** para o par (user_id, empresa **corrente**), com `is_active = true`.

---

## 3. Problemas identificados

### P-1 (núcleo de R3) — Ausência total de autorização nas duas rotas

`backend/app/Modules/Company/Routes/api.php:19–20` não declara nenhum gate. O `FormRequest` autoriza incondicionalmente (`UpdateCompanyServiceRequest.php:9–12`). **Resultado:** qualquer usuário com token válido e vínculo ativo na empresa pode ler (`GET`) e alterar (`PUT`) o contrato de módulos da empresa — inclusive usuários de papel `user`.

**Impacto real (encadeado):** `company_module_settings` alimenta `MenuService:74–79` (menu visível) e `PermissionService:198–202` (permissões efetivas). Um usuário comum pode desabilitar módulos da própria empresa e degradar a experiência/permissões de todos os demais usuários dela.

### P-2 — `EnsureAdmin` não resolve o problema (e foi corretamente descartado)

`EnsureAdmin.php:14` usa `users.role` **global** e `:14` inclui `superadmin`. Aplicar `admin` nessas rotas concederia acesso a um administrador **de outra realidade** que tivesse o papel global — por isso a decisão 1 o exclui. Confirmado na leitura: o middleware **não** faz nenhuma consulta a `user_company_access`.

### P-3 — `module.permission:settings.parametros,*` não substitui o gate exigido

Detalhado em §1.3: (i) compara com o **papel do token** (fotografia, não estado atual); (ii) exige `group_id` + linha em `group_module_permissions` (pode negar admin legítimo); (iii) concede bypass a `superadmin`. Confirma a decisão 2.

### P-4 — `token.abilities['role']` é um instantâneo que pode estar obsoleto

`AuthService.php:223` grava o papel do vínculo no momento do login. Se o papel do vínculo mudar (`UserController::update`, alteração administrativa ou SQL direto) **sem novo login**, o token continua carregando o papel anterior. Qualquer autorização baseada em `abilities` herda esse risco. **Consequência para a futura SPEC:** ler `role` do **banco**, e não do token.

### P-5 — `role` é string livre e a validação de entrada usa regra não registrada

- A coluna é `VARCHAR default 'user'` sem `ENUM`/check (§1.5).
- `UserController` valida `role`/`papel` — a regra `papel` (custom rule) precisa estar registrada; se não estiver, `role` chega **sem validação de domínio** e pode ser gravado como `'Admin'`, `'administrador'` ou vazio.
- **Consequência:** a futura verificação deve ser **comparação estrita** (`===`) com o valor canônico `'admin'` (único valor gravado por todos os escritores do núcleo) e deve tolerar apenas esse formato — decidir em SPEC se normaliza (`strtolower`/`trim`) ou se restringe por validação de entrada.

### P-6 — `UserCompanyAccess` não usa `SoftDeletes`, embora a tabela tenha `deleted_at`

A migration cria `softDeletes()` (`…160002_…:21`), mas o model **não** declara a trait `SoftDeletes` e o código exclui vínculos via query builder (`UserController::destroy`), o que executa **DELETE físico**. Portanto a coluna `deleted_at` é hoje **inócua**. **Consequência:** a verificação por vínculo deve considerar `is_active = true` (com `whereNull('deleted_at')` recomendado por paridade defensiva — decisão D3, §7.2) e **não** confiar em soft delete.

### P-7 — Duplicidade de papéis sem garantia de coerência

`users.role` (global) × `user_company_access.role` (por empresa) são gravados em paralelo por `UserController` e `CoreProvisionSeeder`, sem FK/enum/observer que os mantenha alinhados (§2.4). Enquanto existirem dois papéis, qualquer gate que escolha um deles será inconsistente no caso de divergência.

### P-8 — Vínculo revogado não gera erro imediato em requisições já autenticadas? (verificado: gera)

Verificação preventiva: revogar o vínculo (`is_active = false`) **é** capturado por `CompanyContext.php:30–37` a cada requisição (consulta ao banco, sem cache) → `403` na mesma hora. O token só deixa de ser válido (401) quando o registro do usuário ou os tokens são removidos (`UserController::destroy`, `switchCompany`). **Não é um problema**; é um mecanismo existente e reutilizável — o que falta é apenas a checagem de **papel do vínculo** (P-1).

### P-9 — Ausência de cobertura de testes de autorização nessas rotas

`CompanyServiceControllerTest.php` cobre apenas a regra de negócio do módulo obrigatório, **sempre autenticado como admin** (§1.7). Não há teste para 401, para usuário comum (403), para admin de outra empresa, nem para superadmin sem autorização na empresa — exatamente o conjunto exigido pela matriz da SPEC (§5 deste relatório).

---

## 4. Proposta técnica única — middleware dedicado de autorização por empresa

> **Aviso:** o conteúdo desta seção é **proposta técnica**, não implementação. Nenhum arquivo de código foi criado ou alterado. A decisão de adotá-la é da **Engenharia**.

**Proposta:** um **middleware dedicado**, novo, com responsabilidade única — “autorizar um usuário como administrador **da empresa corrente**”. Sem reutilizar `EnsureAdmin` (decisão 1), sem reutilizar `module.permission:settings.parametros` (decisão 2) e sem consultar `users.role` global (decisão 3).

**Nome proposto:** `App\Http\Middleware\EnsureCompanyAdmin` · **alias proposto:** `company.admin`.

### 4.1 Respostas aos 10 itens exigidos pela SPEC (§4)

| # | Ponto exigido | Resposta da proposta | Base de evidência |
|---|---|---|---|
| 1 | **Fonte confiável da identidade do usuário** | `$request->user()` — resolvido por `auth:sanctum` **antes** deste middleware. Se nulo ⇒ `401`. Nunca usar `user_id` vindo do corpo/query. | `bootstrap/app.php:76–97`; `CompanyContext.php:15–19` |
| 2 | **Como determinar a empresa atual** | `(int) $request->attributes->get('company_id')`, publicado por `company.context` a partir do **token**. Se `<= 0` ⇒ `403` "Empresa não definida no token." Nunca aceitar `company_id` do frontend (o `PUT` só aceita `is_enabled`). | `CompanyContext.php:21–22,51–52`; `UpdateCompanyServiceRequest.php:16–18` |
| 3 | **Regra exata do que conta como administrador** | “Existe **vínculo ativo** do usuário autenticado **na empresa corrente** cujo `role` é exatamente `'admin'`”: `UserCompanyAccess::where('user_id',$u)->where('company_id',$c)->where('is_active',true)->where('role','admin')->exists()`. **Ler do banco**, no momento da requisição (nunca do token). | `migrations-core/…160002_…:16–17`; `EnsureModulePermission.php:21`; §1.5 (valores gravados) |
| 4 | **Comportamento para usuário comum** | Vínculo ativo com `role !== 'admin'` ⇒ **`403`**. Sem exceção e sem *downgrade* (não liberar leitura). Variação opcional em aberto: **D5** (§7.2). | Decisão 4 da SPEC |
| 5 | **Comportamento para admin de outra empresa** | **`403`.** O cenário só é alcançável com token de uma empresa onde o usuário **não** é admin: a empresa vem do token (`:21–22`) e o `PUT` não aceita `company_id` — logo não há escrita cruzada possível; com token da empresa A e sem vínculo ativo ali, o `company.context` já responde `403` **antes** deste middleware. | `CompanyContext.php:30–37`; `UpdateCompanyServiceRequest.php:16–18` |
| 6 | **Comportamento para superadmin** | **`403` por padrão**, quando o vínculo do usuário na empresa corrente **não** for `'admin'`. **Não** há bypass por `users.role === 'superadmin'` nem por `role_required`. **Ponto em aberto (D1):** se o próprio `user_company_access.role` for `'superadmin'` (valor existente em testes e em `inferRoleFromGroup`), a SPEC precisa decidir se isso satisfaz a regra. **Recomendação técnica:** aceitar **apenas** `'admin'` nesta SPEC e tratar `superadmin` como decisão separada, evitando bypass implícito em qualquer empresa. | Decisão 6 da SPEC; `UserController.php:209–216`; `CpanelCompanyCreationTest.php:126–132` |
| 7 | **Vínculo revogado / token desatualizado / empresa inválida** | Todos já cobertos **antes** deste middleware e devem permanecer assim: vínculo `is_active=false` ⇒ `403` "Acesso negado" (`CompanyContext:30–37`); token expirado ⇒ `401` (`EnsureTokenNotExpired:14–37`); empresa inexistente/soft-deleted ⇒ `403` `Forbidden`; empresa suspensa/cancelada ⇒ `403` "Empresa suspensa ou cancelada." (`CompanyContext:39–49`). **Token “desatualizado” (papel alterado sem novo login) não afeta a proposta**, porque o papel é lido do banco — motivo pelo qual **não** se usa `abilities['role']` (P-4). | `CompanyContext`; `AuthService.php:299–310`; `EnsureTokenNotExpired` |

### 4.2 Esboço de implementação proposto (NÃO implementado)

```php
// PROPOSTA — backend/app/Http/Middleware/EnsureCompanyAdmin.php (ARQUIVO NÃO CRIADO)
namespace App\Http\Middleware;

use App\Modules\Auth\Models\UserCompanyAccess;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureCompanyAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Não autenticado.'], 401);
        }

        // Empresa corrente: SEMPRE do contexto do token (company.context), nunca do cliente.
        $companyId = (int) $request->attributes->get('company_id');
        if ($companyId <= 0) {
            return response()->json(['message' => 'Empresa não definida no token.'], 403);
        }

        // Vínculo ativo + papel administrativo DA EMPRESA CORRENTE, lido do banco.
        $isCompanyAdmin = UserCompanyAccess::query()
            ->where('user_id', $user->getKey())
            ->where('company_id', $companyId)
            ->where('is_active', true)
            ->where('role', 'admin')   // valor canônico do núcleo (ver D1/D3 em §7.2)
            ->exists();

        if (! $isCompanyAdmin) {
            return response()->json(['message' => 'Acesso negado.'], 403);
        }

        return $next($request);
    }
}
```

Aplicação **por rota** (as linhas 19–20 hoje **não** têm nenhum middleware; nenhum outro endpoint é afetado):

```php
// PROPOSTA — backend/app/Modules/Company/Routes/api.php:19–20 (ARQUIVO NÃO ALTERADO)
Route::get('/services', [CompanyServiceController::class, 'index'])
    ->middleware('company.admin');

Route::put('/services/{id}', [CompanyServiceController::class, 'update'])
    ->middleware('company.admin');
```

Registro do alias junto aos demais (`backend/bootstrap/app.php:56–60`, que hoje contém `admin`, `superadmin`, `company.context` e `password.changed`):

```php
// PROPOSTA (ARQUIVO NÃO ALTERADO)
'company.admin' => \App\Http\Middleware\EnsureCompanyAdmin::class,
```

**Nota:** a regra de negócio do módulo obrigatório (`CompanyServiceController.php:73–77`) **permanece no controller** e não é substituída nem duplicada pelo gate proposto — autorização e regra de negócio ficam em camadas distintas.

### 4.3 Item 8 — Arquivos que precisariam ser criados ou modificados

| Ação | Arquivo | Conteúdo |
|---|---|---|
| **Criar** | `backend/app/Http/Middleware/EnsureCompanyAdmin.php` | middleware de 4.2 |
| **Modificar** | `backend/bootstrap/app.php` | alias `company.admin` no bloco `withMiddleware()->alias([...])` (l.56–60) |
| **Modificar** | `backend/app/Modules/Company/Routes/api.php` | `->middleware('company.admin')` nas **linhas 19 e 20** |
| **Criar / Modificar** | `backend/tests/Feature/CompanyServiceAuthorizationTest.php` (novo) **ou** ampliar `backend/tests/Feature/CompanyServiceControllerTest.php` | casos da matriz (§5) e do plano (§6) |
| **Não alterar** | `CompanyServiceController`, `UpdateCompanyServiceRequest`, migrations, seeders, models, frontend | mantidos como estão. Opcionalmente, `UpdateCompanyServiceRequest::authorize()` pode retornar `false` como **segunda barreira** — decisão **D2** (§7.2) |

Sem novas migrations, sem novos seeders, sem alteração de permissões e sem alteração de banco.

### 4.4 Item 9 — Ordem dos middlewares

Ordem vigente do grupo (mantida) e posição da proposta:

```
token.expiration → auth:sanctum → company.context → password.changed → company.admin → Controller
      401               401             403               423               403
```

| Regra de ordenação | Justificativa |
|---|---|
| `company.admin` **depois** de `company.context` | precisa de `$request->attributes['company_id']` e da garantia de vínculo ativo/empresa válida (`CompanyContext:21,51–52`) |
| `company.admin` **depois** de `auth:sanctum` | a identidade confiável é `$request->user()` |
| `company.admin` **depois** de `password.changed` | preserva a precedência atual `423` sobre `403` para usuários com troca de senha pendente |
| `company.admin` **antes** da controller | evita executar lógica de negócio antes da autorização |
| **não** empilhar `admin`, `superadmin` ou `module.permission` | decisões 1 e 2 da Engenharia; empilhar mudaria semântica e mensagens de erro |

### 4.5 Item 10 — Impacto sobre testes e fluxos existentes

| Impacto | Avaliação | Base |
|---|---|---|
| `test_index_returns_is_required_flag_from_database` | **Não deve quebrar** — autentica como admin (`user_company_access.role='admin'`, `is_active=true`) | `CompanyServiceControllerTest.php:18–58,120–153` |
| `test_cannot_disable_required_service` (espera `403` de módulo obrigatório) | **Não deve quebrar** — o admin passa o gate novo e o `403` continua vindo da regra de negócio | `:60–98`; `CompanyServiceController.php:73–77` |
| `test_available_services_seeder_is_idempotent…` | Sem impacto (não usa HTTP) | `:100–118` |
| Frontend | **Sem regressão de fluxo**: nenhuma página chama essas rotas; apenas o service dormente `frontend/services/companyService.ts` | §1.6 |
| Outros consumidores backend | **Nenhum** caller além das próprias rotas | §1.6 |
| Outros endpoints | **Não afetados** (middleware aplicado por rota) | `Routes/api.php:13–25` |
| Nova resposta `403` para usuário comum | Comportamento **desejado**; não há tela a ajustar nesta SPEC | §3.3 da SPEC |

---

## 5. Matriz de acesso exigida pela SPEC

Legenda: ✅ conforme esperado · ⚠️ **depende de decisão pendente** (§7.2) · “camada que decide” = middleware/regra que produz o status.

| # | Cenário | Pré-requisito de fixture | Camada que decide | `GET /company/services` | `PUT /company/services/{id}` | Observação |
|---|---|---|---|---|---|---|
| 1 | **Não autenticado** (sem header `Authorization`) | — | `auth:sanctum` | **401** | **401** | `bootstrap/app.php:76–97` |
| 2 | Token **expirado** (> 480 min) | token antigo | `token.expiration` | **401** "Token expirado." | **401** | token é deletado |
| 3 | Token sem `company_id` | token sem empresa | `company.context` | **403** "Empresa não definida no token." | **403** | `CompanyContext:24–28` |
| 4 | **Usuário comum** da empresa corrente (`role='user'`) | vínculo ativo `role='user'` | **`company.admin` (novo)** | **403** | **403** | núcleo do R3 |
| 5 | **Administrador da empresa atual** (`role='admin'`) | vínculo ativo `role='admin'` | passa todas | **200** (lista) | **200** (atualiza) | comportamento-alvo |
| 6 | **Administrador de outra empresa** — admin em A, `role='user'` em B, token de B | dois vínculos; token da empresa B | `company.admin` (novo) / `company.context` | **403** | **403** | se o token for de B e o vínculo em B for `user`, decide o gate novo |
| 7 | **Admin de outra empresa tentando escrever na empresa A** | token de A com vínculo `role='user'` em A | `company.admin` | **403** | **403** | o cliente **não** envia `company_id`; escrita cruzada é estruturalmente impossível (`UpdateCompanyServiceRequest:16–18`) |
| 8 | **Superadmin sem autorização na empresa atual** (`users.role='superadmin'`, vínculo `role='user'`) | — | `company.admin` | **403** | **403** | decisão 6: **sem bypass automático** |
| 9 | Superadmin com vínculo `role='superadmin'` na empresa atual | vínculo `role='superadmin'` | `company.admin` | **403** pela proposta estrita | **403** | ⚠️ **D1**: a SPEC decide se `'superadmin'` no vínculo satisfaz a regra. Não inventar comportamento |
| 10 | **Vínculo revogado** (`is_active = false`) | vínculo desativado após login | `company.context` | **403** "Acesso negado" | **403** | `CompanyContext:30–37` (consulta a cada request) |
| 11 | **Vínculo removido** (linha excluída) | sem linha em `user_company_access` | `company.context` | **403** "Acesso negado" | **403** | idem |
| 12 | **Usuário removido / token revogado** (`destroy`, `switch-company`) | tokens apagados no banco | `auth:sanctum` | **401** | **401** | `AuthService:78,212`; `UserController::destroy` |
| 13 | Empresa **suspensa/cancelada** | `companies.status != 'active'` | `company.context` | **403** "Empresa suspensa ou cancelada." | **403** | `CompanyContext:39–49` |
| 14 | Empresa **soft-deletada** | `companies.deleted_at` preenchido | `company.context` | **403** `Forbidden` | **403** | idem |
| 15 | Senha **pendente de troca** | `users.must_change_password = true` | `password.changed` | **423** | **423** | precedência mantida (§4.4) |
| 16 | Serviço inexistente ou **inativo** (admin) | id inválido / `available_services.is_active=false` | controller | — | **404** | `CompanyServiceController:69–71` |
| 17 | Serviço **obrigatório** com `is_enabled=false` (admin) | `available_services.is_required=true` | controller (regra de negócio) | — | **403** "Módulo obrigatório não pode ser desativado" | `:73–77` — **mantida** no controller |
| 18 | Admin alterando `is_enabled` de serviço **não obrigatório** | id válido | — | — | **200** + `company_module_settings` atualizado **apenas** para a empresa do token | `:79–89` |

**Leitura da matriz:** o gate novo (`company.admin`) altera **somente** as linhas 4, 6, 7, 8 e 9. Todas as demais são **comportamento já existente**, preservado por posicionamento (§4.4) e reafirmado no plano de testes (§6).

**Nota sobre a linha 9:** é a **única linha com dependência de decisão pendente**. As demais respostas são dedutíveis do código atual, sem invenção.

---

## 6. Plano de testes para a futura implementação (não executado nesta etapa)

> **Nenhum teste foi executado nesta etapa** — a SPEC de R3-A é de diagnóstico **somente leitura** e não há `backend/.env`/`.env.testing` local (§8), portanto qualquer execução demandaria provisionar banco, o que é vedado nesta fase.

### 6.1 Casos de teste propostos

Arquivo sugerido: `backend/tests/Feature/CompanyServiceAuthorizationTest.php` (novo, `extends Tests\TestCase` + `DatabaseTransactions`, seguindo o padrão do teste existente).

| CT | Cenário (linha da matriz) | Fixture | Asserção |
|---|---|---|---|
| CT-01 | Sem token (1) | nenhuma | `assertStatus(401)` em `GET` e `PUT` |
| CT-02 | Usuário comum na empresa (4) | vínculo `role='user'`, `is_active=true` | `403` em `GET`; `403` em `PUT`; `assertDatabaseMissing('company_module_settings', …)` |
| CT-03 | Admin da empresa — leitura (5) | vínculo `role='admin'` | `200` + estrutura com `is_required` |
| CT-04 | Admin da empresa — escrita (18) | id de serviço **não** obrigatório | `200`; `assertDatabaseHas('company_module_settings', ['company_id'=>$c,'id'=>$id,'is_enabled'=>false])` |
| CT-05 | Admin **de outra** empresa (6/7) | admin em A + `role='user'` em B; token de B | `403` nas duas rotas; `assertDatabaseMissing` em `company_module_settings` do par (B, id) |
| CT-06 | Superadmin sem autorização na empresa (8) | `users.role='superadmin'` + vínculo `role='user'` | `403` nas duas rotas (sem bypass) |
| CT-07 | Superadmin com vínculo `role='superadmin'` (9) | vínculo `role='superadmin'` | **⚠️ aguarda D1** — implementar apenas após a SPEC definir |
| CT-08 | Vínculo revogado (10) | login com vínculo, depois `is_active=false` | `403` "Acesso negado" nas duas rotas |
| CT-09 | Vínculo removido (11) | login, depois delete do vínculo | `403` nas duas rotas |
| CT-10 | Token revogado (12) | login e depois `tokens()->delete()` | `401` nas duas rotas |
| CT-11 | Empresa suspensa (13) | `companies.status='suspended'` após login | `403` "Empresa suspensa ou cancelada." |
| CT-12 | Empresa soft-deletada (14) | `companies.deleted_at=now()` após login | `403` |
| CT-13 | Senha pendente (15) | `must_change_password=true` + vínculo admin | `423` (precedência preservada) |
| CT-14 | Serviço inexistente (16) | id `999999` com vínculo admin | `404` |
| CT-15 | Serviço obrigatório (17) | `is_required=true`, admin, `is_enabled=false` | `403` "Módulo obrigatório não pode ser desativado" (**regressão**) |
| CT-16 | Regressão dos testes atuais | — | `test_index_returns_is_required_flag_from_database` e `test_cannot_disable_required_service` continuam verdes |

### 6.2 Fixtures/helpers reutilizáveis (já existentes)

| Helper | Origem | Uso proposto |
|---|---|---|
| `planId()` | `backend/tests/TestCase.php:16–31` | satisfazer a FK `companies.plan_id` |
| `createAuthenticatedAdmin()` | `CompanyServiceControllerTest.php:120–153` | base do CT-03/CT-04/CT-15 |
| `createUserWithAccess(string $accessRole)` | `CpanelCompanyCreationTest.php:107–148` | **parametriza o `role` do vínculo** — ideal para CT-02/CT-05/CT-06/CT-07 |
| `login()` (POST `/api/v1/auth/login`) | `AuthModuleTest.php:372–408` | obtenção de token real (evita divergência de abilities) |
| `assertDatabaseHas/Missing('company_module_settings', …)` | Laravel | prova de ausência de efeito colateral (CT-02/CT-05) |

**Recomendação de implementação de teste:** autenticar via **endpoint real de login** (como o teste existente já faz), e não via `actingAs`, para que o token carregue `company_id` como em produção.

### 6.3 Comando previsto (execução futura, com banco isolado)

```bash
cd backend && php artisan test --filter=CompanyServiceAuthorizationTest
# e a regressão:
cd backend && php artisan test --filter=CompanyServiceControllerTest
```

### 6.4 Pré-requisitos de ambiente para os testes

| Item | Estado verificado | Consequência |
|---|---|---|
| `backend/phpunit.xml:25–26` | `DB_CONNECTION` e `DB_DATABASE` **comentados**; apenas `APP_ENV=testing`, cache/sessão `array`, `BCRYPT_ROUNDS=4` | os testes usam o banco do ambiente; **não** há sqlite `:memory:` |
| `backend/.env` | **não existe** (apenas `.env.example`) | a suíte não roda sem provisionar ambiente |
| `backend/.env.testing` | **não existe** | idem |
| `docker-compose.yml` (raiz) | serviço `mysql:8.0` (`gpros_mysql`), exige `DB_ROOT_PASS`/`DB_PASS` via `.env` da raiz | provisionamento isolado é viável, mas **fora do escopo desta etapa** |
| Testes existentes | usam `DatabaseTransactions` | exigem banco **migrado** (`migrations-core`) — nunca `migrations/` legado (SPEC M3.2) |
| `backend/database/migrations-core/README.md` | existe | caminho operacional oficial documentado |

---

## 7. Riscos e decisões pendentes

### 7.1 Riscos (com base no código verificado)

| ID | Risco | Probabilidade | Impacto | Mitigação proposta |
|---|---|---|---|---|
| **R-A1** | Existe um **cliente não mapeado** (fora do frontend) chamando essas rotas e passando a receber `403` | Baixa | Médio | Não há consumidor no repositório (§1.6). Antes do deploy, acompanhar logs de `403` em `/api/v1/company/services` |
| **R-A2** | Negar acesso a administradores **legítimos** por causa do formato do `role` gravado (`'Admin'`, `'administrador'`, vazio) | Baixa–Média | Alto | Comparação estrita com `'admin'` (valor de todos os escritores do núcleo) + normalização na entrada (`UserController`) — ver **D3** |
| **R-A3** | Reintroduzir bypass de superadmin por conveniência | Média | Alto | Proibido no desenho (§4.1 item 6); o teste CT-06 deve falhar se houver bypass |
| **R-A4** | Uso de `abilities['role']` (token) em vez do banco → autorização obsoleta (P-4) | Média | Alto | Desenho lê do banco; teste CT-07 (após D1) explicitamente valida papel alterado sem novo login |
| **R-A5** | `company_id` vir do cliente em implementação alternativa | Baixa | Crítico | Desenho usa **apenas** `$request->attributes['company_id']`; `UpdateCompanyServiceRequest` não aceita `company_id` |
| **R-A6** | Efeito colateral de autorização em **outras** rotas do grupo | Baixa | Médio | Middleware aplicado **por rota** (linhas 19–20), não no grupo |
| **R-A7** | Mudança de comportamento do `GET` (leitura passa a exigir admin) afeta eventual necessidade futura de exibir “módulos contratados” a usuários | Média | Baixo | Decisão **D5**; nenhuma tela atual usa a rota (§1.6) |
| **R-A8** | `whereNull('deleted_at')` ausente → vínculo “soft-deletado” (inexistente hoje) passaria a ser aceito no futuro | Baixa | Baixo | Decisão **D4** (paridade defensiva) |
| **R-A9** | Escopo limitado: o problema correlato de contratos/permissões (R2) permanece | Certa | Médio | Fora do escopo desta SPEC; registrar como acompanhamento |

### 7.2 Decisões pendentes (a Engenharia define; recomendações técnicas abaixo)

| ID | Decisão | Opções | Recomendação técnica (fundamentada) |
|---|---|---|---|
| **D1** | O valor `'superadmin'` em `user_company_access.role` satisfaz a regra de “administrador da empresa”? | (a) apenas `'admin'`; (b) `{'admin','superadmin'}` | **(a) apenas `'admin'`** nesta SPEC. O valor `'superadmin'` existe no domínio (tests + `inferRoleFromGroup`), e aceitá-lo introduziria **bypass implícito** em qualquer empresa onde o vínculo esteja marcado assim, contrariando a decisão 6. Se a Engenharia quiser cobrir esse caso, deve ser uma regra explícita e testada (CT-07) |
| **D2** | Usar também `UpdateCompanyServiceRequest::authorize()` como segunda barreira? | (a) manter `return true`; (b) espelhar a checagem | **(a) manter o middleware como ponto único** de autorização (menos duplicação, mensagem única). Se preferir (b), o middleware continua sendo a fonte da verdade |
| **D3** | Como tratar formato/valores de `role` | (a) comparação estrita `'admin'`; (b) normalizar (`strtolower`/`trim`); (c) restringir por validação na entrada | **(a) + (c)**: comparação estrita agora (comportamento previsível, sem “adivinhar” intenção) e restrição de domínio na entrada em tarefa separada (P-5). Evita que `'Admin'` vire acesso silencioso |
| **D4** | Incluir `whereNull('deleted_at')` na consulta do vínculo? | (a) sim; (b) não (paridade com `CompanyContext`) | **(a) sim, defensivo**: é barato, a coluna existe na tabela, e protege caso o model passe a usar `SoftDeletes` (P-6). Registrado como recomendação, não como fato do código atual |
| **D5** | `GET` deve exigir admin ou apenas `PUT`? | (a) ambos exigem admin; (b) `GET` liberado a qualquer vínculo ativo, `PUT` só admin | **(a) ambos** — a SPEC pede explicitamente “aplicar às duas rotas” e o `GET` expõe o catálogo/contrato da empresa. A opção (b) precisa de aprovação explícita da Engenharia |
| **D6** | Mensagem de erro do `403` | (a) `"Acesso negado."` (padrão do sistema); (b) mensagem específica | **(a)** — reutiliza a mensagem já usada por `EnsureAdmin`, `CompanyContext` e `EnsureSuperAdmin`, mantendo consistência sem revelar detalhes de autorização |

**Nenhuma dessas decisões foi tomada por Cline.** Onde havia base no código, foi registrada recomendação técnica; onde não havia, o comportamento foi marcado como **pendente** e **não** descrito como existente.

---

## 8. Verificação de ambiente (§5 da SPEC)

| Item verificado | Comando/método | Resultado |
|---|---|---|
| Diretório de trabalho | — | `<repo>` |
| Branch / HEAD | `git rev-parse` | `main` / `06ed875` |
| Índice CodeGraph | `codegraph status` | 297 arquivos, **up to date** |
| `backend/.env` | inspeção do diretório | **ausente** (apenas `.env.example`, 1.099 bytes) |
| `backend/.env.testing` | inspeção do diretório | **ausente** |
| `backend/phpunit.xml` | leitura | `DB_CONNECTION`/`DB_DATABASE` **comentados** (:25–26) |
| `docker-compose.yml` (raiz) | leitura | MySQL 8.0 (`gpros_mysql`) + volume `gpros_mysql_data`; exige `DB_ROOT_PASS`/`DB_PASS` do `.env` da raiz |
| `backend/database/migrations-core/README.md` | inspeção | presente (caminho operacional oficial) |
| Migrations/seeders/testes/comandos de escrita | — | **nenhum executado** |
| Containers/volumes/redes | — | **não tocados** |

**Contingências registradas:** (1) ferramenta MCP do CodeGraph indisponível → uso da CLI (§0.1); (2) índice não cobre `database/` → leitura direta de migrations/seeders; (3) ausência de `.env`/`.env.testing` → **nenhuma** suíte executada nesta etapa, com pré-requisitos documentados em §6.4 para a fase de implementação.

---

## 9. Estado do Git — antes e depois

### 9.1 Antes (capturado no início da etapa)

```
branch: main
HEAD:   06ed875 (2026-10-12 14:07:22 -0300)
        feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)
```

Arquivos já modificados/não rastreados **antes** desta etapa (herdados de tarefas anteriores, **não** alterados agora):

```
 M backend/app/Modules/Clients/Services/ClientService.php
 M backend/database/seeders/CoreModuleSeeder.php
 M backend/database/seeders/DatabaseSeeder.php
 M backend/tests/Unit/CoreContractStructureTest.php
 M frontend/app/(main)/comercial/clientes/[clientId]/page.tsx
 M frontend/components/layout/Sidebar.tsx
?? backend/app/Modules/Demands/
?? backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php
?? backend/tests/Feature/ClientCreationTest.php
?? backend/tests/Feature/CommercialDemandsTest.php
?? backend/tests/Feature/DatabaseSeederNeutralizationTest.php
?? docs/reports/GRAF-AUD-01-inventario-heranca.md
?? docs/reports/GRAF-COR-R1-relatorio-entrega.md
?? docs/reports/M4.1-relatorio-entrega.md
?? frontend/app/(main)/comercial/demandas/
?? frontend/services/commercialDemandService.ts
```

### 9.2 Depois (capturado ao final da etapa)

```
branch: main
HEAD:   06ed875   (inalterado — nenhum commit, nenhum push)
```

**Diferença introduzida por esta etapa — exatamente 1 arquivo, somente o relatório:**

```
?? docs/reports/GRAF-COR-R3-A-diagnostico-autorizacao.md     <-- NOVO (este documento)
```

**Confirmação exigida pela SPEC:**

- **Nenhum arquivo de produto foi modificado** — nada em `backend/app`, `backend/bootstrap`, `backend/database`, `backend/tests`, `backend/config`, `frontend/**`, `docker-compose.yml` ou rotas.
- Nenhum commit, nenhum push, nenhum deploy, nenhum `git add`.
- Nenhum container, volume ou rede foi criado/reiniciado.
- Nenhum teste, migration, seeder ou comando de escrita foi executado.

---

## 10. Conclusão e STOP técnico

**Diagnóstico (R3 confirmado):** `GET` e `PUT` de `/api/v1/company/services` (`backend/app/Modules/Company/Routes/api.php:19–20`) **não possuem autorização** além de “token válido + vínculo ativo + empresa ativa”. Qualquer usuário vinculado — inclusive `role = 'user'` — pode ler e alterar `company_module_settings` da empresa corrente (`CompanyServiceController.php:15,63,79–89`), afetando menu e permissões efetivas (`MenuService:74–79`; `PermissionService:198–202`).

**Caminho correto (único) identificado:** middleware dedicado (§4) que verifica **vínculo ativo com `role='admin'` na empresa corrente, derivada do token**, com o papel lido **do banco**, sem bypass de superadmin e sem usar `users.role` global. As decisões 1, 2 e 3 da Engenharia estão refletidas como restrições no desenho; seis decisões (D1–D6) permanecem **atribuídas à Engenharia** (§7.2).

**STOP obrigatório:** nenhuma implementação, ajuste de rota, teste ou alteração de frontend foi realizada. Este relatório é o único entregável da etapa. A implementação depende de a Engenharia emitir a **SPEC de implementação** (incluindo D1, D3, D4 e D5), quando então a proposta poderá ser executada e validada com a suíte de §6.

---

## Anexo A — Arquivos consultados (somente leitura)

**Backend — aplicação:** `app/Http/Middleware/{EnsureAdmin,EnsureModulePermission,EnsurePasswordChanged,EnsureSuperAdmin,EnsureTokenNotExpired}.php` · `app/Modules/Auth/{Controllers/AuthController.php,Controllers/UserController.php,Middleware/CompanyContext.php,Models/User.php,Models/UserCompanyAccess.php,Services/AuthService.php}` · `app/Modules/Company/{Controllers/CompanyServiceController.php,Requests/UpdateCompanyServiceRequest.php,Routes/api.php}` · `app/Modules/Cpanel/Controllers/CompanyController.php` · `app/Modules/Permissions/{Models/Module.php,Policies/BasePolicy.php,Policies/GroupPolicy.php,Services/PermissionService.php}` · `app/Modules/Settings/Routes/api.php` · `app/Services/MenuService.php` · `bootstrap/app.php`.

**Backend — dados:** `config/{database,sanctum}.php` · `database/migrations-core/{2026_04_22_160001_create_users_table.php,2026_04_22_160002_create_user_company_access_table.php,README.md}` · `database/seeders/{CoreModuleSeeder,CoreProvisionSeeder,ModuleFunctionalitySeeder,ModuleFixSeeder,UserCompanyAccessSeeder,MasterCompanySeeder,DatabaseSeeder}.php`.

**Backend — testes:** `phpunit.xml` · `tests/TestCase.php` · `tests/Feature/{CompanyServiceControllerTest,CpanelCompanyCreationTest,AuthModuleTest,CompanyProfileTest,PermissionsModuleTest}.php`.

**Frontend (somente leitura; sem análise de UI/UX):** `services/{companyService,serviceCatalogService,settingsPermissionService}.ts` · `app/(main)/configuracoes/page.tsx` · `components/shared/ForbiddenAccess.tsx`.

**Documentação:** `docs/reports/{GRAF-AUD-01-inventario-heranca.md,GRAF-COR-R1-relatorio-entrega.md,M4.1-relatorio-entrega.md}` · `AGENTS.md`.

**Ferramentas:** CodeGraph (CLI: `status`, `explore`) · leitura direta de arquivos · busca por regex · comandos somente leitura.

---

*Fim do relatório GRAF-COR-R3-A. Documento de diagnóstico — sem implementação.*


