<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-COM-01 §3.1 — cliente (pessoa física ou jurídica).
 *
 * O `document` é sempre armazenado apenas com dígitos (CPF 11 / CNPJ 14) e é
 * único dentro da empresa. Nenhum registro é excluído pela interface: o
 * encerramento do vínculo é feito por `status` (§3.3).
 */
class Customer extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    public const PERSON_TYPE_PF = 'pf';

    public const PERSON_TYPE_PJ = 'pj';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    protected $fillable = [
        'company_id',
        'person_type',
        'name',
        'trade_name',
        'document',
        'email',
        'phone',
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

    public function addresses(): HasMany
    {
        return $this->hasMany(CustomerAddress::class);
    }

    public function primaryAddress(): HasOne
    {
        return $this->hasOne(CustomerAddress::class)->where('is_primary', true);
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(CustomerContact::class)
            ->orderByDesc('is_primary')
            ->orderBy('name');
    }

    public function isPersonType(string $personType): bool
    {
        return $this->person_type === $personType;
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }
}
