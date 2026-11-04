<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveResources\Models\ProductiveResource;

/**
 * SPEC GRAF-COM-B1-F1 §2.1 / CB1-05 — insumos resolvidos da composição.
 *
 * A composição diz **o que** entra na etapa (material, recurso, operação); o mapa
 * diz **quanto** cada insumo custa e **se** ele está utilizável. Separar as duas
 * coisas é o que permite calcular uma composição sem carregar Eloquent (§3.1) e o
 * que garante que a resolução sempre passa por `company_id` (§7 / D-B1-03).
 *
 * Regra herdada do D-B1-01: insumo **inativo** não é "custo zero" — continua
 * resolvido (nome, código e custo continuam legíveis) e vira blocker do R-16
 * (`stage.operation_inactive`, `stage.material_inactive`,
 * `stage.resource_inactive`). Já insumo **ausente** (id de outra empresa ou
 * inexistente) simplesmente não existe no mapa e o D-2 o trata como custo zero.
 */
final class CostInsumoMap
{
    /**
     * @param  array<int, array<string, mixed>>  $materials  indexado por `id`
     * @param  array<int, array<string, mixed>>  $resources  indexado por `id`
     * @param  array<int, array<string, mixed>>  $operations  indexado por `id`
     */
    private function __construct(
        private readonly array $materials,
        private readonly array $resources,
        private readonly array $operations,
    ) {
    }

    public static function empty(): self
    {
        return new self([], [], []);
    }

    /**
     * Monta o mapa a partir dos modelos já carregados (projeção de uma versão).
     *
     * @param  iterable<int, Material>  $materials
     * @param  iterable<int, ProductiveResource>  $resources
     * @param  iterable<int, ProductiveOperation>  $operations
     */
    public static function fromModels(iterable $materials, iterable $resources, iterable $operations): self
    {
        $materialRows = [];
        $resourceRows = [];
        $operationRows = [];

        foreach ($materials as $material) {
            $materialRows[(int) $material->id] = [
                'id' => (int) $material->id,
                'code' => $material->code,
                'name' => $material->name,
                'unit' => $material->unit,
                'status' => $material->status,
                'is_active' => $material->status === Material::STATUS_ACTIVE,
                'reference_cost' => $material->reference_cost,
            ];
        }

        foreach ($resources as $resource) {
            $resourceRows[(int) $resource->id] = [
                'id' => (int) $resource->id,
                'code' => $resource->code,
                'name' => $resource->name,
                'status' => $resource->status,
                'is_active' => $resource->status === ProductiveResource::STATUS_ACTIVE,
                'hourly_cost' => $resource->hourly_cost,
                'fixed_setup_cost' => $resource->fixed_setup_cost,
            ];
        }

        foreach ($operations as $operation) {
            $operationRows[(int) $operation->id] = [
                'id' => (int) $operation->id,
                'code' => $operation->code,
                'name' => $operation->name,
                'status' => $operation->status,
                'is_active' => $operation->status === ProductiveOperation::STATUS_ACTIVE,
            ];
        }

        return new self($materialRows, $resourceRows, $operationRows);
    }

    /**
     * Monta o mapa a partir de linhas cruas (já no formato de `fromModels`).
     *
     * @param  array<int, array<string, mixed>>  $materials
     * @param  array<int, array<string, mixed>>  $resources
     * @param  array<int, array<string, mixed>>  $operations
     */
    public static function fromRows(array $materials, array $resources, array $operations): self
    {
        $index = static function (array $rows): array {
            $indexed = [];

            foreach ($rows as $row) {
                $indexed[(int) $row['id']] = $row;
            }

            return $indexed;
        };

        return new self($index($materials), $index($resources), $index($operations));
    }

    /**
     * @return array<string, mixed>|null
     */
    public function material(?int $materialId): ?array
    {
        return $this->find($this->materials, $materialId);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function resource(?int $resourceId): ?array
    {
        return $this->find($this->resources, $resourceId);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function operation(?int $operationId): ?array
    {
        return $this->find($this->operations, $operationId);
    }

    /**
     * Custo unitário do material (`C1`). Insumo ausente ⇒ `null` (o D-2 bloqueia).
     */
    public function referenceCost(?int $materialId): ?string
    {
        return $this->material($materialId)['reference_cost'] ?? null;
    }

    /**
     * Custo/hora do recurso (`C2`). Insumo ausente ⇒ `null` (o D-2 bloqueia).
     */
    public function hourlyCost(?int $resourceId): ?string
    {
        return $this->resource($resourceId)['hourly_cost'] ?? null;
    }

    /**
     * Custo fixo de preparação do recurso (`C3`), por unidade de recurso/lote.
     */
    public function fixedSetupCost(?int $resourceId): ?string
    {
        return $this->resource($resourceId)['fixed_setup_cost'] ?? null;
    }

    public function isEmpty(): bool
    {
        return $this->materials === [] && $this->resources === [] && $this->operations === [];
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @return array<string, mixed>|null
     */
    private function find(array $rows, ?int $id): ?array
    {
        if ($id === null) {
            return null;
        }

        return $rows[$id] ?? null;
    }
}
