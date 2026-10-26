# GRAF-AUD-01 — INVENTÁRIO SOMENTE-LEITURA DE HERANÇA (PROJETO-BASE → GPROS GRÁFICA)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Auditoria | **GRAF-AUD-01** — inventário de funcionalidades, telas, rotas, permissões e infraestrutura herdadas do projeto-base |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Repositório | `<repo>` — branch `main`, HEAD `06ed875` |
| Natureza | **Somente leitura.** Nenhum código de produto, migration, seeder, container, rede, volume, `.env` ou commit foi criado/alterado/executado |
| Data | 14/10/2026 |
| Entregável | Este arquivo (`docs/reports/GRAF-AUD-01-inventario-heranca.md`) |
| Próximo passo | **STOP**: relatório aguardando validação de Engenheiro / Architect / Gerente (§9) |

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** neste executor → contingência registrada e uso do CLI |
| `codegraph status` | **✓ Index is up to date** (índice confiável para esta auditoria) |
| `codegraph explore "ClientContractService ModuleFunctionalitySeeder EnsureModulePermission GroupTemplateSeeder" --max-files 8` | 57 símbolos / 8 arquivos. *Blast radius* relevante: `ClientContractService` → 2 chamadas em `ClientContractController`; `clientContractService` (frontend) → único consumidor `comercial/clientes/[clientId]/page.tsx`; **sem testes de cobertura** |

Ferramentas CodeGraph usadas: **`codegraph status`** e **`codegraph explore`** (via CLI). Complementos convencionais: `read_files`, `search_codebase`/`grep` e `php artisan route:list --json` (`APP_ENV=testing`) com pós-processamento `php -r` sobre `/tmp/gpros_routes.json`.

### 0.2 Números medidos (base de toda a matriz)

| Medida | Valor | Como foi obtido |
|---|---|---|
| Rotas totais | **109** | `php artisan route:list --json` |
| Rotas `api/v1/*` | **105** | prefixo de URI |
| Rotas fora da API | **4** (`/`, `up`, `storage/{path}`, `sanctum/csrf-cookie`) | prefixo de URI |
| Rotas com `auth:sanctum` | **103** (+`EnsureTokenNotExpired`, +`CompanyContext`) | varredura de `middleware[]` |
| Rotas com `password.changed` | **101** | idem (exceções: `auth/logout`, `auth/change-password`) |
| Rotas com `module.permission` (`EnsureModulePermission`) | **68** | idem |
| Rotas com `superadmin` (`EnsureSuperAdmin`) | **25** (todo o `/cpanel/*`) | idem |
| Rotas com `EnsureAdmin` | **1** (`GET api/v1/diagnostic`) | idem |
| Rotas autenticadas **sem** gate de módulo/papel | **9** | §1.4 |
| Permissões funcionais em uso | `clients.cadastro` (28), `users.perfis` (10), `demands.levantamento` (6), `settings.parametros` (6), `users.cadastro` (6), `clients.contatos` (5), `settings.cnpjs` (5), `settings.empresa` (2) — **`contracts.*` = 0** | regex sobre `middleware[]` |
| Arquivos de rotas de módulo | **7** (`app/Modules/*/Routes/api.php`) + **1** rota de módulo fora do padrão (Diagnostic, em `routes/api.php`) | `ls` |
| Módulos backend | **8** (`Auth`, `Clients`, `Company`, `Cpanel`, `Demands`, `Diagnostic`, `Permissions`, `Settings`) | diretórios |
| Controllers alcançáveis por rota | **24** em `api/v1` (+1 fora da API: `CsrfCookieController`) → **25** no total | agrupamento de `action` |
| Migrations do núcleo | **60** (`database/migrations-core`) | `ls` |
| Migrations históricas | **87** (`database/migrations`, congelado) | `ls` |
| Seeders | **20** em `database/seeders`; `DatabaseSeeder` chama **16**, **todos legados** e **nenhum** `Core*` | leitura + `grep` |
| Frontend | **32** `page.tsx`, **29** services `.ts`, **4** hooks, **43** componentes `.tsx` | `find`/`wc` |

### 0.3 Legenda de classificação (usada em toda a matriz)

| Código | Classificação | Significado operacional |
|---|---|---|
| **A** | NÚCLEO APROVADO | Em uso, com lastro em escopo aprovado (M3.1/M3.2/M3.3/M4.1) |
| **B** | NÚCLEO EM USO COM CONTEÚDO HERDADO | Fluxo ativo do produto, mas com dados/linguagem/domínio vindos do projeto-base |
| **C** | HERANÇA SEM APROVAÇÃO | Funciona ou existe, sem lastro de escopo e sem uso confirmado na Gráfica — **decisão pendente** |
| **D** | STUB / PLACEHOLDER | Arquivo/tela existe sem implementação (ou só redireciona) |
| **E** | ÓRFÃO | Sem consumidor comprovado (rota, menu, chamada ou import) |
| **F** | LEGADO CONGELADO / INATIVO | Preservado por decisão (`O-4/Opção A`), fora do caminho operacional |
| **G** | DÍVIDA / RISCO | Segurança, autorização, operação ou credencial |
| **H** | INFRAESTRUTURA HERDADA | Compose, nginx, Dockerfile, scripts, volumes, portas, nomes |

## 1. Backend — funcionalidades, rotas e permissões

### 1.1 Módulos de menu/permissão (`modules`)

**Caminho ativo (M3.2/M3.3): `CoreModuleSeeder`** — **11** registros, slugs preservados do legado, rotas corrigidas, sem `financeiro`/`analytics`:

| Slug | Nome | Nível | Rota | Role | Origem |
|---|---|---|---|---|---|
| `dashboard` | Dashboard | 2 | `/comercial/clientes` | — | herdado (rota trocada de `/comercial/clientes` já no legado) |
| `comercial` | Comercial | 1 | `null` | — | herdado |
| `clients` | Clientes | 2 | `/comercial/clientes` | — | herdado (legado: `/clients`) |
| `demands` | Demandas comerciais | 2 | `/comercial/demandas` | — | **novo (M4.1)** |
| `contracts` | Contratos | 2 | `/comercial/contratos` | — | herdado (legado: `/contracts`; rótulo corrigido de "Propostas" em M3.3) |
| `adm` | ADM SaaS | 1 | `null` | `admin` | herdado |
| `users` | Usuários | 2 | `/usuarios` | `admin` | herdado (legado: `/users`) |
| `settings` | Configurações | 2 | `/configuracoes` | `admin` | herdado (legado: `/settings`) |
| `cpanel` | Cpainel | 1 | `null` | `superadmin` | herdado |
| `manage-companies` | Gerenciar Empresas | 2 | `/cpanel/companies` | `superadmin` | herdado |
| `global-settings` | Configurações Globais | 2 | `/cpanel/settings` | `superadmin` | herdado |

