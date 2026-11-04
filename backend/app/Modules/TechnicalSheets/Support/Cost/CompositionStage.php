<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;

/**
 * SPEC GRAF-COM-B1-F1 §2.1 / CB1-03 — etapa da composição de custo.
 *
 * Espelha **apenas** os campos que o motor consome (C2/C3/C5 e a modalidade de
 * preparação do R13-F1 §3). Nada de dado de apresentação, de auditoria ou de
 * tenancy: a composição é aritmética, não é registro.
 *
 * A modalidade é guardada **como veio** (§2.5): um valor fora do vocabulário não
 * é corrigido aqui em silêncio — `calculateFromComposition()` recusa com
 * `composition.setup_cost_mode_invalid` antes de calcular. Os helpers abaixo
 * usam o mesmo normalizador do modelo só para responder às perguntas de
 * cobrança já respondidas hoje pela etapa persistida.
 */
final readonly class CompositionStage
{
    /** @var list<CompositionMaterialLink> */
    public array $materials;

    /** @var list<CompositionResourceLink> */
    public array $resources;

    /**
     * @param  int  $sequence  ordem declarada na versão (1..n)
     * @param  string|null  $runTimeMinutes  tempo de execução por unidade
     * @param  string|null  $setupTimeMinutes  tempo de preparação por lote
     * @param  string|null  $setupCost  custo fixo de preparação declarado por lote (pode ser `null`: não declarado)
     * @param  array<int, CompositionMaterialLink>  $materials
     * @param  array<int, CompositionResourceLink>  $resources
     */
    public function __construct(
        public ?int $sourceStageId,
        public int $sequence,
        public ?string $label,
        public ?int $productiveOperationId,
        public ?string $runTimeMinutes,
        public ?string $setupTimeMinutes,
        public ?string $setupCost,
        public string $setupCostMode,
        public bool $isOutsourced,
        public ?string $outsourcedCost,
        public ?string $outsourcedCostBasis,
        array $materials = [],
        array $resources = [],
        public ?string $originRuleCode = null,
    ) {
        $this->materials = array_values($materials);
        $this->resources = array_values($resources);
    }

    /**
     * Modalidade efetiva, com o mesmo normalizador da etapa persistida.
     */
    public function resolvedSetupCostMode(): string
    {
        return TechnicalSheetStage::normalizeSetupCostMode($this->setupCostMode);
    }

    /**
     * A etapa entra no cálculo com o `setup_cost` declarado?
     */
    public function chargesDeclaredSetupCost(): bool
    {
        return in_array($this->resolvedSetupCostMode(), TechnicalSheetStage::SETUP_COST_MODES_REQUIRING_DECLARED_COST, true);
    }

    /**
     * A etapa entra no cálculo com o custo fixo dos recursos vinculados?
     */
    public function chargesResourceSetupCost(): bool
    {
        return $this->resolvedSetupCostMode() !== TechnicalSheetStage::SETUP_COST_MODE_STAGE;
    }

    /**
     * Existe recurso marcado como principal nesta etapa?
     */
    public function hasPrimaryResource(): bool
    {
        foreach ($this->resources as $resource) {
            if ($resource->isPrimary) {
                return true;
            }
        }

        return false;
    }

    /**
     * Forma canônica (§2.4).
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'source_stage_id' => $this->sourceStageId,
            'sequence' => $this->sequence,
            'label' => $this->label,
            'productive_operation_id' => $this->productiveOperationId,
            'run_time_minutes' => $this->runTimeMinutes,
            'setup_time_minutes' => $this->setupTimeMinutes,
            'setup_cost' => $this->setupCost,
            'setup_cost_mode' => $this->setupCostMode,
            'is_outsourced' => $this->isOutsourced,
            'outsourced_cost' => $this->outsourcedCost,
            'outsourced_cost_basis' => $this->outsourcedCostBasis,
            'materials' => array_map(
                static fn (CompositionMaterialLink $link): array => $link->toArray(),
                $this->materials
            ),
            'resources' => array_map(
                static fn (CompositionResourceLink $link): array => $link->toArray(),
                $this->resources
            ),
            'origin_rule_code' => $this->originRuleCode,
        ];
    }
}
