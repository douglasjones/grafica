<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Auth\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Preço congelado do item (`quote_item_price_snapshots`, ARQ-02 §9.7 — **M9**).
 *
 * Append-only como o snapshot de custo: sem `updated_at`, correção é **novo**
 * snapshot com `supersedes_id` e a cadeia é linear (§6.5 por analogia).
 *
 * ## O que a linha é (e o que não é)
 *
 * - `total_price` (`decimal(12,2)`) é o valor **autoritativo**: já arredondado
 *   uma única vez (`HALF_UP`, escala 2) e é o que o `price_hash` cobre;
 * - `unit_price`/`commercial_unit_price` (`decimal(16,6)`, o segundo nullable)
 *   são **derivados informativos** do total já arredondado — nunca realimentam
 *   o total nem autorizam valor; `unit_price` divide pela quantidade **da
 *   unidade base** (`P-B1-21`), `commercial_unit_price` pela comercial;
 * - `markup_percent` + `markup_source` são a **prova da regra aplicada**: o
 *   mesmo `0.0000` pode vir do padrão da política ou de override do item, e a
 *   origem é o que permite auditar a decisão;
 * - `policy_hash`/`price_hash` são `char(64)` NOT NULL: sem eles não há como
 *   provar que o número gravado é o número calculado;
 * - **não** existe coluna de quantidade nem de moeda. A quantidade vive no
 *   snapshot de custo (fonte única, `FINAL-01`) e a moeda entra no
 *   `price_hash` como constante de código (`BRL`).
 *
 * `created_by` é `nullOnDelete`: perde-se o autor, não a prova — os dois hashes
 * continuam identificando custo, regra e preço.
 */
class QuoteItemPriceSnapshot extends Model
{
    /**
     * Preço é histórico: não existe `updated_at`.
     *
     * @var string|null
     */
    public const UPDATED_AT = null;

    protected $fillable = [
        'company_id',
        'quote_item_cost_snapshot_id',
        'pricing_policy_version_id',
        'markup_percent',
        'markup_source',
        'total_price',
        'unit_price',
        'commercial_unit_price',
        'policy_hash',
        'price_hash',
        'calculated_at',
        'created_by',
        'supersedes_id',
    ];

    protected function casts(): array
    {
        return [
            'markup_percent' => 'decimal:4',
            'total_price' => 'decimal:2',
            'unit_price' => 'decimal:6',
            'commercial_unit_price' => 'decimal:6',
            'calculated_at' => 'datetime',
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

    public function costSnapshot(): BelongsTo
    {
        return $this->belongsTo(QuoteItemCostSnapshot::class, 'quote_item_cost_snapshot_id');
    }

    public function policyVersion(): BelongsTo
    {
        return $this->belongsTo(PricingPolicyVersion::class, 'pricing_policy_version_id');
    }

    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function supersedes(): BelongsTo
    {
        return $this->belongsTo(self::class, 'supersedes_id');
    }

    /**
     * O preço informa valor por unidade comercial (item com fator)?
     */
    public function hasCommercialUnitPrice(): bool
    {
        return $this->commercial_unit_price !== null;
    }
}
