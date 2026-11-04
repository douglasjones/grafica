<?php

namespace App\Modules\TechnicalSheets\Services;

use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVariable;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Modules\TechnicalSheets\Support\UnitVocabulary;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-04.B §4/§5 — regras de escrita da ficha técnica.
 *
 * Princípios:
 * - TODO acesso é escopado por `company_id`; registro de outra empresa → 404;
 * - a ficha nasce com a versão 1 na mesma transação (INV-01);
 * - `status`/`active_guard`/`draft_guard` só são escritos aqui (INV-05);
 * - versão `active`/`inactive` é imutável: qualquer escrita → 409 (INV-12);
 * - o `PUT` da versão sincroniza filhos por `id`, sem substituição cega (R-11);
 * - nenhum fator de conversão é inferido (DA-07);
 * - toda mutação é auditada com resumo antes/depois (R-14).
 */
class TechnicalSheetService
{
    private const SORTABLE = ['code', 'name', 'updated_at', 'created_at'];

    /**
     * SPEC GRAF-BASE-04.R13-F1 §2 — modalidade de uma etapa **nova** criada sem
     * `setup_cost_mode` explícito.
     *
     * É a modalidade **legada** (`stage`), a mesma do default da coluna: um
     * cliente que ainda não conhece o campo continua produzindo exatamente o
     * total de antes do R13-F1 (nenhuma cobrança nova aparece por omissão). A
     * etapa **existente** atualizada sem o campo também preserva o que está
     * gravado — ver `resolveSetupCostMode()`.
     */
    private const DEFAULT_SETUP_COST_MODE_FOR_NEW_STAGE = TechnicalSheetStage::SETUP_COST_MODE_LEGACY;

    /**
     * Árvore completa necessária ao presenter e ao cálculo de aptidão.
     *
     * @var array<int, string>
     */
    private const VERSION_RELATIONS = [
        'stages.operation',
        'stages.resources.resource',
        'stages.materials.material',
        'variables.attribute',
    ];

    public function __construct(
        private readonly AuditLogService $auditLogService,
        private readonly TechnicalSheetReadinessService $readiness
    ) {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = TechnicalSheet::query()
            ->forCompany($companyId)
            ->with([
                'item:id,company_id,code,name,unit,status',
                'versions:id,technical_sheet_id,version,status',
                'currentVersion' => fn ($relation) => $relation
                    ->withCount('stages')
                    ->with(self::VERSION_RELATIONS),
            ])
            ->withCount('versions');

        $this->applySearch($query, $filters['q'] ?? $filters['search'] ?? null);

        if (!empty($filters['catalog_item_id'])) {
            $query->where('catalog_item_id', (int) $filters['catalog_item_id']);
        }

        $this->applyStatusFilter($query, $filters['status'] ?? null);

        $sort = in_array((string) ($filters['sort'] ?? 'updated_at'), self::SORTABLE, true)
            ? (string) ($filters['sort'] ?? 'updated_at')
            : 'updated_at';

        $direction = ($filters['direction'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        $perPage = max(1, min(100, (int) ($filters['per_page'] ?? 15)));

        return $query
            ->orderBy($sort, $direction)
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Seletores de §5.11. `attributes` só vem preenchido com `catalog_item_id`.
     *
     * @return array<string, mixed>
     */
    public function formOptions(int $companyId, ?int $catalogItemId = null): array
    {
        $items = CatalogItem::query()
            ->forCompany($companyId)
            ->where('status', CatalogItem::STATUS_ACTIVE)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'unit']);

        $operations = ProductiveOperation::query()
            ->forCompany($companyId)
            ->where('status', ProductiveOperation::STATUS_ACTIVE)
            ->with('process:id,code,name')
            ->orderBy('sequence')
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'productive_process_id']);

