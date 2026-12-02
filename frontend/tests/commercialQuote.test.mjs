/**
 * SPEC GRAF-COM-B2-ORC-02 — testes do núcleo puro da tela de **orçamento
 * comercial em rascunho** (`lib/commercialQuote.ts`), sobre os endpoints de
 * `GRAF-COM-B2-ORC-01`.
 *
 * Rodam em Node puro (`node --test`), como os testes do catálogo, da
 * configuração de item e da precificação: o módulo não importa React nem o
 * serviço de API, e o Node lê o TypeScript direto. O que se prova aqui é o
 * **contrato da tela** — leitura dos envelopes (abertura, `GET` do orçamento,
 * `201` de inclusão com `quote` + `item`, `result.totals` do snapshot), corpo
 * de exatamente quatro chaves, validação local espelhando
 * `StoreQuoteItemRequest`, formatação pt-BR sem recálculo e leitura do erro
 * HTTP (`403`/`404`/`409`/`422`) —, não o HTTP real (esse é do serviço e do
 * roteiro de navegador).
 *
 * O invariante que a tela **não** pode quebrar: nenhum valor monetário é
 * produzido aqui. Preço, markup, custo e totais são exibidos como o servidor
 * publicou; quando o envelope não traz o dado, a célula mostra `—`, nunca `0`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  QUOTE_COLUMNS,
  QUOTE_COST_UNAVAILABLE,
  QUOTE_CURRENCY_NOTE,
  QUOTE_DISMISS_LABEL,
  QUOTE_EMPTY_VALUE,
  QUOTE_ITEM_BLOCKED_ADD,
  QUOTE_ITEM_KEPT_DRAFT,
  QUOTE_ITEM_POLICY_VERSION_MISSING,
  QUOTE_ITEM_POLICY_VERSION_REQUIRED,
  QUOTE_ITEM_QUANTITY_INVALID,
  QUOTE_ITEM_QUANTITY_REQUIRED,
  QUOTE_ITEM_QUANTITY_ZERO,
  QUOTE_LOOKUP_INVALID,
  QUOTE_LOOKUP_REQUIRED,
  QUOTE_QUANTITY_PATTERN,
  QUOTE_STATUS_DISCARDED_LABEL,
  QUOTE_STATUS_DRAFT_LABEL,
  QUOTE_TOTALS_NOTE,
  buildQuoteItemPayload,
  defaultQuotePolicyId,
  describeQuoteError,
  formatQuoteDate,
  formatQuoteInstant,
  formatQuoteMarkup,
  formatQuoteMoney,
  formatQuoteQuantity,
  formatQuoteUnitPrice,
  markupSourceLabel,
  parseQuoteIdInput,
  quoteBlockerLabel,
  quoteBlockersSummary,
  quoteItemFailureAction,
  quoteListCountNote,
  quotePolicyVersionLabel,
  quoteQuantityFromInput,
  quoteStatusLabel,
  QUOTE_ITEM_RETRY,
  readCommercialQuote,
  readCommercialQuoteItem,
  readCommercialQuoteItemRemoval,
  readCommercialQuoteItemWrite,
  readCommercialQuoteList,
  readCommercialQuotePreview,
  readQuoteCost,
} from '../lib/commercialQuote.ts'

/* -------------------------------------------------------------------------
 * Fixtures — envelopes com o formato publicado pelo ORC-01
 * ---------------------------------------------------------------------- */

const ITEM_RAW = {
  id: 41,
  catalog_item_id: 7,
  quote_item_configuration_id: 12,
  quote_item_cost_snapshot_id: 88,
  quote_item_price_snapshot_id: 91,
  quantity: '1000.0000',
  cost_hash: 'c1a4',
  price_hash: 'p9f2',
  pricing_policy_version_id: 3,
  markup_percent: '12.5000',
  markup_source: 'policy',
  total_price: '1180.50',
  unit_price: '1.180500',
  commercial_unit_price: '1.1805',
}

