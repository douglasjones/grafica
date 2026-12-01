<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

class CoreContractStructureTest extends TestCase
{
    private function backendPath(string $path = ''): string
    {
        return dirname(__DIR__, 2) . ($path === '' ? '' : DIRECTORY_SEPARATOR . $path);
    }

    private function source(string $path): string
    {
        $contents = file_get_contents($this->backendPath($path));
        $this->assertNotFalse($contents, "Expected source file to be readable: {$path}");

        return $contents;
    }

    private function assertEndpointMiddleware(string $source, string $endpoint, array $middleware): void
    {
        $endpointPosition = strpos($source, $endpoint);
        $this->assertNotFalse($endpointPosition, "Expected endpoint declaration: {$endpoint}");

        $beforeEndpoint = substr($source, 0, $endpointPosition);
        $middlewarePosition = strrpos($beforeEndpoint, 'Route::middleware(');
        $this->assertNotFalse($middlewarePosition, "Expected middleware group before {$endpoint}");

        $group = substr($beforeEndpoint, $middlewarePosition);
        foreach ($middleware as $name) {
            $this->assertStringContainsString("'{$name}'", $group, "{$endpoint} must retain {$name}");
        }
    }

    public function test_core_route_registrations_and_registered_controller_classes_exist(): void
    {
        $bootstrap = $this->source('bootstrap/app.php');
        $this->assertStringContainsString("glob(base_path('app/Modules/*/Routes/api.php'))", $bootstrap);
        $this->assertStringContainsString('sort($moduleRouteFiles, SORT_STRING)', $bootstrap);
        $this->assertStringContainsString("Route::middleware('api')->group(\$resolvedRouteFile)", $bootstrap);
        $this->assertStringContainsString("dirname(dirname(dirname(\$resolvedRouteFile))) !== \$modulesRoot", $bootstrap);
        $this->assertDoesNotMatchRegularExpression(
            "/app\\/Modules\\/[A-Za-z0-9_]+\\/Routes\\/api\\.php/",
            $bootstrap,
            'Module route files must be discovered rather than registered by module-specific paths'
        );

        $registeredPaths = glob($this->backendPath('app/Modules/*/Routes/api.php')) ?: [];
        sort($registeredPaths, SORT_STRING);
        $modulesRoot = realpath($this->backendPath('app/Modules'));
        $registeredPaths = array_values(array_filter(
            $registeredPaths,
            static function (string $path) use ($modulesRoot): bool {
                $resolvedPath = realpath($path);

                return $modulesRoot !== false
                    && $resolvedPath !== false
                    && basename($resolvedPath) === 'api.php'
                    && basename(dirname($resolvedPath)) === 'Routes'
                    && dirname(dirname(dirname($resolvedPath))) === $modulesRoot;
            }
        ));

        foreach (['Auth', 'Permissions', 'Company', 'Cpanel'] as $module) {
            $path = $this->backendPath("app/Modules/{$module}/Routes/api.php");
            $this->assertFileExists($path, "Core route file must remain available: {$module}");
            $this->assertContains($path, $registeredPaths, "Core route file must be discovered: {$module}");
        }

        $apiRoutes = $this->source('routes/api.php');
        $this->assertStringContainsString("api: __DIR__.'/../routes/api.php'", $bootstrap);
        $this->assertStringContainsString("Route::get('/v1/health'", $apiRoutes);
        $this->assertStringContainsString("->get('/v1/me/modules'", $apiRoutes);

        foreach (array_merge($registeredPaths, [$this->backendPath('routes/api.php')]) as $routePath) {
            $routeSource = file_get_contents($routePath);
            $this->assertNotFalse($routeSource, "Expected route source to be readable: {$routePath}");
            preg_match_all(
                '/^\s*use\s+(App\\\\[A-Za-z0-9_\\\\]+)(?:\s+as\s+([A-Za-z_][A-Za-z0-9_]*))?;\s*$/m',
                $routeSource,
                $imports,
                PREG_SET_ORDER
            );

            foreach ($imports as $import) {
                $className = $import[2] ?? substr($import[1], strrpos($import[1], '\\') + 1);
                if (preg_match('/\b' . preg_quote($className, '/') . '\s*::class\b/', $routeSource) !== 1) {
                    continue;
                }

                $classPath = 'app/' . str_replace('\\', DIRECTORY_SEPARATOR, substr($import[1], 4)) . '.php';
                $this->assertFileExists(
                    $this->backendPath($classPath),
                    "Registered route references a missing controller/class: {$import[1]} in {$routePath}"
                );
            }
        }
    }

