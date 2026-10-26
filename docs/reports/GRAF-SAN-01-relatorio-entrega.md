# GRAF-SAN-01 — Relatório de entrega (somente leitura)

**SPEC:** GRAF-SAN-01 — Preparação da remoção definitiva dos módulos funcionais herdados
**Repositório:** `<repo>`
**Data:** 16/10/2026
**Modo de execução:** somente leitura — nenhum código, migration, seeder, banco, container ou arquivo de dados foi alterado; nenhum comando de `git add/commit/push/stash/reset` foi executado.
**Único artefato escrito:** este relatório.

---

## 0. STOP declarado — referência obrigatória ausente

A SPEC exige localizar `docs/reports/GRAF-SAN-S1-relatorio*.md` e, se indisponível, **informar STOP sem refazer auditoria geral**.

**O relatório S1 não existe neste repositório.** Evidências da busca (todas somente leitura):

| Verificação | Comando/escopo | Resultado |
|---|---|---|
| Arquivo por nome | `find . -iname '*SAN*'` (exceto `.git/`) | nenhum arquivo `GRAF-SAN*`; apenas falsos positivos (`sanctum`, `sandbox`, `sanitization`) |
| Conteúdo | `grep -ri 'GRAF-SAN\|SAN-S1\|SAN-01\|SAN-02' docs/ backend/ frontend/ AGENTS.md` | nenhuma ocorrência |
| Histórico Git | `git log --all --name-only -- '*SAN*'` | vazio |
| Stash | `git stash list` | vazio |
| Branches | `git branch -a` | apenas `main` e `remotes/origin/main` |
| Diretório de relatórios | `ls docs/reports/` | 20 relatórios, nenhum GRAF-SAN |
| Workspace inteiro | `find /Volumes/<VOLUME>/gpros-workspace -iname '*SAN-S1*'` | nada |

**Consequência:** o inventário/classificação que a S1 deveria fornecer **não foi reaproveitado** (por inexistir) e **não foi refeito como auditoria geral**. As classificações deste relatório foram derivadas apenas do estado atual do repositório e dos relatórios já existentes (`GRAF-AUD-01`, `GRAF-AUD-02`, `GRAF-COR-R2-C`, `GRAF-COR-R2-D`, `M4.1`), com foco exclusivo nas dependências pedidas pela SPEC.

**Ação requerida:** o Engenheiro deve fornecer a S1 ou registrar dispensa formal dela antes de qualquer execução do SAN-02.

---

## 1. Estado do Git

| Item | Valor |
|---|---|
| Branch | `main` (única local; existe `remotes/origin/main`) |
| HEAD | `49f17eeb9d9e199e21cdda6cd04bbf7bf89cea25` — "infra(grafica): consolida ambiente Docker definitivo" (Douglas Jones, 16/10/2026 09:46 -03) |
| Posição vs. remoto | **2 commits à frente** de `origin/main` (`f2af7b1`); 0 atrás |
| Índice (staging) | **vazio** — nada em `git add` |
| Stash | **nenhum** |
| Alterações não commitadas | 6 excluídos (` D`), 13 modificados (` M`), **32 não rastreados** (`??`) — 51 entradas |
| Submódulos/containers | não verificados/alterados (proibido) |

Consequência de proteção: os 6 arquivos marcados como ` D` **existem em HEAD** e são recuperáveis a qualquer momento (`git restore`), portanto não há perda de trabalho no estado atual.

---

## 2. Arquivos pendentes relevantes (classificados)

### 2.1 NÚCLEO estrutural / infraestrutura

| Estado | Arquivo | Papel |
|---|---|---|
| `??` | `backend/app/Http/Middleware/EnsureCompanyAdmin.php` | middleware `company.admin` (autorização de administrador da empresa) |
| ` M` | `backend/bootstrap/app.php` | registro do alias `company.admin` (além do glob de rotas de módulos, linha 21) |
| ` M` | `backend/app/Modules/Company/Routes/api.php` | proteção `company.admin` nas rotas de serviços da empresa |
| `??` | `backend/tests/Feature/CompanyServiceAuthorizationTest.php` | teste de autorização (R3) |
| ` M` | `backend/database/seeders/DatabaseSeeder.php` | neutralização do seeder raiz (R1) |
| `??` | `backend/tests/Feature/DatabaseSeederNeutralizationTest.php` | teste da neutralização |
| ` M` | `backend/database/seeders/GroupTemplateSeeder.php` | remoção das permissões `contracts*` do template |
| ` M` | `backend/tests/Feature/CoreSaasBootstrapTest.php` | expectativas de menu/permissões do núcleo (hoje afirma `clients` e `demands`) |
| ` M` | `frontend/components/layout/Sidebar.tsx` | mapa de ícones (inclui `demands` → `ClipboardDocumentListIcon`) |

