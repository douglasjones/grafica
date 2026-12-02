#!/usr/bin/env node
/**
 * TAREFA 9 — fechamento do Pacote 1B: orçamento real de 3 linhas no ambiente
 * de desenvolvimento, **sem nenhuma injeção de resposta**.
 *
 * Diferença em relação ao `gpros-pacote1b-qa.mjs`: aqui não existe `Fetch.enable`
 * nem `Fetch.fulfillRequest`. Toda resposta vem do backend e toda escrita é a
 * escrita real do produto: `POST /quotes`, `POST /quotes/{id}/items` × 3 e
 * `PATCH /quotes/{id}/discard`. O valor probatório é justamente esse — o roteiro
 * do Pacote 1B provou a apresentação, este prova o caminho inteiro.
 *
 * A expectativa continua sendo **externa à tela**: os números (custo, preço,
 * medida resolvida) vêm de `POST /quotes/preview` chamado pelo `fetch` do
 * navegador antes de qualquer clique, e a tela só é aprovada quando mostra
 * exatamente aqueles números. Se a tela recalculasse por conta própria, a
 * comparação falharia.
 *
 * Contraprova de procedência da medida (Task 5): três linhas com origens
 * diferentes — `configuration` (herdada), `line` (declarada na linha) e `none`
 * (sem medida) — conferidas tanto na grade (`data-measure-source`) quanto no
 * `GET /quotes/{id}` persistido.
 *
 * Sem `--headless` antigo: `--headless=new`, 1600 × 1000, perfil temporário.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = process.env.GPROS_BASE_URL ?? 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS =
  process.env.GPROS_CREDENTIALS ?? `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CHROME =
  process.env.GPROS_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = Number(process.env.GPROS_CDP_PORT ?? 9388)
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-tarefa9-'))

/* ── Vocabulário do produto (cópia local de propósito) ───────────────────────
 * O roteiro não importa o bundle da tela: se a cópia do operador mudar, a
 * asserção falha e a mudança aparece — é o que se quer de uma evidência.
 * Fonte: `frontend/lib/commercialQuote.ts` (constantes citadas em cada caso).
 */
const MEASURE_SOURCE_LINE = 'line'
const MEASURE_SOURCE_CONFIGURATION = 'configuration'
const MEASURE_SOURCE_NONE = 'none'
const MEASURE_LINE_LABEL = 'medida da linha'
const MEASURE_CONFIGURATION_LABEL = 'medida da configuração'
const MEASURE_NONE_LABEL = 'sem medida'
const MEASURE_ABSENT = 'Sem medida'
const STATUS_DRAFT_LABEL = 'Rascunho'
const STATUS_DRAFT_VALUE = 'draft'
const STATUS_DISCARDED_LABEL = 'Descartado'
const STATUS_DISCARDED_VALUE = 'discarded'
const EMPTY_VALUE = '—'
const ITEM_ADDED_NOTE = 'A linha entrou no orçamento'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/** Credencial nunca vai para a evidência: só o suficiente para auditá-la. */
const redactEmail = (address) => {
  const [local, domain] = String(address).split('@')

  return `${local.slice(0, 1)}${'*'.repeat(Math.max(local.length - 1, 1))}@${domain ?? ''}`
}

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1600,1000',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] })

chrome.stderr.on('data', () => {})

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForDevtools() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      if (response.ok) return (await response.json()).webSocketDebuggerUrl
    } catch {
      // Chrome ainda subindo.
    }
    await sleep(250)
  }

  throw new Error('DevTools não respondeu')
}

const wsUrl = await waitForDevtools()
const socket = new WebSocket(wsUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let messageId = 0
const pending = new Map()
const listeners = []
/* Métodos CDP realmente usados — a prova de que não houve injeção de resposta. */
const cdpCalls = {}

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    if (message.error) entry.reject(new Error(`${message.error.message}`))
    else entry.resolve(message.result)
    return
  }

  listeners.forEach((listener) => listener(message))
})

function send(method, params = {}, sessionId) {
  messageId += 1
  const id = messageId
  const payload = { id, method, params }
  if (sessionId) payload.sessionId = sessionId

  cdpCalls[method] = (cdpCalls[method] ?? 0) + 1

  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify(payload))
  })
}

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attached.sessionId
/* ── Rede e console observados ─────────────────────────────────────────────── */
const consoleErrors = []
const requests = []
const requestIndex = new Map()
let currentStep = null

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params

    requestIndex.set(requestId, {
      method: request.method,
      url: request.url,
      step: currentStep,
      postData: request.postData ?? null,
      status: null,
    })

    return
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (!entry) return
    entry.status = message.params.response.status

    return
  }

  if (message.method === 'Network.loadingFinished' || message.method === 'Network.loadingFailed') {
    const entry = requestIndex.get(message.params.requestId)
    if (!entry) return
    if (message.method === 'Network.loadingFailed') entry.failure = message.params.errorText ?? 'failed'
    requests.push(entry)
    requestIndex.delete(message.params.requestId)

    return
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: message.params.args
        .map((arg) => arg.value ?? arg.description ?? arg.type)
        .join(' ')
        .slice(0, 500),
    })

    return
  }

  if (message.method === 'Runtime.exceptionThrown') {
    consoleErrors.push({
      step: currentStep,
      text: String(message.params.exceptionDetails?.text ?? 'exception').slice(0, 500),
    })
  }
})

