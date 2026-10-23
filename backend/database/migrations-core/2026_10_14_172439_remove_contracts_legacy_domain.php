<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;

/**
 * SPEC GRAF-COR-R2-D §5/§7 — remoção integral da persistência do domínio legado
 * Contratos: tabelas `contracts` e `contract_services` + metadados de módulo e
 * permissões.
 *
 * `up()`:
 *   1. proteção obrigatória contra perda de dados: se houver qualquer registro
 *      nas duas tabelas, ABORTA sem apagar nada;
 *   2. proteção contra dependência não documentada: se alguma tabela fora do par
 *      referenciar as tabelas por FK, ABORTA (interromper e reportar);
 *   3. snapshot dos metadados em `storage/app/legacy-contracts-domain/`, fora do
 *      versionamento, para rollback fiel;
 *   4. `dropIfExists` de `contract_services` e `contracts` + remoção dos
 *      registros `contracts*` de `modules`, `group_module_permissions` e
 *      `group_template_permissions`.
 *
 * `down()`: recria as tabelas reexecutando, na ordem original, as 11 migrations
 * do domínio do caminho operacional (mesmo DDL da produção) e restaura os
 * metadados a partir do snapshot.
 *
 * Idempotente: reaplicar não falha e não remove nada além do domínio.
 */
