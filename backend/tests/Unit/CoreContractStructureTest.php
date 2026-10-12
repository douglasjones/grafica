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

        $modules = $this->source('database/seeders/ModuleSeeder.php');
        foreach (['dashboard', 'users', 'settings', 'cpanel', 'manage-companies', 'global-settings'] as $slug) {
            $this->assertStringContainsString("'slug'=>'{$slug}'", $modules);
        }

        $functionalities = $this->source('database/seeders/ModuleFunctionalitySeeder.php');
        foreach (['users.cadastro', 'users.perfis', 'settings.empresa', 'settings.cnpjs'] as $slug) {
            $this->assertStringContainsString("'slug' => '{$slug}'", $functionalities);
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
        $this->assertStringContainsString('const effectiveMenu = useMemo(', $sidebar);
        $this->assertStringNotContainsString('filterFacilitiesMenuItems', $sidebar);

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

    public function test_contracts_module_keeps_the_contratos_label_and_the_current_route(): void
    {
        $coreSeeder = $this->source('database/seeders/CoreModuleSeeder.php');

        $this->assertStringContainsString("'slug' => 'contracts'", $coreSeeder);
        $this->assertStringContainsString("'name' => 'Contratos'", $coreSeeder);
        $this->assertStringContainsString("'route' => '/comercial/contratos'", $coreSeeder);
        $this->assertStringNotContainsString("'name' => 'Propostas'", $coreSeeder);
        $this->assertStringNotContainsString("'route' => '/contracts'", $coreSeeder);

        $legacySeeder = $this->source('database/seeders/ModuleSeeder.php');
        $this->assertStringContainsString("'name'=>'Contratos'", $legacySeeder);
        $this->assertStringNotContainsString("'name'=>'Propostas'", $legacySeeder);

        // A tela apontada pelo item de menu mantém o mesmo rótulo do módulo.
        $contractsPage = $this->source('../frontend/app/(main)/comercial/contratos/page.tsx');
        $this->assertStringContainsString('<h1>Contratos</h1>', $contractsPage);
        $this->assertStringNotContainsString('Propostas', $contractsPage);
    }

    public function test_core_navigation_only_exposes_the_approved_core_modules(): void
    {
        $coreSeeder = $this->source('database/seeders/CoreModuleSeeder.php');

        preg_match_all("/'slug' => '([^']+)'/", $coreSeeder, $matches);
        $slugs = $matches[1];
        sort($slugs);

        $approved = [
            'adm',
            'clients',
            'comercial',
            'contracts',
            'cpanel',
            'dashboard',
            'global-settings',
            'manage-companies',
            'settings',
            'users',
        ];
        sort($approved);

        $this->assertSame(
            $approved,
            $slugs,
            'A navegação do núcleo deve expor exatamente os módulos aprovados na M3.1/M3.2/M3.3.'
        );

        // Nenhum módulo operacional do Facilities e nenhum módulo futuro (PCP,
        // produção, estoque, financeiro) pode entrar pela navegação do núcleo.
        foreach (['operacional', 'implantacao', 'pcp', 'estoque', 'producao', 'financeiro', 'analytics', 'work-sites'] as $forbidden) {
            $this->assertNotContains($forbidden, $slugs, "Módulo fora do escopo do núcleo: {$forbidden}");
            $this->assertStringNotContainsString("'{$forbidden}'", $coreSeeder, "Módulo fora do escopo do núcleo: {$forbidden}");
        }
    }

    public function test_core_seeders_exist_and_keep_dependency_order(): void
    {
        $databaseSeeder = $this->source('database/seeders/DatabaseSeeder.php');
        preg_match_all('/([A-Za-z_][A-Za-z0-9_]*)::class/', $databaseSeeder, $matches);
        $seeders = $matches[1];

        $coreOrder = [
            'PlanSeeder',
            'CompanySeeder',
            'ModuleSeeder',
            'ModuleFunctionalitySeeder',
            'GroupSeeder',
            'UserSeeder',
            'UserCompanyAccessSeeder',
            'GroupModulePermissionSeeder',
            'GroupTemplateSeeder',
        ];

        $previousPosition = -1;
        foreach ($coreOrder as $seeder) {
            $position = array_search($seeder, $seeders, true);
            $this->assertNotFalse($position, "Core seeder must remain in DatabaseSeeder: {$seeder}");
            $this->assertGreaterThan($previousPosition, $position, "Unexpected dependency order for {$seeder}");
            $this->assertFileExists(
                $this->backendPath('database/seeders/' . $seeder . '.php'),
                "Registered seeder class must exist: {$seeder}"
            );
            $previousPosition = $position;
        }

        $companySeeder = $this->source('database/seeders/CompanySeeder.php');
        $groupSeeder = $this->source('database/seeders/GroupSeeder.php');
        $accessSeeder = $this->source('database/seeders/UserCompanyAccessSeeder.php');

        $this->assertStringContainsString("['id' => 1]", $companySeeder);
        $this->assertStringContainsString("'name' => 'Admin'", $groupSeeder);
        $this->assertStringContainsString("'user_id' => 1", $accessSeeder);
        $this->assertStringContainsString("'company_id' => 1", $accessSeeder);
        $this->assertStringContainsString("'is_default' => 1", $accessSeeder);
    }
}
