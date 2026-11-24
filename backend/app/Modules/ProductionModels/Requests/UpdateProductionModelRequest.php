<?php

namespace App\Modules\ProductionModels\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5/§5.6 — `PUT /api/v1/production-models/{id}`.
 *
 * Edita **só o cabeçalho** do modelo (`code`, `name`, `productive_process_id`,
 * `application_scope`). Conteúdo é da revisão e tem rota própria
 * (`PUT …/revisions/{revisionId}`); por isso `revision` aqui é `prohibited` em
 * vez de ignorado — mandar conteúdo nesta rota é erro do cliente, não um
 * `PUT` que silenciosamente não grava.
 */
class UpdateProductionModelRequest extends FormRequest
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
        $companyId = (int) $this->attributes->get('company_id');
        $modelId = (int) $this->route('id');

        return [
            'code' => [
                'required',
                'string',
                'max:40',
                Rule::unique('production_models', 'code')
                    ->where('company_id', $companyId)
                    ->ignore($modelId),
            ],
            'name' => ['required', 'string', 'min:2', 'max:160'],
            'productive_process_id' => ['required', 'integer', 'min:1'],
            'application_scope' => ['required', 'string', 'max:255'],
            'revision' => ['prohibited'],
            'stages' => ['prohibited'],
            'variables' => ['prohibited'],
            'company_id' => ['prohibited'],
            'status' => ['prohibited'],
            'published_revision_id' => ['prohibited'],
            'source_technical_sheet_id' => ['prohibited'],
            'source_technical_sheet_version_id' => ['prohibited'],
            'content_hash' => ['prohibited'],
            'created_by' => ['prohibited'],
            'updated_by' => ['prohibited'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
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
