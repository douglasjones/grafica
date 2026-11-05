<?php

/**
 * Probe de concorrência — achado C04 de `GRAF-COM-B1-F3-CF-02C`, corrigido em
 * `F3-CF-02D`.
 *
 * O que este roteiro prova, com **duas conexões reais** ao MySQL de testes
 * (`gpros_grafica_tests`), e não com uma transação só:
 *
 *   1. o `SELECT ... FOR UPDATE` na forma que `ItemConfigurationService::
 *      findForUpdate()` emite (`company_id = ? AND id = ?`) **serializa** dois
 *      escritores: a segunda conexão fica em espera até o `COMMIT` da primeira;
 *   2. a espera termina no `COMMIT` da primeira — a trava é liberada;
 *   3. o **controle negativo**: com a leitura **sem** `FOR UPDATE` (o
 *      comportamento anterior, via `find()`), a segunda conexão pega o registro
 *      na hora. Ou seja, quem bloqueia é o `FOR UPDATE`, não o roteiro.
 *
 * Por que a prova não roda dentro do PHPUnit: o harness de `DatabaseTransactions`
 * executa o teste inteiro em **uma** transação, e uma segunda conexão não enxerga
 * linha não confirmada (`REPEATABLE READ`) — qualquer "concorrência" ali seria
 * apenas sequencial e não valeria como prova.
 *
 * Por que a prova usa uma tabela-sonda em vez de `quote_item_configurations`: a
 * tabela real exige três FKs (`companies`, `catalog_items`,
 * `technical_sheet_versions`) e o banco de testes fica vazio entre execuções —
 * semear essa cadeia significaria escrever dados de negócio no banco de testes. A
 * sonda é criada com `CREATE TABLE cf02d_probe LIKE quote_item_configurations`:
 * **mesmo DDL de colunas, chave primária e índices secundários** (o `LIKE` não
 * copia as FKs, e é exatamente isso que permite uma linha sintética), e é
 * **removida** ao final. O que se prova aqui é a semântica de trava de registro do
 * InnoDB para as duas formas de consulta; que o serviço emita a forma bloqueante,
 * na ordem correta e escopada por empresa, é o que o cenário 23 de
 * `backend/tests/Feature/ItemConfigurationServiceTest.php` verifica no query log.
 *
 * Uso (dentro do container de testes, com as variáveis `DB_*` do runner):
 *
 *   php f3cf02d-concorrencia.php
 *
 * Saída: linhas `PASS`/`FAIL` + bloco JSON final. Código de saída 1 se algo falhar.
 */

declare(strict_types=1);

const PROBE_TABLE = 'cf02d_probe';
const PROBE_ID = 8400001;
const PROBE_COMPANY_ID = 8400002;
const LOCK_WAIT_TIMEOUT = 2;

/**
 * @return array<string, string>
 */
function dbConfig(): array
{
    foreach (['DB_HOST', 'DB_PORT', 'DB_DATABASE', 'DB_USERNAME', 'DB_PASSWORD'] as $name) {
        if (getenv($name) === false) {
            fwrite(STDERR, "Variável de ambiente ausente: {$name}\n");

            exit(1);
        }
    }

    return [
        'host' => (string) getenv('DB_HOST'),
        'port' => (string) getenv('DB_PORT'),
        'database' => (string) getenv('DB_DATABASE'),
        'username' => (string) getenv('DB_USERNAME'),
        'password' => (string) getenv('DB_PASSWORD'),
    ];
}

/**
 * @param  array<string, string>  $config
 */
function connect(array $config): PDO
{
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $config['host'],
        $config['port'],
        $config['database']
    );

    $pdo = new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 10,
    ]);

    $pdo->exec('SET SESSION innodb_lock_wait_timeout = ' . LOCK_WAIT_TIMEOUT);

    return $pdo;
}

/**
 * A consulta na forma que o serviço emite: `company_id = ? AND id = ?`, com ou
 * sem `FOR UPDATE`.
 */
