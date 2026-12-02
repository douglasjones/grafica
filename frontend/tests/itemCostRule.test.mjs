/**
 * SPEC GRAF-COM-B1-FE-02 — testes do núcleo puro das regras de custo comercial
 * (`lib/itemCostRule.ts`).
 *
 * Rodam em Node puro (`node --test`), como os testes da configuração do item:
 * o módulo não importa React nem os serviços e o Node lê o TypeScript direto.
 * O que se prova é o **contrato do formulário** — as 29 chaves sempre
 * presentes, o `null` no que a condição/efeito não usa, as duas estritas
 * deliberadas e a leitura do `422`/`404`/`409` — não o HTTP real (esse é do
 * serviço e do roteiro CDP).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  COST_RULE_CLOSE_LABEL,
  COST_RULE_CODE_MAX,
  COST_RULE_CONDITIONS,
  COST_RULE_CONSUMPTION_SOURCES,
  COST_RULE_DECIMAL_HINTS,
  COST_RULE_EFFECTS,
  COST_RULE_FORM_STEPS,
  COST_RULE_LIST_COLUMNS,
  COST_RULE_MAINTENANCE_NOTE,
  COST_RULE_MEASURE_FIELDS,
  COST_RULE_NOTES_MAX,
  COST_RULE_OPEN_LABEL,
  COST_RULE_PANEL_CLOSED_HINT,
  COST_RULE_PAYLOAD_KEYS,
  COST_RULE_PRECEDENCE_MAX,
  COST_RULE_PRECEDENCE_NOTE,
  COST_RULE_SECTION_PURPOSE,
  COST_RULE_SECTION_TITLE,
  buildCostRulePayload,
  costRuleConditionSummary,
  costRuleDecimalLabel,
  costRuleEffectSummary,
  costRuleFormStepOf,
  costRuleFormValues,
  costRuleListSummary,
  costRuleQuantityHint,
  costRuleQuantityLabel,
  costRuleStatusActionLabel,
  costRuleTechnicalLabel,
  describeCostRuleError,
  emptyCostRuleFormValues,
  nextCostRulePrecedence,
  sortCostRules,
  validateCostRuleValues,
} from '../lib/itemCostRule.ts'

/* O título da área e o atalho do cabeçalho dizem exatamente a mesma coisa. */
import { COST_RULES_ANCHOR_LABEL } from '../lib/itemConfiguration.ts'

/* -------------------------------------------------------------------------
 * Fixtures — recorte de `ItemCostRulePresenter::toArray()` (§5.6.2)
 * ---------------------------------------------------------------------- */

const RULE_REPLACE = {
  id: 7,
  catalog_item: {
    id: 3,
    code: 'CART-01',
    name: 'Cartão de visita',
    unit: 'unit',
    unit_label: 'Unidade',
    status: 'active',
  },
  technical_sheet: {
    id: 5,
    code: 'FT-CART',
    name: 'Cartão 9x5',
    version_id: 12,
    version: 2,
    version_label: 'v2',
    version_status: 'active',
  },
  code: 'R-001',
  name: 'Couchê vira fosco',
  notes: null,
  condition_type: 'attribute_option_is',
  catalog_item_attribute_id: 11,
  compare_option_id: 101,
  compare_number_min: null,
  compare_number_max: null,
  compare_boolean: null,
  measure_field: null,
  options: [],
  effect_type: 'replace_material',
  target_stage_id: null,
  target_material_link_id: 40,
  stage_key: null,
  value_material_id: 9,
  value_resource_id: null,
  consumption_source: null,
  value_quantity: null,
  value_unit: null,
  factor_material_unit: null,
  factor_base_unit: null,
  value_minutes: null,
  quantity: null,
  is_primary: null,
  effect_payload: null,
  precedence: 3,
  is_active: true,
  created_at: null,
  updated_at: null,
}

const formFor = (overrides = {}) => ({ ...emptyCostRuleFormValues(5), ...overrides })

const payloadFor = (values) =>
  buildCostRulePayload({ catalogItemId: 3, technicalSheetVersionId: 12, values })

/* -------------------------------------------------------------------------
 * T-CR-01 — o corpo tem sempre as 29 chaves aceitas (`D-3`/`D-9`)
 * ---------------------------------------------------------------------- */

test('T-CR-01: payload traz exatamente as 29 chaves aceitas, na ordem da tabela', () => {
  const { payload } = payloadFor(formFor({ code: 'R-1', name: 'Sempre reajusta' }))

  assert.equal(COST_RULE_PAYLOAD_KEYS.length, 29)
  assert.equal(new Set(COST_RULE_PAYLOAD_KEYS).size, 29, 'nenhuma chave repetida')
  assert.deepEqual(Object.keys(payload), [...COST_RULE_PAYLOAD_KEYS])
  assert.equal(payload.catalog_item_id, 3)
  assert.equal(payload.technical_sheet_version_id, 12)
})

