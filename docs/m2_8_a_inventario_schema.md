# M2.8-A — Inventário do schema legado de Facilities e classificação A/B/C/D

> **Revisado na M2.8-B** (`docs/m2_8_b_validacao_plano.md`): §1 e §3.2 passaram a registrar também as **5 FKs** no formato `->foreign(...)->references(...)->on(...)` (total de 122 FKs declaradas); o §5.3 inclui `employee_assignments.employee_id` como dependente de `employees`; o V5 (§9) referencia as 20 tabelas C por `§5.2` + `§5.3` do plano.

## 1. Resultado

Etapa **exclusivamente analítica**. Foram produzidos dois artefatos (`docs/m2_8_a_inventario_schema.md` e `docs/m2_8_a_plano_saneamento.md`). **Nenhum** banco foi acessado, **nenhuma** migration/seeder/comando `db:*` foi executado, **nenhum** arquivo de código funcional foi alterado e **nenhum** commit ou push foi feito.

| Indicador | Valor medido |
|---|---|
| Migrations em `backend/database/migrations` | **87** |
| Tabelas criadas por `Schema::create` | **51** |
| Tabelas identificadas **sem** migration de criação | **1** (`module_functionalities`) |
| Tabela de framework fora de `Schema::create` | **1** (`migrations`, criada pelo próprio migrator) |
| Total de tabelas inventariadas | **52** + `migrations` (infraestrutura) |
| Classe **A — Núcleo SaaS** | **16** |
| Classe **B — Negócio reutilizável** | **12** |
| Classe **C — Facilities exclusivo** | **20** |
| Classe **D — Indeterminado** | **4** |
| FKs declaradas por `ALTER TABLE ... ADD CONSTRAINT` | **49** constraints distintas (51 statements; 2 reusam o nome da constante `self::FOREIGN_KEY_NAME = 'fk_contract_services_role_company'`) |
| FKs inline (`foreignId()` + `->constrained()`) | **68** (67 com tabela explícita + 1 automática em `company_module_settings`) |
| FKs por `->foreign(...)->references(...)->on(...)` | **5** (3 simples + 2 com nome explícito; inclui os self-FKs `fk_contracts_parent_contract` e `fk_clients_parent`) |
| **Total de FKs declaradas** | **122** (49 + 68 + 5) |
| Colunas residuais em tabelas **preservadas** | **5** |
| Migrations/seeders executados | **0 / 0** |
| DDL/DML executado | **nenhum** |
| Commits / push | **nenhum** |

## 2. Método, ferramentas e contingência

### 2.1 CodeGraph — indisponível (contingência registrada)

O índice inexiste nesta cópia do repositório. Verificação literal:

```
$ codegraph explore 'Schema create migrations models'
✗ CodeGraph isn't available here — no .codegraph/ index exists in
  /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica.
```

A ferramenta MCP `codegraph_explore` também não existe nesta sessão. Conforme o §6 do SPEC (`CodeGraph é opcional: se indisponível, utilizar leitura direta e buscas estáticas, registrando a limitação`), a descoberta foi feita por leitura direta de arquivos e varredura estática equivalente, com os comandos abaixo registrados para reprodução.

### 2.2 Instrumentos de medição (todos somente leitura)

| Instrumento | Função | Local |
|---|---|---|
| `digest.php` | Parser estático das 87 migrations: extrai cada `Schema::create`/`Schema::table`/`hasColumn`/`hasTable`/`dropIfExists` com as linhas `$table->...`, FKs e índices daquele bloco (1.232 linhas de digest). | `/tmp/gpros_m28a/digest.txt` |
| `refs.sh` | Conta referências por **nome de tabela entre aspas** em `backend/` e `frontend/`, excluindo `migrations/`, `vendor/`, `node_modules/`, `.next/`; lista os arquivos de cada ocorrência. | `/tmp/gpros_m28a/refs.sh` |
| `fac.sh` | Varredura por identificadores Facilities (`work_site`, `shift_type`, `scale_type`, `implantation`, …), inventário de tabelas tocadas por **cada seeder**, grep de módulos/permissões legados, config de banco e estrutura do frontend. | `/tmp/gpros_m28a/fac.sh` |
| Parser `php -r` de FKs | Extrai todo `ALTER TABLE <x> ADD CONSTRAINT <y> FOREIGN KEY (...) REFERENCES <z>(...)` das migrations, inclusive declarações multilinha. | execução inline |
| `grep`/`find`/`wc`/`ls` | Contagens, existência de artefatos, `git status`, presença de `.env`, `docker-compose.yml`. | execução inline |

Nenhum instrumento escreve em disco dentro do projeto, abre conexão de rede ou toca qualquer banco: os artefatos vivem em `/tmp/gpros_m28a/`.

## 3. Universo inventariado

### 3.1 Origem de cada tabela

| Origem | Quantidade | Observação |
|---|---|---|
| `Schema::create(...)` em migration | 51 | Tabelas do projeto. |
| Sem migration de criação | 1 | `module_functionalities` — citada por `2026_07_10_160000_rename_contracts_module_to_proposals.php` (DML), sem nenhum `create_*`, sem model e sem seeder. Proveniência externa ao histórico versionado. |
| Criada pelo framework | 1 | `migrations` (controle do migrator). |
| **Total** | **53** | 51 + 1 + 1. |

### 3.2 Padrões de DDL relevantes para o saneamento

