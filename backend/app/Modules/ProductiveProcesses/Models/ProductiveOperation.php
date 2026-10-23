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
 * SPEC GRAF-BASE-03 §3.3 — operação produtiva.
 *
 * Unidade executável de um processo. Os acabamentos (corte, dobra, laminação,
 * verniz, encadernação...) são operações de um processo de acabamento, e não
 * uma entidade separada.
 *
 * `setup_time_minutes` representa a preparação da operação e
 * `run_time_minutes` o tempo padrão por unidade executada. Os recursos e
 * materiais consumidos ficam nas tabelas de vínculo.
 */
class ProductiveOperation extends Model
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
        'productive_process_id',
        'code',
        'name',
        'description',
        'sequence',
        'setup_time_minutes',
        'run_time_minutes',
        'status',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
            'setup_time_minutes' => 'decimal:2',
            'run_time_minutes' => 'decimal:4',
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

    public function process(): BelongsTo
    {
        return $this->belongsTo(ProductiveProcess::class, 'productive_process_id');
    }

    public function resourceLinks(): HasMany
    {
        return $this->hasMany(ProductiveOperationResource::class)->orderByDesc('is_primary')->orderBy('id');
    }

    public function materialLinks(): HasMany
    {
        return $this->hasMany(ProductiveOperationMaterial::class)->orderBy('id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