        $resources = ProductiveResource::query()
            ->forCompany($companyId)
            ->where('status', ProductiveResource::STATUS_ACTIVE)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'type', 'capacity_unit', 'fixed_setup_cost']);

        $materials = Material::query()
            ->forCompany($companyId)
            ->where('status', Material::STATUS_ACTIVE)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'unit']);

        $attributes = [];

        if ($catalogItemId !== null && $catalogItemId > 0) {
            $attributes = CatalogItemAttribute::query()
                ->where('company_id', $companyId)
                ->where('catalog_item_id', $catalogItemId)
                ->with(['options:id,catalog_item_attribute_id,value'])
                ->orderBy('position')
                ->orderBy('name')
                ->get()
                ->map(fn (CatalogItemAttribute $attribute) => [
                    'id' => $attribute->id,
                    'name' => $attribute->name,
                    'value_type' => $attribute->value_type,
                    'value_type_label' => CatalogItemAttribute::valueTypeLabel($attribute->value_type),
                    'options' => $attribute->supportsOptions()
                        ? $attribute->options
                            ->map(fn ($option) => ['id' => $option->id, 'value' => $option->value])
                            ->values()
                            ->all()
                        : [],
                ])
                ->values()
                ->all();
        }

        return [
            'items' => $items->map(fn (CatalogItem $item) => [
                'id' => $item->id,
                'code' => $item->code,
                'name' => $item->name,
                'unit' => $item->unit,
                'unit_label' => UnitVocabulary::labelOf($item->unit) ?? $item->unit,
            ])->values()->all(),
            'operations' => $operations->map(fn (ProductiveOperation $operation) => [
                'id' => $operation->id,
                'code' => $operation->code,
                'name' => $operation->name,
                'process_id' => $operation->productive_process_id,
                'process_name' => $operation->process?->name,
            ])->values()->all(),
            'resources' => $resources->map(fn (ProductiveResource $resource) => [
                'id' => $resource->id,
                'code' => $resource->code,
                'name' => $resource->name,
                'type' => $resource->type,
                'type_label' => ProductiveResource::TYPE_LABELS[$resource->type] ?? $resource->type,
                'capacity_unit' => $resource->capacity_unit,
                'capacity_unit_label' => ProductiveResource::CAPACITY_UNIT_LABELS[$resource->capacity_unit]
                    ?? $resource->capacity_unit,
                // R13-F2: o editor da etapa precisa do custo fixo de preparação
                // do recurso no momento em que ele é escolhido (antes de salvar),
                // para explicar a modalidade `resource`/`stage_plus_resource` e
                // avisar quando o vínculo não acrescenta custo ao lote.
                'fixed_setup_cost' => $resource->fixed_setup_cost,
            ])->values()->all(),
            'materials' => $materials->map(fn (Material $material) => [
                'id' => $material->id,
                'code' => $material->code,
                'name' => $material->name,
                'unit' => $material->unit,
                'unit_label' => Material::UNIT_LABELS[$material->unit] ?? $material->unit,
            ])->values()->all(),
            'units' => UnitVocabulary::toOptions(),
            'attributes' => $attributes,
            // R13-F1/F2: vocabulário da modalidade de preparação vem do modelo,
            // para o seletor da etapa não duplicar os rótulos em outro idioma.
            'setup_cost_modes' => collect(TechnicalSheetStage::SETUP_COST_MODES)
                ->map(fn (string $mode) => [
                    'value' => $mode,
                    'label' => TechnicalSheetStage::SETUP_COST_MODE_LABELS[$mode],
                ])
                ->values()
                ->all(),
        ];
    }

    public function find(int $companyId, int $id): TechnicalSheet
    {
        $sheet = TechnicalSheet::query()
            ->forCompany($companyId)
            ->with([
                'item:id,company_id,code,name,unit,status',
                'versions' => fn ($relation) => $relation
                    ->withCount('stages')
                    ->with('creator:id,name'),
                'currentVersion' => fn ($relation) => $relation
                    ->withCount('stages')
                    ->with(self::VERSION_RELATIONS),
            ])
            ->withCount('versions')
            ->find($id);

        if ($sheet === null) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        return $sheet;
    }

    /**
     * Histórico sem paginação real (§5.8): máximo histórico por ficha é pequeno.
     *
     * @return Collection<int, TechnicalSheetVersion>
     */
    public function versionHistory(int $companyId, int $sheetId): Collection
    {
        return $this->find($companyId, $sheetId)->versions;
    }

    public function findVersion(int $companyId, int $sheetId, int $versionId): TechnicalSheetVersion
    {
        $sheet = TechnicalSheet::query()->forCompany($companyId)->find($sheetId);

        if ($sheet === null) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        $version = TechnicalSheetVersion::query()
            ->where('company_id', $companyId)
            ->where('technical_sheet_id', $sheet->id)
            ->with(self::VERSION_RELATIONS)
            ->withCount('stages')
            ->find($versionId);

        if ($version === null) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        return $version;
    }

    private function applySearch(Builder $query, mixed $term): void
    {
        $term = trim((string) $term);

        if ($term === '') {
            return;
        }

        $like = '%' . addcslashes($term, '%_\\') . '%';

        $query->where(function (Builder $inner) use ($like) {
            $inner->where('code', 'like', $like)
                ->orWhere('name', 'like', $like)
                ->orWhereHas('item', fn (Builder $item) => $item->where('name', 'like', $like));
        });
    }

    /**
     * Status derivado (§5.8): nunca existe coluna para filtrar.
     */
    private function applyStatusFilter(Builder $query, mixed $status): void
    {
        $status = (string) $status;

        if ($status === TechnicalSheetVersion::STATUS_ACTIVE) {
            $query->whereHas('activeVersion');

            return;
        }

        if ($status === TechnicalSheetVersion::STATUS_DRAFT) {
            $query->whereDoesntHave('activeVersion')->whereHas('draftVersion');

            return;
        }

        if ($status === TechnicalSheetVersion::STATUS_INACTIVE) {
            $query->whereDoesntHave('activeVersion')->whereDoesntHave('draftVersion');
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): TechnicalSheet
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $item = $this->resolveItem($companyId, (int) $data['catalog_item_id']);
            $this->assertItemActive($item);

            $versionData = is_array($data['version'] ?? null) ? $data['version'] : [];
            $code = $this->normalizeCode((string) $data['code']);
            $name = trim((string) $data['name']);

            $this->assertUniqueCode($companyId, $code);
            $this->assertUniqueName($companyId, $item->id, $name);

            $sheet = TechnicalSheet::create([
                'company_id' => $companyId,
                'catalog_item_id' => $item->id,
                'code' => $code,
                'name' => $name,
                'notes' => $this->nullableString($data['notes'] ?? null),
                'last_version_number' => 1,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $version = TechnicalSheetVersion::create([
                'company_id' => $companyId,
                'technical_sheet_id' => $sheet->id,
                'version' => 1,
                'status' => TechnicalSheetVersion::STATUS_DRAFT,
                'active_guard' => null,
                'draft_guard' => 1,
                'origin_version_id' => null,
                'created_by' => $userId,
                'updated_by' => $userId,
            ] + $this->versionAttributes($versionData, $item));

            $this->syncStages($version, $companyId, $item, $versionData['stages'] ?? []);
            $this->syncVariables($version, $companyId, $item, $versionData['variables'] ?? []);

            $sheet = $this->find($companyId, $sheet->id);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet.created',
                $request,
                'technical_sheet',
                $sheet->id,
                null,
                $this->sheetAuditPayload($sheet) + ['initial_version' => 1]
            );

            return $sheet;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(int $companyId, int $id, array $data, ?int $userId, Request $request): TechnicalSheet
    {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $sheet = $this->find($companyId, $id);
            $before = $this->sheetAuditPayload($sheet);

            $itemId = (int) $data['catalog_item_id'];
            $code = $this->normalizeCode((string) $data['code']);
            $name = trim((string) $data['name']);

            $alreadyActivated = TechnicalSheetVersion::query()
                ->where('technical_sheet_id', $sheet->id)
                ->whereNotNull('activated_at')
                ->exists();

            if ($alreadyActivated && $itemId !== (int) $sheet->catalog_item_id) {
                throw ValidationException::withMessages([
                    'catalog_item_id' => [
                        'O produto da ficha não pode ser alterado após a ativação. Crie outra ficha.',
                    ],
                ]);
            }

            if ($alreadyActivated && $code !== $sheet->code) {
                throw ValidationException::withMessages([
                    'code' => ['O código da ficha não pode ser alterado após a ativação.'],
                ]);
            }

            $item = $this->resolveItem($companyId, $itemId);

            if ($itemId !== (int) $sheet->catalog_item_id) {
                $this->assertItemActive($item);
                $this->assertVariablesBelongToItem($companyId, $sheet->id, $item->id);
            }

            $this->assertUniqueCode($companyId, $code, $sheet->id);
            $this->assertUniqueName($companyId, $item->id, $name, $sheet->id);

            $sheet->fill([
                'catalog_item_id' => $item->id,
                'code' => $code,
                'name' => $name,
                'notes' => $this->nullableString($data['notes'] ?? null),
                'updated_by' => $userId,
            ])->save();

            $sheet = $this->find($companyId, $sheet->id);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet.updated',
                $request,
                'technical_sheet',
                $sheet->id,
                $before,
                $this->sheetAuditPayload($sheet)
            );

            return $sheet;
        });
    }

    public function delete(int $companyId, int $id, ?int $userId, Request $request): void
    {
        DB::transaction(function () use ($companyId, $id, $userId, $request) {
            $sheet = $this->find($companyId, $id);
            $before = $this->sheetAuditPayload($sheet);

            $wasActivated = TechnicalSheetVersion::query()
                ->where('technical_sheet_id', $sheet->id)
                ->whereNotNull('activated_at')
                ->exists();

            if ($wasActivated) {
                $this->conflict('Ficha com versão já ativada não pode ser excluída.');
            }

            $sheet->delete();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet.deleted',
                $request,
                'technical_sheet',
                $sheet->id,
                $before,
                null
            );
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function createVersion(
        int $companyId,
        int $sheetId,
        array $data,
        ?int $userId,
        Request $request
    ): TechnicalSheetVersion {
        return DB::transaction(function () use ($companyId, $sheetId, $data, $userId, $request) {
            $sheet = TechnicalSheet::query()
                ->forCompany($companyId)
                ->lockForUpdate()
                ->find($sheetId);

            if ($sheet === null) {
                abort(404, 'Ficha técnica não encontrada.');
            }

            $item = $this->resolveItem($companyId, (int) $sheet->catalog_item_id);

            if (!$item->isActive()) {
                throw ValidationException::withMessages([
                    'catalog_item_id' => ['O item do catálogo está inativo.'],
                ]);
            }

            $hasDraft = TechnicalSheetVersion::query()
                ->where('technical_sheet_id', $sheet->id)
                ->where('status', TechnicalSheetVersion::STATUS_DRAFT)
                ->exists();

            if ($hasDraft) {
                $this->conflict(
                    'Já existe uma versão em rascunho para esta ficha. Edite ou descarte o rascunho atual.'
                );
            }

            $blank = array_key_exists('origin_version_id', $data) && $data['origin_version_id'] === null;
            $origin = $blank ? null : $this->resolveOriginVersion($companyId, $sheet, $data);

            $nextVersion = (int) $sheet->last_version_number + 1;

            $version = TechnicalSheetVersion::create([
                'company_id' => $companyId,
                'technical_sheet_id' => $sheet->id,
                'version' => $nextVersion,
                'status' => TechnicalSheetVersion::STATUS_DRAFT,
                'active_guard' => null,
                'draft_guard' => 1,
                'origin_version_id' => $origin?->id,
                'base_quantity' => $origin !== null
                    ? $origin->base_quantity
                    : $this->decimal($data['base_quantity'] ?? 1, 4),
                'base_unit' => $origin !== null ? $origin->base_unit : (string) ($data['base_unit'] ?? $item->unit),
                'commercial_unit_factor' => $origin !== null
                    ? $origin->commercial_unit_factor
                    : $this->nullableDecimal($data['commercial_unit_factor'] ?? null, 6),
                'effective_from' => null,
                'notes' => null,
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            if ($origin !== null) {
                $this->cloneChildren($origin, $version, $companyId);
            } else {
                $this->syncStages($version, $companyId, $item, $data['stages'] ?? []);
                $this->syncVariables($version, $companyId, $item, $data['variables'] ?? []);
            }

            $sheet->forceFill([
                'last_version_number' => $nextVersion,
                'updated_by' => $userId,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet_version.created',
                $request,
                'technical_sheet_version',
                $version->id,
                null,
                [
                    'version' => $nextVersion,
                    'origin_version_id' => $origin?->id,
                    'technical_sheet_id' => $sheet->id,
                ]
            );

            return $this->findVersion($companyId, $sheet->id, $version->id);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function resolveOriginVersion(int $companyId, TechnicalSheet $sheet, array $data): TechnicalSheetVersion
    {
        $query = TechnicalSheetVersion::query()
            ->where('company_id', $companyId)
            ->where('technical_sheet_id', $sheet->id)
            ->with(self::VERSION_RELATIONS);

        if (!empty($data['origin_version_id'])) {
            $origin = $query->find((int) $data['origin_version_id']);

            if ($origin === null) {
                abort(404, 'Ficha técnica não encontrada.');
            }

            return $origin;
        }

        $origin = $query->orderByDesc('version')->first();

        if ($origin === null) {
            abort(404, 'Ficha técnica não encontrada.');
        }

        return $origin;
    }

    private function cloneChildren(
        TechnicalSheetVersion $origin,
        TechnicalSheetVersion $target,
        int $companyId
    ): void {
        foreach ($origin->stages as $stage) {
            $copy = TechnicalSheetStage::create([
                'company_id' => $companyId,
                'technical_sheet_version_id' => $target->id,
                'sequence' => $stage->sequence,
                'productive_operation_id' => $stage->productive_operation_id,
                'label' => $stage->label,
                'setup_time_minutes' => $stage->setup_time_minutes,
                'setup_cost' => $stage->setup_cost,
                // R13-F1 §2: a nova versão nasce com a mesma modalidade da
                // versão de origem — clonar não pode mudar a conta do lote.
                'setup_cost_mode' => $stage->setupCostMode(),
                'run_time_minutes' => $stage->run_time_minutes,
                'is_parallelizable' => (bool) $stage->is_parallelizable,
                'is_outsourced' => (bool) $stage->is_outsourced,
                'outsourced_cost' => $stage->outsourced_cost,
                'outsourced_cost_basis' => $stage->outsourced_cost_basis,
                'outsourced_supplier_name' => $stage->outsourced_supplier_name,
                'notes' => $stage->notes,
            ]);

            foreach ($stage->resources as $resource) {
                TechnicalSheetStageResource::create([
                    'company_id' => $companyId,
                    'technical_sheet_stage_id' => $copy->id,
                    'productive_resource_id' => $resource->productive_resource_id,
                    'quantity' => $resource->quantity,
                    'is_primary' => (bool) $resource->is_primary,
                    'notes' => $resource->notes,
                ]);
            }

            foreach ($stage->materials as $material) {
                TechnicalSheetStageMaterial::create([
                    'company_id' => $companyId,
                    'technical_sheet_stage_id' => $copy->id,
                    'material_id' => $material->material_id,
                    'consumption_mode' => $material->consumption_mode,
                    'quantity' => $material->quantity,
                    'unit' => $material->unit,
                    'material_unit_factor' => $material->material_unit_factor,
                    'base_unit_factor' => $material->base_unit_factor,
                    'waste_percent' => $material->waste_percent,
                    'notes' => $material->notes,
                ]);
            }
        }

        foreach ($origin->variables as $variable) {
            TechnicalSheetVariable::create([
                'company_id' => $companyId,
                'technical_sheet_version_id' => $target->id,
                'name' => $variable->name,
                'source' => $variable->source,
                'catalog_item_attribute_id' => $variable->catalog_item_attribute_id,
                'value_type' => $variable->value_type,
                'value' => $variable->value,
                'unit' => $variable->unit,
                'position' => $variable->position,
                'notes' => $variable->notes,
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateVersion(
        int $companyId,
        int $sheetId,
        int $versionId,
        array $data,
        ?int $userId,
        Request $request
    ): TechnicalSheetVersion {
        return DB::transaction(function () use ($companyId, $sheetId, $versionId, $data, $userId, $request) {
            $sheet = $this->find($companyId, $sheetId);
            $version = $this->findVersion($companyId, $sheetId, $versionId);

            if (!$version->isEditable()) {
                $this->conflict('Versão ativa ou inativa não pode ser alterada. Crie uma nova versão.');
            }

            $item = $sheet->item ?? $this->resolveItem($companyId, (int) $sheet->catalog_item_id);
            $before = $this->versionAuditPayload($version);

            $version->fill($this->versionAttributes($data, $item) + ['updated_by' => $userId])->save();

            $this->syncStages($version, $companyId, $item, $data['stages'] ?? []);
            $this->syncVariables($version, $companyId, $item, $data['variables'] ?? []);
            $this->assertVersionFactors($version->fresh(), $item);

            $version = $this->findVersion($companyId, $sheetId, $versionId);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet_version.updated',
                $request,
                'technical_sheet_version',
                $version->id,
                $before,
                $this->versionAuditPayload($version)
            );

            return $version;
        });
    }

    /**
     * @return array{version: TechnicalSheetVersion, message: string}
     */
    public function changeVersionStatus(
        int $companyId,
        int $sheetId,
        int $versionId,
        string $status,
        ?int $userId,
        Request $request
    ): array {
        if (!in_array($status, [TechnicalSheetVersion::STATUS_ACTIVE, TechnicalSheetVersion::STATUS_INACTIVE], true)) {
            throw ValidationException::withMessages([
                'status' => ["Status inválido. Use 'active' ou 'inactive'."],
            ]);
        }

        return DB::transaction(function () use ($companyId, $sheetId, $versionId, $status, $userId, $request) {
            $sheet = TechnicalSheet::query()
                ->forCompany($companyId)
                ->lockForUpdate()
                ->find($sheetId);

            if ($sheet === null) {
                abort(404, 'Ficha técnica não encontrada.');
            }

            $version = $this->findVersion($companyId, $sheet->id, $versionId);
            $item = $this->resolveItem($companyId, (int) $sheet->catalog_item_id);

            return $status === TechnicalSheetVersion::STATUS_ACTIVE
                ? $this->activate($companyId, $sheet, $version, $item, $userId, $request)
                : $this->inactivate($companyId, $sheet, $version, $userId, $request);
        });
    }

    /**
     * @return array{version: TechnicalSheetVersion, message: string}
     */
    private function activate(
        int $companyId,
        TechnicalSheet $sheet,
        TechnicalSheetVersion $version,
        CatalogItem $item,
        ?int $userId,
        Request $request
    ): array {
        if ($version->isActive()) {
            $this->conflict('A versão já está ativa.');
        }

        $wasInactive = $version->status === TechnicalSheetVersion::STATUS_INACTIVE;

        if ($wasInactive) {
            $latestVersion = TechnicalSheetVersion::query()
                ->where('technical_sheet_id', $sheet->id)
                ->max('version');

            if ((int) $version->version !== (int) $latestVersion) {
                $this->conflict(
                    'Somente a versão mais recente da ficha pode ser reativada. Crie uma nova versão.'
                );
            }
        }

        $evaluation = $this->readiness->evaluate($version, $item);

        if (!$evaluation['ready']) {
            $this->activationBlocked($evaluation['blockers']);
        }

        $previous = TechnicalSheetVersion::query()
            ->where('technical_sheet_id', $sheet->id)
            ->where('status', TechnicalSheetVersion::STATUS_ACTIVE)
            ->where('id', '!=', $version->id)
            ->first();

        if ($previous !== null) {
            $previousBefore = [
                'status' => $previous->status,
                'activated_at' => $previous->activated_at?->toIso8601String(),
                'inactivated_at' => null,
            ];

            $previous->forceFill([
                'status' => TechnicalSheetVersion::STATUS_INACTIVE,
                'active_guard' => null,
                'inactivated_at' => now(),
                'inactivated_by' => $userId,
                'updated_by' => $userId,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet_version.inactivated',
                $request,
                'technical_sheet_version',
                $previous->id,
                $previousBefore,
                [
                    'status' => $previous->status,
                    'activated_at' => $previous->activated_at?->toIso8601String(),
                    'inactivated_at' => $previous->inactivated_at?->toIso8601String(),
                ]
            );
        }

        $before = [
            'status' => $version->status,
            'activated_at' => $version->activated_at?->toIso8601String(),
            'inactivated_at' => $version->inactivated_at?->toIso8601String(),
        ];

        $version->forceFill([
            'status' => TechnicalSheetVersion::STATUS_ACTIVE,
            'active_guard' => 1,
            'draft_guard' => null,
            'activated_at' => now(),
            'activated_by' => $userId,
            'inactivated_at' => null,
            'inactivated_by' => null,
            'effective_from' => $version->effective_from ?? now()->toDateString(),
            'updated_by' => $userId,
        ])->save();

        $this->auditLogService->log(
            $userId,
            $companyId,
            'technical_sheet_version.activated',
            $request,
            'technical_sheet_version',
            $version->id,
            $before,
            [
                'status' => $version->status,
                'activated_at' => $version->activated_at?->toIso8601String(),
                'inactivated_at' => null,
            ]
        );

        return [
            'version' => $this->findVersion($companyId, $sheet->id, $version->id),
            'message' => $wasInactive ? 'Versão reativada com sucesso.' : 'Versão ativada com sucesso.',
        ];
    }

    /**
     * @return array{version: TechnicalSheetVersion, message: string}
     */
    private function inactivate(
        int $companyId,
        TechnicalSheet $sheet,
        TechnicalSheetVersion $version,
        ?int $userId,
        Request $request
    ): array {
        if ($version->status === TechnicalSheetVersion::STATUS_INACTIVE) {
            $this->conflict('A versão já está inativa.');
        }

        if (!$version->isActive()) {
            $this->conflict('Somente a versão ativa pode ser inativada.');
        }

        $before = [
            'status' => $version->status,
            'activated_at' => $version->activated_at?->toIso8601String(),
            'inactivated_at' => null,
        ];

        $version->forceFill([
            'status' => TechnicalSheetVersion::STATUS_INACTIVE,
            'active_guard' => null,
            'inactivated_at' => now(),
            'inactivated_by' => $userId,
            'updated_by' => $userId,
        ])->save();

        $this->auditLogService->log(
            $userId,
            $companyId,
            'technical_sheet_version.inactivated',
            $request,
            'technical_sheet_version',
            $version->id,
            $before,
            [
                'status' => $version->status,
                'activated_at' => $version->activated_at?->toIso8601String(),
                'inactivated_at' => $version->inactivated_at?->toIso8601String(),
            ]
        );

        return [
            'version' => $this->findVersion($companyId, $sheet->id, $version->id),
            'message' => 'Versão inativada com sucesso.',
        ];
    }

    public function discardVersion(
        int $companyId,
        int $sheetId,
        int $versionId,
        ?int $userId,
        Request $request
    ): void {
        DB::transaction(function () use ($companyId, $sheetId, $versionId, $userId, $request) {
            $sheet = TechnicalSheet::query()
                ->forCompany($companyId)
                ->lockForUpdate()
                ->find($sheetId);

            if ($sheet === null) {
                abort(404, 'Ficha técnica não encontrada.');
            }

            $version = $this->findVersion($companyId, $sheet->id, $versionId);

            if (!$version->isEditable()) {
                $this->conflict('Versão ativa ou inativa não pode ser alterada. Crie uma nova versão.');
            }

            $remaining = TechnicalSheetVersion::query()
                ->where('technical_sheet_id', $sheet->id)
                ->where('id', '!=', $version->id)
                ->count();

            if ($remaining === 0) {
                $this->conflict(
                    'Esta é a única versão da ficha. Ative a versão ou exclua a ficha técnica.'
                );
            }

            $before = [
                'version' => (int) $version->version,
                'status' => $version->status,
                'origin_version_id' => $version->origin_version_id,
            ];

            $version->delete();

            $this->auditLogService->log(
                $userId,
                $companyId,
                'technical_sheet_version.discarded',
                $request,
                'technical_sheet_version',
                $versionId,
                $before,
                null
            );
        });
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function versionAttributes(array $data, CatalogItem $item): array
    {
        $baseUnit = (string) ($data['base_unit'] ?? $item->unit);

        if (!UnitVocabulary::isValid($baseUnit)) {
            throw ValidationException::withMessages([
                'base_unit' => ['Informe a unidade de saída.'],
            ]);
        }

        if (!UnitVocabulary::sameDimension($baseUnit, (string) $item->unit)) {
            throw ValidationException::withMessages([
                'base_unit' => ['A unidade de saída deve ter a mesma dimensão da unidade do produto.'],
            ]);
        }

        $factor = $this->nullableDecimal($data['commercial_unit_factor'] ?? null, 6);

        if ($baseUnit === (string) $item->unit) {
            $factor = null;
        } elseif ($factor === null) {
            throw ValidationException::withMessages([
                'commercial_unit_factor' => [
                    'Informe o fator entre a unidade de saída e a unidade comercial do item.',
                ],
            ]);
        }

        return [
            'base_quantity' => $this->decimal($data['base_quantity'] ?? 1, 4),
            'base_unit' => $baseUnit,
            'commercial_unit_factor' => $factor,
            'effective_from' => $this->nullableString($data['effective_from'] ?? null),
            'notes' => $this->nullableString($data['notes'] ?? null),
        ];
    }

    private function assertVersionFactors(TechnicalSheetVersion $version, CatalogItem $item): void
    {
        if (!UnitVocabulary::sameDimension($version->base_unit, $item->unit)) {
            throw ValidationException::withMessages([
                'base_unit' => ['A unidade de saída deve ter a mesma dimensão da unidade do produto.'],
            ]);
        }

        if ($version->base_unit === $item->unit) {
            return;
        }

        if ($version->commercial_unit_factor === null) {
            throw ValidationException::withMessages([
                'commercial_unit_factor' => [
                    'Informe o fator entre a unidade de saída e a unidade comercial do item.',
                ],
            ]);
        }

        if (!UnitVocabulary::isValid($version->base_unit)) {
            throw ValidationException::withMessages([
                'base_unit' => ['Informe a unidade de saída.'],
            ]);
        }
    }

    /**
     * @param  array<int, array<string, mixed>>  $blockers
     */
    private function activationBlocked(array $blockers): never
    {
        throw new HttpResponseException(response()->json([
            'message' => 'A versão não está pronta para ser ativada.',
            'errors' => ['calculation_blockers' => array_values($blockers)],
        ], 422));
    }

    /**
     * Sincroniza as etapas por `id`: ausentes do payload são removidas e os
     * filhos são conciliados individualmente (R-11), sem substituição cega.
     *
     * @param  array<int, mixed>  $stages
     */
    private function syncStages(
        TechnicalSheetVersion $version,
        int $companyId,
        CatalogItem $item,
        array $stages
    ): void {
        if (count($stages) > 50) {
            throw ValidationException::withMessages([
                'stages' => ['Informe no máximo 50 etapas por versão.'],
            ]);
        }

        $existing = TechnicalSheetStage::query()
            ->where('company_id', $companyId)
            ->where('technical_sheet_version_id', $version->id)
            ->with(['resources', 'materials'])
            ->get()
            ->keyBy('id');

        $keptIds = [];
        $sequences = [];

        foreach (array_values($stages) as $index => $payload) {
            if (!is_array($payload)) {
                continue;
            }

            $sequence = (int) ($payload['sequence'] ?? 0);

            if ($sequence < 1 || $sequence > 999) {
                throw ValidationException::withMessages([
                    "stages.$index.sequence" => ['A ordem da etapa é obrigatória.'],
                ]);
            }

            if (isset($sequences[$sequence])) {
                throw ValidationException::withMessages([
                    "stages.$index.sequence" => ["A ordem $sequence está repetida entre as etapas."],
                ]);
            }

            $sequences[$sequence] = true;

            $operation = ProductiveOperation::query()
                ->where('company_id', $companyId)
                ->find((int) ($payload['productive_operation_id'] ?? 0));

            if ($operation === null) {
                throw ValidationException::withMessages([
                    "stages.$index.productive_operation_id" => ['Informe a operação da etapa.'],
                ]);
            }

            if ($operation->status !== ProductiveOperation::STATUS_ACTIVE) {
                throw ValidationException::withMessages([
                    "stages.$index.productive_operation_id" => ['A operação produtiva está inativa.'],
                ]);
            }

            $stage = null;

            if (!empty($payload['id'])) {
                $stage = $existing->get((int) $payload['id']);

                if ($stage === null) {
                    $stage = $this->resolveVersionedChild(
                        TechnicalSheetStage::class,
                        $companyId,
                        (int) $payload['id'],
                        "stages.$index.id"
                    );
                }
            }

            $isOutsourced = (bool) ($payload['is_outsourced'] ?? false);
            $outsourcedCost = $this->nullableDecimal($payload['outsourced_cost'] ?? null, 4);
            $outsourcedBasis = $this->nullableString($payload['outsourced_cost_basis'] ?? null);
            $outsourcedSupplier = $this->nullableString($payload['outsourced_supplier_name'] ?? null);
            $setupCostMode = $this->resolveSetupCostMode($payload, $stage, $index);

            if ($isOutsourced) {
                if ($outsourcedCost === null) {
                    throw ValidationException::withMessages([
                        "stages.$index.outsourced_cost" => ['Informe o custo do serviço terceirizado.'],
                    ]);
                }

                if (!in_array($outsourcedBasis, TechnicalSheetStage::OUTSOURCED_BASES, true)) {
                    throw ValidationException::withMessages([
                        "stages.$index.outsourced_cost_basis" => [
                            'Informe a base de cobrança do serviço terceirizado.',
                        ],
                    ]);
                }
            } else {
                $outsourcedCost = null;
                $outsourcedBasis = null;
                $outsourcedSupplier = null;
            }

            $attributes = [
                'company_id' => $companyId,
                'technical_sheet_version_id' => $version->id,
                'sequence' => $sequence,
                'productive_operation_id' => $operation->id,
                'label' => $this->nullableString($payload['label'] ?? null),
                'setup_time_minutes' => $this->nullableDecimal($payload['setup_time_minutes'] ?? null, 2),
                'setup_cost' => $this->nullableDecimal($payload['setup_cost'] ?? null, 4),
                'setup_cost_mode' => $setupCostMode,
                'run_time_minutes' => $this->nullableDecimal($payload['run_time_minutes'] ?? null, 4),
                'is_parallelizable' => (bool) ($payload['is_parallelizable'] ?? false),
                'is_outsourced' => $isOutsourced,
                'outsourced_cost' => $outsourcedCost,
                'outsourced_cost_basis' => $outsourcedBasis,
                'outsourced_supplier_name' => $outsourcedSupplier,
                'notes' => $this->nullableString($payload['notes'] ?? null),
            ];

            if ($stage === null) {
                $stage = TechnicalSheetStage::create($attributes);
            } else {
                $stage->fill($attributes)->save();
            }

            $keptIds[] = $stage->id;
            $stage->load(['resources', 'materials']);

            $this->syncStageResources($stage, $companyId, $payload['resources'] ?? [], $index);
            $this->syncStageMaterials($stage, $version, $companyId, $payload['materials'] ?? [], $index);
        }

        $removedIds = $existing->keys()->diff($keptIds)->all();

        if ($removedIds !== []) {
            TechnicalSheetStage::query()
                ->where('company_id', $companyId)
                ->whereIn('id', $removedIds)
                ->delete();
        }
    }

    /**
     * SPEC GRAF-BASE-04.R13-F1 §2 — modalidade de custo de preparação na escrita.
     *
     * Regra explícita, por caso:
     *  1. payload traz `setup_cost_mode` válido → grava o informado;
     *  2. payload traz valor fora do vocabulário → 422 (o `FormRequest` já barra;
     *     esta guarda protege chamadas internas e payloads montados fora dele);
     *  3. payload **omite** o campo e a etapa **já existe** → preserva a
     *     modalidade gravada (atualização parcial nunca rebaixa a etapa para o
     *     legado nem troca `resource` por `stage` silenciosamente);
     *  4. payload **omite** o campo e a etapa é **nova** → modalidade legada
     *     (`stage`), igual ao default da coluna: nenhuma cobrança nova aparece
     *     por omissão e o cliente antigo mantém o total de antes.
     *
     * `$stage` é `null` exatamente quando a etapa é nova: o bloco de resolução
     * por `id` só devolve instância existente ou lança 404/422.
     *
     * @param  array<string, mixed>  $payload
     */
    private function resolveSetupCostMode(array $payload, ?TechnicalSheetStage $stage, int $index): string
    {
        if (array_key_exists('setup_cost_mode', $payload)) {
            $declared = $payload['setup_cost_mode'];

            if ($declared !== null && $declared !== '') {
                if (!is_string($declared) || !in_array($declared, TechnicalSheetStage::SETUP_COST_MODES, true)) {
                    throw ValidationException::withMessages([
                        "stages.$index.setup_cost_mode" => [
                            'Informe uma modalidade de custo de preparação válida: custo da etapa, custo dos recursos ou etapa + recursos.',
                        ],
                    ]);
                }

                return $declared;
            }
        }

        return $stage !== null
            ? $stage->setupCostMode()
            : self::DEFAULT_SETUP_COST_MODE_FOR_NEW_STAGE;
    }

    /**
     * @param  array<int, mixed>  $resources
     */
    private function syncStageResources(
        TechnicalSheetStage $stage,
        int $companyId,
        array $resources,
        int $stageIndex
    ): void {
        if (!is_array($resources)) {
            $resources = [];
        }

        if (count($resources) > 50) {
            throw ValidationException::withMessages([
                "stages.$stageIndex.resources" => ['Informe no máximo 50 recursos por etapa.'],
            ]);
        }

        $existing = TechnicalSheetStageResource::query()
            ->where('company_id', $companyId)
            ->where('technical_sheet_stage_id', $stage->id)
            ->get()
            ->keyBy('id');

        $keptIds = [];
        $resourceIds = [];
        $primaryCount = 0;

        foreach (array_values($resources) as $index => $payload) {
            if (!is_array($payload)) {
                continue;
            }

            $key = "stages.$stageIndex.resources.$index";
            $resourceId = (int) ($payload['productive_resource_id'] ?? 0);

            if ($resourceId <= 0) {
                throw ValidationException::withMessages([
                    "$key.productive_resource_id" => ['Informe o recurso produtivo.'],
                ]);
            }

            if (isset($resourceIds[$resourceId])) {
                throw ValidationException::withMessages([
                    "$key.productive_resource_id" => ['O recurso está repetido nesta etapa.'],
                ]);
            }

            $resourceIds[$resourceId] = true;

            $resource = ProductiveResource::query()
                ->where('company_id', $companyId)
                ->find($resourceId);

            if ($resource === null) {
                throw ValidationException::withMessages([
                    "$key.productive_resource_id" => ['Informe o recurso produtivo.'],
                ]);
            }

            if ($resource->status !== ProductiveResource::STATUS_ACTIVE) {
                throw ValidationException::withMessages([
                    "$key.productive_resource_id" => ['O recurso produtivo está inativo.'],
                ]);
            }

            $isPrimary = (bool) ($payload['is_primary'] ?? false);

            if ($isPrimary) {
                $primaryCount++;

                if ($primaryCount > 1) {
                    throw ValidationException::withMessages([
                        "$key.is_primary" => ['Cada etapa pode ter apenas um recurso principal.'],
                    ]);
                }
            }

            $row = null;

            if (!empty($payload['id'])) {
                $row = $existing->get((int) $payload['id']);

                if ($row === null) {
                    $row = $this->resolveVersionedChild(
                        TechnicalSheetStageResource::class,
                        $companyId,
                        (int) $payload['id'],
                        "$key.id"
                    );
                }
            }

            $attributes = [
                'company_id' => $companyId,
                'technical_sheet_stage_id' => $stage->id,
                'productive_resource_id' => $resource->id,
                'quantity' => $this->nullableDecimal($payload['quantity'] ?? null, 4) ?? '1.0000',
                'is_primary' => $isPrimary,
                'notes' => $this->nullableString($payload['notes'] ?? null),
            ];

            if ($row === null) {
                $row = TechnicalSheetStageResource::create($attributes);
            } else {
                $row->fill($attributes)->save();
            }

            $keptIds[] = $row->id;
        }

        $removedIds = $existing->keys()->diff($keptIds)->all();

        if ($removedIds !== []) {
            TechnicalSheetStageResource::query()
                ->where('company_id', $companyId)
                ->whereIn('id', $removedIds)
                ->delete();
        }
    }

    /**
     * @param  array<int, mixed>  $materials
     */
    private function syncStageMaterials(
        TechnicalSheetStage $stage,
        TechnicalSheetVersion $version,
        int $companyId,
        array $materials,
        int $stageIndex
    ): void {
        if (!is_array($materials)) {
            $materials = [];
        }

        if (count($materials) > 100) {
            throw ValidationException::withMessages([
                "stages.$stageIndex.materials" => ['Informe no máximo 100 materiais por etapa.'],
            ]);
        }

        $existing = TechnicalSheetStageMaterial::query()
            ->where('company_id', $companyId)
            ->where('technical_sheet_stage_id', $stage->id)
            ->get()
            ->keyBy('id');

        $keptIds = [];
        $materialIds = [];
        $baseUnit = (string) $version->base_unit;

        foreach (array_values($materials) as $index => $payload) {
            if (!is_array($payload)) {
                continue;
            }

            $key = "stages.$stageIndex.materials.$index";
            $materialId = (int) ($payload['material_id'] ?? 0);

            if ($materialId <= 0) {
                throw ValidationException::withMessages([
                    "$key.material_id" => ['Informe o material.'],
                ]);
            }

            if (isset($materialIds[$materialId])) {
                throw ValidationException::withMessages([
                    "$key.material_id" => ['O material está repetido nesta etapa.'],
                ]);
            }

            $materialIds[$materialId] = true;

            $material = Material::query()
                ->where('company_id', $companyId)
                ->find($materialId);

            if ($material === null) {
                throw ValidationException::withMessages([
                    "$key.material_id" => ['Informe o material.'],
                ]);
            }

            if ($material->status !== Material::STATUS_ACTIVE) {
                throw ValidationException::withMessages([
                    "$key.material_id" => ['O material está inativo.'],
                ]);
            }

            $consumptionMode = (string) ($payload['consumption_mode'] ?? '');
            $quantity = $this->nullableDecimal($payload['quantity'] ?? null, 4);

            if (!in_array($consumptionMode, TechnicalSheetStageMaterial::CONSUMPTION_MODES, true)) {
                throw ValidationException::withMessages([
                    "$key.consumption_mode" => ['Informe a base de consumo do material.'],
                ]);
            }

            if ($quantity === null || (float) $quantity <= 0) {
                throw ValidationException::withMessages([
                    "$key.quantity" => ['A quantidade consumida deve ser maior que zero.'],
                ]);
            }

            $unit = (string) ($payload['unit'] ?? '');

            if (!UnitVocabulary::isValid($unit)) {
                throw ValidationException::withMessages([
                    "$key.unit" => ['Informe a unidade de consumo.'],
                ]);
            }

            $materialFactor = $this->nullableDecimal($payload['material_unit_factor'] ?? null, 6);
            $baseFactor = $this->nullableDecimal($payload['base_unit_factor'] ?? null, 6);
            $materialUnit = (string) $material->unit;

            if ($unit !== $materialUnit) {
                if (!UnitVocabulary::sameDimension($unit, $materialUnit)) {
                    throw ValidationException::withMessages([
                        "$key.unit" => [
                            'As unidades de consumo e do material têm dimensões diferentes.',
                        ],
                    ]);
                }

                if ($materialFactor === null) {
                    throw ValidationException::withMessages([
                        "$key.material_unit_factor" => [
                            'Informe a conversão entre a unidade de consumo e a unidade do material.',
                        ],
                    ]);
                }
            } else {
                $materialFactor = null;
            }

            if ($unit !== $baseUnit) {
                if (!UnitVocabulary::sameDimension($unit, $baseUnit)) {
                    if ($baseFactor !== null) {
                        throw ValidationException::withMessages([
                            "$key.base_unit_factor" => [
                                'O rendimento não se aplica porque as unidades têm dimensões diferentes.',
                            ],
                        ]);
                    }
                } elseif ($baseFactor === null) {
                    throw ValidationException::withMessages([
                        "$key.base_unit_factor" => [
                            'Informe o rendimento entre a unidade de consumo e a unidade de saída.',
                        ],
                    ]);
                }
            } else {
                $baseFactor = null;
            }

            $wastePercent = $this->nullableDecimal($payload['waste_percent'] ?? null, 2);

            if ($wastePercent !== null && ((float) $wastePercent < 0 || (float) $wastePercent > 100)) {
                throw ValidationException::withMessages([
                    "$key.waste_percent" => ['A perda deve estar entre 0 e 100%.'],
                ]);
            }

            $row = null;

            if (!empty($payload['id'])) {
                $row = $existing->get((int) $payload['id']);

                if ($row === null) {
                    $row = $this->resolveVersionedChild(
                        TechnicalSheetStageMaterial::class,
                        $companyId,
                        (int) $payload['id'],
                        "$key.id"
                    );
                }
            }

            $attributes = [
                'company_id' => $companyId,
                'technical_sheet_stage_id' => $stage->id,
                'material_id' => $material->id,
                'consumption_mode' => $consumptionMode,
                'quantity' => $quantity,
                'unit' => $unit,
                'material_unit_factor' => $materialFactor,
                'base_unit_factor' => $baseFactor,
                // §9.3/DA-08: a coluna é NOT NULL com default 0; omitir a perda
                // significa perda zero declarada, nunca `NULL` (que abortava o
                // INSERT com 1048 quando o cliente não enviava o campo opcional).
                'waste_percent' => $wastePercent ?? '0.00',
                'notes' => $this->nullableString($payload['notes'] ?? null),
            ];

            if ($row === null) {
                $row = TechnicalSheetStageMaterial::create($attributes);
            } else {
                $row->fill($attributes)->save();
            }

            $keptIds[] = $row->id;
        }

        $removedIds = $existing->keys()->diff($keptIds)->all();

        if ($removedIds !== []) {
            TechnicalSheetStageMaterial::query()
                ->where('company_id', $companyId)
                ->whereIn('id', $removedIds)
                ->delete();
        }
    }

    /**
     * @param  array<int, mixed>  $variables
     */
    private function syncVariables(
        TechnicalSheetVersion $version,
        int $companyId,
        CatalogItem $item,
        array $variables
    ): void {
        if (!is_array($variables)) {
            $variables = [];
        }

        if (count($variables) > 50) {
            throw ValidationException::withMessages([
                'variables' => ['Informe no máximo 50 variáveis por versão.'],
            ]);
        }

        $existing = TechnicalSheetVariable::query()
            ->where('company_id', $companyId)
            ->where('technical_sheet_version_id', $version->id)
            ->get()
            ->keyBy('id');

        $keptIds = [];
        $names = [];

        foreach (array_values($variables) as $index => $payload) {
            if (!is_array($payload)) {
                continue;
            }

            $key = "variables.$index";
            $name = trim((string) ($payload['name'] ?? ''));

            if (mb_strlen($name) < 2 || mb_strlen($name) > 80) {
                throw ValidationException::withMessages([
                    "$key.name" => ['Informe o nome da variável.'],
                ]);
            }

            if (isset($names[mb_strtolower($name)])) {
                throw ValidationException::withMessages([
                    "$key.name" => ['O nome da variável está repetido.'],
                ]);
            }

            $names[mb_strtolower($name)] = true;

            $source = (string) ($payload['source'] ?? '');
            $valueType = (string) ($payload['value_type'] ?? '');
            $attributeId = (int) ($payload['catalog_item_attribute_id'] ?? 0);
            $attribute = null;

            if (!in_array($source, TechnicalSheetVariable::SOURCES, true)) {
                throw ValidationException::withMessages([
                    "$key.source" => ['Informe a origem da variável.'],
                ]);
            }

            if (!in_array($valueType, TechnicalSheetVariable::VALUE_TYPES, true)) {
                throw ValidationException::withMessages([
                    "$key.value_type" => ['Informe o tipo do valor da variável.'],
                ]);
            }

            if ($source === TechnicalSheetVariable::SOURCE_CATALOG_ATTRIBUTE) {
                $attribute = $attributeId > 0
                    ? CatalogItemAttribute::query()
                        ->where('company_id', $companyId)
                        ->where('catalog_item_id', $item->id)
                        ->with('options:id,catalog_item_attribute_id,value')
                        ->find($attributeId)
                    : null;

                if ($attribute === null) {
                    throw ValidationException::withMessages([
                        "$key.catalog_item_attribute_id" => ['Selecione a característica do item.'],
                    ]);
                }

                if ($valueType !== $attribute->value_type) {
                    throw ValidationException::withMessages([
                        "$key.value_type" => [
                            'O tipo da variável não corresponde ao tipo da característica.',
                        ],
                    ]);
                }
            } else {
                if ($attributeId > 0) {
                    throw ValidationException::withMessages([
                        "$key.catalog_item_attribute_id" => [
                            'A característica só pode ser informada quando a origem é a característica do item.',
                        ],
                    ]);
                }

                if (!in_array($valueType, TechnicalSheetVariable::MANUAL_VALUE_TYPES, true)) {
                    throw ValidationException::withMessages([
                        "$key.value_type" => ['Selecione um tipo de valor válido para a variável manual.'],
                    ]);
                }
            }

            $value = trim((string) ($payload['value'] ?? ''));

            if ($value === '' || mb_strlen($value) > 255) {
                throw ValidationException::withMessages([
                    "$key.value" => ['Informe o valor da variável.'],
                ]);
            }

            if ($valueType === TechnicalSheetVariable::VALUE_TYPE_NUMBER && !is_numeric($value)) {
                throw ValidationException::withMessages([
                    "$key.value" => ['O valor informado não é numérico.'],
                ]);
            }

            if ($valueType === TechnicalSheetVariable::VALUE_TYPE_BOOLEAN) {
                if (in_array($value, ['1', 'true', 'Sim', 'sim'], true)) {
                    $value = 'true';
                } elseif (in_array($value, ['0', 'false', 'Não', 'não'], true)) {
                    $value = 'false';
                } else {
                    throw ValidationException::withMessages([
                        "$key.value" => ['O valor informado não é válido para esta característica.'],
                    ]);
                }
            }

            if ($valueType === TechnicalSheetVariable::VALUE_TYPE_SINGLE_SELECT && $attribute !== null) {
                $validOption = $attribute->options->contains(
                    fn ($option) => (string) $option->value === $value
                );

                if (!$validOption) {
                    throw ValidationException::withMessages([
                        "$key.value" => ['O valor informado não é válido para esta característica.'],
                    ]);
                }
            }

            $unit = $this->nullableString($payload['unit'] ?? null);

            if ($valueType !== TechnicalSheetVariable::VALUE_TYPE_NUMBER) {
                if ($unit !== null) {
                    throw ValidationException::withMessages([
                        "$key.unit" => ['A unidade só se aplica a variáveis numéricas.'],
                    ]);
                }
            } elseif ($unit !== null && !UnitVocabulary::isValid($unit)) {
                throw ValidationException::withMessages([
                    "$key.unit" => ['Informe uma unidade válida.'],
                ]);
            }

            $position = $this->nullableInteger($payload['position'] ?? null);

            // A posição é opcional no contrato (§5.3): sem valor declarado a
            // variável assume a ordem em que aparece no payload (1-based), que
            // é a mesma convenção usada pelo editor da versão.
            if ($position === null) {
                $position = $index + 1;
            }

            if ($position < 0 || $position > 65535) {
                throw ValidationException::withMessages([
                    "$key.position" => ['A posição da variável é inválida.'],
                ]);
            }

            $row = null;

            if (!empty($payload['id'])) {
                $row = $existing->get((int) $payload['id']);

                if ($row === null) {
                    $row = $this->resolveVersionedChild(
                        TechnicalSheetVariable::class,
                        $companyId,
                        (int) $payload['id'],
                        "$key.id"
                    );
                }
            }

            $attributes = [
                'company_id' => $companyId,
                'technical_sheet_version_id' => $version->id,
                'name' => $name,
                'source' => $source,
                'catalog_item_attribute_id' => $attribute?->id,
                'value_type' => $valueType,
                'value' => $value,
                'unit' => $unit,
                'position' => $position,
                'notes' => $this->nullableString($payload['notes'] ?? null),
            ];

            if ($row === null) {
                $row = TechnicalSheetVariable::create($attributes);
            } else {
                $row->fill($attributes)->save();
            }

            $keptIds[] = $row->id;
        }

        $removedIds = $existing->keys()->diff($keptIds)->all();

        if ($removedIds !== []) {
            TechnicalSheetVariable::query()
                ->where('company_id', $companyId)
                ->whereIn('id', $removedIds)
                ->delete();
        }
    }

    private function resolveItem(int $companyId, int $itemId): CatalogItem
    {
        $item = CatalogItem::query()
            ->where('company_id', $companyId)
            ->find($itemId);

        if ($item === null) {
            throw ValidationException::withMessages([
                'catalog_item_id' => ['O item informado não pertence à empresa.'],
            ]);
        }

        return $item;
    }

    private function assertItemActive(CatalogItem $item): void
    {
        if ($item->status !== CatalogItem::STATUS_ACTIVE) {
            throw ValidationException::withMessages([
                'catalog_item_id' => ['O item do catálogo está inativo.'],
            ]);
        }
    }

    private function assertUniqueCode(int $companyId, string $code, ?int $ignoreId = null): void
    {
        $exists = TechnicalSheet::withTrashed()
            ->where('company_id', $companyId)
            ->where('code', $code)
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'code' => ['Já existe uma ficha com este código.'],
            ]);
        }
    }

    private function assertUniqueName(
        int $companyId,
        int $catalogItemId,
        string $name,
        ?int $ignoreId = null
    ): void {
        $exists = TechnicalSheet::query()
            ->where('company_id', $companyId)
            ->where('catalog_item_id', $catalogItemId)
            ->where('name', $name)
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'name' => ['Já existe uma ficha com este nome para o produto.'],
            ]);
        }
    }

    private function assertVariablesBelongToItem(int $companyId, int $sheetId, int $itemId): void
    {
        $invalid = TechnicalSheetVariable::query()
            ->where('company_id', $companyId)
            ->whereHas('version', fn (Builder $query) => $query->where('technical_sheet_id', $sheetId))
            ->whereNotNull('catalog_item_attribute_id')
            ->whereHas('attribute', fn (Builder $query) => $query->where('catalog_item_id', '!=', $itemId))
            ->exists();

        if ($invalid) {
            throw ValidationException::withMessages([
                'catalog_item_id' => [
                    'As variáveis da ficha usam características do produto atual. '
                    . 'Remova-as antes de trocar o produto.',
                ],
            ]);
        }
    }

    private function normalizeCode(string $code): string
    {
        return strtoupper(trim($code));
    }

    private function nullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    private function nullableInteger(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        return (int) $value;
    }

    private function decimal(mixed $value, int $scale): string
    {
        return number_format((float) $value, $scale, '.', '');
    }

    private function nullableDecimal(mixed $value, int $scale): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return $this->decimal($value, $scale);
    }

    /**
     * @param  class-string<\Illuminate\Database\Eloquent\Model>  $modelClass
     */
    private function resolveVersionedChild(string $modelClass, int $companyId, int $id, string $key): never
    {
        $record = $modelClass::query()
            ->where('company_id', $companyId)
            ->find($id);

        if ($record === null) {
            abort(404, 'Registro não encontrado.');
        }

        throw ValidationException::withMessages([
            $key => ['O registro informado não pertence a esta versão.'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function sheetAuditPayload(TechnicalSheet $sheet): array
    {
        return [
            'code' => $sheet->code,
            'name' => $sheet->name,
            'catalog_item_id' => (int) $sheet->catalog_item_id,
            'notes' => $sheet->notes,
            'last_version_number' => (int) $sheet->last_version_number,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function versionAuditPayload(TechnicalSheetVersion $version): array
    {
        $version->loadMissing(self::VERSION_RELATIONS);

        return [
            'version' => (int) $version->version,
            'status' => $version->status,
            'base_quantity' => (string) $version->base_quantity,
            'base_unit' => $version->base_unit,
            'commercial_unit_factor' => $version->commercial_unit_factor,
            'stages_count' => $version->stages->count(),
            'resources_count' => $version->stages->sum(
                fn (TechnicalSheetStage $stage) => $stage->resources->count()
            ),
            'materials_count' => $version->stages->sum(
                fn (TechnicalSheetStage $stage) => $stage->materials->count()
            ),
            'variables_count' => $version->variables->count(),
        ];
    }

    private function conflict(string $message): never
    {
        throw new HttpResponseException(response()->json([
            'message' => $message,
            'errors' => ['status' => [$message]],
        ], 409));
    }
}
