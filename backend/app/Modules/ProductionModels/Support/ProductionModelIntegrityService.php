<?php

namespace App\Modules\ProductionModels\Support;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;
use App\Modules\ProductionModels\Models\ProductionModelStageResource;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;

/**
 * SPEC GRAF-FT-MODELO-F2 §4 — portão de integridade do modelo produtivo.
 *
 * Devolve **todos** os bloqueios de uma leitura, na ordem do contrato, para a
 * tela abrir a lista inteira em vez de o usuário consertar um por vez. Nada é
 * gravado: é consulta pura, executada antes de enviar para análise (§5.4) e de
 * novo antes de publicar (§5.5) — o conteúdo pode ter mudado entre os dois.
 *
 * São **22 códigos** (§4.1/§4.3). Cada bloqueio é
 * `{code, message, path}`: `code` é a chave estável (testes, tela), `message` é
 * pt-BR pronto para exibir e `path` é o caminho do payload
 * (`stages.0.materials.1.unit`) — o índice é o da posição na coleção, o mesmo
 * que a request devolve no `422`.
 *
 * Distinções que o contrato exige e que o código mantém separadas:
 * - **alvo estrangeiro ≠ alvo inativo** (`stage.*_foreign` × `stage.*_inactive`):
 *   estrangeiro é defeito de dado (a escrita já recusa, §5.6) e inativo é
 *   integridade declarada — o mesmo recurso pode ter sido inativado depois;
 * - **`null` ≠ 0**: `setup_time_minutes` nulo é ausência de declaração; zero
 *   seria declaração de "não prepara" e não é produzido pela request;
 * - **dimensão incompatível vence fator ausente**: se a unidade do material e a
 *   unidade-base não são da mesma dimensão, exigir fator seria pedir uma
 *   conversão impossível (`R-05`/`DA-07`), então só `material.unit_incompatible`
 *   é emitido — nunca os dois fatores.
 *
 * Limite de consultas: 1 do processo + 1 das etapas (com filhos) + 1 das
 * operações + 1 dos recursos + 1 dos materiais = **5**, independente do tamanho
 * do modelo. Nenhuma consulta é feita por linha de etapa, recurso ou material.
 */
class ProductionModelIntegrityService
{
    public const NO_REVISIONS = 'model.no_revisions';

    public const NO_PROCESS = 'model.no_process';

    public const NO_APPLICATION_SCOPE = 'model.no_application_scope';

    public const NO_BASE_QUANTITY = 'revision.no_base_quantity';

    public const BASE_UNIT_UNUSABLE = 'revision.base_unit_unusable';

    public const NO_STAGES = 'model.no_stages';

    public const STAGE_OPERATION_FOREIGN = 'stage.operation_foreign';

    public const STAGE_OPERATION_INACTIVE = 'stage.operation_inactive';

    public const STAGE_SETUP_TIME_MISSING = 'stage.setup_time_missing';

    public const STAGE_SETUP_COST_MISSING = 'stage.setup_cost_missing';

    public const STAGE_RUN_TIME_MISSING = 'stage.run_time_missing';

    public const STAGE_PRIMARY_RESOURCE_MISSING = 'stage.primary_resource_missing';

    public const STAGE_OUTSOURCED_BASIS_MISSING = 'stage.outsourced_basis_missing';

    public const STAGE_RESOURCE_FOREIGN = 'stage.resource_foreign';

    public const STAGE_RESOURCE_INACTIVE = 'stage.resource_inactive';

    public const STAGE_MATERIAL_FOREIGN = 'stage.material_foreign';

    public const STAGE_MATERIAL_INACTIVE = 'stage.material_inactive';

    public const MATERIAL_QUANTITY_MISSING = 'material.quantity_missing';

    public const MATERIAL_UNIT_MISSING = 'material.unit_missing';

    public const MATERIAL_UNIT_FACTOR_MISSING = 'material.unit_factor_missing';

    public const MATERIAL_BASE_UNIT_FACTOR_MISSING = 'material.base_unit_factor_missing';

    public const MATERIAL_UNIT_INCOMPATIBLE = 'material.unit_incompatible';

