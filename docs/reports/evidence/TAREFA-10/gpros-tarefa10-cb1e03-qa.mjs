#!/usr/bin/env node
/**
 * TAREFA 10 / Pacote 1B — `CB1-E03`: listagem consolidada
 * `/configuracoes-comerciais`, em navegador real e **sem injeção de resposta**.
 *
 * O que se prova: a tela existe como porta de entrada da configuração de item,
 * é alcançável pelo atalho do catálogo, mostra exatamente o conjunto que
 * `GET /api/v1/commercial/configurations?exclude_archived=1&per_page=100`
 * devolve (mesma contagem, mesmas linhas, mesmos rótulos) e não escreve nada.
 *
 * A expectativa é **externa à tela**: o envelope é buscado pelo `fetch` do
 * próprio navegador, com o token que a tela guardou, e os textos esperados são
 * remontados aqui a partir do payload — se a página trocar formatação, o
 * roteiro falha. Pelo mesmo motivo o vocabulário abaixo é uma cópia local de
 * `frontend/lib/itemConfiguration.ts` (constante citada em cada caso): mudança
 * de cópia aparece como falha, que é o comportamento desejado numa evidência.
 *
 * Sem `Fetch.enable`: nenhuma resposta é reescrita. Toda escrita de negócio é
 * contada — a única requisição não segura admitida é `POST /auth/login`.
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
const PORT = Number(process.env.GPROS_CDP_PORT ?? 9391)
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-tarefa10-'))

/* ── Vocabulário do produto (cópia local de propósito) ───────────────────────
 * Fonte: `frontend/lib/itemConfiguration.ts` — bloco
 * "Listagem consolidada da empresa — `/configuracoes-comerciais`".
 */
const PATH = '/configuracoes-comerciais'
const API_LIST = '/api/v1/commercial/configurations?exclude_archived=1&per_page=100'
const TITLE = 'Configurações de item'
const CARD_TITLE = 'Configurações salvas da empresa'
const ENTRY_LABEL = 'Configurações salvas'
const OPEN_ACTION = 'Abrir'
const SEARCH_PLACEHOLDER = 'Buscar por item, código ou configuração…'
const EMPTY_SEARCH = 'Nenhuma configuração corresponde aos filtros.'
const COLUMN_LABELS = [
  'Item',
  'Configuração',
  'Situação',
  'Medidas',
  'Área',
  'Ficha fixada',
  'Criada em',
  'Ações',
]
const STATUS_DRAFT = 'Rascunho'
const STATUS_READY = 'Pronta'
const FILTER_ALL_LABEL = 'Todas as situações'
const MEASURES_ABSENT = 'Medidas não informadas'
const EMPTY_VALUE = '—'
const SEARCH_NO_MATCH = 'zzz-nao-existe-no-catalogo'

/* ── Formatação espelhada (`formatDecimalPtBr`, `formatConfiguration*`) ────── */
const decimalPtBr = (value, scale = 4) => {
  if (value === null || value === undefined || value === '') return null
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)

  return numeric.toFixed(scale).replace('.', ',')
}
const identifier = (id) => (Number.isInteger(id) && id > 0 ? `#${id}` : EMPTY_VALUE)
const statusLabel = (status) => {
  if (status === 'draft') return STATUS_DRAFT
  if (status === 'ready') return STATUS_READY

  return 'Arquivada'
}
const measuresText = (row) => {
  const width = decimalPtBr(row.width_m)
  const height = decimalPtBr(row.height_m)

  if (width === null && height === null) return MEASURES_ABSENT

  return `${width ?? EMPTY_VALUE} × ${height ?? EMPTY_VALUE} m`
}
const areaText = (area) => {
  const formatted = decimalPtBr(area)

  return formatted === null ? EMPTY_VALUE : `${formatted} m²`
}
const sheetText = (sheet) => {
  if (sheet === null || sheet === undefined) return EMPTY_VALUE

  return sheet.code ? `${sheet.code} · ${sheet.version_label}` : sheet.version_label
}
const countLabel = (total) => (total === 1 ? '1 configuração' : `${total} configurações`)
const truncatedLabel = (shown, total) => `Exibindo ${shown} de ${total} configurações.`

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
/* Métodos CDP realmente usados — prova de que não houve injeção de resposta. */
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

