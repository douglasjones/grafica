# `database/migrations-core` — caminho de inicialização limpo (SPEC M3.1)

Este diretório é a **sequência de inicialização autorizada** para instalar do zero o
banco do GPROS Gráfica, sem o domínio Facilities e sem dados legados — e, desde a
SPEC M3.2, é também o **caminho operacional padrão** do produto.

- **Não substitui nem altera** `database/migrations/`: as **87 migrations históricas**
  permanecem intactas onde sempre estiveram (decisão **O-4 / Opção A**, `docs/m2_10_b_preparacao_ambiente.md`).
- Toda migration deste diretório vem de uma migration histórica — **cópia fiel**
  (mesmo conteúdo, mesmo nome de arquivo, `sha256` idêntico) ou **cópia adaptada**
  (só quando a original dependia do domínio Facilities; cada uma traz no topo um
  cabeçalho `M3.1 — CÓPIA ADAPTADA` explicando a alteração exata) — ou é uma migration
  **nova do próprio núcleo**: `2026_10_12_000001_create_core_infrastructure_tables.php`
  (M3.2), `2026_10_12_162929_create_commercial_demands_table.php`,
  `2026_10_14_172439_remove_contracts_legacy_domain.php` (GRAF-COR-R2) e
  `2026_10_16_100000_sanitize_graphics_business_domains.php`
  (SPEC GRAF-SAN-EXEC-01, § «Saneamento dos domínios de negócio» abaixo).

## Caminho operacional padrão (SPEC M3.2 §1)

`php artisan migrate` — **sem `--path`** — executa este diretório:

```bash
php artisan migrate --force            # executa database/migrations-core
php artisan migrate:status             # lista apenas as migrations do núcleo
php artisan make:migration criar_x     # cria o arquivo em database/migrations-core
```

- O caminho legado `database/migrations` está **desativado** para o GPROS Gráfica:
  `--path=database/migrations` aborta com mensagem única
  (`App\Support\Migrations\CoreMigrationPaths::LEGACY_REFUSED_MESSAGE`).
- Implementação: política em `app/Support/Migrations/CoreMigrationPaths.php`, comandos
  sobrescritos em `app/Console/Commands/Migrations/` (registrados em `bootstrap/app.php`
  via `->withCommands([...])`) e bindings em `App\Providers\CoreMigrationServiceProvider`.
- `migrate:fresh` e `migrate:refresh` herdam o comportamento: apenas encaminham `--path`
  para `migrate` / `migrate:reset` / `migrate:rollback`, que são sobrescritos.

## Como inicializar do zero

```bash
php artisan migrate --force
```

O comando **não** executa as 87 migrations históricas e **não** executa seeder algum:
o banco nasce vazio de dados, apenas com estrutura. Ao final da sequência, o banco contém
**apenas o núcleo SaaS** (21 tabelas): as tabelas dos domínios de negócio são criadas ao
longo do caminho e removidas pelas migrations de saneamento
(`remove_contracts_legacy_domain` e `sanitize_graphics_business_domains`).

## Provisionamento mínimo (SPEC M3.2 §3)

```bash
php artisan gpros:provision-core \
  --credentials-file="$HOME/.config/gpros-grafica-core/core-credentials.json"
```

Cria (idempotente e somente em ambiente local/desenvolvimento): planos, módulos válidos
do núcleo (`CoreModuleSeeder`), templates de perfil, uma empresa de teste, um grupo
administrativo, um usuário administrador de teste e os vínculos/permissões obrigatórios.
O catálogo de serviços contratáveis (`CoreAvailableServicesSeeder`) está **vazio** desde a
SPEC GRAF-SAN-EXEC-01: nenhum serviço funcional é provisionado. A senha é gerada
aleatoriamente (`Str::password(24)`) e gravada **fora do repositório**,
com permissão `0600`. Detalhes em `docs/m3_2_nucleo_saas_operacional.md`.

## Conteúdo

