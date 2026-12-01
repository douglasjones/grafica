/**
 * SPEC GRAF-COM-B2-DEV-01 — testes do núcleo puro da precificação
 * (`lib/pricingPolicy.ts`), cobrindo `CB1-E12` (porta de entrada) e
 * `CB1-E13` (listagem).
 *
 * Rodam em Node puro (`node --test`), como os testes da configuração do item e
 * das regras de custo: o módulo não importa React nem os serviços, e o Node lê
 * o TypeScript direto. O que se prova aqui é o **contrato da tela** — leitura
 * do envelope do `PricingPolicyPresenter`, situação derivada, formatação sem
 * arredondar, ordenação pt-BR e leitura do `403`/`422`/falha de rede — não o
 * HTTP real (esse é do serviço e do roteiro de navegador).
 *
 * O texto da tela também é verificado: §2.2 proíbe "margem" fora da forma
 * negativa, "vigente/em vigor" (não há vigência), "ativar/desativar política"
 * (`is_active` não existe) e qualquer promessa de criação sem tela.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  PRICING_POLICY_BACK_LABEL,
  PRICING_POLICY_BREADCRUMB,
  PRICING_POLICY_COLUMNS,
  PRICING_POLICY_EMPTY_OWNER_HINT,
  PRICING_POLICY_EMPTY_TEXT,
  PRICING_POLICY_EMPTY_TITLE,
  PRICING_POLICY_EMPTY_VALUE,
  PRICING_POLICY_FORMULA_NOTE,
  PRICING_POLICY_IDENTIFIER_NOTE,
  PRICING_POLICY_LIST_ERROR,
  PRICING_POLICY_LOADING_DESCRIPTION,
  PRICING_POLICY_NOT_MARGIN_NOTE,
  PRICING_POLICY_PAGE_SUBTITLE,
  PRICING_POLICY_PAGE_TITLE,
  PRICING_POLICY_PERMISSION_CHECK_ERROR,
  PRICING_POLICY_RESTRICTED_HELP,
  PRICING_POLICY_RESTRICTED_OWNER,
  PRICING_POLICY_RESTRICTED_TEXT,
  PRICING_POLICY_RESTRICTED_TITLE,
  PRICING_POLICY_RETRY_LABEL,
  PRICING_POLICY_SEARCH_PLACEHOLDER,
  describePricingPolicyError,
  emptyPricingPolicyPermissions,
  formatPricingPolicyDate,
  formatPricingPolicyDateTime,
  formatPricingPolicyMarkup,
  formatPricingPolicyPublishedAt,
  formatPricingPolicyVersion,
  pricingPolicyCompleteness,
  readPricingPolicyList,
  readPricingPolicyPermissions,
  readPricingPolicySummary,
  readPricingPolicyVersionSummary,
  sortPricingPolicies,
} from '../lib/pricingPolicy.ts'

/* -------------------------------------------------------------------------
 * Fixtures — recorte de `PricingPolicyPresenter::listing()/policy()/versionSummary()`
 * ---------------------------------------------------------------------- */

const VERSION_V4 = {
  id: 12,
  version: 4,
  default_markup_percent: '12.0000',
  policy_hash: 'f'.repeat(64),
  created_at: '2026-11-12T15:42:00',
}

const POLICY_MARKUP = {
  id: 3,
  name: 'Tabela padrão',
  latest_version: VERSION_V4,
  created_at: '2026-11-01T09:00:00',
  updated_at: '2026-11-12T15:42:00',
}

const POLICY_OVERRIDE_ONLY = {
  id: 4,
  name: 'Somente itens especiais',
  latest_version: { ...VERSION_V4, id: 13, version: 1, default_markup_percent: null },
  created_at: '2026-11-05T10:00:00',
  updated_at: '2026-11-05T10:00:00',
}

/* -------------------------------------------------------------------------
 * CB1-E12 — capacidades (`GET /permissions`)
 * ---------------------------------------------------------------------- */

