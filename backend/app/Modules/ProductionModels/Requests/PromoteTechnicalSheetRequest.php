<?php

namespace App\Modules\ProductionModels\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.4/§5.6 — `POST /api/v1/production-models/from-technical-sheet`.
 *
 * O payload é o **cabeçalho** do modelo novo mais a versão de origem; o conteúdo
 * não vem do cliente, é copiado da versão ativa dentro da transação. `code` é
 * único por empresa (mesma regra do `POST`), e `source_*` é `prohibited`: a
 * procedência é gravada pela promoção, nunca ditada pelo payload.
 *
 * As quatro pré-condições de §5.4 (versão existe/da empresa/ficha viva,
 * `status = active`, `code` livre, processo ativo e da empresa) são verificadas
 * no serviço, dentro do `lockForUpdate` — aqui só se confere formato.
 */
class PromoteTechnicalSheetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'technical_sheet_version_id' => ['required', 'integer', 'min:1'],
            'code' => [
                'required',
                'string',
                'max:40',
                Rule::unique('production_models', 'code')
                    ->where('company_id', (int) $this->attributes->get('company_id')),
            ],
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'productive_process_id' => ['required', 'integer', 'min:1'],
            'application_scope' => ['required', 'string', 'max:255'],
            'company_id' => ['prohibited'],
            'status' => ['prohibited'],
            'revision' => ['prohibited'],
            'source_technical_sheet_id' => ['prohibited'],
            'source_technical_sheet_version_id' => ['prohibited'],
            'published_revision_id' => ['prohibited'],
            'content_hash' => ['prohibited'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'technical_sheet_version_id.required' => 'Informe a versão da ficha técnica de origem.',
            'technical_sheet_version_id.integer' => 'A versão informada é inválida.',
            'technical_sheet_version_id.min' => 'A versão informada é inválida.',
            'code.required' => 'Informe o código do modelo.',
            'code.max' => 'O código do modelo deve ter no máximo 40 caracteres.',
            'code.unique' => 'Já existe um modelo com este código nesta empresa.',
            'name.required' => 'Informe o nome do modelo.',
            'name.min' => 'O nome do modelo deve ter pelo menos 2 caracteres.',
            'name.max' => 'O nome do modelo deve ter no máximo 160 caracteres.',
            'productive_process_id.required' => 'Informe o processo produtivo do modelo.',
            'productive_process_id.integer' => 'O processo produtivo informado não pertence à empresa.',
            'application_scope.required' => 'Informe a aplicabilidade do modelo.',
            'application_scope.max' => 'A aplicabilidade deve ter no máximo 255 caracteres.',
        ];
    }
}
