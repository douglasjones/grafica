/**
 * SPEC GRAF-COM-B1-FE-01 — testes do núcleo puro da configuração do item
 * comercial (`lib/itemConfiguration.ts`).
 *
 * Rodam em Node puro (`node --test`), sem dependência nova: o módulo não
 * importa React nem os serviços e o Node 22 lê o arquivo TypeScript direto. O
 * que se prova aqui é o **contrato do formulário** — montagem do payload
 * substitutivo, escalas e separador decimal, ancoragem do `422`, leitura de
 * erro de `403`/`404`/`409` e os motivos de bloqueio que a tela antecipa — não
 * o HTTP real (esse é do serviço e do roteiro CDP).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  ALL_CONFIGURATION_COLUMNS,
  ALL_CONFIGURATION_STATUS_FILTERS,
  ALL_CONFIGURATIONS_CARD_DESCRIPTION,
  ALL_CONFIGURATIONS_EMPTY,
  ALL_CONFIGURATIONS_EMPTY_OWNER_HINT,
  ALL_CONFIGURATIONS_ENTRY_LABEL,
  ALL_CONFIGURATIONS_RESTRICTED_SCOPE_NOTE,
  ALL_CONFIGURATIONS_SEARCH_PLACEHOLDER,
  ALL_CONFIGURATIONS_STATUS_FILTER_ALL,
  CHOICES_EMPTY_LABEL,
  CONFIGURATION_ITEM_MULTIPLE_ACTIVE_VERSIONS_MESSAGE,
  CONFIGURATION_ITEM_WITHOUT_ACTIVE_VERSION_MESSAGE,
  CONTINUE_CONFIGURATION_LABEL,
  COST_RULES_ANCHOR_LABEL,
  IDENTITY_CARD_TITLE,
  IDENTITY_COMPANY_FALLBACK,
  MAX_TEXT_LENGTH,
  NEW_CONFIGURATION_TAB_LABEL,
  SAVED_CONFIGURATIONS_TAB_LABEL,
  SAVED_CONFIGURATION_SELECT_ACTION,
  SAVE_ONLY_DATA_NOTE,
  attributeErrorKey,
  attributeIdFromErrorKey,
  allConfigurationsCountLabel,
  allConfigurationsTruncatedLabel,
  buildItemConfigurationPayload,
  configurationCatalogItemLabel,
  configurationChoiceLabel,
  configurationChoiceSummary,
  configurationChoicesPreview,
  configurationPinnedSheetLabel,
  configurationEligibilityActions,
  configurationEligibilityNotice,
  configurationFormSignature,
  configurationLockReason,
  configurationPreviewContextKey,
  configurationSaveState,
  configurationSheetIdentityHint,
  configurationSheetIdentityLabel,
  configurationStatusBadgeClass,
  configurationStatusLabel,
  configurationValueTypeLabel,
  decimalToInput,
  describeConfigurationError,
  emptyConfigurationMeta,
  emptyConfigurationPermissions,
  existingConfigurationsNotice,
  formatConfigurationArea,
  formatConfigurationDateTime,
  formatConfigurationIdentifier,
  formatConfigurationMeasures,
  formatDecimalPtBr,
  hasUnsavedConfigurationChanges,
  initialConfigurationValues,
  isAttributeErrorKey,
  mapChoiceFieldErrors,
  parseMeasureInput,
  parseNumberInput,
  pickMeasureFieldErrors,
  pinnedVersionNotice,
} from '../lib/itemConfiguration.ts'

/* -------------------------------------------------------------------------
 * Fixtures — recorte fiel de `CB1-E02` (item com atributos e opções)
 * ---------------------------------------------------------------------- */

const ATTRIBUTE_SELECT = {
  id: 11,
  name: 'Acabamento',
  is_required: true,
  value_type: 'single_select',
  value_type_label: 'Seleção única',
  position: 1,
  options: [
    { id: 101, value: 'Fosco', position: 1 },
    { id: 102, value: 'Brilhante', position: 2 },
  ],
}

const ATTRIBUTE_TEXT = {
  id: 12,
  name: 'Observação',
  is_required: false,
  value_type: 'text',
  value_type_label: 'Texto',
  position: 2,
  options: [],
}

const ATTRIBUTE_NUMBER = {
  id: 13,
  name: 'Espessura',
  is_required: false,
  value_type: 'number',
  value_type_label: 'Número',
  position: 3,
  options: [],
}

const ATTRIBUTE_BOOLEAN = {
  id: 14,
  name: 'Iluminação',
  is_required: false,
  value_type: 'boolean',
  value_type_label: 'Sim/Não',
  position: 4,
  options: [],
}

const ALL_ATTRIBUTES = [ATTRIBUTE_SELECT, ATTRIBUTE_TEXT, ATTRIBUTE_NUMBER, ATTRIBUTE_BOOLEAN]

/** `CB1-E05` — rascunho como o servidor devolve (valores nas colunas do tipo). */
const SAVED_CONFIGURATION = {
  id: 7,
  catalog_item: {
    id: 40,
    code: '407447',
    name: 'Letreiro luminoso',
    unit: 'unit',
    unit_label: 'Unidade (un)',
  },
  technical_sheet: {
    id: 9,
    code: 'HML04B-LUM',
    name: 'Letreiro luminoso em LED',
    version_id: 32,
    version: 1,
    version_label: 'v1',
    version_status: 'active',
    base_quantity: '1.0000',
    base_unit: 'unit',
  },
  width_m: '0.9000',
  height_m: '2.1000',
  area_m2: '1.8900',
  choices: [
    {
      id: 1,
      catalog_item_attribute_id: 11,
      attribute: 'Acabamento',
      value_type: 'single_select',
      value_type_label: 'Seleção única',
      option_id: 102,
      option: 'Brilhante',
      value: null,
    },
    {
      id: 2,
      catalog_item_attribute_id: 12,
      attribute: 'Observação',
      value_type: 'text',
      value_type_label: 'Texto',
      option_id: null,
      option: null,
      value: 'sem moldura',
    },
    {
      id: 3,
      catalog_item_attribute_id: 13,
      attribute: 'Espessura',
      value_type: 'number',
      value_type_label: 'Número',
      option_id: null,
      option: null,
      value: '12.5000',
    },
    {
      id: 4,
      catalog_item_attribute_id: 14,
      attribute: 'Iluminação',
      value_type: 'boolean',
      value_type_label: 'Sim/Não',
      option_id: null,
      option: null,
      value: true,
    },
  ],
  status: 'draft',
  linked_to_quote_item: false,
  archived_at: null,
  created_at: '2026-11-17T12:00:00-03:00',
  updated_at: '2026-11-17T12:00:00-03:00',
}

