<?php

namespace App\Modules\Commercial\Services;

use App\Modules\Commercial\Models\Customer;
use App\Modules\Commercial\Models\Quote;
use App\Modules\Commercial\Models\QuoteItem;
use App\Modules\Commercial\Support\Cost\QuoteItemMeasureResolver;
use App\Modules\Commercial\Support\Quote\QuoteCodes;
use App\Modules\Commercial\Support\Quote\QuoteException;
use App\Modules\Commercial\Support\Quote\QuoteItemSourceGate;
use App\Modules\TechnicalSheets\Support\BcMath;
use App\Services\Audit\AuditLogService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * GRAF-COM-B2-ORC-01 — serviço do **orçamento** em rascunho (L2 comercial).
 *
 * O serviço **não calcula** custo nem preço: ele orquestra, na ordem certa, os
 * dois serviços que já são donos desse cálculo:
 *
 * 1. `ItemConfigurationService::find` — configuração da empresa (404
 *    `configuration.not_found` quando ausente **ou** de outro tenant);
 * 2. item de catálogo conferido contra o **pinado na configuração** — a linha do
 *    orçamento não pode declarar um item diferente do que a configuração
 *    descreve;
 * 3. `QuoteItemCostSnapshotService::snapshot` — congela composição, insumos e
 *    envelope do motor, com a **quantidade** no contrato decimal do custo
 *    (`decimal(12,4)`);
 * 4. `QuoteItemPriceSnapshotService::freeze` — congela o preço **do custo
 *    recém-gravado**, com a versão de política escolhida pelo corpo do pedido.
 *    A versão é **obrigatória de fato**: `PricingService::quoteForCompany`
 *    recusa `null` com `422 pricing.policy_missing` (§4.12.1 — não existe
 *    seleção automática de política padrão), e o orçamento apenas propaga essa
 *    resposta em vez de escolher uma política pelo cliente;
 * 5. grava a linha apontando os dois snapshots;
 * 6. recalcula `subtotal`/`total` como **soma exata** dos `total_price`
 *    persistidos;
 * 7. audita a criação da linha.
 *
 * ## Atomicidade
 *
 * Tudo acontece em **uma** transação, e o cabeçalho é travado com
 * `FOR UPDATE` antes de qualquer leitura de estado: se o motor de custo
 * bloquear (422), se a precificação recusar (`pricing.policy_missing`) ou se o
 * preço violar invariante, a exceção propaga **sem tradução** e a transação
 * desfaz linha, snapshots e auditorias. Não existe orçamento com linha
 * meio-gravada, nem snapshot órfão de uma tentativa recusada.
 *
 * ## Escopo depois do `GRAF-COM-B2-ORC-FINAL-01`
 *
 * O serviço cobre o **ciclo do rascunho**: abrir (`create`), listar
 * (`paginate`), ler (`find`), incluir item (`addItem`), remover item
 * (`removeItem`) e encerrar (`discard`). Duas fronteiras continuam fora:
 *
 * - **preço/custo da prévia** são do `QuoteItemPreviewService`, que não escreve
 *   nada — o rascunho nunca “simula” gravando (`D-AUD-07`/`D-AUD-08`);
 * - **documento comercial** (número, validade, desconto, envio, aprovação) não
 *   existe: `P-AUD-05`/`P-AUD-06` seguem em aberto e nada é presumido aqui.
 *
 * ## Por que não há aritmética de dinheiro aqui
 *
 * O total é `BcMath::add` sobre strings `decimal:2` já arredondadas pelo motor
 * de preço: somar parcelas de 2 casas com escala 2 é **exato** e não introduz
 * arredondamento novo (o C7 do 04.C1 continua valendo). Nenhum markup,
 * nenhuma margem e nenhum percentual são aplicados nesta camada. Remover a
 * última linha devolve `0.00` porque a soma de zero parcelas é zero — não porque
 * exista um caso especial.
 */
class QuoteService
{
    public const AUDIT_CREATED = 'quote.created';

    public const AUDIT_ITEM_CREATED = 'quote_item.created';

    public const AUDIT_ITEM_REMOVED = 'quote_item.removed';

    public const AUDIT_DISCARDED = 'quote.discarded';

    /** Teto de página da listagem — `per_page` nunca é ilimitado. */
    public const MAX_PER_PAGE = 100;

    /** Página padrão da listagem, igual à das outras listagens do produto. */
    public const DEFAULT_PER_PAGE = 15;

