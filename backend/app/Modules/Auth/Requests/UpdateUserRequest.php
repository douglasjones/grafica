<?php

namespace App\Modules\Auth\Requests;

use App\Modules\Auth\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $companyId = (int) $this->attributes->get('company_id');
        $userId = (int) $this->route('id');
        $user = User::query()
            ->where('company_id', $companyId)
            ->findOrFail($userId);

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'cellphone' => ['nullable', 'string', 'max:20'],
            'password' => ['nullable', 'string', 'min:8'],
            'group_id' => ['required', 'integer', Rule::exists('groups', 'id')->where('company_id', $companyId)],
            'role' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'string', 'max:50'],
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nome',
            'email' => 'e-mail',
            'cellphone' => 'celular',
            'password' => 'senha',
            'group_id' => 'perfil de usuário',
            'role' => 'papel',
            'status' => 'status',
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'O campo :attribute é obrigatório.',
            'email.email' => 'Informe um :attribute válido.',
            'email.unique' => 'Este :attribute já está em uso.',
            'password.min' => 'A :attribute deve ter pelo menos :min caracteres.',
            'group_id.exists' => 'Selecione um :attribute válido.',
            'group_id.integer' => 'Selecione um :attribute válido.',
        ];
    }
}
