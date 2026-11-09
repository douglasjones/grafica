<?php

/**
 * SPEC GRAF-COM-B1-F1-02 — verificação pré-homologação (SOMENTE LEITURA).
 *
 * Executado **dentro** do container de desenvolvimento (`gpros_grafica_dev_backend`)
 * contra o banco `gpros_grafica_dev`. Não grava, não migra, não semeia:
 *
 * - abre transação e faz `rollBack()` no fim (rede de segurança);
 * - registra todo statement executado e separa o que não for leitura;
 * - compara contagens/`max(updated_at)` antes e depois.
 *
 * Três provas, na ordem do encargo:
 *
 *   A) F1-R02 — aptidão: `TechnicalSheetReadinessService` reconstruído ×
 *      implementação do HEAD (`32b0c0b`) em **todas** as versões do banco de
 *      desenvolvimento, mais `evaluate()` × `evaluateComposition()`.
 *   B) F1-R01 — equivalência: `calculate()` × `calculateComposition()` nas
 *      quantidades de §13.1, com `result.calculated_at` normalizado.
 *   C) Insumos: `calculateFromComposition()` (mapa das relações) ×
 *      `calculateComposition()` (mapa consultado por `company_id`).
 *
 * Uso: php /tmp/verify-f1-02.php > /tmp/f1-02-out.json
 */

declare(strict_types=1);

use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\HeadTechnicalSheetReadinessService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetReadinessService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostInsumoResolver;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

require '/var/www/html/vendor/autoload.php';

/** @var Illuminate\Foundation\Application $app */
$app = require '/var/www/html/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

require '/tmp/head_readiness.php';

/** @var list<string> $statements */
$statements = [];
DB::listen(static function ($query) use (&$statements): void {
    $statements[] = trim((string) $query->sql);
});

$quantities = ['0.0001', '1', '1000', '1000.5'];

/** Remove o único campo volátil do contrato (§3.8). */
$withoutClock = static function (?array $envelope): ?array {
    if (is_array($envelope) && isset($envelope['result']) && is_array($envelope['result'])) {
        unset($envelope['result']['calculated_at']);
    }

    return $envelope;
};

/** Executa um cálculo capturando exceção (as duas portas devem falhar igual). */
$safe = static function (callable $call): array {
    try {
        return ['ok' => true, 'value' => $call(), 'exception' => null, 'message' => null];
    } catch (Throwable $e) {
        return ['ok' => false, 'value' => null, 'exception' => $e::class, 'message' => $e->getMessage()];
    }
};

$stamped = [
    'technical_sheets',
    'technical_sheet_versions',
    'technical_sheet_stages',
    'technical_sheet_stage_materials',
    'technical_sheet_stage_resources',
    'technical_sheet_variables',
    'materials',
    'productive_resources',
    'productive_operations',
];

$snapshot = static function () use ($stamped): array {
    $data = ['counts' => [], 'last_update' => []];

    foreach ($stamped as $table) {
        $data['counts'][$table] = (int) DB::table($table)->count();
        $data['last_update'][$table] = (string) DB::table($table)->max('updated_at');
    }

    $data['counts']['audit_logs'] = Schema::hasTable('audit_logs')
        ? (int) DB::table('audit_logs')->count()
        : null;
    $data['last_update']['audit_logs'] = Schema::hasTable('audit_logs')
        ? (string) DB::table('audit_logs')->max('created_at')
        : null;

    return $data;
};

$report = [
    'task' => 'GRAF-COM-B1-F1-02',
    'read_only' => true,
    'head_commit' => '32b0c0b',
    'environment' => [],
    'snapshot_before' => [],
    'snapshot_after' => [],
    'checks' => [
        'readiness_reconstructed_vs_head' => ['total' => 0, 'equal' => 0, 'diff' => []],
        'readiness_evaluate_vs_composition' => ['total' => 0, 'equal' => 0, 'diff' => []],
        'envelope_calculate_vs_expected' => ['total' => 0, 'equal' => 0, 'diff' => []],
        'result_calculate_vs_composition' => ['total' => 0, 'equal' => 0, 'diff' => []],
        'insumos_relations_vs_company_query' => ['total' => 0, 'equal' => 0, 'diff' => []],
        'foreign_company_blocked' => ['total' => 0, 'blocked' => 0, 'diff' => []],
        'determinism' => ['total' => 0, 'equal' => 0, 'diff' => []],
    ],
    'gate_coverage' => ['D-5' => 0, 'R-16' => 0, 'D-2' => 0, 'conta' => 0],
    'blocker_code_coverage' => [],
    'versions' => [],
    'results' => [],
    'non_select_statements' => [],
    'statements_total' => 0,
];