const build = (overrides = {}) =>
  buildItemConfigurationPayload({
    mode: 'create',
    catalogItemId: 40,
    attributes: ALL_ATTRIBUTES,
    values: {},
    widthInput: '',
    heightInput: '',
    ...overrides,
  })

/* -------------------------------------------------------------------------
 * Payload substitutivo (`POST`/`PUT`) — §5.3/§5.5
 * ---------------------------------------------------------------------- */

test('P1: criação envia o payload completo com a medida na escala de 4 casas', () => {
  const built = build({
    widthInput: '0,9',
    heightInput: '2.1',
    values: { 11: '101', 12: ' sem moldura ' },
  })

  assert.deepEqual(built.errors, {})
  assert.deepEqual(built.payload, {
    catalog_item_id: 40,
    width_m: '0.9000',
    height_m: '2.1000',
    choices: [
      { catalog_item_attribute_id: 11, option_id: 101 },
      { catalog_item_attribute_id: 12, value_text: 'sem moldura' },
    ],
  })
})

test('P2: o `PUT` não envia `catalog_item_id` — item e versão são imutáveis', () => {
  const built = build({ mode: 'edit', values: { 11: '101' } })

  assert.notEqual(built.payload, null)
  assert.equal('catalog_item_id' in built.payload, false)
  assert.deepEqual(Object.keys(built.payload), ['width_m', 'height_m', 'choices'])
})

test('P3: medida em branco vai como `null` — é assim que o `PUT` limpa', () => {
  const built = build({ values: { 11: '101' }, widthInput: '', heightInput: '   ' })

  assert.deepEqual(built.payload, {
    catalog_item_id: 40,
    width_m: null,
    height_m: null,
    choices: [{ catalog_item_attribute_id: 11, option_id: 101 }],
  })
})

test('P4: atributo opcional sem valor é omitido das escolhas', () => {
  const built = build({ values: { 11: '101', 12: '', 13: '  ' } })

  assert.equal(built.payload.choices.length, 1)
  assert.deepEqual(built.submittedAttributeIds, [11])
})

test('P5: atributo obrigatório vazio bloqueia o envio com erro no próprio controle', () => {
  const built = build({ widthInput: '1', values: {} })

  assert.equal(built.payload, null)
  assert.equal(built.errors[attributeErrorKey(11)], 'Selecione uma opção para Acabamento.')
  assert.equal(built.errors.width_m, undefined)
})

test('P6: medida zero é recusada antes do envio', () => {
  const built = build({ widthInput: '0,0000', values: { 11: '101' } })

  assert.equal(built.payload, null)
  assert.equal(built.errors.width_m, 'A a largura deve ser maior que zero.')
})

test('P7: texto acima de 255 caracteres é recusado, nunca cortado', () => {
  const built = build({ values: { 11: '101', 12: 'x'.repeat(MAX_TEXT_LENGTH + 1) } })

  assert.equal(built.payload, null)
  assert.equal(
    built.errors[attributeErrorKey(12)],
    `Use no máximo ${MAX_TEXT_LENGTH} caracteres em Observação.`,
  )
})

test('P8: texto exatamente no limite de 255 caracteres é aceito', () => {
  const built = build({ values: { 11: '101', 12: 'x'.repeat(MAX_TEXT_LENGTH) } })

  assert.equal(built.payload.choices[1].value_text.length, MAX_TEXT_LENGTH)
})

test('P9: opção que não pertence ao atributo é recusada no formulário', () => {
  const built = build({ values: { 11: '999' } })

  assert.equal(built.payload, null)
  assert.equal(
    built.errors[attributeErrorKey(11)],
    'Selecione uma das opções cadastradas em Acabamento.',
  )
})

test('P10: `single_select` envia o id da opção como número', () => {
  const built = build({ values: { 11: '102' } })

  assert.deepEqual(built.payload.choices, [{ catalog_item_attribute_id: 11, option_id: 102 }])
})

test('P11: `boolean` envia `true`/`false` e recusa texto livre', () => {
  const accepted = build({ values: { 11: '101', 14: 'false' } })
  const refused = build({ values: { 11: '101', 14: 'sim' } })

  assert.deepEqual(accepted.payload.choices[1], {
    catalog_item_attribute_id: 14,
    value_boolean: false,
  })
  assert.equal(refused.payload, null)
  assert.equal(refused.errors[attributeErrorKey(14)], 'Informe Sim ou Não para Iluminação.')
})

test('P12: `number` aceita negativo e vírgula, e grava com 4 casas', () => {
  const built = build({ values: { 11: '101', 13: '-12,5' } })

  assert.deepEqual(built.payload.choices[1], {
    catalog_item_attribute_id: 13,
    value_number: '-12.5000',
  })
})

test('P13: `number` com quinta casa decimal é recusado (nada de truncar)', () => {
  const built = build({ values: { 11: '101', 13: '12.12345' } })

  assert.equal(built.payload, null)
  assert.equal(
    built.errors[attributeErrorKey(13)],
    'Informe Espessura como número decimal com até 4 casas, sem expoente (ex.: 12.5000).',
  )
})

test('P14: tipo de característica desconhecido não inventa coluna de valor', () => {
  const unknown = { ...ATTRIBUTE_TEXT, id: 77, name: 'Cor especial', value_type: 'color' }
  const built = build({ attributes: [unknown], values: { 11: '101', 77: 'azul' } })

  assert.equal(built.payload, null)
  assert.equal(
    built.errors[attributeErrorKey(77)],
    'A característica Cor especial tem um tipo não reconhecido.',
  )
})

test('P15: `submittedAttributeIds` só lista as escolhas incluídas, na ordem do payload', () => {
  const built = build({ values: { 14: 'true', 11: '101', 13: '1' } })

  assert.deepEqual(built.submittedAttributeIds, [11, 13, 14])
  assert.deepEqual(
    built.payload.choices.map((choice) => choice.catalog_item_attribute_id),
    built.submittedAttributeIds,
  )
})

test('P16: erro de medida e erro de característica convivem no mesmo envio bloqueado', () => {
  const built = build({ widthInput: 'abc', heightInput: '0', values: { 11: '' } })

  assert.equal(built.payload, null)
  assert.deepEqual(Object.keys(built.errors).sort(), ['attribute:11', 'height_m', 'width_m'])
})

/* -------------------------------------------------------------------------
 * Escalas, separador decimal e apresentação
 * ---------------------------------------------------------------------- */

test('D1: medida em branco não é erro — limpa o valor', () => {
  assert.deepEqual(parseMeasureInput('', 'a largura'), { value: null, error: null })
  assert.deepEqual(parseMeasureInput('   ', 'a largura'), { value: null, error: null })
})

