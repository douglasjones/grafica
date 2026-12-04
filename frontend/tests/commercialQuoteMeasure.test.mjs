/**
 * Pacote 1B (commit 1) — medida da linha no contrato da tela de orçamento.
 *
 * O Pacote 1A publicou a medida **efetiva** da linha no envelope do item
 * (`width_m`, `height_m`, `area_m2`, `measure_source`) e passou a aceitar
 * `width_m`/`height_m` na inclusão. Este arquivo prova o lado da tela:
 *
 *  - leitura dos quatro campos publicados, sem inferir procedência;
 *  - espelho de `StoreQuoteItemRequest` para o **par** declarado na linha
 *    (ambas ou nenhuma, `MEASURE_PATTERN`, maior que zero, vírgula pt-BR);
 *  - corpo do `POST`: quatro chaves quando a linha não declara medida, seis
 *    quando declara;
 *  - formatação pt-BR sem recálculo (a área vem do motor, nunca é derivada).
 *
 * Node puro (`node --test`), como os demais testes de `lib/`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  QUOTE_COLUMNS,
  QUOTE_ITEM_HEIGHT_LABEL,
  QUOTE_ITEM_MEASURE_HINT,
  QUOTE_ITEM_MEASURE_LEGEND,
  QUOTE_ITEM_MEASURE_REFERENCE_EMPTY,
  QUOTE_ITEM_MEASURE_REFERENCE_NONE,
  QUOTE_ITEM_MEASURE_REFERENCE_PARTIAL,
  QUOTE_ITEM_MEASURE_REFERENCE_WITH,
  QUOTE_ITEM_MEASURE_REFERENCE_WITH_AREA,
  QUOTE_ITEM_WIDTH_LABEL,
  QUOTE_MEASURE_ABSENT,
  QUOTE_MEASURE_CELL_NOTE,
  QUOTE_MEASURE_CONFIGURATION_LABEL,
  QUOTE_MEASURE_INVALID,
  QUOTE_MEASURE_LINE_LABEL,
  QUOTE_MEASURE_NONE_LABEL,
  QUOTE_MEASURE_PAIR_REQUIRED,
  QUOTE_MEASURE_PATTERN,
  QUOTE_MEASURE_SOURCE_CONFIGURATION,
  QUOTE_MEASURE_SOURCE_LINE,
  QUOTE_MEASURE_SOURCE_NONE,
  QUOTE_MEASURE_ZERO,
  buildQuoteItemPayload,
  formatQuoteMeasure,
  quoteConfigurationMeasureReference,
  quoteMeasureAreaLabel,
  quoteMeasureFromInput,
  quoteMeasureLabel,
  quoteMeasureProvenanceNote,
  quoteMeasureSourceLabel,
  readCommercialQuoteItem,
  readQuoteMeasureProvenance,
} from '../lib/commercialQuote.ts'

/* -------------------------------------------------------------------------
 * Fixtures — item como o `QuotePresenter::itemToArray` publica após o 1A
 * ---------------------------------------------------------------------- */

const ITEM_RAW = {
  id: 41,
  catalog_item_id: 7,
  quote_item_configuration_id: 12,
  quote_item_cost_snapshot_id: 88,
  quote_item_price_snapshot_id: 91,
  quantity: '1000.0000',
  width_m: '0.9000',
  height_m: '0.5000',
  area_m2: '0.4500',
  measure_source: 'line',
  cost_hash: 'c1a4',
  price_hash: 'p9f2',
  pricing_policy_version_id: 3,
  markup_percent: '12.5000',
  markup_source: 'policy',
  total_price: '1180.50',
  unit_price: '1.180500',
  commercial_unit_price: '1.1805',
}

/* -------------------------------------------------------------------------
 * Leitura — a medida vem pronta do snapshot
 * ---------------------------------------------------------------------- */

test('readCommercialQuoteItem: medida da linha é lida como o snapshot publicou', () => {
  const item = readCommercialQuoteItem(ITEM_RAW)

  assert.notEqual(item, null)
  assert.equal(item.width_m, '0.9000')
  assert.equal(item.height_m, '0.5000')
  assert.equal(item.area_m2, '0.4500')
  assert.equal(item.measure_source, QUOTE_MEASURE_SOURCE_LINE)
})

test('readCommercialQuoteItem: snapshot antigo sem as chaves não inventa procedência', () => {
  const item = readCommercialQuoteItem({
    ...ITEM_RAW,
    width_m: undefined,
    height_m: undefined,
    area_m2: undefined,
    measure_source: undefined,
  })

  assert.notEqual(item, null)
  assert.equal(item.width_m, null)
  assert.equal(item.height_m, null)
  assert.equal(item.area_m2, null)
  // O apresentador devolve `configuration` para snapshot legado; a tela repete.
  assert.equal(item.measure_source, QUOTE_MEASURE_SOURCE_CONFIGURATION)
})

