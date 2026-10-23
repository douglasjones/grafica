<?php

namespace App\Modules\TechnicalSheets\Requests;

use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.B §5.5 — filtros e paginação das fichas técnicas.
 *
 * `status` filtra o status **derivado** das versões (§5.8) — a ficha não tem
 * coluna de status. `sort` fica restrito às colunas do contrato e o default é
 * `updated_at desc`, como no restante do módulo produtivo.
 */
class TechnicalSheetIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:120'],
            'catalog_item_id' => ['nullable', 'integer', 'min:1'],
            'status' => [
                'nullable',
                'string',
                'in:' . implode(',', [
                    TechnicalSheetVersion::STATUS_ACTIVE,
                    TechnicalSheetVersion::STATUS_DRAFT,
                    TechnicalSheetVersion::STATUS_INACTIVE,
                ]),
            ],
            'sort' => ['nullable', 'string', 'in:code,name,created_at,updated_at'],
            'direction' => ['nullable', 'string', 'in:asc,desc'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'q.max' => 'A busca deve ter no máximo 120 caracteres.',
            'status.in' => 'O filtro de status deve ser active, draft ou inactive.',
            'catalog_item_id.integer' => 'O filtro de produto é inválido.',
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

        if ($this->filled('q')) {
            $filters['q'] = trim((string) $this->input('q'));
        }

        if ($this->input('catalog_item_id') === '') {
            $filters['catalog_item_id'] = null;
        }

        $this->merge($filters);
    }
}
