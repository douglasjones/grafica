<?php

/**
 * SPEC GRAF-COM-B1-F7 / portão **H2** — **conta numérica** do cenário E-01.
 *
 * Roda o pipeline real (`QuoteItemCostSnapshotService` → `PricingService` →
 * `QuoteItemPriceSnapshotService`) sobre os dados deixados por `e01.php` e
 * compara **número a número** com uma expectativa calculada aqui, do zero.
 *
 * ## Por que a expectativa não chama o produto
 *
 * A expectativa reimplementa a aritmética publicada (§4.6 C1–C6, §4.12.2) com
 * `bc*` cru e o arredondamento meio-para-cima escrito neste arquivo
 * (`f7h2_round`). Se ela chamasse `BcMath`, `PricingMechanism` ou
 * `PricingHasher`, o teste seria tautológico: compararia o código com ele
 * mesmo. Aqui só há cópia de **fórmula** e de **régua**, nunca de código.
 *
 * ## O que é comparado
 *
 * 1. `totals.materials`, `totals.time`, `totals.setup`, `totals.total`,
 *    `totals.unit_cost` do snapshot de custo contra a conta à mão;
 * 2. `total_price`, `unit_price`, `commercial_unit_price`, `markup_percent`,
 *    `markup_source` do snapshot de preço contra a conta à mão;
 * 3. `policy_hash` e `price_hash` gravados contra o `sha256` do **JSON canônico
 *    montado aqui** a partir das linhas lidas por SQL (independente do hasher).
 *
 * `cost_hash`/`composition_hash` são **capturados**, não reproduzidos: o payload
 * de §6.3 depende da canonicalização da composição inteira, e reimplementá-la
 * aqui seria reescrever `CompositionHasher` — fica registrado como pendência.
 *
 * Saída: `h2-report.json` em `OUT_DIR` e um resumo no stdout.
 */

declare(strict_types=1);

use App\Modules\Commercial\Services\QuoteItemCostSnapshotService;
use App\Modules\Commercial\Services\QuoteItemPriceSnapshotService;
use Illuminate\Http\Request;

require __DIR__ . '/bootstrap.php';

$manifestPath = f7h2_out_dir() . '/e01-manifest.json';

if (!is_file($manifestPath)) {
    fwrite(STDERR, "ABORT: manifesto ausente ({$manifestPath}); rode e01.php primeiro.\n");
    exit(8);
}

/** @var array<string, mixed> $manifest */
$manifest = json_decode((string) file_get_contents($manifestPath), true, 512, JSON_THROW_ON_ERROR);

$ids = $manifest['ids'];
$in = $manifest['inputs'];
$quantity = (string) $in['quantity'];

$request = Request::create('/api/v1/commercial/h2', 'POST', [], [], [], [
    'HTTP_ACCEPT' => 'application/json',
]);

f7h2_log(sprintf(
    'h2 run=%s item=%d configuracao=%d versao_ficha=%d quantidade=%s',
    (string) $manifest['run_id'],
    (int) $ids['catalog_item_id'],
    (int) $ids['quote_item_configuration_id'],
    (int) $ids['technical_sheet_version_id'],
    $quantity
));

// ── Expectativa independente: custo (§4.6 C1–C6) ────────────────────────────
$scale = 12;   // precisão interna (mesma folga do contrato, escrita à mão)
$money = 4;    // escala monetária do envelope

$baseQuantity = (string) $in['base_quantity'];

// C3/D-3: preparação vale por lote **inteiro iniciado**.
$batchRatio = bcdiv($quantity, $baseQuantity, $scale);
$batches = bcadd($batchRatio, '0', 0);
if (bccomp($batchRatio, $batches, $scale) > 0) {
    $batches = bcadd($batches, '1', 0);
}

// C2: execução escala com a quantidade; preparação, com os lotes.
$runMinutes = bcmul((string) $in['stage_run_time_minutes'], $quantity, $scale);
$setupMinutes = bcmul((string) $in['stage_setup_time_minutes'], $batches, $scale);
$totalMinutes = bcadd($runMinutes, $setupMinutes, $scale);
$hours = bcdiv($totalMinutes, '60', $scale);

$hourly = (string) $in['resource_hourly_cost'];
$multiplicity = (string) $in['resource_multiplicity'];
$timeCost = bcmul(bcmul($hours, $hourly, $scale), $multiplicity, $scale);

