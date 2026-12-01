/**
 * SPEC GRAF-COM-B1-E08 — testes do núcleo puro da **cópia para rascunho**
 * (`POST /commercial/configurations/{id}/copy`).
 *
 * Rodam em Node puro (`node --test`), sem dependência nova, como o teste irmão
 * de `lib/itemConfiguration.ts`: o módulo não importa React nem serviços e o
 * Node 22 lê o TypeScript direto. O que se prova aqui é o **contrato da cópia**:
 * quando a ação pode ser oferecida, o que a confirmação promete (e o que ela
 * **não** promete — `P-B1-19`), a leitura do `201` e a tradução de cada
 * desfecho de erro da rota. O HTTP real é do roteiro CDP.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  COPY_ACTION_LABEL,
  COPY_CODE_COST_BLOCKED,
  COPY_CODE_VERSION_NOT_ACTIVE,
  configurationCopyBlockReason,
  configurationCopyConfirmation,
  configurationCopyFailureMessage,
  copiedConfigurationMessage,
  describeConfigurationCopyError,
  readCopiedConfiguration,
} from '../lib/itemConfiguration.ts'

/* -------------------------------------------------------------------------
 * Fixtures — recorte fiel de `QuoteItemConfigurationPresenter::toArray`
 * ---------------------------------------------------------------------- */

const SOURCE = {
  id: 7,
  catalog_item: { id: 5, code: 'IND-001', name: 'Banner', unit: 'unit', unit_label: 'Unidade (un)' },
  technical_sheet: {
    id: 3,
    code: 'FT-001',
    name: 'Banner em lona',
    version_id: 32,
    version: 1,
    version_label: 'v1',
    version_status: 'active',
    base_quantity: '1.0000',
    base_unit: 'unit',
  },
  width_m: '1.0000',
  height_m: '2.0000',
  area_m2: '2.0000',
  choices: [],
  status: 'draft',
  linked_to_quote_item: false,
  archived_at: null,
  created_at: '2026-11-18T10:00:00-03:00',
  updated_at: '2026-11-18T10:00:00-03:00',
}

/** Resposta `201` do `copy`: rascunho novo, sem vínculo e com as escolhas. */
const COPIED_201 = {
  ...SOURCE,
  id: 8,
  choices: [
    {
      id: 41,
      catalog_item_attribute_id: 11,
      attribute: 'Acabamento',
      value_type: 'single_select',
      value_type_label: 'Seleção única',
      option_id: 101,
      option: 'Fosco',
      value: 'Fosco',
    },
  ],
  created_at: '2026-11-18T11:30:00-03:00',
  updated_at: '2026-11-18T11:30:00-03:00',
}

const PERMISSIONS = { view: true, create: true, update: true }

/** Erro no formato do axios, como a tela o recebe do interceptor. */
const httpError = (status, data) => {
  const error = new Error(data?.message ?? `Request failed with status code ${status}`)
  error.response = { status, data }
  return error
}

const failure = (status, data) => describeConfigurationCopyError(httpError(status, data))

/* -------------------------------------------------------------------------
 * 1. Quando a ação pode ser oferecida
 * ---------------------------------------------------------------------- */

test('T-CP-01 — sem `create` a cópia não é oferecida', () => {
  const reason = configurationCopyBlockReason(SOURCE, { view: true, create: false, update: true })

  assert.equal(typeof reason, 'string')
  assert.match(reason, /permissão/i)
  assert.match(reason, /criar/i)
})

test('T-CP-02 — a cópia depende de `create` e não de `update`', () => {
  // Quem cria mas não altera continua podendo copiar (a rota exige `create`).
  assert.equal(configurationCopyBlockReason(SOURCE, { view: true, create: true, update: false }), null)
  // Quem altera mas não cria não pode: a cópia é uma configuração nova.
  assert.notEqual(configurationCopyBlockReason(SOURCE, { view: true, create: false, update: true }), null)
})

test('T-CP-03 — sem configuração carregada não há o que copiar', () => {
  const reason = configurationCopyBlockReason(null, PERMISSIONS)

  assert.equal(typeof reason, 'string')
  assert.match(reason, /carregada/i)
})

test('T-CP-04 — o estado da origem não bloqueia a cópia', () => {
  // O `copy` do servidor só faz leitura na origem: vínculo com orçamento,
  // status `ready` e arquivamento não retiram a ação da tela.
  const origins = [
    SOURCE,
    { ...SOURCE, status: 'ready' },
    { ...SOURCE, status: 'archived', archived_at: '2026-11-01T00:00:00-03:00' },
    { ...SOURCE, linked_to_quote_item: true },
  ]

  origins.forEach((origin) => {
    assert.equal(configurationCopyBlockReason(origin, PERMISSIONS), null, origin.status)
  })
})

