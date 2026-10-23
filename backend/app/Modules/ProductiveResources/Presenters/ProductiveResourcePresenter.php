<?php

namespace App\Modules\ProductiveResources\Presenters;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-02 §4 — contrato de resposta dos recursos produtivos.
 *
 * `hourly_cost` e `capacity_per_hour` são serializados como string decimal
 * (`"45.5000"` / `"1200.00"`) para não perder precisão no transporte; a
 * interface formata para pt-BR. Os rótulos de tipo, unidade de capacidade e
 * status acompanham o payload para evitar duplicação de domínio no frontend.
 *
 * GRAF-BASE-02.1 acrescenta `max_width_mm`, `max_height_mm`, `nominal_speed`,
 * `speed_unit` (+ rótulo), `setup_time_minutes`, `fixed_setup_cost` e
 * `capacity_review_required`. As chaves legadas `capacity_per_hour`/
 * `capacity_unit` CONTINUAM no contrato: são consumidas pela listagem, pelos
 * filtros e pelos registros anteriores, e sua remoção quebraria a GRAF-BASE-02.
 *
 * Não expõe colunas internas (`company_id`, `created_by`, `deleted_at`).
 */
class ProductiveResourcePresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(ProductiveResource $resource): array
    {
        return [
            'id' => $resource->id,
            'code' => $resource->code,
            'name' => $resource->name,
            'description' => $resource->description,
            'type' => $resource->type,
            'type_label' => ProductiveResource::TYPE_LABELS[$resource->type] ?? $resource->type,
            'manufacturer' => $resource->manufacturer,
            'model' => $resource->model,
            'serial_number' => $resource->serial_number,
            'max_width_mm' => $resource->max_width_mm !== null
                ? $this->decimal($resource->max_width_mm, 2)
                : null,
            'max_height_mm' => $resource->max_height_mm !== null
                ? $this->decimal($resource->max_height_mm, 2)
                : null,
            'capacity_per_hour' => $resource->capacity_per_hour !== null
                ? $this->decimal($resource->capacity_per_hour, 2)
                : null,
            'capacity_unit' => $resource->capacity_unit,
            'capacity_unit_label' => $resource->capacity_unit !== null
                ? (ProductiveResource::CAPACITY_UNIT_LABELS[$resource->capacity_unit] ?? $resource->capacity_unit)
                : null,
            'nominal_speed' => $resource->nominal_speed !== null
                ? $this->decimal($resource->nominal_speed, 2)
                : null,
            'speed_unit' => $resource->speed_unit,
            'speed_unit_label' => $resource->speed_unit !== null
                ? (ProductiveResource::SPEED_UNIT_LABELS[$resource->speed_unit] ?? $resource->speed_unit)
                : null,
            'setup_time_minutes' => $resource->setup_time_minutes !== null
                ? $this->decimal($resource->setup_time_minutes, 2)
                : null,
            'capacity_review_required' => $resource->requiresCapacityReview(),
            'hourly_cost' => $this->decimal($resource->hourly_cost, 4),
            'fixed_setup_cost' => $this->decimal($resource->fixed_setup_cost, 4),
            'cost_updated_at' => $resource->cost_updated_at?->format('Y-m-d'),
            'status' => $resource->status,
            'status_label' => $resource->isActive() ? 'Ativo' : 'Inativo',
            'notes' => $resource->notes,
            'cost_history_count' => isset($resource->cost_history_count)
                ? (int) $resource->cost_history_count
                : null,
            'created_at' => $resource->created_at?->toIso8601String(),
            'updated_at' => $resource->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (ProductiveResource $resource) => $this->toArray($resource))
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
     * @param  iterable<int, ProductiveResource>  $resources
     * @return array<int, array<string, mixed>>
     */
    public function collection(iterable $resources): array
    {
        $items = [];

        foreach ($resources as $resource) {
            $items[] = $this->toArray($resource);
        }

        return $items;
    }

    private function decimal(mixed $value, int $scale): string
    {
        return number_format((float) $value, $scale, '.', '');
    }
}
