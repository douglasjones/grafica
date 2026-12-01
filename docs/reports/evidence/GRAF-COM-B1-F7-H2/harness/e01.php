<?php

/**
 * SPEC GRAF-COM-B1-F7 / portão **H2** — **E-01**: dados controlados do cenário.
 *
 * Objetivo: criar, **no banco descartável de testes**, um item de catálogo com
 * ficha técnica ativa e apta, material e recurso com custo, **uma regra de custo
 * ativa** compatível com a E-01, uma configuração de item e uma política de
 * precificação com versão. Nada além disso é criado e nada é apagado.
 *
 * Caminho de escrita (o oficial, não `insert` cru):
 *
 *   `TechnicalSheetService::create` → `changeVersionStatus('active')` (portão
 *   R-16 real: se a ficha não estiver apta, a ativação é recusada e a E-01 não
 *   fecha) → `ItemConfigurationService::create` → `ItemCostEffectRule::create`
 *   (a regra **não** tem serviço de escrita em L2 — `CostRuleValidator` é da
 *   F4-HTTP, não iniciada) → `PricingPolicyService::create`.
 *
 * O item tem unidade comercial `thousand` e a ficha sai em `unit` com fator
 * comercial 1000: é o caminho que exercita a conversão comercial de ponta a
 * ponta (§4.12.2 / C7) sem depender de medida (nenhuma condição por medida é
 * usada pela regra da E-01).
 *
 * Saída: `e01-manifest.json` em `OUT_DIR` (todas as entradas numéricas do
 * cenário + identificadores) e um JSON de resumo no stdout.
 */

declare(strict_types=1);

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Services\ItemConfigurationService;
use App\Modules\Commercial\Services\PricingPolicyService;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;


require __DIR__ . '/bootstrap.php';

/**
 * Entradas **declaradas** do cenário E-01 (§19.1).
 *
 * São entradas, não resultados: nenhuma delas é "o preço do produto" — o markup
 * é fixture por decisão de contrato (`H-01` / `P-B1-11`).
 */
$inputs = [
    // Comercial
    'quantity' => '2000',
    'base_quantity' => '1000',
    'base_unit' => 'unit',
    'item_unit' => 'thousand',
    'commercial_unit_factor' => '1000',
    // Material (custo por unidade, já na unidade do material)
    'material_reference_cost' => '10.0000',
    'material_link_quantity' => '0.2500',
    'material_waste_percent' => '10.0000',
    'material_unit' => 'unit',
    'material_link_unit' => 'unit',
    // Recurso e etapa
    'resource_hourly_cost' => '90.0000',
    'resource_fixed_setup_cost' => '12.5000',
    'resource_multiplicity' => '1',
    'stage_setup_time_minutes' => '20.0000',
    'stage_run_time_minutes' => '0.5000',
    'stage_setup_cost' => '30.0000',
    'stage_setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_STAGE,
    // Regra de custo (E-01)
    'rule_value_quantity' => '0.3000',
    'rule_consumption_source' => CostRuleVocabulary::CONSUMPTION_FIXED,
    // Precificação (fixture de homologação, não regra de negócio)
    'markup_default_percent' => '12.5000',
    'markup_item_percent' => '20.0000',
    'currency' => 'BRL',
];

$runId = (string) (getenv('E01_RUN_ID') ?: date('Ymd\THis'));
$label = 'E-01 H2 ' . $runId;

$before = f7h2_counts();
f7h2_log(sprintf(
    'run=%s empresas=%d snapshots_custo=%d snapshots_preco=%d',
    $runId,
    $before['companies'],
    $before['quote_item_cost_snapshots'],
    $before['quote_item_price_snapshots']
));

$request = Request::create('/api/v1/commercial/e01-h2', 'POST', [], [], [], [
    'HTTP_ACCEPT' => 'application/json',
]);


// ── Empresa, grupo, ator e concessões ────────────────────────────────────────
$plan = Plan::query()->firstOrCreate(
    ['slug' => 'basic'],
    [
        'name' => 'basic',
        'description' => 'Plano de teste: basic',
        'max_users' => null,
        'price_monthly' => 0,
        'is_active' => true,
    ]
);

$company = Company::create([
    'name' => $label,
    'cnpj' => substr(str_pad((string) random_int(0, 99999999999999), 14, '0', STR_PAD_LEFT), 0, 14),
    'plan_id' => (int) $plan->id,
    'status' => 'active',
    'settings' => [],
]);

