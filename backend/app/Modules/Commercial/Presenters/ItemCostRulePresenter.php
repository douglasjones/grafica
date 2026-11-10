<?php

namespace App\Modules\Commercial\Presenters;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\ItemCostEffectRule;
use App\Modules\Commercial\Models\ItemCostEffectRuleOption;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;

/**
 * SPEC GRAF-COM-B1-ARQ-02 R6.1 §5.6.2 — contrato de resposta do cadastro de
 * regra de custo (`CB1-E10`).
 *
 * Campos explícitos, nunca `Model::toArray()` (§5.1). Ficam **fora** da
 * resposta, por decisão de `D-9`: `company_id` (a empresa é contexto, §8.4),
 * `created_by`/`updated_by` (autoria é auditoria — `TracksUserAudit`) e o hash
 * de snapshot (é da configuração, §6). `technical_sheet_version_id` não vaza
 * como campo solto: sai dentro de `technical_sheet`, como em §5.3.
 *
 * `is_active` sai **somente leitura**: quem liga/desliga é `CB1-E11` (`D-8`) e
 * a tela precisa do estado para exibir.
 *
 * Nenhum valor é recalculado: os decimais saem como **string** na escala da
 * coluna (`decimal(…,4)`/`(…,6)`, `D-B1-08`) e `options` é o espelho de leitura
 * do pivot `item_cost_effect_rule_options` (`D-4`).
 */
class ItemCostRulePresenter
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(ItemCostEffectRule $rule): array
    {
        $rule->loadMissing(['catalogItem', 'technicalSheetVersion.sheet', 'options.catalogAttributeOption']);

        return [
            'id' => $rule->id,
            'catalog_item' => $this->catalogItem($rule->catalogItem),
            'technical_sheet' => $this->technicalSheet($rule->technicalSheetVersion),
            'code' => $rule->code,
            'name' => $rule->name,
            'notes' => $rule->notes,
            'condition_type' => $rule->condition_type,
            'catalog_item_attribute_id' => $rule->catalog_item_attribute_id,
            'compare_option_id' => $rule->compare_option_id,
            'compare_number_min' => $rule->compare_number_min,
            'compare_number_max' => $rule->compare_number_max,
            'compare_boolean' => $rule->compare_boolean === null ? null : (bool) $rule->compare_boolean,
            'measure_field' => $rule->measure_field,
            'options' => $this->options($rule),
            'effect_type' => $rule->effect_type,
            'target_stage_id' => $rule->target_stage_id,
            'target_material_link_id' => $rule->target_material_link_id,
            'stage_key' => $rule->stage_key,
            'value_material_id' => $rule->value_material_id,
            'value_resource_id' => $rule->value_resource_id,
            'consumption_source' => $rule->consumption_source,
            'value_quantity' => $rule->value_quantity,
            'value_unit' => $rule->value_unit,
            'factor_material_unit' => $rule->factor_material_unit,
            'factor_base_unit' => $rule->factor_base_unit,
            'value_minutes' => $rule->value_minutes,
            'quantity' => $rule->quantity,
            'is_primary' => $rule->is_primary === null ? null : (bool) $rule->is_primary,
            'effect_payload' => $rule->effect_payload,
            'precedence' => (int) $rule->precedence,
            'is_active' => (bool) $rule->is_active,
            'created_at' => $rule->created_at?->toIso8601String(),
            'updated_at' => $rule->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Resumo do item — mesmo formato de §5.3 (configuração de item).
     *
     * @return array<string, mixed>|null
     */
    private function catalogItem(?CatalogItem $item): ?array
    {
        if ($item === null) {
            return null;
        }

        return [
            'id' => $item->id,
            'code' => $item->code,
            'name' => $item->name,
            'unit' => $item->unit,
            'unit_label' => CatalogItem::unitLabel($item->unit),
            'status' => $item->status,
        ];
    }

    /**
     * Resumo da versão **da regra** (`D-1`): a regra é por versão, não pela
     * versão ativa do momento. Os sete campos de §5.6.2, sem
     * `base_quantity`/`base_unit` — a regra não usa o lote base.
     *
     * @return array<string, mixed>|null
     */
    private function technicalSheet(?TechnicalSheetVersion $version): ?array
    {
        if ($version === null) {
            return null;
        }

        return [
            'id' => $version->technical_sheet_id,
            'code' => $version->sheet?->code,
            'name' => $version->sheet?->name,
            'version_id' => $version->id,
            'version' => (int) $version->version,
            'version_label' => 'v' . $version->version,
            'version_status' => $version->status,
        ];
    }

    /**
     * Espelho de leitura de `option_ids` (`D-4`): `[{ id, label }]`, `[]` quando
     * a condição não usa conjunto. `label` é o **valor** da opção no catálogo —
     * a mesma string que a tela mostra ao montar a regra.
     *
     * @return array<int, array<string, mixed>>
     */
    private function options(ItemCostEffectRule $rule): array
    {
        return $rule->options
            ->map(static fn (ItemCostEffectRuleOption $option): array => [
                'id' => (int) $option->catalog_attribute_option_id,
                'label' => $option->catalogAttributeOption?->value,
            ])
            ->values()
            ->all();
    }
}
