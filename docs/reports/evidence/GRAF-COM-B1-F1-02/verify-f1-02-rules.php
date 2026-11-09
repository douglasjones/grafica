<?php

/**
 * SPEC GRAF-COM-B1-F1-02 — diferencial **regra por regra** do R-16 (SOMENTE LEITURA).
 *
 * O banco de desenvolvimento só exercita 1 dos 15 códigos de aptidão
 * (`version.no_stages`), então a igualdade observada em `verify-f1-02.php` não
 * cobre as outras 14 regras. Este roteiro fecha a lacuna **sem gravar nada**:
 * monta versões/etapas/insumos **em memória** (nenhum `save()`, nenhuma
 * consulta de escrita) e compara, caso a caso,
 *
 *   HEAD   `TechnicalSheetReadinessService` (cópia de `32b0c0b`, classe
 *          `HeadTechnicalSheetReadinessService`) — recebe modelos Eloquent;
 *   F1     `TechnicalSheetReadinessService::evaluateComposition()` — recebe
 *          composição + `CostInsumoMap`.
 *
 * Cada caso traz a **expectativa independente** (código que deve aparecer),
 * então o roteiro também denuncia o caso em que as duas portas erram juntas.
 *
 * Divergências são classificadas: `explained_by_r13_f1_setup_cost_mode` quando a
 * única diferença é a regra `stage.setup_cost_missing` na modalidade `resource`
 * (cobrança vinda dos recursos, GRAF-BASE-04.R13-F1 §2) ou o texto ampliado da
 * modalidade `stage_plus_resource`. Qualquer outra diferença é `unexplained`.
 *
 * Uso: php /tmp/verify-f1-02-rules.php > /tmp/f1-02-rules.json
 */

declare(strict_types=1);

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\HeadTechnicalSheetReadinessService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetReadinessService;
use App\Modules\TechnicalSheets\Support\Cost\CompositionMaterialLink;
use App\Modules\TechnicalSheets\Support\Cost\CompositionResourceLink;
use App\Modules\TechnicalSheets\Support\Cost\CompositionStage;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostInsumoResolver;
use Illuminate\Support\Facades\DB;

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


// --------------------------------------------------------------------------
// Construtores em memória (nenhum save/insert/update)
// --------------------------------------------------------------------------

/**
 * Preenche um modelo sem passar pelo `$fillable` e sem tocar o banco.
 *
 * @param  array<string, mixed>  $attributes
 */
$fill = static function (object $model, array $attributes): object {
    return $model->forceFill($attributes);
};

/**
 * Monta as quatro entradas de um caso: versão Eloquent (porta HEAD), item,
 * composição (porta F1) e mapa de insumos.
 *
 * @param  array<string, mixed>  $spec
 * @return array{version: TechnicalSheetVersion, item: CatalogItem, composition: TechnicalSheetCostComposition, insumos: CostInsumoMap}
 */
