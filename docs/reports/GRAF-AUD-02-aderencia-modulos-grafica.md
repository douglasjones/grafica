# GRAF-AUD-02 — AUDITORIA DE ADERÊNCIA DE MÓDULOS E COMPONENTES (GPROS GRÁFICA)

## 0. Controle do documento

| Campo | Valor |
|---|---|
| Auditoria | **GRAF-AUD-02** — aderência de cada módulo/componente do repositório ao escopo aprovado do GPROS Gráfica |
| Produto | **GPROS Gráfica** — backend Laravel 11 (API `api/v1`) + frontend Next.js 14 |
| Repositório | `<repo>` — branch `main`, HEAD `06ed875` (`feat(nucleo-saas): consolida M2.10–M3.3`) |
| Natureza | **Somente leitura.** Nenhum código, migration, seeder, container, `.env` ou commit foi criado/alterado/executado |
| Data | 14/10/2026 |
| Objetivo | Classificar **todo** módulo, rota, tela, componente, service e artefato de dados em uma de 5 classes: **A** núcleo SaaS, **B** legado herdado operante, **C** específico GPROS Gráfica, **D** resíduo, **E** não comprovado |
| Fontes primárias | `php artisan route:list --json` (106 rotas), `app/Modules/**`, `database/migrations-core` (60), `database/migrations` (87, congelado), `database/seeders` (20), `tests/**` (17 classes reais + 2 `ExampleTest` + 2 smokes), `frontend/**` (31 páginas, 28 services, 4 hooks, 43 componentes, 17 módulos CSS), `docs/**` aprovados |
| Entregável | Este arquivo (`docs/reports/GRAF-AUD-02-aderencia-modulos-grafica.md`) |
| **Revisão** | **R1 — 15/10/2026** — correção da classificação arquitetural (SPEC **GRAF-AUD-02-R1**, correção documental autorizada). A §9 **substitui**, para efeito de decisão de escopo, a taxonomia A–E da §0.2 pela taxonomia **S/F/N/M/X** da §0.3 |
| **Decisão do Gerente (R1)** | **Nenhum módulo funcional herdado será reaproveitado no GPROS Gráfica.** Somente a base estrutural do SaaS pode ser preservada; os módulos de negócio devem ser refeitos conforme as SPECs aprovadas da Gráfica. Código funcionando, testes aprovados, migrations existentes e relatórios anteriores **não** comprovam autorização para reaproveitamento funcional |
| Natureza da revisão R1 | **Somente leitura de código.** A R1 editou **exclusivamente este relatório** — nenhum arquivo de aplicação, migration, seeder, `.env`, container ou banco; nenhum `migrate`/`db:seed`; nenhum `commit`/`push`/`deploy`. A R2-D-R1 permanece **CANCELADA** |
| Próximo passo | **STOP (R1)** — relatório corrigido entregue à Engenharia; **nenhuma implementação está autorizada** (§9.10) |

### 0.1 CodeGraph (obrigatório — `AGENTS.md`)

| Item | Resultado |
|---|---|
| `mcp__codegraph.codegraph_explore` (MCP) | **INDISPONÍVEL** neste executor → contingência aplicada: CLI `codegraph` pelo terminal (registrada conforme a regra do `AGENTS.md`) |
| `codegraph status` | **✓ Index is up to date** — 294 arquivos, 3.321 nós, 6.040 arestas, `node:sqlite`/WAL |
| Ressalva de cobertura do índice | O índice cobre **294** arquivos, enquanto o repositório tem **582 arquivos rastreados** (excluindo `node_modules` e `backend/vendor`) → os artefatos mais recentes (ex.: `app/Modules/Demands/**`, 4 relatórios novos, migration `remove_contracts_legacy_domain`) **não estão no índice**. Toda conclusão sobre eles foi confirmada por leitura direta |
| `codegraph explore "EnsureModulePermission CoreModuleSeeder CommercialDemandService CompanySettingsController DataGrid cpanel-tabs" --max-files 8` | **52 símbolos / 7 arquivos**. Achados usados nesta auditoria: `Table → DataGrid` (*dynamic: renders `<DataGrid>`*), `DataGrid → Select`/`Button`; `CompanySettingsController` com **1 único caller** (`Company/Routes/api.php`) e **sem testes de cobertura**; `CpanelCompanyItem` com 3 callers em `cpanel/empresas/page.tsx` e `cpanelCompanyService.ts` |
| Ação recomendada antes de qualquer refatoração derivada | `codegraph sync` (índice não reflete a árvore de trabalho atual, que tem 39 entradas não commitadas) |

Ferramentas CodeGraph usadas: **`codegraph status`** e **`codegraph explore`** (via CLI). Complementos convencionais: `read_files`, `search_codebase`, `grep`/`find` e pós-processamento de `route:list --json` com scripts auxiliares gravados **fora do repositório** (`/tmp/graf_aud02_*.py`, `/tmp/graf_aud02_orphans.sh`).

### 0.2 Classes de classificação (A–E) e mapeamento com a GRAF-AUD-01 (A–H)

| Classe | Nome | Critério objetivo de atribuição | Equivalência AUD-01 |
|---|---|---|---|
| **A** | **NÚCLEO SaaS** | Em uso comprovado (rota + gate + tela/consumidor) **e** com lastro em escopo aprovado (M3.1/M3.2/M3.3/M4.1) | A (+ parte de G) |
| **B** | **LEGADO HERDADO OPERANTE** | Fluxo ativo do produto, mas com domínio, linguagem, dados ou parâmetros vindos do projeto-base (Facilities) | B (+ H quando só infraestrutura) |
| **C** | **ESPECÍFICO GPROS GRÁFICA** | Funcionalidade nova do produto Gráfica, com lastro aprovado e implementação verificável | *(nova — AUD-01 não separava)* |
| **D** | **RESÍDUO** | Artefato sem função no produto: stub, arquivo vazio, re-export, tela morta, cliente de API apontando para rota inexistente, rótulo/coluna órfã | D + parte de E/R9/R10 da AUD-01 |
| **E** | **NÃO COMPROVADO** | Existe (arquivo/rota/registro), **sem** uso comprovado **e** **sem** lastro documental suficiente para classificá-lo como A/B/C — decisão pendente | C + parte de E |

Regra de prova usada (vale para todas as tabelas): um item só é **A**/**C** se houver **(1)** artefato de autorização (gate/rota), **(2)** consumidor real (tela/import/rota) e **(3)** lastro em documento aprovado. Faltando (2) → **D**; faltando (3) com uso real → **B**; faltando ambos → **E**.

> **Atenção (R1):** as classes **A–E** desta §0.2 são **método de medição histórica**. Para **decisão de escopo**, valem apenas as classes **S/F/N/M/X** da §0.3, aplicadas por artefato (§9.3).

### 0.3 Taxonomia da revisão R1 — substitui A–E para efeito de decisão de escopo

A auditoria original aplicou a taxonomia A–E (§0.2). Ela permanece válida como **método de medição** (rota, consumidor, lastro), mas mostrou-se **insuficiente para decidir escopo**: a classe **A (“NÚCLEO SaaS”)** agrupava, sob o mesmo rótulo, autorização multiempresa e o **domínio comercial herdado** (Clientes/Propostas), permitindo a leitura indevida de que este último estaria aprovado para reaproveitamento.

A R1 adota a distinção exigida pela decisão do Gerente — **estrutura × negócio** — e passa a classificar todo módulo, artefato de dados e componente em:

| Classe R1 | Nome | Critério objetivo de atribuição | Autoriza reaproveitamento funcional? |
|---|---|---|---|
| **S** | **ESTRUTURA SaaS reutilizável** | Identidade, tenancy (`company_id`), usuários/permissões, provisionamento, administração SaaS, auditoria, migrations de infraestrutura e contratos técnicos transversais | **Sim** — **apenas** a base estrutural |
| **F** | **MÓDULO FUNCIONAL HERDADO** | Regra de negócio, dados, linguagem e telas vindos do projeto-base (Facilities/CRM), em uso real, **sem SPEC da Gráfica** | **Não** — refazer conforme SPEC aprovada |
| **N** | **IMPLEMENTAÇÃO NOVA DA GRÁFICA** | Desenvolvida conforme **SPEC explícita da Gráfica**, comprovada por rota + gate + persistência + tela + teste + relatório de entrega | Sim, no escopo da SPEC |
| **M** | **MISTO — exige separação** | Módulo que contém estrutura **e** conteúdo funcional herdado no mesmo artefato (não é “estrutural inteiro” nem “herdado inteiro”) | **Parcial** — só a parte estrutural, após separação |
| **X** | **SEM COMPROVAÇÃO DOCUMENTAL** | Existe/roda, porém sem SPEC, sem uso comprovado ou sem lastro documental suficiente | Não — decisão pendente |

**Regra de prova da R1 (mais restritiva que a da §0.2):** um artefato só é **S** ou **N** se houver **(1)** artefato de autorização, **(2)** consumidor real **e** **(3)** lastro em **SPEC ou documento aprovado da Gráfica**. Lastro em documento de **desacoplamento**, **fronteira de domínio** ou **teste de código herdado** — como `docs/m2_4_fronteiras_dominio.md`, `docs/m2_5_desacoplamento_comercial.md` e `ClientCreationTest` — **não** constitui prova de desenvolvimento conforme SPEC da Gráfica (§3.2 da SPEC R1; aplicado em §9.2).

**Critério de separação de módulos (evita o erro “módulo inteiro estrutural”):** a classificação **não** se aplica ao diretório como bloco. `Auth`, `Permissions`, `Company`, `Cpanel` e `Settings` são **M** porque contêm, no mesmo módulo, funções estruturais (**S**) e funcionalidades/parâmetros herdados (**F**). A separação é feita por **artefato** (controller, request, model, coluna, rótulo, tela), conforme §9.3.

## 1. Inventário medido (base numérica de toda a classificação)

### 1.1 Backend

| Medida | Valor | Como foi obtido |
|---|---|---|
| Rotas totais | **106** | `php artisan route:list --json` |
| Rotas `api/v1/*` | **102** | prefixo de URI |
| Rotas fora da API | **4** (`/`, `up`, `storage/{path}`, `sanctum/csrf-cookie`) | prefixo de URI |
| Rotas com `auth:sanctum` | **100** de 102 (exceções: `api/v1/health`, `api/v1/auth/login`) | varredura de `middleware[]` |
| Rotas com `password.changed` | **98** (exceções: `health`, `login`, `logout`, `change-password`) | idem |
| Rotas com `module.permission` (`EnsureModulePermission`) | **65** | idem |
| Rotas com `superadmin` (`EnsureSuperAdmin`) | **25** (todo o `/api/v1/cpanel/*`) | idem |
| Rotas com `company.admin` (`EnsureCompanyAdmin`) | **2** (`GET/PUT api/v1/company/services*`) — correção da R3-B da AUD-01 | idem |
| Rotas com `admin` (`EnsureAdmin`) | **1** (`GET api/v1/diagnostic`) | idem |
| Rotas autenticadas **sem** gate de módulo/papel | **9** (5 de `auth/*`, 2 de `company/cnpj*` + `check-cnpj`, `health`, `me/modules`) | §2.6 |
| Permissões funcionais em uso | `clients.cadastro` 25 · `users.perfis` 10 · `users.cadastro` 6 · `demands.levantamento` 6 · `settings.parametros` 6 · `clients.contatos` 5 · `settings.cnpjs` 5 · `settings.empresa` 2 — **`contracts.*` = 0** | idem |
| Módulos backend | **8** (`Auth`, `Clients`, `Company`, `Cpanel`, `Demands`, `Diagnostic`, `Permissions`, `Settings`) — 7 com `Routes/api.php` descoberto por `glob` + **1 fora do padrão** (`Diagnostic`, registrado em `routes/api.php`) | `ls` + leitura de `bootstrap/app.php` |
| Migrations do núcleo operacional | **60** (`database/migrations-core`) | `ls \| wc -l` |
| Migrations históricas | **87** (`database/migrations`, congelado) | `ls \| wc -l` |
| Seeders | **20** em `database/seeders`; **1 é o oficial** (`CoreProvisionSeeder`, via `gpros:provision-core`); `DatabaseSeeder` é **no-op** (R1) | leitura |
| Testes | **22** arquivos: 17 em `tests/Feature` (15 testes + `TestCase` + `ExampleTest`), 3 em `tests/Unit` (2 testes + `ExampleTest`) e 2 smokes ad-hoc em `tests/tests/*.php` | `find` |

### 1.2 Frontend

| Medida | Valor |
|---|---|
| Páginas (`page.tsx`) | **31** = `app/page.tsx` (redirect `/login`) + 3 em `(auth)` + 27 em `(main)` |
| Services | **28** (2 **vazios**: `financialService.ts`, `commercialService.ts`) |
| Hooks | **4** (`useAuth`, `useCompany`, `useLayout`, `useComercial` — este **vazio**) |
| Contexts | **3** (`AuthContext`, `CompanyContext`, `LayoutContext`) |
| Componentes | **43** `*.tsx` em `components/**` |
| Lib | **4** (`alertMessages.ts`, `authFlash.ts`, `cnpj.ts`, `utils.ts`) |
| Padrão de grid | `components/ui/DataGrid.tsx` — consumido por **2** telas (`comercial/clientes/[clientId]`, `comercial/demandas`); `components/ui/Table.tsx` é wrapper de compatibilidade (**0 importadores**) |
| Padrão de navegação interna | `Tabs.tsx` (`components/ui/Tabs.tsx`) usado em 5 telas; **nenhum** uso de `cpanel-tab`/`cpanel-tabs` e **nenhuma** ocorrência do padrão em `styles/ui-kit.css` (§7.2) |


## 2. Backend — classificação por módulo

### 2.1 Consolidado

| Módulo | Arquivos | Classe | Evidência de uso | Lastro documental | Ressalva |
|---|---|---|---|---|---|
| `Auth` | 13 | **S — ESTRUTURA** | 5 rotas (`login`, `me`, `logout`, `change-password`, `switch-company`) + `CompanyContext`; `AuthModuleTest`, `UserResetPasswordTest`, `CoreSaasBootstrapTest` | M3.2 §4 (bootstrap SaaS) | Sem gate de módulo **por desenho** (rotas pré-tenant). Único módulo do backend classificado **S sem ressalva funcional** |
| `Clients` | 31 arquivos / 3.007 linhas PHP | **F — MÓDULO FUNCIONAL HERDADO** (era **A** na AUD-02) + resíduos **D** | 30 rotas (`clients.cadastro` 25 + `clients.contatos` 5) em 5 controllers registrados; telas `comercial/clientes` (614 linhas) e `comercial/clientes/[clientId]` (2.123 linhas); `ClientCreationTest` (2 testes) | **Sem SPEC da Gráfica.** Lastro real é o projeto-base: `PRODUCT_BRIEF`/`EXECUTION_ROADMAP`/`DOMAIN_MODEL` descrevem Facilities (contrato → posto → escala → folha) e `docs/m2_4_fronteiras_dominio.md` classifica `Clients/` como **“B — compartilhado, exige adaptação”** | **Reclassificado na R1 (§9.2/§9.3):** cadastro/listagem, contatos, endereços, ocorrências, segmentos e grupos, status e transições, **propostas e serviços associados** são domínio herdado — **não** Core SaaS. `ClientAddressController` e `ClientGroupController` existem sem rota registrada (**D/X**) |
| `Company` | 13 | **M — MISTO (exige separação)** (era **A** na AUD-02); conteúdo funcional = **F/D** | 12 rotas: `profile` (2), `documents` (5), `settings` (2), `services` (2 — `company.admin`); telas `configuracoes/**`; `CompanyProfileTest`, `CompanyDocumentTest`, `CompanySettingsTest`, `CompanyServiceAuthorizationTest` | Estrutura de empresa/tenant: M3.2/M3.3 + R3-B. Parâmetros e catálogo: **herança sem SPEC** | **Corrigido na R1 (§9.2/§9.3):** `settings.parametros` (“Parâmetros operacionais”) expõe **ponto/folha/facial/geolocalização** de Facilities (§2.5 → **F**); `company/services` (catálogo das propostas sob “parâmetros operacionais”) e `company/documents` (CNPJs) misturam fronteira estrutural com conteúdo herdado. **Não** classificar o módulo inteiro como estrutural |
| `Cpanel` | 15 | **M — predomínio estrutural S** (era **A** na AUD-02) + conteúdo **F** | 25 rotas `superadmin`; telas `cpanel/**`; `CpanelCompanyCreationTest`, `CpanelGroupTemplateTest` | M3.2 §3 (provisionamento/administração SaaS) | Separação obrigatória (§9.2/§9.3): empresa/tenant, usuários, permissões, provisionamento e administração SaaS = **S**; **campos herdados** de Facilities (`plans.max_employees`/`max_users` = “funcionários”, campos de `CompanyForm` — 1.037 linhas) = **F**. `companies` × `empresas` = duas páginas para a mesma rota de menu (§3.5) |
| `Demands` | 6 | **N — NOVA GRÁFICA (M4.1)** | 6 rotas `demands.levantamento`; tela `comercial/demandas` (1.246 linhas, `DataGrid`); `CommercialDemandsTest` (6 testes) | **SPEC M4.1** (citada 11× no relatório de entrega) + `docs/reports/M4.1-relatorio-entrega.md` (o §11 traz os critérios de aceite da SPEC × evidência) | **Única classificação “nova + aprovada” confirmada** (§9.2). Diretório **não rastreado** no git; **depende** de `clients` (FK `client_id` → `clients`) e do model `App\Modules\Clients\Models\Client` → dependência crítica em §9.4 |
| `Diagnostic` | 1 | **X — sem comprovação** (era **E**) | 1 rota `GET api/v1/diagnostic` com middleware `admin` | **nenhum** documento aprovado cita diagnóstico | Módulo com **1 arquivo só** (Controller), registrado **fora** do padrão `Modules/*/Routes/api.php`; sem tela, sem teste, sem service. Não é estrutura aprovada nem funcionalidade: decisão pendente |
| `Permissions` | 15 | **M — predomínio estrutural S** (era **A** na AUD-02) | 10 rotas `users.perfis` + `GET api/v1/modules` + `GET api/v1/me/modules`; telas `perfis/**`, `usuarios/**`; `PermissionsModuleTest` | M3.2 §3 (`CoreModuleSeeder`, `GroupTemplateSeeder`) | Estrutura de autorização/menu por empresa = **S**; conteúdo herdado a separar = `GroupTemplateSeeder`/`roles` de Facilities, rótulos e ícones (`banknotes`, `chart-bar`, `server`, `sliders`, `role_required`) e a funcionalidade `clients.enderecos` (0 usos) → **F/D** (§9.2) |
| `Settings` | 6 | **F** no conteúdo / **M** na estrutura (era **A** + **B**) | 4 rotas `/services` (catálogo de serviços) sob `settings.parametros`; consumidas por `serviceCatalogService` na tela de cliente e em `configuracoes`; `CompanySettingsTest` | **Sem SPEC da Gráfica.** O catálogo é componente do fluxo comercial herdado: `ClientProposalItem` → `Settings\Models\Service`; `ServiceSeeder` legado cria catálogo de Facilities (**Limpeza, Portaria, Segurança, Recepção, Manutenção, Jardinagem, Copa**) | Gate semântico: catálogo de serviços das **propostas** preso à permissão “Parâmetros operacionais” (§2.6); `RoleSeeder` grava papéis de Facilities (`Vigilante`, `Porteiro`, `Recepcionista`) |

> **Corrigendum R1 da §2.1 (leitura obrigatória):** as classes desta tabela foram **substituídas** pela taxonomia **S/F/N/M/X** (§0.3) na coluna “Classe”. A leitura correta do backend é: **1 módulo estrutural puro** (`Auth`), **3 módulos mistos** (`Company`, `Cpanel`, `Permissions`), **1 módulo funcional herdado** (`Clients`) e **1 módulo funcional de conteúdo herdado** (`Settings`), **1 implementação nova aprovada** (`Demands` — M4.1) e **1 sem comprovação** (`Diagnostic`). A afirmação anterior de que “`Clients`, `Company` e `Settings` são A com bolsões B/D” (§8.1) **não vale mais**: eram eles próprios domínio herdado, e **nenhum** deles autoriza reaproveitamento funcional (§9.2).

### 2.2 Grafo de autorização (evidência estrutural — **S** na taxonomia R1)

Ordem efetiva aplicada a toda rota de negócio: `api` → `ForceHttps` → `EnsureTokenNotExpired` → `SecurityHeaders` → `company.context` → `auth:sanctum` → `password.changed` → gate de módulo/papel. Os aliases estão em `bootstrap/app.php` (`withMiddleware()->alias`) e a descoberta de rotas é por `glob(base_path('app/Modules/*/Routes/api.php'))` + validação de caminho resolvido — comportamento coberto por `tests/Unit/CoreContractStructureTest.php`.