await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__gprosErrors = [];
    window.addEventListener('unhandledrejection', (event) => {
      window.__gprosErrors.push(String(event.reason && event.reason.message || event.reason));
    });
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
  driver: 'gpros-tarefa10-cb1e03-qa.mjs',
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
    cdpCalls,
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

  writeFileSync(join(OUT_DIR, 'tarefa10-cb1e03-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

  return report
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

const setSelectValue = (selector, value) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('change', { bubbles: true }));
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
 * Leitura do grid: cabeçalhos, linhas, botões de abertura, selo de contagem e
 * controles da barra. `DataGrid` usa CSS Modules (classe com hash), então a
 * seleção é estrutural (`table > thead th`, `table > tbody tr`) e nunca por
 * nome de classe.
 */
const readGrid = () => evaluate(`(() => {
  const wrap = document.querySelector('#all-configurations-search');
  const badgeEl = document.querySelector('#all-configurations-count');
  const truncatedEl = document.querySelector('#all-configurations-truncated');
  const out = {
    wrap: wrap !== null,
    badge: badgeEl ? badgeEl.textContent.trim() : null,
    truncated: truncatedEl ? truncatedEl.textContent.trim() : null,
    headers: [],
    rows: [],
    opens: [],
    meta: null,
    searchPlaceholder: null,
    filterOptions: [],
  };

  if (wrap === null) return out;

  const table = wrap.querySelector('table');
  if (table === null) return out;

  out.headers = Array.from(table.querySelectorAll('thead th')).map((th) =>
    th.textContent.replace(/[\\u25B2\\u25BC\\u2195]/g, '').trim(),
  );
  out.rows = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim()),
  );
  out.opens = Array.from(wrap.querySelectorAll('button[id^="configuration-open-"]')).map((b) =>
    b.id.replace('configuration-open-', ''),
  );

  const search = wrap.querySelector('input[type="search"]');
  out.searchPlaceholder = search ? search.getAttribute('placeholder') : null;

  const selects = Array.from(wrap.querySelectorAll('select'));
  if (selects.length > 0) {
    out.filterOptions = Array.from(selects[0].options).map((option) => ({
      value: option.value,
      label: option.textContent.trim(),
    }));
  }

  const metaEl = Array.from(wrap.querySelectorAll('span')).find((span) =>
    span.textContent.includes('registro(s)'),
  );
  out.meta = metaEl ? metaEl.textContent.trim() : null;

  return out;
})()`)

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

/* ── Login real ────────────────────────────────────────────────────────────── */
currentStep = 'login'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

/*
 * O HTML de `/login` chega pelo SSR **antes** da hidratação; preencher nesse
 * intervalo devolve os inputs ao estado vazio e o `POST /auth/login` sai `422`.
 * O preenchimento é conferido por leitura do DOM e repetido até permanecer.
 */
async function fillLoginForm() {
  await setInputValue('#email', email)
  await setInputValue('#password', password)
  await sleep(700)

  return evaluate(`(() => {
    const emailEl = document.querySelector('#email');
    const passwordEl = document.querySelector('#password');
    return {
      email: emailEl ? emailEl.value : null,
      passwordLength: passwordEl ? passwordEl.value.length : null,
    };
  })()`)
}

const submitLogin = () => evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

let loginAttempts = 0
let loginFields = null

for (let attempt = 1; attempt <= 6; attempt += 1) {
  loginAttempts = attempt
  loginFields = await fillLoginForm()
  if (loginFields?.email === email && loginFields?.passwordLength === password.length) break
}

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
  redirected_after_login: redirectedAfterLogin === true,
  logged_in: loggedIn,
})


/* ── V1 — a tela é alcançável pelo atalho do catálogo ─────────────────────── */
currentStep = 'entrada-catalogo'
await send('Page.navigate', { url: `${BASE_URL}/catalogo` }, sessionId)