test('readCommercialQuoteItem: composição sem medida publica `none` e dimensões nulas', () => {
  const item = readCommercialQuoteItem({
    ...ITEM_RAW,
    width_m: null,
    height_m: null,
    area_m2: null,
    measure_source: QUOTE_MEASURE_SOURCE_NONE,
  })

  assert.notEqual(item, null)
  assert.equal(item.measure_source, QUOTE_MEASURE_SOURCE_NONE)
  assert.equal(quoteMeasureLabel(item), QUOTE_MEASURE_ABSENT)
})

/* -------------------------------------------------------------------------
 * Formatação — pt-BR, sem recálculo
 * ---------------------------------------------------------------------- */

test('formatQuoteMeasure: quatro casas do contrato, sem zero à direita', () => {
  assert.equal(formatQuoteMeasure('0.9000'), '0,9')
  assert.equal(formatQuoteMeasure('0.4500'), '0,45')
  assert.equal(formatQuoteMeasure('1.0000'), '1')
  assert.equal(formatQuoteMeasure(0.0001), '0,0001')
  assert.equal(formatQuoteMeasure(null), '—')
  assert.equal(formatQuoteMeasure(undefined), '—')
})

test('quoteMeasureLabel: largura × altura efetivas; meio publicada não vira medida', () => {
  assert.equal(quoteMeasureLabel({ width_m: '0.9000', height_m: '0.5000' }), '0,9 × 0,5 m')
  assert.equal(quoteMeasureLabel({ width_m: null, height_m: null }), QUOTE_MEASURE_ABSENT)
  assert.equal(quoteMeasureLabel({ width_m: '0.9000', height_m: null }), QUOTE_MEASURE_ABSENT)
})

test('quoteMeasureAreaLabel: área do motor com unidade, sem derivar nada', () => {
  assert.equal(quoteMeasureAreaLabel('0.4500'), '0,45 m²')
  assert.equal(quoteMeasureAreaLabel('12.0000'), '12 m²')
  assert.equal(quoteMeasureAreaLabel(null), '—')
})

test('quoteMeasureSourceLabel: os três valores do resolvedor e o desconhecido cru', () => {
  assert.equal(quoteMeasureSourceLabel(QUOTE_MEASURE_SOURCE_LINE), QUOTE_MEASURE_LINE_LABEL)
  assert.equal(
    quoteMeasureSourceLabel(QUOTE_MEASURE_SOURCE_CONFIGURATION),
    QUOTE_MEASURE_CONFIGURATION_LABEL,
  )
  assert.equal(quoteMeasureSourceLabel(QUOTE_MEASURE_SOURCE_NONE), QUOTE_MEASURE_NONE_LABEL)
  assert.equal(quoteMeasureSourceLabel('snapshot_v2'), 'snapshot_v2')
  assert.equal(quoteMeasureSourceLabel(null), '—')
})

test('vocabulário: rótulos do formulário em pt-BR', () => {
  assert.equal(QUOTE_ITEM_WIDTH_LABEL, 'Largura (m)')
  assert.equal(QUOTE_ITEM_HEIGHT_LABEL, 'Altura (m)')
  // TAREFA 15: a tela fala em **produto**; em branco, a medida é a do produto.
  assert.match(QUOTE_ITEM_MEASURE_HINT, /medida do produto/)
})

/*
 * TAREFA 15 — a medida do item saiu de "Ver detalhes" e virou bloco do próprio
 * formulário. O rótulo do bloco deixou de poder contar com o contexto do painel
 * (que agora só tem a tabela de preço), então passa a nomear o que são os
 * campos e a dizer que são opcionais.
 */
test('vocabulário: bloco de medida se nomeia sozinho fora dos detalhes', () => {
  assert.equal(QUOTE_ITEM_MEASURE_LEGEND, 'Medidas (opcional)')

  // O rótulo diz "medidas" (plural) e "(opcional)" — as duas informações que o
  // painel dava pelo contexto e que o formulário não dá.
  assert.match(QUOTE_ITEM_MEASURE_LEGEND, /^Medidas\b/)
  assert.match(QUOTE_ITEM_MEASURE_LEGEND, /\(opcional\)$/)

  // E não promete obrigatoriedade: é opcional por contrato (par ou nenhuma).
  assert.doesNotMatch(QUOTE_ITEM_MEASURE_LEGEND, /obrigat/i)
})