    public function __construct(
        private readonly QuoteItemSourceGate $itemSource,
        private readonly QuoteItemCostSnapshotService $costSnapshots,
        private readonly QuoteItemPriceSnapshotService $priceSnapshots,
        private readonly AuditLogService $auditLogService,
    ) {
    }

    /**
     * Cria o orçamento em `draft`, com total zero e sem itens.
     *
     * O cliente é **opcional** na criação (a composição pode começar antes do
     * cadastro), mas quando informado precisa existir na empresa: cliente de
     * outro tenant é `422 quote.customer_not_found`, nunca vínculo silencioso.
     *
     * @param  array<string, mixed>  $data  `customer_id` opcional
     */
    public function create(int $companyId, array $data, ?int $userId, Request $request): Quote
    {
        return DB::transaction(function () use ($companyId, $data, $userId, $request): Quote {
            $customerId = $this->resolveCustomerId($companyId, $data['customer_id'] ?? null);

            $quote = Quote::create([
                'company_id' => $companyId,
                'customer_id' => $customerId,
                'status' => Quote::STATUS_DRAFT,
                'currency' => Quote::CURRENCY_BRL,
                'subtotal' => '0.00',
                'total' => '0.00',
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_CREATED,
                $request,
                'quote',
                (int) $quote->id,
                null,
                $this->auditPayload($quote)
            );

            return $quote;
        });
    }

    /**
     * Orçamento da empresa com as linhas e os valores congelados carregados.
     *
     * Orçamento de outra empresa é **indistinguível** de inexistente: as duas
     * respondem `404 quote.not_found`, sem citar dado do outro tenant.
     *
     * @throws QuoteException
     */
    public function find(int $companyId, int $quoteId): Quote
    {
        $quote = Quote::query()
            ->forCompany($companyId)
            ->with(['items.costSnapshot', 'items.priceSnapshot'])
            ->find($quoteId);

        if ($quote === null) {
            throw QuoteException::forCode(QuoteCodes::NOT_FOUND, 'id');
        }

        return $quote;
    }

    /**
     * Listagem paginada dos orçamentos da empresa (`GET /quotes`).
     *
     * Filtros aceitos: `status`, `customer_id`, `page` e `per_page`. **Sem**
     * filtro por empresa: o escopo vem do `CompanyContext` e `company_id` não é
     * aceito na query (§8.4/§8.6).
     *
     * ## Descarte fora da lista padrão
     *
     * Sem `status` informado a listagem **exclui** `discarded`: o rascunho
     * encerrado sai do caminho do operador, mas continua alcançável por
     * identificação interna (`find`) e por `?status=discarded` — o registro não
     * desaparece, só deixa de competir com o trabalho em aberto (`D-AUD-06`).
     *
     * Ordem determinística (`created_at` desc, `id` desc): o desempate por `id`
     * é o que sustenta paginação estável quando dois rascunhos nascem no mesmo
     * segundo.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginate(int $companyId, array $filters = []): LengthAwarePaginator
    {
        $query = Quote::query()
            ->forCompany($companyId)
            ->with('customer')
            ->withCount('items');

        if (! empty($filters['status'])) {
            $query->where('status', (string) $filters['status']);
        } else {
            $query->where('status', '!=', Quote::STATUS_DISCARDED);
        }

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', (int) $filters['customer_id']);
        }

        $perPage = (int) ($filters['per_page'] ?? self::DEFAULT_PER_PAGE);

        return $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(max(1, min($perPage, self::MAX_PER_PAGE)))
            ->withQueryString();
    }

    /**
     * Inclui um item no orçamento em rascunho, congelando custo e preço.
     *
     * A ordem dos portões é a da §5 do contrato e **não** é arbitrária: travar o
     * cabeçalho antes de tudo impede que dois pedidos concorrentes somem o
     * total sobre a mesma base; a configuração vem antes do item de catálogo
     * porque é ela que diz **qual** item a linha deveria ter; e o custo vem
     * antes do preço porque a precificação só aceita custo persistido.
     *
     * @param  array<string, mixed>  $data  `quote_item_configuration_id`,
     *                                      `catalog_item_id`, `quantity`,
     *                                      `pricing_policy_version_id` (opcional)
     *                                      e `width_m`/`height_m` (opcionais,
     *                                      Task 5 / Pacote 1A — medem a
     *                                      **linha** e vencem a configuração)
     * @return array{quote: Quote, item: QuoteItem}
     *
     * @throws QuoteException orçamento inexistente/estrangeiro (404) ou fora de
     *                        rascunho (409); item de catálogo divergente (422)
     * @throws \App\Modules\Commercial\Support\ItemConfigurationException
     *         configuração inexistente/estrangeira (404)
     * @throws \App\Modules\Commercial\Support\Cost\CostSnapshotRefused
     *         versão não ativa (409) ou composição bloqueada (422) — do motor
     * @throws \App\Modules\Commercial\Support\Pricing\PricingException
     *         política ausente/incompleta (422) — da precificação
     */
    public function addItem(
        int $companyId,
        int $quoteId,
        array $data,
        ?int $userId,
        Request $request
    ): array {
        return DB::transaction(function () use ($companyId, $quoteId, $data, $userId, $request): array {
            $quote = $this->lockQuote($companyId, $quoteId);

            if (! $quote->isDraft()) {
                throw QuoteException::forCode(QuoteCodes::NOT_DRAFT, 'status');
            }

            // Portão único do insumo (`QuoteItemSourceGate`): configuração da
            // empresa (404), arquivada (422 `quote.configuration_archived`),
            // item de catálogo existente e **o** pinado na configuração (422).
            // A prévia usa o mesmo portão, para não aceitar o que a escrita
            // recusa (ou o contrário).
            $configuration = $this->itemSource->resolve(
                $companyId,
                (int) $data['quote_item_configuration_id'],
                (int) $data['catalog_item_id']
            );

            $cost = $this->costSnapshots->snapshot(
                $companyId,
                (int) $configuration->id,
                $data['quantity'],
                $userId,
                $request,
                null,
                QuoteItemMeasureResolver::lineMeasure($data, 'width_m'),
                QuoteItemMeasureResolver::lineMeasure($data, 'height_m')
            );

            $price = $this->priceSnapshots->freeze(
                $companyId,
                (int) $cost->id,
                $this->policyVersionId($data),
                $userId,
                $request
            );

            $item = QuoteItem::create([
                'company_id' => $companyId,
                'quote_id' => (int) $quote->id,
                'catalog_item_id' => (int) $configuration->catalog_item_id,
                'quote_item_configuration_id' => (int) $configuration->id,
                'quote_item_cost_snapshot_id' => (int) $cost->id,
                'quote_item_price_snapshot_id' => (int) $price->id,
                // Task 5 / Pacote 1A — só o que a linha **declarou**. `null` é
                // "não declarou" e a linha herda a medida da configuração; nunca
                // copiamos o valor efetivo para cá, senão a coluna passaria a
                // ser uma segunda verdade do que o snapshot já congelou.
                'width_m' => QuoteItemMeasureResolver::lineMeasure($data, 'width_m'),
                'height_m' => QuoteItemMeasureResolver::lineMeasure($data, 'height_m'),
                'created_by' => $userId,
                'updated_by' => $userId,
            ]);

            $totals = $this->totalsFor($companyId, (int) $quote->id);

            $quote->forceFill([
                'subtotal' => $totals['subtotal'],
                'total' => $totals['total'],
                'updated_by' => $userId,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_ITEM_CREATED,
                $request,
                'quote_item',
                (int) $item->id,
                null,
                $this->itemAuditPayload($item, $cost->quantity, $price->total_price)
            );

            return [
                'quote' => $quote->refresh(),
                'item' => $item->refresh()->load(['costSnapshot', 'priceSnapshot']),
            ];
        });
    }

    /**
     * Remove uma linha do rascunho e **recalcula** o cabeçalho (`D-AUD-05`).
     *
     * O total do orçamento é a soma exata das linhas: enquanto não havia
     * remoção, um item errado invalidava o rascunho inteiro e o operador só
     * podia abrir outro. Agora a linha sai e `subtotal`/`total` são refeitos na
     * **mesma transação**, com a mesma soma que a inclusão usa
     * ({@see QuoteService::totalsFor()}) — nenhuma subtração incremental, que
     * divergiria na primeira correção de preço.
     *
     * ## O que é apagado, e o que **não** é
     *
     * A linha (`quote_items`) é **ponteiro**: catálogo, configuração e os dois
     * ids de snapshot. Apagá-la não apaga `quote_item_cost_snapshots` nem
     * `quote_item_price_snapshots` — eles são append-only, continuam auditáveis
     * e nenhuma FK os referencia a partir da linha removida. O evento de
     * auditoria guarda os valores congelados que saíram, para que o histórico
     * continue reconstruível sem o ponteiro.
     *
     * ## Portões
     *
     * Cabeçalho travado (`FOR UPDATE`) antes de qualquer leitura de estado;
     * fora de `draft` é `409 quote.not_editable` (mensagem própria, porque a de
     * `quote.not_draft` fala de inclusão); linha de outro orçamento/empresa é
     * `404 quote.item_not_found` — indistinguível de inexistente (§8.6).
     *
     * @return array{quote: Quote, removed_item_id: int}
     *
     * @throws QuoteException orçamento inexistente/estrangeiro (404), fora de
     *                        `draft` (409) ou linha inexistente (404)
     */
    public function removeItem(
        int $companyId,
        int $quoteId,
        int $itemId,
        ?int $userId,
        Request $request
    ): array {
        return DB::transaction(function () use ($companyId, $quoteId, $itemId, $userId, $request): array {
            $quote = $this->lockQuote($companyId, $quoteId);

            if (! $quote->isDraft()) {
                throw QuoteException::forCode(QuoteCodes::NOT_EDITABLE, 'status');
            }

            // A linha é procurada **dentro** do orçamento e da empresa: id de
            // outro orçamento não remove nada e responde o mesmo 404.
            $item = QuoteItem::query()
                ->forCompany($companyId)
                ->where('quote_id', (int) $quote->id)
                ->with(['costSnapshot', 'priceSnapshot'])
                ->find($itemId);

            if ($item === null) {
                throw QuoteException::forCode(QuoteCodes::ITEM_NOT_FOUND, 'item');
            }

            $before = $this->itemAuditPayload(
                $item,
                $item->costSnapshot?->quantity,
                $item->priceSnapshot?->total_price
            );

            $item->delete();

            $totals = $this->totalsFor($companyId, (int) $quote->id);

            $quote->forceFill([
                'subtotal' => $totals['subtotal'],
                'total' => $totals['total'],
                'updated_by' => $userId,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_ITEM_REMOVED,
                $request,
                'quote_item',
                (int) $before['id'],
                $before,
                ['quote_id' => (int) $quote->id]
            );

            return ['quote' => $quote->refresh(), 'removed_item_id' => (int) $before['id']];
        });
    }

    /**
     * Descarta o rascunho (`PATCH /quotes/{id}/discard`, `D-AUD-06`).
     *
     * Descarte é **lógico**: `status = discarded`, sem `DELETE` e sem coluna
     * nova — a coluna já existia e a transição não exige migration. O
     * orçamento continua legível por identificação interna e deixa de aceitar
     * mutação (`409` em incluir, remover e descartar de novo).
     *
     * Repetir o descarte é **idempotente**: responde `200` com o recurso, sem
     * escrever de novo e sem auditoria dobrada — a tela pode repetir o clique
     * depois de uma resposta perdida sem produzir dois eventos do mesmo ato.
     *
     * @throws QuoteException orçamento inexistente/estrangeiro (404) ou fora de
     *                        `draft` (409)
     */
    public function discard(int $companyId, int $quoteId, ?int $userId, Request $request): Quote
    {
        return DB::transaction(function () use ($companyId, $quoteId, $userId, $request): Quote {
            $quote = $this->lockQuote($companyId, $quoteId);

            if ($quote->isDiscarded()) {
                return $quote;
            }

            if (! $quote->isDraft()) {
                throw QuoteException::forCode(QuoteCodes::NOT_EDITABLE, 'status');
            }

            $before = $this->auditPayload($quote);

            $quote->forceFill([
                'status' => Quote::STATUS_DISCARDED,
                'updated_by' => $userId,
            ])->save();

            $this->auditLogService->log(
                $userId,
                $companyId,
                self::AUDIT_DISCARDED,
                $request,
                'quote',
                (int) $quote->id,
                $before,
                $this->auditPayload($quote)
            );

            return $quote;
        });
    }

    /**
     * Cabeçalho da empresa, travado para decisão de estado.
     *
     * Travar **antes** de ler `status` é o que impede duas operações
     * concorrentes de decidirem sobre o mesmo estado antigo: a segunda espera a
     * primeira e enxerga o resultado dela.
     *
     * @throws QuoteException orçamento inexistente ou de outra empresa (404)
     */
    private function lockQuote(int $companyId, int $quoteId): Quote
    {
        $quote = Quote::query()
            ->forCompany($companyId)
            ->lockForUpdate()
            ->find($quoteId);

        if ($quote === null) {
            throw QuoteException::forCode(QuoteCodes::NOT_FOUND, 'id');
        }

        return $quote;
    }

    /**
     * Cliente da empresa ou `null` quando não informado.
     *
     * Cliente **encerrado** (`status = inactive`) continua aceito — encerrar o
     * vínculo não reescreve histórico nem impede composição nova —, mas cliente
     * excluído logicamente (`deleted_at`) não entra em orçamento novo: o
     * `SoftDeletes` do model já remove essas linhas da consulta.
     */
    private function resolveCustomerId(int $companyId, mixed $customerId): ?int
    {
        if ($customerId === null || $customerId === '') {
            return null;
        }

        $exists = Customer::query()
            ->forCompany($companyId)
            ->whereKey((int) $customerId)
            ->exists();

        if (! $exists) {
            throw QuoteException::forCode(QuoteCodes::CUSTOMER_NOT_FOUND, 'customer_id');
        }

        return (int) $customerId;
    }

    /**
     * Versão de política escolhida, ou `null` quando o cliente não a informou.
     *
     * O serviço **não** valida nem escolhe política: `policy_missing` e
     * `policy_not_found` são da precificação, e duplicar a checagem aqui criaria
     * a segunda resposta para o mesmo fato. O efeito prático de omitir a versão
     * é `422 pricing.policy_missing` (§4.12.1: não há política padrão implícita).
     *
     * @param  array<string, mixed>  $data
     */
    private function policyVersionId(array $data): ?int
    {
        $value = $data['pricing_policy_version_id'] ?? null;

        return $value === null || $value === '' ? null : (int) $value;
    }

    /**
     * Soma **exata** dos preços congelados das linhas do orçamento.
     *
     * Lê o dinheiro da **única** fonte (`quote_item_price_snapshots`) pela FK da
     * linha, nunca de coluna duplicada, e soma em `BcMath` com escala 2: como
     * cada parcela já está arredondada em 2 casas, a soma não arredonda nada.
     *
     * `subtotal` e `total` são iguais enquanto não existir desconto/frete — a
     * coluna separada é o lugar reservado para eles.
     *
     * @return array{subtotal: string, total: string}
     */
    private function totalsFor(int $companyId, int $quoteId): array
    {
        $values = DB::table('quote_items')
            ->join(
                'quote_item_price_snapshots as price_snapshots',
                'price_snapshots.id',
                '=',
                'quote_items.quote_item_price_snapshot_id'
            )
            ->where('quote_items.company_id', $companyId)
            ->where('quote_items.quote_id', $quoteId)
            ->orderBy('quote_items.id')
            ->pluck('price_snapshots.total_price');

        $total = '0.00';

        foreach ($values as $value) {
            $total = BcMath::add($total, (string) $value, 2);
        }

        return ['subtotal' => $total, 'total' => $total];
    }

    /**
     * Payload de auditoria do cabeçalho — sem dado de outro tenant.
     *
     * @return array<string, mixed>
     */
    private function auditPayload(Quote $quote): array
    {
        return [
            'id' => (int) $quote->id,
            'customer_id' => $quote->customer_id === null ? null : (int) $quote->customer_id,
            'status' => $quote->status,
            'currency' => $quote->currency,
            'subtotal' => (string) $quote->subtotal,
            'total' => (string) $quote->total,
        ];
    }

    /**
     * Payload de auditoria da linha: os dois snapshots **e** os valores deles.
     *
     * O valor entra no `after_json` porque é ele que permite reconstituir o que
     * foi congelado sem reabrir os snapshots — os ids sozinhos não provam o
     * preço praticado no momento da inclusão.
     *
     * @return array<string, mixed>
     */
    private function itemAuditPayload(QuoteItem $item, mixed $quantity, mixed $totalPrice): array
    {
        return [
            'id' => (int) $item->id,
            'quote_id' => (int) $item->quote_id,
            'catalog_item_id' => (int) $item->catalog_item_id,
            'quote_item_configuration_id' => (int) $item->quote_item_configuration_id,
            'quote_item_cost_snapshot_id' => (int) $item->quote_item_cost_snapshot_id,
            'quote_item_price_snapshot_id' => (int) $item->quote_item_price_snapshot_id,
            'quantity' => (string) $quantity,
            'total_price' => (string) $totalPrice,
        ];
    }
}
