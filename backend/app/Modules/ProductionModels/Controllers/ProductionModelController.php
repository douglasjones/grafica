<?php

namespace App\Modules\ProductionModels\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\ProductionModels\Models\ProductionModel;
use App\Modules\ProductionModels\Presenters\ProductionModelPresenter;
use App\Modules\ProductionModels\Requests\ChangeProductionModelStatusRequest;
use App\Modules\ProductionModels\Requests\PromoteTechnicalSheetRequest;
use App\Modules\ProductionModels\Requests\RejectProductionModelRevisionRequest;
use App\Modules\ProductionModels\Requests\StoreProductionModelRequest;
use App\Modules\ProductionModels\Requests\UpdateProductionModelRequest;
use App\Modules\ProductionModels\Requests\UpdateProductionModelRevisionRequest;
use App\Modules\ProductionModels\Services\ProductionModelPromotionService;
use App\Modules\ProductionModels\Services\ProductionModelPublicationService;
use App\Modules\ProductionModels\Services\ProductionModelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5 — 9 ações do modelo produtivo.
 *
 * SPEC GRAF-FT-MODELO-F2 §6.1 — mais 6: abrir revisão, enviar para análise,
 * publicar, devolver, mudar estado e consultar integridade.
 *
 * O controller **não** decide nada de negócio: valida na request, delega ao
 * serviço e apresenta com o presenter. Não há cálculo, não há derivção de
 * `status` e não há escrita fora da transação do serviço (§5.10).
 *
 * Permissão: `productive.technical_sheets` — nenhum slug novo (`E-03`). Quem
 * administra fichas administra modelos, e a autorização real é do middleware
 * `module.permission`; `permissions()` só espelha as habilidades do usuário
 * para a tela esconder ação sem tentar e receber `403` (§5.2.1). Publicar e
 * devolver exigem `update` **e** segregação de quem enviou (o serviço responde
 * `403`).
 */
class ProductionModelController extends Controller
{
    private const MODULE_SLUG = 'productive.technical_sheets';

    public function __construct(
        private readonly ProductionModelService $modelService,
        private readonly ProductionModelPromotionService $promotionService,
        private readonly ProductionModelPublicationService $publicationService,
        private readonly ProductionModelPresenter $presenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json(
            $this->presenter->paginated(
                $this->modelService->paginate($companyId, [
                    'search' => $request->query('search'),
                    'status' => $request->query('status'),
                    'productive_process_id' => $request->query('productive_process_id'),
                    'sort' => $request->query('sort'),
                    'direction' => $request->query('direction'),
                    'per_page' => $request->query('per_page'),
                ])
            )
        );
    }

