<?php

namespace App\Support\Provisioning;

use Database\Seeders\CoreAvailableServicesSeeder;
use Database\Seeders\CoreModuleSeeder;
use Database\Seeders\CoreProvisionSeeder;
use Database\Seeders\GroupTemplateSeeder;
use Database\Seeders\InstanceCatalogSeeder;
use Database\Seeders\PlanSeeder;
use Illuminate\Contracts\Container\Container;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Provisionamento **institucional** do catálogo estrutural (G-2 / ERR-01
 * `DG-01`).
 *
 * Escopo — **somente** as camadas globais do núcleo:
 *
 * - `plans` (`PlanSeeder`);
 * - `modules` — módulos e funcionalidades (`CoreModuleSeeder`);
 * - `available_services` (`CoreAvailableServicesSeeder`);
 * - `group_templates` / `group_template_permissions` (`GroupTemplateSeeder`).
 *
 * Fora de escopo, por contrato:
 *
 * - **nenhum** dado de tenant: empresa, usuário, grupo e concessão
 *   (`I-4`/`DG-07`) — provisionar a instância tem de funcionar em base sem
 *   nenhuma empresa (`G-2` antes de `G-3`);
 * - **nenhuma** concessão nova a empresa já instalada: módulo novo é entregue à
 *   empresa por ato de operação, não por provisionamento (`T-PI-08`);
 * - **nenhuma** reativação (`is_active`) e **nenhuma** ressurreição de concessão
 *   revogada (`I-2`/`I-3`).
 *
 * Garantias de execução:
 *
 * - **transacional**: catálogo é escrita pequena e o degrau inteiro é atômico —
 *   falha no meio não deixa estado parcial silencioso (`I-8`);
 * - **insert-only**: só cria o que falta (`I-1`);
 * - **verificada**: ao final, todo slug do catálogo precisa existir e as tabelas
 *   de tenant têm de estar idênticas — divergência **falha** a execução
 *   (não é aviso);
 * - **planejável**: `plan()` devolve o diff que seria aplicado, sem escrever
 *   nada, para o `--dry-run` (`I-6`).
 */
final class InstanceCatalogProvisioner
{
    public function __construct(private readonly Container $container)
    {
    }

    /**
     * Diff que seria aplicado — **somente leitura**.
     *
     * @return array<string, array<string, mixed>>
     */
    public function plan(): array
    {
        return [
            'plans' => $this->layerPlan(
                'Planos',
                array_map('strval', array_column(PlanSeeder::catalog(), 'slug')),
                DB::table('plans')->pluck('slug')
            ),
            'modules' => $this->layerPlan(
                'Módulos e funcionalidades',
                CoreModuleSeeder::moduleSlugs(),
                DB::table('modules')->whereIn('slug', CoreModuleSeeder::moduleSlugs())->pluck('slug')
            ),
            'available_services' => $this->layerPlan(
                'Serviços disponíveis',
                array_map('strval', array_column(CoreAvailableServicesSeeder::catalog(), 'slug')),
                DB::table('available_services')->pluck('slug')
            ),
            'group_templates' => $this->layerPlan(
                'Templates de perfil',
                array_map('strval', array_column(GroupTemplateSeeder::catalog(), 'slug')),
                DB::table('group_templates')->pluck('slug')
            ),
            'group_template_permissions' => $this->layerPlan(
                'Permissões do template administrativo',
                $this->requiredTemplatePermissionSlugs(),
                collect($this->adminTemplateGrantedSlugs())
            ),
        ];
    }

    /**
     * Executa o provisionamento e devolve o resultado medido.
     *
     * @throws RuntimeException quando alguma invariante é violada
     */
    public function execute(): InstanceProvisioningReport
    {
        return DB::transaction(function (): InstanceProvisioningReport {
            $before = $this->snapshot();

            $seeder = $this->container->make(InstanceCatalogSeeder::class);
            $seeder->setContainer($this->container);
            $seeder->run();

            $after = $this->snapshot();

            $this->assertNothingLost($before, $after);
            $this->assertTenantsUntouched($before, $after);
            $this->assertCatalogComplete();

            return new InstanceProvisioningReport($before, $after, [
                'environment' => (string) app()->environment(),
                'catalog_modules' => count(CoreModuleSeeder::moduleSlugs()),
                'catalog_modules_present' => count($this->presentCatalogSlugs()),
                'template_permissions_required' => count($this->requiredTemplatePermissionSlugs()),
                'template_permissions_granted' => count($this->adminTemplateGrantedSlugs()),
                'tenants_untouched' => $this->tenantsUntouched($before, $after),
            ]);
        });
    }

    /**
     * Slugs de módulo/funcionalidade do catálogo que já existem na base.
     *
     * @return array<int, string>
     */
    public function presentCatalogSlugs(): array
    {
        $catalog = CoreModuleSeeder::moduleSlugs();

        return array_values(array_intersect(
            $catalog,
            DB::table('modules')->whereIn('slug', $catalog)->pluck('slug')->map('strval')->all()
        ));
    }

    /**
     * Slugs que o template administrativo **tem** de conceder: todo módulo
     * permissionável do catálogo, exceto os exclusivos do Cpainel.
     *
     * @return array<int, string>
     */
    public function requiredTemplatePermissionSlugs(): array
    {
        return array_values(array_diff(
            CoreModuleSeeder::permissionableSlugs(),
            CoreProvisionSeeder::CPANEL_SLUGS
        ));
    }