test('D2: vírgula decimal é aceita e normalizada para o ponto do contrato', () => {
  assert.deepEqual(parseMeasureInput(' 0,9 ', 'a largura'), { value: '0.9000', error: null })
})

test('D3: ponto e vírgula juntos são separador de milhar — recusados', () => {
  const parsed = parseMeasureInput('1.234,5', 'a largura')

  assert.equal(parsed.value, null)
  assert.equal(
    parsed.error,
    'Informe a largura como decimal com até 4 casas e sem separador de milhar (ex.: 0.9000).',
  )
})

test('D4: quinta casa decimal e sete dígitos inteiros são recusados', () => {
  assert.notEqual(parseMeasureInput('1.00001', 'a largura').error, null)
  assert.notEqual(parseMeasureInput('1234567', 'a largura').error, null)
  assert.deepEqual(parseMeasureInput('123456.5', 'a largura'), {
    value: '123456.5000',
    error: null,
  })
})

test('D5: zero e expoente não passam na medida', () => {
  assert.equal(parseMeasureInput('0', 'a altura').error, 'A a altura deve ser maior que zero.')
  assert.notEqual(parseMeasureInput('1e3', 'a altura').error, null)
})

test('D6: `parseNumberInput` espelha a escala de `decimal(15,4)`', () => {
  assert.deepEqual(parseNumberInput('', 'Espessura'), { value: null, error: null })
  assert.deepEqual(parseNumberInput('12,5', 'Espessura'), { value: '12.5000', error: null })
  assert.deepEqual(parseNumberInput('-3', 'Espessura'), { value: '-3.0000', error: null })
  assert.notEqual(parseNumberInput('.5', 'Espessura').error, null)
  assert.notEqual(parseNumberInput('12.12345', 'Espessura').error, null)
})

test('D7: `decimalToInput` tira os zeros à direita sem mexer no valor', () => {
  assert.equal(decimalToInput('0.9000'), '0.9')
  assert.equal(decimalToInput('2.0000'), '2')
  assert.equal(decimalToInput('-12.5000'), '-12.5')
  assert.equal(decimalToInput(null), '')
  assert.equal(decimalToInput(undefined), '')
})

test('D8: formatação pt-BR é só de apresentação', () => {
  assert.equal(formatDecimalPtBr('1.5'), '1,5000')
  assert.equal(formatDecimalPtBr(null), null)
  assert.equal(formatConfigurationArea(null), '—')
  assert.equal(formatConfigurationArea('1.89'), '1,8900 m²')
  assert.equal(formatConfigurationMeasures({ width_m: '0.9000', height_m: null }), '0,9000 × — m')
  assert.equal(
    formatConfigurationMeasures({ width_m: null, height_m: null }),
    'Medidas não informadas',
  )
})

/* -------------------------------------------------------------------------
 * `CB1-E05` → estado do formulário
 * ---------------------------------------------------------------------- */

test('I1: cada tipo de escolha volta para o controle com o valor que ele edita', () => {
  const initial = initialConfigurationValues(SAVED_CONFIGURATION)

  assert.equal(initial.widthInput, '0.9')
  assert.equal(initial.heightInput, '2.1')
  assert.deepEqual(initial.values, {
    11: '102',
    12: 'sem moldura',
    13: '12.5000',
    14: 'true',
  })
})

test('I2: configuração nula devolve formulário vazio', () => {
  assert.deepEqual(initialConfigurationValues(null), {
    widthInput: '',
    heightInput: '',
    values: {},
  })
})

test('I3: escolha `boolean` falsa continua sendo enviada como `false`', () => {
  const initial = initialConfigurationValues({
    ...SAVED_CONFIGURATION,
    choices: [{ ...SAVED_CONFIGURATION.choices[3], value: false }],
  })

  assert.deepEqual(initial.values, { 14: 'false' })
})

test('I4: `single_select` sem opção gravada não inventa valor no controle', () => {
  const initial = initialConfigurationValues({
    ...SAVED_CONFIGURATION,
    choices: [{ ...SAVED_CONFIGURATION.choices[0], option_id: null, option: null }],
  })

  assert.deepEqual(initial.values, {})
})

/* -------------------------------------------------------------------------
 * Leitura do erro HTTP (§8.3/§11.3)
 * ---------------------------------------------------------------------- */

const httpError = (status, data) => ({ response: { status, data } })

test('E1: `403` é permissão, `404` é inexistente, `409` é bloqueio e `422` é validação', () => {
  const forbidden = describeConfigurationError(httpError(403, { message: 'Sem permissão.' }), 'x')
  const missing = describeConfigurationError(httpError(404, { message: 'Não encontrada.' }), 'x')
  const locked = describeConfigurationError(httpError(409, { message: 'Vinculada.' }), 'x')
  const invalid = describeConfigurationError(httpError(422, { message: 'Inválido.' }), 'x')

  assert.deepEqual(
    [forbidden.isForbidden, missing.isNotFound, locked.isLocked, invalid.isValidation],
    [true, true, true, true],
  )
  assert.deepEqual(
    [forbidden.isNotFound, missing.isForbidden, locked.isValidation, invalid.isLocked],
    [false, false, false, false],
  )
})

test('E2: `422` mantém o `code` do contrato e os erros por campo', () => {
  const info = describeConfigurationError(
    httpError(422, {
      message: 'Os dados informados são inválidos.',
      code: 'configuration.choice_type_mismatch',
      errors: { width_m: ['A largura é obrigatória.'], 'choices.0.option_id': ['Opção inválida.'] },
    }),
    'x',
  )

  assert.equal(info.status, 422)
  assert.equal(info.code, 'configuration.choice_type_mismatch')
  assert.equal(info.message, 'Os dados informados são inválidos.')
  assert.deepEqual(info.fieldErrors, {
    width_m: 'A largura é obrigatória.',
    'choices.0.option_id': 'Opção inválida.',
  })
})

test('E3: `errors` com valor escalar e sem `code` continua legível', () => {
  const info = describeConfigurationError(
    httpError(422, { errors: { height_m: 'Altura inválida.' } }),
    'Falha ao salvar.',
  )

  assert.equal(info.code, null)
  assert.equal(info.message, 'Falha ao salvar.')
  assert.deepEqual(info.fieldErrors, { height_m: 'Altura inválida.' })
})

test('E4: erro sem resposta HTTP não é confundido com validação', () => {
  const info = describeConfigurationError(new Error('Network Error'), 'Falha ao carregar.')

  assert.equal(info.status, null)
  assert.equal(info.message, 'Network Error')
  assert.deepEqual(
    [info.isValidation, info.isForbidden, info.isNotFound, info.isLocked],
    [false, false, false, false],
  )
})

