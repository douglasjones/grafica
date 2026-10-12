<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\ClientAddress;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ClientAddressService
{
    public function list(int $companyId, int $clientId): Collection
    {
        return ClientAddress::query()
            ->forCompany($companyId)
            ->with(['createdByUser', 'updatedByUser'])
            ->where('client_id', $clientId)
            ->orderByDesc('is_main')
            ->orderBy('id')
            ->get();
    }

    public function create(int $companyId, int $clientId, array $payload): ClientAddress
    {
        return DB::transaction(function () use ($companyId, $clientId, $payload) {
            $isMain = (bool) ($payload['is_main'] ?? false);

            if (!ClientAddress::query()->forCompany($companyId)->where('client_id', $clientId)->exists()) {
                $isMain = true;
            }

            if ($isMain) {
                ClientAddress::query()->forCompany($companyId)->where('client_id', $clientId)->update(['is_main' => false]);
            }

            return ClientAddress::query()->create([
                'company_id' => $companyId,
                'client_id' => $clientId,
                'type' => $payload['type'],
                'cep' => $payload['zip_code'],
                'logradouro' => $payload['street'],
                'numero' => $payload['number'],
                'complemento' => $payload['complement'] ?? null,
                'bairro' => $payload['district'],
                'cidade' => $payload['city'],
                'uf' => strtoupper((string) $payload['state']),
                'is_main' => $isMain,
            ]);
        });
    }

    public function update(int $companyId, int $id, array $payload): ClientAddress
    {
        return DB::transaction(function () use ($companyId, $id, $payload) {
            $address = ClientAddress::query()->forCompany($companyId)->findOrFail($id);
            $isMain = (bool) ($payload['is_main'] ?? $address->is_main);

            if ($isMain) {
                ClientAddress::query()->forCompany($companyId)
                    ->where('client_id', $address->client_id)
                    ->where('id', '!=', $address->id)
                    ->update(['is_main' => false]);
            }

            $address->fill([
                'type' => $payload['type'],
                'cep' => $payload['zip_code'],
                'logradouro' => $payload['street'],
                'numero' => $payload['number'],
                'complemento' => $payload['complement'] ?? null,
                'bairro' => $payload['district'],
                'cidade' => $payload['city'],
                'uf' => strtoupper((string) $payload['state']),
                'is_main' => $isMain,
            ])->save();

            return $address->fresh(['createdByUser', 'updatedByUser']);
        });
    }

    public function delete(int $companyId, int $id): void
    {
        $address = ClientAddress::query()->forCompany($companyId)->findOrFail($id);

        if ($address->is_main) {
            $hasAnother = ClientAddress::query()
                ->forCompany($companyId)
                ->where('client_id', $address->client_id)
                ->where('id', '!=', $address->id)
                ->exists();

            if (!$hasAnother) {
                throw ValidationException::withMessages([
                    'address' => ['O endereço principal não pode ser removido sem definir outro como principal antes.'],
                ]);
            }
        }

        $address->delete();
    }

    public function setMain(int $companyId, int $id): ClientAddress
    {
        return DB::transaction(function () use ($companyId, $id) {
            $address = ClientAddress::query()->forCompany($companyId)->findOrFail($id);

            ClientAddress::query()->forCompany($companyId)
                ->where('client_id', $address->client_id)
                ->update(['is_main' => false]);

            $address->forceFill(['is_main' => true])->save();

            return $address->fresh(['createdByUser', 'updatedByUser']);
        });
    }
}
