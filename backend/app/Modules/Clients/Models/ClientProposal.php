<?php

namespace App\Modules\Clients\Models;

use App\Support\Models\BelongsToCompany;
use App\Support\Models\TracksUserAudit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class ClientProposal extends Model
{
    use SoftDeletes;
    use BelongsToCompany;
    use TracksUserAudit;

    protected $fillable = [
        'company_id',
        'client_id',
        'parent_id',
        'is_additive',
        'type',
        'title',
        'start_date',
        'end_date',
        'validity_date',
        'closed_at',
        'total_value',
        'observations',
        'status',
        'created_by',
        'updated_by',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'validity_date' => 'date',
        'closed_at' => 'date',
        'total_value' => 'decimal:2',
        'type' => 'integer',
        'is_additive' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    // type constants
    public const TYPE_PROPOSAL = 1;
    public const TYPE_CONTRACT = 2;

    // Status constants — Proposal
    public const STATUS_RASCUNHO = 'rascunho';
    public const STATUS_ENVIADA = 'enviada';
    public const STATUS_EM_ANALISE = 'em_analise';
    public const STATUS_APROVADA = 'aprovada';
    public const STATUS_FECHADA = 'fechada';
    public const STATUS_RECUSADA = 'recusada';
    public const STATUS_SEM_INTERESSE = 'sem_interesse';

    // Status constants — Contract
    public const STATUS_ATIVA = 'ativa';
    public const STATUS_EM_RENOVACAO = 'em_renovacao';
    public const STATUS_ENCERRADO = 'encerrado';
    public const STATUS_CANCELADO = 'cancelado';

    public const PROPOSAL_STATUSES = [
        self::STATUS_RASCUNHO,
        self::STATUS_ENVIADA,
        self::STATUS_EM_ANALISE,
        self::STATUS_APROVADA,
        self::STATUS_FECHADA,
        self::STATUS_RECUSADA,
        self::STATUS_SEM_INTERESSE,
    ];

    public const CONTRACT_STATUSES = [
        self::STATUS_RASCUNHO,
        self::STATUS_ATIVA,
        self::STATUS_EM_RENOVACAO,
        self::STATUS_ENCERRADO,
        self::STATUS_CANCELADO,
    ];

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(ClientProposalItem::class, 'proposal_id');
    }

    // ─── Versionamento ──────────────────────────────────────────
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    public function latestVersion(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')
                    ->orderBy('created_at', 'desc')
                    ->limit(1);
    }

    // ─── Helpers ────────────────────────────────────────────────

    // Helper: é proposta?
    public function isProposal(): bool
    {
        return $this->type === self::TYPE_PROPOSAL;
    }

    // Helper: é contrato?
    public function isContract(): bool
    {
        return $this->type === self::TYPE_CONTRACT;
    }

    // Helper: é rascunho?
    public function isDraft(): bool
    {
        return $this->status === self::STATUS_RASCUNHO;
    }

    // Helper: pode editar?
    public function canEdit(): bool
    {
        if ($this->isProposal()) {
            return in_array($this->status, [self::STATUS_RASCUNHO, self::STATUS_EM_ANALISE], true);
        }
        return $this->status === self::STATUS_RASCUNHO;
    }

    // Helper: pode excluir?
    public function canDelete(): bool
    {
        return $this->canEdit();
    }

    // Helper: pode ter versão?
    public function canHaveVersion(): bool
    {
        if ($this->isProposal()) {
            return !in_array($this->status, [self::STATUS_RASCUNHO]);
        }
        return !in_array($this->status, [self::STATUS_RASCUNHO]);
    }

    // Helper: label do tipo
    public function getTypeLabelAttribute(): string
    {
        return $this->type === self::TYPE_CONTRACT ? 'Contrato' : 'Proposta';
    }

    // Helper: label do status (PT-BR)
    public function getStatusLabelAttribute(): string
    {
        $labels = [
            self::STATUS_RASCUNHO       => 'Rascunho',
            self::STATUS_ENVIADA        => 'Enviada',
            self::STATUS_EM_ANALISE     => 'Em Negociação',
            self::STATUS_APROVADA       => 'Aprovada',
            self::STATUS_FECHADA        => 'Fechada',
            self::STATUS_RECUSADA       => 'Recusada',
            self::STATUS_SEM_INTERESSE  => 'Sem Interesse',
            self::STATUS_ATIVA          => 'Ativo',
            self::STATUS_EM_RENOVACAO   => 'Em Renovação',
            self::STATUS_ENCERRADO      => 'Encerrado',
            self::STATUS_CANCELADO      => 'Cancelado',
        ];
        return $labels[$this->status] ?? $this->status;
    }

    // Helper: badge CSS class
    public function getStatusBadgeAttribute(): string
    {
        $classes = [
            self::STATUS_RASCUNHO       => 'badge-inactive',
            self::STATUS_ENVIADA        => 'badge-info',
            self::STATUS_EM_ANALISE     => 'badge-info',
            self::STATUS_APROVADA       => 'badge-active',
            self::STATUS_FECHADA        => 'badge-active',
            self::STATUS_RECUSADA       => 'badge-danger',
            self::STATUS_SEM_INTERESSE  => 'badge-danger',
            self::STATUS_ATIVA          => 'badge-active',
            self::STATUS_EM_RENOVACAO   => 'badge-info',
            self::STATUS_ENCERRADO      => 'badge-suspended',
            self::STATUS_CANCELADO      => 'badge-danger',
        ];
        return $classes[$this->status] ?? 'badge-inactive';
    }
}
