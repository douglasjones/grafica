# M2.7-A — Remoção do domínio WorkSites / Facilities

## 1. Resultado

O domínio Facilities (postos de trabalho, turnos, escalas, colaboradores, ponto, supervisores, mesa operacional, Wizard de setup e implantação Operational) foi removido do **código ativo** do GPROS Gráfica. O core SaaS genérico — autenticação, usuários, empresas, grupos, permissões/módulos, auditoria, clientes, propostas/contratos comerciais, financeiro, configurações e cpanel — permaneceu íntegro. Nenhuma funcionalidade substituta foi criada.

Estado verificado ao final desta etapa:

| Indicador | Valor |
|---|---|
| Rotas registradas | **103** (99 API + 4 non-API) |
| Rotas removidas nesta etapa (M2.7-A) | **32** |
| Rotas adicionadas | **0** |
| Módulos backend com arquivo de rotas | **6** (de 9 originais) |
| Módulos `WorkSites` / `Wizard` / `Operational` | diretórios **ausentes** |
| PHPUnit `CoreContractStructureTest` | **6 testes / 169 assertions — OK** |
| `php -l` (app, bootstrap, routes, config, tests, database) | **0 erros** |
| Imports órfãos no frontend | **0** |
| Diretórios vazios residuais no frontend | **0** |
| Migrations alteradas | **0** |
| Seeders executados | **0** |
| Commits / push | **nenhum** |

## 2. Como os números foram obtidos

Toda a evidência numérica deste relatório foi **medida**, não estimada:

- **Rotas (antes):** `php artisan route:list --sort=definition --json` executado no repositório de referência `gpros-crm-base` (estado M2.3-A) → **159 rotas / 155 API**, coincidindo com a referência "M2.3-A: 159 rotas" registrada na M2.6-D. O estado da M2.6-D (**135 rotas**) fecha por dois caminhos independentes: o valor registrado no relatório da M2.6-D e a subtração do diff medido (`159 − 24 = 135`, sendo 24 as rotas `operational/implantations`).
- **Rotas (depois):** o mesmo comando no projeto atual → **103 totais / 99 API**.
- **Diff de rotas:** comparação direta dos conjuntos `método + URI` das duas listagens (`diff` linha a linha) → **56 removidas / 0 adicionadas** contra o M2.3-A; descontadas as 24 da M2.6-D, restam as **32 removidas pela M2.7-A**.
- **Ambiente isolado:** `APP_ENV=testing`, `DB_CONNECTION=sqlite` / `DB_DATABASE=:memory:`, `CACHE_STORE=array`, `LOG_CHANNEL=stderr` e todos os `APP_*_CACHE` / `VIEW_COMPILED_PATH` redirecionados para `/tmp`, fora do projeto.

## 3. Backend

### 3.1 Módulos e arquivos de rotas

- `backend/app/Modules/WorkSites/` — ausente.
- `backend/app/Modules/Wizard/` — ausente.
- `backend/app/Modules/Operational/` — ausente (removido na M2.6-D).

Arquivos de rotas remanescentes (6 módulos + `routes/api.php`):

| Arquivo de rotas | Classes importadas | Assertions no laço estrutural |
|---|---|---|
| `Auth/Routes/api.php` | 2 | 3 |
| `Clients/Routes/api.php` | 6 | 7 |
| `Company/Routes/api.php` | 5 | 6 |
| `Cpanel/Routes/api.php` | 6 | 7 |
| `Permissions/Routes/api.php` | 2 | 3 |
| `Settings/Routes/api.php` | 1 (`ServiceController`) | 2 |
| `routes/api.php` | 2 | 3 |
| **Total** | — | **31 em 7 arquivos** |

`Settings` perdeu `ShiftTypeController` e `ScaleTypeController`, mantendo apenas `ServiceController`. O registro dinâmico de rotas em `bootstrap/app.php` (`glob(base_path('app/Modules/*/Routes/api.php'))`) permaneceu intacto e **não** passou a listar caminhos de módulo específicos.

### 3.2 Varredura de resíduos

- `grep -rniE 'worksite|shift_type|shifttype|scaletype|scale_type|employees|timetracking|implantation|wizardmodule'` em `app`, `routes`, `config`, `bootstrap` e `tests`: **nenhuma ocorrência funcional**.
- Único resíduo textual: `app/Modules/Cpanel/Models/Plan.php` (`max_employees`) — campo de **cota de plano SaaS**, sem relação com Facilities; preservado intencionalmente.
- `php -l` em todos os arquivos PHP de `app`, `routes`, `config`, `tests`, `database` e `bootstrap`: **0 erros**.

