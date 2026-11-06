<?php

namespace App\Modules\Permissions\Requests;

use App\Modules\Permissions\Support\PermissionPayloadRules;
use Illuminate\Validation\Validator;

/**
 * Criação de perfil com matriz de permissões opcional (R13 B1).
 *
 * O payload de metadados continua idêntico ao de `GroupRequest`; a matriz entra
 * como campo opcional `permissions[]`. Quando presente, perfil e permissões são
 * gravados na **mesma** transação.
 */
class StoreGroupRequest extends GroupRequest
{
    public function rules(): array
    {
        return parent::rules()
            + ['permissions' => ['nullable', 'array']]
            + PermissionPayloadRules::itemRules();
    }

    public function withValidator(Validator $validator): void
    {
        parent::withValidator($validator);

        $validator->after(function (Validator $validator) {
            if ($this->has('permissions')) {
                PermissionPayloadRules::validateItems($validator, $this->input('permissions', []));
            }
        });
    }
}
