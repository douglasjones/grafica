<?php

namespace App\Modules\Permissions\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SaveGroupPermissionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'permissions' => ['required', 'array'],
            'permissions.*.module_id' => ['nullable', 'integer', 'exists:modules,id'],
            'permissions.*.slug' => ['nullable', 'string', 'exists:modules,slug'],
            'permissions.*.can_view' => ['boolean'],
            'permissions.*.can_create' => ['boolean'],
            'permissions.*.can_update' => ['boolean'],
            'permissions.*.can_delete' => ['boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            foreach ((array) $this->input('permissions', []) as $index => $permission) {
                $hasModuleId = !empty($permission['module_id']);
                $hasSlug = !empty($permission['slug']);

                if (!$hasModuleId && !$hasSlug) {
                    $validator->errors()->add("permissions.$index.module_id", 'Informe module_id ou slug para cada permissão.');
                }
            }
        });
    }
}
