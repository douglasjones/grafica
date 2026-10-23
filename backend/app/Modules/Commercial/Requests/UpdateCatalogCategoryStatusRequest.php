<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-02 §3.1 — ativação/inativação de categoria.
 *
 * A interface nunca exclui categorias: desativar apenas alterna `status` e não
 * altera os itens vinculados.
 */
class UpdateCatalogCategoryStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:active,inactive'],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o novo status da categoria.',
            'status.in' => 'O status deve ser ativo (active) ou inativo (inactive).',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'status' => mb_strtolower(trim((string) $this->input('status', ''))),
        ]);
    }
}
