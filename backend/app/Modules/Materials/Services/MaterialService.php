<?php

namespace App\Modules\Materials\Services;

use App\Modules\Materials\Models\Material;
use App\Modules\Materials\Models\MaterialCategory;
use App\Modules\Materials\Models\MaterialCostHistory;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-01 §3.2/§3.3 — regras dos materiais e insumos gráficos.
 *
 * Princípios aplicados:
 * - TODO acesso é escopado por `company_id` (listagem, detalhe, mutações e
 *   histórico): nenhuma consulta por `id` isolado, o que impede leitura e
 *   escrita cruzada entre empresas;
 * - `code` é normalizado em maiúsculas e é único por empresa;
 * - a categoria informada precisa pertencer à empresa e estar ativa (exceto ao
 *   editar um material que já usa aquela categoria, para não bloquear ajustes
 *   de outros campos);
 * - nenhuma exclusão física: o encerramento do insumo é a inativação;
 * - TODA mudança de custo gera uma linha em `material_cost_history` com custo
 *   anterior, novo custo, usuário e instante;
 * - toda mutação é auditada (`audit_log`) com estado anterior e posterior.
 */
class MaterialService
{
    private const SORTABLE = ['code', 'name', 'reference_cost', 'created_at', 'status'];

    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = Material::query()
            ->forCompany($companyId)
            ->with('category')
            ->withCount('costHistory');

        $this->applySearch($query, $filters['search'] ?? null);

        foreach (['status', 'type', 'unit'] as $field) {
            if (!empty($filters[$field])) {
                $query->where($field, $filters[$field]);
            }
        }

        if (!empty($filters['material_category_id'])) {
            $query->where('material_category_id', (int) $filters['material_category_id']);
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
     * Materiais ativos para seletores (ordem alfabética).
     *
     * @return Collection<int, Material>
     */
    public function activeOptions(int $companyId): Collection
    {
        return Material::query()
            ->forCompany($companyId)
            ->with('category')
            ->where('status', Material::STATUS_ACTIVE)
            ->orderBy('name')
            ->get();
    }

    public function find(int $companyId, int $id): Material
    {
        $material = Material::query()
            ->forCompany($companyId)
            ->with('category')
            ->withCount('costHistory')
            ->find($id);

        if (!$material) {
            abort(404, 'Material não encontrado.');
        }

        return $material;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): Material
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $category = $this->resolveCategory($companyId, (int) $data['material_category_id']);
            $code = $this->normalizeCode((string) $data['code']);
            $cost = $this->normalizeCost($data['reference_cost'] ?? 0);

            $this->assertUniqueCode($companyId, $code);

            try {
                $material = Material::create([
                    'company_id' => $companyId,
                    'material_category_id' => $category->id,
                    'code' => $code,
                    'name' => trim((string) $data['name']),
                    'description' => $data['description'] ?? null,
                    'type' => (string) $data['type'],
                    'unit' => (string) $data['unit'],
                    'reference_cost' => $cost,
                    'cost_updated_at' => $data['cost_updated_at'] ?? now()->toDateString(),
                    'status' => $data['status'] ?? Material::STATUS_ACTIVE,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $this->recordCostHistory($material, null, $cost, $userId);

            $material = $this->reload($material);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'material.created',
                $request,
                'material',
                $material->id,
                null,
                $this->auditPayload($material)
            );

            return $material;
        });
    }