### 2.2 DEMANDAS (M4.1) — a preservar

| Estado | Arquivo |
|---|---|
| `??` | `backend/app/Modules/Demands/Controllers/CommercialDemandController.php` |
| `??` | `backend/app/Modules/Demands/Models/CommercialDemand.php` |
| `??` | `backend/app/Modules/Demands/Requests/StoreCommercialDemandRequest.php` |
| `??` | `backend/app/Modules/Demands/Requests/UpdateCommercialDemandRequest.php` |
| `??` | `backend/app/Modules/Demands/Routes/api.php` |
| `??` | `backend/app/Modules/Demands/Services/CommercialDemandService.php` |
| `??` | `backend/database/migrations-core/2026_10_12_162929_create_commercial_demands_table.php` |
| `??` | `backend/tests/Feature/CommercialDemandsTest.php` |
| `??` | `frontend/app/(main)/comercial/demandas/page.tsx` + `DemandasPage.module.css` |
| `??` | `frontend/services/commercialDemandService.ts` |
| `??` | `docs/reports/M4.1-relatorio-entrega.md` |

### 2.3 LEGADO funcional herdado — remoção do domínio Contratos (R2-D), já refletida no working tree

| Estado | Arquivo |
|---|---|
| ` D` | `backend/app/Models/Contract.php`, `backend/app/Models/ContractService.php` |
| ` D` | `backend/app/Modules/Clients/Controllers/ClientContractController.php` |
| ` D` | `backend/app/Modules/Clients/Services/ClientContractService.php` |
| ` D` | `frontend/app/(main)/comercial/contratos/page.tsx` |
| ` D` | `frontend/services/clientContractService.ts` |
| ` M` | `backend/app/Modules/Clients/Routes/api.php` (rotas `client-contracts*` removidas) |
| ` M` | `backend/app/Modules/Clients/Services/ProposalService.php` (`syncContractFromProposal` e imports de `App\Models\Contract*` removidos) |
| ` M` | `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx` (superfície de Contratos removida; 535 linhas alteradas) |
| ` M` | `frontend/services/proposalService.ts` (rótulo do tipo 2 ajustado) |
| `??` | `backend/database/migrations-core/2026_10_14_172439_remove_contracts_legacy_domain.php` |
| `??` | `backend/tests/Feature/ContractsLegacyRemovalTest.php` |
| ` M` | `backend/tests/Unit/CoreContractStructureTest.php` |
| ` M` | `backend/database/seeders/CoreModuleSeeder.php` (módulo `contracts` → `demands`) |

### 2.4 LEGADO — correção feita *dentro* de Clients para sustentar Demandas (ponto crítico)

| Estado | Arquivo | Observação |
|---|---|---|
| ` M` | `backend/app/Modules/Clients/Services/ClientService.php` | `+ clientsTableHasColumn()` — corrige HTTP 500 no `POST /api/v1/clients` |
| `??` | `backend/tests/Feature/ClientCreationTest.php` | docblock: fluxo "Cliente novo (entrada comercial)" **usado pelo formulário de demandas** |

### 2.5 Documentos (15 não rastreados em `docs/reports/`)

`GRAF-AUD-01`, `GRAF-AUD-02`, `GRAF-COR-CORE-P1`, `GRAF-COR-R1`, `GRAF-COR-R2-C`, `GRAF-COR-R2-D`, `GRAF-COR-R2`, `GRAF-COR-R3-A`, `GRAF-COR-R3-B`, `GRAF-INF-DEF-01`, `GRAF-INF-DEF-03`, `GRAF-INF-P1`, `GRAF-INF-P2-A`, `GRAF-INF-P2`, `M4.1`.

---

## 3. Dependências exatas de Demandas com Clients

Levantamento por CodeGraph (`explore`/`node`) e complementado por leitura direta. Total: **8 dependências estruturais no backend, 5 no frontend, 2 em testes**.

### 3.1 Backend — referências diretas ao código do módulo Clients

