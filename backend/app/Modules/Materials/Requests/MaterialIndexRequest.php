<?php

namespace App\Modules\Materials\Requests;

use App\Modules\Materials\Models\Material;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-01 §4 — filtros e paginação da listagem de materiais/insumos.
 *
 * Filtros: `search` (código, nome ou descrição), `status`, `type`, `unit` e
 * `material_category_id`. A ordenação aceita apenas colunas previstas.
 */
class MaterialIndexRequest extends FormRequest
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
            'type' => ['nullable', 'string', 'in:' . implode(',', Material::TYPES)],
            'unit' => ['nullable', 'string', 'in:' . implode(',', Material::UNITS)],
            'material_category_id' => ['nullable', 'integer', 'min:1'],
            'sort' => ['nullable', 'string', 'in:code,name,reference_cost,created_at,status'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'O filtro de status deve ser ativo ou inativo.',
            'type.in' => 'O tipo de material informado não é permitido.',
            'unit.in' => 'A unidade de medida informada não é permitida.',
            'material_category_id.integer' => 'A categoria informada é inválida.',
            'sort.in' => 'A ordenação solicitada não é permitida.',
            'direction.in' => 'A direção da ordenação deve ser asc ou desc.',
            'per_page.max' => 'O limite por página é de 100 registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        foreach (['status', 'type', 'unit', 'direction'] as $field) {
            if ($this->filled($field)) {
                $filters[$field] = mb_strtolower(trim((string) $this->input($field)));
            }
        }

        if ($this->filled('search')) {
            $filters['search'] = trim((string) $this->input('search'));
        }

        if ($this->filled('material_category_id')) {
            $filters['material_category_id'] = (int) $this->input('material_category_id');
        }

        $this->merge($filters);
    }
}
