<?php

namespace App\Modules\Clients\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreClientAddressRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['required', 'in:sede,filial,correspondencia,outro'],
            'zip_code' => ['required', 'string', 'size:8'],
            'street' => ['required', 'string', 'max:255'],
            'number' => ['required', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:255'],
            'district' => ['required', 'string', 'max:150'],
            'city' => ['required', 'string', 'max:150'],
            'state' => ['required', 'string', 'size:2'],
            'is_main' => ['sometimes', 'boolean'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'zip_code' => preg_replace('/\D/', '', (string) $this->input('zip_code', '')) ?? '',
            'state' => strtoupper((string) $this->input('state', '')),
        ]);
    }
}
