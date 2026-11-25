<?php

namespace App\Modules\ProductionModels\Services;

use App\Modules\ProductionModels\Exceptions\IntegrityBlockedException;
use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Models\ProductionModelRevision;
use App\Modules\ProductionModels\Models\ProductionModelStage;
use App\Modules\ProductionModels\Models\ProductionModelStageMaterial;
use App\Modules\ProductionModels\Models\ProductionModelStageResource;
use App\Modules\ProductionModels\Models\ProductionModelVariable;
use App\Modules\ProductionModels\Support\ProductionModelContentHasher;
use App\Modules\ProductionModels\Support\ProductionModelIntegrityService;
use App\Services\Audit\AuditLogService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * SPEC GRAF-FT-MODELO-F2 — ciclo de vida editorial do modelo produtivo.
 *
 * Este serviço é o **único** lugar onde uma revisão muda de situação. A máquina
 * de estados é fechada (§2.1):
 *
 *     draft ──submit──▶ in_review ──publish──▶ published ──▶ archived
 *       ▲                    │
 *       └────── reject ◀─────┘
 *
 * Regras que o código mantém e que não são negociáveis:
 * - **rascunho é editável, revisão submetida não** (§1.3): `in_review` não
 *   aceita escrita de conteúdo — o `PUT` da F1 já recusa por `isDraft()`;
 * - **integridade antes de avançar** (§4): o envio e a publicação rodam o mesmo
 *   portão, e a publicação roda de novo porque o conteúdo pode ter mudado (ou o
 *   cadastro de um recurso/material pode ter sido inativado) entre os dois atos;
 * - **hash é prova, não checksum** (§5.3): gravado no envio, comparado na
 *   publicação; materialmente diferente ⇒ `409` e novo envio;
 * - **segregação de funções** (§5.6): quem envia não publica e quem envia não
 *   devolve. `403`, e a comparação é sempre com `submitted_by` gravado;
 * - **uma revisão de trabalho e uma publicada por modelo** (`R1-03`): garantido
 *   pelos índices `draft_guard`/`published_guard`, com o `409` traduzido da
 *   violação de unicidade em vez de virar `500`;
 * - **toda mutação é auditada**, dentro da transação e com antes/depois.
 *
 * A ordem de aquisição de trava é sempre **modelo → revisão** (§3.7). É o que
 * impede deadlock entre publicar e abrir a próxima revisão, que travam as duas
 * tabelas na mesma ordem.
 */
class ProductionModelPublicationService
{
    /**
     * Mensagem única da segregação: a mesma frase para publicar e para devolver.
     * Texto congelado — a tela e os testes leem esta string.
     */
    public const SEGREGATION_MESSAGE = 'A publicação e a devolução exigem um usuário diferente do solicitante.';

    /**
     * Modelo arquivado é histórico: nenhuma escrita, nenhuma transição.
     *
     * Alias — a mensagem tem **uma** origem (`ProductionModelService`), porque a
     * exclusão e as transições respondem a mesma frase e a tela exibe uma só.
     */
    public const ARCHIVED_READONLY_MESSAGE = ProductionModelService::ARCHIVED_LOCKED_MESSAGE;

    public const NO_PUBLISHED_REVISION_MESSAGE = 'O modelo ainda não possui revisão publicada.';

    public const DRAFT_REVISION_EXISTS_MESSAGE = 'Já existe um rascunho deste modelo. Continue a partir dele.';

    public const REVISION_IN_REVIEW_MESSAGE = 'Já existe uma revisão deste modelo em análise.';

    public const NOT_DRAFT_MESSAGE = 'Somente revisão em rascunho pode ser enviada para análise.';

    public const NOT_IN_REVIEW_MESSAGE = 'Somente revisão em análise pode ser publicada ou devolvida para rascunho.';

    public const CONTENT_CHANGED_MESSAGE = 'O conteúdo da revisão mudou depois do envio para análise. Envie novamente.';

    public const NOT_PUBLISHED_MODEL_MESSAGE = 'Somente modelo publicado pode ser suspenso.';

