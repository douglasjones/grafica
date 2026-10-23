<?php

namespace App\Modules\Materials\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-01 §3.3 — paginação do histórico de custo de um material.
 */
class MaterialCostHistoryIndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'per_page.max' => 'O limite por página é de 100 registros.',
        ];
    }
}
