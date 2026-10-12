<?php

namespace App\Modules\Clients\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Clients\Requests\StoreClientGroupRequest;
use App\Modules\Clients\Requests\UpdateClientGroupRequest;
use App\Modules\Clients\Services\ClientGroupService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClientGroupController extends Controller
{
    public function __construct(private readonly ClientGroupService $service)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $data = $this->service->list($companyId, $request->all());

        return response()->json([
            'data' => collect($data->items())->map(fn ($group) => $this->mapGroup($group))->all(),
            'meta' => [
                'current_page' => $data->currentPage(),
                'last_page' => $data->lastPage(),
                'per_page' => $data->perPage(),
                'total' => $data->total(),
            ],
        ]);
    }

    public function store(StoreClientGroupRequest $request): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $group = $this->service->create($companyId, $request->validated());

        return response()->json([
            'data' => $this->mapGroup($group->load(['segment', 'createdByUser', 'updatedByUser'])),
            'message' => 'Grupo criado com sucesso.',
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $group = $this->service->show($companyId, $id);

        return response()->json([
            'data' => $this->mapGroup($group),
        ]);
    }

    public function update(UpdateClientGroupRequest $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $group = $this->service->update($companyId, $id, $request->validated());

        return response()->json([
            'data' => $this->mapGroup($group),
            'message' => 'Grupo atualizado com sucesso.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $companyId = (int) $request->attributes->get('company_id');
        $this->service->delete($companyId, $id);

        return response()->json([
            'message' => 'Grupo removido com sucesso.',
        ]);
    }

    private function mapGroup($group): array
    {
        return [
            'id' => (int) $group->id,
            'name' => (string) $group->name,
            'cnpj' => $group->cnpj,
            'segment' => $group->segment ? [
                'id' => (int) $group->segment->id,
                'name' => (string) $group->segment->name,
            ] : null,
            'status' => (string) $group->status,
            'clients_count' => (int) ($group->clients_count ?? 0),
            'notes' => $group->notes,
            'created_by_name' => $group->createdByUser?->name,
            'created_at' => optional($group->created_at)?->toISOString(),
            'updated_by_name' => $group->updatedByUser?->name,
            'updated_at' => optional($group->updated_at)?->toISOString(),
        ];
    }
}
