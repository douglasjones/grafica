<?php

declare(strict_types=1);

/**
 * GRAF-COM-B1-F7-H2-D3-G2-VAL-01 — medição do catálogo de permissões.
 *
 * Script de EVIDÊNCIA (não é código de produto). Executa somente leitura no
 * banco isolado de medição e imprime JSON em stdout.
 *
 * Uso (dentro do runner efêmero, com `DB_*` no ambiente):
 *
 *   php g2val-measure.php after-migrate
 *   G2VAL_MIGRATE_SNAPSHOT=/var/www/g2val/out/catalog-after-migrate.json \
 *     php g2val-measure.php after-provision
 */

require '/var/www/html/vendor/autoload.php';

use Database\Seeders\CoreModuleSeeder;

$phase = $argv[1] ?? 'unknown';

$dsn = sprintf(
    'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
    getenv('DB_HOST') ?: '127.0.0.1',
    getenv('DB_PORT') ?: '3306',
    getenv('DB_DATABASE') ?: ''
);

$pdo = new PDO($dsn, (string) getenv('DB_USERNAME'), (string) getenv('DB_PASSWORD'), [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

function tableExists(PDO $pdo, string $table): bool
{
    $stmt = $pdo->prepare(
        'SELECT COUNT(*) FROM information_schema.tables
          WHERE table_schema = DATABASE() AND table_name = ?'
    );
    $stmt->execute([$table]);

    return (int) $stmt->fetchColumn() > 0;
}

/** @return array<int, string> */
function column(PDO $pdo, string $sql): array
{
    return array_map('strval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
}

$out = [
    'phase' => $phase,
    'database' => (string) getenv('DB_DATABASE'),
    'app_env' => (string) getenv('APP_ENV'),
    'measured_at_utc' => gmdate('c'),
];

$counts = [];
foreach (['modules', 'plans', 'available_services', 'group_templates', 'group_template_permissions', 'group_module_permissions', 'companies', 'users', 'groups', 'audit_log'] as $table) {
    // Aspas obrigatórias: `groups` é palavra reservada no MySQL 8.
    $counts[$table] = tableExists($pdo, $table)
        ? (int) $pdo->query('SELECT COUNT(*) FROM `' . $table . '`')->fetchColumn()
        : null;
}
$out['counts'] = $counts;

$moduleSlugs = tableExists($pdo, 'modules') ? column($pdo, 'SELECT slug FROM modules ORDER BY id') : [];
$out['modules_total'] = count($moduleSlugs);
$out['module_slugs'] = $moduleSlugs;
$out['modules_inactive'] = tableExists($pdo, 'modules')
    ? column($pdo, 'SELECT slug FROM modules WHERE is_active = 0 ORDER BY slug')
    : [];

$out['seeder_catalog'] = [
    'source' => 'Database\\Seeders\\CoreModuleSeeder::moduleSlugs()',
    'total' => count(CoreModuleSeeder::moduleSlugs()),
    'slugs' => CoreModuleSeeder::moduleSlugs(),
    'modules' => count(CoreModuleSeeder::catalogModules()),
    'functionalities' => array_sum(array_map('count', CoreModuleSeeder::catalogFunctionalities())),
    'permissionable_total' => count(CoreModuleSeeder::permissionableSlugs()),
    'permissionable_slugs' => CoreModuleSeeder::permissionableSlugs(),
];

if ($phase === 'after-provision') {
    $snapshotPath = (string) getenv('G2VAL_MIGRATE_SNAPSHOT');
    $migrateSlugs = [];
    if ($snapshotPath !== '' && is_file($snapshotPath)) {
        $snapshot = json_decode((string) file_get_contents($snapshotPath), true, 512, JSON_THROW_ON_ERROR);
        $migrateSlugs = array_values(array_map('strval', $snapshot['module_slugs'] ?? []));
    }

    $seederSlugs = CoreModuleSeeder::moduleSlugs();
    $intersection = array_values(array_intersect($migrateSlugs, $seederSlugs));
    $union = array_values(array_unique(array_merge($migrateSlugs, $seederSlugs)));

    $out['set_math'] = [
        'migrate_slugs' => array_values($migrateSlugs),
        'migrate_total' => count($migrateSlugs),
        'seeder_total' => count($seederSlugs),
        'intersection' => $intersection,
        'intersection_total' => count($intersection),
        'migrate_only' => array_values(array_diff($migrateSlugs, $seederSlugs)),
        'seeder_only' => array_values(array_diff($seederSlugs, $migrateSlugs)),
        'union' => $union,
        'union_total' => count($union),
    ];
}

// ---------------------------------------------------------------------------
// Integridade das permissões do template administrativo (camada 5).
// ---------------------------------------------------------------------------

$adminTemplate = tableExists($pdo, 'group_templates')
    ? $pdo->query("SELECT id, slug, is_active FROM group_templates WHERE slug = 'admin'")->fetch()
    : false;

// Mesma regra de contrato de `InstanceCatalogProvisioner::requiredTemplatePermissionSlugs()`.
$required = array_values(array_diff(
    CoreModuleSeeder::permissionableSlugs(),
    ['cpanel', 'manage-companies', 'global-settings']
));

$permissions = [];
$duplicates = [];

if ($adminTemplate !== false && tableExists($pdo, 'group_template_permissions')) {
    $stmt = $pdo->prepare(
        'SELECT m.slug, p.can_view, p.can_create, p.can_update, p.can_delete
           FROM group_template_permissions p
           JOIN modules m ON m.id = p.module_id
          WHERE p.group_template_id = ?
          ORDER BY m.slug'
    );
    $stmt->execute([(int) $adminTemplate['id']]);

    foreach ($stmt->fetchAll() as $row) {
        $permissions[(string) $row['slug']] = [
            'can_view' => (bool) $row['can_view'],
            'can_create' => (bool) $row['can_create'],
            'can_update' => (bool) $row['can_update'],
            'can_delete' => (bool) $row['can_delete'],
        ];
    }

    $dupeStmt = $pdo->prepare(
        'SELECT m.slug, COUNT(*) AS total
           FROM group_template_permissions p
           JOIN modules m ON m.id = p.module_id
          WHERE p.group_template_id = ?
          GROUP BY m.slug
         HAVING COUNT(*) > 1'
    );
    $dupeStmt->execute([(int) $adminTemplate['id']]);
    $duplicates = $dupeStmt->fetchAll();
}

$granted = [];
$grantedFull = [];
foreach ($permissions as $slug => $flags) {
    $granted[] = $slug;
    if ($flags['can_view'] && $flags['can_create'] && $flags['can_update'] && $flags['can_delete']) {
        $grantedFull[] = $slug;
    }
}

$out['admin_template'] = [
    'exists' => $adminTemplate !== false,
    'row' => $adminTemplate === false ? null : $adminTemplate,
    'permissions_total' => count($permissions),
    'permissions' => $permissions,
    'required_total' => count($required),
    'required_slugs' => $required,
    'missing' => array_values(array_diff($required, $granted)),
    'granted_full_flags' => count($grantedFull),
    'granted_without_full_flags' => array_values(array_diff($granted, $grantedFull)),
    'not_required_but_granted' => array_values(array_diff($granted, $required)),
    'duplicate_rows' => $duplicates,
];

// ---------------------------------------------------------------------------
// Auditoria do provisionamento (DG-09).
// ---------------------------------------------------------------------------

if (tableExists($pdo, 'audit_log')) {
    $audit = $pdo->query(
        "SELECT COUNT(*) AS total, MIN(created_at) AS first_at, MAX(created_at) AS last_at
           FROM audit_log
          WHERE action = 'provision.instance'"
    )->fetch();

    $out['audit'] = [
        'provision_instance_rows' => (int) $audit['total'],
        'first_at' => $audit['first_at'],
        'last_at' => $audit['last_at'],
        'origins' => column($pdo, "SELECT DISTINCT origin FROM audit_log WHERE action = 'provision.instance'"),
    ];
}

echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), PHP_EOL;