| # | Local exato | Dependência |
|---|---|---|
| B1 | `backend/app/Modules/Demands/Models/CommercialDemand.php:6` | `use App\Modules\Clients\Models\Client;` |
| B2 | `.../Models/CommercialDemand.php:91-94` | `client(): BelongsTo { return $this->belongsTo(Client::class, 'client_id'); }` |
| B3 | `.../Models/CommercialDemand.php:124-132` | `apiRelations()` inclui `'client:id,name,razao_social,nome_fantasia,cnpj'` → exige a tabela `clients` e essas colunas |
| B4 | `.../Models/CommercialDemand.php:45-49` | `CONCLUSION_REQUIRED_FIELDS` inclui `client_id` (campo obrigatório para concluir o levantamento) |
| B5 | `backend/app/Modules/Demands/Services/CommercialDemandService.php:5` | `use App\Modules\Clients\Models\Client;` |
| B6 | `.../Services/CommercialDemandService.php:246-259` | `resolveClient()` executa `Client::query()->where('company_id', ...)->find($clientId)` e valida existência por empresa |
| B7 | `.../Services/CommercialDemandService.php:91-95` | busca textual (`search`) usa `orWhereHas('client', ...)` sobre `name`, `razao_social`, `nome_fantasia` |
| B8 | `backend/app/Modules/Demands/Controllers/CommercialDemandController.php:107-114` | `mapDemand()` monta `client: {id, name, cnpj}` lendo `name`/`razao_social`/`nome_fantasia`/`cnpj` do modelo Client |

### 3.2 Frontend

| # | Local exato | Dependência |
|---|---|---|
| F1 | `frontend/app/(main)/comercial/demandas/page.tsx:25` | `import clientService, { type Client } from '@/services/clientService'` |
| F2 | `.../demandas/page.tsx:239` | `clientService.list({ per_page: 500 })` — popula o `SearchableSelect` e o filtro do grid |
| F3 | `.../demandas/page.tsx:447-455` | `clientService.create({...})` — **criação de cliente dentro do formulário de demanda** (`POST /api/v1/clients`) e auto-vínculo à demanda |
| F4 | `.../demandas/page.tsx:649-655` | filtro `client_id` do `DataGrid` derivado da lista de clientes |
| F5 | `frontend/services/commercialDemandService.ts:6-10,14-15` | contrato `CommercialDemandClientRef {id, name, cnpj}` e campo `client_id` obrigatório na resposta/entrada |

### 3.3 Testes que fixam o acoplamento

| # | Local exato | Dependência |
|---|---|---|
| T1 | `backend/tests/Feature/CommercialDemandsTest.php:8` e `:321` | `use App\Modules\Clients\Models\Client;` + fixture `Client::create([...])` |
| T2 | `backend/tests/Feature/ClientCreationTest.php:8,42,63` | cobre o `POST /api/v1/clients` que o formulário de demandas usa |

### 3.4 Referências cruzadas fora do par Demandas↔Clients (verificadas e descartadas)

- `App\Modules\Clients\*` **não é referenciado por nenhum outro código de `backend/app`** além de `Modules/Demands` (verificado por `grep 'Modules.Clients' backend/app`).
- `bootstrap/app.php:21` carrega rotas por glob (`app/Modules/*/Routes/api.php`): remover `Modules/Clients/Routes/api.php` desmonta as rotas `/api/v1/clients*` **sem** editar o bootstrap.
- Menu e autorização são dirigidos por banco (`modules`, `group_module_permissions`, `group_template_permissions`) via `App\Modules\Permissions\Services\MenuService` + middleware `EnsureModulePermission`; nenhum acoplamento de código a `clients` fora do seeder e dos testes de menu.

---

## 4. Dependências de banco

Fonte: apenas `backend/database/migrations-core` (única referência de DDL do produto). **O banco instalado não foi consultado** (proibido alterar/inspecionar bancos nesta SPEC), portanto os nomes abaixo são os criados pelas migrations — a conferência no banco real é item obrigatório do SAN-02.

### 4.1 FKs que apontam para `clients` (bloqueiam `DROP TABLE clients`)

| Tabela dependente | Constraint | Colunas → destino | ON DELETE | Origem |
|---|---|---|---|---|
| `clients` (auto-referência) | `fk_clients_parent` | `parent_client_id` → `clients(id)` | — | `2026_04_22_160009:45` |
| `client_addresses` | `fk_client_addresses_client_company` | `(company_id, client_id)` → `clients(company_id, id)` | CASCADE | `2026_04_22_160010:31` |
| `client_contacts` | `fk_client_contacts_client_company` | `(company_id, client_id)` → `clients(company_id, id)` | CASCADE | `2026_04_22_160011:31` |
| `client_proposals` | composta (statement manual, `2026_05_11_000002:38-42`) | `(company_id, client_id)` → `clients(company_id, id)` | RESTRICT (sem cláusula) | `2026_05_11_000002` |
| `client_occurrences` | `client_occurrences_client_id_foreign` | `client_id` → `clients(id)` | RESTRICT (sem cláusula) | `2026_07_15_000002:14` |
| **`commercial_demands`** | `commercial_demands_client_id_foreign` | `client_id` → `clients(id)` | RESTRICT (sem cláusula) | `2026_10_12_162929:25` |
| `contracts` | removida por `2026_10_14_172439_remove_contracts_legacy_domain.php` | `client_id`, `source_proposal_id` | — | `2026_07_10_182000:13,17` |

