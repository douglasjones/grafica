<?php

namespace App\Modules\ProductionModels\Models;

use App\Modules\Auth\Models\Company;
use App\Modules\ProductiveProcesses\Models\ProductiveProcess;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * SPEC GRAF-FT-MODELO-F1 §3 — modelo produtivo (composição reutilizável).
 *
 * O modelo responde "como este processo produtivo produz", sem item, sem
 * material de cliente e sem preço (`C-01`). A ficha continua sendo a variante
 * de um item; o modelo é a origem reutilizável, e a promoção (§5.4) copia o
 * conteúdo de uma versão ativa para a primeira revisão em rascunho.
 *
 * `status` é **derivado** (§1.9), como o da ficha: `published` exige revisão
 * publicada (`published_revision_id`), `archived` exige `archived_at` — o
 * serviço mantém a coerência, e nada aqui é calculado em leitura para não
 * criar um segundo lugar de decisão.
 */
class ProductionModel extends Model
{
    use TracksUserAudit;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_SUSPENDED = 'suspended';

    public const STATUS_ARCHIVED = 'archived';

    /**
     * @var array<int, string>
     */
    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_PUBLISHED,
        self::STATUS_SUSPENDED,
        self::STATUS_ARCHIVED,
    ];

    /**
     * @var array<string, string>
     */
    public const STATUS_LABELS = [
        self::STATUS_DRAFT => 'Rascunho',
        self::STATUS_PUBLISHED => 'Publicado',
        self::STATUS_SUSPENDED => 'Suspenso',
        self::STATUS_ARCHIVED => 'Arquivado',
    ];

    protected $fillable = [
        'company_id',
        'code',
        'name',
        'productive_process_id',
        'application_scope',
        'status',
        'published_revision_id',
        'suspended_at',
        'suspended_by',
        'archived_at',
        'archived_by',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'productive_process_id' => 'integer',
            'published_revision_id' => 'integer',
            'suspended_at' => 'datetime',
            'archived_at' => 'datetime',
        ];
    }

    public static function statusLabel(?string $status): string
    {
        return self::STATUS_LABELS[$status ?? self::STATUS_DRAFT]
            ?? self::STATUS_LABELS[self::STATUS_DRAFT];
    }

    /**
     * Escopo de empresa — o mesmo nome usado no restante do produto. O filtro
     * não é opcional: toda leitura de modelo passa por aqui, que é o que
     * garante `S-F1-04`/`T-F1-12`.
     */
    public function scopeForCompany(Builder $query, int $companyId): Builder
    {
        return $query->where('production_models.company_id', $companyId);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    public function process(): BelongsTo
    {
        return $this->belongsTo(ProductiveProcess::class, 'productive_process_id');
    }

    public function revisions(): HasMany
    {
        return $this->hasMany(ProductionModelRevision::class)->orderBy('revision_number');
    }

    /**
     * Revisão de trabalho: a única em `draft` (índice único `draft_guard`).
     */
    public function workingRevision(): HasOne
    {
        return $this->hasOne(ProductionModelRevision::class)
            ->where('status', ProductionModelRevision::STATUS_DRAFT);
    }

    public function publishedRevision(): BelongsTo
    {
        return $this->belongsTo(ProductionModelRevision::class, 'published_revision_id');
    }

    public function isPublished(): bool
    {
        return $this->published_revision_id !== null
            || $this->status === self::STATUS_PUBLISHED;
    }

    /**
     * SPEC GRAF-FT-MODELO-F2 §2.6 — suspenso é estado **de situação**, não
     * "tem revisão publicada": um modelo suspenso continua com
     * `published_revision_id` preenchido (é o que está em vigor, apenas
     * interrompido). Por isso a comparação direta de `status`, e não
     * `! isPublished()`.
     */
    public function isSuspended(): bool
    {
        return $this->status === self::STATUS_SUSPENDED;
    }

    /**
     * Arquivado é terminal: nenhuma revisão avança, nenhum campo muda e o
     * modelo não é excluído (`F2` só arquiva; exclusão é da F1 e é recusada).
     */
    public function isArchived(): bool
    {
        return $this->status === self::STATUS_ARCHIVED;
    }

    public function isDraft(): bool
    {
        return $this->status === self::STATUS_DRAFT;
    }
}
