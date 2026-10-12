<?php

namespace Tests\Unit;

use App\Support\Migrations\CoreMigrationPaths;
use RuntimeException;
use Tests\TestCase;

/**
 * SPEC M3.2 §1 — política de caminho de migrations do GPROS Gráfica.
 *
 * Garante que o caminho operacional é `database/migrations-core`, que as 87
 * migrations históricas seguem preservadas em `database/migrations` e que o
 * caminho legado é recusado explicitamente (inclusive via `--path`).
 */
class CoreMigrationPathsTest extends TestCase
{
    public function test_default_path_is_the_operational_core_path(): void
    {
        $this->assertSame([CoreMigrationPaths::core()], CoreMigrationPaths::resolve(null, false));
        $this->assertSame([CoreMigrationPaths::core()], CoreMigrationPaths::resolve('', false));
        $this->assertSame([CoreMigrationPaths::core()], CoreMigrationPaths::resolve([], false));
    }

    public function test_operational_and_legacy_directories_are_preserved(): void
    {
        $this->assertSame('database/migrations-core', CoreMigrationPaths::CORE_RELATIVE);
        $this->assertSame('database/migrations', CoreMigrationPaths::LEGACY_RELATIVE);

        $this->assertSame(database_path('migrations-core'), CoreMigrationPaths::core());
        $this->assertSame(database_path('migrations'), CoreMigrationPaths::legacy());

        $this->assertDirectoryExists(CoreMigrationPaths::core());
        $this->assertDirectoryExists(CoreMigrationPaths::legacy());
    }

    public function test_legacy_migrations_are_untouched_and_not_used_operationally(): void
    {
        $legacy = glob(CoreMigrationPaths::legacy() . '/*_*.php') ?: [];
        $core = glob(CoreMigrationPaths::core() . '/*_*.php') ?: [];

        $this->assertCount(87, $legacy, 'As 87 migrations históricas devem permanecer preservadas.');
        $this->assertGreaterThanOrEqual(57, count($core));

        // Nenhuma migration histórica é usada como caminho operacional.
        $this->assertNotContains(CoreMigrationPaths::legacy(), CoreMigrationPaths::resolve(null, false));
        $this->assertContains(CoreMigrationPaths::core(), CoreMigrationPaths::resolve(null, false));
    }

    public function test_explicit_core_path_is_accepted(): void
    {
        $this->assertSame(
            [CoreMigrationPaths::core()],
            CoreMigrationPaths::resolve('database/migrations-core', false)
        );

        $this->assertSame(
            [CoreMigrationPaths::core()],
            CoreMigrationPaths::resolve(CoreMigrationPaths::core(), true)
        );
    }

    public function test_relative_legacy_path_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(CoreMigrationPaths::LEGACY_REFUSED_MESSAGE);

        CoreMigrationPaths::resolve('database/migrations', false);
    }

    public function test_absolute_legacy_path_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(CoreMigrationPaths::LEGACY_REFUSED_MESSAGE);

        CoreMigrationPaths::resolve([CoreMigrationPaths::legacy()], true);
    }

    public function test_legacy_path_registered_in_the_migrator_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage(CoreMigrationPaths::LEGACY_REFUSED_MESSAGE);

        CoreMigrationPaths::resolve(null, false, [base_path('database/migrations')]);
    }

    public function test_registered_core_path_is_kept_without_duplication(): void
    {
        $paths = CoreMigrationPaths::resolve(null, false, [base_path('database/migrations-core')]);

        $this->assertSame([CoreMigrationPaths::core()], $paths);
    }

    public function test_is_legacy_helper_identifies_the_legacy_directory(): void
    {
        $this->assertTrue(CoreMigrationPaths::isLegacy(base_path('database/migrations')));
        $this->assertFalse(CoreMigrationPaths::isLegacy(base_path('database/migrations-core')));
    }
}