    public function test_authentication_endpoints_keep_their_existing_protection_boundaries(): void
    {
        $authRoutes = $this->source('app/Modules/Auth/Routes/api.php');
        $this->assertStringContainsString("Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login')", $authRoutes);

        $this->assertEndpointMiddleware($authRoutes, "Route::post('/logout'", [
            'token.expiration',
            'auth:sanctum',
            'company.context',
        ]);
        $this->assertEndpointMiddleware($authRoutes, "Route::get('/me'", [
            'token.expiration',
            'auth:sanctum',
            'company.context',
            'password.changed',
        ]);
        $this->assertEndpointMiddleware($authRoutes, "Route::post('/switch-company'", [
            'token.expiration',
            'auth:sanctum',
            'company.context',
            'password.changed',
        ]);

        $apiRoutes = $this->source('routes/api.php');
        $this->assertEndpointMiddleware($apiRoutes, "->get('/v1/me/modules'", [
            'token.expiration',
            'auth:sanctum',
            'company.context',
            'password.changed',
        ]);
    }

    public function test_user_company_relationships_remain_explicit(): void
    {
        $user = $this->source('app/Modules/Auth/Models/User.php');
        $company = $this->source('app/Modules/Auth/Models/Company.php');
        $access = $this->source('app/Modules/Auth/Models/UserCompanyAccess.php');

        $this->assertMatchesRegularExpression('/function company\(\): BelongsTo/', $user);
        $this->assertMatchesRegularExpression('/function companyAccesses\(\): HasMany/', $user);
        $this->assertMatchesRegularExpression('/function companies\(\): BelongsToMany/', $user);
        $this->assertStringContainsString("'user_company_access'", $user);
        $this->assertMatchesRegularExpression('/function users\(\): HasMany/', $company);
        $this->assertStringContainsString("protected \$table = 'user_company_access';", $access);
        $this->assertMatchesRegularExpression('/function company\(\): BelongsTo/', $access);

        $authTests = $this->source('tests/Feature/AuthModuleTest.php');
        $this->assertStringContainsString('test_switch_company_changes_active_company', $authTests);
        $this->assertStringContainsString('test_invalid_company_returns_forbidden', $authTests);
        $this->assertStringContainsString('test_without_token_returns_unauthorized', $authTests);
    }

