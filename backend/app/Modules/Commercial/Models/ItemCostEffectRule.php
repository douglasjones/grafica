<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\Materials\Models\Material;
use App\Modules\ProductiveResources\Models\ProductiveResource;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStage;
use App\Modules\TechnicalSheets\Models\TechnicalSheetStageMaterial;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-COM-B1-F2-09 — regra "condição → efeito"
 * (`item_cost_effect_rules`, ARQ-02 §9.4).
 *
 * A regra altera a **composição** do item quando a condição é satisfeita: troca
 * de material, mudança de quantidade, recurso extra, etapa adicional. Ela
 * **nunca** declara dinheiro — não existe coluna monetária, e
 * `effect_payload` só é usado pelo efeito `add_stage` (§9.4).
 *
 * As 23 colunas condicionais são nulas por desenho (NUL-04): cada
 * `condition_type` usa um subconjunto de `catalog_item_attribute_id`,
 * `compare_option_id`, `compare_number_min/max`, `compare_boolean` e
 * `measure_field`; cada `effect_type` usa um subconjunto dos alvos
 * (`target_stage_id`/`stage_key`, `target_material_link_id`) e dos valores
 * (`value_material_id`, `value_resource_id`, `consumption_source`,
 * `value_quantity`, `value_unit`, `factor_material_unit`, `factor_base_unit`,
 * `value_minutes`, `quantity`, `is_primary`, `effect_payload`).
 *
 * O vocabulário de `condition_type`/`effect_type` e todas as validações de
 * pertencimento (alvo da mesma versão, alvo duplo proibido, precedência única)
 * pertencem à fase funcional de escrita (F4): este model só declara o schema e
 * os relacionamentos, sem inventar listas fechadas nem `defaults`.
 */
class ItemCostEffectRule extends Model
{
    use TracksUserAudit;

    protected $fillable = [
        'company_id',
        'catalog_item_id',
        'technical_sheet_version_id',
        'code',
        'name',
        'is_active',
        'precedence',
        'condition_type',
        'catalog_item_attribute_id',
        'compare_option_id',
        'compare_number_min',
        'compare_number_max',
        'compare_boolean',
        'measure_field',
        'effect_type',
        'target_stage_id',
        'target_material_link_id',
        'stage_key',
        'value_material_id',
        'value_resource_id',
        'consumption_source',
        'value_quantity',
        'value_unit',
        'factor_material_unit',
        'factor_base_unit',
        'value_minutes',
        'quantity',
        'is_primary',
        'effect_payload',
        'notes',
        'created_by',
        'updated_by',
    ];

    /**
     * Espelho do `default` do schema (`is_active = 1`): mantém a instância em
     * memória coerente com o banco antes do `fresh()`.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_active' => true,
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'precedence' => 'integer',
            'compare_number_min' => 'decimal:4',
            'compare_number_max' => 'decimal:4',
            'compare_boolean' => 'boolean',
            'value_quantity' => 'decimal:4',
            'factor_material_unit' => 'decimal:6',
            'factor_base_unit' => 'decimal:6',
            'value_minutes' => 'decimal:4',
            'quantity' => 'decimal:4',
            'is_primary' => 'boolean',
            'effect_payload' => 'array',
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

    public function catalogItem(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class, 'catalog_item_id');
    }

    public function technicalSheetVersion(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetVersion::class, 'technical_sheet_version_id');
    }

    public function attribute(): BelongsTo
    {
        return $this->belongsTo(CatalogItemAttribute::class, 'catalog_item_attribute_id');
    }

    public function compareOption(): BelongsTo
    {
        return $this->belongsTo(CatalogAttributeOption::class, 'compare_option_id');
    }

    public function targetStage(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetStage::class, 'target_stage_id');
    }

    public function targetMaterialLink(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetStageMaterial::class, 'target_material_link_id');
    }

    public function valueMaterial(): BelongsTo
    {
        return $this->belongsTo(Material::class, 'value_material_id');
    }

    public function valueResource(): BelongsTo
    {
        return $this->belongsTo(ProductiveResource::class, 'value_resource_id');
    }

    /**
     * Conjunto de opções da condição `attribute_option_in` (F4).
     *
     * Carregado com `with('options')` na avaliação para que a decisão de
     * aplicabilidade não faça uma consulta por regra (§6.4).
     */
    public function options(): HasMany
    {
        return $this->hasMany(ItemCostEffectRuleOption::class, 'item_cost_effect_rule_id');
    }
}
