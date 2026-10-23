<?php

namespace App\Modules\TechnicalSheets\Requests;

use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.B §5.7 — ativa / inativa / reativa a versão.
 *
 * A mensagem de valor inválido é a do contrato e vale tanto para o campo
 * ausente quanto para um valor fora do vocabulário. A aptidão de ativação
 * (blockers) é calculada no serviço.
 */
class UpdateTechnicalSheetVersionStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => [
                'required',
                'string',
                'in:' . implode(',', [
                    TechnicalSheetVersion::STATUS_ACTIVE,
                    TechnicalSheetVersion::STATUS_INACTIVE,
                ]),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => "Status inválido. Use 'active' ou 'inactive'.",
            'status.in' => "Status inválido. Use 'active' ou 'inactive'.",
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('status'))) {
            $this->merge(['status' => mb_strtolower(trim((string) $this->input('status')))]);
        }
    }
}
