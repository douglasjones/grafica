<?php

namespace App\Modules\Clients\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreClientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'registration_type' => ['nullable', 'in:simple,group'],
            'cnpj' => ['nullable', 'string', 'size:14'],
            'razao_social' => ['nullable', 'string', 'max:255'],
            'nome_fantasia' => ['nullable', 'string', 'max:255'],
            'segment_id' => ['nullable', 'integer', 'exists:client_segments,id'],
            'status' => ['nullable', 'in:prospeccao,em_negociacao,fechado,em_implantacao,implantado,sem_interesse,cancelado'],
            'zip_code' => ['nullable', 'string', 'max:10'],
            'street' => ['nullable', 'string', 'max:255'],
            'number' => ['nullable', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:255'],
            'district' => ['nullable', 'string', 'max:150'],
            'city' => ['nullable', 'string', 'max:150'],
            'state' => ['nullable', 'string', 'size:2'],
            'notes' => ['nullable', 'string'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('cnpj')) {
            $this->merge([
                'cnpj' => preg_replace('/\D/', '', (string) $this->input('cnpj', '')) ?? null,
            ]);
        }

        $this->merge([
            'registration_type' => $this->input('registration_type', 'simple'),
        ]);
    }
}
