/**
 * SPEC GRAF-COM-B2-DEV-04 — testes do núcleo puro da tela de **nova versão da
 * política de precificação** (`lib/pricingPolicyVersion.ts`), cobrindo `CB1-E16`.
 *
 * Rodam em Node puro (`node --test`), como os testes da listagem, do detalhe e da
 * criação: o módulo não importa React nem o serviço de API, e o Node lê o
 * TypeScript direto. O que se prova aqui é o **contrato do formulário** — payload
 * de exatamente duas chaves, validação local espelhando o servidor, bloqueio do
 * item que saiu do catálogo, comparação com a origem (aviso, não bloqueio),
 * leitura do `201`/`422` — e o vocabulário da tela, não o HTTP real (esse é do
 * serviço e do roteiro de navegador).
 *
 * O contrato que a tela **não** pode quebrar: a versão publicada nunca é editada.
 * Alterar é publicar a próxima, e nada no payload sugere o contrário.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  PRICING_POLICY_VERSION_BACK_LABEL,
  PRICING_POLICY_VERSION_BREADCRUMB,
  PRICING_POLICY_VERSION_CANCEL,
  PRICING_POLICY_VERSION_CONFIRM,
  PRICING_POLICY_VERSION_CONFIRM_CANCEL,
  PRICING_POLICY_VERSION_CONFIRM_TEXT,
  PRICING_POLICY_VERSION_CONFIRM_TITLE,
  PRICING_POLICY_VERSION_DISCARD_CANCEL,
  PRICING_POLICY_VERSION_DISCARD_CONFIRM,
  PRICING_POLICY_VERSION_DISCARD_TEXT,
  PRICING_POLICY_VERSION_DISCARD_TITLE,
  PRICING_POLICY_VERSION_ERROR,
  PRICING_POLICY_VERSION_GATE_ERROR_TEXT,
  PRICING_POLICY_VERSION_GATE_ERROR_TITLE,
  PRICING_POLICY_VERSION_IDENTICAL_NOTE,
  PRICING_POLICY_VERSION_ITEMS_TITLE,
  PRICING_POLICY_VERSION_LIST_PATH,
  PRICING_POLICY_VERSION_NETWORK_NOTE,
  PRICING_POLICY_VERSION_NEW_LABEL,
  PRICING_POLICY_VERSION_NEXT_NOTE,
  PRICING_POLICY_VERSION_NEXT_SECTION,
  PRICING_POLICY_VERSION_NOT_FOUND_TEXT,
  PRICING_POLICY_VERSION_NOT_FOUND_TITLE,
  PRICING_POLICY_VERSION_NO_MARKUP_NOTE,
  PRICING_POLICY_VERSION_NUMBERING_RACE,
  PRICING_POLICY_VERSION_PANEL_NOTE,
  PRICING_POLICY_VERSION_PERMANENCE_NOTE,
  PRICING_POLICY_VERSION_READONLY_NOTE,
  PRICING_POLICY_VERSION_REMOVED_ITEM_BLOCK,
  PRICING_POLICY_VERSION_REMOVED_ITEM_NOTE,
  PRICING_POLICY_VERSION_RESTRICTED_HELP,
  PRICING_POLICY_VERSION_RESTRICTED_TEXT,
  PRICING_POLICY_VERSION_RESTRICTED_TITLE,
  PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT,
  PRICING_POLICY_VERSION_SOURCE_ERROR_TITLE,
  PRICING_POLICY_VERSION_START_BLANK_DESC,
  PRICING_POLICY_VERSION_START_BLANK_LABEL,
  PRICING_POLICY_VERSION_START_COPY_DESC,
  PRICING_POLICY_VERSION_START_COPY_LABEL,
  PRICING_POLICY_VERSION_START_COPY_NOTE,
  PRICING_POLICY_VERSION_START_NO_SOURCE,
  PRICING_POLICY_VERSION_START_NOTE,
  PRICING_POLICY_VERSION_START_SECTION,
  PRICING_POLICY_VERSION_START_SWITCH_NOTE,
  PRICING_POLICY_VERSION_SUBMIT,
  PRICING_POLICY_VERSION_SUBMIT_BUSY,
  PRICING_POLICY_VERSION_SUBTITLE,
  PRICING_POLICY_VERSION_SUCCESS,
  PRICING_POLICY_VERSION_TITLE,
  PRICING_POLICY_VERSION_UNCONFIRMED_NOTE,
  buildPricingPolicyVersionPayload,
  countPricingPolicyVersionItems,
  describePricingPolicyVersionFailure,
  describePricingPolicyVersionHeader,
  describePricingPolicyVersionSource,
  formatPricingPolicyVersionItemsTitle,
  markupInputFromDecimal,
  newPricingPolicyVersionItemRow,
  pricingPolicyVersionBlankForm,
  pricingPolicyVersionCopyForm,
  pricingPolicyVersionFailureText,
  pricingPolicyVersionHasContent,
  pricingPolicyVersionHasNoMarkup,
  pricingPolicyVersionHref,
  pricingPolicyVersionInitialForm,
  pricingPolicyVersionItemRowFromSource,
  pricingPolicyVersionMatchesSource,
  pricingPolicyVersionPublishedHref,
  readPricingPolicyVersionCreated,
  readPricingPolicyVersionSource,
  versionFieldErrorsFromFailure,
} from '../lib/pricingPolicyVersion.ts'

import { readPricingPolicyDetail } from '../lib/pricingPolicyDetail.ts'
import {
  PRICING_POLICY_CREATE_ITEM_DUPLICATE,
  PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED,
  PRICING_POLICY_CREATE_ITEM_REQUIRED,
  PRICING_POLICY_CREATE_MARKUP_NEGATIVE,
  PRICING_POLICY_CREATE_MARKUP_SCALE,
} from '../lib/pricingPolicyCreate.ts'


/* -------------------------------------------------------------------------
 * Fixtures
 * ---------------------------------------------------------------------- */