Índices relevantes: `idx_commercial_demands_client` `(company_id, client_id)` — `2026_10_12_162929:58`; `idx_client_occurrences_client_status` — `2026_07_15_000002:27`.

### 4.2 Dependências internas do próprio domínio herdado (ordem obrigatória de remoção)

| Dependência | Constraint | Origem |
|---|---|---|
| `client_groups.segment_id` → `client_segments` | FK `constrained('client_segments')` | `2026_05_07_170010:16` |
| `clients (company_id, client_group_id)` → `client_groups(company_id, id)` | `fk_clients_group_company` | `2026_05_07_170020:60-65` |
| `clients.segment_id` | **sem FK** (`foreignId(...)->nullable()`, sem `constrained`) | `2026_05_11_000001:34-36` |
| `client_proposal_items.proposal_id` → `client_proposals` | `constrained('client_proposals')` | `2026_05_11_000003:14` |
| `client_proposal_items.service_id` → `services` | `constrained('services')` | `2026_05_12_151100:12` |

Ordem de `DROP` consequente: `client_proposal_items` → `client_proposals` → `client_occurrences` → `client_addresses` → `client_contacts` → `clients` → `client_groups` → `client_segments`.

### 4.3 Pré-requisito herdado: a chave composta de `clients`

`clients` define `uq_clients_company_id (company_id, id)` (`2026_04_22_160009:38`), que é o alvo das FKs compostas de `client_addresses`, `client_contacts`, `client_proposals` e `clients.client_group_id`. Qualquer substituição da entidade-cliente das Demandas precisa resolver esse alvo composto, não apenas a FK simples de `commercial_demands`.

### 4.4 Tabelas e ativos de banco do legado (candidatos à remoção)

Tabelas do domínio funcional herdado: `clients`, `client_addresses`, `client_contacts`, `client_occurrences`, `client_segments`, `client_groups`, `client_proposals`, `client_proposal_items` (e `contracts`, `contract_services`, `available_services`/`services` — vide abaixo).
Registros de provisionamento ligados aos módulos legados: linhas de `modules` com slug `clients`, `clients.cadastro`, `clients.contatos`, `clients.enderecos`; linhas de `group_module_permissions` e `group_template_permissions` correspondentes (`CoreModuleSeeder`, `GroupTemplateSeeder`).

**Ativos compartilhados (não são exclusivos do legado):**
- `services` (`2026_05_12_151000`) — usada por `client_proposal_items` **e** pela tela de núcleo `/configuracoes` (`frontend/services/serviceCatalogService.ts` → `Settings`).
- `roles` (`2026_04_22_160014`) — usada por `settings/roles` (núcleo, perfis/grupos) e consumida pelo legado de propostas/contratos.
- `available_services` (`2026_04_27_140000`) — catálogo de serviços disponíveis por empresa (núcleo de provisionamento).

### 4.5 Migrations que criam o legado (a considerar em SAN-02, sem reescrever histórico)

`2026_04_22_160009..160011`, `2026_05_07_170000/170010/170020/170030/170040`, `2026_05_11_000001/000002/000003`, `2026_05_12_000001/151000/151100/160000`, `2026_06_08_185558`, `2026_07_10_170000/182000`, `2026_07_15_000001/000002`. Já removidas do histórico aplicável pelo R2-D: `2026_04_22_160017` (`contract_services`), `2026_07_10_193000`, `2026_08_14_120100/130000/131000`.

---

## 5. Relação PRESERVAR / REMOVER / DESACOPLAR

### 5.1 PRESERVAR — núcleo estrutural

