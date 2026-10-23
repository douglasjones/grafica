<?php

namespace App\Modules\ProductiveResources\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-BASE-02 §3.3 + SPEC GRAF-BASE-02.1 §4.1 — histórico de custo do
 * recurso produtivo.
 *
 * Registro APPEND-ONLY: nunca é editado nem removido pela aplicação. Cada linha
 * guarda os valores anteriores (nulos no cadastro inicial), os novos valores, o
 * usuário responsável e o instante da mudança.
 *
 * A partir da GRAF-BASE-02.1 a mesma linha registra os DOIS componentes de
 * custo: operacional por hora (`previous_cost`/`new_cost`) e fixo de preparação
 * (`previous_fixed_setup_cost`/`new_fixed_setup_cost`). Linhas gravadas antes
 * da complementação permanecem com os campos de custo fixo em `NULL`, pois não
 * existe informação correspondente — não há histórico artificial.
 */
class ProductiveResourceCostHistory extends Model
{
    protected $table = 'productive_resource_cost_history';

    protected $fillable = [
        'company_id',
        'productive_resource_id',
        'previous_cost',
        'new_cost',
        'previous_fixed_setup_cost',
        'new_fixed_setup_cost',
        'user_id',
        'changed_at',
    ];

    protected function casts(): array
    {
        return [
            'previous_cost' => 'decimal:4',
            'new_cost' => 'decimal:4',
            'previous_fixed_setup_cost' => 'decimal:4',
            'new_fixed_setup_cost' => 'decimal:4',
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

    public function productiveResource(): BelongsTo
    {
        return $this->belongsTo(ProductiveResource::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
