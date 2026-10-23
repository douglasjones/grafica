<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-03 §5.3 — ativação/inativação da operação produtiva.
 *
 * Não existe exclusão: a operação é inativada e permanece disponível para
 * consulta histórica.
 */
class UpdateProductiveOperationStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:' . implode(',', ProductiveOperation::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o novo status da operação.',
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
