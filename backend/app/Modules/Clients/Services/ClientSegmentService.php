<?php

namespace App\Modules\Clients\Services;

use App\Modules\Clients\Models\ClientSegment;
use Illuminate\Support\Collection;

class ClientSegmentService
{
    private const DEFAULT_SEGMENTS = [
        'Varejo',
        'Saúde',
        'Educação',
        'Condomínio',
        'Shopping',
        'Indústria',
        'Logística',
        'Governo',
        'Escritórios',
        'Hotelaria',
        'Outro',
    ];

    public function list(int $companyId): Collection
    {
        $segments = ClientSegment::query()
            ->forCompany($companyId)
            ->orderBy('name')
            ->get();

        if ($segments->isNotEmpty()) {
            return $segments;
        }

        $this->ensureDefaultSegments($companyId);

        return ClientSegment::query()
            ->forCompany($companyId)
            ->orderBy('name')
            ->get();
    }

    public function create(int $companyId, array $payload): ClientSegment
    {
        return ClientSegment::query()->create([
            'company_id' => $companyId,
            'name' => trim((string) $payload['name']),
            'is_active' => (bool) ($payload['is_active'] ?? true),
        ]);
    }

    public function update(int $companyId, int $id, array $payload): ClientSegment
    {
        $segment = ClientSegment::query()->forCompany($companyId)->findOrFail($id);
        $segment->fill([
            'name' => trim((string) $payload['name']),
            'is_active' => (bool) ($payload['is_active'] ?? $segment->is_active),
        ])->save();

        return $segment->fresh();
    }

    public function delete(int $companyId, int $id): void
    {
        $segment = ClientSegment::query()->forCompany($companyId)->findOrFail($id);
        $segment->delete();
    }

    private function ensureDefaultSegments(int $companyId): void
    {
        foreach (self::DEFAULT_SEGMENTS as $segmentName) {
            ClientSegment::query()->firstOrCreate(
                [
                    'company_id' => $companyId,
                    'name' => $segmentName,
                ],
                [
                    'is_active' => true,
                ],
            );
        }
    }
}