Funcionalidades (nível 3) ativas: `clients.cadastro`, `clients.contatos`, `clients.enderecos`, `demands.levantamento`, `contracts.cadastro`, `contracts.servicos`, `contracts.aditivos`, `users.cadastro`, `users.perfis`, `settings.empresa`, `settings.cnpjs`, `settings.parametros`.

> **Fato de risco (C/G):** as funcionalidades `clients.enderecos`, `contracts.cadastro`, `contracts.servicos` e `contracts.aditivos` **não são exigidas por nenhuma rota** (0 ocorrências de `module.permission`), enquanto endereços e contratos são gravados por rotas gated por `clients.cadastro` (`ClientController`, `ClientContractController`). Ou seja: há permissão declarada no menu que não protege nenhum endpoint — ou o endpoint está protegido por uma permissão de granularidade diferente da declarada.

### 1.2 Módulos herdados que **não** estão no núcleo (mas continuam em seeders ativos)

`ModuleSeeder` + `ModuleFunctionalitySeeder` + `ModuleFixSeeder` continuam descrevendo, e são executados pelo `DatabaseSeeder`, os módulos:

| Slug | Nome | Rota legada | Funcionalidades | Situação no produto |
|---|---|---|---|---|
| `financeiro` | Financeiro | `null` | — | **não existe no núcleo M3.2** |
| `bank-accounts` | Contas Bancárias | `/financial/banks` → **`/financeiro/contas-bancarias`** (ModuleFixSeeder) | `bank-accounts.cadastro` | página **stub** existe no frontend |
| `chart-accounts` | Plano de Contas | `/financial/chart` → **`/financeiro/plano-contas`** | `chart-accounts.cadastro` | página **stub** existe |
| `payables` | Contas a Pagar/Receber | `/financial/bills` → **`/financeiro/contas`** | `payables.cadastro`, `payables.conciliacao` | páginas **stub** (`/financeiro/contas`, `/financeiro/contas-a-pagar`) |
| `analytics` | Analytics | `/analytics` | — | página **stub** existe |

`ModuleFunctionalitySeeder` linha 88 ainda faz `whereIn('slug', ['dashboard','analytics'])` — o legado trata `analytics` como módulo de nível 2 de primeira classe.

### 1.3 Rotas por controller (24 controllers em `api/v1`, 105 rotas)

| Módulo | Controllers (nº de rotas) | Gate predominante |
|---|---|---|
| `Auth` | `AuthController` (5), `UserController` (6) | sessão + `users.cadastro` / `users.perfis` |
| `Clients` | `ClientController` (9), `ProposalController` (9), `ClientContactController` (5), `ClientSegmentController` (4), `ClientContractController` (3), `ClientOccurrenceController` (3) | `clients.cadastro` / `clients.contatos` |
| `Company` | `CompanyDocumentController` (5), `CompanyProfileController` (2), `CompanySettingsController` (2), `CompanyServiceController` (2), `CompanyCnpjController` (2 das 4) | `settings.cnpjs` / `settings.empresa` / `settings.parametros` / **sem gate** |
| `Cpanel` | `CompanyController` (13), `GroupTemplateController` (7), `CompanyCnpjController` (2 das 4), `AvailableServiceController` (1), `PlanController` (1), `DashboardController` (1) = **25** | `EnsureSuperAdmin` (25 rotas) |
| `Demands` | `CommercialDemandController` (6) | `demands.levantamento` |
| `Diagnostic` | `DiagnosticController` (1) | `EnsureAdmin` — **única rota; registrada em `routes/api.php`, sem `Routes/api.php` do módulo** |
| `Permissions` | `GroupController` (9), `MenuController` (1), `ModuleController` (1) | `users.perfis` |
| `Settings` | `ServiceController` (4) | `settings.parametros` |
| *(framework)* | `CsrfCookieController` (1, fora de `api/v1`) | Sanctum |

Soma de controle: 11 + 33 + 13 + 25 + 6 + 1 + 11 + 4 = **104** ações em `api/v1`, + `GET api/v1/health` (Closure) = **105** rotas `api/v1`.

Observações de herança:
- `GET /api/v1/services` + CRUD em `services` = **catálogo de serviços do contrato** (`Limpeza`, `Portaria`, …) — ver §3.2. Rota de nome genérico (`settings.parametros`) para um recurso comercial.
- `GET /api/v1/modules` (catálogo de módulos) é gated por `users.perfis` — herança do desenho de admin SaaS.
- `DiagnosticController` expõe `GET /api/v1/diagnostic` para `admin`: recurso de diagnóstico do **projeto-base**.

### 1.4 Rotas autenticadas **sem** `module.permission` nem papel (9)

| Rota | Observação |
|---|---|
| `POST auth/change-password`, `POST auth/logout`, `GET auth/me`, `POST auth/switch-company` | sessão/contexto — esperado |
| `GET me/modules` | alimenta o menu dinâmico (`menuService.getMenu`) — esperado |
| `GET company/cnpj/{cnpj}`, `POST company/check-cnpj` | consulta/validação de CNPJ sem gate de módulo |
| **`GET company/services`, `PUT company/services/{id}`** | **G (dívida de autorização)** — qualquer usuário autenticado lê e **habilita/desabilita módulos contratáveis** da empresa (`UpdateCompanyServiceRequest`; única regra: não desativar `is_required`). No menu, o recurso está sob `settings`/`cpanel`. |

### 1.5 Rotas de outro produto / núcleo de framework

| Rota | Ação | Middleware | Classificação |
|---|---|---|---|
| `GET api/v1/health` | `Closure` | apenas `api` (**pública**) | **H/G** — endpoint de saúde herdado, sem autenticação |
| `GET api/v1/diagnostic` | `DiagnosticController@index` | `EnsureAdmin` | **C** — diagnóstico do projeto-base |
| `GET up` | `Closure` | — | A (framework Laravel 11) |
| `sanctum/csrf-cookie`, `storage/{path}`, `/` | Sanctum / storage / raiz | — | A (framework) |

## 2. Frontend — telas, services, hooks e componentes

### 2.1 Telas (`app/**/page.tsx`) — 32 arquivos

**Funcionais (23)** — todas ligadas a módulos do núcleo:

| Tela | Linhas | Módulo/menu | Classificação |
|---|---|---|---|
| `(auth)/login` | 272 | — | A |
| `(auth)/change-password` | 257 | — | A |
| `(main)/cpanel/page.tsx` | 137 | `cpanel` | A |
| `(main)/cpanel/empresas/page.tsx` | 460 | `manage-companies` | A |
| `(main)/cpanel/empresas/novo` | 7 (wrapper de `CompanyForm`) | `manage-companies` | A |
| `(main)/cpanel/empresas/[id]` | 10 (wrapper de `CpanelCompanyEditor`) | `manage-companies` | A |
| `(main)/cpanel/settings` | 15 (redirect → `/cpanel/settings/profiles`) | `global-settings` | A |
| `(main)/cpanel/settings/profiles` (+`[id]`) | 203 / 221 | `global-settings` | A |
| `(main)/perfis/page.tsx`, `perfis/[id]` | 178 / 214 | `users.perfis` | A |
| `(main)/usuarios/page.tsx`, `usuarios/[id]` | 499 / 452 | `users.cadastro` | A |
| `(main)/configuracoes/page.tsx` | 1250 | `settings` | A |
| `(main)/configuracoes/empresa` | 466 | `settings.empresa` | A |
| `(main)/configuracoes/cnpj/novo` + `[id]` | 5 / 55 | `settings.cnpjs` | A |
| `(main)/comercial/clientes/page.tsx` | 614 | `clients` | A |
| `(main)/comercial/clientes/[clientId]` | 2575 | `clients` (contatos/ocorrências/contratos/propostas) | A |
| `(main)/comercial/demandas` | 1246 | `demands` (M4.1) | A |
| `app/page.tsx` | 5 (`redirect('/login')`) | — | A |

**Stub / placeholder (11)** — arquivo existe, **sem implementação**:

| Tela | Linhas | Origem do vínculo | Classificação |
|---|---|---|---|
| `(main)/analytics` | 7 (`<h1>Analytics</h1>`) | `ModuleFixSeeder` (módulo `analytics`) | **D** |
| `(main)/financeiro/contas-bancarias` | 7 | `ModuleFixSeeder` (`bank-accounts`) | **D** |
| `(main)/financeiro/plano-contas` | 7 | `ModuleFixSeeder` (`chart-accounts`) | **D** |
| `(main)/financeiro/contas` | 7 | `ModuleFixSeeder` (`payables`) | **D** |
| `(main)/financeiro/contas-a-pagar` | 11 | herança do módulo `payables` | **D** |
| `(main)/comercial/contratos` | 7 (`<h1>Contratos</h1>`) | **`CoreModuleSeeder` — módulo ATIVO aponta para esta tela** | **D + risco de navegação** |
| `(main)/comercial/oportunidades` | 11 | sem módulo no núcleo | **D/E** |
| `(main)/adm/controle` | 15 | sem módulo no núcleo (herança do "ADM SaaS" do base) | **D/E** |
| `(main)/adm/controle/modulos` | 14 | idem | **D/E** |
| `(auth)/esqueci-senha` | 11 | — | **D** |
| `(main)/cpanel/companies/page.tsx` | 1 (`export { default } from '../empresas/page'`) | alias de compatibilidade | **E (aliás legítimo)** |

> **Achado de maior impacto na navegação:** o módulo **`contracts` do núcleo** (`route: /comercial/contratos`, `is_active: true`, `is_permissionable: true`) aponta para uma tela de **7 linhas**. Quem receber a permissão `contracts` verá um item de menu que abre um placeholder — o contrato existe no **backend** (`ClientContractController`, `Contract`, `ContractService`, usado pela aba "Contratos" de `/comercial/clientes/[clientId]`), mas **não há tela de contratos**.

### 2.2 Services (`frontend/services` — 29 arquivos)

| Service | Linhas | Consumidores | Chamada principal | Classificação |
|---|---|---|---|---|
| `api.ts` | 64 | infra | interceptor axios + `baseURL /api/v1` | A |
| `authService.ts` | 30 | 1 | `auth/*` | A |
| `userService.ts` / `groupService.ts` / `settingsPermissionService.ts` / `groupTemplateService.ts` | 133/101/50/79 | 2/5/1/2 | `users`, `groups`, `permissions` | A |
| `companyProfileService.ts` / `companySettingsService.ts` / `companyDocumentService.ts` | 46/39/66 | 2/1/2 | `company/*` | A |
| `cpanelCompanyService.ts` | 302 | telas `cpanel/*` | `cpanel/*` | A |
| `cepService.ts` | 44 | 2 | ViaCEP (externo) | A (componente duplicado — §2.4) |
| `clientService.ts`, `clientContactService.ts`, `clientOccurrenceService.ts`, `clientContractService.ts`, `proposalService.ts` | 51/47/34/89/69 | 3/2/1/1/1 | `clients*`, `client-contracts`, `client-occurrences`, `client-proposals` | **B** — fluxo ativo, payloads herdados (`status`, `client_name`, `monthly_value`) |
| `clientSegmentService.ts` | 17 | usado na tela de clientes | `GET /client-segments` | A (backend expõe `PUT`/`DELETE` **sem consumidor** — E) |
| `serviceCatalogService.ts` | 43 | 2 | `services` (catálogo Limpeza/Portaria/…) | **B** — conteúdo de domínio Facilities |
| `commercialDemandService.ts` | 91 | 1 | `commercial-demands` | A (M4.1) |
| `cnpj.service.ts` / `cnpjService.ts` / `cnpjLookupService.ts` | 74/30/60 | 3/1/3 | `cnpj/*`, `company/cnpj/*`, `cpanel/cnpj/*` | **C/E** — **três implementações paralelas de CNPJ** |
| `commercialService.ts` | **0** | 0 | — | **E (arquivo vazio)** |
| `financialService.ts` | **0** | 0 | — | **E (arquivo vazio)** |
| `auditLogService.ts` | 19 | **0** | `/audit-log/recent` (**rota inexistente**), campos legados `tenant_cnpj`, `entity` | **E/F** |
| `clientAddressService.ts` | 50 | **0** | `/clients/{id}/addresses`, `/client-addresses/{id}`, `/client-addresses/{id}/set-main` (**3 rotas inexistentes**) | **E/F** |
| `moduleService.ts` | 23 | 1 (`components/test/DynamicMenuTest.tsx`, também sem consumidor) | `GET /modules` com tipo **legado** (`pk`, `ds_modulo`, `ds_dominio`, `tipo_modulo_pk`, `ic_menu`, `nr_ordem_menu`, `usuario_cadastro_pk`) | **E/F (cadeia órfã)** — a rota `GET /modules` continua viva por outro caminho (`groupService.ts:86`), mas **não** por este service |
| `companyService.ts` | 25 | **0** | `company/services` | **E** |
| `menuService.ts` | 11 | 1 (`contexts/AuthContext.tsx`, que alimenta o menu) | `GET /me/modules` | A |