## 4. Frontend

### 4.1 Removido no fechamento desta etapa (M2.7-A)

Diretórios residuais vazios (6) — removidos somente após confirmar que não continham arquivos nem links simbólicos:

- `frontend/app/(main)/comercial/postos`
- `frontend/app/(main)/operacional`
- `frontend/app/(main)/rh`
- `frontend/app/main`
- `frontend/app/wizard`
- `frontend/components/worksites`

Serviços órfãos exclusivos do domínio removido (3):

- `frontend/services/agentService.ts` — consumia `POST /agent/command` (endpoint inexistente).
- `frontend/services/occurrenceService.ts` — consumia `POST /occurrences/open`, `POST /occurrences/generate` e `POST /occurrences/{id}/resolve` (inexistentes; eram ocorrências de ponto/escala Facilities).
- `frontend/services/rhService.ts` — arquivo vazio (0 byte), exclusivo do módulo `rh` removido.

Confirmações após o fechamento: **nenhuma** referência a esses três arquivos no frontend; **nenhuma** chamada a endpoints eliminados permanece (varredura por `worksites`, `schedules`, `shifts`, `shift-types`, `scale-types`, `employees`, `operations`, `timetracking`, `wizard`, `implantations`, `operational`, `occurrences`, `agent`); **nenhum** diretório vazio remanescente em `frontend/`.

### 4.2 Inventário consolidado de arquivos removidos do frontend

Como o repositório não possui nenhum commit, o inventário abaixo é o **delta consolidado** medido entre `gpros-crm-base/frontend` (M2.3-A) e o estado atual: **40 arquivos removidos, 0 adicionados**. A separação fina entre o que saiu nas subtarefas M2.6-A/B/C e o que saiu na M2.7-A não é recuperável por metadados; os itens de 4.1 são, com certeza, do fechamento da M2.7-A.

- **Páginas de rota (17):** `app/(main)/comercial/postos/page.tsx`; `app/(main)/operacional/mesa/page.tsx`; `app/(main)/operacional/postos/page.tsx`; `app/(main)/operacional/postos/[id]/supervisores/page.tsx`; `app/(main)/operacional/supervisores/page.tsx`; `app/(main)/operacional/supervisores/[id]/page.tsx`; `app/(main)/operacional/supervisores/minimo/page.tsx`; `app/(main)/operacional/supervisores/vinculos/page.tsx`; `app/(main)/rh/colaboradores/page.tsx`; `app/(main)/rh/escalas/page.tsx`; `app/(main)/rh/ponto/page.tsx`; `app/main/page.tsx`; `app/main/command-center/page.tsx`; `app/main/setup/page.tsx`; `app/main/setup/painel/page.tsx`; `app/wizard/page.tsx`; `app/wizard/[step]/page.tsx`.
- **Layouts (2):** `app/main/layout.tsx`; `app/wizard/layout.tsx`.
- **Componentes (4):** `app/main/setup/components/SetupItemsGrid.tsx`; `components/worksites/WorkSiteForm.tsx`; `components/worksites/WorkSiteContractForm.tsx`; `components/worksites/WorkSiteContractServiceComposer.tsx`.
- **CSS / módulos de estilo (7):** `app/main/CommandCenter.module.css`; `app/main/setup/SetupWizard.module.css`; `app/main/setup/components/SetupItemsGrid.module.css`; `app/main/setup/painel/SetupPanel.module.css`; `app/(main)/wizard/WizardPage.module.css`; `app/wizard/WizardPage.module.css`; `components/worksites/WorkSiteContractServiceComposer.module.css`.
- **Serviços (10):** `agentService.ts`; `occurrenceService.ts`; `operationalTypeService.ts`; `operationsService.ts`; `rhService.ts`; `supervisorService.ts`; `wizardGroupService.ts`; `wizardService.ts`; `wizardUserService.ts`; `workSiteService.ts`.

Total: 17 + 2 + 4 + 7 + 10 = **40 arquivos**.

### 4.3 Preservado intencionalmente