$group = Group::create([
    'company_id' => (int) $company->id,
    'name' => 'Gestor E-01 ' . $runId,
    'description' => 'Grupo do ator controlado da homologação H2.',
    'is_active' => true,
]);

$user = User::create([
    'company_id' => (int) $company->id,
    'group_id' => (int) $group->id,
    'name' => 'Ator E-01 ' . $runId,
    'email' => 'e01-h2-' . $runId . '-' . bin2hex(random_bytes(3)) . '@example.test',
    'password' => Hash::make('Password#123'),
    'role' => 'admin',
    'status' => 'active',
]);

UserCompanyAccess::create([
    'user_id' => (int) $user->id,
    'company_id' => (int) $company->id,
    'role' => 'admin',
    'is_active' => true,
    'is_default' => true,
]);

$grants = [];

foreach (['commercial.configurations', 'commercial.cost_rules', 'commercial.pricing_policies'] as $slug) {
    $module = Module::query()->where('slug', $slug)->first();

    if ($module === null) {
        $grants[$slug] = null;
        f7h2_log('módulo ausente no catálogo (não concedido): ' . $slug);

        continue;
    }

    GroupModulePermission::create([
        'company_id' => (int) $company->id,
        'group_id' => (int) $group->id,
        'module_id' => (int) $module->id,
        'can_view' => true,
        'can_create' => true,
        'can_update' => true,
        'can_delete' => false,
    ]);

    $grants[$slug] = (int) $module->id;
}

f7h2_log(sprintf(
    'empresa=%d grupo=%d ator=%d concessoes=%s',
    $company->id,
    $group->id,
    $user->id,
    json_encode($grants)
));


// ── Insumos: material, recurso e operação ────────────────────────────────────
$materialCategory = MaterialCategory::create([
    'company_id' => (int) $company->id,
    'name' => 'Categoria E-01 ' . $runId,
    'status' => MaterialCategory::STATUS_ACTIVE,
]);

$material = Material::create([
    'company_id' => (int) $company->id,
    'material_category_id' => (int) $materialCategory->id,
    'code' => 'MAT-E01-' . $runId,
    'name' => 'Material E-01 ' . $runId,
    'unit' => $inputs['material_unit'],
    'type' => Material::TYPE_PAPER,
    'reference_cost' => $inputs['material_reference_cost'],
    'cost_updated_at' => '2026-11-13',
    'status' => Material::STATUS_ACTIVE,
]);

$process = ProductiveProcess::create([
    'company_id' => (int) $company->id,
    'code' => 'PROC-E01-' . $runId,
    'name' => 'Processo E-01 ' . $runId,
    'description' => 'Processo do cenário controlado de H2.',
    'sequence' => 1,
    'status' => ProductiveProcess::STATUS_ACTIVE,
]);

$operation = ProductiveOperation::create([
    'company_id' => (int) $company->id,
    'productive_process_id' => (int) $process->id,
    'code' => 'OP-E01-' . $runId,
    'name' => 'Impressão E-01 ' . $runId,
    'description' => 'Operação do cenário controlado de H2.',
    'sequence' => 1,
    'setup_time_minutes' => 10,
    'run_time_minutes' => 1.5,
    'status' => ProductiveOperation::STATUS_ACTIVE,
]);

$resource = ProductiveResource::create([
    'company_id' => (int) $company->id,
    'code' => 'REC-E01-' . $runId,
    'name' => 'Impressora E-01 ' . $runId,
    'type' => ProductiveResource::TYPE_LARGE_FORMAT,
    'capacity_per_hour' => 30,
    'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
    'nominal_speed' => 30,
    'speed_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
    'setup_time_minutes' => 15,
    'hourly_cost' => $inputs['resource_hourly_cost'],
    'fixed_setup_cost' => $inputs['resource_fixed_setup_cost'],
    'cost_updated_at' => '2026-11-13',
    'status' => ProductiveResource::STATUS_ACTIVE,
]);

// ── Item de catálogo ─────────────────────────────────────────────────────────
$catalogCategory = CatalogCategory::create([
    'company_id' => (int) $company->id,
    'name' => 'Categoria E-01 ' . $runId,
    'description' => 'Categoria do item controlado de H2.',
    'status' => CatalogCategory::STATUS_ACTIVE,
]);

