<?php

namespace App\Modules\Permissions\Requests;

use App\Modules\Permissions\Support\PermissionPayloadRules;
use Illuminate\Validation\Validator;

/**
 * Contrato composto de Perfis (R13 B1): metadados + matriz em um único PUT.
 *
 * `permissions` é **obrigatório** de propósito: a semântica é a da tela — a
 * lista enviada é o estado completo desejado da matriz, e a diferença é
 * calculada pelo serviço (revogação explícita continua sendo *soft delete*).
 *
 * `group_template_id` não é aceito por este contrato: trocar o template de um
 * perfil existente continua fora de escopo.
 */
class SaveGroupProfileRequest extends GroupRequest
{
    public function rules(): array
    {
        $rules = parent::rules();
        unset($rules['group_template_id']);

        return $rules
            + ['permissions' => ['required', 'array']]
            + PermissionPayloadRules::itemRules();
    }

    public function withValidator(Validator $validator): void
    {
        parent::withValidator($validator);

        $validator->after(function (Validator $validator) {
            PermissionPayloadRules::validateItems($validator, $this->input('permissions', []));
        });
    }
}
