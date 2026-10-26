# GRAF-SAN-EXEC-01 — Saneamento integral dos domínios de negócio herdados

- **SPEC:** GRAF-SAN-EXEC-01 — remoção física de todos os módulos funcionais herdados (Comercial/Clientes, Demandas, Propostas, Contratos, Financeiro, Operacional/Implantação, Analytics), deixando a base SaaS estrutural pronta para módulos greenfield.
- **Produto / repositório:** GPROS Gráfica — `<repo>`
- **Stack medida:** Laravel Framework **11.51.0** (backend), Next.js **14.2.3** / React 18.3.1 / TypeScript 5.4.5 (frontend), MySQL 8.0 (containers Docker dedicados).
- **Data/hora de execução:** 19/10/2026 (encerramento da execução e validação).
- **Natureza da execução:** execução **com alterações** de código, banco e arquivos. **Nenhum `git add`, `git commit`, `git push`, `git stash`, `git reset` ou `git restore` foi executado.** As 91 remoções presentes no index vêm de `git rm` nas etapas de remoção e permanecem **não commitadas** (§8.1). Nenhuma alteração em `database/migrations` (diretório congelado), em `HEAD`, no remoto ou em branches.
- **Único artefato de documentação escrito:** este relatório.
- **Idioma:** português do Brasil (pt-BR).
- **Tratamento de informação sensível:** nenhum valor de senha, `APP_KEY`, token ou hash aparece neste documento. São citados apenas nomes de containers, schema, tabelas, variáveis, arquivos e rotas.

---

## 0. Controle do documento — CodeGraph e contingências

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** no conjunto de ferramentas desta sessão — contingência registrada conforme `AGENTS.md`; aplicada a **CLI** `$(command -v codegraph)` |
| `codegraph status` (antes do sync) | Índice **desatualizado**: `Added: 1, Modified: 4, Removed: 4` |
| `codegraph sync` | `Synced 10 changed files` — `Added: 1, Modified: 4, Removed: 5` (124 nós, 364 ms) |
| `codegraph status` (depois do sync) | **`✓ Index is up to date`** — **212 arquivos / 2.202 nós** |
| `codegraph explore 'App/Modules/Cpanel/Controllers/DashboardController'` | 28 símbolos em 5 arquivos; `DashboardController` com **1 chamador** (`backend/app/Modules/Cpanel/Routes/api.php`) — nenhum resíduo de domínio de negócio no *blast radius* |
| `codegraph explore 'App/Modules/Clients/Controllers/ClientController'` | **Símbolo ausente do índice** (retorno por similaridade, sem `ClientController`) — confirma a remoção física do módulo `Clients` |

**Ferramentas do CodeGraph utilizadas:** `codegraph status` (2×), `codegraph sync` (1×), `codegraph_explore` via CLI (2 consultas).

**Contingências registradas nesta execução:**

| # | Contingência | Efeito |
|---|---|---|
| C-1 | MCP `mcp__codegraph` indisponível → CLI | Nenhum efeito nas conclusões (mesmo motor de índice, atualidade verificada antes e depois do `sync`) |
| C-2 | O smoke HTTP em tempo de execução **não** pôde ser feito no container de desenvolvimento (o `gpros_grafica_dev_backend` não expõe listener HTTP — apenas `artisan`) | Substituído por: `php artisan route:list`, `php artisan migrate:status`, `artisan tinker` e pela suíte de feature tests (que exercita o kernel HTTP real, incluindo `404` das rotas removidas) |
| C-3 | Não existe configuração ESLint versionada (`frontend/.eslintrc*` ausente), portanto `npm run lint` é interativo e não foi usado como gate | Gate de frontend = `npx tsc --noEmit` + `npm run build` (ambos verdes) |

---

## 1. Sumário executivo

O produto foi reduzido à **base SaaS estrutural**: autenticação, empresas/CNPJ, usuários, grupos e motor de permissões, painel de controle (Cpanel), planos, catálogo de entitlements, diagnóstico e configurações. Todos os domínios de negócio herdados foram **removidos fisicamente** de código, banco, rotas e navegação — não desativados por *feature flag*.

| Indicador | Antes | Depois |
|---|---|---|
| Módulos de backend (`backend/app/Modules`) | 8 (`Auth`, `Company`, `Cpanel`, `Clients`, `Demands`, `Settings`, `Permissions`, `Diagnostic`) | **5** (`Auth`, `Company`, `Cpanel`, `Permissions`, `Diagnostic`) |
| Arquivos em `backend/app/Modules` | 103 (97 versionados + 6 do módulo `Demands`, nunca versionado) | **56** (55 arquivos de código + `.gitkeep`) |
| Rotas HTTP (`php artisan route:list`) | não medido antes da remoção | **64** (0 com domínio de negócio; endpoints legados retornam `404`) |
| Telas Next.js (`page.tsx`) | 31 versionadas + telas herdadas não versionadas | **23** (todas estruturais) |
| Tabelas no schema de desenvolvimento | 32 | **21** |
| Migrations em `database/migrations-core` | 58 | **61** (61 aplicadas) |
| Testes automatizados | — | **96 testes / 1.599 asserções — 100% verdes** |
| Build de produção do frontend | — | **EXIT=0**, 24 rotas (todas estruturais) |

