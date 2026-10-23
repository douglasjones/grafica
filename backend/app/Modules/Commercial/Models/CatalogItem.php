<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-COM-02 §3.2/§3.3 — item do catálogo comercial.
 *
 * O item representa um produto ou serviço gráfico padronizado
 * (`standardized`) ou personalizável (`customizable`). Suas características
 * técnicas são relacionais (`attributes` → `options`), nunca colunas fixas.
 */
class CatalogItem extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const MODALITY_STANDARDIZED = 'standardized';

    public const MODALITY_CUSTOMIZABLE = 'customizable';

    public const UNIT_UNIT = 'unit';

    public const UNIT_THOUSAND = 'thousand';

    public const UNIT_SQUARE_METER = 'square_meter';

    public const UNIT_LINEAR_METER = 'linear_meter';

    public const UNIT_SERVICE = 'service';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    /**
     * Modalidades aceitas com o rótulo de exibição (contrato da API).
     *
     * @var array<string, string>
     */
    public const MODALITIES = [
        self::MODALITY_STANDARDIZED => 'Padronizado',
        self::MODALITY_CUSTOMIZABLE => 'Personalizável',
    ];

    /**
     * Unidades de medida aceitas com o rótulo de exibição (contrato da API).
     *
     * @var array<string, string>
     */
    public const UNITS = [
        self::UNIT_UNIT => 'Unidade',
        self::UNIT_THOUSAND => 'Milheiro',
        self::UNIT_SQUARE_METER => 'm²',
        self::UNIT_LINEAR_METER => 'm linear',
        self::UNIT_SERVICE => 'Serviço',
    ];

    protected $fillable = [
        'company_id',
        'catalog_category_id',
        'code',
        'name',
        'description',
        'modality',
        'unit',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'deleted_at' => 'datetime',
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

    public function category(): BelongsTo
    {
        return $this->belongsTo(CatalogCategory::class, 'catalog_category_id');
    }

    public function attributes(): HasMany
    {
        return $this->hasMany(CatalogItemAttribute::class, 'catalog_item_id')
            ->orderBy('position')
            ->orderBy('id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function isCustomizable(): bool
    {
        return $this->modality === self::MODALITY_CUSTOMIZABLE;
    }

    /**
     * @return array<int, string>
     */
    public static function modalityValues(): array
    {
        return array_keys(self::MODALITIES);
    }

    /**
     * @return array<int, string>
     */
    public static function unitValues(): array
    {
        return array_keys(self::UNITS);
    }

    public static function unitLabel(?string $unit): string
    {
        return self::UNITS[(string) $unit] ?? (string) $unit;
    }

    public static function modalityLabel(?string $modality): string
    {
        return self::MODALITIES[(string) $modality] ?? (string) $modality;
    }
}
