<?php

namespace App\Modules\Permissions\Requests;

use App\Modules\Permissions\Models\Group;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class GroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $companyId = $this->companyId();
        $groupId = (int) ($this->route('id') ?? 0);

        return [
            'name' => [
                'required',
                'string',
                'max:100',
            ],
            'group_template_id' => ['nullable', 'integer', 'exists:group_templates,id'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_active' => ['boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $companyId = $this->companyId();
            $groupId = (int) ($this->route('id') ?? 0);
            $name = (string) $this->input('name');

            if ($name === '') {
                return;
            }

            $exists = Group::where('company_id', $companyId)
                ->where('name', $name)
                ->when($groupId > 0, fn ($query) => $query->where('id', '!=', $groupId))
                ->exists();

            if ($exists) {
                $validator->errors()->add('name', 'The name has already been taken.');
            }
        });
    }

    private function companyId(): int
    {
        return (int) (
            $this->attributes->get('company_id')
            ?? $this->user()?->currentAccessToken()?->company_id
            ?? 0
        );
    }
}