Consequência verificável: **nenhum módulo Gráfica é acessível sem `company_id` resolvido** (`CompanyContext`), e **todo** gate funcional (`clients.cadastro`, `clients.contatos`, `demands.levantamento`, `settings.*`, `users.*`) existe como registro em `modules` (nível 3) criado por `CoreModuleSeeder` — os 65 usos apontam apenas para permissões seedadas (§4.3).

### 2.3 `Demands` — classe N (implementação nova da Gráfica, M4.1)

**Confirmação R1 (§3.2 da SPEC de revisão):** este é o **único** item do repositório com lastro explícito em **SPEC da Gráfica** (SPEC M4.1), além das correções estruturais M3.x/GRAF-COR. Sua SPEC e suas evidências estão identificadas abaixo e **preservadas** — a R1 não altera a classificação provisória do M4.1.

| Elemento | Evidência |
|---|---|
| Rotas | 6 (`index`, `show`, `store`, `update`, `conclude`, `reopen`) — `app/Modules/Demands/Routes/api.php` |
| Gate | `module.permission:demands.levantamento,{view\|create\|update}` (única permissão do módulo) |
| Persistência | `database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php` (**única** migration do produto fora do padrão histórico) |
| Provisionamento | `CoreModuleSeeder` (módulo `demands` nível 2 + funcionalidade `demands.levantamento` nível 3) |
| Cobertura | `tests/Feature/CommercialDemandsTest.php` |
| Frontend | `frontend/app/(main)/comercial/demandas/page.tsx` (usa `DataGrid` + `AuditFooter`) e `frontend/services/commercialDemandService.ts` |
| **Dependência herdada (crítica — R1)** | `CommercialDemand::client()` → `App\Modules\Clients\Models\Client`; `CommercialDemandService::resolveClient()`; migration `2026_10_12_162929` → `foreignId('client_id')->constrained('clients')` + índice `idx_commercial_demands_client`. **A entrega nova M4.1 grava FK para a tabela do módulo funcional herdado `Clients`** — qualquer plano de isolamento de Clientes precisa tratar essa dependência antes (§9.4/§9.7) |

### 2.4 `Clients` — módulo funcional herdado (**F**) com resíduos de Contratos (**D**)

**Nota R1 (elimina contradição com §2.1):** `Clients` **não** é “classe A com bolsão D”. O módulo **inteiro** — cadastro e listagem, contatos, endereços, ocorrências, segmentos e grupos, status e regras de transição, propostas/itens e serviços associados, além dos controllers/services/models/requests e da persistência correspondente — é **domínio funcional herdado, classe F** (§9.2/§9.3). Os resíduos de Contratos abaixo (classe **D**) existem **dentro** desse módulo herdado.

A remoção do domínio Contratos (**GRAF-COR-R2-D**) está aplicada na árvore de trabalho: `Contract.php`, `ContractService.php`, `ClientContractController.php`, `ClientContractService.php`, `frontend/app/(main)/comercial/contratos/page.tsx` e `frontend/services/clientContractService.ts` aparecem **deletados** em `git status`, e a migration-core `2026_10_14_172439_remove_contracts_legacy_domain.php` existe. Restam **três resíduos deliberados**:

| Resíduo | Local | Impacto |
|---|---|---|
| `ClientProposal::TYPE_CONTRACT = 2` (+ `isContract()`, `getTypeLabel()` → `'Contrato'`) | `app/Modules/Clients/Models/ClientProposal.php:50,124,160` | Linguagem “Contrato” reaparece na UI quando o registro tem `type = 2` |
| `ClientService::validateContractClosing()` | `app/Modules/Clients/Services/ClientService.php:214-217` (chamado em `:165`) | Bloqueia mudança de status do cliente com base em proposta do tipo contrato — regra órfã (pendência **D1** da R2-D) |
| Docblock “Create a new proposal or contract” | `app/Modules/Clients/Services/ProposalService.php:47` | Apenas documentação |
| Rótulos de UI | `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx:163` (`contrato_fechado: 'Contrato fechado'`), `:739`, `:2027` (`Data de inicio do contrato`) | Linguagem contratual em fluxo de **proposta** |

Cobertura de proteção: `tests/Feature/ContractsLegacyRemovalTest.php` (tabelas/rotas/arquivos/UI sem Contratos) e `tests/Unit/CoreContractStructureTest.php` (estrutura do núcleo, rotas e menus).


### 2.5 `Company/settings` — “Parâmetros operacionais” = domínio Facilities (**F**, dentro de módulo **M**)

Evidência decisiva desta auditoria: a única tela de parâmetros da empresa do GPROS Gráfica expõe, de ponta a ponta, **parâmetros de ponto/folha/biometria** herdados do projeto-base.

| Camada | Artefato | Conteúdo |
|---|---|---|
| Rota | `GET/PUT api/v1/company/settings` | gate `module.permission:settings.parametros` |
| Request | `app/Modules/Company/Requests/UpdateCompanySettingsRequest.php` | valida **apenas** `max_late_minutes` (5–120) e `payroll_period` ∈ {`mes_padrao`,`meio_15`,`meio_20`,`meio_25`} |
| Controller | `app/Modules/Company/Controllers/CompanySettingsController.php` | devolve `geolocation_radius_meters` (500), `facial_recognition_enabled` (`true`), `facial_recognition_threshold` (80 — com fallback para a chave legada `facial_accuracy_percent`), `max_late_minutes` (30), `payroll_period` |
| Coluna | `companies.settings` (JSON) + `companies.payroll_start_day` | `database/migrations-core/2026_04_27_210000_alter_companies_add_settings_fields.php` |
| Frontend | `frontend/services/companySettingsService.ts` + `app/(main)/configuracoes/page.tsx` (abas) | expõe `PAYROLL_PERIOD_OPTIONS`, `geolocation_radius_meters`, `facial_recognition_*` |
| Módulo/permissão | `settings.parametros` = “Parâmetros operacionais” | nome herdado do `ModuleFunctionalitySeeder` legado |

**Conclusão (corrigida na R1):** o rótulo “Parâmetros operacionais” e a sua carga útil são **domínio funcional herdado — classe F** (na AUD-02 denominado “herança B/D”) — nada em `PRODUCT_BRIEF`/`DOMAIN_MODEL`/`EXECUTION_ROADMAP` define ponto, atraso, folha, geolocalização ou reconhecimento facial para a Gráfica; ao contrário, esses documentos descrevem **exatamente** o domínio de Facilities do projeto-base. O módulo `Company` permanece **M** (estrutura de empresa/tenant = **S**), com o conteúdo funcional acima isolável (§9.3/§9.7). Também há métricas herdadas em `plans.max_employees`/`max_users` (`2026_05_02_143500_create_plans_table.php`), cujo único consumidor é o Cpainel. Não há teste funcional de tela; a cobertura existente (`CompanySettingsTest`) valida o contrato da API, não a aderência do domínio.

### 2.6 Gates, ausência de gates e desalinhamentos observados

| Item | Achado | Classe/risco |
|---|---|---|
| 9 rotas sem gate de módulo/papel | 5 de `auth/*` (pré-tenant, correto), `GET api/v1/me/modules` (correto — alimenta menu), `GET api/v1/health` (correto), **`GET api/v1/company/cnpj/{cnpj}`** e **`POST api/v1/company/check-cnpj`** (`CompanyCnpjController@lookup/checkDuplicate`) | APIs públicas **dentro** do grupo autenticado (`auth:sanctum` + `company.context` + `password.changed`) — não são públicas de fato; a consulta de CNPJ é operação de **cadastro** e não de “parâmetros operacionais”, logo o gate ausente é **E/D** (decisão de produto) |
| Gate do catálogo de serviços | `GET/POST/PUT/DELETE api/v1/services` (catálogo usado pelas **propostas comerciais**) está sob `settings.parametros` (“Parâmetros operacionais”) | Classe **B** — acoplamento semântico: quem tem permissão de “parâmetros operacionais” edita o catálogo de serviços das propostas; documentado em `DOMAIN_MODEL` como serviço `Service` |
| `company/services` | 2 rotas com `company.admin` (`EnsureCompanyAdmin`) | **A** — correção da R3-B aplicada; frontend correspondente está órfão (§3.3) |
| `Diagnostic` fora do padrão de rotas | `GET api/v1/diagnostic` registrada em `routes/api.php` com `admin`, enquanto os 7 demais módulos têm `Routes/api.php` descoberto por `glob` | **E** — exceção estrutural não documentada; `CoreContractStructureTest` afirma que arquivos de rota de módulo **devem** ser descobertos, não registrados por caminho específico |
| Idiomas/valores herdados | `role_required` `admin`/`superadmin`, `level` 1/2/3, `icon` (`banknotes`, `chart-bar`, `server`, `sliders`) e rotas de menu legadas (`/relatorios`, `/financeiro` no `iconMap` do `Sidebar`) | **B/D** — aparência e vocabulário herdados |