await send('Page.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId)

/*
 * Contadores de interação. O `click` do driver chama `el.click()`, que dispara
 * um evento de clique de verdade — logo o mesmo listener conta clique do
 * operador e clique do roteiro. É a medida de UX: quantos cliques e quanto
 * tempo entre "abrir rascunho" e a terceira linha persistida.
 */
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__gprosErrors = [];
    window.__gprosClicks = [];
    window.addEventListener('unhandledrejection', (event) => {
      window.__gprosErrors.push(String(event.reason && event.reason.message || event.reason));
    });
    document.addEventListener('click', (event) => {
      const node = event.target instanceof Element ? event.target : null;
      const el = node === null ? null : node.closest('button, [role="option"], a, select, input');
      window.__gprosClicks.push({
        at: Date.now(),
        id: el !== null && el.id !== '' ? el.id : (el === null ? '' : el.tagName.toLowerCase()),
        text: el === null ? '' : (el.textContent || '').trim().slice(0, 50),
      });
    }, true);
  `,
}, sessionId)

async function evaluate(expression) {
  const outcome = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId)

  if (outcome.exceptionDetails) {
    throw new Error(`evaluate falhou: ${outcome.exceptionDetails.text} :: ${expression.slice(0, 160)}`)
  }

  return outcome.result?.value ?? null
}

/** Espera a expressão devolver `truthy`; devolve `null` no estouro. */
async function waitUntil(expression, { timeout = 20000, interval = 100 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    const value = await evaluate(expression)
    if (value) return value
    await sleep(interval)
  }

  return null
}

const result = {
  driver: 'gpros-tarefa9-qa.mjs',
  baseUrl: BASE_URL,
  startedAt: new Date().toISOString(),
  operator: redactEmail(email),
  injection: 'nenhuma (Fetch desabilitado)',
  steps: {},
  checks: [],
}

function record(id, passed, payload = {}) {
  result.checks.push({ id, passed: passed === true, ...payload })

  return passed === true
}

async function capture(name) {
  try {
    const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
    writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  } catch (error) {
    consoleErrors.push({ step: currentStep, text: `captura falhou: ${error.message}` })
  }
}

/** O corpo de `POST /auth/login` carrega a senha em claro; a evidência não. */
function redactPostData(entry) {
  if (entry.postData === null || entry.postData === undefined) return null
  if (!/\/auth\/login$/.test(entry.url)) return entry.postData

  try {
    const parsed = JSON.parse(entry.postData)

    return JSON.stringify({
      ...parsed,
      email: typeof parsed.email === 'string' ? redactEmail(parsed.email) : parsed.email,
      password: '***',
    })
  } catch {
    return '***'
  }
}

function writeReport() {
  const failed = result.checks.filter((check) => !check.passed)

  const report = {
    ...result,
    finishedAt: new Date().toISOString(),
    totals: {
      checks: result.checks.length,
      passed: result.checks.length - failed.length,
      failed: failed.length,
    },
    consoleErrors,
    requests: requests.map((entry) => ({
      method: entry.method,
      url: entry.url.replace(BASE_URL, ''),
      status: entry.status ?? null,
      failure: entry.failure ?? null,
      step: entry.step,
      postData: redactPostData(entry),
    })),
  }

  writeFileSync(join(OUT_DIR, 'tarefa9-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

  return report
}

const timeline = []
const mark = (key) => {
  const at = Date.now()
  timeline.push({ key, at })

  return at
}
/* ── Ajudantes de tela ─────────────────────────────────────────────────────── */
const setInputValue = (selector, value) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`)

const click = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  el.click();
  return true;
})()`)

const textOf = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el ? el.textContent.trim() : null;
})()`)

const exists = (selector) => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)

/**
 * `SearchableSelect` só abre por clique no gatilho e escolhe por clique na opção
 * (`role="option"`, id `{campo}-listbox-option-{valor}`) — caminho real do
 * operador, sem atalho de estado do React.
 */
async function pickOption(fieldId, value) {
  await click(`#${fieldId}`)
  await waitUntil(`!!document.querySelector('#${fieldId}-listbox-option-${value}')`, { timeout: 5000 })
  const picked = await click(`#${fieldId}-listbox-option-${value}`)
  await sleep(250)

  return picked
}

