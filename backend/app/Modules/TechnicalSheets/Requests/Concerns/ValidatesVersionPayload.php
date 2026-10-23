<?php

namespace App\Modules\TechnicalSheets\Requests\Concerns;

use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVariable;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Validation\Rule;

/**
 * SPEC GRAF-BASE-04.B §5.9 — regras e normalização do conteúdo da versão.
 *
 * O mesmo bloco é usado por `POST /technical-sheets` (dentro de `version`) e por
 * `PUT /{id}/versions/{versionId}` (na raiz). Existência, empresa, status das
 * referências, unicidade e fatores continuam no serviço: aqui ficam somente
 * formato, faixa e normalização de texto (o padrão dos módulos BASE-02/03).
 */
trait ValidatesVersionPayload
{
    /**
     * @return array<string, mixed>
     */
    protected function versionRules(): array
    {
        return [
            'base_quantity' => ['required', 'numeric', 'gt:0', 'max:99999999.9999'],
            'base_unit' => ['required', 'string', Rule::in(UnitVocabulary::codes())],
            'commercial_unit_factor' => ['nullable', 'numeric', 'gt:0', 'max:9999999999.999999'],
            'effective_from' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'stages' => ['nullable', 'array', 'max:50'],
            'stages.*.id' => ['nullable', 'integer', 'min:1'],
            'stages.*.sequence' => ['required', 'integer', 'min:1', 'max:999', 'distinct'],
            'stages.*.productive_operation_id' => ['required', 'integer', 'min:1'],
            'stages.*.label' => ['nullable', 'string', 'max:120'],
            'stages.*.setup_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:999999.99'],
            'stages.*.setup_cost' => ['nullable', 'numeric', 'min:0', 'max:99999999999.9999'],
            'stages.*.run_time_minutes' => ['nullable', 'numeric', 'min:0', 'max:999999.9999'],
            'stages.*.is_parallelizable' => ['nullable', 'boolean'],
            'stages.*.is_outsourced' => ['nullable', 'boolean'],
            'stages.*.outsourced_cost' => ['nullable', 'numeric', 'gt:0', 'max:99999999999.9999'],
            'stages.*.outsourced_cost_basis' => [
                'nullable',
                'string',
                'in:' . implode(',', TechnicalSheetStage::OUTSOURCED_BASES),
            ],
            'stages.*.outsourced_supplier_name' => ['nullable', 'string', 'max:160'],
            'stages.*.notes' => ['nullable', 'string', 'max:2000'],
            'stages.*.resources' => ['nullable', 'array', 'max:50'],
            'stages.*.resources.*.id' => ['nullable', 'integer', 'min:1'],
            'stages.*.resources.*.productive_resource_id' => [
                'required',
                'integer',
                'min:1',
                'distinct',
            ],
            'stages.*.resources.*.quantity' => ['nullable', 'numeric', 'gt:0', 'max:999999.9999'],
            'stages.*.resources.*.is_primary' => ['nullable', 'boolean'],
            'stages.*.resources.*.notes' => ['nullable', 'string', 'max:2000'],
            'stages.*.materials' => ['nullable', 'array', 'max:100'],
            'stages.*.materials.*.id' => ['nullable', 'integer', 'min:1'],
            'stages.*.materials.*.material_id' => ['required', 'integer', 'min:1', 'distinct'],
            'stages.*.materials.*.consumption_mode' => [
                'required',
                'string',
                'in:' . implode(',', TechnicalSheetStageMaterial::CONSUMPTION_MODES),
            ],
            'stages.*.materials.*.quantity' => ['required', 'numeric', 'gt:0', 'max:99999999.9999'],
            'stages.*.materials.*.unit' => ['required', 'string', Rule::in(UnitVocabulary::codes())],
            'stages.*.materials.*.material_unit_factor' => [
                'nullable',
                'numeric',
                'gt:0',
                'max:9999999999.999999',
            ],
            'stages.*.materials.*.base_unit_factor' => [
                'nullable',
                'numeric',
                'gt:0',
                'max:9999999999.999999',
            ],
            'stages.*.materials.*.waste_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'stages.*.materials.*.notes' => ['nullable', 'string', 'max:2000'],
            'variables' => ['nullable', 'array', 'max:50'],
            'variables.*.id' => ['nullable', 'integer', 'min:1'],
            'variables.*.name' => ['required', 'string', 'min:2', 'max:80', 'distinct'],
            'variables.*.source' => [
                'required',
                'string',
                'in:' . implode(',', TechnicalSheetVariable::SOURCES),
            ],
            'variables.*.catalog_item_attribute_id' => ['nullable', 'integer', 'min:1'],
            'variables.*.value_type' => [
                'required',
                'string',
                'in:' . implode(',', TechnicalSheetVariable::VALUE_TYPES),
            ],
            'variables.*.value' => ['required', 'string', 'max:255'],
            'variables.*.unit' => ['nullable', 'string', Rule::in(UnitVocabulary::codes())],
            'variables.*.position' => ['nullable', 'integer', 'min:0', 'max:65535'],
            'variables.*.notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