const ITEM_15 = {
  id: 15,
  code: 'CH-01',
  name: 'Chapa offset',
  unit: 'unit',
  unit_label: 'Unidade (un)',
  status: 'active',
}

const ITEM_18 = {
  id: 18,
  code: null,
  name: 'Impressão colorida',
  unit: null,
  unit_label: null,
  status: 'inactive',
}

const VERSION_3 = {
  id: 21,
  version: 3,
  default_markup_percent: '25.5000',
  policy_hash: 'hash-v3',
  created_at: '2026-11-12T12:00:00',
}

/** Envelope real do detalhe (`CB1-E14`), com item que saiu do catálogo. */
const DETAIL_ENVELOPE = {
  policy: {
    id: 7,
    name: 'Padrão 2026',
    latest_version: VERSION_3,
    created_at: '2026-11-01T12:00:00',
    updated_at: '2026-11-12T12:00:00',
  },
  versions: [VERSION_3],
  version: {
    ...VERSION_3,
    item_markups: [
      { catalog_item_id: 15, catalog_item: ITEM_15, markup_percent: '45.0000' },
      { catalog_item_id: 21, catalog_item: null, markup_percent: '12.5000' },
    ],
  },
}

/** Origem já lida, sem item removido: é a cópia que **pode** ser publicada. */
const SOURCE = {
  policyId: 7,
  policyName: 'Padrão 2026',
  versionId: 21,
  versionNumber: 3,
  publishedAt: '2026-11-12T12:00:00',
  defaultMarkupPercent: '25.5000',
  items: [
    {
      catalogItemId: 15,
      markupPercent: '45.0000',
      label: 'Chapa offset',
      description: 'CH-01 · Unidade (un)',
      removedFromCatalog: false,
    },
    {
      catalogItemId: 18,
      markupPercent: null,
      label: 'Impressão colorida',
      description: 'Item inativo',
      removedFromCatalog: false,
    },
  ],
}

/** Mesma assinatura de erro do axios que a tela recebe do serviço. */
const apiError = (status, data) => ({ response: { status, data } })

const row = (catalogItemId, markup, extra = {}) => ({
  key: `row-${catalogItemId ?? 'blank'}-${markup}`,
  catalogItemId,
  markup,
  label: catalogItemId === null ? null : `Item ${catalogItemId}`,
  description: null,
  removedFromCatalog: false,
  ...extra,
})

/* -------------------------------------------------------------------------
 * Rotas (§5.3, §6.5)
 * ---------------------------------------------------------------------- */

test('rotas: subrota do detalhe e destino da publicação já na versão criada', () => {
  assert.equal(PRICING_POLICY_VERSION_LIST_PATH, '/configuracoes-comerciais/precificacao')
  assert.equal(
    pricingPolicyVersionHref(7),
    '/configuracoes-comerciais/precificacao/7/nova-versao',
  )
  // O `id` da rota é o da **política**: versão não é editável, não há `/versions/{id}`.
  assert.doesNotMatch(pricingPolicyVersionHref(7), /versions\/\d/)
  assert.equal(
    pricingPolicyVersionPublishedHref(7, 4),
    '/configuracoes-comerciais/precificacao/7?version=4',
  )
})

