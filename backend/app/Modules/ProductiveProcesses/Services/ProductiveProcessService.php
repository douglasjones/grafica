<?php

namespace App\Modules\ProductiveProcesses\Services;

use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Modules\ProductiveProcesses\Models\ProductiveProcessCategory;
use App\Modules\ProductiveProcesses\Support\ProductiveNameNormalizer;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-BASE-03 §4.2 — regras dos processos produtivos gráficos.
 *
 * Princípios aplicados:
 * - TODO acesso é escopado por `company_id` (leitura, escrita e seletores);
 * - `code` é normalizado em maiúsculas e único por empresa;
 * - `name` é único por empresa quando comparado sem caixa, acento e espaços
 *   internos repetidos (SPEC GRAF-BASE-03-FIX-01 / FIX-02); a grafia digitada
 *   é preservada na exibição;
 * - a categoria informada precisa pertencer à empresa atual e estar ativa,
 *   exceto quando é a categoria que o processo já utiliza (edição de outros
 *   campos);
 * - inativar o processo NÃO inativa nem remove suas operações;
 * - toda mutação é auditada com estado anterior e posterior.
 */
class ProductiveProcessService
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
        $query = ProductiveProcess::query()
            ->forCompany($companyId)
            ->with(['category:id,name'])
            ->withCount('operations');

        $this->applySearch($query, $filters['search'] ?? null);

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['category_id'])) {
            $query->where('productive_process_category_id', (int) $filters['category_id']);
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
     * Processos ativos para seletores (ordem de encadeamento produtivo).
     *
     * @return Collection<int, ProductiveProcess>
     */
    public function activeOptions(int $companyId): Collection
    {
        return ProductiveProcess::query()
            ->forCompany($companyId)
            ->with(['category:id,name'])
            ->where('status', ProductiveProcess::STATUS_ACTIVE)
            ->orderBy('sequence')
            ->orderBy('name')
            ->get();
    }

    public function find(int $companyId, int $id): ProductiveProcess
    {
        $process = ProductiveProcess::query()
            ->forCompany($companyId)
            ->with(['category:id,name'])
            ->withCount('operations')
            ->find($id);

        if (!$process) {
            abort(404, 'Processo produtivo não encontrado.');
        }

        return $process;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): ProductiveProcess
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $category = $this->resolveCategory($companyId, $data['productive_process_category_id'] ?? null);
            $code = $this->normalizeCode((string) $data['code']);
            $name = trim((string) $data['name']);

            $this->assertUniqueCode($companyId, $code);
            $this->assertUniqueName($companyId, $name);

            try {
                $process = ProductiveProcess::create([
                    'company_id' => $companyId,
                    'productive_process_category_id' => $category?->id,
                    'code' => $code,
                    'name' => $name,
                    'description' => $data['description'] ?? null,
                    'sequence' => (int) ($data['sequence'] ?? 1),
                    'status' => $data['status'] ?? ProductiveProcess::STATUS_ACTIVE,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $process = $this->reload($process);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_process.created',
                $request,
                'productive_process',
                $process->id,
                null,
                $this->auditPayload($process)
            );

            return $process;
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
    ): ProductiveProcess {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $process = $this->find($companyId, $id);
            $before = $this->auditPayload($process);

            $category = $this->resolveCategory(
                $companyId,
                $data['productive_process_category_id'] ?? null,
                $process->productive_process_category_id,
            );

            $code = $this->normalizeCode((string) $data['code']);
            $name = trim((string) $data['name']);

            $this->assertUniqueCode($companyId, $code, $process->id);
            $this->assertUniqueName($companyId, $name, $process->id);

            try {
                $process->fill([
                    'productive_process_category_id' => $category?->id,
                    'code' => $code,
                    'name' => $name,
                    'description' => $data['description'] ?? null,
                    'sequence' => (int) ($data['sequence'] ?? $process->sequence),
                    'status' => $data['status'] ?? $process->status,
                    'notes' => $data['notes'] ?? null,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $process = $this->reload($process);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'productive_process.updated',
                $request,
                'productive_process',
                $process->id,
                $before,
                $this->auditPayload($process)
            );

            return $process;
        });
    }

    /**
     * Ativação/inativação sem exclusão de dados e SEM cascatear para as
     * operações vinculadas.
     */
    public function updateStatus(
        int $companyId,
        int $id,
        string $status,
        ?int $userId,
        Request $request
    ): ProductiveProcess {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $process = $this->find($companyId, $id);
            $previousStatus = $process->status;

            if ($previousStatus !== $status) {
                $process->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'productive_process.status_changed',
                    $request,
                    'productive_process',
                    $process->id,
                    ['status' => $previousStatus],
                    ['status' => $process->status]
                );
            }

            return $this->reload($process);
        });
    }

    private function reload(ProductiveProcess $process): ProductiveProcess
    {
        $process->refresh();

        return $process->load(['category:id,name'])->loadCount('operations');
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
     * Categoria opcional: `null` desclassifica o processo. Quando informada,
     * precisa ser da empresa atual e pode estar inativa apenas se já era a
     * categoria do processo.
     */
    private function resolveCategory(
        int $companyId,
        mixed $categoryId,
        ?int $currentCategoryId = null
    ): ?ProductiveProcessCategory {
        if ($categoryId === null || $categoryId === '') {
            return null;
        }

        $category = ProductiveProcessCategory::query()
            ->forCompany($companyId)
            ->find((int) $categoryId);

        if (!$category) {
            throw ValidationException::withMessages([
                'productive_process_category_id' => ['A categoria informada não pertence à empresa atual.'],
            ]);
        }

        if (!$category->isActive() && $category->id !== $currentCategoryId) {
            throw ValidationException::withMessages([
                'productive_process_category_id' => [
                    'A categoria selecionada está inativa. Reative-a para classificar novos processos.',
                ],
            ]);
        }

        return $category;
    }

    private function normalizeCode(string $code): string
    {
        return mb_strtoupper(trim($code));
    }

    private function assertUniqueCode(int $companyId, string $code, ?int $ignoreId = null): void
    {
        $exists = ProductiveProcess::withTrashed()
            ->forCompany($companyId)
            ->whereRaw('UPPER(TRIM(code)) = ?', [$code])
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um processo produtivo com este código nesta empresa.'],
            ]);
        }
    }

    /**
     * SPEC GRAF-BASE-03-FIX-01 (FIX-02) — unicidade semântica do nome.
     *
     * A comparação ignora caixa, acentuação e espaços internos repetidos, mas
     * a grafia digitada é preservada. Registros excluídos logicamente não
     * bloqueiam o cadastro (não há caminho de restauração no módulo).
     */
    private function assertUniqueName(int $companyId, string $name, ?int $ignoreId = null): void
    {
        $target = ProductiveNameNormalizer::normalize($name);

        if ($target === '') {
            return;
        }

        $conflict = ProductiveProcess::query()
            ->forCompany($companyId)
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->get(['id', 'name'])
            ->first(fn (ProductiveProcess $candidate) => ProductiveNameNormalizer::normalize((string) $candidate->name) === $target);

        if ($conflict !== null) {
            throw ValidationException::withMessages([
                'name' => [
                    sprintf(
                        'Já existe um processo produtivo com este nome nesta empresa (%s). A comparação ignora maiúsculas/minúsculas, acentos e espaços repetidos.',
                        $conflict->name,
                    ),
                ],
            ]);
        }
    }

    private function throwFriendlyDuplicateCode(QueryException $exception): void
    {
        if (
            str_contains($exception->getMessage(), 'productive_processes_company_code_unique')
            || (string) $exception->getCode() === '23000'
        ) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um processo produtivo com este código nesta empresa.'],
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(ProductiveProcess $process): array
    {
        return [
            'id' => $process->id,
            'code' => $process->code,
            'name' => $process->name,
            'description' => $process->description,
            'category_id' => $process->productive_process_category_id,
            'sequence' => $process->sequence,
            'status' => $process->status,
            'notes' => $process->notes,
            'operations_count' => $process->operations_count ?? $process->operations()->count(),
        ];
    }
}
