<?php

namespace App\Modules\TechnicalSheets\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-04.C1 — motor de custo da ficha técnica.
 *
 * Serviço **puro** (como `TechnicalSheetReadinessService`): não escreve, não
 * persiste, não audita e não altera a estrutura da versão. A conta é derivada
 * a cada leitura a partir do que está declarado na versão ativa.
 *
 * Contrato aplicado (GRAF-BASE-04.B0):
 * - C1  custo de material  = consumo na unidade do material × `reference_cost`
 * - C2  custo de tempo     = (minutos totais / 60) × `hourly_cost` × multiplicidade
 * - C3  preparação e custo fixo valem **uma vez por lote** (D-3, `ceil(Q / BQ)`)
 * - C5  terceirizado é **adicional** e não soma preparação de recurso
 * - C6  `f_b` não entra na multiplicação (§3.11); só `f_m` converte consumo
 * - C7  nenhum `float`: toda a aritmética é BCMath e o arredondamento acontece
 *       **apenas na saída** (4 casas para dinheiro, 6 para quantidades)
 * - D-2  material ou recurso com custo zero **bloqueia** o cálculo (não é custo
 *       silenciosamente igual a zero)
 */
class TechnicalSheetCostService
{
    /** Somente versão ativa entra no cálculo (§6.5 / D-5). */
    public const CODE_VERSION_NOT_ACTIVE = 'version.not_active';

    /** D-2: custo unitário do material não declarado (ou zero). */
    public const CODE_MATERIAL_ZERO_COST = 'material.zero_cost';

    /** D-2: custo/hora do recurso não declarado (ou zero). */
    public const CODE_RESOURCE_ZERO_COST = 'stage.resource_zero_cost';

    private const MONEY_SCALE = 4;

    private const UNIT_COST_SCALE = 6;

    private const QUANTITY_SCALE = 6;

    private const DECLARED_QUANTITY_SCALE = 4;

    private const MINUTES_SCALE = 4;

    private const PERCENT_SCALE = 2;

    public function __construct(
        private readonly TechnicalSheetService $sheetService,
        private readonly TechnicalSheetReadinessService $readiness
    ) {
    }

    /**
     * Calcula o custo estimado de uma versão ativa para uma quantidade `Q`.
     *
     * @return array{
     *     ready: bool,
     *     status: string,
     *     blockers: array<int, array{code: string, message: string, path: string}>,
     *     result: array<string, mixed>|null
     * }
     */
    public function calculate(int $companyId, int $sheetId, int $versionId, mixed $quantity): array
    {
        // Isolamento multiempresa: a ficha e a versão são resolvidas com
        // `company_id` e o vínculo ficha↔versão, como em `show`/`showVersion`
        // (registro de outra empresa responde 404, nunca 200).
        $sheet = $this->sheetService->find($companyId, $sheetId);
        $version = $this->sheetService->findVersion($companyId, $sheetId, $versionId);

        $amount = BcMath::of($quantity);

        if (BcMath::compare($amount, '0') <= 0) {
            throw ValidationException::withMessages([
                'quantity' => ['A quantidade deve ser maior que zero.'],
            ]);
        }

        if ($version->status !== TechnicalSheetVersion::STATUS_ACTIVE) {
            return [
                'ready' => false,
                'status' => (string) $version->status,
                'blockers' => [[
                    'code' => self::CODE_VERSION_NOT_ACTIVE,
                    'message' => 'Somente versões ativas podem ser usadas no cálculo de custo.',
                    'path' => 'status',
                ]],
                'result' => null,
            ];
        }

        $item = $sheet->item;

        if ($item === null) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        // Reaproveita a aptidão do 04.B (R-16) como pré-condição: sem ela a
        // conta combinaria nulos e devolveria um número enganoso.
        $blockers = $this->readiness->evaluate($version, $item)['blockers'];

        if ($blockers === []) {
            $blockers = $this->zeroCostBlockers($version);
        }

        if ($blockers !== []) {
            return [
                'ready' => false,
                'status' => (string) $version->status,
                'blockers' => array_values($blockers),
                'result' => null,
            ];
        }

        return [
            'ready' => true,
            'status' => (string) $version->status,
            'blockers' => [],
            'result' => $this->buildResult($version, $item, $amount),
        ];
    }

