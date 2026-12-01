<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-SAN-EXEC-01 §2 — catálogo de serviços contratáveis do núcleo SaaS.
 *
 * O catálogo herdado mantinha o serviço funcional `comercial`. Com o saneamento
 * integral dos domínios de negócio, o catálogo fica VAZIO: `available_services`
 * (e `company_module_settings`) são o mecanismo ESTRUTURAL de entitlement do
 * tenant — alimentam `MenuService` e `PermissionService` — e permanecem no
 * produto, apenas sem nenhum serviço funcional associado.
 *
 * A remoção do registro `comercial` em bancos instalados é feita pela migration
 * `sanitize_graphics_business_domains` (migrations-core), que o restaura em
 * `down()`. Este seeder é a única fonte de verdade do provisionamento futuro.
 */
class CoreAvailableServicesSeeder extends Seeder
{
    /**
     * Catálogo vazio por decisão de produto: nenhum serviço funcional é
     * contratável no GPROS Gráfica saneado. O método `run()` é mantido para que
     * a cadeia oficial de provisionamento (`CoreProvisionSeeder`) continue
     * declarando o passo de forma idempotente.
     *
     * @var array<int, array<string, mixed>>
     */
    private const SERVICES = [];

    /**
     * Catálogo declarado — usado pelo planejamento do `--dry-run`
     * (`App\Support\Provisioning\InstanceCatalogProvisioner`).
     *
     * @return array<int, array<string, mixed>>
     */
    public static function catalog(): array
    {
        return self::SERVICES;
    }

    /**
     * Provisionamento **insert-only** (G-2 / ERR-01 §3 `I-1`): serviço existente
     * não é reescrito nem reativado; apenas ausentes são inseridos.
     */
    public function run(): void
    {
        foreach (self::SERVICES as $service) {
            $exists = DB::table('available_services')->where('slug', $service['slug'])->exists();

            if ($exists) {
                continue;
            }

            DB::table('available_services')->insert(array_merge($service, [
                'created_at' => now(),
                'updated_at' => now(),
            ]));
        }
    }
}
