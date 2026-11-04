<?php

namespace Tests\Unit;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Permissions\Models\Group;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Services\TechnicalSheetCostService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetReadinessService;
use App\Modules\TechnicalSheets\Services\TechnicalSheetService;
use App\Modules\TechnicalSheets\Support\Cost\CompositionStage;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostInsumoResolver;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;
use Tests\TestCase;

/**
 * SPEC GRAF-COM-B1-F1 §3.8 / §13 — prova de equivalência do núcleo L3.
 *
 * O F1 tirou a aritmética de custo de dentro de `TechnicalSheetCostService` e a
 * levou para uma composição compartilhada (`TechnicalSheetCostComposition` +
 * `TechnicalSheetCostCompositionProjector` + `TechnicalSheetCostInsumoResolver`).
 * A refatoração só é aditiva se o resultado continuar **byte a byte** o mesmo;
 * estes testes provam isso pelo lado do motor, sem passar pela API (o caminho
 * HTTP já é coberto por `TechnicalSheetCostCalculationTest`, preservado).
 *
 * Duas famílias de verificação (§3.8):
 *
 * - **T-EQ** — equivalência de resultado: `calculate()` (porta congelada, sobre
 *   a versão persistida) e `calculateComposition()` (porta nova, sobre a
 *   composição projetada) devolvem o mesmo envelope, os mesmos bloqueios de R-16
 *   e de D-2, na mesma ordem, e os mesmos totais para toda quantidade de entrada;
 * - **T-PR** — fidelidade da projeção e do resolvedor: a projeção copia o dado
 *   declarado sem inventar valor, normaliza a modalidade legada como o motor já
 *   fazia, resolve insumos **sempre** pela empresa do cálculo (D-B1-03) e não
 *   dispara consulta nem `lazy load` extra.
 *
 * Os cenários são montados por Eloquent porque o objeto do teste é o motor; a
 * expectativa é externa ao código (números homologados do 04.C1/R13, escritos na
 * mão) para que os dois caminhos não possam divergir juntos do contrato.
 */
class TechnicalSheetCostCompositionEquivalenceTest extends TestCase
{
    use DatabaseTransactions;

    // ---------------------------------------------------------------------
    // T-EQ-01 / T-EQ-02 — equivalência do envelope e dos bloqueios de R-16
    // ---------------------------------------------------------------------

    public function test_te_eq_01_calculate_and_calculate_composition_return_the_same_envelope(): void
    {
        $context = $this->context('EQ-01');
        $fixture = $this->sheetWith($context['company'], $context['item'], [$this->stageSpec($context)]);

        $fromVersion = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $fromComposition = $this->costService()->calculateComposition(
            (int) $context['company']->id,
            $this->compositionOf($this->loadVersion($context, $fixture)),
            $context['item'],
            '1000'
        );

        $this->assertTrue($fromVersion['ready']);
        $this->assertSame('active', $fromVersion['status']);
        $this->assertSame([], $fromVersion['blockers']);

        // T-EQ-01: envelope completo idêntico (só o relógio é normalizado).
        $this->assertSame(
            $this->withoutClock($fromVersion),
            $this->withoutClock($fromComposition)
        );

        // Expectativa externa (04.C1): se os dois caminhos mudassem juntos, aqui cai.
        $this->assertSame('188.1000', $fromVersion['result']['totals']['materials']);
        $this->assertSame('1030.0000', $fromVersion['result']['totals']['time']);
        $this->assertSame('20.0000', $fromVersion['result']['totals']['setup']);
        $this->assertSame('1238.1000', $fromVersion['result']['totals']['total']);
        $this->assertSame('1.238100', $fromVersion['result']['totals']['unit_cost']);
        $this->assertSame(1, $fromVersion['result']['setup_batches']);
    }