test('E12 lê as capacidades do envelope e nunca libera delete', () => {
  assert.deepEqual(
    readPricingPolicyPermissions({ view: true, create: false, update: true, delete: true }),
    { view: true, create: false, update: true, delete: false },
  )

  // `delete` é sempre falsa nesta superfície (§5.7): não há `DELETE`.
  assert.equal(readPricingPolicyPermissions({ view: true, delete: true }).delete, false)
})

test('E12 falha fechada quando o corpo não é objeto ou não traz booleanos', () => {
  for (const payload of [null, undefined, 'ok', 200, [], { data: { view: true } }]) {
    assert.deepEqual(readPricingPolicyPermissions(payload), {
      view: false,
      create: false,
      update: false,
      delete: false,
    })
  }

  // Nenhuma coerção: `"true"`, `1` e `"1"` não viram permissão.
  assert.equal(readPricingPolicyPermissions({ view: 'true' }).view, false)
  assert.equal(readPricingPolicyPermissions({ view: 1 }).view, false)
  assert.equal(emptyPricingPolicyPermissions().view, false)
})

/* -------------------------------------------------------------------------
 * CB1-E13 — listagem
 * ---------------------------------------------------------------------- */

test('E13 lê a lista sem paginação e preserva a ordem do servidor', () => {
  const rows = readPricingPolicyList([POLICY_MARKUP, POLICY_OVERRIDE_ONLY])

  assert.equal(rows.length, 2)
  assert.deepEqual(
    rows.map((row) => row.name),
    ['Tabela padrão', 'Somente itens especiais'],
  )
  assert.equal(rows[0].latest_version.version, 4)
  assert.equal(rows[0].latest_version.policy_hash, 'f'.repeat(64))
  assert.equal(rows[1].latest_version.default_markup_percent, null)
})

test('E13 devolve lista vazia para payload que não é lista', () => {
  for (const payload of [null, undefined, {}, { data: [] }, 'x', 0]) {
    assert.deepEqual(readPricingPolicyList(payload), [])
  }
})

test('E13 descarta linha sem identificação em vez de inventar', () => {
  const rows = readPricingPolicyList([
    POLICY_MARKUP,
    { ...POLICY_MARKUP, id: '3' },
    { ...POLICY_MARKUP, id: 9, name: '   ' },
    { ...POLICY_MARKUP, id: 10, name: 42 },
    null,
    'linha',
  ])

  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, 3)
})

test('E13 normaliza decimal, hash e ausência de versão', () => {
  // `decimal:4` como número também é aceito e vira string na escala da coluna.
  assert.equal(
    readPricingPolicyVersionSummary({ ...VERSION_V4, default_markup_percent: 12.5 })
      .default_markup_percent,
    '12.5',
  )
  assert.equal(
    readPricingPolicyVersionSummary({ ...VERSION_V4, default_markup_percent: '' })
      .default_markup_percent,
    null,
  )
  assert.equal(readPricingPolicyVersionSummary({ ...VERSION_V4, policy_hash: 7 }).policy_hash, '')
  assert.equal(readPricingPolicyVersionSummary({ id: 1 }), null)

  const withoutVersion = readPricingPolicySummary({ ...POLICY_MARKUP, latest_version: null })

  assert.equal(withoutVersion.latest_version, null)
  assert.equal(withoutVersion.name, 'Tabela padrão')
  assert.equal(readPricingPolicySummary({ ...POLICY_MARKUP, id: 0 }).id, 0)
})

test('E13 ordena por nome sem acento e sem caixa, desempatando por id', () => {
  const sortable = [
    { ...POLICY_MARKUP, id: 1, name: 'Básica' },
    { ...POLICY_MARKUP, id: 2, name: 'acabamento' },
    { ...POLICY_MARKUP, id: 3, name: 'Ácido' },
    { ...POLICY_MARKUP, id: 4, name: 'Acabamento' },
  ]

  const sorted = sortPricingPolicies(sortable)

  assert.deepEqual(
    sorted.map((row) => `${row.id}:${row.name}`),
    ['2:acabamento', '4:Acabamento', '3:Ácido', '1:Básica'],
  )
  // A ordenação não altera o array recebido (o serviço continua dono do dado).
  assert.equal(sortable[0].id, 1)
})

