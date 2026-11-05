<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-COM-B1-F2-09 — configuração do item personalizável
 * (`quote_item_configurations`, ARQ-02 §9.2).
 *
 * A configuração é o cabeçalho da personalização: aponta o item de catálogo e a
 * **versão da ficha pinada na criação** (`technical_sheet_version_id`) e
 * guarda as medidas declaradas. Não existe coluna de custo nem de preço
 * (DA-03): o dinheiro só aparece no snapshot (`QuoteItemCostSnapshot`).
 *
 * `status` cobre `draft`, `ready` e `archived`; o descarte lógico usa
 * `archived_at` — a tabela **não** tem `SoftDeletes`, logo o histórico não
 * desaparece. Os rótulos de apresentação pertencem à camada de tela (F3).
 *
 * O escopo `forCompany()` é obrigatório nas consultas: `company_id` é a
 * fronteira multiempresa e nenhuma leitura pode dispensá-lo.
 */
class QuoteItemConfiguration extends Model
{
    use TracksUserAudit;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_READY = 'ready';

    public const STATUS_ARCHIVED = 'archived';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_READY,
        self::STATUS_ARCHIVED,
    ];

    protected $fillable = [
        'company_id',
        'catalog_item_id',
        'technical_sheet_version_id',
        'status',
        'width_m',
        'height_m',
        'linked_to_quote_item',
        'created_by',
        'updated_by',
        'archived_at',
    ];

    /**
     * Espelho dos `default` do schema: sem isto uma instância recém-criada em
     * memória reportaria `null` para `status`/`linked_to_quote_item` até o
     * `fresh()`, e o serviço de escrita (F4) decidiria com estado irreal.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => self::STATUS_DRAFT,
        'linked_to_quote_item' => false,
    ];

    protected function casts(): array
    {
        return [
            'width_m' => 'decimal:4',
            'height_m' => 'decimal:4',
            'linked_to_quote_item' => 'boolean',
            'archived_at' => 'datetime',
        ];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function catalogItem(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class, 'catalog_item_id');
    }

    public function technicalSheetVersion(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetVersion::class, 'technical_sheet_version_id');
    }

    public function choices(): HasMany
    {
        return $this->hasMany(QuoteItemConfigurationChoice::class, 'quote_item_configuration_id')
            ->orderBy('id');
    }

    public function costSnapshots(): HasMany
    {
        return $this->hasMany(QuoteItemCostSnapshot::class, 'quote_item_configuration_id')
            ->orderBy('id');
    }

    public function isArchived(): bool
    {
        return $this->status === self::STATUS_ARCHIVED;
    }
}