test('T-CR-01b: chave que a tela não alimenta sai null/vazio, nunca ausente', () => {
  const { payload } = payloadFor(formFor({ code: 'R-1', name: 'Sempre reajusta' }))

  assert.equal(payload.stage_key, null)
  assert.equal(payload.factor_material_unit, null)
  assert.equal(payload.factor_base_unit, null)
  assert.equal(payload.effect_payload, null)
  assert.deepEqual(payload.option_ids, [])
})

/* -------------------------------------------------------------------------
 * T-CR-02 — condição/efeito só preenchem o que lhes pertence
 * ---------------------------------------------------------------------- */

test('T-CR-02: condição `always` não manda nenhum campo de comparação', () => {
  const { payload, valid } = payloadFor(
    formFor({ code: 'R-2', name: 'Sempre 12,5 min', effect_type: 'set_run_time', target_stage_id: '31', value_minutes: '12.5000' }),
  )

  assert.equal(valid, true)
  assert.equal(payload.condition_type, 'always')
  assert.equal(payload.catalog_item_attribute_id, null)
  assert.equal(payload.compare_option_id, null)
  assert.equal(payload.compare_number_min, null)
  assert.equal(payload.compare_number_max, null)
  assert.equal(payload.compare_boolean, null)
  assert.equal(payload.measure_field, null)
  assert.equal(payload.effect_type, 'set_run_time')
  assert.equal(payload.target_stage_id, 31)
  assert.equal(payload.target_material_link_id, null)
  assert.equal(payload.value_minutes, '12.5000')
  assert.equal(payload.value_quantity, null)
  assert.equal(payload.value_resource_id, null)
  assert.equal(payload.is_primary, null)
  assert.deepEqual(payload.option_ids, [])
})

test('T-CR-03: `attribute_option_in` mantém o conjunto e limpa a opção única', () => {
  const { payload, valid } = payloadFor(
    formFor({
      code: 'R-3',
      name: 'Acabamento em fosco ou brilhante',
      condition_type: 'attribute_option_in',
      catalog_item_attribute_id: '11',
      compare_option_id: '101',
      option_ids: [101, 102],
      effect_type: 'set_material_unit',
      target_material_link_id: '40',
      value_unit: 'sheet',
    }),
  )

  assert.equal(valid, true)
  assert.equal(payload.catalog_item_attribute_id, 11)
  assert.equal(payload.compare_option_id, null, 'opção única não se aplica ao conjunto')
  assert.deepEqual(payload.option_ids, [101, 102])
  assert.equal(payload.value_unit, 'sheet')
  assert.equal(payload.target_material_link_id, 40)
  assert.equal(payload.target_stage_id, null)
})

test('T-CR-04: `measure_between` guarda a medida e a faixa, sem característica', () => {
  const { payload, valid } = payloadFor(
    formFor({
      code: 'R-4',
      name: 'Largura até meio metro',
      condition_type: 'measure_between',
      catalog_item_attribute_id: '11',
      measure_field: 'width_m',
      compare_number_min: '0.1000',
      compare_number_max: '0.5000',
      effect_type: 'remove_stage',
      target_stage_id: '31',
      option_ids: [101],
    }),
  )

  assert.equal(valid, true)
  assert.equal(payload.catalog_item_attribute_id, null, 'medida não usa característica')
  assert.equal(payload.measure_field, 'width_m')
  assert.equal(payload.compare_number_min, '0.1000')
  assert.equal(payload.compare_number_max, '0.5000')
  assert.deepEqual(payload.option_ids, [], 'conjunto só existe em attribute_option_in')
})


/* -------------------------------------------------------------------------
 * T-CR-05 — as duas estritas deliberadas da tela
 * ---------------------------------------------------------------------- */

test('T-CR-05: consumo por área continua exigindo a quantidade (estrita 1)', () => {
  const values = formFor({
    code: 'R-5',
    name: 'Consumo por área',
    effect_type: 'set_material_consumption',
    target_material_link_id: '40',
    consumption_source: 'area',
    value_quantity: '',
  })

  const { payload, errors, valid } = payloadFor(values)

  assert.equal(valid, false)
  assert.equal(errors.value_quantity, 'Informe a quantidade consumida.')
  assert.equal(payload.consumption_source, 'area')
  assert.equal(payload.value_quantity, null)
})

