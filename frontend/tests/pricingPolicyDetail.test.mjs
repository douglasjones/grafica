/**
 * SPEC GRAF-COM-B2-DEV-02 — testes do núcleo puro do **detalhe da política**
 * (`lib/pricingPolicyDetail.ts`), cobrindo `CB1-E14` (detalhe + histórico de
 * versões).
 *
 * Rodam em Node puro (`node --test`), como os testes da listagem
 * (`tests/pricingPolicy.test.mjs`): o módulo não importa React nem o serviço de
 * API, e o Node lê o TypeScript direto. O que se prova aqui é o **contrato da
 * tela** — leitura do envelope de `PricingPolicyPresenter::detail()`, seleção de
 * versão por `?version=`, cobertura derivada, classificação de falha e
 * formatação sem arredondar —, não o HTTP real.
 *
 * As fixtures são um recorte fiel do presenter: `policy` + `versions[]` (resumo)
 * + `version` (resumo + `item_markups[]`), com item removido do catálogo
 * (`catalog_item: null`) porque é o caso que a tela precisa mostrar sem quebrar.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE,
  PRICING_POLICY_DETAIL_BACK_LABEL,
  PRICING_POLICY_DETAIL_COPY_FAILED,
  PRICING_POLICY_DETAIL_COPY_OK,
  PRICING_POLICY_DETAIL_ERROR,
  PRICING_POLICY_DETAIL_INCOMPLETE_BADGE,
  PRICING_POLICY_DETAIL_INVALID_VERSION_TEXT,
  PRICING_POLICY_DETAIL_INVALID_VERSION_TITLE,
  PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS,
  PRICING_POLICY_DETAIL_NOT_FOUND_TEXT,
  PRICING_POLICY_DETAIL_NOT_FOUND_TITLE,
  PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE,
  PRICING_POLICY_DETAIL_NO_VERSIONS,
  PRICING_POLICY_DETAIL_ONLY_OVERRIDE_NOTE,
  PRICING_POLICY_DETAIL_OVERRIDE_NOTE,
  PRICING_POLICY_DETAIL_REMOVED_ITEM,
  PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TEXT,
  PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TITLE,
  PRICING_POLICY_DETAIL_ZERO_MARKUP_NOTE,
  blocksWholePage,
  classifyPricingPolicyDetailFailure,
  describePricingPolicyDetailError,
  formatPricingPolicyHashShort,
  formatPricingPolicyItemMarkup,
  formatPricingPolicyItemMarkupsTitle,
  formatPricingPolicyRemovedItem,
  formatPricingPolicyVersionOption,
  formatPricingPolicyVersionsCount,
  isLatestPricingPolicyVersion,
  keepsVersionHistoryVisible,
  latestPricingPolicyVersion,
  pricingPolicyCoverage,
  pricingPolicyDetailFailureCopy,
  pricingPolicyMarkupIsZero,
  pricingPolicyVersionCompleteness,
  pricingPolicyVersionStatusNote,
  readPricingPolicyCatalogItem,
  readPricingPolicyDetail,
  readPricingPolicyItemMarkup,
  readPricingPolicyVersionDetail,
  readPricingPolicyVersionParam,
  sortPricingPolicyVersionsDescending,
} from '../lib/pricingPolicyDetail.ts'

/* -------------------------------------------------------------------------
 * Fixtures — recorte de `PricingPolicyPresenter::detail()`
 *
 * `versionSummary()` → id, version, default_markup_percent, policy_hash,
 * created_at. `versionDetail()` → o resumo + item_markups[] com
 * `catalog_item_id`, `catalog_item` (resumo de §5.3) e `markup_percent`.
 * ---------------------------------------------------------------------- */

const HASH_V3 = 'ab'.repeat(32)
const HASH_V2 = 'cd'.repeat(32)

const ITEM_15 = {
  id: 15,
  code: 'CB-15',
  name: 'Caixa 30 × 20',
  unit: 'unit',
  unit_label: 'Unidade (un)',
  status: 'active',
}

const VERSION_1 = {
  id: 19,
  version: 1,
  default_markup_percent: null,
  policy_hash: 'ef'.repeat(32),
  created_at: '2026-11-01T12:00:00',
}

