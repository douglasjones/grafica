<?php

namespace App\Modules\ProductiveProcesses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\ProductiveProcesses\Presenters\ProductiveProcessPresenter;
use App\Modules\ProductiveProcesses\Requests\ProductiveProcessIndexRequest;
use App\Modules\ProductiveProcesses\Requests\StoreProductiveProcessRequest;
use App\Modules\ProductiveProcesses\Requests\UpdateProductiveProcessRequest;
use App\Modules\ProductiveProcesses\Requests\UpdateProductiveProcessStatusRequest;
use App\Modules\ProductiveProcesses\Services\ProductiveProcessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-BASE-03 §4.2 — endpoints dos processos produtivos.
 *
 * O processo é o agrupador do fluxo (ex.: Offset, Digital, Acabamento) e
 * concentra as operações que descrevem as etapas reais. Toda rota exige
 * autenticação, contexto de empresa e permissão `productive.processes`. Não
 * existe exclusão física: o processo apenas é ativado/inativado.
 */
class ProductiveProcessController extends Controller
{
    private const MODULE_SLUG = 'productive.processes';

    public function __construct(
        private readonly ProductiveProcessService $processService,
        private readonly ProductiveProcessPresenter $processPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(ProductiveProcessIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->processService->paginate($companyId, $request->validated());

        return response()->json($this->processPresenter->paginated($paginator));
    }

    /**
     * Lista enxuta de processos ativos para seletores de formulário.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->processPresenter->options($this->processService->activeOptions($companyId)),
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->processPresenter->toArray($this->processService->find($companyId, $id)),
        ]);
    }

    public function store(StoreProductiveProcessRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $process = $this->processService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->processPresenter->toArray($process),
            'message' => 'Processo produtivo cadastrado com sucesso.',
        ], 201);
    }

    public function update(UpdateProductiveProcessRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $process = $this->processService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->processPresenter->toArray($process),
            'message' => 'Processo produtivo atualizado com sucesso.',
        ]);
    }

    public function updateStatus(UpdateProductiveProcessStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $process = $this->processService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->processPresenter->toArray($process),
            'message' => $process->isActive()
                ? 'Processo produtivo ativado com sucesso.'
                : 'Processo produtivo inativado com sucesso.',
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
                && $this->permissionService->hasPermission($companyId, $groupId, self::MODULE_SLUG, $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