    /**
     * Seletor da F4 — **só** modelo com publicação (§5.5). Vazio na F1.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->modelService->options($companyId)
                ->map(fn ($model) => $this->presenter->option($model))
                ->values()
                ->all(),
        ]);
    }

    public function permissions(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);
        $groupId = (int) $request->user()?->group_id;

        $abilities = [];

        foreach (['view', 'create', 'update', 'delete'] as $ability) {
            $abilities[$ability] = $groupId > 0
                && $this->permissionService->hasPermission($companyId, $groupId, self::MODULE_SLUG, $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->presenter->detail($this->modelService->find($companyId, $id)),
        ]);
    }

    public function store(StoreProductionModelRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $model = $this->modelService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->detail($model),
            'message' => 'Modelo produtivo cadastrado com sucesso.',
        ], 201);
    }

    /**
     * Cabeçalho do modelo (`PATCH` semântico por `PUT`, §5.5). Conteúdo de
     * etapa **não** passa por aqui: é da revisão.
     */
    public function update(UpdateProductionModelRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $model = $this->modelService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->detail($model),
            'message' => 'Modelo produtivo atualizado com sucesso.',
        ]);
    }

    /**
     * Substituição **total** do conteúdo do rascunho (`E-08`, §5.6).
     */
    public function updateRevision(UpdateProductionModelRevisionRequest $request, int $id, int $revisionId): JsonResponse
    {
        $companyId = $this->companyId($request);

        [$model, $revision] = $this->modelService->replaceRevisionContent(
            $companyId,
            $id,
            $revisionId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->revisionEnvelope($model, $revision),
            'message' => 'Rascunho do modelo salvo com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): Response
    {
        $companyId = $this->companyId($request);

        $this->modelService->delete(
            $companyId,
            $id,
            $request->user()?->id,
            $request
        );

        return response()->noContent();
    }

    /**
     * `from-technical-sheet` (§5.4) — caminho de entrada do recurso.
     *
     * `POST` porque cria modelo + revisão 1 numa transação, e a leitura da ficha
     * não muda de estado; respondemos `201` com o mesmo envelope do `POST`.
     */
    public function promote(PromoteTechnicalSheetRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $model = $this->promotionService->promote(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->detail($model),
            'message' => 'Modelo produtivo criado a partir da ficha técnica.',
        ], 201);
    }

    /**
     * `POST /production-models/{id}/revisions` (§5.3) — abre a próxima revisão em
     * rascunho, copiando o conteúdo da publicada.
     *
     * `201` porque cria recurso; a resposta usa o **mesmo** envelope de
     * `GET /revisions/{id}`, para a tela trocar de contexto sem nova leitura.
     */
    public function storeRevision(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        [$model, $revision] = $this->publicationService->createNextRevision(
            $companyId,
            $id,
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->revisionEnvelope($model, $revision),
            'message' => 'Nova revisão aberta em rascunho.',
        ], 201);
    }

    /**
     * `POST /production-models/{id}/revisions/{revisionId}/submit` (§5.4).
     *
     * Integridade reprovada responde `422` pela própria exceção
     * (`IntegrityBlockedException::render`), sem `try/catch` aqui.
     *
     * O `200` é aditivo (§2.8, errata aprovada): além do envelope da revisão, o
     * `data.integrity` devolve o resultado do portão que **acabou** de aprovar —
     * `ready: true` e lista vazia. O serviço só chega aqui depois de
     * `ProductionModelIntegrityService::evaluate` retornar zero bloqueios, na
     * mesma transação que gravou a prova; recomputar fora dela poderia devolver
     * um resultado diferente do que autorizou o avanço.
     */
    public function submitRevision(Request $request, int $id, int $revisionId): JsonResponse
    {
        $companyId = $this->companyId($request);

        [$model, $revision] = $this->publicationService->submit(
            $companyId,
            $id,
            $revisionId,
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->revisionEnvelope($model, $revision, [
                'ready' => true,
                'blockers' => [],
            ]),
            'message' => 'Revisão enviada para análise.',
        ]);
    }

    /**
     * `POST /production-models/{id}/revisions/{revisionId}/publish` (§5.5).
     *
     * Três `409` possíveis antes do sucesso — estado, conteúdo alterado — mais o
     * `422` de integridade e o `403` de segregação; todos vêm do serviço com
     * mensagem própria, porque a tela precisa saber **o que** fazer em seguida.
     *
     * A resposta é o **`detail()` do modelo** (§2.4 linha 258), não o envelope da
     * revisão: publicar promove a revisão e rebaixa a anterior para `archived`
     * (§2.7), e é o estado do **modelo** — `status`, `published_revision_id`,
     * `working_revision_id`, `in_review_revision_id` — que muda junto. Devolver
     * só a revisão obrigaria a tela a refazer o `GET /{id}` para descobrir a nova
     * situação das outras.
     */
    public function publishRevision(Request $request, int $id, int $revisionId): JsonResponse
    {
        $companyId = $this->companyId($request);

        [$model] = $this->publicationService->publish(
            $companyId,
            $id,
            $revisionId,
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->detail($model),
            'message' => 'Revisão publicada com sucesso.',
        ]);
    }

    /**
     * `POST /production-models/{id}/revisions/{revisionId}/reject` (§2.5) —
     * devolve para rascunho com motivo obrigatório.
     */
    public function rejectRevision(RejectProductionModelRevisionRequest $request, int $id, int $revisionId): JsonResponse
    {
        $companyId = $this->companyId($request);

        [$model, $revision] = $this->publicationService->reject(
            $companyId,
            $id,
            $revisionId,
            (string) $request->validated('reason'),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->presenter->revisionEnvelope($model, $revision),
            'message' => 'Revisão devolvida para correção.',
        ]);
    }

    /**
     * `PATCH /production-models/{id}/status` (§2.6) — suspender, retomar e
     * arquivar. A mensagem acompanha a transição: a tela confirma o que
     * aconteceu, não um "atualizado com sucesso" genérico.
     */
    public function changeStatus(ChangeProductionModelStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);
        $status = (string) $request->validated('status');

        $model = $this->publicationService->changeStatus(
            $companyId,
            $id,
            $status,
            $request->validated('reason') !== null ? (string) $request->validated('reason') : null,
            $request->user()?->id,
            $request
        );

        $messages = [
            ProductionModel::STATUS_SUSPENDED => 'Modelo suspenso. A publicação anterior fica indisponível para uso.',
            ProductionModel::STATUS_PUBLISHED => 'Modelo retomado. A revisão publicada volta a valer.',
            ProductionModel::STATUS_ARCHIVED => 'Modelo arquivado. Ele fica apenas como histórico.',
        ];

        return response()->json([
            'data' => $this->presenter->detail($model),
            'message' => $messages[$status] ?? 'Estado do modelo alterado.',
        ]);
    }

    /**
     * `GET /production-models/{id}/integrity` (§4.6) — diagnóstico, **não**
     * decisão: responde `200` com `ready`/`blockers` mesmo quando há bloqueio,
     * porque consultar não é tentar avançar. O `422` fica no `submit`/`publish`.
     */
    public function integrity(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);
        $rawRevisionId = $request->query('revision_id');

        $revisionId = null;

        if ($rawRevisionId !== null && $rawRevisionId !== '') {
            if (! is_numeric($rawRevisionId)) {
                throw ValidationException::withMessages([
                    'revision_id' => 'O identificador da revisão deve ser numérico.',
                ]);
            }

            $revisionId = (int) $rawRevisionId;
        }

        return response()->json([
            'data' => $this->publicationService->integrity($companyId, $id, $revisionId),
        ]);
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
