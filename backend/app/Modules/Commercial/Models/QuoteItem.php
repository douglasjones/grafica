<?php

namespace App\Modules\Commercial\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * GRAF-COM-B2-ORC-01 — **linha do orçamento** (`quote_items`, ARQ-02 §9.9).
 *
 * A linha é um **ponteiro**, não um valor: ela liga o cabeçalho ao item de
 * catálogo, à configuração que descreve a personalização e aos dois snapshots
 * que congelaram o dinheiro. Não há coluna de quantidade, custo nem preço —
 * `quantity` mora em `quote_item_cost_snapshots` (`decimal(12,4)`) e o preço em
 * `quote_item_price_snapshots` (`decimal(12,2)`). Duplicar qualquer um deles
 * criaria a segunda verdade que a R7 do B1 eliminou (`FINAL-01`/`D-F6-02`).
 *
 * - **as quatro FKs de origem são `restrict` no banco**: a linha não pode
 *   perder a prova do que foi congelado, nem apontar configuração/snapshot de
 *   outra empresa (o serviço confere o `company_id` de cada um na escrita);
 * - `quote_id` é `cascade` no banco: sem cabeçalho a linha não existe;
 * - o vínculo com o preço é **só** `quote_item_price_snapshot_id`; o snapshot
 *   de preço não conhece `quote_item_id` e continua append-only, compartilhável
 *   por qualquer linha que congele o mesmo resultado;
 * - **não** usa `TracksUserAudit` pelo mesmo motivo de {@see Quote}: as colunas
 *   de autoria são NOT NULL e o trait grava `auth()->id()`, que pode ser nulo
 *   fora de requisição HTTP. Quem escreve é o serviço, que conhece o ator.
 *
 * O escopo `forCompany()` é obrigatório nas consultas: `company_id` é a
 * fronteira multiempresa e nenhuma leitura pode dispensá-lo.
 */
class QuoteItem extends Model
{
    protected $fillable = [
        'company_id',
        'quote_id',
        'catalog_item_id',
        'quote_item_configuration_id',
        'quote_item_cost_snapshot_id',
        'quote_item_price_snapshot_id',
        'created_by',
        'updated_by',
    ];

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('company_id', $companyId);
    }

    public function quote(): BelongsTo
    {
        return $this->belongsTo(Quote::class);
    }

    public function catalogItem(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class);
    }

    public function configuration(): BelongsTo
    {
        return $this->belongsTo(QuoteItemConfiguration::class, 'quote_item_configuration_id');
    }

    /** Custo congelado — a quantidade da linha é a deste snapshot. */
    public function costSnapshot(): BelongsTo
    {
        return $this->belongsTo(QuoteItemCostSnapshot::class, 'quote_item_cost_snapshot_id');
    }

    /** Preço congelado — a única origem de dinheiro da linha. */
    public function priceSnapshot(): BelongsTo
    {
        return $this->belongsTo(QuoteItemPriceSnapshot::class, 'quote_item_price_snapshot_id');
    }
}