/* -------------------------------------------------------------------------
 * Vocabulário: nada de promessa que a tela não cumpre (`CA-UX-12`)
 * ---------------------------------------------------------------------- */

test('copy não promete vigência, ativação, exclusão nem preço', () => {
  const copy = [
    PRICING_POLICY_VERSION_BREADCRUMB,
    PRICING_POLICY_VERSION_TITLE,
    PRICING_POLICY_VERSION_SUBTITLE,
    PRICING_POLICY_VERSION_BACK_LABEL,
    PRICING_POLICY_VERSION_NEW_LABEL,
    PRICING_POLICY_VERSION_PANEL_NOTE,
    PRICING_POLICY_VERSION_READONLY_NOTE,
    PRICING_POLICY_VERSION_START_SECTION,
    PRICING_POLICY_VERSION_START_NOTE,
    PRICING_POLICY_VERSION_START_BLANK_LABEL,
    PRICING_POLICY_VERSION_START_BLANK_DESC,
    PRICING_POLICY_VERSION_START_NO_SOURCE,
    PRICING_POLICY_VERSION_START_SWITCH_NOTE,
    PRICING_POLICY_VERSION_NEXT_SECTION,
    PRICING_POLICY_VERSION_NEXT_NOTE,
    PRICING_POLICY_VERSION_ITEMS_TITLE,
    PRICING_POLICY_VERSION_NO_MARKUP_NOTE,
    PRICING_POLICY_VERSION_REMOVED_ITEM_NOTE,
    PRICING_POLICY_VERSION_REMOVED_ITEM_BLOCK,
    PRICING_POLICY_VERSION_SUBMIT,
    PRICING_POLICY_VERSION_SUBMIT_BUSY,
    PRICING_POLICY_VERSION_CANCEL,
    PRICING_POLICY_VERSION_PERMANENCE_NOTE,
    PRICING_POLICY_VERSION_SUCCESS,
    PRICING_POLICY_VERSION_ERROR,
    PRICING_POLICY_VERSION_CONFIRM_TITLE,
    PRICING_POLICY_VERSION_CONFIRM_TEXT,
    PRICING_POLICY_VERSION_CONFIRM,
    PRICING_POLICY_VERSION_CONFIRM_CANCEL,
    PRICING_POLICY_VERSION_DISCARD_TITLE,
    PRICING_POLICY_VERSION_DISCARD_TEXT,
    PRICING_POLICY_VERSION_DISCARD_CONFIRM,
    PRICING_POLICY_VERSION_DISCARD_CANCEL,
    PRICING_POLICY_VERSION_NUMBERING_RACE,
    PRICING_POLICY_VERSION_NETWORK_NOTE,
    PRICING_POLICY_VERSION_UNCONFIRMED_NOTE,
    PRICING_POLICY_VERSION_RESTRICTED_TITLE,
    PRICING_POLICY_VERSION_RESTRICTED_TEXT,
    PRICING_POLICY_VERSION_RESTRICTED_HELP,
    PRICING_POLICY_VERSION_GATE_ERROR_TITLE,
    PRICING_POLICY_VERSION_GATE_ERROR_TEXT,
    PRICING_POLICY_VERSION_SOURCE_ERROR_TITLE,
    PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT,
    PRICING_POLICY_VERSION_NOT_FOUND_TITLE,
    PRICING_POLICY_VERSION_NOT_FOUND_TEXT,
    PRICING_POLICY_VERSION_START_COPY_LABEL(3),
    PRICING_POLICY_VERSION_START_COPY_DESC(3),
    PRICING_POLICY_VERSION_START_COPY_NOTE(3),
    PRICING_POLICY_VERSION_IDENTICAL_NOTE(3),
    formatPricingPolicyVersionItemsTitle(2),
  ]

  for (const text of copy) {
    // A política não tem vigência: o preço guarda a versão que usou.
    assert.doesNotMatch(text, /pol[ií]tica vigente|vers[aã]o vigente|vers[aã]o em vigor/i)
    // Nada de ativar/desativar política nem excluir versão (§5.7).
    assert.doesNotMatch(text, /ativar a pol|desativar a pol|excluir a vers/i)
    // A tela não calcula preço (`I-1`, `P-B1-18`): nenhum valor monetário.
    assert.doesNotMatch(text, /R\$|\bpre[cç]o final\b/i)
  }
})

