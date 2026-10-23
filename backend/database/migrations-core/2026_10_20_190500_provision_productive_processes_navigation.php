<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-BASE-03 §3.6 — navegação de processos e operações produtivas.
 *
 * Cria as funcionalidades de nível 3 sob o agrupador existente `productive`
 * (Recursos produtivos):
 * - `productive.processes`  → `/processos-produtivos`  (Processos de produção);
 * - `productive.operations` → `/operacoes-produtivas`  (Operações e acabamentos).
 *
 * As categorias de processo NÃO recebem funcionalidade própria: são uma aba
 * interna de Processos e compartilham o mesmo escopo de permissão
 * (`productive.processes`), conforme decisão registrada na SPEC GRAF-BASE-03.
 *
 * Para não quebrar o acesso de perfis que já operavam a base produtiva, replica
 * as permissões de `productive.resources` (fallback `productive.materials`,
 * `commercial.catalog`, `commercial.customers`) por grupo, forçando
 * `can_delete = false` porque o módulo não expõe exclusão física. Idempotente.
 */
return new class extends Migration
{
    /** @var array<int, array{slug: string, name: string, route: string, order: int}> */
    private const MODULES = [
        [
            'slug' => 'productive.processes',
            'name' => 'Processos de produção',
            'route' => '/processos-produtivos',
            'order' => 4,
        ],
        [
            'slug' => 'productive.operations',
            'name' => 'Operações e acabamentos',
            'route' => '/operacoes-produtivas',
            'order' => 5,
        ],
    ];

    public function up(): void
    {
        $parentId = $this->ensureProductiveParent();

        foreach (self::MODULES as $module) {
            DB::table('modules')->updateOrInsert(
                ['slug' => $module['slug']],
                [
                    'name' => $module['name'],
                    'parent_id' => $parentId,
                    'level' => 3,
                    'is_permissionable' => true,
                    'route' => $module['route'],
                    'icon' => null,
                    'order' => $module['order'],
                    'role_required' => null,
                    'is_active' => true,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );
        }

        $this->replicateProductivePermissions();
    }

    public function down(): void
    {
        foreach (self::MODULES as $module) {
            $moduleId = DB::table('modules')->where('slug', $module['slug'])->value('id');

            if ($moduleId === null) {
                continue;
            }

            DB::table('group_module_permissions')->where('module_id', $moduleId)->delete();
            DB::table('modules')->where('id', $moduleId)->delete();
        }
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
     * A fonte preferencial é `productive.resources`; quando o grupo não possui
     * registro nesse escopo, usa `productive.materials` para não regredir
     * perfis antigos.
     */
    private function replicateProductivePermissions(): void
    {
        $sourceModuleIds = $this->sourceModuleIds();

        if ($sourceModuleIds === []) {
            return;
        }

        $sourceRows = DB::table('group_module_permissions')
            ->whereIn('module_id', $sourceModuleIds)
            ->get();

        if ($sourceRows->isEmpty()) {
            return;
        }

        // Preferência pela ordem de `$sourceModuleIds`: o primeiro escopo que
        // possuir registro para o grupo define as capacidades replicadas.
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

        foreach (self::MODULES as $module) {
            $targetModuleId = DB::table('modules')->where('slug', $module['slug'])->value('id');

            if ($targetModuleId === null) {
                continue;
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
                        'can_delete' => false,
                        'deleted_at' => null,
                        'updated_at' => now(),
                        'created_at' => now(),
                    ]
                );
            }
        }
    }

    /**
     * @return array<int, int>
     */
    private function sourceModuleIds(): array
    {
        $ids = [];

        foreach ([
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
