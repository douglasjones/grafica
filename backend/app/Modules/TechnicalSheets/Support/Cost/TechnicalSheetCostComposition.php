<?php

namespace App\Modules\TechnicalSheets\Support\Cost;

/**
 * SPEC GRAF-COM-B1-F1 §2.1 / CB1-04 — composição de custo (entrada única do motor).
 *
 * É a **única** porta de entrada da aritmética de custo a partir do F1: tanto a
 * versão persistida (projetada por `TechnicalSheetCostCompositionProjector`)
 * quanto uma composição montada a montante por L2 desembocam nesta estrutura
 * (§3.1 / D-B1-02). Nenhum campo de tenancy, de auditoria ou de UI: o isolamento
 * multiempresa é responsabilidade de quem resolve a ficha e os insumos (§7).
 */
final readonly class TechnicalSheetCostComposition
{
    /** @var list<CompositionStage> */
    public array $stages;

    /**
     * @param  string  $baseQuantity  `BQ` — lote base declarado na versão
     * @param  string  $baseUnit  unidade de saída (`u_out`)
     * @param  string|null  $commercialUnitFactor  `f_c`: saída → unidade comercial (opcional)
     * @param  string|null  $versionStatus  situação da versão de origem, só para o envelope
     *         (`status`/`status_label`), nunca para decidir a conta: o portão de
     *         versão ativa (D-5) é regra de quem chama (§6.5). Numa composição
     *         ainda não persistida ele é `null`.
     * @param  array<int, CompositionStage>  $stages
     */
    public function __construct(
        public ?int $sourceSheetId,
        public ?int $sourceVersionId,
        public ?int $sourceVersionNumber,
        public string $baseQuantity,
        public string $baseUnit,
        public ?string $commercialUnitFactor,
        public ?string $versionStatus = null,
        array $stages = [],
    ) {
        $this->stages = array_values($stages);
    }

    public function isEmpty(): bool
    {
        return $this->stages === [];
    }

    public function stageCount(): int
    {
        return count($this->stages);
    }

    /**
     * Forma canônica (§2.4): a mesma composição sempre produz o mesmo array,
     * independentemente da ordem de construção das listas.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'source_sheet_id' => $this->sourceSheetId,
            'source_version_id' => $this->sourceVersionId,
            'source_version_number' => $this->sourceVersionNumber,
            'base_quantity' => $this->baseQuantity,
            'base_unit' => $this->baseUnit,
            'commercial_unit_factor' => $this->commercialUnitFactor,
            'version_status' => $this->versionStatus,
            'stages' => array_map(
                static fn (CompositionStage $stage): array => $stage->toArray(),
                $this->stages
            ),
        ];
    }
}
