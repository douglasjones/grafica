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
 * SPEC GRAF-BASE-03 §3.1 — categoria de processo produtivo gráfico.
 *
 * Agrupa processos por natureza produtiva (pré-impressão, impressão,
 * acabamento, expedição...). A categoria é opcional no processo e só pode ser
 * inativada; inativar NÃO reclassifica nem inativa os processos vinculados.
 */
class ProductiveProcessCategory extends Model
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
        'name',
        'description',
        'status',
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

    public function processes(): HasMany
    {
        return $this->hasMany(ProductiveProcess::class, 'productive_process_category_id');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