| Item | Quantidade |
|---|---|
| Migrations no caminho operacional | **61** |
| — 57 da M3.1 (52 cópias fiéis + 5 adaptadas) | 57 |
| — novas do próprio núcleo | 4 |
| Migrations históricas excluídas | 30 |
| Tabelas criadas pela sequência | 34 (28 `Schema::create` + `migrations` na M3.1; +4 de infraestrutura na M3.2; +`commercial_demands`) |
| Tabelas em banco limpo **após** o saneamento | **21** (§ abaixo) |

### Infraestrutura adicionada na M3.2 (§2)

`2026_10_12_000001_create_core_infrastructure_tables.php` cria apenas o que faltava para
os drivers adotados (`cache`/`cache_locks` já existiam desde a M3.1):

| Tabela | Driver/config que a exige |
|---|---|
| `sessions` | `SESSION_DRIVER=database` (`config/session.php`) |
| `password_reset_tokens` | broker `users` (`config/auth.php`) |
| `jobs`, `failed_jobs` | `QUEUE_CONNECTION=database` + `QUEUE_FAILED_DRIVER=database-uuids` |

`job_batches` **não** foi criada: o código do produto não usa `Bus::batch`. Nenhum serviço
externo (Redis/SQS) foi adotado. A migration usa `Schema::hasTable()` antes de cada
`Schema::create()`, portanto não recria nem apaga nada.

**Tabelas criadas (28):** `companies`, `users`, `user_company_access`, `groups`,
`modules`, `group_module_permissions`, `group_templates`, `group_template_permissions`,
`audit_log`, `personal_access_tokens`, `cache`, `cache_locks`, `plans`,
`available_services`, `company_module_settings`, `company_documents`, `clients`,
`client_addresses`, `client_contacts`, `client_segments`, `client_groups`,
`client_proposals`, `client_proposal_items`, `client_occurrences`, `contracts`,
`contract_services`, `roles`, `services`.

**Após o saneamento (SPEC GRAF-SAN-EXEC-01):** 13 das 34 tabelas criadas pela sequência
saem do banco na própria sequência — 2 (`contracts`, `contract_services`) pela migration
de remoção do domínio Contratos (`2026_10_14_172439`) e 11 pela migration de saneamento
(`clients`, `client_addresses`, `client_contacts`, `client_segments`, `client_groups`,
`client_proposals`, `client_proposal_items`, `client_occurrences`, `commercial_demands`,
`services`, `roles`). Banco limpo termina com **21 tabelas** (medido em banco descartável):
`audit_log`, `available_services`, `cache`, `cache_locks`, `companies`,
`company_documents`, `company_module_settings`, `failed_jobs`,
`group_module_permissions`, `group_template_permissions`, `group_templates`, `groups`,
`jobs`, `migrations`, `modules`, `password_reset_tokens`, `personal_access_tokens`,
`plans`, `sessions`, `user_company_access`, `users`.

## Saneamento dos domínios de negócio (SPEC GRAF-SAN-EXEC-01)

`2026_10_16_100000_sanitize_graphics_business_domains.php` é a última migration da
sequência e deixa o banco apenas com o núcleo SaaS. `up()`, em ordem:

1. **Snapshot integral** das tabelas funcionais, dos módulos funcionais, das permissões de
   grupo/template, de `available_services` e dos entitlements de tenant em
   `storage/app/legacy-business-domains/` (`metadata-snapshot.json` + `manifest.json` com
   as contagens antes/depois) — fora do versionamento.
2. **Guarda de FK:** se alguma tabela fora do conjunto funcional referenciar uma das
   tabelas removidas, a migration **aborta** (dependência de tabela do núcleo é situação
   não documentada).
3. **Módulos e permissões:** remove todo módulo cujo `slug` não esteja em
   `CORE_MODULE_SLUGS` (`dashboard`, `adm`, `users`, `users.cadastro`, `users.perfis`,
   `settings`, `settings.empresa`, `settings.cnpjs`, `cpanel`, `manage-companies`,
   `global-settings`) e as permissões de grupo/template correspondentes.
4. **Catálogo de serviços:** remove o serviço funcional `comercial` de
   `available_services` e os `company_module_settings` associados — o catálogo do núcleo
   fica vazio.