test('T-CR-05b: consumo com quantidade preenche só os campos do efeito', () => {
  const { payload, valid } = payloadFor(
    formFor({
      code: 'R-5b',
      name: 'Consumo fixo',
      effect_type: 'set_material_consumption',
      target_material_link_id: '40',
      target_stage_id: '31',
      consumption_source: 'fixed',
      value_quantity: '0.1250',
      value_minutes: '9.0000',
      value_unit: 'sheet',
    }),
  )

  assert.equal(valid, true)
  assert.equal(payload.target_material_link_id, 40)
  assert.equal(payload.target_stage_id, null, 'alvo do efeito é o vínculo, não a etapa')
  assert.equal(payload.consumption_source, 'fixed')
  assert.equal(payload.value_quantity, '0.1250')
  assert.equal(payload.value_minutes, null)
  assert.equal(payload.value_unit, null)
})

test('T-CR-05c: `add_stage` e `has_customer_material` não são oferecidos (estrita 2)', () => {
  assert.equal(COST_RULE_EFFECTS.some((effect) => effect.value === 'add_stage'), false)
  assert.equal(
    COST_RULE_CONDITIONS.some((condition) => condition.value === 'has_customer_material'),
    false,
  )
  assert.equal(COST_RULE_EFFECTS.length, 8)
  assert.equal(COST_RULE_CONDITIONS.length, 6)
  assert.equal(COST_RULE_MEASURE_FIELDS.length, 3)
})

test('T-CR-05d: alvo do efeito decide qual id vai no corpo', () => {
  const stage = payloadFor(
    formFor({
      code: 'R-5d-1',
      name: 'Recurso na etapa',
      effect_type: 'add_resource',
      target_stage_id: '31',
      target_material_link_id: '40',
      value_resource_id: '9',
      quantity: '2.0000',
      is_primary: 'true',
    }),
  )

  assert.equal(stage.valid, true)
  assert.equal(stage.payload.target_stage_id, 31)
  assert.equal(stage.payload.target_material_link_id, null)
  assert.equal(stage.payload.value_resource_id, 9)
  assert.equal(stage.payload.quantity, '2.0000')
  assert.equal(stage.payload.is_primary, true)

  const removed = payloadFor(
    formFor({
      code: 'R-5d-2',
      name: 'Remove recurso',
      effect_type: 'remove_resource',
      target_stage_id: '31',
      value_resource_id: '9',
      quantity: '2.0000',
      is_primary: 'true',
    }),
  )

  assert.equal(removed.valid, true)
  assert.equal(removed.payload.quantity, null, 'quantidade só existe em add_resource')
  assert.equal(removed.payload.is_primary, null, 'principal só existe em add_resource')
})

/* -------------------------------------------------------------------------
 * T-CR-06 — validação de formulário (espelho da camada 2)
 * ---------------------------------------------------------------------- */

test('T-CR-06: campos obrigatórios e limites', () => {
  const errors = validateCostRuleValues(
    formFor({
      code: '   ',
      name: 'x'.repeat(121),
      notes: 'y'.repeat(COST_RULE_NOTES_MAX + 1),
      precedence: '0',
      effect_type: 'set_run_time',
    }),
  )

  assert.equal(errors.code, 'Informe o código da regra.')
  assert.equal(errors.name, `O nome aceita no máximo 120 caracteres.`)
  assert.equal(errors.notes, `As observações aceitam no máximo 255 caracteres.`)
  assert.equal(errors.precedence, `A precedência vai de 1 a ${COST_RULE_PRECEDENCE_MAX}.`)
  assert.equal(errors.target_stage_id, 'Selecione a etapa alvo do efeito.')
})

test('T-CR-06b: código acima do limite e precedência não numérica', () => {
  const errors = validateCostRuleValues(
    formFor({
      code: 'z'.repeat(COST_RULE_CODE_MAX + 1),
      name: 'Ok',
      precedence: '1.5',
      effect_type: '',
    }),
  )

  assert.equal(errors.code, `O código aceita no máximo ${COST_RULE_CODE_MAX} caracteres.`)
  assert.equal(errors.precedence, 'Informe a precedência como número inteiro.')
  assert.equal(errors.effect_type, 'Selecione o tipo de efeito.')
})

test('T-CR-06c: faixa invertida é recusada na tela, sem round-trip', () => {
  const errors = validateCostRuleValues(
    formFor({
      code: 'R-6c',
      name: 'Faixa invertida',
      condition_type: 'attribute_number_between',
      catalog_item_attribute_id: '11',
      compare_number_min: '0.5000',
      compare_number_max: '0.1000',
      effect_type: 'remove_stage',
      target_stage_id: '31',
    }),
  )

  assert.equal(errors.compare_number_min, 'O início da faixa não pode ser maior que o fim.')
})