$report['environment'] = [
    'app_env' => (string) config('app.env'),
    'db_connection' => (string) config('database.default'),
    'db_database' => (string) config('database.connections.' . config('database.default') . '.database'),
    'db_host' => (string) config('database.connections.' . config('database.default') . '.host'),
    'server' => (array) DB::selectOne('select database() as db, @@hostname as host, version() as version'),
    'companies' => (int) DB::table('companies')->count(),
    'versions' => (int) DB::table('technical_sheet_versions')->count(),
    'active_versions' => (int) DB::table('technical_sheet_versions')->where('status', 'active')->count(),
];

$report['snapshot_before'] = $snapshot();

$costService = $app->make(TechnicalSheetCostService::class);
$sheetService = $app->make(TechnicalSheetService::class);
$readiness = $app->make(TechnicalSheetReadinessService::class);
$readinessHead = $app->make(HeadTechnicalSheetReadinessService::class);
$projector = $app->make(TechnicalSheetCostCompositionProjector::class);
$resolver = $app->make(TechnicalSheetCostInsumoResolver::class);

$foreignCompanyId = (int) DB::table('companies')->where('id', '>', 0)->max('id') + 999999;

$versions = DB::table('technical_sheet_versions')
    ->select(['id', 'company_id', 'technical_sheet_id', 'version', 'status', 'base_quantity', 'base_unit'])
    ->orderBy('id')
    ->get();

DB::beginTransaction();