test('E5: `choices.<índice>` é ancorado no atributo submetido naquela posição', () => {
  const mapped = mapChoiceFieldErrors(
    {
      'choices.0.option_id': 'Opção de outro item.',
      'choices.1.value_number': 'Número inválido.',
      'choices': 'Informe as características obrigatórias.',
      width_m: 'A largura é obrigatória.',
    },
    [11, 13],
  )

  assert.deepEqual(mapped, {
    'attribute:11': 'Opção de outro item.',
    'attribute:13': 'Número inválido.',
  })
})

test('E6: `choices` sem índice e índice fora do payload não são mapeados', () => {
  const mapped = mapChoiceFieldErrors(
    { choices: 'Informe as características.', 'choices.5.value_text': 'x' },
    [11],
  )

  assert.deepEqual(mapped, {})
})

test('E7: `pickMeasureFieldErrors` só transporta medida para o formulário', () => {
  assert.deepEqual(
    pickMeasureFieldErrors({
      width_m: 'A largura é obrigatória.',
      height_m: 'Altura inválida.',
      'choices.0.option_id': 'Opção inválida.',
    }),
    { width_m: 'A largura é obrigatória.', height_m: 'Altura inválida.' },
  )
})

test('E8: chave de erro do atributo é simétrica', () => {
  assert.equal(attributeErrorKey(11), 'attribute:11')
  assert.equal(isAttributeErrorKey('attribute:11'), true)
  assert.equal(isAttributeErrorKey('width_m'), false)
  assert.equal(attributeIdFromErrorKey('attribute:11'), 11)
  assert.equal(attributeIdFromErrorKey('attribute:zero'), null)
  assert.equal(attributeIdFromErrorKey('attribute:0'), null)
  assert.equal(attributeIdFromErrorKey('width_m'), null)
})

/* -------------------------------------------------------------------------
 * Habilidades e motivos de bloqueio que a tela antecipa
 * ---------------------------------------------------------------------- */

test('S1: sem `CB1-E01` nada é anunciado — nem visualização', () => {
  assert.deepEqual(emptyConfigurationPermissions(), { view: false, create: false, update: false })
  assert.equal(emptyConfigurationMeta().total, 0)
})

test('S2: rascunho livre não tem motivo de bloqueio', () => {
  assert.equal(configurationLockReason(SAVED_CONFIGURATION), null)
  assert.equal(configurationLockReason(null), null)
})

test('S3: vínculo com orçamento, arquivamento e status não-rascunho bloqueiam a edição', () => {
  assert.equal(
    configurationLockReason({ ...SAVED_CONFIGURATION, linked_to_quote_item: true }),
    'Esta configuração está vinculada a um orçamento e não pode ser alterada.',
  )
  assert.match(configurationLockReason({ ...SAVED_CONFIGURATION, status: 'archived' }), /arquivada/)
  assert.equal(
    configurationLockReason({ ...SAVED_CONFIGURATION, status: 'ready' }),
    'Somente configurações em rascunho podem ser alteradas.',
  )
})

test('S4: vínculo com orçamento tem precedência sobre o status', () => {
  assert.match(
    configurationLockReason({
      ...SAVED_CONFIGURATION,
      status: 'archived',
      linked_to_quote_item: true,
    }),
    /vinculada a um orçamento/,
  )
})

test('S5: duas ou mais versões ativas impedem a criação e a tela não escolhe uma', () => {
  const item = { id: 40, active_versions_count: 2, attributes: [], technical_sheet: null }

  const notice = configurationEligibilityNotice({
    configurableItem: item,
    catalogItemLookup: { outcome: 'unavailable' },
    sheets: null,
  })

  assert.equal(notice.reason, 'item_multiple_active_versions')
  assert.equal(notice.activeVersionsCount, 2)
  // `message` repete o código do contrato (§11.1); a contagem fala na instrução.
  assert.match(notice.message, /mais de uma ficha técnica com versão ativa/)
  assert.match(notice.guidance, /Há 2 versões ativas/)
  assert.match(notice.guidance, /deixando uma única ativa/)

  assert.equal(
    configurationEligibilityNotice({
      configurableItem: { ...item, active_versions_count: 1 },
      catalogItemLookup: { outcome: 'unavailable' },
      sheets: null,
    }),
    null,
  )
})

test('S6: item fora de CB1-E02 é classificado pela causa medida, não por um texto único', () => {
  /** Ficha listada por `CB1-E02` é sempre única e ativa (§8.2 linha 16). */
  const absence = (overrides = {}) => configurationEligibilityNotice({
    configurableItem: null,
    catalogItemLookup: { outcome: 'found', status: 'active' },
    sheets: null,
    ...overrides,
  })

  assert.equal(absence({ catalogItemLookup: { outcome: 'not_found' } }).reason, 'item_not_found')
  assert.equal(
    absence({ catalogItemLookup: { outcome: 'found', status: 'inactive' } }).reason,
    'item_inactive',
  )
  assert.equal(absence({ sheets: { total: 0, active: 0 } }).reason, 'item_without_technical_sheet')
  assert.equal(absence({ sheets: { total: 2, active: 0 } }).reason, 'item_without_active_version')
  assert.equal(absence().reason, 'eligibility_undetermined')
  assert.equal(absence({ catalogItemLookup: { outcome: 'unavailable' } }).reason, 'eligibility_undetermined')

  // Cada condição tem título e instrução próprios; a **regra** de §11.1 é a
  // mesma nas três condições que significam "não há versão ativa".
  const reasons = [
    'item_not_found',
    'item_inactive',
    'item_without_technical_sheet',
    'item_without_active_version',
    'eligibility_undetermined',
  ]
  const titles = reasons.map((reason) => absence({
    catalogItemLookup: reason === 'item_not_found'
      ? { outcome: 'not_found' }
      : reason === 'item_inactive'
        ? { outcome: 'found', status: 'inactive' }
        : { outcome: 'found', status: 'active' },
    sheets: reason === 'item_without_technical_sheet'
      ? { total: 0, active: 0 }
      : reason === 'item_without_active_version'
        ? { total: 1, active: 0 }
        : null,
  }).title)

  assert.equal(new Set(titles).size, reasons.length)

  for (const reason of ['item_without_technical_sheet', 'item_without_active_version']) {
    const notice = absence({
      sheets: reason === 'item_without_technical_sheet'
        ? { total: 0, active: 0 }
        : { total: 1, active: 0 },
    })

    assert.equal(notice.message, CONFIGURATION_ITEM_WITHOUT_ACTIVE_VERSION_MESSAGE)
  }
})

