<?php

namespace App\Modules\Commercial\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-COM-B1-F4 §4.5 — conjunto de apoio do efeito
 * `attribute_option_in` (`item_cost_effect_rule_options`, M4).
 *
 * A tabela nasceu na F2 (`2026_11_05_120300_create_item_cost_effect_rule_options_table.php`)
 * e o model ficou **deliberadamente** para a fase que consome o conjunto —
 * decisão F2-D01 registrada na própria migration. É este model: sem ele, a
 * condição `attribute_option_in` não teria como ser avaliada (o `IN` viraria
 * string montada em código, que é justamente o que a M4 evita).
 *
 * Sem `TracksUserAudit`: a M4 não tem `created_by`/`updated_by` (o conjunto não é
 * entidade de negócio, é parte da regra) e o rastro da regra já vem do pai.
 *
 * Escopo de empresa explícito (`forCompany`) e pertencimento garantido por FK:
 * `company_id` é gravado pelo serviço a partir do `CompanyContext` (§8.6), nunca
 * do payload.
 */
class ItemCostEffectRuleOption extends Model
{
    protected $table = 'item_cost_effect_rule_options';

    protected $fillable = [
        'company_id',
        'item_cost_effect_rule_id',
        'catalog_attribute_option_id',
    ];

    protected function casts(): array
    {
        return [
            'company_id' => 'integer',
            'item_cost_effect_rule_id' => 'integer',
            'catalog_attribute_option_id' => 'integer',
        ];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function rule(): BelongsTo
    {
        return $this->belongsTo(ItemCostEffectRule::class, 'item_cost_effect_rule_id');
    }

    public function catalogAttributeOption(): BelongsTo
    {
        return $this->belongsTo(CatalogAttributeOption::class, 'catalog_attribute_option_id');
    }
}
