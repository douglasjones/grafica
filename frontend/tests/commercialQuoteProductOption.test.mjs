/**
 * TAREFA 16 — testes das opções **legíveis** do seletor de produto e dos textos
 * da quantidade (`lib/commercialQuote.ts`).
 *
 * O que se prova aqui é só o contrato de texto da tela de orçamento:
 *
 *  - a opção do seletor mostra o **nome do produto** no rótulo e, no metadado,
 *    a **medida cadastrada + `#id`** (`0,85 × 0,45 m · #16`) ou
 *    `sem medida cadastrada · #570`;
 *  - nenhum código interno (`HML04B-*`) e nenhuma situação de cadastro
 *    (`Rascunho`, `Pronta`, `Arquivada`) aparecem na opção;
 *  - a ordem é por nome (sem diferenciar caixa nem acento) e, no empate, pelo
 *    id; a data de criação é o **último** critério e só entra em colisão real;
 *  - o rótulo da quantidade nomeia a unidade (`Área total (m²)`,
 *    `Comprimento (m)`, `Quantidade (milheiros)`) e a dica mostra o número a
 *    digitar num exemplo simples (`uma placa de 1,08 m² → 1,08`).
 *
 * Nada de valor é calculado aqui: medida e quantidade são **declaradas** e o
 * preço continua sendo o que o servidor publica.
 *
 * Node puro (`node --test`), como os demais testes de `lib/`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  QUOTE_ITEM_QUANTITY_HINT,
  QUOTE_ITEM_QUANTITY_HINT_LINEAR_METER,
  QUOTE_ITEM_QUANTITY_HINT_SERVICE,
  QUOTE_ITEM_QUANTITY_HINT_SQUARE_METER,
  QUOTE_ITEM_QUANTITY_HINT_THOUSAND,
  QUOTE_ITEM_QUANTITY_HINT_UNIT,
  QUOTE_PRODUCT_MEASURE_ABSENT,
  QUOTE_PRODUCT_OPTION_SEPARATOR,
  appendCreationDateOnCollision,
  quoteProductMeasureText,
  quoteProductOptionDescription,
  quoteProductOptions,
  quoteQuantityFieldLabel,
  quoteQuantityHint,
} from '../lib/commercialQuote.ts'

const CARTAO = 'Cartao de visita 4/4 - impressao digital (04.B)'
const LETREIRO = 'Letreiro luminoso em LED (04.B)'
const PLACA = 'Placa ACM 3mm sob medida (04.B)'

/** Configuração comercial como a API publica (`width_m`/`height_m` em string). */
const configuration = (overrides = {}) => ({
  id: 1,
  width_m: null,
  height_m: null,
  created_at: '2026-11-17 12:48:23',
  catalog_item: { name: CARTAO },
  ...overrides,
})

const letreiro = (id, width, height, createdAt) =>
  configuration({
    id,
    width_m: width,
    height_m: height,
    created_at: createdAt,
    catalog_item: { name: LETREIRO },
  })

/**
 * As 15 configurações vivas do banco de desenvolvimento, com as medidas reais:
 * 6 cartões de visita e a placa ACM sem medida, 5 letreiros de 0,9 × 0,5 m e
 * 3 letreiros de 0,85 × 0,45 m.
 */
const devConfigurations = () => [
  configuration({ id: 1 }),
  configuration({ id: 8, created_at: '2026-11-18 08:34:48' }),
  configuration({ id: 9, created_at: '2026-11-18 08:36:37' }),
  configuration({ id: 10, created_at: '2026-11-18 08:38:49' }),
  configuration({ id: 11, created_at: '2026-11-18 08:45:29' }),
  configuration({ id: 12, created_at: '2026-11-18 08:46:24' }),
  letreiro(6, '0.9000', '0.5000', '2026-11-18 08:03:12'),
  letreiro(7, '0.9000', '0.5000', '2026-11-18 08:09:53'),
  letreiro(13, '0.9000', '0.5000', '2026-11-18 12:13:16'),
  letreiro(14, '0.9000', '0.5000', '2026-11-18 12:28:01'),
  letreiro(15, '0.9000', '0.5000', '2026-11-18 12:35:03'),
  letreiro(16, '0.8500', '0.4500', '2026-11-18 13:03:21'),
  letreiro(17, '0.8500', '0.4500', '2026-11-18 13:10:02'),
  letreiro(18, '0.8500', '0.4500', '2026-11-18 13:10:37'),
  configuration({
    id: 570,
    created_at: '2026-12-03 07:58:58',
    catalog_item: { name: PLACA },
  }),
]

