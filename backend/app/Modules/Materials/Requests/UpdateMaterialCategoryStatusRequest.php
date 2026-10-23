<?php

namespace App\Modules\Materials\Requests;

use App\Modules\Materials\Models\MaterialCategory;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-01 §3.1 — ativação/inativação de categoria de materiais.
 *
 * A inativação NÃO cascateia para os materiais vinculados.
 */
class UpdateMaterialCategoryStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:' . implode(',', MaterialCategory::STATUSES)],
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
