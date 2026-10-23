<?php

namespace App\Modules\Materials\Presenters;

use App\Modules\Materials\Models\MaterialCategory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-01 §4 — contrato de resposta das categorias de materiais.
 *
 * Não expõe colunas internas (`company_id`, `created_by`, `deleted_at`).
 */
class MaterialCategoryPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(MaterialCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'description' => $category->description,
            'status' => $category->status,
            'status_label' => $category->isActive() ? 'Ativo' : 'Inativo',
            'materials_count' => (int) ($category->materials_count ?? $category->materials()->count()),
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
                ->map(fn (MaterialCategory $category) => $this->toArray($category))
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
     * @param  iterable<int, MaterialCategory>  $categories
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
