<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Support\BcMath;

/**
 * SPEC GRAF-COM-B1-F1 §3.2 / CB1-07 — projeção versão persistida → composição.
 *
 * Tradução **de dado**, não de regra: copia para o DTO exatamente o que a conta
 * consome, na ordem determinística da versão (etapas por `sequence`, vínculos
 * pela ordem das relações). Nenhum cálculo, nenhum arredondamento e nenhum valor
 * presumido acontecem aqui.
 *
 * Duas decisões explícitas:
 *
 * - a modalidade vem de `setupCostMode()`, o mesmo normalizador que o motor usa
 *   hoje, para que etapa legada sem modalidade continue caindo em `stage`
 *   (R13-F1 §3 / R-16) — a validação de composição externa é do
 *   `calculateFromComposition()`, não da projeção;
 * - `null` continua `null` (não declarado ≠ zero, R-04); a única conversão é
 *   `BcMath::of()`, que preserva o decimal como string e proíbe `float` (C7).
 */
final class TechnicalSheetCostCompositionProjector
{
    public function project(TechnicalSheetVersion $version): TechnicalSheetCostComposition
    {
        // Uma única rodada de carga: sem N+1 e sem `lazy load` na conta (§3.2).
        $version->loadMissing([
            'stages.resources',
            'stages.materials',
        ]);

        $stages = [];

        foreach ($version->stages as $stage) {
            if (!$stage instanceof TechnicalSheetStage) {
                continue;
            }

            $materials = [];

            foreach ($stage->materials as $link) {
                if (!$link instanceof TechnicalSheetStageMaterial) {
                    continue;
                }

                $materials[] = new CompositionMaterialLink(
                    sourceLinkId: $link->id !== null ? (int) $link->id : null,
                    materialId: $link->material_id !== null ? (int) $link->material_id : null,
                    declaredQuantity: BcMath::of($link->quantity),
                    unit: (string) $link->unit,
                    materialUnitFactor: $link->material_unit_factor !== null
                        ? BcMath::of($link->material_unit_factor)
                        : null,
                    baseUnitFactor: $link->base_unit_factor !== null
                        ? BcMath::of($link->base_unit_factor)
                        : null,
                    wastePercent: BcMath::of($link->waste_percent),
                    consumptionMode: (string) $link->consumption_mode,
                );
            }

            $resources = [];

            foreach ($stage->resources as $link) {
                if (!$link instanceof TechnicalSheetStageResource) {
                    continue;
                }

                $resources[] = new CompositionResourceLink(
                    sourceLinkId: $link->id !== null ? (int) $link->id : null,
                    productiveResourceId: $link->productive_resource_id !== null
                        ? (int) $link->productive_resource_id
                        : null,
                    multiplicity: BcMath::of($link->quantity),
                    isPrimary: (bool) $link->is_primary,
                );
            }

            $stages[] = new CompositionStage(
                sourceStageId: $stage->id !== null ? (int) $stage->id : null,
                sequence: (int) $stage->sequence,
                label: $stage->label !== null ? (string) $stage->label : null,
                productiveOperationId: $stage->productive_operation_id !== null
                    ? (int) $stage->productive_operation_id
                    : null,
                runTimeMinutes: $stage->run_time_minutes !== null
                    ? BcMath::of($stage->run_time_minutes)
                    : null,
                setupTimeMinutes: $stage->setup_time_minutes !== null
                    ? BcMath::of($stage->setup_time_minutes)
                    : null,
                setupCost: $stage->setup_cost !== null ? BcMath::of($stage->setup_cost) : null,
                setupCostMode: $stage->setupCostMode(),
                isOutsourced: (bool) $stage->is_outsourced,
                outsourcedCost: $stage->outsourced_cost !== null
                    ? BcMath::of($stage->outsourced_cost)
                    : null,
                outsourcedCostBasis: $stage->outsourced_cost_basis !== null
                    ? (string) $stage->outsourced_cost_basis
                    : null,
                materials: $materials,
                resources: $resources,
            );
        }

        return new TechnicalSheetCostComposition(
            sourceSheetId: $version->technical_sheet_id !== null
                ? (int) $version->technical_sheet_id
                : null,
            sourceVersionId: $version->id !== null ? (int) $version->id : null,
            sourceVersionNumber: $version->version !== null ? (int) $version->version : null,
            baseQuantity: BcMath::of($version->base_quantity),
            baseUnit: (string) $version->base_unit,
            commercialUnitFactor: $version->commercial_unit_factor !== null
                ? BcMath::of($version->commercial_unit_factor)
                : null,
            versionStatus: $version->status !== null ? (string) $version->status : null,
            stages: $stages,
        );
    }
}
