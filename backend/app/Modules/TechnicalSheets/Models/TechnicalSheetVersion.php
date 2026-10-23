<?php

namespace App\Modules\TechnicalSheets\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-BASE-04.B §3.4 — versão da ficha técnica.
 *
 * Fotografia dos parâmetros produtivos da variante. Somente `draft` é editável;
 * `active` e `inactive` são congeladas (INV-12).
 *
 * `active_guard`/`draft_guard` materializam a unicidade de versão ativa e de
 * rascunho por ficha, já que o MySQL não oferece índice parcial. São escritos
 * exclusivamente por `TechnicalSheetService` — nunca pelo controller.
 */
class TechnicalSheetVersion extends Model
{
    use TracksUserAudit;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [self::STATUS_DRAFT, self::STATUS_ACTIVE, self::STATUS_INACTIVE];

    /**
     * @var array<string, string>
     */
    public const STATUS_LABELS = [
        self::STATUS_DRAFT => 'Rascunho',
        self::STATUS_ACTIVE => 'Ativa',
        self::STATUS_INACTIVE => 'Inativa',
    ];

    protected $fillable = [
        'company_id',
        'technical_sheet_id',
        'version',
        'status',
        'active_guard',
        'draft_guard',
        'base_quantity',
        'base_unit',
        'commercial_unit_factor',
        'effective_from',
        'notes',
        'origin_version_id',
        'activated_at',
        'activated_by',
        'inactivated_at',
        'inactivated_by',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'active_guard' => 'integer',
            'draft_guard' => 'integer',
            'base_quantity' => 'decimal:4',
            'commercial_unit_factor' => 'decimal:6',
            'effective_from' => 'date',
            'origin_version_id' => 'integer',
            'activated_at' => 'datetime',
            'inactivated_at' => 'datetime',
        ];
    }

    public static function statusLabel(?string $status): string
    {
        return self::STATUS_LABELS[$status ?? self::STATUS_DRAFT]
            ?? self::STATUS_LABELS[self::STATUS_DRAFT];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function sheet(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheet::class, 'technical_sheet_id');
    }

    public function originVersion(): BelongsTo
    {
        return $this->belongsTo(self::class, 'origin_version_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function stages(): HasMany
    {
        return $this->hasMany(TechnicalSheetStage::class)->orderBy('sequence');
    }

    public function variables(): HasMany
    {
        return $this->hasMany(TechnicalSheetVariable::class)
            ->orderBy('position')
            ->orderBy('name');
    }

    public function isDraft(): bool
    {
        return $this->status === self::STATUS_DRAFT;
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function isEditable(): bool
    {
        return $this->isDraft();
    }
}
