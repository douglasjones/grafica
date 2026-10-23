<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-02 §3.1 — cadastro de categoria do catálogo.
 *
 * `company_id` não é aceito no payload: o tenant vem do `CompanyContext`.
 * A unicidade do nome é por empresa e é validada no serviço (comparação sem
 * diferenciar maiúsculas/minúsculas e sem espaços nas pontas).
 */
class StoreCatalogCategoryRequest extends FormRequest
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
            'status' => ['nullable', 'string', 'in:active,inactive'],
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
        $this->merge([
            'name' => trim((string) $this->input('name', '')),
            'description' => $this->normalizeOptional($this->input('description')),
            'status' => $this->filled('status')
                ? mb_strtolower(trim((string) $this->input('status')))
                : null,
        ]);
    }

    private function normalizeOptional(mixed $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));

        return $normalized === '' ? null : $normalized;
    }
}