## 3. Frontend — classificação por página, componente e service

### 3.1 Páginas (`app/**/page.tsx`) — 31 arquivos

| # | Rota | Linhas | Classe | Evidência / motivo |
|---|---|---|---|---|
| 1 | `app/page.tsx` | redirect | **A** | Redireciona para `/login` (o destino final é decidido pelo `AuthContext`) |
| 2 | `(auth)/login` | real | **A** | `authService` + `api.ts`; `CoreSaasBootstrapTest` |
| 3 | `(auth)/change-password` | real | **A** | `authService.changePassword`; middleware `password.changed` |
| 4 | `(auth)/esqueci-senha` | **11** | **D** | Stub `<h1>Esqueci a senha</h1>`; **não existe** rota de recuperação de senha na API (102 rotas conferidas) |
| 5 | `(main)/comercial/clientes` | 614 | **B** | Listagem por **quadro de etapas**: `import styles from './ClientesKanban.module.css'`, colunas `prospeccao…cancelado`, cards `clientCard`. Etapas/rótulos vêm do domínio herdado; **não** usa `DataGrid` (§7.1) |
| 6 | `(main)/comercial/clientes/[clientId]` | 2000+ | **A/C** | Tela-âncora: `DataGrid` (contatos), `Tabs`, `ClientCnpjLookupField`, `ServiceCardBuilder`, `AuditFooter`; consome `clientService`, `clientContactService`, `clientOccurrenceService`, `clientSegmentService`, `proposalService`, `serviceCatalogService`. **B/D:** rótulos “Contrato fechado”/“Data de inicio do contrato” (§2.4) |
| 7 | `(main)/comercial/demandas` | real | **C** | **M4.1** — `DataGrid` + `AuditFooter` + `commercialDemandService`; backend `CommercialDemandsTest` |
| 8 | `(main)/comercial/oportunidades` | **11** | **D** | Stub `<h1>Oportunidades</h1>`; “Oportunidades” tem **0 ocorrências** em `docs/`; não consta em `CoreModuleSeeder` |
| 9 | `(main)/configuracoes` | grande | **A/B** | `Tabs` + tabelas; consome `companyProfileService`, `companyDocumentService`, `companySettingsService`, `cnpj.service`, `serviceCatalogService`, `settingsPermissionService`. **B:** expõe folha/ponto/facial/geolocalização (§2.5) |
| 10 | `(main)/configuracoes/empresa` | real | **A/B** | `companyProfileService` (`settings.empresa`) |
| 11 | `(main)/configuracoes/cnpj/novo` | real | **A** | `cnpj.service` (`settings.cnpjs`) |
| 12 | `(main)/configuracoes/cnpj/[id]` | real | **A** | idem |
| 13 | `(main)/cpanel` | real | **A** | Painel do superadmin; `cpanelCompanyService` |
| 14 | `(main)/cpanel/empresas` | real | **A** | **Canônica** — todos os links internos (`CompanyForm`, `CpanelCompanyEditor`) apontam para `/cpanel/empresas` |
| 15 | `(main)/cpanel/empresas/novo` | real | **A** | `CompanyForm` |
| 16 | `(main)/cpanel/empresas/[id]` | real | **A** | `CpanelCompanyEditor` + `CompanyDocumentsTab` + `CompanyDocumentModal` |
| 17 | `(main)/cpanel/companies` | **1** | **D** | `export { default } from '../empresas/page'` — re-export puro; existe porque a **rota do menu seedado** é `/cpanel/companies` (duas URLs para a mesma tela, §6.2) |
| 18 | `(main)/cpanel/settings` | real | **A** | Administração SaaS |
| 19 | `(main)/cpanel/settings/profiles` | real | **A** | `groupTemplateService` |
| 20 | `(main)/cpanel/settings/profiles/[id]` | real | **A** | `groupService` + `groupTemplateService` + `PermissionMatrixEditor` |
| 21 | `(main)/perfis` | real | **A/B** | `groupService`, `users.perfis` |
| 22 | `(main)/perfis/[id]` | real | **A/B** | idem (`PermissionMatrixEditor`, `Tabs`) |
| 23 | `(main)/usuarios` | real | **A/B** | `userService`, `users.cadastro`, `TemporaryCredentialsModal` |
| 24 | `(main)/usuarios/[id]` | real | **A/B** | idem |
| 25 | `(main)/analytics` | **7** | **D** | Stub `<h1>Analytics</h1>`; sem API/menu; rótulo herdado |
| 26 | `(main)/adm/controle` | **15** | **D** | Stub (“Selecione um submódulo no menu lateral”), com `TODO` em comentário; fora do menu seedado |
| 27 | `(main)/adm/controle/modulos` | **14** | **D** | Stub “Conteúdo para gerenciamento de módulos” |
| 28–31 | `(main)/financeiro/{contas,contas-a-pagar,plano-contas,contas-bancarias}` | **7–11** | **D** | Quatro stubs `<h1>`; **não existe** endpoint financeiro nas 102 rotas e `financialService.ts` está **vazio** |

**Resumo de páginas (AUD-02):** A = 17 · A/B = 6 · C = 1 · B = 1 · **D = 9** (esqueci-senha, oportunidades, cpanel/companies, analytics, adm/controle ×2, financeiro ×4). Ou seja: **9 das 31 rotas de tela não têm API correspondente**.

> **Corrigendum R1 (§9.8/G-3) — resumo do §3.1 não fecha com a própria tabela.** Contando as 31 linhas nominais acima, obtém-se **12** páginas `A` puras, **6** `A/B`, **1** `A/C`, **1** `B`, **1** `C` e **10** páginas de stub/resíduo (a linha “28–31” agrega **4** arquivos), ou seja **31** nomes com **35** rótulos — a soma “17 + 6 + 1 + 1 + 9 = 34” da AUD-02 **não** reconcilia. Reconciliação vigente **por artefato (§9.3)**, sobre as mesmas 31 páginas:

| Classe R1 | Qtd. | Páginas |
|---|---|---|
| **S** — estrutura (identidade, administração SaaS, perfis, usuários) | **14** | `app/page.tsx`, `(auth)/login`, `(auth)/change-password`, `cpanel`, `cpanel/empresas`, `cpanel/empresas/novo`, `cpanel/empresas/[id]`, `cpanel/settings`, `cpanel/settings/profiles`, `cpanel/settings/profiles/[id]`, `perfis`, `perfis/[id]`, `usuarios`, `usuarios/[id]` |
| **M** — misto (fronteira estrutural × conteúdo herdado) | **4** | `configuracoes`, `configuracoes/empresa`, `configuracoes/cnpj/novo`, `configuracoes/cnpj/[id]` |
| **F** — domínio herdado | **2** | `comercial/clientes` (quadro de etapas herdado), `comercial/clientes/[clientId]` (tela-âncora de cliente/proposta/serviços — a marca “A/C” da AUD-02 cai para **F**) |
| **N** — novo Gráfica | **1** | `comercial/demandas` (M4.1) |
| **D** — resíduo/stub (fora das 5 classes de escopo) | **10** | `(auth)/esqueci-senha`, `comercial/oportunidades`, `cpanel/companies` (alias), `analytics`, `adm/controle`, `adm/controle/modulos`, `financeiro/{contas,contas-a-pagar,plano-contas,contas-bancarias}` |
| **X** | **0** | — |
| **Total** | **31** | — |

**Consequência:** as **10** rotas de tela sem API correspondente são **D** (a AUD-02 registrava 9 por erro de contagem) e **não** existe página alguma classificada como **X**. Isso **fecha a lacuna G-3** antes da Onda 4 (§9.7).


### 3.2 Components — 43 arquivos

Base transversal mais consumida: `LoadingOverlay` (13 consumidores), `AlertDialog` (10), `Button` (8), `Tabs` e `IconActionButton` (6 cada).

| Componente (linhas) | Consumidores | Classe | Observação |
|---|---|---|---|
| `ui/LoadingOverlay` (90), `ui/AlertDialog` (103), `ui/Button` (92) | 13 / 10 / 8 | **A** | Base transversal |
| `ui/Tabs` (62) | 6 | **A** | Padrão de navegação interna realmente em uso (§7.2) |
| `ui/IconActionButton` (34), `ui/SearchableSelect` (124), `ui/Badge`, `ui/Card`, `ui/SectionHeader` | 6 / 3 / 2 / 2 / 2 | **A** | Base em uso |
| `ui/DataGrid` (277) | 2 | **A** | **Componente padrão de grid** (AGENTS.md); único grid tabular em uso |
| `ui/Select` (38) | 1 (`DataGrid`) | **A** | Dependência interna do grid |
| `ui/Table` (118) | **0** | **D** | Camada de compatibilidade que **já** delega para `DataGrid` — candidato a remoção |
| `ui/Dialog` (91), `ui/SearchableMultiSelect` (132) | **0** | **D** | Órfãos |
| `shared/AuditFooter` (41) | 2 | **A/C** | Rodapé de auditoria das telas Gráfica |
| `shared/ForbiddenAccess` (36) | 2 | **A** | Estado de acesso negado por permissão |
| `shared/StatusBadge` (61) | 1 | **A** | Usado na tela-âncora |
| `shared/Breadcrumb` (30) | **0** | **D** | Órfão |
| `shared/Navbar` (**arquivo vazio**) | **0** | **D** | 0 bytes |
| `layout/Sidebar` (387), `layout/PageHeader` (29), `layout/AppLayout` (18) | 1 / 3 / 1 | **A/B** | Sidebar consome o menu seedado; mantém `iconMap` com rotas legadas `/relatorios` e `/financeiro` (**D**) |
| `clients/CnpjLookupField` (179) | 2 | **A** | Usado nas duas telas comerciais |
| `forms/CnpjLookupField` (144) | 2 | **B/D** | **Duplicata** do anterior, usada só pelo Cpainel (`CompanyForm`, `CompanyDocumentModal`) |
| `clients/CepLookupField` (64) | 1 | **A/B** | Único de CEP em uso |
| `forms/CepAutoFillInput` (97) | **0** | **D** | **Duplicata órfã** de CEP (+ `.module.css`) |
| `clients/ContactForm` (106) | **0** | **D** | Órfão (a tela-âncora usa o grid de contatos) |
| `clients/ClientForm` (10) | **0** | **D** | Stub: “O formulário de clientes está sendo reconstruído…” |
| `proposals/ServiceCardBuilder` (121) + `types` + `utils` | 1 | **A/C** | Construtor de proposta em uso na tela-âncora |
| `proposals/ServiceCard` (222), `ServiceAddForm` (113), `ServiceSummaryBar` (35) | **0** | **D** | Conjunto anterior do construtor, substituído por `ServiceCardBuilder` |
| `cpanel/CompanyForm` (1037), `CpanelCompanyEditor` (113), `CompanyDocumentsTab` (267), `CompanyDocumentModal` (445) | 2 / 1 / 1 / 1 | **A/B** | Fluxo Cpainel completo; linguagem/campos herdados (`plans.max_employees`) |
| `permissions/PermissionMatrixEditor` (149) | 2 | **A** | Matriz de permissões |
| `users/TemporaryCredentialsModal` (68) | 2 | **A** | Credenciais temporárias (M3.2) |
| `feedback/Loading` (17) | 2 | **A** | — |
| `feedback/EmptyState` (18), `feedback/ErrorState` (16), `feedback/SuccessToast` (34) | **0** | **D** | Órfãos (+ `Feedback.module.css`) |
| `test/DynamicMenuTest` (61) | **0** | **D** | Componente de depuração com `console.log` — **único** consumidor de `moduleService` |

> **Corrigendum R1 (§9.3):** os rótulos `A/B`, `A/C` e `B/D` desta tabela são de medição. Na taxonomia de escopo, a separação é **por consumidor semântico**:
> - **S (kit transversal / administração SaaS)** — **20** arquivos: `ui/{LoadingOverlay,AlertDialog,Button,Tabs,IconActionButton,SearchableSelect,Badge,Card,SectionHeader,DataGrid,Select}`, `shared/{AuditFooter,ForbiddenAccess,StatusBadge}`, `layout/{Sidebar,PageHeader,AppLayout}`, `permissions/PermissionMatrixEditor`, `users/TemporaryCredentialsModal`, `feedback/Loading`. O kit de UI é **contrato técnico transversal** e permanece reutilizável, **exceto** o vocabulário herdado do `Sidebar.iconMap` (`/relatorios`, `/financeiro`) e dos rótulos de status.
> - **F (só existem para o fluxo herdado)** — **3** arquivos: `clients/CnpjLookupField` (2 consumidores = as duas telas comerciais), `clients/CepLookupField`, `proposals/ServiceCardBuilder` (+ `types`/`utils`). Nenhum deles pode ser reaproveitado como “componente do produto” sem SPEC (§9.3: `ServiceCardBuilder` é exemplo nominal de **F**).
> - **M (estrutura do Cpainel com campos herdados)** — **5** arquivos: `cpanel/CompanyForm`, `CpanelCompanyEditor`, `CompanyDocumentsTab`, `CompanyDocumentModal` e `forms/CnpjLookupField`.
> - **D (órfãos/duplicatas)** — **15** arquivos: `ui/Table`, `ui/Dialog`, `ui/SearchableMultiSelect`, `shared/Breadcrumb`, `shared/Navbar` (0 bytes), `forms/CepAutoFillInput`, `clients/ContactForm`, `clients/ClientForm` (stub), `proposals/{ServiceCard,ServiceAddForm,ServiceSummaryBar}`, `feedback/{EmptyState,ErrorState,SuccessToast}`, `test/DynamicMenuTest`.
> - **X** — **0**.
>
> **Total: 20 + 3 + 5 + 15 = 43** — a tabela nominal cobre **todos** os arquivos (a linha do `ServiceCardBuilder` inclui `types`/`utils` como acompanhantes). Nenhum componente fica sem rótulo.


### 3.3 Services — 28 arquivos