1. **FKs por três vias.** 68 chamadas `foreignId()->constrained()` (67 com tabela explícita + 1 automática), 5 declarações no formato `$table->foreign(...)->references(...)->on(...)` (inclui os self-FKs `fk_contracts_parent_contract` e `fk_clients_parent`, escritos com dois argumentos em `foreign()`) e 49 constraints distintas por `DB::statement('ALTER TABLE ... ADD CONSTRAINT ...')` (51 statements; duas delas usam o nome vindo da constante `self::FOREIGN_KEY_NAME = 'fk_contract_services_role_company'`, no `up()`/`down()` de `2026_08_14_130000`) — muitas delas **compostas** (`(company_id, x_id) → (company_id, id)`). Qualquer remoção de tabela precisa derrubar as três formas, e a ordem importa porque a FK composta referencia a segunda coluna. *(Contagens recontadas na M2.8-B: `docs/m2_8_b_validacao_plano.md` §3.)*
2. **Idempotência parcial.** 20 migrations protegem a operação com `Schema::hasColumn`/`hasTable`/`hasIndex`; as 19 migrations de criação usam `Schema::dropIfExists` no `down()`. Nem todas as alterações são idempotentes (ex.: `2026_08_14_130000` faz `dropForeign` sem checagem de existência da constraint).
3. **SQL específico de MySQL.** `ALGORITHM=INPLACE`, `LOCK=NONE`, `MODIFY`, backticks e `SHOW COLUMNS FROM clients LIKE 'status'` (em `ClientOccurrenceService`) — o schema alvo é MySQL 8.
4. **Ambiente de dados.** `docker-compose.yml` define `mysql:8.0` (base `gpros`, volume `gpros_mysql_data`). Não existe `backend/.env` (apenas `.env.example`, com `DB_CONNECTION=sqlite`) nem arquivo SQLite no workspace; portanto **não há, nesta cópia, conexão alguma configurada** e o conteúdo real das tabelas é **inverificável por análise estática** (ver §9).

## 4. Classificação A/B/C/D — visão geral

Critérios aplicados (do SPEC §2) e a regra do §8: **nenhuma tabela foi classificada como descartável apenas pelo nome**. Cada classe foi atribuída por evidência — model existente, referência em código ativo, seeder, FK declarada ou ausência comprovada de todas elas.

| Classe | Definição aplicada | Qtd. | Tabelas |
|---|---|---|---|
| **A — Núcleo SaaS** | Autenticação, usuários, empresas, permissões, grupos, auditoria e infraestrutura compartilhada. | 16 | `companies`, `users`, `user_company_access`, `groups`, `modules`, `group_module_permissions`, `group_templates`, `group_template_permissions`, `audit_log`, `personal_access_tokens`, `cache`, `cache_locks`, `plans`, `available_services`, `company_module_settings`, `company_documents` |
| **B — Negócio reutilizável** | Clientes, contatos, propostas, contratos, serviços, financeiro e demais estruturas comerciais aproveitáveis. | 12 | `clients`, `client_addresses`, `client_contacts`, `client_segments`, `client_groups`, `client_proposals`, `client_proposal_items`, `client_occurrences`, `contracts`, `contract_services`, `roles`, `services` |
| **C — Facilities exclusivo** | Postos, escalas, turnos, ponto, supervisores, implantação operacional e tabelas sem uso fora desse domínio. | 20 | `posts`, `employees`, `site_shifts`, `site_base_journeys`, `supervisors`, `post_supervisors`, `schedules`, `schedule_entries`, `schedule_assignments`, `employee_assignments`, `work_scales`, `work_scale_allocations`, `time_events`, `occurrences`, `occurrence_actions`, `implantations`, `operational_implantations`, `implantation_areas`, `implantation_tasks`, `implantation_history` |
| **D — Indeterminado** | Finalidade/dependência não comprovável por análise estática (inclui tabelas *tethered* por FK a estruturas de negócio preservadas). | 4 | `work_sites`, `shift_types`, `scale_types`, `module_functionalities` |
| — (infra do framework) | Controle do migrator. | 1 | `migrations` |

**Destaque de risco (a favor da segurança):** três das quatro tabelas da classe D — `work_sites`, `shift_types` e `scale_types` — constam do §9 da M2.7-A como "sem referência no código ativo", mas **não** são descartáveis em bloco: são **destino de FKs de tabelas do negócio preservado** (`contracts.work_site_id`, `client_occurrences.work_site_id`, `contract_services.shift_type_id`, `contract_services.scale_type_id`). Enquanto essas colunas existirem, o `DROP TABLE` falha por integridade referencial. Por isso foram reclassificadas de C para **D**.

## 5. Inventário detalhado

### 5.1 Classe A — Núcleo SaaS (16)