    public function test_te_eq_02_r16_blockers_are_identical_in_both_entry_points(): void
    {
        $context = $this->context('EQ-02');
        $inactive = $this->materialFor($context['company'], 'MAT-EQ-02-OFF', '85.5');

        $fixture = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context, [
                'setup_time_minutes' => null,
                'setup_cost' => null,
                'materials' => [$this->materialLinkSpec((int) $inactive->id)],
            ]),
        ]);

        // O insumo é inativado **depois** da gravação (a escrita do 04.B recusa
        // material inativo): a aptidão tem de reagir ao estado atual do cadastro.
        DB::table('materials')->where('id', $inactive->id)->update(['status' => Material::STATUS_INACTIVE]);

        $version = $this->loadVersion($context, $fixture);
        $item = $context['item'];

        $fromCost = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $fromReadiness = $this->readiness()->evaluate($version, $item);
        $fromComposition = $this->readiness()->evaluateComposition(
            $this->compositionOf($version),
            $version,
            $item,
            $this->resolver()->fromRelations($version)
        );

        $this->assertFalse($fromCost['ready']);
        $this->assertNull($fromCost['result']);

        // T-EQ-02: `evaluate()`, `evaluateComposition()` e `calculate()` relatam
        // exatamente os mesmos bloqueios, na mesma ordem e com os mesmos caminhos.
        $this->assertSame(
            ['stage.setup_time_missing', 'stage.setup_cost_missing', 'stage.material_inactive'],
            array_column($fromCost['blockers'], 'code')
        );
        $this->assertSame($fromComposition, $fromReadiness);
        $this->assertSame($fromCost['blockers'], $fromReadiness['blockers']);
        $this->assertSame(
            ['stages.0.setup_time_minutes', 'stages.0.setup_cost', 'stages.0.materials.0.material_id'],
            array_column($fromCost['blockers'], 'path')
        );
    }



    // ---------------------------------------------------------------------
    // T-EQ-03 / T-EQ-04 — D-2 e D-5 idênticos nos dois caminhos
    // ---------------------------------------------------------------------

    public function test_te_eq_03_d2_blockers_are_identical_in_both_paths(): void
    {
        $context = $this->context('EQ-03');
        $freeMaterial = $this->materialFor($context['company'], 'MAT-EQ-03-FREE', '0');
        $freeResource = $this->resourceFor($context['company'], 'REC-EQ-03-FREE', '0');

        $fixture = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context, [
                'resources' => [$this->resourceLinkSpec((int) $freeResource->id)],
                'materials' => [$this->materialLinkSpec((int) $freeMaterial->id)],
            ]),
        ]);

        $fromVersion = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $fromComposition = $this->costService()->calculateComposition(
            (int) $context['company']->id,
            $this->compositionOf($this->loadVersion($context, $fixture)),
            $context['item'],
            '1000'
        );

        $this->assertFalse($fromVersion['ready']);
        $this->assertNull($fromVersion['result']);

        // T-EQ-03: `code`, `message` e `path` idênticos (o mapa de insumos por
        // relação e o mapa consultado por empresa concordam em nome e custo).
        $this->assertSame($fromVersion['blockers'], $fromComposition['blockers']);
        $this->assertSame(
            ['material.zero_cost', 'stage.resource_zero_cost'],
            array_column($fromVersion['blockers'], 'code')
        );
        $this->assertSame(
            ['stages.0.materials.0.material_id', 'stages.0.resources.0.productive_resource_id'],
            array_column($fromVersion['blockers'], 'path')
        );
        $this->assertStringContainsString('MAT-EQ-03-FREE', $fromVersion['blockers'][0]['message']);
        $this->assertStringContainsString('REC-EQ-03-FREE', $fromVersion['blockers'][1]['message']);
    }

    public function test_te_eq_04_inactive_version_keeps_the_same_verdict_in_both_paths(): void
    {
        $context = $this->context('EQ-04');
        $fixture = $this->sheetWith(
            $context['company'],
            $context['item'],
            [$this->stageSpec($context)],
            TechnicalSheetVersion::STATUS_DRAFT
        );

        $fromVersion = $this->costService()->calculate(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            '1000'
        );

        $composition = $this->compositionOf($this->loadVersion($context, $fixture));
        $fromComposition = $this->costService()->calculateComposition(
            (int) $context['company']->id,
            $composition,
            $context['item'],
            '1000'
        );

        // T-EQ-04: D-5 é regra de `calculate()` (versão persistida), mas a
        // projeção carrega a mesma situação e a porta nova devolve o mesmo
        // `status` — quem aplica o portão vê o mesmo fato nos dois caminhos.
        $this->assertFalse($fromVersion['ready']);
        $this->assertSame('draft', $fromVersion['status']);
        $this->assertSame('version.not_active', $fromVersion['blockers'][0]['code']);
        $this->assertSame('status', $fromVersion['blockers'][0]['path']);
        $this->assertSame('draft', $composition->versionStatus);
        $this->assertSame($fromVersion['status'], $fromComposition['status']);

        // A composição em rascunho é aritmeticamente igual à versão ativa: o
        // bloqueio vem do estado, nunca de um número diferente (D-5 não muda conta).
        $this->assertTrue($fromComposition['ready']);
        $this->assertSame('1238.1000', $fromComposition['result']['totals']['total']);
    }


    // ---------------------------------------------------------------------
    // T-EQ-05 — toda quantidade de entrada mantém a mesma aritmética
    // ---------------------------------------------------------------------

    public function test_te_eq_05_quantity_variations_keep_the_arithmetic_identical(): void
    {
        $context = $this->context('EQ-05');
        $fixture = $this->sheetWith($context['company'], $context['item'], [$this->stageSpec($context)]);

        $companyId = (int) $context['company']->id;
        $sheetId = (int) $fixture['sheet']->id;
        $versionId = (int) $fixture['version']->id;
        $composition = $this->compositionOf($this->loadVersion($context, $fixture));

        // Quantidades do §3.8: abaixo do lote, exatamente o lote, acima e
        // fracionária. `0.0001` prova que o arredondamento por escala não muda.
        $expectedTotals = [
            '0.0001' => null,
            '1' => '51.1881',
            '1000' => '1238.1000',
            '1000.5' => '1288.6941',
        ];

        $expectedBatches = ['0.0001' => 1, '1' => 1, '1000' => 1, '1000.5' => 2];

        foreach (array_keys($expectedTotals) as $quantity) {
            $fromVersion = $this->costService()->calculate($companyId, $sheetId, $versionId, $quantity);
            $fromComposition = $this->costService()->calculateComposition(
                $companyId,
                $composition,
                $context['item'],
                $quantity
            );

            $this->assertTrue($fromVersion['ready'], "Falhou para Q={$quantity}");
            $this->assertSame(
                $this->withoutClock($fromVersion),
                $this->withoutClock($fromComposition),
                "Divergência entre os caminhos para Q={$quantity}"
            );
            $this->assertSame(
                $expectedBatches[$quantity],
                $fromVersion['result']['setup_batches'],
                "Lotes divergentes para Q={$quantity}"
            );

            if ($expectedTotals[$quantity] !== null) {
                $this->assertSame(
                    $expectedTotals[$quantity],
                    $fromVersion['result']['totals']['total'],
                    "Total divergente do esperado externo para Q={$quantity}"
                );
            }
        }
    }

    // ---------------------------------------------------------------------
    // T-EQ-06 — modalidades de preparação (R13-F1) idênticas nos dois caminhos
    // ---------------------------------------------------------------------

    public function test_te_eq_06_setup_cost_modes_charge_the_same_amount_in_both_paths(): void
    {
        $context = $this->context('EQ-06');

        $stageMode = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context),
        ]);

        $resourceMode = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context, [
                'setup_cost' => null,
                'setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_RESOURCE,
            ]),
        ]);

        $bothMode = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context, [
                'setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_STAGE_PLUS_RESOURCE,
            ]),
        ]);

        // Recurso: R$ 50,00 fixos por lote × 1 recurso × 2 lotes (Q=1500).
        $resourceCase = $this->compareEnvelope($context, $resourceMode, '1500');
        $this->assertSame('0.0000', $resourceCase['totals']['setup_stage']);
        $this->assertSame('100.0000', $resourceCase['totals']['setup_resource']);
        $this->assertSame('100.0000', $resourceCase['totals']['setup']);
        // Material 282,15 + tempo 1560,00 + preparação 100,00.
        $this->assertSame('1942.1500', $resourceCase['totals']['total']);

        // Etapa + recursos: 20,00 (etapa) + 50,00 (recurso) por lote × 2 lotes.
        $bothCase = $this->compareEnvelope($context, $bothMode, '1500');
        $this->assertSame('40.0000', $bothCase['totals']['setup_stage']);
        $this->assertSame('100.0000', $bothCase['totals']['setup_resource']);
        $this->assertSame('140.0000', $bothCase['totals']['setup']);
        $this->assertSame('1982.1500', $bothCase['totals']['total']);

        // Legado (`stage`) continua igual ao homologado no 04.C1.
        $stageCase = $this->compareEnvelope($context, $stageMode, '1500');
        $this->assertSame('40.0000', $stageCase['totals']['setup']);
        $this->assertSame('1882.1500', $stageCase['totals']['total']);
    }


    // ---------------------------------------------------------------------
    // T-PR-01 — a projeção copia o dado declarado, sem inventar valor
    // ---------------------------------------------------------------------

    public function test_tp_01_projection_copies_the_declared_data_verbatim(): void
    {
        $context = $this->context('PR-01');

        // Duas etapas criadas fora de ordem: a projeção precisa sair por `sequence`.
        $fixture = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context, ['sequence' => 2, 'label' => 'Acabamento']),
            $this->stageSpec($context, ['sequence' => 1, 'label' => 'Impressão']),
        ]);

        $version = $this->loadVersion($context, $fixture);
        $composition = $this->compositionOf($version);

        $stages = TechnicalSheetStage::query()
            ->where('technical_sheet_version_id', $version->id)
            ->orderBy('sequence')
            ->get();

        $this->assertCount(2, $stages);
        $this->assertSame([1, 2], array_column($composition->toArray()['stages'], 'sequence'));

        $expectedStages = [];

        foreach ($stages as $stage) {
            $materialLink = TechnicalSheetStageMaterial::query()
                ->where('technical_sheet_stage_id', $stage->id)
                ->firstOrFail();
            $resourceLink = TechnicalSheetStageResource::query()
                ->where('technical_sheet_stage_id', $stage->id)
                ->firstOrFail();

            $expectedStages[] = [
                'source_stage_id' => (int) $stage->id,
                'sequence' => (int) $stage->sequence,
                'label' => (string) $stage->label,
                'productive_operation_id' => (int) $stage->productive_operation_id,
                'run_time_minutes' => '0.5000',
                'setup_time_minutes' => '15.00',
                'setup_cost' => '20.0000',
                'setup_cost_mode' => TechnicalSheetStage::SETUP_COST_MODE_STAGE,
                'is_outsourced' => false,
                'outsourced_cost' => null,
                'outsourced_cost_basis' => null,
                'materials' => [[
                    'source_link_id' => (int) $materialLink->id,
                    'material_id' => (int) $context['material']->id,
                    'declared_quantity' => '0.0020',
                    'unit' => Material::UNIT_SHEET,
                    'material_unit_factor' => null,
                    'base_unit_factor' => '1000.000000',
                    'waste_percent' => '10.00',
                    'consumption_mode' => TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_UNIT,
                    'origin_rule_code' => null,
                ]],
                'resources' => [[
                    'source_link_id' => (int) $resourceLink->id,
                    'productive_resource_id' => (int) $context['resource']->id,
                    'multiplicity' => '1.0000',
                    'is_primary' => true,
                    'origin_rule_code' => null,
                ]],
                'origin_rule_code' => null,
            ];
        }

        $this->assertSame([
            'source_sheet_id' => (int) $fixture['sheet']->id,
            'source_version_id' => (int) $version->id,
            'source_version_number' => 1,
            'base_quantity' => '1000.0000',
            'base_unit' => 'thousand',
            'commercial_unit_factor' => null,
            'version_status' => TechnicalSheetVersion::STATUS_ACTIVE,
            'stages' => $expectedStages,
        ], $composition->toArray());

        // Nada é presumido: `null` declarado continua `null` no DTO (R-04).
        $this->assertNull($composition->stages[0]->outsourcedCost);
        $this->assertNull($composition->stages[0]->materials[0]->materialUnitFactor);
        $this->assertSame(2, $composition->stageCount());
    }


    // ---------------------------------------------------------------------
    // T-PR-02 — modalidade: verbatim quando válida, normalizada quando legada
    // ---------------------------------------------------------------------

    public function test_tp_02_projection_keeps_valid_modes_and_normalizes_legacy_ones(): void
    {
        $context = $this->context('PR-02');

        $modes = [
            TechnicalSheetStage::SETUP_COST_MODE_STAGE,
            TechnicalSheetStage::SETUP_COST_MODE_RESOURCE,
            TechnicalSheetStage::SETUP_COST_MODE_STAGE_PLUS_RESOURCE,
        ];

        foreach ($modes as $mode) {
            $fixture = $this->sheetWith($context['company'], $context['item'], [
                $this->stageSpec($context, ['setup_cost_mode' => $mode]),
            ]);

            $composition = $this->compositionOf($this->loadVersion($context, $fixture));

            $this->assertSame($mode, $composition->stages[0]->resolvedSetupCostMode());
            $this->assertSame($mode, $composition->toArray()['stages'][0]['setup_cost_mode']);
            $this->assertSame(
                in_array($mode, TechnicalSheetStage::SETUP_COST_MODES_REQUIRING_DECLARED_COST, true),
                $composition->stages[0]->chargesDeclaredSetupCost()
            );
            $this->assertSame(
                $mode !== TechnicalSheetStage::SETUP_COST_MODE_STAGE,
                $composition->stages[0]->chargesResourceSetupCost()
            );
        }

        // Etapa legada: valor fora do vocabulário (o que uma carga antiga poderia
        // conter) cai em `stage` como o motor sempre fez — e o dado **não** é
        // corrigido pela projeção (§2.5 / R-13).
        $legacy = $this->sheetWith($context['company'], $context['item'], [$this->stageSpec($context)]);
        $stage = TechnicalSheetStage::query()
            ->where('technical_sheet_version_id', $legacy['version']->id)
            ->firstOrFail();

        DB::table('technical_sheet_stages')
            ->where('id', $stage->id)
            ->update(['setup_cost_mode' => 'modalidade-antiga']);

        $composition = $this->compositionOf($this->loadVersion($context, $legacy));

        $this->assertSame(TechnicalSheetStage::SETUP_COST_MODE_STAGE, $composition->stages[0]->resolvedSetupCostMode());
        $this->assertSame(
            'modalidade-antiga',
            DB::table('technical_sheet_stages')->where('id', $stage->id)->value('setup_cost_mode')
        );
    }

    // ---------------------------------------------------------------------
    // T-PR-03 — insumo de outra empresa nunca é resolvido (D-B1-03)
    // ---------------------------------------------------------------------

    public function test_tp_03_resolver_never_resolves_insumos_of_another_company(): void
    {
        $owner = $this->context('PR-03-A');
        $alien = $this->context('PR-03-B');

        // A escrita do 04.B recusa insumo de outra empresa, então o cenário é
        // montado em dois passos: ficha válida na empresa A e, depois, os ids
        // gravados são trocados pelos da empresa B direto no banco — é o dado
        // hostil que o resolvedor precisa recusar (§7 / D-B1-03).
        $fixture = $this->sheetWith($owner['company'], $owner['item'], [$this->stageSpec($owner)]);

        $stage = TechnicalSheetStage::query()
            ->where('technical_sheet_version_id', $fixture['version']->id)
            ->firstOrFail();

        DB::table('technical_sheet_stages')
            ->where('id', $stage->id)
            ->update(['productive_operation_id' => (int) $alien['operation']->id]);
        DB::table('technical_sheet_stage_resources')
            ->where('technical_sheet_stage_id', $stage->id)
            ->update(['productive_resource_id' => (int) $alien['resource']->id]);
        DB::table('technical_sheet_stage_materials')
            ->where('technical_sheet_stage_id', $stage->id)
            ->update(['material_id' => (int) $alien['material']->id]);

        $composition = $this->compositionOf($this->loadVersion($owner, $fixture));
        $map = $this->resolver()->resolve((int) $owner['company']->id, $composition);

        $this->assertNull($map->material((int) $alien['material']->id));
        $this->assertNull($map->referenceCost((int) $alien['material']->id));
        $this->assertNull($map->resource((int) $alien['resource']->id));
        $this->assertNull($map->hourlyCost((int) $alien['resource']->id));
        $this->assertNull($map->fixedSetupCost((int) $alien['resource']->id));
        $this->assertNull($map->operation((int) $alien['operation']->id));
        $this->assertTrue($map->isEmpty());

        // E o D-2 trata o insumo ausente como custo não declarado: bloqueia em
        // vez de usar o custo da outra empresa.
        $envelope = $this->costService()->calculateComposition(
            (int) $owner['company']->id,
            $composition,
            $owner['item'],
            '1000'
        );

        $this->assertFalse($envelope['ready']);
        $this->assertNull($envelope['result']);
        $this->assertSame(
            ['material.zero_cost', 'stage.resource_zero_cost'],
            array_column($envelope['blockers'], 'code')
        );

        // Controle positivo: na empresa dona dos insumos a conta fecha.
        $ownFixture = $this->sheetWith($owner['company'], $owner['item'], [$this->stageSpec($owner)]);
        $ownEnvelope = $this->costService()->calculateComposition(
            (int) $owner['company']->id,
            $this->compositionOf($this->loadVersion($owner, $ownFixture)),
            $owner['item'],
            '1000'
        );

        $this->assertTrue($ownEnvelope['ready']);
        $this->assertSame('1238.1000', $ownEnvelope['result']['totals']['total']);
    }


    // ---------------------------------------------------------------------
    // T-PR-04 — nenhuma consulta por insumo, nenhum N+1
    // ---------------------------------------------------------------------

    public function test_tp_04_composition_path_uses_three_bulk_queries_and_no_n_plus_one(): void
    {
        $context = $this->context('PR-04');
        $secondMaterial = $this->materialFor($context['company'], 'MAT-PR-04-2', '12.5');
        $secondResource = $this->resourceFor($context['company'], 'REC-PR-04-2', '90');

        // Etapa 2 com insumos **distintos** (a escrita do 04.B recusa repetir
        // recurso/material entre etapas): 5 insumos no total, ainda 3 consultas.
        $fixture = $this->sheetWith($context['company'], $context['item'], [
            $this->stageSpec($context),
            $this->stageSpec($context, [
                'sequence' => 2,
                'label' => 'Acabamento',
                'resources' => [$this->resourceLinkSpec((int) $secondResource->id)],
                'materials' => [$this->materialLinkSpec((int) $secondMaterial->id)],
            ]),
        ]);

        $version = $this->loadVersion($context, $fixture);
        $composition = $this->compositionOf($version);
        $companyId = (int) $context['company']->id;

        // Caminho da versão: as relações já vêm carregadas pelo serviço, logo o
        // resolvedor não dispara nada.
        DB::flushQueryLog();
        DB::enableQueryLog();
        $fromRelations = $this->resolver()->fromRelations($version);
        $relationQueries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertSame([], $relationQueries);

        // Caminho da composição: uma consulta em lote por tipo de insumo,
        // independente de haver 2, 20 ou 200 vínculos.
        DB::flushQueryLog();
        DB::enableQueryLog();
        $map = $this->resolver()->resolve($companyId, $composition);
        $resolveQueries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertCount(3, $resolveQueries);
        $this->assertSame(
            ['materials', 'productive_resources', 'productive_operations'],
            array_map(
                static fn (array $entry): string => (string) preg_replace('/^.*from `([^`]+)`.*$/s', '$1', $entry['query']),
                $resolveQueries
            )
        );

        // As duas portas concordam no mapa (mesma empresa, mesmos insumos): o
        // resolvedor em lote não inventa nem omite nada em relação às relações
        // já carregadas.
        foreach ([$context['material'], $secondMaterial] as $material) {
            $this->assertSame(
                $fromRelations->material((int) $material->id),
                $map->material((int) $material->id),
                'Material divergente entre as portas: ' . $material->code
            );
            $this->assertSame(
                $fromRelations->referenceCost((int) $material->id),
                $map->referenceCost((int) $material->id)
            );
        }

        foreach ([$context['resource'], $secondResource] as $resource) {
            $this->assertSame(
                $fromRelations->resource((int) $resource->id),
                $map->resource((int) $resource->id),
                'Recurso divergente entre as portas: ' . $resource->code
            );
            $this->assertSame(
                $fromRelations->hourlyCost((int) $resource->id),
                $map->hourlyCost((int) $resource->id)
            );
            $this->assertSame(
                $fromRelations->fixedSetupCost((int) $resource->id),
                $map->fixedSetupCost((int) $resource->id)
            );
        }

        $this->assertSame(
            $fromRelations->operation((int) $context['operation']->id),
            $map->operation((int) $context['operation']->id)
        );

        // Leitura do mapa não consulta nada.
        DB::flushQueryLog();
        DB::enableQueryLog();
        $map->material((int) $context['material']->id);
        $map->referenceCost((int) $context['material']->id);
        $map->resource((int) $context['resource']->id);
        $map->hourlyCost((int) $context['resource']->id);
        $map->fixedSetupCost((int) $context['resource']->id);
        $map->operation((int) $context['operation']->id);
        $lookupQueries = DB::getQueryLog();
        DB::disableQueryLog();

        $this->assertSame([], $lookupQueries);
    }

    // ---------------------------------------------------------------------
    // T-PR-05 — projeção determinística e sem efeito colateral
    // ---------------------------------------------------------------------

    public function test_tp_05_projection_is_deterministic_and_read_only(): void
    {
        $context = $this->context('PR-05');
        $fixture = $this->sheetWith($context['company'], $context['item'], [$this->stageSpec($context)]);
        $version = $this->loadVersion($context, $fixture);

        $before = $this->snapshot($version, $context);

        $first = $this->compositionOf($version);
        $second = $this->compositionOf($version);

        $this->assertSame($first->toArray(), $second->toArray());

        // Projetar não grava: nenhum campo da ficha, da versão, da etapa ou dos
        // vínculos muda de valor.
        $this->assertSame($before, $this->snapshot($version, $context));

        // Fator comercial declarado atravessa a projeção sem conversão na tela/motor.
        DB::table('technical_sheet_versions')
            ->where('id', $version->id)
            ->update(['commercial_unit_factor' => '1000.000000']);

        $projected = $this->compositionOf($this->loadVersion($context, $fixture));

        $this->assertSame('1000.000000', $projected->commercialUnitFactor);
        $this->assertSame('1000.000000', $projected->toArray()['commercial_unit_factor']);
    }


    // ---------------------------------------------------------------------
    // T-PR-06 — a porta L3 continua segura quando chamada isoladamente
    // ---------------------------------------------------------------------

    public function test_tp_06_shared_core_still_guards_its_own_inputs(): void
    {
        $context = $this->context('PR-06');

        // Modalidade fora do vocabulário numa composição montada à mão: o núcleo
        // recusa em vez de cobrar a parcela errada (§2.5) — é a única regra nova
        // do F1 e ela não pode passar em silêncio.
        $unknownMode = new TechnicalSheetCostComposition(
            sourceSheetId: null,
            sourceVersionId: null,
            sourceVersionNumber: null,
            baseQuantity: '1000.0000',
            baseUnit: CatalogItem::UNIT_THOUSAND,
            commercialUnitFactor: null,
            versionStatus: null,
            stages: [new CompositionStage(
                sourceStageId: null,
                sequence: 1,
                label: 'Etapa montada à mão',
                productiveOperationId: null,
                runTimeMinutes: '0.5000',
                setupTimeMinutes: '15.00',
                setupCost: '20.0000',
                setupCostMode: 'modalidade-antiga',
                isOutsourced: false,
                outsourcedCost: null,
                outsourcedCostBasis: null,
            )],
        );

        try {
            $this->costService()->calculateFromComposition(
                $unknownMode,
                $context['item'],
                '1000',
                CostInsumoMap::empty()
            );

            $this->fail('A modalidade fora do vocabulário deveria ser recusada pelo núcleo.');
        } catch (InvalidArgumentException $exception) {
            $this->assertStringContainsString(
                TechnicalSheetCostService::CODE_COMPOSITION_SETUP_COST_MODE_INVALID,
                $exception->getMessage()
            );
        }

        // Quantidade não positiva também é barrada na porta, sem depender do HTTP.
        try {
            $this->costService()->calculateFromComposition(
                new TechnicalSheetCostComposition(
                    null,
                    null,
                    null,
                    '1000.0000',
                    CatalogItem::UNIT_THOUSAND,
                    null
                ),
                $context['item'],
                '0',
                CostInsumoMap::empty()
            );

            $this->fail('Quantidade zero deveria ser recusada pelo núcleo.');
        } catch (ValidationException $exception) {
            $this->assertSame(
                ['A quantidade deve ser maior que zero.'],
                $exception->errors()['quantity'] ?? []
            );
        }
    }


    // ---------------------------------------------------------------------
    // Fixtures — o cenário homologado do 04.C1/R13, montado por Eloquent
    // ---------------------------------------------------------------------

    /**
     * Referências mínimas do cenário: empresa, usuário, item, operação, recurso e
     * material.
     *
     * Mesmo desenho de `TechnicalSheetCostCalculationTest`, sem a camada de
     * permissão (o teste não passa por HTTP) e sem autenticação. O usuário existe
     * porque a escrita do 04.B audita a criação da ficha
     * (`audit_logs.user_id` é obrigatório).
     *
     * @return array{company: Company, item: CatalogItem, operation: ProductiveOperation, resource: ProductiveResource, material: Material}
     */
    private function context(string $label): array
    {
        $company = Company::create([
            'name' => 'Empresa ' . $label . ' ' . uniqid(),
            'cnpj' => (string) random_int(10000000000000, 99999999999999),
            'plan_id' => $this->planId('basic'),
            'status' => 'active',
            'settings' => [],
        ]);

        $group = Group::create([
            'company_id' => $company->id,
            'name' => 'Grupo ' . $label . ' ' . uniqid(),
            'is_active' => true,
        ]);

        User::create([
            'company_id' => $company->id,
            'group_id' => $group->id,
            'name' => 'Usuário ' . $label,
            'email' => 'b1f1-' . uniqid() . '@example.com',
            'password' => Hash::make('Password#123'),
            'role' => 'admin',
            'status' => 'active',
        ]);

        return [
            'company' => $company,
            'item' => $this->catalogItemFor($company),
            'operation' => $this->operationFor($company),
            // R$ 120/h e R$ 50,00 fixos por lote: os valores homologados do 04.C1.
            'resource' => $this->resourceFor($company, 'REC-' . $label, '120'),
            // R$ 85,50 por folha: idem.
            'material' => $this->materialFor($company, 'MAT-' . $label, '85.5'),
        ];
    }

    private function catalogItemFor(Company $company): CatalogItem
    {
        $category = CatalogCategory::create([
            'company_id' => $company->id,
            'name' => 'Impressos ' . uniqid(),
            'description' => 'Categoria criada pela prova de equivalência do custo.',
            'status' => 'active',
        ]);

        return CatalogItem::create([
            'company_id' => $company->id,
            'catalog_category_id' => $category->id,
            'code' => 'ITEM-' . uniqid(),
            'name' => 'Placa ACM ' . uniqid(),
            'description' => 'Item usado na prova de equivalência do custo.',
            'modality' => CatalogItem::MODALITY_STANDARDIZED,
            'unit' => CatalogItem::UNIT_THOUSAND,
            'status' => CatalogItem::STATUS_ACTIVE,
        ]);
    }

    private function operationFor(Company $company): ProductiveOperation
    {
        $process = ProductiveProcess::create([
            'company_id' => $company->id,
            'code' => 'PROC-' . uniqid(),
            'name' => 'Processo de custo',
            'description' => 'Processo criado pela prova de equivalência do custo.',
            'sequence' => 1,
            'status' => ProductiveProcess::STATUS_ACTIVE,
        ]);

        return ProductiveOperation::create([
            'company_id' => $company->id,
            'productive_process_id' => $process->id,
            'code' => 'OP-' . uniqid(),
            'name' => 'Impressão para custo',
            'description' => 'Operação criada pela prova de equivalência do custo.',
            'sequence' => 1,
            'setup_time_minutes' => 10,
            'run_time_minutes' => 1.5,
            'status' => ProductiveOperation::STATUS_ACTIVE,
        ]);
    }


    private function resourceFor(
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

    private function materialFor(Company $company, string $code, string $referenceCost): Material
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
            'type' => Material::TYPE_PAPER,
            'unit' => Material::UNIT_SHEET,
            'reference_cost' => $referenceCost,
            'cost_updated_at' => '2026-10-01',
            'status' => Material::STATUS_ACTIVE,
        ]);
    }

    /**
     * Etapa do cenário: 0,5 min de execução por peça, 15 min de preparação por
     * lote e R$ 20,00 declarados de preparação — os números homologados do 04.C1.
     *
     * Os overrides usam `array_key_exists` (e não `array_merge`) para que um
     * `null` explícito sobreviva: em vários cenários "não declarado" é justamente
     * o que se quer provar.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function stageSpec(array $context, array $overrides = []): array
    {
        $stage = [
            'sequence' => 1,
            'label' => 'Impressão',
            'productive_operation_id' => (int) $context['operation']->id,
            'setup_time_minutes' => 15,
            'setup_cost' => 20,
            'run_time_minutes' => 0.5,
            'is_outsourced' => false,
            'resources' => [$this->resourceLinkSpec((int) $context['resource']->id)],
            'materials' => [$this->materialLinkSpec((int) $context['material']->id)],
        ];

        foreach ($overrides as $key => $value) {
            $stage[$key] = $value;
        }

        return $stage;
    }

    /**
     * Vínculo de material do cenário: 0,0020 folha por peça, fator 1.000 da
     * unidade base e 10% de perda → R$ 0,1881 por peça com a chapa a R$ 85,50.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function materialLinkSpec(int $materialId, array $overrides = []): array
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
    private function resourceLinkSpec(int $resourceId, array $overrides = []): array
    {
        return array_merge([
            'productive_resource_id' => $resourceId,
            'quantity' => 1,
            'is_primary' => true,
        ], $overrides);
    }


    /**
     * Cria a ficha pelo serviço oficial (04.B) e ativa a versão.
     *
     * A ativação é feita por `update` direto porque o portão de aptidão é objeto
     * de `TechnicalSheetsModuleTest`; aqui interessa o estado persistido. As
     * guardas `active_guard`/`draft_guard` são mantidas coerentes (unicidade de
     * versão ativa e de rascunho por ficha).
     *
     * @param  array<int, array<string, mixed>>  $stages
     * @return array{sheet: TechnicalSheet, version: TechnicalSheetVersion}
     */
    private function sheetWith(
        Company $company,
        CatalogItem $item,
        array $stages,
        string $status = TechnicalSheetVersion::STATUS_ACTIVE
    ): array {
        $request = Request::create('/api/v1/technical-sheets', 'POST');

        $sheet = $this->sheetService()->create(
            (int) $company->id,
            [
                'catalog_item_id' => (int) $item->id,
                'code' => 'FT-' . uniqid(),
                'name' => 'Ficha técnica ' . uniqid(),
                'notes' => 'Cenário da prova de equivalência do núcleo de custo (B1-F1).',
                'version' => [
                    'base_quantity' => 1000,
                    'base_unit' => CatalogItem::UNIT_THOUSAND,
                    'effective_from' => '2026-11-04',
                    'notes' => 'Versão da prova de equivalência.',
                    'variables' => [],
                    'stages' => $stages,
                ],
            ],
            (int) User::query()->where('company_id', $company->id)->value('id'),
            $request
        );

        $version = TechnicalSheetVersion::query()
            ->where('technical_sheet_id', $sheet->id)
            ->orderBy('version')
            ->firstOrFail();

        if ($status === TechnicalSheetVersion::STATUS_ACTIVE) {
            TechnicalSheetVersion::query()->where('id', $version->id)->update([
                'status' => TechnicalSheetVersion::STATUS_ACTIVE,
                'active_guard' => 1,
                'draft_guard' => null,
                'activated_at' => now(),
            ]);

            $version = $version->refresh();
        }

        return ['sheet' => $sheet, 'version' => $version];
    }

    /**
     * Carrega a versão pelas relações oficiais (`findVersion` + `stages`), que é
     * o insumo do projector.
     *
     * @param  array{sheet: TechnicalSheet, version: TechnicalSheetVersion}  $fixture
     */
    private function loadVersion(array $context, array $fixture): TechnicalSheetVersion
    {
        return $this->sheetService()->findVersion(
            (int) $context['company']->id,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id
        );
    }

    private function compositionOf(TechnicalSheetVersion $version): TechnicalSheetCostComposition
    {
        return $this->projector()->project($version);
    }

    /**
     * Executa os dois caminhos para a mesma quantidade e devolve o envelope
     * antigo.
     *
     * A igualdade do envelope inteiro (salvo `calculated_at`, que é relógio) é
     * pré-requisito de cada cenário: qualquer divergência entre o caminho
     * histórico e o núcleo compartilhado aparece aqui antes das asserções
     * específicas.
     *
     * @param  array{sheet: TechnicalSheet, version: TechnicalSheetVersion}  $fixture
     * @return array<string, mixed>
     */
    private function compareEnvelope(array $context, array $fixture, string $quantity = '1000'): array
    {
        $companyId = (int) $context['company']->id;

        $fromVersion = $this->costService()->calculate(
            $companyId,
            (int) $fixture['sheet']->id,
            (int) $fixture['version']->id,
            $quantity
        );

        $fromComposition = $this->costService()->calculateComposition(
            $companyId,
            $this->compositionOf($this->loadVersion($context, $fixture)),
            $context['item'],
            $quantity
        );

        $this->assertTrue(
            $fromVersion['ready'],
            'A versão deveria ser calculável: ' . json_encode($fromVersion['blockers'])
        );
        $this->assertSame($this->withoutClock($fromVersion), $this->withoutClock($fromComposition));

        return $fromVersion['result'];
    }

    /**
     * @param  array<string, mixed>  $envelope
     * @return array<string, mixed>
     */
    private function withoutClock(array $envelope): array
    {
        unset($envelope['result']['calculated_at']);

        return $envelope;
    }


    /**
     * Fotografia determinística do que está persistido para a versão.
     *
     * Usada para provar que o cálculo (e o projeto da composição) não escrevem
     * nada: o JSON é comparado antes e depois das chamadas.
     */
    private function snapshot(TechnicalSheetVersion $version): string
    {
        $stageIds = TechnicalSheetStage::query()
            ->where('technical_sheet_version_id', $version->id)
            ->orderBy('id')
            ->pluck('id')
            ->all();

        return (string) json_encode([
            'sheet' => DB::table('technical_sheets')
                ->where('id', $version->technical_sheet_id)
                ->get(),
            'version' => DB::table('technical_sheet_versions')
                ->where('id', $version->id)
                ->get(),
            'stages' => DB::table('technical_sheet_stages')
                ->whereIn('id', $stageIds)
                ->orderBy('id')
                ->get(),
            'resources' => DB::table('technical_sheet_stage_resources')
                ->whereIn('technical_sheet_stage_id', $stageIds)
                ->orderBy('id')
                ->get(),
            'materials' => DB::table('technical_sheet_stage_materials')
                ->whereIn('technical_sheet_stage_id', $stageIds)
                ->orderBy('id')
                ->get(),
        ]);
    }

    // ---------------------------------------------------------------------
    // Acesso às peças do módulo, sempre pelo container (sem `new`)
    // ---------------------------------------------------------------------

    private function sheetService(): TechnicalSheetService
    {
        return $this->app->make(TechnicalSheetService::class);
    }

    private function costService(): TechnicalSheetCostService
    {
        return $this->app->make(TechnicalSheetCostService::class);
    }

    private function readiness(): TechnicalSheetReadinessService
    {
        return $this->app->make(TechnicalSheetReadinessService::class);
    }

    private function resolver(): TechnicalSheetCostInsumoResolver
    {
        return $this->app->make(TechnicalSheetCostInsumoResolver::class);
    }

    private function projector(): TechnicalSheetCostCompositionProjector
    {
        return $this->app->make(TechnicalSheetCostCompositionProjector::class);
    }
}

