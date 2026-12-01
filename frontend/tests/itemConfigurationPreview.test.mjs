/**
 * SPEC GRAF-COM-B1-F7-H3 — testes do núcleo puro da **prévia de custo** do item
 * comercial (`CB1-E07`, `lib/itemConfigurationPreview.ts`).
 *
 * Rodam em Node puro (`node --test`), sem dependência nova: o módulo não importa
 * React, serviço nem outro `lib` em tempo de execução (a única importação é
 * `import type`, apagada com os tipos), então o Node 22 lê o TypeScript direto.
 *
 * O que se prova aqui é o **contrato do painel** — leitura do envelope de §5.4
 * com lista fechada de chaves (sem `price`/`margin`/`discount`), leitura dos
 * bloqueios do motor, interpretação do `422`/`409`/`403`/`404`, validação local
 * da quantidade espelhando `PreviewItemCostRequest`, default do lote base e
 * formatação de apresentação. O HTTP real é do serviço e do roteiro de navegador.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  PREVIEW_ACTION_BUSY_LABEL,
  PREVIEW_ACTION_HINT,
  PREVIEW_ACTION_LABEL,
  PREVIEW_BLOCKED_CODE,
  PREVIEW_BLOCKED_NOTE,
  PREVIEW_NOT_SALE_PRICE_NOTE,
  PREVIEW_NO_PRICE_NOTE,
  PREVIEW_QUANTITY_PATTERN,
  PREVIEW_STALE_LABEL,
  PREVIEW_STALE_NOTE,
  PREVIEW_TECHNICAL_DETAILS_LABEL,
  PREVIEW_VERSION_NOT_ACTIVE_CODE,
  defaultPreviewQuantity,
  describePreviewError,
  formatPreviewInstant,
  formatPreviewMoney,
  formatPreviewQuantity,
  previewAppliedRuleLabel,
  previewHighlightRows,
  previewHighlightSummary,
  previewIsStale,
  previewMeasuresLabel,
  previewQuantityFromInput,
  previewQuantityWithUnit,
  previewSubstitutionLabel,
  previewTotalRows,
  readCostPreview,
  readPreviewBlockers,
} from '../lib/itemConfigurationPreview.ts'

/**
 * Envelope de `200` derivado do homologado do 04.C1 (`188.1000`, `1030.0000`,
 * `20.0000`, `1238.1000` → `unit_cost 1.238100`) **com campos monetários que a
 * prévia não deve publicar** (`price`, `margin`, `discount`) pendurados de
 * propósito: se algum deles sobreviver, o teste falha.
 */
const readyEnvelope = {
  ready: true,
  status: 'ready',
  blockers: [],
  result: {
    technical_sheet_id: 28,
    technical_sheet_version_id: 32,
    version: 1,
    status: 'active',
    status_label: 'Ativa',
    base_quantity: '1000.0000',
    base_unit: 'unit',
    base_unit_label: 'Unidade (un)',
    quantity: '1000.000000',
    setup_batches: 1,
    commercial_unit: 'unit',
    commercial_unit_label: 'Unidade (un)',
    commercial_unit_factor: '1.000000',
    commercial_quantity: '1000.000000',
    totals: {
      materials: '188.1000',
      time: '1030.0000',
      setup: '20.0000',
      setup_stage: '0.0000',
      setup_resource: '20.0000',
      outsourced: '0.0000',
      total: '1238.1000',
      unit_cost: '1.238100',
    },
    stages: [
      {
        id: 36,
        sequence: 1,
        label: 'Corte · 30 min',
        materials_cost: '188.1000',
        time_cost: '1030.0000',
        setup_cost: '20.0000',
        outsourced_cost: '0.0000',
        total: '1238.1000',
        unit_cost: '1.238100',
        price: '1500.0000',
      },
    ],
    calculated_at: '2026-11-17T13:05:00+00:00',
    price: '1500.0000',
    margin: '0.2000',
    discount: '10.0000',
  },
  composition: {
    configuration_id: 7,
    catalog_item_id: 3,
    technical_sheet_id: 28,
    technical_sheet_version_id: 32,
    applied_rules: [{ code: 'R-LAM', name: 'Laminação', precedence: 2 }],
    substitutions: [
      { stage_sequence: 1, from_material_id: 21, to_material_id: 25, rule_code: 'R-LAM' },
    ],
    measures: { width_m: '1.2000', height_m: '0.8000', area_m2: '0.9600' },
  },
}