const QUOTE_RAW = {
  id: 21,
  customer_id: 5,
  status: 'draft',
  currency: 'BRL',
  subtotal: '1180.50',
  total: '1180.50',
  created_at: '2026-11-25T12:00:00.000000Z',
  updated_at: '2026-11-25T12:05:00.000000Z',
  items: [ITEM_RAW],
}

/* -------------------------------------------------------------------------
 * Leitura do orçamento (`GET /commercial/quotes/{id}`)
 * ---------------------------------------------------------------------- */

test('readCommercialQuote: lê cabeçalho, itens e mantém os valores como vieram', () => {
  const quote = readCommercialQuote(QUOTE_RAW)

  assert.notEqual(quote, null)
  assert.equal(quote.id, 21)
  assert.equal(quote.customer_id, 5)
  assert.equal(quote.status, 'draft')
  assert.equal(quote.currency, 'BRL')
  // Strings do servidor, sem `Number()`: a escala publicada é a que vale.
  assert.equal(quote.subtotal, '1180.50')
  assert.equal(quote.total, '1180.50')
  assert.equal(quote.items.length, 1)
  assert.equal(quote.items[0].id, 41)
  assert.equal(quote.items[0].quote_item_cost_snapshot_id, 88)
  assert.equal(quote.items[0].cost_hash, 'c1a4')
})

test('readCommercialQuote: rascunho recém-aberto vem sem itens e sem cliente', () => {
  const quote = readCommercialQuote({
    ...QUOTE_RAW,
    customer_id: null,
    subtotal: '0.00',
    total: '0.00',
    items: [],
  })

  assert.equal(quote.customer_id, null)
  assert.deepEqual(quote.items, [])
  assert.equal(quote.subtotal, '0.00')
  assert.equal(quote.total, '0.00')
})

test('readCommercialQuote: sem `status`/`currency`/`id` não é orçamento', () => {
  assert.equal(readCommercialQuote({ ...QUOTE_RAW, status: undefined }), null)
  assert.equal(readCommercialQuote({ ...QUOTE_RAW, currency: undefined }), null)
  assert.equal(readCommercialQuote({ ...QUOTE_RAW, id: 0 }), null)
  assert.equal(readCommercialQuote(null), null)
  assert.equal(readCommercialQuote([QUOTE_RAW]), null)
})

test('readCommercialQuote: item sem `id` ou sem snapshot é descartado, não inventado', () => {
  const quote = readCommercialQuote({
    ...QUOTE_RAW,
    items: [
      ITEM_RAW,
      { ...ITEM_RAW, id: 42, quote_item_cost_snapshot_id: null },
      { ...ITEM_RAW, id: 43, quote_item_price_snapshot_id: undefined },
      { ...ITEM_RAW, id: 44, quote_item_configuration_id: 'abc' },
    ],
  })

  assert.equal(quote.items.length, 1)
  assert.equal(quote.items[0].id, 41)
})

test('readCommercialQuoteItem: linha completa é lida com todos os campos do contrato', () => {
  const item = readCommercialQuoteItem(ITEM_RAW)

  assert.notEqual(item, null)
  assert.equal(item.catalog_item_id, 7)
  assert.equal(item.quote_item_configuration_id, 12)
  assert.equal(item.quantity, '1000.0000')
  assert.equal(item.markup_percent, '12.5000')
  assert.equal(item.markup_source, 'policy')
  assert.equal(item.unit_price, '1.180500')
  assert.equal(item.commercial_unit_price, '1.1805')
  assert.equal(item.total_price, '1180.50')
})

test('readCommercialQuoteItem: valor monetário ausente fica `null` (a tela mostra `—`)', () => {
  const item = readCommercialQuoteItem({
    ...ITEM_RAW,
    total_price: null,
    unit_price: undefined,
    markup_percent: null,
  })

  assert.equal(item.total_price, null)
  assert.equal(item.unit_price, null)
  assert.equal(item.markup_percent, null)
})