function lockSelect(PDO $pdo, bool $forUpdate): PDOStatement
{
    $sql = 'SELECT id, status FROM ' . PROBE_TABLE . ' WHERE company_id = ? AND id = ?';

    if ($forUpdate) {
        $sql .= ' FOR UPDATE';
    }

    $statement = $pdo->prepare($sql);

    $statement->execute([PROBE_COMPANY_ID, PROBE_ID]);

    return $statement;
}

/**
 * @var array<int, array<string, mixed>> $checks
 */
$checks = [];

/**
 * @param  array<string, mixed>  $extra
 */
function check(string $id, string $description, bool $ok, mixed $observed, string $expected, array $extra = []): void
{
    global $checks;

    $checks[] = array_merge([
        'id' => $id,
        'description' => $description,
        'ok' => $ok,
        'expected' => $expected,
        'observed' => $observed,
    ], $extra);

    printf(
        "%s %-4s %s\n      esperado: %s\n      observado: %s\n",
        $ok ? 'PASS' : 'FAIL',
        $id,
        $description,
        $expected,
        is_string($observed) ? $observed : json_encode($observed, JSON_UNESCAPED_UNICODE)
    );
}

/**
 * Executa a operação e devolve [resultado, erro, duração em ms].
 *
 * @return array{0: mixed, 1: Throwable|null, 2: float}
 */
function timed(callable $operation): array
{
    $start = microtime(true);
    $error = null;
    $result = null;

    try {
        $result = $operation();
    } catch (Throwable $throwable) {
        $error = $throwable;
    }

    return [$result, $error, round((microtime(true) - $start) * 1000, 1)];
}

/**
 * @return array<string, mixed>
 */
function mysqlError(Throwable $throwable): array
{
    $info = $throwable instanceof PDOException ? ($throwable->errorInfo ?? []) : [];

    return [
        'class' => $throwable::class,
        'message' => $throwable->getMessage(),
        'mysql_code' => $info[1] ?? null,
        'sql_state' => $info[0] ?? null,
    ];
}

$config = dbConfig();

$setup = connect($config);

$server = $setup->query('SELECT VERSION() AS version, @@transaction_isolation AS iso')->fetch(PDO::FETCH_ASSOC);

$before = [
    'configurations' => (int) $setup->query('SELECT COUNT(*) FROM quote_item_configurations')->fetchColumn(),
    'audit' => (int) $setup->query('SELECT COUNT(*) FROM audit_log')->fetchColumn(),
];

// ---------------------------------------------------------------- preparação
$setup->exec('DROP TABLE IF EXISTS ' . PROBE_TABLE);
$setup->exec('CREATE TABLE ' . PROBE_TABLE . ' LIKE quote_item_configurations');
$setup->exec(sprintf(
    'INSERT INTO %s (id, company_id, catalog_item_id, technical_sheet_version_id, status, linked_to_quote_item, created_at, updated_at)'
    . " VALUES (%d, %d, 1, 1, 'draft', 0, NOW(), NOW())",
    PROBE_TABLE,
    PROBE_ID,
    PROBE_COMPANY_ID
));

$columns = (int) $setup->query(
    "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = '" . PROBE_TABLE . "'"
)->fetchColumn();

$realColumns = (int) $setup->query(
    "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'quote_item_configurations'"
)->fetchColumn();

check(
    'C0',
    'sonda criada com o mesmo DDL de colunas da tabela real',
    $columns === $realColumns && $columns > 0,
    ['sonda' => $columns, 'real' => $realColumns],
    'mesmo número de colunas'
);

$writer = connect($config);
$competitor = connect($config);

// ------------------------------------------- C1/C2/C3: a trava bloqueia o outro
$writer->beginTransaction();
$locked = lockSelect($writer, true)->fetch(PDO::FETCH_ASSOC);

check(
    'C1',
    'primeira conexão adquire a trava e lê o registro',
    $locked !== false && (int) $locked['id'] === PROBE_ID,
    $locked,
    'registro ' . PROBE_ID . ' travado e visível para a conexão A'
);

$competitor->beginTransaction();

[$blocked, $blockedError, $blockedMs] = timed(fn () => lockSelect($competitor, true)->fetch(PDO::FETCH_ASSOC));

$blockedErrorInfo = $blockedError === null ? null : mysqlError($blockedError);