test('T-CR-06d: faixa igual é aceita e a comparação não sofre erro de ponto flutuante', () => {
  const errors = validateCostRuleValues(
    formFor({
      code: 'R-6d',
      name: 'Faixa de um ponto',
      condition_type: 'attribute_number_between',
      catalog_item_attribute_id: '11',
      compare_number_min: '10.0001',
      compare_number_max: '10.0002',
      effect_type: 'remove_stage',
      target_stage_id: '31',
    }),
  )

  assert.deepEqual(errors, {})
})

test('T-CR-06e: casas além da escala da coluna são recusadas', () => {
  const errors = validateCostRuleValues(
    formFor({
      code: 'R-6e',
      name: 'Casas demais',
      effect_type: 'set_run_time',
      target_stage_id: '31',
      value_minutes: '10.12345',
    }),
  )

  assert.equal(errors.value_minutes, 'Os minutos aceitam até 6 dígitos inteiros e 4 casas decimais.')
})

test('T-CR-06f: quantidade consumida zero é recusada; minutos zero são aceitos', () => {
  const consumption = validateCostRuleValues(
    formFor({
      code: 'R-6f',
      name: 'Consumo zero',
      effect_type: 'set_material_consumption',
      target_material_link_id: '40',
      consumption_source: 'fixed',
      value_quantity: '0.0000',
    }),
  )

  assert.equal(consumption.value_quantity, 'A quantidade consumida deve ser maior que zero.')

  const setup = payloadFor(
    formFor({
      code: 'R-6f-2',
      name: 'Preparação Zero',
      effect_type: 'set_setup_time',
      target_stage_id: '31',
      value_minutes: '0.0000',
    }),
  )

  assert.equal(setup.valid, true)
  assert.equal(setup.payload.value_minutes, '0.0000')
})

test('T-CR-06g: condição sem atributo e conjunto vazio são ancorados', () => {
  const errors = validateCostRuleValues(
    formFor({
      code: 'R-6g',
      name: 'Conjunto vazio',
      condition_type: 'attribute_option_in',
      effect_type: 'remove_stage',
      target_stage_id: '31',
    }),
  )

  assert.equal(errors.catalog_item_attribute_id, 'Selecione a característica da condição.')
  assert.equal(errors.option_ids, 'Selecione ao menos uma opção.')
})


/* -------------------------------------------------------------------------
 * T-CR-07 — ida e volta: regra persistida → formulário → payload
 * ---------------------------------------------------------------------- */

test('T-CR-07: editar sem mexer reenvia o mesmo conteúdo semântico', () => {
  const values = costRuleFormValues(RULE_REPLACE)
  const { payload, valid } = payloadFor(values)

  assert.equal(valid, true)
  assert.equal(payload.code, 'R-001')
  assert.equal(payload.name, 'Couchê vira fosco')
  assert.equal(payload.notes, null)
  assert.equal(payload.precedence, 3)
  assert.equal(payload.condition_type, 'attribute_option_is')
  assert.equal(payload.catalog_item_attribute_id, 11)
  assert.equal(payload.compare_option_id, 101)
  assert.equal(payload.effect_type, 'replace_material')
  assert.equal(payload.target_material_link_id, 40)
  assert.equal(payload.value_material_id, 9)
  assert.deepEqual(payload.option_ids, [])
})

test('T-CR-07b: `stage_key` da regra gravada não volta no corpo (chave da tela, não do formulário)', () => {
  const values = costRuleFormValues({ ...RULE_REPLACE, stage_key: 'etapa-3' })
  const { payload } = payloadFor(values)

  assert.equal(payload.stage_key, null)
})

test('T-CR-07c: regra com conjunto de opções reconstrói `option_ids` na edição', () => {
  const values = costRuleFormValues({
    ...RULE_REPLACE,
    condition_type: 'attribute_option_in',
    compare_option_id: null,
    options: [
      { id: 101, label: 'Fosco' },
      { id: 102, label: null },
    ],
  })

  assert.deepEqual(values.option_ids, [101, 102])
  assert.equal(values.compare_option_id, '')

  const { payload } = payloadFor(values)
  assert.deepEqual(payload.option_ids, [101, 102])
})

test('T-CR-07d: booleano e decimal voltam como texto de formulário', () => {
  const values = costRuleFormValues({
    ...RULE_REPLACE,
    condition_type: 'attribute_boolean_is',
    compare_option_id: null,
    compare_boolean: false,
    effect_type: 'add_resource',
    target_material_link_id: null,
    target_stage_id: 31,
    value_material_id: null,
    value_resource_id: 9,
    quantity: '2.5000',
    is_primary: false,
  })

  assert.equal(values.compare_boolean, 'false')
  assert.equal(values.quantity, '2.5000')
  assert.equal(values.is_primary, 'false')

  const { payload, valid } = payloadFor(values)
  assert.equal(valid, true)
  assert.equal(payload.compare_boolean, false)
  assert.equal(payload.quantity, '2.5000')
  assert.equal(payload.is_primary, false)
})