    public function test_permission_middleware_and_core_identifiers_remain_generic(): void
    {
        $bootstrap = $this->source('bootstrap/app.php');
        $this->assertStringContainsString(
            "'module.permission' => \\App\\Http\\Middleware\\EnsureModulePermission::class",
            $bootstrap
        );

        $middleware = $this->source('app/Http/Middleware/EnsureModulePermission.php');
        $this->assertStringContainsString("->where('slug', \$moduleSlug)", $middleware);
        $this->assertStringContainsString("->where('is_active', true)", $middleware);
        $this->assertStringContainsString('$this->permissionService->hasPermission(', $middleware);
        $this->assertStringContainsString("response()->json(['message' => 'Forbidden'], 403)", $middleware);
        $this->assertStringContainsString('if (!$hasPermission)', $middleware);

        $permissionService = $this->source('app/Modules/Permissions/Services/PermissionService.php');
        foreach ([
            "'view' => 'can_view'",
            "'create' => 'can_create'",
            "'update' => 'can_update'",
            "'delete' => 'can_delete'",
        ] as $mapping) {
            $this->assertStringContainsString($mapping, $permissionService);
        }

        // SPEC GRAF-SAN-EXEC-01 §2 — a fonte de verdade do provisionamento
        // estrutural é o `CoreModuleSeeder`; os seeders legados de módulos e
        // funcionalidades foram removidos do produto.
        $modules = $this->source('database/seeders/CoreModuleSeeder.php');
        foreach (['dashboard', 'adm', 'users', 'settings', 'cpanel', 'manage-companies', 'global-settings'] as $slug) {
            $this->assertStringContainsString("'slug' => '{$slug}'", $modules);
        }

        // Funcionalidades de nível 3 são declaradas no seeder como tuplas
        // [nome, slug, ordem] ou [nome, slug, ordem, rota]; o slug é o
        // identificador usado nas permissões e a rota (quando existe) é o que
        // transforma a funcionalidade em item navegável do menu.
        foreach (['users.cadastro', 'users.perfis', 'settings.empresa', 'settings.cnpjs'] as $slug) {
            $this->assertMatchesRegularExpression(
                "/\['[^']+', '{$slug}', \d+(?:, (?:null|'[^']*'))?\]/",
                $modules,
                "Funcionalidade do núcleo ausente no CoreModuleSeeder: {$slug}"
            );
        }

        foreach (['ModuleSeeder', 'ModuleFunctionalitySeeder'] as $removedSeeder) {
            $this->assertFileDoesNotExist(
                $this->backendPath('database/seeders/' . $removedSeeder . '.php'),
                "Seeder legado de módulos/funcionalidades deve permanecer removido: {$removedSeeder}"
            );
        }
    }

    public function test_menu_contract_is_shared_without_freezing_module_entries(): void
    {
        $menuService = $this->source('../frontend/services/menuService.ts');
        $apiService = $this->source('../frontend/services/api.ts');
        $authContext = $this->source('../frontend/contexts/AuthContext.tsx');
        $sidebar = $this->source('../frontend/components/layout/Sidebar.tsx');
        $menuType = $this->source('../frontend/types/menu.ts');

        $this->assertStringContainsString("api.get('/me/modules')", $menuService);
        $this->assertStringContainsString('return response.data.data', $menuService);
        $this->assertStringContainsString("baseURL: '/api/v1'", $apiService);
        $this->assertStringContainsString("import { menuService } from '@/services/menuService'", $authContext);
        $this->assertStringContainsString('menuService.getMenu()', $authContext);
        $this->assertStringContainsString('menu: MenuItem[]', $authContext);
        $this->assertStringContainsString('useAuth()', $sidebar);
        // SPEC GRAF-COM-01.1 §3 — a Sidebar consome o contrato de navegação
        // compartilhado (`lib/navigation`) para separar áreas e montar atalhos,
        // em vez de reimplementar filtros localmente.
        $this->assertStringContainsString('splitMenu(menu)', $sidebar);
        $this->assertStringContainsString('collectMenuRoutes(menu)', $sidebar);
        $this->assertStringNotContainsString('filterFacilitiesMenuItems', $sidebar);

        $navigation = $this->source('../frontend/lib/navigation.ts');
        $this->assertStringContainsString('export const splitMenu', $navigation);
        $this->assertStringContainsString('export const collectMenuRoutes', $navigation);

        foreach ([
            'id: number',
            'name: string',
            'slug: string',
            'route: string | null',
            'icon: string | null',
            'children: MenuItem[]',
        ] as $field) {
            $this->assertStringContainsString($field, $menuType);
        }
    }

