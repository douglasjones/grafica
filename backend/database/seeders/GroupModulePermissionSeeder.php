<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class GroupModulePermissionSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('group_module_permissions')->delete();

        // ADMIN -> acesso total
        $modules = DB::table('modules')
            ->whereNotIn('slug', [
                'cpanel',
                'manage-companies',
                'global-settings',
            ])
            ->pluck('id');

        foreach ($modules as $moduleId) {
            DB::table('group_module_permissions')->insert([
                'company_id' => 1,
                'group_id' => 1,
                'module_id' => $moduleId,
                'can_view' => 1,
                'can_create' => 1,
                'can_update' => 1,
                'can_delete' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        // SUPERADMIN -> somente visualizacao do Cpainel
        $cpanelModules = DB::table('modules')
            ->whereIn('slug', [
                'cpanel',
                'manage-companies',
                'global-settings',
            ])
            ->pluck('id');

        foreach ($cpanelModules as $moduleId) {
            DB::table('group_module_permissions')->insert([
                'company_id' => 1,
                'group_id' => 4,
                'module_id' => $moduleId,
                'can_view' => 1,
                'can_create' => 0,
                'can_update' => 0,
                'can_delete' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

    }
}
