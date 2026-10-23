<?php

namespace App\Modules\TechnicalSheets\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Commercial\Models\CatalogItem;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-BASE-04.B §3.3 — ficha técnica (variante produtiva do item).
 *
 * Não existe coluna de status: a situação da ficha é derivada das versões
 * (`active` > `draft` > `inactive`) para nunca haver dois estados divergentes
 * (§5.8). `last_version_number` é monotônico e nunca reduzido, mesmo após
 * descartar um rascunho (R-12).
 */
class TechnicalSheet extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const STATUS_ACTIVE = TechnicalSheetVersion::STATUS_ACTIVE;

    public const STATUS_DRAFT = TechnicalSheetVersion::STATUS_DRAFT;

    public const STATUS_INACTIVE = TechnicalSheetVersion::STATUS_INACTIVE;

    /**
     * Status derivado (§5.8): a ficha não possui coluna de status.
     *
     * @var array<string, string>
     */
    public const STATUS_LABELS = [
        self::STATUS_ACTIVE => 'Ativa',
        self::STATUS_DRAFT => 'Rascunho',
        self::STATUS_INACTIVE => 'Sem versão ativa',
    ];

    protected $fillable = [
        'company_id',
        'catalog_item_id',
        'code',
        'name',
        'notes',
        'last_version_number',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'last_version_number' => 'integer',
            'deleted_at' => 'datetime',
        ];
    }

    public static function statusLabel(?string $status): string
    {
        return self::STATUS_LABELS[$status ?? self::STATUS_INACTIVE]
            ?? self::STATUS_LABELS[self::STATUS_INACTIVE];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class, 'catalog_item_id');
    }

    public function versions(): HasMany
    {
        return $this->hasMany(TechnicalSheetVersion::class)->orderByDesc('version');
    }

    /**
     * Versão de maior número (pode ser rascunho) — `current_version` do payload.
     */
    public function currentVersion(): HasOne
    {
        return $this->hasOne(TechnicalSheetVersion::class)->ofMany('version', 'max');
    }

    public function draftVersion(): HasOne
    {
        return $this->hasOne(TechnicalSheetVersion::class)
            ->where('status', TechnicalSheetVersion::STATUS_DRAFT);
    }

    public function activeVersion(): HasOne
    {
        return $this->hasOne(TechnicalSheetVersion::class)
            ->where('status', TechnicalSheetVersion::STATUS_ACTIVE);
    }
}