- `frontend/components/layout/Sidebar.tsx` mantém `facilitiesMenuSlugs`, `isFacilitiesMenuItem` e `filterFacilitiesMenuItems`, que descartam entradas Facilities que ainda venham do **menu persistido** e redirecionam o item Dashboard legado `dashboard → /main` para `/comercial/clientes`. É proteção de navegação para dados legados, **não** consumo dos módulos removidos, e é coberta por assertiva do teste estrutural (`filterFacilitiesMenuItems(menu).map((item)`).
- `frontend/app/(main)/ocorrencias/page.tsx` — stub simples (`<h1>Ocorrências</h1>`), mantido porque o `ModuleSeeder` atual **preserva** um módulo `occurrences` (nome "Ocorrências", rota `/occurrences`).
- `frontend/services/clientOccurrenceService.ts` e as rotas `clients/{clientId}/occurrences` / `client-occurrences/{id}` referem-se a **ocorrências comerciais do cliente** (`ClientOccurrence`, tabela `client_occurrences`, via `ClientOccurrenceService`), domínio de Clientes preservado — sem relação com as ocorrências operacionais Facilities removidas.
- `frontend/services/serviceCatalogService.ts`, `financialService.ts` (0 byte) e `commercialService.ts` (0 byte) pertencem a módulos preservados (`services`, `financeiro`, `comercial`).

## 5. Seeders e menus (arquivos ajustados, nenhum executado)

- `ModuleSeeder`: 24 → **16** entradas de módulo. Removidos: `worksites`, `worksites-ops`, `operacional`, `operations`, `rh`, `employees`, `schedules`, `timetracking`. Preservado `occurrences`.
- `ModuleFunctionalitySeeder`: removidos os blocos de funcionalidades de `operacional` (`operacional.implantacao`), `worksites`, `employees`, `schedules`, `timetracking` e `operations`, além das listas órfãs de slugs correspondentes.
- `GroupTemplateSeeder`: removidos os templates `rh`, `operacional` e `supervisor`.
- **Nenhum seeder foi executado**; nenhum dado foi gravado ou apagado.

## 6. Rotas — antes e depois

| Estado | Total | API | Non-API |
|---|---|---|---|
| M2.3-A (`gpros-crm-base`, medido) | 159 | 155 | 4 |
| M2.6-D (registrado e conferido) | 135 | — | — |
| **M2.7-A (estado atual, medido)** | **103** | **99** | **4** |

Rotas removidas no total (M2.3-A → atual): **56**; adicionadas: **0**.

| Grupo removido | Qtd | Etapa |
|---|---|---|
| `operational/implantations*` (implantação Operational) | 24 | M2.6-D |
| `wizard`, `wizard/*` | 7 | M2.7-A |
| `work-sites*`, `work-site-contracts*`, `work-site-schedules*`, `clients/{clientId}/work-sites` | 17 | M2.7-A |
| `shift-types`, `shift-types/{id}` | 4 | M2.7-A |
| `scale-types`, `scale-types/{id}` | 4 | M2.7-A |
| **Subtotal M2.7-A** | **32** | — |

Composição das **32** rotas da M2.7-A: 11 do arquivo do módulo `WorkSites` + 6 operações de WorkSite embutidas no arquivo do módulo `Clients` (`work-site-contracts/{id}` GET/PUT/DELETE, `work-site-schedules/{id}` PUT/DELETE, `clients/{clientId}/work-sites` GET) + 7 do `Wizard` + 4 de `shift-types` + 4 de `scale-types`. **Nenhuma rota substituta foi criada.**

Exemplos de rotas efetivamente removidas: `GET|HEAD api/v1/work-sites`, `GET|HEAD api/v1/work-sites/{id}`, `GET|HEAD api/v1/work-sites/{id}/relations`, `GET|HEAD api/v1/work-sites/{workSiteId}/contracts`, `POST api/v1/work-sites/{workSiteId}/contracts`, `GET|HEAD api/v1/work-sites/{workSiteId}/occurrences`, `GET|HEAD api/v1/work-sites/{workSiteId}/schedules`, `PUT api/v1/work-site-schedules/{id}`, `DELETE api/v1/work-site-contracts/{id}`, `GET|HEAD api/v1/wizard`, `GET|HEAD api/v1/wizard/current`, `POST api/v1/wizard/start`, `POST api/v1/wizard/complete-step`, `PUT api/v1/wizard/step/{step}`, `GET|HEAD api/v1/shift-types`, `POST api/v1/shift-types`, `GET|HEAD api/v1/scale-types`, `DELETE api/v1/scale-types/{id}`.

Domínios remanescentes na listagem: `auth` 5, `client-contacts` 3, `client-contracts` 1, `client-occurrences` 1, `client-proposal-items` 2, `client-proposals` 5, `client-segments` 4, `clients` 15, `cnpj` 2, `company` 13, `cpanel` 25, `diagnostic` 1, `groups` 9, `health` 1, `me` 1, `modules` 1, `services` 4, `users` 6.

Observação: as três rotas que contêm a palavra "occurrences" (`clients/{clientId}/occurrences` GET/POST e `client-occurrences/{id}` PUT) pertencem ao domínio **Clientes** preservado, não ao Facilities.

## 7. Testes e verificações

