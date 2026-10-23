<?php

namespace App\Modules\ProductiveProcesses\Presenters;

use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-03 §5 — contrato de resposta das categorias de processo.
 *
 * `processes_count` acompanha o payload para que a tela mostre o impacto da
 * categoria sem uma segunda chamada. Não expõe `company_id`, `created_by` ou
 * `deleted_at`.
 */
class ProductiveProcessCategoryPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(ProductiveProcessCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'description' => $category->description,
            'status' => $category->status,
            'status_label' => $category->isActive() ? 'Ativa' : 'Inativa',
            'processes_count' => isset($category->processes_count)
                ? (int) $category->processes_count
                : null,
            'created_at' => $category->created_at?->toIso8601String(),
            'updated_at' => $category->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (ProductiveProcessCategory $category) => $this->toArray($category))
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
     * @param  iterable<int, ProductiveProcessCategory>  $categories
     * @return array<int, array<string, mixed>>
     */
    public function options(iterable $categories): array
    {
        $items = [];

        foreach ($categories as $category) {
            $items[] = [
                'id' => $category->id,
                'name' => $category->name,
            ];
        }

        return $items;
    }
}
