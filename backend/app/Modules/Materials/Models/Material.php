<?php

namespace App\Modules\Materials\Models;

use App\Modules\Auth\Models\Company;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-BASE-01 §3.2 — material/insumo gráfico.
 *
 * O material é um recurso produtivo consumível (papel, substrato, tinta,
 * chapa, insumo de acabamento...). Cada mudança de `reference_cost` gera uma
 * linha em `material_cost_history`, preservando o custo anterior, o novo custo
 * e o usuário responsável.
 */
class Material extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [self::STATUS_ACTIVE, self::STATUS_INACTIVE];

    public const TYPE_PAPER = 'paper';

    public const TYPE_FLEXIBLE_SUBSTRATE = 'flexible_substrate';

    public const TYPE_INK_TONER = 'ink_toner';

    public const TYPE_PLATE = 'plate';

    public const TYPE_FINISHING_CONSUMABLE = 'finishing_consumable';

    public const TYPE_PACKAGING = 'packaging';

    public const TYPE_OTHER = 'other';

    /**
     * @var array<int, string>
     */
    public const TYPES = [
        self::TYPE_PAPER,
        self::TYPE_FLEXIBLE_SUBSTRATE,
        self::TYPE_INK_TONER,
        self::TYPE_PLATE,
        self::TYPE_FINISHING_CONSUMABLE,
        self::TYPE_PACKAGING,
        self::TYPE_OTHER,
    ];

    /**
     * @var array<string, string>
     */
    public const TYPE_LABELS = [
        self::TYPE_PAPER => 'Papel e cartão',
        self::TYPE_FLEXIBLE_SUBSTRATE => 'Substrato flexível',
        self::TYPE_INK_TONER => 'Tinta e toner',
        self::TYPE_PLATE => 'Chapa e clichê',
        self::TYPE_FINISHING_CONSUMABLE => 'Insumo de acabamento',
        self::TYPE_PACKAGING => 'Embalagem',
        self::TYPE_OTHER => 'Outro',
    ];

    public const UNIT_UNIT = 'unit';

    public const UNIT_SHEET = 'sheet';

    public const UNIT_REAM = 'ream';

    public const UNIT_KILOGRAM = 'kilogram';

    public const UNIT_GRAM = 'gram';

    public const UNIT_LITER = 'liter';

    public const UNIT_MILLILITER = 'milliliter';

    public const UNIT_LINEAR_METER = 'linear_meter';

    public const UNIT_SQUARE_METER = 'square_meter';

    /**
     * @var array<int, string>
     */
    public const UNITS = [
        self::UNIT_UNIT,
        self::UNIT_SHEET,
        self::UNIT_REAM,
        self::UNIT_KILOGRAM,
        self::UNIT_GRAM,
        self::UNIT_LITER,
        self::UNIT_MILLILITER,
        self::UNIT_LINEAR_METER,
        self::UNIT_SQUARE_METER,
    ];

    /**
     * @var array<string, string>
     */
    public const UNIT_LABELS = [
        self::UNIT_UNIT => 'Unidade (un)',
        self::UNIT_SHEET => 'Folha',
        self::UNIT_REAM => 'Resma',
        self::UNIT_KILOGRAM => 'Quilograma (kg)',
        self::UNIT_GRAM => 'Grama (g)',
        self::UNIT_LITER => 'Litro (L)',
        self::UNIT_MILLILITER => 'Mililitro (mL)',
        self::UNIT_LINEAR_METER => 'Metro linear (m)',
        self::UNIT_SQUARE_METER => 'Metro quadrado (m²)',
    ];

    protected $fillable = [
        'company_id',
        'material_category_id',
        'code',
        'name',
        'description',
        'type',
        'unit',
        'reference_cost',
        'cost_updated_at',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'reference_cost' => 'decimal:4',
            'cost_updated_at' => 'date',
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
        return $this->belongsTo(MaterialCategory::class, 'material_category_id');
    }

    public function costHistory(): HasMany
    {
        return $this->hasMany(MaterialCostHistory::class)->orderByDesc('changed_at')->orderByDesc('id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
