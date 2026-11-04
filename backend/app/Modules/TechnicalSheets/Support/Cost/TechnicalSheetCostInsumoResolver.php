<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;

/**
 * SPEC GRAF-COM-B1-F1 §3.2 / CB1-06 — resolução dos insumos da composição.
 *
 * Duas portas, **um** resultado:
 *
 * - `fromRelations()` reaproveita as relações já carregadas da versão (caminho de
 *   `calculate()`, zero consulta extra — a projeção e a conta leem o mesmo dado);
 * - `resolve()` busca por `id` **sempre** com `where('company_id', $companyId)`,
 *   que é o caminho de `calculateFromComposition()`: um insumo de outra empresa
 *   não é "resolvido de qualquer jeito", ele simplesmente não existe no mapa
 *   (§7 / D-B1-03) e a conta não inventa custo para ele.
 *
 * Não há N+1: no máximo três consultas em lote (`whereIn`) por composição.
 */
final class TechnicalSheetCostInsumoResolver
{
    /**
     * Resolve os insumos de uma composição **filtrando por empresa**.
     */
    public function resolve(int $companyId, TechnicalSheetCostComposition $composition): CostInsumoMap
    {
        $materialIds = [];
        $resourceIds = [];
        $operationIds = [];

        foreach ($composition->stages as $stage) {
            if ($stage->productiveOperationId !== null) {
                $operationIds[$stage->productiveOperationId] = true;
            }

            foreach ($stage->materials as $link) {
                if ($link->materialId !== null) {
                    $materialIds[$link->materialId] = true;
                }
            }

            foreach ($stage->resources as $link) {
                if ($link->productiveResourceId !== null) {
                    $resourceIds[$link->productiveResourceId] = true;
                }
            }
        }

        $materials = $materialIds === []
            ? []
            : Material::query()
                ->where('company_id', $companyId)
                ->whereIn('id', array_keys($materialIds))
                ->get(['id', 'code', 'name', 'unit', 'status', 'reference_cost'])
                ->all();

        $resources = $resourceIds === []
            ? []
            : ProductiveResource::query()
                ->where('company_id', $companyId)
                ->whereIn('id', array_keys($resourceIds))
                ->get(['id', 'code', 'name', 'status', 'hourly_cost', 'fixed_setup_cost'])
                ->all();

        $operations = $operationIds === []
            ? []
            : ProductiveOperation::query()
                ->where('company_id', $companyId)
                ->whereIn('id', array_keys($operationIds))
                ->get(['id', 'code', 'name', 'status'])
                ->all();

        return CostInsumoMap::fromModels($materials, $resources, $operations);
    }

    /**
     * Resolve os insumos a partir das relações já carregadas da versão.
     *
     * É o caminho da projeção: os modelos vêm das mesmas relações que o motor
     * consumia antes do F1 (`stages.operation`, `stages.resources.resource`,
     * `stages.materials.material`), portanto a equivalência é por construção.
     */
    public function fromRelations(TechnicalSheetVersion $version): CostInsumoMap
    {
        $version->loadMissing([
            'stages.operation',
            'stages.resources.resource',
            'stages.materials.material',
        ]);

        $materials = [];
        $resources = [];
        $operations = [];

        foreach ($version->stages as $stage) {
            if (!$stage instanceof TechnicalSheetStage) {
                continue;
            }

            if ($stage->operation !== null) {
                $operations[(int) $stage->operation->id] = $stage->operation;
            }

            foreach ($stage->materials as $link) {
                if ($link->material !== null) {
                    $materials[(int) $link->material->id] = $link->material;
                }
            }

            foreach ($stage->resources as $link) {
                if ($link->resource !== null) {
                    $resources[(int) $link->resource->id] = $link->resource;
                }
            }
        }

        return CostInsumoMap::fromModels(
            array_values($materials),
            array_values($resources),
            array_values($operations)
        );
    }
}
