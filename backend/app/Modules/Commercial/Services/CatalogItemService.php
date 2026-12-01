<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\CatalogAttributeOption;
use App\Modules\Commercial\Models\CatalogCategory;
use App\Modules\Commercial\Models\CatalogItem;
use App\Modules\Commercial\Models\CatalogItemAttribute;
use App\Modules\Commercial\Models\ItemCostEffectRuleOption;
use App\Modules\Commercial\Models\QuoteItemConfigurationChoice;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * SPEC GRAF-COM-02 §3.2/§3.3 — regras do catálogo comercial.
 *
 * Princípios aplicados:
 * - isolamento por empresa (§5): toda consulta parte de `company_id`, e a
 *   categoria vinculada também é validada dentro da empresa do contexto;
 * - `code` é único por empresa (normalizado em maiúsculas);
 * - itens nunca são excluídos fisicamente: apenas ativados/inativados;
 * - características técnicas são relacionais e sincronizadas em transação,
 *   preservando ids existentes (histórico e referências futuras);
 * - opção **em uso** (escolha de configuração de item ou condição de regra de
 *   custo) não é removida: a sincronização recusa com `422` antes do `DELETE`,
 *   em vez de deixar a FK `restrict` estourar como `1451`/`500` (`DD-01`,
 *   pendência `F2-P07`);
 * - toda mutação é auditada com estado anterior e posterior.
 */
class CatalogItemService
{
    private const SORTABLE = ['code', 'name', 'created_at', 'status'];

    public function __construct(private readonly AuditLogService $auditLogService)
    {
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters): LengthAwarePaginator
    {
        $query = CatalogItem::query()
            ->forCompany($companyId)
            ->with('category')
            ->withCount('attributes');

        $this->applySearch($query, $filters['search'] ?? null);

        foreach (['status', 'modality', 'unit'] as $field) {
            if (!empty($filters[$field])) {
                $query->where($field, $filters[$field]);
            }
        }

        if (!empty($filters['catalog_category_id'])) {
            $query->where('catalog_category_id', (int) $filters['catalog_category_id']);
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

    public function find(int $companyId, int $id): CatalogItem
    {
        $item = CatalogItem::query()
            ->forCompany($companyId)
            ->with(['category', 'attributes.options'])
            ->withCount('attributes')
            ->find($id);

        if (!$item) {
            abort(404, 'Item de catálogo não encontrado.');
        }

        return $item;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): CatalogItem
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request) {
            $category = $this->resolveCategory($companyId, (int) $data['catalog_category_id']);
            $code = mb_strtoupper(trim((string) $data['code']));

            $this->assertUniqueCode($companyId, $code);

            try {
                $item = CatalogItem::create([
                    'company_id' => $companyId,
                    'catalog_category_id' => $category->id,
                    'code' => $code,
                    'name' => trim((string) $data['name']),
                    'description' => $data['description'] ?? null,
                    'modality' => $data['modality'],
                    'unit' => $data['unit'],
                    'status' => $data['status'] ?? CatalogItem::STATUS_ACTIVE,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $userId,
                    'updated_by' => $userId,
                ]);
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $this->syncAttributes($item, $data['attributes'] ?? []);

            $item = $this->reload($item);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'catalog_item.created',
                $request,
                'catalog_item',
                $item->id,
                null,
                $this->auditPayload($item)
            );

            return $item;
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
    ): CatalogItem {
        return DB::transaction(function () use ($companyId, $id, $data, $userId, $request) {
            $item = $this->find($companyId, $id);
            $before = $this->auditPayload($item);
            $category = $this->resolveCategory($companyId, (int) $data['catalog_category_id']);
            $code = mb_strtoupper(trim((string) $data['code']));

            $this->assertUniqueCode($companyId, $code, $item->id);

            try {
                $item->fill([
                    'catalog_category_id' => $category->id,
                    'code' => $code,
                    'name' => trim((string) $data['name']),
                    'description' => $data['description'] ?? null,
                    'modality' => $data['modality'],
                    'unit' => $data['unit'],
                    'status' => $data['status'] ?? $item->status,
                    'notes' => $data['notes'] ?? null,
                    'updated_by' => $userId,
                ])->save();
            } catch (QueryException $exception) {
                $this->throwFriendlyDuplicateCode($exception);
                throw $exception;
            }

            $this->syncAttributes($item, $data['attributes'] ?? []);

            $item = $this->reload($item);

            $this->auditLogService->log(
                $userId,
                $companyId,
                'catalog_item.updated',
                $request,
                'catalog_item',
                $item->id,
                $before,
                $this->auditPayload($item)
            );

            return $item;
        });
    }

    /**
     * Ativação/inativação atinge apenas o próprio item: características
     * técnicas e vínculo com a categoria são preservados (§3.2).
     */
    public function updateStatus(
        int $companyId,
        int $id,
        string $status,
        ?int $userId,
        Request $request
    ): CatalogItem {
        return DB::transaction(function () use ($companyId, $id, $status, $userId, $request) {
            $item = $this->find($companyId, $id);
            $previousStatus = $item->status;

            if ($previousStatus !== $status) {
                $item->fill([
                    'status' => $status,
                    'updated_by' => $userId,
                ])->save();

                $this->auditLogService->log(
                    $userId,
                    $companyId,
                    'catalog_item.status_changed',
                    $request,
                    'catalog_item',
                    $item->id,
                    ['status' => $previousStatus],
                    ['status' => $item->status]
                );
            }

            return $this->reload($item);
        });
    }

    private function reload(CatalogItem $item): CatalogItem
    {
        $item->refresh();

        return $item
            ->load(['category', 'attributes.options'])
            ->loadCount('attributes');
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

    private function resolveCategory(int $companyId, int $categoryId): CatalogCategory
    {
        $category = CatalogCategory::query()
            ->forCompany($companyId)
            ->find($categoryId);

        if (!$category) {
            throw ValidationException::withMessages([
                'catalog_category_id' => ['A categoria informada não pertence a esta empresa.'],
            ]);
        }

        return $category;
    }

    private function assertUniqueCode(int $companyId, string $code, ?int $ignoreId = null): void
    {
        $exists = CatalogItem::withTrashed()
            ->forCompany($companyId)
            ->whereRaw('LOWER(TRIM(code)) = ?', [mb_strtolower(trim($code))])
            ->when($ignoreId !== null, fn (Builder $query) => $query->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um item de catálogo com este código nesta empresa.'],
            ]);
        }
    }