/* -------------------------------------------------------------------------
 * Quantidade — espelho de `StoreQuoteItemRequest` (§5.7)
 * ---------------------------------------------------------------------- */

test('quoteQuantityFromInput: aceita inteiro, decimal e vírgula do teclado pt-BR', () => {
  assert.deepEqual(quoteQuantityFromInput('1000'), { value: '1000', error: null })
  assert.deepEqual(quoteQuantityFromInput('1000.5'), { value: '1000.5', error: null })
  assert.deepEqual(quoteQuantityFromInput('250,5'), { value: '250.5', error: null })
  assert.deepEqual(quoteQuantityFromInput(' 0.0001 '), { value: '0.0001', error: null })
  // A string normalizada vai ao servidor: nada de `Number()` nem arredondamento.
  assert.equal(typeof quoteQuantityFromInput('1000.5000').value, 'string')
})

test('quoteQuantityFromInput: recusa o que o `Request` recusa', () => {
  assert.deepEqual(quoteQuantityFromInput(''), { value: null, error: QUOTE_ITEM_QUANTITY_REQUIRED })
  assert.deepEqual(quoteQuantityFromInput('   '), {
    value: null,
    error: QUOTE_ITEM_QUANTITY_REQUIRED,
  })
  assert.deepEqual(quoteQuantityFromInput('0'), { value: null, error: QUOTE_ITEM_QUANTITY_ZERO })
  assert.deepEqual(quoteQuantityFromInput('0.0000'), {
    value: null,
    error: QUOTE_ITEM_QUANTITY_ZERO,
  })
  assert.deepEqual(quoteQuantityFromInput('-5'), { value: null, error: QUOTE_ITEM_QUANTITY_INVALID })
  assert.deepEqual(quoteQuantityFromInput('abc'), {
    value: null,
    error: QUOTE_ITEM_QUANTITY_INVALID,
  })
  // 5 casas decimais e 11 dígitos inteiros: fora da regex do `Request`.
  assert.deepEqual(quoteQuantityFromInput('1.23456'), {
    value: null,
    error: QUOTE_ITEM_QUANTITY_INVALID,
  })
  assert.deepEqual(quoteQuantityFromInput('12345678901'), {
    value: null,
    error: QUOTE_ITEM_QUANTITY_INVALID,
  })
})

test('QUOTE_QUANTITY_PATTERN: é a regex publicada pelo contrato', () => {
  assert.equal(QUOTE_QUANTITY_PATTERN.source, '^\\d{1,10}(\\.\\d{1,4})?$')
  assert.equal(QUOTE_QUANTITY_PATTERN.test('9999999999.9999'), true)
  assert.equal(QUOTE_QUANTITY_PATTERN.test('.5'), false)
})

/* -------------------------------------------------------------------------
 * Identificação interna da consulta
 * ---------------------------------------------------------------------- */

test('parseQuoteIdInput: inteiro positivo vira número', () => {
  assert.deepEqual(parseQuoteIdInput('21'), { value: 21, error: null })
  assert.deepEqual(parseQuoteIdInput(' 7 '), { value: 7, error: null })
})

test('parseQuoteIdInput: vazio, zero, sinal, decimal e texto são recusados', () => {
  assert.deepEqual(parseQuoteIdInput(''), { value: null, error: QUOTE_LOOKUP_REQUIRED })
  assert.deepEqual(parseQuoteIdInput('0'), { value: null, error: QUOTE_LOOKUP_INVALID })
  assert.deepEqual(parseQuoteIdInput('-3'), { value: null, error: QUOTE_LOOKUP_INVALID })
  assert.deepEqual(parseQuoteIdInput('1.5'), { value: null, error: QUOTE_LOOKUP_INVALID })
  assert.deepEqual(parseQuoteIdInput('abc'), { value: null, error: QUOTE_LOOKUP_INVALID })
})

/* -------------------------------------------------------------------------
 * Corpo de `POST /commercial/quotes/{id}/items`
 * ---------------------------------------------------------------------- */

