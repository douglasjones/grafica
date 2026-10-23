<?php

namespace App\Modules\Materials\Presenters;

use App\Modules\Materials\Models\MaterialCostHistory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-01 §3.3 — contrato de resposta do histórico de custo.
 *
 * `previous_cost` é nulo apenas no registro inicial de cadastro. O campo
 * derivado `variation_percent` evita cálculo divergente entre telas:
 * `null` sem custo anterior (ou anterior zero), caso contrário a variação
 * percentual com duas casas decimais.
 */
class MaterialCostHistoryPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(MaterialCostHistory $entry): array
    {
        $previous = $entry->previous_cost !== null ? (float) $entry->previous_cost : null;
        $current = (float) $entry->new_cost;

        $variation = null;

        if ($previous !== null && $previous > 0) {
            $variation = round((($current - $previous) / $previous) * 100, 2);
        }

        $user = $entry->relationLoaded('user') ? $entry->user : null;

        return [
            'id' => $entry->id,
            'material_id' => (int) $entry->material_id,
            'previous_cost' => $previous !== null ? $this->decimal($previous) : null,
            'new_cost' => $this->decimal($current),
            'variation_percent' => $variation,
            'changed_at' => $entry->changed_at?->toIso8601String(),
            'user' => $user
                ? [
                    'id' => $user->id,
                    'name' => $user->name,
                ]
                : null,
            'created_at' => $entry->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (MaterialCostHistory $entry) => $this->toArray($entry))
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

    private function decimal(float $value): string
    {
        return number_format($value, 4, '.', '');
    }
}