foreach ($versions as $row) {
    $versionId = (int) $row->id;
    $companyId = (int) $row->company_id;
    $sheetId = (int) $row->technical_sheet_id;

    $entry = [
        'version_id' => $versionId,
        'company_id' => $companyId,
        'sheet_id' => $sheetId,
        'version' => (int) $row->version,
        'status' => (string) $row->status,
        'base_quantity' => (string) $row->base_quantity,
        'base_unit' => (string) $row->base_unit,
        'links' => ['stages' => 0, 'materials' => 0, 'resources' => 0],
        'readiness' => null,
        'readiness_head' => null,
        'readiness_equal' => null,
        'quantities' => [],
        'notes' => [],
    ];

    try {
        $sheet = $sheetService->find($companyId, $sheetId);
        $version = $sheetService->findVersion($companyId, $sheetId, $versionId);
    } catch (Throwable $e) {
        $entry['notes'][] = 'load: ' . $e::class . ': ' . $e->getMessage();

        // As duas portas de leitura falham igual nesta versão órfã (ficha
        // inexistente/descartada): a guarda 404 é anterior ao F1 e continua.
        $orphan = $safe(static fn () => $costService->calculate($companyId, $sheetId, $versionId, '1000'));
        $entry['calculate_on_orphan'] = [
            'ok' => $orphan['ok'],
            'exception' => $orphan['exception'],
            'message' => $orphan['message'],
        ];

        $report['versions'][] = $entry;

        continue;
    }

    $item = $sheet->item;

    if ($item === null) {
        $entry['notes'][] = 'item ausente: calculate() responderia 404';
        $report['versions'][] = $entry;

        continue;
    }

    $composition = $projector->project($version);
    $entry['links']['stages'] = count($composition->stages);

    foreach ($composition->stages as $stage) {
        $entry['links']['materials'] += count($stage->materials);
        $entry['links']['resources'] += count($stage->resources);
    }

    // ---- A) aptidão: reconstruído × HEAD ----------------------------------
    $newEvaluation = $readiness->evaluate($version, $item);

    $headVersion = TechnicalSheetVersion::query()
        ->where('company_id', $companyId)
        ->where('id', $versionId)
        ->first();

    $headEvaluation = $headVersion !== null
        ? $readinessHead->evaluate($headVersion, $item)
        : ['ready' => null, 'blockers' => [['code' => 'load_failed', 'message' => '', 'path' => '']]];

    $entry['readiness'] = [
        'ready' => $newEvaluation['ready'],
        'codes' => array_column($newEvaluation['blockers'], 'code'),
    ];
    $entry['readiness_head'] = [
        'ready' => $headEvaluation['ready'],
        'codes' => array_column($headEvaluation['blockers'], 'code'),
    ];

    foreach ($newEvaluation['blockers'] as $blocker) {
        $code = (string) $blocker['code'];
        $report['blocker_code_coverage'][$code] = ($report['blocker_code_coverage'][$code] ?? 0) + 1;
    }

    $entry['readiness_equal'] = $newEvaluation === $headEvaluation;

    $report['checks']['readiness_reconstructed_vs_head']['total']++;
    if ($entry['readiness_equal'] === true) {
        $report['checks']['readiness_reconstructed_vs_head']['equal']++;
    } else {
        $report['checks']['readiness_reconstructed_vs_head']['diff'][] = [
            'version_id' => $versionId,
            'status' => (string) $version->status,
            'reconstructed' => $newEvaluation,
            'head' => $headEvaluation,
        ];
    }

    $compositionEvaluation = $readiness->evaluateComposition(
        $composition,
        $version,
        $item,
        $resolver->fromRelations($version)
    );

    $report['checks']['readiness_evaluate_vs_composition']['total']++;
    if ($newEvaluation === $compositionEvaluation) {
        $report['checks']['readiness_evaluate_vs_composition']['equal']++;
    } else {
        $report['checks']['readiness_evaluate_vs_composition']['diff'][] = [
            'version_id' => $versionId,
            'evaluate' => $newEvaluation,
            'evaluateComposition' => $compositionEvaluation,
        ];
    }

    // Insumos do caminho das relações (entrada do D-2, com `reference_cost`).
    $relationalMap = $resolver->fromRelations($version);
    $insumosView = ['materials' => [], 'resources' => []];

    foreach ($composition->stages as $stage) {
        foreach ($stage->materials as $link) {
            $insumosView['materials'][] = [
                'material_id' => $link->materialId,
                'reference_cost' => $relationalMap->referenceCost($link->materialId),
            ];
        }

        foreach ($stage->resources as $link) {
            $insumosView['resources'][] = [
                'productive_resource_id' => $link->productiveResourceId,
                'hourly_cost' => $relationalMap->hourlyCost($link->productiveResourceId),
            ];
        }
    }

    $entry['insumos'] = $insumosView;

    // ---- B/C) equivalência por quantidade ----------------------------------
    foreach ($quantities as $quantity) {
        $fromVersion = $safe(static fn () => $costService->calculate($companyId, $sheetId, $versionId, $quantity));
        $fromComposition = $safe(static fn () => $costService->calculateComposition(
            $companyId,
            $composition,
            $item,
            $quantity
        ));

        // Envelope esperado, montado fora de `calculate()` a partir da ordem de
        // portões declarada (D-5 → R-16 → D-2 → conta).
        $expected = null;
        if ($version->status !== TechnicalSheetVersion::STATUS_ACTIVE) {
            $gate = 'D-5';
            $expected = [
                'ready' => false,
                'status' => (string) $version->status,
                'blockers' => [[
                    'code' => TechnicalSheetCostService::CODE_VERSION_NOT_ACTIVE,
                    'message' => 'Somente versões ativas podem ser usadas no cálculo de custo.',
                    'path' => 'status',
                ]],
                'result' => null,
            ];
        } elseif ($newEvaluation['blockers'] !== []) {
            $gate = 'R-16';
            $expected = [
                'ready' => false,
                'status' => (string) $version->status,
                'blockers' => $newEvaluation['blockers'],
                'result' => null,
            ];
        } elseif ($fromComposition['ok'] && $fromComposition['value']['blockers'] !== []) {
            $gate = 'D-2';
            $expected = [
                'ready' => false,
                'status' => (string) $version->status,
                'blockers' => $fromComposition['value']['blockers'],
                'result' => null,
            ];
        } elseif ($fromComposition['ok']) {
            $gate = 'conta';
            $expected = [
                'ready' => true,
                'status' => (string) $version->status,
                'blockers' => [],
                'result' => $fromComposition['value']['result'],
            ];
        } else {
            $gate = 'excecao';
        }

        $report['gate_coverage'][$gate] = ($report['gate_coverage'][$gate] ?? 0) + 1;

        $eq1 = ($fromVersion['ok'] && $expected !== null)
            ? $withoutClock($fromVersion['value']) === $withoutClock($expected)
            : false;

        $report['checks']['envelope_calculate_vs_expected']['total']++;
        if ($eq1) {
            $report['checks']['envelope_calculate_vs_expected']['equal']++;
        } else {
            $report['checks']['envelope_calculate_vs_expected']['diff'][] = [
                'version_id' => $versionId,
                'quantity' => $quantity,
                'gate' => $gate,
                'calculate' => $fromVersion,
                'expected' => $expected,
                'composition' => $fromComposition,
            ];
        }

        // EQ-2: `result` de `calculate()` × `result` de `calculateComposition()`.
        $eq2 = null;
        if (
            $fromVersion['ok'] && is_array($fromVersion['value']['result'])
            && $fromComposition['ok'] && is_array($fromComposition['value']['result'])
        ) {
            $report['checks']['result_calculate_vs_composition']['total']++;
            $eq2 = $withoutClock(['result' => $fromVersion['value']['result']])
                === $withoutClock(['result' => $fromComposition['value']['result']]);

            if ($eq2) {
                $report['checks']['result_calculate_vs_composition']['equal']++;
            } else {
                $report['checks']['result_calculate_vs_composition']['diff'][] = [
                    'version_id' => $versionId,
                    'quantity' => $quantity,
                ];
            }
        }

        // C) mapa das relações × mapa consultado por `company_id`.
        $pure = $safe(static fn () => $costService->calculateFromComposition(
            $composition,
            $item,
            $quantity,
            $relationalMap
        ));

        $eq3 = null;
        if ($pure['ok'] && $fromComposition['ok'] && $fromComposition['value']['ready'] === true) {
            $report['checks']['insumos_relations_vs_company_query']['total']++;
            $eq3 = $withoutClock(['result' => $pure['value']])
                === $withoutClock(['result' => $fromComposition['value']['result']]);

            if ($eq3) {
                $report['checks']['insumos_relations_vs_company_query']['equal']++;
            } else {
                $report['checks']['insumos_relations_vs_company_query']['diff'][] = [
                    'version_id' => $versionId,
                    'quantity' => $quantity,
                ];
            }
        }

        // Isolamento: empresa estrangeira nunca resolve insumo (§7 / D-B1-03).
        $foreign = $safe(static fn () => $costService->calculateComposition(
            $foreignCompanyId,
            $composition,
            $item,
            $quantity
        ));

        $foreignBlocked = null;
        if ($foreign['ok']) {
            $report['checks']['foreign_company_blocked']['total']++;
            $codes = array_values(array_unique(array_column($foreign['value']['blockers'], 'code')));
            $links = $entry['links']['materials'] + $entry['links']['resources'];

            $foreignBlocked = $links === 0
                ? $foreign['value']['ready'] === true
                : ($foreign['value']['ready'] === false
                    && $codes !== []
                    && array_diff($codes, [
                        TechnicalSheetCostService::CODE_MATERIAL_ZERO_COST,
                        TechnicalSheetCostService::CODE_RESOURCE_ZERO_COST,
                    ]) === []);

            if ($foreignBlocked) {
                $report['checks']['foreign_company_blocked']['blocked']++;
            } else {
                $report['checks']['foreign_company_blocked']['diff'][] = [
                    'version_id' => $versionId,
                    'quantity' => $quantity,
                    'codes' => $codes,
                    'ready' => $foreign['value']['ready'],
                ];
            }
        }

        $result = $fromVersion['ok'] ? $fromVersion['value']['result'] : null;

        $entry['quantities'][$quantity] = [
            'gate' => $gate,
            'envelope_equal' => $eq1,
            'result_equal' => $eq2,
            'insumos_equal' => $eq3,
            'foreign_blocked' => $foreignBlocked,
            'ready' => $fromVersion['ok'] ? $fromVersion['value']['ready'] : null,
            'codes' => $fromVersion['ok'] ? array_column($fromVersion['value']['blockers'], 'code') : null,
            'exception' => $fromVersion['ok']
                ? null
                : $fromVersion['exception'] . ': ' . $fromVersion['message'],
            'composition_exception' => $fromComposition['ok']
                ? null
                : $fromComposition['exception'] . ': ' . $fromComposition['message'],
            'totals' => is_array($result) ? $result['totals'] : null,
            'setup_batches' => is_array($result) ? $result['setup_batches'] : null,
            'unit_cost' => is_array($result) ? $result['totals']['unit_cost'] : null,
        ];
    }

    // Determinismo: mesma entrada ⇒ mesmo envelope (relógio normalizado).
    $first = $safe(static fn () => $costService->calculate($companyId, $sheetId, $versionId, '1000'));
    $second = $safe(static fn () => $costService->calculate($companyId, $sheetId, $versionId, '1000'));

    $report['checks']['determinism']['total']++;
    $same = $first['ok'] && $second['ok']
        && $withoutClock($first['value']) === $withoutClock($second['value']);

    if ($same) {
        $report['checks']['determinism']['equal']++;
    } else {
        $report['checks']['determinism']['diff'][] = ['version_id' => $versionId];
    }

    $entry['deterministic'] = $same;

    // Guarda de quantidade: `calculate()` valida antes dos portões (contrato de
    // sempre); `calculateComposition()` só chega na conta quando a composição não
    // tem bloqueio — nas duas o texto é o mesmo.
    $zeroFromVersion = $safe(static fn () => $costService->calculate($companyId, $sheetId, $versionId, '0'));
    $zeroFromComposition = $safe(static fn () => $costService->calculateComposition(
        $companyId,
        $composition,
        $item,
        '0'
    ));

    $entry['quantity_zero_guard'] = [
        'calculate' => [$zeroFromVersion['ok'], $zeroFromVersion['exception'], $zeroFromVersion['message']],
        'calculateComposition' => [
            $zeroFromComposition['ok'],
            $zeroFromComposition['exception'],
            $zeroFromComposition['message'],
        ],
    ];
    $report['versions'][] = $entry;

    if ($first['ok'] && is_array($first['value']['result'])) {
        $report['results'][] = [
            'version_id' => $versionId,
            'status' => (string) $version->status,
            'quantity' => '1000',
            'totals' => $first['value']['result']['totals'],
            'unit_cost' => $first['value']['result']['totals']['unit_cost'],
            'setup_batches' => $first['value']['result']['setup_batches'],
        ];
    }
}