/* -------------------------------------------------------------------------
 * T-CR-08 — leitura do erro HTTP (§11.3)
 * ---------------------------------------------------------------------- */

const httpError = (status, data) => Object.assign(new Error('Request failed'), {
  response: { status, data },
})

test('T-CR-08: `422` duplicado ancorado em `code`/`precedence`', () => {
  const code = describeCostRuleError(
    httpError(422, {
      message: 'Já existe regra com este código nesta versão do item.',
      code: 'configuration.rule_code_duplicated',
      errors: { code: ['Já existe regra com este código nesta versão do item.'] },
    }),
    'Não foi possível salvar a regra.',
  )

  assert.equal(code.status, 422)
  assert.equal(code.code, 'configuration.rule_code_duplicated')
  assert.equal(code.isValidation, true)
  assert.equal(code.fieldErrors.code, 'Já existe regra com este código nesta versão do item.')
  assert.equal(code.message, 'Já existe regra com este código nesta versão do item.')

  const precedence = describeCostRuleError(
    httpError(422, {
      message: 'Já existe regra com a precedência 3.',
      code: 'configuration.rule_precedence_duplicated',
      errors: { precedence: ['Já existe regra com a precedência 3.'] },
    }),
    'Não foi possível salvar a regra.',
  )

  assert.equal(precedence.fieldErrors.precedence, 'Já existe regra com a precedência 3.')
})

test('T-CR-08b: `404` de regra e `404` de referência não se confundem', () => {
  const missing = describeCostRuleError(
    httpError(404, { message: 'Regra de custo não encontrada.', code: 'configuration.rule_not_found', errors: { id: ['Regra de custo não encontrada.'] } }),
    'Não foi possível carregar a regra.',
  )

  assert.equal(missing.isNotFound, true)
  assert.equal(missing.isValidation, false)
  assert.equal(missing.code, 'configuration.rule_not_found')

  const reference = describeCostRuleError(
    httpError(404, { message: 'Referência não encontrada.', code: 'configuration.reference_not_found', errors: { value_material_id: ['Referência não encontrada.'] } }),
    'Não foi possível salvar a regra.',
  )

  assert.equal(reference.fieldErrors.value_material_id, 'Referência não encontrada.')
})

test('T-CR-08c: `409`, `403` e falha sem corpo', () => {
  const conflict = describeCostRuleError(
    httpError(409, { message: 'Duas regras alteram o mesmo alvo com valores diferentes.', code: 'configuration.rule_conflict' }),
    'Não foi possível salvar a regra.',
  )

  assert.equal(conflict.isConflict, true)
  assert.deepEqual(conflict.fieldErrors, {})

  const forbidden = describeCostRuleError(httpError(403, { message: 'Sem permissão.' }), 'fallback')

  assert.equal(forbidden.isForbidden, true)
  assert.equal(forbidden.code, null)

  const unknown = describeCostRuleError(new Error('Network Error'), 'Falha de rede.')

  assert.equal(unknown.status, null)
  assert.equal(unknown.message, 'Network Error')

  const blank = describeCostRuleError({}, 'Falha de rede.')

  assert.equal(blank.message, 'Falha de rede.')
  assert.equal(blank.isValidation, false)
})


test('T-CR-08d: `5xx` não vaza a exceção do servidor na tela', () => {
  const failure = describeCostRuleError(
    httpError(500, {
      message: "SQLSTATE[42S02]: Base table or view not found: 1146 Table 'gpros_grafica_dev.item_cost_effect_rules' doesn't exist",
    }),
    'Falha ao carregar as regras de custo.',
  )

  assert.equal(failure.status, 500)
  assert.equal(failure.isServerFailure, true)
  assert.equal(failure.message, 'Falha ao carregar as regras de custo.')
  assert.match(failure.serverMessage, /SQLSTATE/)
  assert.equal(
    failure.isValidation || failure.isNotFound || failure.isConflict || failure.isForbidden,
    false,
    'falha interna não vira erro de campo',
  )

  const gateway = describeCostRuleError(
    Object.assign(new Error('Request failed with status code 503'), {
      response: { status: 503, data: '<html>Service Unavailable</html>' },
    }),
    'Falha ao carregar as regras de custo.',
  )

  assert.equal(gateway.message, 'Falha ao carregar as regras de custo.')
  assert.equal(gateway.isServerFailure, true)
})