return new class extends Migration
{
    /** Diretório do snapshot de metadados (storage, nunca versionado). */
    private const SNAPSHOT_DIRECTORY = 'legacy-contracts-domain';

    /** Arquivo do snapshot de metadados. */
    private const SNAPSHOT_FILE = 'metadata-snapshot.json';

    /**
     * Migrations do caminho operacional que criam/alteram o domínio, na ordem
     * original de execução. Usadas apenas pelo `down()`.
     *
     * @var array<int, string>
     */
    private const DOMAIN_MIGRATIONS = [
        '2026_04_22_160015_create_contracts_table.php',
        '2026_04_22_160017_create_contract_services_table.php',
        '2026_07_10_182000_add_client_links_to_contracts_table.php',
        '2026_07_10_193000_expand_contract_services_for_client_contracts.php',
        '2026_07_10_194000_add_contract_category_and_linked_company_to_contracts.php',
        '2026_08_14_120000_expand_contracts_for_work_site_contracts.php',
        '2026_08_14_120100_expand_contract_services_for_work_site_contracts.php',
        '2026_08_14_130000_make_role_id_nullable_on_contract_services.php',
        '2026_08_14_131000_make_unit_and_total_value_nullable_on_contract_services.php',
        '2026_09_04_120000_normalize_contract_status_case.php',
        '2026_09_04_130000_add_closing_fields_to_contracts_table.php',
    ];

    public function up(): void
    {
        $moduleIds = $this->contractModuleIds();
        $hasTables = Schema::hasTable('contracts') || Schema::hasTable('contract_services');

        if (! $hasTables && $moduleIds === []) {
            return; // domínio já removido — nada a fazer
        }

        $this->guardAgainstDataLoss();
        $this->guardAgainstExternalDependencies();
        $this->snapshotMetadata($moduleIds);
        $this->deleteMetadata($moduleIds);

        Schema::dropIfExists('contract_services');
        Schema::dropIfExists('contracts');
    }

    public function down(): void
    {
        $this->restoreTables();
        $this->restoreMetadata();
    }

    /**
     * IDs dos módulos `contracts*` existentes (raiz + funcionalidades).
     *
     * @return array<int, int>
     */
    private function contractModuleIds(): array
    {
        if (! Schema::hasTable('modules')) {
            return [];
        }

        return DB::table('modules')
            ->where('slug', 'like', 'contracts%')
            ->pluck('id')
            ->map(static fn ($id) => (int) $id)
            ->all();
    }

    /** Proteção obrigatória: nenhuma linha do domínio pode ser destruída. */
    private function guardAgainstDataLoss(): void
    {
        $rows = 0;

        foreach (['contracts', 'contract_services'] as $table) {
            if (Schema::hasTable($table)) {
                $rows += (int) DB::table($table)->count();
            }
        }

        if ($rows > 0) {
            throw new RuntimeException(sprintf(
                'GRAF-COR-R2-D: remoção abortada — %d registro(s) existem em contracts/contract_services. '
                . 'Esta migration não destrói dados: exporte ou arquive os registros e decida o destino '
                . 'antes de reaplicá-la.',
                $rows
            ));
        }
    }

    /** Proteção contra dependência externa por FK (situação não documentada). */
    private function guardAgainstExternalDependencies(): void
    {
        $dependents = DB::select(
            'SELECT TABLE_NAME, CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE '
            . 'WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IN (?, ?) '
            . 'AND TABLE_NAME NOT IN (?, ?)',
            ['contracts', 'contract_services', 'contracts', 'contract_services']
        );

        if ($dependents !== []) {
            $list = implode(', ', array_map(
                static fn ($row) => sprintf('%s.%s', $row->TABLE_NAME, $row->CONSTRAINT_NAME),
                $dependents
            ));

            throw new RuntimeException(
                'GRAF-COR-R2-D: remoção abortada — dependências externas por FK encontradas: ' . $list
                . '. Dependência de outro módulo: interromper e reportar antes de prosseguir.'
            );
        }
    }

    /**
     * Grava o snapshot dos metadados que serão removidos.
     *
     * @param  array<int, int>  $moduleIds
     */
    private function snapshotMetadata(array $moduleIds): void
    {
        $path = $this->snapshotPath();
        File::ensureDirectoryExists(dirname($path));

        $payload = [
            'created_at' => now()->toIso8601String(),
            'modules' => $this->rowsFor('modules', 'id', $moduleIds),
            'group_module_permissions' => $this->rowsFor('group_module_permissions', 'module_id', $moduleIds),
            'group_template_permissions' => $this->rowsFor('group_template_permissions', 'module_id', $moduleIds),
        ];

        File::put($path, (string) json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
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
     * Remove os metadados `contracts*` (módulos, permissões de grupo e de template).
     *
     * @param  array<int, int>  $moduleIds
     */
    private function deleteMetadata(array $moduleIds): void
    {
        if ($moduleIds === []) {
            return;
        }

        foreach (['group_module_permissions', 'group_template_permissions'] as $table) {
            if (Schema::hasTable($table)) {
                DB::table($table)->whereIn('module_id', $moduleIds)->delete();
            }
        }

        DB::table('modules')->whereIn('id', $moduleIds)->delete();
    }

    /** Recria as tabelas do domínio reexecutando as migrations operacionais originais. */
    private function restoreTables(): void
    {
        if (Schema::hasTable('contracts') && Schema::hasTable('contract_services')) {
            return; // tabelas já restauradas
        }

        foreach (self::DOMAIN_MIGRATIONS as $file) {
            $path = database_path('migrations-core/' . $file);

            if (! File::exists($path)) {
                throw new RuntimeException(
                    "GRAF-COR-R2-D: rollback interrompido — migration do domínio ausente: {$file}"
                );
            }

            $migration = require $path;
            $migration->up();
        }
    }

    /** Restaura módulos e permissões a partir do snapshot, remapeando os IDs. */
    private function restoreMetadata(): void
    {
        $path = $this->snapshotPath();

        if (! File::exists($path)) {
            return; // banco que nunca teve o domínio: nada a restaurar
        }

        $payload = json_decode((string) File::get($path), true);

        if (! is_array($payload)) {
            throw new RuntimeException('GRAF-COR-R2-D: snapshot de metadados ilegível: ' . $path);
        }

        $rows = $payload['modules'] ?? [];
        $removedIds = array_map(static fn (array $row) => (int) ($row['id'] ?? 0), $rows);

        // Pais antes dos filhos: módulos cujo pai também foi removido vêm por último,
        // garantindo que o remapeamento de `parent_id` sempre encontre o novo ID.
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

    private function snapshotPath(): string
    {
        return storage_path('app/' . self::SNAPSHOT_DIRECTORY . '/' . self::SNAPSHOT_FILE);
    }
};
