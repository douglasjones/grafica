<?php

namespace App\Modules\ProductiveProcesses\Presenters;

use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-03 §5 — contrato de resposta dos processos produtivos.
 *
 * A categoria é serializada de forma achatada (`category_id`, `category_name`)
 * para uso direto em grid, filtros e seletores. `operations_count` mostra
 * quantas operações dependem do processo, sem exigir chamada extra.
 *
 * Não expõe `company_id`, `created_by` ou `deleted_at`.
 */
class ProductiveProcessPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(ProductiveProcess $process): array
    {
        return [
            'id' => $process->id,
            'code' => $process->code,
            'name' => $process->name,
            'description' => $process->description,
            'category_id' => $process->productive_process_category_id,
            'category_name' => $process->category?->name,
            'sequence' => (int) $process->sequence,
            'status' => $process->status,
            'status_label' => $process->isActive() ? 'Ativo' : 'Inativo',
            'notes' => $process->notes,
            'operations_count' => isset($process->operations_count)
                ? (int) $process->operations_count
                : null,
            'created_at' => $process->created_at?->toIso8601String(),
            'updated_at' => $process->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (ProductiveProcess $process) => $this->toArray($process))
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
     * @param  iterable<int, ProductiveProcess>  $processes
     * @return array<int, array<string, mixed>>
     */
    public function options(iterable $processes): array
    {
        $items = [];

        foreach ($processes as $process) {
            $items[] = [
                'id' => $process->id,
                'code' => $process->code,
                'name' => $process->name,
                'sequence' => (int) $process->sequence,
            ];
        }

        return $items;
    }
}
