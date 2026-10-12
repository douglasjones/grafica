<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class MasterCompanySeeder extends Seeder
{
    public function run(): void
    {
        $planId = DB::table('plans')->where('slug', 'enterprise')->value('id');

        DB::table('companies')->updateOrInsert(
            ['cnpj' => '12345678000190'],
            [
                'name' => 'GPROS TESTE',
                'plan_id' => $planId,
                'status' => 'active',
                'settings' => json_encode([]),
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        $company = DB::table('companies')->where('cnpj', '12345678000190')->first();

        DB::table('users')->updateOrInsert(
            ['email' => 'admin@teste.com.br'],
            [
                'name' => 'Admin GPROS',
                'password' => Hash::make('123456'),
                'company_id' => $company->id,
                'group_id' => 1,
                'role' => 'admin',
                'status' => 'active',
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        $user = DB::table('users')->where('email', 'admin@teste.com.br')->first();

        DB::table('user_company_access')->updateOrInsert(
            [
                'user_id' => $user->id,
                'company_id' => $company->id,
            ],
            [
                'role' => 'admin',
                'is_default' => true,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        DB::table('user_company_access')
            ->where('user_id', $user->id)
            ->where('company_id', '!=', $company->id)
            ->update(['is_default' => false, 'updated_at' => now()]);

        $services = DB::table('available_services')->get();

        foreach ($services as $service) {
            DB::table('company_module_settings')->updateOrInsert(
                [
                    'company_id' => $company->id,
                    'service_id' => $service->id,
                ],
                [
                    'is_enabled' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]
            );
        }
    }
}