test('readCostPreview publica o envelope de §5.4 e descarta chave fora do contrato', () => {
  const preview = readCostPreview(readyEnvelope)

  assert.notEqual(preview, null)
  assert.equal(preview.ready, true)
  assert.equal(preview.status, 'ready')

  const result = preview.result
  assert.notEqual(result, null)

  // Lista fechada: nada de preço, margem ou desconto chega à tela (§7.3).
  assert.equal('price' in result, false)
  assert.equal('margin' in result, false)
  assert.equal('discount' in result, false)
  assert.equal('price' in result.stages[0], false)

  assert.deepEqual(Object.keys(result).sort(), [
    'base_quantity',
    'base_unit',
    'base_unit_label',
    'calculated_at',
    'commercial_quantity',
    'commercial_unit',
    'commercial_unit_factor',
    'commercial_unit_label',
    'quantity',
    'setup_batches',
    'stages',
    'status',
    'status_label',
    'technical_sheet_id',
    'technical_sheet_version_id',
    'totals',
    'version',
  ])

  // Nenhum total é recalculado: os valores saem como strings do servidor.
  assert.equal(result.totals.total, '1238.1000')
  assert.equal(result.totals.unit_cost, '1.238100')
  assert.equal(result.totals.setup_stage, '0.0000')
  assert.equal(result.totals.setup_resource, '20.0000')
  assert.equal(result.setup_batches, 1)
  assert.equal(result.stages.length, 1)
  assert.equal(result.stages[0].total, '1238.1000')
})

test('readCostPreview lê o bloco composition (regras, substituições e medidas)', () => {
  const composition = readCostPreview(readyEnvelope).composition

  assert.notEqual(composition, null)
  assert.equal(composition.configuration_id, 7)
  assert.equal(composition.catalog_item_id, 3)
  assert.deepEqual(composition.applied_rules, [
    { code: 'R-LAM', name: 'Laminação', precedence: 2 },
  ])
  assert.deepEqual(composition.substitutions, [
    { stage_sequence: 1, from_material_id: 21, to_material_id: 25, rule_code: 'R-LAM' },
  ])
  assert.deepEqual(composition.measures, {
    width_m: '1.2000',
    height_m: '0.8000',
    area_m2: '0.9600',
  })
})

test('readCostPreview recusa corpo sem `ready` booleano e aceita `result: null`', () => {
  assert.equal(readCostPreview(null), null)
  assert.equal(readCostPreview('corpo'), null)
  assert.equal(readCostPreview([]), null)
  assert.equal(readCostPreview({}), null)
  assert.equal(readCostPreview({ ready: 'yes' }), null)

  const blocked = readCostPreview({
    ready: false,
    status: 'blocked',
    blockers: [{ code: 'material.zero_cost', message: 'Material sem custo.', path: 'stages.1' }],
    result: null,
    composition: null,
  })

  assert.notEqual(blocked, null)
  assert.equal(blocked.ready, false)
  assert.equal(blocked.result, null)
  assert.equal(blocked.composition, null)
  assert.equal(blocked.blockers.length, 1)
  assert.equal(blocked.blockers[0].code, 'material.zero_cost')
})

test('readPreviewBlockers exige code+message e preserva o caminho do motor', () => {
  const blockers = readPreviewBlockers([
    { code: 'material.zero_cost', message: 'Material sem custo.', path: 'stages.1.materials.0' },
    { code: 'stage.resource_zero_cost', message: 'Recurso sem custo.', path: '', stage_sequence: 2 },
    { code: 'sem.message', path: 'x' },
    { message: 'sem código', path: 'y' },
    null,
    'texto',
    [],
  ])

  assert.equal(blockers.length, 2)
  assert.deepEqual(blockers[0], {
    code: 'material.zero_cost',
    message: 'Material sem custo.',
    path: 'stages.1.materials.0',
  })
  assert.equal(blockers[1].code, 'stage.resource_zero_cost')
  assert.equal(blockers[1].path, '')
  assert.equal(blockers[1].stage_sequence, 2)

  assert.deepEqual(readPreviewBlockers(undefined), [])
  assert.deepEqual(readPreviewBlockers({ code: 'x' }), [])
})