const VERSION_2 = {
  id: 20,
  version: 2,
  default_markup_percent: '25.5000',
  policy_hash: HASH_V2,
  created_at: '2026-11-05T12:00:00',
}

const VERSION_3 = {
  id: 21,
  version: 3,
  default_markup_percent: '30.0000',
  policy_hash: HASH_V3,
  created_at: '2026-11-12T12:00:00',
}

const DETAIL_ENVELOPE = {
  policy: {
    id: 7,
    name: 'Padrão 2026',
    latest_version: VERSION_3,
    created_at: '2026-11-01T12:00:00',
    updated_at: '2026-11-12T12:00:00',
  },
  // O relacionamento entrega crescente; a tela reordena.
  versions: [VERSION_1, VERSION_2, VERSION_3],
  version: {
    ...VERSION_3,
    item_markups: [
      { catalog_item_id: 15, catalog_item: ITEM_15, markup_percent: '45.0000' },
      { catalog_item_id: 21, catalog_item: null, markup_percent: '12.5000' },
    ],
  },
}

/** Versão exibida com composição controlada, para os testes de cobertura. */
const versionWith = (defaultMarkup, itemMarkups) => ({
  ...VERSION_3,
  default_markup_percent: defaultMarkup,
  item_markups: itemMarkups,
})

const overrideRow = (catalogItemId, markup) => ({
  catalog_item_id: catalogItemId,
  catalog_item: { ...ITEM_15, id: catalogItemId },
  markup_percent: markup,
})


/* -------------------------------------------------------------------------
 * Leitura do envelope
 * ---------------------------------------------------------------------- */

test('envelope completo é lido sem perder histórico nem markups por item', () => {
  const detail = readPricingPolicyDetail(DETAIL_ENVELOPE)

  assert.notEqual(detail, null)
  assert.equal(detail.policy.id, 7)
  assert.equal(detail.policy.name, 'Padrão 2026')
  assert.equal(detail.versions.length, 3)
  assert.deepEqual(
    detail.versions.map((version) => version.version),
    [1, 2, 3],
  )

  assert.notEqual(detail.version, null)
  assert.equal(detail.version.version, 3)
  assert.equal(detail.version.default_markup_percent, '30.0000')
  assert.equal(detail.version.policy_hash, HASH_V3)
  assert.equal(detail.version.item_markups.length, 2)
  assert.equal(detail.version.item_markups[0].catalog_item.name, 'Caixa 30 × 20')
  assert.equal(detail.version.item_markups[0].markup_percent, '45.0000')
})

test('item removido do catálogo mantém a linha e o id que identifica a regra', () => {
  const detail = readPricingPolicyDetail(DETAIL_ENVELOPE)
  const removed = detail.version.item_markups[1]

  assert.equal(removed.catalog_item, null)
  assert.equal(removed.catalog_item_id, 21)
  assert.equal(removed.markup_percent, '12.5000')
  assert.equal(
    formatPricingPolicyRemovedItem(removed.catalog_item_id),
    `${PRICING_POLICY_DETAIL_REMOVED_ITEM} · 21`,
  )
})

test('linha sem identidade é descartada, nunca completada', () => {
  assert.equal(readPricingPolicyItemMarkup({ catalog_item_id: '15' }), null)
  assert.equal(readPricingPolicyItemMarkup({ markup_percent: '10.0000' }), null)
  assert.equal(readPricingPolicyItemMarkup(null), null)

  assert.equal(readPricingPolicyCatalogItem({ id: 15 }), null)
  assert.equal(readPricingPolicyCatalogItem({ id: 15, name: '   ' }), null)

  const version = readPricingPolicyVersionDetail({
    ...VERSION_3,
    item_markups: [
      overrideRow(15, '45.0000'),
      { catalog_item_id: 'x' },
      'lixo',
      null,
    ],
  })

  assert.equal(version.item_markups.length, 1)
  assert.equal(version.item_markups[0].catalog_item_id, 15)
})

test('versão sem item_markups lê lista vazia em vez de quebrar', () => {
  const version = readPricingPolicyVersionDetail({ ...VERSION_2, item_markups: 'nada' })

  assert.deepEqual(version.item_markups, [])
})

