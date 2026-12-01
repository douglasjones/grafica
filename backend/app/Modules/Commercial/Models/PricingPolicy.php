<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Política de precificação do item (`pricing_policies`, ARQ-02 §9.7 — **M6**).
 *
 * A política é o **nome** da regra; o que a precificação lê é sempre uma
 * **versão** ({@see PricingPolicyVersion}). Separar os dois é o que permite
 * renomear sem mudar preço: o `policy_hash` cobre `pricing_policy_id` +
 * `policy_version` + markups, nunca `name` (§6.3.2).
 *
 * - `company_id` é a fronteira de tenant: toda leitura de serviço filtra por
 *   `forCompany()` antes de qualquer outra condição (§8.6);
 * - `created_by` é `nullOnDelete` (autor da criação, não prova de preço);
 * - a política **não** tem `is_active`: não há campo de vigência na R7
 *   (`P-B1-24`). Quem decide se há preço é a existência da versão com markup
 *   resolvido, não um flag que alguém esquece de manter.
 *
 * Nenhum cálculo acontece aqui: modelo é leitura/escrita, o mecanismo é
 * `PricingService`.
 */
class PricingPolicy extends Model
{
    protected $fillable = [
        'company_id',
        'name',
        'created_by',
    ];

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<PricingPolicyVersion, $this>
     */
    public function versions(): HasMany
    {
        return $this->hasMany(PricingPolicyVersion::class)->orderBy('version');
    }

    /**
     * Versão de maior número — atalho de leitura para telas (F6-B).
     *
     * A precificação **não** usa este atalho: `PricingService::quote()` recebe a
     * versão explícita, e "mais nova" nunca é presumida (§4.12.1).
     */
    public function latestVersion(): HasOne
    {
        return $this->hasOne(PricingPolicyVersion::class)->latestOfMany('version');
    }
}
