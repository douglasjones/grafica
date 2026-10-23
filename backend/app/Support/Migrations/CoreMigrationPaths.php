<?php

namespace App\Support\Migrations;

use RuntimeException;

/**
 * Política de caminho de migrations do GPROS Gráfica (SPEC M3.2 §1 / decisão D-M3.1-4).
 *
 * O produto possui dois diretórios de migrations:
 *  - `database/migrations-core/` — caminho OPERACIONAL (61 migrations: 57 do núcleo
 *    SaaS herdadas da M3.1 + 4 criadas pelo próprio produto, já sem os domínios de
 *    negócio após o saneamento da SPEC GRAF-SAN-EXEC-01);
 *  - `database/migrations/`      — 87 migrations históricas, preservadas
 *    integralmente, que incluem migrations exclusivas do Facilities e NÃO devem
 *    ser executadas por este produto.
 *
 * Esta classe concentra a resolução do caminho padrão e recusa explicitamente o
 * caminho legado, para que `php artisan migrate` (e demais comandos de migration)
 * jamais executem migrations exclusivas do Facilities.
 */
final class CoreMigrationPaths
{
    /** Caminho operacional (relativo à raiz do backend). */
    public const CORE_RELATIVE = 'database/migrations-core';

    /** Caminho legado preservado (relativo à raiz do backend). */
    public const LEGACY_RELATIVE = 'database/migrations';

    /** Mensagem única de recusa do caminho legado. */
    public const LEGACY_REFUSED_MESSAGE = 'O caminho "database/migrations" contém as 87 migrations históricas '
        . '(inclui Facilities) e está desativado neste produto. Use o caminho operacional padrão '
        . '"database/migrations-core" — o equivalente a `php artisan migrate` sem `--path`. '
        . 'Detalhes em docs/m3_2_nucleo_saas_operacional.md.';

    /** Caminho operacional absoluto. */
    public static function core(): string
    {
        return self::clean(base_path(self::CORE_RELATIVE));
    }

    /** Caminho legado absoluto. */
    public static function legacy(): string
    {
        return self::clean(base_path(self::LEGACY_RELATIVE));
    }

    /** Indica se o caminho informado aponta para o diretório legado. */
    public static function isLegacy(string $path): bool
    {
        return self::clean(self::canonical($path)) === self::legacy();
    }

    /**
     * Resolve os caminhos efetivamente usados pelos comandos de migration.
     *
     * Sem `--path`: usa `database/migrations-core` (mais os caminhos registrados
     * programaticamente no Migrator, sempre com guarda do legado).
     * Com `--path`: respeita o caminho pedido, exceto o legado, que é recusado.
     *
     * @param  array<int, string>|string|null  $requested  valor de `--path`
     * @param  array<int, string>  $registered  caminhos de `$migrator->paths()`
     * @return array<int, string>
     */
    public static function resolve(array|string|null $requested, bool $usingRealPath, array $registered = []): array
    {
        $requested = self::values($requested);

        if ($requested === []) {
            $registered = array_map(
                fn (string $path) => self::guard(self::canonical($path)),
                self::values($registered)
            );

            return array_values(array_unique(array_merge([self::core()], $registered)));
        }

        return array_map(
            fn (string $path) => self::guard(
                self::canonical($usingRealPath ? $path : base_path($path))
            ),
            $requested
        );
    }

    /**
     * @param  array<int, string>|string|null  $paths
     * @return array<int, string>
     */
    private static function values(array|string|null $paths): array
    {
        $paths = is_array($paths) ? $paths : ($paths === null ? [] : [$paths]);

        $paths = array_map(fn ($path) => trim((string) $path), $paths);

        return array_values(array_filter($paths, fn (string $path) => $path !== ''));
    }

    /** Recusa o caminho legado com mensagem única. */
    private static function guard(string $path): string
    {
        if (self::clean($path) === self::legacy()) {
            throw new RuntimeException(self::LEGACY_REFUSED_MESSAGE);
        }

        return $path;
    }

    /** Normaliza para caminho absoluto real quando o diretório já existe. */
    private static function canonical(string $path): string
    {
        $resolved = realpath($path);

        return $resolved !== false ? $resolved : $path;
    }

    /** Remove separador final para comparação estável de caminhos. */
    private static function clean(string $path): string
    {
        return rtrim($path, DIRECTORY_SEPARATOR);
    }
}