**Veredito: CONCLUÍDA** (§10), com pendência operacional de **commit/push deliberadamente não executados** (STOP para QA, §8).

---

## 2. Escopo, decisões e desvios

| # | Decisão | Justificativa / efeito |
|---|---|---|
| D-1 | Remoção **física** de código, rotas, telas, services, seeders e tabelas | Base greenfield sem código morto, sem condicionais de módulo e sem dívida de compatibilidade |
| D-2 | Saneamento de banco via migration oficial `2026_10_16_100000_sanitize_graphics_business_domains` em `database/migrations-core` | Único caminho operacional (SPEC M3.2), **idempotente**, com `down()` que recria tabelas e restaura registros |
| D-3 | **Desvio documentado PN-2** (herdado do GRAF-SAN-02A §3.5): a migration **não aborta** na presença de dados de amostra; exclui com **snapshot integral prévio** em `storage/app/legacy-business-domains/` | Amostras eram de validação da M4.1 (`clients` 1, `client_occurrences` 1, `commercial_demands` 2) e o produto saneado não possui rota/tela/serviço capaz de consumi-las. **Requer assinatura do decisor** — registrado como L-3 |
| D-4 | Endpoints removidos retornam **404**; nenhum *shim*, alias ou resposta de compatibilidade | Evita fachada de módulo inexistente; comportamento coberto por teste (`BusinessDomainLegacyRemovalTest`) |
| D-5 | Nome do pacote frontend `crm-frontend` → `gpros-grafica-frontend` (`package.json` + 2 campos de `package-lock.json`) | Último resíduo de branding herdado no código do produto |
| D-6 | `DatabaseSeeder` mantido como **no-op**: nenhuma invocação de seeder; provisão apenas por `gpros:provision-core` → `CoreProvisionSeeder` | Evita recriação de domínio de negócio por `db:seed`/`migrate --seed` (coberto por `DatabaseSeederNeutralizationTest`) |
| D-7 | Diretório congelado `backend/database/migrations` (87 migrations históricas) **intocado** | Continua bloqueado em runtime por `CoreMigrationPaths`; nenhuma migration nova foi criada nele |


---

## 3. Backend — inventário das remoções

Total de arquivos de backend removidos do repositório: **61** (41 em `app/Modules`, 14 seeders, 2 models em `app/Models`, 2 feature tests, 2 scripts em `tests/tests`). Somando o módulo `Demands` (6 arquivos que nunca foram versionados), **67 arquivos** saíram do disco.

### 3.1 Módulos removidos (`backend/app/Modules`)

| Módulo | Arquivos | Conteúdo removido |
|---|---|---|
| `Clients` | **33** | 8 Controllers (`Client`, `ClientAddress`, `ClientContact`, `ClientGroup`, `ClientSegment`, `ClientOccurrence`, `ClientContract`, `Proposal`), 8 Models (`Client`, `ClientAddress`, `ClientContact`, `ClientGroup`, `ClientSegment`, `ClientOccurrence`, `ClientProposal`, `ClientProposalItem`), 8 Requests, 8 Services, `Routes/api.php` |
| `Settings` | **6** | `ServiceController`, `ServiceService`, `StoreServiceRequest`, Models `Service` e `Role`, `Routes/api.php` |
| `Company` (parcial) | **2** | `CompanySettingsController`, `UpdateCompanySettingsRequest` |
| `Demands` (nunca versionado) | **6** | `CommercialDemandController`, `CommercialDemand`, `Store/UpdateCommercialDemandRequest`, `CommercialDemandService`, `Routes/api.php` |

Confirmado pelo CodeGraph: `App\Modules\Clients\Controllers\ClientController` **não existe mais no índice**.

### 3.2 Models globais removidos

| Arquivo | Domínio |
|---|---|
| `backend/app/Models/Contract.php` | Contratos |
| `backend/app/Models/ContractService.php` | Contratos |

Coberto por `test_legacy_contract_artifacts_are_absent_from_the_repository` (ausência de arquivo **e** de classe no autoload).

### 3.3 Seeders removidos (14 de 20)

`AvailableServicesSeeder`, `ClientSegmentSeeder`, `CompanySeeder`, `GroupModulePermissionFixSeeder`, `GroupModulePermissionSeeder`, `GroupSeeder`, `MasterCompanySeeder`, `ModuleFixSeeder`, `ModuleFunctionalitySeeder`, `ModuleSeeder`, `RoleSeeder`, `ServiceSeeder`, `UserCompanyAccessSeeder`, `UserSeeder`.