/* -------------------------------------------------------------------------
 * 2. O que a confirmação promete — e o que ela não promete
 * ---------------------------------------------------------------------- */

test('T-CP-05 — a confirmação diz que nasce um rascunho novo da origem indicada', () => {
  const message = configurationCopyConfirmation(SOURCE)

  assert.ok(message.includes(`#${SOURCE.id}`))
  assert.match(message, /rascunho/i)
  assert.match(message, /nova/i)
  assert.match(message, /medidas/i)
  assert.match(message, /escolhas/i)
})

test('T-CP-06 — a confirmação avisa que a origem não é alterada', () => {
  assert.match(configurationCopyConfirmation(SOURCE), /original não é alterada/i)
})

test('T-CP-07 — a confirmação não promete herança de versão nem cópia de regras de custo', () => {
  const message = configurationCopyConfirmation(SOURCE)

  // `D-B1-09`: a cópia nasce sobre a versão ativa **vigente**, revalidada.
  assert.match(message, /versão ativa atual/i)
  assert.match(message, /revalida/i)
  // `P-B1-19`: regras de custo são do item/versão e não são copiadas.
  assert.match(message, /regras de custo/i)
  assert.match(message, /não são copiadas/i)
  // Nada de preço, margem ou desconto nesta ação (§7.3).
  assert.doesNotMatch(message, /preço|margem|desconto/i)
})

test('T-CP-08 — o rótulo da ação é o mesmo em botão, diálogo e sucesso', () => {
  assert.equal(COPY_ACTION_LABEL, 'Copiar para rascunho')
})

/* -------------------------------------------------------------------------
 * 3. Leitura do `201`
 * ---------------------------------------------------------------------- */

test('T-CP-09 — o `201` vira o rascunho que a tela vai abrir', () => {
  const copied = readCopiedConfiguration(COPIED_201)

  assert.ok(copied)
  assert.equal(copied.id, 8)
  assert.equal(copied.status, 'draft')
  assert.equal(copied.linked_to_quote_item, false)
  assert.equal(copied.choices.length, 1)
  assert.equal(copied.choices[0].option, 'Fosco')
  assert.equal(copied.technical_sheet.version_id, 32)
  assert.equal(copied.width_m, '1.0000')
  assert.equal(copied.updated_at, '2026-11-18T11:30:00-03:00')
})

test('T-CP-10 — `id` inválido não navega para tela quebrada', () => {
  const invalids = [undefined, null, 0, -1, 8.5, '8', 'abc', NaN]

  invalids.forEach((id) => {
    assert.equal(readCopiedConfiguration({ ...COPIED_201, id }), null, `id=${String(id)}`)
  })
})

test('T-CP-11 — `status` fora do vocabulário é resposta inesperada', () => {
  const invalids = [undefined, null, '', 'locked', 'DRAFT', 1]

  invalids.forEach((status) => {
    assert.equal(
      readCopiedConfiguration({ ...COPIED_201, status }),
      null,
      `status=${String(status)}`,
    )
  })
})

test('T-CP-12 — sem `choices` em lista não há como comparar as escolhas', () => {
  assert.equal(readCopiedConfiguration({ ...COPIED_201, choices: undefined }), null)
  assert.equal(readCopiedConfiguration({ ...COPIED_201, choices: null }), null)
  assert.equal(readCopiedConfiguration({ ...COPIED_201, choices: {} }), null)
})

test('T-CP-13 — corpo que não é objeto é resposta inesperada', () => {
  const bodies = [undefined, null, 'ok', 8, [], [COPIED_201]]

  bodies.forEach((body) => {
    assert.equal(readCopiedConfiguration(body), null)
  })
})

test('T-CP-14 — a leitura não inventa o que o servidor não mandou', () => {
  const copied = readCopiedConfiguration({ id: 8, status: 'draft', choices: [] })

  assert.ok(copied)
  assert.equal(copied.catalog_item, null)
  assert.equal(copied.technical_sheet, null)
  assert.equal(copied.width_m, null)
  assert.equal(copied.height_m, null)
  assert.equal(copied.area_m2, null)
  assert.equal(copied.archived_at, null)
  assert.equal(copied.linked_to_quote_item, false)
  // `linked_to_quote_item` só é verdadeiro quando o servidor manda booleano.
  assert.equal(
    readCopiedConfiguration({ ...COPIED_201, linked_to_quote_item: 'true' }).linked_to_quote_item,
    false,
  )
})

