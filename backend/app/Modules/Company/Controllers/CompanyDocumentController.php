<?php

namespace App\Modules\Company\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Company\Requests\StoreCompanyDocumentRequest;
use App\Modules\Company\Requests\UpdateCompanyDocumentRequest;
use App\Modules\Company\Services\CompanyDocumentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompanyDocumentController extends Controller
{
    public function __construct(private readonly CompanyDocumentService $companyDocumentService)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->companyDocumentService->list($companyId),
        ]);
    }

    public function store(StoreCompanyDocumentRequest $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->companyDocumentService->create($companyId, $request->validated(), $request->user()?->id),
        ], 201);
    }

    public function update(UpdateCompanyDocumentRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->companyDocumentService->update($companyId, $id, $request->validated(), $request->user()?->id),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $this->companyDocumentService->delete($companyId, $id, $request->user()?->id);

        return response()->json([
            'message' => 'Documento removido com sucesso.',
        ]);
    }

    public function setMain(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');

        return response()->json([
            'data' => $this->companyDocumentService->setMain($companyId, $id, $request->user()?->id),
        ]);
    }
}
