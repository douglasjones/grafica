<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $names = ['Vigilante', 'Porteiro', 'Recepcionista'];
        $companies = DB::table('companies')->pluck('id');

        foreach ($companies as $companyId) {
            foreach ($names as $name) {
                DB::table('roles')->updateOrInsert(
                    ['company_id' => $companyId, 'name' => $name],
                    ['status' => 'ACTIVE', 'created_at' => now(), 'updated_at' => now()]
                );
            }
        }
    }
}