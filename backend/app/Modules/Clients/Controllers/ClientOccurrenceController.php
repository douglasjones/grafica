<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Services\ClientOccurrenceService;
use Illuminate\Http\JsonResponse;

class ClientOccurrenceController extends Controller
{
    public function __construct(private readonly ClientOccurrenceService $service)
    {
    }

    public function index(int $clientId): JsonResponse
    {
        $companyId = (int) request()->attributes->get('company_id');

        return response()->json([
            'data' => $this->service->listByClient($companyId, $clientId),
        ]);
    }

    public function store(Request $request, int $clientId): JsonResponse
    {
        $companyId = (int) request()->attributes->get('company_id');
        $payload = $request->validate($this->rules(false));

        $occurrence = $this->service->create($companyId, $clientId, $payload);

        return response()->json([
            'data' => $occurrence,
            'message' => 'Ocorrência comercial criada com sucesso.',
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $companyId = (int) request()->attributes->get('company_id');
        $payload = $request->validate($this->rules(true));

        $occurrence = $this->service->update($companyId, $id, $payload);

        return response()->json([
            'data' => $occurrence,
            'message' => 'Ocorrência comercial atualizada com sucesso.',
        ]);
    }

    private function rules(bool $isUpdate): array
    {
        $required = $isUpdate ? 'sometimes' : 'required';

        return [
            'type' => [$required, 'string', 'max:60'],
            'title' => [$required, 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'source' => ['nullable', 'in:manual,system'],
            'status' => ['nullable', 'in:open,resolved'],
            'remind_at' => ['nullable', 'date'],
        ];
    }
}