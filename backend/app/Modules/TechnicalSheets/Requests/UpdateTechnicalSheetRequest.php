<?php

namespace App\Modules\TechnicalSheets\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.B §5.3.1/§5.9 — atualização dos dados da ficha.
 *
 * O corpo carrega apenas a identidade/variante: o conteúdo da versão só muda por
 * `PUT /{id}/versions/{versionId}` e o status é sempre uma ação da versão.
 * As travas de `code`/`catalog_item_id` após a ativação ficam no serviço, que
 * responde `422` com a mensagem exata do contrato.
 */
class UpdateTechnicalSheetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'catalog_item_id' => ['required', 'integer', 'min:1'],
            'code' => ['required', 'string', 'max:40', 'regex:/^[A-Z0-9][A-Z0-9._-]{1,39}$/'],
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'catalog_item_id.required' => 'Informe o item do catálogo.',
            'catalog_item_id.integer' => 'O item informado não pertence à empresa.',
            'code.required' => 'Informe o código da ficha.',
            'code.regex' => 'Use apenas letras, números, ponto, hífen e sublinhado.',
            'code.max' => 'O código da ficha deve ter no máximo 40 caracteres.',
            'name.required' => 'Informe o nome da ficha.',
            'name.min' => 'O nome da ficha deve ter pelo menos 2 caracteres.',
            'name.max' => 'O nome da ficha deve ter no máximo 160 caracteres.',
            'notes.max' => 'As observações devem ter no máximo 2.000 caracteres.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $input = [];

        if (is_string($this->input('code'))) {
            $input['code'] = mb_strtoupper(trim((string) $this->input('code')));
        }

        if (is_string($this->input('name'))) {
            $input['name'] = trim((string) $this->input('name'));
        }

        if (is_string($this->input('notes'))) {
            $notes = trim((string) $this->input('notes'));
            $input['notes'] = $notes === '' ? null : $notes;
        }

        $this->merge($input);
    }
}
