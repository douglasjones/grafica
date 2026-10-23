<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-01 §4 — filtros e paginação da listagem de clientes.
 *
 * A listagem é paginada no servidor (`page`/`per_page`) e filtrada por
 * `search` (nome, nome fantasia, documento ou e-mail), `status` e
 * `person_type`. A ordenação aceita somente colunas explicitamente previstas,
 * nunca um campo arbitrário da requisição.
 */
class CustomerIndexRequest extends FormRequest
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
            'person_type' => ['nullable', 'string', 'in:pf,pj'],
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
            'person_type.in' => 'O filtro de tipo de pessoa deve ser pf ou pj.',
            'sort.in' => 'A ordenação solicitada não é permitida.',
            'direction.in' => 'A direção da ordenação deve ser asc ou desc.',
            'per_page.max' => 'O limite por página é de 100 registros.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $filters = [];

        foreach (['status', 'person_type', 'direction'] as $field) {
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
