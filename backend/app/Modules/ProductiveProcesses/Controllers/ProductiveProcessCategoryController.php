<?php

namespace App\Modules\ProductiveProcesses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\ProductiveProcesses\Presenters\ProductiveProcessCategoryPresenter;
use App\Modules\ProductiveProcesses\Requests\ProductiveProcessCategoryIndexRequest;
use App\Modules\ProductiveProcesses\Requests\StoreProductiveProcessCategoryRequest;
use App\Modules\ProductiveProcesses\Requests\UpdateProductiveProcessCategoryRequest;
use App\Modules\ProductiveProcesses\Requests\UpdateProductiveProcessCategoryStatusRequest;
use App\Modules\ProductiveProcesses\Services\ProductiveProcessCategoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-BASE-03 §4.1 — endpoints das categorias de processo.
 *
 * A categoria organiza o cadastro de processos (ex.: Impressão, Acabamento) e
 * não possui permissão própria: opera sob `productive.processes`. O
 * `company_id` NUNCA vem do payload, é resolvido pelo `CompanyContext`. Não
 * existe rota de exclusão — a categoria apenas é ativada/inativada.
 */
class ProductiveProcessCategoryController extends Controller
{
    private const MODULE_SLUG = 'productive.processes';

    public function __construct(
        private readonly ProductiveProcessCategoryService $categoryService,
        private readonly ProductiveProcessCategoryPresenter $categoryPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(ProductiveProcessCategoryIndexRequest $request): JsonResponse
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
            'data' => $this->categoryPresenter->options($this->categoryService->activeOptions($companyId)),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->categoryPresenter->toArray($this->categoryService->find($companyId, $id)),
        ]);
    }

    public function store(StoreProductiveProcessCategoryRequest $request): JsonResponse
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
            'message' => 'Categoria de processo cadastrada com sucesso.',
        ], 201);
    }

    public function update(UpdateProductiveProcessCategoryRequest $request, int $id): JsonResponse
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
            'message' => 'Categoria de processo atualizada com sucesso.',
        ]);
    }

    public function updateStatus(UpdateProductiveProcessCategoryStatusRequest $request, int $id): JsonResponse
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
                ? 'Categoria de processo ativada com sucesso.'
                : 'Categoria de processo inativada com sucesso.',
        ]);
    }

    /**
     * Habilidades do usuário autenticado em `productive.processes` — usadas
     * pela interface para esconder ações não permitidas (a autorização real é
     * do middleware).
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
