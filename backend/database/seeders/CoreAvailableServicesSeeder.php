<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * SPEC M3.2 §3 — serviços (módulos contratáveis) do núcleo SaaS.
 *
 * Derivado de `AvailableServicesSeeder`, preservando literalmente o registro
 * `comercial` (`is_required`), que é o serviço cujo módulo existe no caminho
 * limpo da M3.1. `financeiro` e `analytics` foram omitidos junto com os módulos
 * correspondentes (ver `CoreModuleSeeder`): sem tabela e sem tela no núcleo, o
 * serviço só geraria configuração órfã em `company_module_settings`.
 *
 * Idempotente: resolvido pelo `slug` (coluna única).
 */
class CoreAvailableServicesSeeder extends Seeder
{
    /**
     * @var array<int, array<string, mixed>>
     */
    private const SERVICES = [
        ['name' => 'Comercial', 'slug' => 'comercial', 'type' => 'modulo', 'is_active' => true, 'is_required' => true],
    ];

    public function run(): void
    {
        foreach (self::SERVICES as $service) {
            DB::table('available_services')->updateOrInsert(
                ['slug' => $service['slug']],
                array_merge($service, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }
    }
}
