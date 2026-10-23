<?php

namespace App\Modules\TechnicalSheets\Requests;

use App\Modules\TechnicalSheets\Requests\Concerns\ValidatesVersionPayload;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.B §5.6/§5.9 — sincronização de documento inteiro do rascunho.
 *
 * O corpo é o mesmo bloco `version` de §5.3, sem o envelope da ficha. A
 * identidade dos filhos (R-11), a versão editável e a unicidade de `sequence`
 * ficam no serviço; aqui ficam formato, faixa e normalização.
 */
class UpdateTechnicalSheetVersionRequest extends FormRequest
{
    use ValidatesVersionPayload;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return $this->versionRules();
    }

    public function messages(): array
    {
        return [
            'base_quantity.required' => 'Informe a quantidade do lote base.',
            'base_quantity.gt' => 'A quantidade do lote base deve ser maior que zero.',
            'base_unit.required' => 'Informe a unidade de saída.',
            'base_unit.in' => 'A unidade de saída informada não é válida.',
            'commercial_unit_factor.gt' => 'O fator entre a unidade de saída e a unidade comercial deve ser maior que zero.',
            'effective_from.date' => 'A data de vigência é inválida.',
            'notes.max' => 'As observações da versão devem ter no máximo 2.000 caracteres.',
            'stages.max' => 'Informe no máximo 50 etapas por versão.',
            'stages.*.sequence.required' => 'A ordem da etapa é obrigatória.',
            'stages.*.sequence.distinct' => 'A ordem da etapa está repetida.',
            'stages.*.productive_operation_id.required' => 'Informe a operação da etapa.',
            'stages.*.label.max' => 'O rótulo da etapa deve ter no máximo 120 caracteres.',
            'stages.*.setup_time_minutes.min' => 'O tempo de preparação não pode ser negativo.',
            'stages.*.setup_cost.min' => 'O custo de preparação não pode ser negativo.',
            'stages.*.run_time_minutes.min' => 'O tempo de execução não pode ser negativo.',
            'stages.*.outsourced_supplier_name.max' => 'O fornecedor deve ter no máximo 160 caracteres.',
            'stages.*.outsourced_cost.gt' => 'Informe o custo do serviço terceirizado.',
            'stages.*.outsourced_cost_basis.in' => 'Informe a base de cobrança do serviço terceirizado.',
            'stages.*.notes.max' => 'As observações da etapa devem ter no máximo 2.000 caracteres.',
            'stages.*.resources.max' => 'Informe no máximo 50 recursos por etapa.',
            'stages.*.resources.*.productive_resource_id.required' => 'Informe o recurso produtivo.',
            'stages.*.resources.*.productive_resource_id.distinct' => 'O recurso está repetido na etapa.',
            'stages.*.resources.*.quantity.gt' => 'A quantidade do recurso deve ser maior que zero.',
            'stages.*.materials.max' => 'Informe no máximo 100 materiais por etapa.',
            'stages.*.materials.*.material_id.required' => 'Informe o material.',
            'stages.*.materials.*.material_id.distinct' => 'O material já está vinculado a esta etapa.',
            'stages.*.materials.*.consumption_mode.required' => 'Informe a base de consumo do material.',
            'stages.*.materials.*.consumption_mode.in' => 'Informe a base de consumo do material.',
            'stages.*.materials.*.quantity.required' => 'A quantidade consumida deve ser maior que zero.',
            'stages.*.materials.*.quantity.gt' => 'A quantidade consumida deve ser maior que zero.',
            'stages.*.materials.*.unit.required' => 'Informe a unidade de consumo.',
            'stages.*.materials.*.unit.in' => 'A unidade de consumo informada não é válida.',
            'stages.*.materials.*.material_unit_factor.gt' => 'Informe a conversão entre a unidade de consumo e a unidade do material.',
            'stages.*.materials.*.base_unit_factor.gt' => 'Informe o rendimento entre a unidade de consumo e a unidade de saída.',
            'stages.*.materials.*.waste_percent.max' => 'A perda deve estar entre 0 e 100%.',
            'variables.max' => 'Informe no máximo 50 variáveis por versão.',
            'variables.*.name.required' => 'Informe o nome da variável.',
            'variables.*.name.distinct' => 'O nome da variável está repetido.',
            'variables.*.source.in' => 'Informe a origem da variável.',
            'variables.*.value_type.in' => 'O tipo da variável não corresponde ao tipo da característica.',
            'variables.*.value.required' => 'Informe o valor da variável.',
            'variables.*.unit.in' => 'A unidade só se aplica a variáveis numéricas.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('notes'))) {
            $notes = trim((string) $this->input('notes'));
            $this->merge(['notes' => $notes === '' ? null : $notes]);
        }
    }
}
