<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Requests\StoreClientContactRequest;
use App\Modules\Clients\Services\ClientContactService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientContactController extends Controller
{
    public function __construct(private readonly ClientContactService $service)
    {
    }

    public function index(Request $request, int $clientId): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->list($companyId, $clientId),
        ]);
    }

    public function store(StoreClientContactRequest $request, int $clientId): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $contact = $this->service->create($companyId, $clientId, $request->validated());

        return response()->json([
            'data' => $contact,
            'message' => 'Contato criado com sucesso.',
        ], 201);
    }

    public function update(StoreClientContactRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $contact = $this->service->update($companyId, $id, $request->validated());

        return response()->json([
            'data' => $contact,
            'message' => 'Contato atualizado com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $this->service->delete($companyId, $id);

        return response()->json([
            'message' => 'Contato removido com sucesso.',
        ]);
    }

    public function setMain(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->setMain($companyId, $id),
            'message' => 'Contato principal atualizado com sucesso.',
        ]);
    }
}
