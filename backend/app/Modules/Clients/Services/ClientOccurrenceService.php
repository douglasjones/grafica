<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientOccurrence;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class ClientOccurrenceService
{
    private ?array $clientStatusValues = null;

    public function listByClient(int $companyId, int $clientId): Collection
    {
        if (!$this->occurrencesTableExists()) {
            return new Collection();
        }

        $this->assertClientExists($companyId, $clientId);

        return ClientOccurrence::query()
            ->forCompany($companyId)
            ->where('client_id', $clientId)
            ->orderByRaw('CASE WHEN status = ? THEN 0 ELSE 1 END', ['open'])
            ->orderByDesc('created_at')
            ->get();
    }

    public function create(int $companyId, int $clientId, array $payload): ClientOccurrence
    {
        $this->assertOccurrencesFeatureAvailable();
        $client = $this->assertClientExists($companyId, $clientId);

        $occurrence = ClientOccurrence::query()->create([
            'company_id' => $companyId,
            'client_id' => $client->id,
            'type' => (string) $payload['type'],
            'title' => trim((string) $payload['title']),
            'description' => $payload['description'] ? trim((string) $payload['description']) : null,
            'source' => (string) ($payload['source'] ?? 'manual'),
            'status' => (string) ($payload['status'] ?? 'open'),
            'remind_at' => $payload['remind_at'] ?? null,
            'resolved_at' => ($payload['status'] ?? 'open') === 'resolved' ? now() : null,
        ]);

        $this->syncClientStatusFromOccurrence($client, (string) $occurrence->type);

        return $occurrence->fresh(['createdByUser', 'updatedByUser']);
    }

    public function update(int $companyId, int $id, array $payload): ClientOccurrence
    {
        $this->assertOccurrencesFeatureAvailable();
        $occurrence = ClientOccurrence::query()
            ->forCompany($companyId)
            ->findOrFail($id);

        $status = (string) ($payload['status'] ?? $occurrence->status);

        $updates = [
            'type' => (string) ($payload['type'] ?? $occurrence->type),
            'title' => isset($payload['title']) ? trim((string) $payload['title']) : $occurrence->title,
            'description' => array_key_exists('description', $payload)
                ? ($payload['description'] ? trim((string) $payload['description']) : null)
                : $occurrence->description,
            'status' => $status,
            'remind_at' => array_key_exists('remind_at', $payload) ? ($payload['remind_at'] ?: null) : $occurrence->remind_at,
        ];

        $occurrence->fill($updates);

        if ($status === 'resolved' && $occurrence->resolved_at === null) {
            $occurrence->resolved_at = now();
        }

        if ($status === 'open') {
            $occurrence->resolved_at = null;
        }

        $occurrence->save();
        $this->syncClientStatusFromOccurrence($occurrence->client, (string) $occurrence->type);

        return $occurrence->fresh(['createdByUser', 'updatedByUser']);
    }

    public function registerSystemOccurrence(
        int $companyId,
        int $clientId,
        string $type,
        string $title,
        ?string $description = null,
        string $status = 'open'
    ): ClientOccurrence
    {
        if (!$this->occurrencesTableExists()) {
            return new ClientOccurrence([
                'company_id' => $companyId,
                'client_id' => $clientId,
                'type' => $type,
                'title' => $title,
                'description' => $description,
                'source' => 'system',
                'status' => $status,
            ]);
        }

        return $this->create($companyId, $clientId, [
            'type' => $type,
            'title' => $title,
            'description' => $description,
            'source' => 'system',
            'status' => $status,
        ]);
    }

    private function assertClientExists(int $companyId, int $clientId): Client
    {
        $client = Client::query()
            ->where('company_id', $companyId)
            ->find($clientId);

        if (!$client) {
            throw ValidationException::withMessages([
                'client_id' => ['Cliente não encontrado para registrar ocorrência.'],
            ]);
        }

        return $client;
    }

    private function assertOccurrencesFeatureAvailable(): void
    {
        if ($this->occurrencesTableExists()) {
            return;
        }

        throw ValidationException::withMessages([
            'occurrences' => ['A estrutura de ocorrências comerciais ainda não foi migrada neste ambiente.'],
        ]);
    }

    private function occurrencesTableExists(): bool
    {
        return Schema::hasTable('client_occurrences');
    }

    private function syncClientStatusFromOccurrence(?Client $client, string $occurrenceType): void
    {
        if (!$client) {
            return;
        }

        if ($occurrenceType !== 'sem_interesse') {
            return;
        }

        $client->update([
            'status' => $this->resolveClientStatusValue('sem_interesse', (string) $client->status),
        ]);
    }

    private function resolveClientStatusValue(string $targetStatus, string $fallbackStatus): string
    {
        $availableStatuses = $this->getClientStatusValues();

        $candidates = match ($targetStatus) {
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
}