const entryVisible = await waitUntil('!!document.querySelector("#catalog-configurations-link")', {
  timeout: 60000,
})
const entryText = entryVisible ? await textOf('#catalog-configurations-link') : null
await capture('01-catalogo-entrada.png')

const entryClicked = entryVisible ? await click('#catalog-configurations-link') : false
const arrived = await waitUntil(`location.pathname === ${JSON.stringify(PATH)}`, { timeout: 30000 })
const pathAfterEntry = await evaluate('location.pathname')

record('V1-entrada-pelo-catalogo',
  entryVisible !== null && entryText === ENTRY_LABEL && entryClicked === true && arrived === true,
  {
    entry_selector: '#catalog-configurations-link',
    entry_label: entryText,
    expected_label: ENTRY_LABEL,
    clicked: entryClicked,
    pathname_after_click: pathAfterEntry,
    expected_pathname: PATH,
  })

/* ── V2 — cabeçalho, card e portão liberado ───────────────────────────────── */
currentStep = 'listagem'
const listSettled = await waitUntil(
  `!!document.querySelector('#all-configurations-search table') ||
   !!document.querySelector('#all-configurations-empty') ||
   !!document.querySelector('#all-configurations-restricted') ||
   !!document.querySelector('#all-configurations-error') ||
   !!document.querySelector('#all-configurations-gate-error')`,
  { timeout: 60000 },
)

const screen = await evaluate(`(() => ({
  h1: document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : null,
  cardTitle: document.querySelector('#all-configurations-list-title')
    ? document.querySelector('#all-configurations-list-title').textContent.trim()
    : null,
  restricted: document.querySelector('#all-configurations-restricted') !== null,
  gateError: document.querySelector('#all-configurations-gate-error') !== null,
  listError: document.querySelector('#all-configurations-error') !== null,
}))()`)

await capture('02-listagem-configuracoes.png')

record('V2-cabecalho-e-portao',
  listSettled !== null && screen.h1 === TITLE && screen.cardTitle === CARD_TITLE &&
    screen.restricted === false && screen.gateError === false && screen.listError === false,
  {
    settled: listSettled !== null,
    h1: screen.h1,
    expected_h1: TITLE,
    card_title: screen.cardTitle,
    expected_card_title: CARD_TITLE,
    restricted_visible: screen.restricted,
    gate_error_visible: screen.gateError,
    list_error_visible: screen.listError,
  })

/* ── V3 — o grid mostra exatamente o envelope do servidor ─────────────────── */
currentStep = 'expectativa-api'
const envelope = await api(API_LIST)
const envelopeBody = envelope.body ?? {}
const apiRows = Array.isArray(envelopeBody.data) ? envelopeBody.data : []
const apiTotal = typeof envelopeBody.meta?.total === 'number' ? envelopeBody.meta.total : null

result.steps.envelope = {
  status: envelope.status,
  url: API_LIST,
  rows: apiRows.length,
  meta_total: apiTotal,
  meta: envelopeBody.meta ?? null,
}

if (envelope.status !== 200 || apiTotal === null) {
  record('V3-grid-contra-api', false, {
    reason: 'envelope inutilizável',
    status: envelope.status,
    meta: envelopeBody.meta ?? null,
  })

  const report = writeReport()
  console.log(JSON.stringify({ totals: report.totals, failed: report.checks.filter((c) => !c.passed) }, null, 2))
  socket.close()
  chrome.kill()
  process.exit(1)
}

const grid = await readGrid()

/* Posições das colunas como a página as renderiza (`ALL_CONFIGURATION_COLUMNS`).
 * Nomeadas de propósito: índice solto já errou uma vez. */
const COL = { item: 0, identifier: 1, status: 2, measures: 3, area: 4, sheet: 5, createdAt: 6 }

const expectedRows = apiRows.map((row) => ({
  id: row.id,
  identifier: identifier(row.id),
  status: statusLabel(row.status),
  measures: measuresText(row),
  area: areaText(row.area_m2),
  sheet: sheetText(row.technical_sheet),
  code: typeof row.catalog_item?.code === 'string' ? row.catalog_item.code.trim() : '',
  name: typeof row.catalog_item?.name === 'string' ? row.catalog_item.name.trim() : '',
}))



