/**
 * `GRAF-COM-B2-DEV-03` — testes do núcleo puro da tela de criação de política
 * (`lib/pricingPolicyCreate.ts`), cobrindo `CB1-E15`.
 *
 * Rodam em Node puro (`node --test`), como os testes da listagem e do detalhe: o
 * módulo não importa React nem os serviços, e o Node lê o TypeScript direto. O
 * que se prova aqui é o **contrato do formulário** — payload de exatamente três
 * chaves, validação local espelhando o servidor, mapa de índices do `422`,
 * leitura do `201`/`403` e o vocabulário da tela — não o HTTP real (esse é do
 * serviço e do roteiro de navegador).
 *
 * A tela **não** tem regra própria: markup é markup, não margem; não há vigência
 * nem ativação de política (`is_active` não existe).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  PRICING_POLICY_CREATE_ADD_ITEM,
  PRICING_POLICY_CREATE_BACK_LABEL,
  PRICING_POLICY_CREATE_BREADCRUMB,
  PRICING_POLICY_CREATE_CANCEL,
  PRICING_POLICY_CREATE_CATALOG_ERROR,
  PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT,
  PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE,
  PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT,
  PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL,
  PRICING_POLICY_CREATE_DISCARD_CANCEL,
  PRICING_POLICY_CREATE_DISCARD_CONFIRM,
  PRICING_POLICY_CREATE_DISCARD_TEXT,
  PRICING_POLICY_CREATE_DISCARD_TITLE,
  PRICING_POLICY_CREATE_ERROR,
  PRICING_POLICY_CREATE_FIRST_LABEL,
  PRICING_POLICY_CREATE_FORMULA_NOTE,
  PRICING_POLICY_CREATE_ITEM_DUPLICATE,
  PRICING_POLICY_CREATE_ITEM_EMPTY,
  PRICING_POLICY_CREATE_ITEM_INACTIVE,
  PRICING_POLICY_CREATE_ITEM_LABEL,
  PRICING_POLICY_CREATE_ITEM_LOADING,
  PRICING_POLICY_CREATE_ITEM_MARKUP_LABEL,
  PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED,
  PRICING_POLICY_CREATE_ITEM_PLACEHOLDER,
  PRICING_POLICY_CREATE_ITEM_REQUIRED,
  PRICING_POLICY_CREATE_ITEM_SEARCH_PLACEHOLDER,
  PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE,
  PRICING_POLICY_CREATE_ITEMS_EMPTY_NOTE,
  PRICING_POLICY_CREATE_ITEMS_OPTIONAL,
  PRICING_POLICY_CREATE_ITEMS_TITLE,
  PRICING_POLICY_CREATE_ITEMS_TRUNCATED,
  PRICING_POLICY_CREATE_LIST_PATH,
  PRICING_POLICY_CREATE_MARKUP_INTEGER,
  PRICING_POLICY_CREATE_MARKUP_INVALID,
  PRICING_POLICY_CREATE_MARKUP_NEGATIVE,
  PRICING_POLICY_CREATE_MARKUP_SCALE,
  PRICING_POLICY_CREATE_NAME_DUPLICATE,
  PRICING_POLICY_CREATE_NAME_DUPLICATE_HINT,
  PRICING_POLICY_CREATE_NAME_HINT,
  PRICING_POLICY_CREATE_NAME_LABEL,
  PRICING_POLICY_CREATE_NAME_MAX,
  PRICING_POLICY_CREATE_NAME_REQUIRED,
  PRICING_POLICY_CREATE_NETWORK_NOTE,
  PRICING_POLICY_CREATE_NEW_LABEL,
  PRICING_POLICY_CREATE_NO_MARKUP_NOTE,
  PRICING_POLICY_CREATE_PATH,
  PRICING_POLICY_CREATE_PERMANENCE_NOTE,
  PRICING_POLICY_CREATE_POLICY_SECTION,
  PRICING_POLICY_CREATE_PRICING_NOTE,
  PRICING_POLICY_CREATE_REMOVE_ITEM,
  PRICING_POLICY_CREATE_RESTRICTED_HELP,
  PRICING_POLICY_CREATE_RESTRICTED_TEXT,
  PRICING_POLICY_CREATE_RESTRICTED_TITLE,
  PRICING_POLICY_CREATE_REVIEW_NOTE,
  PRICING_POLICY_CREATE_SUBMIT,
  PRICING_POLICY_CREATE_SUBMIT_BUSY,
  PRICING_POLICY_CREATE_SUBTITLE,
  PRICING_POLICY_CREATE_TITLE,
  PRICING_POLICY_CREATE_UNCONFIRMED_NOTE,
  PRICING_POLICY_CREATE_VERSION_NOTE,
  PRICING_POLICY_CREATE_VERSION_SECTION,
  PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE,
  buildPricingPolicyPayload,
  catalogItemsToOptions,
  describePricingPolicyCreateFailure,
  emptyPricingPolicyCreateForm,
  hasPricingPolicyCreateContent,
  isPricingPolicyItemRowEmpty,
  itemOptionsForRow,
  mapServerFieldErrorsToRows,
  newPricingPolicyItemRow,
  normalizePricingPolicyName,
  parseMarkupInput,
  pricingPolicyCreateHasNoMarkup,
  pricingPolicyDetailHref,
  pricingPolicyNameAlreadyUsed,
  readPricingPolicyCreateAnchors,
  readPricingPolicyCreated,
  withoutPricingPolicyFieldError,
} from '../lib/pricingPolicyCreate.ts'

/** Linha de tela completa: o payload exige item e markup em cada linha enviada. */
const row = (catalogItemId, markup, key = `row-${catalogItemId}`) => ({
  key,
  catalogItemId,
  markup,
  label: catalogItemId === null ? null : `Item ${catalogItemId}`,
  description: catalogItemId === null ? null : `COD-${catalogItemId} · un`,
})