test('sem política identificável a leitura devolve null (falha, não política vazia)', () => {
  assert.equal(readPricingPolicyDetail(null), null)
  assert.equal(readPricingPolicyDetail({ data: {} }), null)
  assert.equal(readPricingPolicyDetail({ policy: { id: 7, name: '' } }), null)
  assert.equal(readPricingPolicyDetail({ policy: { id: '7', name: 'X' } }), null)
})

test('política sem versão é aceita, mas não inventa versão exibida', () => {
  const detail = readPricingPolicyDetail({
    policy: { id: 9, name: 'Sem histórico', latest_version: null },
    versions: null,
    version: null,
  })

  assert.equal(detail.versions.length, 0)
  assert.equal(detail.version, null)
})

/* -------------------------------------------------------------------------
 * Seleção de versão (`?version=`) e ordenação do histórico
 * ---------------------------------------------------------------------- */

test('?version= vira número só quando é inteiro positivo', () => {
  assert.equal(readPricingPolicyVersionParam(null), null)
  assert.equal(readPricingPolicyVersionParam(undefined), null)
  assert.equal(readPricingPolicyVersionParam(''), null)
  assert.equal(readPricingPolicyVersionParam('   '), null)

  assert.equal(readPricingPolicyVersionParam('3'), 3)
  assert.equal(readPricingPolicyVersionParam(' 3 '), 3)
  assert.equal(readPricingPolicyVersionParam('00012'), 12)
})

test('parâmetro inválido vai cru para o backend responder 422 (nada é aproximado)', () => {
  // A tela não escolhe "a versão mais próxima" nem descarta o parâmetro em
  // silêncio: o valor segue para a camada 1 e a mensagem de campo volta.
  assert.equal(readPricingPolicyVersionParam('0'), '0')
  assert.equal(readPricingPolicyVersionParam('-2'), '-2')
  assert.equal(readPricingPolicyVersionParam('abc'), 'abc')
  assert.equal(readPricingPolicyVersionParam('1.5'), '1.5')
  assert.equal(readPricingPolicyVersionParam('v3'), 'v3')
  assert.equal(readPricingPolicyVersionParam('99999999999999999999'), '99999999999999999999')
})

test('histórico é ordenado do mais novo para o mais antigo sem mutar a entrada', () => {
  const input = [VERSION_1, VERSION_2, VERSION_3]
  const sorted = sortPricingPolicyVersionsDescending(input)

  assert.deepEqual(sorted.map((version) => version.version), [3, 2, 1])
  assert.deepEqual(input.map((version) => version.version), [1, 2, 3])

  const shuffled = sortPricingPolicyVersionsDescending([VERSION_2, { ...VERSION_1, version: 7 }])
  assert.deepEqual(shuffled.map((version) => version.version), [7, 2])
})

test('última versão e marcador da lista lateral vêm do número, não da posição', () => {
  assert.equal(latestPricingPolicyVersion([VERSION_2, VERSION_3, VERSION_1]).id, VERSION_3.id)
  assert.equal(latestPricingPolicyVersion([]), null)

  assert.equal(isLatestPricingPolicyVersion([VERSION_1, VERSION_2, VERSION_3], VERSION_3.id), true)
  assert.equal(isLatestPricingPolicyVersion([VERSION_1, VERSION_2, VERSION_3], VERSION_2.id), false)
  assert.equal(isLatestPricingPolicyVersion([VERSION_1, VERSION_2, VERSION_3], null), false)
  assert.equal(isLatestPricingPolicyVersion([], VERSION_3.id), false)
})



/* -------------------------------------------------------------------------
 * Formatação — apresentação pura, sem arredondar (§8.3, I-2)
 * ---------------------------------------------------------------------- */

test('opção de versão mostra número e data da versão', () => {
  assert.equal(formatPricingPolicyVersionOption(VERSION_3), 'v3 · 12/11/2026')
  assert.equal(formatPricingPolicyVersionOption(VERSION_1), 'v1 · 01/11/2026')
})

test('policy_hash aparece abreviado e o completo fica no title', () => {
  assert.equal(HASH_V3.length, 64)
  assert.equal(formatPricingPolicyHashShort(HASH_V3), 'abababababab…')
  assert.equal(formatPricingPolicyHashShort('abc123'), 'abc123')
  assert.equal(formatPricingPolicyHashShort(''), '—')
  assert.equal(formatPricingPolicyHashShort(null), '—')
})