test('buildQuoteItemPayload: exatamente as quatro chaves aceitas', () => {
  const payload = buildQuoteItemPayload({
    configurationId: 12,
    catalogItemId: 7,
    quantity: '1000.5',
    pricingPolicyVersionId: 3,
  })

  assert.deepEqual(payload, {
    quote_item_configuration_id: 12,
    catalog_item_id: 7,
    quantity: '1000.5',
    pricing_policy_version_id: 3,
  })
  // Nada que o contrato não aceita: tenant, moeda, preço, markup ou total.
  assert.deepEqual(Object.keys(payload).sort(), [
    'catalog_item_id',
    'pricing_policy_version_id',
    'quantity',
    'quote_item_configuration_id',
  ])
})

test('buildQuoteItemPayload: versão ausente não é enviada como `null`', () => {
  const payload = buildQuoteItemPayload({
    configurationId: 12,
    catalogItemId: 7,
    quantity: '10',
    pricingPolicyVersionId: null,
  })

  assert.equal('pricing_policy_version_id' in payload, false)
  assert.deepEqual(Object.keys(payload).sort(), [
    'catalog_item_id',
    'quantity',
    'quote_item_configuration_id',
  ])
})

/* -------------------------------------------------------------------------
 * Leitura da inclusão (`201` com `quote` + `item`)
 * ---------------------------------------------------------------------- */

test('readCommercialQuoteItemWrite: exige as duas metades do envelope', () => {
  const written = readCommercialQuoteItemWrite({
    quote: {
      ...QUOTE_RAW,
      subtotal: '2361.00',
      total: '2361.00',
      items: [ITEM_RAW, { ...ITEM_RAW, id: 42 }],
    },
    item: { ...ITEM_RAW, id: 42 },
  })

  assert.notEqual(written, null)
  assert.equal(written.quote.total, '2361.00')
  assert.equal(written.quote.items.length, 2)
  assert.equal(written.item.id, 42)
})

test('readCommercialQuoteItemWrite: sem `quote` ou sem `item`, não há o que adotar', () => {
  assert.equal(readCommercialQuoteItemWrite({ item: ITEM_RAW }), null)
  assert.equal(readCommercialQuoteItemWrite({ quote: QUOTE_RAW }), null)
  assert.equal(
    readCommercialQuoteItemWrite({ quote: { ...QUOTE_RAW, id: null }, item: ITEM_RAW }),
    null,
  )
  assert.equal(readCommercialQuoteItemWrite(undefined), null)
})

/* -------------------------------------------------------------------------
 * Formatação pt-BR — apresentação, nunca recálculo
 * ---------------------------------------------------------------------- */

test('formatQuoteMoney: duas casas com separador pt-BR e prefixo `R$`', () => {
  assert.equal(formatQuoteMoney('1180.50'), 'R$ 1.180,50')
  assert.equal(formatQuoteMoney('0.00'), 'R$ 0,00')
  assert.equal(formatQuoteMoney(1180.5), 'R$ 1.180,50')
  assert.equal(formatQuoteMoney(null), QUOTE_EMPTY_VALUE)
  assert.equal(formatQuoteMoney(''), QUOTE_EMPTY_VALUE)
})

test('formatQuoteUnitPrice: preserva a escala de `decimal(16,6)`, sem arredondar para 2', () => {
  assert.equal(formatQuoteUnitPrice('1.180500'), 'R$ 1,1805')
  assert.equal(formatQuoteUnitPrice('2.000000'), 'R$ 2,00')
  assert.equal(formatQuoteUnitPrice(null), QUOTE_EMPTY_VALUE)
})

test('formatQuoteMarkup: `12.5000` → `12,5%`', () => {
  assert.equal(formatQuoteMarkup('12.5000'), '12,5%')
  assert.equal(formatQuoteMarkup('30.0000'), '30%')
  assert.equal(formatQuoteMarkup(null), QUOTE_EMPTY_VALUE)
})