/* Cada linha é localizada pelo identificador (`#id`), não pela posição: o grid
 * ordena por coluna e ordem não é contrato. */
const rowsByIdentifier = new Map(grid.rows.map((cells) => [cells[COL.identifier], cells]))

const rowMismatches = expectedRows
  .map((expected) => {
    const cells = rowsByIdentifier.get(expected.identifier)

    if (cells === undefined) {
      return { id: expected.id, problems: ['linha ausente'], identifier: expected.identifier }
    }

    const problems = []

    if (cells[COL.status] !== expected.status) {
      problems.push(`situação "${cells[COL.status]}" != "${expected.status}"`)
    }
    if (cells[COL.measures] !== expected.measures) {
      problems.push(`medidas "${cells[COL.measures]}" != "${expected.measures}"`)
    }
    if (cells[COL.area] !== expected.area) {
      problems.push(`área "${cells[COL.area]}" != "${expected.area}"`)
    }
    if (cells[COL.sheet] !== expected.sheet) {
      problems.push(`ficha "${cells[COL.sheet]}" != "${expected.sheet}"`)
    }
    if (expected.code !== '' && !cells[COL.item].includes(expected.code)) {
      problems.push(`item sem o código "${expected.code}": "${cells[COL.item]}"`)
    }
    if (expected.name !== '' && !cells[COL.item].includes(expected.name)) {
      problems.push(`item sem o nome "${expected.name}": "${cells[COL.item]}"`)
    }

    return problems.length === 0 ? null : { id: expected.id, problems }
  })
  .filter((entry) => entry !== null)

const idsFromApi = apiRows.map((row) => String(row.id)).sort()
const idsFromGrid = [...grid.opens].sort()

record('V3-grid-contra-api',
  grid.headers.length === COLUMN_LABELS.length &&
    COLUMN_LABELS.every((label, index) => grid.headers[index] === label) &&
    grid.rows.length === apiRows.length &&
    rowMismatches.length === 0 &&
    JSON.stringify(idsFromGrid) === JSON.stringify(idsFromApi) &&
    grid.badge === countLabel(apiTotal) &&
    grid.searchPlaceholder === SEARCH_PLACEHOLDER,
  {
    headers: grid.headers,
    expected_headers: COLUMN_LABELS,
    rows_on_screen: grid.rows.length,
    rows_from_api: apiRows.length,
    ids_on_screen: idsFromGrid,
    ids_from_api: idsFromApi,
    badge: grid.badge,
    expected_badge: countLabel(apiTotal),
    search_placeholder: grid.searchPlaceholder,
    expected_search_placeholder: SEARCH_PLACEHOLDER,
    row_mismatches: rowMismatches,
  })


/* ── V4 — o filtro de situação filtra e volta atrás ───────────────────────── */
currentStep = 'filtro-situacao'
const FILTER_SELECT = '#all-configurations-search select'
const filterBefore = await evaluate(`(() => {
  const select = document.querySelector(${JSON.stringify(FILTER_SELECT)});
  if (select === null) return null;

  return {
    value: select.value,
    options: Array.from(select.options).map((option) => ({
      value: option.value,
      label: option.textContent.trim(),
    })),
  };
})()`)

const statusOf = (cells) => cells[COL.status]

const expectedDraft = expectedRows.filter((row) => row.status === statusLabel('draft')).length
const expectedReady = expectedRows.filter((row) => row.status === statusLabel('ready')).length

/**
 * Troca o filtro e espera a tabela convergir.
 *
 * O `<select>` é controlado pelo React: `setSelectValue` só dispara o `change`,
 * o estado novo chega no render seguinte. Sem esperar, a leitura devolveria a
 * tabela anterior — e o teste passaria (ou falharia) por corrida, não por
 * comportamento. Casamento zero renderiza **uma** linha com a mensagem de
 * vazio, por isso o piso de 1.
 */