| Classe | Services | Consumidores |
|---|---|---|
| **A/B (em uso)** — 21 arquivos | `api`(3), `authService`(2), `clientService`(3), `clientContactService`(2), `clientOccurrenceService`(1), `clientSegmentService`(2), `cnpj.service`(3), `cnpjLookupService`(3), `cnpjService`(1), `cepService`(2), `companyDocumentService`(1), `companyProfileService`(2), `companySettingsService`(1), `cpanelCompanyService`(5), `groupService`(5), `groupTemplateService`(2), `menuService`(1), `proposalService`(1), `serviceCatalogService`(2), `settingsPermissionService`(1), `userService`(2) | 1–5 |
| **C (Gráfica)** | `commercialDemandService`(92 linhas → 1 consumidor) | M4.1 |
| **E (cadeia órfã)** | `moduleService` — único consumidor é `components/test/DynamicMenuTest`, ele próprio **D** | 1 indireto |
| **D (vazios)** | `financialService.ts` (**0 bytes**), `commercialService.ts` (**0 bytes**) | 0 |
| **D (órfãos)** | `auditLogService` (20), `clientAddressService` (51), `companyService` (26) | **0** |

Detalhes dos três órfãos não vazios:

- **`clientAddressService.ts`** (51 linhas) — referencia rotas de **endereço de cliente** que **não existem** na API: `ClientAddressController` está presente em `app/Modules/Clients/Controllers/` mas **não é registrado** em `app/Modules/Clients/Routes/api.php` (grep sem ocorrências) e não há funcionalidade `clients.enderecos` com rota. **Referência morta nos dois lados da fronteira.**
- **`companyService.ts`** (26 linhas) — aponta para `company/services`, cuja rota **existe e está corrigida** (`company.admin`, R3-B). Falta apenas consumidor de UI: item **D** de baixo custo (decisão de produto, §8).
- **`auditLogService.ts`** (20 linhas) — nenhuma tela consome; as telas Gráfica usam `AuditFooter` com dados vindos do próprio recurso.

> **Corrigendum R1 (§9.3):** dos 28 services, a divisão de escopo é:
> - **S (14)** — `api`, `authService`, `cnpj.service`, `cnpjLookupService`, `cnpjService`, `cepService`, `companyDocumentService`, `companyProfileService`, `cpanelCompanyService`, `groupService`, `groupTemplateService`, `menuService`, `settingsPermissionService`, `userService` (clientes HTTP de infraestrutura/administração SaaS).
> - **F (7)** — `clientService`, `clientContactService`, `clientOccurrenceService`, `clientSegmentService`, `proposalService`, `serviceCatalogService` e **`companySettingsService`** (cuja carga útil é `settings.parametros` = Facilities, §2.5).
> - **N (1)** — `commercialDemandService` (M4.1).
> - **D (5)** — `financialService` (0 bytes), `commercialService` (0 bytes), `auditLogService`, `companyService`, `clientAddressService`.
> - **X (1)** — `moduleService` (cadeia órfã: único consumidor é `DynamicMenuTest`, ele próprio **D**).
>
> **Total: 14 + 7 + 1 + 5 + 1 = 28.** Consequência prática: **todo** service que carrega regra de negócio do produto hoje é **F**; nenhum service **F** pode ser reinvocado como “camada de serviço aprovada” (§9.6).

### 3.4 Hooks, contexts e lib

| Arquivo | Classe | Evidência |
|---|---|---|
| `contexts/AuthContext.tsx`, `CompanyContext.tsx`, `LayoutContext.tsx` | **A** | Consumidos por `app/(main)/layout.tsx`, `Sidebar` e páginas de auth |
| `hooks/useAuth.ts`, `useCompany.ts`, `useLayout.ts` (12 linhas cada) | **A** | Re-exports finos dos contexts |
| `hooks/useComercial.ts` | **D** | **0 bytes**, sem consumidores |
| `lib/utils.ts`, `lib/cnpj.ts`, `lib/alertMessages.ts` | **A** | Usados por páginas/componentes |
| `lib/authFlash.ts` | **A/D** | Suporta a passagem de mensagem entre `login` e `change-password`; consumo residual a confirmar |

> **Corrigendum R1:** `contexts/*` (`AuthContext`, `CompanyContext`, `LayoutContext`), `hooks/{useAuth,useCompany,useLayout}` e `lib/{utils,cnpj,alertMessages,authFlash}` = **S** (identidade, tenancy, layout e utilidades técnicas). `hooks/useComercial.ts` (0 bytes) = **D**. Nenhum destes artefatos carrega regra de negócio herdada — são a única camada do frontend **integralmente reutilizável**.

### 3.5 Duplicações estruturais (custo de manutenção já pago)

| Duplicação | Caminhos | Efeito |
|---|---|---|
| Campo de CNPJ | `components/clients/CnpjLookupField.tsx` × `components/forms/CnpjLookupField.tsx` | Duas implementações para a mesma função (comercial × Cpainel) |
| Campo de CEP | `components/clients/CepLookupField.tsx` × `components/forms/CepAutoFillInput.tsx` (**órfão**) | Uma em uso, uma morta |
| Construtor de proposta | `components/proposals/ServiceCardBuilder.tsx` × (`ServiceCard` + `ServiceAddForm` + `ServiceSummaryBar`, **órfãos**) | Geração anterior do mesmo recurso |
| Rota de empresas do Cpainel | `/cpanel/empresas` × `/cpanel/companies` | Duas URLs para a mesma tela (`Sidebar.tsx:126,149` normaliza ambas) |
| Clientes HTTP de CNPJ | `cnpj.service.ts` × `cnpjLookupService.ts` × `cnpjService.ts` | Três clientes distintos, todos em uso por consumidores diferentes — candidatos a unificação |


## 4. Núcleo SaaS transversal (migrations, seeders, provisionamento, comandos)

### 4.1 Caminho de migrations — **S** (conforme SPEC M3.2; ver corrigendum R1 abaixo)

| Item | Constatação |
|---|---|
| `database/migrations-core` | **60 arquivos** — caminho operacional real (`php artisan migrate` sem `--path`) |
| Composição | 57 da M3.1 (**52 cópias fiéis** + **5 cópias adaptadas** — `grep -l 'M3.1 — CÓPIA ADAPTADA'` = 5) + **3 novas do produto**: `2026_10_12_000001_create_core_infrastructure_tables` (M3.2), `2026_10_12_162929_create_commercial_demands_table` (**C — M4.1**), `2026_10_14_172439_remove_contracts_legacy_domain` (**R2-D**) |
| `database/migrations` (87) | **congelado e desativado**; `--path=database/migrations` aborta via `App\Support\Migrations\CoreMigrationPaths::LEGACY_REFUSED_MESSAGE` |
| Mecânica | política em `app/Support/Migrations/CoreMigrationPaths.php`; comandos sobrescritos em `app/Console/Commands/Migrations/` registrados por `bootstrap/app.php → withCommands()`; 1 command de produto: `ProvisionCoreCommand` (`gpros:provision-core`) |
| **Deriva de documentação (D)** | `migrations-core/README.md` declara **“58 migrations”** no caminho operacional; a árvore tem **60**. O README não contabiliza `create_commercial_demands_table` (M4.1) nem `remove_contracts_legacy_domain` (R2-D) |
| Resíduo de conteúdo legado (D) | `2026_09_04_120000_normalize_contract_status_case.php` permanece no caminho operacional mesmo após a remoção do domínio Contratos (R2-D) — migration **inerte** que só normaliza dados de um domínio extinto |

> **Corrigendum R1 da §4.1 (separação obrigatória — §3.4 da SPEC de revisão):** o caminho operacional **não é homogêneo**. Os **60** arquivos `.php` de `migrations-core` dividem-se em: **(i) estrutura do Core** (~27: empresas, usuários, acesso, grupos, módulos, permissões, auditoria, tokens, templates de perfil, planos, `available_services`, `company_module_settings`, documentos de empresa, cache, infraestrutura M3.2); **(ii) tabelas funcionais herdadas do domínio comercial** (~20: `clients`, `client_addresses`, `client_contacts`, `client_segments`, `client_groups`, `client_proposals`, `client_proposal_items`, `client_occurrences`, `services`, `roles` e os `alter_*`/`*_for_cl*` correspondentes); **(iii) histórico protegido do domínio removido** — **12 arquivos `*contract*`** (11 DDL + `2026_10_14_172439_remove_contracts_legacy_domain.php`), que a R2-D **mantém de propósito** porque o `down()` da remoção os reexecuta; **(iv) implementações novas do produto** — 2 (`create_commercial_demands_table` = **N/M4.1** e a própria remoção = correção estrutural). **Nenhum** arquivo foi removido, renomeado ou executado nesta revisão. Detalhamento em §9.5.

### 4.2 Seeders — 20 arquivos: 4 oficiais (3 `Core*` + `DatabaseSeeder` no-op) e **16 legados**

| Seeder | Classe | Papel hoje |
|---|---|---|
| `CoreProvisionSeeder` | **S** (com ressalva **F**) | **Único caminho de provisionamento** — invocado por `gpros:provision-core`; cria planos, módulos, serviço contratável `comercial`, templates de perfil, empresa de teste, grupo admin, usuário admin e vínculos. **Ressalva:** grava `plans` com métricas herdadas de Facilities (`max_employees`/`max_users`) → conteúdo **F** dentro de fluxo **S** |
| `CoreModuleSeeder` | **S** (com ressalva **F**) | Árvore de módulos/menu + funcionalidades (§4.3). **Idempotente** por `slug`. **Ressalva:** mantém rótulos/ícones herdados e a funcionalidade `clients.enderecos` (0 usos) |
| `CoreAvailableServicesSeeder` | **S** | Serviços contratáveis disponíveis (fonte do `company.services`) — apenas `comercial` (`is_required`) |
| `DatabaseSeeder` | **S (no-op)** | Vazio de propósito — a R1 removeu o encadeamento de seeders legados; o docblock dele é a **lista canônica dos 16 seeders legados** preservados |
| `AvailableServicesSeeder`, `ServiceSeeder`, `PlanSeeder`, `GroupSeeder`, `GroupTemplateSeeder`, `GroupModulePermissionSeeder`, `GroupModulePermissionFixSeeder`, `ModuleSeeder`, `ModuleFunctionalitySeeder`, `ModuleFixSeeder`, `ClientSegmentSeeder`, `CompanySeeder`, `MasterCompanySeeder`, `UserSeeder`, `UserCompanyAccessSeeder`, **`RoleSeeder`** | **F/X — funcional herdado / resíduo executável** | **16 seeders legados** do projeto-base (contagem corrigida na R1; a AUD-02 registrava “18” e “14” em pontos diferentes, omitindo `RoleSeeder`). A lista nominal é a do próprio `DatabaseSeeder::run()` (docblock), hoje **no-op**. `GroupTemplateSeeder` e `ClientSegmentSeeder` ainda têm uso indireto (templates de perfil e segmentos comerciais → **F**); `ServiceSeeder` (Limpeza/Portaria/Segurança…) e `RoleSeeder` (Vigilante/Porteiro/Recepcionista) gravam **catálogo de Facilities** → **F**; os demais são destrutivos/herdados ou inertes no fluxo oficial → **X/D** |

**Risco medido:** existem **duas famílias de seeders** descrevendo o mesmo catálogo de módulos (`ModuleSeeder`/`ModuleFunctionalitySeeder` × `CoreModuleSeeder`). Só a família `Core*` é executada pelo provisionamento oficial; a outra permanece no repositório como **resíduo executável** (classe **D**, risco R9 da AUD-01).

### 4.3 Árvore de módulos/permissões seedada (fonte: `CoreModuleSeeder`)

| Nível | Itens | Telas associadas |
|---|---|---|
| 1–2 (menus) | Dashboard → `/comercial/clientes` · Comercial (pai) · Clientes → `/comercial/clientes` · **Demandas comerciais → `/comercial/demandas`** · ADM SaaS (pai) · Usuários → `/usuarios` · Configurações → `/configuracoes` · Cpainel (pai) · Gerenciar Empresas → `/cpanel/companies` · Configurações Globais → `/cpanel/settings` | 6 folhas com rota |
| 3 (funcionalidades) | `clients.cadastro`, `clients.contatos`, **`clients.enderecos`**, `demands.levantamento`, `users.cadastro`, `users.perfis`, `settings.empresa`, `settings.cnpjs`, `settings.parametros` | permissões dos gates |
| Uso real | **65** rotas consomem `module.permission`; **todas** apontam para uma destas 9 funcionalidades | §1.1 |
| **Divergências (D/E)** | (a) **`clients.enderecos`** é seedada mas tem **0 usos** e nenhuma rota/tela (o `ClientAddressController` não está registrado); (b) **`/perfis`** (telas 21 e 22) **não** está na árvore de menu, apesar de `users.perfis` ser amplamente usada; (c) `settings.parametros` (“Parâmetros operacionais”) governa **também** o catálogo de serviços de proposta (§2.6) | — |
| Rótulos legados | “Parâmetros operacionais”, ícones `banknotes`/`chart-bar`/`server`/`sliders`, `role_required` `admin`/`superadmin` | **B** |

### 4.4 Bootstrap e gates — **S** (estrutura; conteúdo herdado tratado em §9.3/§9.5)

- Descoberta de rotas: `glob(app_path('Modules/*/Routes/api.php'))` com validação de caminho; **exceção** `Diagnostic` (§2.6, **E**).
- Aliases de middleware em `bootstrap/app.php`: `token.expiration`, `company.context`, `password.changed`, `module.permission`, `superadmin`, `company.admin`, `admin`.
- `EnsureModulePermission` valida `module.permission:<slug>,<action>` contra o `company_id` do contexto — cobre os 65 usos sem consultar tabela de rotas (custo O(1) por grupo cacheado).
- **Sem gate de papel:** as 9 rotas listadas em §2.6 são pré-tenant/identidade — coerente, exceto `company/cnpj*`.


## 5. Específico GPROS Gráfica — o que está **realmente** implementado (corrigido na R1)

**Correção R1 (§3.2 da SPEC de revisão):** a auditoria original afirmou que existiam **“duas”** capacidades com evidência de “nova + aprovada + em uso” — M4.1 e o **fluxo comercial de proposta**. Essa segunda **não** se sustenta: os documentos que a embasavam (`docs/m2_4_fronteiras_dominio.md`, `docs/m2_5_desacoplamento_comercial.md`, `DOMAIN_MODEL.md`, `ClientCreationTest`) são, respectivamente, **análise de fronteiras**, **relatório de desacoplamento** e **teste de código herdado** — nenhum é SPEC de desenvolvimento da Gráfica. Pela regra de prova da R1 (§0.3), **somente M4.1** qualifica como implementação nova aprovada. O fluxo comercial de proposta passa a **F — módulo funcional herdado** (§9.2).

Continuam válidas como **estrutura** (S) as capacidades M3.x/GRAF-COR, que não são módulos de negócio. O resto do específico Gráfica está modelado em relatórios, mas **sem artefato executável**.