| Camada | Itens |
|---|---|
| Backend | `Modules/{Auth,Permissions,Company,Cpanel,Settings}`, `app/Support/*` (incl. `Migrations\CoreMigrationPaths`, `ModuleFunctionalityIds`), `app/Http/Middleware/*`, `app/Console/Commands/*` (`gpros:provision-core`), `app/Providers/*`, `bootstrap/app.php` |
| Migrations | `companies`, `users`, `user_company_access`, `groups`, `group_templates`, `group_template_permissions`, `modules`, `group_module_permissions`, `roles`, `available_services`, `audit_logs`, `personal_access_tokens`, `company_module_settings`, `services`* |
| Seeders | `CoreModuleSeeder`, `CoreAvailableServicesSeeder`, `CoreProvisionSeeder`, `GroupTemplateSeeder` (ajustado) |
| Frontend | `app/(main)/{usuarios,perfis,configuracoes,cpanel,adm}`, `app/(auth)/*`, `components/layout/*`, `components/ui/*` (incl. `DataGrid`), `components/cpanel/*`, `components/forms/*`, e os services de núcleo (`authService`, `userService`, `groupService`, `groupTemplateService`, `moduleService`, `menuService`, `companyService`, `companyProfileService`, `companySettingsService`, `companyDocumentService`, `cpanelCompanyService`, `settingsPermissionService`, `auditLogService`, `financialService`, `cnpj.service`, `cnpjLookupService`, `cepService`, `api`) |

\* `services` e `roles`: preservar como núcleo, mas **desacoplar** do legado (ver 5.3).

### 5.2 PRESERVAR — Demandas Comerciais (M4.1)

Lista exata no item 2.2, mais o módulo `demands` e a funcionalidade `demands.levantamento` (`CoreModuleSeeder:79-88` e `:171-173`) e o ícone em `Sidebar.tsx`.

### 5.3 DESACOPLAR (fazer **antes** de remover)

| # | Acoplamento | Ação de desacoplamento |
|---|---|---|
| D1 | `CommercialDemand` → `Client` (B1–B4) | remover import/relação/campos derivados; repor a origem de dados do cliente conforme decisão do Arquiteto |
| D2 | `CommercialDemandService` → `Client` (B5–B7) | reescrever `resolveClient()` e a busca textual sem `Client::query()`/`orWhereHas('client')` |
| D3 | `CommercialDemandController::mapDemand()` → colunas de `clients` (B8) | novo mapeamento a partir da nova origem |
| D4 | FK `commercial_demands_client_id_foreign` + `idx_commercial_demands_client` | nova migration em `migrations-core` (nunca editar `2026_10_12_162929`, já aplicada em ambientes) |
| D5 | `frontend/.../demandas/page.tsx` → `clientService` (F1–F4) | substituir lista/criação/filtro de cliente |
| D6 | `commercialDemandService.ts` → `CommercialDemandClientRef` (F5) | novo contrato público |
| D7 | `CommercialDemandsTest` → `Client::create` (T1) | fixtures novas |
| D8 | `ClientCreationTest` (T2) | definir destino (o fluxo que ele cobre é do legado) |
| D9 | `CoreModuleSeeder:44-53` | módulo `dashboard` aponta para `/comercial/clientes` — **rota que deixará de existir**; apontar para tela viva |
| D10 | `CoreSaasBootstrapTest:211,231,345` | remover `clients` das expectativas de menu/permissões |
| D11 | `GroupTemplateSeeder:28` | remover o `viewOnly` de `clients*` |
| D12 | Redirects fixos: `(auth)/login/page.tsx:142`, `(auth)/change-password/page.tsx:132`, `(main)/cpanel/empresas/page.tsx:220` | apontar para tela preservada |
| D13 | `client_proposal_items.service_id` → `services` | remover a aresta antes de mexer em `services` (núcleo) |
| D14 | `ClientService::validateContractClosing()` (resíduo R2-D, ex-`ClientProposal::TYPE_CONTRACT`) | definir destino antes de remover o módulo |
| D15 | `Sidebar.tsx` (matcher `/comercial`, chave `comercial`) | **manter** — o módulo `comercial` continua existindo com `demands` |

### 5.4 REMOVER — módulos funcionais herdados (superfície completa)