test('as notas do detalhe e do formulário dizem o que o contrato permite', () => {
  // Ação (`CB1-E14` + `CB1-E16`): publicar é o único caminho de alteração.
  assert.equal(PRICING_POLICY_VERSION_NEW_LABEL, 'Nova versão')
  assert.match(PRICING_POLICY_VERSION_PANEL_NOTE, /pr[oó]xima vers[aã]o/i)
  assert.match(PRICING_POLICY_VERSION_PANEL_NOTE, /n[aã]o [eé] editada nem exclu[ií]da/i)

  // Sem `update`: consulta, não escrita.
  assert.match(PRICING_POLICY_VERSION_READONLY_NOTE, /n[aã]o pode criar novas vers[oõ]es/i)

  // O número da versão é do servidor: nem a tela o sugere.
  assert.match(PRICING_POLICY_VERSION_NEXT_NOTE, /atribu[ií]do ao publicar/i)

  // Copiar é ato local — a origem não é tocada.
  assert.match(PRICING_POLICY_VERSION_START_COPY_NOTE(3), /A v3 n[aã]o [eé] alterada/)

  // Troca de ponto de partida substitui, não mescla.
  assert.match(PRICING_POLICY_VERSION_START_SWITCH_NOTE, /substitu[ií]do/i)

  // Confirmar publica sabendo que não há edição depois.
  assert.match(PRICING_POLICY_VERSION_CONFIRM_TEXT, /n[aã]o poder[aá] ser editada depois/i)

  // O `422` de numeração diz que nada foi gravado (não é erro de digitação).
  assert.match(PRICING_POLICY_VERSION_NUMBERING_RACE, /Nada foi gravado/i)
})

/* -------------------------------------------------------------------------
 * Leitura da origem: copiar é ler o que a tela já tem
 * ---------------------------------------------------------------------- */

test('origem é null quando não há detalhe ou não há versão publicada', () => {
  assert.equal(readPricingPolicyVersionSource(null), null)
  assert.equal(readPricingPolicyVersionSource(undefined), null)

  const detail = readPricingPolicyDetail(DETAIL_ENVELOPE)
  const withoutVersion = { ...detail, version: null }

  assert.equal(readPricingPolicyVersionSource(withoutVersion), null)

  // `version` sem número positivo não é ponto de partida (não existe v0).
  assert.equal(readPricingPolicyVersionSource({ ...detail, version: { ...detail.version, version: 0 } }), null)
  assert.equal(readPricingPolicyVersionSource({ ...detail, version: { ...detail.version, version: 1.5 } }), null)
})

test('cópia lê o detalhe inteiro e marca o item que saiu do catálogo', () => {
  const detail = readPricingPolicyDetail(DETAIL_ENVELOPE)
  const source = readPricingPolicyVersionSource(detail)

  assert.equal(source.policyId, 7)
  assert.equal(source.policyName, 'Padrão 2026')
  assert.equal(source.versionId, 21)
  assert.equal(source.versionNumber, 3)
  assert.equal(source.publishedAt, '2026-11-12T12:00:00')
  assert.equal(source.defaultMarkupPercent, '25.5000')

  assert.equal(source.items.length, 2)

  const [kept, removed] = source.items

  assert.equal(kept.catalogItemId, 15)
  assert.equal(kept.markupPercent, '45.0000')
  assert.equal(kept.label, 'Chapa offset')
  assert.equal(kept.description, 'CH-01 · Unidade (un)')
  assert.equal(kept.removedFromCatalog, false)

  // O histórico não é reescrito: o id continua, o item é marcado como removido.
  assert.equal(removed.catalogItemId, 21)
  assert.equal(removed.removedFromCatalog, true)
  assert.equal(removed.label, 'Item removido do catálogo · 21')
  assert.equal(removed.description, '')
})

test('resumo da origem conta itens, padrão e data de publicação', () => {
  const summary = describePricingPolicyVersionSource(SOURCE)

  assert.equal(
    summary,
    '2 itens com markup · markup padrão 25,5000 % · publicada em 12/11/2026',
  )

  assert.equal(
    describePricingPolicyVersionSource({ ...SOURCE, items: [SOURCE.items[0]] }),
    '1 item com markup · markup padrão 25,5000 % · publicada em 12/11/2026',
  )

  assert.equal(
    describePricingPolicyVersionSource({
      ...SOURCE,
      defaultMarkupPercent: null,
      items: [],
      publishedAt: null,
    }),
    '0 itens com markup · sem markup padrão',
  )
})

test('cabeçalho nomeia a política e a versão de origem, nunca a futura', () => {
  assert.equal(
    describePricingPolicyVersionHeader('Padrão 2026', 3),
    'Padrão 2026 · versão atual v3',
  )
  assert.equal(
    describePricingPolicyVersionHeader('Padrão 2026', null),
    'Padrão 2026 · sem versão publicada',
  )
  // Nenhuma sugestão de número (`v4`) no cabeçalho: a numeração é do servidor.
  assert.doesNotMatch(describePricingPolicyVersionHeader('Padrão 2026', 3), /v4/)
})

