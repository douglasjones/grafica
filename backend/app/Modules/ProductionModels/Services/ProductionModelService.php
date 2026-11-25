<?php

namespace App\Modules\ProductionModels\Services;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;
use App\Modules\ProductionModels\Models\ProductionModelStageResource;
use App\Modules\ProductionModels\Models\ProductionModelVariable;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5 — escrita e leitura do modelo produtivo.
 *
 * Princípios (os mesmos da ficha, `TechnicalSheetService`):
 * - **todo acesso é escopado por `company_id`** (`forCompany`); registro de
 *   outra empresa é **404**, nunca 403;
 * - `company_id` vem do contexto e é copiado para cada filho; o do payload é
 *   proibido na validação;
 * - **pertença de alvo** (processo, operação, recurso, material) é conferida
 *   aqui, com `where company_id` — `exists` na request aceitaria id estrangeiro
 *   (lição do `D-5` do `F4-HTTP-01`). Alvo **inativo** é aceito: inatividade é
 *   integridade a declarar (`model.*`, F2), não erro de cadastro (§3.2);
 * - conteúdo é **substituição total** (`E-08`): apagar e reinserir na ordem do
 *   array; `sequence`/`position` derivam da ordem e os ids de filho são
 *   recriados;
 * - toda mutação é auditada com resumo antes/depois, **dentro** da transação.
 *
 * A F1 **não calcula**: nenhum total, nenhuma aptidão e nenhum `status`
 * derivado de conteúdo (§5.10). Publicação é F2.
 */
class ProductionModelService
{
    private const SORTABLE = ['name', 'code', 'created_at'];

    /**
     * Relações de conteúdo — as mesmas na leitura e na resposta da escrita.
     */
    private const CONTENT_RELATIONS = [
        'stages.operation:id,company_id,code,name,status',
        'stages.resources.resource:id,company_id,code,name,status',
        'stages.materials.material:id,company_id,code,name,unit,status',
    ];

