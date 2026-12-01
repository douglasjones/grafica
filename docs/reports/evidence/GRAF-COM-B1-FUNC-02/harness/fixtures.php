<?php

/**
 * SPEC GRAF-COM-B1-FUNC-02 — fixtures descartáveis da validação da listagem.
 *
 * Empresa, perfil, usuário, vínculo, item, material, recurso, operação e ficha
 * usam Eloquent / `TechnicalSheetService::create` (caminho oficial). Só a
 * **ativação** da versão, o rascunho v2 e as duas configurações de situação
 * `ready` e `archived` são escritos direto — não existe endpoint de produto para
 * `draft → ready` nem para arquivar (§5.5), e o filtro `status` precisa dos três
 * valores para ser provado.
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
use App\Modules\Commercial\Models\QuoteItemConfiguration;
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

/** Senha efêmera por execução: nunca versionada, nunca reutilizada. */
$password = 'Qa#' . bin2hex(random_bytes(6));

function func02_company(string $label, string $cnpj, int $planId): Company
{
    return Company::create([
        'name' => $label,
        'cnpj' => $cnpj,
        'plan_id' => $planId,
        'status' => 'active',
        'settings' => [],
    ]);
}

function func02_user(Company $company, Group $group, string $label, string $slug, string $password): User
{
    $user = User::create([
        'company_id' => $company->id,
        'group_id' => $group->id,
        'name' => 'FUNC-02 ' . $label,
        'email' => 'func02-' . $slug . '-' . uniqid() . '@example.com',
        'password' => Hash::make($password),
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
function func02_grant(Company $company, Group $group, Module $module, array $abilities): void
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

function func02_category(Company $company, string $suffix): CatalogCategory
{
    return CatalogCategory::create([
        'company_id' => $company->id,
        'name' => 'Impressos FUNC-02 ' . $suffix,
        'description' => 'Categoria descartável da validação da listagem B1.',
        'status' => CatalogCategory::STATUS_ACTIVE,
    ]);
}

function func02_item(Company $company, CatalogCategory $category, string $code): CatalogItem
{
    return CatalogItem::create([
        'company_id' => $company->id,
        'catalog_category_id' => $category->id,
        'code' => $code,
        'name' => 'Placa ' . $code,
        'description' => 'Item descartável da validação da listagem B1.',
        'modality' => CatalogItem::MODALITY_STANDARDIZED,
        'unit' => CatalogItem::UNIT_THOUSAND,
        'status' => CatalogItem::STATUS_ACTIVE,
    ]);
}

function func02_attribute(Company $company, CatalogItem $item, string $name, bool $required, int $position): CatalogItemAttribute
{
    return CatalogItemAttribute::create([
        'company_id' => $company->id,
        'catalog_item_id' => $item->id,
        'name' => $name,
        'is_required' => $required,
        'value_type' => CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
        'position' => $position,
    ]);
}

function func02_option(Company $company, CatalogItemAttribute $attribute, string $value, int $position): CatalogAttributeOption
{
    return CatalogAttributeOption::create([
        'company_id' => $company->id,
        'catalog_item_attribute_id' => $attribute->id,
        'value' => $value,
        'position' => $position,
    ]);
}

function func02_material(Company $company, string $code): Material
{
    $category = MaterialCategory::query()->firstOrCreate(
        ['company_id' => $company->id, 'name' => 'Categoria FUNC-02'],
        ['status' => MaterialCategory::STATUS_ACTIVE]
    );

    return Material::create([
        'company_id' => $company->id,
        'material_category_id' => $category->id,
        'code' => $code,
        'name' => 'Chapa ' . $code,
        'unit' => Material::UNIT_SHEET,
        'type' => Material::TYPE_PAPER,
        'reference_cost' => '85.5',
        'cost_updated_at' => '2026-10-01',
        'status' => Material::STATUS_ACTIVE,
    ]);
}

function func02_resource(Company $company, string $code): ProductiveResource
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
        'hourly_cost' => '120',
        'fixed_setup_cost' => '50',
        'cost_updated_at' => '2026-10-01',
        'status' => ProductiveResource::STATUS_ACTIVE,
    ]);
}