$item = CatalogItem::create([
    'company_id' => (int) $company->id,
    'catalog_category_id' => (int) $catalogCategory->id,
    'code' => 'ITEM-E01-' . $runId,
    'name' => 'Placa E-01 ' . $runId,
    'description' => 'Item do cenário controlado de H2.',
    'modality' => CatalogItem::MODALITY_STANDARDIZED,
    'unit' => $inputs['item_unit'],
    'status' => CatalogItem::STATUS_ACTIVE,
]);

f7h2_log(sprintf(
    'material=%d recurso=%d operacao=%d item=%d',
    $material->id,
    $resource->id,
    $operation->id,
    $item->id
));


// ── Ficha técnica (versão ativa e apta) ─────────────────────────────────────
/** @var TechnicalSheetService $sheets */
$sheets = app(TechnicalSheetService::class);

$sheet = $sheets->create(
    (int) $company->id,
    [
        'catalog_item_id' => (int) $item->id,
        'code' => 'FT-E01-' . $runId,
        'name' => 'Ficha E-01 ' . $runId,
        'notes' => 'Ficha do cenário controlado de H2 (E-01).',
        'version' => [
            'base_quantity' => (int) $inputs['base_quantity'],
            'base_unit' => $inputs['base_unit'],
            'commercial_unit_factor' => $inputs['commercial_unit_factor'],
            'effective_from' => '2026-11-13',
            'notes' => 'Versão do cenário controlado de H2.',
            'variables' => [],
            'stages' => [
                [
                    'sequence' => 1,
                    'label' => 'Impressão',
                    'productive_operation_id' => (int) $operation->id,
                    'setup_time_minutes' => $inputs['stage_setup_time_minutes'],
                    'setup_cost' => $inputs['stage_setup_cost'],
                    'setup_cost_mode' => $inputs['stage_setup_cost_mode'],
                    'run_time_minutes' => $inputs['stage_run_time_minutes'],
                    'is_outsourced' => false,
                    'resources' => [
                        [
                            'productive_resource_id' => (int) $resource->id,
                            'quantity' => $inputs['resource_multiplicity'],
                            'is_primary' => true,
                        ],
                    ],
                    'materials' => [
                        [
                            'material_id' => (int) $material->id,
                            'consumption_mode' => TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_UNIT,
                            'quantity' => $inputs['material_link_quantity'],
                            'unit' => $inputs['material_link_unit'],
                            'waste_percent' => $inputs['material_waste_percent'],
                        ],
                    ],
                ],
            ],
        ],
    ],
    (int) $user->id,
    $request
);

$version = TechnicalSheetVersion::query()
    ->where('technical_sheet_id', $sheet->id)
    ->orderBy('version')
    ->firstOrFail();

$stage = TechnicalSheetStage::query()
    ->where('technical_sheet_version_id', $version->id)
    ->orderBy('sequence')
    ->firstOrFail();

$materialLink = TechnicalSheetStageMaterial::query()
    ->where('technical_sheet_stage_id', $stage->id)
    ->firstOrFail();

// Ativação pelo **portão real**: ficha inapta não ativa, e a E-01 depende disso.
$activation = $sheets->changeVersionStatus(
    (int) $company->id,
    (int) $sheet->id,
    (int) $version->id,
    TechnicalSheetVersion::STATUS_ACTIVE,
    (int) $user->id,
    $request
);

$version->refresh();

f7h2_log(sprintf(
    'ficha=%d versao=%d etapa=%d vinculo_material=%d ativacao=%s status=%s',
    $sheet->id,
    $version->id,
    $stage->id,
    $materialLink->id,
    json_encode(array_keys($activation)),
    (string) $version->status
));


// ── Regra de custo ativa (E-01: consumo fixo por unidade) ───────────────────
$rule = ItemCostEffectRule::create([
    'company_id' => (int) $company->id,
    'catalog_item_id' => (int) $item->id,
    'technical_sheet_version_id' => (int) $version->id,
    'code' => 'RL-E01-' . $runId,
    'name' => 'Consumo fixo E-01 ' . $runId,
    'is_active' => true,
    'precedence' => 1,
    'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
    'effect_type' => CostRuleVocabulary::EFFECT_SET_MATERIAL_CONSUMPTION,
    'target_material_link_id' => (int) $materialLink->id,
    'consumption_source' => $inputs['rule_consumption_source'],
    'value_quantity' => $inputs['rule_value_quantity'],
    'created_by' => (int) $user->id,
    'updated_by' => (int) $user->id,
]);