test('S6c: duas ou mais fichas com versão ativa são nomeadas como múltiplas versões ativas', () => {
  /**
   * `CB1-E02` só lista item com **uma** versão ativa; logo, mais de uma ficha
   * com versão ativa é a causa real de ausência na lista — e a única forma de a
   * tela encontrar `configuration.item_multiple_active_versions` no fluxo real
   * (`active_versions_count` de `CB1-E02` nunca chega a 2). A versão ativa é
   * única por ficha, então `sheets.active > 1` = versões ativas em fichas
   * distintas; a tela não escolhe uma delas.
   */
  const absence = (sheets) => configurationEligibilityNotice({
    configurableItem: null,
    catalogItemLookup: { outcome: 'found', status: 'active' },
    sheets,
  })

  const multiple = absence({ total: 3, active: 3 })

  assert.equal(multiple.reason, 'item_multiple_active_versions')
  assert.equal(multiple.message, CONFIGURATION_ITEM_MULTIPLE_ACTIVE_VERSIONS_MESSAGE)
  assert.equal(multiple.activeVersionsCount, 3)
  assert.match(multiple.guidance, /3 fichas deste item com versão ativa/)
  assert.match(multiple.guidance, /deixando uma única ativa/)

  // Fronteiras: uma única ficha ativa que **não** veio de CB1-E02 é uma
  // inconsistência medida (o item deveria estar liberado), não um caso de
  // versões excedentes — a tela nomeia a falta de liberação, não inventa causa.
  assert.equal(absence({ total: 1, active: 1 }).reason, 'eligibility_undetermined')
  assert.equal(absence({ total: 2, active: 1 }).reason, 'eligibility_undetermined')
  assert.equal(absence({ total: 2, active: 0 }).reason, 'item_without_active_version')
  assert.equal(absence({ total: 0, active: 0 }).reason, 'item_without_technical_sheet')

  // Sem versão excedente a inativar não se oferece criação de ficha nova: a
  // saída é abrir as fichas do item.
  const actions = configurationEligibilityActions(multiple, 4, { view: true, create: true })

  assert.deepEqual(actions.map((action) => action.key), ['open-sheets', 'open-catalog'])
  assert.equal(actions[0].href, '/fichas-tecnicas?catalog_item_id=4&retorno=comercial')
})


test('S6b: ações do diagnóstico obedecem a permissão e são sempre navegação', () => {
  const notice = configurationEligibilityNotice({
    configurableItem: null,
    catalogItemLookup: { outcome: 'found', status: 'active' },
    sheets: { total: 0, active: 0 },
  })

  const keys = (access) => configurationEligibilityActions(notice, 511, access)
    .map((action) => action.key)

  const full = configurationEligibilityActions(notice, 511, { view: true, create: true })

  assert.deepEqual(full.map((action) => action.key), ['create-sheet', 'open-sheets', 'open-catalog'])
  assert.equal(
    full[0].href,
    '/fichas-tecnicas/nova?item=511&retorno=comercial',
    'a criação leva o item de origem e a marca de retorno',
  )
  assert.equal(full[1].href, '/fichas-tecnicas?catalog_item_id=511&retorno=comercial')

  assert.deepEqual(keys({ view: true, create: false }), ['open-sheets', 'open-catalog'])
  assert.deepEqual(keys({ view: false, create: true }), ['open-catalog'])
  assert.deepEqual(keys({ view: false, create: false }), ['open-catalog'])

  // Item desconhecido não gera destino com id: só a volta ao catálogo.
  assert.deepEqual(
    configurationEligibilityActions(notice, null, { view: true, create: true })
      .map((action) => action.key),
    ['open-catalog'],
  )

  // Nenhuma ação escreve: todas são GET de tela do produto.
  for (const action of full) {
    assert.match(action.href, /^\/(fichas-tecnicas|catalogo)/)
  }

  // Item inativo não manda criar ficha: o caminho é ativar o item no catálogo.
  const inactive = configurationEligibilityNotice({
    configurableItem: null,
    catalogItemLookup: { outcome: 'found', status: 'inactive' },
    sheets: null,
  })
  const inactiveActions = configurationEligibilityActions(inactive, 511, { view: true, create: true })

  assert.deepEqual(
    inactiveActions.map((action) => action.key),
    ['open-sheets', 'open-catalog-item', 'open-catalog'],
  )
  assert.equal(inactiveActions[1].href, '/catalogo/511')
})

test('S7: aviso da versão fixada aparece só quando ela deixou de ser a ativa', () => {
  assert.equal(pinnedVersionNotice(SAVED_CONFIGURATION.technical_sheet), null)
  assert.match(
    pinnedVersionNotice({ ...SAVED_CONFIGURATION.technical_sheet, version_status: 'draft' }),
    /não é mais a versão ativa/,
  )
  assert.equal(pinnedVersionNotice(null), null)
})

test('S8: rótulos e selos de situação vêm do contrato', () => {
  assert.equal(configurationStatusLabel('draft'), 'Rascunho')
  assert.equal(configurationStatusLabel('ready'), 'Pronta')
  assert.equal(configurationStatusLabel('archived'), 'Arquivada')
  assert.equal(configurationStatusBadgeClass('draft'), 'badge badge-suspended')
  assert.equal(configurationStatusBadgeClass('ready'), 'badge badge-active')
  assert.equal(configurationStatusBadgeClass('archived'), 'badge badge-inactive')
  assert.equal(configurationValueTypeLabel('single_select'), 'Seleção única')
  assert.equal(configurationValueTypeLabel('boolean'), 'Sim/Não')
})

test('S9: leitura da escolha salva prefere a opção e traduz booleano', () => {
  assert.equal(configurationChoiceLabel(SAVED_CONFIGURATION.choices[0]), 'Brilhante')
  assert.equal(configurationChoiceLabel(SAVED_CONFIGURATION.choices[3]), 'Sim')
  assert.equal(
    configurationChoiceLabel({ ...SAVED_CONFIGURATION.choices[3], value: false }),
    'Não',
  )
  assert.equal(
    configurationChoiceLabel({ ...SAVED_CONFIGURATION.choices[2], value: '12.5000' }),
    '12.5000',
  )
  assert.equal(
    configurationChoiceLabel({ ...SAVED_CONFIGURATION.choices[2], value: null, option: null }),
    '—',
  )
})

/* -------------------------------------------------------------------------
 * GRAF-COM-B1-UX-ACEITE-01 — identificador visível da configuração na lista
 * de rascunhos ("Configuração" · #1, #12) e no título do detalhe
 * ---------------------------------------------------------------------- */

test('U1: identificador visível é o `id` da rota, sem zero-padding', () => {
  assert.equal(formatConfigurationIdentifier(1), '#1')
  assert.equal(formatConfigurationIdentifier(12), '#12')
  assert.equal(formatConfigurationIdentifier(123), '#123')

  // O que a tela mostra é exatamente o segmento que a rota usa para abrir.
  assert.equal(
    formatConfigurationIdentifier(SAVED_CONFIGURATION.id),
    `#${SAVED_CONFIGURATION.id}`,
  )
  assert.equal(
    `/configuracoes-comerciais/${SAVED_CONFIGURATION.id}`,
    `/configuracoes-comerciais/${formatConfigurationIdentifier(SAVED_CONFIGURATION.id).slice(1)}`,
  )
})

