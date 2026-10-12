<?php

namespace App\Modules\Settings\Services;

use App\Modules\Settings\Models\Service;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Validation\ValidationException;

class ServiceService
{
    public function list(int $companyId, bool $includeInactive = false): Collection
    {
        return Service::query()
            ->forCompany($companyId)
            ->when(!$includeInactive, fn ($query) => $query->where('is_active', true))
            ->orderBy('name')
            ->get();
    }

    public function create(int $companyId, array $payload): Service
    {
        $name = trim((string) $payload['name']);
        $this->assertUniqueName($companyId, $name);

        try {
            return Service::query()->create([
                'company_id' => $companyId,
                'name' => $name,
                'description' => $payload['description'] ?? null,
                'is_active' => (bool) ($payload['is_active'] ?? true),
            ]);
        } catch (QueryException $exception) {
            $this->throwFriendlyDuplicate($exception);
            throw $exception;
        }
    }

    public function update(int $companyId, int $id, array $payload): Service
    {
        $service = Service::query()->forCompany($companyId)->findOrFail($id);
        $name = trim((string) $payload['name']);
        $this->assertUniqueName($companyId, $name, $service->id);

        try {
            $service->fill([
                'name' => $name,
                'description' => $payload['description'] ?? null,
                'is_active' => (bool) ($payload['is_active'] ?? $service->is_active),
            ])->save();
        } catch (QueryException $exception) {
            $this->throwFriendlyDuplicate($exception);
            throw $exception;
        }

        return $service->fresh();
    }

    public function deactivate(int $companyId, int $id): void
    {
        $service = Service::query()->forCompany($companyId)->findOrFail($id);
        $service->forceFill(['is_active' => false])->save();
    }

    private function assertUniqueName(int $companyId, string $name, ?int $ignoreId = null): void
    {
        $exists = Service::query()
            ->forCompany($companyId)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])
            ->when($ignoreId !== null, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'name' => ['Já existe um serviço com este nome para a empresa.'],
            ]);
        }
    }

    private function throwFriendlyDuplicate(QueryException $exception): void
    {
        $message = mb_strtolower((string) $exception->getMessage());

        if (str_contains($message, 'services_company_id_name_unique')) {
            throw ValidationException::withMessages([
                'name' => ['Já existe um serviço com este nome para a empresa.'],
            ]);
        }
    }
}
