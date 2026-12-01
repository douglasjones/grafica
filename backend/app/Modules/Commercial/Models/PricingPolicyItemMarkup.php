<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Markup por item dentro de uma versão de política
 * (`pricing_policy_item_markups`, ARQ-02 §9.7 — **M8**).
 *
 * A linha é o **override** do item: quando existe, ela vence o
 * `default_markup_percent` da versão — inclusive quando vale `0.0000`
 * ("vender pelo custo" é decisão, não ausência). Sem linha, o item usa o
 * padrão da versão; sem os dois, `422 pricing.policy_incomplete` (§4.12.2).
 *
 * Append-only como a versão: sem `updated_at`; mudar markup = versão nova.
 * Único por `(pricing_policy_version_id, catalog_item_id)`, porque duas
 * respostas para o mesmo item seriam duas verdades.
 *
 * `company_id` é redundante com a versão e existe **de propósito**: permite
 * filtrar por tenant sem junção e faz a leitura de markup depender de duas
 * condições independentes (versão **e** empresa), como §8.6 exige.
 */
class PricingPolicyItemMarkup extends Model
{
    /**
     * Markup é histórico: não existe `updated_at`.
     *
     * @var string|null
     */
    public const UPDATED_AT = null;

    protected $fillable = [
        'company_id',
        'pricing_policy_version_id',
        'catalog_item_id',
        'markup_percent',
    ];

    protected function casts(): array
    {
        return [
            'markup_percent' => 'decimal:4',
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

    public function version(): BelongsTo
    {
        return $this->belongsTo(PricingPolicyVersion::class, 'pricing_policy_version_id');
    }

    public function catalogItem(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class, 'catalog_item_id');
    }
}
