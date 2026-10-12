<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Requests\StoreClientRequest;
use App\Modules\Clients\Requests\UpdateClientRequest;
use App\Modules\Clients\Services\ClientService;
use App\Modules\Clients\Services\CnpjService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientController extends Controller
{
    public function __construct(
        private readonly ClientService $service,
        private readonly CnpjService $cnpjService,
    ) {
    }

    /**
     * List all clients with filters
     */
    public function index(Request $request): JsonResponse
    {
        $clients = $this->service->list($request->all());

        return response()->json([
            'data' => $clients->items(),
            'meta' => [
                'current_page' => $clients->currentPage(),
                'last_page' => $clients->lastPage(),
                'per_page' => $clients->perPage(),
                'total' => $clients->total(),
            ]
        ]);
    }

    /**
     * Get dashboard statistics
     */
    public function dashboard(): JsonResponse
    {
        return response()->json([
            'data' => $this->service->dashboard()
        ]);
    }

    /**
     * Store a new client
     */
    public function store(StoreClientRequest $request): JsonResponse
    {
        $client = $this->service->create($request->validated());

        return response()->json([
            'data' => $client,
            'message' => 'Cliente cadastrado com sucesso.',
        ], 201);
    }

    /**
     * Show client details
     */
    public function show(int $id): JsonResponse
    {
        return response()->json([
            'data' => $this->service->show($id),
        ]);
    }

    /**
     * Update client details
     */
    public function update(UpdateClientRequest $request, int $id): JsonResponse
    {
        $client = $this->service->update($id, $request->validated());

        return response()->json([
            'data' => $client,
            'message' => 'Cliente atualizado com sucesso.',
        ]);
    }

    /**
     * Remove client
     */
    public function destroy(int $id): JsonResponse
    {
        $this->service->delete($id);

        return response()->json([
            'message' => 'Cliente removido com sucesso.',
        ]);
    }

    /**
     * Change client status
     */
    public function changeStatus(Request $request, int $id): JsonResponse
    {
        $request->validate([
            'status' => ['required', 'in:prospeccao,em_negociacao,fechado,em_implantacao,implantado,sem_interesse,cancelado']
        ]);

        $client = $this->service->changeStatus($id, $request->status);

        return response()->json([
            'data' => $client,
            'message' => 'Status atualizado com sucesso.'
        ]);
    }

    /**
     * External CNPJ lookup
     */
    public function lookupCnpj(Request $request): JsonResponse
    {
        $validated = $request->validate(['cnpj' => ['required', 'string']]);

        return response()->json([
            'data' => $this->cnpjService->lookup((string) $validated['cnpj']),
        ]);
    }

    /**
     * CNPJ validation (format and uniqueness)
     */
    public function validateCnpj(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cnpj' => ['required', 'string'],
            'exclude_id' => ['nullable', 'integer'],
        ]);

        return response()->json([
            'data' => $this->service->validateCnpj((string) $validated['cnpj'], isset($validated['exclude_id']) ? (int) $validated['exclude_id'] : null),
        ]);
    }
}