test('U2: `id` inválido não vira `#NaN` na tabela', () => {
  assert.equal(formatConfigurationIdentifier(0), '—')
  assert.equal(formatConfigurationIdentifier(-1), '—')
  assert.equal(formatConfigurationIdentifier(Number.NaN), '—')
  assert.equal(formatConfigurationIdentifier(1.5), '—')
})

/* -------------------------------------------------------------------------
 * SPEC GRAF-UX-COM-B1-IMP-01 (W1) — duas ações distintas na entrada
 * contextual: "Configurações salvas" (identificar → continuar o mesmo
 * registro) e "Preencher nova" (registro independente, criado só ao salvar).
 * ---------------------------------------------------------------------- */

test('W1-1: característica salva é dita com o atributo e o valor reais', () => {
  assert.equal(configurationChoiceSummary(SAVED_CONFIGURATION.choices[0]), 'Acabamento: Brilhante')
  assert.equal(configurationChoiceSummary(SAVED_CONFIGURATION.choices[1]), 'Observação: sem moldura')
  assert.equal(configurationChoiceSummary(SAVED_CONFIGURATION.choices[2]), 'Espessura: 12.5000')
  assert.equal(configurationChoiceSummary(SAVED_CONFIGURATION.choices[3]), 'Iluminação: Sim')

  // Escolha sem valor gravado é dita "não informada" — a tela não preenche nada.
  assert.equal(
    configurationChoiceSummary({
      ...SAVED_CONFIGURATION.choices[0],
      option: null,
      option_id: null,
      value: null,
    }),
    'Acabamento: não informada',
  )
})

test('W1-2: prévia da listagem mostra conteúdo real e resume apenas o excedente', () => {
  const preview = configurationChoicesPreview(SAVED_CONFIGURATION)
  assert.equal(preview.total, 4)
  assert.equal(preview.labels.length, 2)
  assert.equal(preview.remaining, 2)
  assert.equal(preview.text, 'Acabamento: Brilhante · Observação: sem moldura · +2')

  // Duas escolhas cabem inteiras: nenhum "+0" é exibido.
  const two = configurationChoicesPreview({
    ...SAVED_CONFIGURATION,
    choices: SAVED_CONFIGURATION.choices.slice(0, 2),
  })
  assert.equal(two.remaining, 0)
  assert.equal(two.text, 'Acabamento: Brilhante · Observação: sem moldura')
  assert.equal(two.text.includes('+'), false)

  // Limite maior que o total não inventa linha nenhuma.
  const wide = configurationChoicesPreview(SAVED_CONFIGURATION, 10)
  assert.equal(wide.labels.length, 4)
  assert.equal(wide.remaining, 0)

  // Sem escolhas gravadas a célula diz o fato — nunca "0 preenchidas".
  const empty = configurationChoicesPreview({ ...SAVED_CONFIGURATION, choices: [] })
  assert.deepEqual(empty, { labels: [], total: 0, remaining: 0, text: CHOICES_EMPTY_LABEL })
  assert.doesNotMatch(empty.text, /preenchida/)
})

test('W1-3: dois rascunhos do mesmo item são distinguíveis por id e data', () => {
  const first = { ...SAVED_CONFIGURATION, id: 11, created_at: '2026-11-18T08:45:29-03:00' }
  const second = { ...SAVED_CONFIGURATION, id: 12, created_at: '2026-11-18T08:46:24-03:00' }

  assert.equal(formatConfigurationIdentifier(first.id), '#11')
  assert.equal(formatConfigurationIdentifier(second.id), '#12')
  assert.notEqual(
    formatConfigurationDateTime(first.created_at),
    formatConfigurationDateTime(second.created_at),
  )

  // As características são as mesmas: a tela não inventa diferença onde não há.
  assert.equal(configurationChoicesPreview(first).text, configurationChoicesPreview(second).text)
})

test('W1-4: aviso do novo preenchimento não promete alterar o que existe', () => {
  for (const count of [0, 1, 6]) {
    const notice = existingConfigurationsNotice(count)
    assert.match(notice, /registro independente/)
    assert.doesNotMatch(notice, /substitu|sobrescrev|atualiza a|atualiza as/i)
  }

  assert.match(existingConfigurationsNotice(0), /Nada é gravado/)
  assert.match(existingConfigurationsNotice(1), /1 configuração salva/)
  assert.match(existingConfigurationsNotice(6), /6 configurações salvas/)
})

test('W1-5: as duas ações não compartilham rótulo e a retomada não cria', () => {
  assert.equal(SAVED_CONFIGURATIONS_TAB_LABEL, 'Configurações salvas')
  assert.equal(NEW_CONFIGURATION_TAB_LABEL, 'Preencher nova')
  assert.notEqual(SAVED_CONFIGURATIONS_TAB_LABEL, NEW_CONFIGURATION_TAB_LABEL)

  // "Ver resumo" consulta; "Continuar" retoma o mesmo registro por id.
  assert.equal(SAVED_CONFIGURATION_SELECT_ACTION, 'Ver resumo')
  assert.equal(CONTINUE_CONFIGURATION_LABEL, 'Continuar configuração')
  assert.doesNotMatch(
    `${SAVED_CONFIGURATION_SELECT_ACTION} ${CONTINUE_CONFIGURATION_LABEL}`,
    /criar|copiar|nova/i,
  )
})

test('W1-6: ficha fixada é dita uma única vez, com ou sem código', () => {
  assert.equal(configurationPinnedSheetLabel(SAVED_CONFIGURATION.technical_sheet), 'HML04B-LUM · v1')

  // Sem código, o rótulo é só a versão — nunca "v1 · v1" nem "— · v1".
  const withoutCode = configurationPinnedSheetLabel({
    ...SAVED_CONFIGURATION.technical_sheet,
    code: null,
  })

  assert.equal(withoutCode, 'v1')

  assert.equal(configurationPinnedSheetLabel(null), '—')
})

/* -------------------------------------------------------------------------
 * W2 (GRAF-UX-COM-B1-IMP-02) — estado de gravação e identidade do cabeçalho
 *
 * O workspace passou a dizer, sem consultar o servidor, se o formulário tem
 * alteração não gravada e qual foi o último desfecho. Tudo aqui é derivação
 * pura de dois snapshots: nada é comparado com o banco e nada é enviado.
 * ---------------------------------------------------------------------- */