test('T-CR-09: condição em pt-BR com os rótulos que a tela resolve', () => {
  const resolve = {
    attributeName: (id) => (id === 11 ? 'Acabamento' : null),
    optionLabel: (id) => (id === 101 ? 'Fosco' : null),
  }

  assert.equal(costRuleConditionSummary(RULE_REPLACE, resolve), 'Acabamento é Fosco')
  assert.equal(
    costRuleConditionSummary({ ...RULE_REPLACE, condition_type: 'always' }, resolve),
    'Sempre',
  )
  assert.equal(
    costRuleConditionSummary({ ...RULE_REPLACE, condition_type: 'attribute_boolean_is', compare_boolean: true }, resolve),
    'Acabamento é sim',
  )
  assert.equal(
    costRuleConditionSummary(
      {
        ...RULE_REPLACE,
        condition_type: 'attribute_option_in',
        options: [{ id: 101, label: 'Fosco' }, { id: 102, label: 'Brilhante' }],
      },
      resolve,
    ),
    'Acabamento em Fosco, Brilhante',
  )
  assert.equal(
    costRuleConditionSummary(
      { ...RULE_REPLACE, condition_type: 'measure_between', measure_field: 'width_m', compare_number_min: '0.2000', compare_number_max: '0.5000' },
      resolve,
    ),
    'Largura (m) entre 0,2 e 0,5',
  )
  assert.equal(
    costRuleConditionSummary({ ...RULE_REPLACE, catalog_item_attribute_id: null }),
    'característica é opção #101',
    'sem resolvedor nem atributo, a frase continua legível',
  )
})

test('T-CR-09b: efeito em pt-BR cobre os oito valores do vocabulário', () => {
  const resolve = {
    stageName: (id) => (id === 31 ? 'Impressão' : null),
    materialLinkLabel: (id) => (id === 40 ? 'Papel do miolo' : null),
    materialName: (id) => (id === 9 ? 'Couchê 250g' : null),
    resourceName: (id) => (id === 8 ? 'Guilhotina' : null),
    unitLabel: (value) => (value === 'sheet' ? 'Folha' : null),
  }

  assert.equal(
    costRuleEffectSummary(RULE_REPLACE, resolve),
    'Trocar Papel do miolo por Couchê 250g',
  )
  assert.equal(
    costRuleEffectSummary(
      { ...RULE_REPLACE, effect_type: 'set_material_consumption', consumption_source: 'area', value_quantity: '0.0450' },
      resolve,
    ),
    'Consumo de Papel do miolo: 0,045 (por m²)',
  )
  assert.equal(
    costRuleEffectSummary({ ...RULE_REPLACE, effect_type: 'set_material_unit', value_unit: 'sheet' }, resolve),
    'Unidade de Papel do miolo: Folha',
  )
  assert.equal(
    costRuleEffectSummary(
      { ...RULE_REPLACE, effect_type: 'set_run_time', target_material_link_id: null, target_stage_id: 31, value_minutes: '12.5000' },
      resolve,
    ),
    'Tempo de execução de Impressão: 12,5 min',
  )
  assert.equal(
    costRuleEffectSummary(
      { ...RULE_REPLACE, effect_type: 'set_setup_time', target_material_link_id: null, target_stage_id: 31, value_minutes: '0.0000' },
      resolve,
    ),
    'Tempo de preparação de Impressão: 0 min',
  )
  assert.equal(
    costRuleEffectSummary(
      { ...RULE_REPLACE, effect_type: 'remove_stage', target_material_link_id: null, target_stage_id: 31 },
      resolve,
    ),
    'Remover Impressão',
  )
  assert.equal(
    costRuleEffectSummary(
      { ...RULE_REPLACE, effect_type: 'add_resource', target_material_link_id: null, target_stage_id: 31, value_resource_id: 8, quantity: '2.0000' },
      resolve,
    ),
    'Acrescentar Guilhotina (2) em Impressão',
  )
  assert.equal(
    costRuleEffectSummary(
      { ...RULE_REPLACE, effect_type: 'remove_resource', target_material_link_id: null, target_stage_id: 31, value_resource_id: 8 },
      resolve,
    ),
    'Remover Guilhotina de Impressão',
  )
})

test('T-CR-09c: ordem da listagem e próxima precedência', () => {
  const rules = [
    { ...RULE_REPLACE, id: 30, precedence: 5 },
    { ...RULE_REPLACE, id: 10, precedence: 2 },
    { ...RULE_REPLACE, id: 20, precedence: 2 },
  ]

  assert.deepEqual(sortCostRules(rules).map((rule) => rule.id), [10, 20, 30])
  assert.equal(rules[0].id, 30, 'a ordenação não altera o array recebido')
  assert.equal(nextCostRulePrecedence(rules), 6)
  assert.equal(nextCostRulePrecedence([]), 1)
  assert.equal(
    nextCostRulePrecedence([{ ...RULE_REPLACE, precedence: COST_RULE_PRECEDENCE_MAX }]),
    COST_RULE_PRECEDENCE_MAX,
    'não estoura o limite da coluna',
  )
})