**Seeders preservados (6):** `CoreAvailableServicesSeeder`, `CoreModuleSeeder`, `CoreProvisionSeeder`, `DatabaseSeeder` (no-op), `GroupTemplateSeeder`, `PlanSeeder`.

### 3.4 Testes removidos

| Arquivo | Motivo |
|---|---|
| `backend/tests/Feature/CompanyServiceControllerTest.php` | Testava CRUD do catálogo funcional (`services`) |
| `backend/tests/Feature/CompanySettingsTest.php` | Testava settings do domínio `Settings` |
| `backend/tests/tests/audit_log_smoke.php`, `auth_password_migration_smoke.php` | Diretório `tests/tests/` órfão (caminho inválido, fora do autoload do PHPUnit) |

### 3.5 Rotas — de domínio de negócio para 64 rotas estruturais

Arquivos de rota removidos: `Clients/Routes/api.php` e `Settings/Routes/api.php`. Os endpoints legados (`/api/v1/clients*`, `/api/v1/client-contracts*`, `/api/v1/client-proposals*`, `/api/v1/services*`, `/api/v1/commercial/demands*`, `/api/v1/operational/implantations*`, `/api/v1/analytics*`) **não estão registrados** e, portanto, respondem **`404`** — não `401`/`403` (provado em `test_legacy_contract_endpoints_do_not_exist`).

Inventário atual (`php artisan route:list --json` → **64 rotas**):

| Grupo | Rotas | Natureza |
|---|---|---|
| `api/v1/cpanel` | 25 | Empresas, configurações globais, group templates, catálogo de serviços contratáveis |
| `api/v1/company` | 11 | Perfil da empresa, CNPJ, documentos e entitlements (`/services`) — `company.admin` |
| `api/v1/groups` | 9 | Grupos e matriz de permissões |
| `api/v1/users` | 6 | Usuários (CRUD, reset de senha, credenciais temporárias) |
| `api/v1/auth` | 5 | Login, logout, refresh, sessão |
| `api/v1/modules` | 1 | Catálogo de módulos |
| `api/v1/diagnostic` | 1 | Diagnóstico de infraestrutura |
| `api/v1/health` | 1 | Health check |
| `api/v1/me` | 1 | Sessão corrente |
| `/`, `up`, `sanctum/csrf-cookie`, `storage/{path}` | 4 | Infraestrutura Laravel |

**Nenhuma rota com domínio de negócio** (grep por `clients|client-contracts|proposals|commercial|contracts|financeiro|analytics|implantations` em `route:list` → 0 ocorrências).

### 3.6 Referências estruturais que **permanecem de propósito**

| Item | Motivo |
|---|---|
| `GET/PUT /api/v1/company/services` (`CompanyServiceController`) | Administração do **entitlement** de tenant (`available_services`), não catálogo funcional. Catálogo está **vazio** (0 linhas) |
| `company_module_settings` | Estrutura de contratação de módulos futuros |
| `audit_log` (3 registros) | Trilha de auditoria do núcleo; sem dados de negócio |
| `roles` (tabela) | **Removida** — o motor de permissões atual usa `groups`/`group_module_permissions` |


---

## 4. Frontend — inventário das remoções

Total de arquivos de frontend removidos do repositório: **37** (11 em `app/`, 13 em `components/`, 12 em `services/`, 1 em `hooks/`). Além desses, árvores herdadas nunca versionadas (demandas, propostas, operacional) também foram eliminadas (§4.1).

### 4.1 Telas removidas (`frontend/app/(main)`)

| Área | Arquivos | Domínio |
|---|---|---|
| `analytics/` | `page.tsx` | Analytics |
| `comercial/clientes/` | `page.tsx`, `[clientId]/page.tsx`, `ClientesKanban.module.css`, `[clientId]/ClientDetailPage.module.css` | Clientes |
| `comercial/contratos/` | `page.tsx` | Contratos |
| `comercial/oportunidades/` | `page.tsx` | Propostas/oportunidades |
| `financeiro/contas/`, `contas-a-pagar/`, `contas-bancarias/`, `plano-contas/` | 4 × `page.tsx` | Financeiro |

**Telas herdadas nunca versionadas, também eliminadas:** `comercial/demandas/`, `comercial/propostas/` e `operacional/` (implantação Facilities — WIP da M4.1). Como nunca foram commitadas, não aparecem como `D` no Git, mas as árvores não existem mais em disco (asserção em `test_frontend_business_domain_trees_and_services_are_absent`).

### 4.2 Componentes removidos (13)