5. **Tabelas funcionais:** `dropIfExists` filho→mãe de `client_proposal_items`,
   `client_proposals`, `client_occurrences`, `client_contacts`, `client_addresses`,
   `client_groups`, `client_segments`, `commercial_demands`, `services`, `roles`,
   `clients`. As checagens de FK são desativadas **somente** durante a remoção
   (`Schema::disableForeignKeyConstraints()` em `try/finally`) e restauradas em seguida; a
   guarda externa roda **antes**.

`down()` recria as tabelas reexecutando as 21 migrations originais listadas em
`DOMAIN_MIGRATIONS` — por isso esses arquivos **permanecem** neste diretório — e restaura
os registros do snapshot, remapeando os IDs de módulo e de serviço. O `down()` também
depende de `2026_10_12_162929_create_commercial_demands_table.php`.

**Desvio documentado (decisão PN-2, opção b — relatório GRAF-SAN-02A §3.5):** ao contrário
de `remove_contracts_legacy_domain`, esta migration **não aborta** na presença de dados:
elimina-os com snapshot integral prévio, restaurável pelo `down()`. Requer assinatura do
decisor no relatório de entrega (`docs/reports/GRAF-SAN-EXEC-01-relatorio-entrega.md`).

**Idempotência:** reaplicar não falha; se não há tabela funcional, módulo funcional nem
serviço funcional, `up()` retorna sem tocar em nada.

## Adaptações (5)

| Arquivo | Adaptação |
|---|---|
| `2026_04_22_160015_create_contracts_table.php` | removida a coluna `work_site_id` e a FK `fk_contracts_work_site_company` → `work_sites` (resíduo F2#2) |
| `2026_05_11_000001_alter_clients_table_v2.php` | removido DML de normalização/backfill (`UPDATE clients`, `JOIN client_addresses`); DDL comercial mantido |
| `2026_07_15_000001_align_clients_commercial_flow.php` | removida a coluna `estimated_work_sites` (resíduo F2#5) e os `UPDATE` de status legado; `registration_type` e ENUM final mantidos |
| `2026_08_14_120100_expand_contract_services_for_work_site_contracts.php` | removidas as colunas `shift_type_id`/`scale_type_id` (resíduos F2#3/#4); `service_value` mantido |
| `2026_09_04_120000_normalize_contract_status_case.php` | removido o DML de conversão de caixa; mantido o DDL do tipo/default de `contracts.status` |

## Exclusões (30)

**24 criam/alteiam tabelas exclusivas de Facilities (classes C/D):** `posts`,
`work_sites`, `employees`, `shift_types`, `site_shifts`, `site_base_journeys`,
`supervisors`, `post_supervisors`, `schedules`, `schedule_entries`,
`schedule_assignments`, `employee_assignments`, `work_scales`,
`work_scale_allocations`, `time_events`, `occurrences`, `occurrence_actions`,
`implantations` (+`alter_implantations_add_wizard_fields`), `scale_types`,
`operational_implantations`, `implantation_areas`, `implantation_tasks`,
`implantation_history`.

**6 por outros motivos:**

| Arquivo | Motivo da exclusão |
|---|---|
| `2026_09_15_090000_add_company_id_id_unique_to_contracts_table.php` | índice `uq_contracts_company_id` existe **apenas** para a FK composta de `operational_implantations` (Facilities); nenhuma FK do núcleo o utiliza |
| `2026_08_10_000001_add_work_site_id_to_client_occurrences_table.php` | cria exclusivamente a coluna resíduo `client_occurrences.work_site_id` + índice (F2#1) |
| `2026_05_07_170050_alter_work_sites_table_for_commercial_module.php` | altera tabela Facilities (`work_sites`), extinta por decisão **DD-1** |
| `2026_07_10_160000_rename_contracts_module_to_proposals.php` | DML em `module_functionalities` — tabela sem migration de criação e sem uso no código ativo |
| `2026_05_11_000004_cleanup_old_modules.php` | DML de limpeza de linhas legadas de módulos/permissões |
| `2026_05_07_160000_release_soft_deleted_company_document_cnpjs.php` | DML sobre registros soft-deleted pré-existentes |

Rastreabilidade completa (inventário, classificação, medições e evidências):
`docs/m3_1_inicializacao_banco_limpo.md`.