async function applyFilter(value, expectedMatches) {
  const expectedRowEls = expectedMatches === 0 ? 1 : expectedMatches

  await setSelectValue(FILTER_SELECT, value)
  await waitUntil(
    `(() => {
       const wrap = document.querySelector('#all-configurations-search');
       const table = wrap === null ? null : wrap.querySelector('table');
       if (table === null) return false;

       return table.querySelectorAll('tbody tr').length === ${expectedRowEls};
     })()`,
    { timeout: 15000 },
  )

  return readGrid()
}

const gridAfterDraft = await applyFilter('draft', expectedDraft)
await capture('03-filtro-rascunho.png')

const gridAfterReady = await applyFilter('ready', expectedReady)
await capture('04-filtro-pronta.png')

/* Casamento zero renderiza a mensagem de vazio; nomear isso na evidência evita
 * ler "1 linha" como "1 configuração pronta". */
const readyViewWhenEmpty = gridAfterReady.rows.length === 1 ? gridAfterReady.rows[0] : null

const gridBackToAll = await applyFilter('all', apiRows.length)

const onlyOfStatus = (view, status) => view.rows.filter((cells) => statusOf(cells) === status)

const filterOpensOnAll =
  filterBefore !== null &&
  filterBefore.value === 'all' &&
  filterBefore.options[0]?.value === 'all' &&
  filterBefore.options[0]?.label === FILTER_ALL_LABEL
const draftRowsMatch = gridAfterDraft.rows.length === (expectedDraft === 0 ? 1 : expectedDraft)
const readyRowsMatch = gridAfterReady.rows.length === (expectedReady === 0 ? 1 : expectedReady)
const draftHidesReady = onlyOfStatus(gridAfterDraft, statusLabel('ready')).length === 0
const readyHidesDraft = onlyOfStatus(gridAfterReady, statusLabel('draft')).length === 0
const clearRestoresAll = gridBackToAll.rows.length === apiRows.length

const readyShowsMessage =
  expectedReady !== 0 ||
  (readyViewWhenEmpty !== null && readyViewWhenEmpty.includes(EMPTY_SEARCH))

record('V4-filtro-situacao',
  filterOpensOnAll && draftRowsMatch && readyRowsMatch && readyShowsMessage && draftHidesReady &&
    readyHidesDraft && clearRestoresAll && gridBackToAll.badge === countLabel(apiTotal),
  {
    initial_value: filterBefore ? filterBefore.value : null,
    options: filterBefore ? filterBefore.options : null,
    expected_first_option: { value: 'all', label: FILTER_ALL_LABEL },
    draft_rows: { screen: gridAfterDraft.rows.length, api: expectedDraft },
    ready_rows: { screen: gridAfterReady.rows.length, api: expectedReady },
    all_rows: { screen: gridBackToAll.rows.length, api: apiRows.length },
    ready_rows_while_draft: onlyOfStatus(gridAfterDraft, statusLabel('ready')).length,
    draft_rows_while_ready: onlyOfStatus(gridAfterReady, statusLabel('draft')).length,
    ready_filter_shows_empty_message:
      expectedReady === 0
        ? readyViewWhenEmpty !== null && readyViewWhenEmpty.includes(EMPTY_SEARCH)
        : null,
    badge_after_clear: gridBackToAll.badge,
    expected_badge_after_clear: countLabel(apiTotal),
  })

/* ── V5 — busca sem resultado mantém o vocabulário da tela ────────────────── */
currentStep = 'busca-sem-resultado'
await setInputValue('#all-configurations-search input[type="search"]', SEARCH_NO_MATCH)
const noMatchSeen = await waitUntil(
  `(() => {
     const wrap = document.querySelector('#all-configurations-search');
     const table = wrap === null ? null : wrap.querySelector('table');
     if (table === null) return false;

     // Uma única linha **sem** ação de abertura: é a linha de mensagem, não um
     // item que por acaso casou com o termo.
     return table.querySelectorAll('tbody tr').length === 1 &&
       table.querySelectorAll('button[id^="configuration-open-"]').length === 0;
   })()`,
  { timeout: 15000 },
)

