<?php

/**
 * SPEC GRAF-COM-B1-F7 / portão **H2** — boot compartilhado dos scripts.
 *
 * Roda DENTRO de um container efêmero (`docker run --rm`), sobre a cópia do
 * `backend/` montada em `/var/www/html` e **apenas** na rede interna do ambiente
 * de testes (`gpros_grafica_tests_network`), com o env do runner
 * (`~/.config/gpros-grafica-tests/runner.env`).
 *
 * Três guardas abortam o processo antes de qualquer leitura/escrita de domínio:
 * banco alvo diferente de `gpros_grafica_f7h2`, host diferente de
 * `gpros_grafica_tests_mysql` e `APP_ENV` diferente de `testing`. O banco de
 * desenvolvimento (`gpros_grafica_dev_mysql` / schema do `dev`) é, por
 * construção, inalcançável daqui: outro container, outro volume, outra rede.
 *
 * ## Por que um schema próprio (`gpros_grafica_f7h2`) e não o da suíte
 *
 * O fixture E-01 é **dado real e persistente**: empresa, usuário, item, ficha
 * ativa, regra de custo, configuração, política e snapshots. As suítes oficiais
 * rodam no schema `gpros_grafica_tests` e várias de suas asserções são de
 * "**nada foi gravado**" por **contagem global** (`catalog_items`,
 * `quote_item_configurations`, `productive_operations`,
 * `quote_item_price_snapshots`, `quote_item_cost_snapshots`). Semear o schema
 * compartilhado quebra 15 dessas asserções sem nenhuma regressão de produto —
 * medido nesta fase. Daí o schema dedicado, no **mesmo** container/rede/volume
 * isolado: a suíte oficial continua com a linha de base limpa e o fixture de
 * homologação não é apagado nem recriado a cada rodada de teste.
 */

declare(strict_types=1);

const F7H2_DATABASE = 'gpros_grafica_f7h2';
const F7H2_HOST = 'gpros_grafica_tests_mysql';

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

if ($database !== F7H2_DATABASE) {
    fwrite(STDERR, sprintf(
        "ABORT: banco inesperado (%s). Esperado %s (schema dedicado do F7/H2).\n",
        $database,
        F7H2_DATABASE
    ));
    exit(9);
}

