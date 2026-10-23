<?php

namespace App\Modules\ProductiveResources\Services;

use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\ProductiveResources\Models\ProductiveResourceCostHistory;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-02 §3.2/§3.3 + SPEC GRAF-BASE-02.1 §3/§4 — regras dos recursos
 * produtivos.
 *
 * Princípios aplicados (mesmo contrato dos materiais, SPEC GRAF-BASE-01):
 * - TODO acesso é escopado por `company_id` (listagem, detalhe, mutações e
 *   histórico): nenhuma consulta por `id` isolado, o que impede leitura e
 *   escrita cruzada entre empresas;
 * - `code` é normalizado em maiúsculas e é único por empresa;
 * - `hourly_cost` (custo hora-máquina) e `fixed_setup_cost` (custo fixo de
 *   preparação) usam 4 casas decimais e qualquer mudança em QUALQUER um dos
 *   componentes gera UMA linha em `productive_resource_cost_history` com os
 *   valores anteriores e novos dos dois componentes, usuário e instante;
 * - capacidade: `nominal_speed`/`speed_unit` é a representação canônica para
 *   novas operações, com ponte determinística (sem conversão) a partir de
 *   `capacity_per_hour`/`capacity_unit` quando a unidade legada já é uma
 *   unidade de velocidade; unidades sem equivalência explícita são apenas
 *   sinalizadas em `capacity_review_required`;
 * - nenhuma exclusão física: o encerramento do uso do equipamento é a
 *   inativação, preservando o histórico de custo;
 * - toda mutação é auditada (`audit_log`) com estado anterior e posterior.
 */
class ProductiveResourceService
{
    private const SORTABLE = ['code', 'name', 'hourly_cost', 'created_at', 'status'];

    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = ProductiveResource::query()
            ->forCompany($companyId)
            ->withCount('costHistory');

        $this->applySearch($query, $filters['search'] ?? null);

        foreach (['status', 'type', 'capacity_unit'] as $field) {
            if (!empty($filters[$field])) {
                $query->where($field, $filters[$field]);
            }
        }

        $sort = in_array((string) ($filters['sort'] ?? 'name'), self::SORTABLE, true)
            ? (string) ($filters['sort'] ?? 'name')
            : 'name';

        $direction = ($filters['direction'] ?? 'asc') === 'desc' ? 'desc' : 'asc';
        $perPage = (int) ($filters['per_page'] ?? 10);

        return $query
            ->orderBy($sort, $direction)
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Recursos ativos para seletores (ordem alfabética).
     *
     * @return Collection<int, ProductiveResource>
     */
    public function activeOptions(int $companyId): Collection
    {
        return ProductiveResource::query()
            ->forCompany($companyId)
            ->where('status', ProductiveResource::STATUS_ACTIVE)
            ->orderBy('name')
            ->get();
    }

