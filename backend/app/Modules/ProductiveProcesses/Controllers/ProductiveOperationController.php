<?php

namespace App\Modules\ProductiveProcesses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Permissions\Services\PermissionService;
use App\Modules\ProductiveProcesses\Presenters\ProductiveOperationPresenter;
use App\Modules\ProductiveProcesses\Requests\ProductiveOperationIndexRequest;
use App\Modules\ProductiveProcesses\Requests\StoreProductiveOperationRequest;
use App\Modules\ProductiveProcesses\Requests\UpdateProductiveOperationRequest;
use App\Modules\ProductiveProcesses\Requests\UpdateProductiveOperationStatusRequest;
use App\Modules\ProductiveProcesses\Services\ProductiveOperationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-BASE-03 §4.3 — endpoints das operações produtivas.
 *
 * A operação descreve uma etapa executável de um processo (ex.: Corte, Impressão
 * 4x4, Verniz, Dobra, Grampo) e concentra os vínculos com recursos produtivos e
 * materiais consumidos. Os acabamentos são operações de um processo de
 * acabamento — não existe entidade separada.
 *
 * Toda rota exige autenticação, contexto de empresa e permissão
 * `productive.operations`. `options` entrega em uma única chamada os seletores
 * do formulário (processos, recursos e materiais ativos).
 */
class ProductiveOperationController extends Controller
{
    private const MODULE_SLUG = 'productive.operations';

    public function __construct(
        private readonly ProductiveOperationService $operationService,
        private readonly ProductiveOperationPresenter $operationPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(ProductiveOperationIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->operationService->paginate($companyId, $request->validated());

        return response()->json($this->operationPresenter->paginated($paginator));
    }

    /**
     * Opções dos seletores do formulário: processos, recursos produtivos e
     * materiais ativos da empresa atual.
     */
    public function options(Request $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json(['data' => $this->operationService->formOptions($companyId)]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->operationPresenter->toArray($this->operationService->find($companyId, $id)),
        ]);
    }

    public function store(StoreProductiveOperationRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $operation = $this->operationService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->operationPresenter->toArray($operation),
            'message' => 'Operação produtiva cadastrada com sucesso.',
        ], 201);
    }

    public function update(UpdateProductiveOperationRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $operation = $this->operationService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->operationPresenter->toArray($operation),
            'message' => 'Operação produtiva atualizada com sucesso.',
        ]);
    }

    public function updateStatus(UpdateProductiveOperationStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $operation = $this->operationService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->operationPresenter->toArray($operation),
            'message' => $operation->isActive()
                ? 'Operação produtiva ativada com sucesso.'
                : 'Operação produtiva inativada com sucesso.',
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