const form = (overrides = {}) => ({ ...emptyPricingPolicyCreateForm(), ...overrides })

// ---------------------------------------------------------------------------
// Rotas e vocabulário
// ---------------------------------------------------------------------------

test('rotas: a tela vive sob a listagem e o sucesso abre o detalhe na versão criada', () => {
  assert.equal(PRICING_POLICY_CREATE_LIST_PATH, '/configuracoes-comerciais/precificacao')
  assert.equal(PRICING_POLICY_CREATE_PATH, '/configuracoes-comerciais/precificacao/nova')

  // `?version=` leva o **número** da versão, não o id interno (E14).
  assert.equal(
    pricingPolicyDetailHref(7, 1),
    '/configuracoes-comerciais/precificacao/7?version=1',
  )
  assert.equal(
    pricingPolicyDetailHref(12, 3),
    '/configuracoes-comerciais/precificacao/12?version=3',
  )
  assert.equal(pricingPolicyDetailHref(12), '/configuracoes-comerciais/precificacao/12')
})

test('vocabulário da criação nomeia o ato, o descarte e as consequências', () => {
  assert.match(PRICING_POLICY_CREATE_BREADCRUMB, /Precificação \/ Nova política/)
  assert.equal(PRICING_POLICY_CREATE_TITLE, 'Nova política de precificação')
  assert.match(PRICING_POLICY_CREATE_SUBTITLE, /markup/)
  assert.equal(PRICING_POLICY_CREATE_BACK_LABEL, 'Voltar para a precificação')
  assert.equal(PRICING_POLICY_CREATE_POLICY_SECTION, 'Política')
  assert.equal(PRICING_POLICY_CREATE_NAME_LABEL, 'Nome da política')
  assert.equal(PRICING_POLICY_CREATE_VERSION_SECTION, 'Versão 1')
  assert.equal(PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL, 'Markup padrão')
  assert.equal(PRICING_POLICY_CREATE_ITEMS_TITLE, 'Markups por item')
  assert.equal(PRICING_POLICY_CREATE_ITEMS_OPTIONAL, 'opcional')
  assert.equal(PRICING_POLICY_CREATE_ADD_ITEM, 'Adicionar item')
  assert.equal(PRICING_POLICY_CREATE_REMOVE_ITEM, 'Remover item')
  assert.equal(PRICING_POLICY_CREATE_ITEM_LABEL, 'Item')
  assert.equal(PRICING_POLICY_CREATE_ITEM_MARKUP_LABEL, 'Markup do item')
  assert.equal(PRICING_POLICY_CREATE_ITEM_INACTIVE, 'Item inativo')
  assert.equal(PRICING_POLICY_CREATE_SUBMIT, 'Criar política')
  assert.equal(PRICING_POLICY_CREATE_SUBMIT_BUSY, 'Criando…')
  assert.equal(PRICING_POLICY_CREATE_CANCEL, 'Cancelar')
  assert.equal(PRICING_POLICY_CREATE_NEW_LABEL, 'Nova política')
  assert.equal(PRICING_POLICY_CREATE_FIRST_LABEL, 'Criar a primeira política')
  assert.match(PRICING_POLICY_CREATE_NAME_HINT, /Não é código único/)
  assert.match(PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT, /markup/)

  // `0` não é ausência de padrão: a frase existe para evitar a confusão.
  assert.equal(PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE, '0 significa vender pelo custo.')

  // O ato não tem rascunho: sair com conteúdo pede confirmação explícita.
  assert.match(PRICING_POLICY_CREATE_DISCARD_TITLE, /Descartar/)
  assert.match(PRICING_POLICY_CREATE_DISCARD_TEXT, /perdidas/)
  assert.equal(PRICING_POLICY_CREATE_DISCARD_CONFIRM, 'Descartar')
  assert.equal(PRICING_POLICY_CREATE_DISCARD_CANCEL, 'Continuar editando')
  assert.match(PRICING_POLICY_CREATE_PERMANENCE_NOTE, /Salvar|salvar/)
})