/** `fetch` do próprio navegador, com o token que a tela guardou. */
async function api(path, init = null) {
  const payload = init === null ? '{}' : JSON.stringify(init)
  const response = await evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const init = ${payload};
    const headers = Object.assign(
      { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      init.headers || {},
    );
    const response = await fetch(${JSON.stringify(path)}, Object.assign({}, init, { headers }));

    return { status: response.status, body: await response.json().catch(() => null) };
  })()`)

  return response
}

const preview = (body) =>
  api('/api/v1/commercial/quotes/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

/* ── Formatação espelhada da tela (`frontend/lib/commercialQuote.ts`) ──────── */
const brDecimal = (value, min, max) => {
  if (value === null || value === undefined || value === '') return EMPTY_VALUE
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return String(value)

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  }).format(parsed)
}
const money = (value) => {
  const formatted = brDecimal(value, 2, 2)

  return formatted === EMPTY_VALUE ? formatted : `R$ ${formatted}`
}
const unitPrice = (value) => {
  const formatted = brDecimal(value, 2, 6)

  return formatted === EMPTY_VALUE ? formatted : `R$ ${formatted}`
}
const quantityLabel = (value) => brDecimal(value, 0, 4)
const measureLabel = (width, height) =>
  width === null || height === null
    ? MEASURE_ABSENT
    : `${brDecimal(width, 0, 4)} × ${brDecimal(height, 0, 4)} m`
const areaLabel = (area) => {
  const formatted = brDecimal(area, 0, 4)

  return formatted === EMPTY_VALUE ? formatted : `${formatted} m²`
}
const sourceLabel = (source) => {
  if (source === MEASURE_SOURCE_LINE) return MEASURE_LINE_LABEL
  if (source === MEASURE_SOURCE_CONFIGURATION) return MEASURE_CONFIGURATION_LABEL
  if (source === MEASURE_SOURCE_NONE) return MEASURE_NONE_LABEL

  return source ?? EMPTY_VALUE
}

/* ── Login real ────────────────────────────────────────────────────────────── */
currentStep = 'login'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

/*
 * O HTML de `/login` chega pelo SSR **antes** da hidratação; preencher nesse
 * intervalo devolve os inputs ao estado vazio e o `POST /auth/login` sai `422`.
 * O preenchimento é conferido por leitura do DOM e repetido até permanecer.
 */
const LOGIN_FIELDS = `(() => {
  const emailEl = document.querySelector('#email');
  const passwordEl = document.querySelector('#password');
  return {
    email: emailEl ? emailEl.value : null,
    passwordLength: passwordEl ? passwordEl.value.length : null,
  };
})()`

async function fillLoginForm() {
  await setInputValue('#email', email)
  await setInputValue('#password', password)
  await sleep(700)

  return evaluate(LOGIN_FIELDS)
}

const submitLogin = () => evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

let loginFields = null
let loginAttempts = 0

for (let attempt = 1; attempt <= 6; attempt += 1) {
  loginAttempts = attempt
  loginFields = await fillLoginForm()
  if (loginFields?.email === email && loginFields?.passwordLength === password.length) break
}

await submitLogin()

/** Sessão utilizável = `GET /auth/me` 200 com o token que a tela guardou. */
async function sessionIsLive() {
  const probe = await api('/api/v1/auth/me')

  return probe.status === 200
}

let hasToken = false
let loginRounds = 0

for (let round = 1; round <= 3 && !hasToken; round += 1) {
  loginRounds = round
  await submitLogin()
  await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })

  for (let attempt = 1; attempt <= 20 && !hasToken; attempt += 1) {
    hasToken = await sessionIsLive()
    if (!hasToken) await sleep(500)
  }

  if (!hasToken) loginFields = await fillLoginForm()
}

const redirectedAfterLogin = await waitUntil('location.pathname !== "/login"', { timeout: 20000 })
const loggedIn = await evaluate(`(() => {
  const raw = localStorage.getItem('gpros_token');
  return {
    pathname: location.pathname,
    hasToken: !!raw,
    tokenLength: raw === null ? 0 : raw.length,
    tokenIsNullString: raw === 'null',
  };
})()`)

if (!hasToken) {
  record('V0-login', false, { loginAttempts, loginRounds, loggedIn, redirectedAfterLogin })

  const report = writeReport()
  console.log(JSON.stringify({ totals: report.totals, checks: report.checks }, null, 2))
  chrome.kill()
  process.exit(1)
}

record('V0-login', true, {
  operator: redactEmail(email),
  login_attempts_to_hydrate: loginAttempts,
  login_rounds: loginRounds,
  redirected_to: loggedIn?.pathname ?? null,
  redirected_after_login: redirectedAfterLogin !== null,
  token_length: loggedIn?.tokenLength ?? 0,
  token_is_null_string: loggedIn?.tokenIsNullString ?? null,
  auth_me_status: '200',
})

/* ── Expectativa vinda da API real (nada é criado aqui) ────────────────────── */
currentStep = 'api-expectativa'
mark('expectation-start')

const policiesResponse = await api('/api/v1/commercial/pricing-policies')
const policies = policiesResponse.body?.data?.data ?? policiesResponse.body?.data ?? []
const publishedPolicy = policies.find((policy) => policy.latest_version !== null) ?? null
const expectedPolicyVersionId = publishedPolicy?.latest_version?.id ?? null
const expectedPolicyVersionNumber = publishedPolicy?.latest_version?.version ?? null

const customersResponse = await api('/api/v1/customers?status=active&per_page=100')
const customers = customersResponse.body?.data ?? []
const customer = customers[0] ?? null

const configurationsResponse = await api('/api/v1/commercial/configurations?per_page=100&exclude_archived=1')
const configurations = configurationsResponse.body?.data ?? []

const draftsBefore = await api('/api/v1/commercial/quotes?status=draft&per_page=1')
const draftsBeforeTotal = draftsBefore.body?.meta?.total ?? null

/**
 * A escolha da configuração é por tentativa contra o motor; o teto evita uma
 * varredura de cem simulações quando o ambiente não tem nenhuma configuração
 * utilizável — e o log de tentativas mostra exatamente o que foi recusado.
 */
const PROBE_LIMIT = 12

/**
 * Corpo idêntico ao de `buildQuoteItemPayload` (§ `frontend/lib/commercialQuote.ts`).
 */
const buildPayload = (configuration, quantity, measures) => {
  const payload = {
    quote_item_configuration_id: configuration.id,
    catalog_item_id: configuration.catalog_item.id,
    quantity,
  }

  if (expectedPolicyVersionId !== null) payload.pricing_policy_version_id = expectedPolicyVersionId
  if (measures !== null) {
    payload.width_m = measures.width
    payload.height_m = measures.height
  }

  return payload
}

const probe = async (configuration, quantity, measures) => {
  const response = await preview(buildPayload(configuration, quantity, measures))
  const data = response.body?.data ?? null

  return { status: response.status, data }
}

const isUsable = (outcome) =>
  outcome.status === 200 &&
  outcome.data?.cost?.ready === true &&
  outcome.data?.cost?.blockers?.length === 0 &&
  typeof outcome.data?.price?.total_price === 'string'

/**
 * Escolhe a configuração de cada linha por **tentativa contra o motor**: a
 * primeira que devolve custo pronto e preço publicado com a procedência de
 * medida desejada. O ambiente muda, a expectativa não fica presa a um id.
 */
async function findLine(candidates, quantity, measures, wantedSource) {
  const tried = []

  for (const configuration of candidates) {
    if (tried.length >= PROBE_LIMIT) break

    const outcome = await probe(configuration, quantity, measures)
    const measured = outcome.data?.cost?.measures ?? null

    tried.push({
      configuration_id: configuration.id,
      catalog_item_id: configuration.catalog_item.id,
      status: outcome.status,
      source: measured?.source ?? null,
      ready: outcome.data?.cost?.ready ?? null,
      blockers: outcome.data?.cost?.blockers ?? null,
      total_price: outcome.data?.price?.total_price ?? null,
    })

    if (!isUsable(outcome)) continue
    if (measured?.source !== wantedSource) continue

    return { configuration, quantity, measures, expected: outcome.data, tried }
  }

  return { configuration: null, quantity, measures, expected: null, tried }
}

const measuredCandidates = configurations.filter(
  (configuration) =>
    configuration.catalog_item !== null && configuration.width_m !== null && configuration.height_m !== null,
)
const unmeasuredCandidates = configurations.filter(
  (configuration) =>
    configuration.catalog_item !== null && (configuration.width_m === null || configuration.height_m === null),
)

const line1 = await findLine(measuredCandidates, '1', null, MEASURE_SOURCE_CONFIGURATION)
const line2 = await findLine(measuredCandidates, '2', { width: '1.5', height: '0.5' }, MEASURE_SOURCE_LINE)
const line3 = await findLine(unmeasuredCandidates, '1', null, MEASURE_SOURCE_NONE)
const lines = [line1, line2, line3]

const expectedSubtotal = lines.every((line) => line.expected !== null)
  ? lines.reduce((sum, line) => sum + Number(line.expected.price.total_price), 0).toFixed(2)
  : null

record('V1-expectativa', lines.every((line) => line.expected !== null) && expectedPolicyVersionId !== null,
  {
    policy: publishedPolicy === null
      ? null
      : { id: publishedPolicy.id, name: publishedPolicy.name, version_id: expectedPolicyVersionId, version: expectedPolicyVersionNumber },
    customer: customer === null ? null : { id: customer.id, name: customer.name },
    configurations_available: configurations.length,
    candidates: { measured: measuredCandidates.length, unmeasured: unmeasuredCandidates.length },
    drafts_before: draftsBeforeTotal,
    lines: lines.map((line) => ({
      configuration_id: line.configuration?.id ?? null,
      catalog_item_id: line.configuration?.catalog_item?.id ?? null,
      quantity: line.quantity,
      measures: line.measures,
      expected: line.expected === null
        ? null
        : {
            cost_total: line.expected.cost.total,
            cost_unit: line.expected.cost.unit_cost,
            price_total: line.expected.price.total_price,
            price_unit: line.expected.price.unit_price,
            measure_source: line.expected.cost.measures.source,
            measures: line.expected.cost.measures,
          },
      tried: line.tried,
    })),
    expected_subtotal: expectedSubtotal,
  })

if (lines.some((line) => line.expected === null) || customer === null || expectedPolicyVersionId === null) {
  const report = writeReport()
  console.log(JSON.stringify({ totals: report.totals, checks: report.checks }, null, 2))
  chrome.kill()
  process.exit(1)
}

/* ── Tela: abrir o rascunho pelo caminho do operador ───────────────────────── */
currentStep = 'abrir-rascunho'
await send('Page.navigate', { url: `${BASE_URL}/orcamentos` }, sessionId)
await waitUntil('document.readyState === "complete"', { timeout: 60000 })
await waitUntil('!!document.querySelector("#quote-open-submit")', { timeout: 60000 })

// Estado inicial: nenhum orçamento em foco, lista carregada.
const panelBeforeOpen = await exists('#quote-panel')
const customerPicked = await pickOption('quote-customer', customer.id)
const openEnabled = await waitUntil('!document.querySelector("#quote-open-submit").disabled', { timeout: 15000 })

await capture('01-orcamentos-abrir-rascunho.png')

const busyBeforeOpen = await textOf('#quote-open-submit')
mark('open-click')
await click('#quote-open-submit')

const panelOpened = await waitUntil('!!document.querySelector("#quote-panel")', { timeout: 40000 })
const openedAt = mark('draft-opened')

const panelTitle = panelOpened === null ? null : await textOf('#quote-panel-title')
const quoteId = panelTitle === null ? null : Number((panelTitle.match(/#(\d+)/) ?? [])[1] ?? 0) || null

const statusAfterOpen = await textOf('#quote-status')
const emptyItems = await exists('#quote-items-empty')
const blockedBanner = await exists('#quote-item-blocked')
const provenanceAbsent = !(await exists('#quote-measure-provenance'))

record('V2-rascunho-aberto',
  panelBeforeOpen === false && customerPicked === true && openEnabled !== null &&
    panelOpened !== null && quoteId !== null && statusAfterOpen === STATUS_DRAFT_LABEL &&
    emptyItems === true && blockedBanner === false && provenanceAbsent === true,
  {
    panel_before_open: panelBeforeOpen,
    customer_option_clicked: customerPicked,
    open_button_label: busyBeforeOpen,
    quote_id: quoteId,
    panel_title: panelTitle,
    status_badge: statusAfterOpen,
    items_empty_state: emptyItems,
    blocked_banner_at_open: blockedBanner,
    provenance_absent_without_items: provenanceAbsent,
  })

/*
 * Política pré-selecionada (`defaultQuotePolicyId`): a primeira política com
 * versão publicada. O operador não deve escolher de novo a cada linha; o texto
 * esperado é derivado da API, não escrito à mão.
 */
const expectedPolicyText = `${publishedPolicy.name} · v${expectedPolicyVersionNumber}`
const policyText = await textOf('#quote-item-policy')
const policyNormalized = (policyText ?? '').replace(/\s+/g, ' ')

record('V3-politica-preselecionada',
  policyNormalized.includes(publishedPolicy.name) &&
    policyNormalized.includes(`v${expectedPolicyVersionNumber}`),
  {
    expected_policy: { id: publishedPolicy.id, name: publishedPolicy.name, version_id: expectedPolicyVersionId, version: expectedPolicyVersionNumber },
    expected_text_shape: expectedPolicyText,
    policy_control_text: policyText,
    policy_version_fallback_visible: await exists('#quote-item-policy-fallback'),
  })

/* ── Linhas: simular no servidor, conferir a tela, incluir ──────────────────── */
const itemCount = () => evaluate(`document.querySelectorAll('[data-measure-source]').length`)

async function addLine(index, line) {
  currentStep = `linha-${index}`

  const expectedCost = money(line.expected.cost.total)
  const expectedPrice = money(line.expected.price.total_price)
  const expectedUnitCost = unitPrice(line.expected.cost.unit_cost)
  const expectedQuantity = quantityLabel(line.expected.quantity)
  const expectedSource = line.expected.cost.measures.source

  await waitUntil('!document.querySelector("#quote-item-configuration").disabled', { timeout: 20000 })
  const pickedConfiguration = await pickOption('quote-item-configuration', line.configuration.id)
  const referenceText = await textOf('#quote-item-measure-reference')

  const currentMeasure = await evaluate(`({
    width: document.querySelector('#quote-item-width').value,
    height: document.querySelector('#quote-item-height').value,
  })`)

  // A linha 2 declara a medida; as outras duas ficam sem declaração — é a
  // procedência que o teste precisa distinguir.
  if (line.measures === null && (currentMeasure.width !== '' || currentMeasure.height !== '')) {
    await click('#quote-item-measure-clear')
  }

  if (line.measures !== null) {
    await setInputValue('#quote-item-width', line.measures.width)
    await setInputValue('#quote-item-height', line.measures.height)
  }

  await setInputValue('#quote-item-quantity', line.quantity)

  // Números da simulação **do servidor** na tela, antes de qualquer escrita.
  const previewShown = await waitUntil(`(() => {
    const cost = document.querySelector('#quote-preview-cost-total');
    const price = document.querySelector('#quote-preview-price-total');
    if (cost === null || price === null) return false;
    return cost.textContent.trim() === ${JSON.stringify(expectedCost)}
      && price.textContent.trim() === ${JSON.stringify(expectedPrice)};
  })()`, { timeout: 30000, interval: 200 })

  const previewFacts = {
    quantity: await textOf('#quote-preview-quantity'),
    cost_total: await textOf('#quote-preview-cost-total'),
    cost_unit: await textOf('#quote-preview-cost-unit'),
    price_total: await textOf('#quote-preview-price-total'),
    price_unit: await textOf('#quote-preview-price-unit'),
    markup: await textOf('#quote-preview-markup'),
    policy: await textOf('#quote-preview-policy'),
    stale: await exists('#quote-preview-stale'),
    blocked: await exists('#quote-preview-blocked'),
    error: await exists('#quote-preview-error'),
  }
  mark(`line${index}-preview-shown`)
  await capture(`0${index + 1}-linha-${index}-simulacao.png`)

  const before = await itemCount()
  const submitted = await click('#quote-item-submit')
  const persisted = await waitUntil(
    `document.querySelectorAll('[data-measure-source]').length === ${before + 1}`,
    { timeout: 40000, interval: 200 },
  )
  mark(`line${index}-persisted`)

  const after = await itemCount()
  const quantityCleared = await waitUntil('document.querySelector("#quote-item-quantity").value === ""', { timeout: 10000 })
  const submitEnabledAgain = await waitUntil('!document.querySelector("#quote-item-submit").disabled', { timeout: 20000 })
  const noteAfter = await textOf('#quote-item-note')
  const itemError = await textOf('#quote-item-error')
  const blockedAfter = await exists('#quote-item-blocked')

  const passed =
    pickedConfiguration === true &&
    previewShown !== null &&
    previewFacts.quantity === expectedQuantity &&
    previewFacts.cost_total === expectedCost &&
    previewFacts.cost_unit === expectedUnitCost &&
    previewFacts.price_total === expectedPrice &&
    previewFacts.markup !== null &&
    (previewFacts.policy ?? '').includes(`v${expectedPolicyVersionNumber}`) &&
    previewFacts.stale === false &&
    previewFacts.blocked === false &&
    previewFacts.error === false &&
    submitted === true &&
    persisted !== null &&
    after === before + 1 &&
    quantityCleared !== null &&
    submitEnabledAgain !== null &&
    itemError === null &&
    blockedAfter === false

  record(`V${index + 3}-linha-${index}-${expectedSource}`, passed, {
    configuration_id: line.configuration.id,
    catalog_item_id: line.configuration.catalog_item.id,
    catalog_item: `${line.configuration.catalog_item.code} · ${line.configuration.catalog_item.name}`,
    quantity: line.quantity,
    measures: line.measures,
    expected: {
      measure_source: expectedSource,
      cost_total: line.expected.cost.total,
      cost_unit: line.expected.cost.unit_cost,
      price_total: line.expected.price.total_price,
      quantity: line.expected.quantity,
      screen: {
        quantity: expectedQuantity,
        cost_total: expectedCost,
        cost_unit: expectedUnitCost,
        price_total: expectedPrice,
      },
    },
    measure_reference: referenceText,
    preview: previewFacts,
    persisted_in_grid: after,
    grid_rows_before: before,
    quantity_cleared: quantityCleared !== null,
    submit_enabled_after: submitEnabledAgain !== null,
    item_note: noteAfter,
    item_error: itemError,
    blocked_after: blockedAfter,
  })

  return passed
}

const lineResults = []

for (const [index, line] of lines.entries()) {
  lineResults.push(await addLine(index + 1, line))
  await sleep(400)
}

/* ── Leitura persistida: recarrega do servidor e confere linha a linha ─────── */
currentStep = 'leitura-persistida'
await click('#quote-page-reload')
await waitUntil('!document.querySelector("#quote-page-reload").disabled', { timeout: 30000 })
await waitUntil('document.querySelectorAll("[data-measure-source]").length === 3', { timeout: 30000 })
await sleep(600)

const gridRows = await evaluate(`Array.from(document.querySelectorAll('[data-measure-source]')).map((cell) => ({
  source: cell.dataset.measureSource,
  text: cell.textContent.replace(/\\s+/g, ' ').trim(),
}))`)

const expectedRows = lines.map((line) => ({
  source: line.expected.cost.measures.source,
  measure: measureLabel(line.expected.cost.measures.width_m, line.expected.cost.measures.height_m),
  area: areaLabel(line.expected.cost.measures.area_m2),
  sourceLabel: sourceLabel(line.expected.cost.measures.source),
}))

const rowMatches = expectedRows.map((expected) => {
  const hits = gridRows.filter(
    (row) =>
      row.source === expected.source &&
      row.text.includes(expected.measure) &&
      row.text.includes(expected.area) &&
      row.text.includes(expected.sourceLabel),
  )

  return { expected, hits: hits.length, row: hits[0] ?? null }
})

/* ── Frase de procedência: contagem vem da expectativa, não da tela ────────── */
const counts = { [MEASURE_SOURCE_LINE]: 0, [MEASURE_SOURCE_CONFIGURATION]: 0, [MEASURE_SOURCE_NONE]: 0 }
lines.forEach((line) => {
  counts[line.expected.cost.measures.source] += 1
})

const parts = []
if (counts[MEASURE_SOURCE_LINE] > 0) parts.push(`${counts[MEASURE_SOURCE_LINE]} com medida da linha`)
if (counts[MEASURE_SOURCE_CONFIGURATION] > 0) parts.push(`${counts[MEASURE_SOURCE_CONFIGURATION]} herdando a medida da configuração`)
if (counts[MEASURE_SOURCE_NONE] > 0) parts.push(`${counts[MEASURE_SOURCE_NONE]} sem medida`)
const mixed = counts[MEASURE_SOURCE_LINE] > 0 && counts[MEASURE_SOURCE_CONFIGURATION] > 0
const expectedProvenance = `${mixed ? 'Este orçamento mistura medida própria e medida herdada. ' : ''}Procedência da medida nas linhas: ${parts.join(' · ')}.`
const provenanceText = (await textOf('#quote-measure-provenance') ?? '').replace(/\s+/g, ' ')

record('V7-grade-procedencia',
  gridRows.length === 3 && rowMatches.every((match) => match.hits === 1) && provenanceText === expectedProvenance,
  {
    grid_rows: gridRows,
    expected_rows: expectedRows,
    matches: rowMatches,
    expected_provenance: expectedProvenance,
    screen_provenance: provenanceText,
    provenance_ok: provenanceText === expectedProvenance,
  })

await capture('05-grade-tres-linhas.png')

/* ── Números persistidos: subtotal, total e o `GET /quotes/{id}` ───────────── */
const subtotalText = await textOf('#quote-subtotal')
const totalText = await textOf('#quote-total')
const digits = (text) => (text ?? '').replace(/[^\d,.-]/g, '')
const expectedSubtotalLabel = brDecimal(expectedSubtotal, 2, 2)

const quoteResponse = await api(`/api/v1/commercial/quotes/${quoteId}`)
const persistedQuote = quoteResponse.body?.data ?? null
const persistedItems = persistedQuote?.items ?? []

const itemComparisons = lines.map((line, index) => {
  const item = persistedItems.find(
    (candidate) =>
      candidate.quote_item_configuration_id === line.configuration.id &&
      Number(candidate.quantity) === Number(line.expected.quantity),
  ) ?? null

  return {
    line: index + 1,
    configuration_id: line.configuration.id,
    quantity: line.quantity,
    found: item !== null,
    item_id: item?.id ?? null,
    expected: {
      width_m: line.expected.cost.measures.width_m,
      height_m: line.expected.cost.measures.height_m,
      area_m2: line.expected.cost.measures.area_m2,
      measure_source: line.expected.cost.measures.source,
      quantity: line.expected.quantity,
      unit_price: line.expected.price.unit_price,
      total_price: line.expected.price.total_price,
      cost_snapshot_id: null,
    },
    persisted: item === null
      ? null
      : {
          width_m: item.width_m,
          height_m: item.height_m,
          area_m2: item.area_m2,
          measure_source: item.measure_source,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
          cost_snapshot_id: item.quote_item_cost_snapshot_id ?? null,
        },
  }
})

const sameNumber = (left, right) => {
  if (left === null || left === undefined || right === null || right === undefined) return false

  return Math.abs(Number(left) - Number(right)) < 0.00005
}

const expectsMeasures = (expected) => expected.width_m !== null && expected.height_m !== null

const itemComparisonsOk = itemComparisons.every((comparison) => {
  const { expected, persisted } = comparison

  if (comparison.found !== true || persisted === null) return false
  if (String(persisted.measure_source) !== String(expected.measure_source)) return false
  if (!sameNumber(persisted.quantity, expected.quantity)) return false
  if (!sameNumber(persisted.total_price, expected.total_price)) return false
  if (!sameNumber(persisted.unit_price, expected.unit_price)) return false
  if (persisted.cost_snapshot_id === null) return false

  if (expectsMeasures(expected)) {
    if (!sameNumber(persisted.width_m, expected.width_m)) return false
    if (!sameNumber(persisted.height_m, expected.height_m)) return false
    if (!sameNumber(persisted.area_m2, expected.area_m2)) return false
  }

  return true
})

const itemCountPersisted = persistedItems.length === 3
const subtotalOnScreen = digits(subtotalText) === expectedSubtotalLabel
const totalOnScreen = digits(totalText) === expectedSubtotalLabel
const quoteSubtotalPersisted = sameNumber(persistedQuote?.subtotal, expectedSubtotal)
const quoteTotalPersisted = sameNumber(persistedQuote?.total, expectedSubtotal)
const quoteStatusPersisted = persistedQuote?.status === STATUS_DRAFT_VALUE

record('V8-persistencia',
  itemCountPersisted && itemComparisonsOk && subtotalOnScreen && totalOnScreen &&
    quoteSubtotalPersisted && quoteTotalPersisted && quoteStatusPersisted,
  {
    quote_id: quoteId,
    quote_status: persistedQuote?.status ?? null,
    items_expected: 3,
    items_persisted: persistedItems.length,
    item_comparisons: itemComparisons,
    item_comparisons_ok: itemComparisonsOk,
    screen: { subtotal: subtotalText, total: totalText },
    expected: { subtotal: expectedSubtotal, label: expectedSubtotalLabel },
    screen_subtotal_ok: subtotalOnScreen,
    screen_total_ok: totalOnScreen,
    api_subtotal: persistedQuote?.subtotal ?? null,
    api_total: persistedQuote?.total ?? null,
    api_subtotal_ok: quoteSubtotalPersisted,
    api_total_ok: quoteTotalPersisted,
    snapshot_ids: persistedItems.map((item) => ({
      item_id: item.id,
      cost_snapshot_id: item.quote_item_cost_snapshot_id ?? null,
      price_snapshot_id: item.quote_item_price_snapshot_id ?? null,
    })),
  })

/* A captura 05 mostra a grade com as três linhas; a 06 leva o bloco de totais
 * ao centro da tela para que o valor cobrado apareça — são duas provas
 * diferentes e por isso não devem sair idênticas. */
await evaluate(`(() => {
  const target = document.querySelector('#quote-total');
  if (target) target.scrollIntoView({ block: 'center' });
  return target !== null;
})()`)
await sleep(400)
await capture('06-totais-e-linhas.png')

/* ── Descarte: o roteiro não deixa rascunho para trás ──────────────────────── */
currentStep = 'descartar'
const beforeDiscardStatus = await textOf('#quote-status')
const discardProposed = await click('#quote-discard')
const discardHintShown = await waitUntil('!!document.querySelector("#quote-discard-hint")', { timeout: 10000 })
const discardHintText = await textOf('#quote-discard-hint')
const discardConfirmShown = await waitUntil('!!document.querySelector("#quote-discard-confirm")', { timeout: 10000 })
const discardConfirmClick = await click('#quote-discard-confirm')

const discardedOnScreen = await waitUntil(
  `((document.querySelector('#quote-status') ?? {}).textContent ?? '').trim() === ${JSON.stringify(STATUS_DISCARDED_LABEL)}`,
  { timeout: 30000 },
)

const quoteAfterDiscard = (await api(`/api/v1/commercial/quotes/${quoteId}`)).body?.data ?? null
const draftsAfter = await api('/api/v1/commercial/quotes?status=draft&per_page=1')
const draftsAfterTotal = draftsAfter.body?.meta?.total ?? null
const itemFormGone = !(await exists('#quote-item-submit'))

record('V9-descarte',
  beforeDiscardStatus === STATUS_DRAFT_LABEL &&
    discardProposed === true &&
    discardHintShown !== null &&
    discardConfirmShown !== null &&
    discardConfirmClick === true &&
    discardedOnScreen !== null &&
    quoteAfterDiscard?.status === STATUS_DISCARDED_VALUE &&
    itemFormGone === true &&
    draftsBeforeTotal !== null &&
    draftsAfterTotal !== null &&
    draftsAfterTotal === draftsBeforeTotal,
  {
    status_before: beforeDiscardStatus,
    status_after_badge: await textOf('#quote-status'),
    status_after_api: quoteAfterDiscard?.status ?? null,
    items_after_discard: Array.isArray(quoteAfterDiscard?.items) ? quoteAfterDiscard.items.length : null,
    discard_hint: discardHintText,
    item_form_removed: itemFormGone,
    drafts_before: draftsBeforeTotal,
    drafts_after: draftsAfterTotal,
    draft_balance_ok: draftsBeforeTotal === draftsAfterTotal,
  })

await capture('07-rascunho-descartado.png')

/* ── Escritas observadas: só as do caminho do operador ─────────────────────── */
currentStep = 'auditoria-escritas'
const apiRequests = requests.filter((entry) => entry.url.includes('/api/v1/'))
const writes = apiRequests.filter((entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method))
const pathOf = (url) => url.replace(BASE_URL, '').split('?')[0]

const allowedWrite = (entry) => {
  const path = pathOf(entry.url)

  if (/\/api\/v1\/auth\/login$/.test(path)) return true
  if (/\/api\/v1\/commercial\/quotes$/.test(path)) return true
  if (/\/api\/v1\/commercial\/quotes\/preview$/.test(path)) return true
  if (/\/api\/v1\/commercial\/quotes\/\d+\/items$/.test(path)) return true
  if (/\/api\/v1\/commercial\/quotes\/\d+\/discard$/.test(path)) return true

  return false
}

const unexpectedWrites = writes.filter((entry) => !allowedWrite(entry))
const serverErrors = apiRequests.filter((entry) => (entry.status ?? 0) >= 500)
const failedRequests = apiRequests.filter((entry) => entry.failure !== undefined)
const fetchDomainUsed = Object.keys(cdpCalls).filter((method) => method.startsWith('Fetch.'))

record('V10-sem-injecao-sem-escrita-extra',
  fetchDomainUsed.length === 0 && unexpectedWrites.length === 0 && serverErrors.length === 0 &&
    failedRequests.length === 0,
  {
    cdp_methods: cdpCalls,
    fetch_domain_methods: fetchDomainUsed,
    injection_used: fetchDomainUsed.length > 0,
    write_count: writes.length,
    writes: writes.map((entry) => ({
      method: entry.method,
      path: pathOf(entry.url),
      status: entry.status ?? null,
      step: entry.step,
    })),
    unexpected_writes: unexpectedWrites.map((entry) => ({
      method: entry.method,
      path: pathOf(entry.url),
      status: entry.status ?? null,
      step: entry.step,
    })),
    server_errors: serverErrors.length,
    failed_requests: failedRequests.length,
    item_posts: writes.filter((entry) => /\/items$/.test(pathOf(entry.url))).length,
    discard_patches: writes.filter((entry) => /\/discard$/.test(pathOf(entry.url))).length,
  })

/* ── Medida de UX: cliques e tempo do caminho do operador ──────────────────── */
currentStep = 'medida-ux'
const clicks = await evaluate('window.__gprosClicks ?? []')
const pageErrors = await evaluate('window.__gprosErrors ?? []')

const openClickAt = timeline.find((entry) => entry.key === 'open-click')?.at ?? null
const thirdPersistedAt = timeline.find((entry) => entry.key === 'line3-persisted')?.at ?? null
const thirdPreviewAt = timeline.find((entry) => entry.key === 'line3-preview-shown')?.at ?? null

const between = (from, to) => clicks.filter((entry) => entry.at >= from && entry.at <= to)
const windowClicks = openClickAt === null || thirdPersistedAt === null
  ? []
  : between(openClickAt, thirdPersistedAt)

const perLine = lines.map((line, index) => {
  const shownKey = `line${index + 1}-preview-shown`
  const persistedKey = `line${index + 1}-persisted`
  const shownAt = timeline.find((entry) => entry.key === shownKey)?.at ?? null
  const persistedAt = timeline.find((entry) => entry.key === persistedKey)?.at ?? null

  return {
    line: index + 1,
    measure_source: line.expected.cost.measures.source,
    preview_to_persist_ms: shownAt === null || persistedAt === null ? null : persistedAt - shownAt,
  }
})

const elapsedMs = openClickAt === null || thirdPersistedAt === null ? null : thirdPersistedAt - openClickAt

record('V11-medida-ux',
  elapsedMs !== null && windowClicks.length > 0 && pageErrors.length === 0 &&
    perLine.every((entry) => entry.preview_to_persist_ms !== null),
  {
    clicks_from_open_to_third_item: windowClicks.length,
    click_sequence: windowClicks.map((entry) => entry.id || entry.text),
    elapsed_ms_open_to_third_item: elapsedMs,
    elapsed_seconds: elapsedMs === null ? null : Number((elapsedMs / 1000).toFixed(1)),
    per_line_preview_to_persist_ms: perLine,
    first_preview_ms: openClickAt === null || timeline.find((entry) => entry.key === 'line1-preview-shown') === undefined
      ? null
      : (timeline.find((entry) => entry.key === 'line1-preview-shown').at - openClickAt),
    third_preview_at: thirdPreviewAt,
    unhandled_rejections: pageErrors,
    timeline: timeline.map((entry) => ({ key: entry.key, at: entry.at })),
  })

/* ── Fecho: relatório, resumo e código de saída ────────────────────────────── */
currentStep = 'fecho'
const report = writeReport()
const failed = report.checks.filter((check) => !check.passed)

console.log(JSON.stringify({
  driver: report.driver,
  baseUrl: report.baseUrl,
  quote_id: quoteId,
  operator: report.operator,
  totals: report.totals,
  failed: failed.map((check) => check.id),
  ux: {
    clicks: report.checks.find((check) => check.id === 'V11-medida-ux')?.clicks_from_open_to_third_item ?? null,
    elapsed_seconds: report.checks.find((check) => check.id === 'V11-medida-ux')?.elapsed_seconds ?? null,
  },
  values: {
    subtotal: report.checks.find((check) => check.id === 'V8-persistencia')?.expected?.subtotal ?? null,
    screen_subtotal: report.checks.find((check) => check.id === 'V8-persistencia')?.screen?.subtotal ?? null,
    lines: report.checks
      .filter((check) => /^V[4-6]-linha/.test(check.id))
      .map((check) => ({
        id: check.id,
        source: check.expected?.measure_source ?? null,
        cost_total: check.expected?.cost_total ?? null,
        price_total: check.expected?.price_total ?? null,
        screen_price_total: check.preview?.price_total ?? null,
      })),
  },
  console_errors: report.consoleErrors.length,
}, null, 2))

socket.close()
chrome.kill()

process.exit(failed.length === 0 ? 0 : 1)
