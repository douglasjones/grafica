<?php

namespace App\Modules\TechnicalSheets\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.B §5.4 — criação/clonagem de versão.
 *
 * O corpo é opcional. `origin_version_id` ausente clona a versão corrente
 * (ativa ou última); `null` explícito cria a versão em branco. A regra de
 * rascunho único, item ativo e numeração ficam no serviço (`409`/`422`).
 */
class StoreTechnicalSheetVersionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'origin_version_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'origin_version_id.integer' => 'A versão de origem é inválida.',
            'origin_version_id.min' => 'A versão de origem é inválida.',
        ];
    }
}
