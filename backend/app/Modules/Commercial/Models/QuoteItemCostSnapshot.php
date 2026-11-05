<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * SPEC GRAF-COM-B1-F2-09 — snapshot do custo
 * (`quote_item_cost_snapshots`, ARQ-02 §6.2/§9.5).
 *
 * Registro **append-only**: congela composição, insumos (com custo) e o
 * envelope do motor. Depois de gravado é a verdade do orçamento; a correção é
 * um novo snapshot com `supersedes_id`, nunca um `UPDATE`.
 *
 * - sem `updated_at` (F2-D07): `UPDATED_AT = null` mantém o `created_at`
 *   automático do framework e remove a coluna inexistente do `INSERT`;
 * - `result`, `cost_hash` e `calculated_at` são **nulos em conjunto** quando o
 *   motor devolve bloqueio (NUL-10) — a invariante é de F5;
 * - `created_by` é preenchido pelo escritor (F5): o snapshot não tem
 *   `updated_by`, logo **não** usa `TracksUserAudit`, cujo `creating` gravaria
 *   uma coluna inexistente;
 * - os 5 JSON de conteúdo são NOT NULL (NUL-09) e o escritor envia `[]` quando
 *   vazio.
 *
 * Nenhum método de escrita é exposto aqui: `update`/`delete` continuam
 * disponíveis no Eloquent puro, mas o fluxo append-only é responsabilidade do
 * serviço que grava (F5).
 */
class QuoteItemCostSnapshot extends Model
{
    /**
     * Snapshot é histórico: não existe `updated_at` (F2-D07).
     *
     * @var string|null
     */
    public const UPDATED_AT = null;

    protected $fillable = [
        'company_id',
        'quote_item_configuration_id',
        'catalog_item_id',
        'technical_sheet_id',
        'technical_sheet_version_id',
        'quantity',
        'composition_hash',
        'cost_hash',
        'applied_rules',
        'substitutions',
        'measures',
        'insumos',
        'blockers',
        'result',
        'calculated_at',
        'created_by',
        'supersedes_id',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:4',
            'applied_rules' => 'array',
            'substitutions' => 'array',
            'measures' => 'array',
            'insumos' => 'array',
            'blockers' => 'array',
            'result' => 'array',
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

    public function configuration(): BelongsTo
    {
        return $this->belongsTo(QuoteItemConfiguration::class, 'quote_item_configuration_id');
    }

    public function catalogItem(): BelongsTo
    {
        return $this->belongsTo(CatalogItem::class, 'catalog_item_id');
    }

    public function technicalSheet(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheet::class, 'technical_sheet_id');
    }

    public function technicalSheetVersion(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetVersion::class, 'technical_sheet_version_id');
    }

    public function supersedes(): BelongsTo
    {
        return $this->belongsTo(self::class, 'supersedes_id');
    }

    /**
     * O snapshot foi gravado com o motor pronto (envelope de resultado
     * presente)? Bloqueado ⇒ os três campos nulos são coerentes (NUL-10).
     */
    public function hasResult(): bool
    {
        return $this->result !== null;
    }
}