    public function find(int $companyId, int $id): ProductiveResource
    {
        $resource = ProductiveResource::query()
            ->forCompany($companyId)
            ->withCount('costHistory')
            ->find($id);

        if (!$resource) {
            abort(404, 'Recurso produtivo não encontrado.');
        }

        return $resource;
    }


    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): ProductiveResource
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $code = $this->normalizeCode((string) $data['code']);
            $cost = $this->normalizeCost($data['hourly_cost'] ?? 0);
            $setupCost = $this->normalizeCost($data['fixed_setup_cost'] ?? 0);
            $capacity = $this->resolveCapacity(null, $data);

            $this->assertUniqueCode($companyId, $code);

            try {
                $resource = ProductiveResource::create([
                    'company_id' => $companyId,
                    'code' => $code,
                    'name' => trim((string) $data['name']),
                    'description' => $data['description'] ?? null,
                    'type' => (string) $data['type'],
                    'manufacturer' => $data['manufacturer'] ?? null,
                    'model' => $data['model'] ?? null,
                    'serial_number' => $data['serial_number'] ?? null,
                    'max_width_mm' => $this->normalizeCapacity($data['max_width_mm'] ?? null),
                    'max_height_mm' => $this->normalizeCapacity($data['max_height_mm'] ?? null),
                    'capacity_per_hour' => $capacity['capacity_per_hour'],
                    'capacity_unit' => $capacity['capacity_unit'],
                    'nominal_speed' => $capacity['nominal_speed'],
                    'speed_unit' => $capacity['speed_unit'],
                    'setup_time_minutes' => $this->normalizeCapacity($data['setup_time_minutes'] ?? null),
                    'capacity_review_required' => $capacity['review_required'],
                    'hourly_cost' => $cost,
                    'fixed_setup_cost' => $setupCost,
                    'cost_updated_at' => $data['cost_updated_at'] ?? now()->toDateString(),
                    'status' => $data['status'] ?? ProductiveResource::STATUS_ACTIVE,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $this->recordCostHistory($resource, null, $cost, null, $setupCost, $userId);

            $resource = $this->reload($resource);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_resource.created',
                $request,
                'productive_resource',
                $resource->id,
                null,
                $this->auditPayload($resource)
            );

            return $resource;
        });
    }

    /**
     * Atualiza o recurso e, quando qualquer componente de custo muda (custo
     * operacional por hora e/ou custo fixo de preparação), registra UMA linha de
     * histórico com os valores anteriores e os novos valores dos dois
     * componentes.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(
        int $companyId,
        int $id,
        array $data,
        ?int $userId,
        Request $request
    ): ProductiveResource {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $resource = $this->find($companyId, $id);
            $before = $this->auditPayload($resource);

            $code = $this->normalizeCode((string) $data['code']);
            $this->assertUniqueCode($companyId, $code, $resource->id);

            $previousCost = $this->decimal($resource->hourly_cost);
            $cost = $this->normalizeCost($data['hourly_cost'] ?? $resource->hourly_cost);
            $costChanged = $this->decimal($cost) !== $previousCost;

            $previousSetupCost = $this->decimal($resource->fixed_setup_cost);
            $setupCost = array_key_exists('fixed_setup_cost', $data)
                ? $this->normalizeCost($data['fixed_setup_cost'])
                : $previousSetupCost;
            $setupCostChanged = $this->decimal($setupCost) !== $previousSetupCost;

            $costUpdatedAt = $data['cost_updated_at'] ?? null;

            if (($costChanged || $setupCostChanged) && $costUpdatedAt === null) {
                $costUpdatedAt = now()->toDateString();
            }

            $capacity = $this->resolveCapacity($resource, $data);

            try {
                $resource->fill([
                    'code' => $code,
                    'name' => trim((string) $data['name']),
                    'description' => $data['description'] ?? null,
                    'type' => (string) $data['type'],
                    'manufacturer' => $data['manufacturer'] ?? null,
                    'model' => $data['model'] ?? null,
                    'serial_number' => $data['serial_number'] ?? null,
                    'max_width_mm' => array_key_exists('max_width_mm', $data)
                        ? $this->normalizeCapacity($data['max_width_mm'])
                        : $this->normalizeCapacity($resource->max_width_mm),
                    'max_height_mm' => array_key_exists('max_height_mm', $data)
                        ? $this->normalizeCapacity($data['max_height_mm'])
                        : $this->normalizeCapacity($resource->max_height_mm),
                    'capacity_per_hour' => $capacity['capacity_per_hour'],
                    'capacity_unit' => $capacity['capacity_unit'],
                    'nominal_speed' => $capacity['nominal_speed'],
                    'speed_unit' => $capacity['speed_unit'],
                    'setup_time_minutes' => array_key_exists('setup_time_minutes', $data)
                        ? $this->normalizeCapacity($data['setup_time_minutes'])
                        : $this->normalizeCapacity($resource->setup_time_minutes),
                    'capacity_review_required' => $capacity['review_required'],
                    'hourly_cost' => $cost,
                    'fixed_setup_cost' => $setupCost,
                    'cost_updated_at' => $costUpdatedAt ?? $resource->cost_updated_at?->format('Y-m-d'),
                    'status' => $data['status'] ?? $resource->status,
                    'notes' => $data['notes'] ?? null,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            if ($costChanged || $setupCostChanged) {
                $this->recordCostHistory(
                    $resource,
                    $previousCost,
                    $cost,
                    $previousSetupCost,
                    $setupCost,
                    $userId
                );
            }

            $resource = $this->reload($resource);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_resource.updated',
                $request,
                'productive_resource',
                $resource->id,
                $before,
                $this->auditPayload($resource)
            );

            return $resource;
        });
    }

    /**
     * Ativação/inativação sem exclusão de dados. O histórico de custo é
     * preservado integralmente.
     */
    public function updateStatus(
        int $companyId,
        int $id,
        string $status,
        ?int $userId,
        Request $request
    ): ProductiveResource {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $resource = $this->find($companyId, $id);
            $previousStatus = $resource->status;

            if ($previousStatus !== $status) {
                $resource->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'productive_resource.status_changed',
                    $request,
                    'productive_resource',
                    $resource->id,
                    ['status' => $previousStatus],
                    ['status' => $resource->status]
                );
            }

            return $this->reload($resource);
        });
    }

    /**
     * Histórico de custo do recurso, do mais recente para o mais antigo.
     *
     * @param  array<string, mixed>  $params
     */
    public function costHistory(int $companyId, int $resourceId, array $params): LengthAwarePaginator
    {
        $resource = $this->find($companyId, $resourceId);

        return ProductiveResourceCostHistory::query()
            ->forCompany($companyId)
            ->where('productive_resource_id', $resource->id)
            ->with('user')
            ->orderByDesc('changed_at')
            ->orderByDesc('id')
            ->paginate((int) ($params['per_page'] ?? 20))
            ->withQueryString();
    }

    private function recordCostHistory(
        ProductiveResource $resource,
        ?string $previousCost,
        string $newCost,
        ?string $previousSetupCost,
        ?string $newSetupCost,
        ?int $userId
    ): void {
        ProductiveResourceCostHistory::create([
            'company_id' => $resource->company_id,
            'productive_resource_id' => $resource->id,
            'previous_cost' => $previousCost,
            'new_cost' => $newCost,
            'previous_fixed_setup_cost' => $previousSetupCost,
            'new_fixed_setup_cost' => $newSetupCost,
            'user_id' => $userId,
            'changed_at' => now(),
        ]);
    }

    /**
     * Resolve a representação de capacidade gravada no recurso
     * (SPEC GRAF-BASE-02.1 §3).
     *
     * Precedência:
     * 1. `nominal_speed` informado explicitamente → é a representação canônica;
     * 2. sem `nominal_speed`, mas com capacidade legada em unidade que JÁ é uma
     *    unidade de velocidade → ponte determinística (mesma unidade, mesmo
     *    valor, sem fator de conversão);
     * 3. caso contrário → preserva a representação canônica existente.
     *
     * Campos ausentes do payload NÃO são zerados: `array_key_exists` distingue
     * "não enviado" (preserva o valor atual) de "enviado vazio" (limpa). Isso
     * garante que uma atualização parcial nunca apague o cadastro anterior.
     *
     * @param  array<string, mixed>  $data
     * @return array{capacity_per_hour: ?string, capacity_unit: ?string, nominal_speed: ?string, speed_unit: ?string, review_required: bool}
     */
    private function resolveCapacity(?ProductiveResource $resource, array $data): array
    {
        $capacityPerHour = array_key_exists('capacity_per_hour', $data)
            ? $this->normalizeCapacity($data['capacity_per_hour'])
            : $this->normalizeCapacity($resource?->capacity_per_hour);

        $capacityUnit = array_key_exists('capacity_unit', $data)
            ? $this->normalizeSpeedUnit($data['capacity_unit'])
            : $this->normalizeSpeedUnit($resource?->capacity_unit);

        if (array_key_exists('nominal_speed', $data)) {
            $nominalSpeed = $this->normalizeCapacity($data['nominal_speed']);
            $speedUnit = array_key_exists('speed_unit', $data)
                ? $this->normalizeSpeedUnit($data['speed_unit'])
                : $this->normalizeSpeedUnit($resource?->speed_unit);
        } elseif (
            $capacityPerHour !== null
            && $capacityUnit !== null
            && in_array($capacityUnit, ProductiveResource::SPEED_UNITS, true)
        ) {
            $nominalSpeed = $capacityPerHour;
            $speedUnit = $capacityUnit;
        } else {
            $nominalSpeed = $this->normalizeCapacity($resource?->nominal_speed);
            $speedUnit = $this->normalizeSpeedUnit($resource?->speed_unit);
        }

        return [
            'capacity_per_hour' => $capacityPerHour,
            'capacity_unit' => $capacityUnit,
            'nominal_speed' => $nominalSpeed,
            'speed_unit' => $speedUnit,
            'review_required' => $nominalSpeed === null
                && $this->requiresCapacityReview($capacityPerHour, $capacityUnit),
        ];
    }

    /**
     * A necessidade de revisão só existe quando há capacidade legada registrada,
     * ela não pode ser lida de forma determinística pelas unidades de velocidade
     * (unidade sem equivalência explícita ou capacidade sem unidade) e ainda não
     * existe representação canônica (`nominal_speed`). Informar a velocidade
     * nominal resolve a pendência sem converter nem apagar o valor legado.
     */
    private function requiresCapacityReview(?string $capacityPerHour, ?string $capacityUnit): bool
    {
        if ($capacityPerHour === null) {
            return false;
        }

        return $capacityUnit === null
            || !in_array($capacityUnit, ProductiveResource::SPEED_UNITS, true);
    }

    private function normalizeSpeedUnit(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    private function normalizeCode(string $code): string
    {
        return mb_strtoupper(trim($code));
    }

    private function normalizeCost(mixed $value): string
    {
        return number_format(round((float) $value, 4), 4, '.', '');
    }

    private function normalizeCapacity(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return number_format(round((float) $value, 2), 2, '.', '');
    }

    private function decimal(mixed $value): string
    {
        return number_format((float) $value, 4, '.', '');
    }

    private function assertUniqueCode(int $companyId, string $code, ?int $ignoreId = null): void
    {
        $exists = ProductiveResource::withTrashed()
            ->forCompany($companyId)
            ->whereRaw('UPPER(TRIM(code)) = ?', [$code])
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um recurso produtivo com este código nesta empresa.'],
            ]);
        }
    }

    private function throwFriendlyDuplicateCode(QueryException $exception): void
    {
        if (
            str_contains($exception->getMessage(), 'productive_resources_company_code_unique')
            || (string) $exception->getCode() === '23000'
        ) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um recurso produtivo com este código nesta empresa.'],
            ]);
        }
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
                ->orWhere('description', 'like', $like)
                ->orWhere('manufacturer', 'like', $like)
                ->orWhere('model', 'like', $like);
        });
    }

    private function reload(ProductiveResource $resource): ProductiveResource
    {
        $resource->refresh();

        return $resource->loadCount('costHistory');
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(ProductiveResource $resource): array
    {
        return [
            'id' => $resource->id,
            'code' => $resource->code,
            'name' => $resource->name,
            'type' => $resource->type,
            'manufacturer' => $resource->manufacturer,
            'model' => $resource->model,
            'serial_number' => $resource->serial_number,
            'max_width_mm' => $this->normalizeCapacity($resource->max_width_mm),
            'max_height_mm' => $this->normalizeCapacity($resource->max_height_mm),
            'capacity_per_hour' => $resource->capacity_per_hour !== null
                ? (string) $resource->capacity_per_hour
                : null,
            'capacity_unit' => $resource->capacity_unit,
            'nominal_speed' => $this->normalizeCapacity($resource->nominal_speed),
            'speed_unit' => $resource->speed_unit,
            'setup_time_minutes' => $this->normalizeCapacity($resource->setup_time_minutes),
            'capacity_review_required' => $resource->requiresCapacityReview(),
            'hourly_cost' => $this->decimal($resource->hourly_cost),
            'fixed_setup_cost' => $this->decimal($resource->fixed_setup_cost),
            'cost_updated_at' => $resource->cost_updated_at?->format('Y-m-d'),
            'status' => $resource->status,
        ];
    }
}

