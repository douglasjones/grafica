<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-03 §5.3 — filtros e paginação das operações produtivas.
 *
 * Filtros: `search` (código, nome ou descrição), `status` e `process_id`
 * (processo ao qual a operação pertence).
 */
class ProductiveOperationIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'string', 'in:' . implode(',', ProductiveOperation::STATUSES)],
            'process_id' => ['nullable', 'integer', 'min:1'],
            'sort' => ['nullable', 'string', 'in:code,name,sequence,status,created_at'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'O filtro de status deve ser ativo ou inativo.',
            'process_id.integer' => 'O filtro de processo é inválido.',
            'sort.in' => 'A ordenação solicitada não é permitida.',
            'direction.in' => 'A direção da ordenação deve ser asc ou desc.',
            'per_page.max' => 'O limite por página é de 100 registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        foreach (['status', 'direction'] as $field) {
            if ($this->filled($field)) {
                $filters[$field] = mb_strtolower(trim((string) $this->input($field)));
            }
        }

        if ($this->filled('search')) {
            $filters['search'] = trim((string) $this->input('search'));
        }

        if ($this->input('process_id') === '') {
            $filters['process_id'] = null;
        }

        $this->merge($filters);
    }
}
