<?php

namespace App\Modules\Company\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCompanyProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'razao_social' => ['required', 'string', 'max:255'],
            'nome_fantasia' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:100'],
            'telefone' => ['nullable', 'string', 'max:20'],
            'corporate_email' => ['sometimes', 'required', 'email', 'max:255'],
            'timezone' => ['sometimes', 'required', 'string', 'max:64'],
            'endereco' => ['required', 'array'],
            'endereco.cep' => ['required', 'string', 'size:8'],
            'endereco.rua' => ['required', 'string', 'max:255'],
            'endereco.numero' => ['required', 'string', 'max:30'],
            'endereco.complemento' => ['nullable', 'string', 'max:255'],
            'endereco.bairro' => ['required', 'string', 'max:150'],
            'endereco.cidade' => ['required', 'string', 'max:150'],
            'endereco.uf' => ['required', 'string', 'size:2'],
        ];
    }
}
