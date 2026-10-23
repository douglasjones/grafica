<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-02 §4 — filtros e paginação da listagem de itens do catálogo.
 *
 * Filtros: `search` (código, nome ou descrição), `status`, `modality`, `unit`
 * e `catalog_category_id`. A ordenação aceita apenas colunas previstas.
 */
class CatalogItemIndexRequest extends FormRequest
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
            'modality' => ['nullable', 'string', 'in:standardized,customizable'],
            'unit' => ['nullable', 'string', 'in:unit,thousand,square_meter,linear_meter,service'],
            'catalog_category_id' => ['nullable', 'integer', 'min:1'],
            'sort' => ['nullable', 'string', 'in:code,name,created_at,status'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'O filtro de status deve ser ativo ou inativo.',
            'modality.in' => 'A modalidade deve ser padronizado ou personalizável.',
            'unit.in' => 'A unidade de medida informada não é permitida.',
            'catalog_category_id.integer' => 'A categoria informada é inválida.',
            'sort.in' => 'A ordenação solicitada não é permitida.',
            'direction.in' => 'A direção da ordenação deve ser asc ou desc.',
            'per_page.max' => 'O limite por página é de 100 registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        foreach (['status', 'modality', 'unit', 'direction'] as $field) {
            if ($this->filled($field)) {
                $filters[$field] = mb_strtolower(trim((string) $this->input($field)));
            }
        }

        if ($this->filled('search')) {
            $filters['search'] = trim((string) $this->input('search'));
        }

        if ($this->filled('catalog_category_id')) {
            $filters['catalog_category_id'] = (int) $this->input('catalog_category_id');
        }

        $this->merge($filters);
    }
}
