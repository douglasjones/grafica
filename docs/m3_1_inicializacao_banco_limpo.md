# M3.1 — Inicialização do banco limpo GPROS Gráfica

## 1. Resultado

O GPROS Gráfica passou a ter um **caminho de inicialização limpo** — `backend/database/migrations-core/` — que cria o schema do novo produto (núcleo SaaS + estruturas comerciais reutilizáveis) **sem nenhuma tabela do domínio Facilities** e **sem nenhum dado legado**. O caminho foi executado **exclusivamente** no MySQL descartável `gpros_sanit_mysql` e validado (integridade referencial, contagens, ausência de resíduos e smoke test transacional).

| Indicador | Valor medido |
|---|---|
| Migrations históricas em `database/migrations` | **87** (preservadas, **nenhuma alterada**) |
| Migrations no caminho limpo (`migrations-core`) | **57** — 52 cópias fiéis + 5 cópias adaptadas |
| Migrations históricas **excluídas** do caminho limpo | **30** (24 de tabelas Facilities + 6 por resíduo/DML legado) |
| Arquivos publicados em `migrations-core` | **58** (57 `.php` + `README.md`), 244 KB |
| Migrations executadas | **57 / 57 → `DONE`** (0 falhas, 0 `ROLLBACK`) |
| Tabelas no banco inicializado | **29** = 28 de negócio + `migrations` |
| Tabelas exclusivas de Facilities presentes | **0** (de 24 candidatas) |
| Colunas resíduo Facilities presentes | **0** (de 5) |
| Constraints de FK | **48** (53 colunas de FK) — reconciliadas 48/48 com o DDL declarado |
| FKs com tabela-pai ausente / FKs → Facilities | **0 / 0** |
| Índices distintos (`info_schema.statistics`) | **108** |
| Views / triggers / rotinas | **0 / 0 / 0** |
| Engine / collation | **InnoDB** / `utf8mb4_unicode_ci` em **29/29** tabelas — colação vem de `config/database.php` (`DB_COLLATION`, default `utf8mb4_unicode_ci`), e não do default do servidor (`utf8mb4_0900_ai_ci`) |
| `CHECK TABLE` | **29 / 29 `OK`** |
| Smoke test transacional | **28 tabelas** exercitadas; 85 linhas dentro da transação; violação de FK **bloqueada**; após `ROLLBACK`: **57** linhas (só `migrations`) |
| Linhas de dados importados | **0** (nenhum seeder executado) |
| Seeders executados | **0** |
| Alterações no banco original (`gpros-crm-base`) | **nenhuma** (somente leitura) |
| Alterações no projeto `gpros-crm-base` (arquivos/containers/volumes) | **nenhuma** |
| Commits / push | **nenhum** |
| Credenciais expostas neste relatório | **0** |

**Entrega:** `backend/database/migrations-core/` (caminho de inicialização + `README.md`), `backend/bootstrap/cache/.gitignore` (correção de scaffolding — §8) e este relatório.

## 2. Método, instrumentos e contingência CodeGraph

### 2.1 CodeGraph — indisponível (contingência registrada, AGENTS.md)

A primeira ação de descoberta foi a consulta obrigatória ao CodeGraph. Retorno literal:

```
$ codegraph explore 'migrations schema tables DatabaseSeeder'
✗ CodeGraph isn't available here — no .codegraph/ index exists in
  /Volumes/MACWORK/gpros-workspace/02-products/gpros-grafica. If you are an AI agent:
  continue with your usual tools; indexing is the user's decision, do not run it yourself.

$ codegraph status
ℹ Project: .../gpros-grafica
⚠ Not initialized
```

A ferramenta MCP `codegraph_explore` não está disponível nesta sessão e o índice `.codegraph/` não existe nesta cópia (não foi executado `codegraph init`/`sync`, por ser decisão do proprietário). Aplicou-se a contingência do SPEC §6 — leitura direta e varredura estática — e a limitação está registrada em §9.

### 2.2 Reaproveitamento das etapas anteriores

Nenhuma auditoria foi repetida. Foram reutilizados:

| Fonte | Uso nesta etapa |
|---|---|
| `docs/m2_8_a_inventario_schema.md` | classificação A/B/C/D das 52 tabelas (16 A + 12 B + 20 C + 4 D) e FKs declaradas |
| `docs/m2_8_a_plano_saneamento.md` §5.1 | as **5 colunas resíduo** (F2) e a ordem FK → índice → coluna |
| `docs/m2_8_b_validacao_plano.md` | correções de contagem/ordem e a nota de escopo de `shift_info`/`scale_info` |
| `docs/m2_10_a_consolidacao_dominio.md` | decisões **DD-1/DD-2/DD-3** (extinguir `work_sites`, remover `shift_types`/`scale_types`) |
| `docs/m2_10_b_preparacao_ambiente.md` §3 | decisão **O-4 / Opção A** — preservar as 87 migrations, saneamento por migrations novas |
| `docs/m2_10_f_auditoria_origem_banco.md` §11/§14 | procedimento de subida isolada e riscos herdados (aceite §5) |
| `/tmp/gpros_m28a/digest.txt` | digest das 87 migrations (1.232 linhas) usado como base da classificação |

### 2.3 Instrumentos desta etapa (todos fora do repositório, em `/tmp/gpros_m31/`)

| Instrumento | Função |
|---|---|
| `classificacao.txt` | classificação mecanizada dos 87 arquivos: tabelas em `Schema::create`/`Schema::table` + tokens Facilities por arquivo |
| `build_clean_path.sh` | monta `migrations-core` copiando as 57 necessárias e registrando as 30 exclusões |
| `fidelidade.txt` | `sha256` de cada cópia comparado ao original (52 `FIEL` / 5 `ADAPTADA`) |
| `criadas.txt` / `alvos.txt` / `alvos_fora.txt` | conferência estática: todo alvo de FK/`DB::table`/`REFERENCES` pertence ao conjunto criado |
| `run_migrations.sh` | execução das migrations no banco descartável por runner efêmero (§5) |
| `migrate_run.log` | log integral da execução (57 `DONE`) |
| `backend/validate.php` | validador: contagens, grafo de FKs, colunas resíduo e smoke test transacional com `ROLLBACK` |
| `validate.json` | saída estruturada do validador (evidência citada em §7) |

