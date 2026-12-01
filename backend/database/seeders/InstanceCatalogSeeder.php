<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * **Catálogo institucional** do GPROS Gráfica — cadeia única de provisionamento
 * das camadas estruturais (G-2 / ERR-01 `DG-01`).
 *
 * Este seeder existe para que **desenvolvimento** (`gpros:provision-core`) e
 * **instância institucional** (`gpros:provision-instance`) executem exatamente
 * as mesmas camadas, na mesma ordem de dependência, sem duplicar lógica:
 *
 * 1. `PlanSeeder` — planos (`plans`);
 * 2. `CoreModuleSeeder` — módulos e funcionalidades (`modules`);
 * 3. `CoreAvailableServicesSeeder` — catálogo de serviços (`available_services`);
 * 4. `GroupTemplateSeeder` — templates de perfil e suas permissões
 *    (`group_templates` / `group_template_permissions`).
 *
 * Todas as camadas são **insert-only**: registro ausente é criado; registro
 * existente não é reescrito, reativado ou apagado (ERR-01 §3 `I-1`…`I-3`).
 *
 * O que este seeder **não** faz, por contrato:
 *
 * - não cria, altera ou apaga empresa, usuário, grupo e concessão de tenant
 *   (`companies`, `users`, `groups`, `group_module_permissions`);
 * - não concede acesso novo a tenant existente — a entrega de módulo novo a
 *   empresa já instalada é ato de operação (G-4), não de provisionamento;
 * - não revive concessão revogada (`deleted_at` preenchido permanece
 *   preenchido): reviver exige ato explícito e auditável, ainda inexistente.
 */
class InstanceCatalogSeeder extends Seeder
{
    /**
     * Camadas do catálogo, na ordem de dependência (pais antes dos filhos).
     *
     * @var array<int, class-string<Seeder>>
     */
    public const LAYERS = [
        PlanSeeder::class,
        CoreModuleSeeder::class,
        CoreAvailableServicesSeeder::class,
        GroupTemplateSeeder::class,
    ];

    public function run(): void
    {
        foreach (self::LAYERS as $layer) {
            $this->call($layer);
        }
    }
}
