<?php

namespace App\Modules\TechnicalSheets\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Support\Cost\CompositionMaterialLink;
use App\Modules\TechnicalSheets\Support\Cost\CompositionStage;
use App\Modules\TechnicalSheets\Support\Cost\CostInsumoMap;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostComposition;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostCompositionProjector;
use App\Modules\TechnicalSheets\Support\Cost\TechnicalSheetCostInsumoResolver;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;

/**
 * SPEC GRAF-BASE-04.B §4.6 — cálculo da aptidão para cálculo (R-16).
 *
 * Serviço **puro**: não escreve, não persiste e não audita. Os blockers são
 * derivados a cada leitura e reutilizados por `GET`, `PUT` e `PATCH status`,
 * garantindo uma única fonte de verdade para a ativação.
 *
 * Nenhum cálculo de custo ou tempo é feito aqui (04.C é a dona da conta); a
 * aptidão apenas confirma que os dados declarados permitem calcular.
 *
 * SPEC GRAF-COM-B1-F1 §3.5 (aditivo): as 15 regras passaram a ser avaliadas
 * sobre a **composição** (`evaluateComposition()`), com o insumo resolvido pelo
 * `CostInsumoMap`; `evaluate()` continua com a assinatura e o resultado de
 * sempre e virou um adaptador fino (projeta a versão e delega). Nenhuma regra
 * foi criada, relaxada ou reordenada.
 */
class TechnicalSheetReadinessService
{
    public function __construct(
        private readonly TechnicalSheetCostCompositionProjector $projector,
        private readonly TechnicalSheetCostInsumoResolver $insumos
    ) {
    }

    /**
     * @return array{ready: bool, blockers: array<int, array{code: string, message: string, path: string}>}
     */
    public function evaluate(TechnicalSheetVersion $version, CatalogItem $item): array
    {
        return $this->evaluateComposition(
            $this->projector->project($version),
            $version,
            $item,
            // Sem consulta nova: usa as relações já carregadas da versão.
            $this->insumos->fromRelations($version)
        );
    }

    /**
     * R-16 sobre a composição (§3.5): a mesma aptidão, sem exigir a versão
     * persistida para tudo — `base_unit`, `base_quantity`, o fator comercial e o
     * item continuam vindo do registro real, porque são condições da versão e do
     * catálogo, não da composição.
     *
     * @return array{ready: bool, blockers: array<int, array{code: string, message: string, path: string}>}
     */
    public function evaluateComposition(
        TechnicalSheetCostComposition $composition,
        TechnicalSheetVersion $version,
        CatalogItem $item,
        CostInsumoMap $insumos
    ): array {
        $stages = $composition->stages;

        $blockers = [];

        if ($stages === []) {
            $blockers[] = $this->blocker(
                'version.no_stages',
                'A versão não possui etapas.',
                'stages'
            );
        }

        if ($version->base_unit !== $item->unit) {
            if (!UnitVocabulary::sameDimension($version->base_unit, $item->unit)) {
                $blockers[] = $this->blocker(
                    'version.base_unit_mismatch',
                    'A unidade de saída é incompatível com a unidade comercial do item.',
                    'base_unit'
                );
            } elseif ($version->commercial_unit_factor === null) {
                $blockers[] = $this->blocker(
                    'version.commercial_unit_factor_missing',
                    'Informe o fator entre a unidade de saída e a unidade comercial do item.',
                    'commercial_unit_factor'
                );
            }
        }

        if ($item->status !== CatalogItem::STATUS_ACTIVE) {
            $blockers[] = $this->blocker(
                'item.inactive',
                'O item do catálogo está inativo.',
                'catalog_item_id'
            );
        }

        foreach ($stages as $index => $stage) {
            foreach ($this->stageBlockers($stage, $index, $version, $insumos) as $blocker) {
                $blockers[] = $blocker;
            }
        }

        return [
            'ready' => $blockers === [],
            'blockers' => $blockers,
        ];
    }