## 3. Classificação das 87 migrations históricas

Regra aplicada (derivada do SPEC M3.1 §4–§7 e das decisões O-4/DD-1/DD-2/DD-3): a migration entra no caminho limpo se for **necessária ao núcleo SaaS ou às estruturas comerciais**; é **adaptada** se for necessária mas depender de objeto Facilities; é **excluída** se (a) criar/alterar tabela exclusiva de Facilities, (b) existir apenas para sustentar objeto Facilities, (c) criar coluna resíduo já aprovada para remoção em F2, ou (d) for DML de normalização de dados legados — sem efeito em banco vazio.

| Classe | Qtd. | Tratamento |
|---|---|---|
| Necessária e independente de Facilities | 52 | cópia **fiel** (`sha256` idêntico ao original) |
| Necessária, com dependência Facilities | 5 | cópia **adaptada** (§3.2) |
| Exclusiva de Facilities (classes C/D) | 24 | **excluída** (§3.3a) |
| Dependência/resíduo/DML legado | 6 | **excluída** (§3.3b) |
| **Total** | **87** | 57 no caminho + 30 excluídas |

**Nenhum arquivo de `database/migrations/` foi criado, alterado, renomeado ou apagado.** A fidelidade das cópias é verificável (§12): 52 arquivos batem `sha256` byte a byte com o original.

### 3.1 Cópias fiéis (52)

`create_companies`, `create_users`, `create_user_company_access`, `create_groups`,
`create_modules`, `create_group_module_permissions`, `create_audit_log`,
`create_clients`, `create_client_addresses`, `create_client_contacts`,
`create_roles`, `create_contract_services`, `create_personal_access_tokens`,
`alter_modules_add_hierarchy_and_roles`, `add_company_id_to_personal_access_tokens_table`,
`add_is_default_to_user_company_access_table`, `create_available_services_table`,
`create_company_module_settings_table`, `alter_companies_add_settings_fields`,
`add_is_required_to_available_services_table`, `add_security_columns_to_audit_log_table`,
`create_cache_tables`, `create_company_documents_table`,
`add_profile_fields_to_companies_table`, `create_plans_table`,
`normalize_companies_plan_status_and_main_document`, `add_must_change_password_to_users_table`,
`add_celular_to_users_table`, `add_permission_hierarchy_fields_to_modules_table`,
`create_group_templates_tables`, `add_group_template_id_to_groups_table`,
`create_client_segments_table`, `create_client_groups_table`,
`alter_clients_table_for_commercial_module`, `alter_client_addresses_table_for_commercial_module`,
`alter_client_contacts_table_for_commercial_module`, `create_client_proposals_table`,
`create_client_proposal_items_table`, `fix_client_unique_indexes`, `create_services_table`,
`add_service_id_to_client_proposal_items_table`, `update_client_proposals_for_cl9`,
`add_parent_and_status_to_client_proposals`, `add_closed_at_to_client_proposals`,
`add_client_links_to_contracts_table`, `expand_contract_services_for_client_contracts`,
`add_contract_category_and_linked_company_to_contracts`, `create_client_occurrences_table`,
`expand_contracts_for_work_site_contracts` *(corpo 100% comercial — ver observação)*,
`make_role_id_nullable_on_contract_services`,
`make_unit_and_total_value_nullable_on_contract_services`,
`add_closing_fields_to_contracts_table`.

> **Observação (2026_08_14_120000 — `expand_contracts_for_work_site_contracts`):** apesar do nome,
> o corpo adiciona apenas campos comerciais a `contracts` (`contract_name`, `term_months`,
> `contract_total_value`, `responsible_company_document_id` → `company_documents`, flags
> `application_gpros_*`, `general_notes`). Nenhuma referência a objeto Facilities foi encontrada
> (varredura por token **e** leitura integral do arquivo), por isso é cópia fiel; o nome original
> foi mantido para preservar a rastreabilidade do histórico.

### 3.2 Cópias adaptadas (5)