test('formatQuoteQuantity: `1000.0000` → `1.000` (escala do snapshot, sem casas inúteis)', () => {
  assert.equal(formatQuoteQuantity('1000.0000'), '1.000')
  assert.equal(formatQuoteQuantity('250.5000'), '250,5')
  assert.equal(formatQuoteQuantity('1000.5'), '1.000,5')
  assert.equal(formatQuoteQuantity(null), QUOTE_EMPTY_VALUE)
})

test('formatQuoteInstant: data inválida ou ausente mostra `—`', () => {
  assert.equal(formatQuoteInstant(null), QUOTE_EMPTY_VALUE)
  assert.equal(formatQuoteInstant(''), QUOTE_EMPTY_VALUE)
  assert.equal(formatQuoteInstant('não é data'), QUOTE_EMPTY_VALUE)
  // Data válida é formatada localmente: o formato tem que trazer ano e hora.
  assert.match(formatQuoteInstant('2026-11-25T12:00:00.000000Z'), /\d{2}\/\d{2}\/\d{4}/)
})

test('quoteStatusLabel: `draft` é o único rótulo traduzido; o resto vem cru', () => {
  assert.equal(quoteStatusLabel('draft'), QUOTE_STATUS_DRAFT_LABEL)
  assert.equal(quoteStatusLabel('sent'), 'sent')
  assert.equal(quoteStatusLabel(null), QUOTE_EMPTY_VALUE)
  assert.equal(quoteStatusLabel(''), QUOTE_EMPTY_VALUE)
})

/* -------------------------------------------------------------------------
 * Erro HTTP — a causa é do servidor, a tela só mostra
 * ---------------------------------------------------------------------- */

const httpError = (status, data) => ({ response: { status, data } })

test('describeQuoteError: lê status, code, message e `errors.<campo>`', () => {
  const info = describeQuoteError(
    httpError(422, {
      code: 'validation.failed',
      message: 'A quantidade informada é inválida.',
      errors: { quantity: ['The quantity field format is invalid.'] },
    }),
    'fallback',
  )

  assert.equal(info.status, 422)
  assert.equal(info.code, 'validation.failed')
  assert.equal(info.message, 'A quantidade informada é inválida.')
  assert.deepEqual(info.errorFields, ['quantity'])
  assert.equal(info.isValidation, true)
  assert.equal(info.isForbidden, false)
  assert.equal(info.isNotFound, false)
  assert.equal(info.isConflict, false)
})

test('describeQuoteError: `403` restringe, `404` não existe nesta empresa, `409` não é rascunho', () => {
  const forbidden = describeQuoteError(httpError(403, { message: 'Sem permissão.' }), 'fallback')
  const notFound = describeQuoteError(httpError(404, { message: 'Não encontrado.' }), 'fallback')
  const conflict = describeQuoteError(
    httpError(409, { code: 'quote.not_draft', message: 'O orçamento não está em rascunho.' }),
    'fallback',
  )

  assert.equal(forbidden.isForbidden, true)
  assert.equal(forbidden.isValidation, false)
  assert.equal(notFound.isNotFound, true)
  assert.equal(conflict.isConflict, true)
  assert.equal(conflict.code, 'quote.not_draft')
})

test('describeQuoteError: resposta sem `message` cai no texto da tela', () => {
  const info = describeQuoteError(httpError(500, { code: 'server.error' }), 'Não foi possível.')

  assert.equal(info.message, 'Não foi possível.')
  assert.equal(info.code, 'server.error')
  assert.deepEqual(info.errorFields, [])
})

test('describeQuoteError: erro sem `response` (defeito local) não inventa status', () => {
  const info = describeQuoteError(new Error('Envelope ilegível'), 'fallback')

  assert.equal(info.status, null)
  assert.equal(info.code, null)
  assert.equal(info.message, 'fallback')
  assert.equal(info.isForbidden, false)
  assert.equal(info.isValidation, false)
})

