<?php

namespace App\Modules\Settings\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Settings\Requests\StoreServiceRequest;
use App\Modules\Settings\Services\ServiceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceController extends Controller
{
    public function __construct(private readonly ServiceService $service)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->list(
                $companyId,
                filter_var($request->query('include_inactive'), FILTER_VALIDATE_BOOLEAN)
            ),
        ]);
    }

    public function store(StoreServiceRequest $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->create($companyId, $request->validated()),
            'message' => 'Serviço criado com sucesso.',
        ], 201);
    }

    public function update(StoreServiceRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->update($companyId, $id, $request->validated()),
            'message' => 'Serviço atualizado com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $this->service->deactivate($companyId, $id);

        return response()->json([
            'message' => 'Serviço desativado com sucesso.',
        ]);
    }
}
