<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class AvailableServicesSeeder extends Seeder
{
    public function run(): void
    {
        $services = [
            ['name' => 'Comercial', 'slug' => 'comercial', 'type' => 'modulo', 'is_active' => true, 'is_required' => true],
            ['name' => 'Financeiro', 'slug' => 'financeiro', 'type' => 'modulo', 'is_active' => true, 'is_required' => false],
            ['name' => 'Analytics', 'slug' => 'analytics', 'type' => 'modulo', 'is_active' => true, 'is_required' => false],
        ];

        foreach ($services as $service) {
            DB::table('available_services')->updateOrInsert(
                ['slug' => $service['slug']],
                array_merge($service, ['updated_at' => now(), 'created_at' => now()])
            );
        }
    }
}
