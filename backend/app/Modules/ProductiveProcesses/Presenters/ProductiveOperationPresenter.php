<?php

namespace App\Modules\ProductiveProcesses\Presenters;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveOperationMaterial;
use App\Modules\ProductiveProcesses\Models\ProductiveOperationResource;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-03 §5 — contrato de resposta das operações produtivas.
 *
 * Decimais viajam como string para não perder precisão no transporte; a
 * interface formata para pt-BR:
 * - `setup_time_minutes` → `"10.00"`;
 * - `run_time_minutes` → `"0.5000"` (ou `null`);
 * - `quantity` dos vínculos → `"1.0000"`;
 * - `hourly_cost` do recurso → `"45.5000"`;
 * - `reference_cost` do material → `"0.3500"`.
 *
 * Os rótulos de tipo/unidade acompanham o payload para evitar duplicação de
 * domínio no frontend. Não expõe `company_id`, `created_by` ou `deleted_at`.
 */
class ProductiveOperationPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(ProductiveOperation $operation): array
    {
        $resources = $operation->resourceLinks
            ->map(fn (ProductiveOperationResource $link) => $this->resourceLink($link))
            ->values()
            ->all();

        $materials = $operation->materialLinks
            ->map(fn (ProductiveOperationMaterial $link) => $this->materialLink($link))
            ->values()
            ->all();

        return [
            'id' => $operation->id,
            'code' => $operation->code,
            'name' => $operation->name,
            'description' => $operation->description,
            'process_id' => $operation->productive_process_id,
            'process_code' => $operation->process?->code,
            'process_name' => $operation->process?->name,
            'sequence' => (int) $operation->sequence,
            'setup_time_minutes' => $operation->setup_time_minutes !== null
                ? $this->decimal($operation->setup_time_minutes, 2)
                : '0.00',
            'run_time_minutes' => $operation->run_time_minutes !== null
                ? $this->decimal($operation->run_time_minutes, 4)
                : null,
            'status' => $operation->status,
            'status_label' => $operation->isActive() ? 'Ativa' : 'Inativa',
            'notes' => $operation->notes,
            'resources' => $resources,
            'materials' => $materials,
            'resources_count' => isset($operation->resource_links_count)
                ? (int) $operation->resource_links_count
                : count($resources),
            'materials_count' => isset($operation->material_links_count)
                ? (int) $operation->material_links_count
                : count($materials),
            'created_at' => $operation->created_at?->toIso8601String(),
            'updated_at' => $operation->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (ProductiveOperation $operation) => $this->toArray($operation))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function resourceLink(ProductiveOperationResource $link): array
    {
        /** @var ProductiveResource|null $resource */
        $resource = $link->resource;

        return [
            'id' => $resource?->id ?? $link->productive_resource_id,
            'code' => $resource?->code,
            'name' => $resource?->name,
            'type' => $resource?->type,
            'type_label' => $resource !== null
                ? (ProductiveResource::TYPE_LABELS[$resource->type] ?? $resource->type)
                : null,
            'hourly_cost' => $resource !== null
                ? $this->decimal($resource->hourly_cost, 4)
                : null,
            'status' => $resource?->status,
            'is_active' => $resource?->isActive() ?? false,
            'quantity' => $this->decimal($link->quantity, 4),
            'is_primary' => (bool) $link->is_primary,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function materialLink(ProductiveOperationMaterial $link): array
    {
        /** @var Material|null $material */
        $material = $link->material;

        return [
            'id' => $material?->id ?? $link->material_id,
            'code' => $material?->code,
            'name' => $material?->name,
            'unit' => $link->unit ?? $material?->unit,
            'unit_label' => $this->unitLabel($link->unit ?? $material?->unit),
            'reference_cost' => $material !== null
                ? $this->decimal($material->reference_cost, 4)
                : null,
            'status' => $material?->status,
            'is_active' => $material?->isActive() ?? false,
            'quantity' => $this->decimal($link->quantity, 4),
        ];
    }

    private function unitLabel(?string $unit): ?string
    {
        if ($unit === null) {
            return null;
        }

        return Material::UNIT_LABELS[$unit] ?? $unit;
    }

    private function decimal(mixed $value, int $scale): string
    {
        return number_format((float) $value, $scale, '.', '');
    }
}
