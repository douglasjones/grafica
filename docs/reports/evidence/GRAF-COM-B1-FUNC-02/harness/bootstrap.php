<?php

/**
 * SPEC GRAF-COM-B1-FUNC-02 — boot compartilhado dos scripts de validação.
 *
 * Roda DENTRO de um container efêmero (`gpros_func02_app`) sobre a cópia do
 * `backend/` em `/var/www/html`, anexado somente à rede interna do ambiente de
 * testes. Aborta se o alvo do banco deixar de ser `gpros_grafica_tests`: nenhuma
 * leitura ou escrita pode sair do banco descartável.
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
$driver = (string) config("database.connections.{$connection}.driver");
$environment = (string) config('app.env');

fwrite(STDERR, sprintf(
    "[boot] env=%s connection=%s(%s) host=%s database=%s\n",
    $environment,
    $connection,
    $driver,
    $host,
    $database
));

if ($database !== 'gpros_grafica_tests') {
    fwrite(STDERR, sprintf("ABORT: banco inesperado (%s). Esperado gpros_grafica_tests.\n", $database));
    exit(9);
}

if ($host !== 'gpros_grafica_tests_mysql') {
    fwrite(STDERR, sprintf("ABORT: host inesperado (%s). Esperado gpros_grafica_tests_mysql.\n", $host));
    exit(9);
}

if ($environment !== 'testing') {
    fwrite(STDERR, sprintf("ABORT: APP_ENV inesperado (%s). Esperado testing.\n", $environment));
    exit(9);
}

$migrations = (int) \Illuminate\Support\Facades\DB::table('migrations')->count();

if ($migrations < 100) {
    fwrite(STDERR, sprintf("ABORT: migrations aplicadas = %d (esperado >= 100).\n", $migrations));
    exit(9);
}

fwrite(STDERR, sprintf("[boot] migrations=%d — alvo confirmado\n", $migrations));

/**
 * Conexão PDO **independente** do Eloquent, para as consultas de conferência.
 *
 * A validação precisa comparar o JSON da API com o banco sem passar pelo
 * caminho que está sendo validado (`forCompany`, presenter, paginator). Uma
 * conexão própria com SQL literal garante que a conferência não herda o erro
 * do código sob teste.
 *
 * @return array{0: \PDO, 1: string}
 */
function func02_pdo(): array
{
    static $pdo = null;

    $config = config('database.connections.' . config('database.default'));
    $database = (string) $config['database'];

    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            (string) $config['host'],
            (int) $config['port'],
            $database
        );

        $pdo = new \PDO($dsn, (string) $config['username'], (string) $config['password'], [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
            \PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }

    return [$pdo, $database];
}

/**
 * @param  array<int|string, mixed>  $bindings
 * @return list<array<string, mixed>>
 */
function func02_sql(string $sql, array $bindings = []): array
{
    [$pdo, $database] = func02_pdo();

    if ($database !== 'gpros_grafica_tests') {
        fwrite(STDERR, "ABORT: PDO aponta para banco inesperado.\n");
        exit(9);
    }

    $statement = $pdo->prepare($sql);
    $statement->execute($bindings);

    return $statement->fetchAll();
}