| Tabela | Migration de criação | PK | Principais dependentes | Evidência de uso em código ativo | Seeders |
|---|---|---|---|---|---|
| `companies` | `2026_04_22_160000` (+`2026_04_27_210000`, `2026_04_28_170000`, `2026_05_02_151000`) | `id` | FK de quase todo o schema | `CompanyContext`, `AuthService`, `Cpanel/*` (18 refs) | `CompanySeeder`, `MasterCompanySeeder` |
| `users` | `2026_04_22_160001` (+`2026_05_04_180000`, `2026_05_06_110500`) | `id` | `user_company_access`, `audit_log`, `implantation_*`, `operational_implantations` | `Auth/Models/User`, `StoreUserRequest`, `Cpanel/*` (25 refs) | `UserSeeder`, `MasterCompanySeeder` |
| `user_company_access` | `2026_04_22_160002` (+`2026_04_27_130000`) | `id` | — | `Auth/Models/User`, `UserCompanyAccess`, `ClientContractService` (10 refs) | `UserCompanyAccessSeeder` |
| `groups` | `2026_04_22_160003` (+`2026_05_06_150000`) | `id` | `users.group_id`, `group_module_permissions` | `Permissions/Models/Group`, `GroupTemplateController` (8 refs) | `GroupSeeder` |
| `modules` | `2026_04_22_160004` (+`2026_04_23_210000`, `2026_05_06_140000`) | `id` | `group_module_permissions`, `group_template_permissions` | `PermissionService`, `MenuService`, `Cpanel/*` (14 refs) | `ModuleSeeder`, `ModuleFixSeeder`, `ModuleFunctionalitySeeder` |
| `group_module_permissions` | `2026_04_22_160005` | `id` | — | `PermissionService`, `PermissionsModuleTest` (8 refs) | `GroupModulePermissionSeeder`, `GroupModulePermissionFixSeeder` |
| `group_templates` | `2026_05_06_140100` | `id` | `group_template_permissions`, `groups.group_template_id` | `GroupTemplate` model, `CpanelGroupTemplateTest` | `GroupTemplateSeeder` |
| `group_template_permissions` | `2026_05_06_140100` | `id` | — | `GroupTemplatePermission` model + `GroupTemplateSeeder` (via model, sem string literal) | `GroupTemplateSeeder` |
| `audit_log` | `2026_04_22_160006` (+`2026_04_28_150000`) | `id` | — | `AuditLogService`, `AuthModuleTest` (4 refs) | — |
| `personal_access_tokens` | `2026_04_23_202022` (+`2026_04_27_120000`) | `id` | — | Sanctum + `CompanyController` | — |
| `cache` / `cache_locks` | `2026_04_28_151000` | `key` | — | `config/cache.php`, `config/database.php` | — |
| `plans` | `2026_05_02_143500` | `id` | `companies.plan_id` | `Plan` model, `PlanController`, `DashboardController` (6 refs) | `PlanSeeder` |
| `available_services` | `2026_04_27_140000` (+`2026_04_28_120000`) | `id` | `company_module_settings.service_id` | `AvailableServiceController`, `CompanyServiceController` (31 refs) | `AvailableServicesSeeder` |
| `company_module_settings` | `2026_04_27_140100` | `id` | — | `MenuService`, `PermissionService`, `CompanyServiceController` (16 refs) | `MasterCompanySeeder` |
| `company_documents` | `2026_04_28_160000` (+`2026_05_07_160000`) | `id` | `contracts.responsible_company_document_id` | `CompanyDocument` model, `CompanyController`, `CompanyDocumentTest` (8 refs) | — |

### 5.2 Classe B — Negócio reutilizável (12)

| Tabela | Migration de criação | PK | FKs de saída (declaradas) | Evidência de uso em código ativo | Seeders |
|---|---|---|---|---|---|
| `clients` | `2026_04_22_160009` (+`170020`, `000001_alter_clients_table_v2`, `000001_fix_client_unique_indexes`, `2026_07_15_000001`) | `id` | `companies`, `client_groups` (`fk_clients_group_company`), self (`fk_clients_parent`) | `Client` model, `ClientService`, `CnpjService`, `Clients/Routes/api.php` (13 refs) | `ClientSegmentSeeder`, `MasterCompanySeeder` |
| `client_addresses` | `2026_04_22_160010` (+`170030`) | `id` | `companies`, `clients` (`fk_client_addresses_client_company`) | `ClientAddress` model + `ClientAddressService` (convenção Eloquent, sem string literal) | — |
| `client_contacts` | `2026_04_22_160011` (+`170040`) | `id` | `companies`, `clients` (`fk_client_contacts_client_company`) | `ClientContact` model, `ClientContactService`, rotas ativas `clients/{clientId}/contacts` | — |
| `client_segments` | `2026_05_07_170000` | `id` | `companies` | `ClientSegment` model + `ClientSegmentController` | `ClientSegmentSeeder` |
| `client_groups` | `2026_05_07_170010` | `id` | `companies`, `client_segments` | `ClientGroupService`, `CnpjService` (3 refs) | — |
| `client_proposals` | `2026_05_11_000002` (+`2026_05_12_151100`, `2026_05_12_160000`, `2026_06_08_185558`, `2026_07_10_170000`) | `id` | `companies`, `clients` (`fk_client_proposals_client_company`), self (`parent_id`) | `ProposalService`, `ProposalController` | — |
| `client_proposal_items` | `2026_05_11_000003` (+`2026_05_12_151100`) | `id` | `companies`, `client_proposals`, `services` | `ClientProposalItem` model + `ProposalController` | — |
| `client_occurrences` | `2026_07_15_000002` (+`2026_08_10_000001`) | `id` | `companies`, `clients`, **`work_sites` (resíduo)** | `ClientOccurrence` model, `ClientOccurrenceService`, `Client::occurrences()`, `clientOccurrenceService.ts` | — |
| `contracts` | `2026_04_22_160015` (+`182000`, `194000`, `2026_08_14_120000`, `2026_09_04_120000/130000`, `2026_09_15_090000`) | `id` | `companies`, `clients`, `client_proposals`, `companies` (`linked_company_id`), `company_documents`, self (`parent_contract_id`), **`work_sites` (resíduo)** | `Contract` model, `ClientContractController`, `ClientContractService` | seeders de módulos |
| `contract_services` | `2026_04_22_160017` (+`2026_07_10_193000`, `2026_08_14_120100/130000/131000`) | `id` | `companies`, `contracts`, `roles` (`fk_contract_services_role_company`), `services`, **`shift_types` (resíduo)**, **`scale_types` (resíduo)** | `ContractService` model (1 ref) | — |
| `roles` | `2026_04_22_160014` | `id` | `companies` | `Role` model + `RoleSeeder`; destino de FK de `contract_services` e `employees` | `RoleSeeder` |
| `services` | `2026_05_12_151000` | `id` | `companies` | `Service` model, `CompanyController`, `Settings/Routes/api.php` (7 refs) | `ServiceSeeder` |