    /**
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function stageBlockers(
        CompositionStage $stage,
        int $index,
        TechnicalSheetVersion $version,
        CostInsumoMap $insumos
    ): array {
        $blockers = [];
        $sequence = $stage->sequence;
        $prefix = 'stages.' . $index . '.';

        $operation = $insumos->operation($stage->productiveOperationId);

        if ($operation !== null && !$operation['is_active']) {
            $blockers[] = $this->blocker(
                'stage.operation_inactive',
                sprintf("Etapa %d: a operação '%s' está inativa.", $sequence, $operation['name'] ?? ''),
                $prefix . 'productive_operation_id'
            );
        }

        if ($stage->setupTimeMinutes === null) {
            $blockers[] = $this->blocker(
                'stage.setup_time_missing',
                sprintf('Etapa %d: informe o tempo de preparação.', $sequence),
                $prefix . 'setup_time_minutes'
            );
        }

        // SPEC GRAF-BASE-04.R13-F1 §2: o `setup_cost` declarado só é exigido nas
        // modalidades em que ele é cobrado (`stage` e `stage_plus_resource`).
        // Em `resource` o custo de preparação vem do custo fixo dos recursos
        // vinculados, então `setup_cost` ausente não bloqueia a aptidão — mas
        // continua proibido inventar valor (o `null` permanece `null`).
        if ($stage->chargesDeclaredSetupCost() && $stage->setupCost === null) {
            $blockers[] = $this->blocker(
                'stage.setup_cost_missing',
                $stage->resolvedSetupCostMode() === TechnicalSheetStage::SETUP_COST_MODE_STAGE_PLUS_RESOURCE
                    ? sprintf(
                        'Etapa %d: a modalidade etapa + recursos cobra o custo fixo de preparação da etapa; informe-o.',
                        $sequence
                    )
                    : sprintf('Etapa %d: informe o custo fixo de preparação.', $sequence),
                $prefix . 'setup_cost'
            );
        }

        if ($stage->runTimeMinutes === null) {
            $blockers[] = $this->blocker(
                'stage.run_time_missing',
                sprintf('Etapa %d: informe o tempo de execução por unidade.', $sequence),
                $prefix . 'run_time_minutes'
            );
        }

        if (!$stage->isOutsourced && !$stage->hasPrimaryResource()) {
            $blockers[] = $this->blocker(
                'stage.primary_resource_missing',
                sprintf('Etapa %d: defina o recurso principal.', $sequence),
                $prefix . 'resources'
            );
        }

        foreach ($stage->resources as $resourceIndex => $resource) {
            $resourceModel = $insumos->resource($resource->productiveResourceId);

            if ($resourceModel !== null && !$resourceModel['is_active']) {
                $blockers[] = $this->blocker(
                    'stage.resource_inactive',
                    sprintf(
                        "Etapa %d: o recurso '%s' está inativo.",
                        $sequence,
                        $resourceModel['name'] ?? ''
                    ),
                    $prefix . 'resources.' . $resourceIndex . '.productive_resource_id'
                );
            }
        }

        foreach ($stage->materials as $materialIndex => $material) {
            foreach ($this->materialBlockers($stage, $material, $materialIndex, $version, $prefix, $insumos) as $blocker) {
                $blockers[] = $blocker;
            }
        }

        if ($stage->isOutsourced) {
            if ($stage->outsourcedCost === null) {
                $blockers[] = $this->blocker(
                    'outsourced.cost_missing',
                    sprintf('Etapa %d: informe o custo do serviço terceirizado.', $sequence),
                    $prefix . 'outsourced_cost'
                );
            }

            if ($stage->outsourcedCostBasis === null) {
                $blockers[] = $this->blocker(
                    'outsourced.basis_missing',
                    sprintf('Etapa %d: informe a base de cobrança do serviço terceirizado.', $sequence),
                    $prefix . 'outsourced_cost_basis'
                );
            }
        }

        return $blockers;
    }

    /**
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function materialBlockers(
        CompositionStage $stage,
        CompositionMaterialLink $material,
        int $materialIndex,
        TechnicalSheetVersion $version,
        string $stagePrefix,
        CostInsumoMap $insumos
    ): array {
        $blockers = [];
        $sequence = $stage->sequence;
        $prefix = $stagePrefix . 'materials.' . $materialIndex . '.';
        $materialModel = $insumos->material($material->materialId);

        if ($materialModel !== null && !$materialModel['is_active']) {
            $blockers[] = $this->blocker(
                'stage.material_inactive',
                sprintf("Etapa %d: o material '%s' está inativo.", $sequence, $materialModel['name'] ?? ''),
                $prefix . 'material_id'
            );
        }

        if (
            $materialModel !== null
            && $material->unit !== ($materialModel['unit'] ?? null)
            && $material->materialUnitFactor === null
        ) {
            $blockers[] = $this->blocker(
                'material.material_unit_factor_missing',
                sprintf(
                    "Etapa %d: informe a conversão entre '%s' e '%s' do material '%s'.",
                    $sequence,
                    UnitVocabulary::labelOf($material->unit) ?? (string) $material->unit,
                    UnitVocabulary::labelOf($materialModel['unit'] ?? null) ?? (string) ($materialModel['unit'] ?? null),
                    $materialModel['name'] ?? ''
                ),
                $prefix . 'material_unit_factor'
            );
        }

        if (
            $material->unit !== $version->base_unit
            && UnitVocabulary::sameDimension($material->unit, $version->base_unit)
            && $material->baseUnitFactor === null
        ) {
            $blockers[] = $this->blocker(
                'material.base_unit_factor_missing',
                sprintf(
                    "Etapa %d: informe o rendimento entre '%s' e '%s'.",
                    $sequence,
                    UnitVocabulary::labelOf($material->unit) ?? (string) $material->unit,
                    UnitVocabulary::labelOf($version->base_unit) ?? (string) $version->base_unit
                ),
                $prefix . 'base_unit_factor'
            );
        }

        return $blockers;
    }

    /**
     * @return array{code: string, message: string, path: string}
     */
    private function blocker(string $code, string $message, string $path): array
    {
        return [
            'code' => $code,
            'message' => $message,
            'path' => $path,
        ];
    }
}
