<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\CatalogCategory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-COM-02 §4 — contrato de resposta das categorias do catálogo.
 *
 * Não expõe colunas internas (`company_id`, `created_by`, `deleted_at`).
 */
class CatalogCategoryPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(CatalogCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'description' => $category->description,
            'status' => $category->status,
            'items_count' => (int) ($category->items_count ?? $category->items()->count()),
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
                ->map(fn (CatalogCategory $category) => $this->toArray($category))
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
     * @param  iterable<int, CatalogCategory>  $categories
     * @return array<int, array<string, mixed>>
     */
    public function collection(iterable $categories): array
    {
        $items = [];

        foreach ($categories as $category) {
            $items[] = $this->toArray($category);
        }

        return $items;
    }
}
