<?php

namespace App\Modules\ProductiveProcesses\Services;

use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveProcesses\Models\ProductiveOperation;
use App\Modules\ProductiveProcesses\Models\ProductiveOperationMaterial;
use App\Modules\ProductiveProcesses\Models\ProductiveOperationResource;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveProcesses\Support\ProductiveNameNormalizer;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-03 §4.3 — regras das operações produtivas (inclui os
 * acabamentos, modelados como operações de um processo de acabamento).
 *
 * Princípios aplicados:
 * - TODO acesso é escopado por `company_id`;
 * - a operação sempre pertence a um processo da MESMA empresa;
 * - `code` é único DENTRO do processo e normalizado em maiúsculas;
 * - `name` é único DENTRO do processo quando comparado sem caixa, acento e
 *   espaços internos repetidos (SPEC GRAF-BASE-03-FIX-01 / FIX-02), preservando
 *   a grafia digitada; operações homônimas em processos distintos são válidas;
 * - os vínculos com recursos produtivos e materiais são REFEITOS por completo
 *   a cada edição (`sync`), em transação: nunca fica vínculo órfão;
 * - recurso/material de outra empresa é recusado com erro de validação (422);
 * - recurso/material inativo só é aceito quando já estava vinculado à operação
 *   (permite editar outros campos sem perder o histórico);
 * - inativar a operação preserva todos os vínculos;
 * - toda mutação é auditada com estado anterior e posterior.
 */
class ProductiveOperationService
{
    private const SORTABLE = ['code', 'name', 'sequence', 'status', 'created_at'];

    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = ProductiveOperation::query()
            ->forCompany($companyId)
            ->with([
                'process:id,code,name',
                // A listagem já devolve os vínculos resolvidos (o modal de
                // detalhes usa os mesmos dados), então o eager loading evita
                // N+1 sem alterar o contrato de resposta.
                'resourceLinks.resource:id,code,name,type,hourly_cost,status',
                'materialLinks.material:id,code,name,unit,reference_cost,status',
            ])
            ->withCount(['resourceLinks', 'materialLinks']);

