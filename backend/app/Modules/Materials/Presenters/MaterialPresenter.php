<?php

namespace App\Modules\Materials\Presenters;

use App\Modules\Materials\Models\Material;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-01 §4 — contrato de resposta dos materiais/insumos.
 *
 * `reference_cost` é serializado como string decimal (`"12.5000"`) para não
 * perder precisão no transporte; a interface formata para pt-BR. Os rótulos de
 * tipo, unidade e status acompanham o payload para evitar duplicação de
 * domínio no frontend.
 *
 * Não expõe colunas internas (`company_id`, `created_by`, `deleted_at`).
 */
class MaterialPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Material $material): array
    {
        $category = $material->relationLoaded('category') ? $material->category : null;

        return [
            'id' => $material->id,
            'material_category_id' => (int) $material->material_category_id,
            'category' => $category
                ? [
                    'id' => $category->id,
                    'name' => $category->name,
                    'status' => $category->status,
                ]
                : null,
            'code' => $material->code,
            'name' => $material->name,
            'description' => $material->description,
            'type' => $material->type,
            'type_label' => Material::TYPE_LABELS[$material->type] ?? $material->type,
            'unit' => $material->unit,
            'unit_label' => Material::UNIT_LABELS[$material->unit] ?? $material->unit,
            'reference_cost' => $this->decimal($material->reference_cost),
            'cost_updated_at' => $material->cost_updated_at?->format('Y-m-d'),
            'status' => $material->status,
            'status_label' => $material->isActive() ? 'Ativo' : 'Inativo',
            'notes' => $material->notes,
            'cost_history_count' => isset($material->cost_history_count)
                ? (int) $material->cost_history_count
                : null,
            'created_at' => $material->created_at?->toIso8601String(),
            'updated_at' => $material->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (Material $material) => $this->toArray($material))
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
     * @param  iterable<int, Material>  $materials
     * @return array<int, array<string, mixed>>
     */
    public function collection(iterable $materials): array
    {
        $items = [];

        foreach ($materials as $material) {
            $items[] = $this->toArray($material);
        }

        return $items;
    }

    private function decimal(mixed $value): string
    {
        return number_format((float) $value, 4, '.', '');
    }
}