    private function throwFriendlyDuplicateCode(QueryException $exception): void
    {
        if (
            str_contains($exception->getMessage(), 'catalog_items_company_code_unique')
            || (string) $exception->getCode() === '23000'
        ) {
            throw ValidationException::withMessages([
                'code' => ['Já existe um item de catálogo com este código nesta empresa.'],
            ]);
        }
    }

    /**
     * Resolve a tipagem da característica (SPEC GRAF-COM-02.1 §3.2).
     *
     * Payloads anteriores à spec não enviavam `value_type`; para eles mantemos a
     * semântica antiga em vez de recusar a requisição: característica com opções
     * era, por definição, seleção única; sem opções, texto livre.
     *
     * @param  array<string, mixed>  $payload
     */
    private function resolveValueType(array $payload, int $index): string
    {
        $raw = $payload['value_type'] ?? null;

        if ($raw === null || trim((string) $raw) === '') {
            $filledOptions = array_filter(
                is_array($payload['options'] ?? null) ? $payload['options'] : [],
                static fn (mixed $option): bool => trim(
                    (string) (is_array($option) ? ($option['value'] ?? '') : $option)
                ) !== ''
            );

            return $filledOptions === []
                ? CatalogItemAttribute::VALUE_TYPE_TEXT
                : CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT;
        }

        $valueType = mb_strtolower(trim((string) $raw));

        if (!in_array($valueType, CatalogItemAttribute::VALUE_TYPES, true)) {
            throw ValidationException::withMessages([
                "attributes.$index.value_type" => ['Tipo de valor da característica inválido.'],
            ]);
        }

        return $valueType;
    }

    /**
     * Regras de combinação entre tipagem e lista de opções (SPEC GRAF-COM-02.1 §3.3).
     *
     * - `single_select` exige ao menos uma opção preenchida;
     * - `text`, `number` e `boolean` não aceitam opções.
     *
     * @param  array<int, mixed>  $options
     */
    private function assertAttributeContract(int $index, string $valueType, array $options): void
    {
        $filledOptions = array_filter(
            $options,
            static fn (mixed $option): bool => trim(
                (string) (is_array($option) ? ($option['value'] ?? '') : $option)
            ) !== ''
        );

        if ($valueType === CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT) {
            if ($filledOptions === []) {
                throw ValidationException::withMessages([
                    "attributes.$index.options" => [
                        'Informe ao menos uma opção para características do tipo seleção única.',
                    ],
                ]);
            }

            return;
        }

        if ($filledOptions !== []) {
            throw ValidationException::withMessages([
                "attributes.$index.options" => [
                    sprintf(
                        'Características do tipo %s não aceitam lista de opções.',
                        CatalogItemAttribute::valueTypeLabel($valueType)
                    ),
                ],
            ]);
        }
    }

