<?php

/**
 * SPEC GRAF-COM-B1-F7-H2-P10-VAL-01 — inventário e integridade do schema
 * descartável, lidos por conexão própria (PDO puro).
 *
 * Regras de segurança deste script:
 *  - conecta **somente** no schema recebido por `DB_DATABASE` e **aborta** se ele
 *    for um dos bancos compartilhados/persistentes do ambiente
 *    (`gpros_grafica_tests`, `gpros_grafica_f7h2`, `gpros`, `gpros_sanit*`);
 *  - executa **apenas** `SELECT`/`SHOW` (nenhum DDL/DML): o script não escreve
 *    nada, nem sequer nas tabelas do schema descartável;
 *  - não sobe o Laravel: sem framework, sem `Log::`, sem efeito colateral.
 *
 * Uso (dentro do container efêmero):
 *   php p10-inventory.php full
 */

declare(strict_types=1);

const FORBIDDEN = ['gpros_grafica_tests', 'gpros_grafica_f7h2', 'gpros', 'gpros_sanit', 'mysql', 'information_schema'];

$mode = $argv[1] ?? 'full';

$host = (string) getenv('DB_HOST');
$port = (string) (getenv('DB_PORT') ?: '3306');
$database = (string) getenv('DB_DATABASE');
$username = (string) getenv('DB_USERNAME');
$password = (string) getenv('DB_PASSWORD');

if ($database === '' || $username === '') {
    fwrite(STDERR, "ABORTADO: DB_DATABASE/DB_USERNAME ausentes no ambiente.\n");
    exit(2);
}

foreach (FORBIDDEN as $forbidden) {
    if ($database === $forbidden || str_starts_with($database, $forbidden . '_san')) {
        fwrite(STDERR, "ABORTADO: schema compartilhado/persistente proibido: {$database}\n");
        exit(3);
    }
}

if ($host === '' || $host === 'localhost' || $host === '127.0.0.1') {
    fwrite(STDERR, "ABORTADO: host inesperado para o schema descartável: {$host}\n");
    exit(4);
}

