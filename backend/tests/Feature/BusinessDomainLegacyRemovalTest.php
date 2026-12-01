<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * SPEC GRAF-COR-R2-D §6 + SPEC GRAF-SAN-EXEC-01 §2 — ausência total dos domínios
 * de negócio herdados (Contratos, Comercial legado, Financeiro, Analytics e
 * Facilities).
 *
 * SPEC GRAF-COM-01 reintroduziu o Comercial de forma controlada: apenas o
 * cadastro de clientes (`customers`, `customer_addresses`, `customer_contacts`
 * e módulo `commercial`). Nada do legado (`clients`, `client_*`,
 * `commercial_demands`, propostas, ocorrências) volta com ele.
 *
 * A suíte nasceu provando a remoção do domínio Contratos (`ContractsLegacyRemovalTest`);
 * após a sanitização do GPROS Gráfica ela passa a provar que nada do legado de
 * negócio sobreviveu: tabelas, módulos, permissões, endpoints, artefatos de
 * backend, árvores e serviços de frontend e o próprio provisionamento do núcleo.
 */
class BusinessDomainLegacyRemovalTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * Tabelas funcionais herdadas — removidas por
     * `sanitize_graphics_business_domains` (GRAF-SAN-EXEC-01 §3).
     *
     * @var array<int, string>
     */
    private const BUSINESS_TABLES = [
        'clients',
        'client_addresses',
        'client_contacts',
        'client_segments',
        'client_groups',
        'client_proposals',
        'client_proposal_items',
        'client_occurrences',
        'commercial_demands',
        'services',
        'roles',
    ];

    /**
     * Slugs estruturais que o saneamento preserva — espelho de `CoreModuleSeeder`.
     *
     * O domínio `commercial`/`commercial.customers` foi REINTRODUZIDO pela
     * SPEC GRAF-COM-01 (cadastro de clientes) e os dois escopos de custo
     * comercial (`commercial.configurations`, `commercial.cost_rules`) entram
     * por `migrations-core` na migration **M-A** do GRAF-COM-B1
     * (`2026_11_04_120000_provision_commercial_cost_scopes_navigation`), sem
     * rota — são funcionalidades de permissão, não itens de menu. Os demais
     * domínios de negócio herdados continuam ausentes.
     *
     * Este teste congela o catálogo: qualquer slug novo **deve** ser declarado
     * aqui de propósito (T-SC-08 da SPEC GRAF-COM-B1-F2-08 §6.3).
     *
     * @var array<int, string>
     */
    private const CORE_MODULE_SLUGS = [
        'adm',
        'commercial',
        'commercial.catalog',
        'commercial.categories',
        // GRAF-COM-B1 (M-A): escopos de custo comercial, sem rota.
        'commercial.configurations',
        'commercial.cost_rules',
        'commercial.customers',
        // GRAF-COM-B1 F6-B (M-C): escopo da política de precificação, sem rota.
        // GRAF-COM-B2 DEV-07 (R9): escopo da formação de preço, sem rota.
        'commercial.pricing',
        'commercial.pricing_policies',
        // GRAF-COM-B2-ORC-01: escopo do orçamento em rascunho, sem rota.
        'commercial.quotes',
        'cpanel',
        'dashboard',
        'global-settings',
        'manage-companies',
        'productive',
        'productive.material_categories',
        'productive.materials',
        'productive.operations',
        'productive.processes',
        'productive.resources',
        // GRAF-BASE-04.B §3.10: fichas técnicas entram no provisionamento do
        // núcleo (`migrations-core`, migration 2026_10_21_100600).
        'productive.technical_sheets',
        'settings',
        'settings.cnpjs',
        'settings.empresa',
        'users',
        'users.cadastro',
        'users.perfis',
    ];

    /** Raiz do repositório (o `base_path()` é `backend/`). */
    private function repositoryRoot(): string
    {
        return dirname(rtrim(base_path(), DIRECTORY_SEPARATOR));
    }

    public function test_business_domain_tables_are_dropped_and_core_tables_are_preserved(): void
    {
        foreach (self::BUSINESS_TABLES as $table) {
            $this->assertFalse(
                Schema::hasTable($table),
                "Tabela de negócio herdada deve ter sido removida: {$table}"
            );
        }

        // O núcleo SaaS permanece íntegro: identidade, tenancy, permissões,
        // entitlement estrutural, auditoria e infraestrutura.
        foreach ([
            'companies',
            'users',
            'user_company_access',
            'groups',
            'group_templates',
            'group_module_permissions',
            'group_template_permissions',
            'modules',
            'plans',
            'available_services',
            'company_module_settings',
            'company_documents',
            'audit_log',
            'personal_access_tokens',
            'sessions',
            'jobs',
        ] as $coreTable) {
            $this->assertTrue(
                Schema::hasTable($coreTable),
                "Tabela estrutural do núcleo não pode ter sido removida: {$coreTable}"
            );
        }
    }

    public function test_only_structural_modules_and_no_functional_entitlement_remain(): void
    {
        $this->provisionCore();

        $slugs = DB::table('modules')->pluck('slug')->map(static fn ($slug) => (string) $slug)->all();
        sort($slugs);

        $expected = self::CORE_MODULE_SLUGS;
        sort($expected);

        $this->assertSame(
            $expected,
            $slugs,
            'Após o saneamento, `modules` deve conter exatamente os slugs estruturais do núcleo.'
        );

        // O catálogo de serviços contratáveis fica vazio por decisão de produto:
        // nenhum serviço funcional herdado permanece contratável.
        $serviceSlugs = DB::table('available_services')->pluck('slug')->map(static fn ($slug) => (string) $slug)->all();

        foreach (['comercial', 'clients', 'demands', 'contracts', 'financeiro', 'analytics'] as $forbidden) {
            $this->assertNotContains($forbidden, $serviceSlugs, "Serviço funcional herdado ainda no catálogo: {$forbidden}");
        }

        // Nenhum entitlement de tenant aponta para serviço inexistente (o
        // saneamento remove `company_module_settings` do serviço removido).
        $orphanEntitlements = DB::table('company_module_settings')
            ->whereNotIn('service_id', DB::table('available_services')->select('id'))
            ->count();

        $this->assertSame(0, (int) $orphanEntitlements, 'Entitlement órfão: `company_module_settings` sem serviço.');
    }

    public function test_sanitize_migration_is_the_official_core_removal_path(): void
    {
        $migration = base_path('database/migrations-core/2026_10_16_100000_sanitize_graphics_business_domains.php');

        $this->assertFileExists($migration, 'A migration de saneamento deve existir no caminho operacional.');

        $source = (string) file_get_contents($migration);

        // O saneamento é reversível e não destrói dado sem cópia.
        $this->assertStringContainsString('public function down(): void', $source);
        $this->assertStringContainsString('legacy-business-domains', $source);
        $this->assertStringContainsString('manifest.json', $source);

        // As tabelas funcionais e o catálogo funcional estão declarados de forma explícita.
        foreach (['clients', 'client_occurrences', 'commercial_demands', 'services'] as $table) {
            $this->assertStringContainsString("'{$table}'", $source, "Tabela funcional deve estar declarada na migration: {$table}");
        }
    }

    public function test_contracts_and_contract_services_tables_do_not_exist(): void
    {
        $this->assertFalse(Schema::hasTable('contracts'), 'A tabela contracts deve ter sido removida.');
        $this->assertFalse(Schema::hasTable('contract_services'), 'A tabela contract_services deve ter sido removida.');
    }

    public function test_contracts_metadata_is_absent_from_modules_and_permissions(): void
    {
        $this->assertSame(
            0,
            DB::table('modules')->where('slug', 'like', 'contracts%')->count(),
            'Nenhum módulo contracts* pode existir.'
        );

        foreach (['group_module_permissions', 'group_template_permissions'] as $table) {
            $orphans = DB::table($table)
                ->whereNotIn('module_id', DB::table('modules')->select('id'))
                ->count();

            $this->assertSame(0, (int) $orphans, "Permissões órfãs em {$table}.");
        }
    }

    public function test_legacy_contract_endpoints_do_not_exist(): void
    {
        $uris = collect(app('router')->getRoutes()->getRoutes())
            ->map(static fn ($route) => $route->uri())
            ->all();

        $this->assertNotContains('api/v1/clients/{clientId}/contracts', $uris);
        $this->assertNotContains('api/v1/client-contracts/{id}', $uris);

        // Sem rota registrada o resultado é 404 (não 401/403): o recurso não existe.
        $this->getJson('/api/v1/clients/1/contracts')->assertNotFound();
        $this->postJson('/api/v1/clients/1/contracts', [])->assertNotFound();
        $this->putJson('/api/v1/client-contracts/1', [])->assertNotFound();
    }

    public function test_legacy_contract_artifacts_are_absent_from_the_repository(): void
    {
        $this->assertFileDoesNotExist(base_path('app/Models/Contract.php'));
        $this->assertFileDoesNotExist(base_path('app/Models/ContractService.php'));

        // Sem autoload: as classes do domínio não podem estar carregadas.
        $this->assertFalse(class_exists('App\\Models\\Contract', false));
        $this->assertFalse(class_exists('App\\Models\\ContractService', false));

        foreach ([
            'app/Models/Contract.php',
            'app/Models/ContractService.php',
            'app/Modules/Clients/Controllers/ClientContractController.php',
            'app/Modules/Clients/Services/ClientContractService.php',
        ] as $relative) {
            $this->assertFileDoesNotExist(base_path($relative), "Artefato legado remanescente: {$relative}");
        }

        $this->assertFileDoesNotExist($this->repositoryRoot() . '/frontend/services/clientContractService.ts');
        $this->assertFileDoesNotExist($this->repositoryRoot() . '/frontend/app/(main)/comercial/contratos');

        // Nenhum arquivo de aplicação ou de provisionamento referencia o domínio.
        $tokens = [
            'App\\Models\\Contract',
            'ClientContractController',
            'ClientContractService',
            'syncContractFromProposal',
            "'slug' => 'contracts'",
        ];

        $files = array_merge(
            $this->expand([base_path('app')]),
            $this->expand([base_path('database/seeders')]),
        );

        $this->assertNotEmpty($files, 'A varredura de resíduos precisa encontrar arquivos.');

        foreach ($files as $file) {
            $source = (string) file_get_contents($file);

            foreach ($tokens as $token) {
                $this->assertStringNotContainsString(
                    $token,
                    $source,
                    "Resíduo do domínio Contratos em {$file}: {$token}"
                );
            }
        }
    }

    public function test_core_provision_does_not_recreate_the_business_domain(): void
    {
        $this->provisionCore();

        $this->assertSame(0, DB::table('modules')->where('slug', 'like', 'contracts%')->count());
        $this->assertFalse(Schema::hasTable('contracts'));
        $this->assertFalse(Schema::hasTable('contract_services'));

        // O provisionamento não concede Contratos a grupo algum.
        $contractModuleIds = DB::table('modules')->where('slug', 'like', 'contracts%')->pluck('id');
        $this->assertSame(0, DB::table('group_module_permissions')->whereIn('module_id', $contractModuleIds)->count());
        $this->assertNotContains('contracts', DB::table('modules')->pluck('slug')->all());

        // Nem qualquer outro módulo de negócio herdado.
        foreach (['clients', 'comercial', 'demands', 'financeiro', 'analytics', 'operacional', 'implantacao'] as $forbidden) {
            $this->assertNotContains($forbidden, DB::table('modules')->pluck('slug')->all());
        }
    }

    public function test_frontend_business_domain_trees_and_services_are_absent(): void
    {
        // SPEC GRAF-SAN-EXEC-01 §2 — nenhuma árvore de rotas de negócio sobrevive
        // no frontend (Comercial, Financeiro, Analytics e Facilities).
        foreach ([
            'app/(main)/comercial',
            'app/(main)/financeiro',
            'app/(main)/analytics',
            'app/(main)/operacional',
        ] as $directory) {
            $this->assertDirectoryDoesNotExist(
                $this->repositoryRoot() . '/frontend/' . $directory,
                "Área de negócio deve permanecer removida: {$directory}"
            );
        }

        // Os serviços de frontend dos domínios removidos também saíram.
        foreach ([
            'clientContractService.ts',
            'clientService.ts',
            'clientAddressService.ts',
            'clientContactService.ts',
            'clientOccurrenceService.ts',
            'clientSegmentService.ts',
            'commercialService.ts',
            'proposalService.ts',
            'financialService.ts',
            'serviceCatalogService.ts',
            'cnpjService.ts',
        ] as $service) {
            $this->assertFileDoesNotExist(
                $this->repositoryRoot() . '/frontend/services/' . $service,
                "Serviço de frontend de negócio deve permanecer removido: {$service}"
            );
        }
    }

    public function test_no_frontend_source_references_business_routes(): void
    {
        $tokens = ['/comercial', '/financeiro', '/analytics', '/operacional'];

        $files = $this->expand([
            $this->repositoryRoot() . '/frontend/app',
            $this->repositoryRoot() . '/frontend/components',
            $this->repositoryRoot() . '/frontend/services',
        ]);

        $this->assertNotEmpty($files, 'A varredura de resíduos precisa encontrar arquivos.');

        foreach ($files as $file) {
            $source = (string) file_get_contents($file);

            foreach ($tokens as $token) {
                $this->assertStringNotContainsString(
                    $token,
                    $source,
                    "Resíduo de rota de negócio em {$file}: {$token}"
                );
            }
        }
    }

    /**
     * Provisiona o núcleo SaaS em ambiente de teste.
     *
     * As credenciais de teste são gravadas em arquivo temporário fora do
     * repositório e descartadas ao final, conforme o fluxo oficial
     * (`gpros:provision-core`).
     */
    private function provisionCore(): void
    {
        $credentialsFile = tempnam(sys_get_temp_dir(), 'gpros-san-');
        $this->assertNotFalse($credentialsFile);

        try {
            $exitCode = Artisan::call('gpros:provision-core', ['--credentials-file' => $credentialsFile]);
        } finally {
            if (is_string($credentialsFile) && file_exists($credentialsFile)) {
                unlink($credentialsFile);
            }
        }

        $this->assertSame(0, $exitCode, 'O provisionamento do núcleo deve continuar funcionando.');
    }

    /**
     * Normaliza a lista de caminhos, expandindo diretórios recursivamente.
     *
     * @param  array<int, string>  $paths
     * @return array<int, string>
     */
    private function expand(array $paths): array
    {
        $expanded = [];

        foreach ($paths as $path) {
            if (is_dir($path)) {
                $expanded = array_merge($expanded, $this->expand(glob($path . '/*') ?: []));

                continue;
            }

            if (is_file($path)) {
                $expanded[] = $path;
            }
        }

        return $expanded;
    }
}