    /**
     * A árvore de características é sincronizada preservando ids: o que vem com
     * `id` é atualizado, o que não vem é criado, e o que sumiu do payload é
     * removido (filhos do item, sem impacto em histórico de clientes/itens).
     *
     * @param  array<int, mixed>  $attributes
     */
    private function syncAttributes(CatalogItem $item, array $attributes): void
    {
        $normalized = [];
        $seen = [];

        foreach (array_values($attributes) as $index => $payload) {
            if (!is_array($payload)) {
                continue;
            }

            $name = trim((string) ($payload['name'] ?? ''));

            if ($name === '') {
                continue;
            }

            $signature = mb_strtolower($name);

            if (isset($seen[$signature])) {
                throw ValidationException::withMessages([
                    "attributes.$index.name" => ['Característica técnica repetida no item.'],
                ]);
            }

            $seen[$signature] = true;

            $valueType = $this->resolveValueType($payload, $index);
            $options = is_array($payload['options'] ?? null) ? $payload['options'] : [];

            $this->assertAttributeContract($index, $valueType, $options);

            $normalized[] = [
                'index' => $index,
                'id' => isset($payload['id']) && $payload['id'] !== null ? (int) $payload['id'] : null,
                'name' => $name,
                'is_required' => (bool) ($payload['is_required'] ?? false),
                'value_type' => $valueType,
                // Opções só existem em `single_select`; nos demais tipos a lista
                // vazia também limpa resíduos de uma troca de tipagem.
                'options' => $valueType === CatalogItemAttribute::VALUE_TYPE_SINGLE_SELECT ? $options : [],
            ];
        }

        $existing = $item->attributes()->with('options')->get()->keyBy('id');
        $keptIds = [];

        foreach ($normalized as $position => $data) {
            if ($data['id'] !== null) {
                $attribute = $existing->get($data['id']);

                if (!$attribute instanceof CatalogItemAttribute) {
                    throw ValidationException::withMessages([
                        "attributes.{$data['index']}.id" => ['A característica informada não pertence a este item.'],
                    ]);
                }
            } else {
                $attribute = new CatalogItemAttribute([
                    'company_id' => $item->company_id,
                    'catalog_item_id' => $item->id,
                ]);
            }

            $attribute->fill([
                'name' => $data['name'],
                'is_required' => $data['is_required'],
                'value_type' => $data['value_type'],
                'position' => $position + 1,
            ]);

            $attribute->save();

            $this->syncOptions($attribute, $data['options']);

            $keptIds[] = $attribute->id;
        }

        $removableIds = $existing->keys()->diff($keptIds)->all();

        if ($removableIds !== []) {
            $this->assertAttributesNotReferenced($item, $existing, $removableIds);

            CatalogItemAttribute::query()
                ->where('catalog_item_id', $item->id)
                ->whereIn('id', $removableIds)
                ->delete();
        }
    }

    /**
     * @param  array<int, mixed>  $options
     */
    private function syncOptions(CatalogItemAttribute $attribute, array $options): void
    {
        $values = [];
        $seen = [];

        foreach (array_values($options) as $raw) {
            $value = trim((string) (is_array($raw) ? ($raw['value'] ?? '') : $raw));

            if ($value === '') {
                continue;
            }

            $signature = mb_strtolower($value);

            if (isset($seen[$signature])) {
                continue;
            }

            $seen[$signature] = true;
            $values[] = $value;
        }

        $existing = $attribute->options()->get()->keyBy(
            fn (CatalogAttributeOption $option) => mb_strtolower((string) $option->value)
        );

        $keptIds = [];

        foreach ($values as $position => $value) {
            $option = $existing->get(mb_strtolower($value));

            if ($option instanceof CatalogAttributeOption) {
                $option->fill([
                    'value' => $value,
                    'position' => $position + 1,
                ])->save();
            } else {
                $option = CatalogAttributeOption::create([
                    'company_id' => $attribute->company_id,
                    'catalog_item_attribute_id' => $attribute->id,
                    'value' => $value,
                    'position' => $position + 1,
                ]);
            }

            $keptIds[] = $option->id;
        }

        $removableIds = $existing->pluck('id')->diff($keptIds)->all();

        if ($removableIds !== []) {
            $this->assertOptionsNotReferenced($attribute->company_id, $removableIds);

            CatalogAttributeOption::query()
                ->where('catalog_item_attribute_id', $attribute->id)
                ->whereIn('id', $removableIds)
                ->delete();
        }
    }