    /**
     * @var array<int, string>
     */
    public const CODES = [
        self::NO_REVISIONS,
        self::NO_PROCESS,
        self::NO_APPLICATION_SCOPE,
        self::NO_BASE_QUANTITY,
        self::BASE_UNIT_UNUSABLE,
        self::NO_STAGES,
        self::STAGE_OPERATION_FOREIGN,
        self::STAGE_OPERATION_INACTIVE,
        self::STAGE_SETUP_TIME_MISSING,
        self::STAGE_SETUP_COST_MISSING,
        self::STAGE_RUN_TIME_MISSING,
        self::STAGE_PRIMARY_RESOURCE_MISSING,
        self::STAGE_OUTSOURCED_BASIS_MISSING,
        self::STAGE_RESOURCE_FOREIGN,
        self::STAGE_RESOURCE_INACTIVE,
        self::STAGE_MATERIAL_FOREIGN,
        self::STAGE_MATERIAL_INACTIVE,
        self::MATERIAL_QUANTITY_MISSING,
        self::MATERIAL_UNIT_MISSING,
        self::MATERIAL_UNIT_FACTOR_MISSING,
        self::MATERIAL_BASE_UNIT_FACTOR_MISSING,
        self::MATERIAL_UNIT_INCOMPATIBLE,
    ];

    /**
     * Lista completa de bloqueios da revisão, na ordem do contrato (§4.2).
     *
     * @return array<int, array{code: string, message: string, path: string}>
     */
    public function evaluate(ProductionModel $model, ProductionModelRevision $revision): array
    {
        if (! $revision->exists) {
            return [$this->blocker(
                self::NO_REVISIONS,
                'O modelo não possui revisão para ser analisada.',
                'revision_id'
            )];
        }

        $blockers = [];

        $process = ProductiveProcess::query()->find($model->productive_process_id);

        if ($process === null || $process->status !== ProductiveProcess::STATUS_ACTIVE) {
            $blockers[] = $this->blocker(
                self::NO_PROCESS,
                'O processo produtivo do modelo está ausente ou inativo.',
                'productive_process_id'
            );
        }

        if (trim((string) $model->application_scope) === '') {
            $blockers[] = $this->blocker(
                self::NO_APPLICATION_SCOPE,
                'O escopo de aplicação do modelo não foi declarado.',
                'application_scope'
            );
        }

        if ($revision->base_quantity === null || (float) $revision->base_quantity <= 0) {
            $blockers[] = $this->blocker(
                self::NO_BASE_QUANTITY,
                'A quantidade-base da revisão não foi declarada.',
                'revision.base_quantity'
            );
        }

        if (! UnitVocabulary::isValid($revision->base_unit)) {
            $blockers[] = $this->blocker(
                self::BASE_UNIT_UNUSABLE,
                'A unidade-base da revisão não é uma unidade conhecida.',
                'revision.base_unit'
            );
        }

        $stages = $revision->stages()
            ->with(['resources', 'materials'])
            ->orderBy('sequence')
            ->get();

        if ($stages->isEmpty()) {
            $blockers[] = $this->blocker(
                self::NO_STAGES,
                'O modelo não possui etapas.',
                'stages'
            );

            return $blockers;
        }

        return array_merge($blockers, $this->stageBlockers($model, $revision, $stages));
    }