- PHPUnit estrutural `tests/Unit/CoreContractStructureTest.php` (`--no-configuration --do-not-cache-result`): **OK (6 testes, 169 assertions)**.

| Teste | Assertions |
|---|---|
| `test_core_route_registrations_and_registered_controller_classes_exist` | 49 |
| `test_authentication_endpoints_keep_their_existing_protection_boundaries` | 26 |
| `test_user_company_relationships_remain_explicit` | 14 |
| `test_permission_middleware_and_core_identifiers_remain_generic` | 25 |
| `test_menu_contract_is_shared_without_freezing_module_entries` | 19 |
| `test_core_seeders_exist_and_keep_dependency_order` | 36 |
| **Total** | **169** |

- `php -l`: 0 erros em `app`, `routes`, `config`, `tests`, `database` e `bootstrap`.
- `route:list`: 103 rotas, sem erro de carregamento e sem rotas `work-sites`, `wizard`, `shift-types`, `scale-types` ou `operational/implantations`.
- Frontend: sem imports órfãos e sem diretórios vazios.
- **Não executados:** TypeScript/`tsc`, lint e build do frontend — `frontend/node_modules` não está instalado e nenhuma dependência foi instalada. Nenhum teste que dependa de banco real, migrations ou seeders foi executado.

## 8. Diferença histórica de assertions (182 → 177 → 169)

O teste estrutural tem duas partes: (a) um **bloco estático**, com verificações fixas de bootstrap, autenticação, relacionamentos, permissões/seeders e sidebar; e (b) um **laço dinâmico** em `test_core_route_registrations_and_registered_controller_classes_exist`, que percorre todos os arquivos `app/Modules/*/Routes/api.php` descobertos mais `routes/api.php` e, para cada arquivo, soma **1 `assertNotFalse`** (legibilidade do arquivo) **+ 1 `assertFileExists` por classe `App\...` importada e usada como `::class`**.

Contagem do laço medida aplicando o mesmo algoritmo aos dois repositórios:

| Estado | Arquivos no laço | Assertions do laço | Assertions estáticas | Total |
|---|---|---|---|---|
| M2.3-A (base, 9 módulos) | 10 | 43 | 139 | **182** |
| M2.6-D (8 módulos) | 9 | 38 | 139 | **177** |
| **M2.7-A (6 módulos, atual)** | **7** | **31** | **138** | **169** |

**Resposta direta: as cinco assertions da diferença 182 → 177 são exatamente as que o laço deixou de produzir quando o arquivo `app/Modules/Operational/Routes/api.php` deixou de existir na M2.6-D** — 1 `assertNotFalse` referente ao próprio arquivo e 1 `assertFileExists` para cada um dos **4 controllers** que ele importava: `OperationalImplantationController`, `ImplantationAreaController`, `ImplantationHistoryController` e `ImplantationTaskController`. O bloco estático não mudou nessa etapa (139 → 139), o que fecha a conta: **139 + 38 = 177**.

Verificação por arquivo no estado base: `Operational/Routes/api.php` → `classes=4, asserts=5`; `Wizard/Routes/api.php` → `classes=1, asserts=2`; `WorkSites/Routes/api.php` → `classes=2, asserts=3`; `Settings/Routes/api.php` (base) → `classes=3, asserts=4`. Os demais arquivos (Auth, Clients, Company, Cpanel, Permissions e `routes/api.php`) têm a **mesma** contagem nos dois repositórios, o que isola a diferença ao laço dos arquivos removidos.

A diferença **177 → 169** desta etapa decompõe-se em **7 assertions do laço** (Wizard −2, WorkSites −3, `Settings`/`shift-types`+`scale-types` −2) **+ 1 assertion do bloco estático**. As 7 primeiras fecham exatamente com a remoção dos três arquivos/classe citados; a assertion estática isolada não é identificável individualmente porque o repositório não possui commits nem snapshot intermediário do arquivo de teste (o teste não existe em `gpros-crm-base`). O total atual de **169** é o medido e aprovado.

## 9. Schema legado pendente (nada alterado)

Nenhuma migration foi criada, alterada ou removida: `backend/database/migrations` continua com **87 arquivos**, dos quais **25** casam com termos do domínio Facilities/implantação. Destes, 22 tratam de estruturas exclusivas do domínio e 3 casam apenas incidentalmente (`2026_05_02_143500_create_plans_table.php` — coluna de cota `max_employees`; `2026_05_11_000004_cleanup_old_modules.php` — limpeza de módulos antigos; `2026_07_15_000001_align_clients_commercial_flow.php` — fluxo comercial de Clientes). O critério é o mesmo adotado na M2.6-D, que também preservou as migrations do módulo Operational removido — limpeza física de schema é etapa própria e destrutiva.

