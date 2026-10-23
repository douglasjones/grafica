<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-BASE-04.B §6.1 — navegação de fichas técnicas.
 *
 * Cria a funcionalidade de nível 3 `productive.technical_sheets` sob o
 * agrupador `productive` (Recursos produtivos), rota `/fichas-tecnicas`,
 * ordem 6. Replica as permissões de `productive.processes` (cadastro técnico
 * mais próximo) por grupo, com fallback para `productive.resources`,
 * `productive.materials`, `commercial.catalog` e `commercial.customers`.
 *
 * Diferente da migration de BASE-03, o `can_delete` é replicado da fonte (não
 * forçado a `false`): a ficha expõe `DELETE /{id}` para fichas nunca ativadas.
 * Idempotente (`updateOrInsert` por slug).
 */
return new class extends Migration
{
    private const SLUG = 'productive.technical_sheets';

    public function up(): void
    {
        $parentId = $this->ensureProductiveParent();

        DB::table('modules')->updateOrInsert(
            ['slug' => self::SLUG],
            [
                'name' => 'Fichas técnicas',
                'parent_id' => $parentId,
                'level' => 3,
                'is_permissionable' => true,
                'route' => '/fichas-tecnicas',
                'icon' => null,
                'order' => 6,
                'role_required' => null,
                'is_active' => true,
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        $this->replicateProductivePermissions();
    }

    public function down(): void
    {
        $moduleId = DB::table('modules')->where('slug', self::SLUG)->value('id');

        if ($moduleId === null) {
            return;
        }

        DB::table('group_module_permissions')->where('module_id', $moduleId)->delete();
        DB::table('modules')->where('id', $moduleId)->delete();
    }

    /**
     * Garante o agrupador `productive` quando a base ainda não passou pelas
     * migrations da GRAF-BASE-01/02.
     */
    private function ensureProductiveParent(): int
    {
        $parentId = DB::table('modules')->where('slug', 'productive')->value('id');

        if ($parentId !== null) {
            return (int) $parentId;
        }

        return (int) DB::table('modules')->insertGetId([
            'name' => 'Recursos produtivos',
            'slug' => 'productive',
            'parent_id' => null,
            'level' => 2,
            'is_permissionable' => true,
            'route' => null,
            'icon' => 'productive',
            'order' => 3,
            'role_required' => null,
            'is_active' => true,
            'updated_at' => now(),
            'created_at' => now(),
        ]);
    }

    /**
     * Replica, por grupo, as capacidades já concedidas ao escopo produtivo.
     */
    private function replicateProductivePermissions(): void
    {
        $targetModuleId = DB::table('modules')->where('slug', self::SLUG)->value('id');

        if ($targetModuleId === null) {
            return;
        }

        $sourceModuleIds = $this->sourceModuleIds();

        if ($sourceModuleIds === []) {
            return;
        }

        $sourceRows = DB::table('group_module_permissions')
            ->whereIn('module_id', $sourceModuleIds)
            ->get();

        // O primeiro escopo (na ordem de preferência) que possuir registro para
        // o grupo define as capacidades replicadas.
        $byGroup = [];

        foreach ($sourceRows as $row) {
            $priority = array_search((int) $row->module_id, $sourceModuleIds, true);

            if ($priority === false) {
                continue;
            }

            $groupId = (int) $row->group_id;

            if (!isset($byGroup[$groupId]) || $priority < $byGroup[$groupId]['priority']) {
                $byGroup[$groupId] = ['priority' => $priority, 'row' => $row];
            }
        }

        foreach ($byGroup as $groupId => $entry) {
            $source = $entry['row'];

            DB::table('group_module_permissions')->updateOrInsert(
                ['group_id' => $groupId, 'module_id' => $targetModuleId],
                [
                    'company_id' => $source->company_id,
                    'can_view' => $source->can_view,
                    'can_create' => $source->can_create,
                    'can_update' => $source->can_update,
                    'can_delete' => $source->can_delete,
                    'deleted_at' => null,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );
        }
    }

    /**
     * @return array<int, int>
     */
    private function sourceModuleIds(): array
    {
        $ids = [];

        foreach ([
            'productive.processes',
            'productive.resources',
            'productive.materials',
            'commercial.catalog',
            'commercial.customers',
        ] as $slug) {
            $id = DB::table('modules')->where('slug', $slug)->value('id');

            if ($id !== null) {
                $ids[] = (int) $id;
            }
        }

        return $ids;
    }
};