    public function test_business_domains_are_absent_from_the_core_seeder_and_templates(): void
    {
        // SPEC GRAF-SAN-EXEC-01 §2 — o seeder do núcleo não provisiona nenhum
        // domínio de negócio herdado (Comercial — clientes, demandas, propostas,
        // ocorrências —, Contratos, Financeiro, Analytics e a parametrização
        // operacional de Facilities).
        $coreSeeder = $this->source('database/seeders/CoreModuleSeeder.php');

        // SPEC GRAF-COM-01 §3 / GRAF-COM-01.1 §3 — o agrupador "Comercial" foi
        // REINTRODUZIDO de forma controlada (apenas o cadastro de clientes).
        // Por isso o rótulo e o slug novo `commercial` são permitidos; todo o
        // legado do domínio (`clients`, contratos, demandas, propostas,
        // financeiro e analytics) permanece proibido.
        foreach ([
            "'slug' => 'contracts'",
            "'slug' => 'clients'",
            "'slug' => 'comercial'",
            "'slug' => 'demands'",
            "'name' => 'Contratos'",
            "'/comercial/contratos'",
            "'/comercial/clientes'",
            "'/comercial/demandas'",
            "'/financeiro/contas'",
            "'/analytics'",
            "'contracts.cadastro'",
            "'contracts.servicos'",
            "'contracts.aditivos'",
            "'clients.cadastro'",
            "'demands.levantamento'",
        ] as $removed) {
            $this->assertStringNotContainsString($removed, $coreSeeder, "Domínio de negócio ainda provisionado: {$removed}");
        }

        // O único domínio de negócio readmitido é `commercial` → `commercial.customers`.
        $this->assertStringContainsString("'slug' => 'commercial'", $coreSeeder);
        $this->assertStringContainsString("'commercial.customers', 1, '/clientes'", $coreSeeder);

        // O template de perfil não concede mais nenhum módulo de negócio.
        $groupTemplate = $this->source('database/seeders/GroupTemplateSeeder.php');

        foreach (['contracts', 'clients', 'comercial', 'demands', 'financeiro', 'analytics'] as $removed) {
            $this->assertStringNotContainsString($removed, $groupTemplate, "Template de perfil ainda concede: {$removed}");
        }

        // O catálogo de serviços contratáveis do núcleo está vazio por decisão de
        // produto: `available_services` permanece como mecanismo estrutural de
        // entitlement do tenant, sem nenhum serviço funcional associado.
        $services = $this->source('database/seeders/CoreAvailableServicesSeeder.php');
        $this->assertStringContainsString('private const SERVICES = [];', $services);
        $this->assertStringNotContainsString("'comercial'", $services);
    }

    public function test_contracts_placeholder_page_was_removed_and_has_no_replacement(): void
    {
        // SPEC GRAF-COR-R2 §4.2 — a página independente /comercial/contratos era um
        // placeholder de 7 linhas, sem funcionalidade, imports ou consumidores; foi
        // removida e nenhum redirecionamento para tela sem equivalência funcional
        // comprovada foi criado.
        $this->assertFileDoesNotExist(
            $this->backendPath('../frontend/app/(main)/comercial/contratos/page.tsx')
        );
        $this->assertDirectoryDoesNotExist(
            $this->backendPath('../frontend/app/(main)/comercial/contratos')
        );

        // SPEC GRAF-COR-R2-D §5 — a remoção integral extingue também o serviço de
        // frontend, os models, o controller e o service do domínio.
        foreach ([
            '../frontend/services/clientContractService.ts',
            'app/Models/Contract.php',
            'app/Models/ContractService.php',
            'app/Modules/Clients/Controllers/ClientContractController.php',
            'app/Modules/Clients/Services/ClientContractService.php',
        ] as $removed) {
            $this->assertFileDoesNotExist(
                $this->backendPath($removed),
                "Artefato do domínio Contratos deve permanecer removido: {$removed}"
            );
        }

        // SPEC GRAF-SAN-EXEC-01 §2 — a remoção integral do domínio de negócio
        // extingue toda a árvore do Comercial no frontend, inclusive a página de
        // detalhe do cliente que ainda era coberta pela GRAF-COR-R2-D.
        foreach ([
            '../frontend/app/(main)/comercial',
            '../frontend/app/(main)/financeiro',
            '../frontend/app/(main)/analytics',
        ] as $removedDirectory) {
            $this->assertDirectoryDoesNotExist(
                $this->backendPath($removedDirectory),
                "Área de negócio deve permanecer removida do frontend: {$removedDirectory}"
            );
        }
    }

