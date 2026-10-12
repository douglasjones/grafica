<?php

namespace App\Modules\Cpanel\Requests;

use App\Modules\Permissions\Models\GroupTemplate;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class GroupTemplateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'is_active' => ['boolean'],
            'permissions' => ['nullable', 'array'],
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
            $id = (int) ($this->route('id') ?? 0);
            $slug = (string) $this->input('slug');

            if ($slug === '') {
                return;
            }

            $exists = GroupTemplate::query()
                ->where('slug', $slug)
                ->when($id > 0, fn ($query) => $query->where('id', '!=', $id))
                ->exists();

            if ($exists) {
                $validator->errors()->add('slug', 'Este slug já está em uso.');
            }

            foreach ((array) $this->input('permissions', []) as $index => $permission) {
                $hasModuleId = !empty($permission['module_id']);
                $hasPermissionSlug = !empty($permission['slug']);

                if (!$hasModuleId && !$hasPermissionSlug) {
                    $validator->errors()->add("permissions.$index.module_id", 'Informe module_id ou slug para cada permissão.');
                }
            }
        });
    }
}
