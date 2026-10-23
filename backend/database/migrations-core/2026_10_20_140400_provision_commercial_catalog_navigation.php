<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-COM-02 §3.4 — Catálogo e Categorias na navegação comercial.
 *
 * O agrupador `commercial` (nível 2, sem rota) passa a ter três
 * funcionalidades navegáveis: `commercial.customers` (`/clientes`),
 * `commercial.catalog` (`/catalogo`) e `commercial.categories`
 * (`/catalogo/categorias`).
 *
 * A migration espelha o `CoreModuleSeeder` (fonte de verdade do provisionamento)
 * para bancos já instalados e, para não quebrar o acesso de perfis que já
 * operavam o Comercial, replica as permissões existentes em
 * `commercial.customers` para as duas novas funcionalidades. Idempotente.
 */
return new class extends Migration
{
    /**
     * @var array<int, array{0: string, 1: string, 2: int, 3: string}>
     */
    private const FUNCTIONALITIES = [
        ['Catálogo', 'commercial.catalog', 2, '/catalogo'],
        ['Categorias', 'commercial.categories', 3, '/catalogo/categorias'],
    ];

    public function up(): void
    {
        $parentId = DB::table('modules')->where('slug', 'commercial')->value('id');

        if ($parentId === null) {
            return;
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

        $this->replicateCustomerPermissions();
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
    }

    /**
     * Replica as permissões de `commercial.customers` para as funcionalidades
     * novas, preservando exatamente as mesmas capacidades do perfil.
     */
    private function replicateCustomerPermissions(): void
    {
        $customerModuleId = DB::table('modules')->where('slug', 'commercial.customers')->value('id');

        if ($customerModuleId === null) {
            return;
        }

        $sourcePermissions = DB::table('group_module_permissions')
            ->where('module_id', $customerModuleId)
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