/* -------------------------------------------------------------------------
 * Vocabulário — o que a tela afirma
 * ---------------------------------------------------------------------- */

test('vocabulário: o grid cobre composição, medida, valores, custo e ação, nessa ordem', () => {
  assert.deepEqual(Object.keys(QUOTE_COLUMNS), [
    'item',
    'quantity',
    // Pacote 1B: a medida efetiva da linha tem coluna própria.
    'measure',
    'cost',
    'markup',
    'unitPrice',
    'totalPrice',
    // GRAF-COM-B2-ORC-FINAL-01 (`D-AUD-05`): a linha ganhou remoção.
    'actions',
  ])
  assert.equal(QUOTE_COLUMNS.measure, 'Medida')
  assert.equal(QUOTE_COLUMNS.totalPrice, 'Total')
  assert.equal(QUOTE_COLUMNS.actions, 'Ações')
})

test('vocabulário: moeda, totais e custo são declarados como do servidor', () => {
  assert.match(QUOTE_CURRENCY_NOTE, /backend/)
  assert.match(QUOTE_TOTALS_NOTE, /servidor/)
  assert.match(QUOTE_COST_UNAVAILABLE, /snapshot/)
  assert.ok(QUOTE_DISMISS_LABEL.trim() !== '')
  assert.match(QUOTE_ITEM_POLICY_VERSION_REQUIRED, /versão/)
  assert.match(QUOTE_ITEM_POLICY_VERSION_MISSING, /versão publicada/)
})

/* -------------------------------------------------------------------------
 * Custo congelado (`GET /commercial/cost-snapshots/{id}`)
 * ---------------------------------------------------------------------- */

test('readQuoteCost: lê só `result.totals.total` e `result.totals.unit_cost`', () => {
  const cost = readQuoteCost({
    id: 88,
    quote_item_configuration_id: 12,
    quantity: '1000.0000',
    result: {
      totals: { material: '900.00', total: '1180.50', unit_cost: '1.180500', batches: 1 },
    },
    cost_hash: 'c1a4',
  })

  assert.deepEqual(cost, { total: '1180.50', unit_cost: '1.180500' })
})

test('readQuoteCost: snapshot bloqueado (D-2) devolve `null`, nunca zero', () => {
  assert.deepEqual(readQuoteCost({ id: 88, result: null, cost_hash: null }), {
    total: null,
    unit_cost: null,
  })
  assert.deepEqual(readQuoteCost(undefined), { total: null, unit_cost: null })
})

/* -------------------------------------------------------------------------
 * GRAF-COM-B2-ORC-FINAL-01 — ciclo completo do rascunho
 * ---------------------------------------------------------------------- */

const SUMMARY_RAW = {
  id: 21,
  customer_id: 5,
  customer_name: 'Gráfica Cliente',
  status: 'draft',
  currency: 'BRL',
  item_count: 2,
  subtotal: '1180.50',
  total: '1180.50',
  created_at: '2026-11-25T12:00:00.000000Z',
  updated_at: '2026-11-25T12:05:00.000000Z',
}

test('readCommercialQuoteList (`D-AUD-04`): lê data + meta e descarta registro sem id', () => {
  const list = readCommercialQuoteList({
    data: [SUMMARY_RAW, { ...SUMMARY_RAW, id: 'x' }],
    meta: { current_page: 1, per_page: 15, total: 7, last_page: 1 },
  })

  assert.equal(list.data.length, 1)
  assert.deepEqual(list.data[0], SUMMARY_RAW)
  assert.deepEqual(list.meta, { current_page: 1, per_page: 15, total: 7, last_page: 1 })
  assert.deepEqual(readCommercialQuoteList(undefined), {
    data: [],
    meta: { current_page: 1, per_page: 0, total: 0, last_page: 1 },
  })
})