| Diretório | Arquivos |
|---|---|
| `components/clients/` | `ClientForm.tsx`, `ContactForm.tsx`, `CepLookupField.tsx`, `CnpjLookupField.tsx` |
| `components/proposals/` | `ServiceAddForm.tsx`, `ServiceCard.tsx`, `ServiceCardBuilder.tsx`, `ServiceCardBuilder.module.css`, `ServiceSummaryBar.tsx`, `types.ts`, `utils.ts` |
| `components/shared/` | `StatusBadge.tsx` (órfão após remoção de clientes/contratos — removido nesta execução) |
| `components/test/` | `DynamicMenuTest.tsx` (componente de teste de menu com domínio de negócio) |

Diretórios `components/clients/`, `components/proposals/` e `components/test/` **deixaram de existir**; `components/shared/` mantém apenas `AuditFooter`, `Breadcrumb`, `ForbiddenAccess` e `Navbar`.

### 4.3 Services e hooks removidos

**Services (12 de 28):** `clientService.ts`, `clientAddressService.ts`, `clientContactService.ts`, `clientOccurrenceService.ts`, `clientSegmentService.ts`, `clientContractService.ts`, `commercialService.ts`, `proposalService.ts`, `financialService.ts`, `serviceCatalogService.ts`, `cnpjService.ts`, `companySettingsService.ts`.

**Hooks (1 de 4):** `useComercial.ts`.

**Preservados — 16 services:** `api.ts`, `auditLogService.ts`, `authService.ts`, `cepService.ts`, `cnpj.service.ts`, `cnpjLookupService.ts`, `companyDocumentService.ts`, `companyProfileService.ts`, `companyService.ts`, `cpanelCompanyService.ts`, `groupService.ts`, `groupTemplateService.ts`, `menuService.ts`, `moduleService.ts`, `settingsPermissionService.ts`, `userService.ts`.

**Preservados — 3 hooks:** `useAuth.ts`, `useCompany.ts`, `useLayout.ts`.

### 4.4 Navegação e mapa final de telas

Sidebar/layout passaram a expor **apenas** rotas estruturais (`Sidebar.tsx` reescrito) e o menu continua **data-driven** (`MenuService` monta a árvore a partir de `modules` + `group_module_permissions` + `available_services`, sem slugs funcionais). Build de produção (`npm run build`) gerou **24 rotas** (23 páginas + `_not-found`), todas estruturais:

| Área | Rotas |
|---|---|
| Autenticação | `/login`, `/esqueci-senha`, `/change-password` |
| Início | `/`, `/dashboard` |
| Empresa | `/configuracoes`, `/configuracoes/empresa`, `/configuracoes/cnpj/novo`, `/configuracoes/cnpj/[id]` |
| Cpanel | `/cpanel`, `/cpanel/companies`, `/cpanel/empresas`, `/cpanel/empresas/novo`, `/cpanel/empresas/[id]`, `/cpanel/settings`, `/cpanel/settings/profiles`, `/cpanel/settings/profiles/[id]` |
| Administração | `/adm/controle`, `/adm/controle/modulos` |
| Acessos | `/usuarios`, `/usuarios/[id]`, `/perfis`, `/perfis/[id]` |

`/dashboard` é uma página nova (nunca versionada) de boas-vindas/estado do núcleo, sem KPIs de clientes, contratos, demandas ou financeiro.

### 4.5 Branding

`frontend/package.json`: `"name": "crm-frontend"` → `"name": "gpros-grafica-frontend"` (e os 2 campos equivalentes em `package-lock.json`). Nenhum outro metadado de produto herdado permanece no `package.json`; a aplicação já se identificava como GPROS Gráfica na UI.

---

## 5. Banco de dados

### 5.1 Schema de desenvolvimento (`gpros_grafica_dev`)

Migration aplicada: `2026_10_16_100000_sanitize_graphics_business_domains` (`migrate:status` = **61 Ran**, 0 pendentes).

**11 tabelas removidas** (linhas existentes no momento do saneamento, conforme `manifest.json`):

| Tabela | Linhas | Tabela | Linhas |
|---|---:|---|---:|
| `clients` | 1 | `client_proposals` | 0 |
| `client_addresses` | 0 | `client_proposal_items` | 0 |
| `client_contacts` | 0 | `client_occurrences` | 1 |
| `client_segments` | 11 | `commercial_demands` | 2 |
| `client_groups` | 0 | `services` | 0 |
| `roles` | 0 | **Total** | **15** |

**21 tabelas preservadas:**

| Grupo | Tabelas |
|---|---|
| Identidade e tenancy | `users`, `companies`, `user_company_access` |
| Permissões | `groups`, `group_templates`, `group_module_permissions`, `group_template_permissions`, `modules` |
| Entitlement / catálogo | `available_services`, `company_module_settings`, `plans` |
| Documentos | `company_documents` |
| Auditoria | `audit_log` |
| Infraestrutura | `migrations`, `sessions`, `personal_access_tokens`, `password_reset_tokens`, `jobs`, `failed_jobs`, `cache`, `cache_locks` |

