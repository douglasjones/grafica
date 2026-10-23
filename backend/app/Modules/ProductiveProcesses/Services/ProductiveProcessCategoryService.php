<?php

namespace App\Modules\ProductiveProcesses\Services;

use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-03 §4.1 — regras das categorias de processos produtivos.
 *
 * Princípios aplicados (idênticos aos das categorias de materiais):
 * - TODO acesso é escopado por `company_id`;
 * - `name` é único por empresa, comparado sem diferenciar caixa/espaços;
 * - nenhuma exclusão física pela aplicação (apenas `status`);
 * - inativar categoria NÃO altera nem inativa os processos vinculados;
 * - toda mutação é auditada (`audit_log`) com estado anterior e posterior.
 */
class ProductiveProcessCategoryService
{
    private const SORTABLE = ['name', 'created_at', 'status'];

    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = ProductiveProcessCategory::query()
            ->forCompany($companyId)
            ->withCount('processes');

        $this->applySearch($query, $filters['search'] ?? null);

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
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
     * Categorias ativas para seletores (ordem alfabética).
     *
     * @return Collection<int, ProductiveProcessCategory>
     */
    public function activeOptions(int $companyId): Collection
    {
        return ProductiveProcessCategory::query()
            ->forCompany($companyId)
            ->where('status', ProductiveProcessCategory::STATUS_ACTIVE)
            ->orderBy('name')
            ->get();
    }

    public function find(int $companyId, int $id): ProductiveProcessCategory
    {
        $category = ProductiveProcessCategory::query()
            ->forCompany($companyId)
            ->withCount('processes')
            ->find($id);

        if (!$category) {
            abort(404, 'Categoria de processo não encontrada.');
        }

        return $category;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(
        int $companyId,
        array $data,
        ?int $userId,
        Request $request
    ): ProductiveProcessCategory {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $name = trim((string) $data['name']);

            $this->assertUniqueName($companyId, $name);

            try {
                $category = ProductiveProcessCategory::create([
                    'company_id' => $companyId,
                    'name' => $name,
                    'description' => $data['description'] ?? null,
                    'status' => $data['status'] ?? ProductiveProcessCategory::STATUS_ACTIVE,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateName($exception);
                throw $exception;
            }

            $category = $this->reload($category);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_process_category.created',
                $request,
                'productive_process_category',
                $category->id,
                null,
                $this->auditPayload($category)
            );

            return $category;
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
    ): ProductiveProcessCategory {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $category = $this->find($companyId, $id);
            $before = $this->auditPayload($category);

            $name = trim((string) $data['name']);
            $this->assertUniqueName($companyId, $name, $category->id);

            try {
                $category->fill([
                    'name' => $name,
                    'description' => $data['description'] ?? null,
                    'status' => $data['status'] ?? $category->status,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateName($exception);
                throw $exception;
            }

            $category = $this->reload($category);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_process_category.updated',
                $request,
                'productive_process_category',
                $category->id,
                $before,
                $this->auditPayload($category)
            );

            return $category;
        });
    }

    /**
     * Ativação/inativação sem exclusão de dados e SEM cascatear para os
     * processos vinculados.
     */
    public function updateStatus(
        int $companyId,
        int $id,
        string $status,
        ?int $userId,
        Request $request
    ): ProductiveProcessCategory {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $category = $this->find($companyId, $id);
            $previousStatus = $category->status;

            if ($previousStatus !== $status) {
                $category->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'productive_process_category.status_changed',
                    $request,
                    'productive_process_category',
                    $category->id,
                    ['status' => $previousStatus],
                    ['status' => $category->status]
                );
            }

            return $this->reload($category);
        });
    }

    private function reload(ProductiveProcessCategory $category): ProductiveProcessCategory
    {
        $category->refresh();

        return $category->loadCount('processes');
    }

    private function applySearch(Builder $query, ?string $term): void
    {
        $term = trim((string) $term);

        if ($term === '') {
            return;
        }

        $like = '%' . addcslashes($term, '%_\\') . '%';

        $query->where(function (Builder $inner) use ($like) {
            $inner->where('name', 'like', $like)
                ->orWhere('description', 'like', $like);
        });
    }

    private function assertUniqueName(int $companyId, string $name, ?int $ignoreId = null): void
    {
        $exists = ProductiveProcessCategory::withTrashed()
            ->forCompany($companyId)
            ->whereRaw('LOWER(TRIM(name)) = ?', [mb_strtolower(trim($name))])
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'name' => ['Já existe uma categoria de processo com este nome nesta empresa.'],
            ]);
        }
    }

    private function throwFriendlyDuplicateName(QueryException $exception): void
    {
        if (
            str_contains($exception->getMessage(), 'productive_process_categories_company_name_unique')
            || (string) $exception->getCode() === '23000'
        ) {
            throw ValidationException::withMessages([
                'name' => ['Já existe uma categoria de processo com este nome nesta empresa.'],
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(ProductiveProcessCategory $category): array
    {
        return [
            'id' => $category->id,
            'name' => $category->name,
            'description' => $category->description,
            'status' => $category->status,
            'processes_count' => $category->processes_count ?? $category->processes()->count(),
        ];
    }
}
