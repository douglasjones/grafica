<?php

namespace App\Modules\Auth\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:6'],
            'company_id' => ['nullable', 'integer'],
        ];
    }

    public function attributes(): array
    {
        return [
            'email' => 'login',
            'password' => 'senha',
            'company_id' => 'empresa',
        ];
    }

    public function messages(): array
    {
        return [
            'email.required' => 'O campo :attribute é obrigatório.',
            'email.email' => 'Informe um :attribute válido.',
            'password.required' => 'O campo :attribute é obrigatório.',
            'password.min' => 'A :attribute deve ter pelo menos :min caracteres.',
            'company_id.integer' => 'Informe uma :attribute válida.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => mb_strtolower(trim((string) $this->input('email'))),
        ]);
    }
}