/* -------------------------------------------------------------------------
 * Validação — espelho de `required_with` + `MEASURE_PATTERN` + `gt:0`
 * ---------------------------------------------------------------------- */

test('quoteMeasureFromInput: as duas em branco é o caso legítimo de não declarar', () => {
  assert.deepEqual(quoteMeasureFromInput('', ''), { width: null, height: null, error: null })
  assert.deepEqual(quoteMeasureFromInput('   ', '  '), { width: null, height: null, error: null })
})

test('quoteMeasureFromInput: par incompleto é recusado nas duas direções', () => {
  assert.deepEqual(quoteMeasureFromInput('0.9', ''), {
    width: null,
    height: null,
    error: QUOTE_MEASURE_PAIR_REQUIRED,
  })
  assert.deepEqual(quoteMeasureFromInput('', '0.5'), {
    width: null,
    height: null,
    error: QUOTE_MEASURE_PAIR_REQUIRED,
  })
})

test('quoteMeasureFromInput: vírgula pt-BR é normalizada e o par sai em 4 casas', () => {
  assert.deepEqual(quoteMeasureFromInput('0,9', '0,5'), {
    width: '0.9000',
    height: '0.5000',
    error: null,
  })
  assert.deepEqual(quoteMeasureFromInput(' 1,25 ', ' 2 '), {
    width: '1.2500',
    height: '2.0000',
    error: null,
  })
})

test('quoteMeasureFromInput: zero não é medida', () => {
  assert.deepEqual(quoteMeasureFromInput('0', '0.5'), {
    width: null,
    height: null,
    error: QUOTE_MEASURE_ZERO,
  })
  assert.deepEqual(quoteMeasureFromInput('0.9', '0.0000'), {
    width: null,
    height: null,
    error: QUOTE_MEASURE_ZERO,
  })
})

test('quoteMeasureFromInput: formato fora de `MEASURE_PATTERN` é recusado', () => {
  for (const candidate of ['1234567', '0.90001', '-0.9', '1e3', '1.000,5', 'abc', '.5']) {
    assert.deepEqual(
      quoteMeasureFromInput(candidate, '0.5'),
      { width: null, height: null, error: QUOTE_MEASURE_INVALID },
      `aceitou ${candidate}`,
    )
  }
})

test('QUOTE_MEASURE_PATTERN: aceita os limites do contrato e recusa o resto', () => {
  for (const candidate of ['1', '123456', '0.0001', '123456.9999']) {
    assert.equal(QUOTE_MEASURE_PATTERN.test(candidate), true, `recusou ${candidate}`)
  }
  // `0` casa o padrão e é recusado pela regra de maior-que-zero (teste acima).
  for (const candidate of ['1234567', '0.00001', '1.', '.1', '1,5']) {
    assert.equal(QUOTE_MEASURE_PATTERN.test(candidate), false, `aceitou ${candidate}`)
  }
})

/* -------------------------------------------------------------------------
 * Corpo do POST — quatro chaves, ou seis quando a linha declara medida
 * ---------------------------------------------------------------------- */

test('buildQuoteItemPayload: sem medida declarada envia exatamente as quatro chaves', () => {
  const payload = buildQuoteItemPayload({
    configurationId: 12,
    catalogItemId: 7,
    quantity: '1000',
    pricingPolicyVersionId: 3,
  })

  assert.deepEqual(Object.keys(payload).sort(), [
    'catalog_item_id',
    'pricing_policy_version_id',
    'quantity',
    'quote_item_configuration_id',
  ])
  assert.equal('width_m' in payload, false)
  assert.equal('height_m' in payload, false)
})

test('buildQuoteItemPayload: medida declarada entra em par e normalizada', () => {
  const payload = buildQuoteItemPayload({
    configurationId: 12,
    catalogItemId: 7,
    quantity: '1000',
    pricingPolicyVersionId: 3,
    measures: { width: '0.9000', height: '0.5000' },
  })

  assert.deepEqual(payload, {
    quote_item_configuration_id: 12,
    catalog_item_id: 7,
    quantity: '1000',
    pricing_policy_version_id: 3,
    width_m: '0.9000',
    height_m: '0.5000',
  })
})

test('buildQuoteItemPayload: `measures: null` é ausência, não par vazio', () => {
  const payload = buildQuoteItemPayload({
    configurationId: 12,
    catalogItemId: 7,
    quantity: '1000',
    pricingPolicyVersionId: null,
    measures: null,
  })

  assert.deepEqual(payload, {
    quote_item_configuration_id: 12,
    catalog_item_id: 7,
    quantity: '1000',
  })
})

