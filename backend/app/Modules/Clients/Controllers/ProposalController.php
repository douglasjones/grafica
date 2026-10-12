<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Models\ClientProposal;
use App\Modules\Clients\Services\ProposalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProposalController extends Controller
{
    public function __construct(private readonly ProposalService $service)
    {
    }

    /**
     * List all proposals for a specific client
     */
    public function index(int $clientId): JsonResponse
    {
        return response()->json([
            'data' => $this->service->listByClient($clientId)
        ]);
    }

    /**
     * Show proposal details
     */
    public function show(int $id): JsonResponse
    {
        return response()->json([
            'data' => $this->service->show($id)
        ]);
    }

    /**
     * Create a new proposal for a client
     */
    public function store(Request $request, int $clientId): JsonResponse
    {
        $data = $request->validate($this->proposalRules(false));

        $proposal = $this->service->create($clientId, $data);

        return response()->json([
            'data' => $proposal->loadMissing(['items.service']),
            'message' => 'Proposta criada com sucesso.'
        ], 201);
    }

    /**
     * Update an existing proposal
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $data = $request->validate($this->proposalRules(true));

        $proposal = $this->service->update($id, $data);

        return response()->json([
            'data' => $proposal->loadMissing(['items.service']),
            'message' => 'Proposta atualizada com sucesso.'
        ]);
    }

    /**
     * Create a new version (draft) from an existing proposal/contract
     */
    public function createVersion(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'is_additive' => ['sometimes', 'boolean'],
            'title' => ['nullable', 'string', 'max:255'],
            'total_value' => ['sometimes', 'numeric', 'min:0'],
            'observations' => ['nullable', 'string'],
            'validity_date' => ['nullable', 'date'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
        ]);

        $version = $this->service->createVersion($id, $data);

        return response()->json([
            'data' => $version->loadMissing(['items.service']),
            'message' => 'Nova versão criada como rascunho.'
        ], 201);
    }

    private function proposalRules(bool $isUpdate): array
    {
        $rules = [
            'title' => ['nullable', 'string', 'max:255'],
            'total_value' => ['required', 'numeric', 'min:0'],
            'observations' => ['nullable', 'string'],
            'is_additive' => ['sometimes', 'boolean'],
            'parent_id' => ['nullable', 'integer', 'exists:client_proposals,id'],
            'status' => ['nullable', 'string'],
            'start_date' => ['nullable', 'date'],
            'closed_at' => ['nullable', 'date'],
        ];
        $rules['validity_date'] = [$isUpdate ? 'sometimes' : 'required', 'date'];

        if (request()->input('status') === ClientProposal::STATUS_FECHADA) {
            $rules['closed_at'] = ['required', 'date'];
            $rules['start_date'] = ['required', 'date'];
        }

        return $rules;
    }

    /**
     * Remove a proposal
     */
    public function destroy(int $id): JsonResponse
    {
        $this->service->delete($id);

        return response()->json([
            'message' => 'Proposta removida com sucesso.'
        ]);
    }

    /**
     * Add service item to a proposal
     */
    public function addItem(Request $request, int $proposalId): JsonResponse
    {
        $data = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'quantity' => ['required', 'integer', 'min:1'],
            'unit_value' => ['nullable', 'numeric', 'min:0'],
            'total_value' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
        ]);

        $item = $this->service->addItem($proposalId, $data);

        return response()->json([
            'data' => $item,
            'message' => 'Serviço adicionado com sucesso.'
        ], 201);
    }

    /**
     * Update a proposal service item
     */
    public function updateItem(Request $request, int $itemId): JsonResponse
    {
        $data = $request->validate([
            'service_id' => ['sometimes', 'integer', 'exists:services,id'],
            'quantity' => ['sometimes', 'integer', 'min:1'],
            'unit_value' => ['nullable', 'numeric', 'min:0'],
            'total_value' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string'],
        ]);

        $item = $this->service->updateItem($itemId, $data);

        return response()->json([
            'data' => $item,
            'message' => 'Serviço atualizado com sucesso.'
        ]);
    }

    /**
     * Remove a proposal service item
     */
    public function deleteItem(int $itemId): JsonResponse
    {
        $this->service->deleteItem($itemId);

        return response()->json([
            'message' => 'Serviço removido com sucesso.'
        ]);
    }
}
