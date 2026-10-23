<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-SAN-EXEC-01 §2/§3 — saneamento integral dos domínios de negócio
 * herdados do GPROS Gráfica (Comercial, Financeiro, Analytics e a
 * parametrização operacional de Facilities).
 *
 * `up()`:
 *   1. snapshot integral (todas as linhas) das tabelas funcionais, dos módulos
 *      funcionais, das permissões de grupo/template, do catálogo
 *      `available_services` e dos entitlements de tenant em
 *      `storage/app/legacy-business-domains/` — fora do versionamento;
 *   2. proteção contra dependência externa por FK: se alguma tabela fora do
 *      conjunto funcional referenciar uma das tabelas removidas, ABORTA;
 *   3. remoção de todo módulo cujo slug não esteja em `CORE_MODULE_SLUGS`
 *      (raízes funcionais e funcionalidades) e das permissões correspondentes;
 *   4. remoção dos serviços funcionais de `available_services` (o catálogo do
 *      núcleo fica vazio) e dos entitlements de tenant associados;
 *   5. `dropIfExists` das tabelas funcionais, filhas antes das mães — com as
 *      checagens de FK desativadas apenas durante a remoção e restauradas depois.
 *
 * `down()`: recria as tabelas reexecutando, na ordem original, as migrations do
 * caminho operacional e restaura todos os registros do snapshot, remapeando os
 * IDs de módulo e de serviço.
 *
 * DESVIO DOCUMENTADO — decisão PN-2 do relatório GRAF-SAN-02A (§3.5):
 * ao contrário da migration `remove_contracts_legacy_domain`, esta NÃO aborta na
 * presença de dados. O legado deste ambiente são amostras de validação da M4.1
 * (`clients` 1, `client_occurrences` 1, `commercial_demands` 2, criadas em
 * 14/10/2026) e o produto saneado não mantém rota, tela ou serviço capaz de
 * consumi-las. A opção aplicada é (b) **excluir com snapshot integral prévio**:
 * nenhum registro é destruído sem cópia em `storage`, o `down()` restaura o
 * estado anterior e as contagens ficam registradas em `manifest.json` — a
 * assinatura do decisor deve ser confirmada no relatório de entrega.
 *
 * Nenhuma tabela estrutural do núcleo é tocada: `companies`, `users`,
 * `user_company_access`, `groups`, `group_templates`, `group_module_permissions`,
 * `group_template_permissions`, `modules`, `plans`, `available_services`,
 * `company_module_settings`, `company_documents`, `audit_log`,
 * `personal_access_tokens`, `cache`, `cache_locks`, `sessions`,
 * `password_reset_tokens`, `jobs` e `failed_jobs` permanecem íntegras.
 *
 * Idempotente: reaplicar não falha e não remove nada além do conjunto funcional.
 */
