<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-COM-02 §4 — contrato de resposta do catálogo comercial.
 *
 * A listagem devolve a categoria resumida e a contagem de características; o
 * detalhe devolve a árvore completa de características técnicas e opções.
 * Colunas internas (`company_id`, `created_by`, `deleted_at`) nunca são
 * expostas.
 */
class CatalogItemPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(CatalogItem $item): array
    {
        $attributes = $item->relationLoaded('attributes')
            ? $item->attributes->map(fn (CatalogItemAttribute $attribute) => $this->attribute($attribute))->values()->all()
            : [];

        return [
            'id' => $item->id,
            'catalog_category_id' => $item->catalog_category_id,
            'category' => $item->category
                ? [
                    'id' => $item->category->id,
                    'name' => $item->category->name,
                    'status' => $item->category->status,
                ]
                : null,
            'code' => $item->code,
            'name' => $item->name,
            'description' => $item->description,
            'modality' => $item->modality,
            'modality_label' => CatalogItem::modalityLabel($item->modality),
            'unit' => $item->unit,
            'unit_label' => CatalogItem::unitLabel($item->unit),
            'status' => $item->status,
            'notes' => $item->notes,
            'attributes_count' => (int) ($item->attributes_count ?? ($item->relationLoaded('attributes')
                ? $item->attributes->count()
                : $item->attributes()->count())),
            'attributes' => $attributes,
            'created_at' => $item->created_at?->toIso8601String(),
            'updated_at' => $item->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (CatalogItem $item) => $this->toArray($item))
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
    private function attribute(CatalogItemAttribute $attribute): array
    {
        return [
            'id' => $attribute->id,
            'name' => $attribute->name,
            'is_required' => (bool) $attribute->is_required,
            'value_type' => $attribute->value_type ?? CatalogItemAttribute::VALUE_TYPE_TEXT,
            'value_type_label' => CatalogItemAttribute::valueTypeLabel($attribute->value_type),
            'position' => (int) $attribute->position,
            'options' => $attribute->relationLoaded('options')
                ? $attribute->options
                    ->map(fn (CatalogAttributeOption $option) => [
                        'id' => $option->id,
                        'value' => $option->value,
                        'position' => (int) $option->position,
                    ])
                    ->values()
                    ->all()
                : [],
        ];
    }
}