if ($host !== F7H2_HOST) {
    fwrite(STDERR, sprintf("ABORT: host inesperado (%s). Esperado %s.\n", $host, F7H2_HOST));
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
 * Conexão PDO **independente** do Eloquent.
 *
 * A conferência de H2 compara o que o pipeline gravou com o que foi lido por SQL
 * literal: sem passar pelo mesmo model/scope que está sob teste, o número lido
 * não herda o comportamento do código que se quer provar.
 *
 * @return array{0: \PDO, 1: string}
 */
function f7h2_pdo(): array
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
 * Consulta literal de leitura (somente `SELECT`).
 *
 * @param  array<int|string, mixed>  $bindings
 * @return array<int, array<string, mixed>>
 */
function f7h2_rows(string $sql, array $bindings = []): array
{
    if (preg_match('/^\s*select\b/i', $sql) !== 1) {
        throw new \RuntimeException('f7h2_rows aceita apenas SELECT: ' . $sql);
    }

    [$pdo] = f7h2_pdo();
    $statement = $pdo->prepare($sql);
    $statement->execute($bindings);

    return $statement->fetchAll();
}

/**
 * Contagens de estado das tabelas do pipeline (antes/depois).
 *
 * @return array<string, int>
 */
function f7h2_counts(): array
{
    $tables = [
        'companies',
        'users',
        'materials',
        'productive_resources',
        'productive_operations',
        'catalog_items',
        'technical_sheets',
        'technical_sheet_versions',
        'technical_sheet_stages',
        'technical_sheet_stage_materials',
        'technical_sheet_stage_resources',
        'item_cost_effect_rules',
        'quote_item_configurations',
        'quote_item_cost_snapshots',
        'quote_item_price_snapshots',
        'pricing_policies',
        'pricing_policy_versions',
        'pricing_policy_item_markups',
    ];

    $counts = [];

    foreach ($tables as $table) {
        $rows = f7h2_rows('SELECT COUNT(*) AS total FROM ' . $table);
        $counts[$table] = (int) $rows[0]['total'];
    }

    return $counts;
}

/**
 * Arredondamento **comercial** do contrato: meio para cima, afastando-se do zero.
 *
 * Reimplementado aqui de propósito (não chama o `BcMath` do produto): a
 * expectativa de H2 não pode herdar o arredondamento do código que ela valida.
 * A regra é a documentada (`half_up`, §4.12.2) — soma-se meia unidade na escala
 * e trunca-se, que é o mesmo que arredondar meio para cima no domínio positivo.
 */
function f7h2_round(string $value, int $scale): string
{
    $normalized = bcadd($value, '0', 16);

    if ($scale <= 0) {
        return bccomp($normalized, '0') < 0
            ? bcadd($normalized, '-0.5', 0)
            : bcadd($normalized, '0.5', 0);
    }

    $half = '0.' . str_repeat('0', $scale) . '5';

    return bccomp($normalized, '0') < 0
        ? bcsub($normalized, $half, $scale)
        : bcadd($normalized, $half, $scale);
}

/**
 * JSON canônico do contrato: chaves associativas ordenadas em todos os níveis,
 * listas preservadas na ordem e `json_encode` com barras/Unicode literais.
 *
 * @param  array<mixed>  $payload
 */
function f7h2_canonical(array $payload): string
{
    return (string) json_encode(f7h2_sort($payload), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

/**
 * @param  array<mixed>  $payload
 * @return array<mixed>
 */
function f7h2_sort(array $payload): array
{
    $isList = array_is_list($payload);

    foreach ($payload as $key => $value) {
        if (is_array($value)) {
            $payload[$key] = f7h2_sort($value);
        }
    }

    if (! $isList) {
        ksort($payload);
    }

    return $payload;
}

/**
 * `sha256` do JSON canônico — o mesmo algoritmo das colunas `char(64)`.
 *
 * @param  array<mixed>  $payload
 */
function f7h2_sha256(array $payload): string
{
    return hash('sha256', f7h2_canonical($payload));
}

/**
 * Diretório de saída das evidências (volume montado do host).
 */
function f7h2_out_dir(): string
{
    $dir = getenv('OUT_DIR') ?: '/opt/out';

    if (! is_dir($dir)) {
        mkdir($dir, 0775, true);
    }

    return $dir;
}

/**
 * Grava um JSON de evidência em `OUT_DIR` (volume montado do host).
 *
 * @param  array<string, mixed>  $payload
 */
function f7h2_write_json(string $filename, array $payload): string
{
    $dir = f7h2_out_dir();

    $path = $dir . '/' . $filename;
    $json = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

    file_put_contents($path, $json . "\n");

    return $path;
}

/**
 * Linha de log no stderr (stdout é reservado ao JSON de veredito).
 */
function f7h2_log(string $message): void
{
    fwrite(STDERR, '[h2] ' . $message . "\n");
}

/**
 * Identidade do ambiente em que o script está rodando — vai para a evidência,
 * para que o veredito carregue o lugar onde foi medido.
 *
 * @return array<string, string>
 */
function f7h2_environment(): array
{
    $connection = (string) config('database.default');

    return [
        'app_env' => (string) config('app.env'),
        'connection' => $connection,
        'driver' => (string) config("database.connections.{$connection}.driver"),
        'host' => (string) config("database.connections.{$connection}.host"),
        'database' => (string) config("database.connections.{$connection}.database"),
        'migrations' => (string) \Illuminate\Support\Facades\DB::table('migrations')->count(),
        'php' => PHP_VERSION,
        'laravel' => (string) app()->version(),
    ];
}

