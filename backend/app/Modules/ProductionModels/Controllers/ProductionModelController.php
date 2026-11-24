<?php

namespace App\Modules\ProductionModels\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\ProductionModels\Presenters\ProductionModelPresenter;
use App\Modules\ProductionModels\Requests\PromoteTechnicalSheetRequest;
use App\Modules\ProductionModels\Requests\StoreProductionModelRequest;
use App\Modules\ProductionModels\Requests\UpdateProductionModelRequest;
use App\Modules\ProductionModels\Requests\UpdateProductionModelRevisionRequest;
use App\Modules\ProductionModels\Services\ProductionModelPromotionService;
use App\Modules\ProductionModels\Services\ProductionModelService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * SPEC GRAF-FT-MODELO-F1 §5.5 — 9 ações do modelo produtivo.
 *
 * O controller **não** decide nada de negócio: valida na request, delega ao
 * serviço e apresenta com o presenter. Não há cálculo, não há derivção de
 * `status` e não há escrita fora da transação do serviço (§5.10).
 *
 * Permissão: `productive.technical_sheets` — nenhum slug novo (`E-03`). Quem
 * administra fichas administra modelos, e a autorização real é do middleware
 * `module.permission`; `permissions()` só espelha as habilidades do usuário
 * para a tela esconder ação sem tentar e receber `403` (§5.2.1).
 */
class ProductionModelController extends Controller
{
    private const MODULE_SLUG = 'productive.technical_sheets';

    public function __construct(
        private readonly ProductionModelService $modelService,
        private readonly ProductionModelPromotionService $promotionService,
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

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