**Estado dos dados (dev):**

| Tabela | Linhas | Observação |
|---|---:|---|
| `users` | 1 | Usuário master provisionado |
| `companies` | 1 | Empresa master provisionada |
| `modules` | 11 | Exatamente os slugs estruturais (§5.2) |
| `groups` | 1 | Grupo base |
| `group_module_permissions` | 7 | Permissões do grupo base sobre módulos estruturais |
| `group_templates` | 3 | Templates de perfil |
| `group_template_permissions` | 9 | Permissões dos templates |
| `plans` | 2 | Planos comerciais do SaaS |
| `available_services` | **0** | Catálogo funcional vazio por decisão de produto |
| `company_module_settings` | **0** | Nenhum entitlement de negócio |
| `audit_log` | 3 | Apenas eventos do núcleo |
| `company_documents` | 0 | Sem documentos de cliente |

### 5.2 Slugs de módulo: 8 removidos vs. 11 estruturais

**Removidos (8):** `clients`, `clients.cadastro`, `clients.contatos`, `clients.enderecos`, `comercial`, `demands`, `demands.levantamento`, `settings.parametros`.

**Preservados (11):** `adm`, `cpanel`, `dashboard`, `global-settings`, `manage-companies`, `settings`, `settings.cnpjs`, `settings.empresa`, `users`, `users.cadastro`, `users.perfis`.

### 5.3 Snapshot dos dados removidos (PN-2)

`backend/storage/app/legacy-business-domains/` (criado em 19/10/2026 08:29:13 −03:00):

| Arquivo | Tamanho | Conteúdo |
|---|---:|---|
| `manifest.json` | 670 B | Contagem por tabela, slugs de módulos removidos, IDs de serviços removidos (`services_removed: [3]`) |
| `metadata-snapshot.json` | 19.386 B | Snapshot integral: `modules` (8), `group_module_permissions` (7), `group_template_permissions` (11), `available_services` (1), `company_module_settings` (1) e `business_tables` com as linhas de `clients` (1), `client_occurrences` (1), `client_segments` (11) e `commercial_demands` (2) |

**Restauração:** `php artisan migrate:rollback --step=1` executa `down()` → `restoreTables()` (reexecuta as migrations originais do domínio, recriando as 11 tabelas) e `restoreMetadata()` (reinsere módulos, permissões de grupo/template, serviços, entitlements e as linhas de negócio gravadas em `business_tables`). Ou seja, a migration é reversível **em estrutura e em dados**, porém a reversão de dados **depende do arquivo de snapshot** — que vive fora do versionamento (`backend/storage/app/.gitignore` contém `*`). Sem o snapshot, `down()` apenas recria as tabelas vazias.

### 5.4 Banco de testes (`gpros_grafica_tests`)

| Verificação | Resultado |
|---|---|
| Tabelas | **21** |
| Tabelas `contract%` | **0** |
| Módulos / módulos ativos | **11 / 11** |
| Módulos `contract%` | **0** |
| Entitlements órfãos (`company_module_settings` sem serviço) | **0** |
| Permissões órfãs (`group_module_permissions`, `group_template_permissions`) | **0** |
| `checks` fail-closed do ambiente | **EXIT=0** |


---

## 6. Componentes estruturais preservados

### 6.1 Backend — 55 arquivos PHP em 5 módulos (+ `.gitkeep`)

| Módulo | Arquivos | Responsabilidade |
|---|---:|---|
| `Auth` | 13 | Login/logout/refresh, sessão, usuários, reset de senha, `CompanyContext` |
| `Cpanel` | 15 | Empresas, configurações globais, group templates, catálogo de serviços contratáveis |
| `Permissions` | 15 | Módulos, permissões, grupos, `MenuService`, `PermissionService` |
| `Company` | 11 | Perfil da empresa, CNPJ, documentos, entitlements |
| `Diagnostic` | 1 | Diagnóstico de infraestrutura |

**Infra transversal intacta:** 9 middleware aliases (`admin`, `superadmin`, `company.context`, `company.admin`, `password.changed`, `force.https`, `security.headers`, `token.expiration`, `module.permission`), `ForceHttps`/`EnsureTokenNotExpired`/`SecurityHeaders` globais, handlers de exceção JSON (`401`/`403`) e o carregador dinâmico de rotas por módulo em `bootstrap/app.php` (com validação de path — sem ele nenhum `Routes/api.php` é carregado fora de `app/Modules/*`).

