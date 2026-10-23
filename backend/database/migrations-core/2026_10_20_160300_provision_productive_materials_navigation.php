<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-BASE-01 §3.4 — "Recursos produtivos > Materiais e insumos".
 *
 * Cria o agrupador de nível 2 `productive` (Recursos produtivos) com duas
 * funcionalidades de nível 3: `productive.materials` (rota `/materiais`, item
 * navegável) e `productive.material_categories` (sem rota: escopo de permissão
 * editado na aba interna de categorias).
 *
 * A migration espelha o `CoreModuleSeeder` (fonte de verdade do provisionamento)
 * para bancos já instalados e, para não quebrar o acesso de perfis que já
 * operavam o catálogo comercial, replica as permissões de `commercial.catalog`
 * para as duas funcionalidades novas. Idempotente.
 */
return new class extends Migration
{
    /**
     * @var array<int, array{0: string, 1: string, 2: int, 3: string|null}>
     */
    private const FUNCTIONALITIES = [
        ['Materiais e insumos', 'productive.materials', 1, '/materiais'],
        ['Categorias de materiais', 'productive.material_categories', 2, null],
    ];

    public function up(): void
    {
        $parentId = DB::table('modules')->where('slug', 'productive')->value('id');

        if ($parentId === null) {
            $parentId = DB::table('modules')->insertGetId([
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

        foreach (self::FUNCTIONALITIES as [$name, $slug, $order, $route]) {
            DB::table('modules')->updateOrInsert(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'parent_id' => $parentId,
                    'level' => 3,
                    'is_permissionable' => true,
                    'route' => $route,
                    'icon' => null,
                    'order' => $order,
                    'role_required' => null,
                    'is_active' => true,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );
        }

        $this->replicateCatalogPermissions();
    }

    public function down(): void
    {
        $moduleIds = DB::table('modules')
            ->whereIn('slug', array_map(static fn (array $item) => $item[1], self::FUNCTIONALITIES))
            ->pluck('id');

        if ($moduleIds->isNotEmpty()) {
            DB::table('group_module_permissions')->whereIn('module_id', $moduleIds)->delete();
            DB::table('modules')->whereIn('id', $moduleIds)->delete();
        }

        DB::table('modules')->where('slug', 'productive')->delete();
    }

    /**
     * Replica as permissões de `commercial.catalog` (fallback:
     * `commercial.customers`) para as funcionalidades novas, preservando
     * exatamente as mesmas capacidades do perfil.
     */
    private function replicateCatalogPermissions(): void
    {
        $sourceModuleId = DB::table('modules')->where('slug', 'commercial.catalog')->value('id')
            ?? DB::table('modules')->where('slug', 'commercial.customers')->value('id');

        if ($sourceModuleId === null) {
            return;
        }

        $sourcePermissions = DB::table('group_module_permissions')
            ->where('module_id', $sourceModuleId)
            ->get();

        if ($sourcePermissions->isEmpty()) {
            return;
        }

        foreach (self::FUNCTIONALITIES as [, $slug]) {
            $moduleId = DB::table('modules')->where('slug', $slug)->value('id');

            if ($moduleId === null) {
                continue;
            }

            foreach ($sourcePermissions as $source) {
                DB::table('group_module_permissions')->updateOrInsert(
                    ['group_id' => $source->group_id, 'module_id' => $moduleId],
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
    }
};
