<?php

namespace App\Modules\ProductiveResources\Requests;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-02 §4.3 — ativação/inativação do recurso produtivo.
 *
 * Não existe exclusão física: o recurso é inativado para preservar histórico de
 * custo e referências futuras em ordens de produção.
 */
class UpdateProductiveResourceStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', 'in:' . implode(',', ProductiveResource::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o novo status do recurso produtivo.',
            'status.in' => 'O status deve ser ativo ou inativo.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('status'))) {
            $this->merge(['status' => mb_strtolower(trim($this->input('status')))]);
        }
    }
}
