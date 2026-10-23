<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * SPEC GRAF-COR-R1 — neutralização do seeder raiz do GPROS Gráfica (risco R1 da GRAF-AUD-01).
 *
 * Prova, em banco descartável e isolado, que:
 *  1. `DatabaseSeeder` não invoca nenhum seeder legado (nem do núcleo);
 *  2. `DatabaseSeeder::run()` não executa nenhuma query/escrita;
 *  3. `php artisan db:seed` (fluxo padrão) conclui com sucesso sem alterar
 *     `modules`, `group_module_permissions` e `user_company_access`;
 *  4. `php artisan migrate --seed` mantém o mesmo comportamento;
 *  5. o provisionamento oficial (`gpros:provision-core`) segue funcional e
 *     independente do `DatabaseSeeder`.
 *
 * Todo o estado criado/alterado pela suíte é revertido pelo `DatabaseTransactions`.
 */
class DatabaseSeederNeutralizationTest extends TestCase
{
    use DatabaseTransactions;

    /** Tabelas críticas exigidas pelo §3 da SPEC GRAF-COR-R1. */
    private const CRITICAL_TABLES = ['modules', 'group_module_permissions', 'user_company_access'];

    /**
     * SPEC GRAF-SAN-EXEC-01 §2 — seeders de domínio de negócio / herança do
     * projeto-base removidos do produto: não existem mais em disco e nunca podem
     * ser acionados pelo fluxo padrão.
     */
    private const REMOVED_SEEDERS = [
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

    /** Seeders reaproveitados pelo provisionamento oficial do núcleo. */
    private const CORE_SEEDERS = [
        'PlanSeeder',
        'GroupTemplateSeeder',
        'CoreModuleSeeder',
        'CoreAvailableServicesSeeder',
        'CoreProvisionSeeder',
    ];

    /** @var array<int, string> */
    private array $temporaryFiles = [];

    protected function setUp(): void
    {
        parent::setUp();

        // Guarda de isolamento (§3/§8 da SPEC): nunca executar `db:seed`/`migrate --seed`
        // no banco persistente do Compose. Somente ambientes descartáveis/isolados.
        $connection = (string) config('database.default');
        $database = (string) config("database.connections.{$connection}.database");

        if (in_array($database, ['gpros', 'laravel'], true)) {
            $this->markTestSkipped(sprintf(
                'Ambiente não isolado (%s/%s): o fluxo de seeding não deve ser exercitado aqui.',
                $connection,
                $database
            ));
        }
    }

    protected function tearDown(): void
    {
        foreach ($this->temporaryFiles as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }

        parent::tearDown();
    }

    public function test_root_seeder_declares_no_seeder_invocation(): void
    {
        $source = (string) file_get_contents(base_path('database/seeders/DatabaseSeeder.php'));

        preg_match_all('/([A-Za-z_][A-Za-z0-9_]*)::class/', $source, $matches);
        $this->assertSame(
            [],
            $matches[1],
            'DatabaseSeeder não pode referenciar nenhuma classe de seeder (SPEC GRAF-COR-R1 §2.1).'
        );
        $this->assertStringNotContainsString('$this->call(', $source);
        $this->assertStringNotContainsString('Seeder::class', $source);

        foreach (self::REMOVED_SEEDERS as $removedSeeder) {
            $this->assertStringNotContainsString($removedSeeder . '::class', $source);
            $this->assertFileDoesNotExist(
                base_path('database/seeders/' . $removedSeeder . '.php'),
                "Seeder de domínio de negócio removido do produto (GRAF-SAN-EXEC-01 §2): {$removedSeeder}"
            );
        }

        foreach (self::CORE_SEEDERS as $coreSeeder) {
            $this->assertStringNotContainsString($coreSeeder . '::class', $source);
            $this->assertFileExists(
                base_path('database/seeders/' . $coreSeeder . '.php'),
                "Seeder do núcleo preservado em disco: {$coreSeeder}"
            );
        }
    }

    public function test_root_seeder_run_executes_no_query(): void
    {
        $queries = [];

        DB::listen(function ($query) use (&$queries): void {
            $queries[] = $query->sql;
        });

        $seeder = new DatabaseSeeder();
        $seeder->setContainer($this->app);
        $seeder->run();

        $this->assertSame([], $queries, 'DatabaseSeeder::run() não pode executar nenhuma query.');
    }

    public function test_default_seed_command_succeeds_without_touching_critical_tables(): void
    {
        $before = $this->criticalSnapshots();

        $exitCode = Artisan::call('db:seed', ['--no-ansi' => true]);
        $output = Artisan::output();

        $this->assertSame(0, $exitCode, "db:seed deve terminar com sucesso. Saída: {$output}");
        $this->assertSame(
            $before,
            $this->criticalSnapshots(),
            'db:seed não pode alterar modules, group_module_permissions nem user_company_access.'
        );

        foreach (array_merge(self::REMOVED_SEEDERS, self::CORE_SEEDERS) as $knownSeeder) {
            $this->assertStringNotContainsString($knownSeeder, $output, "db:seed invocou o seeder {$knownSeeder}.");
        }
    }

    public function test_migrate_with_seed_succeeds_without_touching_critical_tables(): void
    {
        $before = $this->criticalSnapshots();

        $exitCode = Artisan::call('migrate', ['--seed' => true, '--force' => true, '--no-ansi' => true]);
        $output = Artisan::output();

        $this->assertSame(0, $exitCode, "migrate --seed deve terminar com sucesso. Saída: {$output}");
        $this->assertSame(
            $before,
            $this->criticalSnapshots(),
            'migrate --seed não pode alterar modules, group_module_permissions nem user_company_access.'
        );
    }

    public function test_official_provisioning_command_remains_functional_and_independent(): void
    {
        // Independência: o seeder raiz apenas documenta o fluxo oficial; não o aciona.
        $rootSource = (string) file_get_contents(base_path('database/seeders/DatabaseSeeder.php'));

        $this->assertStringNotContainsString('CoreProvisionSeeder::class', $rootSource);
        $this->assertStringContainsString(
            'gpros:provision-core',
            $rootSource,
            'O seeder raiz deve documentar o comando oficial de provisionamento.'
        );

        // Funcionalidade: `gpros:provision-core` continua registrado e operante.
        $this->assertArrayHasKey('gpros:provision-core', Artisan::all());

        $credentialsFile = $this->temporaryFile('gpros-cor-r1-credentials-');
        $adminEmail = 'qa-graf-cor-r1@gpros-grafica.test';
        $companyCnpj = '19131243000197';

        $exitCode = Artisan::call('gpros:provision-core', [
            '--admin-email' => $adminEmail,
            '--company-cnpj' => $companyCnpj,
            '--credentials-file' => $credentialsFile,
            '--no-ansi' => true,
        ]);

        $this->assertSame(0, $exitCode, 'gpros:provision-core deve permanecer funcional. ' . Artisan::output());
        $this->assertTrue(
            User::query()->where('email', $adminEmail)->exists(),
            'O provisionamento oficial deve continuar criando o administrador de teste.'
        );
        $this->assertFileExists($credentialsFile, 'O provisionamento deve continuar gravando as credenciais fora do repositório.');
        $this->assertStringNotContainsString(
            rtrim(base_path(), DIRECTORY_SEPARATOR),
            $credentialsFile,
            'As credenciais de teste nunca devem ficar dentro do repositório.'
        );
    }

    /**
     * Fotografia determinística das tabelas críticas (contagem + hash do conteúdo).
     *
     * @return array<string, string>
     */
    private function criticalSnapshots(): array
    {
        $snapshots = [];

        foreach (self::CRITICAL_TABLES as $table) {
            $rows = DB::table($table)->orderBy('id')->get()
                ->map(static fn ($row): array => (array) $row)
                ->all();

            $snapshots[$table] = count($rows) . ':' . md5((string) json_encode($rows));
        }

        return $snapshots;
    }

    private function temporaryFile(string $prefix): string
    {
        $file = tempnam(sys_get_temp_dir(), $prefix);

        $this->assertNotFalse($file, 'Não foi possível criar arquivo temporário fora do repositório.');

        $this->temporaryFiles[] = $file;

        return $file;
    }
}

