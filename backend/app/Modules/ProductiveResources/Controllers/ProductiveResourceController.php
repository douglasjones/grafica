<?php

namespace App\Modules\ProductiveResources\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\ProductiveResources\Presenters\ProductiveResourceCostHistoryPresenter;
use App\Modules\ProductiveResources\Presenters\ProductiveResourcePresenter;
use App\Modules\ProductiveResources\Requests\ProductiveResourceCostHistoryIndexRequest;
use App\Modules\ProductiveResources\Requests\ProductiveResourceIndexRequest;
use App\Modules\ProductiveResources\Requests\StoreProductiveResourceRequest;
use App\Modules\ProductiveResources\Requests\UpdateProductiveResourceRequest;
use App\Modules\ProductiveResources\Requests\UpdateProductiveResourceStatusRequest;
use App\Modules\ProductiveResources\Services\ProductiveResourceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-BASE-02 §4 — endpoints dos recursos produtivos (máquinas e
 * equipamentos).
 *
 * O `company_id` NUNCA vem do payload: é resolvido pelo `CompanyContext`
 * (middleware `company.context`) e aplicado em todas as consultas do serviço.
 * Não existe rota de exclusão: recursos apenas são ativados/inativados.
 */
class ProductiveResourceController extends Controller
{
    private const MODULE_SLUG = 'productive.resources';

    public function __construct(
        private readonly ProductiveResourceService $resourceService,
        private readonly ProductiveResourcePresenter $resourcePresenter,
        private readonly ProductiveResourceCostHistoryPresenter $costHistoryPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(ProductiveResourceIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->resourceService->paginate($companyId, $request->validated());

        return response()->json($this->resourcePresenter->paginated($paginator));
    }

    /**
     * Lista enxuta de recursos ativos para seletores de formulário.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->resourcePresenter->collection($this->resourceService->activeOptions($companyId)),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->resourcePresenter->toArray($this->resourceService->find($companyId, $id)),
        ]);
    }

    public function store(StoreProductiveResourceRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $resource = $this->resourceService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->resourcePresenter->toArray($resource),
            'message' => 'Recurso produtivo cadastrado com sucesso.',
        ], 201);
    }

    public function update(UpdateProductiveResourceRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $resource = $this->resourceService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->resourcePresenter->toArray($resource),
            'message' => 'Recurso produtivo atualizado com sucesso.',
        ]);
    }

    public function updateStatus(UpdateProductiveResourceStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $resource = $this->resourceService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->resourcePresenter->toArray($resource),
            'message' => $resource->isActive()
                ? 'Recurso produtivo ativado com sucesso.'
                : 'Recurso produtivo inativado com sucesso.',
        ]);
    }

    /**
     * Histórico de custo do recurso (append-only), do mais recente ao mais
     * antigo. O recurso é sempre validado contra a empresa atual.
     */
    public function costHistory(ProductiveResourceCostHistoryIndexRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->resourceService->costHistory($companyId, $id, $request->validated());

        return response()->json($this->costHistoryPresenter->paginated($paginator));
    }

    /**
     * Habilidades do usuário autenticado neste módulo — usadas pela interface
     * para esconder ações não permitidas (a autorização real é do middleware).
     */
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

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
