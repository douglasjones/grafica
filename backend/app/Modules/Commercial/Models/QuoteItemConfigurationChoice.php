<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-COM-B1-F2-09 — escolha de uma característica técnica
 * (`quote_item_configuration_choices`, ARQ-02 §9.3).
 *
 * Uma linha por atributo da configuração. O valor ocupa **uma** das quatro
 * colunas: `catalog_attribute_option_id` (opção pré-definida), `value_text`,
 * `value_number` ou `value_boolean`. A invariante "exatamente uma coluna por
 * `value_type`" é validada pelo serviço (F4) — o schema não tem `CHECK`
 * (NUL-06), e nenhuma das quatro é obrigatória.
 *
 * A tabela não tem colunas de autoria: `created_at`/`updated_at` são a única
 * auditoria da escolha.
 */
class QuoteItemConfigurationChoice extends Model
{
    protected $fillable = [
        'company_id',
        'quote_item_configuration_id',
        'catalog_item_attribute_id',
        'catalog_attribute_option_id',
        'value_text',
        'value_number',
        'value_boolean',
    ];

    protected function casts(): array
    {
        return [
            'value_number' => 'decimal:4',
            'value_boolean' => 'boolean',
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

    public function configuration(): BelongsTo
    {
        return $this->belongsTo(QuoteItemConfiguration::class, 'quote_item_configuration_id');
    }

    public function attribute(): BelongsTo
    {
        return $this->belongsTo(CatalogItemAttribute::class, 'catalog_item_attribute_id');
    }

    public function option(): BelongsTo
    {
        return $this->belongsTo(CatalogAttributeOption::class, 'catalog_attribute_option_id');
    }

    /**
     * Opção pré-definida escolhida (a coluna de valor textual/numérica/booleana
     * é irmã, nunca simultânea — NUL-06).
     */
    public function usesOption(): bool
    {
        return $this->catalog_attribute_option_id !== null;
    }
}
