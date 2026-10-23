<?php

namespace App\Modules\ProductiveResources\Presenters;

use App\Modules\ProductiveResources\Models\ProductiveResourceCostHistory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-02 §3.3 + SPEC GRAF-BASE-02.1 §4.1 — contrato de resposta do
 * histórico de custo.
 *
 * `previous_cost` é nulo apenas no registro inicial de cadastro. O campo
 * derivado `variation_percent` evita cálculo divergente entre telas:
 * `null` sem custo anterior (ou anterior zero), caso contrário a variação
 * percentual com duas casas decimais.
 *
 * A partir da GRAF-BASE-02.1 a mesma linha carrega os dois componentes de custo
 * (`previous_cost`/`new_cost` e `previous_fixed_setup_cost`/
 * `new_fixed_setup_cost`). As linhas anteriores à complementação têm os campos
 * de custo fixo em `null` — não há histórico artificial —, por isso o campo
 * derivado `changed_components` é a forma segura de a interface saber o que
 * mudou em cada linha.
 */
class ProductiveResourceCostHistoryPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(ProductiveResourceCostHistory $entry): array
    {
        $previous = $entry->previous_cost !== null ? (float) $entry->previous_cost : null;
        $current = (float) $entry->new_cost;

        $variation = null;

        if ($previous !== null && $previous > 0) {
            $variation = round((($current - $previous) / $previous) * 100, 2);
        }

        $previousSetup = $entry->previous_fixed_setup_cost !== null
            ? (float) $entry->previous_fixed_setup_cost
            : null;
        $currentSetup = $entry->new_fixed_setup_cost !== null
            ? (float) $entry->new_fixed_setup_cost
            : null;

        $user = $entry->relationLoaded('user') ? $entry->user : null;

        return [
            'id' => $entry->id,
            'productive_resource_id' => (int) $entry->productive_resource_id,
            'previous_cost' => $previous !== null ? $this->decimal($previous) : null,
            'new_cost' => $this->decimal($current),
            'variation_percent' => $variation,
            'previous_fixed_setup_cost' => $previousSetup !== null
                ? $this->decimal($previousSetup)
                : null,
            'new_fixed_setup_cost' => $currentSetup !== null
                ? $this->decimal($currentSetup)
                : null,
            'changed_components' => $this->changedComponents($previous, $current, $previousSetup, $currentSetup),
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
     * Componentes de custo alterados na linha.
     *
     * - `hourly_cost`: muda quando o custo operacional por hora muda (inclusive
     *   no registro inicial, onde não existe custo anterior);
     * - `fixed_setup_cost`: muda quando existe valor novo de custo fixo e ele
     *   difere do anterior. Linhas anteriores à GRAF-BASE-02.1 têm os dois
     *   campos de custo fixo nulos e, portanto, não alteram esse componente.
     *
     * @return array<int, string>
     */
    private function changedComponents(
        ?float $previousCost,
        float $currentCost,
        ?float $previousSetup,
        ?float $currentSetup
    ): array {
        $components = [];

        if ($previousCost === null || round($previousCost, 4) !== round($currentCost, 4)) {
            $components[] = 'hourly_cost';
        }

        if ($currentSetup !== null && round((float) $previousSetup, 4) !== round($currentSetup, 4)) {
            $components[] = 'fixed_setup_cost';
        }

        return $components;
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (ProductiveResourceCostHistory $entry) => $this->toArray($entry))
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