test('markup da linha mantém 4 casas e a 5ª casa é exibida, não arredondada', () => {
  assert.equal(formatPricingPolicyItemMarkup('45.0000'), '45,0000 %')
  assert.equal(formatPricingPolicyItemMarkup('12.5000'), '12,5000 %')
  assert.equal(formatPricingPolicyItemMarkup('0.0000'), '0,0000 %')
  assert.equal(formatPricingPolicyItemMarkup('1234.5678'), '1.234,5678 %')
  assert.equal(formatPricingPolicyItemMarkup('10.12345'), '10,12345 %')
  assert.equal(formatPricingPolicyItemMarkup(null), '—')
})

test('contadores e títulos carregam plural e número coerentes', () => {
  assert.equal(formatPricingPolicyVersionsCount(0), '0 versões')
  assert.equal(formatPricingPolicyVersionsCount(1), '1 versão')
  assert.equal(formatPricingPolicyVersionsCount(3), '3 versões')
  assert.equal(formatPricingPolicyVersionsCount(Number.NaN), '0 versões')
  assert.equal(formatPricingPolicyVersionsCount(-2), '0 versões')

  assert.equal(formatPricingPolicyItemMarkupsTitle(0), 'Markups por item (0)')
  assert.equal(formatPricingPolicyItemMarkupsTitle(2), 'Markups por item (2)')

  assert.deepEqual(PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS, {
    item: 'Item',
    code: 'Código',
    markup: 'Markup',
  })
})

/* -------------------------------------------------------------------------
 * Cobertura da versão (derivada, nunca calculada)
 * ---------------------------------------------------------------------- */

test('cobertura acompanha o que a versão realmente precifica', () => {
  const defaultOnly = pricingPolicyCoverage(versionWith('30.0000', []))
  assert.equal(defaultOnly.key, 'default-only')
  assert.equal(defaultOnly.pricesSomething, true)
  assert.equal(defaultOnly.note, PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE)

  const withOverrides = pricingPolicyCoverage(
    versionWith('30.0000', [overrideRow(15, '45.0000'), overrideRow(21, '12.5000')]),
  )
  assert.equal(withOverrides.key, 'override-with-default')
  assert.equal(withOverrides.itemMarkups, 2)
  assert.equal(withOverrides.note, PRICING_POLICY_DETAIL_OVERRIDE_NOTE)

  const overrideOnly = pricingPolicyCoverage(versionWith(null, [overrideRow(15, '45.0000')]))
  assert.equal(overrideOnly.key, 'override-only')
  assert.equal(overrideOnly.pricesSomething, true)
  assert.equal(overrideOnly.note, PRICING_POLICY_DETAIL_ONLY_OVERRIDE_NOTE)
})

test('versão sem markup nenhum é declarada como não precificadora', () => {
  const empty = pricingPolicyCoverage(versionWith(null, []))

  assert.equal(empty.key, 'none')
  assert.equal(empty.itemMarkups, 0)
  assert.equal(empty.pricesSomething, false)
  assert.equal(empty.note, PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE)
})

test('sem versão exibida a cobertura é "nenhuma" — não um zero improvisado', () => {
  const none = pricingPolicyCoverage(null)

  assert.equal(none.key, 'none')
  assert.equal(none.pricesSomething, false)
  assert.equal(none.note, PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE)
})

test('0 % é markup legítimo (vender pelo custo), não ausência de valor', () => {
  assert.equal(pricingPolicyMarkupIsZero('0.0000'), true)
  assert.equal(pricingPolicyMarkupIsZero('0'), true)
  assert.equal(pricingPolicyMarkupIsZero('0,0000'), true)
  assert.equal(pricingPolicyMarkupIsZero('0.0001'), false)
  assert.equal(pricingPolicyMarkupIsZero('30.0000'), false)
  assert.equal(pricingPolicyMarkupIsZero(null), false)
  assert.equal(pricingPolicyMarkupIsZero(''), false)
  assert.equal(pricingPolicyMarkupIsZero('abc'), false)

  const zero = pricingPolicyCoverage(versionWith('0.0000', []))
  assert.equal(zero.key, 'default-only')
  assert.equal(zero.pricesSomething, true)
})

