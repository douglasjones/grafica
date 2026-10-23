<?php

namespace App\Modules\Materials\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Materials\Presenters\MaterialCategoryPresenter;
use App\Modules\Materials\Requests\MaterialCategoryIndexRequest;
use App\Modules\Materials\Requests\StoreMaterialCategoryRequest;
use App\Modules\Materials\Requests\UpdateMaterialCategoryRequest;
use App\Modules\Materials\Requests\UpdateMaterialCategoryStatusRequest;
use App\Modules\Materials\Services\MaterialCategoryService;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-BASE-01 §4 — endpoints das categorias de materiais/insumos.
 *
 * O `company_id` NUNCA vem do payload: é resolvido pelo `CompanyContext`
 * (middleware `company.context`) e aplicado em todas as consultas do serviço.
 * Não existe rota de exclusão: categorias apenas são ativadas/inativadas.
 */
class MaterialCategoryController extends Controller
{
    private const MODULE_SLUG = 'productive.material_categories';

    public function __construct(
        private readonly MaterialCategoryService $categoryService,
        private readonly MaterialCategoryPresenter $categoryPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(MaterialCategoryIndexRequest $request): JsonResponse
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

    public function store(StoreMaterialCategoryRequest $request): JsonResponse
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
            'message' => 'Categoria de material cadastrada com sucesso.',
        ], 201);
    }

    public function update(UpdateMaterialCategoryRequest $request, int $id): JsonResponse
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
            'message' => 'Categoria de material atualizada com sucesso.',
        ]);
    }

    public function updateStatus(UpdateMaterialCategoryStatusRequest $request, int $id): JsonResponse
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
                ? 'Categoria de material ativada com sucesso.'
                : 'Categoria de material inativada com sucesso.',
        ]);
    }

    /**
     * Habilidades do usuário autenticado neste módulo.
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
