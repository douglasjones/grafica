<?php

namespace App\Modules\Commercial\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Commercial\Presenters\CustomerPresenter;
use App\Modules\Commercial\Requests\CustomerIndexRequest;
use App\Modules\Commercial\Requests\StoreCustomerRequest;
use App\Modules\Commercial\Requests\UpdateCustomerRequest;
use App\Modules\Commercial\Requests\UpdateCustomerStatusRequest;
use App\Modules\Commercial\Services\CustomerService;
use App\Modules\Permissions\Services\PermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * SPEC GRAF-COM-01 §4 — endpoints do cadastro de clientes.
 *
 * O `company_id` NUNCA vem do payload: é resolvido pelo `CompanyContext`
 * (middleware `company.context`) e aplicado em todas as consultas do serviço.
 */
class CustomerController extends Controller
{
    public function __construct(
        private readonly CustomerService $customerService,
        private readonly CustomerPresenter $customerPresenter,
        private readonly PermissionService $permissionService
    ) {
    }

    public function index(CustomerIndexRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $paginator = $this->customerService->paginate($companyId, $request->validated());

        return response()->json($this->customerPresenter->paginated($paginator));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        return response()->json([
            'data' => $this->customerPresenter->toArray($this->customerService->find($companyId, $id)),
        ]);
    }

    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $companyId = $this->companyId($request);

        $customer = $this->customerService->create(
            $companyId,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->customerPresenter->toArray($customer),
            'message' => 'Cliente cadastrado com sucesso.',
        ], 201);
    }

    public function update(UpdateCustomerRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $customer = $this->customerService->update(
            $companyId,
            $id,
            $request->validated(),
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->customerPresenter->toArray($customer),
            'message' => 'Cliente atualizado com sucesso.',
        ]);
    }

    public function updateStatus(UpdateCustomerStatusRequest $request, int $id): JsonResponse
    {
        $companyId = $this->companyId($request);

        $customer = $this->customerService->updateStatus(
            $companyId,
            $id,
            (string) $request->validated()['status'],
            $request->user()?->id,
            $request
        );

        return response()->json([
            'data' => $this->customerPresenter->toArray($customer),
            'message' => $customer->isActive()
                ? 'Cliente ativado com sucesso.'
                : 'Cliente inativado com sucesso.',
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
                && $this->permissionService->hasPermission($companyId, $groupId, 'commercial.customers', $ability);
        }

        return response()->json(['data' => $abilities]);
    }

    private function companyId(Request $request): int
    {
        return (int) $request->attributes->get('company_id');
    }
}