**Tabelas sem nenhuma referência no código ativo** (0 ocorrências em `app/`; existem apenas via migration):

`work_sites`, `employees`, `shift_types`, `site_shifts`, `site_base_journeys`, `supervisors`, `post_supervisors`, `schedules`, `schedule_entries`, `schedule_assignments`, `employee_assignments`, `work_scales`, `work_scale_allocations`, `time_events`, `occurrences`, `occurrence_actions`, `implantations`, `operational_implantations`, `implantation_areas`, `implantation_tasks`, `implantation_history`, `scale_types`, `posts`.

Migrations correspondentes (exemplos): `2026_04_22_160012_create_posts_table.php`, `..._160013_create_work_sites_table.php`, `..._160018_create_employees_table.php`, `..._160020_create_shift_types_table.php`, `..._160021_create_site_shifts_table.php`, `..._160022_create_site_base_journeys_table.php`, `..._160023_create_supervisors_table.php`, `..._160024_create_post_supervisors_table.php`, `..._160025_create_schedules_table.php`, `..._160026_create_schedule_entries_table.php`, `..._160027_create_schedule_assignments_table.php`, `..._160028_create_employee_assignments_table.php`, `..._160029_create_work_scales_table.php`, `..._160030_create_work_scale_allocations_table.php`, `..._160031_create_time_events_table.php`, `..._160032_create_occurrences_table.php`, `..._160033_create_occurrence_actions_table.php`, `..._160035_create_implantations_table.php`, `2026_04_27_200000_alter_implantations_add_wizard_fields.php`, `2026_05_07_170050_alter_work_sites_table_for_commercial_module.php`, `2026_05_25_171800_create_scale_types_table.php`, `2026_09_15_090100/090200/090300/090400_*` (implantação Operational).

**Tabelas preservadas e em uso:** `clients`, `client_addresses`, `client_contacts`, `client_occurrences` (via `ClientOccurrenceService` e `Client::occurrences()`), `contracts` e `contract_services` (propostas comerciais), `plans`, `available_services`, `company_*`, `users`, `user_company_access`, `groups`, `group_templates*`, `modules`, `group_module_permissions`, `audit_log`, `cache*`, `personal_access_tokens`.

Pendência registrada (etapa de banco, com plano de migração de dados): colunas `work_site_id` remanescentes em `client_occurrences` (`2026_08_10_000001_add_work_site_id_to_client_occurrences_table.php`) e os ajustes de `contract_services` para contratos de posto (`2026_08_14_120100_expand_contract_services_for_work_site_contracts.php`), além das 23 tabelas órfãs listadas acima. **Nenhum dado foi apagado nesta etapa.**

## 10. Isolamento e limitações

- `gpros-crm-base` **não foi modificado**: nenhum arquivo alterado nos últimos 2 dias fora de `vendor`/`node_modules`. Foi usado apenas para medição (leitura e execução de comandos com caches/views redirecionados para `/tmp`).
- **Nenhum banco foi acessado para escrita:** `route:list` e o PHPUnit rodaram com SQLite em memória e cache em array; nenhuma migration, seeder ou comando `db:*` foi executado.
- Nenhum serviço externo, container ou Docker foi iniciado; nenhuma dependência foi instalada.
- `backend/bootstrap/cache` continua **inexistente** (situação pré-existente), pois todos os caches foram direcionados para `/tmp`.
- **Rastreabilidade:** o repositório está na branch `main` **sem nenhum commit** e **sem remotes**, com todos os arquivos não rastreados. Por isso a separação fina entre o que saiu em M2.6-A/B/C e em M2.7-A depende de registros textuais, não de histórico de versão. Os números de rotas, o diff de arquivos do frontend e as contagens de assertions foram obtidos por **medição direta de artefatos comparáveis** (`gpros-crm-base` ⇄ projeto atual), o que mantém a verificação reproduzível pelos comandos descritos nas seções 2, 6 e 8.
- Ferramentas usadas nesta etapa: `git status/log` (sem commits), `php -l`, `php artisan route:list --sort=definition --json`, `php vendor/bin/phpunit --no-configuration --do-not-cache-result --log-junit`, `grep`/`find`/`diff`/`comm` (varredura de resíduos e diffs). O índice **CodeGraph** não estava disponível nesta sessão; a descoberta foi feita por leitura direta e varredura de código, e essa contingência fica registrada.
- Não foi criado commit nem realizado push, conforme a restrição de escopo.

**M2.7-A encerrada. Aguardar QA da Gerência.**

