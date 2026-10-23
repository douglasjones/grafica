<?php

namespace App\Modules\Commercial\Models;

use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * SPEC GRAF-COM-01 §3.2 — contato do cliente.
 *
 * O contato pertence sempre a um cliente da mesma empresa. A exclusão é lógica
 * (`deleted_at`) para preservar o histórico de quem era o interlocutor.
 */
class CustomerContact extends Model
{
    use SoftDeletes;
    use TracksUserAudit;

    protected $fillable = [
        'company_id',
        'customer_id',
        'name',
        'role',
        'email',
        'phone',
        'is_primary',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
            'deleted_at' => 'datetime',
        ];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }
}