test('falhas da criação dizem o que aconteceu, sem inventar sucesso', () => {
  assert.equal(PRICING_POLICY_CREATE_ERROR, 'Não foi possível criar a política.')
  assert.match(PRICING_POLICY_CREATE_REVIEW_NOTE, /Revise os campos/)
  assert.match(PRICING_POLICY_CREATE_NETWORK_NOTE, /não chegou/)

  // Envelope sem ids: a política pode existir — a tela não redireciona às cegas.
  assert.match(PRICING_POLICY_CREATE_UNCONFIRMED_NOTE, /existe|verifique|confira/i)

  assert.match(PRICING_POLICY_CREATE_RESTRICTED_TITLE, /restrito/i)
  assert.match(PRICING_POLICY_CREATE_RESTRICTED_TEXT, /não pode criar/)
  assert.match(PRICING_POLICY_CREATE_RESTRICTED_HELP, /commercial\.pricing_policies/)

  // Catálogo fora não impede criar: a política pode nascer só com o padrão.
  assert.match(PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT, /markup padrão/)
  assert.match(PRICING_POLICY_CREATE_CATALOG_ERROR, /catálogo/)
  assert.match(PRICING_POLICY_CREATE_ITEMS_TRUNCATED, /parcial|completa/)
  assert.equal(PRICING_POLICY_CREATE_ITEM_LOADING, 'Buscando itens…')
  assert.equal(PRICING_POLICY_CREATE_ITEM_EMPTY, 'Nenhum item encontrado para esta busca.')
  assert.equal(PRICING_POLICY_CREATE_ITEM_PLACEHOLDER, 'Selecione o item do catálogo')
  assert.equal(PRICING_POLICY_CREATE_ITEM_SEARCH_PLACEHOLDER, 'Buscar item por código ou nome')
  assert.match(PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE, /padrão/)
  assert.match(PRICING_POLICY_CREATE_NO_MARKUP_NOTE, /markup padrão|override|nenhum/i)
  assert.match(PRICING_POLICY_CREATE_ITEMS_EMPTY_NOTE, /item|padrão/i)
})
test('vocabulário proibido de §2.2 não aparece na criação', () => {
  const copy = [
    PRICING_POLICY_CREATE_BREADCRUMB,
    PRICING_POLICY_CREATE_TITLE,
    PRICING_POLICY_CREATE_SUBTITLE,
    PRICING_POLICY_CREATE_POLICY_SECTION,
    PRICING_POLICY_CREATE_NAME_LABEL,
    PRICING_POLICY_CREATE_NAME_HINT,
    PRICING_POLICY_CREATE_NAME_DUPLICATE,
    PRICING_POLICY_CREATE_NAME_DUPLICATE_HINT,
    PRICING_POLICY_CREATE_VERSION_SECTION,
    PRICING_POLICY_CREATE_VERSION_NOTE,
    PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL,
    PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT,
    PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE,
    PRICING_POLICY_CREATE_ITEMS_TITLE,
    PRICING_POLICY_CREATE_ITEMS_EMPTY_NOTE,
    PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE,
    PRICING_POLICY_CREATE_NO_MARKUP_NOTE,
    PRICING_POLICY_CREATE_ITEM_LABEL,
    PRICING_POLICY_CREATE_ITEM_PLACEHOLDER,
    PRICING_POLICY_CREATE_ITEM_SEARCH_PLACEHOLDER,
    PRICING_POLICY_CREATE_ITEM_EMPTY,
    PRICING_POLICY_CREATE_ITEM_MARKUP_LABEL,
    PRICING_POLICY_CREATE_ITEM_INACTIVE,
    PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE,
    PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT,
    PRICING_POLICY_CREATE_ITEMS_TRUNCATED,
    PRICING_POLICY_CREATE_SUBMIT,
    PRICING_POLICY_CREATE_SUBMIT_BUSY,
    PRICING_POLICY_CREATE_NEW_LABEL,
    PRICING_POLICY_CREATE_FIRST_LABEL,
    PRICING_POLICY_CREATE_CANCEL,
    PRICING_POLICY_CREATE_DISCARD_TITLE,
    PRICING_POLICY_CREATE_DISCARD_TEXT,
    PRICING_POLICY_CREATE_PERMANENCE_NOTE,
    PRICING_POLICY_CREATE_ERROR,
    PRICING_POLICY_CREATE_REVIEW_NOTE,
    PRICING_POLICY_CREATE_NETWORK_NOTE,
    PRICING_POLICY_CREATE_UNCONFIRMED_NOTE,
    PRICING_POLICY_CREATE_NAME_REQUIRED,
    PRICING_POLICY_CREATE_NAME_MAX,
    PRICING_POLICY_CREATE_MARKUP_INVALID,
    PRICING_POLICY_CREATE_MARKUP_NEGATIVE,
    PRICING_POLICY_CREATE_MARKUP_SCALE,
    PRICING_POLICY_CREATE_MARKUP_INTEGER,
    PRICING_POLICY_CREATE_ITEM_REQUIRED,
    PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED,
    PRICING_POLICY_CREATE_ITEM_DUPLICATE,
    PRICING_POLICY_CREATE_FORMULA_NOTE,
  ]

  for (const text of copy) {
    assert.doesNotMatch(text, /margem/i, `"margem" na criação: ${text}`)
    assert.doesNotMatch(text, /vigente|em vigor|vigência/i, `vocabulário de vigência: ${text}`)
    assert.doesNotMatch(text, /ativar|desativar/i, `vocabulário de ativação: ${text}`)
    assert.doesNotMatch(text, /R\$/i, `valor monetário na configuração: ${text}`)
    assert.doesNotMatch(text, /provisóri/i, `preço provisório: ${text}`)
  }

  // A forma negativa é a única em que "margem" pode aparecer (CA-UX-02), e ela
  // vem de `PRICING_POLICY_NOT_MARGIN_NOTE`, igual à da listagem.
  assert.match(PRICING_POLICY_CREATE_PRICING_NOTE, /não é margem/)
})