/* -------------------------------------------------------------------------
 * Formulário: cópia, branco e escala do markup
 * ---------------------------------------------------------------------- */

test('markup publicado vira texto da tela preservando a escala', () => {
  assert.equal(markupInputFromDecimal('25.5000'), '25,5000')
  // Não arredonda, não corta zeros: reescrever escala já na cópia seria mentir.
  assert.equal(markupInputFromDecimal('10'), '10')
  assert.equal(markupInputFromDecimal('0.0000'), '0,0000')
  assert.equal(markupInputFromDecimal(null), '')
  assert.equal(markupInputFromDecimal(undefined), '')
  assert.equal(markupInputFromDecimal('  '), '')
})

test('linha nova nasce vazia e a cópia preenche a partir da origem', () => {
  const blank = newPricingPolicyVersionItemRow()

  assert.equal(blank.catalogItemId, null)
  assert.equal(blank.markup, '')
  assert.equal(blank.label, null)
  assert.equal(blank.description, null)
  assert.equal(blank.removedFromCatalog, false)
  assert.match(blank.key, /^version-row-\d+$/)

  const copied = pricingPolicyVersionItemRowFromSource(SOURCE.items[0])

  assert.equal(copied.catalogItemId, 15)
  assert.equal(copied.markup, '45,0000')
  assert.equal(copied.label, 'Chapa offset')
  assert.equal(copied.description, 'CH-01 · Unidade (un)')
  assert.equal(copied.removedFromCatalog, false)

  // Cada linha tem chave de render própria, mesmo lendo o mesmo item.
  assert.notEqual(copied.key, pricingPolicyVersionItemRowFromSource(SOURCE.items[0]).key)
  assert.notEqual(copied.key, blank.key)
})

test('ponto de partida: branco sem herança, cópia com os valores da origem', () => {
  const blank = pricingPolicyVersionBlankForm()

  assert.deepEqual({ start: blank.start, defaultMarkup: blank.defaultMarkup }, {
    start: 'blank',
    defaultMarkup: '',
  })
  assert.deepEqual(blank.items, [])

  const copy = pricingPolicyVersionCopyForm(SOURCE)

  assert.equal(copy.start, 'copy')
  assert.equal(copy.defaultMarkup, '25,5000')
  assert.deepEqual(
    copy.items.map((item) => [item.catalogItemId, item.markup]),
    [
      [15, '45,0000'],
      [18, ''],
    ],
  )
  // Item sem override na origem chega vazio — não vira `0`.
  assert.equal(copy.items[1].markup, '')

  // Estado inicial: copiar quando há versão; em branco quando não há.
  assert.equal(pricingPolicyVersionInitialForm(SOURCE).start, 'copy')
  assert.equal(pricingPolicyVersionInitialForm(null).start, 'blank')
})


/* -------------------------------------------------------------------------
 * Payload: duas chaves, sem `name` e sem numeração
 * ---------------------------------------------------------------------- */

/** Cópia com todos os itens preenchidos — a que **pode** ser publicada. */
const publishableSource = () => ({
  ...SOURCE,
  items: [SOURCE.items[0], { ...SOURCE.items[1], markupPercent: '30.0000' }],
})

test('payload tem exatamente duas chaves e nenhum campo do servidor', () => {
  const build = buildPricingPolicyVersionPayload(pricingPolicyVersionCopyForm(publishableSource()))

  assert.equal(build.ok, true)
  assert.deepEqual(Object.keys(build.payload).sort(), [
    'default_markup_percent',
    'item_markups',
  ])

  // `name` é da política; o resto é do servidor (`PricingPolicyPresenter`).
  for (const forbidden of [
    'name',
    'version',
    'policy_hash',
    'pricing_policy_id',
    'company_id',
    'created_by',
  ]) {
    assert.equal(forbidden in build.payload, false, `${forbidden} não pode ir no corpo`)
  }

  assert.equal(build.payload.default_markup_percent, '25.5000')
  assert.deepEqual(build.payload.item_markups, [
    { catalog_item_id: 15, markup_percent: '45.0000' },
    { catalog_item_id: 18, markup_percent: '30.0000' },
  ])
  assert.deepEqual(build.rowIndexes, [0, 1])
})

