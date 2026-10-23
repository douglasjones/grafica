<?php

namespace App\Modules\Materials\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Materials\Presenters\MaterialCostHistoryPresenter;
use App\Modules\Materials\Presenters\MaterialPresenter;
use App\Modules\Materials\Requests\MaterialCostHistoryIndexRequest;
use App\Modules\Materials\Requests\MaterialIndexRequest;
use App\Modules\Materials\Requests\StoreMaterialRequest;
use App\Modules\Materials\Requests\UpdateMaterialRequest;
use App\Modules\Materials\Requests\UpdateMaterialStatusRequest;
use App\Modules\Materials\Services\MaterialService;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-BASE-01 §4 — endpoints dos materiais e insumos gráficos.
 *
 * O `company_id` NUNCA vem do payload: é resolvido pelo `CompanyContext`
 * (middleware `company.context`) e aplicado em todas as consultas do serviço.
 * Não existe rota de exclusão: materiais apenas são ativados/inativados.
 */
class MaterialController extends Controller
{
    private const MODULE_SLUG = 'productive.materials';

    private const CATEGORY_MODULE_SLUG = 'productive.material_categories';

    public function __construct(
        private readonly MaterialService $materialService,
        private readonly MaterialPresenter $materialPresenter,
        private readonly MaterialCostHistoryPresenter $costHistoryPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(MaterialIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->materialService->paginate($companyId, $request->validated());

        return response()->json($this->materialPresenter->paginated($paginator));
    }

    /**
     * Lista enxuta de materiais ativos para seletores de formulário.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->materialPresenter->collection($this->materialService->activeOptions($companyId)),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->materialPresenter->toArray($this->materialService->find($companyId, $id)),
        ]);
    }

    public function store(StoreMaterialRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $material = $this->materialService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->materialPresenter->toArray($material),
            'message' => 'Material cadastrado com sucesso.',
        ], 201);
    }

    public function update(UpdateMaterialRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $material = $this->materialService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->materialPresenter->toArray($material),
            'message' => 'Material atualizado com sucesso.',
        ]);
    }

    public function updateStatus(UpdateMaterialStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $material = $this->materialService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->materialPresenter->toArray($material),
            'message' => $material->isActive()
                ? 'Material ativado com sucesso.'
                : 'Material inativado com sucesso.',
        ]);
    }

    /**
     * Histórico de custo do material (append-only), do mais recente ao mais
     * antigo. O material é sempre validado contra a empresa atual.
     */
    public function costHistory(MaterialCostHistoryIndexRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->materialService->costHistory($companyId, $id, $request->validated());

        return response()->json($this->costHistoryPresenter->paginated($paginator));
    }

    /**
     * Habilidades do usuário autenticado neste módulo — usadas pela interface
     * para esconder ações não permitidas (a autorização real é do middleware).
     * As habilidades das categorias acompanham o payload porque a aba interna
     * de categorias pertence à mesma tela.
     */
    public function permissions(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);
        $groupId = (int) $request->user()?->group_id;

        return response()->json([
            'data' => [
                ...$this->abilities($companyId, $groupId, self::MODULE_SLUG),
                'categories' => $this->abilities($companyId, $groupId, self::CATEGORY_MODULE_SLUG),
            ],
        ]);
    }

    /**
     * @return array<string, bool>
     */
    private function abilities(int $companyId, int $groupId, string $moduleSlug): array
    {
        $abilities = [];

        foreach (['view', 'create', 'update', 'delete'] as $ability) {
            $abilities[$ability] = $groupId > 0
                && $this->permissionService->hasPermission($companyId, $groupId, $moduleSlug, $ability);
        }

        return $abilities;
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