    public function test_core_navigation_only_exposes_the_approved_core_modules(): void
    {
        $coreSeeder = $this->source('database/seeders/CoreModuleSeeder.php');

        preg_match_all("/'slug' => '([^']+)'/", $coreSeeder, $matches);
        $slugs = $matches[1];
        sort($slugs);

        // SPEC GRAF-SAN-EXEC-01 §2 + SPEC GRAF-COM-01.1 §3 + SPEC GRAF-BASE-01
        // §3.4 — a navegação do núcleo SaaS expõe apenas os módulos estruturais
        // (painel, Comercial restrito a clientes, Recursos produtivos com
        // materiais/insumos, administração de usuários, configurações, Cpainel e
        // settings globais). Nenhum outro módulo de negócio é provisionado.
        $approved = [
            'adm',
            'commercial',
            'cpanel',
            'dashboard',
            'global-settings',
            'manage-companies',
            'productive',
            'settings',
            'users',
        ];
        sort($approved);

        $this->assertSame(
            $approved,
            $slugs,
            'A navegação do núcleo deve expor exatamente os módulos estruturais (GRAF-SAN-EXEC-01 §2).'
        );

        // Nenhum domínio de negócio herdado e nenhum módulo operacional do
        // Facilities pode entrar pela navegação do núcleo.
        foreach ([
            'contracts',
            'clients',
            'comercial',
            'demands',
            'propostas',
            'ocorrencias',
            'operacional',
            'implantacao',
            'parametrizacao',
            'pcp',
            'estoque',
            'producao',
            'financeiro',
            'analytics',
            'work-sites',
        ] as $forbidden) {
            $this->assertNotContains($forbidden, $slugs, "Módulo fora do escopo do núcleo: {$forbidden}");
            $this->assertStringNotContainsString("'{$forbidden}'", $coreSeeder, "Módulo fora do escopo do núcleo: {$forbidden}");
        }
    }