/* -------------------------------------------------------------------------
 * Situação derivada (§8.3.2) — dois rótulos, sem chamada por linha
 * ---------------------------------------------------------------------- */

test('E13 deriva a situação do markup padrão da última versão', () => {
  const complete = pricingPolicyCompleteness(readPricingPolicySummary(POLICY_MARKUP))
  const incomplete = pricingPolicyCompleteness(readPricingPolicySummary(POLICY_OVERRIDE_ONLY))
  const unknown = pricingPolicyCompleteness(
    readPricingPolicySummary({ ...POLICY_MARKUP, latest_version: null }),
  )

  assert.equal(complete.key, 'complete')
  assert.equal(complete.label, 'Completa')
  assert.equal(complete.badgeClass, 'badge badge-active')
  assert.match(complete.note, /todo item sem markup próprio/)

  assert.equal(incomplete.key, 'incomplete')
  assert.equal(incomplete.label, 'Incompleta')
  assert.equal(incomplete.badgeClass, 'badge badge-suspended')
  assert.match(incomplete.note, /somente os itens com markup próprio/)

  assert.equal(unknown.key, 'unknown')
  assert.equal(unknown.label, PRICING_POLICY_EMPTY_VALUE)
  assert.equal(unknown.badgeClass, 'badge badge-inactive')
})

test('E13 markup 0,0000 é completa — zero não é ausência', () => {
  const zero = readPricingPolicySummary({
    ...POLICY_MARKUP,
    latest_version: { ...VERSION_V4, default_markup_percent: '0.0000' },
  })

  assert.equal(pricingPolicyCompleteness(zero).key, 'complete')
  assert.equal(formatPricingPolicyMarkup(zero.latest_version.default_markup_percent), '0,0000 %')
})

/* -------------------------------------------------------------------------
 * Formatação — 4 casas, vírgula decimal, sem arredondar
 * ---------------------------------------------------------------------- */

test('markup sai com 4 casas e vírgula; ausência vira travessão', () => {
  assert.equal(formatPricingPolicyMarkup('12.0000'), '12,0000 %')
  assert.equal(formatPricingPolicyMarkup('12.5'), '12,5000 %')
  assert.equal(formatPricingPolicyMarkup(12), '12,0000 %')
  assert.equal(formatPricingPolicyMarkup('0.0000'), '0,0000 %')
  assert.equal(formatPricingPolicyMarkup(0), '0,0000 %')
  assert.equal(formatPricingPolicyMarkup('1234.5'), '1.234,5000 %')
  assert.equal(formatPricingPolicyMarkup(null), PRICING_POLICY_EMPTY_VALUE)
  assert.equal(formatPricingPolicyMarkup(undefined), PRICING_POLICY_EMPTY_VALUE)
  assert.equal(formatPricingPolicyMarkup(''), PRICING_POLICY_EMPTY_VALUE)
  assert.equal(formatPricingPolicyMarkup('abc'), PRICING_POLICY_EMPTY_VALUE)
})

test('markup fora da escala é exibido como veio, nunca arredondado', () => {
  // O backend recusa a 5ª casa na escrita; se existir em dado antigo, mostrar
  // o valor exato é preferível a arredondar um número publicado (I-2).
  assert.equal(formatPricingPolicyMarkup('12.12345'), '12,12345 %')
})