| Camada | Itens |
|---|---|
| Backend (módulo) | `backend/app/Modules/Clients/**` integral: `Models/{Client,ClientAddress,ClientContact,ClientGroup,ClientOccurrence,ClientProposal,ClientProposalItem,ClientSegment}`, `Controllers/**`, `Requests/**`, `Services/{ClientService,ClientAddressService,ClientContactService,ClientOccurrenceService,ClientSegmentService,ClientGroupService,ProposalService}`, `Routes/api.php` |
| Backend (raiz) | `app/Models/Contract.php`, `app/Models/ContractService.php` (já excluídos no working tree) |
| Frontend (telas) | `app/(main)/comercial/clientes/**` (`page.tsx`, `[clientId]/page.tsx`, `ClientesKanban.module.css`, `ClientDetailPage.module.css`), `app/(main)/comercial/contratos/**` (já excluído) |
| Frontend (componentes) | `frontend/components/clients/**` (`ClientForm.tsx`, `ContactForm.tsx`, `CepLookupField.tsx`, `CnpjLookupField.tsx`) |
| Frontend (services) | `clientService`, `clientAddressService` *(sem importadores)*, `clientContactService`, `clientOccurrenceService`, `clientSegmentService`, `proposalService`, `commercialService` *(sem importadores)*, `clientContractService` (já excluído), `cnpjService` (usado **apenas** por `components/clients/CnpjLookupField.tsx`). **Permanentes:** `cnpj.service`, `cnpjLookupService`, `cepService`, `serviceCatalogService` |
| Provisionamento | módulos `clients`, `clients.cadastro`, `clients.contatos`, `clients.enderecos` + permissões em `group_module_permissions` / `group_template_permissions` |
| Banco | `client_proposal_items`, `client_proposals`, `client_occurrences`, `client_addresses`, `client_contacts`, `clients`, `client_groups`, `client_segments` |
| Seeders legados (16) | `ModuleSeeder`, `ModuleFunctionalitySeeder`, `ModuleFixSeeder`, `ClientSegmentSeeder`, `ServiceSeeder`, `GroupSeeder`, `UserSeeder`, `PlanSeeder`, `CompanySeeder`, `MasterCompanySeeder`, `GroupModulePermissionSeeder`, `GroupModulePermissionFixSeeder`, `AvailableServicesSeeder`, `RoleSeeder`, `UserCompanyAccessSeeder` (+ `DatabaseSeeder` já neutralizado) — decidir remoção/neutralização caso a caso; os `Core*` não entram |
| Placeholders sem lastro de backend | `app/(main)/comercial/oportunidades/page.tsx`, `app/(main)/financeiro/**` (4 stubs), `app/(main)/analytics/page.tsx` — todos são stubs literais (`<h1>` sem integração) e **não há módulo provisionado** correspondente; não são "módulos funcionais herdados com lastro" e exigem decisão explícita |

### 5.5 Mapa de importadores dos services legados (frontend)

| Service | Importadores | Destino |
|---|---|---|
| `clientService` | `comercial/demandas/page.tsx`, `comercial/clientes/page.tsx`, `comercial/clientes/[clientId]/page.tsx` | 1 importador em Demandas (desacoplar) + 2 no legado (remover) |
| `clientContactService` | `comercial/clientes/[clientId]/page.tsx`, `components/clients/ContactForm.tsx` | remover |
| `clientOccurrenceService` | `comercial/clientes/[clientId]/page.tsx` | remover |
| `clientSegmentService` | `comercial/clientes/page.tsx`, `comercial/clientes/[clientId]/page.tsx` | remover |
| `proposalService` | `comercial/clientes/[clientId]/page.tsx` | remover |
| `clientAddressService` | **nenhum** | remover (código morto) |
| `commercialService` | **nenhum** | remover (código morto) |
| `cnpjService` | `components/clients/CnpjLookupField.tsx` | remover junto |
| `cnpjLookupService` | `components/cpanel/CompanyDocumentModal.tsx`, `components/cpanel/CompanyForm.tsx`, `components/forms/CnpjLookupField.tsx` | **preservar** (núcleo) |
| `cnpj.service` | `configuracoes/page.tsx`, `configuracoes/cnpj/CNPJFormPage.tsx`, `configuracoes/cnpj/[id]/page.tsx` | **preservar** (núcleo) |
| `cepService` | `components/forms/CepAutoFillInput.tsx`, `components/clients/CepLookupField.tsx` | **preservar** (núcleo); a aresta com `components/clients` cai na remoção |
| `serviceCatalogService` | `configuracoes/page.tsx`, `comercial/clientes/[clientId]/page.tsx` | **preservar** (núcleo) — 1 importador no legado |

---

## 6. Sequência técnica proposta para o SAN-02 (não executada)

Ordem derivada das dependências reais: **desacoplar Demandas → remover consumidores → remover banco na ordem inversa das FKs → remover código**.

