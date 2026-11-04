<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

/**
 * SPEC GRAF-COM-B1-F1 §2.1 / CB1-02 — vínculo de recurso na composição de custo.
 *
 * Só o que a conta do recurso precisa (§2.2-C2/C3): qual recurso, quantas
 * unidades dele (multiplicidade) e se é o principal. Custo/hora e custo fixo de
 * preparação **não** vêm aqui: são resolvidos por `CostInsumoMap` (CB1-05),
 * porque pertencem ao insumo, não à composição.
 */
final readonly class CompositionResourceLink
{
    /**
     * @param  string  $multiplicity  quantidade de unidades do recurso na etapa
     */
    public function __construct(
        public ?int $sourceLinkId,
        public ?int $productiveResourceId,
        public string $multiplicity,
        public bool $isPrimary,
        public ?string $originRuleCode = null,
    ) {
    }

    /**
     * Forma canônica (§2.4).
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'source_link_id' => $this->sourceLinkId,
            'productive_resource_id' => $this->productiveResourceId,
            'multiplicity' => $this->multiplicity,
            'is_primary' => $this->isPrimary,
            'origin_rule_code' => $this->originRuleCode,
        ];
    }
}