// ---------------------------------------------------------------------------
// Payload: exatamente as três chaves do contrato (§8.5)
// ---------------------------------------------------------------------------

test('formulário vazio não gera payload: o nome é obrigatório', () => {
  const built = buildPricingPolicyPayload(emptyPricingPolicyCreateForm())

  assert.equal(built.ok, false)
  assert.deepEqual(built.errors, { name: PRICING_POLICY_CREATE_NAME_REQUIRED })
})

test('payload mínimo: nome + padrão, sem overrides (`item_markups` vazio)', () => {
  const built = buildPricingPolicyPayload(form({ name: '  Padrão 2026  ', defaultMarkup: '35,5' }))

  assert.equal(built.ok, true)
  assert.deepEqual(built.payload, {
    name: 'Padrão 2026',
    default_markup_percent: '35.5',
    item_markups: [],
  })
  assert.deepEqual(built.rowIndexes, [])

  // Nenhuma chave além das três: `is_active`, `version` e afins não existem aqui.
  assert.deepEqual(Object.keys(built.payload).sort(), [
    'default_markup_percent',
    'item_markups',
    'name',
  ])
})

test('sem padrão o campo vai `null`; `0` vai como zero (override explícito)', () => {
  const noDefault = buildPricingPolicyPayload(form({ name: 'Sem padrão' }))
  assert.equal(noDefault.ok, true)
  assert.equal(noDefault.payload.default_markup_percent, null)

  const zero = buildPricingPolicyPayload(form({ name: 'Custo', defaultMarkup: '0' }))
  assert.equal(zero.ok, true)
  assert.equal(zero.payload.default_markup_percent, '0')
  assert.deepEqual(zero.payload.item_markups, [])
})

test('nome com mais de 120 caracteres é recusado e o limite não é adivinhado', () => {
  const atLimit = buildPricingPolicyPayload(form({ name: 'a'.repeat(120) }))
  assert.equal(atLimit.ok, true)

  const overLimit = buildPricingPolicyPayload(form({ name: 'a'.repeat(121) }))
  assert.equal(overLimit.ok, false)
  assert.deepEqual(overLimit.errors, { name: PRICING_POLICY_CREATE_NAME_MAX })

  // O corte é de caracteres, não de bytes (§8.5): acento conta como um.
  assert.equal(buildPricingPolicyPayload(form({ name: 'á'.repeat(120) })).ok, true)
})

test('linha vazia é ignorada; linha só com markup ou só com item é erro', () => {
  const ignored = buildPricingPolicyPayload(
    form({ name: 'Com linhas', items: [row(null, ''), row(4, '10')] }),
  )
  assert.equal(ignored.ok, true)
  assert.deepEqual(ignored.payload.item_markups, [{ catalog_item_id: 4, markup_percent: '10' }])
  // A linha 0 foi ignorada: o payload tem 1 item e ele veio da linha 1 da tela.
  assert.deepEqual(ignored.rowIndexes, [1])

  const onlyItem = buildPricingPolicyPayload(form({ name: 'X', items: [row(4, '')] }))
  assert.equal(onlyItem.ok, false)
  assert.deepEqual(onlyItem.errors, {
    'item_markups.0.markup_percent': PRICING_POLICY_CREATE_ITEM_MARKUP_REQUIRED,
  })

  const onlyMarkup = buildPricingPolicyPayload(form({ name: 'X', items: [row(null, '10')] }))
  assert.equal(onlyMarkup.ok, false)
  assert.deepEqual(onlyMarkup.errors, {
    'item_markups.0.catalog_item_id': PRICING_POLICY_CREATE_ITEM_REQUIRED,
  })
})


// ---------------------------------------------------------------------------
// Markup: espelho de `PricingPolicyService::markup()` (§8.5.1)
// ---------------------------------------------------------------------------

test('markup vazio é ausência (`null`), não zero', () => {
  assert.deepEqual(parseMarkupInput(''), { ok: true, decimal: null })
  assert.deepEqual(parseMarkupInput('   '), { ok: true, decimal: null })
  assert.deepEqual(parseMarkupInput(null), { ok: true, decimal: null })
})

test('markup aceita vírgula decimal e devolve o texto como digitado', () => {
  assert.deepEqual(parseMarkupInput('35,5'), { ok: true, decimal: '35.5' })
  assert.deepEqual(parseMarkupInput('35.5'), { ok: true, decimal: '35.5' })
  assert.deepEqual(parseMarkupInput(' 35,5 '), { ok: true, decimal: '35.5' })
  assert.deepEqual(parseMarkupInput('0'), { ok: true, decimal: '0' })
  assert.deepEqual(parseMarkupInput('0,0000'), { ok: true, decimal: '0.0000' })

  // A escala é do servidor (`PricingMechanism::scale`): a tela não completa zeros.
  assert.deepEqual(parseMarkupInput('12'), { ok: true, decimal: '12' })
  assert.deepEqual(parseMarkupInput('99999,9999'), { ok: true, decimal: '99999.9999' })
})