test('describePreviewError interpreta o 422 cost.blocked com os bloqueios do motor', () => {
  const error = describePreviewError({
    response: {
      status: 422,
      data: {
        message: 'O custo do item não pode ser calculado.',
        code: PREVIEW_BLOCKED_CODE,
        errors: {
          calculation_blockers: [
            { code: 'material.zero_cost', message: 'Material sem custo.', path: 'stages.1' },
          ],
        },
      },
    },
  })

  assert.equal(error.status, 422)
  assert.equal(error.code, 'cost.blocked')
  assert.equal(error.message, 'O custo do item não pode ser calculado.')
  assert.equal(error.isBlocked, true)
  assert.equal(error.isForbidden, false)
  assert.equal(error.isNotFound, false)
  assert.equal(error.isVersionNotActive, false)
  assert.equal(error.blockers.length, 1)
  assert.equal(error.blockers[0].code, 'material.zero_cost')
})

test('describePreviewError interpreta o 409 version.not_active', () => {
  const error = describePreviewError({
    response: {
      status: 409,
      data: {
        message: 'A versão da ficha técnica não está ativa.',
        code: PREVIEW_VERSION_NOT_ACTIVE_CODE,
      },
    },
  })

  assert.equal(error.status, 409)
  assert.equal(error.isVersionNotActive, true)
  assert.equal(error.isBlocked, false)
  assert.deepEqual(error.blockers, [])
})

test('describePreviewError marca 403 e 404 sem inventar bloqueio', () => {
  const forbidden = describePreviewError({ response: { status: 403, data: {} } })
  const notFound = describePreviewError({
    response: { status: 404, data: { message: 'Não encontrada.' } },
  })

  assert.equal(forbidden.isForbidden, true)
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.code, null)
  assert.match(forbidden.message, /prévia de custo/)

  assert.equal(notFound.isNotFound, true)
  assert.equal(notFound.message, 'Não encontrada.')
  assert.deepEqual(notFound.blockers, [])
})

test('describePreviewError cai no texto padrão quando o erro não tem resposta HTTP', () => {
  const error = describePreviewError(new Error('falha de rede'))

  assert.equal(error.status, null)
  assert.equal(error.code, null)
  assert.equal(error.message, 'Falha ao calcular a prévia de custo.')
  assert.equal(error.isBlocked, false)
  assert.equal(error.isVersionNotActive, false)
})

test('previewQuantityFromInput espelha as regras de PreviewItemCostRequest', () => {
  assert.deepEqual(previewQuantityFromInput(''), {
    value: null,
    error: 'Informe a quantidade a produzir.',
  })
  assert.deepEqual(previewQuantityFromInput('   '), {
    value: null,
    error: 'Informe a quantidade a produzir.',
  })

  assert.deepEqual(previewQuantityFromInput(' 1000 '), { value: '1000', error: null })
  assert.deepEqual(previewQuantityFromInput('250,5'), { value: '250.5', error: null })
  assert.deepEqual(previewQuantityFromInput('0,0001'), { value: '0.0001', error: null })
  assert.deepEqual(previewQuantityFromInput('1000.5'), { value: '1000.5', error: null })

  // Mais de uma vírgula, mais de 4 casas, mais de 10 dígitos e negativo não são
  // número decimal simples: mesma recusa do `regex` do Request.
  const shape = 'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).'

  assert.deepEqual(previewQuantityFromInput('1.234,5'), { value: null, error: shape })
  assert.deepEqual(previewQuantityFromInput('1.23456'), { value: null, error: shape })
  assert.deepEqual(previewQuantityFromInput('12345678901'), { value: null, error: shape })
  assert.deepEqual(previewQuantityFromInput('-5'), { value: null, error: shape })

  assert.deepEqual(previewQuantityFromInput('0'), {
    value: null,
    error: 'A quantidade deve ser maior que zero.',
  })
  assert.deepEqual(previewQuantityFromInput('0.0000'), {
    value: null,
    error: 'A quantidade deve ser maior que zero.',
  })
})

test('PREVIEW_QUANTITY_PATTERN é o mesmo formato aceito pelo servidor', () => {
  assert.equal(PREVIEW_QUANTITY_PATTERN.test('1000'), true)
  assert.equal(PREVIEW_QUANTITY_PATTERN.test('1000.5'), true)
  assert.equal(PREVIEW_QUANTITY_PATTERN.test('0.0001'), true)
  assert.equal(PREVIEW_QUANTITY_PATTERN.test('1000.00001'), false)
  assert.equal(PREVIEW_QUANTITY_PATTERN.test('1e3'), false)
  assert.equal(PREVIEW_QUANTITY_PATTERN.test(',5'), false)
})