test('versão, data e publicação seguem o formato da listagem', () => {
  assert.equal(formatPricingPolicyVersion(VERSION_V4), 'v4')
  assert.equal(formatPricingPolicyVersion(null), PRICING_POLICY_EMPTY_VALUE)

  // Sem fuso no fixture: a leitura é local, então o dia é o mesmo em qualquer máquina.
  assert.equal(formatPricingPolicyDate('2026-11-12T15:42:00'), '12/11/2026')
  assert.equal(formatPricingPolicyDate('2026-01-05T00:00:00'), '05/01/2026')
  assert.equal(formatPricingPolicyDate(''), PRICING_POLICY_EMPTY_VALUE)
  assert.equal(formatPricingPolicyDate('não é data'), PRICING_POLICY_EMPTY_VALUE)
  assert.equal(formatPricingPolicyDate(null), PRICING_POLICY_EMPTY_VALUE)

  assert.equal(formatPricingPolicyDateTime('2026-11-12T15:42:00'), '12/11/2026 15:42')
  assert.equal(formatPricingPolicyDateTime(null), PRICING_POLICY_EMPTY_VALUE)

  // "Publicada" é a data da **última versão**, não a da política.
  const policy = readPricingPolicySummary(POLICY_MARKUP)

  assert.equal(formatPricingPolicyPublishedAt(policy), '12/11/2026')
  assert.equal(formatPricingPolicyDate(policy.created_at), '01/11/2026')

  const withoutVersion = readPricingPolicySummary({ ...POLICY_MARKUP, latest_version: null })

  assert.equal(formatPricingPolicyPublishedAt(withoutVersion), PRICING_POLICY_EMPTY_VALUE)
})

/* -------------------------------------------------------------------------
 * Leitura da resposta de erro (§11.3) — a mensagem do servidor prevalece
 * ---------------------------------------------------------------------- */

test('403 vira estado restrito e a mensagem do servidor é preservada', () => {
  const info = describePricingPolicyError(
    { response: { status: 403, data: { message: 'Sem permissão para o recurso.' } } },
    PRICING_POLICY_LIST_ERROR,
  )

  assert.equal(info.status, 403)
  assert.equal(info.isForbidden, true)
  assert.equal(info.isNotFound, false)
  assert.equal(info.message, 'Sem permissão para o recurso.')
})

test('código de domínio é lido sem reescrever a mensagem', () => {
  const info = describePricingPolicyError(
    {
      response: {
        status: 422,
        data: { code: 'pricing.policy_incomplete', message: 'A política não está completa.' },
      },
    },
    PRICING_POLICY_LIST_ERROR,
  )

  assert.equal(info.status, 422)
  assert.equal(info.code, 'pricing.policy_incomplete')
  assert.equal(info.message, 'A política não está completa.')
  assert.equal(info.isForbidden, false)
})

test('falha sem resposta usa a mensagem lançada e, vazio, o texto da tela', () => {
  const network = describePricingPolicyError(new Error('Network Error'), PRICING_POLICY_LIST_ERROR)

  assert.equal(network.status, null)
  assert.equal(network.code, null)
  assert.equal(network.message, 'Network Error')
  assert.equal(network.isForbidden, false)

  const empty = describePricingPolicyError({}, PRICING_POLICY_PERMISSION_CHECK_ERROR)

  assert.equal(empty.status, null)
  assert.equal(empty.message, PRICING_POLICY_PERMISSION_CHECK_ERROR)

  const notFound = describePricingPolicyError({ response: { status: 404 } }, PRICING_POLICY_LIST_ERROR)

  assert.equal(notFound.isNotFound, true)
  assert.equal(notFound.message, PRICING_POLICY_LIST_ERROR)
})

/* -------------------------------------------------------------------------
 * Texto da tela — §8.1/§8.2/§8.3 e as frases proibidas de §2.2
 * ---------------------------------------------------------------------- */

test('cabeçalho e colunas são exatamente os do §8.1/§8.3', () => {
  assert.equal(PRICING_POLICY_BREADCRUMB, 'Comercial / Precificação')
  assert.equal(PRICING_POLICY_PAGE_TITLE, 'Precificação')
  assert.match(PRICING_POLICY_PAGE_SUBTITLE, /não contém preço/)
  assert.equal(PRICING_POLICY_SEARCH_PLACEHOLDER, 'Buscar por nome')

  assert.deepEqual(Object.values(PRICING_POLICY_COLUMNS), [
    'Política',
    'Última versão',
    'Markup padrão',
    'Situação',
    'Publicada',
  ])
})

