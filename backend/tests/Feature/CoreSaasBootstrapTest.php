<?php

namespace Tests\Feature;

use App\Console\Commands\Migrations\CoreMakeMigrationCommand;
use App\Console\Commands\Migrations\CoreMigrateCommand;
use App\Console\Commands\Migrations\CoreResetCommand;
use App\Console\Commands\Migrations\CoreRollbackCommand;
use App\Console\Commands\Migrations\CoreStatusCommand;
use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Permissions\Models\Module;
use App\Support\Migrations\CoreMigrationPaths;
use Illuminate\Console\Application as ArtisanApplication;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use ReflectionMethod;
use RuntimeException;
use Tests\TestCase;

/**
 * SPEC M3.2 §4 — inicialização e validação funcional do núcleo SaaS.
 *
 * Cobre, com o banco limpo da M3.1: fluxo padrão de migrations, provisionamento
 * mínimo idempotente, autenticação, identificação da empresa autorizada,
 * carregamento de permissões/módulos, negação sem autenticação, negação de
 * empresa não autorizada, logout e integridade dos registros.
 *
 * Todos os dados criados aqui são revertidos pelo `DatabaseTransactions`, de modo
 * que o banco provisionado permanece íntegro após a suíte.
 */
class CoreSaasBootstrapTest extends TestCase
{
    use DatabaseTransactions;

    /** E-mail do administrador de teste desta suíte (não é o do provisionamento real). */
    private const ADMIN_EMAIL = 'qa-core-m32@gpros-grafica.test';

    /** CNPJ de teste com dígitos verificadores válidos. */
    private const COMPANY_CNPJ = '19131243000197';