| # | Capacidade | Classe R1 | Evidências (rota → gate → dados → tela → prova) |
|---|---|---|---|
| C1 | **Levantamento de Necessidade (M4.1)** | **N** ✅ | `api/v1/demands*` (6 rotas) → `demands.levantamento,{view,create,update}` → `commercial_demands` (`2026_10_12_162929`) + `CoreModuleSeeder` → `comercial/demandas/page.tsx` com `DataGrid`+`AuditFooter` → `tests/Feature/CommercialDemandsTest.php` + **`docs/reports/M4.1-relatorio-entrega.md`** (SPEC M4.1; §11 = critérios de aceite × evidência) |
| C2 | **Fluxo comercial de proposta** (cliente → contatos → serviços → proposta) | **F — herdado** ❌ (era **C**) | `api/v1/clients*`, `client-contacts*`, `client-segments*`, `client-occurrences*`, `client-proposals*`, `services*` → gates `clients.cadastro`/`clients.contatos`/`settings.parametros` → telas `comercial/clientes` e `comercial/clientes/[clientId]` (`ServiceCardBuilder`, `DataGrid`). **Lastro apenas em documentos de fronteira/desacoplamento e teste de código herdado** → não é aprovação de desenvolvimento conforme SPEC da Gráfica; a persistência (`clients`, `client_proposals`, `client_proposal_items`) **já nasce** no caminho operacional como cópia do projeto-base |
| C3 | **Provisionamento SaaS operacional (M3.2)** | **S** ✅ | `gpros:provision-core` → `CoreProvisionSeeder` + `CoreModuleSeeder` + `CoreAvailableServicesSeeder` → credenciais fora do repositório (`0600`) → `CoreSaasBootstrapTest`, `DatabaseSeederNeutralizationTest`, `CoreMigrationPathsTest` (ressalva de conteúdo herdado em `plans`, §9.5) |
| C4 | **Menu/página dinâmicos por permissão** | **S** ✅ | `GET api/v1/me/modules` + `GET api/v1/modules` → `menuService` → `Sidebar` → `Sidebar.tsx:126` |
| C5 | **CNPJs vinculados à empresa** | **M** ⚠️ (era **C/A**) | `api/v1/empresas/{id}/documents*` → `settings.cnpjs` → `CompanyDocumentModal`/`CompanyDocumentsTab` → `CompanyDocumentTest`. Estrutura multi-CNPJ/tenant = **S**; permanecem **D/X** o par `company/cnpj/{cnpj}` e `company/check-cnpj` **sem gate de permissão** (§6.3) e a exposição do CNPJ sob “Parâmetros operacionais” (conteúdo herdado, §2.5) |
| C6 | **Segmentos e grupos de clientes** | **F — herdado** ❌ (era **C/A**) | `client-segments*`, `StoreClientGroupRequest`, `ClientGroupService`, `registration_type = group` → `commercial/clientes` (card “Grupo”) → `ClientCreationTest`. Segmentação (`client_segments`, `client_groups`) vem do projeto-base e **não** tem SPEC da Gráfica; o teste citado é de código herdado. Ainda: `ClientGroupController` existe **sem rota registrada** (§2.1, §6.3) |
| C7 | **Trilha de auditoria por registro** | **S** ✅ | `AuditFooter` nas duas telas Gráfica + `tests/tests/audit_log_smoke.php` |
| — | **Não implementados (X/E)** | **X** | **Operacional > Implantação** — modelado em `docs/reports/T2.1_CONSOLIDACAO_MODELAGEM_IMPLANTACAO.md` e `T3_MODELAGEM_FISICA_IMPLANTACAO.md`, mas **não existe**: módulo `Operational`, rotas `/implantations`, tabelas ou telas neste repositório (grep em `backend/app` e `backend/database/migrations-core` só encontra o **status** `em_implantacao`/`implantado` do cliente); **Oportunidades**, **Kanban** (como módulo) e **M4.2** — o único registro é “**Não iniciar Kanban ou M4.2**” (`GRAF-COR-R2-D-relatorio-entrega.md:419`) |

Observação de proveniência: o histórico do `AGENTS.md` do workspace descreve a publicação do módulo **Operacional > Implantação** em `https://github.com/douglasjones/facilities-saas.git`. Esse conteúdo **não é este produto** — o `gpros-grafica` tem 8 módulos (§2.1) e nenhuma rota de implantação, o que confirma a conclusão de C/E acima.


## 6. Herança operante (**F/B**), resíduo (**D**) e não comprovado (**X**) — lista nominal

### 6.1 Classe **F/B** — legado herdado que ainda opera (decisão de produto, não remoção cega)

**Nota R1:** os itens abaixo eram “classe B” (herança operante). Na taxonomia R1 são **F — módulo/conteúdo funcional herdado** (§0.3). Pela decisão do Gestor (§0.1), **nenhum** item desta lista pode ser tratado como “funcionalidade aprovada do produto Gráfica”: a operação continua **inalterada** nesta revisão, mas o destino de cada item é **isolar, substituir ou remover com lastro** (§9.7).

| Item | Caminho | Por que é herdado (**F**) e não pode contar como funcionalidade aprovada |
|---|---|---|
| Listagem de clientes em quadro de etapas | `frontend/app/(main)/comercial/clientes/page.tsx` + `ClientesKanban.module.css` | Pipeline de 7 etapas herdado (`prospeccao…cancelado`), sem aderência declarada ao grão Gráfica |
| Parâmetros operacionais (ponto/folha/facial/geolocalização) | `CompanySettingsController`, `UpdateCompanySettingsRequest`, `companies.settings`, `companies.payroll_start_day`, `configuracoes/page.tsx`, `companySettingsService.ts` | Domínio Facilities exposto na UI Gráfica (§2.5) |
| Limites de plano por “funcionários” | `migrations-core/2026_05_02_143500_create_plans_table.php` (`max_employees`, `max_users`) + Cpainel | Métrica de Facilities |
| Cpainel de empresas | `cpanel/**`, `CompanyForm.tsx` (1037 linhas) | Vocabulário e campos herdados |
| Menus/rótulos/ícones | `CoreModuleSeeder` (`banknotes`, `chart-bar`, `server`, `sliders`, `role_required`) e `Sidebar.iconMap` (`/relatorios`, `/financeiro`) | Aparência herdada; `iconMap` aponta para telas que não existem |
| Segmentos de cliente | `ClientSegmentSeeder`, `client-segments*` | Existe no domínio original; sem validação de aderência ao Gráfica |
| Filtro de gate do catálogo | `/services` sob `settings.parametros` | Acoplamento herdado (§2.6) |
| **16** seeders legados | `database/seeders/*` (exceto os 3 `Core*` + `DatabaseSeeder`) | Duas famílias de catálogo de módulos (§4.2); contagem corrigida na R1 |

### 6.2 Classe **D** — resíduo (0 função no produto; candidato a remoção)

| Categoria | Itens (caminho) |
|---|---|
| Backend | `ClientProposal::TYPE_CONTRACT` + `isContract()` + rótulo `'Contrato'` (`app/Modules/Clients/Models/ClientProposal.php:50,124,160`) · `ClientService::validateContractClosing()` (`ClientService.php:214`) · docblock “proposal or contract” (`ProposalService.php:47`) · **seeders legados ainda provisionam o domínio extinto**: `ModuleSeeder.php:25` (módulo `contracts`, rota `/contracts`), `ModuleFunctionalitySeeder.php:20-23` (`contracts.cadastro`, `contracts.servicos`, `contracts.aditivos`), `ModuleFixSeeder.php:67` (`contracts => /comercial/contratos`) — enquanto `CoreModuleSeeder.php:26-30` declara explicitamente que “nenhum registro `contracts*` é provisionado por este seeder” · migration inerte `2026_09_04_120000_normalize_contract_status_case.php` no caminho operacional |
| Frontend — páginas stub | `(auth)/esqueci-senha/page.tsx` (11) · `(main)/comercial/oportunidades/page.tsx` (11) · `(main)/analytics/page.tsx` (7) · `(main)/adm/controle/page.tsx` (15) · `(main)/adm/controle/modulos/page.tsx` (14) · `(main)/financeiro/{contas,contas-a-pagar,plano-contas,contas-bancarias}/page.tsx` (7–11) |
| Frontend — duplicação/alias | `(main)/cpanel/companies/page.tsx` (re-export de 1 linha) |
| Frontend — componentes órfãos | `ui/Table.tsx` (118, já delega a `DataGrid`) · `ui/Dialog.tsx` (91) · `ui/SearchableMultiSelect.tsx` (132) · `shared/Breadcrumb.tsx` (30) · `shared/Navbar.tsx` (**0 bytes**) · `clients/ContactForm.tsx` (106) · `clients/ClientForm.tsx` (10, stub “sendo reconstruído”) · `feedback/{EmptyState,ErrorState,SuccessToast}.tsx` (+ `Feedback.module.css`) · `forms/CepAutoFillInput.tsx` (97) · `proposals/{ServiceCard,ServiceAddForm,ServiceSummaryBar}.tsx` · `test/DynamicMenuTest.tsx` (61, com `console.log`) |
| Frontend — services/hooks vazios ou órfãos | `services/financialService.ts` (0) · `services/commercialService.ts` (0) · `services/auditLogService.ts` · `services/clientAddressService.ts` · `services/companyService.ts` · `hooks/useComercial.ts` (0) |
| Estilo herdado | `frontend/styles/ui-kit.css`: camada completa de tabela CSS (`.table-card`, `.table-toolbar`, `.table-footer`, `.clients-table*`, `table{…}`) coexistindo com o padrão `DataGrid` |
| Testes de boilerplate | `tests/Feature/ExampleTest.php` · `tests/Unit/ExampleTest.php` · scripts `tests/tests/{audit_log,auth_password_migration}_smoke.php` em diretório fora do padrão |
| Documentação | `docs/reports/{DEMO_FLOW,DEMO_SUPERVISOR_FLOW,CHECKPOINT_2026-03-08_T17_SUPERVISORES,T17_CONSOLIDACAO_ESTRUTURAL_OPERACIONAL}.md` (linhagem Facilities) · `migrations-core/README.md` desatualizado (58 × 60, §4.1) |

### 6.3 Classe **X** (antes “E”) — existe, sem uso comprovado e sem lastro suficiente (decisão pendente)

| Item | Caminho | Pergunta de decisão |
|---|---|---|
| Módulo `Diagnostic` + rota `GET api/v1/diagnostic` (gate `admin`) | `app/Modules/Diagnostic/Controllers/DiagnosticController.php`, registro em `routes/api.php` | Manter como ferramenta de plataforma (documentar) ou remover? É a **única** exceção ao padrão de descoberta de rotas |
| `ClientAddressController` sem rota | `app/Modules/Clients/Controllers/ClientAddressController.php` | Implementar endereços (com `clients.enderecos`) ou remover controller + service? |
| Funcionalidade `clients.enderecos` seedada com 0 usos | `CoreModuleSeeder::FUNCTIONALITIES` | Idem acima |
| `company/cnpj/{cnpj}` e `company/check-cnpj` sem gate | `app/Modules/Company/Routes/api.php` | Qual permissão deve governar a consulta de CNPJ (hoje só `auth` + `company.context`)? |
| `moduleService` + `DynamicMenuTest` (cadeia órfã) | `services/moduleService.ts`, `components/test/DynamicMenuTest.tsx` | Remover ou transformar em tela de diagnóstico oficial |
| Tela `/perfis` fora da árvore de menu | `app/(main)/perfis/**` + `CoreModuleSeeder` | `users.perfis` existe, mas não há item de menu: é acesso por link direto intencional? |
| Catálogo de serviços sob “Parâmetros operacionais” | `Settings/Controllers/ServiceController.php` | Criar funcionalidade própria (ex.: `settings.servicos`) ou manter? |
| `CompanySettingsController` sem teste de aderência | `tests/Feature/CompanySettingsTest.php` cobre contrato, não o domínio | Aceitar ponto/folha/facial como escopo Gráfica ou substituir parâmetros? |
| Implantação/Operacional, Oportunidades, Kanban (módulo), M4.2 | `docs/reports/T2.1`, `T3`, `GRAF-COR-R2-D` | Confirmar que seguem fora de escopo/roadmap ativo |


## 7. Aderência aos padrões obrigatórios do workspace

### 7.1 Grids (`docs/FRONTEND_GRID_STANDARD.md` + `AGENTS.md`) — **parcialmente conforme**

| Regra | Situação medida | Veredito |
|---|---|---|
| `DataGrid` é o padrão de grids | `components/ui/DataGrid.tsx` (277 linhas) existe e é o único grid tabular componentizado | ✅ |
| `Table.tsx` só como compatibilidade, convergindo para `DataGrid` | `ui/Table.tsx:2` **já importa** `DataGrid`; **0 consumidores** | ✅ convergido; ⚠️ arquivo pode sair |
| Proibido criar `<table>` inline em telas de negócio | **8 arquivos com `<table>` inline**: `configuracoes/page.tsx`, `cpanel/empresas/page.tsx`, `cpanel/page.tsx`, `cpanel/settings/profiles/page.tsx`, `perfis/page.tsx`, `usuarios/page.tsx`, `cpanel/CompanyDocumentsTab.tsx`, `permissions/PermissionMatrixEditor.tsx` (`DataGrid.tsx` é a nona ocorrência, legítima) | ❌ **violação** |
| Prioridade de migração: 1) grids de clientes → 2) grids operacionais/administrativos → 3) auxiliares | O item 1 foi **parcialmente** endereçado: contatos de cliente e demandas usam `DataGrid`, mas a **listagem principal de clientes é um quadro de etapas** e os grids administrativos (usuários, perfis, cpanel) seguem em `<table>` inline | ❌ **prioridade 1 e 2 abertas** |
| Exceção: construtor de proposta | `ServiceCardBuilder` fora da regra | ✅ |
| Detalhe adicional | `frontend/styles/ui-kit.css` carrega uma **camada CSS de tabela paralela** (`.table-card`, `.table-toolbar`, `.table-footer`, `.clients-table*`, `table{}`) — segunda fonte de verdade visual para grids | ⚠️ **D** |

Cobertura de grid por tela: `DataGrid` = **2** telas; `<table>` inline = **6** telas + **2** componentes; quadro de etapas = **1** tela.

### 7.2 Navegação interna (`docs/FRONTEND_INTERNAL_NAV_STANDARD.md` + `AGENTS.md`) — **não conforme**

