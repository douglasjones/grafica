<?php

namespace App\Modules\ProductionModels\Models;

use App\Modules\TechnicalSheets\Models\TechnicalSheet;
use App\Modules\TechnicalSheets\Models\TechnicalSheetVersion;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * SPEC GRAF-FT-MODELO-F1 §3 — revisão do modelo produtivo.
 *
 * A revisão carrega o conteúdo (etapas, recursos, materiais e variáveis) e o
 * estado editorial. Em F1 só existe `draft`: `published`/`archived` chegam na
 * F2, e por isso `published_*`/`submitted_*` nascem nulos.
 *
 * `draft_guard`/`published_guard` são `1` quando a linha ocupa a vaga (índice
 * único com o modelo) e `null` quando não ocupa — é o que impede duas revisões
 * de trabalho no mesmo modelo mesmo por escrita concorrente (`R1-03`).
 *
 * Procedência (`source_*`) é gravada **apenas** pela promoção e nunca muda em
 * `PUT`: é o rastro que responde "de qual versão ativa isto nasceu" (§5.4).
 */
class ProductionModelRevision extends Model
{
    use TracksUserAudit;

    public const STATUS_DRAFT = 'draft';

    /**
     * SPEC GRAF-FT-MODELO-F2 §2.1 — revisão enviada para análise.
     *
     * Estado **não editável**: com a revisão em análise o conteúdo está
     * congelado, e o `PUT` da F1 já a recusa por `isDraft()`. A vaga única de
     * análise não é do índice de guarda (esse protege a publicada):
     * `ProductionModelPublicationService` a garante com trava de linha e `409`.
     */
    public const STATUS_IN_REVIEW = 'in_review';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_ARCHIVED = 'archived';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_IN_REVIEW,
        self::STATUS_PUBLISHED,
        self::STATUS_ARCHIVED,
    ];

    /**
     * @var array<string, string>
     */
    public const STATUS_LABELS = [
        self::STATUS_DRAFT => 'Rascunho',
        self::STATUS_IN_REVIEW => 'Em análise',
        self::STATUS_PUBLISHED => 'Publicada',
        self::STATUS_ARCHIVED => 'Arquivada',
    ];

    protected $fillable = [
        'company_id',
        'production_model_id',
        'revision_number',
        'status',
        'draft_guard',
        'published_guard',
        'submitted_by',
        'submitted_at',
        'published_by',
        'published_at',
        'base_quantity',
        'base_unit',
        'notes',
        'source_technical_sheet_id',
        'source_technical_sheet_version_id',
        'content_hash',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'production_model_id' => 'integer',
            'revision_number' => 'integer',
            'draft_guard' => 'integer',
            'published_guard' => 'integer',
            'submitted_at' => 'datetime',
            'published_at' => 'datetime',
            'base_quantity' => 'decimal:4',
            'source_technical_sheet_id' => 'integer',
            'source_technical_sheet_version_id' => 'integer',
        ];
    }

    public static function statusLabel(?string $status): string
    {
        return self::STATUS_LABELS[$status ?? self::STATUS_DRAFT]
            ?? self::STATUS_LABELS[self::STATUS_DRAFT];
    }

    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('production_model_revisions.company_id', $companyId);
    }

    public function isDraft(): bool
    {
        return $this->status === self::STATUS_DRAFT;
    }

    public function isInReview(): bool
    {
        return $this->status === self::STATUS_IN_REVIEW;
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    public function model(): BelongsTo
    {
        return $this->belongsTo(ProductionModel::class, 'production_model_id');
    }

    public function stages(): HasMany
    {
        return $this->hasMany(ProductionModelStage::class)->orderBy('sequence');
    }

    public function variables(): HasMany
    {
        return $this->hasMany(ProductionModelVariable::class)
            ->orderBy('position')
            ->orderBy('id');
    }

    /**
     * Origem da promoção. Sem FK de propósito (`R1-04`): a linha sobrevive ao
     * arquivamento da ficha, e a ausência do registro é apresentada como
     * `source_missing` em vez de derrubar a leitura.
     */
    public function sourceSheet(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheet::class, 'source_technical_sheet_id');
    }

    public function sourceVersion(): BelongsTo
    {
        return $this->belongsTo(TechnicalSheetVersion::class, 'source_technical_sheet_version_id');
    }
}