return new class extends Migration
{
    /** Diretório do snapshot (storage, nunca versionado). */
    private const SNAPSHOT_DIRECTORY = 'legacy-business-domains';

    /** Arquivo do snapshot completo (registros de tudo que é removido). */
    private const SNAPSHOT_FILE = 'metadata-snapshot.json';

    /** Arquivo de contagens antes/depois (evidência de auditoria). */
    private const MANIFEST_FILE = 'manifest.json';

    /**
     * Slugs do núcleo SaaS — espelho de `Database\Seeders\CoreModuleSeeder`.
     * Tudo que estiver em `modules` fora desta lista é domínio de negócio.
     *
     * @var array<int, string>
     */
    private const CORE_MODULE_SLUGS = [
        'dashboard',
        'adm',
        'users',
        'users.cadastro',
        'users.perfis',
        'settings',
        'settings.empresa',
        'settings.cnpjs',
        'cpanel',
        'manage-companies',
        'global-settings',
    ];
    /**
     * Serviços funcionais herdados do catálogo de entitlements do tenant.
     *
     * @var array<int, string>
     */
    private const LEGACY_SERVICE_SLUGS = ['comercial'];

    /**
     * Tabelas funcionais removidas, na ordem de remoção (filhas antes das mães).
     *
     * @var array<int, string>
     */
    private const BUSINESS_TABLES = [
        'client_proposal_items',
        'client_proposals',
        'client_occurrences',
        'client_contacts',
        'client_addresses',
        'client_groups',
        'client_segments',
        'commercial_demands',
        'services',
        'roles',
        'clients',
    ];

    /**
     * Migrations do caminho operacional que criam/alteram as tabelas removidas,
     * na ordem original. Usadas apenas pelo `down()` — as migrations de DDL
     * permanecem no caminho operacional como histórico e são neutralizadas por
     * esta migration (nenhuma tabela funcional existe após `migrate`).
     *
     * @var array<int, string>
     */
    private const DOMAIN_MIGRATIONS = [
        '2026_04_22_160009_create_clients_table.php',
        '2026_04_22_160010_create_client_addresses_table.php',
        '2026_04_22_160011_create_client_contacts_table.php',
        '2026_04_22_160014_create_roles_table.php',
        '2026_05_07_170000_create_client_segments_table.php',
        '2026_05_07_170010_create_client_groups_table.php',
        '2026_05_07_170020_alter_clients_table_for_commercial_module.php',
        '2026_05_07_170030_alter_client_addresses_table_for_commercial_module.php',
        '2026_05_07_170040_alter_client_contacts_table_for_commercial_module.php',
        '2026_05_11_000001_alter_clients_table_v2.php',
        '2026_05_11_000002_create_client_proposals_table.php',
        '2026_05_11_000003_create_client_proposal_items_table.php',
        '2026_05_12_000001_fix_client_unique_indexes.php',
        '2026_05_12_151000_create_services_table.php',
        '2026_05_12_151100_add_service_id_to_client_proposal_items_table.php',
        '2026_05_12_160000_update_client_proposals_for_cl9.php',
        '2026_06_08_185558_add_parent_and_status_to_client_proposals.php',
        '2026_07_10_170000_add_closed_at_to_client_proposals.php',
        '2026_07_15_000001_align_clients_commercial_flow.php',
        '2026_07_15_000002_create_client_occurrences_table.php',
        '2026_10_12_162929_create_commercial_demands_table.php',
    ];

    public function up(): void
    {
        $moduleSlugs = $this->businessModuleSlugs();
        $serviceIds = $this->legacyServiceIds();

        if (! $this->hasBusinessTables() && $moduleSlugs === [] && $serviceIds === []) {
            return; // produto já saneado — nada a fazer
        }

        $this->guardAgainstExternalDependencies();
        $this->snapshotBusinessData($moduleSlugs, $serviceIds);

        // As próprias tabelas funcionais se referenciam em mais arestas do que a
        // ordem filha→mãe cobre (`clients` → `client_groups`/`client_segments`,
        // `client_proposals` → `services`) e os módulos formam hierarquia
        // (auto-FK `modules.parent_id`) removida em bloco. As checagens de FK são
        // desativadas SOMENTE durante a remoção e sempre restauradas; a proteção
        // contra dependência externa (tabela do núcleo apontando para o domínio) é
        // feita antes, por `guardAgainstExternalDependencies()`.
        Schema::disableForeignKeyConstraints();

        try {
            $this->deleteBusinessMetadata($moduleSlugs, $serviceIds);
            $this->dropBusinessTables();
        } finally {
            Schema::enableForeignKeyConstraints();
        }
    }

    public function down(): void
    {
        $this->restoreTables();
        $this->restoreMetadata();
    }

    /** Alguma tabela funcional ainda existe? */
    private function hasBusinessTables(): bool
    {
        foreach (self::BUSINESS_TABLES as $table) {
            if (Schema::hasTable($table)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Slugs de todos os módulos fora da lista estrutural do núcleo.
     *
     * @return array<int, string>
     */
    private function businessModuleSlugs(): array
    {
        if (! Schema::hasTable('modules')) {
            return [];
        }

        return DB::table('modules')
            ->pluck('slug')
            ->reject(static fn ($slug) => in_array((string) $slug, self::CORE_MODULE_SLUGS, true))
            ->map(static fn ($slug) => (string) $slug)
            ->values()
            ->all();
    }

    /**
     * IDs dos serviços funcionais herdados em `available_services`.
     *
     * @return array<int, int>
     */
    private function legacyServiceIds(): array
    {
        if (! Schema::hasTable('available_services')) {
            return [];
        }

        return DB::table('available_services')
            ->whereIn('slug', self::LEGACY_SERVICE_SLUGS)
            ->pluck('id')
            ->map(static fn ($id) => (int) $id)
            ->all();
    }

    /** Proteção contra dependência externa por FK (situação não documentada). */
    private function guardAgainstExternalDependencies(): void
    {
        $existing = array_values(array_filter(
            self::BUSINESS_TABLES,
            static fn (string $table) => Schema::hasTable($table)
        ));

        if ($existing === []) {
            return;
        }

        $placeholders = implode(', ', array_fill(0, count($existing), '?'));
        $dependents = DB::select(
            'SELECT TABLE_NAME, CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE '
            . "WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IN ({$placeholders}) "
            . "AND TABLE_NAME NOT IN ({$placeholders})",
            array_merge($existing, $existing)
        );

        if ($dependents !== []) {
            $list = implode(', ', array_map(
                static fn ($row) => sprintf('%s.%s', $row->TABLE_NAME, $row->CONSTRAINT_NAME),
                $dependents
            ));

            throw new RuntimeException(
                'GRAF-SAN-EXEC-01: saneamento abortado — dependências externas por FK encontradas: ' . $list
                . '. Dependência de tabela estrutural do núcleo: interromper e reportar antes de prosseguir.'
            );
        }
    }

    /**
     * Grava o snapshot integral de tudo que será removido, mais o manifesto de
     * contagens usado como evidência antes/depois.
     *
     * @param  array<int, string>  $moduleSlugs
     * @param  array<int, int>  $serviceIds
     */
    private function snapshotBusinessData(array $moduleSlugs, array $serviceIds): void
    {
        $moduleIds = $this->moduleIdsFor($moduleSlugs);
        $payload = [
            'created_at' => now()->toIso8601String(),
            'spec' => 'GRAF-SAN-EXEC-01',
            'decision' => 'PN-2 (b) — dados de validação da M4.1 excluídos após snapshot integral',
            'modules' => $this->rowsFor('modules', 'id', $moduleIds),
            'group_module_permissions' => $this->rowsFor('group_module_permissions', 'module_id', $moduleIds),
            'group_template_permissions' => $this->rowsFor('group_template_permissions', 'module_id', $moduleIds),
            'available_services' => $this->rowsFor('available_services', 'id', $serviceIds),
            'company_module_settings' => $this->rowsFor('company_module_settings', 'service_id', $serviceIds),
            'business_tables' => [],
        ];

        $manifest = [
            'created_at' => $payload['created_at'],
            'tables' => [],
            'modules_removed' => $moduleSlugs,
            'services_removed' => $serviceIds,
        ];

        foreach (self::BUSINESS_TABLES as $table) {
            $rows = $this->allRowsFor($table);

            $payload['business_tables'][$table] = $rows;
            $manifest['tables'][$table] = count($rows);
        }

        File::ensureDirectoryExists($this->snapshotDirectory());
        File::put($this->snapshotPath(), (string) json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        File::put($this->manifestPath(), (string) json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }

    /**
     * @param  array<int, string>  $slugs
     * @return array<int, int>
     */
    private function moduleIdsFor(array $slugs): array
    {
        if ($slugs === [] || ! Schema::hasTable('modules')) {
            return [];
        }

        return DB::table('modules')
            ->whereIn('slug', $slugs)
            ->pluck('id')
            ->map(static fn ($id) => (int) $id)
            ->all();
    }

    /**
     * @param  array<int, int>  $ids
     * @return array<int, array<string, mixed>>
     */
    private function rowsFor(string $table, string $column, array $ids): array
    {
        if ($ids === [] || ! Schema::hasTable($table)) {
            return [];
        }

        return DB::table($table)
            ->whereIn($column, $ids)
            ->get()
            ->map(static fn ($row) => (array) $row)
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function allRowsFor(string $table): array
    {
        if (! Schema::hasTable($table)) {
            return [];
        }

        return DB::table($table)
            ->get()
            ->map(static fn ($row) => (array) $row)
            ->all();
    }

    /**
     * Remove módulos funcionais, permissões, serviços herdados e entitlements.
     *
     * @param  array<int, string>  $moduleSlugs
     * @param  array<int, int>  $serviceIds
     */
    private function deleteBusinessMetadata(array $moduleSlugs, array $serviceIds): void
    {
        $moduleIds = $this->moduleIdsFor($moduleSlugs);

        if ($moduleIds !== []) {
            foreach (['group_module_permissions', 'group_template_permissions'] as $table) {
                if (Schema::hasTable($table)) {
                    DB::table($table)->whereIn('module_id', $moduleIds)->delete();
                }
            }

            DB::table('modules')->whereIn('id', $moduleIds)->delete();
        }

        if ($serviceIds !== []) {
            if (Schema::hasTable('company_module_settings')) {
                DB::table('company_module_settings')->whereIn('service_id', $serviceIds)->delete();
            }

            DB::table('available_services')->whereIn('id', $serviceIds)->delete();
        }
    }

    /** Remove as tabelas funcionais, filhas antes das mães. */
    private function dropBusinessTables(): void
    {
        foreach (self::BUSINESS_TABLES as $table) {
            Schema::dropIfExists($table);
        }
    }

    /** Recria as tabelas funcionais reexecutando as migrations operacionais originais. */
    private function restoreTables(): void
    {
        if ($this->hasBusinessTables()) {
            return; // tabelas já restauradas
        }

        foreach (self::DOMAIN_MIGRATIONS as $file) {
            $path = database_path('migrations-core/' . $file);

            if (! File::exists($path)) {
                throw new RuntimeException(
                    "GRAF-SAN-EXEC-01: rollback interrompido — migration do domínio ausente: {$file}"
                );
            }

            $migration = require $path;
            $migration->up();
        }
    }

    /** Restaura módulos, permissões, serviços, entitlements e dados do snapshot. */
    private function restoreMetadata(): void
    {
        $path = $this->snapshotPath();

        if (! File::exists($path)) {
            return; // banco que nunca teve o domínio: nada a restaurar
        }

        $payload = json_decode((string) File::get($path), true);

        if (! is_array($payload)) {
            throw new RuntimeException('GRAF-SAN-EXEC-01: snapshot ilegível: ' . $path);
        }

        $this->restoreServices($payload);
        $this->restoreModules($payload);
        $this->restoreBusinessRows($payload);
    }

    /**
     * Restaura o catálogo de serviços contratáveis e os entitlements de tenant.
     *
     * @param  array<string, mixed>  $payload
     */
    private function restoreServices(array $payload): void
    {
        $serviceIds = [];

        foreach ($payload['available_services'] ?? [] as $row) {
            $oldId = (int) ($row['id'] ?? 0);
            unset($row['id']);

            $existing = DB::table('available_services')->where('slug', $row['slug'] ?? '')->value('id');

            $serviceIds[$oldId] = $existing !== null
                ? (int) $existing
                : (int) DB::table('available_services')->insertGetId($row);
        }

        foreach ($payload['company_module_settings'] ?? [] as $row) {
            $oldServiceId = (int) ($row['service_id'] ?? 0);

            if (! isset($serviceIds[$oldServiceId])) {
                continue;
            }

            unset($row['id']);
            $row['service_id'] = $serviceIds[$oldServiceId];

            DB::table('company_module_settings')->insert($row);
        }
    }

    /**
     * Restaura módulos e permissões do snapshot, remapeando os IDs.
     *
     * @param  array<string, mixed>  $payload
     */
    private function restoreModules(array $payload): void
    {
        $rows = $payload['modules'] ?? [];
        $removedIds = array_map(static fn (array $row) => (int) ($row['id'] ?? 0), $rows);

        // Pais antes dos filhos: módulos cujo pai também foi removido vêm por último.
        usort($rows, static function (array $left, array $right) use ($removedIds): int {
            $leftInside = in_array((int) ($left['parent_id'] ?? 0), $removedIds, true) ? 1 : 0;
            $rightInside = in_array((int) ($right['parent_id'] ?? 0), $removedIds, true) ? 1 : 0;

            return $leftInside <=> $rightInside;
        });

        $idMap = [];

        foreach ($rows as $row) {
            $oldId = (int) ($row['id'] ?? 0);
            unset($row['id']);

            $parentId = (int) ($row['parent_id'] ?? 0);

            if ($parentId > 0 && isset($idMap[$parentId])) {
                $row['parent_id'] = $idMap[$parentId];
            }

            $idMap[$oldId] = (int) DB::table('modules')->insertGetId($row);
        }

        foreach (['group_module_permissions', 'group_template_permissions'] as $table) {
            foreach ($payload[$table] ?? [] as $row) {
                $oldModuleId = (int) ($row['module_id'] ?? 0);

                if (! isset($idMap[$oldModuleId])) {
                    continue;
                }

                unset($row['id']);
                $row['module_id'] = $idMap[$oldModuleId];

                DB::table($table)->insert($row);
            }
        }
    }

    /**
     * Restaura as linhas das tabelas funcionais, mães antes das filhas.
     *
     * @param  array<string, mixed>  $payload
     */
    private function restoreBusinessRows(array $payload): void
    {
        foreach (array_reverse(self::BUSINESS_TABLES) as $table) {
            foreach ($payload['business_tables'][$table] ?? [] as $row) {
                DB::table($table)->insert($row);
            }
        }
    }

    private function snapshotDirectory(): string
    {
        return storage_path('app/' . self::SNAPSHOT_DIRECTORY);
    }

    private function snapshotPath(): string
    {
        return $this->snapshotDirectory() . '/' . self::SNAPSHOT_FILE;
    }

    private function manifestPath(): string
    {
        return $this->snapshotDirectory() . '/' . self::MANIFEST_FILE;
    }
};





