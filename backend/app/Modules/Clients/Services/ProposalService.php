<?php

namespace App\Modules\Clients\Services;

use App\Models\Contract;
use App\Models\ContractService;
use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientProposal;
use App\Modules\Clients\Models\ClientProposalItem;
use App\Modules\Settings\Models\Role;
use App\Modules\Settings\Models\Service;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProposalService
{
    private ?array $proposalColumns = null;
    private ?array $clientStatusValues = null;

    public function __construct(private readonly ClientOccurrenceService $occurrenceService)
    {
    }

    /**
     * List proposals by client
     */
    public function listByClient(int $clientId): Collection
    {
        return ClientProposal::where('client_id', $clientId)
            ->where('type', ClientProposal::TYPE_PROPOSAL)
            ->with($this->proposalRelations())
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Show proposal details
     */
    public function show(int $id): ClientProposal
    {
        return ClientProposal::with($this->proposalDetailRelations())
            ->where('type', ClientProposal::TYPE_PROPOSAL)
            ->findOrFail($id);
    }

    /**
     * Create a new proposal or contract
     */
    public function create(int $clientId, array $data): ClientProposal
    {
        $data['client_id'] = $clientId;
        $data['company_id'] = (int) request()->attributes->get('company_id');

        $type = ClientProposal::TYPE_PROPOSAL;
        $data['type'] = $type;

        // Se for versão de outro registro, copia parent_id
        if (empty($data['parent_id'])) {
            unset($data['parent_id']);
        }

        $data['is_additive'] = !empty($data['is_additive']);
        $data['title'] = $this->resolveProposalTitle($data, $clientId);

        // Toda criação nova nasce como Rascunho
        $data['status'] = $data['status'] ?? $this->resolveInitialStatus();

        $data['end_date'] = null;

        return DB::transaction(function () use ($data, $clientId) {
            $proposal = ClientProposal::create($this->sanitizeProposalPayload($data));
            $this->syncContractFromProposal($proposal->fresh(['items']));
            $this->syncClientStatusFromProposal($clientId, (string) $proposal->status);
            $this->occurrenceService->registerSystemOccurrence(
                (int) $proposal->company_id,
                (int) $proposal->client_id,
                'Proposta Comercial Gerada',
                'Proposta Comercial Gerada',
                sprintf('Proposta "%s" registrada no cliente.', $proposal->title),
                'resolved',
            );

            return $proposal;
        });
    }

    /**
     * Duplicate a proposal as a new version (Draft)
     */
    public function createVersion(int $id, array $overrides = []): ClientProposal
    {
        $original = ClientProposal::with('items')->findOrFail($id);

        $data = $original->toArray();
        unset($data['id'], $data['created_at'], $data['updated_at'], $data['deleted_at'],
              $data['created_by'], $data['updated_by']);

        $data['parent_id'] = $original->id;
        $data['is_additive'] = $overrides['is_additive'] ?? false;
        $data['status'] = $this->resolveInitialStatus();
        $data['created_by'] = auth()->id();
        $data['updated_by'] = auth()->id();
        $data['title'] = $this->resolveProposalTitle($data, (int) $original->client_id, $original->title);

        // Merge de overrides do formulário
        $data = array_merge($data, $overrides);
        unset($data['id']);

        return DB::transaction(function () use ($data, $original) {
            $version = ClientProposal::create($this->sanitizeProposalPayload($data));

            // Copiar itens do original
            foreach ($original->items as $item) {
                $itemData = $item->toArray();
                unset($itemData['id'], $itemData['created_at'], $itemData['updated_at'],
                      $itemData['deleted_at']);
                $itemData['proposal_id'] = $version->id;
                $itemData['company_id'] = $version->company_id;
                ClientProposalItem::create($itemData);
            }

            return $version->fresh($this->proposalRelations());
        });
    }

    /**
     * Update an existing proposal
     */
    public function update(int $id, array $data): ClientProposal
    {
        $proposal = ClientProposal::findOrFail($id);

        // Verificar imutabilidade
        if (!$proposal->canEdit()) {
            throw ValidationException::withMessages([
                'proposal' => ['Este registro não pode ser editado no status atual.']
            ]);
        }

        return DB::transaction(function () use ($proposal, $data) {
            $oldStatus = $proposal->status;
            $payload = $data;

            $type = ClientProposal::TYPE_PROPOSAL;
            $payload['type'] = $type;
            $payload['is_additive'] = !empty($payload['is_additive']);
            $payload['title'] = $this->resolveProposalTitle($payload, (int) $proposal->client_id, $proposal->title);
            $payload['end_date'] = null;
            $payload['status'] = $payload['status'] ?? $proposal->status;

            $proposal->update($this->sanitizeProposalPayload($payload));
            $freshProposal = $proposal->fresh(['items']);
            $this->syncContractFromProposal($freshProposal);
            $newStatus = $freshProposal->status;

            // Atualizar status do cliente conforme mudanças
            if ($freshProposal->isProposal() && $oldStatus !== $newStatus) {
                $this->syncClientStatusFromProposal((int) $freshProposal->client_id, $newStatus);
                $this->registerProposalStatusOccurrence($freshProposal, (string) $newStatus);
            }
            return $freshProposal;
        });
    }

    /**
     * Delete a proposal
     */
    public function delete(int $id): void
    {
        $proposal = ClientProposal::findOrFail($id);

        if (!$proposal->canDelete()) {
            throw ValidationException::withMessages([
                'proposal' => ['Este registro não pode ser excluído no status atual.']
            ]);
        }

        $proposal->delete();
    }

    /**
     * Add item to proposal
     */
    public function addItem(int $proposalId, array $data): ClientProposalItem
    {
        $proposal = ClientProposal::findOrFail($proposalId);
        $service = $this->resolveService((int) $proposal->company_id, (int) $data['service_id']);
        
        $data['proposal_id'] = $proposalId;
        $data['company_id'] = (int) request()->attributes->get('company_id');
        $data['service_name'] = $service->name;
        
        return ClientProposalItem::create($data);
    }

    /**
     * Update proposal item
     */
    public function updateItem(int $itemId, array $data): ClientProposalItem
    {
        $item = ClientProposalItem::findOrFail($itemId);
        $payload = $data;

        if (array_key_exists('service_id', $payload) && $payload['service_id']) {
            $service = $this->resolveService((int) $item->company_id, (int) $payload['service_id']);
            $payload['service_name'] = $service->name;
        }
        $item->update($payload);
        return $item->fresh('service');
    }

    /**
     * Delete proposal item
     */
    public function deleteItem(int $itemId): void
    {
        ClientProposalItem::findOrFail($itemId)->delete();
    }

    private function resolveService(int $companyId, int $serviceId): Service
    {
        $service = Service::query()
            ->forCompany($companyId)
            ->where('is_active', true)
            ->find($serviceId);

        if (!$service) {
            throw ValidationException::withMessages([
                'service_id' => ['Selecione um serviço ativo válido.'],
            ]);
        }

        return $service;
    }

    private function resolveProposalTitle(array $data, int $clientId, ?string $fallbackTitle = null): string
    {
        $rawTitle = trim((string) ($data['title'] ?? ''));
        if ($rawTitle !== '') {
            return Str::limit($rawTitle, 255, '');
        }

        if (!empty($fallbackTitle)) {
            return Str::limit((string) $fallbackTitle, 255, '');
        }

        $client = Client::query()->select(['id', 'name'])->find($clientId);
        $clientName = trim((string) ($client?->name ?? 'Cliente'));
        $prefix = 'Proposta';

        return Str::limit(sprintf('%s - %s - %s', $prefix, $clientName, now()->format('d-m-Y')), 255, '');
    }

    private function sanitizeProposalPayload(array $data): array
    {
        $columns = $this->getProposalColumns();

        if (!in_array('is_additive', $columns, true)) {
            unset($data['is_additive']);
        }

        if (!in_array('parent_id', $columns, true)) {
            unset($data['parent_id']);
        }

        if (!in_array('validity_date', $columns, true)) {
            unset($data['validity_date']);
        }

        if (!in_array('closed_at', $columns, true)) {
            unset($data['closed_at']);
        }

        unset($data['end_date']);

        return array_intersect_key($data, array_flip($columns));
    }

    private function resolveInitialStatus(): string
    {
        return $this->hasProposalColumn('is_additive')
            ? ClientProposal::STATUS_RASCUNHO
            : ClientProposal::STATUS_EM_ANALISE;
    }

    private function hasProposalColumn(string $column): bool
    {
        return in_array($column, $this->getProposalColumns(), true);
    }

    private function getProposalColumns(): array
    {
        if ($this->proposalColumns === null) {
            $this->proposalColumns = Schema::getColumnListing('client_proposals');
        }

        return $this->proposalColumns;
    }

    private function proposalRelations(): array
    {
        $relations = ['items.service'];

        if ($this->hasProposalColumn('parent_id')) {
            $relations[] = 'parent';
            $relations[] = 'children';
        }

        return $relations;
    }

    private function proposalDetailRelations(): array
    {
        return array_merge(['client'], $this->proposalRelations());
    }

    private function syncClientStatusFromProposal(int $clientId, string $proposalStatus): void
    {
        $client = Client::find($clientId);
        if (!$client) {
            return;
        }

        if ($proposalStatus === ClientProposal::STATUS_EM_ANALISE) {
            $client->update(['status' => $this->resolveClientStatusValue('em_negociacao', (string) $client->status)]);
            return;
        }

        if ($proposalStatus === ClientProposal::STATUS_FECHADA) {
            $client->update(['status' => $this->resolveClientStatusValue('fechado', (string) $client->status)]);
            return;
        }

        if (in_array($proposalStatus, [ClientProposal::STATUS_RECUSADA, ClientProposal::STATUS_SEM_INTERESSE], true)) {
            $client->update(['status' => $this->resolveClientStatusValue('sem_interesse', (string) $client->status)]);
        }
    }

    private function resolveClientStatusValue(string $targetStatus, string $fallbackStatus): string
    {
        $availableStatuses = $this->getClientStatusValues();

        $candidates = match ($targetStatus) {
            'em_negociacao' => ['em_negociacao', 'negociacao', 'contatado'],
            'fechado' => ['fechado', 'contrato_fechado', 'ativo'],
            'sem_interesse' => ['sem_interesse', 'inativo', 'cancelado'],
            default => [$targetStatus],
        };

        foreach ($candidates as $candidate) {
            if (in_array($candidate, $availableStatuses, true)) {
                return $candidate;
            }
        }

        return in_array($fallbackStatus, $availableStatuses, true)
            ? $fallbackStatus
            : ($availableStatuses[0] ?? 'prospeccao');
    }

    private function getClientStatusValues(): array
    {
        if ($this->clientStatusValues !== null) {
            return $this->clientStatusValues;
        }

        $column = DB::selectOne("SHOW COLUMNS FROM clients LIKE 'status'");
        $type = is_object($column) ? (string) ($column->Type ?? '') : (string) ($column['Type'] ?? '');

        preg_match_all("/'([^']+)'/", $type, $matches);

        return $this->clientStatusValues = $matches[1] ?? [];
    }

    private function syncContractFromProposal(ClientProposal $proposal): void
    {
        if (!$proposal->isProposal() || $proposal->status !== ClientProposal::STATUS_FECHADA || empty($proposal->start_date)) {
            return;
        }

        $client = Client::find($proposal->client_id);
        if (!$client) {
            return;
        }

        $contract = Contract::query()->firstOrNew([
            'company_id' => (int) $proposal->company_id,
            'source_proposal_id' => (int) $proposal->id,
        ]);

        $contract->fill([
            'client_id' => (int) $proposal->client_id,
            'client_name' => $client->name,
            'status' => 'ACTIVE',
            'contract_type' => $contract->contract_type ?: 'NEW',
            'code_or_identifier' => $contract->code_or_identifier ?: sprintf('CTR-%06d', $proposal->id),
            'start_date' => $proposal->start_date,
            'end_date' => null,
            'monthly_value' => $proposal->total_value,
        ]);
        $contract->save();

        ContractService::query()
            ->where('company_id', (int) $proposal->company_id)
            ->where('contract_id', (int) $contract->id)
            ->delete();

        $proposal->loadMissing('items');

        foreach ($proposal->items as $item) {
            $role = $this->resolveRoleFromProposalItem($proposal, $item);

            ContractService::create([
                'company_id' => (int) $proposal->company_id,
                'contract_id' => (int) $contract->id,
                'role_id' => (int) $role->id,
                'quantity' => (int) ($item->quantity ?: 0),
                'unit_value' => $item->unit_value,
                'total_value' => $item->total_value,
                'notes' => $this->normalizeContractServiceNotes($item->notes),
            ]);
        }
    }

    private function resolveRoleFromProposalItem(ClientProposal $proposal, ClientProposalItem $item): Role
    {
        $roleName = trim((string) ($item->service_name ?: $item->service?->name ?: 'Servico'));

        $role = Role::query()
            ->where('company_id', (int) $proposal->company_id)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($roleName)])
            ->first();

        if ($role) {
            return $role;
        }

        return Role::create([
            'company_id' => (int) $proposal->company_id,
            'name' => Str::limit($roleName, 120, ''),
            'status' => 'ACTIVE',
        ]);
    }

    private function normalizeContractServiceNotes(?string $notes): ?string
    {
        $notes = trim((string) $notes);

        return $notes !== '' ? $notes : null;
    }

    private function registerProposalStatusOccurrence(ClientProposal $proposal, string $status): void
    {
        if ($status === ClientProposal::STATUS_FECHADA) {
            $this->occurrenceService->registerSystemOccurrence(
                (int) $proposal->company_id,
                (int) $proposal->client_id,
                'proposal_closed',
                'Proposta fechada',
                sprintf('A proposta "%s" foi fechada em %s.', $proposal->title, optional($proposal->closed_at)->format('d/m/Y') ?? now()->format('d/m/Y')),
            );
            return;
        }

        if ($status === ClientProposal::STATUS_EM_ANALISE) {
            $this->occurrenceService->registerSystemOccurrence(
                (int) $proposal->company_id,
                (int) $proposal->client_id,
                'proposal_negotiation',
                'Proposta em negociação',
                sprintf('A proposta "%s" entrou em negociação.', $proposal->title),
            );
        }
    }
}