    /**
     * Atualiza o material e, quando o custo muda, registra o histórico ANTES de
     * gravar o novo valor (preservando o custo anterior).
     *
     * @param  array<string, mixed>  $data
     */
    public function update(
        int $companyId,
        int $id,
        array $data,
        ?int $userId,
        Request $request
    ): Material {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $material = $this->find($companyId, $id);
            $before = $this->auditPayload($material);

            $category = $this->resolveCategory(
                $companyId,
                (int) $data['material_category_id'],
                (int) $material->material_category_id
            );

            $code = $this->normalizeCode((string) $data['code']);
            $this->assertUniqueCode($companyId, $code, $material->id);

            $previousCost = $this->decimal($material->reference_cost);
            $cost = $this->normalizeCost($data['reference_cost'] ?? $material->reference_cost);
            $costChanged = $this->decimal($cost) !== $previousCost;

            $costUpdatedAt = $data['cost_updated_at'] ?? null;

            if ($costChanged && $costUpdatedAt === null) {
                $costUpdatedAt = now()->toDateString();
            }

            try {
                $material->fill([
                    'material_category_id' => $category->id,
                    'code' => $code,
                    'name' => trim((string) $data['name']),
                    'description' => $data['description'] ?? null,
                    'type' => (string) $data['type'],
                    'unit' => (string) $data['unit'],
                    'reference_cost' => $cost,
                    'cost_updated_at' => $costUpdatedAt ?? $material->cost_updated_at?->format('Y-m-d'),
                    'status' => $data['status'] ?? $material->status,
                    'notes' => $data['notes'] ?? null,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            if ($costChanged) {
                $this->recordCostHistory($material, $previousCost, $cost, $userId);
            }

            $material = $this->reload($material);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'material.updated',
                $request,
                'material',
                $material->id,
                $before,
                $this->auditPayload($material)
            );

            return $material;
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
    ): Material {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $material = $this->find($companyId, $id);
            $previousStatus = $material->status;

            if ($previousStatus !== $status) {
                $material->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'material.status_changed',
                    $request,
                    'material',
                    $material->id,
                    ['status' => $previousStatus],
                    ['status' => $material->status]
                );
            }

            return $this->reload($material);
        });
    }

    /**
     * Histórico de custo do material, do mais recente para o mais antigo.
     *
     * @param  array<string, mixed>  $params
     */
    public function costHistory(int $companyId, int $materialId, array $params): LengthAwarePaginator
    {
        $material = $this->find($companyId, $materialId);

        return MaterialCostHistory::query()
            ->forCompany($companyId)
            ->where('material_id', $material->id)
            ->with('user')
            ->orderByDesc('changed_at')
            ->orderByDesc('id')
            ->paginate((int) ($params['per_page'] ?? 20))
            ->withQueryString();
    }

    private function recordCostHistory(
        Material $material,
        ?string $previousCost,
        string $newCost,
        ?int $userId
    ): void {
        MaterialCostHistory::create([
            'company_id' => $material->company_id,
            'material_id' => $material->id,
            'previous_cost' => $previousCost,
            'new_cost' => $newCost,
            'user_id' => $userId,
            'changed_at' => now(),
        ]);
    }

    /**
     * Resolve a categoria dentro da empresa. Uma categoria inativa só é aceita
     * quando é a categoria que o material já usa (edição de outros campos).
     */
    private function resolveCategory(int $companyId, int $categoryId, ?int $currentCategoryId = null): MaterialCategory
    {
        $category = MaterialCategory::query()
            ->forCompany($companyId)
            ->find($categoryId);

        if (!$category) {
            throw ValidationException::withMessages([
                'material_category_id' => ['A categoria informada não pertence à empresa atual.'],
            ]);
        }

        if (!$category->isActive() && $category->id !== $currentCategoryId) {
            throw ValidationException::withMessages([
                'material_category_id' => ['A categoria selecionada está inativa. Reative-a para vincular novos materiais.'],
            ]);
        }

        return $category;
    }

    private function normalizeCode(string $code): string
    {
        return mb_strtoupper(trim($code));
    }

    private function normalizeCost(mixed $value): string
    {
        return number_format(round((float) $value, 4), 4, '.', '');
    }

    private function decimal(mixed $value): string
    {
        return number_format((float) $value, 4, '.', '');
    }

    private function assertUniqueCode(int $companyId, string $code, ?int $ignoreId = null): void
    {
        $exists = Material::withTrashed()
            ->forCompany($companyId)
            ->whereRaw('UPPER(TRIM(code)) = ?', [$code])
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um material com este código nesta empresa.'],
            ]);
        }
    }

    private function throwFriendlyDuplicateCode(QueryException $exception): void
    {
        if (
            str_contains($exception->getMessage(), 'materials_company_code_unique')
            || (string) $exception->getCode() === '23000'
        ) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um material com este código nesta empresa.'],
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
                ->orWhere('description', 'like', $like);
        });
    }

    private function reload(Material $material): Material
    {
        $material->refresh();

        return $material->load('category')->loadCount('costHistory');
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(Material $material): array
    {
        return [
            'id' => $material->id,
            'material_category_id' => (int) $material->material_category_id,
            'code' => $material->code,
            'name' => $material->name,
            'type' => $material->type,
            'unit' => $material->unit,
            'reference_cost' => $this->decimal($material->reference_cost),
            'cost_updated_at' => $material->cost_updated_at?->format('Y-m-d'),
            'status' => $material->status,
        ];
    }
}