    public function __construct(
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * Mensagem única de "arquivado é histórico" — usada por toda escrita
     * (`PUT` do cabeçalho, `PUT` do conteúdo, transições da F2 e exclusão).
     */
    public const ARCHIVED_LOCKED_MESSAGE = 'Modelo arquivado não pode ser alterado. Ele é histórico.';

    public const ARCHIVED_DELETE_MESSAGE = 'Modelo arquivado não pode ser excluído. Ele é histórico.';

    public const IN_REVIEW_DELETE_MESSAGE = 'Modelo com revisão em análise não pode ser excluído. Devolva a revisão para rascunho antes.';

    /**
     * `GET /production-models` — listagem paginada, sem conteúdo.
     *
     * `pending_review_count` é contado no banco (subconsulta do `withCount`) e não
     * em memória: a listagem precisa distinguir "tem rascunho" de "está em
     * análise" sem carregar revisão nenhuma, e a F2 introduz justamente o estado
     * que a F1 não tinha.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = ProductionModel::query()
            ->forCompany($companyId)
            ->with('process:id,company_id,code,name,status')
            ->withCount('revisions')
            ->withCount([
                'revisions as pending_review_count' => fn (Builder $relation) => $relation
                    ->where('status', ProductionModelRevision::STATUS_IN_REVIEW),
            ])
            ->with(['workingRevision' => fn (HasOne $relation) => $relation->withCount('stages')]);

        $this->applySearch($query, $filters['search'] ?? $filters['q'] ?? null);

        if (!empty($filters['status'])) {
            $query->where('status', (string) $filters['status']);
        }

        if (!empty($filters['productive_process_id'])) {
            $query->where('productive_process_id', (int) $filters['productive_process_id']);
        }

        $sort = (string) ($filters['sort'] ?? 'name');
        $sort = in_array($sort, self::SORTABLE, true) ? $sort : 'name';
        $direction = strtolower((string) ($filters['direction'] ?? 'asc')) === 'desc' ? 'desc' : 'asc';

        $perPage = (int) ($filters['per_page'] ?? 25);
        $perPage = $perPage > 0 && $perPage <= 100 ? $perPage : 25;

        return $query
            ->orderBy('production_models.' . $sort, $direction)
            ->orderBy('production_models.id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * `GET /production-models/options` — **só** modelo publicado e vigente.
     *
     * O contrato é explícito (§5.5): o seletor da F4 escolhe um roteiro
     * publicado; rascunho não é modelo aplicável. A F2 acrescenta o segundo
     * filtro: **suspenso também não** — suspender é justamente dizer "não use
     * este roteiro agora", e oferecê-lo no seletor anularia a decisão.
     */
    public function options(int $companyId): Collection
    {
        return ProductionModel::query()
            ->forCompany($companyId)
            ->whereNotNull('published_revision_id')
            ->where('status', ProductionModel::STATUS_PUBLISHED)
            ->with(['publishedRevision' => fn (BelongsTo $relation) => $relation->withCount('stages')])
            ->orderBy('name')
            ->orderBy('code')
            ->get();
    }

    /**
     * Modelo completo, com todas as revisões e o conteúdo de cada uma.
     */
    public function find(int $companyId, int $id): ProductionModel
    {
        $model = ProductionModel::query()
            ->forCompany($companyId)
            ->with([
                'process:id,company_id,code,name,status',
                'publishedRevision:id,production_model_id,revision_number,status',
                'revisions' => fn (HasMany $relation) => $relation
                    ->withCount(['stages', 'variables'])
                    ->with(self::CONTENT_RELATIONS)
                    ->with('sourceSheet:id,code,name'),
            ])
            ->find($id);

        if ($model === null) {
            abort(404, 'Modelo produtivo não encontrado.');
        }

        return $model;
    }

    /**
     * Revisão isolada com conteúdo, escopada por empresa e por modelo.
     */
    public function findRevision(int $companyId, int $modelId, int $revisionId): ProductionModelRevision
    {
        $revision = ProductionModelRevision::query()
            ->where('company_id', $companyId)
            ->where('production_model_id', $modelId)
            ->withCount(['stages', 'variables'])
            ->with(self::CONTENT_RELATIONS)
            ->with('sourceSheet:id,code,name')
            ->find($revisionId);

        if ($revision === null) {
            abort(404, 'Revisão do modelo não encontrada.');
        }

        return $revision;
    }

    /**
     * `POST /production-models` — modelo + revisão 1 `draft` com conteúdo.
     *
     * @param  array<string, mixed>  $payload
     */
    public function create(int $companyId, array $payload, ?int $userId, Request $request): ProductionModel
    {
        $processId = (int) $payload['productive_process_id'];
        $this->assertProcessOwned($companyId, $processId);

        $content = (array) ($payload['revision'] ?? []);

        // Alvos do conteúdo conferidos na empresa, **antes** de abrir transação.
        $this->assertTargetsOwned($companyId, (array) ($content['stages'] ?? []), 'revision.stages');

        $model = DB::transaction(function () use ($companyId, $payload, $processId, $content, $userId, $request): ProductionModel {
            $model = ProductionModel::create([
                'company_id' => $companyId,
                'code' => trim((string) $payload['code']),
                'name' => trim((string) $payload['name']),
                'productive_process_id' => $processId,
                'application_scope' => trim((string) $payload['application_scope']),
                // `status` é derivado (§1.9): nasce rascunho e só a F2 publica.
                'status' => ProductionModel::STATUS_DRAFT,
            ]);

            $revision = $this->insertRevision($model, 1, $content, null, null);
            $counts = $this->contentCounts($revision);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.created',
                $request,
                'production_model',
                $model->id,
                null,
                [
                    'code' => $model->code,
                    'name' => $model->name,
                    'productive_process_id' => $model->productive_process_id,
                    'revision_id' => $revision->id,
                    'revision_number' => (int) $revision->revision_number,
                ] + $counts
            );

            return $model;
        });

        return $this->find($companyId, $model->id);
    }

