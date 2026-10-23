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
 * SPEC GRAF-COM-02 §3.1 — categoria do catálogo comercial.
 *
 * A categoria apenas agrupa itens (produto ou serviço gráfico). Inativar uma
 * categoria NÃO altera o status dos itens vinculados: o vínculo é preservado e
 * a reativação é imediata.
 */
class CatalogCategory extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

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

    public function items(): HasMany
    {
        return $this->hasMany(CatalogItem::class)->orderBy('name');
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