test('defaultPreviewQuantity usa o lote base da versão pinada', () => {
  assert.equal(defaultPreviewQuantity(null), '')
  assert.equal(defaultPreviewQuantity({}), '')
  assert.equal(defaultPreviewQuantity({ technical_sheet: null }), '')
  assert.equal(defaultPreviewQuantity({ technical_sheet: { base_quantity: null } }), '')

  // Zeros à direita não são informação (mesma regra de `decimalToInput`).
  assert.equal(defaultPreviewQuantity({ technical_sheet: { base_quantity: '1000.0000' } }), '1000')
  assert.equal(defaultPreviewQuantity({ technical_sheet: { base_quantity: '1.5000' } }), '1.5')
  assert.equal(defaultPreviewQuantity({ technical_sheet: { base_quantity: '0.0001' } }), '0.0001')
})

test('previewTotalRows segue a ordem do contrato e não soma nada', () => {
  const rows = previewTotalRows(readyEnvelope.result.totals)

  assert.deepEqual(
    rows.map((row) => row.key),
    ['materials', 'time', 'setup', 'outsourced', 'total', 'unit_cost'],
  )
  assert.deepEqual(
    rows.map((row) => row.label),
    ['Materiais', 'Tempo', 'Preparação', 'Terceirizado', 'Total', 'Custo unitário'],
  )
  assert.deepEqual(
    rows.map((row) => row.value),
    ['188,10', '1.030,00', '20,00', '0,00', '1.238,10', '1,2381'],
  )
})

test('formatPreviewMoney e formatPreviewQuantity são só apresentação', () => {
  assert.equal(formatPreviewMoney('1238.1000'), '1.238,10')
  assert.equal(formatPreviewMoney('0.0000'), '0,00')
  assert.equal(formatPreviewMoney(null), '—')
  assert.equal(formatPreviewMoney(undefined), '—')
  assert.equal(formatPreviewMoney(''), '—')

  assert.equal(formatPreviewQuantity('1000.000000'), '1.000')
  assert.equal(formatPreviewQuantity('1.500000'), '1,5')
  assert.equal(formatPreviewQuantity(null), '—')
})

test('previewQuantityWithUnit usa o rótulo do servidor quando existe', () => {
  assert.equal(previewQuantityWithUnit('1000.000000', 'Unidade (un)'), '1.000 Unidade (un)')
  assert.equal(previewQuantityWithUnit('1000.000000', null), '1.000')
  assert.equal(previewQuantityWithUnit(null, 'Unidade (un)'), '— Unidade (un)')
})

test('previewAppliedRuleLabel, previewSubstitutionLabel e previewMeasuresLabel', () => {
  assert.equal(
    previewAppliedRuleLabel({ code: 'R-LAM', name: 'Laminação', precedence: 2 }),
    'R-LAM — Laminação — (precedência 2)',
  )
  assert.equal(previewAppliedRuleLabel({ code: 'R-LAM', name: null, precedence: null }), 'R-LAM')

  assert.equal(
    previewSubstitutionLabel({
      stage_sequence: 1,
      from_material_id: 21,
      to_material_id: 25,
      rule_code: 'R-LAM',
    }),
    'Etapa 1 · material 21 → 25 · regra R-LAM',
  )
  assert.equal(
    previewSubstitutionLabel({
      stage_sequence: null,
      from_material_id: null,
      to_material_id: null,
      rule_code: null,
    }),
    'Etapa · material — → — · sem regra',
  )

  assert.equal(
    previewMeasuresLabel({ width_m: '1.2000', height_m: '0.8000', area_m2: '0.9600' }),
    '1,2 × 0,8 m · área 0,96 m²',
  )
  assert.equal(previewMeasuresLabel(null), '—')
})

test('formatPreviewInstant trata `calculated_at` e valor inválido', () => {
  const formatted = formatPreviewInstant('2026-11-17T13:05:00+00:00')

  assert.match(formatted, /^\d{2}\/\d{2}\/\d{4}/)
  assert.equal(formatPreviewInstant(null), '—')
  assert.equal(formatPreviewInstant('não é data'), '—')
})

