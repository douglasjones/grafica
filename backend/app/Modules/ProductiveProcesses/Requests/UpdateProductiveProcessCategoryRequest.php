<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-03 §5.1 — edição de categoria de processo.
 *
 * Reaproveita as regras do cadastro, ignorando o próprio registro na
 * verificação de nome único.
 */
class UpdateProductiveProcessCategoryRequest extends StoreProductiveProcessCategoryRequest
{
    public function rules(): array
    {
        $companyId = $this->companyId();
        $categoryId = (int) $this->route('id');

        return [
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('productive_process_categories', 'name')
                    ->where('company_id', $companyId)
                    ->whereNull('deleted_at')
                    ->ignore($categoryId),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'status' => [
                'required',
                'string',
                'in:' . implode(',', ProductiveProcessCategory::STATUSES),
            ],
        ];
    }

    public function messages(): array
    {
        return parent::messages() + [
            'status.required' => 'Informe o status da categoria de processo.',
        ];
    }
}
