<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-03 §5.2 — edição de processo produtivo.
 *
 * Reaproveita as regras do cadastro ignorando o próprio registro na
 * verificação de código único. O status é obrigatório na edição para deixar
 * explícita a situação do processo.
 */
class UpdateProductiveProcessRequest extends StoreProductiveProcessRequest
{
    public function rules(): array
    {
        $companyId = $this->companyId();
        $processId = (int) $this->route('id');

        return [
            'code' => [
                'required',
                'string',
                'max:40',
                'regex:/^[A-Z0-9][A-Z0-9._-]*$/',
                Rule::unique('productive_processes', 'code')
                    ->where('company_id', $companyId)
                    ->whereNull('deleted_at')
                    ->ignore($processId),
            ],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'productive_process_category_id' => ['nullable', 'integer', 'min:1'],
            'sequence' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'status' => [
                'required',
                'string',
                'in:' . implode(',', ProductiveProcess::STATUSES),
            ],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return parent::messages() + [
            'status.required' => 'Informe o status do processo produtivo.',
        ];
    }
}
