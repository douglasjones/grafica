<?php

namespace App\Modules\Commercial\Requests;

use App\Support\Documents\BrazilianDocument;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-COM-01 §4 — validação do cadastro de cliente.
 *
 * O documento chega mascarado da interface e é normalizado aqui (`document`,
 * `phone`, `zip_code`) antes de qualquer regra de formato. A unicidade por
 * empresa e o vínculo documento × tipo de pessoa são validados no serviço,
 * que detém o `company_id` resolvido pelo `CompanyContext`.
 */
class StoreCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'person_type' => ['required', 'string', 'in:pf,pj'],
            'name' => ['required', 'string', 'max:150'],
            'trade_name' => ['nullable', 'string', 'max:150'],
            'document' => [
                'required',
                'string',
                function (string $attribute, mixed $value, Closure $fail) {
                    $personType = (string) $this->input('person_type', '');

                    if (!BrazilianDocument::isValidFor($personType, (string) $value)) {
                        $fail($personType === 'pf'
                            ? 'Informe um CPF válido (11 dígitos com dígitos verificadores corretos).'
                            : 'Informe um CNPJ válido (14 dígitos com dígitos verificadores corretos).');
                    }
                },
            ],
            'email' => ['required', 'email', 'max:150'],
            'phone' => ['required', 'string', 'digits_between:10,11'],
            'status' => ['sometimes', 'string', 'in:active,inactive'],
            'notes' => ['nullable', 'string', 'max:2000'],

            // Endereço comercial: opcional, mas completo quando informado.
            'address' => ['sometimes', 'nullable', 'array'],
            'address.zip_code' => ['required_with:address', 'digits:8'],
            'address.street' => ['required_with:address', 'string', 'max:150'],
            'address.number' => ['required_with:address', 'string', 'max:20'],
            'address.complement' => ['nullable', 'string', 'max:100'],
            'address.district' => ['required_with:address', 'string', 'max:100'],
            'address.city' => ['required_with:address', 'string', 'max:100'],
            'address.state' => ['required_with:address', 'string', 'size:2'],

            // Contatos: lista substituída por completo a cada gravação (§3.2).
            'contacts' => ['sometimes', 'array', 'max:10'],
            'contacts.*.id' => ['nullable', 'integer'],
            'contacts.*.name' => ['required', 'string', 'max:150'],
            'contacts.*.role' => ['nullable', 'string', 'max:100'],
            'contacts.*.email' => ['required', 'email', 'max:150'],
            'contacts.*.phone' => ['required', 'string', 'digits_between:10,11'],
            'contacts.*.is_primary' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'person_type.required' => 'Selecione o tipo de pessoa.',
            'person_type.in' => 'O tipo de pessoa deve ser físico (pf) ou jurídico (pj).',
            'name.required' => 'Informe o nome do cliente.',
            'name.max' => 'O nome do cliente deve ter no máximo 150 caracteres.',
            'document.required' => 'Informe o CPF/CNPJ do cliente.',
            'email.required' => 'Informe o e-mail do cliente.',
            'email.email' => 'Informe um e-mail válido para o cliente.',
            'phone.required' => 'Informe o telefone do cliente.',
            'phone.digits_between' => 'Informe um telefone válido com DDD (10 ou 11 dígitos).',
            'status.in' => 'O status deve ser ativo ou inativo.',
            'notes.max' => 'As observações devem ter no máximo 2000 caracteres.',
            'address.zip_code.required_with' => 'Informe o CEP do endereço comercial.',
            'address.zip_code.digits' => 'O CEP deve ter 8 dígitos.',
            'address.street.required_with' => 'Informe a rua do endereço comercial.',
            'address.number.required_with' => 'Informe o número do endereço comercial.',
            'address.district.required_with' => 'Informe o bairro do endereço comercial.',
            'address.city.required_with' => 'Informe a cidade do endereço comercial.',
            'address.state.required_with' => 'Informe a UF do endereço comercial.',
            'address.state.size' => 'A UF deve ter 2 letras.',
            'contacts.max' => 'Cadastre no máximo 10 contatos por cliente.',
            'contacts.*.name.required' => 'Informe o nome de cada contato.',
            'contacts.*.email.required' => 'Informe o e-mail de cada contato.',
            'contacts.*.email.email' => 'Informe um e-mail válido para cada contato.',
            'contacts.*.phone.required' => 'Informe o telefone de cada contato.',
            'contacts.*.phone.digits_between' => 'Informe um telefone válido com DDD para cada contato (10 ou 11 dígitos).',
        ];
    }

    public function attributes(): array
    {
        return [
            'person_type' => 'tipo de pessoa',
            'name' => 'nome/razão social',
            'trade_name' => 'nome fantasia',
            'document' => 'CPF/CNPJ',
            'email' => 'e-mail',
            'phone' => 'telefone',
            'notes' => 'observações',
            'address.zip_code' => 'CEP',
            'address.street' => 'rua',
            'address.number' => 'número',
            'address.district' => 'bairro',
            'address.city' => 'cidade',
            'address.state' => 'UF',
            'contacts' => 'contatos',
        ];
    }

    protected function prepareForValidation(): void
    {
        $payload = [
            'document' => BrazilianDocument::digits((string) $this->input('document', '')),
            'phone' => BrazilianDocument::digits((string) $this->input('phone', '')),
            'email' => mb_strtolower(trim((string) $this->input('email', ''))),
        ];

        if ($this->has('person_type')) {
            $payload['person_type'] = mb_strtolower(trim((string) $this->input('person_type')));
        }

        if ($this->has('status')) {
            $payload['status'] = mb_strtolower(trim((string) $this->input('status')));
        }

        if ($this->has('name')) {
            $payload['name'] = trim((string) $this->input('name'));
        }

        $tradeName = $this->input('trade_name');
        $payload['trade_name'] = $tradeName === null ? null : trim((string) $tradeName);

        $notes = $this->input('notes');
        $payload['notes'] = $notes === null ? null : trim((string) $notes);

        $this->merge($payload);
        $this->normalizeAddress();
        $this->normalizeContacts();
    }

    private function normalizeAddress(): void
    {
        $address = $this->input('address');

        if (!is_array($address)) {
            return;
        }

        $this->merge([
            'address' => [
                'zip_code' => BrazilianDocument::digits((string) ($address['zip_code'] ?? '')),
                'street' => trim((string) ($address['street'] ?? '')),
                'number' => trim((string) ($address['number'] ?? '')),
                'complement' => trim((string) ($address['complement'] ?? '')) ?: null,
                'district' => trim((string) ($address['district'] ?? '')),
                'city' => trim((string) ($address['city'] ?? '')),
                'state' => mb_strtoupper(trim((string) ($address['state'] ?? ''))),
            ],
        ]);
    }

    private function normalizeContacts(): void
    {
        $contacts = $this->input('contacts');

        if (!is_array($contacts)) {
            return;
        }

        $normalized = [];

        foreach ($contacts as $contact) {
            $contact = is_array($contact) ? $contact : [];

            $normalized[] = [
                'id' => isset($contact['id']) && $contact['id'] !== '' ? (int) $contact['id'] : null,
                'name' => trim((string) ($contact['name'] ?? '')),
                'role' => trim((string) ($contact['role'] ?? '')) ?: null,
                'email' => mb_strtolower(trim((string) ($contact['email'] ?? ''))),
                'phone' => BrazilianDocument::digits((string) ($contact['phone'] ?? '')),
                'is_primary' => filter_var($contact['is_primary'] ?? false, FILTER_VALIDATE_BOOLEAN),
            ];
        }

        $this->merge(['contacts' => $normalized]);
    }
}