try {
    $pdo = new PDO(
        "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4",
        $username,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (Throwable $e) {
    fwrite(STDERR, 'ABORTADO: falha de conexão: ' . $e->getMessage() . "\n");
    exit(5);
}

// ---------------------------------------------------------------- utilitários
function q(PDO $pdo, string $sql, array $params = []): array
{
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    return $stmt->fetchAll();
}

function scalar(PDO $pdo, string $sql, array $params = []): mixed
{
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    return $stmt->fetchColumn();
}

/**
 * Primeira coluna de cada linha, por posição.
 *
 * No MySQL 8 o `information_schema` devolve os rótulos em MAIÚSCULAS
 * (`TABLE_NAME`, `COLUMN_NAME`), independentes de como foram escritos no
 * `SELECT` — por isso `array_column(..., 'table_name')` devolvia vazio e o
 * inventário ficava cego. Aqui a leitura é por posição, imune à caixa.
 *
 * @return array<int,mixed>
 */
function col1(PDO $pdo, string $sql): array
{
    $stmt = $pdo->prepare($sql);
    $stmt->execute();

    return $stmt->fetchAll(PDO::FETCH_COLUMN, 0);
}

/** @return array<int,string> */
function tables(PDO $pdo, string $database): array
{
    // `information_schema` no MySQL 8: rótulos em maiúsculas e nenhum suporte
    // confiável a parâmetro de *prepared statement* nativo. Literal citado +
    // leitura por posição (`col1`).
    $db = $pdo->quote($database);

    return array_map('strval', col1(
        $pdo,
        "SELECT table_name FROM information_schema.tables WHERE table_schema = {$db} ORDER BY table_name"
    ));
}

/** @return array<int,string> */
function cols(PDO $pdo, string $database, string $table): array
{
    $db = $pdo->quote($database);
    $tb = $pdo->quote($table);

    return array_map('strval', col1(
        $pdo,
        "SELECT column_name FROM information_schema.columns WHERE table_schema = {$db} AND table_name = {$tb} ORDER BY ordinal_position"
    ));
}

function tableExists(PDO $pdo, string $database, string $table): bool
{
    $db = $pdo->quote($database);
    $tb = $pdo->quote($table);

    return (int) scalar(
        $pdo,
        "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = {$db} AND table_name = {$tb}"
    ) === 1;
}

/** Executa e devolve o inteiro; qualquer erro vira texto (não derruba o inventário). */
function safeInt(PDO $pdo, string $sql): int|string
{
    try {
        return (int) scalar($pdo, $sql);
    } catch (Throwable $e) {
        return 'ERRO: ' . $e->getMessage();
    }
}

/** Executa e devolve a contagem de linhas; erro vira texto. */
function safeCount(PDO $pdo, string $sql): int|string
{
    try {
        return count(q($pdo, $sql));
    } catch (Throwable $e) {
        return 'ERRO: ' . $e->getMessage();
    }
}

function countOf(PDO $pdo, string $database, string $table): ?int
{
    return tableExists($pdo, $database, $table)
        ? (int) scalar($pdo, "SELECT COUNT(*) FROM `{$table}`")
        : null;
}

function out(string $line = ''): void
{
    echo $line, "\n";
}

function kv(string $key, mixed $value): void
{
    out($key . '=' . (is_bool($value) ? ($value ? 'true' : 'false') : (string) $value));
}

// Estrutura mínima esperada; ausência de qualquer uma destas tabelas é falha
// estrutural e será reportada como tal (não interrompe o inventário).
$required = [
    'migrations', 'modules', 'companies', 'groups', 'users',
    'group_module_permissions', 'group_template_permissions', 'group_templates',
    'plans',
];

$allTables = tables($pdo, $database);

out('# ============================================================');
out('# P10 — inventário do schema descartável (somente SELECT)');
out('# ============================================================');
kv('schema.database', $database);
kv('schema.host', $host);
kv('schema.tables_total', count($allTables));
foreach ($required as $table) {
    kv('schema.table.' . $table, tableExists($pdo, $database, $table) ? 'presente' : 'AUSENTE');
}

// ------------------------------------------------------------- migrations
out('');
out('[migrations]');
$migrationsTotal = countOf($pdo, $database, 'migrations');
kv('migrations.total', $migrationsTotal ?? 0);
$dupMigrations = q($pdo, 'SELECT migration, COUNT(*) AS c FROM migrations GROUP BY migration HAVING c > 1');
kv('migrations.duplicadas', count($dupMigrations));
kv('migrations.batches', (int) scalar($pdo, 'SELECT COUNT(DISTINCT batch) FROM migrations'));
foreach (q($pdo, 'SELECT batch, COUNT(*) AS c FROM migrations GROUP BY batch ORDER BY batch') as $row) {
    out('migrations.batch.' . $row['batch'] . '=' . $row['c']);
}
foreach (q($pdo, "SELECT migration FROM migrations WHERE migration LIKE '%provision_commercial%' ORDER BY migration") as $row) {
    out('migrations.commercial=' . $row['migration']);
}
foreach (q($pdo, "SELECT migration FROM migrations WHERE migration LIKE '%pricing_polic%' ORDER BY migration") as $row) {
    out('migrations.pricing=' . $row['migration']);
}

// ----------------------------------------------------------------- modules
out('');
out('[modules]');
$moduleCols = cols($pdo, $database, 'modules');
kv('modules.columns', implode(',', $moduleCols));
$hasParent = in_array('parent_id', $moduleCols, true);
$hasLevel = in_array('level', $moduleCols, true);
$hasActive = in_array('is_active', $moduleCols, true);
$hasRoute = in_array('route', $moduleCols, true);
$hasOrder = in_array('order', $moduleCols, true);
$hasPermissionable = in_array('is_permissionable', $moduleCols, true);

$select = ['id', 'name', 'slug'];
foreach (['parent_id', 'level', 'order', 'route', 'icon', 'is_permissionable', 'is_active'] as $optional) {
    if (in_array($optional, $moduleCols, true)) {
        $select[] = $optional;
    }
}
$modules = q($pdo, 'SELECT `' . implode('`,`', $select) . '` FROM modules ORDER BY id');

kv('modules.total', count($modules));
kv('modules.ativos', $hasActive ? (int) scalar($pdo, 'SELECT COUNT(*) FROM modules WHERE is_active = 1') : 'n/d');
kv('modules.inativos', $hasActive ? (int) scalar($pdo, 'SELECT COUNT(*) FROM modules WHERE is_active = 0') : 'n/d');
kv('modules.permissionaveis', $hasPermissionable ? (int) scalar($pdo, 'SELECT COUNT(*) FROM modules WHERE is_permissionable = 1') : 'n/d');

$byId = [];
foreach ($modules as $module) {
    $byId[(int) $module['id']] = $module;
}

out('');
out('[modules.inventario] id | slug | parent_slug | level | order | route | is_permissionable | is_active');
foreach ($modules as $module) {
    $parentSlug = '-';
    if ($hasParent && $module['parent_id'] !== null) {
        $parentSlug = $byId[(int) $module['parent_id']]['slug'] ?? 'AUSENTE';
    }
    out(sprintf(
        'module %d | %s | %s | %s | %s | %s | %s | %s',
        $module['id'],
        $module['slug'],
        $parentSlug,
        $module['level'] ?? '-',
        $module['order'] ?? '-',
        $module['route'] === null ? 'NULL' : (string) $module['route'],
        $module['is_permissionable'] ?? '-',
        $module['is_active'] ?? '-'
    ));
}

// --------------------------------------------------------------- commercial
out('');
out('[commercial]');
$commercial = q($pdo, "SELECT * FROM modules WHERE slug LIKE 'commercial%' ORDER BY id");
kv('commercial.rows', count($commercial));
foreach ($commercial as $row) {
    out(sprintf(
        'commercial row | id=%s | slug=%s | parent_id=%s | level=%s | order=%s | route=%s | is_permissionable=%s | is_active=%s | name=%s',
        $row['id'],
        $row['slug'],
        $row['parent_id'] === null ? 'NULL' : (string) $row['parent_id'],
        $row['level'] ?? '-',
        $row['order'] ?? '-',
        $row['route'] === null ? 'NULL' : (string) $row['route'],
        $row['is_permissionable'] ?? '-',
        $row['is_active'] ?? '-',
        $row['name']
    ));
}

$rootId = scalar($pdo, "SELECT id FROM modules WHERE slug = 'commercial'");
kv('commercial.root_id', $rootId === false || $rootId === null ? 'AUSENTE' : (string) $rootId);

$expectedScopes = ['commercial.configurations', 'commercial.cost_rules', 'commercial.pricing_policies'];
foreach ($expectedScopes as $slug) {
    $row = q($pdo, 'SELECT * FROM modules WHERE slug = ?', [$slug]);
    if ($row === []) {
        kv('commercial.scope.' . $slug, 'AUSENTE');
        continue;
    }
    $row = $row[0];
    kv(
        'commercial.scope.' . $slug,
        sprintf(
            'id=%s parent=%s level=%s order=%s route=%s active=%s permissionable=%s',
            $row['id'],
            $row['parent_id'] === null ? 'NULL' : (string) $row['parent_id'],
            $row['level'] ?? '-',
            $row['order'] ?? '-',
            $row['route'] === null ? 'NULL' : (string) $row['route'],
            $row['is_active'] ?? '-',
            $row['is_permissionable'] ?? '-'
        )
    );
}

// Testemunhas de provisionamento: se aparecerem, houve `gpros:provision-core`.
$witnesses = q($pdo, "SELECT slug FROM modules WHERE slug IN ('dashboard','adm','cpanel') ORDER BY slug");
kv('commercial.testemunhas_provisionamento', $witnesses === [] ? 'ausentes' : implode(',', array_column($witnesses, 'slug')));

// -------------------------------------------------------------- permissions
out('');
out('[permissions]');
$gmpTotal = countOf($pdo, $database, 'group_module_permissions');
$gtpTotal = countOf($pdo, $database, 'group_template_permissions');
kv('permissions.group_module_permissions', $gmpTotal ?? 0);
kv('permissions.group_module_permissions_trashed', $gmpTotal === null ? 0 : (int) scalar($pdo, 'SELECT COUNT(*) FROM group_module_permissions WHERE deleted_at IS NOT NULL'));
kv('permissions.group_template_permissions', $gtpTotal ?? 0);
kv('permissions.group_templates', countOf($pdo, $database, 'group_templates') ?? 0);
kv('permissions.groups', countOf($pdo, $database, 'groups') ?? 0);
kv('permissions.companies', countOf($pdo, $database, 'companies') ?? 0);
kv('permissions.users', countOf($pdo, $database, 'users') ?? 0);
// --------------------------------------------------------------- integridade
out('');
out('[integrity]');

// FK declaradas no schema (prova de que o DDL saiu completo). Os metadados do
// `information_schema` recebem literal citado — ver comentário em `tables()`.
$dbq = $pdo->quote($database);
kv(
    'integrity.fks_declaradas',
    safeInt($pdo, "SELECT COUNT(*) FROM information_schema.referential_constraints WHERE constraint_schema = {$dbq}")
);
kv(
    'integrity.unique_declarados',
    safeInt($pdo, "SELECT COUNT(*) FROM information_schema.table_constraints WHERE constraint_schema = {$dbq} AND constraint_type = 'UNIQUE'")
);

// Órfãos de hierarquia em `modules`.
kv(
    'integrity.modules_parent_orfao',
    safeInt($pdo, 'SELECT COUNT(*) FROM modules m LEFT JOIN modules p ON p.id = m.parent_id WHERE m.parent_id IS NOT NULL AND p.id IS NULL')
);
kv(
    'integrity.modules_nivel_inconsistente',
    safeInt($pdo, 'SELECT COUNT(*) FROM modules m JOIN modules p ON p.id = m.parent_id WHERE m.level <> p.level + 1')
);
// Invariante real deste produto: raiz é `productive` (level 1) ou `commercial`
// (level 2, criada pela migration de escopos). Qualquer outro valor é anomalia.
kv(
    'integrity.modules_raiz_nivel_invalido',
    safeInt($pdo, 'SELECT COUNT(*) FROM modules WHERE parent_id IS NULL AND level NOT IN (1, 2)')
);
kv(
    'integrity.modules_slug_duplicado',
    safeCount($pdo, 'SELECT slug FROM modules GROUP BY slug HAVING COUNT(*) > 1')
);

// Órfãos de concessão (empresa/grupo/módulo). `groups` é palavra reservada no
// MySQL 8 (window functions) e precisa de crase.
kv(
    'integrity.gmp_grupo_orfao',
    safeInt($pdo, 'SELECT COUNT(*) FROM group_module_permissions g LEFT JOIN `groups` g2 ON g2.id = g.group_id WHERE g2.id IS NULL')
);
kv(
    'integrity.gmp_modulo_orfao',
    safeInt($pdo, 'SELECT COUNT(*) FROM group_module_permissions g LEFT JOIN modules m ON m.id = g.module_id WHERE m.id IS NULL')
);
kv(
    'integrity.gmp_empresa_orfao',
    safeInt($pdo, 'SELECT COUNT(*) FROM group_module_permissions g LEFT JOIN `companies` c ON c.id = g.company_id WHERE c.id IS NULL')
);
kv(
    'integrity.gmp_empresa_divergente',
    safeInt($pdo, 'SELECT COUNT(*) FROM group_module_permissions g JOIN `groups` g2 ON g2.id = g.group_id WHERE g.company_id <> g2.company_id')
);
kv(
    'integrity.gmp_duplicado',
    safeCount($pdo, 'SELECT group_id, module_id FROM group_module_permissions GROUP BY group_id, module_id HAVING COUNT(*) > 1')
);

// Órfãos de template.
kv(
    'integrity.gtp_modulo_orfao',
    safeInt($pdo, 'SELECT COUNT(*) FROM group_template_permissions t LEFT JOIN modules m ON m.id = t.module_id WHERE m.id IS NULL')
);
kv(
    'integrity.gtp_template_orfao',
    safeInt($pdo, 'SELECT COUNT(*) FROM group_template_permissions t LEFT JOIN group_templates gt ON gt.id = t.group_template_id WHERE gt.id IS NULL')
);
kv(
    'integrity.gtp_duplicado',
    safeCount($pdo, 'SELECT group_template_id, module_id FROM group_template_permissions GROUP BY group_template_id, module_id HAVING COUNT(*) > 1')
);


// ------------------------------------------------------------- fingerprint
// Impressão digital ESTÁVEL (sem timestamps nem auto-incrementos voláteis):
// é o que prova idempotência entre duas execuções de `migrate`.
$parts = [];
$parts[] = 'migrations:' . implode(',', array_column(
    q($pdo, 'SELECT migration FROM migrations ORDER BY migration'),
    'migration'
));
$parts[] = 'modules:' . implode(',', array_map(
    static fn (array $row): string => implode('|', [
        $row['id'], $row['slug'],
        $row['parent_id'] === null ? 'NULL' : $row['parent_id'],
        $row['level'] ?? '-', $row['order'] ?? '-',
        $row['route'] === null ? 'NULL' : $row['route'],
        $row['is_permissionable'] ?? '-', $row['is_active'] ?? '-',
    ]),
    q($pdo, 'SELECT id, slug, parent_id, level, `order`, route, is_permissionable, is_active FROM modules ORDER BY id')
));
$parts[] = 'gmp:' . implode(',', array_map(
    static fn (array $row): string => implode('|', [
        $row['id'], $row['company_id'], $row['group_id'], $row['module_id'],
        $row['can_view'], $row['can_create'], $row['can_update'], $row['can_delete'],
    ]),
    q($pdo, 'SELECT id, company_id, group_id, module_id, can_view, can_create, can_update, can_delete FROM group_module_permissions ORDER BY id')
));
$parts[] = 'gtp:' . implode(',', array_map(
    static fn (array $row): string => implode('|', [
        $row['id'], $row['group_template_id'], $row['module_id'],
        $row['can_view'], $row['can_create'], $row['can_update'], $row['can_delete'],
    ]),
    q($pdo, 'SELECT id, group_template_id, module_id, can_view, can_create, can_update, can_delete FROM group_template_permissions ORDER BY id')
));
foreach (['companies', 'users', 'groups', 'group_templates', 'plans'] as $table) {
    $parts[] = $table . ':' . (countOf($pdo, $database, $table) ?? 0);
}

out('');
out('[fingerprint]');
kv('fingerprint.sha256', hash('sha256', implode("\n", $parts)));
kv('fingerprint.componentes', count($parts));

out('');
out('# fim do inventário');

