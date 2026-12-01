<?php

namespace App\Modules\TechnicalSheets\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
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
 */
class HeadTechnicalSheetReadinessService
{
    /**
     * @return array{ready: bool, blockers: array<int, array{code: string, message: string, path: string}>}
     */
    public function evaluate(TechnicalSheetVersion $version, CatalogItem $item): array
    {
        $stages = $version->relationLoaded('stages')
            ? $version->stages
            : $version->stages()->with([
                'operation',
                'resources.resource',
                'materials.material',
            ])->get();

        $blockers = [];

        if ($stages->isEmpty()) {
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

        foreach ($stages->values() as $index => $stage) {
            foreach ($this->stageBlockers($stage, $index, $version) as $blocker) {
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
    private function stageBlockers(TechnicalSheetStage $stage, int $index, TechnicalSheetVersion $version): array
    {
        $blockers = [];
        $sequence = (int) $stage->sequence;
        $prefix = 'stages.' . $index . '.';

        $operation = $stage->operation;

        if ($operation !== null && !$operation->isActive()) {
            $blockers[] = $this->blocker(
                'stage.operation_inactive',
                sprintf("Etapa %d: a operação '%s' está inativa.", $sequence, $operation->name),
                $prefix . 'productive_operation_id'
            );
        }

        if ($stage->setup_time_minutes === null) {
            $blockers[] = $this->blocker(
                'stage.setup_time_missing',
                sprintf('Etapa %d: informe o tempo de preparação.', $sequence),
                $prefix . 'setup_time_minutes'
            );
        }

        if ($stage->setup_cost === null) {
            $blockers[] = $this->blocker(
                'stage.setup_cost_missing',
                sprintf('Etapa %d: informe o custo fixo de preparação.', $sequence),
                $prefix . 'setup_cost'
            );
        }

        if ($stage->run_time_minutes === null) {
            $blockers[] = $this->blocker(
                'stage.run_time_missing',
                sprintf('Etapa %d: informe o tempo de execução por unidade.', $sequence),
                $prefix . 'run_time_minutes'
            );
        }

        if (!$stage->is_outsourced && !$stage->hasPrimaryResource()) {
            $blockers[] = $this->blocker(
                'stage.primary_resource_missing',
                sprintf('Etapa %d: defina o recurso principal.', $sequence),
                $prefix . 'resources'
            );
        }

        foreach ($stage->resources as $resourceIndex => $resource) {
            if ($resource->resource !== null && !$resource->resource->isActive()) {
                $blockers[] = $this->blocker(
                    'stage.resource_inactive',
                    sprintf(
                        "Etapa %d: o recurso '%s' está inativo.",
                        $sequence,
                        $resource->resource->name
                    ),
                    $prefix . 'resources.' . $resourceIndex . '.productive_resource_id'
                );
            }
        }

        foreach ($stage->materials as $materialIndex => $material) {
            foreach ($this->materialBlockers($stage, $material, $materialIndex, $version, $prefix) as $blocker) {
                $blockers[] = $blocker;
            }
        }

        if ($stage->is_outsourced) {
            if ($stage->outsourced_cost === null) {
                $blockers[] = $this->blocker(
                    'outsourced.cost_missing',
                    sprintf('Etapa %d: informe o custo do serviço terceirizado.', $sequence),
                    $prefix . 'outsourced_cost'
                );
            }

            if ($stage->outsourced_cost_basis === null) {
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
        TechnicalSheetStage $stage,
        TechnicalSheetStageMaterial $material,
        int $materialIndex,
        TechnicalSheetVersion $version,
        string $stagePrefix
    ): array {
        $blockers = [];
        $sequence = (int) $stage->sequence;
        $prefix = $stagePrefix . 'materials.' . $materialIndex . '.';
        $materialModel = $material->material;

        if ($materialModel !== null && $materialModel->status !== $materialModel::STATUS_ACTIVE) {
            $blockers[] = $this->blocker(
                'stage.material_inactive',
                sprintf("Etapa %d: o material '%s' está inativo.", $sequence, $materialModel->name),
                $prefix . 'material_id'
            );
        }

        if (
            $materialModel !== null
            && $material->unit !== $materialModel->unit
            && $material->material_unit_factor === null
        ) {
            $blockers[] = $this->blocker(
                'material.material_unit_factor_missing',
                sprintf(
                    "Etapa %d: informe a conversão entre '%s' e '%s' do material '%s'.",
                    $sequence,
                    UnitVocabulary::labelOf($material->unit) ?? (string) $material->unit,
                    UnitVocabulary::labelOf($materialModel->unit) ?? (string) $materialModel->unit,
                    $materialModel->name
                ),
                $prefix . 'material_unit_factor'
            );
        }

        if (
            $material->unit !== $version->base_unit
            && UnitVocabulary::sameDimension($material->unit, $version->base_unit)
            && $material->base_unit_factor === null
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