Todas as 12 usam `BelongsToCompany` (`app/Support/Models/BelongsToCompany.php`), o que sustenta multiempresa por escopo de query — nenhuma delas pode ser tocada de forma que quebre esse escopo.

### 5.3 Classe C — Facilities exclusivo (20)

Critério de classe comprovado para **todas as 20**: (a) **não possuem model** em `backend/app`; (b) **zero referências** (`grep -rnw`) em `backend/app`, `backend/routes`, `backend/tests`, `backend/database/seeders` e `frontend/` (fora do diretório de migrations); (c) existem no schema apenas porque a migration de criação permanece versionada; (d) **nenhum seeder** as toca.

| Tabela | Migration de criação (+posteriores) | PK | FKs de saída | Dependentes (FKs de entrada) |
|---|---|---|---|---|
| `posts` | `2026_04_22_160012` | `id` | `companies`, `clients` (`fk_posts_client_company`) | `post_supervisors.post_id`, `work_scales.post_id` |
| `employees` | `2026_04_22_160018` | `id` | `companies`, `roles` (`fk_employees_role_company`) | `schedule_entries.employee_id`, `schedule_assignments.employee_id`, `employee_assignments.employee_id`, `time_events.employee_id`, `occurrences.employee_id`, `work_scale_allocations.employee_id` |
| `site_shifts` | `2026_04_22_160021` | `id` | `companies`, `work_sites`, `contracts` (inline), `contract_services(id)` (`fk_site_shifts_contract_service`), `shift_types` | `employee_assignments.site_shift_id`, `schedule_entries.site_shift_id`, `schedules.site_shift_id` |
| `site_base_journeys` | `2026_04_22_160022` | `id` | `companies`, `work_sites` | — |
| `supervisors` | `2026_04_22_160023` | `id` | `companies` | `post_supervisors.supervisor_id`, `work_scale_allocations.supervisor_id` |
| `post_supervisors` | `2026_04_22_160024` | `id` | `companies`, `posts` (CASCADE), `supervisors` | — |
| `schedules` | `2026_04_22_160025` | `id` | `companies`, `work_sites`, `site_shifts`, `roles` | `schedule_entries.schedule_id`, `schedule_assignments.schedule_id` |
| `schedule_entries` | `2026_04_22_160026` | `id` | `companies`, `schedules`, `employees`, `shift_types`, `site_shifts` | — |
| `schedule_assignments` | `2026_04_22_160027` | `id` | `companies`, `schedules`, `employees` | — |
| `employee_assignments` | `2026_04_22_160028` | `id` | `companies`, `employees`, `work_sites`, `site_shifts`, `shift_types` | — |
| `work_scales` | `2026_04_22_160029` | `id` | `companies`, `posts` | `work_scale_allocations.work_scale_id` (CASCADE) |
| `work_scale_allocations` | `2026_04_22_160030` | `id` | `companies`, `work_scales` (CASCADE), `employees`, `shift_types`, `supervisors` | — |
| `time_events` | `2026_04_22_160031` | `id` | `companies`, `employees` | — |
| `occurrences` | `2026_04_22_160032` | `id` | `companies`, `employees` | `occurrence_actions.occurrence_id` |
| `occurrence_actions` | `2026_04_22_160033` | `id` | `companies`, `occurrences` | — |
| `implantations` | `2026_04_22_160035` (+`2026_04_27_200000`) | `id` | `companies`, `work_sites`, `clients` | — |
| `operational_implantations` | `2026_09_15_090100` | `id` | `companies`, `clients`, `contracts`, `work_sites`, `users` | `implantation_areas.implantation_id`, `implantation_history.implantation_id` |
| `implantation_areas` | `2026_09_15_090200` | `id` | `companies`, `operational_implantations`, `users` | `implantation_tasks.area_id`, `implantation_history.area_id` |
| `implantation_tasks` | `2026_09_15_090300` | `id` | `companies`, `implantation_areas`, `users` | `implantation_history.task_id` |
| `implantation_history` | `2026_09_15_090400` | `id` | `companies`, `operational_implantations`, `implantation_areas`, `implantation_tasks`, `users` | — |