// ── Configuração do item (resolve a versão ativa sozinha) ───────────────────
/** @var ItemConfigurationService $configurations */
$configurations = app(ItemConfigurationService::class);

$configuration = $configurations->create(
    (int) $company->id,
    [
        'catalog_item_id' => (int) $item->id,
        'choices' => [],
    ],
    (int) $user->id,
    $request
);

f7h2_log(sprintf(
    'regra=%d precedencia=%d configuracao=%d versao_da_configuracao=%d',
    $rule->id,
    $rule->precedence,
    $configuration->id,
    $configuration->technical_sheet_version_id
));

// ── Política de precificação (markup é fixture de homologação) ─────────────
/** @var PricingPolicyService $policies */
$policies = app(PricingPolicyService::class);

$policyResult = $policies->create(
    (int) $company->id,
    'Política E-01 ' . $runId,
    [
        'default_markup_percent' => $inputs['markup_default_percent'],
        'item_markups' => [
            [
                'catalog_item_id' => (int) $item->id,
                'markup_percent' => $inputs['markup_item_percent'],
            ],
        ],
    ],
    (int) $user->id,
    $request
);

$policyRow = f7h2_rows(
    'SELECT id, name FROM pricing_policies WHERE company_id = ? ORDER BY id DESC LIMIT 1',
    [(int) $company->id]
)[0];

$versionRow = f7h2_rows(
    'SELECT id, version, default_markup_percent, policy_hash FROM pricing_policy_versions WHERE pricing_policy_id = ? ORDER BY version DESC LIMIT 1',
    [(int) $policyRow['id']]
)[0];

f7h2_log(sprintf(
    'politica=%d versao=%s markup_padrao=%s hash=%s chaves_retorno=%s',
    $policyRow['id'],
    $versionRow['version'],
    $versionRow['default_markup_percent'],
    substr((string) $versionRow['policy_hash'], 0, 12) . '...',
    json_encode(array_keys($policyResult))
));


// ── Manifesto ───────────────────────────────────────────────────────────────
$manifest = [
    'spec' => 'GRAF-COM-B1-F7 / H2 — E-01',
    'run_id' => $runId,
    'environment' => f7h2_environment(),
    'ids' => [
        'company_id' => (int) $company->id,
        'group_id' => (int) $group->id,
        'user_id' => (int) $user->id,
        'plan_id' => (int) $plan->id,
        'material_category_id' => (int) $materialCategory->id,
        'material_id' => (int) $material->id,
        'productive_process_id' => (int) $process->id,
        'productive_operation_id' => (int) $operation->id,
        'productive_resource_id' => (int) $resource->id,
        'catalog_category_id' => (int) $catalogCategory->id,
        'catalog_item_id' => (int) $item->id,
        'technical_sheet_id' => (int) $sheet->id,
        'technical_sheet_version_id' => (int) $version->id,
        'technical_sheet_stage_id' => (int) $stage->id,
        'technical_sheet_stage_material_id' => (int) $materialLink->id,
        'item_cost_effect_rule_id' => (int) $rule->id,
        'quote_item_configuration_id' => (int) $configuration->id,
        'pricing_policy_id' => (int) $policyRow['id'],
        'pricing_policy_version_id' => (int) $versionRow['id'],
    ],
    'module_grants' => $grants,
    'inputs' => $inputs,
    'persisted' => [
        'version_status' => (string) $version->status,
        'stage_setup_cost_mode' => (string) $stage->setup_cost_mode,
        'stage_setup_cost' => (string) $stage->setup_cost,
        'stage_run_time_minutes' => (string) $stage->run_time_minutes,
        'stage_setup_time_minutes' => (string) $stage->setup_time_minutes,
        'material_link_consumption_mode' => (string) $materialLink->consumption_mode,
        'material_link_quantity' => (string) $materialLink->quantity,
        'material_link_waste_percent' => (string) $materialLink->waste_percent,
        'policy_version' => (int) $versionRow['version'],
        'policy_hash' => (string) $versionRow['policy_hash'],
        'policy_default_markup_percent' => (string) $versionRow['default_markup_percent'],
    ],
    'counts_before' => $before,
    'counts_after' => f7h2_counts(),
    'created_at' => date('c'),
];

f7h2_write_json('e01-manifest.json', $manifest);

echo json_encode([
    'ok' => true,
    'manifest' => 'e01-manifest.json',
    'ids' => $manifest['ids'],
    'persisted' => $manifest['persisted'],
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n";

