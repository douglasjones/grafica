<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-03 §5.2 — ativação/inativação do processo produtivo.
 *
 * Inativar um processo não inativa automaticamente suas operações; a interface
 * apenas sinaliza a inconsistência para decisão do usuário.
 */
class UpdateProductiveProcessStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:' . implode(',', ProductiveProcess::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o novo status do processo produtivo.',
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
