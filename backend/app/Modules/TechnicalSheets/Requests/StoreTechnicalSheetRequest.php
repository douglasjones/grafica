<?php

namespace App\Modules\TechnicalSheets\Requests;

use App\Modules\TechnicalSheets\Requests\Concerns\ValidatesVersionPayload;
use Illuminate\Foundation\Http\FormRequest;

/**
 * SPEC GRAF-BASE-04.B §5.3/§5.9 — criação da ficha técnica.
 *
 * A ficha nasce sempre com a versão `1` (INV-01): o payload exige `version`,
 * que pode vir com `stages: []` e `variables: []`. Formato, faixa e
 * normalização ficam aqui; existência/empresa/status das referências, fatores e
 * unicidade continuam no serviço (§5.9, último parágrafo).
 */
class StoreTechnicalSheetRequest extends FormRequest
{
    use ValidatesVersionPayload;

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
            'version' => ['required', 'array'],
        ] + $this->nestedVersionRules();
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
            'version.required' => 'Informe os dados da versão inicial da ficha.',
            'version.array' => 'Os dados da versão inicial são inválidos.',
            'version.base_quantity.required' => 'Informe a quantidade do lote base.',
            'version.base_quantity.gt' => 'A quantidade do lote base deve ser maior que zero.',
            'version.base_unit.required' => 'Informe a unidade de saída.',
            'version.base_unit.in' => 'A unidade de saída informada não é válida.',
            'version.commercial_unit_factor.gt' => 'O fator entre a unidade de saída e a unidade comercial deve ser maior que zero.',
            'version.effective_from.date' => 'A data de vigência é inválida.',
            'version.notes.max' => 'As observações da versão devem ter no máximo 2.000 caracteres.',
            'version.stages.array' => 'As etapas da versão são inválidas.',
            'version.stages.max' => 'Informe no máximo 50 etapas por versão.',
            'version.stages.*.sequence.required' => 'A ordem da etapa é obrigatória.',
            'version.stages.*.sequence.distinct' => 'A ordem da etapa está repetida.',
            'version.stages.*.productive_operation_id.required' => 'Informe a operação da etapa.',
            'version.stages.*.label.max' => 'O rótulo da etapa deve ter no máximo 120 caracteres.',
            'version.stages.*.setup_time_minutes.min' => 'O tempo de preparação não pode ser negativo.',
            'version.stages.*.setup_cost.min' => 'O custo de preparação não pode ser negativo.',
            'version.stages.*.setup_cost_mode.in' => 'Informe uma modalidade de custo de preparação válida: custo da etapa, custo dos recursos ou etapa + recursos.',
            'version.stages.*.run_time_minutes.min' => 'O tempo de execução não pode ser negativo.',
            'version.stages.*.outsourced_supplier_name.max' => 'O fornecedor deve ter no máximo 160 caracteres.',
            'version.stages.*.outsourced_cost.gt' => 'Informe o custo do serviço terceirizado.',
            'version.stages.*.outsourced_cost_basis.in' => 'Informe a base de cobrança do serviço terceirizado.',
            'version.stages.*.resources.max' => 'Informe no máximo 50 recursos por etapa.',
            'version.stages.*.resources.*.productive_resource_id.required' => 'Informe o recurso produtivo.',
            'version.stages.*.resources.*.quantity.gt' => 'A quantidade do recurso deve ser maior que zero.',
            'version.stages.*.resources.*.notes.max' => 'As observações do recurso devem ter no máximo 2.000 caracteres.',
            'version.stages.*.materials.max' => 'Informe no máximo 100 materiais por etapa.',
            'version.stages.*.materials.*.material_id.required' => 'Informe o material.',
            'version.stages.*.materials.*.consumption_mode.required' => 'Informe a base de consumo do material.',
            'version.stages.*.materials.*.consumption_mode.in' => 'Informe a base de consumo do material.',
            'version.stages.*.materials.*.quantity.required' => 'A quantidade consumida deve ser maior que zero.',
            'version.stages.*.materials.*.quantity.gt' => 'A quantidade consumida deve ser maior que zero.',
            'version.stages.*.materials.*.unit.required' => 'Informe a unidade de consumo.',
            'version.stages.*.materials.*.unit.in' => 'A unidade de consumo informada não é válida.',
            'version.stages.*.materials.*.material_unit_factor.gt' => 'Informe a conversão entre a unidade de consumo e a unidade do material.',
            'version.stages.*.materials.*.base_unit_factor.gt' => 'Informe o rendimento entre a unidade de consumo e a unidade de saída.',
            'version.stages.*.materials.*.waste_percent.max' => 'A perda deve estar entre 0 e 100%.',
            'version.stages.*.materials.*.notes.max' => 'As observações do material devem ter no máximo 2.000 caracteres.',
            'version.variables.max' => 'Informe no máximo 50 variáveis por versão.',
            'version.variables.*.name.required' => 'Informe o nome da variável.',
            'version.variables.*.name.distinct' => 'O nome da variável está repetido.',
            'version.variables.*.source.required' => 'Informe a origem da variável.',
            'version.variables.*.source.in' => 'Informe a origem da variável.',
            'version.variables.*.value_type.required' => 'Informe o tipo da variável.',
            'version.variables.*.value_type.in' => 'O tipo da variável não corresponde ao tipo da característica.',
            'version.variables.*.value.required' => 'Informe o valor da variável.',
            'version.variables.*.unit.in' => 'A unidade só se aplica a variáveis numéricas.',
            'version.variables.*.catalog_item_attribute_id.required' => 'Selecione a característica do item.',
        ];
    }

    public function attributes(): array
    {
        return [
            'catalog_item_id' => 'item do catálogo',
            'code' => 'código',
            'name' => 'nome',
            'notes' => 'observações',
            'version.base_quantity' => 'quantidade do lote base',
            'version.base_unit' => 'unidade de saída',
            'version.commercial_unit_factor' => 'fator de unidade comercial',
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

    /**
     * Aplica o prefixo `version.` nas regras compartilhadas da versão.
     *
     * @return array<string, mixed>
     */
    private function nestedVersionRules(): array
    {
        $rules = [];

        foreach ($this->versionRules() as $field => $rule) {
            $rules['version.' . $field] = $rule;
        }

        return $rules;
    }

    /**
     * R13-F4.2-B3-FIX: na criação da ficha o bloco da versão vem dentro de
     * `version`, então a unicidade por etapa é checada nesse caminho.
     */
    protected function stageUniquenessPath(): string
    {
        return 'version.stages';
    }
}