test('T-CP-15 — o status devolvido é exibido como veio, sem forçar rascunho', () => {
  // A regra "nasce rascunho" é do servidor (`QuoteItemConfiguration::STATUS_DRAFT`);
  // a leitura não maquia um estado diferente nem corrige o contrato por conta própria.
  assert.equal(readCopiedConfiguration({ ...COPIED_201, status: 'ready' }).status, 'ready')
})

/* -------------------------------------------------------------------------
 * 4. Desfechos de erro da rota
 * ---------------------------------------------------------------------- */

test('T-CP-16 — `403` nomeia a permissão que falta', () => {
  const message = configurationCopyFailureMessage(
    failure(403, { message: 'This action is unauthorized.' }),
  )

  assert.match(message, /permissão/i)
  assert.match(message, /Nenhum rascunho foi criado\./)
})

test('T-CP-17 — `404 configuration.not_found` diz que a origem não existe mais', () => {
  const message = configurationCopyFailureMessage(
    failure(404, { message: 'Configuração não encontrada.', code: 'configuration.not_found' }),
  )

  assert.match(message, /não existe mais|outra empresa/i)
  assert.match(message, /Nenhum rascunho foi criado\./)
})

test('T-CP-18 — `409 version.not_active` explica a corrida e o rollback', () => {
  const described = failure(409, {
    message: 'Somente versões ativas podem ser usadas no cálculo de custo.',
    code: COPY_CODE_VERSION_NOT_ACTIVE,
    errors: { status: ['Somente versões ativas podem ser usadas no cálculo de custo.'] },
  })

  assert.equal(described.isLocked, true)
  assert.equal(described.code, COPY_CODE_VERSION_NOT_ACTIVE)
  assert.deepEqual(described.blockers, [])

  const message = configurationCopyFailureMessage(described)

  assert.match(message, /versão ativa/i)
  assert.match(message, /desfeita/i)
  assert.match(message, /Nenhum rascunho foi criado\./)
})

test('T-CP-19 — `422 cost.blocked` publica as pendências do motor', () => {
  const described = failure(422, {
    message: 'A versão não está pronta para o cálculo de custo.',
    code: COPY_CODE_COST_BLOCKED,
    errors: {
      calculation_blockers: [
        { code: 'material.zero_cost', message: 'O material Lona tem custo zero.', path: 'materials.0' },
        { code: 'stage.resource_zero_cost', message: 'O recurso Impressora não tem custo.', path: 'stages.0' },
      ],
    },
  })

  assert.equal(described.blockers.length, 2)

  const message = configurationCopyFailureMessage(described)

  assert.match(message, /cálculo de custo/i)
  assert.match(message, /Lona/)
  assert.match(message, /Impressora/)
  assert.match(message, /Nenhum rascunho foi criado\./)
})

test('T-CP-20 — `422` de domínio passa a mensagem do catálogo e o rollback', () => {
  const described = failure(422, {
    message: 'O item tem duas versões ativas de ficha técnica.',
    code: 'configuration.item_multiple_active_versions',
    errors: { catalog_item_id: ['O item tem duas versões ativas de ficha técnica.'] },
  })

  assert.equal(described.isValidation, true)
  assert.deepEqual(described.blockers, [])

  const message = configurationCopyFailureMessage(described)

  assert.match(message, /duas versões ativas/i)
  assert.match(message, /Nenhum rascunho foi criado\./)
})

test('T-CP-21 — falha sem resposta não afirma rollback', () => {
  const described = describeConfigurationCopyError(new Error('Network Error'))

  assert.equal(described.status, null)
  assert.equal(configurationCopyFailureMessage(described), 'Network Error')
})

test('T-CP-22 — `calculation_blockers` vazio ou em texto simples é tolerado', () => {
  const empty = failure(422, {
    message: 'A versão não está pronta para o cálculo de custo.',
    code: COPY_CODE_COST_BLOCKED,
    errors: { calculation_blockers: [] },
  })

  assert.deepEqual(empty.blockers, [])

  const plain = failure(422, {
    message: 'A versão não está pronta para o cálculo de custo.',
    code: COPY_CODE_COST_BLOCKED,
    errors: { calculation_blockers: ['Falta a composição da etapa 1.'] },
  })

  assert.deepEqual(plain.blockers, ['Falta a composição da etapa 1.'])
  assert.match(configurationCopyFailureMessage(plain), /etapa 1/)
})

test('T-CP-23 — a confirmação de sucesso mostra origem e destino', () => {
  const message = copiedConfigurationMessage(8, 7)

  assert.match(message, /#8/)
  assert.match(message, /#7/)
  assert.match(message, /inalterada/i)
})



