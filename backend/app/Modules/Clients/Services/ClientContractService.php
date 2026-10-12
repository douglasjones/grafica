<?php

namespace App\Modules\Clients\Services;

use App\Models\Contract;
use App\Models\ContractService;
use App\Modules\Auth\Models\Company;
use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientProposal;
use App\Modules\Settings\Models\Role;
use App\Modules\Settings\Models\Service;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ClientContractService
{
    private ?array $clientStatusValues = null;

    public function listByClient(int $clientId): Collection
    {
        return Contract::query()
            ->with(['services.role', 'services.service', 'sourceProposal', 'linkedCompany'])
            ->where('client_id', $clientId)
            ->orderByDesc('created_at')
            ->get();
    }

    public function create(int $clientId, array $data): Contract
    {
        $companyId = (int) request()->attributes->get('company_id');
        $client = Client::query()
            ->where('company_id', $companyId)
            ->findOrFail($clientId);

        return DB::transaction(function () use ($client, $companyId, $data) {
            $contract = Contract::create([
                'company_id' => $companyId,
                'client_id' => (int) $client->id,
                'source_proposal_id' => $this->resolveProposalId($client, $data['source_proposal_id'] ?? null),
                'linked_company_id' => $this->resolveLinkedCompanyId($data['linked_company_id'] ?? null),
                'contract_type' => 'NEW',
                'contract_category' => (string) $data['contract_category'],
                'code_or_identifier' => null,
                'client_name' => (string) $client->name,
                'status' => (string) $data['status'],
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'] ?? null,
                'monthly_value' => $data['monthly_value'] ?? null,
            ]);

            if (! $contract->code_or_identifier) {
                $contract->update([
                    'code_or_identifier' => $this->generateCode((int) $contract->id),
                ]);
            }

            $this->syncItems($contract, $data['items'] ?? []);
            $this->syncClientStatus($client, (string) $contract->status);

            return $contract->fresh(['services.role', 'services.service', 'sourceProposal', 'linkedCompany']);
        });
    }

    public function update(int $id, array $data): Contract
    {
        $companyId = (int) request()->attributes->get('company_id');
        $contract = Contract::query()
            ->where('company_id', $companyId)
            ->findOrFail($id);

        $client = Client::query()
            ->where('company_id', $companyId)
            ->find($contract->client_id);

        if (! $client) {
            throw ValidationException::withMessages([
                'client_id' => ['Cliente do contrato não encontrado.'],
            ]);
        }

        return DB::transaction(function () use ($contract, $client, $data) {
            $updates = [
                'source_proposal_id' => $this->resolveProposalId($client, $data['source_proposal_id'] ?? null),
                'linked_company_id' => $this->resolveLinkedCompanyId($data['linked_company_id'] ?? null),
                'contract_category' => (string) $data['contract_category'],
                'status' => (string) $data['status'],
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'] ?? null,
                'monthly_value' => $data['monthly_value'] ?? null,
            ];

            $contract->update($updates);

            $this->syncItems($contract, $data['items'] ?? []);
            $this->syncClientStatus($client, (string) $contract->fresh()->status);

            return $contract->fresh(['services.role', 'services.service', 'sourceProposal', 'linkedCompany']);
        });
    }

    private function resolveProposalId(Client $client, mixed $proposalId): ?int
    {
        if (! $proposalId) {
            return null;
        }

        $proposal = ClientProposal::query()
            ->where('company_id', (int) $client->company_id)
            ->where('client_id', (int) $client->id)
            ->find($proposalId);

        if (! $proposal) {
            throw ValidationException::withMessages([
                'source_proposal_id' => ['Selecione uma proposta valida deste cliente.'],
            ]);
        }

        return (int) $proposal->id;
    }

    private function generateCode(int $contractId): string
    {
        return sprintf('CTR-%06d', $contractId);
    }

    private function resolveLinkedCompanyId(mixed $companyId): ?int
    {
        if (! $companyId) {
            return null;
        }

        $userId = (int) (Auth::id() ?? 0);

        $hasAccess = DB::table('user_company_access')
            ->where('user_id', $userId)
            ->where('company_id', (int) $companyId)
            ->exists();

        if (! $hasAccess) {
            throw ValidationException::withMessages([
                'linked_company_id' => ['Selecione uma empresa vinculada ao seu usuario.'],
            ]);
        }

        $company = Company::query()->find($companyId);

        if (! $company) {
            throw ValidationException::withMessages([
                'linked_company_id' => ['Selecione uma empresa vinculada valida.'],
            ]);
        }

        return (int) $company->id;
    }

    private function syncClientStatus(Client $client, string $status): void
    {
        if (strtolower(trim($status)) === 'active') {
            $client->update([
                'status' => $this->resolveClientStatusValue('fechado', (string) $client->status),
            ]);
        }
    }

    private function resolveClientStatusValue(string $targetStatus, string $fallbackStatus): string
    {
        $availableStatuses = $this->getClientStatusValues();

        $candidates = match ($targetStatus) {
            'fechado' => ['fechado', 'contrato_fechado', 'ativo'],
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

    private function syncItems(Contract $contract, array $items): void
    {
        ContractService::query()
            ->where('company_id', (int) $contract->company_id)
            ->where('contract_id', (int) $contract->id)
            ->delete();

        foreach ($items as $item) {
            $service = $this->resolveService((int) $contract->company_id, (int) $item['service_id']);
            $role = $this->resolveRole((int) $contract->company_id, $service->name);

            ContractService::create([
                'company_id' => (int) $contract->company_id,
                'contract_id' => (int) $contract->id,
                'service_id' => (int) $service->id,
                'service_name' => $service->name,
                'role_id' => (int) $role->id,
                'quantity' => (int) $item['quantity'],
                'unit_value' => $item['unit_value'] ?? 0,
                'total_value' => $item['total_value'] ?? 0,
                'notes' => $this->nullableString($item['notes'] ?? null),
            ]);
        }
    }

    private function resolveService(int $companyId, int $serviceId): Service
    {
        $service = Service::query()
            ->where('company_id', $companyId)
            ->where('is_active', true)
            ->find($serviceId);

        if (! $service) {
            throw ValidationException::withMessages([
                'items' => ['Selecione um servico ativo valido para o contrato.'],
            ]);
        }

        return $service;
    }

    private function resolveRole(int $companyId, string $serviceName): Role
    {
        $normalizedName = trim($serviceName);

        $role = Role::query()
            ->where('company_id', $companyId)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($normalizedName)])
            ->first();

        if ($role) {
            return $role;
        }

        return Role::create([
            'company_id' => $companyId,
            'name' => Str::limit($normalizedName, 120, ''),
            'status' => 'ACTIVE',
        ]);
    }

    private function nullableString(mixed $value): ?string
    {
        $text = trim((string) ($value ?? ''));

        return $text !== '' ? $text : null;
    }
}