DB::rollBack();

$report['snapshot_after'] = $snapshot();
$report['snapshot_unchanged'] = $report['snapshot_before'] === $report['snapshot_after'];

$allowedPrefixes = [
    'select',
    'start transaction',
    'begin',
    'rollback',
    'commit',
    'savepoint',
    'release savepoint',
    'set ',
];

$report['non_select_statements'] = array_values(array_filter(
    $statements,
    static function (string $sql) use ($allowedPrefixes): bool {
        $normalized = strtolower(ltrim($sql));

        foreach ($allowedPrefixes as $prefix) {
            if (str_starts_with($normalized, $prefix)) {
                return false;
            }
        }

        return true;
    }
));

$report['statements_total'] = count($statements);
$report['statements_sample'] = array_slice(array_values(array_unique($statements)), 0, 40);

// Diferenças de aptidão que o próprio diff HEAD→árvore explica: a única
// mudança de regra alheia ao F1 é a do GRAF-BASE-04.R13-F1 (`setup_cost`
// declarado só é exigido nas modalidades que o cobram).
$r13Only = static function (array $diff): bool {
    $old = $diff['head']['blockers'] ?? [];
    $new = $diff['reconstructed']['blockers'] ?? [];

    if (count($old) !== count($new)) {
        return false;
    }

    foreach ($old as $index => $blocker) {
        $other = $new[$index] ?? null;

        if ($other === null || $other['code'] !== $blocker['code'] || $other['path'] !== $blocker['path']) {
            return false;
        }

        if ($blocker['code'] === 'stage.setup_cost_missing') {
            continue;
        }

        if ($other['message'] !== $blocker['message']) {
            return false;
        }
    }

    return true;
};

