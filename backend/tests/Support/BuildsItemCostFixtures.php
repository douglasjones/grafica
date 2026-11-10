<?php

namespace Tests\Support;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Auth\Models\UserCompanyAccess;
use App\Modules\Commercial\Controllers\ItemConfigurationController;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\QuoteItemConfiguration;
use App\Modules\Commercial\Services\ItemConfigurationService;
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
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

/**
 * SPEC GRAF-COM-B1-F5 §13.5 — cenários de custo do item para `T-PV` e `T-SN`.
 *
 * Monta o caminho **oficial** (nada de `insert` cru no que o produto cria):
 * ficha e versão por `TechnicalSheetService::create`, configuração por
 * `ItemConfigurationService::create` (que pina a versão ativa e valida as
 * escolhas) e regra por Eloquent, como na F4 — a regra não tem serviço de
 * escrita em L2 nesta fase.
 *
 * Os números são os homologados do 04.C1 (`T-RL-01`): chapa a R$ 85,50 por
 * folha, recurso a R$ 120/h com R$ 50,00 fixos por lote, etapa com 0,5 min de
 * execução por peça, 15 min de preparação e R$ 20,00 declarados por lote. Para
 * Q = 1.000 a conta externa é: materiais R$ 188,10, tempo R$ 1.030,00,
 * preparação R$ 20,00 e total R$ 1.238,10 — expectativa escrita à mão, nunca
 * derivada do código sob teste.
 */