    /**
     * Slugs já concedidos ao template administrativo.
     *
     * @return array<int, string>
     */
    public function adminTemplateGrantedSlugs(): array
    {
        $templateId = DB::table('group_templates')->where('slug', 'admin')->value('id');

        if ($templateId === null) {
            return [];
        }

        return DB::table('group_template_permissions')
            ->join('modules', 'modules.id', '=', 'group_template_permissions.module_id')
            ->where('group_template_permissions.group_template_id', $templateId)
            ->pluck('modules.slug')
            ->map('strval')
            ->all();
    }

    /**
     * Contagens usadas para provar `I-1`…`I-4` — nada de conteúdo de negócio.
     *
     * @return array<string, int>
     */
    private function snapshot(): array
    {
        return [
            'plans' => DB::table('plans')->count(),
            'plans_active' => DB::table('plans')->where('is_active', true)->count(),
            'modules' => DB::table('modules')->count(),
            'modules_active' => DB::table('modules')->where('is_active', true)->count(),
            'available_services' => DB::table('available_services')->count(),
            'group_templates' => DB::table('group_templates')->count(),
            'templates_active' => DB::table('group_templates')->where('is_active', true)->count(),
            'group_template_permissions' => DB::table('group_template_permissions')->count(),
            'companies' => DB::table('companies')->count(),
            'users' => DB::table('users')->count(),
            'groups' => DB::table('groups')->count(),
            'grants_live' => DB::table('group_module_permissions')->whereNull('deleted_at')->count(),
            'grants_revoked' => DB::table('group_module_permissions')->whereNotNull('deleted_at')->count(),
        ];
    }

    /**
     * @param  array<int, string>  $catalogKeys
     * @param  Collection<int, mixed>  $existingKeys
     * @return array<string, mixed>
     */
    private function layerPlan(string $label, array $catalogKeys, Collection $existingKeys): array
    {
        $existing = $existingKeys->map('strval')->all();
        $missing = array_values(array_diff($catalogKeys, $existing));

        return [
            'label' => $label,
            'catalog' => count($catalogKeys),
            'to_create' => count($missing),
            'preserved' => count($catalogKeys) - count($missing),
            'missing' => $missing,
        ];
    }

    /**
     * `I-2`: nenhum registro pode desaparecer em uma execução.
     *
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     */
    private function assertNothingLost(array $before, array $after): void
    {
        $lost = [];

        foreach ($before as $key => $count) {
            // `*_active` não entra: desativar pela operação é estado legítimo e
            // não é perda de registro (`I-2` fala de exclusão, não de `is_active`).
            if (str_ends_with((string) $key, '_active')) {
                continue;
            }

            $now = (int) ($after[$key] ?? 0);

            if ($now < $count) {
                $lost[] = sprintf('%s (%d → %d)', $key, $count, $now);
            }
        }

        if ($lost !== []) {
            throw new RuntimeException(
                'Provisionamento abortado: exclusão de registro detectada — ' . implode(', ', $lost) . '.'
            );
        }
    }

    /**
     * `I-4`/`DG-07`: catálogo global não escreve nem concede nada a tenant.
     *
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     */
    private function assertTenantsUntouched(array $before, array $after): void
    {
        $changed = [];

        foreach (array_keys(InstanceProvisioningReport::TENANT_KEYS) as $key) {
            $from = (int) ($before[$key] ?? 0);
            $to = (int) ($after[$key] ?? 0);

            if ($from !== $to) {
                $changed[] = sprintf('%s (%d → %d)', $key, $from, $to);
            }
        }

        if ($changed !== []) {
            throw new RuntimeException(
                'Provisionamento abortado: escrita em dado de tenant — ' . implode(', ', $changed) . '.'
            );
        }
    }

    /**
     * @param  array<string, int>  $before
     * @param  array<string, int>  $after
     */
    private function tenantsUntouched(array $before, array $after): bool
    {
        foreach (array_keys(InstanceProvisioningReport::TENANT_KEYS) as $key) {
            if ((int) ($before[$key] ?? 0) !== (int) ($after[$key] ?? 0)) {
                return false;
            }
        }

        return true;
    }

    /**
     * `I-8`: cada degrau termina com verificação — catálogo incompleto **falha**.
     */
    private function assertCatalogComplete(): void
    {
        $missingModules = array_values(array_diff(
            CoreModuleSeeder::moduleSlugs(),
            $this->presentCatalogSlugs()
        ));

        if ($missingModules !== []) {
            throw new RuntimeException(
                'Provisionamento incompleto: módulos ausentes em `modules`: ' . implode(', ', $missingModules) . '.'
            );
        }

        $missingPlans = array_values(array_diff(
            array_map('strval', array_column(PlanSeeder::catalog(), 'slug')),
            DB::table('plans')->pluck('slug')->map('strval')->all()
        ));

        if ($missingPlans !== []) {
            throw new RuntimeException(
                'Provisionamento incompleto: planos ausentes em `plans`: ' . implode(', ', $missingPlans) . '.'
            );
        }

        $missingTemplates = array_values(array_diff(
            array_map('strval', array_column(GroupTemplateSeeder::catalog(), 'slug')),
            DB::table('group_templates')->pluck('slug')->map('strval')->all()
        ));

        if ($missingTemplates !== []) {
            throw new RuntimeException(
                'Provisionamento incompleto: templates ausentes em `group_templates`: '
                . implode(', ', $missingTemplates) . '.'
            );
        }

        $missingPermissions = array_values(array_diff(
            $this->requiredTemplatePermissionSlugs(),
            $this->adminTemplateGrantedSlugs()
        ));

        if ($missingPermissions !== []) {
            throw new RuntimeException(
                'Provisionamento incompleto: template administrativo sem permissão para '
                . implode(', ', $missingPermissions) . '.'
            );
        }
    }
}