**Observação de integridade:** `site_shifts` é a única tabela C com FK apontando para uma tabela **preservada** do negócio (`contract_services(id)`), o que é inofensivo para o saneamento (a dependência é da tabela C para a B, não o contrário) mas precisa constar da ordem de `DROP`.

**Conteúdo potencialmente relevante.** As tabelas C guardam dados operacionais de Facilities (postos, turnos, escalas, marcações de ponto, ocorrências operacionais e trilha de implantação). Como o módulo correspondente **não existe mais no código** (`find backend/app -ipath '*perational*'` → vazio; nenhuma rota `operational/*` registrada), não há caminho funcional para consumi-los. Ainda assim, o descarte depende de **verificação de dados reais** (§9) e de aval da Gerência — inclusive porque `operational_implantations`/`implantation_*` são as tabelas mais recentes do schema (2026-09-15) e podem conter registros de homologação.

### 5.4 Classe D — Indeterminado (4)

#### D1. `work_sites` (criação `2026_04_22_160013`; alter `2026_05_07_170050`)

- **Linhagem dupla — o motivo da classe.** Nasceu como estrutura Facilities (`zip_code`/`street`/`number`/`district`/`city`/`state` **NOT NULL**, `cnpj_site`) e foi **reaproveitada pelo módulo comercial** em `2026_05_07_170050_alter_work_sites_table_for_commercial_module.php`, que acrescentou `cnpj`, `razao_social`, `nome_fantasia`, `phone`, `email`, `contact_name`, `notes`, migrou dados via `DB::table('work_sites')` e criou `uq_work_sites_company_client_name` e `idx_work_sites_company_city_state`.
- **PK/FKs.** PK `id`; FKs de saída: `companies`, `clients` (`fk_work_sites_client_company`, composta). FKs de **entrada**: `contracts.work_site_id` (`fk_contracts_work_site_company`), `client_occurrences.work_site_id` (via `constrained('work_sites')`), `site_shifts`, `site_base_journeys`, `schedules`, `employee_assignments`, `implantations`, `operational_implantations`.
- **Uso em código:** **0** referências a `work_site`/`work_sites` em `backend/app`, `backend/routes`, `backend/tests`, `backend/database/seeders` e `frontend/`. A única ocorrência textual é um comentário legado na linha 979 de `frontend/app/(main)/comercial/clientes/[clientId]/page.tsx`.
- **Risco de dropar agora:** alto — falharia por FK de **duas tabelas preservadas** (`contracts`, `client_occurrences`) e destruiria a única estrutura que ainda nomeia “posto do cliente”.
- **Decisão exigida (produto/arquitetura):** `work_sites` é “posto Facilities” a extinguir **ou** “unidade do cliente” a retomar no módulo comercial? Os 7 campos comerciais de 2026-05-07 sugerem a segunda leitura. Até a decisão, **não remover**.

#### D2. `shift_types` (`2026_04_22_160020`) e D3. `scale_types` (`2026_05_25_171800`)

- **Uso em código:** 0 referências; sem model; sem seeder.
- **Tethers (por que são D, e não C):** `2026_08_14_120100_expand_contract_services_for_work_site_contracts.php` acrescentou a `contract_services` (**preservada**) as colunas `shift_type_id` → `shift_types` e `scale_type_id` → `scale_types`, com FK inline. Medição: `shift_type_id`/`scale_type_id` têm **0 ocorrências** em `backend/app` (o `ContractService` nem os lista em `$fillable`) — são **colunas resíduo com FK viva**.
- **Consequência:** as tabelas só podem cair depois das colunas; as colunas, depois de confirmar por dados que nenhum registro as usa.
- **Nota de negócio:** “turnos” e “escalas” são conceitos genéricos que a Gráfica pode querer reter como catálogo. A mesma migration criou `service_value` em `contract_services`, coluna que **é usada** (`ContractService::$fillable` + cast) e **não** é resíduo.

#### D4. `module_functionalities` (sem migration de criação)

- **Existência comprovada:** `2026_07_10_160000_rename_contracts_module_to_proposals.php` executa `DB::table('module_functionalities')->where('slug', 'contracts.cadastro' | 'contracts.servicos' | 'contracts.aditivos')->update([...])` — a tabela existe em ambientes migrados e tem registros com esses slugs.
- **Ausência de rastro:** não há `Schema::create`, model, seeder ou rota que a use. As funcionalidades atuais do produto são gravadas como **linhas filhas em `modules`** (`ModuleFunctionalitySeeder` cria `clients.cadastro`, `contracts.servicos`, … com `parent_id`), indicando que `module_functionalities` foi **substituída** pelo modelo hierárquico de `modules`.
- **Risco de dropar cegamente:** o `down()` da migration de rename volta a escrever nela; o conteúdo é desconhecido. Classe **D** — remover apenas após checar existência/conteúdo (§9) e após tratar o `down()` daquela migration.

## 6. Itens de análise exigidos pelo SPEC §3

### 6.1 Reconciliação com as 23 tabelas órfãs da M2.7-A

A M2.7-A (§9) listou 23 tabelas “sem nenhuma referência no código ativo”. Esta etapa **confirma as 23** e as subdivide por decisão de risco:

