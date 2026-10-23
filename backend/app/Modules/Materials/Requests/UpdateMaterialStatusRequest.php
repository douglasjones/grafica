<?php

namespace App\Modules\Materials\Requests;

use App\Modules\Materials\Models\Material;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-01 §3.2 — ativação/inativação de material/insumo.
 *
 * Não existe exclusão física: o encerramento do uso do insumo é a inativação,
 * que preserva o histórico de custo.
 */
class UpdateMaterialStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:' . implode(',', Material::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o status desejado.',
            'status.in' => 'O status deve ser ativo (active) ou inativo (inactive).',
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->filled('status')) {
            $this->merge([
                'status' => mb_strtolower(trim((string) $this->input('status'))),
            ]);
        }
    }
}
