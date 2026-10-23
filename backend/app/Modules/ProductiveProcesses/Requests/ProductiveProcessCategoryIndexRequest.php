<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-03 §5.1 — filtros e paginação das categorias de processo.
 *
 * Filtros: `search` (nome/descrição) e `status`. A ordenação aceita apenas as
 * colunas previstas no serviço.
 */
class ProductiveProcessCategoryIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', 'in:' . implode(',', ProductiveProcessCategory::STATUSES)],
            'sort' => ['nullable', 'string', 'in:name,created_at,status'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'O filtro de status deve ser ativo ou inativo.',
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

        $this->merge($filters);
    }
}
