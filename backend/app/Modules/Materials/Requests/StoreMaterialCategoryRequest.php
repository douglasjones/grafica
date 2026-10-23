<?php

namespace App\Modules\Materials\Requests;

use App\Modules\Materials\Models\MaterialCategory;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-01 §3.1 — cadastro de categoria de materiais.
 *
 * O nome é único por empresa (comparado sem diferenciar maiúsculas/minúsculas
 * e espaços nas pontas). `company_id` nunca vem do payload.
 */
class StoreMaterialCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'string', 'in:' . implode(',', MaterialCategory::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Informe o nome da categoria.',
            'name.max' => 'O nome da categoria deve ter no máximo 120 caracteres.',
            'description.max' => 'A descrição deve ter no máximo 255 caracteres.',
            'status.in' => 'O status deve ser ativo (active) ou inativo (inactive).',
        ];
    }

    protected function prepareForValidation(): void
    {
        $description = trim((string) ($this->input('description') ?? ''));

        $this->merge([
            'name' => trim((string) $this->input('name', '')),
            'description' => $description === '' ? null : $description,
            'status' => $this->filled('status')
                ? mb_strtolower(trim((string) $this->input('status')))
                : null,
        ]);
    }
}