$readinessDiffs = $report['checks']['readiness_reconstructed_vs_head']['diff'];
$explainedByR13 = array_values(array_filter($readinessDiffs, $r13Only));
$unexplained = array_values(array_filter($readinessDiffs, static fn (array $d): bool => !$r13Only($d)));

$report['readiness_diff_classification'] = [
    'total' => count($readinessDiffs),
    'explained_by_r13_f1_setup_cost_mode' => count($explainedByR13),
    'unexplained' => count($unexplained),
];

$report['verdict'] = [
    'readiness_equivalent' => count($unexplained) === 0,
    'envelope_equivalent' => $report['checks']['envelope_calculate_vs_expected']['equal']
        === $report['checks']['envelope_calculate_vs_expected']['total'],
    'result_equivalent' => $report['checks']['result_calculate_vs_composition']['equal']
        === $report['checks']['result_calculate_vs_composition']['total'],
    'insumos_equivalent' => $report['checks']['insumos_relations_vs_company_query']['equal']
        === $report['checks']['insumos_relations_vs_company_query']['total'],
    'company_isolation_held' => $report['checks']['foreign_company_blocked']['blocked']
        === $report['checks']['foreign_company_blocked']['total'],
    'deterministic' => $report['checks']['determinism']['equal']
        === $report['checks']['determinism']['total'],
    'database_untouched' => $report['snapshot_unchanged'] === true
        && $report['non_select_statements'] === [],
];

$report['verdict']['approved'] = !in_array(false, $report['verdict'], true);

echo json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;

