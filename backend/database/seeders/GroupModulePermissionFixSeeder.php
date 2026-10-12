<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class GroupModulePermissionFixSeeder extends Seeder
{
    public function run(): void
    {
        $superadminGroupId = (int) DB::table('groups')
            ->where('company_id', 1)
            ->where('name', 'Superadmin')
            ->value('id');

        $cpanelModules = DB::table('modules')
            ->whereIn('slug', [
                'cpanel',
                'manage-companies',
                'global-settings',
            ])
            ->pluck('id');

        if ($superadminGroupId > 0 && $cpanelModules->isNotEmpty()) {
            DB::table('group_module_permissions')
                ->whereIn('module_id', $cpanelModules)
                ->where('group_id', '!=', $superadminGroupId)
                ->delete();

            foreach ($cpanelModules as $moduleId) {
                DB::table('group_module_permissions')->updateOrInsert(
                    [
                        'group_id' => $superadminGroupId,
                        'module_id' => $moduleId,
                    ],
                    [
                        'company_id' => 1,
                        'can_view' => 1,
                        'can_create' => 0,
                        'can_update' => 0,
                        'can_delete' => 0,
                        'updated_at' => now(),
                        'deleted_at' => null,
                    ]
                );
            }
        }

    }
}