test('vazio é ausência de padrão e `0` é decisão (vender pelo custo)', () => {
  const withoutDefault = buildPricingPolicyVersionPayload(pricingPolicyVersionBlankForm())

  assert.equal(withoutDefault.ok, true)
  assert.deepEqual(withoutDefault.payload, { default_markup_percent: null, item_markups: [] })

  const zeroDefault = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '0',
    items: [],
  })

  assert.equal(zeroDefault.ok, true)
  assert.equal(zeroDefault.payload.default_markup_percent, '0')

  // `0` também é override válido — e nunca vira `null`.
  const zeroItem = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '',
    items: [row(15, '0')],
  })

  assert.equal(zeroItem.ok, true)
  assert.deepEqual(zeroItem.payload.item_markups, [{ catalog_item_id: 15, markup_percent: '0' }])
})

test('o texto digitado viaja como está: a escala é do servidor', () => {
  const build = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '10,5',
    items: [row(15, '7,25')],
  })

  assert.equal(build.ok, true)
  // Nada de completar zeros nem arredondar: `decimal(9,4)` é do servidor.
  assert.equal(build.payload.default_markup_percent, '10.5')
  assert.deepEqual(build.payload.item_markups, [{ catalog_item_id: 15, markup_percent: '7.25' }])
})

test('linha vazia é descartada e `rowIndexes` reconduz a âncora à linha da tela', () => {
  const build = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '',
    items: [row(15, '10'), row(null, ''), row(18, '20')],
  })

  assert.equal(build.ok, true)
  assert.deepEqual(
    build.payload.item_markups.map((item) => item.catalog_item_id),
    [15, 18],
  )
  // A linha vazia do meio não entra no corpo: o índice do servidor é o do payload.
  assert.deepEqual(build.rowIndexes, [0, 2])
})

test('erros aparecem na linha certa, não numa faixa genérica', () => {
  const duplicate = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '',
    items: [row(15, '10'), row(15, '12')],
  })

  assert.equal(duplicate.ok, false)
  assert.equal(duplicate.errors['item_markups.1.catalog_item_id'], PRICING_POLICY_CREATE_ITEM_DUPLICATE)
  assert.equal('item_markups.0.catalog_item_id' in duplicate.errors, false)

  const missingItem = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '',
    items: [row(null, '10')],
  })

  assert.equal(missingItem.ok, false)
  assert.equal(missingItem.errors['item_markups.0.catalog_item_id'], PRICING_POLICY_CREATE_ITEM_REQUIRED)

  const missingMarkup = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '',
    items: [row(15, '')],
  })

  assert.equal(missingMarkup.ok, false)
  assert.equal(
    missingMarkup.errors['item_markups.0.markup_percent'],
    PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED,
  )
})

test('item que saiu do catálogo bloqueia a publicação até ser trocado ou removido', () => {
  const build = buildPricingPolicyVersionPayload({
    start: 'copy',
    defaultMarkup: '',
    items: [row(21, '12,5', { removedFromCatalog: true, label: 'Item removido do catálogo · 21' })],
  })

  assert.equal(build.ok, false)
  // O servidor recusaria em `assertItemsBelongToCompany`; a tela antecipa.
  assert.equal(build.errors['item_markups.0.catalog_item_id'], PRICING_POLICY_VERSION_REMOVED_ITEM_BLOCK)

  // Republicar a linha removida com outro id é permitido.
  const replaced = buildPricingPolicyVersionPayload({
    start: 'copy',
    defaultMarkup: '',
    items: [row(15, '12,5')],
  })

  assert.equal(replaced.ok, true)
})

test('markup fora da faixa do contrato é recusado no campo, sem arredondar', () => {
  const scale = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '10,12345',
    items: [],
  })

  assert.equal(scale.ok, false)
  assert.equal(scale.errors.default_markup_percent, PRICING_POLICY_CREATE_MARKUP_SCALE)

  const negative = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '-1',
    items: [row(15, '10')],
  })

  assert.equal(negative.ok, false)
  assert.equal(negative.errors.default_markup_percent, PRICING_POLICY_CREATE_MARKUP_NEGATIVE)
  // Nada é enviado parcialmente: erro em qualquer campo derruba o build inteiro.
  assert.equal('payload' in negative, false)
})



/* -------------------------------------------------------------------------
 * Comparações: o que se perderia ao sair e o que já é igual à origem
 * ---------------------------------------------------------------------- */

