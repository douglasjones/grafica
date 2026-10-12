<?php

namespace App\Modules\Cpanel\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCompanyLinkedDocumentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'cnpj' => ['required', 'string', 'size:14'],
            'razao_social' => ['required', 'string', 'max:255'],
            'nome_fantasia' => ['nullable', 'string', 'max:255'],
            'inscricao_estadual' => ['nullable', 'string', 'max:20'],
            'inscricao_municipal' => ['nullable', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:100'],
            'telefone' => ['nullable', 'string', 'max:20'],
            'status' => ['nullable', 'in:ativo,inativo'],
            'address.cep' => ['required', 'string', 'size:8'],
            'address.rua' => ['required', 'string', 'max:255'],
            'address.numero' => ['required', 'string', 'max:50'],
            'address.complemento' => ['nullable', 'string', 'max:255'],
            'address.bairro' => ['required', 'string', 'max:255'],
            'address.cidade' => ['required', 'string', 'max:255'],
            'address.uf' => ['required', 'string', 'size:2'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'O campo :attribute é obrigatório.',
            'string' => 'O campo :attribute deve ser um texto válido.',
            'email' => 'Informe um e-mail válido em :attribute.',
            'max' => 'O campo :attribute excede o tamanho permitido.',
            'size.string' => 'O campo :attribute deve ter :size caracteres.',
        ];
    }

    public function attributes(): array
    {
        return [
            'cnpj' => 'CNPJ',
            'razao_social' => 'razão social',
            'nome_fantasia' => 'nome fantasia',
            'inscricao_estadual' => 'inscrição estadual',
            'inscricao_municipal' => 'inscrição municipal',
            'email' => 'e-mail',
            'telefone' => 'telefone',
            'status' => 'status',
            'address.cep' => 'CEP',
            'address.rua' => 'rua',
            'address.numero' => 'número',
            'address.complemento' => 'complemento',
            'address.bairro' => 'bairro',
            'address.cidade' => 'cidade',
            'address.uf' => 'UF',
        ];
    }

    protected function prepareForValidation(): void
    {
        $address = (array) $this->input('address', []);

        $this->merge([
            'cnpj' => preg_replace('/\D/', '', (string) $this->input('cnpj', '')) ?? '',
            'telefone' => preg_replace('/\D/', '', (string) $this->input('telefone', '')) ?? '',
            'email' => filled($this->input('email')) ? mb_strtolower(trim((string) $this->input('email'))) : null,
            'address' => [
                'cep' => preg_replace('/\D/', '', (string) ($address['cep'] ?? '')) ?? '',
                'rua' => $address['rua'] ?? '',
                'numero' => $address['numero'] ?? '',
                'complemento' => $address['complemento'] ?? null,
                'bairro' => $address['bairro'] ?? '',
                'cidade' => $address['cidade'] ?? '',
                'uf' => mb_strtoupper(trim((string) ($address['uf'] ?? ''))),
            ],
        ]);
    }
}
