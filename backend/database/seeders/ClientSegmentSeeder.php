<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ClientSegmentSeeder extends Seeder
{
    public function run(): void
    {
        $segments = [
            'Varejo',
            'Saúde',
            'Educação',
            'Condomínio',
            'Shopping',
            'Indústria',
            'Logística',
            'Governo',
            'Escritórios',
            'Hotelaria',
            'Outro',
        ];

        $companies = DB::table('companies')
            ->whereNull('deleted_at')
            ->pluck('id');

        foreach ($companies as $companyId) {
            foreach ($segments as $segment) {
                DB::table('client_segments')->updateOrInsert(
                    [
                        'company_id' => $companyId,
                        'name' => $segment,
                    ],
                    [
                        'is_active' => true,
                        'updated_at' => now(),
                        'created_at' => now(),
                    ]
                );
            }
        }
    }
};