    /**
     * D-2: custo zero não é custo — bloqueia apontando o campo a corrigir.
     *
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function zeroCostBlockers(TechnicalSheetVersion $version): array
    {
        $blockers = [];

        foreach ($version->stages->values() as $stageIndex => $stage) {
            foreach ($stage->materials->values() as $materialIndex => $link) {
                if (BcMath::isZero($link->material?->reference_cost)) {
                    $blockers[] = [
                        'code' => self::CODE_MATERIAL_ZERO_COST,
                        'message' => sprintf(
                            'Etapa %d: o material "%s" está com custo unitário zero. Atualize o custo do material para calcular.',
                            (int) $stage->sequence,
                            (string) ($link->material?->name ?? $link->material_id)
                        ),
                        'path' => "stages.{$stageIndex}.materials.{$materialIndex}.material_id",
                    ];
                }
            }

            foreach ($stage->resources->values() as $resourceIndex => $link) {
                if (BcMath::isZero($link->resource?->hourly_cost)) {
                    $blockers[] = [
                        'code' => self::CODE_RESOURCE_ZERO_COST,
                        'message' => sprintf(
                            'Etapa %d: o recurso "%s" está com custo/hora zero. Atualize o custo do recurso para calcular.',
                            (int) $stage->sequence,
                            (string) ($link->resource?->name ?? $link->productive_resource_id)
                        ),
                        'path' => "stages.{$stageIndex}.resources.{$resourceIndex}.productive_resource_id",
                    ];
                }
            }
        }

        return $blockers;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildResult(TechnicalSheetVersion $version, CatalogItem $item, string $quantity): array
    {
        $baseQuantity = BcMath::of($version->base_quantity);

        // D-3 / C3: lotes inteiros de `BQ`; `Q < BQ` continua sendo 1 lote.
        $batches = BcMath::ceilDiv($quantity, $baseQuantity);

        $totals = [
            'materials' => '0',
            'time' => '0',
            'setup' => '0',
            'outsourced' => '0',
        ];

        $stages = [];

        foreach ($version->stages->values() as $stage) {
            $computed = $this->computeStage($stage, $quantity, $baseQuantity, $batches);

            foreach (array_keys($totals) as $key) {
                $totals[$key] = BcMath::add($totals[$key], $computed[$key]);
            }

            $stages[] = $computed['payload'];
        }

        $total = BcMath::add(
            BcMath::add($totals['materials'], $totals['time']),
            BcMath::add($totals['setup'], $totals['outsourced'])
        );

        $commercialFactor = $version->commercial_unit_factor !== null
            ? BcMath::of($version->commercial_unit_factor)
            : null;

        return [
            'technical_sheet_id' => (int) $version->technical_sheet_id,
            'technical_sheet_version_id' => (int) $version->id,
            'version' => (int) $version->version,
            'status' => (string) $version->status,
            'status_label' => (string) (TechnicalSheetVersion::STATUS_LABELS[$version->status] ?? $version->status),
            'base_quantity' => BcMath::round($baseQuantity, self::DECLARED_QUANTITY_SCALE),
            'base_unit' => $version->base_unit,
            'base_unit_label' => UnitVocabulary::labelOf($version->base_unit),
            'quantity' => BcMath::round($quantity, self::DECLARED_QUANTITY_SCALE),
            'setup_batches' => (int) $batches,
            'commercial_unit' => $item->unit,
            'commercial_unit_label' => UnitVocabulary::labelOf($item->unit),
            'commercial_unit_factor' => $commercialFactor !== null
                ? BcMath::round($commercialFactor, self::UNIT_COST_SCALE)
                : null,
            // C2/C7: a divisão por Q só aparece **depois** dos totais.
            'commercial_quantity' => $commercialFactor !== null
                ? BcMath::round(BcMath::div($quantity, $commercialFactor), self::QUANTITY_SCALE)
                : null,
            'totals' => [
                'materials' => $this->money($totals['materials']),
                'time' => $this->money($totals['time']),
                'setup' => $this->money($totals['setup']),
                'outsourced' => $this->money($totals['outsourced']),
                'total' => $this->money($total),
                'unit_cost' => BcMath::round(BcMath::div($total, $quantity), self::UNIT_COST_SCALE),
            ],
            'stages' => $stages,
            'calculated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * @return array{
     *     materials: string,
     *     time: string,
     *     setup: string,
     *     outsourced: string,
     *     payload: array<string, mixed>
     * }
     */
    private function computeStage(
        TechnicalSheetStage $stage,
        string $quantity,
        string $baseQuantity,
        string $batches
    ): array {
        // C2: execução escala com a quantidade produzida.
        $runMinutes = BcMath::mul($stage->run_time_minutes, $quantity);

        // C3/D-3: preparação de máquina vale por lote inteiro iniciado.
        $setupMinutes = BcMath::mul($stage->setup_time_minutes, $batches);
        $totalMinutes = BcMath::add($runMinutes, $setupMinutes);
        $hours = BcMath::div($totalMinutes, '60');

        $materialsCost = '0';
        $materialRows = [];

        foreach ($stage->materials->values() as $link) {
            $material = $this->computeMaterial($link, $quantity, $baseQuantity);

            $materialsCost = BcMath::add($materialsCost, $material['cost']);
            $materialRows[] = $material['payload'];
        }

        // C2: o tempo da etapa é o mesmo para todos os recursos; a
        // multiplicidade do recurso secundário multiplica o custo/hora.
        $timeCost = '0';
        $resourceRows = [];

        foreach ($stage->resources->values() as $link) {
            $hourlyCost = BcMath::of($link->resource?->hourly_cost);
            $multiplicity = BcMath::of($link->quantity);
            $rowCost = BcMath::mul(BcMath::mul($hours, $hourlyCost), $multiplicity);

            $timeCost = BcMath::add($timeCost, $rowCost);

            $resourceRows[] = [
                'id' => (int) $link->id,
                'productive_resource_id' => (int) $link->productive_resource_id,
                'code' => $link->resource?->code,
                'name' => $link->resource?->name,
                'is_primary' => (bool) $link->is_primary,
                'quantity' => BcMath::round($multiplicity, self::DECLARED_QUANTITY_SCALE),
                'hourly_cost' => $this->money($hourlyCost),
                'minutes' => BcMath::round($totalMinutes, self::MINUTES_SCALE),
                'cost' => $this->money($rowCost),
            ];
        }

        $setupCost = BcMath::mul($stage->setup_cost, $batches);
        $outsourcedCost = $this->computeOutsourced($stage, $quantity, $baseQuantity);

        $stageTotal = BcMath::add(
            BcMath::add($materialsCost, $timeCost),
            BcMath::add($setupCost, $outsourcedCost)
        );

        return [
            'materials' => $materialsCost,
            'time' => $timeCost,
            'setup' => $setupCost,
            'outsourced' => $outsourcedCost,
            'payload' => [
                'id' => (int) $stage->id,
                'sequence' => (int) $stage->sequence,
                'label' => $this->stageLabel($stage),
                'productive_operation_id' => (int) $stage->productive_operation_id,
                'operation_code' => $stage->operation?->code,
                'operation_name' => $stage->operation?->name,
                'is_outsourced' => (bool) $stage->is_outsourced,
                'outsourced_cost_basis' => $stage->is_outsourced ? $stage->outsourced_cost_basis : null,
                'outsourced_cost_basis_label' => $stage->is_outsourced
                    ? TechnicalSheetStage::outsourcedBasisLabel($stage->outsourced_cost_basis)
                    : null,
                'run_minutes' => BcMath::round($runMinutes, self::MINUTES_SCALE),
                'setup_minutes' => BcMath::round($setupMinutes, self::MINUTES_SCALE),
                'total_minutes' => BcMath::round($totalMinutes, self::MINUTES_SCALE),
                'materials' => $materialRows,
                'resources' => $resourceRows,
                'materials_cost' => $this->money($materialsCost),
                'time_cost' => $this->money($timeCost),
                'setup_cost' => $this->money($setupCost),
                'outsourced_cost' => $this->money($outsourcedCost),
                'total' => $this->money($stageTotal),
            ],
        ];
    }

