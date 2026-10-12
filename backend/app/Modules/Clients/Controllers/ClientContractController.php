<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Services\ClientContractService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientContractController extends Controller
{
    public function __construct(private readonly ClientContractService $service) {}

    public function index(int $clientId): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listByClient($clientId),
        ]);
    }

    public function store(Request $request, int $clientId): JsonResponse
    {
        $data = $request->validate([
            'source_proposal_id' => ['nullable', 'integer', 'exists:client_proposals,id'],
            'linked_company_id' => ['nullable', 'integer', 'exists:companies,id'],
            'contract_category' => ['required', 'in:fixed_contract,contract_addendum,extra_service_period'],
            'status' => ['required', 'in:em_implantacao,paused,active,ended'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date'],
            'monthly_value' => ['nullable', 'numeric', 'min:0'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.service_id' => ['required', 'integer', 'exists:services,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_value' => ['nullable', 'numeric', 'min:0'],
            'items.*.total_value' => ['nullable', 'numeric', 'min:0'],
            'items.*.notes' => ['nullable', 'string'],
        ]);

        $contract = $this->service->create($clientId, $data);

        return response()->json([
            'data' => $contract,
            'message' => 'Contrato criado com sucesso.',
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'source_proposal_id' => ['nullable', 'integer', 'exists:client_proposals,id'],
            'linked_company_id' => ['nullable', 'integer', 'exists:companies,id'],
            'contract_category' => ['required', 'in:fixed_contract,contract_addendum,extra_service_period'],
            'status' => ['required', 'in:em_implantacao,paused,active,ended'],
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date'],
            'monthly_value' => ['nullable', 'numeric', 'min:0'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.service_id' => ['required', 'integer', 'exists:services,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.unit_value' => ['nullable', 'numeric', 'min:0'],
            'items.*.total_value' => ['nullable', 'numeric', 'min:0'],
            'items.*.notes' => ['nullable', 'string'],
        ]);

        $contract = $this->service->update($id, $data);

        return response()->json([
            'data' => $contract,
            'message' => 'Contrato atualizado com sucesso.',
        ]);
    }
}