test('T-CR-09d: decimal de coluna vira texto curto e rótulo de ação é o destino', () => {
  assert.equal(costRuleDecimalLabel('12.5000'), '12,5')
  assert.equal(costRuleDecimalLabel('10.0000'), '10')
  assert.equal(costRuleDecimalLabel('0.0450'), '0,045')
  assert.equal(costRuleDecimalLabel(null), '—')
  assert.equal(costRuleDecimalLabel('   '), '—')

  assert.equal(costRuleStatusActionLabel(true), 'Inativar')
  assert.equal(costRuleStatusActionLabel(false), 'Ativar')
})

/* -------------------------------------------------------------------------
 * W3 — manutenção secundária (SPEC GRAF-UX-COM-B1-IMP-03)
 *
 * A onda não mudou contrato nem motor: prova-se a **apresentação** — ordem das
 * colunas (descrição funcional antes), grupos do cadastro sem campo perdido nem
 * duplicado, resumo da listagem e cópia que não promete recálculo.
 * ---------------------------------------------------------------------- */

test('W3-01: listagem mostra descrição funcional antes de código/precedência', () => {
  assert.deepEqual(
    COST_RULE_LIST_COLUMNS.map((column) => column.key),
    ['name', 'condition', 'effect', 'status', 'actions'],
  )
  assert.deepEqual(
    COST_RULE_LIST_COLUMNS.map((column) => column.header),
    ['Regra', 'Quando se aplica', 'O que altera', 'Situação', 'Ações'],
  )

  const headers = COST_RULE_LIST_COLUMNS.map((column) => column.header.toLowerCase())
  assert.equal(
    headers.some((header) => header.includes('código') || header.includes('precedência')),
    false,
    'código e precedência são metadado do nome, não colunas próprias',
  )

  assert.equal(
    costRuleTechnicalLabel({ ...RULE_REPLACE, code: 'R-001', precedence: 3 }),
    'código R-001 · precedência 3',
  )
})

test('W3-02: cadastro em três grupos cobre todo campo, sem repetir nenhum', () => {
  assert.deepEqual(
    COST_RULE_FORM_STEPS.map((step) => step.id),
    ['identification', 'application', 'effect'],
  )
  assert.deepEqual(
    COST_RULE_FORM_STEPS.map((step) => step.index),
    [1, 2, 3],
  )
  assert.deepEqual(
    COST_RULE_FORM_STEPS.map((step) => step.title),
    ['Identificação', 'Quando aplicar', 'O que alterar'],
  )

  for (const step of COST_RULE_FORM_STEPS) {
    assert.ok(step.description.length > 20, `${step.id} tem explicação própria`)
    assert.ok(step.fields.length > 0, `${step.id} apresenta ao menos um campo`)
  }

  const declared = COST_RULE_FORM_STEPS.flatMap((step) => step.fields)
  assert.equal(
    new Set(declared).size,
    declared.length,
    'nenhum campo aparece em dois grupos',
  )

  /*
   * Todo campo apresentado pela tela está em exatamente um grupo. A lista é a
   * do formulário (não a do payload): `catalog_item_id`,
   * `technical_sheet_version_id` e `effect_payload` são derivados no envio e
   * `option_ids` é apresentado dentro do grupo da condição.
   */
  const FORM_FIELDS = [
    'name', 'code', 'notes',
    'condition_type', 'catalog_item_attribute_id', 'compare_option_id', 'option_ids',
    'measure_field', 'compare_number_min', 'compare_number_max', 'compare_boolean',
    'precedence',
    'effect_type', 'target_stage_id', 'target_material_link_id', 'value_material_id',
    'value_resource_id', 'consumption_source', 'value_quantity', 'value_unit',
    'value_minutes', 'quantity', 'is_primary',
  ]

  for (const field of FORM_FIELDS) {
    assert.notEqual(
      costRuleFormStepOf(field),
      null,
      `${field} precisa estar em um dos três grupos`,
    )
  }

  assert.deepEqual(
    [...declared].sort(),
    [...FORM_FIELDS].sort(),
    'nenhum campo do formulário fica fora dos grupos declarados',
  )

  /* Todo campo do formulário continua sendo chave aceita pelo contrato. */
  for (const field of FORM_FIELDS) {
    assert.ok(
      COST_RULE_PAYLOAD_KEYS.includes(field),
      `${field} continua sendo chave do corpo de 29 campos`,
    )
  }

  /* Campos derivados no envio não são apresentados como etapa. */
  for (const derived of ['catalog_item_id', 'technical_sheet_version_id', 'effect_payload']) {
    assert.equal(costRuleFormStepOf(derived), null)
  }
})