// C1/C6: consumo declarado (a regra E-01 substitui por `fixed`) → perda → custo.
$declared = f7h2_round((string) $in['rule_value_quantity'], 4);
$consumedBase = bcmul($declared, $quantity, $scale);
$consumedMaterial = bcdiv($consumedBase, '1', $scale);
$wasteFactor = bcadd('1', bcdiv((string) $in['material_waste_percent'], '100', $scale), $scale);
$consumedWithWaste = bcmul($consumedMaterial, $wasteFactor, $scale);
$materialCost = bcmul($consumedWithWaste, (string) $in['material_reference_cost'], $scale);

// R13-F1 §3: modalidade `stage` cobra só o custo declarado da etapa.
$stageSetup = bcmul((string) $in['stage_setup_cost'], $batches, $scale);
$setupCost = $stageSetup;

$outsourcedCost = '0';
$rawTotal = bcadd(bcadd($materialCost, $timeCost, $scale), bcadd($setupCost, $outsourcedCost, $scale), $scale);

$expectedCost = [
    'batches' => $batches,
    'run_minutes' => $runMinutes,
    'setup_minutes' => $setupMinutes,
    'total_minutes' => $totalMinutes,
    'hours' => $hours,
    'materials' => f7h2_round($materialCost, $money),
    'time' => f7h2_round($timeCost, $money),
    'setup' => f7h2_round($setupCost, $money),
    'outsourced' => f7h2_round($outsourcedCost, $money),
    'total' => f7h2_round($rawTotal, $money),
    'unit_cost' => f7h2_round(bcdiv($rawTotal, $quantity, $scale), 6),
];

// ── Execução real: snapshot de custo ────────────────────────────────────────
/** @var QuoteItemCostSnapshotService $costSnapshots */
$costSnapshots = app(QuoteItemCostSnapshotService::class);

$costSnapshot = $costSnapshots->snapshot(
    (int) $ids['company_id'],
    (int) $ids['quote_item_configuration_id'],
    $quantity,
    (int) $ids['user_id'],
    $request
);

$costRow = f7h2_rows(
    'SELECT id, quantity, cost_hash, composition_hash, result FROM quote_item_cost_snapshots WHERE id = ?',
    [(int) $costSnapshot->id]
)[0];

/** @var array<string, mixed> $costResult */
$costResult = json_decode((string) $costRow['result'], true, 512, JSON_THROW_ON_ERROR);
$costTotals = $costResult['totals'];

$costComparisons = [];

foreach (['materials', 'time', 'setup', 'outsourced', 'total', 'unit_cost'] as $key) {
    $actual = (string) ($costTotals[$key] ?? '');
    $expected = $expectedCost[$key];

    $costComparisons[$key] = [
        'expected' => $expected,
        'actual' => $actual,
        'match' => $expected === $actual,
    ];
}

f7h2_log(sprintf(
    'custo snapshot=%d total=%s unit_cost=%s materiais=%s tempo=%s preparo=%s lotes=%s',
    (int) $costRow['id'],
    (string) $costTotals['total'],
    (string) $costTotals['unit_cost'],
    (string) $costTotals['materials'],
    (string) $costTotals['time'],
    (string) $costTotals['setup'],
    (string) $costResult['setup_batches']
));


// ── Expectativa independente: preço (§4.12.2) ───────────────────────────────
$policyRows = f7h2_rows(
    'SELECT pv.id, pv.pricing_policy_id, pv.version, pv.default_markup_percent, pv.policy_hash, '
    . 'pm.catalog_item_id, pm.markup_percent '
    . 'FROM pricing_policy_versions pv '
    . 'LEFT JOIN pricing_policy_item_markups pm ON pm.pricing_policy_version_id = pv.id '
    . 'WHERE pv.id = ?',
    [(int) $ids['pricing_policy_version_id']]
);

$policyHeader = $policyRows[0];
$itemMarkups = [];

foreach ($policyRows as $row) {
    if ($row['catalog_item_id'] === null) {
        continue;
    }

    $itemMarkups[] = [
        'catalog_item_id' => (int) $row['catalog_item_id'],
        'markup_percent' => f7h2_round((string) $row['markup_percent'], 4),
    ];
}

usort($itemMarkups, static fn (array $a, array $b): int => $a['catalog_item_id'] <=> $b['catalog_item_id']);

// `policy_hash` de §6.3.2, montado e hasheado aqui (payload + canonical próprios).
$expectedPolicyHash = f7h2_sha256([
    'hash_version' => 1,
    'pricing_policy_id' => (int) $policyHeader['pricing_policy_id'],
    'policy_version' => (int) $policyHeader['version'],
    'default_markup_percent' => $policyHeader['default_markup_percent'] === null
        ? null
        : f7h2_round((string) $policyHeader['default_markup_percent'], 4),
    'item_markups' => $itemMarkups,
]);

