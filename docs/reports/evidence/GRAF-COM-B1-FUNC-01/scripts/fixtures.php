<?php

/**
 * SPEC GRAF-COM-B1-FUNC-01 — fixtures descartáveis da validação funcional.
 *
 * Nada aqui é insert cru no que o produto cria: empresa, perfil, usuário,
 * vínculo e item usam Eloquent (mesmo padrão das suítes) e a ficha técnica usa
 * `TechnicalSheetService::create` — o caminho oficial. Só a **ativação** da
 * versão e o rascunho v2 são escritos direto, como faz `BuildsItemCostFixtures`
 * (o portão de aptidão é objeto de outra suíte e não interessa aqui).
 */

declare(strict_types=1);

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Cpanel\Models\Plan;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Support\CostRuleVocabulary;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\Permissions\Models\GroupModulePermission;
use App\Modules\Permissions\Models\Module;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use Illuminate\Http\Request;

require __DIR__ . '/bootstrap.php';

const QA_PASSWORD = 'Password#123';

function qaCompany(string $label, string $cnpj, int $planId): Company
{
    return Company::create([
        'name' => $label,
        'cnpj' => $cnpj,
        'plan_id' => $planId,
        'status' => 'active',
        'settings' => [],
    ]);
}

function qaUser(Company $company, Group $group, string $label, string $slug): User
{
    $user = User::create([
        'company_id' => $company->id,
        'group_id' => $group->id,
        'name' => 'FUNC-01 ' . $label,
        'email' => 'func01-' . $slug . '-' . uniqid() . '@example.com',
        'password' => Hash::make(QA_PASSWORD),
        'role' => 'admin',
        'status' => 'active',
    ]);

    UserCompanyAccess::create([
        'user_id' => $user->id,
        'company_id' => $company->id,
        'role' => 'admin',
        'is_active' => true,
        'is_default' => true,
    ]);

    return $user;
}

/**
 * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
 */
function qaGrant(Company $company, Group $group, Module $module, array $abilities): void
{
    GroupModulePermission::create([
        'company_id' => $company->id,
        'group_id' => $group->id,
        'module_id' => $module->id,
        'can_view' => (bool) ($abilities['view'] ?? false),
        'can_create' => (bool) ($abilities['create'] ?? false),
        'can_update' => (bool) ($abilities['update'] ?? false),
        'can_delete' => (bool) ($abilities['delete'] ?? false),
    ]);
}


function qaCategory(Company $company): CatalogCategory
{
    return CatalogCategory::create([
        'company_id' => $company->id,
        'name' => 'Impressos FUNC-01',
        'description' => 'Categoria descartável da validação funcional B1.',
        'status' => CatalogCategory::STATUS_ACTIVE,
    ]);
}

function qaItem(Company $company, CatalogCategory $category, string $code): CatalogItem
{
    return CatalogItem::create([
        'company_id' => $company->id,
        'catalog_category_id' => $category->id,
        'code' => $code,
        'name' => 'Placa ' . $code,
        'description' => 'Item descartável da validação funcional B1.',
        'modality' => CatalogItem::MODALITY_STANDARDIZED,
        'unit' => CatalogItem::UNIT_THOUSAND,
        'status' => CatalogItem::STATUS_ACTIVE,
    ]);
}

function qaAttribute(Company $company, CatalogItem $item, string $name, string $type, bool $required, int $position): CatalogItemAttribute
{
    return CatalogItemAttribute::create([
        'company_id' => $company->id,
        'catalog_item_id' => $item->id,
        'name' => $name,
        'is_required' => $required,
        'value_type' => $type,
        'position' => $position,
    ]);
}

function qaOption(Company $company, CatalogItemAttribute $attribute, string $value, int $position): CatalogAttributeOption
{
    return CatalogAttributeOption::create([
        'company_id' => $company->id,
        'catalog_item_attribute_id' => $attribute->id,
        'value' => $value,
        'position' => $position,
    ]);
}

function qaMaterial(Company $company, string $code, string $referenceCost): Material
{
    $category = MaterialCategory::query()->firstOrCreate(
        ['company_id' => $company->id, 'name' => 'Categoria FUNC-01'],
        ['status' => MaterialCategory::STATUS_ACTIVE]
    );

    return Material::create([
        'company_id' => $company->id,
        'material_category_id' => $category->id,
        'code' => $code,
        'name' => 'Chapa ' . $code,
        'unit' => Material::UNIT_SHEET,
        'type' => Material::TYPE_PAPER,
        'reference_cost' => $referenceCost,
        'cost_updated_at' => '2026-10-01',
        'status' => Material::STATUS_ACTIVE,
    ]);
}

