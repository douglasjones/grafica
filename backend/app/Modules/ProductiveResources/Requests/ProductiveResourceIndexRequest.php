<?php

namespace App\Modules\ProductiveResources\Requests;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-02 §4 — filtros e paginação da listagem de recursos produtivos.
 *
 * Filtros: `search` (código, nome, descrição, fabricante ou modelo), `status`,
 * `type` e `capacity_unit`. A ordenação aceita apenas colunas previstas.
 */
class ProductiveResourceIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
            'type' => ['nullable', 'string', 'in:' . implode(',', ProductiveResource::TYPES)],
            'capacity_unit' => [
                'nullable',
                'string',
                'in:' . implode(',', ProductiveResource::CAPACITY_UNITS),
            ],
            'sort' => ['nullable', 'string', 'in:code,name,hourly_cost,created_at,status'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'O filtro de status deve ser ativo ou inativo.',
            'type.in' => 'O tipo de recurso produtivo informado não é permitido.',
            'capacity_unit.in' => 'A unidade de capacidade informada não é permitida.',
            'sort.in' => 'A ordenação solicitada não é permitida.',
            'direction.in' => 'A direção da ordenação deve ser asc ou desc.',
            'per_page.max' => 'O limite por página é de 100 registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        foreach (['status', 'type', 'capacity_unit', 'direction'] as $field) {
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