$buildCase = static function (array $spec) use ($fill): array {
    $versionSpec = $spec['version'];
    $itemSpec = $spec['item'];
    $stageSpecs = $spec['stages'];

    $materialRows = [];
    $resourceRows = [];
    $operationRows = [];

    $headStages = [];
    $compositionStages = [];

    foreach ($stageSpecs as $index => $stageSpec) {
        $sequence = (int) ($stageSpec['sequence'] ?? ($index + 1));

        // --- operação
        $operationSpec = $stageSpec['operation'] ?? null;
        $operationModel = null;

        if ($operationSpec !== null) {
            $operationModel = $fill(new ProductiveOperation(), [
                'id' => $operationSpec['id'],
                'company_id' => 1,
                'code' => 'OP-' . $operationSpec['id'],
                'name' => $operationSpec['name'],
                'status' => $operationSpec['status'],
            ]);

            $operationRows[] = [
                'id' => $operationSpec['id'],
                'code' => 'OP-' . $operationSpec['id'],
                'name' => $operationSpec['name'],
                'status' => $operationSpec['status'],
                'is_active' => $operationSpec['status'] === ProductiveOperation::STATUS_ACTIVE,
            ];
        }

        // --- recursos
        $headResourceLinks = [];
        $compositionResourceLinks = [];

        foreach (($stageSpec['resources'] ?? []) as $resourceSpec) {
            $resourceModel = $fill(new ProductiveResource(), [
                'id' => $resourceSpec['id'],
                'company_id' => 1,
                'code' => 'PR-' . $resourceSpec['id'],
                'name' => $resourceSpec['name'],
                'status' => $resourceSpec['status'],
                'hourly_cost' => $resourceSpec['hourly_cost'] ?? '10.0000',
                'fixed_setup_cost' => $resourceSpec['fixed_setup_cost'] ?? '0.0000',
            ]);

            $resourceRows[] = [
                'id' => $resourceSpec['id'],
                'code' => 'PR-' . $resourceSpec['id'],
                'name' => $resourceSpec['name'],
                'status' => $resourceSpec['status'],
                'is_active' => $resourceSpec['status'] === ProductiveResource::STATUS_ACTIVE,
                'hourly_cost' => $resourceSpec['hourly_cost'] ?? '10.0000',
                'fixed_setup_cost' => $resourceSpec['fixed_setup_cost'] ?? '0.0000',
            ];

            $link = $fill(new TechnicalSheetStageResource(), [
                'company_id' => 1,
                'technical_sheet_stage_id' => 900 + $index,
                'productive_resource_id' => $resourceSpec['id'],
                'quantity' => $resourceSpec['multiplicity'] ?? '1.0000',
                'is_primary' => $resourceSpec['is_primary'] ?? false,
            ]);
            $link->setRelation('resource', $resourceModel);
            $headResourceLinks[] = $link;

            $compositionResourceLinks[] = new CompositionResourceLink(
                sourceLinkId: 900 + $index,
                productiveResourceId: $resourceSpec['id'],
                multiplicity: $resourceSpec['multiplicity'] ?? '1.0000',
                isPrimary: $resourceSpec['is_primary'] ?? false,
            );
        }


        // --- materiais
        $headMaterialLinks = [];
        $compositionMaterialLinks = [];

        foreach (($stageSpec['materials'] ?? []) as $materialSpec) {
            $materialModel = $fill(new Material(), [
                'id' => $materialSpec['id'],
                'company_id' => 1,
                'code' => 'MT-' . $materialSpec['id'],
                'name' => $materialSpec['name'],
                'unit' => $materialSpec['material_unit'],
                'status' => $materialSpec['status'],
                'reference_cost' => $materialSpec['reference_cost'] ?? '1.0000',
            ]);

            $materialRows[] = [
                'id' => $materialSpec['id'],
                'code' => 'MT-' . $materialSpec['id'],
                'name' => $materialSpec['name'],
                'unit' => $materialSpec['material_unit'],
                'status' => $materialSpec['status'],
                'is_active' => $materialSpec['status'] === Material::STATUS_ACTIVE,
                'reference_cost' => $materialSpec['reference_cost'] ?? '1.0000',
            ];

            $link = $fill(new TechnicalSheetStageMaterial(), [
                'company_id' => 1,
                'technical_sheet_stage_id' => 900 + $index,
                'material_id' => $materialSpec['id'],
                'unit' => $materialSpec['unit'],
                'quantity' => $materialSpec['declared_quantity'] ?? '1.0000',
                'material_unit_factor' => $materialSpec['material_unit_factor'] ?? null,
                'base_unit_factor' => $materialSpec['base_unit_factor'] ?? null,
                'waste_percent' => $materialSpec['waste_percent'] ?? '0.00',
                'consumption_mode' => $materialSpec['consumption_mode'] ?? 'per_unit',
            ]);
            $link->setRelation('material', $materialModel);
            $headMaterialLinks[] = $link;

            $compositionMaterialLinks[] = new CompositionMaterialLink(
                sourceLinkId: 900 + $index,
                materialId: $materialSpec['id'],
                declaredQuantity: $materialSpec['declared_quantity'] ?? '1.0000',
                unit: $materialSpec['unit'],
                materialUnitFactor: $materialSpec['material_unit_factor'] ?? null,
                baseUnitFactor: $materialSpec['base_unit_factor'] ?? null,
                wastePercent: $materialSpec['waste_percent'] ?? '0.00',
                consumptionMode: $materialSpec['consumption_mode'] ?? 'per_unit',
            );
        }


        // --- etapa (modelo Eloquent, entrada da porta HEAD)
        $headStage = $fill(new TechnicalSheetStage(), [
            'company_id' => 1,
            'technical_sheet_version_id' => 901,
            'sequence' => $sequence,
            'productive_operation_id' => $operationSpec['id'] ?? null,
            'label' => $stageSpec['label'] ?? ('Etapa ' . $sequence),
            'setup_time_minutes' => array_key_exists('setup_time_minutes', $stageSpec)
                ? $stageSpec['setup_time_minutes']
                : '10.00',
            'setup_cost' => array_key_exists('setup_cost', $stageSpec) ? $stageSpec['setup_cost'] : '25.5000',
            'setup_cost_mode' => $stageSpec['setup_cost_mode'] ?? TechnicalSheetStage::SETUP_COST_MODE_STAGE,
            'run_time_minutes' => array_key_exists('run_time_minutes', $stageSpec)
                ? $stageSpec['run_time_minutes']
                : '1.0000',
            'is_outsourced' => $stageSpec['is_outsourced'] ?? false,
            'outsourced_cost' => $stageSpec['outsourced_cost'] ?? null,
            'outsourced_cost_basis' => $stageSpec['outsourced_cost_basis'] ?? null,
        ]);
        $headStage->setRelation('operation', $operationModel);
        $headStage->setRelation('resources', collect($headResourceLinks));
        $headStage->setRelation('materials', collect($headMaterialLinks));
        $headStages[] = $headStage;

        // --- etapa (composição, entrada da porta F1)
        $compositionStages[] = new CompositionStage(
            sourceStageId: 900 + $index,
            sequence: $sequence,
            label: $stageSpec['label'] ?? ('Etapa ' . $sequence),
            productiveOperationId: $operationSpec['id'] ?? null,
            runTimeMinutes: array_key_exists('run_time_minutes', $stageSpec)
                ? $stageSpec['run_time_minutes']
                : '1.0000',
            setupTimeMinutes: array_key_exists('setup_time_minutes', $stageSpec)
                ? $stageSpec['setup_time_minutes']
                : '10.00',
            setupCost: array_key_exists('setup_cost', $stageSpec) ? $stageSpec['setup_cost'] : '25.5000',
            setupCostMode: $stageSpec['setup_cost_mode'] ?? TechnicalSheetStage::SETUP_COST_MODE_STAGE,
            isOutsourced: $stageSpec['is_outsourced'] ?? false,
            outsourcedCost: $stageSpec['outsourced_cost'] ?? null,
            outsourcedCostBasis: $stageSpec['outsourced_cost_basis'] ?? null,
            materials: $compositionMaterialLinks,
            resources: $compositionResourceLinks,
        );
    }

    $version = $fill(new TechnicalSheetVersion(), [
        'id' => 901,
        'company_id' => 1,
        'technical_sheet_id' => 902,
        'version_number' => 1,
        'status' => 'active',
        'base_quantity' => '1000.0000',
        'base_unit' => $versionSpec['base_unit'],
        'commercial_unit_factor' => $versionSpec['commercial_unit_factor'] ?? null,
    ]);
    $version->setRelation('stages', collect($headStages));

    $item = $fill(new CatalogItem(), [
        'id' => 903,
        'company_id' => 1,
        'code' => 'IT-903',
        'name' => 'Item de verificação',
        'unit' => $itemSpec['unit'],
        'status' => $itemSpec['status'],
    ]);

    $composition = new TechnicalSheetCostComposition(
        sourceSheetId: 902,
        sourceVersionId: 901,
        sourceVersionNumber: 1,
        baseQuantity: '1000.0000',
        baseUnit: $versionSpec['base_unit'],
        commercialUnitFactor: $versionSpec['commercial_unit_factor'] ?? null,
        versionStatus: 'active',
        stages: $compositionStages,
    );

    return [
        'version' => $version,
        'item' => $item,
        'composition' => $composition,
        'insumos' => CostInsumoMap::fromRows($materialRows, $resourceRows, $operationRows),
    ];
};


