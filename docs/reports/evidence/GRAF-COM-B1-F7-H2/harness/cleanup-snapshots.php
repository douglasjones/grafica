<?php

declare(strict_types=1);

/**
 * GRAF-COM-B1-F7 / H2 — higiene de linha de base.
 *
 * O harness H2 congela snapshots **reais** de custo e de preço (é o objeto da
 * prova numérica). Esses snapshots são **saída** da conta, não fixture: os
 * números ficam nos artefatos (`h2-report.json`, logs) e podem ser regerados a
 * qualquer momento com `bash run-e01.sh h2.php` a partir do fixture E-01.
 *
 * Mantê-los no banco compartilhado de testes quebra as asserções legadas por
 * **contagem global** (`ItemCostSnapshotTest` espera a tabela na linha de base).
 * Este script remove **somente** os snapshots da empresa semeada, nas duas
 * tabelas de snapshot, e reapresenta as contagens antes/depois.
 *
 * Uso: bash run-e01.sh cleanup-snapshots.php
 */

require __DIR__ . '/bootstrap.php';

$manifestPath = f7h2_out_dir() . '/e01-manifest.json';

if (! is_file($manifestPath)) {
    fwrite(STDERR, "ABORT: manifesto ausente ({$manifestPath}); rode e01.php primeiro.\n");
    exit(4);
}

/** @var array<string, mixed> $manifest */
$manifest = json_decode((string) file_get_contents($manifestPath), true, 512, JSON_THROW_ON_ERROR);
$companyId = (int) $manifest['ids']['company_id'];

if ($companyId <= 0) {
    f7h2_log('empresa inválida no manifesto: ' . var_export($companyId, true));
    exit(4);
}

[$pdo] = f7h2_pdo();

/** @return int */
function f7h2_count_table(string $table, string $where = '', array $bindings = []): int
{
    return (int) f7h2_rows(
        'SELECT COUNT(*) AS total FROM ' . $table . ($where === '' ? '' : ' WHERE ' . $where),
        $bindings
    )[0]['total'];
}

// Só as duas tabelas de snapshot são alvo — e sempre escopadas pela empresa.
$targets = ['quote_item_price_snapshots', 'quote_item_cost_snapshots'];

$present = array_column(
    f7h2_rows(
        'SELECT TABLE_NAME FROM information_schema.TABLES '
        . 'WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?, ?)',
        $targets
    ),
    'TABLE_NAME'
);

foreach ($targets as $table) {
    if (! in_array($table, $present, true)) {
        f7h2_log("tabela ausente no banco de testes: {$table}");
        exit(4);
    }
}

$before = [];
foreach ($targets as $table) {
    $before[$table] = f7h2_count_table($table);
}

$ours = [];
foreach ($targets as $table) {
    $ours[$table] = f7h2_count_table($table, 'company_id = ?', [$companyId]);
}

// Ordem obrigatória: o preço referencia o custo.
$deleted = [];
$pdo->beginTransaction();

try {
    foreach ($targets as $table) {
        $statement = $pdo->prepare('DELETE FROM ' . $table . ' WHERE company_id = ?');
        $statement->execute([$companyId]);
        $deleted[$table] = $statement->rowCount();
    }

    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    f7h2_log('falha ao limpar snapshots: ' . $e->getMessage());
    exit(5);
}

$after = [];
foreach ($targets as $table) {
    $after[$table] = f7h2_count_table($table);
}

// Fixture preservado (prova de que a limpeza não tocou no que é entrada).
$fixture = [
    'quote_item_configurations' => f7h2_count_table(
        'quote_item_configurations',
        'id = ?',
        [(int) $manifest['ids']['quote_item_configuration_id']]
    ),
    'item_cost_effect_rules' => f7h2_count_table(
        'item_cost_effect_rules',
        'id = ?',
        [(int) $manifest['ids']['item_cost_effect_rule_id']]
    ),
    'pricing_policy_versions' => f7h2_count_table(
        'pricing_policy_versions',
        'id = ?',
        [(int) $manifest['ids']['pricing_policy_version_id']]
    ),
    'technical_sheet_versions' => f7h2_count_table(
        'technical_sheet_versions',
        'id = ? AND status = ?',
        [(int) $manifest['ids']['technical_sheet_version_id'], 'active']
    ),
];

$report = [
    'run_id' => (string) $manifest['run_id'],
    'company_id' => $companyId,
    'targets' => $targets,
    'before' => $before,
    'ours' => $ours,
    'deleted' => $deleted,
    'after' => $after,
    'fixture_preserved' => $fixture,
    'created_at' => date('c'),
];

f7h2_log('higiene: antes=' . json_encode($before) . ' nossos=' . json_encode($ours) . ' depois=' . json_encode($after));
f7h2_log('fixture preservado: ' . json_encode($fixture));

f7h2_write_json('cleanup-report.json', $report);

$ok = array_sum($after) === 0 && $fixture['quote_item_configurations'] === 1
    && $fixture['item_cost_effect_rules'] === 1
    && $fixture['pricing_policy_versions'] === 1
    && $fixture['technical_sheet_versions'] === 1;

echo json_encode([
    'ok' => $ok,
    'before' => $before,
    'ours' => $ours,
    'deleted' => $deleted,
    'after' => $after,
    'fixture_preserved' => $fixture,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";

exit($ok ? 0 : 6);
