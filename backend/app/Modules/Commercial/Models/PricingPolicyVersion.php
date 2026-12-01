<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Versão da política de precificação (`pricing_policy_versions`, ARQ-02 §9.7 —
 * **M7**).
 *
 * Registro **append-only**: não há `updated_at` (`UPDATED_AT = null`), então
 * "editar a política" é sempre **criar a próxima versão** com número maior
 * (único por `pricing_policy_id`). Um preço gravado na v1 continua apontando a
 * v1 para sempre (§6.5) — é a única forma de o `price_hash` provar o passado.
 *
 * ## `default_markup_percent` é nullable **de propósito**
 *
 * `null` significa "esta versão não define markup padrão" e **não** zero: o
 * item sem override cai em `422 pricing.policy_incomplete` (§11.5), nunca em
 * preço igual ao custo. Zero explícito (`0.0000`) é decisão registrada de
 * "vender pelo custo" e só se aplica ao item que o declarar.
 *
 * ## `policy_hash` é a prova da regra
 *
 * Encadeia `pricing_policy_id`, `policy_version`, `default_markup_percent` e a
 * lista de markups por item (ordenada por `catalog_item_id`) — §6.3.2. O
 * serviço **recalcula** e compara antes de precificar: se a linha foi alterada
 * por fora do serviço, o preço é recusado (`422`/`invalid_result`) em vez de
 * propagar um número sem prova.
 */
class PricingPolicyVersion extends Model
{
    /**
     * Versão de política é histórico: não existe `updated_at`.
     *
     * @var string|null
     */
    public const UPDATED_AT = null;

    protected $fillable = [
        'company_id',
        'pricing_policy_id',
        'version',
        'default_markup_percent',
        'policy_hash',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'default_markup_percent' => 'decimal:4',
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

    public function policy(): BelongsTo
    {
        return $this->belongsTo(PricingPolicy::class, 'pricing_policy_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Markups por item da versão, em ordem estável (`catalog_item_id`).
     *
     * A ordem é a mesma que entra no `policy_hash`, por isso vive no
     * relacionamento: duas leituras da mesma versão não podem diferir.
     *
     * @return HasMany<PricingPolicyItemMarkup, $this>
     */
    public function itemMarkups(): HasMany
    {
        return $this->hasMany(PricingPolicyItemMarkup::class)->orderBy('catalog_item_id');
    }

    /**
     * A versão define markup padrão? `null` = "não define" (≠ `0.0000`).
     */
    public function hasDefaultMarkup(): bool
    {
        return $this->default_markup_percent !== null;
    }
}