test('os textos fixos do painel não prometem preço', () => {
  assert.match(PREVIEW_NO_PRICE_NOTE, /preço|margem/i)
  assert.match(PREVIEW_BLOCKED_NOTE, /bloqueio|pendência/i)
  assert.equal(PREVIEW_BLOCKED_CODE, 'cost.blocked')
  assert.equal(PREVIEW_VERSION_NOT_ACTIVE_CODE, 'version.not_active')
})

/* -------------------------------------------------------------------------
 * W2 (GRAF-UX-COM-B1-IMP-02) — a prévia como leitura explícita, nunca automática
 *
 * O painel deixou de calcular sozinho: existe uma ação ("Consultar custo"), o
 * resultado é marcado como anterior quando o contexto muda e os números
 * aparecem em destaques. Nada disso soma, arredonda ou deriva valor.
 * ---------------------------------------------------------------------- */

test('W2-7: a consulta é uma ação explícita e o resultado tem estado próprio', () => {
  assert.equal(PREVIEW_ACTION_LABEL, 'Consultar custo')
  assert.equal(PREVIEW_ACTION_BUSY_LABEL, 'Consultando...')
  assert.match(PREVIEW_ACTION_HINT, /não recalcula/i)
  assert.match(PREVIEW_ACTION_HINT, /explicita|explícita/i)

  // O aviso de resultado anterior nomeia a ação que o resolve.
  assert.equal(PREVIEW_STALE_LABEL, 'Resultado anterior')
  assert.match(PREVIEW_STALE_NOTE, /Consultar custo|consulte o custo/i)
  assert.doesNotMatch(PREVIEW_STALE_NOTE, /automátic|sozinho/i)

  // Detalhes técnicos existem, mas recolhidos.
  assert.match(PREVIEW_TECHNICAL_DETAILS_LABEL, /Detalhes técnicos/)
})

test('W2-8: só o contexto diferente marca o resultado como anterior', () => {
  // Nunca consultado não é "anterior": é "não consultado".
  assert.equal(previewIsStale(null, 'abc@2026-11-17#0'), false)

  // Mesmo contexto (formulário + gravação + regras) mantém o resultado válido.
  assert.equal(previewIsStale('abc@2026-11-17#0', 'abc@2026-11-17#0'), false)

  // Qualquer uma das três origens invalida.
  assert.equal(previewIsStale('abc@2026-11-17#0', 'abd@2026-11-17#0'), true)
  assert.equal(previewIsStale('abc@2026-11-17#0', 'abc@2026-11-17T14:00:00#0'), true)
  assert.equal(previewIsStale('abc@2026-11-17#0', 'abc@2026-11-17#1'), true)
})

test('W2-9: os destaques são os mesmos totais do servidor, sem nova aritmética', () => {
  const totals = readyEnvelope.result.totals
  const rows = previewHighlightRows(totals)

  assert.deepEqual(
    rows.map((row) => row.key),
    ['materials', 'time', 'setup', 'outsourced'],
  )

  // Mesma formatação do contrato, sem soma: cada parcela é o campo do servidor.
  assert.deepEqual(
    rows.map((row) => row.value),
    [totals.materials, totals.time, totals.setup, totals.outsourced].map(formatPreviewMoney),
  )

  // Os quatro destaques não somam o total (o total vem do servidor, não da tela).
  assert.notEqual(formatPreviewMoney(totals.total), 'R$ 0,00')

  const summary = previewHighlightSummary(readyEnvelope.result)

  assert.equal(summary.total, formatPreviewMoney(totals.total))
  assert.equal(summary.unitCost, formatPreviewMoney(totals.unit_cost))
  assert.equal(summary.unitCostBasis, 'Custo por Unidade (un)')

  // Sem rótulo de unidade, a base do unitário continua legível.
  assert.equal(
    previewHighlightSummary({ ...readyEnvelope.result, base_unit_label: null }).unitCostBasis,
    'Custo por unidade base',
  )
})

test('W2-10: o destaque repete a fronteira de custo contra preço', () => {
  assert.match(PREVIEW_NOT_SALE_PRICE_NOTE, /não é preço de venda/i)

  // Nenhum valor da prévia é publicado como preço, mesmo vindo no envelope.
  const rows = previewHighlightRows(readyEnvelope.result.totals)
  const summary = previewHighlightSummary(readyEnvelope.result)

  const rendered = [...rows.map((row) => row.value), summary.total, summary.unitCost].join(' ')

  assert.doesNotMatch(rendered, /1500/)
  assert.doesNotMatch(rendered, /10\.0000|20,00%/)
})