    /**
     * `PUT /production-models/{id}` — **só o cabeçalho**.
     *
     * Conteúdo tem rota própria; a request já recusa `revision`/`stages`/
     * `variables` com `prohibited`, então aqui nada de conteúdo é tocado.
     *
     * @param  array<string, mixed>  $payload
     */
    public function update(int $companyId, int $id, array $payload, ?int $userId, Request $request): ProductionModel
    {
        $processId = (int) $payload['productive_process_id'];
        $this->assertProcessOwned($companyId, $processId);

        $model = $this->find($companyId, $id);
        $before = $this->headerAudit($model);

        DB::transaction(function () use ($companyId, $id, $payload, $processId, $userId, $request, $before): void {
            $locked = ProductionModel::query()->forCompany($companyId)->lockForUpdate()->find($id);

            if ($locked === null) {
                abort(404, 'Modelo produtivo não encontrado.');
            }

            if ($locked->isArchived()) {
                abort(409, self::ARCHIVED_LOCKED_MESSAGE);
            }

            $locked->fill([
                'code' => trim((string) $payload['code']),
                'name' => trim((string) $payload['name']),
                'productive_process_id' => $processId,
                'application_scope' => trim((string) $payload['application_scope']),
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.updated',
                $request,
                'production_model',
                $locked->id,
                $before,
                $this->headerAudit($locked->refresh())
            );
        });

        return $this->find($companyId, $id);
    }

    /**
     * `PUT /production-models/{id}/revisions/{revisionId}/content`.
     *
     * Substituição total do conteúdo, **só em rascunho**. Revisão publicada ou
     * arquivada é `409`: reescrever conteúdo publicado destruiria o rastro que
     * justifica uma revisão existir (§5.4). O cabeçalho da revisão
     * (`base_quantity`, `base_unit`, `notes`) vem no mesmo payload e é reescrito
     * junto — o conteúdo e a base de comparação são a mesma declaração.
     *
     * @param  array<string, mixed>  $payload
     * @return array{0: ProductionModel, 1: ProductionModelRevision}
     */
    public function replaceRevisionContent(
        int $companyId,
        int $modelId,
        int $revisionId,
        array $payload,
        ?int $userId,
        Request $request
    ): array {
        DB::transaction(function () use ($companyId, $modelId, $revisionId, $payload, $userId, $request): void {
            $model = ProductionModel::query()->forCompany($companyId)->lockForUpdate()->find($modelId);

            if ($model === null) {
                abort(404, 'Modelo produtivo não encontrado.');
            }

            // Arquivado é histórico também no conteúdo: a revisão pode estar em
            // rascunho e ainda assim o modelo não aceita escrita (§2.6).
            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_LOCKED_MESSAGE);
            }

            $revision = ProductionModelRevision::query()
                ->where('company_id', $companyId)
                ->where('production_model_id', $model->id)
                ->lockForUpdate()
                ->find($revisionId);

            if ($revision === null) {
                abort(404, 'Revisão do modelo não encontrada.');
            }

            if (!$revision->isDraft()) {
                abort(409, 'Somente revisão em rascunho pode ser editada.');
            }

            // Pertença conferida **antes** de qualquer escrita (@D-5): payload
            // com alvo estrangeiro não deixa resíduo parcial.
            $this->assertTargetsOwned($companyId, (array) ($payload['stages'] ?? []));

            $before = $this->contentCounts($revision);

            // Substituição total: as FKs dos filhos são `cascade`, então apagar
            // a etapa remove recursos e materiais dela.
            ProductionModelStage::query()
                ->where('production_model_revision_id', $revision->id)
                ->delete();

            ProductionModelVariable::query()
                ->where('production_model_revision_id', $revision->id)
                ->delete();

            $revision->fill([
                'base_quantity' => $this->decimal($payload['base_quantity'] ?? null, 4),
                'base_unit' => (string) $payload['base_unit'],
                'notes' => $payload['notes'] ?? null,
            ])->save();

            $this->writeContent($revision, $payload);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.revision_content_replaced',
                $request,
                'production_model_revision',
                $revision->id,
                $before,
                $this->contentCounts($revision->refresh())
            );
        });

        return [
            $this->find($companyId, $modelId),
            $this->findRevision($companyId, $modelId, $revisionId),
        ];
    }

    /**
     * `DELETE /production-models/{id}` — exclusão física, restrita.
     *
     * Só modelo **nunca publicado** pode ser excluído (§5.5): o que já foi
     * publicado é histórico de produção e sai por arquivamento (F2), não por
     * `DELETE`. Filhos caem por `cascade`.
     */
    public function delete(int $companyId, int $id, ?int $userId, Request $request): void
    {
        DB::transaction(function () use ($companyId, $id, $userId, $request): void {
            $model = ProductionModel::query()->forCompany($companyId)->lockForUpdate()->find($id);

            if ($model === null) {
                abort(404, 'Modelo produtivo não encontrado.');
            }

            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_DELETE_MESSAGE);
            }

            if ($model->published_revision_id !== null) {
                abort(409, 'Modelo com revisão publicada não pode ser excluído. Use o arquivamento.');
            }

            // Análise em curso é trabalho de alguém (F2 §2.4): excluir o modelo
            // apagaria a submissão pela retaguarda do fluxo de aprovação.
            $inReview = ProductionModelRevision::query()
                ->where('production_model_id', $model->id)
                ->where('status', ProductionModelRevision::STATUS_IN_REVIEW)
                ->exists();

            if ($inReview) {
                abort(409, self::IN_REVIEW_DELETE_MESSAGE);
            }

            $hasPublished = ProductionModelRevision::query()
                ->where('production_model_id', $model->id)
                ->where('status', '!=', ProductionModelRevision::STATUS_DRAFT)
                ->where('status', '!=', ProductionModelRevision::STATUS_IN_REVIEW)
                ->exists();

            if ($hasPublished) {
                abort(409, 'Modelo com revisão publicada não pode ser excluído. Use o arquivamento.');
            }

            $snapshot = [
                'code' => $model->code,
                'name' => $model->name,
                'productive_process_id' => $model->productive_process_id,
                'revisions_count' => ProductionModelRevision::query()
                    ->where('production_model_id', $model->id)
                    ->count(),
            ];

            $model->delete();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.deleted',
                $request,
                'production_model',
                $id,
                $snapshot,
                null
            );
        });
    }

    /**
     * Cria a revisão e grava o conteúdo. Público porque a promoção (F1, §5.4)
     * abre a revisão 1 do modelo novo com o conteúdo copiado da ficha — é o
     * **mesmo** caminho de escrita, sem duplicar mapeamento de colunas.
     *
     * @param  array<string, mixed>  $content
     */
    public function insertRevision(
        ProductionModel $model,
        int $revisionNumber,
        array $content,
        ?int $sourceSheetId,
        ?int $sourceVersionId
    ): ProductionModelRevision {
        $revision = ProductionModelRevision::create([
            'company_id' => $model->company_id,
            'production_model_id' => $model->id,
            'revision_number' => $revisionNumber,
            'status' => ProductionModelRevision::STATUS_DRAFT,
            // Só a revisão de trabalho ocupa a vaga única do modelo (`R1-03`).
            'draft_guard' => 1,
            'published_guard' => null,
            'base_quantity' => $this->decimal($content['base_quantity'] ?? null, 4),
            'base_unit' => (string) ($content['base_unit'] ?? ''),
            'notes' => $content['notes'] ?? null,
            'source_technical_sheet_id' => $sourceSheetId,
            'source_technical_sheet_version_id' => $sourceVersionId,
        ]);

        $this->writeContent($revision, $content);

        return $revision;
    }

    /**
     * Grava etapas → recursos → materiais e variáveis, na ordem do array.
     *
     * @param  array<string, mixed>  $content
     */
    private function writeContent(ProductionModelRevision $revision, array $content): void
    {
        $companyId = (int) $revision->company_id;
        $stages = is_array($content['stages'] ?? null) ? array_values($content['stages']) : [];
        $variables = is_array($content['variables'] ?? null) ? array_values($content['variables']) : [];

        foreach ($stages as $index => $stage) {
            $stageModel = ProductionModelStage::create([
                'company_id' => $companyId,
                'production_model_revision_id' => $revision->id,
                'sequence' => $index + 1,
                'productive_operation_id' => (int) $stage['productive_operation_id'],
                'label' => $stage['label'] ?? null,
                'setup_time_minutes' => $this->decimal($stage['setup_time_minutes'] ?? null, 2),
                'setup_cost' => $this->decimal($stage['setup_cost'] ?? null, 4),
                // Modalidade efetiva: o modelo não aceita `null` (§5.8), mas a
                // normalização defensiva mantém a mesma leitura da ficha.
                'setup_cost_mode' => ProductionModelStage::normalizeSetupCostMode($stage['setup_cost_mode'] ?? null),
                'run_time_minutes' => $this->decimal($stage['run_time_minutes'] ?? null, 4),
                'is_parallelizable' => (bool) ($stage['is_parallelizable'] ?? false),
                'is_outsourced' => (bool) ($stage['is_outsourced'] ?? false),
                'outsourced_cost_basis' => $stage['outsourced_cost_basis'] ?? null,
                'outsourced_supplier_name' => $stage['outsourced_supplier_name'] ?? null,
                'notes' => $stage['notes'] ?? null,
            ]);

            foreach (array_values((array) ($stage['resources'] ?? [])) as $resource) {
                ProductionModelStageResource::create([
                    'company_id' => $companyId,
                    'production_model_stage_id' => $stageModel->id,
                    'productive_resource_id' => (int) $resource['productive_resource_id'],
                    'quantity' => $this->decimal($resource['quantity'] ?? null, 4),
                    'is_primary' => (bool) ($resource['is_primary'] ?? false),
                    'notes' => $resource['notes'] ?? null,
                ]);
            }

            foreach (array_values((array) ($stage['materials'] ?? [])) as $material) {
                ProductionModelStageMaterial::create([
                    'company_id' => $companyId,
                    'production_model_stage_id' => $stageModel->id,
                    'material_id' => (int) $material['material_id'],
                    'consumption_mode' => (string) $material['consumption_mode'],
                    'quantity' => $this->decimal($material['quantity'] ?? null, 4),
                    'unit' => (string) $material['unit'],
                    'material_unit_factor' => $this->decimal($material['material_unit_factor'] ?? null, 6),
                    'base_unit_factor' => $this->decimal($material['base_unit_factor'] ?? null, 6),
                    'waste_percent' => $this->decimal($material['waste_percent'] ?? null, 2),
                    'notes' => $material['notes'] ?? null,
                ]);
            }
        }

        foreach ($variables as $index => $variable) {
            ProductionModelVariable::create([
                'company_id' => $companyId,
                'production_model_revision_id' => $revision->id,
                'name' => trim((string) $variable['name']),
                // No modelo a variável é sempre sugestão manual (`C-05`/`C-12`).
                'source' => ProductionModelVariable::SOURCE_MANUAL,
                'value_type' => ProductionModelVariable::normalizeValueType($variable['value_type'] ?? null),
                'suggested_value' => $variable['suggested_value'] ?? null,
                'unit' => $variable['unit'] ?? null,
                // Posição declarada, com a ordem do array como padrão: mantém a
                // leitura estável sem inventar ordem diferente da enviada.
                'position' => $variable['position'] ?? $index,
                'notes' => $variable['notes'] ?? null,
            ]);
        }
    }

    /**
     * Pertença do processo produtivo (422, chave do campo).
     */
    private function assertProcessOwned(int $companyId, int $processId): void
    {
        $owned = ProductiveProcess::query()
            ->where('company_id', $companyId)
            ->whereKey($processId)
            ->exists();

        if (!$owned) {
            throw ValidationException::withMessages([
                'productive_process_id' => 'O processo produtivo informado não pertence à empresa.',
            ]);
        }
    }

    /**
     * Pertença de todos os alvos do conteúdo, conferida **por índice** para a
     * chave do erro apontar a linha culpada (§5.6, `T-F1-11`).
     *
     * @param  array<int|string, mixed>  $stages
     */
    private function assertTargetsOwned(int $companyId, array $stages, string $root = 'stages'): void
    {
        $stages = array_values($stages);

        $operationIds = [];
        $resourceIds = [];
        $materialIds = [];

        foreach ($stages as $stage) {
            if (!is_array($stage)) {
                continue;
            }

            $operationIds[] = (int) ($stage['productive_operation_id'] ?? 0);

            foreach (array_values((array) ($stage['resources'] ?? [])) as $resource) {
                $resourceIds[] = (int) ($resource['productive_resource_id'] ?? 0);
            }

            foreach (array_values((array) ($stage['materials'] ?? [])) as $material) {
                $materialIds[] = (int) ($material['material_id'] ?? 0);
            }
        }

        $knownOperations = $this->ownedIds(ProductiveOperation::query(), $companyId, $operationIds);
        $knownResources = $this->ownedIds(ProductiveResource::query(), $companyId, $resourceIds);
        $knownMaterials = $this->ownedIds(Material::query(), $companyId, $materialIds);

        $errors = [];

        foreach ($stages as $index => $stage) {
            if (!is_array($stage)) {
                continue;
            }

            $key = $root . '.' . $index;

            if (!isset($knownOperations[(int) ($stage['productive_operation_id'] ?? 0)])) {
                $errors[$key . '.productive_operation_id'] = 'A operação informada não pertence à empresa.';
            }

            foreach (array_values((array) ($stage['resources'] ?? [])) as $i => $resource) {
                if (!is_array($resource)) {
                    continue;
                }

                if (!isset($knownResources[(int) ($resource['productive_resource_id'] ?? 0)])) {
                    $errors[$key . '.resources.' . $i . '.productive_resource_id'] =
                        'O recurso informado não pertence à empresa.';
                }
            }

            foreach (array_values((array) ($stage['materials'] ?? [])) as $i => $material) {
                if (!is_array($material)) {
                    continue;
                }

                if (!isset($knownMaterials[(int) ($material['material_id'] ?? 0)])) {
                    $errors[$key . '.materials.' . $i . '.material_id'] =
                        'O material informado não pertence à empresa.';
                }
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }
    }

    /**
     * Ids existentes **da empresa** para o conjunto pedido — uma consulta por
     * tipo, nunca uma por linha.
     *
     * @param  array<int, int>  $ids
     * @return array<int, int>
     */
    private function ownedIds(Builder $query, int $companyId, array $ids): array
    {
        $ids = array_values(array_unique(array_filter($ids, static fn (int $id): bool => $id > 0)));

        if ($ids === []) {
            return [];
        }

        return $query
            ->where('company_id', $companyId)
            ->whereIn('id', $ids)
            ->pluck('id')
            ->map(static fn (mixed $id): int => (int) $id)
            ->flip()
            ->all();
    }

    /**
     * @return array<string, int>
     */
    private function contentCounts(ProductionModelRevision $revision): array
    {
        $stageIds = ProductionModelStage::query()
            ->where('production_model_revision_id', $revision->id)
            ->pluck('id')
            ->all();

        return [
            'stages_count' => count($stageIds),
            'resources_count' => $stageIds === [] ? 0 : ProductionModelStageResource::query()
                ->whereIn('production_model_stage_id', $stageIds)
                ->count(),
            'materials_count' => $stageIds === [] ? 0 : ProductionModelStageMaterial::query()
                ->whereIn('production_model_stage_id', $stageIds)
                ->count(),
            'variables_count' => ProductionModelVariable::query()
                ->where('production_model_revision_id', $revision->id)
                ->count(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function headerAudit(ProductionModel $model): array
    {
        return [
            'code' => $model->code,
            'name' => $model->name,
            'productive_process_id' => $model->productive_process_id,
            'application_scope' => $model->application_scope,
        ];
    }

    private function applySearch(Builder $query, mixed $search): void
    {
        $term = trim((string) $search);

        if ($term === '') {
            return;
        }

        $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term) . '%';

        $query->where(function (Builder $inner) use ($like): void {
            $inner->where('production_models.name', 'like', $like)
                ->orWhere('production_models.code', 'like', $like)
                ->orWhere('production_models.application_scope', 'like', $like);
        });
    }

    /**
     * Decimal com escala fixa, independente de locale: o valor chega do JSON
     * como número e é gravado na escala da coluna.
     */
    private function decimal(mixed $value, int $scale): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return number_format((float) $value, $scale, '.', '');
    }
}