// --------------------------------------------------------------------------
// Casos: os 15 códigos de R-16 + a base apta + os 3 desvios do R13-F1
// --------------------------------------------------------------------------

/** Etapa canônica apta (nada bloqueia). */
$baseStage = [
    'sequence' => 1,
    'operation' => ['id' => 71, 'name' => 'Impressão', 'status' => 'active'],
    'setup_time_minutes' => '10.00',
    'setup_cost' => '25.5000',
    'setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_STAGE,
    'run_time_minutes' => '1.0000',
    'is_outsourced' => false,
    'resources' => [[
        'id' => 11,
        'name' => 'Impressora offset',
        'status' => 'active',
        'is_primary' => true,
        'multiplicity' => '1.0000',
    ]],
    'materials' => [[
        'id' => 21,
        'name' => 'Papel couché',
        'status' => 'active',
        'material_unit' => 'kilogram',
        'unit' => 'kilogram',
        'material_unit_factor' => null,
        'base_unit_factor' => null,
    ]],
];

/** Versão/item canônicos aptos. */
$baseVersion = ['base_unit' => 'unit', 'commercial_unit_factor' => null];
$baseItem = ['unit' => 'unit', 'status' => CatalogItem::STATUS_ACTIVE];

$spec = static function (
    array $stageOverrides = [],
    array $versionOverrides = [],
    array $itemOverrides = [],
    bool $noStages = false
) use ($baseStage, $baseVersion, $baseItem): array {
    return [
        'version' => array_replace($baseVersion, $versionOverrides),
        'item' => array_replace($baseItem, $itemOverrides),
        'stages' => $noStages ? [] : [array_replace($baseStage, $stageOverrides)],
    ];
};