        $this->applySearch($query, $filters['search'] ?? null);

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['process_id'])) {
            $query->where('productive_process_id', (int) $filters['process_id']);
        }

        $sort = in_array((string) ($filters['sort'] ?? 'sequence'), self::SORTABLE, true)
            ? (string) ($filters['sort'] ?? 'sequence')
            : 'sequence';

        $direction = ($filters['direction'] ?? 'asc') === 'desc' ? 'desc' : 'asc';
        $perPage = (int) ($filters['per_page'] ?? 10);

        return $query
            ->orderBy($sort, $direction)
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Opções para o formulário de operação: processos ativos, recursos ativos e
     * materiais ativos da empresa atual. Expõe apenas os campos de
     * identificação necessários ao seletor.
     *
     * @return array<string, mixed>
     */
    public function formOptions(int $companyId): array
    {
        $processes = ProductiveProcess::query()
            ->forCompany($companyId)
            ->where('status', ProductiveProcess::STATUS_ACTIVE)
            ->orderBy('sequence')
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'sequence']);

        $resources = ProductiveResource::query()
            ->forCompany($companyId)
            ->where('status', ProductiveResource::STATUS_ACTIVE)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'type', 'hourly_cost', 'capacity_unit', 'speed_unit']);

        $materials = Material::query()
            ->forCompany($companyId)
            ->where('status', Material::STATUS_ACTIVE)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'unit', 'reference_cost']);

        return [
            'processes' => $processes->map(fn (ProductiveProcess $process) => [
                'id' => $process->id,
                'code' => $process->code,
                'name' => $process->name,
                'sequence' => $process->sequence,
            ])->values()->all(),
            'resources' => $resources->map(fn (ProductiveResource $resource) => [
                'id' => $resource->id,
                'code' => $resource->code,
                'name' => $resource->name,
                'type' => $resource->type,
                'type_label' => ProductiveResource::TYPE_LABELS[$resource->type] ?? $resource->type,
                'hourly_cost' => number_format((float) $resource->hourly_cost, 4, '.', ''),
            ])->values()->all(),
            'materials' => $materials->map(fn (Material $material) => [
                'id' => $material->id,
                'code' => $material->code,
                'name' => $material->name,
                'unit' => $material->unit,
                'unit_label' => Material::UNIT_LABELS[$material->unit] ?? $material->unit,
                'reference_cost' => number_format((float) $material->reference_cost, 4, '.', ''),
            ])->values()->all(),
        ];
    }

    public function find(int $companyId, int $id): ProductiveOperation
    {
        $operation = ProductiveOperation::query()
            ->forCompany($companyId)
            ->with([
                'process:id,code,name,status',
                'resourceLinks.resource:id,code,name,type,hourly_cost,status',
                'materialLinks.material:id,code,name,unit,reference_cost,status',
            ])
            ->withCount(['resourceLinks', 'materialLinks'])
            ->find($id);

        if (!$operation) {
            abort(404, 'Operação produtiva não encontrada.');
        }

        return $operation;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): ProductiveOperation
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $process = $this->resolveProcess($companyId, (int) $data['productive_process_id']);
            $code = $this->normalizeCode((string) $data['code']);
            $name = trim((string) $data['name']);

            $this->assertUniqueCode($companyId, $process->id, $code);
            $this->assertUniqueName($companyId, $process->id, $name);

            try {
                $operation = ProductiveOperation::create([
                    'company_id' => $companyId,
                    'productive_process_id' => $process->id,
                    'code' => $code,
                    'name' => $name,
                    'description' => $data['description'] ?? null,
                    'sequence' => (int) ($data['sequence'] ?? 1),
                    'setup_time_minutes' => $this->normalizeMinutes($data['setup_time_minutes'] ?? 0, 2),
                    'run_time_minutes' => isset($data['run_time_minutes']) && $data['run_time_minutes'] !== ''
                        ? $this->normalizeMinutes($data['run_time_minutes'], 4)
                        : null,
                    'status' => $data['status'] ?? ProductiveOperation::STATUS_ACTIVE,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $this->syncResources($operation, $companyId, $data['resources'] ?? [], []);
            $this->syncMaterials($operation, $companyId, $data['materials'] ?? [], []);

            $operation = $this->reload($operation);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_operation.created',
                $request,
                'productive_operation',
                $operation->id,
                null,
                $this->auditPayload($operation)
            );

            return $operation;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(
        int $companyId,
        int $id,
        array $data,
        ?int $userId,
        Request $request
    ): ProductiveOperation {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $operation = $this->find($companyId, $id);
            $before = $this->auditPayload($operation);

            $process = $this->resolveProcess(
                $companyId,
                (int) $data['productive_process_id'],
                (int) $operation->productive_process_id,
            );

            $code = $this->normalizeCode((string) $data['code']);
            $name = trim((string) $data['name']);

            $this->assertUniqueCode($companyId, $process->id, $code, $operation->id);
            $this->assertUniqueName($companyId, $process->id, $name, $operation->id);

            $currentResourceIds = $operation->resourceLinks()
                ->pluck('productive_resource_id')
                ->map(fn ($value) => (int) $value)
                ->all();

            $currentMaterialIds = $operation->materialLinks()
                ->pluck('material_id')
                ->map(fn ($value) => (int) $value)
                ->all();

            try {
                $operation->fill([
                    'productive_process_id' => $process->id,
                    'code' => $code,
                    'name' => $name,
                    'description' => $data['description'] ?? null,
                    'sequence' => (int) ($data['sequence'] ?? $operation->sequence),
                    'setup_time_minutes' => $this->normalizeMinutes(
                        $data['setup_time_minutes'] ?? $operation->setup_time_minutes,
                        2
                    ),
                    'run_time_minutes' => $this->normalizeRunTime($data, $operation),
                    'status' => $data['status'] ?? $operation->status,
                    'notes' => $data['notes'] ?? null,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $this->syncResources($operation, $companyId, $data['resources'] ?? [], $currentResourceIds);
            $this->syncMaterials($operation, $companyId, $data['materials'] ?? [], $currentMaterialIds);

            $operation = $this->reload($operation);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_operation.updated',
                $request,
                'productive_operation',
                $operation->id,
                $before,
                $this->auditPayload($operation)
            );

            return $operation;
        });
    }

    /**
     * Ativação/inativação sem exclusão de dados e SEM tocar nos vínculos de
     * recursos e materiais.
     */
    public function updateStatus(
        int $companyId,
        int $id,
        string $status,
        ?int $userId,
        Request $request
    ): ProductiveOperation {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $operation = ProductiveOperation::query()->forCompany($companyId)->find($id);

            if (!$operation) {
                abort(404, 'Operação produtiva não encontrada.');
            }

            $previousStatus = $operation->status;

            if ($previousStatus !== $status) {
                $operation->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'productive_operation.status_changed',
                    $request,
                    'productive_operation',
                    $operation->id,
                    ['status' => $previousStatus],
                    ['status' => $operation->status]
                );
            }

            return $this->reload($operation);
        });
    }

    private function reload(ProductiveOperation $operation): ProductiveOperation
    {
        $operation->refresh();

        return $operation
            ->load([
                'process:id,code,name,status',
                'resourceLinks.resource:id,code,name,type,hourly_cost,status',
                'materialLinks.material:id,code,name,unit,reference_cost,status',
            ])
            ->loadCount(['resourceLinks', 'materialLinks']);
    }

    private function applySearch(Builder $query, ?string $term): void
    {
        $term = trim((string) $term);

        if ($term === '') {
            return;
        }

        $like = '%' . addcslashes($term, '%_\\') . '%';

        $query->where(function (Builder $inner) use ($like) {
            $inner->where('code', 'like', $like)
                ->orWhere('name', 'like', $like)
                ->orWhere('description', 'like', $like);
        });
    }

    /**
     * O processo precisa pertencer à empresa atual. Processo inativo só é
     * aceito quando já é o processo da operação (edição de outros campos).
     */
    private function resolveProcess(int $companyId, int $processId, ?int $currentProcessId = null): ProductiveProcess
    {
        $process = ProductiveProcess::query()
            ->forCompany($companyId)
            ->find($processId);

        if (!$process) {
            throw ValidationException::withMessages([
                'productive_process_id' => ['O processo informado não pertence à empresa atual.'],
            ]);
        }

        if (!$process->isActive() && $process->id !== $currentProcessId) {
            throw ValidationException::withMessages([
                'productive_process_id' => [
                    'O processo selecionado está inativo. Reative-o para cadastrar novas operações.',
                ],
            ]);
        }

        return $process;
    }

    /**
     * Refaz os vínculos de recursos produtivos da operação.
     *
     * @param  array<int, array{id: int, quantity: mixed, is_primary: bool}>|mixed  $rows
     * @param  array<int, int>  $currentIds
     */
    private function syncResources(
        ProductiveOperation $operation,
        int $companyId,
        mixed $rows,
        array $currentIds
    ): void {
        $normalized = $this->normalizeLinkRows($rows, 'resources');

        $ids = array_column($normalized, 'id');
        $names = [];

        if ($ids !== []) {
            $resources = ProductiveResource::query()
                ->forCompany($companyId)
                ->whereIn('id', $ids)
                ->get()
                ->keyBy('id');

            $foreign = array_values(array_diff($ids, $resources->keys()->all()));

            if ($foreign !== []) {
                throw ValidationException::withMessages([
                    'resources' => ['Um ou mais recursos produtivos informados não pertencem à empresa atual.'],
                ]);
            }

            foreach ($normalized as $row) {
                $resource = $resources->get($row['id']);

                if (!$resource->isActive() && !in_array($resource->id, $currentIds, true)) {
                    $names[] = $resource->name;
                }
            }

            if ($names !== []) {
                throw ValidationException::withMessages([
                    'resources' => [
                        'Recursos produtivos inativos não podem ser vinculados: ' . implode(', ', $names) . '.',
                    ],
                ]);
            }
        }

        $primaryCount = count(array_filter($normalized, fn (array $row) => $row['is_primary']));

        if ($primaryCount > 1) {
            throw ValidationException::withMessages([
                'resources' => ['Marque no máximo um recurso produtivo como principal.'],
            ]);
        }

        // Com um único recurso vinculado ele é, por definição, o principal.
        if ($primaryCount === 0 && count($normalized) === 1) {
            $normalized[0]['is_primary'] = true;
        }

        ProductiveOperationResource::query()
            ->where('productive_operation_id', $operation->id)
            ->delete();

        foreach ($normalized as $row) {
            ProductiveOperationResource::create([
                'company_id' => $companyId,
                'productive_operation_id' => $operation->id,
                'productive_resource_id' => $row['id'],
                'quantity' => $this->normalizeQuantity($row['quantity'], 4),
                'is_primary' => $row['is_primary'],
            ]);
        }
    }

    /**
     * Refaz os vínculos de materiais da operação. A unidade de consumo é
     * congelada no vínculo e, quando não informada, assume a unidade padrão do
     * material.
     *
     * @param  array<int, array{id: int, quantity: mixed, unit?: string|null}>|mixed  $rows
     * @param  array<int, int>  $currentIds
     */
    private function syncMaterials(
        ProductiveOperation $operation,
        int $companyId,
        mixed $rows,
        array $currentIds
    ): void {
        $normalized = $this->normalizeLinkRows($rows, 'materials');

        $ids = array_column($normalized, 'id');
        $names = [];

        $materials = collect();

        if ($ids !== []) {
            $materials = Material::query()
                ->forCompany($companyId)
                ->whereIn('id', $ids)
                ->get()
                ->keyBy('id');

            $foreign = array_values(array_diff($ids, $materials->keys()->all()));

            if ($foreign !== []) {
                throw ValidationException::withMessages([
                    'materials' => ['Um ou mais materiais informados não pertencem à empresa atual.'],
                ]);
            }

            foreach ($normalized as $row) {
                $material = $materials->get($row['id']);

                if (!$material->isActive() && !in_array($material->id, $currentIds, true)) {
                    $names[] = $material->name;
                }
            }

            if ($names !== []) {
                throw ValidationException::withMessages([
                    'materials' => [
                        'Materiais inativos não podem ser vinculados: ' . implode(', ', $names) . '.',
                    ],
                ]);
            }
        }

        ProductiveOperationMaterial::query()
            ->where('productive_operation_id', $operation->id)
            ->delete();

        foreach ($normalized as $row) {
            $material = $materials->get($row['id']);
            $unit = $row['unit'] ?? null;

            ProductiveOperationMaterial::create([
                'company_id' => $companyId,
                'productive_operation_id' => $operation->id,
                'material_id' => $row['id'],
                'quantity' => $this->normalizeQuantity($row['quantity'], 4),
                'unit' => $unit !== null && $unit !== '' ? (string) $unit : $material->unit,
            ]);
        }
    }

    /**
     * Normaliza a lista de vínculos, descartando ids vazios e repetidos.
     *
     * @return array<int, array<string, mixed>>
     */
    private function normalizeLinkRows(mixed $rows, string $field): array
    {
        if (!is_array($rows)) {
            return [];
        }

        $normalized = [];
        $seen = [];

        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }

            $id = isset($row['id']) ? (int) $row['id'] : 0;

            if ($id <= 0 || isset($seen[$id])) {
                continue;
            }

            $seen[$id] = true;

            if ($field === 'resources') {
                $normalized[] = [
                    'id' => $id,
                    'quantity' => $row['quantity'] ?? 1,
                    'is_primary' => (bool) ($row['is_primary'] ?? false),
                ];

                continue;
            }

            $normalized[] = [
                'id' => $id,
                'quantity' => $row['quantity'] ?? 1,
                'unit' => $row['unit'] ?? null,
            ];
        }

        return $normalized;
    }

    private function normalizeCode(string $code): string
    {
        return mb_strtoupper(trim($code));
    }

    private function normalizeMinutes(mixed $value, int $scale): string
    {
        return number_format(round((float) $value, $scale), $scale, '.', '');
    }

    private function normalizeQuantity(mixed $value, int $scale): string
    {
        return number_format(round((float) $value, $scale), $scale, '.', '');
    }

    /**
     * `run_time_minutes` distingue "não informado" (`null`, limpa o valor) de
     * "chave ausente" (preserva o valor atual na edição).
     *
     * @param  array<string, mixed>  $data
     */
    private function normalizeRunTime(array $data, ProductiveOperation $operation): ?string
    {
        if (!array_key_exists('run_time_minutes', $data)) {
            return $operation->run_time_minutes !== null
                ? $this->normalizeMinutes($operation->run_time_minutes, 4)
                : null;
        }

        if ($data['run_time_minutes'] === null || $data['run_time_minutes'] === '') {
            return null;
        }

        return $this->normalizeMinutes($data['run_time_minutes'], 4);
    }

    private function assertUniqueCode(
        int $companyId,
        int $processId,
        string $code,
        ?int $ignoreId = null
    ): void {
        $exists = ProductiveOperation::withTrashed()
            ->forCompany($companyId)
            ->where('productive_process_id', $processId)
            ->whereRaw('UPPER(TRIM(code)) = ?', [$code])
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'code' => ['Já existe uma operação com este código neste processo.'],
            ]);
        }
    }

    /**
     * SPEC GRAF-BASE-03-FIX-01 (FIX-02) — unicidade semântica do nome DENTRO do
     * processo: o mesmo nome em processos distintos é legítimo (ex.: "Conferência"
     * na impressão e no acabamento).
     */
    private function assertUniqueName(
        int $companyId,
        int $processId,
        string $name,
        ?int $ignoreId = null
    ): void {
        $target = ProductiveNameNormalizer::normalize($name);

        if ($target === '') {
            return;
        }

        $conflict = ProductiveOperation::query()
            ->forCompany($companyId)
            ->where('productive_process_id', $processId)
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->get(['id', 'name'])
            ->first(fn (ProductiveOperation $candidate) => ProductiveNameNormalizer::normalize((string) $candidate->name) === $target);

        if ($conflict !== null) {
            throw ValidationException::withMessages([
                'name' => [
                    sprintf(
                        'Já existe uma operação com este nome neste processo (%s). A comparação ignora maiúsculas/minúsculas, acentos e espaços repetidos.',
                        $conflict->name,
                    ),
                ],
            ]);
        }
    }

    private function throwFriendlyDuplicateCode(QueryException $exception): void
    {
        if (
            str_contains($exception->getMessage(), 'productive_operations_company_process_code_unique')
            || (string) $exception->getCode() === '23000'
        ) {
            throw ValidationException::withMessages([
                'code' => ['Já existe uma operação com este código neste processo.'],
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(ProductiveOperation $operation): array
    {
        $resources = $operation->resourceLinks
            ->map(fn (ProductiveOperationResource $link) => [
                'id' => $link->productive_resource_id,
                'quantity' => (string) $link->quantity,
                'is_primary' => (bool) $link->is_primary,
            ])
            ->values()
            ->all();

        $materials = $operation->materialLinks
            ->map(fn (ProductiveOperationMaterial $link) => [
                'id' => $link->material_id,
                'quantity' => (string) $link->quantity,
                'unit' => $link->unit,
            ])
            ->values()
            ->all();

        return [
            'id' => $operation->id,
            'process_id' => $operation->productive_process_id,
            'code' => $operation->code,
            'name' => $operation->name,
            'description' => $operation->description,
            'sequence' => $operation->sequence,
            'setup_time_minutes' => (string) $operation->setup_time_minutes,
            'run_time_minutes' => $operation->run_time_minutes !== null
                ? (string) $operation->run_time_minutes
                : null,
            'status' => $operation->status,
            'notes' => $operation->notes,
            'resources' => $resources,
            'materials' => $materials,
            'resources_count' => count($resources),
            'materials_count' => count($materials),
        ];
    }
}