| Regra | Situação medida | Veredito |
|---|---|---|
| O padrão oficial é `cpanel-tabs`/`cpanel-tab` em `frontend/styles/ui-kit.css` | **`cpanel-tab` tem 0 ocorrências em todo o frontend** (e 0 em `docs/template/**`); `frontend/styles/ui-kit.css` (1448 linhas, importado em `app/layout.tsx:3`) **não contém nenhum estilo de aba** — nem `cpanel-tab`, nem o `kit-tab` usado pelo template de referência `gpros-ui-kit-gpros-v2.html` | ❌ **padrão inexistente na base** |
| Aba ativa com fundo preenchido/acento | Implementado de forma própria por `components/ui/Tabs.tsx` + `Tabs.module.css`, consumido por **6** telas (`clientes/[clientId]`, `configuracoes`, `perfis`, `perfis/[id]`, `usuarios`, `CpanelCompanyEditor`) | ⚠️ funcional, porém **segundo padrão** |
| Não criar estilos paralelos quando o caso couber no `cpanel-tab` | Enquanto `cpanel-tab` não existir, qualquer aba nova obriga um estilo paralelo | ❌ |
| Exceção: construtor de proposta | — | ✅ |

Conclusão de conformidade: a regra atual **não é executável como está** (manda reutilizar um componente que não existe no repositório). A ação mínima é **implementar `cpanel-tabs`/`cpanel-tab` em `frontend/styles/ui-kit.css`** e migrar as 6 telas de `Tabs.tsx`; alternativamente, **atualizar a regra** para apontar `components/ui/Tabs.tsx` como padrão oficial. Este relatório **não** escolhe entre as duas — é decisão de produto/arquitetura (§8, pendência **P-1**).

### 7.3 Migrations, seeders e provisionamento (SPEC M3.2) — **conforme, com 1 deriva**

| Regra | Situação | Veredito |
|---|---|---|
| Caminho operacional é `database/migrations-core` | 60 migrations no diretório; `migrate` sem `--path` executado por comandos sobrescritos (`app/Console/Commands/Migrations/`) | ✅ |
| `database/migrations` congelado e bloqueado | 87 migrations intactas; `CoreMigrationPaths::LEGACY_REFUSED_MESSAGE` | ✅ |
| Uma única via de criação (`make:migration` grava no core) | Confirmado; **nenhum** arquivo novo do produto existe nos dois diretórios | ✅ |
| Provisionamento por `gpros:provision-core`, idempotente, só em local/dev/testing | `ProvisionCoreCommand` + `CoreProvisionSeeder`; credenciais aleatórias fora do repositório (`0600`) | ✅ |
| Seeders legados coexistem | **16** seeders legados ainda descrevem módulos (`ModuleSeeder`, `ModuleFunctionalitySeeder`, `ModuleFixSeeder`, incl. `contracts`) — contagem corrigida na R1 | ⚠️ **D/X** |
| Documentação do diretório | README declara 58 migrations; árvore tem 60 | ⚠️ **D** |

### 7.4 Autorização — **conforme no núcleo, com 2 lacunas**

| Item | Situação | Veredito |
|---|---|---|
| Toda rota de negócio protegida | 93 de 102 rotas têm gate de módulo/papel; as 9 restantes são identidade/pré-tenant (5) ou APIs de apoio autenticadas (4) | ✅ |
| Gate por empresa (`company_id`) | `company.context` presente em todas as rotas de negócio; `EnsureModulePermission` resolve permissão pelo contexto | ✅ |
| Correção R3-B | `company/services` com `company.admin` (2/2 rotas) | ✅ |
| Lacuna 1 | `company/cnpj/{cnpj}` e `company/check-cnpj` **sem** gate de módulo | ⚠️ **X** |
| Lacuna 2 | `Diagnostic` registrado fora do padrão de descoberta de rotas, sem teste | ⚠️ **X** |
| Testes de autorização | `CompanyServiceAuthorizationTest`, `PermissionsModuleTest`, `AuthModuleTest`, `CoreSaasBootstrapTest` | ✅ |

### 7.5 Cobertura de testes em relação ao inventário

| Coberto (por teste real) | Descoberto |
|---|---|
| Bootstrap SaaS, migrations-core, neutralização do `DatabaseSeeder` (`CoreSaasBootstrapTest`, `DatabaseSeederNeutralizationTest`, `CoreMigrationPathsTest`) | **`Diagnostic`** (nenhum teste) |
| Auth/Reset de senha | **`CompanySettingsController`** — contrato coberto, **domínio não validado** (§2.5) |
| Clientes/propostas, Demandas (M4.1), Company (perfil/documentos/serviços/parâmetros), Cpainel (empresa/templates), Permissões, remoção de Contratos | **9 páginas stub** e **30 artefatos órfãos de frontend** (nenhum teste de “tela morta” existe) |
| Estrutura do núcleo (`CoreContractStructureTest`) | **Ausência de teste** que impeça novo `<table>` inline ou novo service sem consumidor |


## 8. Consolidado por classe (**S/F/N/M/X** na R1; A–E em §8.1), pendências de decisão e encerramento

### 8.1 Números-chave do repositório — leitura **AUD-02** (superada; a leitura vigente é a **§8.1.1** da R1)

| Dimensão | Total | **A** | **B** | **C** | **D** | **E** |
|---|---|---|---|---|---|---|
| Módulos backend (classe principal) | **8** | 6 (`Auth`, `Clients`, `Company`, `Cpanel`, `Permissions`, `Settings`* ) | 0 (B aparece **dentro** de `Clients`/`Company`/`Settings`) | 1 (`Demands` — M4.1) | 0 (resíduos D **dentro** de `Clients`) | 1 (`Diagnostic`) |
| Rotas `api/v1` | **102** | 93 com gate (65 `module.permission` + 25 `superadmin` + 2 `company.admin` + 1 `admin`) | — | 6 (`demands.levantamento`) | — | 9 sem gate (5 identidade + 4 apoio, 2 delas **E**) |
| Páginas de frontend | **31** | 17 | 1 | 1 | **9** (29%) — na contagem R1: **10 D = 32 %** (9 stubs + alias `cpanel/companies`, §3.1/G-7) | — |
| Componentes | **43** | 17 | 9 (B e A/B) | 2 (A/C) | **15** (35%) | — |
| Services | **28** | 21 (A e A/B) | — | 1 | **5** (18%) | 1 (`moduleService`, cadeia órfã) |
| Migrations operacionais | **60** | 57 (M3.1) + 1 infra | — | 1 (M4.1) | 1 (R2-D) | — |
| Seeders | **20** | 4 (`Core*` + `DatabaseSeeder`) | 2 (`GroupTemplate`, `ClientSegment`) | — | **14** | — |
| Testes | **22 arquivos** | 17 classes reais (15 Feature + 2 Unit) | — | 1 (`CommercialDemandsTest`) | 2 (`ExampleTest`) + 2 smokes ad-hoc | — |

\* `Clients`, `Company` e `Settings` são **A com bolsões B/D** (§2.4, §2.5, §2.6) — a classe principal permanece **A** porque a função central está aprovada e em uso.

**Leitura executiva (AUD-02 — corrigida na R1):** ~~o núcleo SaaS e o fluxo comercial estão aderentes~~. Na leitura vigente (§8.1.1), **aderente é a estrutura (S)**: autorização (91 % das rotas com gate), migrations num caminho único autorizado, provisionamento idempotente e a entrega **M4.1** (rota+permissão+tabela+tela+teste). O **fluxo comercial de cliente/proposta NÃO é funcionalidade aprovada** — é herança (F) em operação (§5/§9.2). O passivo está concentrado à **direita**: **29 % das telas** (**R1: 10 páginas `D` = 32 %**, sendo 9 stubs + 1 alias — §3.1/G-7) e **35 % dos componentes** são resíduo ou stub herdados do projeto-base, e o **padrão obrigatório de navegação interna não existe no código** (§7.2).

\* **Footnote AUD-02 — não usar (corrigido na R1):** `Clients`, `Company` e `Settings` **não** são “A com bolsões B/D”. `Clients` é **F** (módulo funcional herdado), `Settings` é **F/M** (conteúdo herdado dentro de estrutura) e `Company`/`Cpanel`/`Permissions` são **M**. Só `Auth` é **S** sem ressalva funcional. Ver §8.1.1 e §9.2.

### 8.1.1 Números-chave na taxonomia vigente (S/F/N/M/X) — **R1**

| Dimensão | Total | **S — Core SaaS** (reutilizável) | **F — herdado** (não reutilizável) | **N — novo Gráfica** | **M — misto** | **X — sem prova** |
|---|---|---|---|---|---|---|
| Módulos backend | **8** | **1** — `Auth` | **1** — `Clients` (31 arquivos / 3.007 linhas PHP, 30 rotas) | **1** — `Demands` (M4.1) | **4** — `Company`, `Cpanel`, `Permissions`, `Settings` | **1** — `Diagnostic` |
| Rotas `api/v1` | **102** | **98** protegidas por infraestrutura de autorização (65 `module.permission` + 25 `superadmin` + 2 `company.admin` + 1 `admin` + 5 identidade) | 65 `module.permission` **governam hoje** funcionalidade herdada (`clients*`, `client-*`, `client-proposals*`, `services`, `settings.parametros`, `clients.enderecos` 0 usos) | **6** — `demands.levantamento` | 2 `company.admin` + `documents` (fronteira estrutural × conteúdo herdado) | **4** de apoio **sem gate** (2 delas `X` explícitas: CNPJ e `Diagnostic`) |
| Migrations operacionais | **60** | ~27 de estrutura Core | ~20 funcionais do comércio herdado | **1** — `create_commercial_demands_table` | 1 — multa/remoção R2-D (correção estrutural) | 12 arquivos `*contract*` preservados de propósito (§4.1) |
| Seeders | **20** | **4** — 3 `Core*` + `DatabaseSeeder` (no-op; com ressalva **F** em `plans`) | **4** — `GroupTemplateSeeder`, `ClientSegmentSeeder`, `ServiceSeeder`, `RoleSeeder` | — | — | **12** legados destrutivos/inertes (antes contados como “14/18”) |
| Páginas frontend | **31** | **14** — `app/page.tsx`, `(auth)/login`, `(auth)/change-password`, `cpanel/**` (6), `perfis/**` (2), `usuarios/**` (2) | **2** — `comercial/clientes` (quadro de etapas herdado) e `comercial/clientes/[clientId]` (tela-âncora de cliente/proposta/serviços) | **1** — `comercial/demandas` (M4.1) | **4** — `configuracoes`, `configuracoes/empresa`, `configuracoes/cnpj/novo`, `configuracoes/cnpj/[id]` | **0** — as demais **10** são **D** (stub/alias); ver §3.1 |
| Componentes | **43** | **20** — kit `ui/**`, `shared/{AuditFooter,ForbiddenAccess,StatusBadge}`, `layout/**`, `PermissionMatrixEditor`, `TemporaryCredentialsModal`, `feedback/Loading` | **3** — `clients/CnpjLookupField`, `clients/CepLookupField`, `proposals/ServiceCardBuilder` (+`types`/`utils`) | — | **5** — `cpanel/{CompanyForm,CpanelCompanyEditor,CompanyDocumentsTab,CompanyDocumentModal}`, `forms/CnpjLookupField` | **0** — os demais **15** são **D** (§3.2) |
| Services (frontend) | **28** | **14** — `api`, `authService`, `cnpj*` (3), `cepService`, `companyDocumentService`, `companyProfileService`, `cpanelCompanyService`, `groupService`, `groupTemplateService`, `menuService`, `settingsPermissionService`, `userService` | **7** — `clientService`, `clientContactService`, `clientOccurrenceService`, `clientSegmentService`, `proposalService`, `serviceCatalogService`, `companySettingsService` | **1** — `commercialDemandService` | — | **1** — `moduleService` (cadeia órfã) + **5** **D** (§3.3) |
| Services (frontend) | **28** | 21 | — | **1** — `commercialDemandService` | — | **5** (18 %) + `moduleService` (cadeia órfã) |
| Testes | **22 arquivos** | 17 classes reais (15 Feature + 2 Unit) | cobrem herança (`ClientCreationTest`, `ClientProposalTest`) | **1** — `CommercialDemandsTest` | — | 2 `ExampleTest` + 2 smokes ad-hoc |

**Leitura R1 (substitui a de §8.1):** o que o produto pode **reutilizar** é a **estrutura** (S): tenant/empresa, usuários, autenticação, autorização/menu por empresa, auditoria, migrations-core, provisionamento. O que existe como **domínio de negócio** é, quase integralmente, **herança (F)**: o fluxo comercial de cliente/proposta/serviços/segmentos e os parâmetros “operacionais” de Facilities. O que existe de **novo** é **1 módulo** (M4.1). **Nenhum** item F autoriza reaproveitamento funcional (§9.2/§9.3).

### 8.2 Pendências de decisão (nenhuma pode ser resolvida por código sem decisão de produto)

| ID | Pendência | Classe | Impacto se ignorada | Evidência |
|---|---|---|---|---|
| **P-1** | `cpanel-tabs`/`cpanel-tab` **não existem**: implementar o padrão em `ui-kit.css` **ou** repontar o padrão oficial para `components/ui/Tabs.tsx` | Regra × código | Toda tela nova de abas reforça um segundo padrão e a regra permanece inexecutável | §7.2 |
| **P-2** | Parâmetros operacionais (ponto/folha/facial/geolocalização) na UI Gráfica: manter, renomear ou substituir | **F** | Domínio de outro produto exposto ao cliente final | §2.5 |
| **P-3** | 9 páginas stub (`financeiro` ×4, `analytics`, `oportunidades`, `adm/controle` ×2, `esqueci-senha`): implementar agora, esconder do menu ou remover | **D** | Expectativa de recurso inexistente; manutenção de rotas sem API | §6.2 |
| **P-4** | `clients.enderecos` + `ClientAddressController` + `clientAddressService`: implementar ou remover os três | **X/D** | Endereços inacessíveis por API, cliente HTTP morto | §6.3 |
| **P-5** | Seeders legados (`ModuleSeeder`, `ModuleFunctionalitySeeder`, `ModuleFixSeeder`, inclusive `contracts`) e `ModuleFixSeeder`/`AvailableServicesSeeder`: remover definitivamente | **D** | Reintrodução do domínio Contratos por execução acidental de seeder legado | §6.2 |
| **P-6** | Módulo `Diagnostic`: documentar como ferramenta de plataforma (e alinhar ao padrão de descoberta de rotas) ou remover | **X** | Exceção estrutural permanente, sem teste | §2.6 |
| **P-7** | Gate de `company/cnpj/{cnpj}` e `company/check-cnpj` | **X** | Consulta de CNPJ sem permissão dedicada | §2.6 |
| **P-8** | Catálogo de serviços sob `settings.parametros` e `/perfis` fora do menu | **X** | Gate semântico incorreto e tela fora da navegação oficial | §2.6, §4.3 |
| **P-9** | Resíduos de Contratos no domínio de propostas (`TYPE_CONTRACT`, `validateContractClosing`, rótulos “Contrato”) | **D** | Linguagem de domínio extinto reaparecendo na UI | §2.4 |
| **P-10** | `migrations-core/README.md` (58 × 60) e `CompanySettingsController` sem teste de domínio | **D** | Documentação divergente do banco real | §4.1, §7.5 |
| **P-11** | Confirmar que **Implantação/Operacional**, **Oportunidades**, **Kanban (módulo)** e **M4.2** seguem fora do escopo ativo | **X** | Retrabalho de modelagem já documentado (T2.1/T3) sem implementação | §5 |