    /**
     * Bloqueios das etapas e dos filhos, com os alvos resolvidos em lote.
     *
     * @param  \Illuminate\Support\Collection<int, ProductionModelStage>  $stages
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function stageBlockers(ProductionModel $model, ProductionModelRevision $revision, $stages): array
    {
        $companyId = (int) $model->company_id;

        $operations = $this->indexById(ProductiveOperation::query()
            ->whereIn('id', $stages->pluck('productive_operation_id')->all())
            ->get());

        $resourceIds = [];
        $materialIds = [];

        foreach ($stages as $stage) {
            foreach ($stage->resources as $resource) {
                $resourceIds[] = (int) $resource->productive_resource_id;
            }

            foreach ($stage->materials as $material) {
                $materialIds[] = (int) $material->material_id;
            }
        }

        $resources = $this->indexById(ProductiveResource::query()->whereIn('id', $resourceIds)->get());
        $materials = $this->indexById(Material::query()->whereIn('id', $materialIds)->get());

        $blockers = [];

        foreach ($stages->values() as $index => $stage) {
            $label = sprintf('Etapa %d: ', (int) $stage->sequence);
            $operation = $operations[(int) $stage->productive_operation_id] ?? null;

            if ($operation !== null && (int) $operation->company_id !== $companyId) {
                $blockers[] = $this->blocker(
                    self::STAGE_OPERATION_FOREIGN,
                    $label . 'a operação informada pertence a outra empresa.',
                    'stages.' . $index . '.productive_operation_id'
                );
            } elseif ($operation === null || $operation->status !== ProductiveOperation::STATUS_ACTIVE) {
                $blockers[] = $this->blocker(
                    self::STAGE_OPERATION_INACTIVE,
                    $label . 'a operação ' . ($operation?->name ?? 'informada') . ' está inativa.',
                    'stages.' . $index . '.productive_operation_id'
                );
            }

            if ($stage->setup_time_minutes === null) {
                $blockers[] = $this->blocker(
                    self::STAGE_SETUP_TIME_MISSING,
                    $label . 'o tempo de preparação não foi declarado.',
                    'stages.' . $index . '.setup_time_minutes'
                );
            }

            $chargesSetup = in_array(
                $stage->setupCostMode(),
                ProductionModelStage::SETUP_COST_MODES_REQUIRING_DECLARED_COST,
                true
            );

            if ($chargesSetup && $stage->setup_cost === null) {
                $blockers[] = $this->blocker(
                    self::STAGE_SETUP_COST_MISSING,
                    $label . 'o custo de preparação não foi declarado para a modalidade escolhida.',
                    'stages.' . $index . '.setup_cost'
                );
            }

            if ($stage->run_time_minutes === null) {
                $blockers[] = $this->blocker(
                    self::STAGE_RUN_TIME_MISSING,
                    $label . 'o tempo de execução por lote não foi declarado.',
                    'stages.' . $index . '.run_time_minutes'
                );
            }

            $hasPrimary = $stage->resources->contains(
                static fn (ProductionModelStageResource $resource): bool => (bool) $resource->is_primary
            );

            if (! $hasPrimary && ! $stage->is_outsourced) {
                $blockers[] = $this->blocker(
                    self::STAGE_PRIMARY_RESOURCE_MISSING,
                    $label . 'nenhum recurso principal foi definido.',
                    'stages.' . $index . '.resources'
                );
            }

            if ($stage->is_outsourced && trim((string) $stage->outsourced_cost_basis) === '') {
                $blockers[] = $this->blocker(
                    self::STAGE_OUTSOURCED_BASIS_MISSING,
                    $label . 'a base de custo da terceirização não foi declarada.',
                    'stages.' . $index . '.outsourced_cost_basis'
                );
            }

            $blockers = array_merge(
                $blockers,
                $this->resourceBlockers($companyId, $stage, (int) $index, $resources),
                $this->materialBlockers($companyId, $stage, (int) $index, $revision, $materials)
            );
        }

        return $blockers;
    }

    /**
     * Recursos da etapa: estrangeiro e inativo em códigos distintos (§4.3).
     *
     * @param  array<int, ProductiveResource>  $resources
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function resourceBlockers(
        int $companyId,
        ProductionModelStage $stage,
        int $index,
        array $resources
    ): array {
        $blockers = [];
        $label = sprintf('Etapa %d: ', (int) $stage->sequence);

        foreach ($stage->resources->sortBy('id')->values() as $position => $link) {
            $target = $resources[(int) $link->productive_resource_id] ?? null;
            $path = 'stages.' . $index . '.resources.' . $position . '.productive_resource_id';

            if ($target !== null && (int) $target->company_id !== $companyId) {
                $blockers[] = $this->blocker(
                    self::STAGE_RESOURCE_FOREIGN,
                    $label . 'o recurso informado pertence a outra empresa.',
                    $path
                );

                continue;
            }

            if ($target === null || $target->status !== ProductiveResource::STATUS_ACTIVE) {
                $blockers[] = $this->blocker(
                    self::STAGE_RESOURCE_INACTIVE,
                    $label . 'o recurso ' . ($target?->name ?? 'informado') . ' está ausente ou inativo.',
                    $path
                );
            }
        }

        return $blockers;
    }

    /**
     * Materiais da etapa — os 5 códigos de `material.*` mais o inativo/estrangeiro.
     *
     * Um material já sinalizado como estrangeiro ou inativo continua sendo
     * avaliado em quantidade e unidade (não dependem do cadastro), mas **não**
     * em fatores de conversão: exigir fator contra cadastro que não existe é
     * ruído, e ruído faz o usuário desconfiar da lista inteira.
     *
     * @param  array<int, Material>  $materials
     * @return array<int, array{code: string, message: string, path: string}>
     */
    private function materialBlockers(
        int $companyId,
        ProductionModelStage $stage,
        int $index,
        ProductionModelRevision $revision,
        array $materials
    ): array {
        $blockers = [];
        $label = sprintf('Etapa %d: ', (int) $stage->sequence);
        $baseUnit = (string) $revision->base_unit;

        foreach ($stage->materials->sortBy('id')->values() as $position => $link) {
            $target = $materials[(int) $link->material_id] ?? null;
            $own = $target !== null && (int) $target->company_id === $companyId;
            $path = 'stages.' . $index . '.materials.' . $position;

            if ($target !== null && ! $own) {
                $blockers[] = $this->blocker(
                    self::STAGE_MATERIAL_FOREIGN,
                    $label . 'o material informado pertence a outra empresa.',
                    $path . '.material_id'
                );
            } elseif (! $own || $target->status !== Material::STATUS_ACTIVE) {
                $blockers[] = $this->blocker(
                    self::STAGE_MATERIAL_INACTIVE,
                    $label . 'o material ' . ($target?->name ?? 'informado') . ' está ausente ou inativo.',
                    $path . '.material_id'
                );
            }

            if ($link->quantity === null || (float) $link->quantity <= 0) {
                $blockers[] = $this->blocker(
                    self::MATERIAL_QUANTITY_MISSING,
                    $label . 'a quantidade do material não foi declarada.',
                    $path . '.quantity'
                );
            }

            $unit = (string) $link->unit;

            if (trim($unit) === '') {
                $blockers[] = $this->blocker(
                    self::MATERIAL_UNIT_MISSING,
                    $label . 'a unidade do material não foi declarada.',
                    $path . '.unit'
                );

                continue;
            }

            if (UnitVocabulary::isValid($unit) && UnitVocabulary::isValid($baseUnit)
                && ! UnitVocabulary::sameDimension($unit, $baseUnit)) {
                $blockers[] = $this->blocker(
                    self::MATERIAL_UNIT_INCOMPATIBLE,
                    $label . 'a unidade do material não é compatível com a unidade-base da revisão.',
                    $path . '.unit'
                );

                continue;
            }

            $cadastroUnit = $own ? (string) $target->unit : '';

            if ($own && $cadastroUnit !== '' && $unit !== $cadastroUnit
                && UnitVocabulary::sameDimension($cadastroUnit, $unit)
                && $link->material_unit_factor === null) {
                $blockers[] = $this->blocker(
                    self::MATERIAL_UNIT_FACTOR_MISSING,
                    $label . 'o fator de conversão da unidade do material não foi declarado.',
                    $path . '.material_unit_factor'
                );
            }

            if ($unit !== $baseUnit && UnitVocabulary::sameDimension($unit, $baseUnit)
                && $link->base_unit_factor === null) {
                $blockers[] = $this->blocker(
                    self::MATERIAL_BASE_UNIT_FACTOR_MISSING,
                    $label . 'o fator de conversão para a unidade-base não foi declarado.',
                    $path . '.base_unit_factor'
                );
            }
        }

        return $blockers;
    }

    /**
     * @return array{code: string, message: string, path: string}
     */
    private function blocker(string $code, string $message, string $path): array
    {
        return ['code' => $code, 'message' => $message, 'path' => $path];
    }

    /**
     * Indexa alvos por id — uma consulta por tipo, nenhuma por linha.
     *
     * @param  iterable<int, mixed>  $targets
     * @return array<int, mixed>
     */
    private function indexById($targets): array
    {
        $indexed = [];

        foreach ($targets as $target) {
            $indexed[(int) $target->id] = $target;
        }

        return $indexed;
    }
}