| Situação na M2.8-A | Qtd. | Tabelas |
|---|---|---|
| Confirmadas como **C** (descartáveis após verificação de dados) | 20 | `posts`, `employees`, `site_shifts`, `site_base_journeys`, `supervisors`, `post_supervisors`, `schedules`, `schedule_entries`, `schedule_assignments`, `employee_assignments`, `work_scales`, `work_scale_allocations`, `time_events`, `occurrences`, `occurrence_actions`, `implantations`, `operational_implantations`, `implantation_areas`, `implantation_tasks`, `implantation_history` |
| Reclassificadas para **D** (FK viva a partir de tabela preservada) | 3 | `work_sites`, `shift_types`, `scale_types` |

Foram identificadas ainda **2 estruturas** fora daquela lista: `module_functionalities` (§5.4/D4) e a coluna `clients.estimated_work_sites` (§6.5).

### 6.2 `client_occurrences.work_site_id`

- **Criação:** `2026_08_10_000001_add_work_site_id_to_client_occurrences_table.php` — idempotente (`Schema::hasColumn`), cria o índice `idx_client_occurrences_work_site_status` e a FK `constrained('work_sites')->nullOnDelete()`.
- **Uso em código:** `ClientOccurrence::$fillable` **não** contém `work_site_id`; **0 ocorrências** de `work_site_id` em `backend/app` e `backend/tests`. Coluna **resíduo de interface**, sem produtor e sem consumidor.
- **Mitigação:** a coluna é `NULLABLE`, logo não bloqueia `DROP COLUMN`; empilhamento de índice/constraint é resolvido pelo MySQL 8 na ordem correta (§plano, Fase 2). Exige confirmar por dados se há valores preenchidos (eles representam “posto do cliente” e precisam de exportação prévia).
- **Classificação:** coluna resíduo em tabela **B**; tratada **antes** de qualquer `DROP TABLE`.

### 6.3 Alterações Facilities em `contract_services`

| Migration | O que fez | Estado hoje |
|---|---|---|
| `2026_07_10_193000` | `service_id`, `service_name`, `shift_info`, `scale_info` | `service_id`/`service_name` **em uso** (proposta comercial); `shift_info`/`scale_info` fora de `$fillable` |
| `2026_08_14_120100` | `shift_type_id` → `shift_types`, `scale_type_id` → `scale_types`, `service_value` | `service_value` **em uso**; `shift_type_id`/`scale_type_id` = **resíduo com FK viva** (0 refs em `app/`) |
| `2026_08_14_130000` | `role_id` passa a `NULL` + FK composta `fk_contract_services_role_company` | fixa a dependência `contract_services` → `roles` (**preservada**) |
| `2026_08_14_131000` | `unit_value`/`total_value` passam a `NULL` | neutro para o saneamento |

### 6.4 Registro legado do módulo `occurrences` e permissões relacionadas

- **Código já limpo (M2.7-A/B):** `ModuleSeeder` declara **15** módulos (o id 13 `occurrences` foi removido) e `ModuleFunctionalitySeeder`/`ModuleFixSeeder` não citam mais `occurrences`, `worksites`, `employees`, `schedules`, `timetracking`, `operations`, `operacional`, `shift-types` nem `scale-types` (grep por esses slugs nos seeders: **0 resultados**).
- **Banco possivelmente sujo (não verificado nesta etapa):** (a) linha `modules` id 13 `slug='occurrences'`; (b) linhas filhas de `modules` com `parent_id` apontando para módulos Facilities; (c) linhas em `group_module_permissions` e `group_template_permissions` referenciando esses módulos; (d) registros em `module_functionalities`.
- **Sintoma observável:** o menu é montado a partir de `modules` + permissões (`MenuService`); uma linha `occurrences` remanescente produz **link morto** para `/occurrences` (página excluída na M2.7-B). Risco de **navegação**, não de dados nem técnico.
- **Verificação obrigatória (somente leitura):** itens V1–V3 do §9.

### 6.5 Nomenclatura potencialmente herdada (planos, contratos, configurações)

| Item | Origem | Uso medido | Recomendação preliminar |
|---|---|---|---|
| `plans.max_employees` | `2026_05_02_143500_create_plans_table.php` | `Plan::$fillable` + cast (5 refs backend); **0** no frontend | **Reter.** É cota de plano (não é tabela Facilities). Renomear é decisão de produto, sem impacto de integridade. |
| `contracts.work_site_id` | `2026_04_22_160015` (+ FK) | 0 refs em `app/`; **não** está em `Contract::$fillable` | **Remover na Fase 2** (após checagem de dados). |
| `contracts.application_gpros_ponto`, `application_gpros_rh_digital`, `application_gpros_tag_service`, `includes_materials_equipment_inputs`, `materials_equipment_inputs_notes`, `general_notes`, `contract_name`, `contract_total_value`, `term_months` | `2026_08_14_120000_expand_contracts_for_work_site_contracts.php` | em `Contract::$fillable`/casts; **0** em controllers/requests; **0** no frontend | **Reter.** São atributos do contrato comercial; “gpros_ponto/rh_digital/tag_service” referenciam outro produto GPROS — avaliar rótulo, não a coluna. |
| `clients.estimated_work_sites` | `2026_07_15_000001_align_clients_commercial_flow.php` | **0** referências em backend **e** frontend (medido) | **Remover na Fase 2** (resíduo sem UI e sem API). |
| `clients.status` com valor `implantacao` | `2026_04_22_160009` | valor de negócio usado no fluxo comercial | **Reter** (vocabulário comercial, não estrutura Facilities). |
| `status_posto`, `status_turnos`, `status_escala`, `status_colaboradores` (tabela `implantations`) | `2026_04_22_160035` | 0 refs | Cai junto com a tabela `implantations`. |