### 8.3 Riscos residuais (ordenados por severidade)

| # | Risco | Probabilidade | Impacto | Mitigação mínima |
|---|---|---|---|---|
| R-1 | **Execução acidental de seeder legado** reintroduz o domínio Contratos (`contracts`, `/comercial/contratos`, `contracts.*`) em ambiente novo | Média | Alto — desfaz R2-D | Remover/neutralizar os **16** seeders legados — 12 sem função e 4 de catálogo herdado (`ServiceSeeder`, `RoleSeeder`, `GroupTemplateSeeder`, `ClientSegmentSeeder`), com decisão prévia sobre estes 4 (P-5 + §9.5) |
| R-2 | **Nova tela de abas consolidando um segundo padrão** de navegação | Alta (regra inexecutável) | Médio — dívida visual crescente | Resolver P-1 |
| R-3 | **Novo `<table>` inline** em telas administrativas (8 ocorrências hoje; nenhum teste impede) | Alta | Médio | Migrar prioridades 1–2 do `FRONTEND_GRID_STANDARD` + teste de guarda |
| R-4 | **Documentação divergente do banco** (`README` 58 × 60) induz provisionamento/validação errados | Média | Médio | Atualizar README (P-10) |
| R-5 | **Telas stub acessíveis** geram expectativa de recurso inexistente ao cliente | Média | Médio/Baixo | P-3 |
| R-6 | `CodeGraph` desatualizado (294 arquivos indexados × 582 rastreados na árvore) dificulta análises de impacto | Alta | Baixo/Médio | `codegraph sync` antes da próxima auditoria |

### 8.4 Escopo, método e limitações

- **Método:** `route:list --json` (106 rotas) processado por script auxiliar fora do repositório (`/tmp/graf_aud02_counts.py`, `/tmp/graf_aud02_orphans.py`, `/tmp/graf_aud02_components.py`); leitura direta de módulos, seeders, migrations, testes e frontend; **CodeGraph** via CLI (`status` + `explore`) com contingência registrada (§0.1). Nenhuma conclusão depende de execução de teste, migration, seeder ou container.
- **Limitações assumidas:** (a) “uso comprovado” foi medido por **referência estática** (rota registrada, import, consumidor), não por tráfego real em produção; (b) o índice do CodeGraph não cobre os arquivos mais recentes; (c) o `git status` tem **39 entradas não commitadas** (20 não rastreadas, 13 modificadas, 6 deletadas, incluindo a remoção de Contratos da R2-D), portanto a classificação reflete a **árvore de trabalho**, não o commit `06ed875`; (d) `git log` mostra `origin/main` em `f2af7b1` — o trabalho local (M2.10–M4.1) **ainda não foi publicado**.
- **Fora de escopo (não executado):** qualquer alteração de código, migration, seeder, `.env`, container, execução de `migrate`/`db:seed`, commit ou push. A correção **R2-D-R1 está CANCELADA** e **não deve ser executada**.

### 8.5 Encerramento

**Resultado da auditoria (AUD-02):** de **106 rotas**, **8 módulos backend**, **31 páginas**, **43 componentes**, **28 services**, **60 migrations operacionais** e **20 seeders**, o produto tem **núcleo SaaS aderente** (autorização, migrations-core, provisionamento, M4.1) e **passivo concentrado em frontend herdado** — **9 páginas stub (29 %)** (na contagem R1: **10 páginas `D` = 32 %**, incluindo o alias `cpanel/companies` — §3.1/G-7) e **15 componentes (35 %)** classificados como resíduo, **11 pendências de decisão** abertas e **1 padrão obrigatório (navegação interna) inexistente no código**.

**Resultado da revisão R1 (§9):** a classificação arquitetônica foi **corrigida**. Do núcleo antes descrito como “aderente”, apenas a **estrutura** é reutilizável (**S** = `Auth` + infraestrutura de tenant/autorização/menu/auditoria/migrations/provisionamento). O **fluxo comercial** (clientes, contatos, endereços, segmentos/grupos, ocorrências, propostas/itens, catálogo de serviços) é **domínio funcional herdado — F**, em operação, **sem autorização para reaproveitamento**. O único **novo** é **M4.1**. **Nenhum** item F pode ser reinvocado como funcionalidade aprovada do produto Gráfica (§9.2/§9.3).

**Próximo passo obrigatório (R1):** aprovação deste relatório revisado por **Engenheiro**, **Architect** e **Gerente de Projeto**, com decisão formal sobre **P-1 a P-11** e sobre a **primeira tarefa** recomendada em **§9.7**. Nenhuma correção pode ser iniciada antes disso. As de maior risco continuam sendo **P-5** (seeders legados com `contracts`) e **R-1**.

**STOP — auditoria concluída. Nenhuma alteração de código, migration, seeder ou commit foi realizada neste ciclo.**


## 9. REVISÃO R1 — correção da classificação arquitetônica (SPEC GRAF-AUD-02-R1)

### 9.1 Decisão do Gestor e natureza desta revisão

| Item | Conteúdo |
|---|---|
| Decisão (Gestor) | **Nenhum módulo funcional herdado será reaproveitado no GPROS Gráfica.** A base estrutural do SaaS pode ser preservada; os módulos de negócio devem ser refeitos conforme as SPECs aprovadas da Gráfica |
| Consequência 1 | Código funcionando, testes verdes, migrations existentes e relatórios anteriores **não** comprovam autorização para reaproveitamento funcional |
| Consequência 2 | A taxonomia **A–E** da §0.2 **não** pode ser usada para decisão de escopo — vale a taxonomia **S/F/N/M/X** da §0.3 |
| Consequência 3 | A fronteira aprovado/reprovado passa a ser **estrutura × negócio**, avaliada **por artefato** (§9.3), e **não** por módulo ou pasta |
| Escopo executado | **Documental.** Somente este relatório foi editado. Nenhum arquivo de aplicação, migration, seeder, `.env`, container ou banco; nenhum `migrate`/`db:seed`; nenhum `commit`/`push`/`deploy` |
| Estado de R2-D-R1 | **CANCELADA** — não deve ser executada (§8.4) |
| Insumos | `GRAF-AUD-01-inventario-heranca.md`; `GRAF-AUD-02` (medições de rota → gate → persistência → tela → teste); `M4.1-relatorio-entrega.md`; `GRAF-COR-R2-D-relatorio-entrega.md`; `PRODUCT_BRIEF`/`DOMAIN_MODEL`/`EXECUTION_ROADMAP`; módulos, rotas, seeders, migrations, testes e frontend do repositório |
| Ferramentas de análise | Reuso das medições da AUD-02 + reconferência direta dos pontos que sustentavam a classe **A**; **CodeGraph** por CLI (`codegraph status` → *up to date*; `codegraph explore`) porque o MCP `codegraph_explore` está **indisponível** neste executor (contingência registrada em §0.1) |

### 9.2 Classificação corrigida — de A–E para S/F/N/M/X

**(a) Módulos backend (fonte da correção)**

| Módulo | AUD-02 | R1 | Por que mudou (evidência) |
|---|---|---|---|
| `Auth` | A | **S** ✅ mantido | Somente identidade, sessão, reset de senha, middleware de contexto — nenhuma regra de negócio herdada |
| `Clients` | A | **F** ❌ corrigido | 31 arquivos / **3.007 linhas PHP**, **30 rotas**, 5 controllers; o domínio inteiro (cadastro, contatos, endereços, ocorrências, segmentos, grupos, status/transições, propostas/itens) vem do projeto-base e **não** tem SPEC da Gráfica (§9.6) |
| `Company` | A + B/D | **M** ❌ corrigido | Estrutura de empresa/tenant = **S**; “Parâmetros operacionais” (ponto/folha/facial/geolocalização), CNPJ e catálogo sob `settings.*` = **F** (§2.5) |
| `Cpanel` | A | **M** ❌ corrigido | Administração SaaS/provisionamento = **S**; campos e vocabulário herdados (`plans.max_employees`/`max_users` = “funcionários”, `CompanyForm.tsx` 1.037 linhas) = **F** |
| `Permissions` | A | **M** ❌ corrigido | Autorização/menu por empresa = **S**; `GroupTemplateSeeder`/roles, rótulos e ícones herdados (`banknotes`, `chart-bar`, `server`, `sliders`, `role_required`) e a funcionalidade `clients.enderecos` (0 usos) = **F/D** |
| `Settings` | A + B | **F/M** ❌ corrigido | Catálogo de serviços **das propostas** (`ClientProposalItem` → `Settings\Models\Service`), preso ao gate `settings.parametros`; `ServiceSeeder` (Limpeza/Portaria/Segurança…) e `RoleSeeder` (Vigilante/Porteiro/Recepcionista) gravam catálogo de Facilities (§2.1, §4.2) |
| `Demands` | C | **N** ✅ mantido/confirmado | **Única** implementação com lastro em SPEC da Gráfica (**M4.1**) — porém **depende** de `clients` (§9.4) |
| `Diagnostic` | E | **X** ✅ | 1 controller, 1 rota (`admin`), sem tela, sem teste, registro fora do padrão de descoberta de rotas |

**(b) Capacidades (não módulos) — corrige a §5**

| Capacidade | AUD-02 | R1 |
|---|---|---|
| Levantamento de Necessidade (**M4.1**) | C | **N** ✅ |
| Provisionamento SaaS operacional (M3.2) | C/A | **S** ✅ |
| Menu/página dinâmicos por permissão | C/A | **S** ✅ |
| Trilha de auditoria por registro | C/A | **S** ✅ |
| CNPJs vinculados à empresa | C/A | **M** ⚠️ |
| Fluxo comercial de proposta (cliente → contatos → serviços → proposta) | **C** | **F** ❌ (lastro só em fronteiras/desacoplamento + teste herdado) |
| Segmentos e grupos de clientes | **C/A** | **F** ❌ (domínio do projeto-base, sem SPEC) |
| Operacional > Implantação, Oportunidades, Kanban (módulo), M4.2 | E | **X** ✅ |

**Consequência direta:** a conclusão da AUD-02 de que existiriam **dois** específicos Gráfica “aprovados” (§5) fica **reduzida a um** — **M4.1**.

### 9.3 Fronteira Core × domínio — regra por artefato

A separação **não** pode ser feita “por módulo” nem “por pasta”: aplica-se **artefato a artefato**.

| Tipo de artefato | Regra | Exemplos medidos no repositório |
|---|---|---|
| **Controller / rota** | Só é **S** quando a função é tenancy, identidade, autorização, provisionamento ou auditoria. Regra de negócio ⇒ **F** | `CompanyProfileController` (**S**) × `CompanySettingsController` (carga útil **F**); `DemandController` (**N**) × `ClientProposalController` (**F**) |
| **Request / validação** | Escopo estrutural ⇒ **S**; entidade de negócio ⇒ **F** | `StoreCompanyRequest` (**S**) × `StoreClientProposalRequest` (**F**) |
| **Model / tabela** | Entidade de negócio ⇒ **F**, ainda que “da empresa do SaaS” | `companies`, `users`, `groups`, `modules`, `audit_logs`, `available_services` (**S**) × `clients`, `client_*`, `services`, `roles` (**F**) |
| **Coluna** | Descreve tenancy/identidade/configuração técnica ⇒ **S**; descreve negócio do projeto-base ⇒ **F** | `companies.name/status` (**S**) × `companies.settings`, `companies.payroll_start_day`, `plans.max_employees`, `plans.max_users` (**F**) |
| **Permissão / funcionalidade** | Chave transversal técnica ⇒ **S**; chave que nomeia negócio herdado ⇒ **F** | `users.perfis`, `company.profile` (**S**) × `clients.cadastro`, `clients.contatos`, `clients.enderecos`, `settings.parametros` (**F**) |
| **Rótulo / ícone / menu** | Vocabulário aprovado da Gráfica ⇒ **S**; vocabulário do projeto-base ⇒ **F** | Itens de administração SaaS (**S**) × `banknotes`, `chart-bar`, `server`, `sliders`, `role_required`, `/relatorios`, `/financeiro` (**F**) |
| **Tela / componente** | Administração SaaS, identidade e permissões ⇒ **S**; tela de negócio herdado ⇒ **F** | `cpanel/**`, `perfis/**`, `usuarios/**` (**S**) × `comercial/clientes/**`, `ClientesKanban`, `ServiceCardBuilder` (**F**) |
| **Seeder** | Provisionamento do Core ⇒ **S**; carga de dados de negócio ⇒ **F** | `CoreProvisionSeeder`, `CoreModuleSeeder`, `CoreAvailableServicesSeeder` (**S**, com ressalva em `plans`) × `ServiceSeeder`, `RoleSeeder`, `ClientSegmentSeeder`, `GroupTemplateSeeder` (**F**) |
| **Migration** | DDL de infraestrutura ⇒ **S**; DDL de entidade de negócio ⇒ **F** | ~27 arquivos de estrutura (**S**) × ~20 funcionais herdadas (**F**) — §4.1/§9.5 |
| **Teste** | Prova de estrutura ⇒ **S**; prova de código herdado ⇒ **F** (não aprova domínio) | `CoreSaasBootstrapTest`, `CoreMigrationPathsTest` (**S**) × `ClientCreationTest`, `ClientProposalTest` (**F**) |

**Critério de saída:** um artefato só sobe para **S** depois de separado do conteúdo herdado (coluna, rótulo, gate, bloco de tela ou arquivo próprio). “Misturado no mesmo arquivo” = permanece **M**.

### 9.4 Dependências que impedem remoção imediata de F (mapa medido)