test('situação da versão usa o mesmo vocabulário da listagem', () => {
  assert.equal(pricingPolicyVersionCompleteness(VERSION_3).key, 'complete')
  assert.equal(pricingPolicyVersionCompleteness(VERSION_1).key, 'incomplete')
  assert.equal(pricingPolicyVersionCompleteness(null).key, 'unknown')

  assert.equal(pricingPolicyVersionStatusNote(VERSION_3), pricingPolicyVersionCompleteness(VERSION_3).note)
  assert.equal(pricingPolicyVersionStatusNote(VERSION_1), PRICING_POLICY_DETAIL_INCOMPLETE_BADGE)
  assert.equal(pricingPolicyVersionStatusNote(null), pricingPolicyVersionCompleteness(null).note)
})


/* -------------------------------------------------------------------------
 * Falha de leitura: classificação pelo envelope, não pelo texto (§8.2/§8.4)
 * ---------------------------------------------------------------------- */

/** Erro no formato que o interceptor do `api.ts` entrega ao `catch`. */
const apiError = (status, data, message = '') => ({ response: { status, data }, message })

test('a âncora de erro separa "versão não existe" de "política não existe"', () => {
  assert.equal(
    classifyPricingPolicyDetailFailure(describePricingPolicyDetailError(apiError(403, {})).info),
    'forbidden',
  )
  assert.equal(
    classifyPricingPolicyDetailFailure(describePricingPolicyDetailError(apiError(404, {})).info),
    'policy-not-found',
  )
  assert.equal(
    classifyPricingPolicyDetailFailure(
      describePricingPolicyDetailError(
        apiError(404, { code: 'configuration.policy_not_found', errors: { version: ['x'] } }),
      ).info,
    ),
    'version-not-found',
  )
  assert.equal(
    classifyPricingPolicyDetailFailure(
      describePricingPolicyDetailError(apiError(422, { errors: { version: ['Informe um número.'] } }))
        .info,
    ),
    'invalid-version',
  )
  assert.equal(
    classifyPricingPolicyDetailFailure(
      describePricingPolicyDetailError(apiError(422, { errors: { name: ['x'] } })).info,
    ),
    'other',
  )
  assert.equal(
    classifyPricingPolicyDetailFailure(describePricingPolicyDetailError(new Error('rede')).info),
    'other',
  )
})

test('404/403 derrubam a página inteira; falha de versão mantém o histórico', () => {
  assert.equal(blocksWholePage('policy-not-found'), true)
  assert.equal(blocksWholePage('forbidden'), true)
  assert.equal(blocksWholePage('version-not-found'), false)
  assert.equal(blocksWholePage('invalid-version'), false)
  assert.equal(blocksWholePage('other'), false)

  assert.equal(keepsVersionHistoryVisible('version-not-found'), true)
  assert.equal(keepsVersionHistoryVisible('invalid-version'), true)
  assert.equal(keepsVersionHistoryVisible('other'), true)
  assert.equal(keepsVersionHistoryVisible('policy-not-found'), false)
  assert.equal(keepsVersionHistoryVisible('forbidden'), false)

  // Uma falha ou derruba a página, ou mantém o histórico — nunca as duas coisas.
  for (const failure of ['forbidden', 'policy-not-found', 'version-not-found', 'invalid-version', 'other']) {
    assert.notEqual(blocksWholePage(failure), keepsVersionHistoryVisible(failure))
  }
})

