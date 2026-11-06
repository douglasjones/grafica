<?php

namespace App\Modules\Permissions\Support;

use Illuminate\Validation\Validator;

/**
 * Regras do payload de matriz de permissões compartilhadas entre os contratos
 * de Perfis (GRAF-COM-B1-F3-SC-R13).
 *
 * Antes da R13 essas regras existiam apenas em `SaveGroupPermissionsRequest`;
 * a operação composta (`PUT /groups/{id}/profile`) e a criação atômica
 * (`POST /groups` com `permissions`) reutilizam exatamente as mesmas regras —
 * sem duplicar vocabulário nem mensagem.
 */
final class PermissionPayloadRules
{
    /**
     * Regras de cada item de `permissions[]`.
     *
     * @return array<string, array<int, string>>
     */
    public static function itemRules(): array
    {
        return [
            'permissions.*.module_id' => ['nullable', 'integer', 'exists:modules,id'],
            'permissions.*.slug' => ['nullable', 'string', 'exists:modules,slug'],
            'permissions.*.can_view' => ['boolean'],
            'permissions.*.can_create' => ['boolean'],
            'permissions.*.can_update' => ['boolean'],
            'permissions.*.can_delete' => ['boolean'],
        ];
    }

    /**
     * Cada item precisa identificar o módulo por `module_id` **ou** por `slug`.
     */
    public static function validateItems(Validator $validator, mixed $permissions): void
    {
        foreach ((array) $permissions as $index => $permission) {
            $hasModuleId = !empty($permission['module_id']);
            $hasSlug = !empty($permission['slug']);

            if (!$hasModuleId && !$hasSlug) {
                $validator->errors()->add("permissions.$index.module_id", 'Informe module_id ou slug para cada permissão.');
            }
        }
    }
}
