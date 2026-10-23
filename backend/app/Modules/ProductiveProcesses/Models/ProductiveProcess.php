<?php

namespace App\Modules\ProductiveProcesses\Models;

use App\Modules\Auth\Models\Company;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-BASE-03 §3.2 — processo produtivo gráfico.
 *
 * Etapa macro do fluxo (pré-impressão, impressão, acabamento, expedição...) que
 * agrupa as operações executadas nessa etapa. `sequence` define o encadeamento
 * produtivo quando a ordem é relevante.
 */
class ProductiveProcess extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [self::STATUS_ACTIVE, self::STATUS_INACTIVE];

    protected $fillable = [
        'company_id',
        'productive_process_category_id',
        'code',
        'name',
        'description',
        'sequence',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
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
        return $this->belongsTo(ProductiveProcessCategory::class, 'productive_process_category_id');
    }

    public function operations(): HasMany
    {
        return $this->hasMany(ProductiveOperation::class)->orderBy('sequence')->orderBy('id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