test('a mensagem do servidor vem primeiro; o texto da tela é reserva', () => {
  // `404` sem corpo: o texto que sobra em `info.message` é o do transporte
  // (`Request failed with status code 404`), não do contrato — não vai à tela.
  const transportError = Object.assign(new Error('Request failed with status code 404'), {
    response: { status: 404, data: {} },
  })
  const transportOnly = describePricingPolicyDetailError(transportError).info
  assert.equal(transportOnly.code, null)
  assert.equal(transportOnly.message, 'Request failed with status code 404')

  const notFoundCopy = pricingPolicyDetailFailureCopy('policy-not-found', transportOnly)
  assert.equal(notFoundCopy.title, PRICING_POLICY_DETAIL_NOT_FOUND_TITLE)
  assert.equal(notFoundCopy.text, PRICING_POLICY_DETAIL_NOT_FOUND_TEXT)

  // Com envelope (`code` presente) a mensagem do servidor é mostrada.
  const fromEnvelope = describePricingPolicyDetailError(
    apiError(404, {
      code: 'configuration.policy_not_found',
      message: 'Política 7 não existe.',
      errors: { version: ['A versão informada não existe.'] },
    }),
  )
  assert.equal(fromEnvelope.failure, 'version-not-found')

  const envelopeCopy = pricingPolicyDetailFailureCopy(fromEnvelope.failure, fromEnvelope.info)
  assert.equal(envelopeCopy.title, PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TITLE)
  assert.equal(envelopeCopy.text, 'Política 7 não existe.')

  const invalidVersion = pricingPolicyDetailFailureCopy('invalid-version', {
    ...transportOnly,
    status: 422,
    code: 'validation.failed',
    message: '   ',
  })
  assert.equal(invalidVersion.title, PRICING_POLICY_DETAIL_INVALID_VERSION_TITLE)
  assert.equal(invalidVersion.text, PRICING_POLICY_DETAIL_INVALID_VERSION_TEXT)

  // `403` não confirma existência de recurso de outra empresa (§8.6).
  assert.deepEqual(
    pricingPolicyDetailFailureCopy('forbidden', transportOnly),
    pricingPolicyDetailFailureCopy('policy-not-found', transportOnly),
  )

  const other = pricingPolicyDetailFailureCopy('other', { ...transportOnly, status: null })
  assert.equal(other.title, PRICING_POLICY_DETAIL_ERROR)
  assert.equal(other.text, PRICING_POLICY_DETAIL_ERROR)

  // Envelope ilegível (`null`) não derruba a copy.
  assert.equal(pricingPolicyDetailFailureCopy('other', null).text, PRICING_POLICY_DETAIL_ERROR)
})

/* -------------------------------------------------------------------------
 * Vocabulário: nada de promessa que a tela não cumpre (CA-UX-12, P-B1-23)
 * ---------------------------------------------------------------------- */

test('copy não promete vigência, ativação, exclusão nem ação de escrita', () => {
  const copy = [
    PRICING_POLICY_DETAIL_BACK_LABEL,
    PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE,
    PRICING_POLICY_DETAIL_COPY_FAILED,
    PRICING_POLICY_DETAIL_COPY_OK,
    PRICING_POLICY_DETAIL_INCOMPLETE_BADGE,
    PRICING_POLICY_DETAIL_INVALID_VERSION_TEXT,
    PRICING_POLICY_DETAIL_INVALID_VERSION_TITLE,
    PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE,
    PRICING_POLICY_DETAIL_NO_VERSIONS,
    PRICING_POLICY_DETAIL_NOT_FOUND_TEXT,
    PRICING_POLICY_DETAIL_NOT_FOUND_TITLE,
    PRICING_POLICY_DETAIL_ONLY_OVERRIDE_NOTE,
    PRICING_POLICY_DETAIL_OVERRIDE_NOTE,
    PRICING_POLICY_DETAIL_REMOVED_ITEM,
    PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TEXT,
    PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TITLE,
    PRICING_POLICY_DETAIL_ZERO_MARKUP_NOTE,
  ]

  assert.equal(PRICING_POLICY_DETAIL_BACK_LABEL, 'Voltar para a precificação')

  for (const text of copy) {
    // Nenhuma promessa de estado "vigente"/"em vigor" (o preço guarda a versão).
    assert.doesNotMatch(text, /pol[ií]tica vigente|vers[aã]o vigente|vers[aã]o em vigor/i)
    // Nenhuma ação de escrita oferecida por texto.
    assert.doesNotMatch(text, /excluir|desativar|ativar a|salvar/i)
    // Nenhum botão de criação — a ação de `CB1-E16` é um link para a tela, não copy.
    assert.doesNotMatch(text, /\[?\+ ?(Nova versão|Nova pol[ií]tica)/)
  }

  assert.doesNotMatch(PRICING_POLICY_DETAIL_INCOMPLETE_BADGE, /pronta? para c[aá]lculo/i)
})