**Fase 0 — Pré-condições (bloqueiam início)**
0.1 Obter o relatório `GRAF-SAN-S1` ou dispensa formal (ver §0 e B1).
0.2 Decisão do Gerente/Arquiteto sobre a origem de dados de cliente das Demandas (ver B2) — sem ela, nenhuma fase seguinte pode começar.
0.3 Backupear o banco de desenvolvimento (padrão já usado em `GRAF-INF-P2-A`) e inventariar contagens de `clients`, `client_addresses`, `client_contacts`, `client_proposals`, `client_proposal_items`, `client_occurrences`, `client_segments`, `client_groups` para a guarda de perda de dados.
0.4 Conferir no banco instalado as FKs listadas em §4.1 (o levantamento deste relatório vem apenas das migrations-core).

**Fase 1 — Desacoplar Demandas (código, sem remoção)**
1.1 Ajustar `CommercialDemand` (import, `client()`, `apiRelations()`, `CONCLUSION_REQUIRED_FIELDS`).
1.2 Ajustar `CommercialDemandService` (`resolveClient()`, busca textual) e `CommercialDemandController::mapDemand()`.
1.3 Ajustar `frontend/.../demandas/page.tsx` e `commercialDemandService.ts` → zero referência a `clientService`/`Client`.
1.4 Ajustar `CommercialDemandsTest` e definir destino de `ClientCreationTest`.
*Critério de aceite da fase: `grep -r 'Modules\\Clients' backend/app` sem ocorrência em `Modules/Demands`; suíte de Demandas verde.*

**Fase 2 — Migration de banco das Demandas**
2.1 Nova migration em `migrations-core` (nomenclatura `make:migration`) removendo/repontando `commercial_demands_client_id_foreign` e o índice `idx_commercial_demands_client`.
2.2 Guardas: se houver linhas em `commercial_demands` com `client_id` não nulo e nenhuma origem substituta, a migration deve falhar com mensagem clara (padrão do R2-D). `down()` fiel.
2.3 Nunca editar `2026_10_12_162929_create_commercial_demands_table.php` (já aplicada).

**Fase 3 — Remover consumidores do legado fora do módulo**
3.1 `CoreModuleSeeder` (rota do `dashboard`; remoção dos módulos/funcionalidades `clients*`).
3.2 `GroupTemplateSeeder` (permissões `clients*`) e `GroupModulePermission*`.
3.3 `CoreSaasBootstrapTest` (expectativas sem `clients`).
3.4 Redirects `login`, `change-password`, `cpanel/empresas`.

**Fase 4 — Migration de remoção do domínio Clients/Propostas (banco)**
4.1 Snapshot/guarda de dados por tabela.
4.2 `DROP` na ordem: `client_proposal_items` → `client_proposals` → `client_occurrences` → `client_addresses` → `client_contacts` → `clients` → `client_groups` → `client_segments` (removendo antes `fk_clients_group_company` e `fk_clients_parent`).
4.3 Limpar registros de provisionamento: `group_module_permissions`, `group_template_permissions`, `modules` (`clients%`).
4.4 `down()` fiel (recriação de schema + permissões), seguindo o padrão de `2026_10_14_172439_remove_contracts_legacy_domain.php`.

**Fase 5 — Remover código**
5.1 `backend/app/Modules/Clients/**` (após 5.0 confirmar zero importações).
5.2 Frontend: `app/(main)/comercial/clientes/**`, `components/clients/**`, e os services do §5.5 marcados como "remover".
5.3 Seeders legados conforme decisão do §5.4.

**Fase 6 — Verificação**
6.1 Suíte completa (`php artisan test`) — em especial `CoreSaasBootstrapTest`, `ContractsLegacyRemovalTest`, novo teste espelho de ausência do domínio `clients`, `CommercialDemandsTest`.
6.2 `frontend`: build/lint sem imports órfãos (`grep` de `services/client*`, `components/clients`).
6.3 `php artisan gpros:provision-core` em banco limpo (local/development) e conferência do menu resultante.

**Fase 7 — Provisionamento e reconciliação**
7.1 `CoreModuleSeeder` como fonte única de verdade do menu (sem `clients*`, com `demands`).
7.2 Atualizar `AGENTS.md`/relatórios e registrar a remoção.

---

## 7. Bloqueios reais