test('markup recusa negativo, escala, inteiro longo e lixo — cada um com sua frase', () => {
  assert.deepEqual(parseMarkupInput('-1'), {
    ok: false,
    message: PRICING_POLICY_CREATE_MARKUP_NEGATIVE,
  })
  assert.deepEqual(parseMarkupInput('-0'), {
    ok: false,
    message: PRICING_POLICY_CREATE_MARKUP_NEGATIVE,
  })

  assert.deepEqual(parseMarkupInput('1,12345'), {
    ok: false,
    message: PRICING_POLICY_CREATE_MARKUP_SCALE,
  })
  assert.deepEqual(parseMarkupInput('123456'), {
    ok: false,
    message: PRICING_POLICY_CREATE_MARKUP_INTEGER,
  })

  // Dois separadores e texto não numérico: mesma frase de "informe um número".
  for (const raw of ['1,5,5', 'abc', '1.2.3', '3 5', 'R$ 35']) {
    assert.deepEqual(parseMarkupInput(raw), {
      ok: false,
      message: PRICING_POLICY_CREATE_MARKUP_INVALID,
    })
  }

  // Pontos de fronteira: 5 inteiros + 4 casas ainda vale; 6 casas já não.
  assert.equal(parseMarkupInput('12345,6789').ok, true)
  assert.equal(parseMarkupInput('1,00000').ok, false)
  assert.equal(parseMarkupInput('123456,1').ok, false)
})

test('item repetido na mesma política é erro local, como no servidor', () => {
  const built = buildPricingPolicyPayload(
    form({ name: 'Repetido', items: [row(4, '10'), row(5, '12'), row(4, '15')] }),
  )

  assert.equal(built.ok, false)
  assert.deepEqual(built.errors, {
    'item_markups.2.catalog_item_id': PRICING_POLICY_CREATE_ITEM_DUPLICATE,
  })

  // O erro aponta a linha **repetida** (a terceira), não a primeira: corrigir a
  // última é o que o gestor espera, e a primeira precisa continuar válida.
  assert.equal(PRICING_POLICY_CREATE_ITEM_DUPLICATE, 'Este item já tem markup nesta versão.')
})

test('erros de campos diferentes aparecem todos de uma vez', () => {
  const built = buildPricingPolicyPayload(
    form({
      name: '',
      defaultMarkup: '-2',
      items: [row(3, 'abc'), row(null, '7'), row(null, '')],
    }),
  )

  assert.equal(built.ok, false)
  assert.deepEqual(built.errors, {
    name: PRICING_POLICY_CREATE_NAME_REQUIRED,
    default_markup_percent: PRICING_POLICY_CREATE_MARKUP_NEGATIVE,
    'item_markups.0.markup_percent': PRICING_POLICY_CREATE_MARKUP_INVALID,
    'item_markups.1.catalog_item_id': PRICING_POLICY_CREATE_ITEM_REQUIRED,
  })

  // Nenhum payload parcial sai daqui: sem item escolhido não há o que enviar.
  assert.equal('payload' in built, false)
})

test('`rowIndexes` reconduz o índice do payload ao índice da linha na tela', () => {
  const built = buildPricingPolicyPayload(
    form({
      name: 'Com buracos',
      items: [row(null, ''), row(11, '5'), row(null, ''), row(12, '6,5'), row(null, '')],
    }),
  )

  assert.equal(built.ok, true)
  assert.deepEqual(built.payload.item_markups, [
    { catalog_item_id: 11, markup_percent: '5' },
    { catalog_item_id: 12, markup_percent: '6.5' },
  ])
  // Duas linhas vazias no meio: o payload tem 2 itens, as linhas da tela são 1 e 3.
  assert.deepEqual(built.rowIndexes, [1, 3])
})

test('as linhas do payload seguem a ordem da tela', () => {
  const built = buildPricingPolicyPayload(
    form({
      name: 'Ordem',
      items: [row(9, '1'), row(3, '2'), row(7, '3')],
    }),
  )

  assert.equal(built.ok, true)
  assert.deepEqual(
    built.payload.item_markups.map((item) => item.catalog_item_id),
    [9, 3, 7],
  )
  assert.deepEqual(built.rowIndexes, [0, 1, 2])
})

// ---------------------------------------------------------------------------
// Erro do servidor (`422`/`403`) e confirmação do `201`
// ---------------------------------------------------------------------------

test('`201` só é sucesso quando o envelope identifica política e versão', () => {
  const created = readPricingPolicyCreated(
    {
      policy: { id: 12, name: 'Padrão 2026' },
      version: { id: 30, version: 1, default_markup_percent: '35.5000' },
    },
    'Versão criada.',
  )

  assert.deepEqual(created, {
    policyId: 12,
    policyName: 'Padrão 2026',
    versionId: 30,
    versionNumber: 1,
    message: 'Versão criada.',
  })
})