test('estado restrito nomeia a permissão e não promete acesso', () => {
  assert.equal(PRICING_POLICY_RESTRICTED_TITLE, 'Acesso restrito')
  assert.match(PRICING_POLICY_RESTRICTED_TEXT, /não tem permissão para ver a precificação/)
  assert.match(PRICING_POLICY_RESTRICTED_HELP, /commercial\.pricing_policies/)
  assert.match(PRICING_POLICY_RESTRICTED_OWNER, /gestor comercial/)
  assert.equal(PRICING_POLICY_BACK_LABEL, 'Voltar ao catálogo')
})

test('vazio e erro nomeiam a consequência, sem oferecer criação inexistente', () => {
  assert.match(PRICING_POLICY_EMPTY_TITLE, /Nenhuma política/)
  assert.match(PRICING_POLICY_EMPTY_TEXT, /não forma preço/)
  assert.match(PRICING_POLICY_EMPTY_OWNER_HINT, /gestor comercial/)
  assert.match(PRICING_POLICY_LIST_ERROR, /carregar as políticas/)
  assert.match(PRICING_POLICY_PERMISSION_CHECK_ERROR, /permissões/)
  assert.equal(PRICING_POLICY_RETRY_LABEL, 'Tentar novamente')
  assert.match(PRICING_POLICY_LOADING_DESCRIPTION, /Carregando/)
  assert.match(PRICING_POLICY_IDENTIFIER_NOTE, /não existe código/)
})

test('vocabulário proibido de §2.2 não aparece na tela', () => {
  const copy = [
    PRICING_POLICY_BREADCRUMB,
    PRICING_POLICY_PAGE_TITLE,
    PRICING_POLICY_PAGE_SUBTITLE,
    PRICING_POLICY_FORMULA_NOTE,
    PRICING_POLICY_IDENTIFIER_NOTE,
    PRICING_POLICY_SEARCH_PLACEHOLDER,
    PRICING_POLICY_LOADING_DESCRIPTION,
    PRICING_POLICY_RESTRICTED_TITLE,
    PRICING_POLICY_RESTRICTED_TEXT,
    PRICING_POLICY_RESTRICTED_OWNER,
    PRICING_POLICY_RESTRICTED_HELP,
    PRICING_POLICY_PERMISSION_CHECK_ERROR,
    PRICING_POLICY_LIST_ERROR,
    PRICING_POLICY_EMPTY_TITLE,
    PRICING_POLICY_EMPTY_TEXT,
    PRICING_POLICY_EMPTY_OWNER_HINT,
    PRICING_POLICY_RETRY_LABEL,
    PRICING_POLICY_BACK_LABEL,
    ...Object.values(PRICING_POLICY_COLUMNS),
  ]

  for (const text of copy) {
    assert.doesNotMatch(text, /margem/i, `"margem" fora da forma negativa: ${text}`)
    assert.doesNotMatch(text, /vigente|em vigor|vigência/i, `vocabulário de vigência: ${text}`)
    assert.doesNotMatch(text, /ativar|desativar/i, `vocabulário de ativação: ${text}`)
    assert.doesNotMatch(text, /R\$/i, `valor monetário na configuração: ${text}`)
    assert.doesNotMatch(text, /provisóri/i, `preço provisório: ${text}`)
  }

  // A forma negativa é a única em que "margem" pode aparecer (CA-UX-02).
  assert.match(PRICING_POLICY_NOT_MARGIN_NOTE, /^Markup não é margem/)
})

test('nenhuma formatação produz valor monetário', () => {
  const formatted = [
    formatPricingPolicyMarkup('12.0000'),
    formatPricingPolicyDate('2026-11-12T15:42:00'),
    formatPricingPolicyVersion(VERSION_V4),
  ]

  for (const value of formatted) {
    assert.doesNotMatch(value, /R\$/)
  }
})