trait BuildsItemCostFixtures
{
    /**
     * Empresa, ator, item, operação e insumos do cenário, mais uma segunda
     * empresa para provar isolamento (§8.6).
     *
     * @return array{
     *     company: Company,
     *     otherCompany: Company,
     *     user: User,
     *     group: Group,
     *     item: CatalogItem,
     *     operation: ProductiveOperation,
     *     resource: ProductiveResource,
     *     material: Material,
     *     materialAlt: Material
     * }
     */
    private function costContext(string $label): array
    {
        $company = $this->costCompany('Empresa ' . $label);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Grupo ' . $label . ' ' . uniqid(),
            'is_active' => true,
        ]);

        $user = User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário ' . $label,
            'email' => 'b1f5-' . uniqid() . '@example.com',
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

        return [
            'company' => $company,
            'otherCompany' => $this->costCompany('Empresa estranha ' . $label),
            'user' => $user,
            'group' => $group,
            'item' => $this->costItem($company),
            'operation' => $this->costOperation($company),
            'resource' => $this->costResource($company, 'REC-' . $label, '120'),
            'material' => $this->costMaterial($company, 'MAT-' . $label, '85.5'),
            'materialAlt' => $this->costMaterial($company, 'MAT-ALT-' . $label, '100'),
        ];
    }

    private function costCompany(string $name): Company
    {
        return Company::create([
            'name' => $name . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);
    }

    private function costItem(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => 'Categoria criada pelos cenários de custo do item (B1-F5).',
            'status' => CatalogCategory::STATUS_ACTIVE,
        ]);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'ITEM-' . uniqid(),
            'name' => 'Placa ACM ' . uniqid(),
            'description' => 'Item dos cenários de custo do item (B1-F5).',
            'modality' => CatalogItem::MODALITY_STANDARDIZED,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);
    }

    private function costOperation(Company $company): ProductiveOperation
    {
        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-' . uniqid(),
            'name' => 'Processo de custo',
            'description' => 'Processo dos cenários de custo do item (B1-F5).',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        return ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'OP-' . uniqid(),
            'name' => 'Impressão para custo',
            'description' => 'Operação dos cenários de custo do item (B1-F5).',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);
    }

    private function costResource(
        Company $company,
        string $code,
        string $hourlyCost,
        string $fixedSetupCost = '50'
    ): ProductiveResource {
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
            'fixed_setup_cost' => $fixedSetupCost,
            'cost_updated_at' => '2026-10-01',
            'status' => ProductiveResource::STATUS_ACTIVE,
        ]);
    }

    private function costMaterial(Company $company, string $code, string $referenceCost): Material
    {
        $category = MaterialCategory::query()->firstOrCreate(
            ['company_id' => $company->id, 'name' => 'Categoria de custo'],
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

    /**
     * Ficha com versão **ativa** e `$stageCount` etapas na ordem de `sequence`.
     *
     * A ativação é `update` direto porque o portão de aptidão é objeto de
     * `TechnicalSheetsModuleTest`; aqui interessa o estado persistido, com os
     * guards de unicidade coerentes (`active_guard` = 1, `draft_guard` = null).
     *
     * @param  array<string, mixed>  $stageOverrides  aplicado à **primeira** etapa
     * @return array{sheet: TechnicalSheet, version: TechnicalSheetVersion, stages: array<int, TechnicalSheetStage>}
     */
    private function costSheet(array $context, int $stageCount = 1, array $stageOverrides = []): array
    {
        $stages = [];

        for ($index = 1; $index <= $stageCount; $index++) {
            $stages[] = $this->costStageSpec($context, array_merge([
                'sequence' => $index,
                'label' => $index === 1 ? 'Impressão' : 'Corte ' . $index,
            ], $index === 1 ? $stageOverrides : []));
        }

        $sheet = $this->costSheetService()->create(
            (int) $context['company']->id,
            [
                'catalog_item_id' => (int) $context['item']->id,
                'code' => 'FT-' . uniqid(),
                'name' => 'Ficha técnica ' . uniqid(),
                'notes' => 'Cenário de custo do item (B1-F5).',
                'version' => [
                    'base_quantity' => 1000,
                    'base_unit' => CatalogItem::UNIT_THOUSAND,
                    'effective_from' => '2026-11-09',
                    'notes' => 'Versão do cenário de custo do item.',
                    'variables' => [],
                    'stages' => $stages,
                ],
            ],
            (int) $context['user']->id,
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
            'activated_by' => (int) $context['user']->id,
        ]);

        return [
            'sheet' => $sheet,
            'version' => $version->refresh(),
            'stages' => array_values(TechnicalSheetStage::query()
                ->where('technical_sheet_version_id', (int) $version->id)
                ->orderBy('sequence')
                ->orderBy('id')
                ->get()
                ->all()),
        ];
    }

    /**
     * Etapa do cenário — os números homologados do 04.C1.
     *
     * `array_key_exists` (e não `array_merge`) para que um `null` explícito
     * sobreviva: em cenário de "não declarado" é isso que se prova.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function costStageSpec(array $context, array $overrides = []): array
    {
        $stage = [
            'sequence' => 1,
            'label' => 'Impressão',
            'productive_operation_id' => (int) $context['operation']->id,
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'run_time_minutes' => 0.5,
            'is_outsourced' => false,
            'resources' => [$this->costResourceLinkSpec((int) $context['resource']->id)],
            'materials' => [$this->costMaterialLinkSpec((int) $context['material']->id)],
        ];

        foreach ($overrides as $key => $value) {
            $stage[$key] = $value;
        }

        return $stage;
    }

    /**
     * 0,0020 folha por peça, fator 1.000 da unidade base e 10% de perda.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function costMaterialLinkSpec(int $materialId, array $overrides = []): array
    {
        return array_merge([
            'material_id' => $materialId,
            'consumption_mode' => TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_UNIT,
            'quantity' => 0.002,
            'unit' => Material::UNIT_SHEET,
            'base_unit_factor' => 1000,
            'waste_percent' => 10,
        ], $overrides);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function costResourceLinkSpec(int $resourceId, array $overrides = []): array
    {
        return array_merge([
            'productive_resource_id' => $resourceId,
            'quantity' => 1,
            'is_primary' => true,
        ], $overrides);
    }

    /**
     * Configuração do item pelo caminho oficial: a versão ativa é pinada pelo
     * serviço e as medidas passam pela validação de escala (4 casas).
     *
     * O item do cenário não tem atributos, portanto não há escolha obrigatória a
     * informar — as regras usadas aqui dependem de **medida**, não de atributo.
     */
    private function costConfiguration(
        array $context,
        ?string $width = null,
        ?string $height = null
    ): QuoteItemConfiguration {
        return $this->costConfigurations()->create(
            (int) $context['company']->id,
            [
                'catalog_item_id' => (int) $context['item']->id,
                'width_m' => $width,
                'height_m' => $height,
                'choices' => [],
            ],
            (int) $context['user']->id,
            Request::create('/api/v1/commercial/configurations', 'POST', [], [], [], [
                'HTTP_ACCEPT' => 'application/json',
            ])
        );
    }

    /**
     * Regra persistida com os defaults do contrato (`always`, ativa, precedência 1).
     *
     * Escrita por Eloquent de propósito: a regra não tem serviço de escrita em L2
     * e o que se prova aqui é o **efeito** dela no pipeline, não o cadastro
     * (`CostRuleValidator` é objeto de `T-VL`).
     *
     * @param  array<string, mixed>  $attributes
     */
    private function costRule(array $context, array $fixture, array $attributes): ItemCostEffectRule
    {
        return ItemCostEffectRule::create(array_merge([
            'company_id' => (int) $context['company']->id,
            'catalog_item_id' => (int) $context['item']->id,
            'technical_sheet_version_id' => (int) $fixture['version']->id,
            'code' => 'REGRA-' . uniqid(),
            'name' => 'Regra do cenário',
            'is_active' => true,
            'precedence' => 1,
            'condition_type' => CostRuleVocabulary::CONDITION_ALWAYS,
        ], $attributes));
    }

    /**
     * Funcionalidade do escopo (`D-B1-07`), garantida sem depender do
     * provisionamento completo do núcleo — mesmo padrão de `ItemConfigurationHttpTest`.
     */
    private function costModule(): Module
    {
        $parent = Module::query()->firstOrCreate(
            ['slug' => 'commercial'],
            ['name' => 'Comercial', 'is_active' => true, 'order' => 3]
        );

        $module = Module::query()->firstOrCreate(
            ['slug' => ItemConfigurationController::MODULE_SLUG],
            [
                'name' => 'Configurações de itens',
                'parent_id' => $parent->id,
                'level' => 3,
                'is_permissionable' => true,
                'route' => null,
                'is_active' => true,
                'order' => 4,
            ]
        );

        $module->forceFill([
            'parent_id' => $parent->id,
            'level' => 3,
            'is_permissionable' => true,
            'is_active' => true,
        ])->save();

        return $module->refresh();
    }

    /**
     * Concessão **explícita** das habilidades do ator na funcionalidade.
     *
     * A linha é sempre criada, inclusive com os quatro flags em `false`: assim a
     * negação é explícita no módulo e o teste não depende do fallback de herança
     * do módulo-pai (F3-SC-R06).
     *
     * @param  array{view?: bool, create?: bool, update?: bool, delete?: bool}  $abilities
     */
    private function costGrant(Company $company, Group $group, array $abilities): void
    {
        GroupModulePermission::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'module_id' => $this->costModule()->id,
            'can_view' => (bool) ($abilities['view'] ?? false),
            'can_create' => (bool) ($abilities['create'] ?? false),
            'can_update' => (bool) ($abilities['update'] ?? false),
            'can_delete' => (bool) ($abilities['delete'] ?? false),
        ]);
    }

    /** Token de **login real** — `CompanyContext` lê `company_id` do token. */
    private function costLogin(User $user, Company $company): string
    {
        return (string) $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'Password#123',
            'company_id' => $company->id,
        ])->assertOk()->json('data.token');
    }

    /**
     * Requisição como o ator do token.
     *
     * `forgetGuards()` é obrigatório: sem ele o `RequestGuard` guarda o usuário
     * da requisição anterior e a troca de ator é mascarada — o teste de
     * isolamento passaria sem estar isolando nada.
     */
    private function costAsUser(string $token): self
    {
        Auth::forgetGuards();

        return $this->withHeader('Authorization', 'Bearer ' . $token);
    }

    private function costSheetService(): TechnicalSheetService
    {
        return $this->app->make(TechnicalSheetService::class);
    }

    /** Vínculo de material persistido da etapa (alvo dos efeitos da regra). */
    private function costMaterialLink(TechnicalSheetStage $stage): TechnicalSheetStageMaterial
    {
        return TechnicalSheetStageMaterial::query()
            ->where('technical_sheet_stage_id', (int) $stage->id)
            ->orderBy('id')
            ->firstOrFail();
    }

    private function costConfigurations(): ItemConfigurationService
    {
        return $this->app->make(ItemConfigurationService::class);
    }
}
