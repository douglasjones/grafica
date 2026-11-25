<?php

namespace App\Modules\ProductionModels\Presenters;

use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;
use App\Modules\ProductionModels\Models\ProductionModelStageResource;
use App\Modules\ProductionModels\Models\ProductionModelVariable;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5 — contrato de resposta do modelo produtivo.
 *
 * Mesmas regras da ficha (`TechnicalSheetVersionPresenter`): decimal viaja como
 * string na escala da coluna e `null` continua `null` (nunca `"0.0000"`), porque
 * "não declarado" e "zero" não são a mesma coisa; rótulos acompanham o payload
 * para o cliente não duplicar dicionário; `company_id`, `created_by` e
 * `updated_by` não são expostos.
 *
 * **Exceção deliberada (§2.11, errata aprovada sobre a F1):** os ids de
 * **pessoa das transições editoriais** — `suspended_by`, `archived_by`,
 * `submitted_by`, `published_by` — **são** expostos, em `null`-ou-`int`. O
 * contrato da F2 os nomeia no `GET` e nas respostas de transição porque a tela
 * precisa dizer *quem* suspendeu/arquivou/enviou/publicou; são ids de auditoria
 * de estado, não `created_by`/`updated_by` de linha.
 *
 * **Nada é calculado aqui.** A F1 não tem custo, não tem aptidão e não deriva
 * `status` de conteúdo (§5.10): o presenter só organiza o que está gravado. A
 * única derivação é `setup_cost_mode`, **normalizada** na leitura (`C-10`) —
 * valor gravado fora do vocabulário é apresentado como `stage`, igual à ficha.
 */
class ProductionModelPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (ProductionModel $model) => $this->summary($model))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ];
    }

    /**
     * `GET /production-models/{id}` — cabeçalho + revisões com conteúdo.
     *
     * @return array<string, mixed>
     */
    public function detail(ProductionModel $model): array
    {
        $revisions = $model->revisions
            ->map(fn (ProductionModelRevision $revision) => $this->revision($revision))
            ->values()
            ->all();

        return [
            'id' => (int) $model->id,
            'code' => $model->code,
            'name' => $model->name,
            'productive_process_id' => (int) $model->productive_process_id,
            'productive_process' => $this->process($model),
            'application_scope' => $model->application_scope,
            'status' => $model->status,
            'status_label' => ProductionModel::statusLabel($model->status),
            'published_revision_id' => $model->published_revision_id !== null
                ? (int) $model->published_revision_id
                : null,
            // §2.11 — a tela mostra "publicado na revisão N" sem varrer a lista:
            // o número vem da revisão já carregada (`publishedRevision`, ou a
            // lista de revisões do `GET /{id}`), nunca de consulta extra.
            'published_revision_number' => $this->publishedRevisionNumber($model),
            'working_revision_id' => $this->workingRevisionId($model),
            'in_review_revision_id' => $this->inReviewRevisionId($model),
            'suspended_at' => $model->suspended_at?->toIso8601String(),
            // §2.10 — quem suspendeu/arquivou, em `null`-ou-`int` (errata aprovada).
            'suspended_by' => $model->suspended_by !== null ? (int) $model->suspended_by : null,
            'archived_at' => $model->archived_at?->toIso8601String(),
            'archived_by' => $model->archived_by !== null ? (int) $model->archived_by : null,
            'revisions_count' => count($revisions),
            'revisions' => $revisions,
            'created_at' => $model->created_at?->toIso8601String(),
            'updated_at' => $model->updated_at?->toIso8601String(),
        ];
    }

    /**
     * Revisão isolada, no mesmo shape do `GET` — resposta do `PUT` de conteúdo e
     * das transições que devolvem a revisão (``/submit``).
     *
     * `$integrity` é **aditivo** (§2.8, errata aprovada): o envio responde com o
     * resultado do portão que acabou de aprovar (`ready` + lista vazia), para a
     * tela confirmar que o conteúdo foi aceito. Quando `null`, a chave **não**
     * aparece — `PUT` e `store` não avaliam integridade e não devem sugerir que
     * avaliaram.
     *
     * @param  array{ready: bool, blockers: array<int, mixed>}|null  $integrity
     * @return array<string, mixed>
     */
    public function revisionEnvelope(
        ProductionModel $model,
        ProductionModelRevision $revision,
        ?array $integrity = null
    ): array {
        $envelope = [
            'model' => [
                'id' => (int) $model->id,
                'code' => $model->code,
                'name' => $model->name,
                'status' => $model->status,
                'status_label' => ProductionModel::statusLabel($model->status),
            ],
            'revision' => $this->revision($revision),
        ];

        if ($integrity !== null) {
            $envelope['integrity'] = $integrity;
        }

        return $envelope;
    }

    /**
     * Linha da listagem — sem conteúdo, com o resumo da revisão de trabalho.
     *
     * @return array<string, mixed>
     */
    public function summary(ProductionModel $model): array
    {
        $revision = $this->loadedWorkingRevision($model);

        return [
            'id' => (int) $model->id,
            'code' => $model->code,
            'name' => $model->name,
            'productive_process_id' => (int) $model->productive_process_id,
            'productive_process' => $this->process($model),
            'application_scope' => $model->application_scope,
            'status' => $model->status,
            'status_label' => ProductionModel::statusLabel($model->status),
            'revisions_count' => isset($model->revisions_count)
                ? (int) $model->revisions_count
                : ($model->relationLoaded('revisions') ? $model->revisions->count() : 1),
            // F2 §2.1 — a listagem precisa distinguir "tem rascunho" de "tem
            // revisão em análise": os dois impedem abrir revisão nova, mas só o
            // segundo espera decisão de outra pessoa.
            'pending_review_count' => isset($model->pending_review_count)
                ? (int) $model->pending_review_count
                : 0,
            'has_pending_review' => isset($model->pending_review_count) && (int) $model->pending_review_count > 0,
            'working_revision' => $revision === null ? null : [
                'id' => (int) $revision->id,
                'revision_number' => (int) $revision->revision_number,
                'status' => $revision->status,
                'status_label' => ProductionModelRevision::statusLabel($revision->status),
                'base_quantity' => $this->decimal($revision->base_quantity, 4),
                'base_unit' => $revision->base_unit,
                'base_unit_label' => UnitVocabulary::labelOf($revision->base_unit),
                'stages_count' => isset($revision->stages_count)
                    ? (int) $revision->stages_count
                    : ($revision->relationLoaded('stages') ? $revision->stages->count() : 0),
            ],
            'created_at' => $model->created_at?->toIso8601String(),
            'updated_at' => $model->updated_at?->toIso8601String(),
        ];
    }

    /**
     * `GET /production-models/options` — só o que a F4 precisa para o seletor.
     *
     * O modelo sem publicação é oferecido pela revisão de trabalho: a F4 escolhe
     * **modelo**, e esconder rascunho aqui empurraria a decisão para a tela.
     *
     * @return array<string, mixed>
     */
    public function option(ProductionModel $model): array
    {
        $revision = $model->relationLoaded('publishedRevision')
            ? $model->publishedRevision
            : null;

        $revision ??= $this->loadedWorkingRevision($model);

        return [
            'id' => (int) $model->id,
            'code' => $model->code,
            'name' => $model->name,
            'status' => $model->status,
            'revision_id' => $revision !== null ? (int) $revision->id : null,
            'revision_number' => $revision !== null ? (int) $revision->revision_number : null,
            'application_scope' => $model->application_scope,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function process(ProductionModel $model): ?array
    {
        $process = $model->relationLoaded('process') ? $model->process : null;

        if ($process === null) {
            return null;
        }

        return [
            'id' => (int) $process->id,
            'code' => $process->code,
            'name' => $process->name,
            'status' => $process->status,
        ];
    }

    private function workingRevisionId(ProductionModel $model): ?int
    {
        $revision = $this->loadedWorkingRevision($model);

        return $revision !== null ? (int) $revision->id : null;
    }

    /**
     * Número da revisão publicada (§2.11) — derivado do que já veio carregado.
     *
     * `publishedRevision` é carregada seletivamente em `find()`/`options()` (só
     * `id`, `production_model_id`, `revision_number`, `status`); quando não está,
     * a lista de revisões do `GET /{id}` responde. Modelo nunca publicado devolve
     * `null` — e não `0`, porque "sem publicação" não é "revisão zero".
     */
    private function publishedRevisionNumber(ProductionModel $model): ?int
    {
        $publishedId = $model->published_revision_id;

        if ($publishedId === null) {
            return null;
        }

        $publishedId = (int) $publishedId;

        if ($model->relationLoaded('publishedRevision') && $model->publishedRevision !== null) {
            return (int) $model->publishedRevision->revision_number;
        }

        if ($model->relationLoaded('revisions')) {
            $revision = $model->revisions->firstWhere('id', $publishedId);

            if ($revision !== null) {
                return (int) $revision->revision_number;
            }
        }

        return null;
    }

    /**
     * Revisão em análise — a que `publish`/`reject` vão tratar.
     *
     * Derivada das revisões já carregadas no `GET /{id}` (nunca de consulta
     * extra): a tela precisa do id para chamar a ação sem varrer a lista, e a
     * vaga é única por modelo (o serviço garante).
     */
    private function inReviewRevisionId(ProductionModel $model): ?int
    {
        if (! $model->relationLoaded('revisions')) {
            return null;
        }

        $revision = $model->revisions
            ->firstWhere('status', ProductionModelRevision::STATUS_IN_REVIEW);

        return $revision !== null ? (int) $revision->id : null;
    }

    private function loadedWorkingRevision(ProductionModel $model): ?ProductionModelRevision
    {
        if ($model->relationLoaded('workingRevision')) {
            return $model->workingRevision;
        }

        if ($model->relationLoaded('revisions')) {
            return $model->revisions
                ->firstWhere('status', ProductionModelRevision::STATUS_DRAFT);
        }

        return null;
    }

    /**
     * Revisão completa — conteúdo integral da revisão.
     *
     * `source_missing` é derivado **na leitura**: `source_technical_sheet_id`
     * existe mas a ficha de origem não está mais entre as visíveis, então o
     * vínculo é apresentado como histórico e não como erro (`R1-04`).
     *
     * @return array<string, mixed>
     */
    public function revision(ProductionModelRevision $revision): array
    {
        $stages = $revision->stages
            ->map(fn (ProductionModelStage $stage) => $this->stage($stage))
            ->values()
            ->all();

        $variables = $revision->variables
            ->map(fn (ProductionModelVariable $variable) => $this->variable($variable))
            ->values()
            ->all();

        return [
            'id' => (int) $revision->id,
            'production_model_id' => (int) $revision->production_model_id,
            'revision_number' => (int) $revision->revision_number,
            'status' => $revision->status,
            'status_label' => ProductionModelRevision::statusLabel($revision->status),
            'is_editable' => $revision->isDraft(),
            'base_quantity' => $this->decimal($revision->base_quantity, 4),
            'base_unit' => $revision->base_unit,
            'base_unit_label' => UnitVocabulary::labelOf($revision->base_unit),
            'notes' => $revision->notes,
            'source_technical_sheet_id' => $revision->source_technical_sheet_id !== null
                ? (int) $revision->source_technical_sheet_id
                : null,
            'source_technical_sheet_version_id' => $revision->source_technical_sheet_version_id !== null
                ? (int) $revision->source_technical_sheet_version_id
                : null,
            'source_missing' => $revision->source_technical_sheet_id !== null
                && ! $revision->relationLoaded('sourceSheet'),
            // F2 §2.1/§5.3 — estado editorial com a prova de conteúdo. `null` em
            // `submitted_at`/`submitted_by` é "nunca enviada" (ou devolvida para
            // rascunho), não "enviada sem data": o envio grava os dois e a
            // devolução limpa os dois. `content_hash` **sobrevive à devolução**
            // (§2.5, `I-R6`): a prova é do conteúdo que foi julgado, e só o
            // próximo envio a regrava (`F2-E-06`).
            'is_in_review' => $revision->isInReview(),
            'is_published' => $revision->isPublished(),
            'submitted_at' => $revision->submitted_at?->toIso8601String(),
            // §2.8 — quem enviou, em `null`-ou-`int` (errata aprovada): a tela
            // precisa explicar por que o próprio autor não pode publicar/devolver
            // antes de tentar (`403` de segregação, decidido no servidor).
            'submitted_by' => $revision->submitted_by !== null ? (int) $revision->submitted_by : null,
            'content_hash' => $revision->content_hash,
            'has_content_hash' => is_string($revision->content_hash) && $revision->content_hash !== '',
            'published_at' => $revision->published_at?->toIso8601String(),
            'published_by' => $revision->published_by !== null ? (int) $revision->published_by : null,
            'stages' => $stages,
            'variables' => $variables,
            'stages_count' => count($stages),
            'resources_count' => array_sum(array_map(
                fn (array $stage) => count($stage['resources']),
                $stages
            )),
            'materials_count' => array_sum(array_map(
                fn (array $stage) => count($stage['materials']),
                $stages
            )),
            'variables_count' => count($variables),
            'created_at' => $revision->created_at?->toIso8601String(),
            'updated_at' => $revision->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function stage(ProductionModelStage $stage): array
    {
        $operation = $stage->relationLoaded('operation') ? $stage->operation : null;
        $mode = $stage->setupCostMode();

        return [
            'id' => (int) $stage->id,
            'sequence' => (int) $stage->sequence,
            'productive_operation_id' => (int) $stage->productive_operation_id,
            'operation' => $operation === null ? null : [
                'id' => (int) $operation->id,
                'code' => $operation->code,
                'name' => $operation->name,
                'status' => $operation->status,
            ],
            'label' => $stage->label,
            'setup_time_minutes' => $this->decimal($stage->setup_time_minutes, 2),
            'setup_cost' => $this->decimal($stage->setup_cost, 4),
            'setup_cost_mode' => $mode,
            'setup_cost_mode_label' => ProductionModelStage::setupCostModeLabel($mode),
            'setup_cost_declared' => $stage->setup_cost !== null,
            'run_time_minutes' => $this->decimal($stage->run_time_minutes, 4),
            'is_parallelizable' => (bool) $stage->is_parallelizable,
            'is_outsourced' => (bool) $stage->is_outsourced,
            'outsourced_cost_basis' => $stage->outsourced_cost_basis,
            'outsourced_supplier_name' => $stage->outsourced_supplier_name,
            'notes' => $stage->notes,
            'resources' => $stage->resources
                ->map(fn (ProductionModelStageResource $resource) => $this->resource($resource))
                ->values()
                ->all(),
            'materials' => $stage->materials
                ->map(fn (ProductionModelStageMaterial $material) => $this->material($material))
                ->values()
                ->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function resource(ProductionModelStageResource $resource): array
    {
        $linked = $resource->relationLoaded('resource') ? $resource->resource : null;

        return [
            'id' => (int) $resource->id,
            'productive_resource_id' => (int) $resource->productive_resource_id,
            'resource' => $linked === null ? null : [
                'id' => (int) $linked->id,
                'code' => $linked->code,
                'name' => $linked->name,
                'status' => $linked->status,
            ],
            'quantity' => $this->decimal($resource->quantity, 4),
            'is_primary' => (bool) $resource->is_primary,
            'notes' => $resource->notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function material(ProductionModelStageMaterial $material): array
    {
        $linked = $material->relationLoaded('material') ? $material->material : null;

        return [
            'id' => (int) $material->id,
            'material_id' => (int) $material->material_id,
            'material' => $linked === null ? null : [
                'id' => (int) $linked->id,
                'code' => $linked->code,
                'name' => $linked->name,
                'unit' => $linked->unit,
                'status' => $linked->status,
            ],
            'consumption_mode' => $material->consumption_mode,
            'quantity' => $this->decimal($material->quantity, 4),
            'unit' => $material->unit,
            'material_unit_factor' => $this->decimal($material->material_unit_factor, 6),
            'base_unit_factor' => $this->decimal($material->base_unit_factor, 6),
            'waste_percent' => $this->decimal($material->waste_percent, 2),
            'notes' => $material->notes,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function variable(ProductionModelVariable $variable): array
    {
        return [
            'id' => (int) $variable->id,
            'name' => $variable->name,
            'source' => $variable->source,
            'value_type' => $variable->value_type,
            'value_type_label' => ProductionModelVariable::valueTypeLabel($variable->value_type),
            'suggested_value' => $variable->suggested_value,
            'unit' => $variable->unit,
            'position' => (int) $variable->position,
            'notes' => $variable->notes,
        ];
    }

    private function decimal(mixed $value, int $scale): ?string
    {
        if ($value === null) {
            return null;
        }

        return number_format((float) $value, $scale, '.', '');
    }
}