    public const NOT_SUSPENDED_MODEL_MESSAGE = 'Somente modelo suspenso pode ser retomado.';

    public function __construct(
        private readonly ProductionModelService $models,
        private readonly ProductionModelIntegrityService $integrity,
        private readonly ProductionModelContentHasher $hasher,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * `POST /production-models/{id}/revisions` — abre a próxima revisão em
     * rascunho, copiando o conteúdo da revisão publicada (§3.2).
     *
     * Não existe caminho para "revisão vazia": a nova revisão nasce do que está
     * publicado. `content_hash` nasce `null` porque o conteúdo ainda vai ser
     * editado — hash só existe do envio em diante (§5.3, `T-F2-01`).
     *
     * @return array{0: ProductionModel, 1: ProductionModelRevision}
     */
    public function createNextRevision(int $companyId, int $modelId, ?int $userId, Request $request): array
    {
        $revisionId = DB::transaction(function () use ($companyId, $modelId, $userId, $request): int {
            $model = $this->lockModel($companyId, $modelId);

            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_READONLY_MESSAGE);
            }

            if ($model->published_revision_id === null) {
                abort(409, self::NO_PUBLISHED_REVISION_MESSAGE);
            }

            // As duas vagas únicas do modelo: a de trabalho e a de análise não
            // podem estar ocupadas — nenhuma revisão nasce sem vaga livre.
            if ($this->revisionCount($model, ProductionModelRevision::STATUS_DRAFT) > 0) {
                abort(409, self::DRAFT_REVISION_EXISTS_MESSAGE);
            }

            if ($this->revisionCount($model, ProductionModelRevision::STATUS_IN_REVIEW) > 0) {
                abort(409, self::REVISION_IN_REVIEW_MESSAGE);
            }

            $source = ProductionModelRevision::query()
                ->where('company_id', $companyId)
                ->where('production_model_id', $model->id)
                ->find((int) $model->published_revision_id);

            if ($source === null) {
                abort(409, self::NO_PUBLISHED_REVISION_MESSAGE);
            }

            $nextNumber = (int) ProductionModelRevision::query()
                ->where('production_model_id', $model->id)
                ->max('revision_number') + 1;

            try {
                $revision = $this->models->insertRevision(
                    $model,
                    $nextNumber,
                    $this->contentOfRevision($source),
                    null,
                    null
                );
            } catch (QueryException $exception) {
                $this->abortOnGuardCollision($exception, $model);
            }

            $revision->load(['stages.resources', 'stages.materials', 'variables']);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.revision_created',
                $request,
                'production_model_revision',
                $revision->id,
                null,
                [
                    'model_id' => (int) $model->id,
                    'revision_number' => (int) $revision->revision_number,
                    'status' => ProductionModelRevision::STATUS_DRAFT,
                    'source_revision_id' => (int) $source->id,
                    'source_revision_number' => (int) $source->revision_number,
                ] + $this->contentCounts($revision)
            );

            return (int) $revision->id;
        });

        // Leitura **depois** do commit, no shape padrão do recurso
        // (`find`/`findRevision`): a resposta e o `GET` têm de ser idênticos.
        return [
            $this->models->find($companyId, $modelId),
            $this->models->findRevision($companyId, $modelId, $revisionId),
        ];
    }

    /**
     * `POST /production-models/{id}/revisions/{revisionId}/submit` (§5.4).
     *
     * `draft → in_review`, com integridade verificada e `content_hash` gravado
     * pelo **ponto único** `ProductionModelContentHasher::store()` (`F2-E-06`).
     *
     * A integridade roda sobre o conteúdo **gravado**: é o que o analista vai
     * julgar, e um rascunho incompleto não pode chegar à análise. O hash é
     * gravado depois do portão, para a revisão nunca ficar com hash de conteúdo
     * que não passou.
     *
     * @return array{0: ProductionModel, 1: ProductionModelRevision}
     */
    public function submit(
        int $companyId,
        int $modelId,
        int $revisionId,
        ?int $userId,
        Request $request
    ): array {
        DB::transaction(function () use ($companyId, $modelId, $revisionId, $userId, $request): void {
            $model = $this->lockModel($companyId, $modelId);

            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_READONLY_MESSAGE);
            }

            $revision = $this->lockRevision($companyId, $model, $revisionId);

            if (! $revision->isDraft()) {
                abort(409, self::NOT_DRAFT_MESSAGE);
            }

            $blockers = $this->integrity->evaluate($model, $revision);

            if ($blockers !== []) {
                throw new IntegrityBlockedException($blockers);
            }

            $hash = $this->hasher->store($model, $revision);

            $revision->fill([
                'status' => ProductionModelRevision::STATUS_IN_REVIEW,
                'draft_guard' => null,
                'submitted_at' => now(),
                'submitted_by' => $userId,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.submitted',
                $request,
                'production_model_revision',
                $revision->id,
                ['status' => ProductionModelRevision::STATUS_DRAFT],
                [
                    'status' => ProductionModelRevision::STATUS_IN_REVIEW,
                    'submitted_by' => $userId,
                    'content_hash' => $hash,
                ]
            );
        });

        return $this->readBack($companyId, $modelId, $revisionId);
    }

    /**
     * `POST /production-models/{id}/revisions/{revisionId}/publish` (§5.5).
     *
     * `in_review → published`, com três portões nesta ordem: **estado**,
     * **segregação** e **prova de conteúdo** (§3.5). Só depois deles a
     * integridade é reavaliada — publicar um conteúdo que apodreceu entre o
     * envio e a publicação (recurso inativado, material sem unidade) é o defeito
     * que esta ordem evita: o `409 content_changed` manda reenviar, e a
     * reavaliação pega o que mudou fora do payload.
     *
     * A revisão publicada anteriormente vira `archived` **antes** de a nova
     * ocupar a vaga, porque `uq_production_model_revisions_published_guard`
     * garante uma única publicada por modelo: ocupar primeiro violaria o índice.
     *
     * @return array{0: ProductionModel, 1: ProductionModelRevision}
     */
    public function publish(
        int $companyId,
        int $modelId,
        int $revisionId,
        ?int $userId,
        Request $request
    ): array {
        DB::transaction(function () use ($companyId, $modelId, $revisionId, $userId, $request): void {
            $model = $this->lockModel($companyId, $modelId);

            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_READONLY_MESSAGE);
            }

            $revision = $this->lockRevision($companyId, $model, $revisionId);

            if (! $revision->isInReview()) {
                abort(409, self::NOT_IN_REVIEW_MESSAGE);
            }

            // Valores anteriores capturados **antes** das escritas: `save()`
            // sincroniza o original do model, então `getOriginal()` depois da
            // escrita já devolveria o novo estado.
            $previousStatus = $model->status;
            $previousPublishedId = $model->published_revision_id === null
                ? null
                : (int) $model->published_revision_id;

            // Segregação de funções (§5.6): quem pediu a análise não decide.
            if ($revision->submitted_by === null || (int) $revision->submitted_by === (int) $userId) {
                throw new AuthorizationException(self::SEGREGATION_MESSAGE);
            }

            if (! $this->hasher->matches($model, $revision)) {
                abort(409, self::CONTENT_CHANGED_MESSAGE);
            }

            $blockers = $this->integrity->evaluate($model, $revision);

            if ($blockers !== []) {
                throw new IntegrityBlockedException($blockers);
            }

            $previous = ProductionModelRevision::query()
                ->where('company_id', $companyId)
                ->where('production_model_id', $model->id)
                ->where('status', ProductionModelRevision::STATUS_PUBLISHED)
                ->whereKeyNot($revision->id)
                ->lockForUpdate()
                ->first();

            if ($previous !== null) {
                $previous->forceFill([
                    'status' => ProductionModelRevision::STATUS_ARCHIVED,
                    'published_guard' => null,
                ])->save();
            }

            $revision->forceFill([
                'status' => ProductionModelRevision::STATUS_PUBLISHED,
                'published_guard' => 1,
                'published_at' => now(),
                'published_by' => $userId,
            ])->save();

            // Suspenso continua suspenso: publicar não é retomar. A retomada é
            // ato explícito (`PATCH .../status` com `published`).
            $model->forceFill([
                'published_revision_id' => (int) $revision->id,
                'status' => $model->isSuspended()
                    ? ProductionModel::STATUS_SUSPENDED
                    : ProductionModel::STATUS_PUBLISHED,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.published',
                $request,
                'production_model',
                $model->id,
                [
                    'published_revision_id' => $previousPublishedId,
                    'status' => $previousStatus,
                ],
                [
                    'published_revision_id' => (int) $revision->id,
                    'revision_number' => (int) $revision->revision_number,
                    'status' => $model->status,
                    'published_by' => $userId,
                    'content_hash' => $revision->content_hash,
                    'archived_revision_id' => $previous?->id !== null ? (int) $previous->id : null,
                ]
            );
        });

        return $this->readBack($companyId, $modelId, $revisionId);
    }

    /**
     * `POST /production-models/{id}/revisions/{revisionId}/reject` (§5.4).
     *
     * `in_review → draft`, devolvendo a revisão a quem enviou. A vaga de
     * análise é liberada (`draft_guard` volta a `1`) e a prova de conteúdo é
     * **mantida** (§2.5, `I-R6`): `content_hash` continua gravado, porque o
     * conteúdo analisado é exatamente o que volta para a mão do autor — apagar a
     * prova destruiria a rastreabilidade do que foi julgado e obrigaria um novo
     * envio só para reconstruí-la. Quem alterar o conteúdo depois invalida a
     * prova pelo caminho normal: o próximo `submit` regrava o hash
     * (`F2-E-06`), e um `publish` com hash defasado recusa por
     * `content_changed`.
     *
     * `submitted_by`/`submitted_at` voltam a `null` porque o próximo envio os
     * regrava; quem enviou e quem devolveu ficam na auditoria, que é imutável.
     */
    public function reject(
        int $companyId,
        int $modelId,
        int $revisionId,
        string $reason,
        ?int $userId,
        Request $request
    ): array {
        DB::transaction(function () use ($companyId, $modelId, $revisionId, $reason, $userId, $request): void {
            $model = $this->lockModel($companyId, $modelId);

            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_READONLY_MESSAGE);
            }

            $revision = $this->lockRevision($companyId, $model, $revisionId);

            if (! $revision->isInReview()) {
                abort(409, self::NOT_IN_REVIEW_MESSAGE);
            }

            if ($revision->submitted_by === null || (int) $revision->submitted_by === (int) $userId) {
                throw new AuthorizationException(self::SEGREGATION_MESSAGE);
            }

            $previousRequester = (int) $revision->submitted_by;
            $preservedHash = $revision->content_hash;

            try {
                $revision->forceFill([
                    'status' => ProductionModelRevision::STATUS_DRAFT,
                    'draft_guard' => 1,
                    'submitted_at' => null,
                    'submitted_by' => null,
                ])->save();
            } catch (QueryException $exception) {
                $this->abortOnGuardCollision($exception, $model);
            }

            $this->auditLogService->log(
                $userId,
                $companyId,
                'production_model.rejected',
                $request,
                'production_model_revision',
                $revision->id,
                [
                    'status' => ProductionModelRevision::STATUS_IN_REVIEW,
                    'submitted_by' => $previousRequester,
                ],
                [
                    'status' => ProductionModelRevision::STATUS_DRAFT,
                    'reason' => $reason,
                    'rejected_by' => $userId,
                    'content_hash' => $preservedHash,
                ]
            );
        });

        return $this->readBack($companyId, $modelId, $revisionId);
    }

    /**
     * `PATCH /production-models/{id}/status` (§2.6) — suspender, retomar e
     * arquivar.
     *
     * São as **únicas** transições manuais de estado do modelo. Suspender exige
     * modelo publicado (suspender rascunho não significa nada); retomar exige
     * suspenso e volta a `published`, nunca a outro estado; arquivar é o único
     * caminho de saída definitivo e é irreversível, por isso pede motivo
     * (`D-F2-05`) — e a rota não recusa arquivamento de modelo já arquivado com
     * `409` para não transformar repetição em erro, mas a checagem de
     * `isArchived()` acima já devolve `409` antes disso: arquivar de novo é
     * recusado como qualquer outra escrita em modelo histórico.
     */
    public function changeStatus(
        int $companyId,
        int $modelId,
        string $status,
        ?string $reason,
        ?int $userId,
        Request $request
    ): ProductionModel {
        DB::transaction(function () use ($companyId, $modelId, $status, $reason, $userId, $request): void {
            $model = $this->lockModel($companyId, $modelId);

            if ($model->isArchived()) {
                abort(409, self::ARCHIVED_READONLY_MESSAGE);
            }

            $previousStatus = $model->status;

            if ($status === ProductionModel::STATUS_SUSPENDED) {
                if ($model->published_revision_id === null) {
                    abort(409, self::NO_PUBLISHED_REVISION_MESSAGE);
                }

                // Comparação **de situação**: `isPublished()` responde "tem
                // revisão publicada" (o suspenso também tem), então suspender
                // exige o estado `published` de fato.
                if ($model->status !== ProductionModel::STATUS_PUBLISHED) {
                    abort(409, self::NOT_PUBLISHED_MODEL_MESSAGE);
                }

                $model->forceFill([
                    'status' => ProductionModel::STATUS_SUSPENDED,
                    'suspended_at' => now(),
                    'suspended_by' => $userId,
                ])->save();

                $action = 'production_model.suspended';
            } elseif ($status === ProductionModel::STATUS_PUBLISHED) {
                if (! $model->isSuspended()) {
                    abort(409, self::NOT_SUSPENDED_MODEL_MESSAGE);
                }

                $model->forceFill([
                    'status' => ProductionModel::STATUS_PUBLISHED,
                    'suspended_at' => null,
                    'suspended_by' => null,
                ])->save();

                $action = 'production_model.resumed';
            } else {
                $model->forceFill([
                    'status' => ProductionModel::STATUS_ARCHIVED,
                    'archived_at' => now(),
                    'archived_by' => $userId,
                ])->save();

                $action = 'production_model.archived';
            }

            $this->auditLogService->log(
                $userId,
                $companyId,
                $action,
                $request,
                'production_model',
                $model->id,
                ['status' => $previousStatus],
                [
                    'status' => $model->status,
                    'published_revision_id' => $model->published_revision_id === null
                        ? null
                        : (int) $model->published_revision_id,
                    'reason' => $reason,
                ]
            );
        });

        return $this->models->find($companyId, $modelId);
    }

    /**
     * `GET /production-models/{id}/integrity` (§4.6) — o mesmo portão do envio e
     * da publicação, exposto para a tela mostrar **antes** de tentar.
     *
     * Sem `revisionId`, resolve a revisão viva na ordem do contrato: a que está
     * em análise, senão o rascunho mais recente, senão a publicada. Devolver a
     * lista com `path` é o que permite à interface abrir o campo culpado — uma
     * mensagem genérica obrigaria o usuário a procurar o problema.
     *
     * **Modelo arquivado responde `200`** (§2.10 linha 402): o diagnóstico é
     * leitura, e o arquivamento congela **escrita**, não consulta. Recusar aqui
     * faria a tela tratar "histórico" como erro e esconderia a última fotografia
     * de integridade de um modelo que já foi publicado.
     *
     * @return array<string, mixed>
     */
    public function integrity(int $companyId, int $modelId, ?int $revisionId): array
    {
        $model = ProductionModel::query()->forCompany($companyId)->find($modelId);

        if ($model === null) {
            abort(404, 'Modelo produtivo não encontrado.');
        }

        $revision = null;

        if ($revisionId !== null) {
            $revision = ProductionModelRevision::query()
                ->where('company_id', $companyId)
                ->where('production_model_id', $model->id)
                ->find($revisionId);

            if ($revision === null) {
                abort(404, 'Revisão do modelo não encontrada.');
            }
        } else {
            $revision = $this->liveRevision($model);
        }

        $blockers = $this->integrity->evaluate(
            $model,
            $revision ?? new ProductionModelRevision()
        );

        return [
            'model_id' => (int) $model->id,
            'revision_id' => $revision?->id === null ? null : (int) $revision->id,
            'revision_number' => $revision?->revision_number === null ? null : (int) $revision->revision_number,
            'revision_status' => $revision?->status,
            'ready' => $blockers === [],
            'blockers' => $blockers,
        ];
    }

    /**
     * Revisão "viva" para a consulta de integridade sem `revisionId`.
     */
    private function liveRevision(ProductionModel $model): ?ProductionModelRevision
    {
        $order = [
            ProductionModelRevision::STATUS_IN_REVIEW,
            ProductionModelRevision::STATUS_DRAFT,
            ProductionModelRevision::STATUS_PUBLISHED,
        ];

        foreach ($order as $status) {
            $found = ProductionModelRevision::query()
                ->where('production_model_id', $model->id)
                ->where('status', $status)
                ->orderByDesc('revision_number')
                ->first();

            if ($found !== null) {
                return $found;
            }
        }

        return null;
    }

    /**
     * Traduz o payload de conteúdo de uma revisão para o formato que
     * `ProductionModelService::insertRevision()` consome (o mesmo do `PUT`).
     *
     * É a **única** forma de clonar conteúdo: a cópia usa as mesmas colunas que a
     * escrita HTTP, então um campo novo no `PUT` obriga a aparecer aqui — não há
     * lista paralela de colunas para envelhecer.
     *
     * @return array<string, mixed>
     */
    private function contentOfRevision(ProductionModelRevision $revision): array
    {
        $revision->load(['stages.resources', 'stages.materials', 'variables']);

        return [
            'base_quantity' => $revision->base_quantity,
            'base_unit' => $revision->base_unit,
            'notes' => $revision->notes,
            'stages' => $revision->stages
                ->map(fn (ProductionModelStage $stage): array => [
                    'productive_operation_id' => (int) $stage->productive_operation_id,
                    'label' => $stage->label,
                    'setup_time_minutes' => $stage->setup_time_minutes,
                    'setup_cost' => $stage->setup_cost,
                    'setup_cost_mode' => $stage->setup_cost_mode,
                    'run_time_minutes' => $stage->run_time_minutes,
                    'is_parallelizable' => (bool) $stage->is_parallelizable,
                    'is_outsourced' => (bool) $stage->is_outsourced,
                    'outsourced_cost_basis' => $stage->outsourced_cost_basis,
                    'outsourced_supplier_name' => $stage->outsourced_supplier_name,
                    'notes' => $stage->notes,
                    'resources' => $stage->resources
                        ->map(fn (ProductionModelStageResource $resource): array => [
                            'productive_resource_id' => (int) $resource->productive_resource_id,
                            'quantity' => $resource->quantity,
                            'is_primary' => (bool) $resource->is_primary,
                            'notes' => $resource->notes,
                        ])
                        ->values()
                        ->all(),
                    'materials' => $stage->materials
                        ->map(fn (ProductionModelStageMaterial $material): array => [
                            'material_id' => (int) $material->material_id,
                            'consumption_mode' => $material->consumption_mode,
                            'quantity' => $material->quantity,
                            'unit' => $material->unit,
                            'material_unit_factor' => $material->material_unit_factor,
                            'base_unit_factor' => $material->base_unit_factor,
                            'waste_percent' => $material->waste_percent,
                            'notes' => $material->notes,
                        ])
                        ->values()
                        ->all(),
                ])
                ->values()
                ->all(),
            'variables' => $revision->variables
                ->map(fn (ProductionModelVariable $variable): array => [
                    'name' => $variable->name,
                    'value_type' => $variable->value_type,
                    'suggested_value' => $variable->suggested_value,
                    'unit' => $variable->unit,
                    'position' => (int) $variable->position,
                    'notes' => $variable->notes,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * Contadores de conteúdo para a auditoria (o mesmo resumo que a listagem
     * mostra), sem consulta nova: a revisão chega com as relações carregadas.
     *
     * @return array<string, int>
     */
    private function contentCounts(ProductionModelRevision $revision): array
    {
        $stages = $revision->stages;

        return [
            'stages_count' => $stages->count(),
            'resources_count' => (int) $stages->sum(
                static fn (ProductionModelStage $stage): int => $stage->resources->count()
            ),
            'materials_count' => (int) $stages->sum(
                static fn (ProductionModelStage $stage): int => $stage->materials->count()
            ),
            'variables_count' => $revision->variables->count(),
        ];
    }

    /**
     * Leitura de resposta: mesma forma do `GET /{id}` e do `GET /revisions/{id}`.
     *
     * As transições devolvem o recurso pelo **mesmo caminho que a leitura**
     * (`ProductionModelService::find()`/`findRevision()`), e não pela instância
     * manipulada dentro da transação — assim a resposta nunca mostra um estado
     * que o `GET` seguinte não reproduz.
     *
     * @return array{0: ProductionModel, 1: ProductionModelRevision}
     */
    private function readBack(int $companyId, int $modelId, int $revisionId): array
    {
        return [
            $this->models->find($companyId, $modelId),
            $this->models->findRevision($companyId, $modelId, $revisionId),
        ];
    }

    /**
     * Trava o modelo da empresa. Sempre a **primeira** trava da transação
     * (§3.7): adquirir revisão antes do modelo inverteria a ordem em relação a
     * `createNextRevision` e abriria deadlock.
     */
    private function lockModel(int $companyId, int $modelId): ProductionModel
    {
        $model = ProductionModel::query()
            ->forCompany($companyId)
            ->lockForUpdate()
            ->find($modelId);

        if ($model === null) {
            abort(404, 'Modelo produtivo não encontrado.');
        }

        return $model;
    }

    /**
     * Trava a revisão **já** validada como pertencente ao modelo e à empresa:
     * as três condições vão na consulta, então revisão de outro modelo ou de
     * outra empresa é `404` e não vaza existência.
     */
    private function lockRevision(int $companyId, ProductionModel $model, int $revisionId): ProductionModelRevision
    {
        $revision = ProductionModelRevision::query()
            ->where('company_id', $companyId)
            ->where('production_model_id', $model->id)
            ->lockForUpdate()
            ->find($revisionId);

        if ($revision === null) {
            abort(404, 'Revisão do modelo não encontrada.');
        }

        return $revision;
    }

    private function revisionCount(ProductionModel $model, string $status): int
    {
        return (int) ProductionModelRevision::query()
            ->where('production_model_id', $model->id)
            ->where('status', $status)
            ->count();
    }

    /**
     * Traduz a violação das vagas únicas em `409` legível.
     *
     * O índice parcial (`draft_guard`/`published_guard`) está certo; o que
     * faltava era a resposta. Sem esta tradução, duas requisições simultâneas de
     * envio cairiam em `500` de constraint — e o cliente não teria como saber
     * que basta continuar da revisão existente. Qualquer outro `23000` também
     * vira `409` porque, com as vagas já verificadas acima, só um índice dessas
     * duas colunas pode colidir aqui.
     */
    private function abortOnGuardCollision(QueryException $exception, ProductionModel $model): never
    {
        if ((string) ($exception->errorInfo[0] ?? '') !== '23000') {
            throw $exception;
        }

        if ($this->revisionCount($model, ProductionModelRevision::STATUS_DRAFT) > 0) {
            abort(409, self::DRAFT_REVISION_EXISTS_MESSAGE);
        }

        if ($this->revisionCount($model, ProductionModelRevision::STATUS_IN_REVIEW) > 0) {
            abort(409, self::REVISION_IN_REVIEW_MESSAGE);
        }

        abort(409, self::DRAFT_REVISION_EXISTS_MESSAGE);
    }
}
