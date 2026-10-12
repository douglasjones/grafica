<?php

namespace App\Modules\Cpanel\Requests;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Modules\Company\Models\CompanyDocument;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCompanyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        /** @var Company|null $company */
        $company = Company::query()->find($this->route('id'));
        $mainDocumentId = CompanyDocument::query()
            ->where('company_id', $company?->id)
            ->where('is_main', true)
            ->whereNull('deleted_at')
            ->value('id');
        $adminUserId = User::query()
            ->where('company_id', $company?->id)
            ->where('role', 'admin')
            ->whereNull('deleted_at')
            ->orderBy('id')
            ->value('id');

        return [
            'company.name' => ['required', 'string', 'max:120'],
            'company.razao_social' => ['required', 'string', 'max:255'],
            'company.nome_fantasia' => ['nullable', 'string', 'max:255'],
            'company.cnpj' => [
                'required',
                'string',
                'max:18',
                function (string $attribute, mixed $value, \Closure $fail) use ($company, $mainDocumentId) {
                    $cnpj = preg_replace('/\D/', '', (string) $value) ?? '';

                    if (!$this->isValidCnpj($cnpj)) {
                        $fail('O CNPJ informado é inválido.');

                        return;
                    }

                    if (!$company || !$mainDocumentId) {
                        return;
                    }

                    $document = CompanyDocument::query()->find($mainDocumentId);
                    $currentCnpj = $document?->cnpj ?? $company->cnpj;

                    if ($currentCnpj !== $cnpj) {
                        $fail('O CNPJ principal não pode ser alterado.');
                    }
                },
            ],
            'company.inscricao_estadual' => ['nullable', 'string', 'max:20'],
            'company.inscricao_municipal' => ['nullable', 'string', 'max:20'],
            'company.email' => ['required', 'email', 'max:100'],
            'company.telefone' => ['nullable', 'string', 'max:20'],
            'company.status' => ['nullable', Rule::in(['active', 'suspended', 'canceled'])],

            'address.cep' => ['required', 'string', 'max:9'],
            'address.rua' => ['required', 'string', 'max:255'],
            'address.numero' => ['required', 'string', 'max:50'],
            'address.complemento' => ['nullable', 'string', 'max:255'],
            'address.bairro' => ['required', 'string', 'max:255'],
            'address.cidade' => ['required', 'string', 'max:255'],
            'address.uf' => ['required', 'string', 'size:2'],

            'settings.plan_id' => ['required', 'integer', 'exists:plans,id'],
            'settings.services' => ['required', 'array', 'min:1'],
            'settings.services.*' => [
                'integer',
                'distinct',
                Rule::exists('available_services', 'id')->where(fn ($query) => $query->where('is_active', true)),
            ],
            'settings.geolocation_radius_meters' => ['required', 'integer', 'min:50', 'max:100000'],
            'settings.facial_recognition_enabled' => ['required', 'boolean'],
            'settings.facial_recognition_threshold' => ['required_if:settings.facial_recognition_enabled,true', 'nullable', 'integer', 'min:50', 'max:100'],

            'documents' => ['sometimes', 'array'],
            'documents.*.id' => ['nullable', 'integer'],
            'documents.*.cnpj' => ['required', 'string', 'size:14'],
            'documents.*.razao_social' => ['required', 'string', 'max:255'],
            'documents.*.nome_fantasia' => ['nullable', 'string', 'max:255'],
            'documents.*.inscricao_estadual' => ['nullable', 'string', 'max:20'],
            'documents.*.inscricao_municipal' => ['nullable', 'string', 'max:20'],
            'documents.*.email' => ['nullable', 'email', 'max:100'],
            'documents.*.telefone' => ['nullable', 'string', 'max:20'],
            'documents.*.status' => ['nullable', 'in:ativo,inativo'],
            'documents.*.address.cep' => ['required', 'string', 'size:8'],
            'documents.*.address.rua' => ['required', 'string', 'max:255'],
            'documents.*.address.numero' => ['required', 'string', 'max:50'],
            'documents.*.address.complemento' => ['nullable', 'string', 'max:255'],
            'documents.*.address.bairro' => ['required', 'string', 'max:255'],
            'documents.*.address.cidade' => ['required', 'string', 'max:255'],
            'documents.*.address.uf' => ['required', 'string', 'size:2'],

            'admin.name' => ['required', 'string', 'max:255'],
            'admin.email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($adminUserId),
            ],
            'admin.password' => ['nullable', 'string', 'min:8'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'O campo :attribute é obrigatório.',
            'string' => 'O campo :attribute deve ser um texto válido.',
            'email' => 'Informe um e-mail válido em :attribute.',
            'max' => 'O campo :attribute excede o tamanho permitido.',
            'min.string' => 'O campo :attribute deve ter no mínimo :min caracteres.',
            'min.array' => 'Selecione pelo menos :min item em :attribute.',
            'size.string' => 'O campo :attribute deve ter :size caracteres.',
            'unique' => 'Já existe um registro com este valor em :attribute.',
            'integer' => 'O campo :attribute deve ser numérico.',
            'array' => 'O campo :attribute deve ser uma lista válida.',
            'exists' => 'O valor informado em :attribute não é válido.',
            'distinct' => 'Os itens de :attribute não podem se repetir.',
        ];
    }

    public function attributes(): array
    {
        return [
            'company.name' => 'nome da empresa',
            'company.razao_social' => 'razão social',
            'company.nome_fantasia' => 'nome fantasia',
            'company.cnpj' => 'CNPJ',
            'company.inscricao_estadual' => 'inscrição estadual',
            'company.inscricao_municipal' => 'inscrição municipal',
            'company.email' => 'e-mail da empresa',
            'company.telefone' => 'telefone da empresa',
            'company.status' => 'status da empresa',
            'address.cep' => 'CEP',
            'address.rua' => 'rua',
            'address.numero' => 'número',
            'address.complemento' => 'complemento',
            'address.bairro' => 'bairro',
            'address.cidade' => 'cidade',
            'address.uf' => 'UF',
            'settings.plan_id' => 'plano',
            'settings.services' => 'serviços',
            'settings.services.*' => 'serviços',
            'settings.geolocation_radius_meters' => 'raio de geolocalização',
            'settings.facial_recognition_enabled' => 'reconhecimento facial',
            'settings.facial_recognition_threshold' => 'acurácia facial',
            'documents' => 'CNPJs secundários',
            'documents.*.id' => 'identificador do CNPJ secundário',
            'documents.*.cnpj' => 'CNPJ secundário',
            'documents.*.razao_social' => 'razão social do CNPJ secundário',
            'documents.*.nome_fantasia' => 'nome fantasia do CNPJ secundário',
            'documents.*.inscricao_estadual' => 'inscrição estadual do CNPJ secundário',
            'documents.*.inscricao_municipal' => 'inscrição municipal do CNPJ secundário',
            'documents.*.email' => 'e-mail do CNPJ secundário',
            'documents.*.telefone' => 'telefone do CNPJ secundário',
            'documents.*.status' => 'status do CNPJ secundário',
            'documents.*.address.cep' => 'CEP do CNPJ secundário',
            'documents.*.address.rua' => 'rua do CNPJ secundário',
            'documents.*.address.numero' => 'número do CNPJ secundário',
            'documents.*.address.complemento' => 'complemento do CNPJ secundário',
            'documents.*.address.bairro' => 'bairro do CNPJ secundário',
            'documents.*.address.cidade' => 'cidade do CNPJ secundário',
            'documents.*.address.uf' => 'UF do CNPJ secundário',
            'admin.name' => 'nome do administrador',
            'admin.email' => 'e-mail do administrador',
            'admin.password' => 'senha do administrador',
        ];
    }

    protected function prepareForValidation(): void
    {
        $company = (array) $this->input('company', []);
        $address = (array) $this->input('address', []);
        $documents = collect((array) $this->input('documents', []))
            ->map(function ($document) {
                $document = (array) $document;
                $documentAddress = (array) ($document['address'] ?? []);

                if (isset($document['cnpj'])) {
                    $document['cnpj'] = preg_replace('/\D/', '', (string) $document['cnpj']) ?? '';
                }

                if (isset($document['telefone'])) {
                    $document['telefone'] = preg_replace('/\D/', '', (string) $document['telefone']) ?? '';
                }

                if (isset($document['email'])) {
                    $document['email'] = mb_strtolower(trim((string) $document['email']));
                }

                if (isset($documentAddress['cep'])) {
                    $documentAddress['cep'] = preg_replace('/\D/', '', (string) $documentAddress['cep']) ?? '';
                }

                if (isset($documentAddress['uf'])) {
                    $documentAddress['uf'] = mb_strtoupper(trim((string) $documentAddress['uf']));
                }

                $document['address'] = $documentAddress;

                return $document;
            })
            ->values()
            ->all();
        $admin = (array) $this->input('admin', []);
        $settings = (array) $this->input('settings', []);

        if (isset($company['cnpj'])) {
            $company['cnpj'] = preg_replace('/\D/', '', (string) $company['cnpj']) ?? '';
        }

        if (isset($company['telefone'])) {
            $company['telefone'] = preg_replace('/\D/', '', (string) $company['telefone']) ?? '';
        }

        if (isset($company['email'])) {
            $company['email'] = mb_strtolower(trim((string) $company['email']));
        }

        if (isset($company['status'])) {
            $company['status'] = trim((string) $company['status']);
        }

        if (isset($address['cep'])) {
            $address['cep'] = preg_replace('/\D/', '', (string) $address['cep']) ?? '';
        }

        if (isset($address['uf'])) {
            $address['uf'] = mb_strtoupper(trim((string) $address['uf']));
        }

        if (isset($admin['email'])) {
            $admin['email'] = mb_strtolower(trim((string) $admin['email']));
        }

        $this->merge([
            'company' => $company,
            'address' => $address,
            'settings' => $settings,
            'documents' => $documents,
            'admin' => $admin,
        ]);
    }

    private function isValidCnpj(string $cnpj): bool
    {
        if (!preg_match('/^\d{14}$/', $cnpj) || preg_match('/^(\d)\1{13}$/', $cnpj)) {
            return false;
        }

        $calculateDigit = static function (string $value, array $weights): int {
            $sum = 0;

            foreach ($weights as $index => $weight) {
                $sum += ((int) $value[$index]) * $weight;
            }

            $rest = $sum % 11;

            return $rest < 2 ? 0 : 11 - $rest;
        };

        $base = substr($cnpj, 0, 12);
        $digit1 = $calculateDigit($base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
        $digit2 = $calculateDigit($base . $digit1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

        return $cnpj === $base . $digit1 . $digit2;
    }
}