/* -------------------------------------------------------------------------
 * Texto de referência do formulário — o que o produto traz de medida
 * ---------------------------------------------------------------------- */

test('quoteConfigurationMeasureReference: sem produto escolhido, pede a escolha', () => {
  assert.equal(quoteConfigurationMeasureReference(null), QUOTE_ITEM_MEASURE_REFERENCE_EMPTY)
  assert.equal(
    quoteConfigurationMeasureReference(null),
    'Escolha o produto para ver a medida cadastrada.',
  )
})

test('quoteConfigurationMeasureReference: medida completa sai pt-BR e com a área publicada', () => {
  const text = quoteConfigurationMeasureReference({
    id: 12,
    width_m: '0.9000',
    height_m: '0.5000',
    area_m2: '0.4500',
  })

  assert.equal(
    text,
    'O produto #12 traz 0,9 × 0,5 m (0,45 m²); a medida informada aqui a substitui.',
  )
})

test('quoteConfigurationMeasureReference: sem área, o texto não inventa parênteses', () => {
  assert.equal(
    quoteConfigurationMeasureReference({
      id: 12,
      width_m: '0.9000',
      height_m: '0.5000',
      area_m2: null,
    }),
    'O produto #12 traz 0,9 × 0,5 m; a medida informada aqui a substitui.',
  )
})

test('quoteConfigurationMeasureReference: produto sem medida avisa o risco, sem prometer recusa', () => {
  const withoutMeasure = quoteConfigurationMeasureReference({
    id: 12,
    width_m: null,
    height_m: null,
    area_m2: null,
  })

  assert.equal(
    withoutMeasure,
    'O produto #12 não tem medida informada. Se o custo deste item depender de área, informe largura e altura.',
  )

  // O aviso continua antes do clique e diz o que fazer…
  assert.ok(withoutMeasure.includes('informe largura e altura'))

  // …mas de forma **condicional**: `requireArea()` só roda para regra com
  // `measure_field`, então "é recusada" sem o "se" seria falso para item cujo
  // custo não depende de geometria.
  assert.ok(withoutMeasure.includes('Se o custo deste item depender de área'))
  assert.ok(!withoutMeasure.includes('recusada'))

  assert.ok(QUOTE_ITEM_MEASURE_REFERENCE_NONE.includes('{id}'))
  assert.ok(QUOTE_ITEM_MEASURE_REFERENCE_NONE.includes('Se o custo deste item depender de área'))
})

test('quoteConfigurationMeasureReference: medida meio publicada é dita incompleta, não ausente', () => {
  const halfWidth = quoteConfigurationMeasureReference({
    id: 12,
    width_m: '0.9000',
    height_m: null,
    area_m2: null,
  })

  // Nomeia **qual** dimensão falta; não repete "não tem medida", que seria
  // impreciso com uma das duas declarada.
  assert.equal(
    halfWidth,
    'O produto #12 tem medida incompleta: largura informada e altura em falta, então a área não é calculada. Se o custo deste item depender de área, informe largura e altura.',
  )
  assert.ok(halfWidth.includes('altura em falta'))
  assert.ok(!halfWidth.includes('não tem medida informada'))

  const halfHeight = quoteConfigurationMeasureReference({
    id: 12,
    width_m: null,
    height_m: '0.5000',
    area_m2: null,
  })

  assert.ok(halfHeight.includes('altura informada'))
  assert.ok(halfHeight.includes('largura em falta'))
  assert.ok(QUOTE_ITEM_MEASURE_REFERENCE_PARTIAL.includes('{id}'))
  assert.ok(QUOTE_ITEM_MEASURE_REFERENCE_PARTIAL.includes('{informed}'))
  assert.ok(QUOTE_ITEM_MEASURE_REFERENCE_PARTIAL.includes('{missing}'))

  // Valor vazio é ausência: o contrato devolve `null`, mas a tela não pode
  // imprimir "largura informada" para uma string em branco.
  assert.equal(
    quoteConfigurationMeasureReference({
      id: 12,
      width_m: '',
      height_m: null,
      area_m2: null,
    }),
    quoteConfigurationMeasureReference({ id: 12, width_m: null, height_m: null, area_m2: null }),
  )
})

test('QUOTE_COLUMNS: a medida tem coluna própria e a nota aponta o cálculo do item', () => {
  assert.equal(QUOTE_COLUMNS.measure, 'Medidas')
  assert.ok(QUOTE_MEASURE_CELL_NOTE.includes('cálculo deste item'))
  assert.ok(QUOTE_MEASURE_CELL_NOTE.includes('Medida usada'))
})