function func02_operation(Company $company, string $code): ProductiveOperation
{
    $process = ProductiveProcess::create([
        'company_id' => $company->id,
        'code' => 'PROC-' . $code,
        'name' => 'Processo ' . $code,
        'description' => 'Processo descartável da validação da listagem B1.',
        'sequence' => 1,
        'status' => ProductiveProcess::STATUS_ACTIVE,
    ]);

    return ProductiveOperation::create([
        'company_id' => $company->id,
        'productive_process_id' => $process->id,
        'code' => 'OP-' . $code,
        'name' => 'Impressão ' . $code,
        'description' => 'Operação descartável da validação da listagem B1.',
        'sequence' => 1,
        'setup_time_minutes' => 10,
        'run_time_minutes' => 1.5,
        'status' => ProductiveOperation::STATUS_ACTIVE,
    ]);
}
/**
 * Ficha com versão **ativa** (números homologados do 04.C1) mais rascunho v2 —
 * "versão ativa" nunca se confunde com "última versão".
 *
 * @return array{sheet: TechnicalSheet, version: TechnicalSheetVersion, draft: TechnicalSheetVersion}
 */
function func02_sheet(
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
            'notes' => 'Ficha descartável da validação da listagem B1.',
            'version' => [
                'base_quantity' => 1000,
                'base_unit' => CatalogItem::UNIT_THOUSAND,
                'effective_from' => '2026-11-09',
                'notes' => 'Versão FUNC-02.',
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
        'notes' => 'Rascunho FUNC-02 (nunca deve ser pinado).',
        'activated_at' => null,
        'activated_by' => null,
        'inactivated_at' => null,
        'inactivated_by' => null,
        'created_by' => (int) $user->id,
        'updated_by' => (int) $user->id,
    ]);

    TechnicalSheet::query()->where('id', $sheet->id)->update(['last_version_number' => 2]);

    return [
        'sheet' => $sheet->refresh(),
        'version' => $version->refresh(),
        'draft' => $draft,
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

$companyA = func02_company('FUNC-02 Alfa', '99900000000011', (int) $plan->id);
$companyB = func02_company('FUNC-02 Beta', '99900000000012', (int) $plan->id);

$groupAdminA = Group::create(['company_id' => $companyA->id, 'name' => 'FUNC-02 Admin Alfa', 'is_active' => true]);
$groupViewA = Group::create(['company_id' => $companyA->id, 'name' => 'FUNC-02 Leitura Alfa', 'is_active' => true]);
$groupNoneA = Group::create(['company_id' => $companyA->id, 'name' => 'FUNC-02 Sem Permissao Alfa', 'is_active' => true]);
$groupAdminB = Group::create(['company_id' => $companyB->id, 'name' => 'FUNC-02 Admin Beta', 'is_active' => true]);

$adminA = func02_user($companyA, $groupAdminA, 'Admin Alfa', 'admin-alfa', $password);
$viewA = func02_user($companyA, $groupViewA, 'Leitura Alfa', 'view-alfa', $password);
$noneA = func02_user($companyA, $groupNoneA, 'Sem Permissao Alfa', 'none-alfa', $password);
$adminB = func02_user($companyB, $groupAdminB, 'Admin Beta', 'admin-beta', $password);

func02_grant($companyA, $groupAdminA, $module, ['view' => true, 'create' => true, 'update' => true]);
func02_grant($companyA, $groupViewA, $module, ['view' => true]);
func02_grant($companyA, $groupNoneA, $module, []);
func02_grant($companyB, $groupAdminB, $module, ['view' => true, 'create' => true, 'update' => true]);

$resourceA = func02_resource($companyA, 'REC-FUNC2-A');
$resourceB = func02_resource($companyB, 'REC-FUNC2-B');
$operationA = func02_operation($companyA, 'FUNC2-A');
$operationB = func02_operation($companyB, 'FUNC2-B');
$materialA = func02_material($companyA, 'MAT-FUNC2-A');
$materialB = func02_material($companyB, 'MAT-FUNC2-B');

$categoryA = func02_category($companyA, 'Alfa');
$categoryB = func02_category($companyB, 'Beta');

$itemA1 = func02_item($companyA, $categoryA, 'FUNC02-A1');
$itemA2 = func02_item($companyA, $categoryA, 'FUNC02-A2');
$itemB1 = func02_item($companyB, $categoryB, 'FUNC02-B1');

$finishA1 = func02_attribute($companyA, $itemA1, 'Acabamento', true, 1);
$optionA1Fosco = func02_option($companyA, $finishA1, 'Fosco', 1);
$optionA1Brilhante = func02_option($companyA, $finishA1, 'Brilhante', 2);

$finishA2 = func02_attribute($companyA, $itemA2, 'Acabamento', true, 1);
$optionA2Mate = func02_option($companyA, $finishA2, 'Mate', 1);
$optionA2Brilho = func02_option($companyA, $finishA2, 'Brilho', 2);

$finishB1 = func02_attribute($companyB, $itemB1, 'Acabamento', true, 1);
$optionB1Lisa = func02_option($companyB, $finishB1, 'Lisa', 1);
$optionB1Texturizada = func02_option($companyB, $finishB1, 'Texturizada', 2);

$sheetA1 = func02_sheet($companyA, $adminA, $itemA1, $operationA, $resourceA, $materialA, 'FT-FUNC02-A1');
$sheetA2 = func02_sheet($companyA, $adminA, $itemA2, $operationA, $resourceA, $materialA, 'FT-FUNC02-A2');
$sheetB1 = func02_sheet($companyB, $adminB, $itemB1, $operationB, $resourceB, $materialB, 'FT-FUNC02-B1');


// Situações que o produto ainda não produz por HTTP (§5.5: `draft→ready` fora do
// escopo e `archive` sem rota). Sem elas o filtro `status` não teria o que
// filtrar.
$configReady = QuoteItemConfiguration::create([
    'company_id' => $companyA->id,
    'catalog_item_id' => $itemA1->id,
    'technical_sheet_version_id' => $sheetA1['version']->id,
    'status' => QuoteItemConfiguration::STATUS_READY,
    'width_m' => '0.5000',
    'height_m' => '0.7000',
    'linked_to_quote_item' => false,
    'created_by' => (int) $adminA->id,
    'updated_by' => (int) $adminA->id,
]);

$configArchived = QuoteItemConfiguration::create([
    'company_id' => $companyA->id,
    'catalog_item_id' => $itemA1->id,
    'technical_sheet_version_id' => $sheetA1['version']->id,
    'status' => QuoteItemConfiguration::STATUS_ARCHIVED,
    'width_m' => '0.3000',
    'height_m' => '0.4000',
    'linked_to_quote_item' => false,
    'created_by' => (int) $adminA->id,
    'updated_by' => (int) $adminA->id,
    'archived_at' => now(),
]);

$manifest = [
    'created_at' => now()->toIso8601String(),
    'password' => $password,
    'module_id' => (int) $module->id,
    'companies' => ['a' => (int) $companyA->id, 'b' => (int) $companyB->id],
    'actors' => [
        'admin_a' => ['id' => (int) $adminA->id, 'email' => $adminA->email],
        'view_a' => ['id' => (int) $viewA->id, 'email' => $viewA->email],
        'none_a' => ['id' => (int) $noneA->id, 'email' => $noneA->email],
        'admin_b' => ['id' => (int) $adminB->id, 'email' => $adminB->email],
    ],
    'items' => [
        'a1' => (int) $itemA1->id,
        'a2' => (int) $itemA2->id,
        'b1' => (int) $itemB1->id,
    ],
    'attributes' => [
        'a1' => (int) $finishA1->id,
        'a2' => (int) $finishA2->id,
        'b1' => (int) $finishB1->id,
    ],
    'options' => [
        'a1_fosco' => (int) $optionA1Fosco->id,
        'a1_brilhante' => (int) $optionA1Brilhante->id,
        'a2_mate' => (int) $optionA2Mate->id,
        'a2_brilho' => (int) $optionA2Brilho->id,
        'b1_lisa' => (int) $optionB1Lisa->id,
        'b1_texturizada' => (int) $optionB1Texturizada->id,
    ],
    'sheets' => [
        'a1' => ['sheet_id' => (int) $sheetA1['sheet']->id, 'version_id' => (int) $sheetA1['version']->id, 'draft_version_id' => (int) $sheetA1['draft']->id],
        'a2' => ['sheet_id' => (int) $sheetA2['sheet']->id, 'version_id' => (int) $sheetA2['version']->id, 'draft_version_id' => (int) $sheetA2['draft']->id],
        'b1' => ['sheet_id' => (int) $sheetB1['sheet']->id, 'version_id' => (int) $sheetB1['version']->id, 'draft_version_id' => (int) $sheetB1['draft']->id],
    ],
    'preseeded' => [
        'ready' => (int) $configReady->id,
        'archived' => (int) $configArchived->id,
    ],
];

file_put_contents(
    '/opt/out/manifest.json',
    json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n"
);

fwrite(STDOUT, '[fixtures] empresas=' . json_encode($manifest['companies']) . "\n");
fwrite(STDOUT, '[fixtures] itens=' . json_encode($manifest['items']) . "\n");
fwrite(STDOUT, '[fixtures] preexistentes=' . json_encode($manifest['preseeded']) . "\n");
fwrite(STDOUT, '[fixtures] senha efemera gravada apenas em manifest.json (scratch, nao versionado)' . "\n");

