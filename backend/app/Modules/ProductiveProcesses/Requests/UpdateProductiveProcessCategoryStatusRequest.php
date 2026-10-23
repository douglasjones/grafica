<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-03 §5.1 — ativação/inativação da categoria de processo.
 *
 * Não existe exclusão: a categoria é inativada e os processos vinculados
 * permanecem intactos.
 */
class UpdateProductiveProcessCategoryStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:' . implode(',', ProductiveProcessCategory::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o novo status da categoria de processo.',
            'status.in' => 'O status deve ser ativo ou inativo.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('status'))) {
            $this->merge(['status' => mb_strtolower(trim($this->input('status')))]);
        }
    }
}
