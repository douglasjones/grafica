<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-03 §5.3 — edição de operação produtiva.
 *
 * Mesmas regras do cadastro, ignorando a própria operação na verificação de
 * código único dentro do processo. Os arrays `resources`/`materials` são sempre
 * a lista completa desejada: o serviço regrava os vínculos na transação.
 */
class UpdateProductiveOperationRequest extends StoreProductiveOperationRequest
{
    public function rules(): array
    {
        $companyId = $this->companyId();
        $operationId = (int) $this->route('id');

        return [
            'productive_process_id' => ['required', 'integer', 'min:1'],
            'code' => [
                'required',
                'string',
                'max:40',
                'regex:/^[A-Z0-9][A-Z0-9._-]*$/',
                Rule::unique('productive_operations', 'code')
                    ->where('company_id', $companyId)
                    ->where('productive_process_id', (int) $this->input('productive_process_id'))
                    ->whereNull('deleted_at')
                    ->ignore($operationId),
            ],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'sequence' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'setup_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'run_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:999999.9999'],
            'status' => [
                'required',
                'string',
                'in:' . implode(',', ProductiveOperation::STATUSES),
            ],
            'notes' => ['nullable', 'string', 'max:2000'],
            'resources' => ['nullable', 'array', 'max:50'],
            'resources.*.id' => ['required', 'integer', 'distinct', 'min:1'],
            'resources.*.quantity' => ['nullable', 'numeric', 'gt:0', 'max:999999.9999'],
            'resources.*.is_primary' => ['nullable', 'boolean'],
            'materials' => ['nullable', 'array', 'max:100'],
            'materials.*.id' => ['required', 'integer', 'distinct', 'min:1'],
            'materials.*.quantity' => ['nullable', 'numeric', 'gt:0', 'max:999999999.9999'],
            'materials.*.unit' => [
                'nullable',
                'string',
                'in:' . implode(',', Material::UNITS),
            ],
        ];
    }

    public function messages(): array
    {
        return parent::messages() + [
            'status.required' => 'Informe o status da operação.',
        ];
    }
}
