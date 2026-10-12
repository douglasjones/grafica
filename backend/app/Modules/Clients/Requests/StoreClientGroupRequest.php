<?php

namespace App\Modules\Clients\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreClientGroupRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'cnpj' => ['nullable', 'string'],
            'segment_id' => ['nullable', 'integer', 'exists:client_segments,id'],
            'status' => ['required', 'in:ativo,prospeccao,negociacao,em_implantacao,suspenso,cancelado'],
            'notes' => ['nullable', 'string'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'cnpj' => filled($this->input('cnpj')) ? preg_replace('/\D/', '', (string) $this->input('cnpj')) : null,
        ]);
    }
}