test('hasContent: cópia intocada sai sem confirmação, edição pede', () => {
  const source = publishableSource()
  const copy = pricingPolicyVersionCopyForm(source)

  assert.equal(pricingPolicyVersionHasContent(copy, source), false)

  // Mudar o padrão, um item ou remover uma linha é trabalho do gestor.
  assert.equal(pricingPolicyVersionHasContent({ ...copy, defaultMarkup: '26' }, source), true)
  assert.equal(
    pricingPolicyVersionHasContent(
      { ...copy, items: [{ ...copy.items[0], markup: '46' }, copy.items[1]] },
      source,
    ),
    true,
  )
  assert.equal(pricingPolicyVersionHasContent({ ...copy, items: [copy.items[0]] }, source), true)

  // Escrever na versão sem origem também pede confirmação.
  assert.equal(
    pricingPolicyVersionHasContent({ start: 'blank', defaultMarkup: '10', items: [] }, null),
    true,
  )
  assert.equal(pricingPolicyVersionHasContent(pricingPolicyVersionBlankForm(), null), false)
})

test('hasContent conta texto inválido e ignora linha totalmente vazia', () => {
  // `raw:` entra na assinatura: um valor inválido é trabalho e não pode sumir mudo.
  assert.equal(
    pricingPolicyVersionHasContent({ start: 'blank', defaultMarkup: 'abc', items: [] }, null),
    true,
  )
  assert.equal(
    pricingPolicyVersionHasContent(
      { start: 'blank', defaultMarkup: '', items: [row(null, ''), row(null, '  ')] },
      null,
    ),
    false,
  )
})

test('ordem das linhas não muda a assinatura do formulário', () => {
  const source = publishableSource()
  const copy = pricingPolicyVersionCopyForm(source)
  const reversed = { ...copy, items: [...copy.items].reverse() }

  assert.equal(pricingPolicyVersionHasContent(reversed, source), false)
})

test('matchesSource compara regra, não o texto digitado', () => {
  const source = publishableSource()
  const copy = pricingPolicyVersionCopyForm(source)

  assert.equal(pricingPolicyVersionMatchesSource(copy, source), true)

  // `25,5` e `25.5000` são o mesmo markup: a escala é do servidor.
  assert.equal(
    pricingPolicyVersionMatchesSource({ ...copy, defaultMarkup: '25.5' }, source),
    true,
  )
  // Ordem das linhas não é regra.
  assert.equal(
    pricingPolicyVersionMatchesSource({ ...copy, items: [...copy.items].reverse() }, source),
    true,
  )

  // Mudar uma regra deixa de ser igual — e o aviso desaparece.
  assert.equal(
    pricingPolicyVersionMatchesSource({ ...copy, defaultMarkup: '26' }, source),
    false,
  )
  assert.equal(
    pricingPolicyVersionMatchesSource({ ...copy, items: [copy.items[0]] }, source),
    false,
  )
})

test('matchesSource é falso sem origem, com formulário inválido ou linha pendente', () => {
  const source = publishableSource()
  const copy = pricingPolicyVersionCopyForm(source)

  assert.equal(pricingPolicyVersionMatchesSource(copy, null), false)
  // Formulário inválido não tem regra para comparar.
  assert.equal(pricingPolicyVersionMatchesSource({ ...copy, defaultMarkup: 'abc' }, source), false)
  // Origem com item sem override também não fecha comparação (nada a republicar).
  assert.equal(
    pricingPolicyVersionMatchesSource(pricingPolicyVersionCopyForm(SOURCE), SOURCE),
    false,
  )
})

test('hasNoMarkup e countPricingPolicyVersionItems descrevem o envio', () => {
  assert.equal(pricingPolicyVersionHasNoMarkup(pricingPolicyVersionBlankForm()), true)
  assert.equal(
    pricingPolicyVersionHasNoMarkup({ start: 'blank', defaultMarkup: '0', items: [] }),
    false,
  )
  assert.equal(
    pricingPolicyVersionHasNoMarkup({ start: 'blank', defaultMarkup: '', items: [row(15, '10')] }),
    false,
  )

  assert.equal(countPricingPolicyVersionItems(pricingPolicyVersionBlankForm()), 0)
  assert.equal(
    countPricingPolicyVersionItems({
      start: 'blank',
      defaultMarkup: '',
      items: [row(15, '10'), row(null, ''), row(null, '5')],
    }),
    2,
  )
  assert.equal(formatPricingPolicyVersionItemsTitle(2), 'Markups por item (2)')
})


/* -------------------------------------------------------------------------
 * Resultado: `201`, `422` de numeração e falha de rede
 * ---------------------------------------------------------------------- */

const CREATED_ENVELOPE = {
  policy: { id: 7, name: 'Padrão 2026' },
  version: { id: 24, version: 4, policy_hash: 'hash-v4' },
}

