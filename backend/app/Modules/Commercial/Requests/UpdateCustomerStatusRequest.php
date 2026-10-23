<?php

namespace App\Modules\Commercial\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-01 §3.3 — ativação/inativação do cliente.
 *
 * A interface nunca exclui clientes: encerrar o vínculo significa apenas
 * alternar `status` (`active`/`inactive`), preservando histórico e vínculos.
 */
class UpdateCustomerStatusRequest extends FormRequest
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
            'status.required' => 'Informe o novo status do cliente.',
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