/* -------------------------------------------------------------------------
 * Pacote 1B (commit 4) — procedência da medida no **mesmo** orçamento
 *
 * Um rascunho pode ter duas linhas da mesma configuração: uma que declarou a
 * própria medida e outra que herdou a da configuração. A coluna Medida mostra
 * a origem por linha (`measure_source` do snapshot); o resumo existe para a
 * tela não deixar o operador concluir que as duas medem igual.
 * ---------------------------------------------------------------------- */

const itemRaw = (overrides) => readCommercialQuoteItem({ ...ITEM_RAW, ...overrides })

test('readQuoteMeasureProvenance: duas linhas com origens diferentes no mesmo orçamento', () => {
  const ownMeasure = itemRaw({ id: 41, measure_source: QUOTE_MEASURE_SOURCE_LINE })
  const inherited = itemRaw({
    id: 42,
    measure_source: QUOTE_MEASURE_SOURCE_CONFIGURATION,
    width_m: '1.2000',
    height_m: '2.0000',
    area_m2: '2.4000',
  })

  const provenance = readQuoteMeasureProvenance([ownMeasure, inherited])

  assert.deepEqual(provenance, {
    total: 2,
    line: 1,
    configuration: 1,
    none: 0,
    other: 0,
    mixed: true,
  })

  // Frase única e determinística: a mistura é dita antes da contagem.
  assert.equal(
    quoteMeasureProvenanceNote(provenance),
    'Este orçamento mistura medida informada e medida do produto. Medidas nas linhas: 1 com medida informada · 1 com a medida do produto.',
  )

  // A origem continua legível **por linha**, que é o que a coluna mostra.
  assert.equal(quoteMeasureSourceLabel(ownMeasure.measure_source), QUOTE_MEASURE_LINE_LABEL)
  assert.equal(
    quoteMeasureSourceLabel(inherited.measure_source),
    QUOTE_MEASURE_CONFIGURATION_LABEL,
  )
  assert.equal(quoteMeasureAreaLabel(ownMeasure.area_m2), '0,45 m²')
  assert.equal(quoteMeasureAreaLabel(inherited.area_m2), '2,4 m²')
})


test('readQuoteMeasureProvenance: uma origem só não é mistura', () => {
  const allInherited = readQuoteMeasureProvenance([
    itemRaw({ id: 41, measure_source: QUOTE_MEASURE_SOURCE_CONFIGURATION }),
    itemRaw({ id: 42, measure_source: QUOTE_MEASURE_SOURCE_CONFIGURATION }),
  ])

  assert.equal(allInherited.mixed, false)
  assert.equal(allInherited.configuration, 2)
  assert.equal(
    quoteMeasureProvenanceNote(allInherited),
    'Medidas nas linhas: 2 com a medida do produto.',
  )

  const allOwn = readQuoteMeasureProvenance([
    itemRaw({ id: 41, measure_source: QUOTE_MEASURE_SOURCE_LINE }),
  ])

  assert.equal(allOwn.mixed, false)
  assert.equal(
    quoteMeasureProvenanceNote(allOwn),
    'Medidas nas linhas: 1 com medida informada.',
  )
})

test('readQuoteMeasureProvenance: sem medida e origem desconhecida são contadas à parte', () => {
  const provenance = readQuoteMeasureProvenance([
    itemRaw({
      id: 41,
      measure_source: QUOTE_MEASURE_SOURCE_NONE,
      width_m: null,
      height_m: null,
      area_m2: null,
    }),
    itemRaw({ id: 42, measure_source: 'snapshot_v2' }),
  ])

  assert.equal(provenance.none, 1)
  assert.equal(provenance.other, 1)
  assert.equal(provenance.mixed, false)

  const note = quoteMeasureProvenanceNote(provenance)

  assert.ok(note.includes('1 sem medida'))
  assert.ok(note.includes('1 com origem não reconhecida'))
  // Origem fora do vocabulário nunca é adivinhada: segue crua na coluna.
  assert.equal(quoteMeasureSourceLabel('snapshot_v2'), 'snapshot_v2')
})

test('readQuoteMeasureProvenance: orçamento sem linha não inventa resumo', () => {
  const provenance = readQuoteMeasureProvenance([])

  assert.deepEqual(provenance, {
    total: 0,
    line: 0,
    configuration: 0,
    none: 0,
    other: 0,
    mixed: false,
  })
  assert.equal(quoteMeasureProvenanceNote(provenance), '')
})