    /** @var array<int, string> */
    private array $temporaryFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->temporaryFiles as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }

        parent::tearDown();
    }

    public function test_migrations_run_only_over_the_operational_core_path(): void
    {
        $application = $this->artisanApplication();

        $this->assertInstanceOf(CoreMigrateCommand::class, $application->get('migrate'));
        $this->assertInstanceOf(CoreStatusCommand::class, $application->get('migrate:status'));
        $this->assertInstanceOf(CoreResetCommand::class, $application->get('migrate:reset'));
        $this->assertInstanceOf(CoreRollbackCommand::class, $application->get('migrate:rollback'));
        $this->assertInstanceOf(CoreMakeMigrationCommand::class, $application->get('make:migration'));

        Artisan::call('migrate:status', ['--no-ansi' => true]);
        $status = Artisan::output();

        $this->assertStringContainsString('create_core_infrastructure_tables', $status);

        // Nenhum arquivo do caminho legado aparece: as migrations excluídas do
        // núcleo (Facilities/legado) existem apenas em database/migrations.
        foreach (['create_work_sites_table', 'create_employees_table', 'create_implantation_tasks_table'] as $legacyOnly) {
            $this->assertStringNotContainsString($legacyOnly, $status);
        }

        Artisan::call('migrate', ['--pretend' => true, '--no-ansi' => true]);
        $this->assertStringContainsString('Nothing to migrate', Artisan::output());
    }

    public function test_legacy_migration_path_is_refused_by_the_migrate_command(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(CoreMigrationPaths::LEGACY_REFUSED_MESSAGE);

        Artisan::call('migrate', ['--path' => 'database/migrations', '--pretend' => true]);
    }

    public function test_provisioning_is_limited_to_development_environments(): void
    {
        $previousEnvironment = (string) $this->app['env'];
        $credentialsFile = $this->newCredentialsFile();

        try {
            $this->app->detectEnvironment(fn () => 'production');

            $exitCode = Artisan::call('gpros:provision-core', [
                '--admin-email' => self::ADMIN_EMAIL,
                '--company-cnpj' => self::COMPANY_CNPJ,
                '--credentials-file' => $credentialsFile,
            ]);
        } finally {
            $this->app->detectEnvironment(fn () => $previousEnvironment);
        }

        $this->assertSame(1, $exitCode);
        $this->assertFalse(User::query()->where('email', self::ADMIN_EMAIL)->exists());
        $this->assertFalse(is_file($credentialsFile));
    }

    public function test_provisioning_generates_secure_credentials_outside_the_repository(): void
    {
        [$exitCode, $file] = $this->provision();

        $this->assertSame(0, $exitCode);
        $credentials = $this->credentials($file);

        $this->assertIsArray($credentials);
        $password = (string) ($credentials['password'] ?? '');

        $this->assertNotSame('', $password);
        $this->assertGreaterThanOrEqual(20, strlen($password));

        foreach (['123456', 'admin', '12345678', 'password', 'Password#123'] as $legacyPassword) {
            $this->assertNotSame($legacyPassword, $password);
        }

        clearstatcache(true, $file);
        $this->assertSame('0600', substr(sprintf('%o', fileperms($file)), -4));

        $repositoryRoot = dirname(rtrim(base_path(), DIRECTORY_SEPARATOR));
        $this->assertStringStartsNotWith($repositoryRoot, $file);

        $user = User::query()->where('email', self::ADMIN_EMAIL)->firstOrFail();
        $this->assertTrue(Hash::check($password, $user->password));
        $this->assertSame(self::COMPANY_CNPJ, (string) $user->company->cnpj);
        $this->assertFalse((bool) $user->must_change_password);
    }

    public function test_provisioning_is_idempotent(): void
    {
        $file = $this->newCredentialsFile();
        $this->provision($file);

        $password = (string) ($this->credentials($file)['password'] ?? '');
        $before = $this->coreSnapshot();
        $hashBefore = md5_file($file);

        [$exitCode] = $this->provision($file);

        $this->assertSame(0, $exitCode);
        $this->assertSame($before, $this->coreSnapshot());
        $this->assertSame($hashBefore, md5_file($file));

        // Sem `--reset-password` a senha anterior permanece válida.
        $this->loginToken($password);

        // Com `--reset-password` a senha muda e o arquivo de credenciais é reescrito.
        [$resetExitCode] = $this->provision($file, true);
        $this->assertSame(0, $resetExitCode);

        $newPassword = (string) ($this->credentials($file)['password'] ?? '');
        $this->assertNotSame($password, $newPassword);
        $this->assertSame($before, $this->coreSnapshot());
        $this->loginToken($newPassword);
    }

    public function test_login_identifies_company_and_loads_permissions_and_modules(): void
    {
        [$exitCode, $file] = $this->provision();
        $this->assertSame(0, $exitCode);

        $password = (string) ($this->credentials($file)['password'] ?? '');

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => self::ADMIN_EMAIL,
            'password' => $password,
        ]);

        $login->assertOk()
            ->assertJsonPath('data.user.email', self::ADMIN_EMAIL)
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonPath('data.needsPasswordChange', false);

        $token = (string) $login->json('data.token');
        $companyId = (int) $login->json('data.company.id');

        $this->assertGreaterThan(0, $companyId);

        $accessToken = PersonalAccessToken::findToken($token);
        $this->assertNotNull($accessToken);
        $this->assertSame($companyId, (int) $accessToken->company_id);

        // Empresa autorizada identificada a partir do token.
        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.company.id', $companyId)
            ->assertJsonPath('data.user.company_id', $companyId)
            ->assertJsonPath('data.company.cnpj', self::COMPANY_CNPJ);

        // Módulos e permissões do grupo administrativo.
        $menu = $this->withToken($token)->getJson('/api/v1/me/modules')->assertOk();
        $slugs = $this->moduleSlugs((array) $menu->json('data'));

        // SPEC GRAF-SAN-EXEC-01 §2 — a navegação do tenant passa a ser
        // exclusivamente a estrutural do núcleo SaaS (dashboard + ADM SaaS).
        $this->assertContains('dashboard', $slugs);
        $this->assertContains('users', $slugs);
        $this->assertContains('settings', $slugs);
        $this->assertNotContains('manage-companies', $slugs, 'O Cpainel é exclusivo do papel superadmin.');
        $this->assertNotContains('global-settings', $slugs, 'O Cpainel é exclusivo do papel superadmin.');

        // O ADM SaaS mantém apenas os dois filhos estruturais, na ordem de cadastro.
        $menuTree = (array) $menu->json('data');

        $this->assertSame(['users', 'settings'], $this->menuChildSlugs($menuTree, 'adm'));

        // Nenhum domínio de negócio herdado permanece provisionado, na árvore de
        // menu ou nas rotas de navegação.
        $routes = $this->menuRoutes($menuTree);

        foreach ([
            'clients',
            'comercial',
            'demands',
            'contracts',
            'propostas',
            'servicos',
            'operacional',
            'implantacao',
            'pcp',
            'estoque',
            'producao',
            'financeiro',
            'analytics',
        ] as $removed) {
            $this->assertNotContains($removed, $slugs, "Domínio removido não pode existir como módulo: {$removed}");
            $this->assertNull($this->menuNode($menuTree, $removed), "Domínio removido não pode existir no menu: {$removed}");
            $this->assertNull(
                Module::query()->where('slug', 'like', $removed . '%')->first(),
                "Nenhum módulo {$removed}* pode permanecer provisionado (GRAF-SAN-EXEC-01)."
            );
        }

        $this->assertEmpty(
            array_filter($routes, static fn (string $route): bool => str_starts_with($route, '/comercial')),
            'Nenhuma rota de navegação do Comercial pode permanecer: ' . implode(', ', $routes)
        );
        $this->assertEmpty(
            array_filter($routes, static fn (string $route): bool => str_starts_with($route, '/financeiro')),
            'Nenhuma rota de navegação do Financeiro pode permanecer: ' . implode(', ', $routes)
        );

        // A permissão carregada é efetivamente aplicada pelo middleware module.permission.
        $this->withToken($token)->getJson('/api/v1/users')->assertOk();
    }

    public function test_requests_without_authentication_are_denied(): void
    {
        $this->provision();

        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->getJson('/api/v1/me/modules')->assertUnauthorized();
        $this->getJson('/api/v1/diagnostic')->assertUnauthorized();
        $this->getJson('/api/v1/users')->assertUnauthorized();
    }

    public function test_access_to_unauthorized_company_is_denied(): void
    {
        [, $file] = $this->provision();
        $password = (string) ($this->credentials($file)['password'] ?? '');
        $token = $this->loginToken($password);

        // Empresa inexistente.
        $this->withToken($token)
            ->postJson('/api/v1/auth/switch-company', ['company_id' => 999999])
            ->assertForbidden();

        // Empresa existente, porém sem vínculo do usuário.
        $otherCompany = Company::create([
            'name' => 'Empresa Não Autorizada',
            'cnpj' => $this->validCnpj('112223330002'),
            'plan_id' => (int) Plan::query()->value('id'),
            'status' => 'active',
            'settings' => [],
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/auth/switch-company', ['company_id' => $otherCompany->id])
            ->assertForbidden();

        // A empresa autorizada continua acessível e o token não foi descartado.
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
    }

    public function test_logout_ends_the_session_and_invalidates_the_token(): void
    {
        [, $file] = $this->provision();
        $password = (string) ($this->credentials($file)['password'] ?? '');
        $token = $this->loginToken($password);

        $tokenId = (int) PersonalAccessToken::findToken($token)->id;

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $tokenId]);

        // O guard `sanctum` é um RequestGuard memoizado no AuthManager e o
        // RequestGuard::user() cacheia o usuário resolvido; em teste, todas as
        // requisições compartilham a mesma instância de aplicação. Zerar os guards
        // equivale, portanto, ao novo ciclo de requisição (que é o comportamento
        // real, validado também por HTTP contra o servidor embutido).
        $this->app['auth']->forgetGuards();

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_records_remain_integral_after_the_flow(): void
    {
        [$exitCode, $file] = $this->provision();
        $this->assertSame(0, $exitCode);

        $password = (string) ($this->credentials($file)['password'] ?? '');
        $token = $this->loginToken($password);

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        $user = User::query()->where('email', self::ADMIN_EMAIL)->firstOrFail();
        $company = Company::query()->where('cnpj', self::COMPANY_CNPJ)->firstOrFail();
        $group = DB::table('groups')->where('company_id', $company->id)->where('name', 'Administrador')->first();

        $this->assertNotNull($group);
        $this->assertDatabaseHas('user_company_access', [
            'user_id' => $user->id,
            'company_id' => $company->id,
            'role' => 'admin',
            'is_active' => 1,
            'is_default' => 1,
        ]);

        // Nenhum token residual e nenhuma permissão órfã.
        $this->assertSame(0, DB::table('personal_access_tokens')
            ->where('tokenable_id', $user->id)
            ->where('tokenable_type', User::class)
            ->count());

        $this->assertSame(0, DB::table('group_module_permissions')
            ->leftJoin('modules', 'modules.id', '=', 'group_module_permissions.module_id')
            ->whereNull('modules.id')
            ->count());

        // O grupo administrativo recebe permissão em todos os módulos permissionáveis,
        // exceto os exclusivos do Cpainel.
        $granted = DB::table('group_module_permissions')
            ->join('modules', 'modules.id', '=', 'group_module_permissions.module_id')
            ->where('group_module_permissions.group_id', $group->id)
            ->pluck('modules.slug')
            ->all();

        $this->assertContains('dashboard', $granted);
        $this->assertContains('users.cadastro', $granted);
        $this->assertNotContains('clients', $granted, 'Domínios de negócio não podem ser concedidos ao grupo administrativo.');
        $this->assertNotContains('cpanel', $granted);
        $this->assertNotContains('manage-companies', $granted);

        // As tabelas exclusivas do Facilities continuam ausentes (fronteira da M3.1).
        $tables = array_map(
            fn ($row) => strtolower((string) array_values((array) $row)[0]),
            DB::select('SHOW TABLES')
        );

        foreach (['work_sites', 'employees', 'shift_info', 'scale_info', 'module_functionalities'] as $facilitiesTable) {
            $this->assertNotContains($facilitiesTable, $tables);
        }
    }

    /**
     * @return array{0: int, 1: string}
     */
    private function provision(?string $credentialsFile = null, bool $resetPassword = false): array
    {
        $file = $credentialsFile ?? $this->newCredentialsFile();

        $parameters = [
            '--admin-email' => self::ADMIN_EMAIL,
            '--company-cnpj' => self::COMPANY_CNPJ,
            '--company-name' => 'QA Núcleo SaaS (Teste)',
            '--credentials-file' => $file,
        ];

        if ($resetPassword) {
            $parameters['--reset-password'] = true;
        }

        return [Artisan::call('gpros:provision-core', $parameters), $file];
    }

    private function newCredentialsFile(): string
    {
        $file = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR)
            . DIRECTORY_SEPARATOR
            . 'gpros-m32-credentials-' . bin2hex(random_bytes(6)) . '.json';

        $this->temporaryFiles[] = $file;

        return $file;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function credentials(string $file): ?array
    {
        if (!is_file($file)) {
            return null;
        }

        $contents = json_decode((string) file_get_contents($file), true);

        return is_array($contents) ? $contents : null;
    }

    private function loginToken(string $password): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => self::ADMIN_EMAIL,
            'password' => $password,
        ])->assertOk()->json('data.token');
    }

    /**
     * Gera um CNPJ de teste com dígitos verificadores válidos a partir de uma
     * base de 12 dígitos (evita colidir com empresas já provisionadas).
     */
    private function validCnpj(string $base): string
    {
        $digits = array_map('intval', str_split($base));

        $weights = [
            [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
            [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
        ];

        foreach ($weights as $weightsForDigit) {
            $sum = 0;

            foreach ($digits as $index => $digit) {
                $sum += $digit * $weightsForDigit[$index];
            }

            $remainder = $sum % 11;
            $digits[] = $remainder < 2 ? 0 : 11 - $remainder;
        }

        return implode('', $digits);
    }

    private function artisanApplication(): ArtisanApplication
    {
        $kernel = $this->app->make(Kernel::class);
        $kernel->bootstrap();

        $method = new ReflectionMethod($kernel, 'getArtisan');
        $method->setAccessible(true);

        return $method->invoke($kernel);
    }

    /**
     * Localiza um nó da árvore de menu pelo `slug`.
     *
     * @param  array<int, array<string, mixed>>  $modules
     * @return array<string, mixed>|null
     */
    private function menuNode(array $modules, string $slug): ?array
    {
        foreach ($modules as $module) {
            if ((string) ($module['slug'] ?? '') === $slug) {
                return $module;
            }

            $child = $this->menuNode((array) ($module['children'] ?? []), $slug);

            if ($child !== null) {
                return $child;
            }
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $modules
     * @return array<int, string>
     */
    private function moduleSlugs(array $modules): array
    {
        $slugs = [];

        foreach ($modules as $module) {
            if (isset($module['slug'])) {
                $slugs[] = (string) $module['slug'];
            }

            foreach ($this->moduleSlugs((array) ($module['children'] ?? [])) as $slug) {
                $slugs[] = $slug;
            }
        }

        return $slugs;
    }

    /**
     * Rotas expostas pela árvore de menu (todas as profundidades).
     *
     * @param  array<int, array<string, mixed>>  $modules
     * @return array<int, string>
     */
    private function menuRoutes(array $modules): array
    {
        $routes = [];

        foreach ($modules as $module) {
            if (!empty($module['route'])) {
                $routes[] = (string) $module['route'];
            }

            foreach ($this->menuRoutes((array) ($module['children'] ?? [])) as $route) {
                $routes[] = $route;
            }
        }

        return $routes;
    }

    /**
     * Slugs dos filhos diretos de um nó da árvore de menu, na ordem recebida.
     *
     * @param  array<int, array<string, mixed>>  $modules
     * @return array<int, string>
     */
    private function menuChildSlugs(array $modules, string $parentSlug): array
    {
        $parent = $this->menuNode($modules, $parentSlug);

        if ($parent === null) {
            return [];
        }

        return array_map(
            static fn ($child) => (string) ($child['slug'] ?? ''),
            array_values((array) ($parent['children'] ?? []))
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function coreSnapshot(): array
    {
        $company = Company::withTrashed()->where('cnpj', self::COMPANY_CNPJ)->first();
        $user = User::query()->where('email', self::ADMIN_EMAIL)->first();

        return [
            'companies' => Company::withTrashed()->count(),
            'users' => User::query()->count(),
            'groups' => DB::table('groups')->count(),
            'accesses' => DB::table('user_company_access')->count(),
            'modules' => DB::table('modules')->count(),
            'permissions' => DB::table('group_module_permissions')->count(),
            'services' => DB::table('available_services')->count(),
            'company_services' => DB::table('company_module_settings')->count(),
            'templates' => DB::table('group_templates')->count(),
            'plans' => DB::table('plans')->count(),
            'company_id' => $company?->id,
            'user_id' => $user?->id,
        ];
    }
}