test('`201` incompleto não vira sucesso otimista (a tela não inventa destino)', () => {
  const cases = [
    null,
    {},
    { policy: { id: 12, name: 'X' } },
    { version: { id: 30, version: 1 } },
    { policy: { id: 0, name: 'X' }, version: { id: 30, version: 1 } },
    { policy: { id: 12, name: 'X' }, version: { id: 30 } },
    { policy: { id: 12, name: 'X' }, version: { id: 30, version: 0 } },
    { policy: { id: 'abc', name: 'X' }, version: { id: 30, version: 1 } },
    { policy: [{ id: 12 }], version: { id: 30, version: 1 } },
    'ok',
  ]

  for (const payload of cases) {
    assert.equal(readPricingPolicyCreated(payload), null, JSON.stringify(payload))
  }
})

test('`201` tolera id como texto (MySQL em `string`) e normaliza a mensagem', () => {
  const created = readPricingPolicyCreated(
    { policy: { id: '12', name: 'X' }, version: { id: '30', version: '1' } },
    '   ',
  )

  assert.equal(created.policyId, 12)
  assert.equal(created.versionId, 30)
  assert.equal(created.versionNumber, 1)
  assert.equal(created.message, null)

  // Nome ausente não quebra a leitura: quem identifica é o id.
  assert.equal(readPricingPolicyCreated({ policy: { id: 1 }, version: { id: 2, version: 1 } }).policyName, '')
})

test('falha de rede é classificada sem status e sem âncoras', () => {
  const failure = describePricingPolicyCreateFailure(new Error('Network Error'))

  assert.equal(failure.status, null)
  assert.equal(failure.isNetworkError, true)
  assert.equal(failure.isForbidden, false)
  assert.equal(failure.isDomainValidation, false)
  assert.equal(failure.message, 'Network Error')
  assert.deepEqual(failure.anchors, { fields: {}, itemsBlock: null, unmapped: [] })
})

test('sem mensagem no erro, o texto da tela assume — nunca "erro desconhecido"', () => {
  const failure = describePricingPolicyCreateFailure({
    response: { status: 500, data: {} },
  })

  assert.equal(failure.status, 500)
  assert.equal(failure.message, PRICING_POLICY_CREATE_ERROR)
  assert.equal(failure.isNetworkError, false)
})


test('âncoras: campo com campo, bloco de itens e o resto na faixa do topo', () => {
  const anchors = readPricingPolicyCreateAnchors({
    name: ['O nome da política é obrigatório.'],
    default_markup_percent: 'Informe um número entre 0 e 99999.',
    'item_markups.0.catalog_item_id': ['O item informado não pertence à empresa.'],
    'item_markups.1.markup_percent': 'Valor inválido.',
    item_markups: ['A lista de markups é inválida.'],
    version: 'A versão não pode ser informada.',
  })

  assert.deepEqual(anchors.fields, {
    name: 'O nome da política é obrigatório.',
    default_markup_percent: 'Informe um número entre 0 e 99999.',
    'item_markups.0.catalog_item_id': 'O item informado não pertence à empresa.',
    'item_markups.1.markup_percent': 'Valor inválido.',
  })

  // `item_markups` e `item_markups.{n}` não têm campo: viram aviso do bloco.
  assert.equal(anchors.itemsBlock, 'A lista de markups é inválida.')

  // Chave fora da tela (`version`) não desaparece: vira faixa no topo.
  assert.deepEqual(anchors.unmapped, [
    { key: 'version', message: 'A versão não pode ser informada.' },
  ])
})

test('âncoras: array vazio e valor não textual são ignorados sem quebrar', () => {
  const anchors = readPricingPolicyCreateAnchors({
    name: [],
    default_markup_percent: { nested: true },
    item_markups: ['  '],
  })

  assert.deepEqual(anchors, { fields: {}, itemsBlock: null, unmapped: [] })

  // `errors` ausente/estranho não produz âncora inventada.
  for (const errors of [undefined, null, 'x', 3, []]) {
    assert.deepEqual(readPricingPolicyCreateAnchors(errors), {
      fields: {},
      itemsBlock: null,
      unmapped: [],
    })
  }
})

test('`item_markups.{n}` do bloco e de item usam a mesma família de âncora', () => {
  const blockByIndex = readPricingPolicyCreateAnchors({ 'item_markups.2': 'Item repetido.' })

  assert.deepEqual(blockByIndex.fields, {})
  assert.equal(blockByIndex.itemsBlock, 'Item repetido.')
  assert.deepEqual(blockByIndex.unmapped, [])
})

test('mapa do servidor reancora `item_markups.{n}` na linha da tela', () => {
  const mapped = mapServerFieldErrorsToRows(
    {
      name: 'O nome da política é obrigatório.',
      'item_markups.0.markup_percent': 'Valor inválido.',
      'item_markups.1.catalog_item_id': 'O item informado não pertence à empresa.',
    },
    [2, 5],
  )

  assert.deepEqual(mapped, {
    name: 'O nome da política é obrigatório.',
    'item_markups.2.markup_percent': 'Valor inválido.',
    'item_markups.5.catalog_item_id': 'O item informado não pertence à empresa.',
  })
})

