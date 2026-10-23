<?php

namespace App\Modules\Materials\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-01 §3.3 — histórico de custo do material/insumo.
 *
 * Registro APPEND-ONLY: nunca é editado nem removido pela aplicação. Cada
 * linha guarda o custo anterior (nulo no cadastro inicial), o novo custo, o
 * usuário responsável e o instante da mudança.
 */
class MaterialCostHistory extends Model
{
    protected $table = 'material_cost_history';

    protected $fillable = [
        'company_id',
        'material_id',
        'previous_cost',
        'new_cost',
        'user_id',
        'changed_at',
    ];

    protected function casts(): array
    {
        return [
            'previous_cost' => 'decimal:4',
            'new_cost' => 'decimal:4',
            'changed_at' => 'datetime',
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

    public function material(): BelongsTo
    {
        return $this->belongsTo(Material::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
