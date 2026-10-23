<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\CatalogCategoryPresenter;
use App\Modules\Commercial\Requests\CatalogCategoryIndexRequest;
use App\Modules\Commercial\Requests\StoreCatalogCategoryRequest;
use App\Modules\Commercial\Requests\UpdateCatalogCategoryRequest;
use App\Modules\Commercial\Requests\UpdateCatalogCategoryStatusRequest;
use App\Modules\Commercial\Services\CatalogCategoryService;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-COM-02 §4 — endpoints das categorias do catálogo comercial.
 *
 * O `company_id` NUNCA vem do payload: é resolvido pelo `CompanyContext`
 * (middleware `company.context`) e aplicado em todas as consultas do serviço.
 * Não existe rota de exclusão: categorias apenas são ativadas/inativadas.
 */
class CatalogCategoryController extends Controller
{
    public function __construct(
        private readonly CatalogCategoryService $categoryService,
        private readonly CatalogCategoryPresenter $categoryPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(CatalogCategoryIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->categoryService->paginate($companyId, $request->validated());

        return response()->json($this->categoryPresenter->paginated($paginator));
    }

    /**
     * Lista enxuta de categorias ativas para seletores de formulário.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->categoryPresenter->collection($this->categoryService->activeOptions($companyId)),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->categoryPresenter->toArray($this->categoryService->find($companyId, $id)),
        ]);
    }

    public function store(StoreCatalogCategoryRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $category = $this->categoryService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->categoryPresenter->toArray($category),
            'message' => 'Categoria cadastrada com sucesso.',
        ], 201);
    }

    public function update(UpdateCatalogCategoryRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $category = $this->categoryService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->categoryPresenter->toArray($category),
            'message' => 'Categoria atualizada com sucesso.',
        ]);
    }

    public function updateStatus(UpdateCatalogCategoryStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $category = $this->categoryService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->categoryPresenter->toArray($category),
            'message' => $category->isActive()
                ? 'Categoria ativada com sucesso.'
                : 'Categoria inativada com sucesso.',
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
                && $this->permissionService->hasPermission($companyId, $groupId, 'commercial.categories', $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