const snapshotFromSaved = (overrides = {}) => {
  const initial = initialConfigurationValues(SAVED_CONFIGURATION)

  return {
    widthInput: initial.widthInput,
    heightInput: initial.heightInput,
    values: initial.values,
    ...overrides,
  }
}

test('W2-1: a assinatura normaliza escala, separador decimal e ordem dos atributos', () => {
  const base = configurationFormSignature(snapshotFromSaved())

  // Mesma informação escrita de outro jeito: continua sendo o mesmo estado.
  assert.equal(
    configurationFormSignature(snapshotFromSaved({ widthInput: '0,9000', heightInput: '2.1' })),
    base,
  )

  // Espaço em volta de texto não é alteração.
  assert.equal(
    configurationFormSignature(
      snapshotFromSaved({ values: { ...snapshotFromSaved().values, 12: '  sem moldura  ' } }),
    ),
    base,
  )

  // A ordem dos atributos no objeto não muda a assinatura.
  const values = snapshotFromSaved().values
  const reversed = Object.fromEntries(Object.entries(values).reverse())

  assert.equal(configurationFormSignature(snapshotFromSaved({ values: reversed })), base)

  // Valor diferente muda.
  assert.notEqual(configurationFormSignature(snapshotFromSaved({ widthInput: '0.91' })), base)
  assert.notEqual(
    configurationFormSignature(snapshotFromSaved({ values: { ...values, 11: '103' } })),
    base,
  )
})

test('W2-2: alteração não gravada é decidida contra a linha de base', () => {
  const baseline = snapshotFromSaved()

  assert.equal(hasUnsavedConfigurationChanges(snapshotFromSaved(), baseline), false)
  assert.equal(
    hasUnsavedConfigurationChanges(snapshotFromSaved({ heightInput: '2.1001' }), baseline),
    true,
  )

  // Voltar ao valor original desfaz a alteração (não fica "sujo para sempre").
  const changed = snapshotFromSaved({ heightInput: '9' })
  assert.equal(hasUnsavedConfigurationChanges(changed, baseline), true)
  assert.equal(
    hasUnsavedConfigurationChanges({ ...changed, heightInput: baseline.heightInput }, baseline),
    false,
  )
})

test('W2-3: o estado de gravação tem precedência declarada, sem ambiguidade', () => {
  const key = (state) =>
    configurationSaveState({
      isReadOnly: false,
      isSaving: false,
      hasFailure: false,
      isDirty: false,
      hasRecord: false,
      ...state,
    }).key

  // A versão ativa é somente leitura: nenhum outro estado vence isso.
  assert.equal(key({ isReadOnly: true, isDirty: true, isSaving: true, hasFailure: true }), 'read-only')
  assert.equal(key({ isSaving: true, isDirty: true, hasFailure: true }), 'saving')

  // Falha de gravação vence "alterado": o dado digitado continua na tela.
  assert.equal(key({ hasFailure: true, isDirty: true }), 'failure')
  assert.equal(key({ isDirty: true, hasRecord: true }), 'dirty')

  // "Dados salvos" só quando nada mais está pendente.
  assert.equal(key({ hasRecord: true }), 'saved')
  assert.equal(key({ hasRecord: true, isDirty: true }), 'dirty')

  // Novo preenchimento ainda intocado não é "salvo".
  assert.equal(key({}), 'empty')

  // Todo estado tem rótulo, dica e classe do kit — o cabeçalho nunca mostra só o tom.
  const states = [1, 2, 3, 4, 5, 6].map((variant) =>
    configurationSaveState({
      isReadOnly: variant === 1,
      isSaving: variant === 2,
      hasFailure: variant === 3,
      isDirty: variant === 4,
      hasRecord: variant >= 5,
    }),
  )

  states.forEach((state) => {
    assert.ok(state.label.length > 0)
    assert.ok(state.hint.length > 0)
    assert.match(state.badgeClass, /^badge /)
  })

  // Nenhuma dica promete recálculo automático ao salvar.
  states.forEach((state) => assert.doesNotMatch(state.hint, /recalcula o custo sozinho/i))
})

test('W2-4: a tela diz que só os dados são gravados e nomeia a âncora das regras', () => {
  assert.match(SAVE_ONLY_DATA_NOTE, /apenas os dados/i)
  assert.match(SAVE_ONLY_DATA_NOTE, /consulte o custo/i)
  assert.doesNotMatch(SAVE_ONLY_DATA_NOTE, /preço|margem/i)

  assert.equal(COST_RULES_ANCHOR_LABEL, 'Regras de custo')
  assert.equal(IDENTITY_CARD_TITLE, 'Identificação')
  assert.equal(IDENTITY_COMPANY_FALLBACK, '—')
})

test('W2-5: identidade do cabeçalho cai do código para o nome e depois para o id', () => {
  assert.equal(configurationSheetIdentityLabel(SAVED_CONFIGURATION.technical_sheet), 'HML04B-LUM')

  // P-W1-01: código nulo não pode virar `—` (isso lia como "sem ficha").
  const withoutCode = { ...SAVED_CONFIGURATION.technical_sheet, code: null }
  assert.equal(configurationSheetIdentityLabel(withoutCode), 'Letreiro luminoso em LED')

  const withoutName = { ...withoutCode, name: '   ' }
  assert.equal(configurationSheetIdentityLabel(withoutName), 'Ficha #9')

  assert.equal(configurationSheetIdentityLabel(null), '—')

  // A dica diz de onde veio a identificação, sem inventar código.
  assert.match(configurationSheetIdentityHint(SAVED_CONFIGURATION.technical_sheet), /HML04B-LUM|Versão fixada/)
  assert.match(configurationSheetIdentityHint(withoutCode), /não devolveu o código/)
  assert.match(
    configurationSheetIdentityHint(SAVED_CONFIGURATION.technical_sheet),
    /v1\./,
  )
  assert.match(configurationSheetIdentityHint(null), /rascunho/)
})

test('W2-6: a chave da prévia muda com o formulário, com a gravação e com as regras', () => {
  const signature = configurationFormSignature(snapshotFromSaved())
  const savedAt = '2026-11-17T13:00:00+00:00'

  const base = configurationPreviewContextKey({ signature, savedAt, costRulesVersion: 0 })

  // Mesma entrada, mesma chave: reabrir o painel não marca "resultado anterior".
  assert.equal(configurationPreviewContextKey({ signature, savedAt, costRulesVersion: 0 }), base)

  // Cada uma das três origens invalida a prévia por conta própria.
  assert.notEqual(
    configurationPreviewContextKey({ signature: `${signature}!`, savedAt, costRulesVersion: 0 }),
    base,
    'formulário',
  )
  assert.notEqual(
    configurationPreviewContextKey({
      signature,
      savedAt: '2026-11-17T13:05:00+00:00',
      costRulesVersion: 0,
    }),
    base,
    'gravação do registro',
  )
  assert.notEqual(
    configurationPreviewContextKey({ signature, savedAt, costRulesVersion: 1 }),
    base,
    'regras de custo',
  )

  // Rascunho ainda não gravado tem chave própria (`savedAt` ausente).
  assert.equal(
    configurationPreviewContextKey({ signature, savedAt: null, costRulesVersion: 0 }),
    `${signature}@-#0`,
  )
})

