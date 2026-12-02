import api from './api'
import {
  readCommercialQuote,
  readCommercialQuoteItemRemoval,
  readCommercialQuoteItemWrite,
  readCommercialQuoteList,
  readCommercialQuotePreview,
  readQuoteCost,
  type CommercialQuote,
  type CommercialQuoteCost,
  type CommercialQuoteItem,
  type CommercialQuoteItemPayload,
  type CommercialQuoteListResult,
  type CommercialQuotePreview,
  type CommercialQuoteSummary,
} from '@/lib/commercialQuote'

/**
 * SPEC GRAF-COM-B2-ORC-02 — cliente HTTP da tela de **orçamento comercial**.
 *
 * Espelha as rotas de `GRAF-COM-B2-ORC-01` e as do `GRAF-COM-B2-ORC-FINAL-01`,
 * e **nenhuma outra**:
 *
 * - `GET /api/v1/commercial/quotes` — lista paginada (`D-AUD-04`);
 * - `POST /api/v1/commercial/quotes` (`CB2-E01`) — abre o rascunho;
 * - `GET /api/v1/commercial/quotes/{id}` (`CB2-E02`) — lê o cabeçalho e as linhas;
 * - `POST /api/v1/commercial/quotes/{id}/items` (`CB2-E03`) — congela custo, forma
 *   o preço e inclui a linha;
 * - `POST /api/v1/commercial/quotes/preview` — custo e preço **sem gravar**
 *   (`D-AUD-07`/`D-AUD-08`);
 * - `DELETE /api/v1/commercial/quotes/{id}/items/{item}` — remove a linha e
 *   devolve o cabeçalho recalculado (`D-AUD-05`);
 * - `PATCH /api/v1/commercial/quotes/{id}/discard` — descarte lógico (`D-AUD-06`).
 *
 * A única leitura **fora** do recurso `quotes` é o snapshot congelado já
 * publicado por `GET /api/v1/commercial/cost-snapshots/{id}`: a linha do
 * orçamento publica `cost_hash`, não o valor do custo, e o requisito da tela
 * (custo, preço e total por item) não pode ser cumprido inventando o número no
 * navegador. A chamada usa o `quote_item_cost_snapshot_id` da própria linha —
 * nada é recalculado.
 *
 * Convenções herdadas dos serviços comerciais:
 * - `company_id` **nunca** é enviado: o `CompanyContext` resolve o tenant do
 *   token (`company.context`, §8.4/§8.6);
 * - o corpo do item tem **exatamente** as chaves aceitas pelo `Request` — chave
 *   inventada é recusada com `422` pela camada 1. A prévia usa o **mesmo** corpo
 *   da inclusão: é a igualdade de entrada que permite comparar os dois números;
 * - `currency` não é enviada: `BRL` é o padrão do servidor e a moeda exibida é a
 *   que o envelope devolveu;
 * - nenhuma chamada existe sem tela que a ofereça: não há `PUT` do cabeçalho
 *   (o rascunho não edita cliente nesta entrega) e o descarte é lógico — não há
 *   `DELETE` de orçamento.
 *
 * O envelope não-parseável vira `Error` explícito em vez de valor silencioso:
 * um `200` sem orçamento identificável é defeito de contrato e precisa aparecer,
 * não virar tela vazia.
 */

const requireQuote = (payload: unknown, origin: string): CommercialQuote => {
  const quote = readCommercialQuote(payload)

  if (quote === null) {
    throw new Error(`Resposta de ${origin} sem orçamento identificável.`)
  }

  return quote
}