    /**
     * C1/C6: consumo declarado → unidade do material → perda → custo.
     *
     * @return array{cost: string, payload: array<string, mixed>}
     */
    private function computeMaterial(
        TechnicalSheetStageMaterial $link,
        string $quantity,
        string $baseQuantity
    ): array {
        $declared = BcMath::of($link->quantity);

        // §3.11: `per_unit` escala linearmente com Q; `per_batch` cresce na
        // proporção `Q / BQ` (proporcional, sem arredondar lote — D-3 só
        // arredonda lotes para preparação).
        $consumedBase = $link->consumption_mode === TechnicalSheetStageMaterial::CONSUMPTION_MODE_PER_BATCH
            ? BcMath::div(BcMath::mul($declared, $quantity), $baseQuantity)
            : BcMath::mul($declared, $quantity);

        // C6: `f_m` converte a unidade de consumo na unidade do material
        // (`u / f_m`); `f_b` **não** entra na multiplicação.
        $materialUnitFactor = $link->material_unit_factor !== null
            ? BcMath::of($link->material_unit_factor)
            : '1';

        $consumedMaterial = BcMath::div($consumedBase, $materialUnitFactor);

        $wastePercent = BcMath::of($link->waste_percent);
        $wasteFactor = BcMath::add('1', BcMath::div($wastePercent, '100'));
        $consumedWithWaste = BcMath::mul($consumedMaterial, $wasteFactor);

        $material = $link->material;
        $unitCost = BcMath::of($material?->reference_cost);
        $cost = BcMath::mul($consumedWithWaste, $unitCost);

        return [
            'cost' => $cost,
            'payload' => [
                'id' => (int) $link->id,
                'material_id' => (int) $link->material_id,
                'material_code' => $material?->code,
                'material_name' => $material?->name,
                'consumption_mode' => (string) $link->consumption_mode,
                'consumption_mode_label' => TechnicalSheetStageMaterial::consumptionModeLabel($link->consumption_mode),
                'unit' => $link->unit,
                'unit_label' => UnitVocabulary::labelOf($link->unit),
                'material_unit' => $material?->unit,
                'material_unit_label' => UnitVocabulary::labelOf($material?->unit),
                'material_unit_factor' => $link->material_unit_factor !== null
                    ? BcMath::round($materialUnitFactor, self::UNIT_COST_SCALE)
                    : null,
                'declared_quantity' => BcMath::round($declared, self::DECLARED_QUANTITY_SCALE),
                'consumed_base_quantity' => BcMath::round($consumedBase, self::QUANTITY_SCALE),
                'consumed_material_quantity' => BcMath::round($consumedMaterial, self::QUANTITY_SCALE),
                'consumed_with_waste_quantity' => BcMath::round($consumedWithWaste, self::QUANTITY_SCALE),
                'waste_percent' => BcMath::round($wastePercent, self::PERCENT_SCALE),
                'unit_cost' => $this->money($unitCost),
                'cost' => $this->money($cost),
            ],
        ];
    }

    /**
     * C5: terceirização é adicional e não sofre preparação de recurso.
     */
    private function computeOutsourced(
        TechnicalSheetStage $stage,
        string $quantity,
        string $baseQuantity
    ): string {
        if (!$stage->is_outsourced || $stage->outsourced_cost === null) {
            return '0';
        }

        $cost = BcMath::of($stage->outsourced_cost);

        // Por lote também é proporcional (D-3 arredonda apenas a preparação).
        if ($stage->outsourced_cost_basis === TechnicalSheetStage::OUTSOURCED_BASIS_PER_BATCH) {
            return BcMath::mul($cost, BcMath::div($quantity, $baseQuantity));
        }

        return BcMath::mul($cost, $quantity);
    }

    private function stageLabel(TechnicalSheetStage $stage): string
    {
        $label = is_string($stage->label) ? trim($stage->label) : '';

        return $label !== '' ? $label : sprintf('Etapa %d', (int) $stage->sequence);
    }

    private function money(mixed $value): string
    {
        return BcMath::round($value, self::MONEY_SCALE);
    }
}
