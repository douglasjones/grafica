<?php

/**
 * Worker de concorrência real — SPEC GRAF-FT-MODELO-F2-CONC-01 (`T-F2-19`).
 *
 * Executado como **processo separado** por
 * `Tests\Feature\ProductionModelsConcurrencyTest`: é o único jeito de cada
 * requisição ter a **sua própria conexão MySQL**. Dentro do processo do PHPUnit
 * tudo compartilharia o mesmo PDO e `DB::transaction()` enfileiraria as chamadas
 * — ou seja, a "concorrência" seria apenas sequencial e não provaria nada.
 *
 * Protocolo (arquivos, nunca stdout):
 *   argv[1] — JSON de configuração `{ label, url, token, ready_file, out_file }`.
 *   `ready_file` — gravado **antes** de `$kernel->handle()`: o processo está de
 *                  pé, mas a conexão ainda não foi usada pela requisição.
 *   `out_file`   — resultado: status HTTP, corpo (truncado), `CONNECTION_ID()`,
 *                  isolamento da conexão e marcas de tempo.
 *
 * O erro **não** é escondido: exceção fatal vira `out_file` com `fatal`, e o
 * processo sai com código 1 para o teste denunciar o motivo.
 */

declare(strict_types=1);

$configPath = $argv[1] ?? '';

if ($configPath === '' || !is_file($configPath)) {
    fwrite(STDERR, "worker: configuracao ausente ({$configPath})\n");
    exit(2);
}

/** @var array<string, mixed>|null $config */
$config = json_decode((string) file_get_contents($configPath), true);

if (!is_array($config)) {
    fwrite(STDERR, "worker: configuracao invalida\n");
    exit(2);
}

$label = (string) ($config['label'] ?? 'worker');
$url = (string) ($config['url'] ?? '');
$token = (string) ($config['token'] ?? '');
$readyPath = (string) ($config['ready_file'] ?? '');
$outPath = (string) ($config['out_file'] ?? '');

if ($url === '' || $token === '' || $readyPath === '' || $outPath === '') {
    fwrite(STDERR, "worker: configuracao incompleta\n");
    exit(2);
}

/**
 * Escrita atômica (tmp + rename): o teste só lê o arquivo pronto, nunca um
 * JSON pela metade — a leitura do `ready_file` dispara a próxima etapa.
 *
 * @param  array<string, mixed>  $payload
 */
$writeJson = static function (string $path, array $payload): void {
    $tmp = $path . '.tmp';
    file_put_contents($tmp, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR));
    rename($tmp, $path);
};

$startedAt = microtime(true);
$result = [
    'label' => $label,
    'pid' => getmypid(),
    'url' => $url,
    'started_at' => $startedAt,
    'booted_at' => null,
    'finished_at' => null,
    'elapsed_ms' => null,
    'status' => null,
    'body' => null,
    'message' => null,
    'connection_id' => null,
    'isolation' => null,
    'fatal' => null,
];

try {
    // Autoloader primeiro: `bootstrap/app.php` referencia classes do framework.
    require dirname(__DIR__, 2) . '/vendor/autoload.php';

    $app = require dirname(__DIR__, 2) . '/bootstrap/app.php';

    /** @var \Illuminate\Contracts\Http\Kernel $kernel */
    $kernel = $app->make(\Illuminate\Contracts\Http\Kernel::class);

    $request = \Illuminate\Http\Request::create($url, 'POST', [], [], [], [
        'HTTP_ACCEPT' => 'application/json',
        'CONTENT_TYPE' => 'application/json',
        'HTTP_AUTHORIZATION' => 'Bearer ' . $token,
        'REMOTE_ADDR' => '127.0.0.1',
        'HTTP_USER_AGENT' => 'gpros-conc-worker/' . $label,
    ]);

    // Prontidão declarada ANTES de entrar no kernel: a partir daqui a transação
    // da requisição começa e o teste pode contar com uma conexão já aberta.
    $result['booted_at'] = microtime(true);
    $writeJson($readyPath, ['label' => $label, 'pid' => $result['pid'], 'booted_at' => $result['booted_at']]);

    $response = $kernel->handle($request);

    $result['finished_at'] = microtime(true);
    $result['status'] = $response->getStatusCode();
    $body = (string) $response->getContent();
    $result['body'] = mb_substr($body, 0, 4000);
    $decoded = json_decode($body, true);
    if (is_array($decoded) && isset($decoded['message']) && is_string($decoded['message'])) {
        $result['message'] = $decoded['message'];
    }

    $kernel->terminate($request, $response);

    // Conexão efetivamente usada pela requisição (o mesmo PDO do default).
    $probe = \Illuminate\Support\Facades\DB::selectOne(
        'SELECT CONNECTION_ID() AS id, @@transaction_isolation AS isolation'
    );
    $result['connection_id'] = (int) $probe->id;
    $result['isolation'] = (string) $probe->isolation;
} catch (\Throwable $throwable) {
    $result['fatal'] = [
        'class' => $throwable::class,
        'message' => $throwable->getMessage(),
        'file' => $throwable->getFile() . ':' . $throwable->getLine(),
    ];
    $result['finished_at'] ??= microtime(true);
}

$result['elapsed_ms'] = round(((float) $result['finished_at'] - $startedAt) * 1000, 3);

$writeJson($outPath, $result);

exit($result['fatal'] === null ? 0 : 1);
