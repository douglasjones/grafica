<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-BASE-02 §3.4 — "Recursos produtivos > Máquinas e equipamentos".
 *
 * Cria a funcionalidade de nível 3 `productive.resources` (rota
 * `/recursos-produtivos`) sob o agrupador já existente `productive`, espelhando
 * o `CoreModuleSeeder` (fonte de verdade do provisionamento) para bancos já
 * instalados.
 *
 * Para não quebrar o acesso de perfis que já operavam os materiais, replica as
 * permissões de `productive.materials` (fallbacks: `commercial.catalog` e
 * `commercial.customers`) para a funcionalidade nova. Idempotente.
 */
return new class extends Migration
{
    private const SLUG = 'productive.resources';

    private const NAME = 'Máquinas e equipamentos';

    private const ROUTE = '/recursos-produtivos';

    private const ORDER = 3;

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

        DB::table('modules')->updateOrInsert(
            ['slug' => self::SLUG],
            [
                'name' => self::NAME,
                'parent_id' => $parentId,
                'level' => 3,
                'is_permissionable' => true,
                'route' => self::ROUTE,
                'icon' => null,
                'order' => self::ORDER,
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
     * Replica as permissões do escopo de materiais (fallbacks: catálogo e
     * clientes) para `productive.resources`, preservando exatamente as mesmas
     * capacidades do perfil.
     */
    private function replicateProductivePermissions(): void
    {
        $sourceModuleId = DB::table('modules')->where('slug', 'productive.materials')->value('id')
            ?? DB::table('modules')->where('slug', 'commercial.catalog')->value('id')
            ?? DB::table('modules')->where('slug', 'commercial.customers')->value('id');

        if ($sourceModuleId === null) {
            return;
        }

        $targetModuleId = DB::table('modules')->where('slug', self::SLUG)->value('id');

        if ($targetModuleId === null) {
            return;
        }

        $sourcePermissions = DB::table('group_module_permissions')
            ->where('module_id', $sourceModuleId)
            ->get();

        if ($sourcePermissions->isEmpty()) {
            return;
        }

        foreach ($sourcePermissions as $source) {
            DB::table('group_module_permissions')->updateOrInsert(
                ['group_id' => $source->group_id, 'module_id' => $targetModuleId],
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
};