test('índice fora do mapa mantém o texto no bloco, em vez de sumir', () => {
  const mapped = mapServerFieldErrorsToRows(
    { 'item_markups.3.markup_percent': 'Valor inválido.' },
    [1],
  )

  assert.deepEqual(mapped, { 'item_markups.3.markup_percent': 'Valor inválido.' })
})

test('`withoutPricingPolicyFieldError` limpa um campo e preserva o objeto original', () => {
  const errors = { name: 'A', 'item_markups.0.markup_percent': 'B' }
  const next = withoutPricingPolicyFieldError(errors, 'name')

  assert.deepEqual(next, { 'item_markups.0.markup_percent': 'B' })
  assert.deepEqual(errors, { name: 'A', 'item_markups.0.markup_percent': 'B' })

  // Limpar uma chave inexistente devolve o mesmo objeto: sem re-render à toa.
  assert.equal(withoutPricingPolicyFieldError(errors, 'default_markup_percent'), errors)
})


test('`403` do POST é gate, não erro de preenchimento', () => {
  const failure = describePricingPolicyCreateFailure({
    response: {
      status: 403,
      data: { code: 'authorization.denied', message: 'Sem permissão para criar políticas.' },
    },
  })

  assert.equal(failure.status, 403)
  assert.equal(failure.isForbidden, true)
  assert.equal(failure.isNetworkError, false)
  assert.equal(failure.isDomainValidation, false)
  assert.equal(failure.message, 'Sem permissão para criar políticas.')
  assert.deepEqual(failure.anchors.fields, {})
})

test('`422` de domínio é reconhecido pelo `code`, mesmo sem âncora de campo', () => {
  const failure = describePricingPolicyCreateFailure({
    response: {
      status: 422,
      data: {
        code: 'pricing.policy_version_invalid',
        message: 'A versão informada é inválida.',
        errors: {},
      },
    },
  })

  assert.equal(failure.isDomainValidation, true)
  assert.equal(failure.isForbidden, false)
  assert.deepEqual(failure.errorFields, [])
})

test('`422` de campo chega inteiro: mensagem do servidor e âncoras prontas', () => {
  const failure = describePricingPolicyCreateFailure({
    response: {
      status: 422,
      data: {
        code: 'validation.failed',
        message: 'Revise os campos.',
        errors: {
          name: ['O nome da política é obrigatório.'],
          'item_markups.0.catalog_item_id': 'O item informado não pertence à empresa.',
        },
      },
    },
  })

  assert.equal(failure.message, 'Revise os campos.')
  assert.deepEqual(failure.errorFields, ['name', 'item_markups.0.catalog_item_id'])
  assert.equal(failure.anchors.fields.name, 'O nome da política é obrigatório.')
  assert.equal(
    failure.anchors.fields['item_markups.0.catalog_item_id'],
    'O item informado não pertence à empresa.',
  )
  assert.deepEqual(failure.anchors.unmapped, [])
})

// ---------------------------------------------------------------------------
// Catálogo: opções do seletor (`L-UX-07`)
// ---------------------------------------------------------------------------

test('item do catálogo vira opção legível: nome, código e unidade', () => {
  const option = catalogItemsToOptions([
    { id: 4, code: 'PAP-A4', name: 'Papel A4', unit_label: 'Folha', status: 'active' },
  ])[0]

  assert.deepEqual(option, {
    value: 4,
    label: 'Papel A4',
    description: 'PAP-A4 · Folha',
  })
})

test('opção sem nome, sem código ou sem unidade não inventa rótulo vazio', () => {
  const options = catalogItemsToOptions([
    { id: 7, name: null, code: null, unit_label: null },
    { id: 8, name: '   ', code: '  ', unit_label: '  ' },
    { id: 9, name: 'Só nome' },
  ])

  assert.deepEqual(options[0], { value: 7, label: 'Item 7', description: '' })
  assert.deepEqual(options[1], { value: 8, label: 'Item 8', description: '' })
  assert.deepEqual(options[2], { value: 9, label: 'Só nome', description: '' })
})

test('item inativo entra na lista, marcado — o contrato não o proíbe', () => {
  const option = catalogItemsToOptions([
    { id: 5, code: 'OLD-1', name: 'Item antigo', unit_label: 'Unidade', status: 'inactive' },
  ])[0]

  assert.equal(option.label, 'Item antigo')
  assert.equal(option.description, `OLD-1 · Unidade · ${PRICING_POLICY_CREATE_ITEM_INACTIVE}`)
})

test('lista do catálogo descarta id inválido em vez de criar opção sem destino', () => {
  const options = catalogItemsToOptions([
    { id: 0, name: 'Zero' },
    { id: -3, name: 'Negativo' },
    { id: 2.5, name: 'Fracionado' },
    { id: 6, name: 'Válido' },
  ])

  assert.deepEqual(
    options.map((option) => option.value),
    [6],
  )
})