test('readCommercialQuotePreview (`D-AUD-07`): custo bloqueado é dado e o preço é `null`', () => {
  const blocked = readCommercialQuotePreview({
    configuration_id: 12,
    catalog_item_id: 7,
    technical_sheet_id: 3,
    technical_sheet_version_id: 9,
    quantity: '1000.0000',
    persisted: false,
    cost: {
      ready: false,
      status: 'blocked',
      blockers: [
        { code: 'material.zero_cost', message: 'Material sem custo.', path: 'stages.0.materials.0' },
      ],
      total: null,
      unit_cost: null,
      calculated_at: null,
    },
    price: null,
  })

  assert.equal(blocked.persisted, false)
  assert.equal(blocked.cost.ready, false)
  assert.equal(blocked.cost.blockers.length, 1)
  assert.equal(blocked.cost.blockers[0].code, 'material.zero_cost')
  assert.equal(blocked.price, null)
})

test('readCommercialQuotePreview: simulação não publica hash de registro', () => {
  const preview = readCommercialQuotePreview({
    configuration_id: 12,
    catalog_item_id: 7,
    quantity: '1000.0000',
    persisted: false,
    cost: {
      ready: true,
      status: 'ready',
      blockers: [],
      total: '1238.1000',
      unit_cost: '1.2381',
      calculated_at: '2026-11-25T12:00:00Z',
    },
    price: {
      pricing_policy_version_id: 3,
      pricing_policy_version: 4,
      markup_percent: '30.0000',
      markup_source: 'policy_default',
      total_price: '1609.53',
      unit_price: '1.609530',
      commercial_unit_price: null,
      base_quantity: '1000.0000',
      base_unit: 'un',
      commercial_factor: null,
      currency: 'BRL',
    },
  })

  assert.equal(preview.price.total_price, '1609.53')
  assert.equal(preview.price.markup_source, 'policy_default')
  assert.equal('price_hash' in preview.price, false)
})

test('readCommercialQuoteItemRemoval: exige cabeçalho e id removido', () => {
  const removed = readCommercialQuoteItemRemoval({
    quote: { ...QUOTE_RAW, total: '0.00', subtotal: '0.00', items: [] },
    removed_item_id: 41,
  })

  assert.equal(removed.removed_item_id, 41)
  assert.equal(removed.quote.total, '0.00')
  assert.equal(readCommercialQuoteItemRemoval({ quote: QUOTE_RAW }), null)
})

test('rótulos: `discarded` tem nome próprio e estado desconhecido vem cru', () => {
  assert.equal(quoteStatusLabel('draft'), QUOTE_STATUS_DRAFT_LABEL)
  assert.equal(quoteStatusLabel('discarded'), QUOTE_STATUS_DISCARDED_LABEL)
  assert.equal(quoteStatusLabel('sent'), 'sent')
})

test('markupSourceLabel (`D-AUD-12`): origem do markup vem do valor publicado', () => {
  assert.equal(markupSourceLabel('item_override'), 'markup do item')
  assert.equal(markupSourceLabel('policy_default'), 'markup padrão')
  assert.equal(markupSourceLabel('outro'), 'outro')
  assert.equal(markupSourceLabel(null), QUOTE_EMPTY_VALUE)
})

test('formatQuoteDate: data do congelamento sem hora e sem inventar valor', () => {
  assert.match(formatQuoteDate('2026-11-25T12:00:00.000000Z'), /^\d{2}\/\d{2}\/\d{4}$/)
  assert.equal(formatQuoteDate(null), QUOTE_EMPTY_VALUE)
  assert.equal(formatQuoteDate('nao-e-data'), QUOTE_EMPTY_VALUE)
})

test('quotePolicyVersionLabel: usa a versão publicada e cai no id quando não há', () => {
  assert.equal(quotePolicyVersionLabel(3, 4), 'Política v4')
  assert.equal(quotePolicyVersionLabel(3, null), 'Política #3')
  assert.equal(quotePolicyVersionLabel(null, null), QUOTE_EMPTY_VALUE)
})

