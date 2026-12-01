<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — boot compartilhado dos scripts de validação.
 *
 * Roda DENTRO de um container efêmero sobre uma cópia do `backend/`, anexado
 * somente à rede interna do ambiente de testes. Os scripts abortam se o alvo do
 * banco não for exatamente `gpros_grafica_tests`: nenhuma escrita pode sair
 * desse banco descartável.
 */

declare(strict_types=1);

$root = '/var/www/html';

require $root . '/vendor/autoload.php';

/** @var \Illuminate\Foundation\Application $app */
$app = require $root . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$connection = (string) config('database.default');
$database = (string) config("database.connections.{$connection}.database");
$host = (string) config("database.connections.{$connection}.host");

fwrite(STDERR, sprintf("[boot] connection=%s host=%s database=%s\n", $connection, $host, $database));

if ($database !== 'gpros_grafica_tests') {
    fwrite(STDERR, sprintf("ABORT: banco inesperado (%s). Esperado gpros_grafica_tests.\n", $database));
    exit(9);
}

if ($host !== 'gpros_grafica_tests_mysql') {
    fwrite(STDERR, sprintf("ABORT: host inesperado (%s). Esperado gpros_grafica_tests_mysql.\n", $host));
    exit(9);
}

$migrations = (int) \Illuminate\Support\Facades\DB::table('migrations')->count();

if ($migrations < 100) {
    fwrite(STDERR, sprintf("ABORT: migrations aplicadas = %d (esperado >= 100).\n", $migrations));
    exit(9);
}

fwrite(STDERR, sprintf("[boot] migrations=%d — alvo confirmado\n", $migrations));
