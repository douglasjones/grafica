<?php

namespace App\Modules\Permissions\Requests;

use App\Modules\Permissions\Support\PermissionPayloadRules;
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
        return ['permissions' => ['required', 'array']]
            + PermissionPayloadRules::itemRules();
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            PermissionPayloadRules::validateItems($validator, $this->input('permissions', []));
        });
    }
}