**Pipeline de migrations (SPEC M3.2) intacto:** `CoreMigrationServiceProvider` + `CoreMigrationPaths` + 5 comandos (`migrate`, `migrate:status`, `migrate:rollback`, `migrate:reset`, `make:migration`) apontando para `database/migrations-core`. Diretório congelado `database/migrations` (87 arquivos) permanece como está e é **recusado** em runtime.

**Provisionamento intacto:** `gpros:provision-core` → `CoreProvisionSeeder` (idempotente, bloqueado fora de `local`/`development`/`testing`, credenciais em arquivo temporário fora do repositório). `DatabaseSeeder` é no-op e há teste dedicado (`DatabaseSeederNeutralizationTest`).

**Menu dinâmico sem hardcode de negócio:** `Permissions/Services/MenuService` monta a árvore exclusivamente a partir de `modules` + `group_module_permissions` + `available_services`; com o catálogo vazio, nenhum item funcional pode aparecer.

### 6.2 Frontend — ui-kit e componentes estruturais

| Grupo | Componentes preservados |
|---|---|
| `components/ui` (25 arquivos) | `DataGrid` (+ CSS), `Table` (compat), `Tabs`, `Badge`, `Button`, `Card`, `Dialog`, `AlertDialog`, `Select`, `SearchableSelect`, `SearchableMultiSelect`, `SectionHeader`, `StandardPage`, `IconActionButton`, `LoadingOverlay` |
| `components/layout` | `AppLayout`, `Sidebar`, `PageHeader` |
| `components/cpanel` | `CpanelCompanyEditor`, `CompanyForm`, `CompanyDocumentsTab`, `CompanyDocumentModal` |
| `components/forms` | `CepAutoFillInput`, `CnpjLookupField` (lookup de CNPJ é do núcleo, não de clientes) |
| `components/permissions` | `PermissionMatrixEditor` |
| `components/shared` | `AuditFooter`, `Breadcrumb`, `ForbiddenAccess`, `Navbar` |
| `components/feedback` | `EmptyState`, `ErrorState`, `Loading`, `SuccessToast` |
| `components/users` | `TemporaryCredentialsModal` |
| `styles/` | `tokens.css`, `globals.css`, `ui-kit.css` (padrão `cpanel-tabs`/`cpanel-tab`) |

### 6.3 Suíte de testes preservada

| Suíte | Arquivos |
|---|---|
| `tests/Feature` (11) | `AuthModuleTest`, `BusinessDomainLegacyRemovalTest`, `CompanyDocumentTest`, `CompanyProfileTest`, `CoreSaasBootstrapTest`, `CpanelCompanyCreationTest`, `CpanelGroupTemplateTest`, `DatabaseSeederNeutralizationTest`, `PermissionsModuleTest`, `UserResetPasswordTest`, `ExampleTest` |
| `tests/Unit` (3) | `CoreContractStructureTest`, `CoreMigrationPathsTest`, `ExampleTest` |

---

## 7. Verificações executadas

| # | Comando / verificação | Resultado | Evidência |
|---|---|---|---|
| 1 | `infrastructure/tests/run-suites.sh all` | **`steps_failed=0 suite_exit=0`** | `/tmp/san_exec_suites.log` |
| 1a | ↳ unit | **OK — 19 testes / 274 asserções** (EXIT=0) | idem |
| 1b | ↳ feature | **OK — 77 testes / 1.325 asserções** (EXIT=0) | idem |
| 1c | ↳ full (serial) | **OK — 96 testes / 1.599 asserções** (EXIT=0) | idem |
| 1d | ↳ `checks` fail-closed do ambiente | **EXIT=0** | `/private/tmp/gpros-inf-p1/out/checks.log` |
| 1e | ↳ provas de isolamento (MySQL exclusivo, rede `internal`, sem portas publicadas, volume dedicado) | **PASS** | `/tmp/san_exec_suites.log` |
| 2 | `npx tsc --noEmit` (frontend, pós-rename) | **EXIT=0** | execução registrada nesta sessão |
| 3 | `npm run build` (frontend, pós-rename, `.next` limpo) | **EXIT=0** — `gpros-grafica-frontend@0.1.0`, Next 14.2.3, **24/24 páginas** | `/tmp/san_exec_frontend_build_final.log` |
| 4 | `php artisan migrate:status` (dev) | **61 Ran / 0 Pending** | execução registrada nesta sessão |
| 5 | `php artisan route:list --json` (dev) | **64 rotas**, 0 de negócio | execução registrada nesta sessão |
| 6 | Contagens de schema/dados (dev, `artisan tinker`) | 21 tabelas; `modules` 11; `available_services` 0; `company_module_settings` 0; `audit_log` 3 | execução registrada nesta sessão |
| 7 | Varredura de resíduos — backend (`app`, `routes`, `config`, `database/seeders`) | **0 ocorrências** de `clients\|comercial\|financeiro\|analytics\|commercial_demands\|proposal\|implantation`; token `contract` só em `Illuminate\Contracts\*` (nativo) | execução registrada nesta sessão |
| 8 | Varredura de resíduos — frontend (`.ts`/`.tsx`, excl. `node_modules`/`.next`) | **0 ocorrências** de `/comercial`, `/financeiro`, `/analytics`, `/operacional`, `useComercial`, `clientService`, `proposalService`, `financialService` | execução registrada nesta sessão |
| 9 | CodeGraph | índice sincronizado (**212 arquivos / 2.202 nós**), ausência de `ClientController` confirmada | §0 |
| 10 | Estado do Git | **156 entradas**: 98 `D` (91 no index + 7 no worktree), 30 `M`, 28 `??` (incluindo este relatório); **nenhum commit** | §8 |

