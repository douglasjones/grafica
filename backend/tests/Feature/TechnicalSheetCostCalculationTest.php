<?php

namespace Tests\Feature;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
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
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * SPEC GRAF-BASE-04.C1 — motor de custo da ficha técnica.
 *
 * Cobre os coeficientes do contrato 04.B0: C1 (material), C2 (tempo), C3/D-3
 * (preparação por lote inteiro), C5 (terceirizado adicional), C6 (`f_b` fora da
 * multiplicação), C7 (nenhum `float`) e D-2 (custo zero bloqueia). As fichas são
 * sempre criadas e ativadas pela API do 04.B, sem fixture por SQL.
 */
class TechnicalSheetCostCalculationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_cost_applies_materials_time_and_setup_per_whole_lot(): void
    {
        $fixture = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($fixture, [$this->printingStage($fixture)]);

        // Q = BQ → 1 lote. Material: 0,002 folha/un × 1000 = 2 folhas +10% = 2,2 × 85,50.
        // Tempo: (0,5 × 1000 + 15 × 1) min = 515 min → 515/60 h × 120. Preparação: 20 × 1.
        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertOk()
            ->assertJsonPath('data.setup_batches', 1)
            ->assertJsonPath('data.totals.materials', '188.1000')
            ->assertJsonPath('data.totals.time', '1030.0000')
            ->assertJsonPath('data.totals.setup', '20.0000')
            ->assertJsonPath('data.totals.outsourced', '0.0000')
            ->assertJsonPath('data.totals.total', '1238.1000')
            ->assertJsonPath('data.totals.unit_cost', '1.238100')
            ->assertJsonPath('data.commercial_unit_factor', null)
            ->assertJsonPath('data.commercial_quantity', null)
            ->assertJsonPath('data.stages.0.sequence', 1)
            ->assertJsonPath('data.stages.0.run_minutes', '500.0000')
            ->assertJsonPath('data.stages.0.setup_minutes', '15.0000')
            ->assertJsonPath('data.stages.0.total_minutes', '515.0000')
            ->assertJsonPath('data.stages.0.materials.0.consumed_material_quantity', '2.000000')
            ->assertJsonPath('data.stages.0.materials.0.consumed_with_waste_quantity', '2.200000')
            ->assertJsonPath('data.stages.0.materials.0.cost', '188.1000');

        // Q > BQ → ceil(1500 / 1000) = 2 lotes: preparação e custo fixo dobram,
        // enquanto o material continua proporcional à quantidade.
        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1500'))
            ->assertOk()
            ->assertJsonPath('data.setup_batches', 2)
            ->assertJsonPath('data.totals.materials', '282.1500')
            ->assertJsonPath('data.totals.time', '1560.0000')
            ->assertJsonPath('data.totals.setup', '40.0000')
            ->assertJsonPath('data.totals.total', '1882.1500');

        // Q < BQ → ainda 1 lote inteiro (D-3 não rateia a preparação).
        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '500'))
            ->assertOk()
            ->assertJsonPath('data.setup_batches', 1)
            ->assertJsonPath('data.totals.materials', '94.0500')
            ->assertJsonPath('data.totals.time', '530.0000')
            ->assertJsonPath('data.totals.setup', '20.0000')
            ->assertJsonPath('data.totals.total', '644.0500');
    }

    public function test_cost_honours_material_conversion_and_adds_outsourced_cost(): void
    {
        $fixture = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($fixture, [
            $this->conversionStage($fixture),
            $this->outsourcedStage($fixture),
        ]);

        // Q = 3000 (3 lotes). Material `per_batch` 2000 un/lote → 6000 un ÷ 1000 = 6 folhas.
        // Tempo: 1 min/un × 3000 = 3000 min = 50 h × 120. Terceirizado: 30 × (3000/1000).
        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '3000'))
            ->assertOk()
            ->assertJsonPath('data.setup_batches', 3)
            ->assertJsonPath('data.totals.materials', '513.0000')
            ->assertJsonPath('data.totals.time', '6000.0000')
            ->assertJsonPath('data.totals.outsourced', '90.0000')
            ->assertJsonPath('data.totals.total', '6603.0000')
            ->assertJsonPath('data.stages.0.materials.0.consumed_base_quantity', '6000.000000')
            ->assertJsonPath('data.stages.0.materials.0.consumed_material_quantity', '6.000000')
            ->assertJsonPath('data.stages.1.is_outsourced', true)
            ->assertJsonPath('data.stages.1.outsourced_cost_basis', 'per_batch')
            ->assertJsonPath('data.stages.1.outsourced_cost', '90.0000')
            ->assertJsonPath('data.stages.1.total_minutes', '0.0000');

        // Q = 2500: consumo e terceirizado são **proporcionais** (Q / BQ = 2,5),
        // enquanto a preparação usa ceil(2500/1000) = 3 lotes (D-3).
        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '2500'))
            ->assertOk()
            ->assertJsonPath('data.setup_batches', 3)
            ->assertJsonPath('data.totals.materials', '427.5000')
            ->assertJsonPath('data.totals.time', '5000.0000')
            ->assertJsonPath('data.totals.outsourced', '75.0000')
            ->assertJsonPath('data.totals.total', '5502.5000');
    }

    public function test_cost_blocks_zero_cost_material_and_zero_cost_resource(): void
    {
        $fixture = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($fixture, [$this->printingStage($fixture)]);

        // D-2: custo zero não é custo — a conta para em vez de devolver 0,00.
        Material::query()->whereKey($fixture['material']->id)->update(['reference_cost' => 0]);

        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertStatus(422)
            ->assertJsonPath('code', 'cost.blocked')
            ->assertJsonMissingPath('data')
            ->assertJsonPath('errors.calculation_blockers.0.code', 'material.zero_cost')
            ->assertJsonPath('errors.calculation_blockers.0.path', 'stages.0.materials.0.material_id')
            ->assertJsonPath(
                'errors.calculation_blockers.0.message',
                'Etapa 1: o material "Chapa ACM" está com custo unitário zero. Atualize o custo do material para calcular.'
            );

        Material::query()->whereKey($fixture['material']->id)->update(['reference_cost' => 85.5]);
        ProductiveResource::query()->whereKey($fixture['resource']->id)->update(['hourly_cost' => 0]);

        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertStatus(422)
            ->assertJsonMissingPath('data')
            ->assertJsonPath('errors.calculation_blockers.0.code', 'stage.resource_zero_cost')
            ->assertJsonPath('errors.calculation_blockers.0.path', 'stages.0.resources.0.productive_resource_id')
            ->assertJsonPath(
                'errors.calculation_blockers.0.message',
                'Etapa 1: o recurso "Impressora de formato amplo" está com custo/hora zero. Atualize o custo do recurso para calcular.'
            );
    }

    public function test_cost_requires_an_active_version(): void
    {
        $fixture = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($fixture, [$this->printingStage($fixture)], false);

        // Rascunho: D-5 só permite calcular sobre versão ativa (409 de estado).
        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertStatus(409)
            ->assertJsonPath('code', 'version.not_active')
            ->assertJsonPath('message', 'Somente versões ativas podem ser usadas no cálculo de custo.')
            ->assertJsonPath('errors.status.0', 'Somente versões ativas podem ser usadas no cálculo de custo.')
            ->assertJsonMissingPath('data');

        $this->asUser($fixture['token'])
            ->patchJson($this->statusUrl($sheet), ['status' => 'active'])
            ->assertOk();

        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertOk()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.totals.total', '1238.1000');

        // Inativada: volta a ser recusada, mesmo com o conteúdo intacto.
        $this->asUser($fixture['token'])
            ->patchJson($this->statusUrl($sheet), ['status' => 'inactive'])
            ->assertOk();

        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertStatus(409)
            ->assertJsonPath('code', 'version.not_active');
    }

    public function test_cost_requires_view_permission_and_keeps_tenant_isolation(): void
    {
        $owner = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($owner, [$this->printingStage($owner)]);

        $viewerWithoutPermission = $this->createCostFixture(['can_view' => false]);
        $this->asUser($viewerWithoutPermission['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertForbidden()
            ->assertJsonMissingPath('data');

        $this->asGuest()
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertUnauthorized();

        $other = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $otherSheet = $this->createActiveSheet($other, [$this->printingStage($other)]);

        // Ficha de outra empresa: 404 (não confirma existência), como no restante do módulo.
        $this->asUser($owner['token'])
            ->getJson($this->costUrl($otherSheet, '1000'))
            ->assertNotFound()
            ->assertJsonPath('message', 'Ficha técnica não encontrada.');

        // Versão de outra empresa presa a uma ficha da própria empresa: 404 também.
        $this->asUser($owner['token'])
            ->getJson($this->costUrl([
                'sheet_id' => $sheet['sheet_id'],
                'version_id' => $otherSheet['version_id'],
            ], '1000'))
            ->assertNotFound();
    }

    public function test_cost_reports_readiness_blockers_before_calculating(): void
    {
        $fixture = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($fixture, [$this->printingStage($fixture)]);

        // Dado de conversão ausente na versão ativa: a conta não pode "adivinhar"
        // o consumo — devolve o blocker do 04.B no mesmo envelope da ativação.
        // O vínculo pertence à etapa (não à versão), então o filtro desce um nível.
        $stageIds = TechnicalSheetStage::query()
            ->where('technical_sheet_version_id', $sheet['version_id'])
            ->pluck('id');

        TechnicalSheetStageMaterial::query()
            ->whereIn('technical_sheet_stage_id', $stageIds)
            ->update(['base_unit_factor' => null]);

        $this->asUser($fixture['token'])
            ->getJson($this->costUrl($sheet, '1000'))
            ->assertStatus(422)
            ->assertJsonPath('code', 'cost.blocked')
            ->assertJsonMissingPath('data')
            ->assertJsonPath('errors.calculation_blockers.0.code', 'material.base_unit_factor_missing')
            ->assertJsonPath('errors.calculation_blockers.0.path', 'stages.0.materials.0.base_unit_factor');
    }

    public function test_cost_validates_quantity_format_before_calculating(): void
    {
        $fixture = $this->createCostFixture(['can_view' => true, 'can_create' => true, 'can_update' => true]);
        $sheet = $this->createActiveSheet($fixture, [$this->printingStage($fixture)]);

        $url = '/api/v1/technical-sheets/' . $sheet['sheet_id']
            . '/versions/' . $sheet['version_id'] . '/cost';

        $this->asUser($fixture['token'])
            ->getJson($url)
            ->assertStatus(422)
            ->assertJsonPath('errors.quantity.0', 'Informe a quantidade a produzir.');

        $this->asUser($fixture['token'])
            ->getJson($url . '?quantity=0')
            ->assertStatus(422)
            ->assertJsonPath('errors.quantity.0', 'A quantidade deve ser maior que zero.');

        $this->asUser($fixture['token'])
            ->getJson($url . '?quantity=-5')
            ->assertStatus(422)
            ->assertJsonPath('errors.quantity.0', 'A quantidade deve ser maior que zero.');

        // Mais de 4 casas decimais: fora da precisão das colunas do 04.B.
        $this->asUser($fixture['token'])
            ->getJson($url . '?quantity=1000.12345')
            ->assertStatus(422)
            ->assertJsonPath(
                'errors.quantity.0',
                'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).'
            );

        // Notação científica: recusada para o motor nunca receber `float` (C7).
        $this->asUser($fixture['token'])
            ->getJson($url . '?quantity=1e3')
            ->assertStatus(422)
            ->assertJsonPath(
                'errors.quantity.0',
                'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).'
            );

        $this->asUser($fixture['token'])
            ->getJson($url . '?quantity=250.5')
            ->assertOk()
            ->assertJsonPath('data.quantity', '250.5000');
    }

    /**
     * Empresa, usuário, grupo e referências mínimas para calcular custo.
     *
     * Mesmo desenho de `TechnicalSheetsModuleTest`: as referências nascem em SQL
     * porque a suíte só recebe `productive.technical_sheets` (a existência das
     * referências é pré-requisito do contrato, não o objeto do teste).
     *
     * @return array{user: User, company: Company, token: string, item: CatalogItem, operation: ProductiveOperation, resource: ProductiveResource, material: Material}
     */
    private function createCostFixture(array $permissionOverrides, string $label = 'Custo da ficha'): array
    {
        $company = $this->createCompany($label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Engenharia de custos ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário de custo',
            'email' => 'custo-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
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

        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->technicalSheetsModule()->id,
            'can_view' => (bool) ($permissionOverrides['can_view'] ?? false),
            'can_create' => (bool) ($permissionOverrides['can_create'] ?? false),
            'can_update' => (bool) ($permissionOverrides['can_update'] ?? false),
            'can_delete' => (bool) ($permissionOverrides['can_delete'] ?? false),
        ]);

        return [
            'user' => $user,
            'company' => $company,
            'token' => $this->login($user, $company),
            'item' => $this->createCatalogItem($company),
            'operation' => $this->createOperation($company),
            'resource' => $this->createResource($company),
            'material' => $this->createMaterial($company),
        ];
    }

    /**
     * Garante a funcionalidade `productive.technical_sheets` sem depender do
     * provisionamento completo do núcleo, como nos demais testes de módulo.
     */
    private function technicalSheetsModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'productive'],
            ['name' => 'Recursos produtivos', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => 'productive.technical_sheets'],
            [
                'name' => 'Fichas técnicas',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => '/fichas-tecnicas',
                'is_active' => true,
                'order' => 6,
            ]
        );

        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'route' => '/fichas-tecnicas',
            'is_active' => true,
            'order' => 6,
        ])->save();

        return $module;
    }

    private function createCatalogItem(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => 'Categoria criada pela suíte de custo da ficha.',
            'status' => 'active',
        ]);

        $item = CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'PLACA-CUSTO',
            'name' => 'Placa ACM para custo',
            'description' => 'Item usado no cálculo de custo da ficha técnica.',
            'modality' => CatalogItem::MODALITY_CUSTOMIZABLE,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);

        $attribute = CatalogItemAttribute::create([
            'company_id' => $company->id,
            'catalog_item_id' => $item->id,
            'name' => 'Dimensão',
            'is_required' => true,
            'value_type' => CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT,
            'position' => 1,
        ]);

        CatalogAttributeOption::create([
            'company_id' => $company->id,
            'catalog_item_attribute_id' => $attribute->id,
            'value' => 'A3',
            'position' => 1,
        ]);

        return $item;
    }

    private function createOperation(Company $company): ProductiveOperation
    {
        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-CUSTO',
            'name' => 'Processo de custo',
            'description' => 'Processo criado pela suíte de custo da ficha.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        return ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'IMPR-CUSTO',
            'name' => 'Impressão para custo',
            'description' => 'Operação criada pela suíte de custo da ficha.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);
    }

    private function createResource(Company $company): ProductiveResource
    {
        return ProductiveResource::create([
            'company_id' => $company->id,
            'code' => 'REC-CUSTO',
            'name' => 'Impressora de formato amplo',
            'type' => ProductiveResource::TYPE_LARGE_FORMAT,
            'capacity_per_hour' => 30,
            'capacity_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'nominal_speed' => 30,
            'speed_unit' => ProductiveResource::CAPACITY_UNIT_SQUARE_METERS,
            'setup_time_minutes' => 15,
            'hourly_cost' => 120,
            'fixed_setup_cost' => 50,
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ]);
    }

    private function createMaterial(Company $company): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de custo'],
            ['status' => MaterialCategory::STATUS_ACTIVE]
        );

        return Material::create([
            'company_id' => $company->id,
            'material_category_id' => $category->id,
            'code' => 'MAT-CUSTO',
            'name' => 'Chapa ACM',
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_SHEET,
            'reference_cost' => 85.5,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }

    /**
     * Etapa de impressão: preparação 15 min + R$ 20 por lote, execução 0,5 min/un,
     * recurso principal a R$ 120/h e 0,002 folha/un com 10% de perda.
     *
     * `base_unit_factor` é declarado porque a unidade de consumo (Folha) difere da
     * unidade de saída (Milheiro) na mesma dimensão; ele **não** entra na conta (C6).
     *
     * @return array<string, mixed>
     */
    private function printingStage(array $fixture): array
    {
        return [
            'sequence' => 1,
            'productive_operation_id' => $fixture['operation']->id,
            'label' => 'Impressão',
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'run_time_minutes' => 0.5,
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'quantity' => 1,
                'is_primary' => true,
            ]],
            'materials' => [[
                'material_id' => $fixture['material']->id,
                'consumption_mode' => 'per_unit',
                'quantity' => 0.002,
                'unit' => 'sheet',
                'base_unit_factor' => 1000,
                'waste_percent' => 10,
            ]],
        ];
    }

    /**
     * Etapa sem preparação que consome material **por lote** em unidade diferente
     * da unidade do material: 2000 un por lote, com 1 folha = 1000 un (C6 → `u / f_m`).
     *
     * @return array<string, mixed>
     */
    private function conversionStage(array $fixture): array
    {
        return [
            'sequence' => 1,
            'productive_operation_id' => $fixture['operation']->id,
            'label' => 'Corte',
            'setup_time_minutes' => 0,
            'setup_cost' => 0,
            'run_time_minutes' => 1,
            'resources' => [[
                'productive_resource_id' => $fixture['resource']->id,
                'quantity' => 1,
                'is_primary' => true,
            ]],
            'materials' => [[
                'material_id' => $fixture['material']->id,
                'consumption_mode' => 'per_batch',
                'quantity' => 2000,
                'unit' => 'unit',
                'material_unit_factor' => 1000,
                'base_unit_factor' => 1000,
            ]],
        ];
    }

    /**
     * Etapa terceirizada: R$ 30 por lote base, sem recurso e sem tempo próprio.
     *
     * @return array<string, mixed>
     */
    private function outsourcedStage(array $fixture): array
    {
        return [
            'sequence' => 2,
            'productive_operation_id' => $fixture['operation']->id,
            'label' => 'Laminação terceirizada',
            'setup_time_minutes' => 0,
            'setup_cost' => 0,
            'run_time_minutes' => 0,
            'is_outsourced' => true,
            'outsourced_cost' => 30,
            'outsourced_cost_basis' => 'per_batch',
            'outsourced_supplier_name' => 'Fornecedor de laminação',
            'resources' => [],
            'materials' => [],
        ];
    }

    /**
     * Cria a ficha pela API do 04.B e, por padrão, ativa a versão 1.
     *
     * @param  array<string, mixed>  $fixture
     * @param  array<int, array<string, mixed>>  $stages
     * @return array{sheet_id: int, version_id: int}
     */
    private function createActiveSheet(array $fixture, array $stages, bool $activate = true): array
    {
        $response = $this->asUser($fixture['token'])
            ->postJson('/api/v1/technical-sheets', [
                'catalog_item_id' => $fixture['item']->id,
                'code' => 'FT-CUSTO-' . uniqid(),
                'name' => 'Ficha técnica de custo',
                'notes' => 'Cenário da suíte GRAF-BASE-04.C1.',
                'version' => [
                    'base_quantity' => 1000,
                    'base_unit' => 'thousand',
                    'effective_from' => '2026-10-22',
                    'notes' => 'Versão usada no cálculo de custo.',
                    'stages' => $stages,
                    'variables' => [],
                ],
            ])
            ->assertCreated();

        $sheet = [
            'sheet_id' => (int) $response->json('data.id'),
            'version_id' => (int) $response->json('data.current_version.id'),
        ];

        if ($activate) {
            $this->asUser($fixture['token'])
                ->patchJson($this->statusUrl($sheet), ['status' => 'active'])
                ->assertOk();
        }

        return $sheet;
    }

    /**
     * @param  array{sheet_id: int, version_id: int}  $sheet
     */
    private function costUrl(array $sheet, string $quantity): string
    {
        return '/api/v1/technical-sheets/' . $sheet['sheet_id']
            . '/versions/' . $sheet['version_id'] . '/cost?quantity=' . $quantity;
    }

    /**
     * @param  array{sheet_id: int, version_id: int}  $sheet
     */
    private function statusUrl(array $sheet): string
    {
        return '/api/v1/technical-sheets/' . $sheet['sheet_id']
            . '/versions/' . $sheet['version_id'] . '/status';
    }

    /**
     * Alterna o usuário autenticado da requisição.
     *
     * O container é reaproveitado entre requisições nos testes de feature; sem
     * descartar os guards, o `RequestGuard` do Sanctum devolveria o usuário da
     * requisição anterior e mascararia o isolamento por empresa.
     */
    private function asUser(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    /**
     * Requisição sem credencial: descarta o token herdado do último `asUser()`,
     * senão o `defaultHeaders` continuaria autenticando o pedido "anônimo".
     */
    private function asGuest(): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $this;
    }

    private function createCompany(string $label): Company
    {
        return Company::create([
            'name' => $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function login(User $user, Company $company): string
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->json('data.token');
    }
}