## 7. Validação do núcleo (SPEC §5)

Confirmado **por análise estática** que nenhuma estrutura exigida pelo núcleo está na lista de remoção. O plano só toca tabelas das classes C/D e **5 colunas residuais** em tabelas preservadas.

| Área do núcleo | Estruturas que a sustentam | Atingida pelo saneamento? | Evidência |
|---|---|---|---|
| **Login e autenticação** | `users`, `personal_access_tokens`, `AuthService`, `Auth/Routes/api.php` | **Não** | Nenhuma tabela C/D é usada pelo Auth; `users`=25 refs, `personal_access_tokens`=1 |
| **Usuários e permissões** | `users`, `groups`, `group_module_permissions`, `group_templates`, `group_template_permissions`, `modules`, `PermissionService`, `MenuService` | **Não** em estrutura | Nenhuma dessas tabelas está em C/D. **Atenção a dados**: linhas de módulos Facilities devem sair na Fase 1 com suas permissões, senão ficam órfãs (V1–V2) |
| **Multiempresa** | `companies`, `user_company_access`, `company_module_settings`, `CompanyContext`, trait `BelongsToCompany` nas 12 tabelas B | **Não** | Trait presente em todos os models preservados; nenhuma coluna `company_id` é removida |
| **Auditoria** | `audit_log`, `AuditLogService`, trait `TracksUserAudit` | **Não** | `audit_log` guarda `entity`/`entity_id` **sem FK** para as entidades; nada de auditoria está no escopo |
| **Clientes e ocorrências comerciais** | `clients`, `client_addresses`, `client_contacts`, `client_segments`, `client_groups`, `client_occurrences`, `ClientOccurrenceService` | **Não** (só a coluna resíduo `client_occurrences.work_site_id`) | `ClientOccurrence::$fillable` não usa a coluna; remoção não afeta query/rota |
| **Propostas e contratos comerciais** | `client_proposals`, `client_proposal_items`, `contracts`, `contract_services`, `ProposalService`, `ClientContractService` | **Não** (só `contracts.work_site_id`, `contract_services.shift_type_id/scale_type_id`) | 0 refs em `app/` para as três colunas; ausentes de `$fillable` |
| **Financeiro** | Módulos `bank-accounts`, `chart-accounts`, `payables` + 4 páginas `(main)/financeiro/*` | **Não** | **Não existe tabela financeira** nas 87 migrations nem rota `financial/*` no backend (módulo é UI-only hoje) — não há schema a proteger |
| **Configurações e administração** | `companies`, `company_documents`, `company_module_settings`, `available_services`, `plans`, `modules`, `groups`, `cpanel/*`, `settings/*` | **Não** | Nenhuma em C/D; `plans.max_employees` foi explicitamente mantido |

**Baseline funcional de referência.** A última medição executada da aplicação é a da M2.7-B: **103 rotas** (99 API + 4 non-API) e **PHPUnit `OK (6 testes, 170 assertions)`**. Nesta etapa **não** se reexecutou `route:list`/PHPUnit, por disciplina do SPEC §6 (a suíte de feature usa `RefreshDatabase`, o que implicaria executar migrations, e não há banco configurado nesta cópia — ver §3.2 e §10). O saneamento futuro deve reproduzir exatamente essa medição como critério de não regressão.

## 8. Inconsistência preexistente de `clientAddressService.ts` (registro, sem correção)

- **Sintoma:** `frontend/services/clientAddressService.ts` consome endpoints que **não existem** no backend — `GET/POST /clients/{clientId}/addresses` e `PUT /client-addresses/{id}`, `DELETE /client-addresses/{id}`, `PUT /client-addresses/{id}/set-main`.
- **Contraprova:** `backend/app/Modules/Clients/Routes/api.php` não registra **nenhuma** rota de endereço (registra contatos, ocorrências, propostas e contratos). Os artefatos de backend existem, mas estão desconectados: `ClientAddressController`, `ClientAddressService`, `StoreClientAddressRequest`, model `ClientAddress` e tabela `client_addresses` (classe **B**).
- **Causa provável:** o fluxo comercial migrou os campos de endereço para o próprio `clients` (`2026_05_11_000001_alter_clients_table_v2` cria `zip_code`, `street`, `number`, `complement`, `district`, `city`, `state`), deixando o serviço de endereços como código morto no frontend.
- **Ação nesta etapa:** **nenhuma**, conforme o §5 do SPEC (apenas registro). Impacto no saneamento: **zero** — `client_addresses` permanece intacta e a divergência é de API/UI, não de schema.

## 9. Verificações pendentes dependentes de dados reais

Nenhuma foi executada (não há conexão configurada e o SPEC §6 proíbe acesso a banco). São verificações **somente leitura**, a executar **antes** das fases destrutivas, com resultado anexado ao futuro relatório de execução:

| # | Verificação | Comando de referência (read-only) | Bloqueia |
|---|---|---|---|
| V1 | Módulos Facilities remanescentes e seus filhos | `SELECT id, slug, parent_id, name, is_active FROM modules WHERE slug IN ('occurrences','worksites','employees','schedules','timetracking','operations','operacional','shift-types','scale-types','posts','implantations') OR parent_id IN (SELECT id FROM modules WHERE slug IN ('occurrences','worksites','employees','schedules','timetracking','operations','operacional'));` | Fase 1 |
| V2 | Permissões órfãs ou apontando para módulos legados | `SELECT COUNT(*) FROM group_module_permissions p LEFT JOIN modules m ON m.id = p.module_id WHERE m.id IS NULL;` (idem `group_template_permissions`) | Fase 1 |
| V3 | Conteúdo de `module_functionalities` | `SELECT COUNT(*) AS linhas, MIN(created_at), MAX(updated_at) FROM module_functionalities;` | Fase 6 |
| V4 | Colunas resíduo com conteúdo | `SELECT COUNT(*) FROM contracts WHERE work_site_id IS NOT NULL;` · `SELECT COUNT(*) FROM client_occurrences WHERE work_site_id IS NOT NULL;` · `SELECT COUNT(*) FROM contract_services WHERE shift_type_id IS NOT NULL OR scale_type_id IS NOT NULL;` · `SELECT COUNT(*) FROM clients WHERE estimated_work_sites <> 1;` | Fase 2 |
| V5 | Volume por tabela C | `SELECT COUNT(*) FROM <tabela>` para cada uma das 20 tabelas C (10 folhas + 10 não-folha: `§5.2` e `§5.3` do plano; ordem definitiva em `§5.0`) | Fases 3–4 |
| V6 | FKs reais apontando para C/D | `SELECT TABLE_NAME, CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IN (<20 C ∪ work_sites, shift_types, scale_types>);` | Fases 3–5 |
| V7 | Visões, triggers e rotinas que citem C/D | `SELECT TABLE_NAME, VIEW_DEFINITION FROM information_schema.VIEWS WHERE TABLE_SCHEMA = DATABASE();` · `SELECT TRIGGER_NAME, EVENT_OBJECT_TABLE FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE();` · `SELECT ROUTINE_NAME FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_DEFINITION LIKE '%work_sites%';` | Fases 3–6 |
| V8 | Deriva do histórico de migrations | `SELECT COUNT(*) FROM migrations;` (esperado **87**) e listagem dos registros `2026_08_14%` / `2026_09_15%` | Fase 0 |
| V9 | Índices/constraints que o saneamento precisa derrubar | `SHOW CREATE TABLE contracts;` (confirmar `uq_contracts_company_id` e `fk_contracts_work_site_company`) e `SHOW CREATE TABLE contract_services;` | Fase 2 |
| V10 | Instância alvo: produção, homologação ou somente dados de teste | Confirmação formal da Gerência sobre o volume `gpros_mysql_data` a ser saneado | Todas |

## 10. Limitações e governança

- **Nenhum banco foi acessado** (nem para leitura): não existe `backend/.env` (apenas `.env.example`, com `DB_CONNECTION=sqlite`) nem arquivo SQLite no workspace. O alvo real declarado em `docker-compose.yml` é `mysql:8.0` (base `gpros`, volume `gpros_mysql_data`), não iniciado nesta etapa. Por consequência, **tudo que depende de dados reais está marcado como pendente** (§9) e nada foi inferido de conteúdo de tabela.
- **CodeGraph indisponível** (índice `.codegraph/` inexistente; MCP ausente) → contingência registrada em §2.1, conforme o §6 do SPEC.
- **Precisão do inventário:** digest produzido por parser heurístico de blocos de migration, verificado por contagens independentes (`Schema::create` = **51**; `ADD CONSTRAINT` = 51 ocorrências / **49** constraints distintas; `->constrained(` = **68**; arquivos = **87**; `Schema::create` por `grep` = 51). **Recontagem independente na M2.8-B** (parser próprio + `grep` cruzado, sem banco): 87 arquivos, 51 `Schema::create`, 51 `ADD CONSTRAINT` → 49 nomes distintos, 68 `->constrained(` (67 explícitas + 1 automática), 5 `->foreign(...)` e **122 FKs declaradas** — ver `docs/m2_8_b_validacao_plano.md` §3. Duas estruturas aparecem apenas por referência indireta e ficam destacadas: `module_functionalities` (sem criação versionada) e `migrations` (framework).
- **Governança — pré-requisito registrado (SPEC §6):** a branch é `main` **sem nenhum commit** (`fatal: your current branch 'main' does not have any commits yet`), **sem remotes**, com **12 entradas de topo não rastreadas** (`backend/`, `frontend/`, `docs/`, `docker-compose.yml`, …). **Antes de qualquer saneamento destrutivo é obrigatório existir um commit inicial**, que serve simultaneamente de linha de base auditável e de ponto de retorno.
- **Nenhuma alteração de banco, migration, seeder, dependência ou código funcional.** Docker não foi iniciado; nenhum `db:*`, `migrate`, `seed`, `route:list` ou PHPUnit foi executado nesta etapa.
- **Nenhum commit e nenhum push.**
- **Artefatos de medição (fora do projeto):** `/tmp/gpros_m28a/digest.php`, `/tmp/gpros_m28a/digest.txt`, `/tmp/gpros_m28a/refs.sh`, `/tmp/gpros_m28a/fac.sh`.
- **Continuação:** o plano ordenado de saneamento — pré-condições, ordem por dependência, tratamento de dados, validação e recuperação — está em `docs/m2_8_a_plano_saneamento.md`. **Nada será executado sem aprovação expressa da Gerência.**
