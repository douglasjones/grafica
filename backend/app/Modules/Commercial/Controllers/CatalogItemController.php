<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\CatalogCategoryPresenter;
use App\Modules\Commercial\Presenters\CatalogItemPresenter;
use App\Modules\Commercial\Requests\CatalogItemIndexRequest;
use App\Modules\Commercial\Requests\StoreCatalogItemRequest;
use App\Modules\Commercial\Requests\UpdateCatalogItemRequest;
use App\Modules\Commercial\Requests\UpdateCatalogItemStatusRequest;
use App\Modules\Commercial\Services\CatalogCategoryService;
use App\Modules\Commercial\Services\CatalogItemService;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-COM-02 §4 — endpoints do catálogo comercial.
 *
 * O `company_id` NUNCA vem do payload: é resolvido pelo `CompanyContext` e
 * aplicado em todas as consultas do serviço. Não existe rota de exclusão:
 * itens apenas são ativados/inativados.
 */
class CatalogItemController extends Controller
{
    public function __construct(
        private readonly CatalogItemService $itemService,
        private readonly CatalogCategoryService $categoryService,
        private readonly CatalogItemPresenter $itemPresenter,
        private readonly CatalogCategoryPresenter $categoryPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(CatalogItemIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->itemService->paginate($companyId, $request->validated());

        return response()->json($this->itemPresenter->paginated($paginator));
    }

    /**
     * Dados auxiliares do formulário de item: categorias ativas da empresa.
     *
     * Fica sob a permissão de `commercial.catalog` para que um perfil que opere
     * o catálogo não precise, obrigatoriamente, da permissão de categorias.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => [
                'categories' => $this->categoryPresenter->collection(
                    $this->categoryService->activeOptions($companyId)
                ),
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->itemPresenter->toArray($this->itemService->find($companyId, $id)),
        ]);
    }

    public function store(StoreCatalogItemRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $item = $this->itemService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->itemPresenter->toArray($item),
            'message' => 'Item de catálogo cadastrado com sucesso.',
        ], 201);
    }

    public function update(UpdateCatalogItemRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $item = $this->itemService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->itemPresenter->toArray($item),
            'message' => 'Item de catálogo atualizado com sucesso.',
        ]);
    }

    public function updateStatus(UpdateCatalogItemStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $item = $this->itemService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->itemPresenter->toArray($item),
            'message' => $item->isActive()
                ? 'Item de catálogo ativado com sucesso.'
                : 'Item de catálogo inativado com sucesso.',
        ]);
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
                && $this->permissionService->hasPermission($companyId, $groupId, 'commercial.catalog', $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