test('quoteListCountNote: diz quantos de quantos vieram', () => {
  assert.equal(quoteListCountNote(120, 50), 'Mostrando 50 de 120 orçamentos.')
})

test('readCommercialQuoteItem: as três datas de `D-AUD-11` são lidas como vieram', () => {
  const item = readCommercialQuoteItem({
    ...ITEM_RAW,
    cost_created_at: '2026-11-25T12:00:00.000000Z',
    cost_calculated_at: '2026-11-25T11:59:00.000000Z',
    price_calculated_at: '2026-11-25T12:00:30.000000Z',
  })

  assert.equal(item.cost_created_at, '2026-11-25T12:00:00.000000Z')
  assert.equal(item.cost_calculated_at, '2026-11-25T11:59:00.000000Z')
  assert.equal(item.price_calculated_at, '2026-11-25T12:00:30.000000Z')
  assert.equal(readCommercialQuoteItem(ITEM_RAW).cost_created_at, null)
})

/* -------------------------------------------------------------------------
 * Pacote 1B (commit 5) — padrão de política, custo bloqueado e falha do 2º passo
 * ---------------------------------------------------------------------- */

const policySummary = (id, latestVersionId) => ({
  id,
  name: `Política ${id}`,
  latest_version:
    latestVersionId === null
      ? null
      : { id: latestVersionId, version: latestVersionId, status: 'published' },
  created_at: null,
  updated_at: null,
})

test('defaultQuotePolicyId: a primeira política publicada, ignorando a rascunho', () => {
  // A lista real traz política sem versão publicada antes da que precifica.
  const policies = [
    policySummary(1, null),
    policySummary(2, 21),
    policySummary(3, 31),
  ]

  assert.equal(defaultQuotePolicyId(policies), 2)

  // Só a sem versão: nenhum padrão inventado — o erro aparece no portão.
  assert.equal(defaultQuotePolicyId([policySummary(1, null)]), null)
  assert.equal(defaultQuotePolicyId([]), null)

  // Escolha do operador vence: o padrão só se aplica quando nada foi escolhido.
  assert.equal(defaultQuotePolicyId(policies) === 2, true)
})

test('quoteBlockerLabel/quoteBlockersSummary: motivo do motor com o código', () => {
  const blockers = [
    { code: 'material.zero_cost', message: 'Material sem custo de referência.', path: 'materials.0' },
    { code: 'stage.resource_zero_cost', message: 'Recurso sem custo.', path: 'stages.1' },
  ]

  assert.equal(
    quoteBlockerLabel(blockers[0]),
    'Material sem custo de referência. (material.zero_cost)',
  )
  assert.equal(
    quoteBlockersSummary(blockers),
    'Material sem custo de referência. (material.zero_cost); Recurso sem custo. (stage.resource_zero_cost)',
  )
  assert.equal(quoteBlockersSummary([]), '')
  // A tela diz que a inclusão está indisponível antes do clique.
  assert.ok(QUOTE_ITEM_BLOCKED_ADD.includes('Inclusão indisponível'))
})

test('quoteItemFailureAction: só 403 abandona o rascunho do 2º passo', () => {
  const info = (status) => describeQuoteError({ response: { status, data: { code: 'x', message: 'y' } } }, 'falha')

  assert.equal(quoteItemFailureAction(info(403)), 'leave-quote')

  // Erros de negócio do segundo passo mantêm o rascunho aberto e a seleção.
  assert.equal(quoteItemFailureAction(info(422)), 'keep-draft')
  assert.equal(quoteItemFailureAction(info(409)), 'keep-draft')
  assert.equal(quoteItemFailureAction(info(404)), 'keep-draft')
  assert.equal(quoteItemFailureAction(describeQuoteError(new Error('rede'), 'falha')), 'keep-draft')

  assert.ok(QUOTE_ITEM_KEPT_DRAFT.includes('rascunho continua aberto'))
  assert.equal(QUOTE_ITEM_RETRY, 'Tentar incluir de novo')
})