check(
    'C2',
    'conexão concorrente NÃO consegue travar o mesmo registro enquanto A não confirma',
    $blockedErrorInfo !== null && (int) $blockedErrorInfo['mysql_code'] === 1205,
    ['duracao_ms' => $blockedMs, 'limite_s' => LOCK_WAIT_TIMEOUT, 'erro' => $blockedErrorInfo],
    'erro 1205 (lock wait timeout) após ~' . LOCK_WAIT_TIMEOUT . 's — serialização real'
);

check(
    'C3',
    'a falha da concorrente foi espera de verdade (não erro imediato)',
    $blockedMs >= (LOCK_WAIT_TIMEOUT * 1000) * 0.9,
    ['duracao_ms' => $blockedMs],
    '≥ ' . (int) ((LOCK_WAIT_TIMEOUT * 1000) * 0.9) . ' ms de espera'
);

$competitor->rollBack();

// -------------------------------------------- C4: o COMMIT libera a trava
$writer->commit();

[$afterCommit, $afterError, $afterMs] = timed(function () use ($competitor): array|false {
    $competitor->beginTransaction();
    $row = lockSelect($competitor, true)->fetch(PDO::FETCH_ASSOC);
    $competitor->commit();

    return $row;
});

check(
    'C4',
    'após o COMMIT de A, B adquire a trava sem espera',
    $afterError === null && is_array($afterCommit) && (int) $afterCommit['id'] === PROBE_ID && $afterMs < 500,
    [
        'duracao_ms' => $afterMs,
        'registro' => $afterCommit,
        'erro' => $afterError === null ? null : mysqlError($afterError),
    ],
    'registro travado por B em < 500 ms, sem erro'
);

// ----------------------------- C5/C6: controle negativo — sem FOR UPDATE
$writer->beginTransaction();
$plain = lockSelect($writer, false)->fetch(PDO::FETCH_ASSOC);

check(
    'C5',
    'leitura SEM `FOR UPDATE` (comportamento anterior, via `find()`) não adquire trava',
    $plain !== false,
    ['registro' => $plain],
    'registro legível pela conexão A'
);

$competitor->beginTransaction();

[$unblocked, $unblockedError, $unblockedMs] = timed(fn () => lockSelect($competitor, true)->fetch(PDO::FETCH_ASSOC));

check(
    'C6',
    'com A em leitura simples, B trava o registro na hora — quem serializa é o `FOR UPDATE`',
    $unblockedError === null && is_array($unblocked) && $unblockedMs < 500,
    [
        'duracao_ms' => $unblockedMs,
        'registro' => $unblocked,
        'erro' => $unblockedError === null ? null : mysqlError($unblockedError),
    ],
    'sem erro 1205 e < 500 ms'
);

$competitor->rollBack();
$writer->rollBack();

// ------------------------------------------------------------- limpeza e prova
$setup->exec('DROP TABLE IF EXISTS ' . PROBE_TABLE);

$leftovers = (int) $setup->query(
    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name LIKE 'cf02d%'"
)->fetchColumn();

$after = [
    'configurations' => (int) $setup->query('SELECT COUNT(*) FROM quote_item_configurations')->fetchColumn(),
    'audit' => (int) $setup->query('SELECT COUNT(*) FROM audit_log')->fetchColumn(),
];

check(
    'C7',
    'sonda removida e dados de negócio intactos',
    $leftovers === 0 && $after === $before,
    ['tabelas_cf02d' => $leftovers, 'antes' => $before, 'depois' => $after],
    'nenhuma tabela cf02d_* e contadores idênticos'
);

$failures = count(array_filter($checks, static fn (array $check): bool => $check['ok'] === false));

$summary = [
    'spec' => 'GRAF-COM-B1-F3-CF-02D',
    'finding' => 'C04 — leitura sem trava em update/archive',
    'banco' => $config['database'],
    'servidor' => $server,
    'verificacoes' => count($checks),
    'falhas' => $failures,
    'checks' => $checks,
    'gerado_em' => date('c'),
];

echo "\n", json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n";

exit($failures === 0 ? 0 : 1);
