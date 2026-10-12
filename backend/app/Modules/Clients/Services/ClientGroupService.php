<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\ClientGroup;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClientGroupService
{
    public function __construct(private readonly CnpjService $cnpjService)
    {
    }

    public function list(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = ClientGroup::query()
            ->forCompany($companyId)
            ->with(['segment', 'createdByUser', 'updatedByUser'])
            ->select('client_groups.*')
            ->selectSub(function ($builder) {
                $builder->from('clients')
                    ->selectRaw('COUNT(*)')
                    ->whereColumn('clients.client_group_id', 'client_groups.id')
                    ->whereNull('clients.deleted_at');
            }, 'clients_count');

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['segment_id'])) {
            $query->where('segment_id', (int) $filters['segment_id']);
        }

        if (!empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $digits = $this->cnpjService->normalize($search);

            $query->where(function ($nested) use ($search, $digits) {
                $nested->where('name', 'like', '%' . $search . '%')
                    ->orWhereHas('clients', function ($builder) use ($search, $digits) {
                        $builder->where('nome_fantasia', 'like', '%' . $search . '%')
                            ->orWhere('razao_social', 'like', '%' . $search . '%');

                        if ($digits !== '') {
                            $builder->orWhere('cnpj', 'like', '%' . $digits . '%');
                        }
                    });
            });
        }

        return $query->orderBy('name')->paginate((int) ($filters['per_page'] ?? 20));
    }

    public function show(int $companyId, int $id): ClientGroup
    {
        return ClientGroup::query()
            ->forCompany($companyId)
            ->with(['segment', 'createdByUser', 'updatedByUser'])
            ->withCount('clients')
            ->findOrFail($id);
    }

    public function create(int $companyId, array $payload): ClientGroup
    {
        $cnpj = $payload['cnpj'] ? $this->cnpjService->normalize($payload['cnpj']) : null;

        if ($cnpj && !$this->cnpjService->validate($cnpj)) {
            throw ValidationException::withMessages(['cnpj' => ['CNPJ inválido.']]);
        }

        if ($cnpj && !$this->cnpjService->isUnique($cnpj, table: 'client_groups')) {
            throw ValidationException::withMessages(['cnpj' => ['CNPJ já cadastrado para outro grupo.']]);
        }

        return ClientGroup::query()->create([
            'company_id' => $companyId,
            'name' => trim((string) $payload['name']),
            'cnpj' => $cnpj,
            'segment_id' => $payload['segment_id'] ?? null,
            'status' => $payload['status'],
            'notes' => $payload['notes'] ?? null,
        ]);
    }

    public function update(int $companyId, int $id, array $payload): ClientGroup
    {
        $group = ClientGroup::query()->forCompany($companyId)->findOrFail($id);
        $cnpj = $payload['cnpj'] ? $this->cnpjService->normalize($payload['cnpj']) : null;

        if ($cnpj && !$this->cnpjService->validate($cnpj)) {
            throw ValidationException::withMessages(['cnpj' => ['CNPJ inválido.']]);
        }

        if ($cnpj && !$this->cnpjService->isUnique($cnpj, $group->id, 'client_groups')) {
            throw ValidationException::withMessages(['cnpj' => ['CNPJ já cadastrado para outro grupo.']]);
        }

        $group->fill([
            'name' => trim((string) $payload['name']),
            'cnpj' => $cnpj,
            'segment_id' => $payload['segment_id'] ?? null,
            'status' => $payload['status'],
            'notes' => $payload['notes'] ?? null,
        ])->save();

        return $group->fresh(['segment', 'createdByUser', 'updatedByUser']);
    }

    public function delete(int $companyId, int $id): void
    {
        $group = ClientGroup::query()->forCompany($companyId)->findOrFail($id);

        $activeClients = $group->clients()
            ->whereIn('status', ['ativo', 'em_implantacao', 'implantacao'])
            ->count();

        if ($activeClients > 0) {
            throw ValidationException::withMessages([
                'group' => ["Não é possível excluir. Existem {$activeClients} clientes ativos ou em implantação."],
            ]);
        }

        if ($group->cnpj) {
            $this->cnpjService->archiveSoftDeletedCnpj($group);
        }

        $group->delete();
    }

}
