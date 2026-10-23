<?php

namespace App\Modules\ProductiveResources\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-02 §4.4 — paginação do histórico de custo.
 *
 * O histórico é sempre retornado do mais recente para o mais antigo; a
 * paginação existe apenas para recursos com muitas revisões de custo.
 */
class ProductiveResourceCostHistoryIndexRequest extends FormRequest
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