    /**
     * Guarda de **DD-01** (`F2-P07`) para a remoção de opções de uma
     * característica: as duas FKs que apontam para `catalog_attribute_options`
     * são `restrictOnDelete` (`quote_item_configuration_choices`, FK-09;
     * `item_cost_effect_rule_options`, FK-23), então apagar uma opção em uso
     * termina em `1451` — erro de banco que vira `500` sem mensagem de negócio.
     *
     * A checagem roda **antes** do `DELETE` e dentro da transação do
     * `store`/`update`, de modo que a recusa não deixa escrita parcial. O
     * escopo é o da empresa da característica; a opção já é única por `id`.
     *
     * @param  array<int, int>  $optionIds
     */
    private function assertOptionsNotReferenced(int $companyId, array $optionIds): void
    {
        $ids = array_values(array_unique(array_map('intval', $optionIds)));

        if ($ids === []) {
            return;
        }

        $choices = QuoteItemConfigurationChoice::query()
            ->where('company_id', $companyId)
            ->whereIn('catalog_attribute_option_id', $ids)
            ->count();

        $rules = ItemCostEffectRuleOption::query()
            ->where('company_id', $companyId)
            ->whereIn('catalog_attribute_option_id', $ids)
            ->count();

        if ($choices === 0 && $rules === 0) {
            return;
        }

        throw ValidationException::withMessages([
            'attributes' => [$this->optionInUseMessage($choices, $rules)],
        ]);
    }

    /**
     * Mesma guarda para a remoção da **característica** inteira: as opções caem
     * por `cascadeOnDelete` (migration da tabela), então uma opção em uso
     * bloquearia o `DELETE` da característica exatamente do mesmo jeito.
     *
     * @param  \Illuminate\Support\Collection<int, CatalogItemAttribute>  $existing
     * @param  array<int, int>  $removableIds
     */
    private function assertAttributesNotReferenced(CatalogItem $item, $existing, array $removableIds): void
    {
        $optionIds = [];

        foreach ($removableIds as $attributeId) {
            $attribute = $existing->get($attributeId);

            if (!$attribute instanceof CatalogItemAttribute) {
                continue;
            }

            foreach ($attribute->options as $option) {
                $optionIds[] = (int) $option->id;
            }
        }

        $this->assertOptionsNotReferenced($item->company_id, $optionIds);
    }

    private function optionInUseMessage(int $choices, int $rules): string
    {
        $parts = [];

        if ($choices > 0) {
            $parts[] = $choices === 1
                ? '1 item de proposta configurado'
                : "{$choices} itens de proposta configurados";
        }

        if ($rules > 0) {
            $parts[] = $rules === 1
                ? '1 regra de custo'
                : "{$rules} regras de custo";
        }

        return 'Não é possível remover esta opção: ela está em uso por '
            . implode(' e por ', $parts)
            . '. Mantenha a opção ou desvincule-a antes de salvar.';
    }

    /**
     * @return array<string, mixed>
     */
    private function auditPayload(CatalogItem $item): array
    {
        if (!$item->relationLoaded('attributes')) {
            $item->load('attributes.options');
        }

        return [
            'id' => $item->id,
            'catalog_category_id' => $item->catalog_category_id,
            'catalog_category' => $item->category?->name,
            'code' => $item->code,
            'name' => $item->name,
            'description' => $item->description,
            'modality' => $item->modality,
            'unit' => $item->unit,
            'status' => $item->status,
            'notes' => $item->notes,
            'attributes' => $item->attributes
                ->map(fn (CatalogItemAttribute $attribute) => [
                    'name' => $attribute->name,
                    'is_required' => (bool) $attribute->is_required,
                    'value_type' => $attribute->value_type,
                    'options' => $attribute->options->pluck('value')->values()->all(),
                ])
                ->values()
                ->all(),
        ];
    }
}