| Arquivo | `sha256` original → cópia | Adaptação (única, também documentada no cabeçalho do arquivo) |
|---|---|---|
| `2026_04_22_160015_create_contracts_table.php` | `90d646d1a4bca9a5` → `d98f6bb68167f813` | removida a coluna `work_site_id` e a FK `fk_contracts_work_site_company` → `work_sites(company_id, id)` (**F2#2**) |
| `2026_05_11_000001_alter_clients_table_v2.php` | `323ea65d6d37093f` → `91e10a5573f4123d` | removido `UPDATE clients SET name = COALESCE(...)` e o backfill `UPDATE clients JOIN client_addresses`; DDL comercial (colunas + ENUM) mantido |
| `2026_07_15_000001_align_clients_commercial_flow.php` | `e10078b3c16dfb13` → `807edac0ed1ecfc3` | removida a coluna `estimated_work_sites` (**F2#5**) e dois `UPDATE` de status legado; `registration_type` e ENUM final mantidos |
| `2026_08_14_120100_expand_contract_services_for_work_site_contracts.php` | `b0b7c1ffe5bc4794` → `ecbe53d55781725d` | removidas as colunas `shift_type_id`/`scale_type_id` e suas FKs (**F2#3/#4**); `service_value` mantido |
| `2026_09_04_120000_normalize_contract_status_case.php` | `be673aa14179d1ba` → `6756c195df48ed57` | removido o DML de conversão de caixa; mantido `ALTER TABLE contracts MODIFY status VARCHAR(30) NOT NULL DEFAULT 'active'` |

As colunas removidas são **exatamente** as 5 colunas resíduo aprovadas na F2 (`docs/m2_8_a_plano_saneamento.md` §5.1). Nenhuma outra coluna, índice, tipo, default ou ordem de campo foi tocada.

### 3.3 Migrations excluídas (30)

**(a) 24 migrations que criam/alteiam tabelas exclusivas de Facilities (classes C/D do inventário):**

`create_posts_table`, `create_work_sites_table`, `create_employees_table`,
`create_shift_types_table`, `create_site_shifts_table`, `create_site_base_journeys_table`,
`create_supervisors_table`, `create_post_supervisors_table`, `create_schedules_table`,
`create_schedule_entries_table`, `create_schedule_assignments_table`,
`create_employee_assignments_table`, `create_work_scales_table`,
`create_work_scale_allocations_table`, `create_time_events_table`, `create_occurrences_table`,
`create_occurrence_actions_table`, `create_implantations_table`,
`alter_implantations_add_wizard_fields`, `create_scale_types_table`,
`create_operational_implantations_table`, `create_implantation_areas_table`,
`create_implantation_tasks_table`, `create_implantation_history_table`.

É o conjunto completo dos `Schema::create` de Facilities existentes no histórico — conferido por varredura: **nenhum** desses nomes aparece em `Schema::create`/`Schema::table` de `migrations-core`.

**(b) 6 migrations excluídas por outro motivo:**

| Arquivo | Motivo (com evidência medida) |
|---|---|
| `2026_09_15_090000_add_company_id_id_unique_to_contracts_table.php` | O único consumidor do índice `uq_contracts_company_id` é a FK composta `operational_implantations(company_id, contract_id) → contracts(company_id, id)`, conforme o próprio docblock da migration. Varredura por `REFERENCES contracts` em `migrations-core`: **0 ocorrências** de FK simples do núcleo apontando para `contracts(company_id, id)`. |
| `2026_08_10_000001_add_work_site_id_to_client_occurrences_table.php` | Cria **exclusivamente** `client_occurrences.work_site_id` + `idx_client_occurrences_work_site_status` (**F2#1**). |
| `2026_05_07_170050_alter_work_sites_table_for_commercial_module.php` | Altera a tabela Facilities `work_sites` (campos comerciais e índices), extinta por **DD-1**. A preservação dos dados comerciais dessa tabela segue a **O-1** (exportação; sem migração automática para `client_addresses`) e **não** é objeto da inicialização limpa. |
| `2026_07_10_160000_rename_contracts_module_to_proposals.php` | DML em `module_functionalities` — tabela **sem migration de criação** e com **0 referências** em `app/`, `routes/`, `tests/` e `database/seeders/`. Executá-la em banco limpo abortaria com *table doesn't exist*. |
| `2026_05_11_000004_cleanup_old_modules.php` | DML de limpeza de linhas legadas em `modules`/`group_module_permissions`/`group_template_permissions`. |
| `2026_05_07_160000_release_soft_deleted_company_document_cnpjs.php` | DML que reescreve `cnpj` de documentos soft-deleted pré-existentes. |

As três últimas são **DML puro**: operam sobre linhas que não existem em banco limpo, e a etapa M3.1 proíbe importar registros (§6) e executar seeders (§7). Mantê-las no caminho somaria risco sem efeito.

## 4. O caminho de inicialização limpo

**Local:** `backend/database/migrations-core/` — diretório **irmão** de `database/migrations/`, não incluído no caminho padrão do migrator (Laravel descobre `database/migrations/*_*.php` sem recursão), o que impede execução acidental pelo comando sem `--path`.

**Comando oficial de inicialização:**

```bash
php artisan migrate --path=database/migrations-core --force
```

**Garantias de projeto deste caminho:**

1. Nenhum objeto Facilities é criado (nem transitoriamente): as 24 migrations que os criam não estão no diretório — não há "cria e depois derruba".
2. Nenhuma coluna resíduo Facilities é criada (as 5 aprovadas em F2 nunca chegam a existir).
3. Nenhum dado é inserido: as 3 migrations de DML legado foram excluídas e nenhum seeder é executado pelo comando.
4. O histórico permanece auditável: os nomes de arquivo das cópias são **idênticos** aos das migrations originais, então a tabela `migrations` do banco limpo aponta para nomes existentes em `database/migrations/` (§6.2).
5. `README.md` no diretório documenta propósito, comando, contagens, as 5 adaptações, as 30 exclusões e o alerta de não rodar o caminho legado em banco limpo.

## 5. Execução no banco descartável

### 5.1 Isolamento (por que um runner efêmero)

O ambiente `gpros_sanit_mysql` foi construído (M2.10-C/E) com **nenhuma porta publicada** e rede `gpros_sanit_network` do tipo `internal` — por definição, inalcançável a partir do host. Logo, o cliente de banco tem de estar **dentro** da rede interna. Optou-se pelo mecanismo menos invasivo possível:

| Decisão | Justificativa |
|---|---|
| Runner efêmero `docker run --rm` (não um serviço do Compose) | não altera `infrastructure/sanitization/docker-compose.sanit.yml` (que documenta explicitamente "nada de backend/worker/scheduler") nem o estado do ambiente descartável |
| Imagem **local pré-existente** `gpros-crm-base-backend:latest` (PHP 8.3 + `pdo_mysql`) | nenhuma imagem foi construída ou baixada (`docker build`/`pull` não executados) |
| Nome fixo `gpros_m31_runner` / `gpros_m31_validator` + `--rm` | identificação inequívoca e **zero resíduo** (§7.6) |
| Nenhum volume publicado, nenhuma porta publicada | mesmo isolamento do sanit |
| Aplicação montada a partir de **cópia em `/tmp/gpros_m31/backend`** (`rsync` do `backend/`) | **o repositório não é montado nem escrito** — inclusive `storage/` e `bootstrap/cache/` são criados apenas na cópia |
| Credencial lida do arquivo de segredos do ambiente descartável e entregue por `--env-file` com modo `600` | senha nunca em linha de comando, nunca impressa; conferência de integridade por *round-trip* de tamanho (40 bytes no host = 40 bytes no container) |
| Alvo único | `gpros_sanit_mysql` → base `gpros_sanit`, usuário `gpros_sanit` (**nunca** a base `gpros`) |

Nenhum container, volume, rede ou arquivo do projeto `gpros-crm-base` foi criado, iniciado, parado ou modificado.

### 5.2 Sequência executada

| # | Passo | Resultado |
|---|---|---|
| 1 | `docker exec gpros_sanit_mysql` (somente leitura): baseline | servidor **8.0.46**, charset/collation `utf8mb4`/`utf8mb4_0900_ai_ci`, base `gpros_sanit` com **0 tabelas**, usuário `gpros_sanit@%` |
| 2 | `rsync` de `backend/` para `/tmp/gpros_m31/backend` + criação dos diretórios voláteis do Laravel **na cópia** | repositório intacto |
| 3 | `docker run --rm … php artisan migrate --path=database/migrations-core --force --no-interaction` | `Preparing database` → `Creating migration table (143,43 ms)` → `Running migrations` → **57/57 `DONE`** |
| 4 | Tempo somado das migrations | **10.061 ms**; maior item `2026_08_14_120000_expand_contracts_for_work_site_contracts` (**904,15 ms**); 0 falhas, 0 `ROLLBACK` |
| 5 | Validador `validate.php` (contagens, FKs, resíduo, smoke test) | §6/§7 |
| 6 | `CHECK TABLE` nas 29 tabelas | 29/29 `status OK` |

Log integral: `/tmp/gpros_m31/migrate_run.log` (evidência de execução, cópia resumida no Anexo A).

## 6. Resultado: tabelas criadas e migrations executadas

### 6.1 Tabelas criadas (28 + `migrations`)

| Classe (inventário M2.8-A) | Qtd. | Tabelas |
|---|---|---|
| **A — Núcleo SaaS** | 16 | `companies`, `users`, `user_company_access`, `groups`, `modules`, `group_module_permissions`, `group_templates`, `group_template_permissions`, `audit_log`, `personal_access_tokens`, `cache`, `cache_locks`, `plans`, `available_services`, `company_module_settings`, `company_documents` |
| **B — Negócio reutilizável** | 12 | `clients`, `client_addresses`, `client_contacts`, `client_segments`, `client_groups`, `client_proposals`, `client_proposal_items`, `client_occurrences`, `contracts`, `contract_services`, `roles`, `services` |
| Infraestrutura do migrator | 1 | `migrations` |
| **Total** | **29** | — |

Comparação com o inventário da etapa anterior: **A = 16/16** e **B = 12/12** preservadas; **C = 0/20** e **D = 0/4** (`work_sites`, `shift_types`, `scale_types`, `module_functionalities`) ausentes. O `Schema::create` do caminho limpo retorna **28 nomes distintos** e nenhum deles pertence a Facilities.

### 6.2 Migrations registradas

`SELECT COUNT(*) FROM migrations` → **57**, exatamente as 57 executadas (todas `DONE` no log). Os nomes registrados são os do histórico (`2026_04_22_160000_create_companies_table` … `2026_09_04_130000_add_closing_fields_to_contracts_table`), de modo que a trilha do banco limpo é comparável, nome a nome, com `database/migrations/` e com as 30 exclusões de §3.3.

### 6.3 Evidência das remoções aprovadas (estrutura real do banco inicializado)

| Verificação | Evidência |
|---|---|
| `contracts.work_site_id` ausente | colunas: `id, company_id, client_id, source_proposal_id, linked_company_id, responsible_company_document_id, contract_type, contract_category, parent_contract_id, code_or_identifier, contract_name, client_name, status, start_date, end_date, closed_at, closing_notes, term_months, monthly_value, contract_total_value, application_gpros_ponto, application_gpros_rh_digital, application_gpros_tag_service, includes_materials_equipment_inputs, materials_equipment_inputs_notes, general_notes, created_at, updated_at, created_by, updated_by, deleted_at` |
| `contracts.status` canônico | `varchar(30) NOT NULL DEFAULT 'active'` (efeito da adaptação de `2026_09_04_120000`) |
| `client_occurrences.work_site_id` ausente | 0 colunas com esse nome |
| `clients.estimated_work_sites` ausente / `registration_type` presente | 0 / 1 |
| `clients.status` (ENUM final preservado) | `enum('prospeccao','em_negociacao','fechado','em_implantacao','implantado','sem_interesse','cancelado')` — **estrutura de negócio não alterada** |
| `contract_services` | `id, company_id, contract_id, service_id(null), service_name(null), role_id(null), quantity, shift_info(null), scale_info(null), unit_value(null), total_value(null), service_value(null), notes(null), …` — `shift_type_id`/`scale_type_id` ausentes; `service_value` presente; `role_id` nullable (como no histórico) |

## 7. Validação

### 7.1 Integridade referencial

| Verificação | Resultado |
|---|---|
| Constraints de FK no banco | **48** (53 colunas de FK; 5 constraints compostas) |
| Reconciliação com o DDL declarado | **48/48** = 36 `->constrained(` + 5 `->foreign()->references()` + 7 `ADD CONSTRAINT` executados (8 ocorrências no diretório; 1 delas no `down()` de `2026_08_14_130000`) → **nenhuma FK silenciosamente ausente** |
| FKs cuja tabela-pai não existe no banco | **0** |
| FKs que apontam para tabela/coluna Facilities | **0** |
| Índices distintos | **108** |
| Views, triggers, rotinas | 0, 0, 0 |

### 7.2 Validação estrutural do InnoDB

`CHECK TABLE` executado para as **29** tabelas, dentro do próprio container: todas retornaram `status OK` (nenhuma linha com status diferente de `OK`). Engine único: **InnoDB**.

### 7.3 Smoke test transacional (prova funcional do grafo de FKs)

Executado pelo validador, **integralmente dentro de uma transação** com `ROLLBACK` ao final:

1. **Ordem topológica** do grafo real de FKs calculada em tempo de execução (Kahn, ignorando auto-referências) — 29 nós: `available_services, cache, cache_locks, group_templates, migrations, modules, plans, companies, company_documents, company_module_settings, group_template_permissions, groups, personal_access_tokens, roles, services, users, audit_log, client_segments, group_module_permissions, user_company_access, client_groups, clients, client_addresses, client_contacts, client_occurrences, client_proposals, contracts, client_proposal_items, contract_services`.
2. **28 tabelas** receberam uma linha cada (todas as tabelas de negócio), com os pais resolvidos pela própria ordem topológica — **nenhuma violação de FK**.
3. Total de linhas **dentro** da transação: **85** = 28 inseridas + 57 de `migrations`.
4. **Teste negativo:** inserção com FK inválida (`user_company_access(company_id=987654, user_id=987654)`) foi **bloqueada** pelo servidor: `SQLSTATE[23000] / 1452 Cannot add or update a child row: a foreign key constraint fails`.
5. Após `ROLLBACK`: **57 linhas** em todo o banco, apenas em `migrations` (`{"migrations": 57}`) e **0** em todas as 28 tabelas de negócio.

### 7.4 Ausência de tabelas exclusivas de Facilities

Interseção entre as 29 tabelas criadas e as 24 tabelas Facilities do inventário (20 classe C + `work_sites`, `shift_types`, `scale_types`, `module_functionalities`): **vazia**. Também não há coluna resíduo: **0/5** (`contracts.work_site_id`, `client_occurrences.work_site_id`, `contract_services.shift_type_id`, `contract_services.scale_type_id`, `clients.estimated_work_sites`).

### 7.5 Nenhum dado legado importado

| Verificação | Resultado |
|---|---|
| Linhas nas 28 tabelas de negócio | **0** (antes, dentro da transação de teste e depois do `ROLLBACK`) |
| Dump/arquivo da origem utilizado | **nenhum** (o dump histórico não foi aberto para importação) |
| Seeders executados | **0** (migração sem `--seed`; nenhum `db:seed`) |
| Container/volume da origem montado | **nenhum** |

### 7.6 Higiene do ambiente e do repositório

| Verificação | Resultado |
|---|---|
| Containers residuais do runner/validador | **0** (`--rm`); `docker ps -a` não lista `gpros_m31_*` |
| Containers na rede `gpros_sanit_network` | apenas `gpros_sanit_mysql` |
| `gpros_sanit_mysql` | `Up … (healthy)`, sem reinícios; nenhuma porta publicada |
| Escrita no repositório durante a execução | **nenhuma** (aplicação montada a partir de `/tmp/gpros_m31/backend`) |
| `gpros-crm-base` (arquivos) | inalterado — `git status` mostra apenas o mesmo arquivo não rastreado pré-existente (`docs/reports/T1_DIAGNOSTICO_REAPROVEITAMENTO_BASE.md`) |
| Containers/volumes do `gpros-crm-base` | não iniciados, parados ou alterados |
| `git status` no `gpros-grafica` | apenas os artefatos desta etapa (`backend/database/migrations-core/`, `backend/bootstrap/cache/`, este relatório) + itens pré-existentes das fases anteriores; **nenhum commit/push** (`HEAD = f2af7b1`) |

## 8. Correção de scaffolding encontrada na execução

A primeira execução de `php artisan migrate` **falhou antes de tocar o banco**, com:

```
The /var/www/html/bootstrap/cache directory must be present and writable.
   at vendor/laravel/framework/src/Illuminate/Foundation/PackageManifest.php:179
```

**Causa medida:** o repositório `gpros-grafica` não possui o diretório `backend/bootstrap/cache/` — que é scaffolding padrão do skeleton Laravel e é **exigido por `php artisan`** (gravação do pacote manifest). O próprio `.gitignore` da raiz já o espera (`/backend/bootstrap/cache/*` com a exceção `!/backend/bootstrap/cache/.gitignore`, linhas 73–74), e o projeto de origem o possui:

```
gpros-crm-base/backend/bootstrap/cache/.gitignore  (14 bytes)
```

O mesmo defeito atinge o deploy: `backend/Dockerfile` executa `chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache`, que falharia em um clone novo.

**Ação:** restaurado `backend/bootstrap/cache/.gitignore` com conteúdo **idêntico** ao da origem — `*` + `!.gitignore` (14 bytes), confirmado por `cmp` contra `gpros-crm-base` (`GITIGNORE_IDENTICO_A_ORIGEM`). É o único arquivo alterado/criado fora de `migrations-core` e deste relatório.

**Limite respeitado:** os demais diretórios voláteis (`storage/framework/cache`, `views`, `sessions`, `logs`) **não** foram criados no repositório — vivem em caminho ignorado pelo Git e não são necessários com `CACHE_STORE=database` (a tabela `cache` existe, §6.1). Eles foram criados **apenas na cópia de trabalho** `/tmp/gpros_m31/backend`.

**Enquadramento no STOP (§6.1 da SPEC):** não é alteração de estrutura de negócio já aprovada, não é acesso ao banco original e não é operação destrutiva fora do ambiente descartável — é arquivo de scaffolding do framework que o próprio `.gitignore` do repositório referencia. Registrado aqui para ciência da Gerência.

## 9. Observações e limitações

1. **CodeGraph indisponível** (§2.1): toda a classificação veio de leitura direta e varredura estática (parser de tokens + `sha256` + contagens cruzadas), sem índice semântico.
2. **Duplicação deliberada:** o caminho limpo **copia** 57 migrations em vez de movê-las ou consolidá-las, para atender simultaneamente à decisão **O-4/Opção A** (preservar as 87 históricas) e à diretriz M3.1 de não recriar domínio removido. Mitigação: `README.md`, hashes e regra explícita de "não editar as cópias" — ver R-M3.1-1.
3. **Colunas `shift_info`/`scale_info` mantidas** (4 no total: `contract_services` e `client_proposal_items`): estão **fora** do escopo de remoção aprovado — a M2.8-B §5.1 as excluiu da F2 por exigirem decisão própria. Não criam tabela nem FK. Ver D-M3.1-2.
4. **`clients.status` mantém `'em_implantacao'` e `'implantado'`:** o ENUM final do fluxo comercial foi preservado **sem alteração**; mexer nele seria mudar estrutura de negócio aprovada (STOP).
5. **`uq_contracts_company_id` não é criado:** o índice existe apenas para a FK de `operational_implantations` (§3.3b). Nenhuma FK do núcleo depende dele (0 ocorrências). É reversível com uma linha, se a Gerência optar por manter paridade estrutural com o histórico.
6. **Colunas `application_gpros_ponto` / `application_gpros_rh_digital` / `application_gpros_tag_service` mantidas** em `contracts`: são flags de produto do grupo (não objetos Facilities) e constam da estrutura comercial aprovada.
7. **Colação:** as 29 tabelas ficaram em `utf8mb4_unicode_ci` porque `config/database.php` define `DB_COLLATION` (default `utf8mb4_unicode_ci`), e não pelo default do servidor sanit (`utf8mb4_0900_ai_ci`). O comportamento é o mesmo do ambiente oficial herdado; se o ambiente de destino exigir `0900_ai_ci`, basta definir `DB_COLLATION`.
8. **Validação limitada ao schema:** não houve boot da aplicação com HTTP, nem execução de testes de feature, lint ou build — a validação é de banco (migrations executadas, grafo de FKs, `CHECK TABLE`, smoke test) e de arquivos (sintaxe `php -l` nos 57 arquivos, hashes).
9. **Estado do banco descartável após a etapa:** `gpros_sanit` passou de **0 → 29 tabelas** e continua **sem nenhuma linha de negócio** (§7.5). Sem seeders, não há empresa/usuário para login — ver D-M3.1-3.
10. **`module_functionalities` não existe no schema versionado** (nem no caminho limpo): qualquer funcionalidade futura que presuma essa tabela precisa de migration própria.

## 10. Pendências e decisões solicitadas à Gerência

| # | Pendência | Evidência / impacto | Recomendação |
|---|---|---|---|
| **D-M3.1-1** | **Tabelas de infraestrutura do framework não existem** (`sessions`, `password_reset_tokens`, `jobs`, `failed_jobs`, `job_batches`). Os defaults são de banco: `config/session.php` → `env('SESSION_DRIVER','database')`; `config/queue.php` → `env('QUEUE_CONNECTION','database')`; `config/cache.php` → `env('CACHE_DRIVER','database')` (**este já coberto**: `cache` e `cache_locks` existem). Nenhuma das 87 migrations as cria — a ausência já havia sido registrada na M2.10-F. | esquecer sessão/queue em runtime = erro de tabela inexistente | (a) adicionar migrations de framework ao caminho limpo (`make:session-table`/`queue:table`) ou (b) fixar `SESSION_DRIVER=file`/`QUEUE_CONNECTION=sync` no ambiente. **Não decidido nesta etapa** (criaria tabelas fora do inventário aprovado). |
| **D-M3.1-2** | Colunas resíduo `shift_info`/`scale_info` (M2.8-B §5.1 as deixou fora da F2). | 4 colunas presentes no banco limpo | decidir remoção (nova migration no caminho limpo) ou retenção como campo livre de turno/escala. |
| **D-M3.1-3** | **Dados mínimos de operação.** A etapa proibiu seeders; o banco nasce 100% vazio, logo **não há login possível** (sem empresa, usuário, grupo, plano, módulos). | 0 linhas nas 28 tabelas | definir o kit oficial de provisionamento (seeders já existentes: `PlanSeeder`, `ModuleSeeder`, `GroupSeeder`, `UserSeeder`, `MasterCompanySeeder`…) ou provisionamento assistido, em etapa própria. |
| **D-M3.1-4** | **Política do caminho legado.** As 87 migrations continuam no caminho padrão; rodar `php artisan migrate` (sem `--path`) em um banco criado pelo caminho limpo criaria tabelas Facilities e abortaria em `module_functionalities`. | risco operacional real (R-M3.1-2) | decidir entre: arquivar as 30 excluídas em diretório próprio, manter aviso no `README` (estado atual) ou tornar o caminho limpo o único caminho de instalação nova. |
| **D-M3.1-5** | `uq_contracts_company_id` excluído do caminho limpo (§3.3b, §9.5). | 0 FKs do núcleo dependem dele | confirmar a exclusão (recomendada) ou reincorporá-lo por paridade estrutural. |

## 11. Riscos

| # | Risco | Severidade | Mitigação aplicada / recomendada |
|---|---|---|---|
| **R-M3.1-1** | **Divergência entre cópias fiéis e as migrations originais** se alguém editar só um dos lados (ou se uma migration histórica for alterada depois). | média | `README.md` + cabeçalho nas adaptadas + hashes em §3.2/§12; regra explícita "cópias não se editam; mudança de estrutura entra por migration nova". |
| **R-M3.1-2** | `php artisan migrate` **sem `--path`** em banco limpo cria tabelas Facilities e falha em `module_functionalities`. | alta (operacional) | alerta no `README.md` do diretório e D-M3.1-4. |
| **R-M3.1-3** | Ausência das tabelas de framework (D-M3.1-1) quebra sessão/queue com os defaults atuais. | alta (runtime) | registrar; decidir antes de subir aplicação (D-M3.1-1). |
| **R-M3.1-4** | `docker build` do backend falhava por falta de `bootstrap/cache` (§8). | média | corrigido nesta etapa (`.gitignore` restaurado); recomenda-se conferir `.dockerignore` e o pipeline. |
| **R-M3.1-5** | Novas migrations do produto podem nascer no diretório errado e ficar fora do caminho limpo (ou entrar só no legado). | média | mesmo item de D-M3.1-4; documentar em `README-ARCH.md`/`AGENTS.md` quando a política de instalação for definida. |
| **R-M3.1-6** | `shift_info`/`scale_info` remanescentes podem induzir reuso de conceito de turno/escala do Facilities. | baixa | D-M3.1-2. |
| **R-M3.1-7** | Caminho limpo não foi exercitado contra um ambiente de aplicação (sem HTTP/boot); divergências de runtime só aparecerão na subida real. | média | validação de banco completa (§7) + recomendação de subir a aplicação no sanit antes do primeiro deploy. |

## 12. Reprodução das medições

```bash
# 1) classificação dos 87 arquivos (tabelas + tokens Facilities)
/tmp/gpros_m31/build_clean_path.sh && cat /tmp/gpros_m31/excluidos.txt

# 2) fidelidade das cópias (52 FIEL / 5 ADAPTADA)
for f in backend/database/migrations-core/*.php; do
  b=$(basename "$f"); a=$(shasum -a 256 "backend/database/migrations/$b" | cut -d' ' -f1)
  c=$(shasum -a 256 "$f" | cut -d' ' -f1); [ "$a" = "$c" ] && echo "FIEL $b" || echo "ADAPTADA $b"
done

# 3) sintaxe das cópias
for f in backend/database/migrations-core/*.php; do php -l "$f"; done   # 57/57 sem erro

# 4) execução no banco descartável (runner efêmero, nada escrito no repositório)
/tmp/gpros_m31/run_migrations.sh           # -> 57/57 DONE ; log em /tmp/gpros_m31/migrate_run.log

# 5) validação (contagens, FKs, resíduo, smoke test com ROLLBACK)
docker run --rm --name gpros_m31_validator --network gpros_sanit_network \
  --env-file /tmp/gpros_m31/runner.env -v /tmp/gpros_m31/backend:/var/www/html \
  -w /var/www/html gpros-crm-base-backend:latest php validate.php   # -> /tmp/gpros_m31/validate.json

# 6) integridade estrutural
docker exec gpros_sanit_mysql sh -lc 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" \
  mysql -u root -N -e "CHECK TABLE \`companies\`,\`contracts\` /* …29 tabelas… */" gpros_sanit'
```

Observação: o comando 6 foi executado com a lista completa das 29 tabelas lida de `validate.json`; todas retornaram `status OK`. O arquivo `/tmp/gpros_m31/runner.env` (credencial do ambiente descartável, modo `600`) é gerado pelo passo 4 e foi **removido ao final da etapa por higiene** — repita o passo 4 antes do passo 5. Nenhuma senha é registrada em log, neste relatório ou no repositório (conferência por *round-trip* de tamanho: 40 bytes no host = 40 no container).

## 13. Critérios de aceite da SPEC M3.1

| Critério | Situação | Evidência |
|---|---|---|
| Banco inicializado sem tabelas exclusivas de Facilities | **atendido** | 29 tabelas; interseção **vazia** com as 24 tabelas Facilities do inventário (§6.1, §7.4); 0 colunas resíduo |
| Núcleo SaaS e estruturas comerciais preservados | **atendido** | classe A **16/16** e classe B **12/12** (§6.1); autenticação (`users`, `personal_access_tokens`), empresas, permissões (`modules`, `group_module_permissions`, `group_templates`), auditoria (`audit_log`) e comercial (`clients`, `client_proposals`, `contracts`, `contract_services`, `services`, `roles`) presentes; ENUM e colunas comerciais intactos (§6.3) |
| Integridade referencial validada | **atendido** | 48 FKs reconciliadas **48/48** com o DDL declarado; 0 tabela-pai ausente; 0 FK → Facilities; `CHECK TABLE` **29/29 OK**; smoke test com 28 tabelas, teste negativo de FK bloqueado e `ROLLBACK` íntegro (§7.1–§7.3) |
| Nenhuma alteração no banco original | **atendido** | execução restrita a `gpros_sanit_mysql`/base `gpros_sanit`; containers e volumes do `gpros-crm-base` não iniciados/alterados; projeto original inalterado (§5.1, §7.6) |
| Nenhum dado legado importado | **atendido** | 0 linhas nas 28 tabelas de negócio; nenhum dump lido para importação; 0 seeders (§7.5) |
| Relatório com tabelas criadas, migrations executadas, testes e eventuais impedimentos | **atendido** | este documento (§6 tabelas/migrations, §7 testes, §8–§11 impedimentos/riscos) + `backend/database/migrations-core/README.md` |
| **Diretriz** — preservar as 87 migrations históricas sem apagar/reescrever histórico | **atendido** | `database/migrations/` com **87** arquivos, nenhum criado/alterado/removido; 52 cópias com `sha256` idêntico (§3, §12) |
| **Diretriz** — usar exclusivamente o MySQL descartável | **atendido** | alvo único `gpros_sanit_mysql` (§5.1) |
| **Diretriz** — não alterar `gpros-crm-base`, nem commit/push/deploy | **atendido** | §7.6; `HEAD = f2af7b1` sem commits novos |

## 14. STOP, restrições e encerramento

**Condições de parada da SPEC §6.1 — nenhuma ocorreu:**

| Condição | Situação | Fundamento |
|---|---|---|
| Necessidade de alterar a estrutura de negócio já aprovada | **não ocorreu** | as únicas diferenças estruturais em relação ao histórico são as cinco remoções **já aprovadas** (F2, `docs/m2_8_a_plano_saneamento.md` §5.1) e a **não criação** de objetos Facilities (DD-1/DD-2/DD-3, O-4). ENUMs, colunas comerciais, índices e defaults aprovados permanecem idênticos (§6.3). |
| Necessidade de acessar o banco original | **não ocorreu** | nenhum acesso ao banco/volumes do `gpros-crm-base` nesta etapa; a classificação usou somente os arquivos de migration do repositório. |
| Operação destrutiva fora do ambiente descartável | **não ocorreu** | 100% do DDL/DML de execução ocorreu em `gpros_sanit` (descartável). Nenhum `DROP`, `ALTER` ou `INSERT` fora dele. |
| Ato registrado fora do banco | **1** | restauração do scaffolding `backend/bootstrap/cache/.gitignore` (§8), idêntico à origem — não é estrutura de negócio e o `.gitignore` do próprio repositório o referenciava. |

**Nada além disso foi autorizado por esta etapa:** nenhum commit, push ou deploy; nenhum backup, restauração ou importação do banco legado; nenhuma execução do plano de saneamento M2.8/M2.10 (que segue exigindo as pré-condições P2–P5/P7 e a definição da instância alvo).

**Entrega:** `backend/database/migrations-core/` (57 migrations + `README.md`), `backend/bootstrap/cache/.gitignore` e `docs/m3_1_inicializacao_banco_limpo.md`.

**Encerrado — aguardando QA da Gerência.**

## Anexo A — Log da execução (evidência)

Saída de `php artisan migrate --path=database/migrations-core --force` no ambiente descartável
(`/tmp/gpros_m31/migrate_run.log`; coluna `DONE` omitida na formatação — todas as 57 linhas terminaram em `DONE`):

```text
   INFO  Preparing database.
   Creating migration table ................................. 143.43ms
   INFO  Running migrations.
  2026_04_22_160000_create_companies_table .................. 71.89ms
  2026_04_22_160001_create_users_table ...................... 94.96ms
  2026_04_22_160002_create_user_company_access_table ....... 146.30ms
  2026_04_22_160003_create_groups_table .................... 132.89ms
  2026_04_22_160004_create_modules_table .................... 25.66ms
  2026_04_22_160005_create_group_module_permissions_table .. 228.46ms
  2026_04_22_160006_create_audit_log_table .................. 85.95ms
  2026_04_22_160009_create_clients_table ................... 215.12ms
  2026_04_22_160010_create_client_addresses_table .......... 198.70ms
  2026_04_22_160011_create_client_contacts_table ........... 151.83ms
  2026_04_22_160014_create_roles_table ..................... 118.79ms
  2026_04_22_160015_create_contracts_table ................. 172.11ms
  2026_04_22_160017_create_contract_services_table ......... 225.68ms
  2026_04_23_202022_create_personal_access_tokens_table .... 336.09ms
  2026_04_23_210000_alter_modules_add_hierarchy_and_roles .. 505.29ms
  2026_04_27_120000_add_company_id_to_personal_access_tokens_table  245.98ms
  2026_04_27_130000_add_is_default_to_user_company_access_table ..... 62.08ms
  2026_04_27_140000_create_available_services_table ......... 51.05ms
  2026_04_27_140100_create_company_module_settings_table ... 566.32ms
  2026_04_27_210000_alter_companies_add_settings_fields .... 526.58ms
  2026_04_28_120000_add_is_required_to_available_services_table  46.86ms
  2026_04_28_150000_add_security_columns_to_audit_log_table  136.85ms
  2026_04_28_151000_create_cache_tables ..................... 75.60ms
  2026_04_28_160000_create_company_documents_table ......... 153.31ms
  2026_04_28_170000_add_profile_fields_to_companies_table .. 393.51ms
  2026_05_02_143500_create_plans_table ...................... 31.07ms
  2026_05_02_151000_normalize_companies_plan_status_and_main_document  282.34ms
  2026_05_04_180000_add_must_change_password_to_users_table . 43.82ms
  2026_05_06_110500_add_celular_to_users_table .............. 43.29ms
  2026_05_06_140000_add_permission_hierarchy_fields_to_modules_table  77.90ms
  2026_05_06_140100_create_group_templates_tables ........... 167.49ms
  2026_05_06_150000_add_group_template_id_to_groups_table ... 86.18ms
  2026_05_07_170000_create_client_segments_table ............ 68.17ms
  2026_05_07_170010_create_client_groups_table ............. 127.70ms
  2026_05_07_170020_alter_clients_table_for_commercial_module  269.79ms
  2026_05_07_170030_alter_client_addresses_table_for_commercial_module  65.89ms
  2026_05_07_170040_alter_client_contacts_table_for_commercial_module  203.85ms
  2026_05_11_000001_alter_clients_table_v2 ................. 519.20ms
  2026_05_11_000002_create_client_proposals_table .......... 132.35ms
  2026_05_11_000003_create_client_proposal_items_table ..... 103.54ms
  2026_05_12_000001_fix_client_unique_indexes ............... 94.24ms
  2026_05_12_151000_create_services_table .................. 100.21ms
  2026_05_12_151100_add_service_id_to_client_proposal_items_table  70.14ms
  2026_05_12_160000_update_client_proposals_for_cl9 ........ 125.38ms
  2026_06_08_185558_add_parent_and_status_to_client_proposals  167.47ms
  2026_07_10_170000_add_closed_at_to_client_proposals ....... 39.56ms
  2026_07_10_182000_add_client_links_to_contracts_table .... 175.24ms
  2026_07_10_193000_expand_contract_services_for_client_contracts  192.84ms
  2026_07_10_194000_add_contract_category_and_linked_company_to_contracts  135.89ms
  2026_07_15_000001_align_clients_commercial_flow .......... 149.15ms
  2026_07_15_000002_create_client_occurrences_table ........ 119.48ms
  2026_08_14_120000_expand_contracts_for_work_site_contracts  904.15ms
  2026_08_14_120100_expand_contract_services_for_work_site_contracts  49.54ms
  2026_08_14_130000_make_role_id_nullable_on_contract_services  134.80ms
  2026_08_14_131000_make_unit_and_total_value_nullable_on_contract_services  87.72ms
  2026_09_04_120000_normalize_contract_status_case .......... 15.79ms
  2026_09_04_130000_add_closing_fields_to_contracts_table .. 165.60ms
```

Total: **57 migrations executadas** (todas `DONE`), tempo somado **10.061 ms**, maior item
`2026_08_14_120000` (**904,15 ms**), 0 falhas e 0 `ROLLBACK`.

## Anexo B — Rastreabilidade com as etapas anteriores

| Etapa | Artefato consumido | Decisão/fato aplicado nesta etapa |
|---|---|---|
| M1 | `docs/m1_inventario_base.md` | inventário da base legada |
| M2.7-B | `docs/m2_7_b_consolidacao_core_saas.md` | núcleo consolidado (15 módulos, 103 rotas) |
| M2.8-A | `docs/m2_8_a_inventario_schema.md` | classificação **A/B/C/D** e FKs (122 declaradas) |
| M2.8-A | `docs/m2_8_a_plano_saneamento.md` §5.1 | as **5 colunas resíduo** (F2) — removidas do caminho limpo |
| M2.8-B | `docs/m2_8_b_validacao_plano.md` | correções de contagem/ordem; escopo de `shift_info`/`scale_info` |
| M2.10-A | `docs/m2_10_a_consolidacao_dominio.md` | **DD-1** (extinguir `work_sites`), **DD-2/DD-3** (remover `shift_types`/`scale_types`) |
| M2.10-B | `docs/m2_10_b_preparacao_ambiente.md` | **O-4 / Opção A** — preservar as 87 migrations; saneamento por migrations novas |
| M2.10-C/E | `infrastructure/sanitization/*` | ambiente descartável `gpros_sanit_mysql` (sem portas, rede `internal`, healthcheck autenticado) usado como alvo único |
| M2.10-F | `docs/m2_10_f_auditoria_origem_banco.md` | riscos herdados (ausência de `sessions`/`jobs`) e procedimento de subida isolada |
