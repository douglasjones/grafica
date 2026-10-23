<?php

namespace App\Modules\TechnicalSheets\Presenters;

use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/**
 * SPEC GRAF-BASE-04.B §5.5/§5.8 — representação da ficha técnica.
 *
 * O status da ficha **nunca** é lido de coluna: é derivado das versões na
 * ordem `active` > `draft` > `inactive` (§5.8). O objeto `current_version` da
 * listagem é o `VersionSummary` completo; no detalhe ele é substituído pela
 * versão completa (`TechnicalSheetVersionPresenter::toArray`).
 */
class TechnicalSheetPresenter
{
    public function __construct(private readonly TechnicalSheetVersionPresenter $versions)
    {
    }

    /**
     * `TechnicalSheetSummary` de §5.5.
     *
     * @return array<string, mixed>
     */
    public function summary(TechnicalSheet $sheet): array
    {
        $versions = $sheet->relationLoaded('versions') ? $sheet->versions : collect();
        $active = $versions->firstWhere('status', TechnicalSheetVersion::STATUS_ACTIVE);
        $draft = $versions->firstWhere('status', TechnicalSheetVersion::STATUS_DRAFT);
        $current = $sheet->relationLoaded('currentVersion')
            ? $sheet->currentVersion
            : $versions->first();

        $status = $active !== null
            ? TechnicalSheetVersion::STATUS_ACTIVE
            : ($draft !== null ? TechnicalSheetVersion::STATUS_DRAFT : TechnicalSheetVersion::STATUS_INACTIVE);

        $item = $sheet->item;

        return [
            'id' => $sheet->id,
            'code' => $sheet->code,
            'name' => $sheet->name,
            'notes' => $sheet->notes,
            'catalog_item_id' => $sheet->catalog_item_id,
            'catalog_item_code' => $item?->code,
            'catalog_item_name' => $item?->name,
            'catalog_item_unit' => $item?->unit,
            'status' => $status,
            'status_label' => TechnicalSheet::statusLabel($status),
            'current_version' => ($current !== null && $item !== null)
                ? $this->versions->summary($current, $item)
                : null,
            'draft_version' => $draft !== null
                ? ['id' => $draft->id, 'version' => (int) $draft->version]
                : null,
            'last_version_number' => (int) $sheet->last_version_number,
            'versions_count' => isset($sheet->versions_count)
                ? (int) $sheet->versions_count
                : $versions->count(),
            'updated_at' => $sheet->updated_at?->toIso8601String(),
            'created_at' => $sheet->created_at?->toIso8601String(),
        ];
    }

    /**
     * `GET /{id}`: resumo + histórico resumido + versão corrente completa.
     *
     * @return array<string, mixed>
     */
    public function detail(TechnicalSheet $sheet): array
    {
        $data = $this->summary($sheet);
        $item = $sheet->item;

        $versions = $sheet->relationLoaded('versions') ? $sheet->versions : collect();
        $current = $sheet->relationLoaded('currentVersion')
            ? $sheet->currentVersion
            : $versions->first();

        $data['versions'] = $item !== null ? $this->versions->summaries($versions, $item) : [];
        $data['current_version'] = ($current !== null && $item !== null)
            ? $this->versions->toArray($current, $item)
            : null;

        return $data;
    }

    /**
     * @return array<string, mixed>
     */
    public function paginated(LengthAwarePaginator $paginator): array
    {
        return [
            'data' => collect($paginator->items())
                ->map(fn (TechnicalSheet $sheet) => $this->summary($sheet))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ];
    }
}