test('linha nova nasce vazia, com chave própria — não com o índice', () => {
  const first = newPricingPolicyItemRow()
  const second = newPricingPolicyItemRow()

  assert.notEqual(first.key, second.key)
  assert.match(first.key, /^row-\d+$/)
  assert.deepEqual(
    { catalogItemId: first.catalogItemId, markup: first.markup, label: first.label },
    { catalogItemId: null, markup: '', label: null },
  )
  assert.equal(isPricingPolicyItemRowEmpty(first), true)
  assert.equal(isPricingPolicyItemRowEmpty({ ...first, markup: '0' }), false)
  assert.equal(isPricingPolicyItemRowEmpty({ ...first, catalogItemId: 3 }), false)
})

test('opções de uma linha escondem itens já usados em outras linhas', () => {
  const results = [
    { value: 3, label: 'Terceiro', description: '' },
    { value: 5, label: 'Quinto', description: '' },
    { value: 4, label: 'Quarto', description: '' },
  ]

  const rowA = { ...newPricingPolicyItemRow(), catalogItemId: 4, markup: '10', label: 'Quarto' }
  const rowB = { ...newPricingPolicyItemRow(), catalogItemId: 5, markup: '12', label: 'Quinto' }

  const forA = itemOptionsForRow(results, rowA, [rowA, rowB])

  // O próprio item escolhido continua na lista; o da outra linha sai.
  assert.deepEqual(
    forA.map((option) => option.value),
    [3, 4],
  )

  const forEmpty = itemOptionsForRow(results, { ...newPricingPolicyItemRow() }, [rowA, rowB])
  assert.deepEqual(
    forEmpty.map((option) => option.value),
    [3],
  )
})

test('item escolhido que saiu da busca continua visível na sua linha', () => {
  const rowA = {
    ...newPricingPolicyItemRow(),
    catalogItemId: 42,
    markup: '18',
    label: 'Papel especial',
    description: 'ESP-42 · Folha',
  }

  const options = itemOptionsForRow([{ value: 3, label: 'Terceiro', description: '' }], rowA, [rowA])

  assert.deepEqual(options[0], {
    value: 42,
    label: 'Papel especial',
    description: 'ESP-42 · Folha',
  })
  assert.deepEqual(
    options.map((option) => option.value),
    [42, 3],
  )
})

test('há conteúdo a perder quando algo foi digitado — inclusive só markup', () => {
  const empty = emptyPricingPolicyCreateForm()
  assert.equal(hasPricingPolicyCreateContent(empty), false)

  assert.equal(hasPricingPolicyCreateContent({ ...empty, name: '  ' }), false)
  assert.equal(hasPricingPolicyCreateContent({ ...empty, name: 'Padrão' }), true)
  assert.equal(hasPricingPolicyCreateContent({ ...empty, defaultMarkup: '35' }), true)
  assert.equal(
    hasPricingPolicyCreateContent({
      ...empty,
      items: [{ ...newPricingPolicyItemRow(), markup: '10' }],
    }),
    true,
  )
  assert.equal(
    hasPricingPolicyCreateContent({
      ...empty,
      items: [{ ...newPricingPolicyItemRow(), catalogItemId: 4 }],
    }),
    true,
  )
  // Uma linha vazia adicionada e abandonada não bloqueia a saída.
  assert.equal(hasPricingPolicyCreateContent({ ...empty, items: [newPricingPolicyItemRow()] }), false)
})

test('"sem nenhum markup" avisa antes do envio, e `0` não conta como ausência', () => {
  const empty = emptyPricingPolicyCreateForm()
  assert.equal(pricingPolicyCreateHasNoMarkup(empty), true)

  assert.equal(pricingPolicyCreateHasNoMarkup({ ...empty, name: 'Só nome' }), true)
  assert.equal(pricingPolicyCreateHasNoMarkup({ ...empty, defaultMarkup: '0' }), false)
  assert.equal(pricingPolicyCreateHasNoMarkup({ ...empty, defaultMarkup: '35' }), false)
  assert.equal(
    pricingPolicyCreateHasNoMarkup({
      ...empty,
      items: [{ ...newPricingPolicyItemRow(), catalogItemId: 4, markup: '0' }],
    }),
    false,
  )
})

test('nome repetido é aviso comparando sem acento, caixa e espaço extra', () => {
  const existing = ['Padrão 2026', 'linha Especial']

  assert.equal(pricingPolicyNameAlreadyUsed('  padrão   2026 ', existing), true)
  assert.equal(pricingPolicyNameAlreadyUsed('Padrao 2026', existing), true)
  assert.equal(pricingPolicyNameAlreadyUsed('LINHA ESPECIAL', existing), true)
  assert.equal(pricingPolicyNameAlreadyUsed('Padrão 2027', existing), false)

  // Nome vazio nunca "repete" — o obrigatório é de outro campo.
  assert.equal(pricingPolicyNameAlreadyUsed('   ', existing), false)
  assert.equal(pricingPolicyNameAlreadyUsed('Qualquer', []), false)

  assert.equal(normalizePricingPolicyName('  Tabela   Padrão  '), 'tabela padrao')
})


