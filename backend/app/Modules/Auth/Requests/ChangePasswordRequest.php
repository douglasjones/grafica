<?php

namespace App\Modules\Auth\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ChangePasswordRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function attributes(): array
    {
        return [
            'current_password' => 'senha atual',
            'password' => 'nova senha',
        ];
    }

    public function messages(): array
    {
        return [
            'current_password.required' => 'O campo :attribute é obrigatório.',
            'password.required' => 'O campo :attribute é obrigatório.',
            'password.min' => 'A :attribute deve ter pelo menos :min caracteres.',
            'password.confirmed' => 'A confirmação da :attribute não confere.',
        ];
    }
}