test('W3-03: resumo da listagem conta ativas e inativas sem inventar valor', () => {
  assert.equal(costRuleListSummary([]), 'Nenhuma regra cadastrada nesta versão.')

  const one = [{ ...RULE_REPLACE, is_active: true }]
  assert.equal(costRuleListSummary(one), '1 regra · 1 ativa(s)')

  const mixed = [
    { ...RULE_REPLACE, id: 1, is_active: true },
    { ...RULE_REPLACE, id: 2, is_active: false },
  ]
  assert.equal(costRuleListSummary(mixed), '2 regras · 1 ativa(s) · 1 inativa(s)')

  const allActive = [
    { ...RULE_REPLACE, id: 1, is_active: true },
    { ...RULE_REPLACE, id: 2, is_active: true },
  ]
  assert.equal(costRuleListSummary(allActive), '2 regras · 2 ativa(s)')
})

test('W3-04: cópia da área recolhida não promete recálculo nem escrita automática', () => {
  assert.equal(COST_RULE_SECTION_TITLE, COST_RULES_ANCHOR_LABEL)

  assert.equal(
    /recalcul/i.test(COST_RULE_PANEL_CLOSED_HINT),
    false,
    'a dica não sugere que a tela recalcula o custo',
  )
  assert.match(COST_RULE_PANEL_CLOSED_HINT, /prévia de custo usa as regras ativas/)
  assert.match(COST_RULE_PANEL_CLOSED_HINT, /criar, alterar, ativar ou desativar/)

  assert.match(COST_RULE_SECTION_PURPOSE, /Manutenção opcional/)
  assert.match(COST_RULE_MAINTENANCE_NOTE, /não acontecem nesta tela/)
  assert.match(COST_RULE_MAINTENANCE_NOTE, /inativar mantém o histórico/i)

  assert.equal(COST_RULE_OPEN_LABEL, 'Abrir manutenção')
  assert.equal(COST_RULE_CLOSE_LABEL, 'Recolher manutenção')

  /* A precedência exibida descreve o motor: menor primeiro, desempate total. */
  assert.match(COST_RULE_PRECEDENCE_NOTE, /menor para a maior precedência/)
  assert.match(COST_RULE_PRECEDENCE_NOTE, /tipo de efeito/)
})

/**
 * TAREFA 13 (item 8) — o campo `value_quantity` muda de sentido em `area`.
 *
 * O texto de `fixed` é o da FE-02 e **não** pode mudar: as regras já cadastradas
 * continuam lendo "Quantidade consumida". Em `area` o mesmo campo passa a ser
 * uma densidade (unidades por m² da peça), então rótulo e dica mudam juntos —
 * deixar o rótulo antigo faria digitar o consumo do lote e receber o consumo
 * multiplicado pela área.
 */
test('T13: rótulo e dica de value_quantity por origem do consumo', () => {
  /* `fixed` (e o estado inicial, sem origem escolhida) mantêm o texto original. */
  assert.equal(costRuleQuantityLabel('fixed'), 'Quantidade consumida')
  assert.equal(costRuleQuantityLabel(''), 'Quantidade consumida')
  assert.equal(costRuleQuantityLabel(null), 'Quantidade consumida')
  assert.equal(costRuleQuantityLabel(undefined), 'Quantidade consumida')

  assert.equal(costRuleQuantityHint('fixed'), COST_RULE_DECIMAL_HINTS.value_quantity)
  assert.equal(costRuleQuantityHint(null), COST_RULE_DECIMAL_HINTS.value_quantity)

  /* `area` troca o rótulo e diz, na dica, que a unidade é por m² da peça. */
  assert.equal(costRuleQuantityLabel('area'), 'Consumo por m²')
  assert.equal(costRuleQuantityHint('area'), `Em unidades de consumo por m² da peça. ${COST_RULE_DECIMAL_HINTS.value_quantity}`)
  assert.match(costRuleQuantityHint('area'), /unidades de consumo por m² da peça/)
  /* A restrição de formato continua na dica: o motor espera até 4 casas. */
  assert.match(costRuleQuantityHint('area'), /4 casas/)

  /* Nenhuma origem do vocabulário fica sem texto. */
  for (const source of COST_RULE_CONSUMPTION_SOURCES) {
    assert.ok(costRuleQuantityLabel(source.value).length > 0, `rótulo de ${source.value}`)
    assert.ok(costRuleQuantityHint(source.value).length > 0, `dica de ${source.value}`)
  }
})