test('201 é lido com os dois ids; envelope sem ids não navega', () => {
  const created = readPricingPolicyVersionCreated(CREATED_ENVELOPE)

  assert.equal(created.policyId, 7)
  assert.equal(created.policyName, 'Padrão 2026')
  assert.equal(created.versionId, 24)
  assert.equal(created.versionNumber, 4)
  assert.equal(created.message, null)

  assert.equal(readPricingPolicyVersionCreated(CREATED_ENVELOPE, '  criada  ').message, 'criada')

  // Sem `version` ou com id inválido, a tela não inventa destino (§11.3).
  assert.equal(readPricingPolicyVersionCreated({ policy: { id: 7 } }), null)
  assert.equal(
    readPricingPolicyVersionCreated({ policy: { id: 7 }, version: { id: 0, version: 4 } }),
    null,
  )
  assert.equal(readPricingPolicyVersionCreated(null), null)
})

test('falha sem resposta diz que nada foi publicado', () => {
  const failure = describePricingPolicyVersionFailure(new Error('Network Error'))

  assert.equal(failure.status, null)
  assert.equal(failure.isNetworkError, true)
  assert.equal(failure.isNumberingRace, false)
  assert.equal(failure.message, 'Network Error')
  assert.equal(pricingPolicyVersionFailureText(failure), PRICING_POLICY_VERSION_NETWORK_NOTE)
})

test('422 com errors.version é a corrida de numeração, com frase própria', () => {
  const failure = describePricingPolicyVersionFailure(
    apiError(422, {
      code: 'pricing.policy_version_invalid',
      message: 'The version has already been taken.',
      errors: { version: ['The version has already been taken.'] },
    }),
  )

  assert.equal(failure.status, 422)
  assert.equal(failure.isNumberingRace, true)
  assert.equal(failure.isNetworkError, false)
  assert.deepEqual(failure.errorFields, ['version'])
  // `version` não é campo da tela: a frase é reescrita para a ação do gestor.
  assert.deepEqual(failure.anchors.fields, {})
  assert.deepEqual(failure.anchors.unmapped.map((entry) => entry.key), ['version'])
  assert.equal(pricingPolicyVersionFailureText(failure), PRICING_POLICY_VERSION_NUMBERING_RACE)
})

test('422 sem errors.version não é corrida de numeração', () => {
  const failure = describePricingPolicyVersionFailure(
    apiError(422, {
      code: 'pricing.policy_version_invalid',
      message: 'Dados inválidos.',
      errors: { default_markup_percent: ['Inválido.'] },
    }),
  )

  assert.equal(failure.isNumberingRace, false)
  assert.equal(pricingPolicyVersionFailureText(failure), 'Dados inválidos.')
})


test('422 de campo reancora no índice da linha da tela', () => {
  const build = buildPricingPolicyVersionPayload({
    start: 'blank',
    defaultMarkup: '',
    items: [row(null, ''), row(15, '10'), row(18, '20')],
  })

  assert.deepEqual(build.rowIndexes, [1, 2])

  const failure = describePricingPolicyVersionFailure(
    apiError(422, {
      code: 'pricing.policy_version_invalid',
      message: 'Dados inválidos.',
      errors: {
        'item_markups.0.markup_percent': ['Inválido.'],
        'item_markups.1.catalog_item_id': ['Inválido.'],
      },
    }),
  )

  const mapped = versionFieldErrorsFromFailure(failure, build.rowIndexes)

  assert.equal(mapped['item_markups.1.markup_percent'], 'Inválido.')
  assert.equal(mapped['item_markups.2.catalog_item_id'], 'Inválido.')
  // O índice do servidor não vaza para uma linha que a tela descartou.
  assert.equal('item_markups.0.markup_percent' in mapped, false)
})

test('403 usa o texto do servidor e o fallback pertence a esta tela', () => {
  const forbidden = describePricingPolicyVersionFailure(
    apiError(403, { code: 'authorization.role_denied', message: 'Sem permissão.', errors: {} }),
  )

  assert.equal(forbidden.isForbidden, true)
  assert.equal(forbidden.isNetworkError, false)
  assert.equal(pricingPolicyVersionFailureText(forbidden), 'Sem permissão.')

  // Sem mensagem do servidor, o texto é "criar a nova versão", não "criar a política".
  const unreadable = describePricingPolicyVersionFailure(apiError(500, {}))

  assert.equal(pricingPolicyVersionFailureText(unreadable), PRICING_POLICY_VERSION_ERROR)
  assert.match(PRICING_POLICY_VERSION_ERROR, /nova vers[aã]o/i)
})