/** Caso com expectativa declarada (independente das duas implementações). */
$case = static function (string $id, string $rule, array $spec, array $codes, ?array $f1Codes = null): array {
    return [
        'id' => $id,
        'rule' => $rule,
        'spec' => $spec,
        'expect' => ['head' => $codes, 'f1' => $f1Codes ?? $codes],
    ];
};

$cases = [];

$cases[] = $case('C-01', 'version.no_stages', $spec(noStages: true), ['version.no_stages']);
$cases[] = $case(
    'C-02',
    'version.base_unit_mismatch',
    $spec(versionOverrides: ['base_unit' => 'kilogram']),
    ['version.base_unit_mismatch']
);
$cases[] = $case(
    'C-03',
    'version.commercial_unit_factor_missing',
    $spec(versionOverrides: ['base_unit' => 'kilogram'], itemOverrides: ['unit' => 'gram']),
    ['version.commercial_unit_factor_missing']
);
$cases[] = $case(
    'C-04',
    'item.inactive',
    $spec(itemOverrides: ['status' => 'inactive']),
    ['item.inactive']
);
$cases[] = $case(
    'C-05',
    'stage.operation_inactive',
    $spec(['operation' => ['id' => 71, 'name' => 'Impressão', 'status' => 'inactive']]),
    ['stage.operation_inactive']
);
$cases[] = $case(
    'C-06',
    'stage.setup_time_missing',
    $spec(['setup_time_minutes' => null]),
    ['stage.setup_time_missing']
);
$cases[] = $case(
    'C-07',
    'stage.setup_cost_missing',
    $spec(['setup_cost' => null]),
    ['stage.setup_cost_missing']
);
$cases[] = $case(
    'C-08',
    'stage.run_time_missing',
    $spec(['run_time_minutes' => null]),
    ['stage.run_time_missing']
);
$cases[] = $case(
    'C-09',
    'stage.primary_resource_missing',
    $spec(['resources' => [[
        'id' => 11,
        'name' => 'Impressora offset',
        'status' => 'active',
        'is_primary' => false,
    ]]]),
    ['stage.primary_resource_missing']
);
$cases[] = $case(
    'C-10',
    'stage.resource_inactive',
    $spec(['resources' => [[
        'id' => 11,
        'name' => 'Impressora offset',
        'status' => 'inactive',
        'is_primary' => true,
    ]]]),
    ['stage.resource_inactive']
);
$cases[] = $case(
    'C-11',
    'stage.material_inactive',
    $spec(['materials' => [[
        'id' => 21,
        'name' => 'Papel couché',
        'status' => 'inactive',
        'material_unit' => 'kilogram',
        'unit' => 'kilogram',
    ]]]),
    ['stage.material_inactive']
);
$cases[] = $case(
    'C-12',
    'material.material_unit_factor_missing',
    $spec(['materials' => [[
        'id' => 21,
        'name' => 'Papel couché',
        'status' => 'active',
        'material_unit' => 'kilogram',
        'unit' => 'unit',
    ]]]),
    ['material.material_unit_factor_missing']
);
$cases[] = $case(
    'C-13',
    'material.base_unit_factor_missing',
    $spec(
        ['materials' => [[
            'id' => 21,
            'name' => 'Papel couché',
            'status' => 'active',
            'material_unit' => 'gram',
            'unit' => 'gram',
        ]]],
        ['base_unit' => 'kilogram'],
        ['unit' => 'kilogram']
    ),
    ['material.base_unit_factor_missing']
);
$cases[] = $case(
    'C-14',
    'outsourced.cost_missing',
    $spec([
        'is_outsourced' => true,
        'outsourced_cost' => null,
        'outsourced_cost_basis' => TechnicalSheetStage::OUTSOURCED_BASIS_PER_UNIT,
        'resources' => [],
    ]),
    ['outsourced.cost_missing']
);
$cases[] = $case(
    'C-15',
    'outsourced.basis_missing',
    $spec([
        'is_outsourced' => true,
        'outsourced_cost' => '10.0000',
        'outsourced_cost_basis' => null,
        'resources' => [],
    ]),
    ['outsourced.basis_missing']
);
$cases[] = $case('C-16', '(nenhuma pendência)', $spec(), []);