/* -------------------------------------------------------------------------
 * TAREFA 10 / Pacote 1B — listagem consolidada `/configuracoes-comerciais`
 * `GET /commercial/configurations?exclude_archived=1` (§5.2, `CB1-E03`)
 *
 * A tela é a porta de entrada que faltava: até aqui a configuração só existia
 * escopada a um item. O que se prova aqui é a **cópia e a leitura** — a página
 * em si (portões, grid, estados) é do roteiro CDP, não do Node puro.
 * ---------------------------------------------------------------------- */

test('T-LC-01 — colunas da listagem consolidada, na ordem que a tela monta', () => {
  assert.deepEqual(ALL_CONFIGURATION_COLUMNS, {
    item: 'Item',
    identifier: 'Configuração',
    status: 'Situação',
    measures: 'Medidas',
    area: 'Área',
    sheet: 'Ficha fixada',
    createdAt: 'Criada em',
    actions: 'Ações',
  })

  // Nenhum rótulo vazio: a coluna sem cabeçalho quebra a leitura do grid.
  for (const [key, label] of Object.entries(ALL_CONFIGURATION_COLUMNS)) {
    assert.ok(label.trim() !== '', `coluna ${key} sem rótulo`)
  }
})

test('T-LC-02 — a contagem do cabeçalho usa o total do envelope, não as linhas', () => {
  assert.equal(allConfigurationsCountLabel(0), '0 configurações')
  assert.equal(allConfigurationsCountLabel(1), '1 configuração')
  assert.equal(allConfigurationsCountLabel(14), '14 configurações')

  // A lista chega truncada em 100; a contagem continua dizendo o total real.
  assert.equal(allConfigurationsCountLabel(140), '140 configurações')
})

test('T-LC-03 — truncamento é dito em voz alta quando `meta.total` excede as linhas', () => {
  assert.equal(allConfigurationsTruncatedLabel(100, 140), 'Exibindo 100 de 140 configurações.')

  // Sem os dois números não há nota (a tela só a renderiza quando truncou).
  assert.ok(!allConfigurationsTruncatedLabel(100, 140).includes('{'))
})

test('T-LC-04 — o filtro de situação oferece só as vivas', () => {
  assert.deepEqual(
    ALL_CONFIGURATION_STATUS_FILTERS.map((option) => option.value),
    ['draft', 'ready'],
  )
  assert.deepEqual(
    ALL_CONFIGURATION_STATUS_FILTERS.map((option) => option.label),
    ['Rascunho', 'Pronta'],
  )

  // Arquivada não é oferecida: `exclude_archived` já a tirou do conjunto, e um
  // filtro que nunca casa é promessa falsa.
  assert.ok(!ALL_CONFIGURATION_STATUS_FILTERS.some((option) => option.value === 'archived'))
})

test('T-LC-04b — o filtro abre em "Todas as situações" e pode ser desfeito', () => {
  // `DataGrid` inicializa todo filtro em `'all'`, mas **não** cria a opção; sem
  // ela o `<select>` abre em branco e o filtro deixa de ser removível.
  assert.equal(ALL_CONFIGURATIONS_STATUS_FILTER_ALL, 'Todas as situações')
  assert.ok(ALL_CONFIGURATIONS_STATUS_FILTER_ALL.trim() !== '')

  // A opção "sem filtro" não é uma situação: por isso vive fora da constante
  // que descreve o que o servidor devolve.
  assert.ok(
    !ALL_CONFIGURATION_STATUS_FILTERS.some(
      (option) => option.label === ALL_CONFIGURATIONS_STATUS_FILTER_ALL,
    ),
  )
})

test('T-LC-05 — `configurationCatalogItemLabel` resolve item parcial sem inventar dado', () => {
  const item = { id: 5, code: 'IND-001', name: 'Banner', unit: 'unit', unit_label: 'Unidade (un)' }

  assert.equal(configurationCatalogItemLabel(item, 7), 'IND-001 · Banner')

  // Só um dos dois: o rótulo é o que existe, sem separador solto.
  assert.equal(configurationCatalogItemLabel({ ...item, name: null }, 7), 'IND-001')
  assert.equal(configurationCatalogItemLabel({ ...item, code: null }, 7), 'Banner')

  // Espaço em branco não é dado.
  assert.equal(configurationCatalogItemLabel({ ...item, code: '   ', name: 'Banner' }, 7), 'Banner')

  // Sem os dois, a linha continua identificável pela configuração — e não some.
  assert.equal(
    configurationCatalogItemLabel({ ...item, code: null, name: null }, 7),
    'Item de catálogo da configuração #7',
  )
  assert.equal(configurationCatalogItemLabel(null), 'Item de catálogo')
  assert.equal(configurationCatalogItemLabel(null, 0), 'Item de catálogo')
})

test('T-LC-06 — a cópia da listagem não promete cálculo nem criação', () => {
  // Nada de número na tela: área e medidas vêm do servidor (`DA-03`).
  assert.ok(!ALL_CONFIGURATIONS_CARD_DESCRIPTION.includes('R$'))
  assert.ok(!ALL_CONFIGURATIONS_SEARCH_PLACEHOLDER.includes('R$'))

  // A criação **não** acontece aqui: ela nasce do item, pela ação "Configurar".
  assert.match(ALL_CONFIGURATIONS_EMPTY, /Configurar/)
  assert.match(ALL_CONFIGURATIONS_EMPTY_OWNER_HINT, /não criar/)
  assert.match(ALL_CONFIGURATIONS_EMPTY_OWNER_HINT, /catálogo/)

  // Arquivada fica fora da lista **e** da contagem (o servidor exclui).
  assert.match(ALL_CONFIGURATIONS_CARD_DESCRIPTION, /arquivadas/)
  assert.match(ALL_CONFIGURATIONS_CARD_DESCRIPTION, /contagem/)

  // A tela restrita nomeia o escopo, para o pedido de permissão ser acionável.
  assert.match(ALL_CONFIGURATIONS_RESTRICTED_SCOPE_NOTE, /commercial\.configurations\.view/)

  // A entrada existe porque o escopo não publica menu.
  assert.equal(ALL_CONFIGURATIONS_ENTRY_LABEL, 'Configurações salvas')
})