const quoteService = {
  /**
   * `GET /commercial/quotes` (`D-AUD-04`) — lista paginada da empresa.
   *
   * Filtros aceitos pela camada 1: `status`, `customer_id`, `page` e
   * `per_page`. Omitir `status` devolve o padrão do servidor, que **exclui**
   * `discarded`; para ver os descartados é preciso pedir `status: 'discarded'`.
   */
  async list(
    filters: { status?: string; customerId?: number; page?: number; perPage?: number } = {},
  ): Promise<CommercialQuoteListResult> {
    const params: Record<string, string | number> = {}

    if (typeof filters.status === 'string' && filters.status !== '') params.status = filters.status
    if (typeof filters.customerId === 'number') params.customer_id = filters.customerId
    if (typeof filters.page === 'number') params.page = filters.page
    if (typeof filters.perPage === 'number') params.per_page = filters.perPage

    const response = await api.get('/commercial/quotes', { params })

    return readCommercialQuoteList(response.data)
  },

  /**
   * `POST /commercial/quotes` (`CB2-E01`) — abre o rascunho.
   *
   * `customer_id` é opcional (§5.2): sem cliente, o corpo vai vazio. O servidor
   * cria com `status = draft`, `currency = BRL` e totais zero; a tela não envia
   * nenhum desses campos.
   */
  async openDraft(customerId: number | null = null): Promise<CommercialQuote> {
    const body: Record<string, number> = {}

    if (typeof customerId === 'number' && Number.isInteger(customerId) && customerId > 0) {
      body.customer_id = customerId
    }

    const response = await api.post('/commercial/quotes', body)

    return requireQuote(response.data?.data, 'abertura de orçamento')
  },

  /**
   * `POST /commercial/quotes/preview` — custo e preço **sem gravar**
   * (`D-AUD-07`/`D-AUD-08`).
   *
   * Mesmo corpo da inclusão. `200` com `data.persisted = false`; custo
   * bloqueado vem em `data.cost.blockers` com `data.price = null`. `422
   * pricing.policy_missing`/`policy_incomplete` sobe como erro: falta de
   * política é decisão de preço e a tela oferece o CTA a partir do `code`.
   *
   * `signal` existe porque a simulação é disparada enquanto o operador digita:
   * a chamada superada é cancelada no fio (`AbortController` em
   * `lib/quotePreviewScheduler.ts`), e o axios devolve `CanceledError` —
   * cancelamento não é falha e não vira alerta na tela.
   */
  async preview(
    payload: CommercialQuoteItemPayload,
    signal?: AbortSignal,
  ): Promise<CommercialQuotePreview> {
    const response = await api.post('/commercial/quotes/preview', payload, { signal })
    const preview = readCommercialQuotePreview(response.data?.data)

    if (preview === null) {
      throw new Error('Resposta de simulação sem custo ou configuração identificáveis.')
    }

    return preview
  },

  /** `GET /commercial/quotes/{id}` (`CB2-E02`) — cabeçalho + linhas. */
  async get(quoteId: number): Promise<CommercialQuote> {
    const response = await api.get(`/commercial/quotes/${quoteId}`)

    return requireQuote(response.data?.data, 'consulta de orçamento')
  },

  /**
   * `POST /commercial/quotes/{id}/items` (`CB2-E03`) — inclui a linha.
   *
   * O `201` traz **dois** recursos (`quote` + `item`): o cabeçalho com os totais
   * já recalculados pelo servidor e a linha criada com os snapshots congelados.
   */
  async addItem(
    quoteId: number,
    payload: CommercialQuoteItemPayload,
  ): Promise<{ quote: CommercialQuote; item: CommercialQuoteItem }> {
    const response = await api.post(`/commercial/quotes/${quoteId}/items`, payload)
    const written = readCommercialQuoteItemWrite(response.data?.data)

    if (written === null) {
      throw new Error('Resposta de inclusão de item sem orçamento e linha identificáveis.')
    }

    return written
  },

  /**
   * `GET /commercial/cost-snapshots/{id}` — custo congelado da linha.
   *
   * Só os dois totais de `result.totals` são lidos; o restante do envelope do
   * motor (memória de cálculo, bloqueios) não é usado por esta tela. Snapshot com
   * `result` nulo (bloqueio D-2) devolve `null` nos dois campos e a coluna mostra
   * `—`.
   */
  async getCost(snapshotId: number): Promise<CommercialQuoteCost> {
    const response = await api.get(`/commercial/cost-snapshots/${snapshotId}`)

    return readQuoteCost(response.data?.data)
  },

  /**
   * `DELETE /commercial/quotes/{id}/items/{item}` (`D-AUD-05`) — remove a linha.
   *
   * `200` com o cabeçalho **recalculado pelo servidor** e o id removido. A tela
   * adota os totais devolvidos: subtrair no cliente criaria o segundo total do
   * mesmo orçamento.
   */
  async removeItem(
    quoteId: number,
    itemId: number,
  ): Promise<{ quote: CommercialQuote; removed_item_id: number }> {
    const response = await api.delete(`/commercial/quotes/${quoteId}/items/${itemId}`)
    const removed = readCommercialQuoteItemRemoval(response.data?.data)

    if (removed === null) {
      throw new Error('Resposta de remoção de item sem orçamento e linha identificáveis.')
    }

    return removed
  },

  /**
   * `PATCH /commercial/quotes/{id}/discard` (`D-AUD-06`) — descarte **lógico**.
   *
   * `200` com o recurso e `status = discarded`; repetir é idempotente no
   * servidor. Não existe `DELETE` de orçamento.
   */
  async discard(quoteId: number): Promise<CommercialQuote> {
    const response = await api.patch(`/commercial/quotes/${quoteId}/discard`)

    return requireQuote(response.data?.data, 'descarte de orçamento')
  },
}

export default quoteService
