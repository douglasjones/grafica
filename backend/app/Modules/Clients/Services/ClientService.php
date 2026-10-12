<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientGroup;
use App\Modules\Clients\Models\ClientProposal;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClientService
{
    public function __construct(
        private readonly CnpjService $cnpjService,
        private readonly ClientOccurrenceService $occurrenceService,
    )
    {
    }

    /**
     * List clients with filters and pagination
     */
    public function list(array $filters = []): LengthAwarePaginator
    {
        $query = Client::query()
            ->with(['segment', 'group'])
            ->withCount(['contacts', 'proposals']);

        if (!empty($filters['search'])) {
            $search = $filters['search'];
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('razao_social', 'like', "%{$search}%")
                  ->orWhere('cnpj', 'like', "%{$search}%");
            });
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['segment_id'])) {
            $query->where('segment_id', (int) $filters['segment_id']);
        }

        $query->orderBy('name');

        return $query->paginate($filters['per_page'] ?? 20);
    }

    /**
     * Dashboard stats by status
     */
    public function dashboard(): array
    {
        $companyId = (int) request()->attributes->get('company_id');
        
        return [
            'prospeccao' => Client::where('company_id', $companyId)->where('status', 'prospeccao')->count(),
            'em_negociacao' => Client::where('company_id', $companyId)->where('status', 'em_negociacao')->count(),
            'fechado' => Client::where('company_id', $companyId)->where('status', 'fechado')->count(),
            'em_implantacao' => Client::where('company_id', $companyId)->where('status', 'em_implantacao')->count(),
            'implantado' => Client::where('company_id', $companyId)->where('status', 'implantado')->count(),
            'sem_interesse' => Client::where('company_id', $companyId)->where('status', 'sem_interesse')->count(),
            'cancelado' => Client::where('company_id', $companyId)->where('status', 'cancelado')->count(),
        ];
    }

    /**
     * Create a new client
     */
    public function create(array $data): Client
    {
        $data['status'] = $data['status'] ?? 'prospeccao';
        $data['registration_type'] = $data['registration_type'] ?? 'simple';
        if (!empty($data['cnpj'])) {
            $data['cnpj'] = $this->cnpjService->normalize($data['cnpj']);
            $this->validateCnpjRules($data['cnpj']);
        }

        return DB::transaction(function () use ($data) {
            $payload = $data;
            $payload['client_group_id'] = $this->resolveClientGroupId($payload);
            $payload = $this->sanitizeClientPayload($payload);

            $client = Client::create($payload);
            $this->occurrenceService->registerSystemOccurrence(
                (int) $client->company_id,
                (int) $client->id,
                'client_created',
                'Cliente cadastrado',
                'Cadastro comercial criado no pipeline.',
            );

            return $client;
        });
    }

    /**
     * Update an existing client
     */
    public function update(int $id, array $data): Client
    {
        $client = Client::findOrFail($id);
        $data['registration_type'] = $data['registration_type'] ?? $client->registration_type ?? 'simple';

        if (!empty($data['cnpj'])) {
            $data['cnpj'] = $this->cnpjService->normalize($data['cnpj']);
            $this->validateCnpjRules($data['cnpj'], $id);
        }

        return DB::transaction(function () use ($client, $data) {
            $payload = $data;

            if (($payload['registration_type'] ?? $client->registration_type) === 'group' && empty($client->client_group_id)) {
                $payload['client_group_id'] = $this->createCommercialGroup($client->company_id, [
                    'name' => $payload['name'] ?? $client->name,
                    'cnpj' => $payload['cnpj'] ?? $client->cnpj,
                    'segment_id' => $payload['segment_id'] ?? $client->segment_id,
                    'status' => $payload['status'] ?? $client->status,
                    'notes' => $payload['notes'] ?? $client->notes,
                ])->id;
            }

            $payload = $this->sanitizeClientPayload($payload);
            $client->update($payload);

            return $client->fresh(['segment', 'group']);
        });
    }

    /**
     * Change client status with business rule validations
     */
    public function changeStatus(int $id, string $newStatus): Client
    {
        $client = Client::findOrFail($id);

        // Regra: Em Negociação exige proposta
        if ($newStatus === 'em_negociacao') {
            $hasProposal = $client->proposals()
                ->where('type', ClientProposal::TYPE_PROPOSAL)
                ->exists();
            
            if (!$hasProposal) {
                throw ValidationException::withMessages([
                    'status' => ['É necessário registrar uma proposta antes de mudar para Em Negociação.']
                ]);
            }
        }

        // Regra: Contrato Fechado exige contrato ativo e endereço completo
        if ($newStatus === 'fechado') {
            throw ValidationException::withMessages([
                'status' => ['O status Fechado e atualizado automaticamente pelo fechamento da proposta.']
            ]);
        }

        if ($newStatus === 'em_implantacao' || $newStatus === 'implantado') {
            $this->validateContractClosing($client);
        }

        $client->update(['status' => $newStatus]);
        return $client->fresh();
    }

    /**
     * Delete client with safety checks
     */
    public function delete(int $id): void
    {
        $client = Client::findOrFail($id);

        if (in_array($client->status, ['fechado', 'em_implantacao', 'implantado'], true)) {
            throw ValidationException::withMessages([
                'client' => ['Nao e possivel excluir um cliente fechado ou em implantacao.']
            ]);
        }

        $client->delete();
    }

    /**
     * Show client details with relationships
     */
    public function show(int $id): Client
    {
        return Client::with([
            'segment',
            'group',
            'contacts',
            'proposals.items',
        ])
        ->withCount(['contacts', 'proposals'])
        ->findOrFail($id);
    }

    private function validateCnpjRules(string $cnpj, ?int $excludeId = null): void
    {
        if (!$this->cnpjService->validate($cnpj)) {
            throw ValidationException::withMessages(['cnpj' => ['CNPJ inválido.']]);
        }

        if (!$this->cnpjService->isUnique($cnpj, $excludeId, 'clients')) {
            throw ValidationException::withMessages(['cnpj' => ['CNPJ já cadastrado para esta empresa.']]);
        }
    }

    private function validateContractClosing(Client $client): void
    {
        $activeContract = $client->proposals()
            ->where('type', ClientProposal::TYPE_CONTRACT)
            ->where('status', 'ativa')
            ->exists();

        if (!$activeContract) {
            throw ValidationException::withMessages([
                'status' => ['É necessário registrar um contrato ativo para fechar o cliente.']
            ]);
        }

        if (empty($client->zip_code) || empty($client->street) ||
            empty($client->number) || empty($client->district) ||
            empty($client->city) || empty($client->state)) {
            throw ValidationException::withMessages([
                'status' => ['O endereço do cliente deve estar completo para fechar o contrato.']
            ]);
        }
    }

    public function validateCnpj(string $cnpj, ?int $excludeId = null): array
    {
        $normalized = $this->cnpjService->normalize($cnpj);

        return [
            'normalized' => $normalized,
            'valid' => $this->cnpjService->validate($normalized),
            'unique' => $this->cnpjService->isUnique($normalized, $excludeId, 'clients'),
        ];
    }

    private function resolveClientGroupId(array $payload): ?int
    {
        if (($payload['registration_type'] ?? 'simple') !== 'group') {
            return $payload['client_group_id'] ?? null;
        }

        $group = $this->createCommercialGroup((int) $payload['company_id'], [
            'name' => $payload['name'],
            'cnpj' => $payload['cnpj'] ?? null,
            'segment_id' => $payload['segment_id'] ?? null,
            'status' => $payload['status'] ?? 'prospeccao',
            'notes' => $payload['notes'] ?? null,
        ]);

        return (int) $group->id;
    }

    private function createCommercialGroup(int $companyId, array $payload): ClientGroup
    {
        return ClientGroup::query()->create([
            'company_id' => $companyId,
            'name' => trim((string) $payload['name']),
            'cnpj' => $payload['cnpj'] ?: null,
            'segment_id' => $payload['segment_id'] ?? null,
            'status' => $this->mapGroupStatus((string) ($payload['status'] ?? 'prospeccao')),
            'notes' => $payload['notes'] ?? null,
        ]);
    }

    private function mapGroupStatus(string $status): string
    {
        return match ($status) {
            'prospeccao' => 'prospeccao',
            'em_negociacao' => 'negociacao',
            'fechado', 'em_implantacao' => 'em_implantacao',
            'implantado' => 'ativo',
            'cancelado' => 'cancelado',
            default => 'suspenso',
        };
    }

    private function sanitizeClientPayload(array $payload): array
    {
        if (!$this->clientsTableHasColumn('registration_type')) {
            unset($payload['registration_type']);
        }

        return $payload;
    }
}
