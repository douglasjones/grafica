<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CompanySeeder extends Seeder
{
    public function run(): void
    {
        $planId = DB::table('plans')->where('slug', 'essencial')->value('id');

        DB::table('companies')->updateOrInsert(
            ['id' => 1],
            [
                'cnpj' => '12345678000190',
                'name' => 'GPROS Demo',
                'plan_id' => $planId,
                'status' => 'active',
                'settings' => json_encode([]),
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );
    }
}
