<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            PlanSeeder::class,
            CompanySeeder::class,
            ModuleSeeder::class,
            ModuleFunctionalitySeeder::class,
            GroupSeeder::class,
            UserSeeder::class,
            UserCompanyAccessSeeder::class,
            GroupModulePermissionSeeder::class,
            GroupTemplateSeeder::class,
            RoleSeeder::class,
            AvailableServicesSeeder::class,
            MasterCompanySeeder::class,
            ModuleFixSeeder::class,
            GroupModulePermissionFixSeeder::class,
            ClientSegmentSeeder::class,
            ServiceSeeder::class,
        ]);
    }
}
