<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

/**
 * SPEC GRAF-COM-B1-F1 §2.1 / CB1-01 — vínculo de material na composição de custo.
 *
 * DTO **imutável** e sem dependência de Eloquent: carrega exatamente o que a
 * conta do material precisa (§2.2-C1/C6), nada mais. Todos os números são
 * strings decimais (jamais `float`, por C7); `null` continua significando
 * **não declarado**, nunca zero (R-04).
 *
 * `sourceLinkId` é a origem de rastreabilidade (`technical_sheet_stage_materials.id`)
 * quando a composição vem da projeção de uma versão; numa composição enviada por
 * L2 ele é opcional, porque o vínculo ainda não existe.
 */
final readonly class CompositionMaterialLink
{
    /**
     * @param  string  $declaredQuantity  consumo declarado por unidade/lote (`q`)
     * @param  string  $unit  unidade de consumo declarada (`u`)
     * @param  string|null  $materialUnitFactor  `f_m`: consumo → unidade do material
     * @param  string|null  $baseUnitFactor  `f_b`: rendimento declarado entre `u` e a saída (não entra na conta, C6)
     * @param  string  $wastePercent  perda declarada em percentual (`w`)
     * @param  string  $consumptionMode  `per_unit` | `per_batch` (§3.11)
     */
    public function __construct(
        public ?int $sourceLinkId,
        public ?int $materialId,
        public string $declaredQuantity,
        public string $unit,
        public ?string $materialUnitFactor,
        public ?string $baseUnitFactor,
        public string $wastePercent,
        public string $consumptionMode,
        public ?string $originRuleCode = null,
    ) {
    }

    /**
     * Forma canônica (§2.4): chaves estáveis, números já normalizados.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'source_link_id' => $this->sourceLinkId,
            'material_id' => $this->materialId,
            'declared_quantity' => $this->declaredQuantity,
            'unit' => $this->unit,
            'material_unit_factor' => $this->materialUnitFactor,
            'base_unit_factor' => $this->baseUnitFactor,
            'waste_percent' => $this->wastePercent,
            'consumption_mode' => $this->consumptionMode,
            'origin_rule_code' => $this->originRuleCode,
        ];
    }
}
