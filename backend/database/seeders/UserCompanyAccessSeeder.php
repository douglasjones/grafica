<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class UserCompanyAccessSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('user_company_access')->delete();

        DB::table('user_company_access')->insert([
            'id' => 1,
            'company_id' => 1,
            'user_id' => 1,
            'role' => 'admin',
            'is_active' => 1,
            'is_default' => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