function qaResource(Company $company, string $code, string $hourlyCost): ProductiveResource
{
    return ProductiveResource::create([
        'company_id' => $company->id,
        'code' => $code,
        'name' => 'Impressora ' . $code,
        'type' => ProductiveResource::TYPE_LARGE_FORMAT,
        'capacity_per_hour' => 30,
        'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
        'nominal_speed' => 30,
        'speed_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
        'setup_time_minutes' => 15,
        'hourly_cost' => $hourlyCost,
        'fixed_setup_cost' => '50',
        'cost_updated_at' => '2026-10-01',
        'status' => ProductiveResource::STATUS_ACTIVE,
    ]);
}

function qaOperation(Company $company, string $code): ProductiveOperation
{
    $process = ProductiveProcess::create([
        'company_id' => $company->id,
        'code' => 'PROC-' . $code,
        'name' => 'Processo ' . $code,
        'description' => 'Processo descartável da validação funcional B1.',
        'sequence' => 1,
        'status' => ProductiveProcess::STATUS_ACTIVE,
    ]);

    return ProductiveOperation::create([
        'company_id' => $company->id,
        'productive_process_id' => $process->id,
        'code' => 'OP-' . $code,
        'name' => 'Impressão ' . $code,
        'description' => 'Operação descartável da validação funcional B1.',
        'sequence' => 1,
        'setup_time_minutes' => 10,
        'run_time_minutes' => 1.5,
        'status' => ProductiveOperation::STATUS_ACTIVE,
    ]);
}


/**
 * Ficha com versão ativa (números homologados do 04.C1: R$ 85,50/folha,
 * 0,002 folha/peça, fator 1.000, 10% de perda, R$ 120/h, 0,5 min/peça,
 * 15 min de preparação e R$ 20,00 por lote) mais um rascunho v2 — para que
 * "versão ativa" nunca se confunda com "última versão".
 *
 * @return array{sheet: TechnicalSheet, version: TechnicalSheetVersion, draft: TechnicalSheetVersion, stage: TechnicalSheetStage, materialLink: TechnicalSheetStageMaterial}
 */
function qaSheet(
    Company $company,
    User $user,
    CatalogItem $item,
    ProductiveOperation $operation,
    ProductiveResource $resource,
    Material $material,
    string $code
): array {
    $sheet = app(TechnicalSheetService::class)->create(
        (int) $company->id,
        [
            'catalog_item_id' => (int) $item->id,
            'code' => $code,
            'name' => 'Ficha ' . $code,
            'notes' => 'Ficha descartável da validação funcional B1.',
            'version' => [
                'base_quantity' => 1000,
                'base_unit' => CatalogItem::UNIT_THOUSAND,
                'effective_from' => '2026-11-09',
                'notes' => 'Versão FUNC-01.',
                'variables' => [],
                'stages' => [[
                    'sequence' => 1,
                    'label' => 'Impressão',
                    'productive_operation_id' => (int) $operation->id,
                    'setup_time_minutes' => 15,
                    'setup_cost' => 20,
                    'run_time_minutes' => 0.5,
                    'is_outsourced' => false,
                    'resources' => [[
                        'productive_resource_id' => (int) $resource->id,
                        'quantity' => 1,
                        'is_primary' => true,
                    ]],
                    'materials' => [[
                        'material_id' => (int) $material->id,
                        'consumption_mode' => TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_UNIT,
                        'quantity' => 0.002,
                        'unit' => Material::UNIT_SHEET,
                        'base_unit_factor' => 1000,
                        'waste_percent' => 10,
                    ]],
                ]],
            ],
        ],
        (int) $user->id,
        Request::create('/api/v1/technical-sheets', 'POST')
    );

    $version = TechnicalSheetVersion::query()
        ->where('technical_sheet_id', $sheet->id)
        ->orderBy('version')
        ->firstOrFail();

    TechnicalSheetVersion::query()->where('id', $version->id)->update([
        'status' => TechnicalSheetVersion::STATUS_ACTIVE,
        'active_guard' => 1,
        'draft_guard' => null,
        'activated_at' => now(),
        'activated_by' => (int) $user->id,
    ]);

    $draft = TechnicalSheetVersion::create([
        'company_id' => $company->id,
        'technical_sheet_id' => $sheet->id,
        'version' => 2,
        'status' => TechnicalSheetVersion::STATUS_DRAFT,
        'active_guard' => null,
        'draft_guard' => 1,
        'base_quantity' => 1000,
        'base_unit' => CatalogItem::UNIT_THOUSAND,
        'commercial_unit_factor' => null,
        'effective_from' => null,
        'notes' => 'Rascunho FUNC-01 (nunca deve ser pinado).',
        'activated_at' => null,
        'activated_by' => null,
        'inactivated_at' => null,
        'inactivated_by' => null,
        'created_by' => (int) $user->id,
        'updated_by' => (int) $user->id,
    ]);

    TechnicalSheet::query()->where('id', $sheet->id)->update(['last_version_number' => 2]);

    $stage = TechnicalSheetStage::query()
        ->where('technical_sheet_version_id', $version->id)
        ->orderBy('sequence')
        ->orderBy('id')
        ->firstOrFail();

    $link = TechnicalSheetStageMaterial::query()
        ->where('technical_sheet_stage_id', $stage->id)
        ->firstOrFail();

    return [
        'sheet' => $sheet->refresh(),
        'version' => $version->refresh(),
        'draft' => $draft,
        'stage' => $stage,
        'materialLink' => $link,
    ];
}