// §4.12.2: linha do item vence o padrão da versão — inclusive quando vale zero.
$itemMarkup = null;

foreach ($itemMarkups as $row) {
    if ($row['catalog_item_id'] === (int) $ids['catalog_item_id']) {
        $itemMarkup = $row['markup_percent'];
    }
}

if ($itemMarkup !== null) {
    $markupPercent = $itemMarkup;
    $markupSource = 'item_override';
} else {
    $markupPercent = f7h2_round((string) $policyHeader['default_markup_percent'], 4);
    $markupSource = 'policy_default';
}

// `total_price = HALF_UP(custo_total × (1 + markup/100), 2)`, com o produto
// feito numa escala em que ele é **exato** (4 casas de custo + 6 do fator).
// A conta parte do total **esperado**, nunca do obtido: assim a cadeia inteira
// (entradas → custo → preço → hashes) é independente do produto, e um desvio no
// custo aparece também no preço — que é o que se quer provar.
$costTotal = $expectedCost['total'];
$markupFactor = bcadd('1', bcdiv($markupPercent, '100', 6), 6);
$totalPrice = f7h2_round(bcmul($costTotal, $markupFactor, 12), 2);

// `unit_price` e `commercial_unit_price` derivam do total **já arredondado**.
$unitPrice = f7h2_round(bcdiv($totalPrice, $quantity, 12), 6);
$commercialFactor = $costResult['commercial_unit_factor'] ?? null;
$commercialUnitPrice = null;

if ($commercialFactor !== null) {
    $commercialQuantity = bcdiv($quantity, (string) $commercialFactor, 12);
    $commercialUnitPrice = f7h2_round(bcdiv($totalPrice, $commercialQuantity, 12), 6);
}

$expectedPriceHash = f7h2_sha256([
    'hash_version' => 1,
    'cost_snapshot_id' => (int) $costRow['id'],
    'cost_hash' => (string) $costRow['cost_hash'],
    'composition_hash' => (string) ($costResult['composition_hash'] ?? $costRow['composition_hash']),
    'pricing_policy_version_id' => (int) $policyHeader['id'],
    'policy_hash' => $expectedPolicyHash,
    'markup_percent' => $markupPercent,
    'markup_source' => $markupSource,
    'base_quantity' => (string) $costRow['quantity'],
    'base_unit' => (string) $costResult['base_unit'],
    'commercial_factor' => $commercialFactor === null ? null : (string) $commercialFactor,
    'rounding_mode' => 'half_up',
    'rounding_scale' => 2,
    'total_price' => $totalPrice,
    'currency' => 'BRL',
]);


// ── Execução real: snapshot de preço ────────────────────────────────────────
/** @var QuoteItemPriceSnapshotService $priceSnapshots */
$priceSnapshots = app(QuoteItemPriceSnapshotService::class);

$priceSnapshot = $priceSnapshots->freeze(
    (int) $ids['company_id'],
    (int) $costSnapshot->id,
    (int) $ids['pricing_policy_version_id'],
    (int) $ids['user_id'],
    $request
);

$priceRow = f7h2_rows(
    'SELECT id, markup_percent, markup_source, total_price, unit_price, commercial_unit_price, '
    . 'policy_hash, price_hash FROM quote_item_price_snapshots WHERE id = ?',
    [(int) $priceSnapshot->id]
)[0];

$priceComparisons = [
    'markup_percent' => [
        'expected' => $markupPercent,
        'actual' => f7h2_round((string) $priceRow['markup_percent'], 4),
    ],
    'markup_source' => [
        'expected' => $markupSource,
        'actual' => (string) $priceRow['markup_source'],
    ],
    'total_price' => [
        'expected' => $totalPrice,
        'actual' => f7h2_round((string) $priceRow['total_price'], 2),
    ],
    'unit_price' => [
        'expected' => $unitPrice,
        'actual' => f7h2_round((string) $priceRow['unit_price'], 6),
    ],
    'commercial_unit_price' => [
        'expected' => $commercialUnitPrice === null ? null : $commercialUnitPrice,
        'actual' => $priceRow['commercial_unit_price'] === null
            ? null
            : f7h2_round((string) $priceRow['commercial_unit_price'], 6),
    ],
    'policy_hash' => [
        'expected' => $expectedPolicyHash,
        'actual' => (string) $priceRow['policy_hash'],
    ],
    'price_hash' => [
        'expected' => $expectedPriceHash,
        'actual' => (string) $priceRow['price_hash'],
    ],
];