| # | Dependência | Origem (classe) | Alvo herdado | Impacto se o alvo for removido sem tratamento |
|---|---|---|---|---|
| D-1 | `commercial_demands.client_id` → `foreignId('client_id')->constrained('clients')` + índice `idx_commercial_demands_client` (`2026_10_12_162929`) | **N (M4.1)** | tabela `clients` (**F**) | **Quebra a entrega M4.1** — prioridade máxima |
| D-2 | `CommercialDemand::client()` → `App\Modules\Clients\Models\Client`; `CommercialDemandService::resolveClient()` | **N (M4.1)** | módulo `Clients` (**F**) | Idem |
| D-3 | `ClientProposalItem` → `Settings\Models\Service`; `serviceCatalogService` (frontend) | fluxo comercial (**F**) | `services` + `/services` (**F**) | O catálogo das propostas **é** o consumidor do gate “Parâmetros operacionais” |
| D-4 | `companies.settings`, `companies.payroll_start_day` | estrutura (**S/M**) | conteúdo Facilities (**F**) | São colunas do mesmo registro de `companies` — exige migração de dados, não remoção |
| D-5 | `plans.max_employees`, `plans.max_users` | estrutura (**S/M**) | métrica “funcionários” (**F**) | Consumidas pelo Cpainel e gravadas por `CoreProvisionSeeder` |
| D-6 | Funcionalidade `clients.enderecos` no `CoreModuleSeeder` | estrutura (**S**) | resíduo herdado (**D**) | Seedada com **0 usos**; removê-la toca um artefato **S** |
| D-7 | Papéis de Facilities em `roles`/`groups` (`Vigilante`, `Porteiro`, `Recepcionista`) | estrutura (**S**) | nomenclatura herdada (**F**) | Perfis de acesso em uso; trocar rótulos sem quebrar vínculos |
| D-8 | Páginas `comercial/clientes/**` + quadro de etapas | frontend (**F**) | — | Nenhum artefato **S/N** depende delas — podem ser isoladas na Onda 3/4 |

**Leitura:** há **quatro** dependências críticas em que artefato **novo** ou **estrutural** aponta para o herdado (D-1/D-2 em M4.1; D-4/D-5 em `companies`/`plans`). Por isso a remoção de **F** **não** pode começar pelo banco nem pelos seeders.

### 9.5 Separação nominal de `migrations-core` e `database/seeders`

**(a) Migrations operacionais — 60 arquivos `.php`** (complementa o corrigendum da §4.1)

| Grupo | Qtd. aprox. | Classe | Ação R1 |
|---|---|---|---|
| Infraestrutura/estrutura do Core (empresas, usuários, acesso, grupos, módulos, permissões, auditoria, tokens, templates de perfil, planos, `available_services`, `company_module_settings`, documentos de empresa, cache, infra M3.2) | ~27 | **S** | **Preservar** |
| Funcionais do comércio herdado (`clients`, `client_addresses`, `client_contacts`, `client_segments`, `client_groups`, `client_proposals`, `client_proposal_items`, `client_occurrences`, `services`, `roles` + `alter_*`/`*_for_cl*`) | ~20 | **F** | **Isolar** — não executar `down` cego; tratar conforme §9.4 |
| `*contract*` (11 DDL + `2026_10_14_172439_remove_contracts_legacy_domain`) | 12 | **D protegido** | **Preservar** — o `down()` da remoção os reexecuta |
| Novas do produto (`create_commercial_demands_table`; a remoção R2-D) | 2 | **N** + correção estrutural | **Preservar** |

**(b) Seeders — 20 arquivos**

| Grupo | Qtd. | Classe | Ação R1 |
|---|---|---|---|
| `CoreProvisionSeeder`, `CoreModuleSeeder`, `CoreAvailableServicesSeeder`, `DatabaseSeeder` (no-op) | 4 | **S** (ressalva **F** em `plans`) | **Preservar**; limpar ressalvas na Onda 1 |
| `ServiceSeeder`, `RoleSeeder`, `ClientSegmentSeeder`, `GroupTemplateSeeder` | 4 | **F** | **Decidir** antes de remover (têm efeito real em ambiente novo) |
| Demais legados: `ModuleSeeder`, `ModuleFunctionalitySeeder`, `ModuleFixSeeder`, `AvailableServicesSeeder`, `PlanSeeder`, `GroupSeeder`, `GroupModulePermissionSeeder`, `GroupModulePermissionFixSeeder`, `CompanySeeder`, `MasterCompanySeeder`, `UserSeeder`, `UserCompanyAccessSeeder` | 12 | **X/D** | **Remover** (Onda 4) — `ModuleSeeder`/`ModuleFunctionalitySeeder`/`ModuleFixSeeder` ainda provisionam `contracts` |

**Contagem corrigida:** **16** seeders legados (a AUD-02 registrava “18” em §4.2 e “14” em §8.1). Lista canônica: docblock do `DatabaseSeeder`. Nenhum arquivo foi removido, renomeado, criado ou executado nesta revisão.

### 9.6 O que **não** comprova autorização funcional (regra de prova aplicada)

| Documento/artefato usado como lastro na AUD-02 | Natureza real | Autoriza funcionalidade Gráfica? |
|---|---|---|
| `docs/m2_4_fronteiras_dominio.md` | Análise de **fronteiras de domínio** | **Não** |
| `docs/m2_5_desacoplamento_comercial.md` | Relatório de **desacoplamento** | **Não** |
| `DOMAIN_MODEL.md` / `PRODUCT_BRIEF` | Modelagem herdada / brief | **Não** por si só — só com SPEC da Gráfica derivada e aprovada |
| `tests/Feature/ClientCreationTest.php`, `ClientProposalTest` | Testes de **código herdado** | **Não** — provam que o código roda, não que o domínio foi aprovado |
| `docs/reports/T2.1_*`, `T3_*` (Implantação) | Modelagem **sem implementação** | **Não** — nada existe no repositório (§5) |
| Histórico do `AGENTS.md` do workspace (publicação em `facilities-saas.git`) | Registro de **outro produto** | **Não** — confirma que Implantação/Operacional não pertence a este repositório |
| `docs/reports/M4.1-relatorio-entrega.md` | Relatório de entrega **de SPEC aprovada** | **Sim** — único lastro funcional válido hoje |

### 9.7 Plano de saneamento revisado — 5 ondas (ordem obrigatória)

A ordem anterior (remover resíduo primeiro) **inverte o risco**: parte do resíduo e do domínio herdado está presa a dependências do Core (D-4/D-5/D-6) e da entrega nova (D-1/D-2). A ordem revisada **protege primeiro o que é S e N**, depois **isola F**, e só então **remove**:

| Onda | Objetivo | Escopo | Pré-requisito | Não pode acontecer aqui |
|---|---|---|---|---|
| **1 — Proteger o Core (S)** | Congelar a base estrutural e higienizar ressalvas | Documentar a fronteira Core × domínio derivada da §9.3 (lista nominal de colunas/gates/rótulos a limpar); remover a funcionalidade `clients.enderecos` (0 usos) do `CoreModuleSeeder`; decidir **P-1** (padrão de abas) | Aprovação do Gestor sobre **P-1/P-2/P-8** | Trocar schema, apagar colunas, remover papéis |
| **2 — Proteger o novo (N)** | Isolar M4.1 da dependência herdada | Decidir o destino de `clients` **antes** de mexer no domínio de clientes: (i) manter `clients` sob contrato temporário documentado, (ii) criar entidade própria da Gráfica (nova SPEC) ou (iii) manter a FK com especificação explícita. Tratar D-1/D-2 | Onda 1 + decisão de produto | Alterar a FK de `commercial_demands` **sem SPEC** — quebraria M4.1 |
| **3 — Isolar o herdado (F)** | Tirar o conteúdo de Facilities da UI e dos gates | **P-2** (parâmetros operacionais), **P-8** (catálogo sob `settings.parametros`), D-4/D-5 (`companies.settings`, `plans.max_*`), D-7 (papéis herdados), P-3 (esconder stubs do menu) | Ondas 1–2 concluídas | Remover tabelas de negócio (`clients`, `client_proposals`, `services`) |
| **4 — Remoção controlada (D/X)** | Tirar do repositório o que não tem função | 12 seeders legados (**P-5/R-1**), **P-6** (`Diagnostic`), **P-4** (`ClientAddressController` + service + funcionalidade), **P-3** (9 stubs), órfãos de frontend (30 artefatos), camada CSS de tabela paralela, **P-10** (`migrations-core/README.md` 58 × 60) | Ondas 1–3 concluídas e verificadas | Remover os **12** arquivos `*contract*` (histórico protegido) |
| **5 — Módulos novos (Gráfica)** | Construir a Gráfica de verdade | Implementar conforme **SPECs aprovadas** (próxima capacidade após M4.1), migrando grids para `DataGrid` (§7.1) e a navegação interna para o padrão de P-1 (§7.2) | Ondas 1–4 + SPEC aprovada | Reaproveitar qualquer artefato **F** como base funcional |

**Primeira tarefa recomendada (única, com aceite objetivo): Onda 1 — “fronteira documentada + higiene das ressalvas do Core”.**

| Item | Definição |
|---|---|
| Entregável 1 | Documento de fronteira **Core × domínio** derivado da §9.3, por artefato, com lista nominal do que limpar (colunas `companies.settings`/`payroll_start_day`, `plans.max_employees`/`max_users`, gates `clients.*`/`settings.parametros`, rótulos/ícones herdados) |
| Entregável 2 | Remoção da funcionalidade `clients.enderecos` do `CoreModuleSeeder` (0 usos), mantendo o seeder idempotente |
| Entregável 3 | Decisão formal registrada de **P-1** (implementar `cpanel-tabs`/`cpanel-tab` em `ui-kit.css` **ou** repontar a regra para `components/ui/Tabs.tsx`) |
| Critério de aceite (1) | **Nenhuma** mudança de schema; nenhuma rota, coluna, tabela ou papel removido |
| Critério de aceite (2) | Testes **verdes**: `CoreSaasBootstrapTest`, `CoreMigrationPathsTest`, `DatabaseSeederNeutralizationTest`, `PermissionsModuleTest`, `AuthModuleTest`, `CompanyServiceAuthorizationTest`, `CommercialDemandsTest` |
| Critério de aceite (3) | Diff restrito a `docs/` + `CoreModuleSeeder` (e, se P-1 for “implementar”, `ui-kit.css`) — nada de domínio comercial |
| Critério de aceite (4) | Relatório de execução com o estado do Git **antes/depois** e confirmação de que R2-D-R1 permaneceu cancelada |
| Por que esta e não outra | É a única onda cujo pré-requisito é **decisão**, não código de domínio: não toca F, não toca N e prepara a Onda 2, que é a que realmente destrava o produto |

**Justificativa da ordem:** (i) preserva o que já é utilizável (S) e o que já foi entregue com SPEC (N); (ii) elimina o risco **R-1** (reintrodução de `contracts` por seeder legado) antes de qualquer refatoração de domínio, mas **depois** de proteger S/N; (iii) impede que a remoção de resíduo arraste dependências de M4.1 ou de `companies`.

### 9.8 Lacunas e divergências documentais remanescentes

| ID | Lacuna / divergência | Evidência | Consequência |
|---|---|---|---|
| **G-1** | **Não existe SPEC da Gráfica** para Clientes, Contatos, Endereços, Segmentos, Grupos, Ocorrências e Propostas | busca em `docs/**` aprovados; o lastro existente é de fronteiras/desacoplamento (§9.6) | O domínio comercial permanece **F** até existir SPEC; refazer (Onda 5) é o caminho previsto |
| **G-2** | `migrations-core` mistura, no mesmo caminho executável, estrutura **S**, domínio **F**, histórico **D protegido** e entregas **N** | §4.1 corrigida + §9.5 | Qualquer `migrate` em base nova **cria o domínio herdado** — a separação é decisão + documentação, não só código |
| **G-3** | **FECHADA nesta revisão.** As **31 páginas** de frontend somavam 34–35 rótulos nas classes A–E (17 A + 6 A/B + 1 A/C + 1 B + 1 C + 9 D), sem reconciliar com o número de arquivos | §8.1 × §8.1.1 × §3.1 | **Resolvida** pelo corrigendum da §3.1: **14 S · 4 M · 2 F · 1 N · 10 D · 0 X = 31** — nenhuma página fica sem rótulo, e a lista nominal está fechada antes da Onda 4 |
| **G-4** | A origem da cópia inicial do domínio comercial para `migrations-core` (vs. `database/migrations` congelado) **não** está registrada em relatório aprovado | §4.1, §9.6 | Sem rastro, o domínio herdado não pode ser declarado “aprovado por migração” — reforça **F** |
| **G-5** | Contagens divergentes herdadas da AUD-02: seeders “18” × “14”; `migrations-core/README.md` “58” × 60 | §4.2, §7.3, §8.1, §9.5 | Corrigidas nesta revisão; o README continua desatualizado (**P-10**) |
| **G-6** | `CompanySettingsController` sem teste de **domínio** e `Diagnostic` sem teste algum | §7.5, §2.5 | Não há prova automatizada que impeça a reintrodução de conteúdo herdado — recomenda-se teste de guarda na Onda 4 |
| **G-7** | Divergência de contagem de resíduo no frontend: “9 páginas (29 %)” (§8.1/§8.5) × **10** páginas `D` na tabela nominal (§3.1) | §3.1 × §8.1 × §8.5 | Corrigido para **10 páginas (32 %)** = **9 stubs + 1 alias** (`cpanel/companies`); componentes (15/35 %) e services (5/18 %) permanecem válidos |
| **G-8** | Notação de consumidores e de arquivos se confunde nas tabelas da AUD-02 (`ServiceCardBuilder` + `types` + `utils` numa linha; `api`(3)) | §3.2 × §3.3 | Sem impacto em decisão; os corrigenda R1 fixam contagem **por arquivo** (43 componentes, 28 services) |

### 9.9 Estado do Git e limites desta revisão

| Item | Estado |
|---|---|
| Branch / HEAD | `main` @ `06ed875` — `feat(nucleo-saas): consolida M2.10–M3.3` |
| `origin/main` | `f2af7b1` — o trabalho local (M2.10–M4.1 **e** esta revisão) **não** foi publicado |
| Árvore de trabalho na abertura da R1 | **39** entradas não commitadas (20 não rastreadas, 13 modificadas, 6 deletadas — inclui a remoção de Contratos da R2-D e `app/Modules/Demands/**`) |
| Único arquivo editado pela R1 | `docs/reports/GRAF-AUD-02-aderencia-modulos-grafica.md` (este relatório) |
| Ações **não** executadas | `git add/commit/push`, `migrate`, `db:seed`, alteração de código/migration/seeder/`.env`, container, deploy |
| R2-D-R1 | **CANCELADA** — não executar |

### 9.10 STOP (R1)

**Esta revisão é documental e está encerrada.** Classificação corrigida (§9.2 e §8.1.1), fronteira Core × domínio por artefato (§9.3), dependências medidas (§9.4), separação nominal de migrations e seeders (§9.5), regra de prova aplicada (§9.6), plano em 5 ondas e primeira tarefa com critérios de aceite (§9.7), lacunas remanescentes (§9.8) e estado do Git (§9.9).

**Nenhuma implementação está autorizada.** O próximo movimento é decisão de **Gerente de Projeto / Architect / Engenharia** sobre **P-1 a P-11** e sobre a primeira tarefa de §9.7. Este relatório permanece **não commitado**, como o restante da entrega local (M2.10–M4.1).

