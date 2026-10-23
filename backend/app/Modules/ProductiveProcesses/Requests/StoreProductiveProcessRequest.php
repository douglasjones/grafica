<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-03 §5.2 — cadastro de processo produtivo.
 *
 * `code` é normalizado em maiúsculas e único por empresa (inclusive contra
 * registros logicamente removidos, para não reaproveitar identificador
 * histórico). `productive_process_category_id` é opcional; quando informado, o
 * serviço valida que pertence à empresa e está ativo.
 *
 * `sequence` define o encadeamento produtivo e é sempre >= 1.
 */
class StoreProductiveProcessRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $companyId = $this->companyId();

        return [
            'code' => [
                'required',
                'string',
                'max:40',
                'regex:/^[A-Z0-9][A-Z0-9._-]*$/',
                Rule::unique('productive_processes', 'code')
                    ->where('company_id', $companyId)
                    ->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:500'],
            'productive_process_category_id' => ['nullable', 'integer', 'min:1'],
            'sequence' => ['nullable', 'integer', 'min:1', 'max:65535'],
            'status' => [
                'nullable',
                'string',
                'in:' . implode(',', ProductiveProcess::STATUSES),
            ],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'code.required' => 'Informe o código do processo produtivo.',
            'code.regex' => 'O código deve começar por letra ou número e conter apenas letras, números, ponto, hífen e sublinhado.',
            'code.unique' => 'Já existe um processo produtivo com este código nesta empresa.',
            'name.required' => 'Informe o nome do processo produtivo.',
            'name.max' => 'O nome do processo deve ter no máximo 150 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 500 caracteres.',
            'productive_process_category_id.integer' => 'A categoria informada é inválida.',
            'sequence.integer' => 'A ordem do processo deve ser um número inteiro.',
            'sequence.min' => 'A ordem do processo deve ser maior ou igual a 1.',
            'status.in' => 'O status deve ser ativo ou inativo.',
        ];
    }

    public function attributes(): array
    {
        return [
            'code' => 'código',
            'name' => 'nome',
            'description' => 'descrição',
            'productive_process_category_id' => 'categoria',
            'sequence' => 'ordem',
            'status' => 'status',
            'notes' => 'observações',
        ];
    }

    protected function prepareForValidation(): void
    {
        $payload = [];

        if (is_string($this->input('code'))) {
            $payload['code'] = mb_strtoupper(trim($this->input('code')));
        }

        foreach (['name', 'description', 'notes'] as $field) {
            if (is_string($this->input($field))) {
                $payload[$field] = trim($this->input($field));
            }
        }

        if (is_string($this->input('status'))) {
            $payload['status'] = mb_strtolower(trim($this->input('status')));
        }

        foreach (['description', 'notes', 'sequence'] as $field) {
            if ($this->input($field) === '') {
                $payload[$field] = null;
            }
        }

        if ($this->input('productive_process_category_id') === '') {
            $payload['productive_process_category_id'] = null;
        }

        $this->merge($payload);
    }

    /**
     * Empresa ativa resolvida pelo middleware `company.context`; o payload
     * nunca informa a empresa.
     */
    protected function companyId(): int
    {
        $companyId = (int) $this->attributes->get('company_id');

        return $companyId > 0 ? $companyId : (int) $this->user()?->company_id;
    }
}