foreach ($priceComparisons as $key => $comparison) {
    $priceComparisons[$key]['match'] = $comparison['expected'] === $comparison['actual'];
}

f7h2_log(sprintf(
    'preco snapshot=%d markup=%s(%s) total=%s unitario=%s comercial=%s policy_hash=%s price_hash=%s',
    (int) $priceRow['id'],
    (string) $priceRow['markup_percent'],
    (string) $priceRow['markup_source'],
    (string) $priceRow['total_price'],
    (string) $priceRow['unit_price'],
    (string) ($priceRow['commercial_unit_price'] ?? 'null'),
    substr((string) $priceRow['policy_hash'], 0, 12) . '...',
    substr((string) $priceRow['price_hash'], 0, 12) . '...'
));

// ── Veredito ────────────────────────────────────────────────────────────────
$failures = [];

foreach ($costComparisons as $key => $comparison) {
    if (! $comparison['match']) {
        $failures[] = sprintf('custo.%s: esperado %s, obtido %s', $key, var_export($comparison['expected'], true), var_export($comparison['actual'], true));
    }
}

foreach ($priceComparisons as $key => $comparison) {
    if (! $comparison['match']) {
        $failures[] = sprintf('preco.%s: esperado %s, obtido %s', $key, var_export($comparison['expected'], true), var_export($comparison['actual'], true));
    }
}

$report = [
    'spec' => 'GRAF-COM-B1-F7 / H2 — conta numérica do cenário E-01',
    'run_id' => (string) $manifest['run_id'],
    'environment' => f7h2_environment(),
    'ids' => [
        'company_id' => (int) $ids['company_id'],
        'catalog_item_id' => (int) $ids['catalog_item_id'],
        'quote_item_configuration_id' => (int) $ids['quote_item_configuration_id'],
        'technical_sheet_version_id' => (int) $ids['technical_sheet_version_id'],
        'item_cost_effect_rule_id' => (int) $ids['item_cost_effect_rule_id'],
        'pricing_policy_version_id' => (int) $ids['pricing_policy_version_id'],
        'quote_item_cost_snapshot_id' => (int) $costRow['id'],
        'quote_item_price_snapshot_id' => (int) $priceRow['id'],
    ],
    'inputs' => $in,
    'cost_expected' => $expectedCost,
    'cost_actual' => [
        'totals' => $costTotals,
        'setup_batches' => (int) $costResult['setup_batches'],
        'quantity' => (string) $costRow['quantity'],
        'base_quantity' => (string) $costResult['base_quantity'],
        'base_unit' => (string) $costResult['base_unit'],
        'commercial_unit_factor' => $commercialFactor === null ? null : (string) $commercialFactor,
        'cost_hash' => (string) $costRow['cost_hash'],
        'composition_hash' => (string) ($costResult['composition_hash'] ?? $costRow['composition_hash']),
    ],
    'cost_comparisons' => $costComparisons,
    'price_expected' => [
        'markup_percent' => $markupPercent,
        'markup_source' => $markupSource,
        'markup_factor' => $markupFactor,
        'total_price' => $totalPrice,
        'unit_price' => $unitPrice,
        'commercial_unit_price' => $commercialUnitPrice,
        'policy_hash' => $expectedPolicyHash,
        'price_hash' => $expectedPriceHash,
    ],
    'price_actual' => [
        'markup_percent' => f7h2_round((string) $priceRow['markup_percent'], 4),
        'markup_source' => (string) $priceRow['markup_source'],
        'total_price' => f7h2_round((string) $priceRow['total_price'], 2),
        'unit_price' => f7h2_round((string) $priceRow['unit_price'], 6),
        'commercial_unit_price' => $priceRow['commercial_unit_price'] === null
            ? null
            : f7h2_round((string) $priceRow['commercial_unit_price'], 6),
        'policy_hash' => (string) $priceRow['policy_hash'],
        'price_hash' => (string) $priceRow['price_hash'],
    ],
    'price_comparisons' => $priceComparisons,
    'failures' => $failures,
    'verdict' => $failures === [] ? 'APROVADO' : 'REPROVADO',
    'created_at' => date('c'),
];

f7h2_write_json('h2-report.json', $report);

echo json_encode([
    'ok' => $failures === [],
    'verdict' => $report['verdict'],
    'cost_total' => (string) $costTotals['total'],
    'total_price' => $totalPrice,
    'unit_price' => $unitPrice,
    'commercial_unit_price' => $commercialUnitPrice,
    'failures' => $failures,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";

exit($failures === [] ? 0 : 3);

