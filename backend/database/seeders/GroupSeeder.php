<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class GroupSeeder extends Seeder
{
    public function run(): void
    {
        $groups = [
            [
                'id' => 1,
                'company_id' => 1,
                'name' => 'Admin',
                'is_active' => 1,
            ],
            [
                'id' => 4,
                'company_id' => 1,
                'name' => 'Superadmin',
                'is_active' => 1,
            ],
        ];

        foreach ($groups as $group) {
            DB::table('groups')->updateOrInsert(
                ['id' => $group['id']],
                array_merge($group, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }
    }
}