| # | Bloqueio | Severidade | Evidência | Desbloqueio |
|---|---|---|---|---|
| B1 | Relatório `GRAF-SAN-S1` ausente — referência obrigatória da SPEC | **STOP** | §0 (7 verificações, incluindo histórico/stash/workspace) | Engenheiro fornecer a S1 ou registrar dispensa formal |
| B2 | **Demandas M4.1 depende da entidade/tabela `clients` e da tela Clientes**: FK `commercial_demands_client_id_foreign`, `client()`/`apiRelations()`/`resolveClient()`/busca textual, `mapDemand()`, lista+filtro+criação inline de cliente no formulário de demanda. Remover Clients "integralmente" sem definir a origem de dados do cliente **quebra M4.1** (que a própria SPEC manda preservar) | **STOP (decisão)** | §3 (B1–B8, F1–F5, T1–T2) | Decisão do Gerente/Arquiteto sobre a origem de dados de cliente das Demandas, coerente com "nenhum módulo funcional herdado é reaproveitado" |
| B3 | Resíduo R2-D: `ClientService::validateContractClosing()` ainda referencia `ClientProposal::TYPE_CONTRACT` (decisão D1 registrada no R2-D em aberto) | Alta | §5.3 D14 | Definir destino antes da remoção do módulo Clients |
| B4 | Ativos compartilhados entre núcleo e legado: `services` (`client_proposal_items.service_id` × tela `/configuracoes`) e `roles` | Média | §4.4, §5.3 D13 | Decidir destino; obrigatoriamente remover a aresta antes de tocar em `services` |
| B5 | Telas frontend sem lastro de backend (`comercial/oportunidades`, `financeiro/**`, `analytics`) — não são "módulos funcionais herdados" com módulo provisionado, mas também não são núcleo | Média | §5.4 | Decisão explícita de escopo do SAN-02 |
| B6 | Banco instalado não foi inspecionado (proibido nesta SPEC): FKs reais, `ON DELETE` efetivos e contagens de dados (guarda de perda) não confirmados | Média | §4 (fonte = migrations-core) | Conferência autorizada na Fase 0 do SAN-02 |
| B7 | Correção `clientsTableHasColumn()` em `ClientService` + `ClientCreationTest` foram feitos *dentro* de código a ser removido | Média | §2.4 | Se a criação de cliente continuar sendo requisito das Demandas, ela precisa existir fora do módulo Clients antes da Fase 5 |

Nenhum dos bloqueios impede a conclusão desta SPEC (somente leitura); eles impedem o **início** do SAN-02.

---

## 8. Estado de trabalho — proteção e consolidação

**Pergunta da SPEC:** é possível proteger/consolidar o trabalho em andamento sem perda?

**Resposta: sim, sem risco de perda**, com as seguintes constatações:

1. **Nada está em staging** (`git diff --cached` vazio) e **não há stash** → não existe estado intermediário oculto.
2. **Os 6 arquivos excluídos existem em `HEAD`** (`49f17ee`) → recuperáveis via `git restore` a qualquer momento; as exclusões fazem parte do escopo R2-D.
3. **Nada foi escrito por esta SPEC** além deste relatório.
4. **Risco de consolidação:** o working tree mistura **4 escopos** distintos — (a) Demandas M4.1, (b) remoção do legado de Contratos (R2-D), (c) autorização `company.admin` (R3), (d) 15 relatórios. Um único commit misturaria escopos e dificultaria reverter só o legado.
5. **Recomendação (não executada):** consolidação em commits separados por escopo, nesta ordem: `docs` (relatórios) → núcleo autorização (R3) → remoção Contratos (R2-D) → Demandas M4.1; e, antes do primeiro commit, decidir os bloqueios B2/B3/B4/B7 para que a Fase 1 do SAN-02 não precise desfazer nada.

---

## 9. Conformidade com AGENTS.md — CodeGraph

- Ferramenta MCP `mcp__codegraph` **não exposta** neste ambiente → contingência: uso do CLI, conforme regra do workspace.
- Comandos usados: `codegraph status` (v1.4.1, índice **atualizado**), `codegraph explore` (Demands↔Clients, Clients legado, contratos), `codegraph node` (nó `CommercialDemand`).
- Leitura direta e `grep` foram usados **apenas como complemento** para confirmar linhas/constantes exatas (FKs, importadores, seeders), nunca como primeira fonte.
- Nenhuma mutação de código, migration, banco, container ou Git foi executada; o único arquivo criado é este relatório.

## 10. Resumo para aceite

- Semântica confirmada: **Demandas (M4.1) é o único módulo funcional que sobrevive**; núcleo estrutural preservado; Clients/Propostas e o já removido Contratos integram a superfície de remoção.
- Acoplamento crítico quantificado: **15 pontos** (8 backend, 5 frontend, 2 testes) + **1 FK de banco** + 6 pontos de provisionamento/navegação.
- Bloqueio decisório central: **B2** — a entidade-cliente das Demandas precisa ser definida antes de qualquer remoção.
- Sequência do SAN-02 proposta em 7 fases, sempre **desacoplando antes de remover** e **removendo banco na ordem inversa das FKs**.




