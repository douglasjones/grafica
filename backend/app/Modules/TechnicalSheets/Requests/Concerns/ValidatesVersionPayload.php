<?php

namespace App\Modules\TechnicalSheets\Requests\Concerns;

use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVariable;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * SPEC GRAF-BASE-04.B §5.9 — regras e normalização do conteúdo da versão.
 *
 * O mesmo bloco é usado por `POST /technical-sheets` (dentro de `version`) e por
 * `PUT /{id}/versions/{versionId}` (na raiz). Existência, empresa, status das
 * referências e fatores continuam no serviço: aqui ficam formato, faixa,
 * normalização de texto e a unicidade **por etapa** de recurso/material
 * (o padrão dos módulos BASE-02/03).
 *
 * R13-F4.2-B3-FIX: a unicidade de recurso e de material é **por etapa** e por
 * isso não usa a regra `distinct` (ver `validateStageItemUniqueness()`).
 */
trait ValidatesVersionPayload
{
    /**
     * Texto do contrato (§5.3/CA-19) para o item repetido na mesma etapa.
     *
     * Ficam aqui — e não em `messages()` — porque a falha é registrada pelo
     * *after hook* de `withValidator()`, que não passa pelo resolvedor de
     * mensagens por regra. As chaves e os textos devolvidos pela API não mudam.
     */
    protected const STAGE_RESOURCE_REPEATED_MESSAGE = 'O recurso está repetido na etapa.';

    protected const STAGE_MATERIAL_LINKED_MESSAGE = 'O material já está vinculado a esta etapa.';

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
            // R13-F1 §2: a modalidade decide se o `setup_cost` é cobrado; ela é
            // opcional no payload (ausente = etapa nova nasce na modalidade
            // legada `stage`; etapa existente preserva a modalidade gravada —
            // política do serviço).
            'stages.*.setup_cost_mode' => [
                'nullable',
                'string',
                'in:' . implode(',', TechnicalSheetStage::SETUP_COST_MODES),
            ],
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
            // A unicidade de recurso e de material é **por etapa** (§5.3/CA-19):
            // aqui fica só o formato, porque a regra `distinct` declarada neste
            // caminho compara todas as etapas de uma vez. A unicidade escopada
            // vive em `validateStageItemUniqueness()` (R13-F4.2-B3-FIX).
            'stages.*.resources.*.productive_resource_id' => [
                'required',
                'integer',
                'min:1',
            ],
            'stages.*.resources.*.quantity' => ['nullable', 'numeric', 'gt:0', 'max:999999.9999'],
            'stages.*.resources.*.is_primary' => ['nullable', 'boolean'],
            'stages.*.resources.*.notes' => ['nullable', 'string', 'max:2000'],
            'stages.*.materials' => ['nullable', 'array', 'max:100'],
            'stages.*.materials.*.id' => ['nullable', 'integer', 'min:1'],
            'stages.*.materials.*.material_id' => ['required', 'integer', 'min:1'],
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

    /**
     * SPEC GRAF-BASE-04.R13-F4.2-B3-FIX — unicidade de recurso e de material
     * **dentro da etapa** (§5.3/CA-19).
     *
     * A regra `distinct` do Laravel não permite esse escopo: ela resolve o
     * atributo primário (`stages.*.resources.*.productive_resource_id`) e extrai
     * os valores a partir da raiz explícita do caminho (`stages`), ou seja, todas
     * as etapas formam um único conjunto e o mesmo recurso (ou material) em
     * etapas diferentes era recusado. A verificação é feita etapa por etapa em
     * `validateStageItemUniqueness()`, mantendo a chave do erro
     * (`stages.<n>.<coleção>.<m>.<campo>`) e a mensagem do contrato.
     *
     * @param  Validator  $validator  Validador já montado pelo `FormRequest`.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $this->validateStageItemUniqueness($validator, $this->stageUniquenessPath());
        });
    }

    /**
     * Caminho do array de etapas no payload validado.
     *
     * A atualização do rascunho (§5.9) recebe o bloco da versão na raiz; a
     * criação da ficha (§5.3) recebe o mesmo bloco dentro de `version`.
     */
    protected function stageUniquenessPath(): string
    {
        return 'stages';
    }

    /**
     * Recusa o mesmo recurso ou o mesmo material **duas vezes na mesma etapa**.
     *
     * Repetir o item em etapas diferentes é legítimo (o mesmo recurso pode
     * preparar e executar mais de uma etapa, e o mesmo material pode ser
     * consumido em etapas distintas).
     */
    protected function validateStageItemUniqueness(Validator $validator, string $stagesPath): void
    {
        $stages = Arr::get($validator->getData(), $stagesPath);

        if (! is_array($stages)) {
            return;
        }

        $collections = [
            'resources' => [
                'field' => 'productive_resource_id',
                'message' => self::STAGE_RESOURCE_REPEATED_MESSAGE,
            ],
            'materials' => [
                'field' => 'material_id',
                'message' => self::STAGE_MATERIAL_LINKED_MESSAGE,
            ],
        ];

        foreach ($stages as $stageIndex => $stage) {
            if (! is_array($stage)) {
                continue;
            }

            foreach ($collections as $collection => $rule) {
                $items = $stage[$collection] ?? null;

                if (! is_array($items)) {
                    continue;
                }

                $seen = [];

                foreach ($items as $itemIndex => $item) {
                    $value = is_array($item) ? ($item[$rule['field']] ?? null) : null;

                    if (! is_scalar($value)) {
                        continue;
                    }

                    // A primeira ocorrência é válida; as seguintes recebem o erro,
                    // como faz a regra `distinct`.
                    $signature = (string) $value;

                    if (array_key_exists($signature, $seen)) {
                        $validator->errors()->add(
                            "{$stagesPath}.{$stageIndex}.{$collection}.{$itemIndex}.{$rule['field']}",
                            $rule['message']
                        );

                        continue;
                    }

                    $seen[$signature] = true;
                }
            }
        }
    }
}