test('medida da opção: par publicado vira "0,85 × 0,45 m"', () => {
  assert.equal(
    quoteProductMeasureText(configuration({ width_m: '0.8500', height_m: '0.4500' })),
    '0,85 × 0,45 m',
  )
  assert.equal(
    quoteProductMeasureText(configuration({ width_m: '0.9000', height_m: '0.5000' })),
    '0,9 × 0,5 m',
  )

  // As quatro casas do contrato não viram lixo na tela.
  assert.equal(
    quoteProductMeasureText(configuration({ width_m: '1.2345', height_m: '0.9999' })),
    '1,2345 × 0,9999 m',
  )
})

test('medida da opção: sem par publicado o texto é "sem medida cadastrada"', () => {
  assert.equal(QUOTE_PRODUCT_MEASURE_ABSENT, 'sem medida cadastrada')
  assert.equal(quoteProductMeasureText(configuration()), QUOTE_PRODUCT_MEASURE_ABSENT)

  // Meia medida não é medida: o par é o que define a geometria do item.
  assert.equal(
    quoteProductMeasureText(configuration({ width_m: '0.9000', height_m: null })),
    QUOTE_PRODUCT_MEASURE_ABSENT,
  )

  // Zero não é medida declarada (mesma leitura do resolvedor do servidor).
  assert.equal(
    quoteProductMeasureText(configuration({ width_m: '0.0000', height_m: '0.0000' })),
    QUOTE_PRODUCT_MEASURE_ABSENT,
  )
})

test('metadado da opção: medida + "#id"', () => {
  assert.equal(QUOTE_PRODUCT_OPTION_SEPARATOR, ' · ')
  assert.equal(
    quoteProductOptionDescription(
      configuration({
        id: 16,
        width_m: '0.8500',
        height_m: '0.4500',
        catalog_item: { name: LETREIRO },
      }),
    ),
    '0,85 × 0,45 m · #16',
  )
  assert.equal(
    quoteProductOptionDescription(configuration({ id: 570, catalog_item: { name: PLACA } })),
    'sem medida cadastrada · #570',
  )
})