const noMatchView = await evaluate(`(() => {
  const wrap = document.querySelector('#all-configurations-search');
  const table = wrap ? wrap.querySelector('table') : null;
  const rows = table ? Array.from(table.querySelectorAll('tbody tr')) : [];

  return {
    rows: rows.length,
    cells: rows.length === 1 ? Array.from(rows[0].querySelectorAll('td')).map((td) => td.textContent.trim()) : [],
    opens: wrap ? wrap.querySelectorAll('button[id^="configuration-open-"]').length : 0,
  };
})()`)
await capture('05-busca-sem-resultado.png')

const clearedSearch = await setInputValue('#all-configurations-search input[type="search"]', '')
const gridAfterClear = await readGrid()

record('V5-busca-sem-resultado',
  noMatchSeen !== null &&
    noMatchView.rows === 1 &&
    noMatchView.cells.includes(EMPTY_SEARCH) &&
    noMatchView.opens === 0 &&
    clearedSearch === true &&
    gridAfterClear.rows.length === apiRows.length,
  {
    search_term: SEARCH_NO_MATCH,
    rows_with_message: noMatchView.rows,
    message_cells: noMatchView.cells,
    expected_message: EMPTY_SEARCH,
    open_buttons_while_empty: noMatchView.opens,
    rows_after_clearing_search: gridAfterClear.rows.length,
    api_rows: apiRows.length,
  })


/* ── V6 — a nota de truncamento diz a verdade do envelope ─────────────────── */
currentStep = 'truncamento'
const truncatedOnScreen = await textOf('#all-configurations-truncated')
const shouldTruncate = apiTotal > apiRows.length
const expectedTruncated = truncatedLabel(apiRows.length, apiTotal)

record('V6-nota-de-truncamento',
  shouldTruncate
    ? truncatedOnScreen === expectedTruncated
    : truncatedOnScreen === null,
  {
    // A expectativa vem do envelope (`meta.total` × `data.length`), não de um
    // número escrito à mão: se o conjunto crescer e passar de `per_page`, a
    // mesma asserção passa a exigir a nota.
    total_from_api: apiTotal,
    rows_from_api: apiRows.length,
    truncation_expected: shouldTruncate,
    note_on_screen: truncatedOnScreen,
    expected_note: shouldTruncate ? expectedTruncated : null,
    badge_on_screen: grid.badge,
  })

/* ── V7 — a tela é somente leitura: nenhuma escrita fora do login ─────────── */
currentStep = 'higiene'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const writes = requests.filter(
  (entry) => !SAFE_METHODS.has(entry.method) && !/\/auth\/(login|logout)$/.test(entry.url),
)
const businessWrites = writes.filter((entry) => !/\/auth\/login$/.test(entry.url))
const failedRequests = requests.filter(
  (entry) => entry.status !== null && entry.status >= 400 && !/\/auth\/login$/.test(entry.url),
)

record('V7-sem-escrita',
  businessWrites.length === 0 && failedRequests.length === 0,
  {
    total_requests: requests.length,
    writes_attempted: writes.map((entry) => ({ method: entry.method, url: entry.url.replace(BASE_URL, '') })),
    unexpected_api_errors: failedRequests.map((entry) => ({
      method: entry.method,
      url: entry.url.replace(BASE_URL, ''),
      status: entry.status,
    })),
    console_errors: consoleErrors,
    // Prova de que a expectativa não foi injetada: nenhuma resposta foi
    // substituída (`Fetch.enable` nunca é chamado) e o contador abaixo é só o
    // de comandos CDP efetivamente enviados.
    response_injection_used: Object.keys(cdpCalls).some((name) => name.startsWith('Fetch.')),
    cdp_commands_sent: Object.values(cdpCalls).reduce((sum, count) => sum + count, 0),
  })

/* ── Encerramento ─────────────────────────────────────────────────────────── */
const report = writeReport()
const failed = report.checks.filter((check) => !check.passed)

console.log(
  JSON.stringify(
    {
      totals: report.totals,
      failed: failed.map((check) => check.id),
      output: join(OUT_DIR, 'tarefa10-cb1e03-qa.json'),
    },
    null,
    2,
  ),
)

socket.close()
chrome.kill()

process.exit(failed.length === 0 ? 0 : 1)