> Observação de método: as suítes longas (`run-suites.sh`, `next build`) foram executadas em sessões `screen` porque `nohup`/`setsid` não persistiram neste host. Ambas terminaram com `EXIT=0` e logs preservados em `/tmp`.

---

## 8. Estado final — Git, banco e containers

### 8.1 Git

| Item | Estado |
|---|---|
| Branch | `main` |
| `HEAD` | `49f17ee` — `infra(grafica): consolida ambiente Docker definitivo` |
| Remoto | `origin` → `https://github.com/douglasjones/grafica.git` |
| Posição | **`ahead 2`** de `origin/main` (commits de SPECs anteriores, anteriores a esta execução) |
| `git add` / `commit` / `push` | **NÃO EXECUTADOS** |
| `git stash` / `reset` / `restore` / `checkout` | **NÃO EXECUTADOS** |
| Alterações em `database/migrations` (congelado) | **nenhuma** |

**Staging area (index):** 91 remoções preparadas (`git diff --cached --stat` → *91 files changed, 10.567 deletions*), provenientes dos `git rm` das etapas de remoção. **Nada foi commitado** — o index permanece sujo para revisão do QA.

**Working tree (não preparado):**

| Classe | Qtd | Conteúdo |
|---|---:|---|
| Remoções | 7 | `app/Models/Contract.php`, `app/Models/ContractService.php`, `tests/tests/*.php` (2), `components/shared/StatusBadge.tsx`, `hooks/useComercial.ts`, `services/clientContractService.ts` |
| Modificações | 30 | Backend 8 (`bootstrap/app.php`, `CoreMigrationPaths`, rotas/Models/Requests de Company/Cpanel/Plan), seeders 6, `migrations-core/README.md`, testes 6, frontend 9 (`Sidebar`, `CompanyForm`, 4 páginas, `cpanelCompanyService`, `package.json`, `package-lock.json`) — `638 insertions(+), 1.404 deletions(−)` |
| Não rastreados | 28 | Veja abaixo |

**Não rastreados (28):**

| Grupo | Arquivos |
|---|---|
| Middleware do núcleo | `backend/app/Http/Middleware/EnsureCompanyAdmin.php` — **usado por rotas e pelo alias `company.admin`; precisa entrar no commit** |
| Migrations | `2026_10_12_162929_create_commercial_demands_table.php`, `2026_10_14_172439_remove_contracts_legacy_domain.php`, `2026_10_16_100000_sanitize_graphics_business_domains.php` |
| Testes | `BusinessDomainLegacyRemovalTest.php`, `DatabaseSeederNeutralizationTest.php` |
| Frontend | `frontend/app/(main)/dashboard/` (novo dashboard sem KPIs de negócio) |
| Documentação | 20 relatórios em `docs/reports/` + **este relatório** |

### 8.2 Banco de dados

| Ambiente | Estado |
|---|---|
| `gpros_grafica_dev` | 21 tabelas; 61 migrations aplicadas; 0 tabelas de negócio; `available_services` e `company_module_settings` vazios; snapshot em `storage/app/legacy-business-domains/` |
| `gpros_grafica_tests` | MySQL 8.0 exclusivo de testes; 21 tabelas; `checks` fail-closed EXIT=0; suíte 96/96 verde |
| `backend/database/migrations` (congelado) | 87 arquivos, intocados, recusados em runtime por `CoreMigrationPaths` |

### 8.3 Containers observados

| Container | Estado | Observação |
|---|---|---|
| `gpros_grafica_dev_backend` | Up | Sem porta HTTP publicada (apenas `artisan`/CLI) — ver C-2 |
| `gpros_grafica_dev_mysql` | Up (healthy) | Banco de desenvolvimento |
| `gpros_grafica_dev_redis` | Up (healthy) | Cache/filas |
| `gpros_grafica_tests_mysql` | Up (healthy) | Isolado: rede `internal`, sem portas publicadas, volume dedicado |
| `gpros_grafica_backend` | exited | Ambiente legado de saneamento; **não foi tocado** |