// ---------------------------------------------------------------- execução

$plan = Plan::query()->orderBy('id')->first();

if ($plan === null) {
    fwrite(STDERR, "ABORT: nenhum plano cadastrado na base de testes.\n");
    exit(9);
}

$module = Module::query()->where('slug', 'commercial.configurations')->first();

if ($module === null) {
    fwrite(STDERR, "ABORT: funcionalidade commercial.configurations ausente.\n");
    exit(9);
}

$companyA = qaCompany('FUNC-01 Alfa', '99900000000001', (int) $plan->id);
$companyB = qaCompany('FUNC-01 Beta', '99900000000002', (int) $plan->id);

$groupAdminA = Group::create(['company_id' => $companyA->id, 'name' => 'FUNC-01 Admin Alf', 'is_active' => true]);
$groupViewA = Group::create(['company_id' => $companyA->id, 'name' => 'FUNC-01 Leitura Al', 'is_active' => true]);
$groupNoneA = Group::create(['company_id' => $companyA->id, 'name' => 'FUNC-01 Nenhum Al', 'is_active' => true]);
$groupAdminB = Group::create(['company_id' => $companyB->id, 'name' => 'FUNC-01 Admin Bet', 'is_active' => true]);

$adminA = qaUser($companyA, $groupAdminA, 'Admin Alfa', 'admin-alfa');
$viewOnlyA = qaUser($companyA, $groupViewA, 'Leitura Alfa', 'view-alfa');
$noneA = qaUser($companyA, $groupNoneA, 'Sem permissão Alfa', 'none-alfa');
$adminB = qaUser($companyB, $groupAdminB, 'Admin Beta', 'admin-beta');

qaGrant($companyA, $groupAdminA, $module, ['view' => true, 'create' => true, 'update' => true]);
qaGrant($companyA, $groupViewA, $module, ['view' => true]);
qaGrant($companyA, $groupNoneA, $module, []);
qaGrant($companyB, $groupAdminB, $module, ['view' => true, 'create' => true, 'update' => true]);

$resourceA = qaResource($companyA, 'REC-FUNC-A', '120');
$resourceB = qaResource($companyB, 'REC-FUNC-B', '120');
$operationA = qaOperation($companyA, 'FUNC-A');
$operationB = qaOperation($companyB, 'FUNC-B');

$materialA = qaMaterial($companyA, 'MAT-FUNC-A', '85.5');
$materialAltA = qaMaterial($companyA, 'MAT-FUNC-ALT', '100');
$materialZero = qaMaterial($companyA, 'MAT-FUNC-ZERO', '0');
$materialB = qaMaterial($companyB, 'MAT-FUNC-B', '85.5');

$categoryA = qaCategory($companyA);
$categoryB = qaCategory($companyB);

$itemA = qaItem($companyA, $categoryA, 'FUNC01-A');
$itemZero = qaItem($companyA, $categoryA, 'FUNC01-Z');
$itemDraft = qaItem($companyA, $categoryA, 'FUNC01-D');
$itemNoSheet = qaItem($companyA, $categoryA, 'FUNC01-N');
$itemB = qaItem($companyB, $categoryB, 'FUNC01-B');

$finish = qaAttribute($companyA, $itemA, 'Acabamento', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, true, 1);
$note = qaAttribute($companyA, $itemA, 'Observação', CatalogItemAttribute::VALUE_TYPE_TEXT, false, 2);
$colors = qaAttribute($companyA, $itemA, 'Cores', CatalogItemAttribute::VALUE_TYPE_NUMBER, false, 3);
$varnish = qaAttribute($companyA, $itemA, 'Verniz', CatalogItemAttribute::VALUE_TYPE_BOOLEAN, false, 4);

// Segundo atributo de lista, opcional: sem ele não há como provar "opção de
// **outro** atributo" sem trocar o tipo — a camada 2 recusaria antes por
// `choice_type_mismatch` (opção em atributo numérico), que é outra regra.
$lamination = qaAttribute($companyA, $itemA, 'Laminação', CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT, false, 5);

