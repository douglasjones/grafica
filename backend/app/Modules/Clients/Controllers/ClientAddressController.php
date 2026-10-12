<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Requests\StoreClientAddressRequest;
use App\Modules\Clients\Services\ClientAddressService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientAddressController extends Controller
{
    public function __construct(private readonly ClientAddressService $service)
    {
    }

    public function index(Request $request, int $clientId): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->list($companyId, $clientId),
        ]);
    }

    public function store(StoreClientAddressRequest $request, int $clientId): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $address = $this->service->create($companyId, $clientId, $request->validated());

        return response()->json([
            'data' => $address,
            'message' => 'Endereço criado com sucesso.',
        ], 201);
    }

    public function update(StoreClientAddressRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $address = $this->service->update($companyId, $id, $request->validated());

        return response()->json([
            'data' => $address,
            'message' => 'Endereço atualizado com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $this->service->delete($companyId, $id);

        return response()->json([
            'message' => 'Endereço removido com sucesso.',
        ]);
    }

    public function setMain(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->setMain($companyId, $id),
            'message' => 'Endereço principal atualizado com sucesso.',
        ]);
    }
}