### 8.4 Nota sobre o histórico de migrations

`migrations-core` mantém o **histórico completo** (`create_clients_table`, `create_contracts_table`, `create_client_proposals_table`, …) e, ao final da cadeia, `remove_contracts_legacy_domain` + `sanitize_graphics_business_domains`. Em um `migrate:fresh` as tabelas de negócio são criadas e **em seguida removidas**, terminando no alvo saneado (comprovado: 21 tabelas, 11 módulos, suíte verde). O histórico **não foi reescrito** — apagar migrations já aplicadas quebraria a cadeia de ambientes existentes e não faz parte do escopo desta SPEC.


---

## 9. Lacunas, riscos e recomendações

| # | Tipo | Descrição | Recomendação |
|---|---|---|---|
| L-1 | **Operacional (bloqueante para release)** | Toda a sanitização está **apenas no worktree/index**: 91 remoções preparadas, 7 não preparadas, 30 modificações e 28 não rastreados, **sem commit**. Qualquer `git checkout`/`reset` descarta a entrega | QA revisar e o responsável commitar em bloco único (ou commits temáticos: backend, migrations, frontend, docs) **antes** de qualquer outra tarefa |
| L-2 | **Operacional** | `EnsureCompanyAdmin.php` é **não rastreado** e é referenciado em `bootstrap/app.php` + rotas; um commit que o omita quebra o bootstrap | Incluir explicitamente no `git add` (confirmar com `git status --porcelain \| grep EnsureCompanyAdmin`) |
| L-3 | Produto (PN-2) | A migration exclui dados de amostra (`clients` 1, `client_occurrences` 1, `commercial_demands` 2, `client_segments` 11) com snapshot fora do versionamento | Assinatura formal do desvio pelo decisor; preservar `storage/app/legacy-business-domains/` antes de recriar ambientes |
| L-4 | Técnica | O rollback restaura estrutura **e** dados, mas apenas enquanto o snapshot existir: `metadata-snapshot.json` está fora do versionamento (`backend/storage/app/.gitignore` = `*`). Perdido o arquivo, `down()` recria as 11 tabelas vazias e **não** devolve módulos/permissões/serviços/entitlements | Copiar o snapshot para armazenamento durável antes de recriar ambientes; incluir a cópia no runbook de rollback |
| L-5 | Cobertura | `GET/PUT /api/v1/company/services` perdeu o teste dedicado (`CompanyServiceControllerTest`) e o catálogo está vazio; a cobertura atual é indireta (`BusinessDomainLegacyRemovalTest`, `CoreSaasBootstrapTest`) | Ao introduzir o primeiro serviço/módulo greenfield, recriar teste do entitlement |
| L-6 | Ambiente | Backend de desenvolvimento não publica porta HTTP; smoke manual de UI depende de subir o frontend apontando para o backend | Subir o frontend (`npm run dev`/`next start`) com a URL da API e validar login + menu |
| L-7 | Ambiente | `npm run lint` não é gate (sem ESLint versionado); `caniuse-lite` desatualizado (aviso não bloqueante) | Avaliar ESLint + `npm run lint` no CI; opcional `npx update-browserslist-db@latest` |
| L-8 | Histórico | `migrations-core` contém DDL histórico dos domínios removidos (inerte ao final da cadeia) | Manter por rastreabilidade; *squash* apenas em SPEC futura, com plano de baseline por ambiente |

---

## 10. Veredito

**CONCLUÍDA.**

| Critério de aceite | Situação |
|---|---|
| Nenhum módulo/tela/rota/serviço de domínio de negócio no código | ✅ 0 ocorrências nas varreduras de backend e frontend |
| Nenhuma tabela/slug/entitlement de negócio no banco | ✅ 21 tabelas, 11 módulos estruturais, 0 entitlements |
| Migration oficial em `migrations-core`, idempotente e reversível | ✅ `2026_10_16_100000_sanitize_graphics_business_domains` — `down()` recria tabelas e reinsere metadados/dados via snapshot (§5.3) |
| Núcleo SaaS preservado (auth, empresas, usuários, grupos, permissões, cpanel, planos, documentos, auditoria) | ✅ 55 arquivos PHP em 5 módulos + ui-kit completo |
| Suíte completa verde | ✅ 96 testes / 1.599 asserções — `steps_failed=0` |
| Typecheck e build de produção verdes | ✅ `tsc --noEmit` EXIT=0; `next build` EXIT=0 (24/24) |
| Branding do produto normalizado | ✅ `gpros-grafica-frontend` |
| Sem commit/push | ✅ respeitado |

**STOP — aguardando Gerente QA.** Nenhum `commit`, `push` ou alteração de branch foi executado; a entrega está disponível no worktree/index para revisão, conforme L-1/L-2.