    public function test_root_seeder_is_neutralized_and_official_core_chain_keeps_dependency_order(): void
    {
        // SPEC GRAF-COR-R1 §2.1 — o seeder raiz do GPROS Gráfica não pode acionar
        // nenhum seeder (nem legado, nem do núcleo): `db:seed`/`migrate --seed`
        // deixaram de ser um atalho de reintrodução de herança (R1 da GRAF-AUD-01).
        $databaseSeeder = $this->source('database/seeders/DatabaseSeeder.php');

        preg_match_all('/([A-Za-z_][A-Za-z0-9_]*)::class/', $databaseSeeder, $matches);
        $this->assertSame(
            [],
            $matches[1],
            'DatabaseSeeder deve permanecer neutralizado: nenhuma referência a classe de seeder.'
        );
        $this->assertStringNotContainsString('$this->call(', $databaseSeeder, 'DatabaseSeeder não pode chamar seeders.');
        $this->assertStringNotContainsString('Seeder::class', $databaseSeeder);

        // SPEC GRAF-SAN-EXEC-01 §2 — os seeders de domínio de negócio e de dados
        // de teste do legado saíram do produto: não existem mais em disco e o
        // seeder raiz continua neutralizado (não pode reintroduzi-los).
        $removedSeeders = [
            'AvailableServicesSeeder',
            'ClientSegmentSeeder',
            'CompanySeeder',
            'GroupModulePermissionFixSeeder',
            'GroupModulePermissionSeeder',
            'GroupSeeder',
            'MasterCompanySeeder',
            'ModuleFixSeeder',
            'ModuleFunctionalitySeeder',
            'ModuleSeeder',
            'RoleSeeder',
            'ServiceSeeder',
            'UserCompanyAccessSeeder',
            'UserSeeder',
        ];

        foreach ($removedSeeders as $removedSeeder) {
            $this->assertFileDoesNotExist(
                $this->backendPath('database/seeders/' . $removedSeeder . '.php'),
                "Seeder de domínio de negócio deve permanecer removido (GRAF-SAN-EXEC-01 §2): {$removedSeeder}"
            );
            $this->assertStringNotContainsString(
                $removedSeeder . '::class',
                $databaseSeeder,
                "DatabaseSeeder não pode referenciar o seeder removido: {$removedSeeder}"
            );
        }

        // Os seeders reaproveitados pelo núcleo continuam disponíveis em disco.
        foreach (['PlanSeeder', 'GroupTemplateSeeder'] as $coreSeederFile) {
            $this->assertFileExists(
                $this->backendPath('database/seeders/' . $coreSeederFile . '.php'),
                "Seeder do núcleo deve ser preservado: {$coreSeederFile}"
            );
        }

        // A cadeia oficial do provisionamento mantém a ordem de dependência.
        // G-2 / ERR-01 `DG-01`: a cadeia do catálogo foi extraída para
        // `InstanceCatalogSeeder` (porta única compartilhada por
        // `gpros:provision-core` e `gpros:provision-instance`), e
        // `CoreProvisionSeeder` passou a chamá-la em vez de repetir as camadas.
        $instanceCatalogSeeder = $this->source('database/seeders/InstanceCatalogSeeder.php');
        preg_match_all('/([A-Za-z_][A-Za-z0-9_]*)::class/', $instanceCatalogSeeder, $catalogMatches);
        $catalogSeeders = $catalogMatches[1];

        $coreOrder = [
            'PlanSeeder',
            'CoreModuleSeeder',
            'CoreAvailableServicesSeeder',
            'GroupTemplateSeeder',
        ];

        $previousPosition = -1;
        foreach ($coreOrder as $seeder) {
            $position = array_search($seeder, $catalogSeeders, true);
            $this->assertNotFalse($position, "Catalog seeder must remain in InstanceCatalogSeeder: {$seeder}");
            $this->assertGreaterThan($previousPosition, $position, "Unexpected dependency order for {$seeder}");
            $this->assertFileExists(
                $this->backendPath('database/seeders/' . $seeder . '.php'),
                "Registered seeder class must exist: {$seeder}"
            );
            $previousPosition = $position;
        }

        $this->assertStringContainsString(
            'InstanceCatalogSeeder::class',
            $this->source('database/seeders/CoreProvisionSeeder.php'),
            'CoreProvisionSeeder deve consumir a cadeia única do catálogo (G-2 / DG-01)'
        );

        foreach (['CoreModuleSeeder', 'CoreAvailableServicesSeeder', 'CoreProvisionSeeder'] as $coreSeederFile) {
            $this->assertFileExists(
                $this->backendPath('database/seeders/' . $coreSeederFile . '.php'),
                "Seeder do núcleo deve ser preservado: {$coreSeederFile}"
            );
        }

        // SPEC GRAF-SAN-EXEC-01 §2 — o provisionamento oficial cria empresa, grupo
        // e vínculo via `gpros:provision-core` (`CoreProvisionSeeder`), de forma
        // idempotente e com senha gerada aleatoriamente — não há mais seeders de
        // dados de teste fixos do legado.
        $provisionSeeder = $this->source('database/seeders/CoreProvisionSeeder.php');
        $this->assertStringContainsString('updateOrCreate(', $provisionSeeder);
        $this->assertStringContainsString('Hash::make(', $provisionSeeder);
    }
}
