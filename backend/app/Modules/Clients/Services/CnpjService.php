<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\Client;
use App\Modules\Clients\Models\ClientGroup;
use App\Modules\Cpanel\Services\CnpjLookupService;
use Illuminate\Database\Eloquent\Model;

class CnpjService
{
    public function __construct(private readonly CnpjLookupService $lookupService)
    {
    }

    public function normalize(?string $cnpj): string
    {
        return preg_replace('/\D/', '', (string) $cnpj) ?? '';
    }

    public function validate(?string $cnpj): bool
    {
        $normalized = $this->normalize($cnpj);

        if (!preg_match('/^\d{14}$/', $normalized) || preg_match('/^(\d)\1{13}$/', $normalized)) {
            return false;
        }

        $base = substr($normalized, 0, 12);
        $digit1 = $this->calculateCheckDigit($base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
        $digit2 = $this->calculateCheckDigit($base . $digit1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

        return $normalized === $base . $digit1 . $digit2;
    }

    public function isUnique(string $cnpj, ?int $excludeId = null, string $table = 'clients'): bool
    {
        $normalized = $this->normalize($cnpj);
        $query = match ($table) {
            'client_groups' => ClientGroup::query()->withoutGlobalScopes()->where('cnpj', $normalized),
            default => Client::query()->withoutGlobalScopes()->where('cnpj', $normalized),
        };

        return !$query
            ->whereNull('deleted_at')
            ->when($excludeId !== null, fn ($builder) => $builder->where('id', '!=', $excludeId))
            ->exists();
    }

    public function lookup(string $cnpj): ?array
    {
        return $this->lookupService->lookup($this->normalize($cnpj));
    }

    public function archiveSoftDeletedCnpj(Model $model, string $column = 'cnpj'): void
    {
        $current = (string) $model->getAttribute($column);

        if ($current === '') {
            return;
        }

        $prefix = substr($current, 0, 8);
        $suffix = str_pad((string) (((int) $model->getKey()) % 1000000), 6, '0', STR_PAD_LEFT);

        $model->forceFill([$column => $prefix . $suffix])->saveQuietly();
    }

    private function calculateCheckDigit(string $value, array $weights): int
    {
        $sum = 0;

        foreach ($weights as $index => $weight) {
            $sum += ((int) $value[$index]) * $weight;
        }

        $rest = $sum % 11;

        return $rest < 2 ? 0 : 11 - $rest;
    }
}