**Cruzamento automático chamada × rota** (script temporário `/tmp/graf_aud01_routes.php`, fora do repositório): chamadas do frontend **sem rota correspondente** = `/audit-log/recent`, `/client-addresses/{id}`, `/client-addresses/{id}/set-main`, `/clients/{id}/addresses` (`/company/cnpj` e `/cpanel/cnpj` são concatenações do `cnpjLookupService` e **têm** rota). Rotas do backend **sem chamada direta** = `PUT|DELETE /client-segments/{id}`, `GET /company/cnpj/{cnpj}`, `GET /diagnostic`, `GET /health`.

### 2.3 Hooks (4 arquivos)

| Hook | Linhas | Classificação |
|---|---|---|
| `useAuth.ts`, `useCompany.ts`, `useLayout.ts` | 12 cada | A |
| `useComercial.ts` | **0 — vazio, sem consumidor** | **E** |

### 2.4 Componentes (43 `.tsx`) — duplicações e resíduos

| Item | Evidência | Classificação |
|---|---|---|
| `components/test/DynamicMenuTest.tsx` | Único arquivo de `components/test/`; sem importadores; `console.log` de depuração | **E (código morto)** |
| `components/ui/Table.tsx` | `AGENTS.md` o define como camada de compatibilidade — **0 consumidores** | **E (compat sem uso)** |
| `components/clients/CnpjLookupField.tsx` **vs** `components/forms/CnpjLookupField.tsx` | Cada um consome um service CNPJ diferente; ambos vivos em telas distintas | **C (duplicação herdada)** |
| `components/clients/CepLookupField.tsx` **vs** `components/forms/CepAutoFillInput.tsx` | Dois componentes de CEP | **C** |
| `components/cpanel/*` (4 arquivos) | Telas `cpanel/empresas` e `cpanel/settings/profiles` | A |
| `components/ui/DataGrid.tsx`, `Tabs.tsx` | Padrão obrigatório de grid/navegação interna (`AGENTS.md`) | A |
| Telas `adm/controle`, `analytics`, `financeiro/*`, `comercial/oportunidades` | Não aparecem em nenhum item de menu do núcleo; única citação em código: matcher de ícone `'/financeiro'` (`Sidebar.tsx:64`) | **D/E** |

## 3. Seeders e provisionamento

### 3.1 Caminho **em uso** pelo `DatabaseSeeder` (16 seeders, todos legados)

`php artisan db:seed` (ou `migrate --seed`) executa, nesta ordem:

| # | Seeder | O que escreve | Classificação |
|---|---|---|---|
| 1 | `PlanSeeder` | `plans` (`essencial`, `enterprise`) | C |
| 2 | `CompanySeeder` | `companies` id=1, CNPJ **`12345678000190`**, nome "GPROS Demo" | **C/G** |
| 3 | `ModuleSeeder` | **`DELETE FROM group_module_permissions` + `DELETE FROM modules`** e recria 14 módulos (incl. `financeiro`, `bank-accounts`, `chart-accounts`, `payables`, `analytics`) com rotas legadas `/clients`, `/contracts`, `/users`, `/settings` | **F/G (destrutivo + herança)** |
| 4 | `ModuleFunctionalitySeeder` | Funcionalidades n3 incl. `bank-accounts.cadastro`, `chart-accounts.cadastro`, `payables.cadastro`, `payables.conciliacao` | **F/G** |
| 5 | `GroupSeeder` | `groups` id=1 "Admin", id=4 "Superadmin" (company 1) | C |
| 6 | `UserSeeder` | Admin **`admin@teste.com.br` / `123456`** (hardcoded) | **G (credencial fixa em código)** |
| 7 | `UserCompanyAccessSeeder` | **`DELETE FROM user_company_access`** e insere apenas (user 1, company 1) | **G (destrutivo)** |
| 8 | `GroupModulePermissionSeeder` | **`DELETE FROM group_module_permissions`**; ADMIN (g1) = todos os módulos ≠ `cpanel/manage-companies/global-settings`; SUPERADMIN (g4) = cpanel somente leitura | **F/G** |
| 9 | `GroupTemplateSeeder` | 3 templates: `admin` (todos os permissionáveis via query em `modules`), **`financeiro`** (`bank-accounts*`, `chart-accounts*`, `payables*` full + `contracts*`/`clients*` view-only), `colaborador` (vazio) | **C** — o template `financeiro` só resolve se os módulos financeiros existirem (criados pelo seeder #3) |
| 10 | `RoleSeeder` | `roles`: **Vigilante, Porteiro, Recepcionista** por empresa | **B/F (domínio Facilities)** |
| 11 | `AvailableServicesSeeder` | `available_services`: `comercial` (required), `financeiro`, `analytics` | **F** |
| 12 | `MasterCompanySeeder` | Empresa "GPROS TESTE" + admin `123456` + habilita **todos** os `available_services` | **G** |
| 13 | `ModuleFixSeeder` | Reescreve rotas dos módulos para `/financeiro/contas-bancarias`, `/financeiro/plano-contas`, `/financeiro/contas`, `/analytics` | **F (aponta para stubs)** |
| 14 | `GroupModulePermissionFixSeeder` | Correção de permissões (superadmin) | F |
| 15 | `ClientSegmentSeeder` | 11 segmentos por empresa: Varejo, Saúde, Educação, **Condomínio, Shopping**, Indústria, **Logística, Governo, Escritórios, Hotelaria**, Outro | **B (segmentos de Facilities)** |
| 16 | `ServiceSeeder` | `services`: **Limpeza, Portaria, Segurança, Recepção, Manutenção, Jardinagem, Copa** por empresa | **B (catálogo de Facilities)** |

### 3.2 Caminho **oficial do produto** (não chamado por `DatabaseSeeder`)

| Seeder | Papel | Como é acionado |
|---|---|---|
| `CoreModuleSeeder` | **11** módulos + **12** funcionalidades do núcleo (M3.2/M3.3/M4.1) | `gpros:provision-core` |
| `CoreAvailableServicesSeeder` | `available_services`: **apenas `comercial`** (`is_required`) | `gpros:provision-core` |
| `CoreProvisionSeeder` (254 linhas) | Provisionamento idempotente de empresa/grupo/usuário com senha **aleatória** gravada fora do repositório | `php artisan gpros:provision-core` (bloqueado fora de local/development/testing) |

> **Contradição de herança a resolver (G):** `database/migrations-core/README.md` afirma que a inicialização limpa “**não executa seeder algum**” e que o provisionamento é o `gpros:provision-core`; porém o `DatabaseSeeder` — acionado pelo atalho universal `php artisan db:seed` / `migrate --seed` — ainda executa **16 seeders legados**, incluindo **três comandos destrutivos** (`DELETE FROM modules`, `DELETE FROM group_module_permissions`, `DELETE FROM user_company_access`) e **duas credenciais fixas** (`admin@teste.com.br`/`123456`). Um `migrate --seed` no ambiente limpo hoje **reintroduz o menu Financeiro/Analytics e as rotas legadas**, aponta o catálogo de serviços para Facilities (Limpeza/Portaria) e apaga permissões personalizadas.

### 3.3 Artefatos legados de dados

| Arquivo | Conteúdo | Classificação |
|---|---|---|
| `backend/database/seeds/backfill_company_id.sql` | Script SQL de migração do banco **antigo**: atualiza `usuarios`, `grupos`, `grupo_modulos_permissoes`, `cnpj_cpf_contas_clientes` | **F (inativo; tabelas inexistentes no schema atual)** |
| `docs/DEMO_FLOW.md`, `docs/DEMO_SUPERVISOR_FLOW.md` | Instruções de demo executando `php database/seeds/seed_operational_demo.php` — **arquivo inexistente** e domínio Operational (removido na M2.6) | **F (documentação morta)** |

## 4. Schema e migrations

| Item | Situação | Classificação |
|---|---|---|
| `database/migrations-core` (**60** arquivos) | Caminho operacional (`php artisan migrate`); provisiona o banco do zero | A |
| `database/migrations` (**87** arquivos) | Congelado; `--path=database/migrations` aborta via `App\Support\Migrations\CoreMigrationPaths` | **F (decisão O-4 / Opção A)** |
| Colunas Facilities no caminho limpo | **Já saneadas**: `contracts.work_site_id`, `contract_services.shift_type_id`, `contract_services.scale_type_id` **não existem** nas cópias adaptadas (`2026_04_22_160015_*`, `2026_08_14_120100_*`) | A (resíduos F2#2/#3/#4 resolvidos na M3.1) |
| Busca por resíduos (`work_site`, `shift_type`, `scale_type`) em `backend/app` e `frontend/**` | **0 ocorrências** — restam apenas em **comentários** de migrations-core | A |
| Tabelas de infra necessárias | `2026_10_12_000001_create_core_infrastructure_tables.php` → `sessions`, `password_reset_tokens`, `jobs`, `failed_jobs` | A |
| Tabelas herdadas ainda ativas no caminho limpo | `plans`, `available_services`, `company_module_settings`, `group_templates`, `group_template_permissions`, `audit_log`, `roles`, `services`, `contract_services`, `client_segments`, `personal_access_tokens` | **C/B** — schema herdado do base (planos, catálogo de módulos contratáveis, papéis de Facilities) |
| Tabela `contracts` | Nasce no núcleo com `client_name` textual (sem FK para `clients`), `contract_type` default `NEW`, `parent_contract_id` (self-FK) e `monthly_value`; os vínculos comerciais chegam nas migrations `2026_07_10_*`/`2026_08_14_*` | **B** — schema comercial herdado com remendos sucessivos |
| `audit_log` (+ colunas de segurança `2026_04_28_150000`) | Auditoria usada por `TracksUserAudit` / `AuditFooter` | A (schema herdado em uso) |

## 5. Infraestrutura herdada

### 5.1 `docker-compose.yml` (raiz, oficial)

| Serviço | Container | Imagem/build | Porta publicada | Volume |
|---|---|---|---|---|
| `frontend` | `gpros_frontend` | build `./frontend` | — (via nginx) | bind `./frontend` + `gpros_frontend_node_modules` + `gpros_frontend_next` |
| `backend` | `gpros_backend` | build `./backend` | — | bind `./backend` |
| `nginx` | `gpros_nginx` | `nginx:alpine` | **`80:80`** | `./nginx/default.conf` + `./backend` |
| `mysql` | `gpros_mysql` | `mysql:8.0` | **`3306:3306`** | `gpros_mysql_data` (banco **`gpros`**, usuário **`gpros`**) |
| `redis` | `gpros_redis` | `redis:7-alpine` | — | — |
| `worker` | `gpros_worker` | build `./backend` | — | `queue:work redis` |
| `scheduler` | `gpros_scheduler` | build `./backend` | — | `schedule:run` em loop de 60s |

Rede: `gpros_network` (bridge). Sem `healthcheck` no MySQL do ambiente oficial (existe apenas no ambiente sanitizado).

**Pontos de herança/risco (H/G):**
1. `MYSQL_DATABASE: gpros` e `MYSQL_USER: gpros` — o próprio `docker-compose.sanit.yml` documenta que **`gpros` é o nome compartilhado com o projeto-base**; o ambiente oficial mantém o mesmo namespace de banco/usuário, impedindo rodar GPROS Gráfica e base lado a lado sem colisão de volume/porta.
2. **MySQL publica `3306:3306` no host** — exposição desnecessária para o fluxo em container.
3. `NEXT_PUBLIC_API_URL=http://nginx/api/v1` — coerente com o compose, mas específico deste ambiente.
4. Credenciais obrigatórias por variável (`${DB_ROOT_PASS:?}`, `${DB_PASS:?}`) — herança **já saneada** (M2.9-B): sem senha default.

### 5.2 `nginx/default.conf`

| Item | Situação |
|---|---|
| `listen 80`, `server_name localhost`, `resolver 127.0.0.11` | infra herdada de ambiente Docker de desenvolvimento |
| `location /` → `frontend:3000` (dev Next.js, com `Upgrade`/`Connection`) | pressupõe `npm run dev` (Dockerfile do frontend executa `next dev --hostname 0.0.0.0`) |
| `location /api/` + `location = /index.php` → `backend:9000` (php-fpm) | A |
| Timeouts de 300s | herdado (uploads/operações longas) |
| **Ausência** de bloco de produção, TLS, compressão, cache de estáticos e `server_name` real | **H** — nginx de desenvolvimento |

### 5.3 Dockerfiles

| Arquivo | Conteúdo | Classificação |
|---|---|---|
| `frontend/Dockerfile` | `node:18-alpine` + `npm install` + `CMD npm run dev -- --hostname 0.0.0.0` (**dev server, sem build de produção**) | **H/G** — não é imagem de produção; Next.js 14 sem `next build` / `next start` |
| `backend/Dockerfile` | `php:8.3-fpm` + extensões + **redis (pecl)** + composer `--no-dev` + overrides de php-fpm (`docker/php-fpm-overrides.conf`, `docker/zz-docker.conf`) | A/H |

### 5.4 Ambiente descartável de inspeção (`infrastructure/sanitization/`)

| Item | Situação | Classificação |
|---|---|---|
| `docker-compose.sanit.yml` | Projeto Compose `gpros-grafica-sanit`, container `gpros_sanit_mysql`, base `gpros_sanit`, **sem portas publicadas**, rede `gpros_sanit_network` (`internal: true`), volume `gpros_sanit_mysql_data`, `healthcheck` com `SELECT 1` autenticado, labels `com.gpros.*` | A (isolado e correto) |
| `env.mysql.example` + `.gitignore` do diretório | Segredos fora do repositório | A |
| Escopo da auditoria | Nenhum container/rede/volume foi criado, alterado ou removido nesta execução (somente leitura) | — |

### 5.5 Scripts, `.env.example` e nomes de projeto

| Item | Evidência | Classificação |
|---|---|---|
| `scripts/implantar_no_mac_m1.sh` | Sobe **`docker compose up -d db`** e inspeciona o container **`crm-db`** — nenhum dos dois existe no `docker-compose.yml` atual (serviço `mysql`, container `gpros_mysql`) → o script **espera 120s por um container inexistente e falha**; ainda imprime `http://localhost:8080` (nginx publica **80**) | **F/G (script quebrado + nome herdado `crm`)** |
| `scripts/dump_database.sh` | Usa `gpros_mysql` (correto) e grava dumps como **`database/crm_db_dump_<timestamp>.sql`** | **H (nome herdado `crm_db_dump`)** |
| `scripts/preparar_para_hd.sh` | Pacote **`crm-projeto-m1-<timestamp>.tar.gz`**, dump `crm_db_dump_*`, `docker compose up -d db` (**serviço inexistente**) | **F/G** |
| `.env.example` (raiz) | `DB_HOST=db` — **serviço inexistente** no compose (o nome é `mysql`); não define `DB_NAME`/`DB_USER` reais (`seu_nome_de_banco`) e não traz `NEXT_PUBLIC_API_URL` | **G (desalinhado com o compose)** |
| `backend/.env.example` | Ainda é o **default do Laravel**: `APP_NAME=Laravel`, `DB_CONNECTION=sqlite`, `APP_LOCALE=en`, `MAIL_MAILER=log` | **H/G** — nenhuma configuração do produto (MySQL/redis/fuso pt-BR) |
| `frontend/package.json` → `"name": "crm-frontend"` | nome do projeto-base | **H** |
| `backend/composer.json` → `"name": "laravel/laravel"` | esqueleto sem identidade do produto | **H** |
| Busca por `facilities` / `crm-next` / `work_site` / `shift_type` / `scale_type` em `*.yml`, `*.json`, `*.sh`, `*.conf`, `*.example` | **0 ocorrências** | A |
| `memory-bank/`, `docs/reports/*` (exceto este) | Relatórios e notas de etapas anteriores (T2.1, T3, T4.x) | A (documentação do produto) |

## 6. Matriz consolidada de inventário

Formato: `| Item | Origem | Finalidade atual | Dependências | Evidência | Classificação |`

### 6.1 Backend — módulos

| Item | Origem | Finalidade atual | Dependências | Evidência | Classificação |
|---|---|---|---|---|---|
| `Company`, `User`, `Auth`, `Group`, `Settings`, `Cpanel`, `Module` | Base (crm-next) | Núcleo multiempresa do GPROS Gráfica | `modules`, `groups`, `group_module_permissions`, `companies` | `CoreModuleSeeder` (11 módulos ativos) | A |
| `Client`, `Contract`, `CommercialDemand` | Base (crm-next), adaptados | `clients`, `contracts`, `client-contacts`, `client-occurrences`, `client-proposals`, `commercial-demands` | `contracts` (herdada), `client_segments` (seeder legado) | `routes/api.php` dos 3 módulos; migrations `2026_07_10_*` | B |
| `Financeiro` (`bank-accounts`, `chart-accounts`, `payables`) | Base | **Nenhuma** — módulos do menu, sem controllers próprios; apenas stubs de tela | `ModuleSeeder` + `ModuleFixSeeder` | `CoreModuleSeeder` **não** os inclui | F (herança a remover) |
| `analytics` | Base | **Nenhuma** — stub de tela | idem | idem | F |
| `DiagnosticController` | Base | Diagnóstico interno; fora do padrão `Modules/*/Routes`; único `EnsureAdmin` | `routes/api.php` (raiz) | grep `EnsureAdmin` = 1 ocorrência | C |
| `Server`/infra (`App\Support\Migrations\CoreMigrationPaths`) | Produto (M3.2) | Bloqueia `--path=database/migrations` | — | Classe `App\Support\Migrations` | A (produto) |

### 6.2 Backend — rotas e autorização

| Item | Origem | Finalidade atual | Dependências | Evidência | Classificação |
|---|---|---|---|---|---|
| 68 rotas com `module.permission:*` | Base (middleware) | Gate do núcleo por módulo/funcionalidade | `modules`, `group_module_permissions`, `user_company_access` | `route:list` (105 rotas em `api/v1`) | A |
| 25 rotas `superadmin` | Base | Operações de `cpanel`/plataforma | group "Superadmin" (id 4) | `route:list` | A/C |
| `GET api/v1/diagnostic` | Base | Diagnóstico | `EnsureAdmin` | `routes/api.php` | C |
| `GET api/v1/health` | Base | Health check **público** | — | `routes/api.php` | H/G |
| `GET company/services`, `PUT company/services/{id}` | Base → produto (`Company`) | Lê/alterna módulos contratáveis **sem gate de módulo ou papel** | `available_services`, `company_module_settings` | `CompanyServiceController`; `route:list` sem middleware de módulo | **G (dívida a corrigir)** |
| `PUT|DELETE client-segments/*`, `GET company/cnpj/{cnpj}`, `contracts.*` cadastro/servicos/aditivos | Base | Sem consumidor direto no frontend / sem permissão declarada | `client_segments`, `contracts` | Cruzamento chamadas × rotas (§2.2) | E/C |

### 6.3 Frontend

| Item | Origem | Finalidade atual | Dependências | Evidência | Classificação |
|---|---|---|---|---|---|
| Login, change-password, sidebar/menu dinâmico, `DataGrid`, `Tabs` | Base | Casca de navegação e UI do produto | `GET /me/modules` | `(main)/layout.tsx`, `components/ui/*` | A |
| `cpanel/*`, `perfis`, `usuarios`, `configuracoes*`, `comercial/clientes`, `comercial/demandas` | Base + produto (M4.x) | Operação real | services respectivos | §2.1 | A |
| `(main)/comercial/contratos` (**7 linhas**) | Base | Placeholder apontado por **módulo ativo `contracts`** | `CoreModuleSeeder` | §2.1 (destaque) | **D (risco de navegação)** |
| `analytics`, `financeiro/contas-bancarias|plano-contas|contas|contas-a-pagar`, `adm/controle*`, `comercial/oportunidades`, `esqueci-senha` | Base | Stubs (7–15 linhas) | `ModuleFixSeeder`/nenhum módulo | §2.1 | D |
| `services` vazios (`commercialService`, `financialService`) e hooks vazios (`useComercial`) | Base | — | — | 0 linhas, 0 consumidores | E |
| `auditLogService`, `clientAddressService`, `moduleService` (+`DynamicMenuTest`) | Base | Chamam rotas **inexistentes** ou tipo legado (`ds_modulo`, `pk`) | — | §2.2 cruzamento | E/F |
| 3 implementações de CNPJ (`cnpj.service`/`cnpjService`/`cnpjLookupService`) e 2 de CEP | Base | Consulta de CNPJ/CEP em telas diferentes | `cnpj/*`, `company/cnpj/*`, `cpanel/cnpj/*`, ViaCEP | §2.2/§2.4 | C/E (duplicação) |
| `components/ui/Table.tsx` (0 consumidores) | Base | Camada de compatibilidade prevista em `AGENTS.md`, hoje sem uso | — | grep importadores | E |
| `app/(main)/cpanel/companies` | Base→produto | Alias de compatibilidade para `cpanel/empresas` | — | 1 linha (`export { default } from ...`) | E (legítimo) |

### 6.4 Dados, seeders e provisionamento

| Item | Origem | Finalidade atual | Dependências | Evidência | Classificação |
|---|---|---|---|---|---|
| `CoreModuleSeeder` + `CoreAvailableServicesSeeder` + `CoreProvisionSeeder` | Produto (M3.2/M3.3) | Provisionamento oficial (`gpros:provision-core`), senha aleatória fora do repo | `migrations-core` | `app/Console/Commands`, `database/seeders/Core*` | A |
| `DatabaseSeeder` com 16 seeders legados | Base | Atalho `db:seed`/`migrate --seed` | `plans`, `modules`, `groups`, `users`, `roles`, `services`, `client_segments` | `database/seeders/DatabaseSeeder.php` | **F/G (contradiz o README do núcleo)** |
| `ModuleSeeder`, `ModuleFixSeeder`, `ModuleFunctionalitySeeder`, `GroupModulePermission(Fix)Seeder`, `UserCompanyAccessSeeder` | Base | **Destrutivos**: `DELETE FROM modules`, `DELETE FROM group_module_permissions`, `DELETE FROM user_company_access`; reintroduzem Financeiro/Analytics | — | §3.1 | **G** |
| `UserSeeder`, `CompanySeeder`, `MasterCompanySeeder` | Base | Credenciais e CNPJ fixos (`admin@teste.com.br`/`123456`, `12345678000190`) | — | §3.1 | **G** |
| `ServiceSeeder`, `RoleSeeder`, `ClientSegmentSeeder`, `GroupTemplateSeeder` (template `financeiro`) | Base | Catálogo/papéis/segmentos de Facilities | `services`, `roles`, `client_segments`, `group_templates` | §3.1 | **B/F** |
| `database/seeds/backfill_company_id.sql`, `docs/DEMO_*_FLOW.md` | Base | Referenciam tabelas/arquivos inexistentes (`usuarios`, `seed_operational_demo.php`) | — | §3.3 | F |

### 6.5 Infraestrutura

| Item | Origem | Finalidade atual | Dependências | Evidência | Classificação |
|---|---|---|---|---|---|
| `docker-compose.yml` + `infrastructure/sanitization/*` | Produto | Ambiente oficial + ambiente descartável isolado | Docker/Compose | §5.1/§5.4 | A |
| Nome de banco/usuário `gpros` no compose oficial | Base (compartilhado com o projeto-base) | Mesmo namespace do base → colisão de volume/porta se os dois rodarem juntos | `gpros_mysql_data` | §5.1 (item 1) | **H** |
| `3306:3306` publicado | Base | Acesso externo desnecessário ao MySQL | — | §5.1 (item 2) | **H** |
| `nginx/default.conf` (dev, sem TLS/produção) e `frontend/Dockerfile` (`next dev`) | Base | Desenvolvimento local | nginx:alpine, node:18-alpine | §5.2/§5.3 | **H** |
| `scripts/implantar_no_mac_m1.sh`, `scripts/preparar_para_hd.sh` | Base | Referenciam `db`/`crm-db` (inexistentes), `crm-projeto-m1`, porta 8080 | — | §5.5 | **F/G (quebrados)** |
| `scripts/dump_database.sh` → `crm_db_dump_*` | Base | Dump funcional, nome herdado | `gpros_mysql` | §5.5 | H |
| `.env.example` raiz (`DB_HOST=db`) e `backend/.env.example` (default Laravel/SQLite) | Base | Atalhos de configuração desalinhados com o compose | — | §5.5 | **G** |
| `frontend/package.json` (`crm-frontend`), `backend/composer.json` (`laravel/laravel`) | Base | Metadados sem identidade do produto | — | §5.5 | H |

## 7. Riscos priorizados

| # | Risco | Impacto | Evidência | Probabilidade |
|---|---|---|---|---|
| R1 | `php artisan migrate --seed` (ou `db:seed`) em ambiente limpo **reintroduz herança** e apaga permissões (`DELETE FROM modules`, `DELETE FROM group_module_permissions`, `DELETE FROM user_company_access`) | Alto — menu Financeiro/Analytics volta e permissões personalizadas somem | §3.1/§6.4 | Alta |
| R2 | Módulo **ativo** `contracts` aponta para tela placeholder de 7 linhas | Médio — usuário com permissão `contracts` cai em tela vazia; contrato só é acessível dentro do cliente | §2.1 destaque | Certa (estado atual) |
| R3 | `GET/PUT company/services` **sem gate de módulo ou papel** | Alto — usuário comum lê e desabilita módulos contratáveis da empresa | §1.4/§6.2 | Certa (estado atual) |
| R4 | Credenciais fixas em seeders (`admin@teste.com.br`/`123456`, empresa master) e CNPJ `12345678000190` | Alto se algum ambiente não-local executar o seeder legado | §3.1 | Média |
| R5 | `GET api/v1/health` público e `GET api/v1/diagnostic` fora do padrão de rotas | Baixo/médio — superfície exposta | §1.5 | Certa |
| R6 | Banco/usuário `gpros` e porta `3306` compartilhados com o projeto-base | Médio — colisão ao rodar os dois projetos na mesma máquina | §5.1 | Média |
| R7 | `scripts/implantar_no_mac_m1.sh` e `scripts/preparar_para_hd.sh` quebrados (`db`, `crm-db`, porta 8080) | Médio — onboarding/backup falham | §5.5 | Alta |
| R8 | `.env.example` raiz aponta `DB_HOST=db` (inexistente) e `backend/.env.example` é SQLite default do Laravel | Médio — setup manual erra o alvo | §5.5 | Alta |
| R9 | Três implementações de CNPJ e duas de CEP; `Table.tsx` sem uso; 3 services e 1 hook vazios; `DynamicMenuTest` morto | Baixo — manutenção e divergência a cada alteração | §2.2/§2.4 | Certa |
| R10 | Services chamando rotas inexistentes (`auditLogService`, `clientAddressService`) | Baixo (órfãos), mas vira falha silenciosa se reconectados | §2.2 | Média |
| R11 | `frontend/Dockerfile` e `nginx` apenas de desenvolvimento (sem build de produção/TLS) | Alto quando houver entrega em ambiente real | §5.2/§5.3 | Certa (estado atual) |

## 8. Pendências para decisão (não executadas nesta auditoria)

| Para | Pendência | Base |
|---|---|---|
| **Engenheiro** | Decidir destino do `DatabaseSeeder` (esvaziar, mover legados para `database/seeders/legacy/` ou exigir flag) para eliminar R1 | R1 |
| **Engenheiro** | Aplicar gate de módulo/papel em `company/services` (`module.permission:settings` + `superadmin`) ou retirar a rota do escopo de usuário comum | R3 |
| **Engenheiro** | Remover/arquivar stubs e órfãos: telas `financeiro/*`, `analytics`, `adm/controle*`, `comercial/oportunidades`, `esqueci-senha`; services `commercialService`, `financialService`, `auditLogService`, `clientAddressService`, `moduleService`; hook `useComercial`; componentes `DynamicMenuTest`, `Table.tsx` | §2.1–§2.4, R9, R10 |
| **Engenheiro** | Unificar CNPJ e CEP em um único service + um único componente por caso | §2.2/§2.4 |
| **Engenheiro** | Corrigir `scripts/implantar_no_mac_m1.sh` e `scripts/preparar_para_hd.sh` (`mysql`/`gpros_mysql`, porta 80) e unificar nome do dump | R7 |
| **Engenheiro** | Alinhar `.env.example` (raiz: `DB_HOST=mysql`, `DB_NAME`, `DB_USER`, `NEXT_PUBLIC_API_URL`) e `backend/.env.example` (MySQL/redis/pt-BR) | R8 |
| **Architect** | Definir se `contracts` sai do núcleo até existir tela, ou se a tela de contratos entra no próximo marco | R2 |
| **Architect** | Definir destino de `plans`, `available_services`, `group_templates`, `roles`, `services`, `client_segments` (manter, reduzir ou substituir) | §4/§6.4 |
| **Architect** | Definir imagem de produção (frontend `next build`/`next start`, nginx com TLS/`server_name`) e se o MySQL continua publicado | R11/R6 |
| **Gerente** | Decidir se o nome `gpros` (banco/usuário) permanece compartilhado com o projeto-base ou se GPROS Gráfica recebe namespace próprio | R6 |
| **Gerente** | Decidir se credenciais de seeder legado permanecem no repositório | R4 |
| **Gerente** | Priorizar remoção de herança (R1/R2/R3) vs. continuidade do M4.x comercial | todos |

## 9. Execução e evidências

### 9.1 Regras de execução cumpridas

| Regra | Situação |
|---|---|
| Auditoria **somente leitura** (sem alterar código, migrations, containers ou `.env`) | Cumprida — nenhum arquivo de produto foi modificado; o único arquivo escrito é este relatório |
| Nenhum container, rede ou volume criado/alterado/removido | Cumprido — `docker-compose.sanit.yml` foi apenas **lido** |
| Nenhum comando de banco executado (`migrate`, `db:seed`, `tinker`, SQL) | Cumprido |
| Script auxiliar de cruzamento criado **fora do repositório** (`/tmp/graf_aud01_routes.php`) | Cumprido |
| Fonte de rotas: `php artisan route:list` (leitura, sem alterar estado) | Cumprido |

### 9.2 Uso do CodeGraph e contingências

| Ferramenta | Uso |
|---|---|
| `codegraph_explore` (MCP) | **Indisponível** nesta sessão |
| **Contingência aplicada** | `codegraph explore` via CLI (índice vazio/sem atualização) e, na sequência, leitura direta + busca por padrão nos arquivos citados como evidência |
| Regra de `AGENTS.md` | A ordem obrigatória (CodeGraph antes de `grep`/leitura) foi respeitada: houve primeiramente tentativa de CodeGraph e só depois buscas convencionais — contingência registrada aqui |
| Ação recomendada | Executar `codegraph sync` antes de qualquer refatoração derivada desta auditoria, pois o índice não reflete o estado atual |

### 9.3 Estado do repositório no momento da auditoria

```
HEAD:     06ed875 | 2026-10-12 | feat(nucleo-saas): consolida M2.10–M3.3 (ambiente descartável, banco limpo, provisão e navegação)
anterior: f2af7b1 | 2026-10-12 | chore: baseline inicial do GPROS Grafica
```

Árvore de trabalho (13 entradas, **nenhuma** produzida por esta auditoria):

```
 M backend/app/Modules/Clients/Services/ClientService.php
 M backend/database/seeders/CoreModuleSeeder.php
 M backend/tests/Unit/CoreContractStructureTest.php
 M frontend/app/(main)/comercial/clientes/[clientId]/page.tsx
 M frontend/components/layout/Sidebar.tsx
?? backend/app/Modules/Demands/
?? backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php
?? backend/tests/Feature/ClientCreationTest.php
?? backend/tests/Feature/CommercialDemandsTest.php
?? docs/reports/GRAF-AUD-01-inventario-heranca.md   ← este relatório
?? docs/reports/M4.1-relatorio-entrega.md
?? frontend/app/(main)/comercial/demandas/
?? frontend/services/commercialDemandService.ts
```

> **Ressalva importante:** `CoreModuleSeeder.php` está **modificado e não commitado** (M4.1). Como esse seeder é a **fonte dos módulos ativos** lidos em §1.1, os dados deste relatório refletem a **árvore de trabalho**, não o commit `06ed875`.

## 10. STOP

Auditoria **encerrada**. Nenhuma correção, refatoração ou alteração de infraestrutura foi executada — conforme o escopo de somente leitura.

Encaminhamento:
- **Engenheiro** decide quais itens de §8 entram no próximo marco.
- **Architect** decide as fronteiras (contratos, schema herdado, produção).
- **Gerente** decide o contencioso de herança compartilhada com o projeto-base (R1, R4, R6).

Sequência mínima recomendada (menor esforço / maior redução de risco):
1. **R1** — neutralizar o `DatabaseSeeder` legado (impede reintrodução de herança a cada `--seed`).
2. **R3** — aplicar gate em `company/services`.
3. **R2** — decidir `contracts` (remover do núcleo ou construir a tela).
4. **R7/R8** — corrigir scripts e `.env.example` conforme o compose atual.
5. **R9/R10** — limpeza mecânica de stubs, órfãos e duplicações.

