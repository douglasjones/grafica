<?php

namespace App\Modules\Commercial\Models;

use App\Modules\Auth\Models\Company;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * GRAF-COM-B2-ORC-01 — **cabeçalho do orçamento** (`quotes`, ARQ-02 §9.8).
 *
 * O cabeçalho é o agregado comercial: identifica o cliente, fixa o estado, a
 * moeda e o **total persistido**. Ele não calcula nada — os valores das linhas
 * nascem congelados em `quote_item_cost_snapshots`/`quote_item_price_snapshots`
 * e `subtotal`/`total` são a **soma exata** deles, gravada pelo
 * {@see \App\Modules\Commercial\Services\QuoteService} na mesma transação da
 * linha. Nenhum total é derivado na leitura.
 *
 * - `status` só tem `draft` e `discarded` nesta fase: outros estados são
 *   contrato novo, não coluna livre (`STATUSES` é a lista fechada). O descarte é
 *   **lógico** (`status = discarded`), nunca exclusão física: o orçamento é
 *   registro comercial e continua legível por identificação interna depois de
 *   descartado (`GRAF-COM-B2-ORC-FINAL-01`, `D-AUD-06`) — a coluna já existia,
 *   logo a transição não exigiu migration;
 * - `currency` é `BRL` e não tem conversão (`CURRENCIES` é a lista fechada);
 * - `subtotal` e `total` são `decimal(14,2)`, **iguais** enquanto não existir
 *   desconto/frete — a coluna separada é o lugar reservado para eles, e
 *   duplicar o valor agora evita migração de semântica depois;
 * - **não** usa `TracksUserAudit`: as colunas `created_by`/`updated_by` são
 *   NOT NULL e o trait grava `auth()->id()`, que é nulo quando o serviço é
 *   chamado fora de requisição HTTP (`CLI`, job, teste de serviço) — nesse caso
 *   o `INSERT` falharia. A autoria é escrita **explicitamente** pelo serviço,
 *   que é quem conhece o ator;
 * - `customer_id` é opcional e `nullOnDelete` no banco: o orçamento sobrevive
 *   ao encerramento do cadastro do cliente (histórico comercial não é apagado
 *   por ato de cadastro).
 *
 * O escopo `forCompany()` é obrigatório nas consultas: `company_id` é a
 * fronteira multiempresa e nenhuma leitura pode dispensá-lo.
 */
class Quote extends Model
{
    public const STATUS_DRAFT = 'draft';

    /**
     * Rascunho encerrado pelo próprio operador (`GRAF-COM-B2-ORC-FINAL-01`).
     *
     * Não é envio nem aprovação: é o encerramento do ensaio. O agregado continua
     * legível (`GET /quotes/{id}`), sai da listagem padrão e **não aceita mais**
     * mutação — incluir/remover item e descartar de novo respondem `409`.
     */
    public const STATUS_DISCARDED = 'discarded';

    /**
     * Estados comerciais existentes nesta fase — **dois**.
     *
     * @var array<int, string>
     */
    public const STATUSES = [
        self::STATUS_DRAFT,
        self::STATUS_DISCARDED,
    ];

    public const CURRENCY_BRL = 'BRL';

    /**
     * Moedas aceitas — **uma**, sem conversão.
     *
     * @var array<int, string>
     */
    public const CURRENCIES = [
        self::CURRENCY_BRL,
    ];

    protected $fillable = [
        'company_id',
        'customer_id',
        'status',
        'currency',
        'subtotal',
        'total',
        'created_by',
        'updated_by',
    ];

    /**
     * Defaults do agregado, iguais aos `default` das colunas.
     *
     * `subtotal`/`total` nascem `'0.00'` (string, porque o cast é `decimal:2`) e
     * o primeiro item os substitui na mesma transação.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => self::STATUS_DRAFT,
        'currency' => self::CURRENCY_BRL,
        'subtotal' => '0.00',
        'total' => '0.00',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'total' => 'decimal:2',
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

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /**
     * Linhas do orçamento na ordem de criação.
     *
     * A ordem é `id` ascendente porque é a ordem em que o gestor adicionou os
     * itens — e é o que a leitura devolve, sem reordenar por valor.
     */
    public function items(): HasMany
    {
        return $this->hasMany(QuoteItem::class)->orderBy('id');
    }

    /** O orçamento aceita mutação comercial? */
    public function isDraft(): bool
    {
        return $this->status === self::STATUS_DRAFT;
    }

    /**
     * O rascunho foi encerrado?
     *
     * Estado **terminal** nesta fase: não há reabertura (`P-AUD-03`). Quem
     * decide se ainda cabe mutação continua sendo {@see Quote::isDraft()} — o
     * descarte nunca é tratado como “rascunho com etiqueta”.
     */
    public function isDiscarded(): bool
    {
        return $this->status === self::STATUS_DISCARDED;
    }
}
