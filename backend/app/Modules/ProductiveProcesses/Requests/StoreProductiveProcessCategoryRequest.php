<?php

namespace App\Modules\ProductiveProcesses\Requests;

use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-03 §5.1 — cadastro de categoria de processo.
 *
 * `name` é obrigatório e único por empresa (regra reforçada no serviço sem
 * diferenciar caixa). `status` default `active` na aplicação.
 */
class StoreProductiveProcessCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $companyId = $this->companyId();

        return [
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('productive_process_categories', 'name')
                    ->where('company_id', $companyId)
                    ->whereNull('deleted_at'),
            ],
            'description' => ['nullable', 'string', 'max:255'],
            'status' => [
                'nullable',
                'string',
                'in:' . implode(',', ProductiveProcessCategory::STATUSES),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Informe o nome da categoria de processo.',
            'name.unique' => 'Já existe uma categoria de processo com este nome nesta empresa.',
            'name.max' => 'O nome da categoria deve ter no máximo 120 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 255 caracteres.',
            'status.in' => 'O status deve ser ativo ou inativo.',
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nome',
            'description' => 'descrição',
            'status' => 'status',
        ];
    }

    protected function prepareForValidation(): void
    {
        $payload = [];

        foreach (['name', 'description'] as $field) {
            if (is_string($this->input($field))) {
                $payload[$field] = trim($this->input($field));
            }
        }

        if (is_string($this->input('status'))) {
            $payload['status'] = mb_strtolower(trim($this->input('status')));
        }

        if ($this->input('description') === '') {
            $payload['description'] = null;
        }

        $this->merge($payload);
    }

    /**
     * Empresa ativa resolvida pelo middleware `company.context`.
     */
    protected function companyId(): int
    {
        $companyId = (int) $this->attributes->get('company_id');

        return $companyId > 0 ? $companyId : (int) $this->user()?->company_id;
    }
}
