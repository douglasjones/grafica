<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Requests\StoreClientSegmentRequest;
use App\Modules\Clients\Services\ClientSegmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientSegmentController extends Controller
{
    public function __construct(private readonly ClientSegmentService $service)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->list($companyId),
        ]);
    }

    public function store(StoreClientSegmentRequest $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->create($companyId, $request->validated()),
            'message' => 'Segmento criado com sucesso.',
        ], 201);
    }

    public function update(StoreClientSegmentRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->update($companyId, $id, $request->validated()),
            'message' => 'Segmento atualizado com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $this->service->delete($companyId, $id);

        return response()->json([
            'message' => 'Segmento removido com sucesso.',
        ]);
    }
}