$optionFosco = qaOption($companyA, $finish, 'Fosco', 1);
$optionBrilhante = qaOption($companyA, $finish, 'Brilhante', 2);
$optionSoftTouch = qaOption($companyA, $lamination, 'Soft Touch', 1);

$sheetA = qaSheet($companyA, $adminA, $itemA, $operationA, $resourceA, $materialA, 'FT-FUNC01-A');
$sheetZero = qaSheet($companyA, $adminA, $itemZero, $operationA, $resourceA, $materialZero, 'FT-FUNC01-Z');
$sheetDraft = qaSheet($companyA, $adminA, $itemDraft, $operationA, $resourceA, $materialA, 'FT-FUNC01-D');
$sheetB = qaSheet($companyB, $adminB, $itemB, $operationB, $resourceB, $materialB, 'FT-FUNC01-B');

// Regra condicional (C2): só quando o acabamento escolhido for "Brilhante" a
// chapa é substituída pela de R$ 100,00 — o outro lado (Fosco) prova que a
// condição realmente decide, e não que a regra aplica sempre.
$rule = ItemCostEffectRule::create([
    'company_id' => $companyA->id,
    'catalog_item_id' => $itemA->id,
    'technical_sheet_version_id' => $sheetA['version']->id,
    'code' => 'FUNC01-R1',
    'name' => 'Brilhante usa chapa premium',
    'is_active' => true,
    'precedence' => 1,
    'condition_type' => CostRuleVocabulary::CONDITION_ATTRIBUTE_OPTION_IS,
    'catalog_item_attribute_id' => $finish->id,
    'compare_option_id' => $optionBrilhante->id,
    'effect_type' => CostRuleVocabulary::EFFECT_REPLACE_MATERIAL,
    'target_material_link_id' => (int) $sheetA['materialLink']->id,
    'value_material_id' => (int) $materialAltA->id,
]);

$manifest = [
    'created_at' => now()->toIso8601String(),
    'module_id' => (int) $module->id,
    'companies' => ['a' => (int) $companyA->id, 'b' => (int) $companyB->id],
    'actors' => [
        'admin_a' => ['id' => (int) $adminA->id, 'email' => $adminA->email],
        'view_a' => ['id' => (int) $viewOnlyA->id, 'email' => $viewOnlyA->email],
        'none_a' => ['id' => (int) $noneA->id, 'email' => $noneA->email],
        'admin_b' => ['id' => (int) $adminB->id, 'email' => $adminB->email],
    ],
    'items' => [
        'a' => (int) $itemA->id,
        'zero' => (int) $itemZero->id,
        'draft' => (int) $itemDraft->id,
        'nosheet' => (int) $itemNoSheet->id,
        'b' => (int) $itemB->id,
    ],
    'attributes' => [
        'finish' => (int) $finish->id,
        'note' => (int) $note->id,
        'colors' => (int) $colors->id,
        'varnish' => (int) $varnish->id,
        'lamination' => (int) $lamination->id,
    ],
    'options' => [
        'fosco' => (int) $optionFosco->id,
        'brilhante' => (int) $optionBrilhante->id,
        'soft_touch' => (int) $optionSoftTouch->id,
    ],
    'sheets' => [
        'a' => [
            'sheet_id' => (int) $sheetA['sheet']->id,
            'version_id' => (int) $sheetA['version']->id,
            'draft_version_id' => (int) $sheetA['draft']->id,
            'stage_id' => (int) $sheetA['stage']->id,
            'material_link_id' => (int) $sheetA['materialLink']->id,
        ],
        'zero' => [
            'sheet_id' => (int) $sheetZero['sheet']->id,
            'version_id' => (int) $sheetZero['version']->id,
        ],
        'draft' => [
            'sheet_id' => (int) $sheetDraft['sheet']->id,
            'version_id' => (int) $sheetDraft['version']->id,
        ],
        'b' => [
            'sheet_id' => (int) $sheetB['sheet']->id,
            'version_id' => (int) $sheetB['version']->id,
        ],
    ],
    'materials' => [
        'a' => (int) $materialA->id,
        'alt' => (int) $materialAltA->id,
        'zero' => (int) $materialZero->id,
        'b' => (int) $materialB->id,
    ],
    'rules' => ['r1' => (int) $rule->id],
];

file_put_contents(
    '/opt/out/manifest.json',
    json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n"
);

fwrite(STDERR, '[fixtures] ok — ' . json_encode([
    'companies' => $manifest['companies'],
    'items' => $manifest['items'],
    'rule' => (int) $rule->id,
]) . "\n");
