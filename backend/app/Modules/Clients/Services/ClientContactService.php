<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\ClientContact;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClientContactService
{
    private const LEGACY_ROLE_OPTIONS = [
        'comercial',
        'financeiro',
        'administrativo',
        'operacional',
        'diretoria',
        'outro',
    ];

    public function list(int $companyId, int $clientId): Collection
    {
        return ClientContact::query()
            ->forCompany($companyId)
            ->with(['createdByUser', 'updatedByUser'])
            ->where('client_id', $clientId)
            ->orderByDesc('is_main')
            ->orderBy('id')
            ->get();
    }

    public function create(int $companyId, int $clientId, array $payload): ClientContact
    {
        return DB::transaction(function () use ($companyId, $clientId, $payload) {
            $isMain = (bool) ($payload['is_main'] ?? false);
            $role = isset($payload['role']) ? trim((string) $payload['role']) : null;
            $legacyRole = $this->normalizeLegacyRole($role);

            if (!ClientContact::query()->forCompany($companyId)->where('client_id', $clientId)->exists()) {
                $isMain = true;
            }

            if ($isMain) {
                ClientContact::query()->forCompany($companyId)->where('client_id', $clientId)->update(['is_main' => false, 'principal' => false]);
            }

            return ClientContact::query()->create([
                'company_id' => $companyId,
                'client_id' => $clientId,
                'nome' => trim((string) $payload['name']),
                'funcao' => $role,
                'role' => $legacyRole,
                'telefone' => $payload['phone'] ?? null,
                'phone' => $payload['phone'] ?? null,
                'celular' => $payload['mobile'] ?? null,
                'mobile' => $payload['mobile'] ?? null,
                'whatsapp' => !empty($payload['is_whatsapp']) ? ($payload['mobile'] ?? null) : null,
                'is_whatsapp' => (bool) ($payload['is_whatsapp'] ?? false),
                'email' => $payload['email'] ?? null,
                'principal' => $isMain,
                'is_main' => $isMain,
                'notes' => $payload['notes'] ?? null,
            ]);
        });
    }

    public function update(int $companyId, int $id, array $payload): ClientContact
    {
        return DB::transaction(function () use ($companyId, $id, $payload) {
            $contact = ClientContact::query()->forCompany($companyId)->findOrFail($id);
            $isMain = (bool) ($payload['is_main'] ?? $contact->is_main);
            $role = array_key_exists('role', $payload) ? trim((string) $payload['role']) : ($contact->funcao ?? $contact->role);
            $legacyRole = $this->normalizeLegacyRole($role);

            if ($isMain) {
                ClientContact::query()->forCompany($companyId)
                    ->where('client_id', $contact->client_id)
                    ->where('id', '!=', $contact->id)
                    ->update(['is_main' => false, 'principal' => false]);
            }

            $contact->fill([
                'nome' => trim((string) $payload['name']),
                'funcao' => $role,
                'role' => $legacyRole,
                'telefone' => $payload['phone'] ?? null,
                'phone' => $payload['phone'] ?? null,
                'celular' => $payload['mobile'] ?? null,
                'mobile' => $payload['mobile'] ?? null,
                'whatsapp' => !empty($payload['is_whatsapp']) ? ($payload['mobile'] ?? null) : null,
                'is_whatsapp' => (bool) ($payload['is_whatsapp'] ?? false),
                'email' => $payload['email'] ?? null,
                'principal' => $isMain,
                'is_main' => $isMain,
                'notes' => $payload['notes'] ?? null,
            ])->save();

            return $contact->fresh(['createdByUser', 'updatedByUser']);
        });
    }

    public function delete(int $companyId, int $id): void
    {
        $contact = ClientContact::query()->forCompany($companyId)->findOrFail($id);

        if ($contact->is_main) {
            $hasAnother = ClientContact::query()
                ->forCompany($companyId)
                ->where('client_id', $contact->client_id)
                ->where('id', '!=', $contact->id)
                ->exists();

            if (!$hasAnother) {
                throw ValidationException::withMessages([
                    'contact' => ['O contato principal não pode ser removido sem definir outro como principal antes.'],
                ]);
            }
        }

        $contact->delete();
    }

    public function setMain(int $companyId, int $id): ClientContact
    {
        return DB::transaction(function () use ($companyId, $id) {
            $contact = ClientContact::query()->forCompany($companyId)->findOrFail($id);

            ClientContact::query()->forCompany($companyId)
                ->where('client_id', $contact->client_id)
                ->update(['is_main' => false, 'principal' => false]);

            $contact->forceFill(['is_main' => true, 'principal' => true])->save();

            return $contact->fresh(['createdByUser', 'updatedByUser']);
        });
    }

    private function normalizeLegacyRole(?string $role): string
    {
        $normalized = strtolower(trim((string) $role));

        if (in_array($normalized, self::LEGACY_ROLE_OPTIONS, true)) {
            return $normalized;
        }

        return 'outro';
    }
}