test('opções do seletor: nome no rótulo, medida + id no metadado, sem código nem situação', () => {
  const options = quoteProductOptions(devConfigurations())

  assert.equal(options.length, 15)
  assert.deepEqual(new Set(options.map((option) => option.label)), new Set([CARTAO, LETREIRO, PLACA]))

  options.forEach((option) => {
    assert.match(option.description, /^(sem medida cadastrada|\d+,\d+ × \d+,\d+ m) · #\d+$/)
    // Nem código interno, nem situação do cadastro: o operador escolhe o produto.
    assert.doesNotMatch(`${option.label} ${option.description}`, /HML04B|[A-Z]{2,}-\d/)
    assert.doesNotMatch(`${option.label} ${option.description}`, /Rascunho|Pronta|Arquivada/)
  })
})

test('opções do seletor: ordem por nome e, no empate, pelo id', () => {
  const options = quoteProductOptions(devConfigurations())

  assert.deepEqual(
    options.map((option) => option.value),
    [1, 8, 9, 10, 11, 12, 6, 7, 13, 14, 15, 16, 17, 18, 570],
  )

  // A ordem não depende da ordem da API: a mesma lista embaralhada dá o mesmo texto.
  assert.deepEqual(quoteProductOptions([...devConfigurations()].reverse()), options)

  // Nome comparado sem caixa nem acento (`Cartao` antes de `Letreiro`).
  assert.deepEqual(
    options.map((option) => option.label),
    [...options.map((option) => option.label)].sort((left, right) =>
      left.localeCompare(right, 'pt-BR', { sensitivity: 'base' }),
    ),
  )
})

test('opções do seletor: cada configuração real vira um metadado distinto', () => {
  const options = quoteProductOptions(devConfigurations())
  const letreiros = options.filter((option) => option.label === LETREIRO)
  const semMedida = options.filter((option) =>
    option.description.startsWith(QUOTE_PRODUCT_MEASURE_ABSENT),
  )

  assert.equal(letreiros.length, 8)
  assert.equal(letreiros.filter((option) => option.description.startsWith('0,9 × 0,5 m')).length, 5)
  assert.equal(letreiros.filter((option) => option.description.startsWith('0,85 × 0,45 m')).length, 3)
  assert.equal(semMedida.length, 7)

  // Duas configurações do mesmo produto nunca ficam com o mesmo texto.
  assert.equal(new Set(options.map((option) => option.description)).size, options.length)
})

test('opções do seletor: desempate por data de criação só em colisão real', () => {
  const duplicated = [
    { value: 7, label: LETREIRO, description: '0,9 × 0,5 m' },
    { value: 6, label: LETREIRO, description: '0,9 × 0,5 m' },
    { value: 570, label: PLACA, description: 'sem medida cadastrada · #570' },
  ]
  const createdAtById = new Map([
    [6, '2026-11-18 08:03:12'],
    [7, '2026-11-18 08:09:53'],
    [570, null],
  ])

  assert.deepEqual(appendCreationDateOnCollision(duplicated, createdAtById), [
    { value: 7, label: LETREIRO, description: '0,9 × 0,5 m · criado em 18/11/2026' },
    { value: 6, label: LETREIRO, description: '0,9 × 0,5 m · criado em 18/11/2026' },
    { value: 570, label: PLACA, description: 'sem medida cadastrada · #570' },
  ])

  // Com o `#id` no metadado não há colisão: a data de criação não aparece.
  const real = quoteProductOptions(devConfigurations())

  assert.equal(real.filter((option) => option.description.includes('criado em')).length, 0)
})

test('opções do seletor: configuração sem item de catálogo não vira opção', () => {
  const options = quoteProductOptions([
    configuration({ id: 1, catalog_item: null }),
    configuration({ id: 2, catalog_item: { name: '   ' } }),
    configuration({ id: 3, catalog_item: { name: PLACA } }),
  ])

  assert.deepEqual(options, [{ value: 3, label: PLACA, description: 'sem medida cadastrada · #3' }])
})

test('rótulo da quantidade nomeia a unidade do produto (TAREFA 15 travada)', () => {
  assert.equal(quoteQuantityFieldLabel('square_meter'), 'Área total (m²)')
  assert.equal(quoteQuantityFieldLabel('linear_meter'), 'Comprimento (m)')
  assert.equal(quoteQuantityFieldLabel('thousand'), 'Quantidade (milheiros)')
  assert.equal(quoteQuantityFieldLabel('unit'), 'Quantidade')
  assert.equal(quoteQuantityFieldLabel('service'), 'Quantidade')
  assert.equal(quoteQuantityFieldLabel(null), 'Quantidade')
  assert.equal(quoteQuantityFieldLabel(undefined), 'Quantidade')
})

test('dica da quantidade: mesma unidade do rótulo, com exemplo do que digitar', () => {
  assert.equal(quoteQuantityHint('square_meter'), QUOTE_ITEM_QUANTITY_HINT_SQUARE_METER)
  assert.equal(quoteQuantityHint('linear_meter'), QUOTE_ITEM_QUANTITY_HINT_LINEAR_METER)
  assert.equal(quoteQuantityHint('thousand'), QUOTE_ITEM_QUANTITY_HINT_THOUSAND)
  assert.equal(quoteQuantityHint('unit'), QUOTE_ITEM_QUANTITY_HINT_UNIT)
  assert.equal(quoteQuantityHint('service'), QUOTE_ITEM_QUANTITY_HINT_SERVICE)

  // Unidade que o servidor não publica cai na dica genérica — nada é inventado.
  assert.equal(quoteQuantityHint('furlong'), QUOTE_ITEM_QUANTITY_HINT)
  assert.equal(quoteQuantityHint(null), QUOTE_ITEM_QUANTITY_HINT)

  assert.ok(QUOTE_ITEM_QUANTITY_HINT_SQUARE_METER.includes('1,08 m² → 1,08'))
  assert.ok(QUOTE_ITEM_QUANTITY_HINT_LINEAR_METER.includes('2,5 m → 2,5'))
  assert.ok(QUOTE_ITEM_QUANTITY_HINT_THOUSAND.includes('milheiros'))
  assert.ok(QUOTE_ITEM_QUANTITY_HINT_UNIT.includes('unidades'))
  assert.ok(QUOTE_ITEM_QUANTITY_HINT_SERVICE.includes('serviços'))
})

test('dica e rótulo andam juntos: toda unidade conhecida tem dica própria', () => {
  const units = ['square_meter', 'linear_meter', 'thousand', 'unit', 'service']
  const hints = units.map((unit) => quoteQuantityHint(unit))

  hints.forEach((hint) => {
    assert.ok(hint.startsWith('Digite'))
    assert.ok(hint.includes('até 4 casas decimais'))
  })

  // Cinco unidades, cinco dicas distintas: nenhuma herda a genérica.
  assert.equal(new Set(hints).size, units.length)
  assert.equal(hints.filter((hint) => hint === QUOTE_ITEM_QUANTITY_HINT).length, 0)
})

