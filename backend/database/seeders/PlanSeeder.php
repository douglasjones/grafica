<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Catálogo de planos do núcleo SaaS (`plans`).
 *
 * **Semântica de provisionamento (G-2 / ERR-01 §3 `I-1`…`I-3`):** este seeder é
 * *insert-only*. Plano existente **não** é reescrito — nome, descrição, limites,
 * preço e `is_active` são estado de negócio do institucional e nunca podem ser
 * sobrescritos por uma reexecução do provisionamento. A versão anterior usava
 * `updateOrInsert()`, que reescrevia essas colunas a cada execução (e reativava
 * plano desativado pela operação).
 *
 * A chave natural é `slug` (coluna única `uq_plans_slug`).
 */
class PlanSeeder extends Seeder
{
    /**
     * Planos do núcleo, na ordem de criação.
     *
     * @var array<int, array<string, mixed>>
     */
    private const PLANS = [
        [
            'name' => 'Essencial',
            'slug' => 'essencial',
            'description' => 'Plano Essencial',
            'max_users' => null,
            'price_monthly' => 0.00,
            'is_active' => true,
        ],
        [
            'name' => 'Enterprise',
            'slug' => 'enterprise',
            'description' => 'Plano Enterprise',
            'max_users' => null,
            'price_monthly' => 0.00,
            'is_active' => true,
        ],
    ];

    /**
     * Catálogo declarado — usado pelo planejamento do `--dry-run`
     * (`App\Support\Provisioning\InstanceCatalogProvisioner`).
     *
     * @return array<int, array<string, mixed>>
     */
    public static function catalog(): array
    {
        return self::PLANS;
    }

    public function run(): void
    {
        foreach (self::PLANS as $plan) {
            $exists = DB::table('plans')->where('slug', $plan['slug'])->exists();

            if ($exists) {
                continue;
            }

            DB::table('plans')->insert(array_merge($plan, [
                'created_at' => now(),
                'updated_at' => now(),
            ]));
        }
    }
};
