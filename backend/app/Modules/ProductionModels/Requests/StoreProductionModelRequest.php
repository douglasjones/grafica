<?php

namespace App\Modules\ProductionModels\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5/§5.6 — `POST /api/v1/production-models`.
 *
 * O modelo nasce **com** conteúdo: `revision` é `required|array`. Modelo vazio
 * obrigaria a F2 a recusá-lo (`model.no_revisions`) e deixaria a F1 criando
 * registro inútil. As regras de conteúdo são as mesmas do `PUT` — reaproveitadas
 * por `UpdateProductionModelRevisionRequest::contentRules('revision')`, com o
 * prefixo `revision.`; nenhuma regra é duplicada.
 *
 * `company_id` **nunca** vem do payload (vem do `company.context`), `status` é
 * derivado (§1.9) e a procedência `source_*` só a promoção grava (§5.4).
 * A pertença de `productive_process_id` é conferida no serviço, com
 * `where company_id` — `exists` aceitaria processo de outra empresa (§5.6).
 */
class StoreProductionModelRequest extends FormRequest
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
            'revision' => ['required', 'array'],
            'company_id' => ['prohibited'],
            'status' => ['prohibited'],
            'published_revision_id' => ['prohibited'],
            'source_technical_sheet_id' => ['prohibited'],
            'source_technical_sheet_version_id' => ['prohibited'],
            'content_hash' => ['prohibited'],
            'created_by' => ['prohibited'],
            'updated_by' => ['prohibited'],
        ] + UpdateProductionModelRevisionRequest::contentRules('revision');
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            UpdateProductionModelRevisionRequest::validateContent(
                $validator,
                (array) $validator->getData(),
                'revision'
            );
        });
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
            'revision.required' => 'Informe o conteúdo da revisão inicial do modelo.',
            'revision.array' => 'O conteúdo da revisão inicial é inválido.',
            'revision.base_quantity.required' => 'Informe a quantidade do lote base.',
            'revision.base_quantity.gt' => 'A quantidade do lote base deve ser maior que zero.',
            'revision.base_unit.required' => 'Informe a unidade de saída.',
            'revision.base_unit.in' => 'A unidade de saída informada não é válida.',
            'revision.stages.required' => 'Informe as etapas da revisão.',
            'revision.stages.present' => 'Informe as etapas da revisão.',
            'revision.stages.array' => 'As etapas da revisão são inválidas.',
            'revision.stages.max' => 'Informe no máximo 50 etapas por revisão.',
            'revision.variables.required' => 'Informe as variáveis da revisão.',
            'revision.variables.present' => 'Informe as variáveis da revisão.',
            'revision.variables.array' => 'As variáveis da revisão são inválidas.',
            'revision.variables.max' => 'Informe no máximo 50 variáveis por revisão.',
        ];
    }
}