// Desvios conhecidos do GRAF-BASE-04.R13-F1 §2 (cobrança da preparação):
// modalidade `resource` não exige o `setup_cost` declarado, e
// `stage_plus_resource` ganhou texto próprio. Nada além disso pode divergir.

$cases[] = $case(
    'C-17',
    'stage.setup_cost_missing × modalidade resource',
    $spec(['setup_cost' => null, 'setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_RESOURCE]),
    ['stage.setup_cost_missing'],
    []
);
$cases[] = $case(
    'C-18',
    'stage.setup_cost_missing × modalidade stage_plus_resource',
    $spec([
        'setup_cost' => null,
        'setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_STAGE_PLUS_RESOURCE,
    ]),
    ['stage.setup_cost_missing']
);
$cases[] = $case(
    'C-19',
    'stage.setup_cost_missing × modalidade legada (ausente)',
    $spec(['setup_cost' => null, 'setup_cost_mode' => null]),
    ['stage.setup_cost_missing']
);

// Ordem e composição de múltiplos bloqueios (inclui mais de uma etapa).
$cases[] = $case(
    'C-20',
    'ordem com múltiplos bloqueios em duas etapas',
    [
        'version' => array_replace($baseVersion, ['base_unit' => 'kilogram']),
        'item' => array_replace($baseItem, ['unit' => 'thousand', 'status' => 'inactive']),
        'stages' => [
            array_replace($baseStage, [
                'setup_time_minutes' => null,
                'operation' => ['id' => 71, 'name' => 'Impressão', 'status' => 'inactive'],
            ]),
            array_replace($baseStage, [
                'sequence' => 2,
                'operation' => ['id' => 72, 'name' => 'Acabamento', 'status' => 'active'],
                'run_time_minutes' => null,
                'setup_cost' => '0.0000',
                'resources' => [],
                'materials' => [[
                    'id' => 22,
                    'name' => 'Tinta',
                    'status' => 'inactive',
                    'material_unit' => 'gram',
                    'unit' => 'gram',
                ]],
            ]),
        ],
    ],
    [
        'version.base_unit_mismatch',
        'item.inactive',
        'stage.operation_inactive',
        'stage.setup_time_missing',
        'stage.run_time_missing',
        'stage.primary_resource_missing',
        'stage.material_inactive',
        'material.base_unit_factor_missing',
    ]
);

// --------------------------------------------------------------------------
// Execução
// --------------------------------------------------------------------------

$head = new HeadTechnicalSheetReadinessService();
$f1 = new TechnicalSheetReadinessService(
    new TechnicalSheetCostCompositionProjector(),
    new TechnicalSheetCostInsumoResolver()
);

$codesOf = static fn (array $result): array => array_map(
    static fn (array $blocker): string => $blocker['code'],
    $result['blockers']
);

/**
 * Classifica uma divergência: só o `stage.setup_cost_missing` pode mudar (e
 * apenas quando alguma etapa declara `setup_cost` ausente).
 *
 * @param  array<string, mixed>  $spec
 */
$classify = static function (array $headResult, array $f1Result, array $spec): string {
    $withoutSetupCostRule = static fn (array $result): array => array_values(array_filter(
        $result['blockers'],
        static fn (array $blocker): bool => $blocker['code'] !== 'stage.setup_cost_missing'
    ));

    if ($withoutSetupCostRule($headResult) !== $withoutSetupCostRule($f1Result)) {
        return 'unexplained';
    }

    $hasUndeclaredSetupCost = false;

    foreach ($spec['stages'] as $stageSpec) {
        if (array_key_exists('setup_cost', $stageSpec) && $stageSpec['setup_cost'] === null) {
            $hasUndeclaredSetupCost = true;
        }
    }

    return $hasUndeclaredSetupCost ? 'explained_by_r13_f1_setup_cost_mode' : 'unexplained';
};

/** @var array{total: int, last: string|null} $before */
$before = (array) DB::table('technical_sheet_versions')
    ->selectRaw('count(*) as total, max(updated_at) as last')
    ->first();


/** @var list<array<string, mixed>> $rows */
$rows = [];

foreach ($cases as $caseDef) {
    $built = $buildCase($caseDef['spec']);

    $headResult = $head->evaluate($built['version'], $built['item']);
    $f1Result = $f1->evaluateComposition(
        $built['composition'],
        $built['version'],
        $built['item'],
        $built['insumos']
    );

    $codesHead = $codesOf($headResult);
    $codesF1 = $codesOf($f1Result);

    $identical = $headResult === $f1Result;

    $rows[] = [
        'id' => $caseDef['id'],
        'rule' => $caseDef['rule'],
        'identical' => $identical,
        'classification' => $identical ? 'identical' : $classify($headResult, $f1Result, $caseDef['spec']),
        'expectation_met' => $codesHead === $caseDef['expect']['head']
            && $codesF1 === $caseDef['expect']['f1'],
        'expected_head' => $caseDef['expect']['head'],
        'expected_f1' => $caseDef['expect']['f1'],
        'head' => ['ready' => $headResult['ready'], 'codes' => $codesHead],
        'f1' => ['ready' => $f1Result['ready'], 'codes' => $codesF1],
        'messages_equal' => array_column($headResult['blockers'], 'message')
            === array_column($f1Result['blockers'], 'message'),
        'paths_equal' => array_column($headResult['blockers'], 'path')
            === array_column($f1Result['blockers'], 'path'),
    ];
}

$statements = array_values(array_unique($statements));

$nonSelect = array_values(array_filter(
    $statements,
    static fn (string $sql): bool => !preg_match('/^\s*(select|set\s+session)\b/i', $sql)
));

/** @var array{total: int, last: string|null} $after */
$after = (array) DB::table('technical_sheet_versions')
    ->selectRaw('count(*) as total, max(updated_at) as last')
    ->first();

$summary = [
    'cases' => count($rows),
    'identical' => count(array_filter($rows, static fn (array $row): bool => $row['identical'] === true)),
    'explained_by_r13_f1_setup_cost_mode' => count(array_filter(
        $rows,
        static fn (array $row): bool => $row['classification'] === 'explained_by_r13_f1_setup_cost_mode'
    )),
    'unexplained' => count(array_filter(
        $rows,
        static fn (array $row): bool => $row['classification'] === 'unexplained'
    )),
    'expectations_met' => count(array_filter($rows, static fn (array $row): bool => $row['expectation_met'] === true)),
];

$coveredRules = array_values(array_unique(array_merge(
    ...array_map(static fn (array $row): array => $row['head']['codes'], $rows)
)));

$report = [
    'suite' => 'GRAF-COM-B1-F1-02 — diferencial regra por regra do R-16 (memória, sem escrita)',
    'environment' => [
        'app_env' => app()->environment(),
        'db_database' => DB::connection()->getDatabaseName(),
        'mode' => 'in-memory (nenhum modelo persistido; nenhuma escrita)',
    ],
    'summary' => $summary,
    'verdict' => [
        'rules_equivalent' => $summary['unexplained'] === 0,
        'expectations_independently_confirmed' => $summary['expectations_met'] === $summary['cases'],
        'database_untouched' => $nonSelect === [] && $before === $after,
        'approved' => $summary['unexplained'] === 0
            && $summary['expectations_met'] === $summary['cases']
            && $nonSelect === []
            && $before === $after,
    ],
    'rules_exercised' => $coveredRules,
    'database' => [
        'statements_distinct' => $statements,
        'statements_total' => count($statements),
        'non_select_statements' => $nonSelect,
        'versions_before' => $before,
        'versions_after' => $after,
        'snapshot_unchanged' => $before === $after,
    ],
    'cases' => $rows,
];

echo json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), PHP_EOL;

