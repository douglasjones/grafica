<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ServiceSeeder extends Seeder
{
    public function run(): void
    {
        $services = [
            ['name' => 'Limpeza', 'description' => 'Serviços de limpeza e conservação'],
            ['name' => 'Portaria', 'description' => 'Serviços de portaria e controle de acesso'],
            ['name' => 'Segurança', 'description' => 'Serviços de vigilância e segurança patrimonial'],
            ['name' => 'Recepção', 'description' => 'Serviços de recepção e atendimento'],
            ['name' => 'Manutenção', 'description' => 'Serviços de manutenção predial'],
            ['name' => 'Jardinagem', 'description' => 'Serviços de jardinagem e paisagismo'],
            ['name' => 'Copa', 'description' => 'Serviços de copa e cozinha'],
        ];

        $companyIds = DB::table('companies')
            ->whereNull('deleted_at')
            ->where(function ($query) {
                $query->whereIn('status', ['active', 'ativo'])
                    ->orWhereNull('status');
            })
            ->pluck('id');

        foreach ($companyIds as $companyId) {
            foreach ($services as $service) {
                DB::table('services')->updateOrInsert(
                    [
                        'company_id' => $companyId,
                        'name' => $service['name'],
                    ],
                    [
                        'description' => $service['description'],
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]
                );
            }
        }
    }
}
