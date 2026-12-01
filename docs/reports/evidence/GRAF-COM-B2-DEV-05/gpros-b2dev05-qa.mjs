/**
 * SPEC GRAF-COM-B2-DEV-05 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa o ciclo **real** de precificação no DEV (`CB1-E13`…`CB1-E16`):
 *
 *   criar política (E15) → versão 1 → listagem (E13) → detalhe (E14)
 *   → nova versão (E16) → versão 2 → histórico preservado → banco.
 *
 * Regras desta rodada, e como cada uma é respeitada:
 *  - **nenhuma resposta injetada**: este driver **não** chama `Fetch.enable` nem
 *    `Fetch.fulfillRequest`. Toda requisição vai ao servidor; o que o script faz
 *    é apenas **observar** `Network.*` (método, URL, status, corpo do `POST`);
 *  - **nenhuma escrita direta no banco**: `sql()` recusa qualquer sentença que
 *    não comece por `SELECT`, guardada antes de executar;
 *  - **duas escritas de negócio**: exatamente um `POST /commercial/pricing-policies`
 *    (E15) e um `POST /commercial/pricing-policies/{id}/versions` (E16). O
 *    `POST /auth/login` é autenticação, não escrita de negócio, e é o único
 *    outro método não seguro da rodada (`R1`).
 *
 * Uso: node docs/reports/evidence/GRAF-COM-B2-DEV-05/gpros-b2dev05-qa.mjs
 */

import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9395
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b2dev05-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const LIST_PATH = '/configuracoes-comerciais/precificacao'
const CREATE_PATH = `${LIST_PATH}/nova`

const DB_CONTAINER = 'gpros_grafica_dev_mysql'
const DB_NAME = 'gpros_grafica_dev'
const DB_USER = 'gpros_grafica_dev'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/** Nome inequívoco do registro de homologação que **permanece** no DEV. */
const now = new Date()
const stamp = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
const POLICY_NAME = `HOMOLOG B2-DEV-05 - ${stamp}`
const MARKUP_V1_INPUT = '25,0000'
const MARKUP_V2_INPUT = '30,0000'
const MARKUP_V1_DECIMAL = '25.0000'
const MARKUP_V2_DECIMAL = '30.0000'

/**
 * Cópias aprovadas — repetidas aqui de propósito (nenhum import de `lib/`), para
 * que a verificação da tela não seja tautológica.
 */
const SUBMIT_CREATE_LABEL = 'Criar política'
const SUBMIT_VERSION_LABEL = 'Publicar nova versão'
const CONFIRM_PUBLISH_LABEL = 'Publicar'
const CONFIRM_PUBLISH_TITLE = 'Publicar nova versão?'
const COLUMNS = { policy: 'Política', latestVersion: 'Última versão', defaultMarkup: 'Markup padrão' }

// ---------------------------------------------------------------------------
// Chrome + CDP
// ---------------------------------------------------------------------------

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

  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify(payload))
  })
}

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attached.sessionId

const consoleErrors = []
const consoleWarnings = []
const pageErrors = []
const responses = []
const requestIndex = new Map()
let currentStep = null

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'warning') {
    consoleWarnings.push({
      step: currentStep,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Runtime.exceptionThrown') {
    pageErrors.push({
      step: currentStep,
      text: message.params.exceptionDetails?.text ?? 'exceção sem texto',
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const entry = {
      step: currentStep,
      requestId,
      method: String(request.method || 'GET').toUpperCase(),
      url: request.url,
      postData: request.postData ?? null,
      status: null,
    }
    responses.push(entry)
    requestIndex.set(requestId, entry)
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (entry) entry.status = message.params.response.status
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

// ---------------------------------------------------------------------------
// Helpers de página
// ---------------------------------------------------------------------------

const checks = []
const record = (id, ok, detail) => {
  checks.push({ id, ok: Boolean(ok), detail })
  if (!ok) process.stderr.write(`FALHOU ${id}: ${JSON.stringify(detail)}\n`)
  return Boolean(ok)
}

async function evaluate(expression, attempt = 1) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    const text = result.exceptionDetails.text
    if (attempt < 5 && (!text || text === 'Uncaught')) {
      await sleep(300 * attempt)
      return evaluate(expression, attempt + 1)
    }

    throw new Error(`Falha ao avaliar no navegador: ${text}`)
  }

  return result.result.value
}

async function waitUntil(predicateExpression, { timeout = 30000, interval = 150 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

const screenshots = []
async function capture(name, selector = null) {
  if (selector) {
    const scrolled = await evaluate(`(() => {
      const targetEl = document.querySelector(${JSON.stringify(selector)});
      if (!targetEl) return false;
      targetEl.scrollIntoView({ block: 'center', behavior: 'instant' });
      window.scrollBy(0, -80);
      return true;
    })()`)
    if (!scrolled) throw new Error(`captura ${name}: alvo ${selector} ausente`)
    await sleep(350)
  }

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
}

/** Escreve valor em `input` de forma que o React registre a mudança. */
const fillInput = (selector, value) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`)

const clickSelector = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  el.click();
  return true;
})()`)

const clickByText = (text, scope = 'button') => evaluate(`(() => {
  const targetEl = [...document.querySelectorAll(${JSON.stringify(scope)})]
    .find((el) => (el.textContent || '').trim() === ${JSON.stringify(text)});
  if (!targetEl) return false;
  targetEl.click();
  return true;
})()`)

const readText = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el ? (el.textContent || '').trim() : null;
})()`)

const bodyText = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : null;
})()`)

async function openAuthenticated(path, readyExpression, step) {
  currentStep = step
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  await sleep(600)
  const ready = await waitUntil(readyExpression, { timeout: 45000 })

  if (!ready) {
    const pathname = await evaluate('location.pathname')
    if (pathname.startsWith('/login')) {
      await loginWithProof({ reload: true })
      await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
      await sleep(600)
      return waitUntil(readyExpression, { timeout: 45000 })
    }
  }

  return ready
}

// ---------------------------------------------------------------------------
// Helpers de API observada e de banco (somente leitura)
// ---------------------------------------------------------------------------

function statusOf(suffix, method, from = 0) {
  const found = responses
    .slice(from)
    .find((entry) => entry.url.split('?')[0].endsWith(suffix) && entry.method === method)
  return found ? found.status : null
}

function entryOf(suffix, method, from = 0) {
  return responses
    .slice(from)
    .find((entry) => entry.url.split('?')[0].endsWith(suffix) && entry.method === method) ?? null
}

async function responseBodyOf(entry) {
  if (!entry || !entry.status) return null

  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      const body = await send('Network.getResponseBody', { requestId: entry.requestId }, sessionId)
      const text = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body
      return JSON.parse(text)
    } catch {
      await sleep(150)
    }
  }

  return null
}

/**
 * Leitura do banco real do DEV. A guarda recusa qualquer sentença que não seja
 * `SELECT`: nenhuma escrita direta nesta rodada, por construção.
 */
function sql(query) {
  const trimmed = query.trim()

  if (!/^select\b/i.test(trimmed)) {
    throw new Error('sql(): apenas SELECT é permitido nesta rodada')
  }

  const output = execFileSync('docker', [
    'exec', '-i', DB_CONTAINER,
    'sh', '-c',
    `MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -h 127.0.0.1 -u ${DB_USER} -N -B ${DB_NAME}`,
  ], { input: `${trimmed}\n`, encoding: 'utf8' })

  return output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t'))
}

const countOf = (query) => Number(sql(query)[0][0])

const countSnapshot = () => ({
  policies: countOf('select count(*) from pricing_policies'),
  versions: countOf('select count(*) from pricing_policy_versions'),
  itemMarkups: countOf('select count(*) from pricing_policy_item_markups'),
})

// ---------------------------------------------------------------------------
// Sessão — login real, com prova por `/auth/me` (padrão da B2-DEV-03)
// ---------------------------------------------------------------------------

const LOGIN_FIELDS = `(() => {
  const emailEl = document.querySelector('#email');
  const passwordEl = document.querySelector('#password');
  return {
    email: emailEl ? emailEl.value : null,
    passwordLength: passwordEl ? passwordEl.value.length : null,
  };
})()`

const submitLogin = () =>
  evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

async function fillLoginForm() {
  await evaluate(`(() => {
    const setValue = (selector, value) => {
      const el = document.querySelector(selector);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue('#email', ${JSON.stringify(email)});
    setValue('#password', ${JSON.stringify(password)});
    return true;
  })()`)

  await sleep(900)

  return evaluate(LOGIN_FIELDS)
}

let loginSubmissions = 0

/**
 * `POST /auth/login` **substitui** o token do usuário: duas submissões em
 * sequência deixam a sessão dividida. Daí: `localStorage` limpo antes de
 * submeter, **uma** submissão por tentativa e token provado por `/auth/me`.
 */
async function probeSession() {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    if (!token) return { status: 0, ok: false };
    const response = await fetch('/api/v1/auth/me', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    const body = response.status === 200 ? await response.json() : null;
    return { status: response.status, ok: response.status === 200, body };
  })()`)
}

async function loginWithProof({ reload = false } = {}) {
  if (reload) {
    await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
    await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })
  }

  await evaluate('(() => { localStorage.clear(); return true; })()')

  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const fields = await fillLoginForm()
    if (fields.email === email && fields.passwordLength === password.length) break
  }

  await submitLogin()
  loginSubmissions += 1

  const gotToken = await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })
  if (!gotToken) return { gotToken: false, probe: { status: 0, ok: false } }

  await sleep(600)
  return { gotToken: true, probe: await probeSession() }
}

/** Chama a API real pelo próprio navegador (mesma sessão, sem injeção). */
const apiGet = (path) => evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1${path}', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
  let body = null;
  try { body = await response.json(); } catch { body = null; }
  return { status: response.status, body };
})()`)

// ---------------------------------------------------------------------------
// S0 — sessão, permissões e ambiente
// ---------------------------------------------------------------------------

currentStep = 'S0'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

let loginRun = await loginWithProof()
if (!loginRun.probe.ok) loginRun = await loginWithProof({ reload: true })

const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')

record('S0-01', loginRun.probe.ok && loggedIn.hasToken, {
  sonda: loginRun.probe.status,
  submissoes: loginSubmissions,
  pathname: loggedIn.pathname,
})

const meBody = (await apiGet('/auth/me')).body
const me = meBody?.data ?? meBody
const permissionsProbe = await apiGet('/commercial/pricing-policies/permissions')
const abilities = permissionsProbe.body?.data ?? null

record(
  'S0-02',
  permissionsProbe.status === 200 && abilities?.view === true && abilities?.create === true && abilities?.update === true,
  { status: permissionsProbe.status, abilities },
)

const companyId = me?.company?.id ?? me?.companies?.[0]?.id ?? null
const userId = me?.user?.id ?? me?.id ?? null

// ---------------------------------------------------------------------------
// S1 — estado inicial real (API + banco) e listagem vazia
// ---------------------------------------------------------------------------

currentStep = 'S1'
const before = countSnapshot()
const listBefore = await apiGet('/commercial/pricing-policies')
const listBeforeRows = listBefore.body?.data ?? []

record(
  'S1-01',
  listBefore.status === 200
    && Array.isArray(listBeforeRows)
    && listBeforeRows.length === before.policies,
  {
    status: listBefore.status,
    linhasNaApi: Array.isArray(listBeforeRows) ? listBeforeRows.length : null,
    politicasNoBanco: before.policies,
    nota: 'linha de base medida no início desta execução, não presumida zero',
  },
)

const v2Before = sql('select count(*) from pricing_policy_versions where version = 2')

record('S1-02', Number(v2Before[0][0]) === 0 && before.itemMarkups === 0, {
  baseline: before,
  versoesV2Antes: v2Before[0][0],
})

const listReady = await openAuthenticated(
  LIST_PATH,
  '!!document.querySelector("#pricing-list-empty") || !!document.querySelector("#pricing-list-search")',
  'S1',
)

record('S1-03', listReady, { ready: listReady })

const listSurface = await evaluate(`(() => {
  const empty = document.querySelector('#pricing-list-empty');
  return {
    estadoVazio: empty ? (empty.textContent || '').replace(/\\s+/g, ' ').trim() : null,
    gradeComBusca: !!document.querySelector('#pricing-list-search'),
  };
})()`)

record('S1-04', listSurface.estadoVazio !== null || listSurface.gradeComBusca, listSurface)

await capture('01-lista-antes-da-execucao.png', '#pricing-list')

/** Espera a requisição `suffix`+`method` observada receber status. */
async function waitForEntry(suffix, method, from, timeout = 60000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const found = entryOf(suffix, method, from)
    if (found && found.status !== null) return found
    await sleep(150)
  }
  return null
}

const rowsInTable = () => evaluate(`(() => {
  return [...document.querySelectorAll('tbody tr')].map((row) => ({
    cells: [...row.querySelectorAll('td')].map((cell) => (cell.textContent || '').replace(/\\s+/g, ' ').trim()),
  }));
})()`)

// ---------------------------------------------------------------------------
// S2 — `CB1-E15`: criar a política pela tela (um `POST` real)
// ---------------------------------------------------------------------------

currentStep = 'S2'
let mark = responses.length

const createReady = await openAuthenticated(
  CREATE_PATH,
  '!!document.querySelector("#pricing-create-form")',
  'S2',
)
record('S2-01', createReady, { ready: createReady })

const catalogReady = await waitUntil(
  '!!document.querySelector("#pricing-create-add-item") || !!document.querySelector("#pricing-create-items-empty")',
  { timeout: 40000 },
)
record('S2-02', catalogReady, {
  catalogReady,
  catalogRequests: responses
    .slice(mark)
    .filter((entry) => entry.url.includes('/commercial/') && entry.method === 'GET')
    .map((entry) => ({ url: entry.url.replace(BASE_URL, ''), status: entry.status })),
})

await fillInput('#pricing_policy_name', POLICY_NAME)
await fillInput('#pricing_policy_default_markup', MARKUP_V1_INPUT)
await sleep(300)

const filled = await evaluate(`({
  name: document.querySelector('#pricing_policy_name').value,
  markup: document.querySelector('#pricing_policy_default_markup').value,
  markupError: (document.querySelector('#pricing_policy_default_markup_error') || {}).textContent ?? null,
  nameError: (document.querySelector('#pricing_policy_name_error') || {}).textContent ?? null,
})`)

record(
  'S2-03',
  filled.name === POLICY_NAME && filled.markup === MARKUP_V1_INPUT && !filled.markupError && !filled.nameError,
  filled,
)

await capture('02-e15-preenchido.png', '#pricing-create-form')

mark = responses.length
const submitCreate = await clickSelector('#pricing-create-submit')
record('S2-04', submitCreate, { submitCreate })

const postPolicy = await waitForEntry('/commercial/pricing-policies', 'POST', mark)
const postPolicyBody = await responseBodyOf(postPolicy)

record('S2-05', postPolicy?.status === 201, {
  status: postPolicy?.status ?? null,
  postData: postPolicy?.postData ?? null,
  url: postPolicy ? postPolicy.url.replace(BASE_URL, '') : null,
})

const writtenPolicy = postPolicyBody?.data?.policy ?? null
const writtenVersion = postPolicyBody?.data?.version ?? null
const policyId = writtenPolicy?.id ?? null

record(
  'S2-06',
  Boolean(policyId) && writtenPolicy?.name === POLICY_NAME && Number(writtenVersion?.version) === 1,
  { policyId, name: writtenPolicy?.name ?? null, version: writtenVersion?.version ?? null },
)

record(
  'S2-07',
  String(writtenVersion?.default_markup_percent ?? '') === MARKUP_V1_DECIMAL && Boolean(writtenVersion?.policy_hash),
  {
    markup: writtenVersion?.default_markup_percent ?? null,
    hash: writtenVersion?.policy_hash ?? null,
    versaoId: writtenVersion?.id ?? null,
  },
)

const hashV1 = writtenVersion?.policy_hash ?? null

const landedOnV1 = await waitUntil(
  `(() => location.pathname === ${JSON.stringify(`${LIST_PATH}/${policyId}`)} && new URLSearchParams(location.search).get('version') === '1')()`,
  { timeout: 45000 },
)
record('S2-08', landedOnV1, {
  pathname: await evaluate('location.pathname'),
  search: await evaluate('location.search'),
})

/*
 * O detalhe só pinta depois da leitura da política (`PageSkeleton` antes
 * disso). Esperar o cartão de histórico é o sinal de que a tela convergiu:
 * ler o aviso antes daria `null` e uma falha que não existe.
 */
const detailRenderedAfterCreate = await waitUntil(
  '!!document.querySelector("#pricing-detail-versions")',
  { timeout: 45000 },
)
record('S2-09', detailRenderedAfterCreate, { detailRenderedAfterCreate })

const flashAfterCreate = await readText('#pricing-detail-flash')
record('S2-10', Boolean(flashAfterCreate && flashAfterCreate.length > 0), { flashAfterCreate })

await capture('03-detalhe-apos-201-v1.png', '#pricing-detail-versions')

// ---------------------------------------------------------------------------
// S3 — `CB1-E13`: a política aparece na listagem real
// ---------------------------------------------------------------------------

currentStep = 'S3'
mark = responses.length

const listAfterReady = await openAuthenticated(
  LIST_PATH,
  '!!document.querySelector("#pricing-list-search")',
  'S3',
)
record('S3-01', listAfterReady, { ready: listAfterReady })

const listStatus = await waitUntil(
  `!!document.querySelector('tbody tr')`,
  { timeout: 30000 },
)
record('S3-02', listStatus, {
  requests: responses
    .slice(mark)
    .filter((entry) => entry.url.includes('/commercial/pricing-policies'))
    .map((entry) => ({ method: entry.method, url: entry.url.replace(BASE_URL, ''), status: entry.status })),
})

const listHeaders = await evaluate(`(() => {
  const headers = [...document.querySelectorAll('thead th')].map((cell) => (cell.textContent || '').replace(/\\s+/g, ' ').trim());
  return headers;
})()`)

await fillInput('#pricing-list-search input[type="search"]', POLICY_NAME)
await sleep(900)

const rows = await rowsInTable()
const row = rows[0] ?? { cells: [] }
const rowText = row.cells.join(' | ')

record('S3-03', rows.length === 1 && rowText.includes(POLICY_NAME), { rows: rows.map((item) => item.cells) })

record('S3-04', rowText.includes('v1') && rowText.includes('25,0000'), { row: row.cells, listHeaders })

await capture('04-lista-com-a-politica.png', '#pricing-list')

// ---------------------------------------------------------------------------
// S4 — `CB1-E14`: detalhe da política com a versão 1
// ---------------------------------------------------------------------------

currentStep = 'S4'
mark = responses.length

const detailReady = await openAuthenticated(
  `${LIST_PATH}/${policyId}?version=1`,
  '!!document.querySelector("#pricing-detail-versions")',
  'S4',
)
record('S4-01', detailReady, { ready: detailReady })

const detailApi = await apiGet(`/commercial/pricing-policies/${policyId}?version=1`)
const detailData = detailApi.body?.data ?? {}
const detailVersion = detailData.version ?? null

record(
  'S4-02',
  detailApi.status === 200 && detailData.policy?.name === POLICY_NAME,
  { status: detailApi.status, policy: detailData.policy?.name ?? null, keys: Object.keys(detailData) },
)

record(
  'S4-03',
  String(detailVersion?.default_markup_percent ?? '') === MARKUP_V1_DECIMAL
    && detailVersion?.policy_hash === hashV1
    && Number(detailVersion?.version) === 1,
  {
    version: detailVersion?.version ?? null,
    markup: detailVersion?.default_markup_percent ?? null,
    hash: detailVersion?.policy_hash ?? null,
    hashDaCriacao: hashV1,
  },
)

const detailTitle = await readText('#pricing-detail-title')
const detailMarkup = await readText('#pricing-detail-default-markup')
const detailHashShort = await readText('#pricing-detail-hash')
const versionListV1 = await evaluate(`(() => {
  return [...document.querySelectorAll('[id^="pricing-version-"]')]
    .filter((el) => el.tagName === 'BUTTON')
    .map((el) => ({ id: el.id, text: (el.textContent || '').replace(/\\s+/g, ' ').trim() }));
})()`)

record(
  'S4-04',
  detailTitle === POLICY_NAME && Boolean(detailMarkup && detailMarkup.includes('25,0000')),
  { detailTitle, detailMarkup, detailHashShort },
)

record('S4-05', versionListV1.length === 1 && versionListV1[0].text.includes('v1'), { versionListV1 })

const createdByProbe = sql(`select company_id, created_by, name from pricing_policies where id = ${Number(policyId)}`)
const versionsProbe = sql(`select id, version, default_markup_percent, policy_hash from pricing_policy_versions where pricing_policy_id = ${Number(policyId)} order by version`)

record('S4-06', versionsProbe.length === 1 && versionsProbe[0][2] === MARKUP_V1_DECIMAL, { createdByProbe, versionsProbe })

await capture('05-detalhe-versao-1.png', '#pricing-detail-versions')

// ---------------------------------------------------------------------------
// S5 — `CB1-E16`: publicar a versão 2 (um `POST` real, número do servidor)
// ---------------------------------------------------------------------------

currentStep = 'S5'
mark = responses.length

const versionFormReady = await openAuthenticated(
  `${LIST_PATH}/${policyId}/nova-versao`,
  '!!document.querySelector("#pricing-version-form")',
  'S5',
)
record('S5-01', versionFormReady, { ready: versionFormReady })

const startCopyInitiallyChecked = await evaluate(`(() => {
  const el = document.querySelector('#pricing-version-start-copy');
  return !!el && el.checked;
})()`)

// Se a tela não vier no modo “copiar a versão anterior”, o clique é o do
// próprio usuário escolhendo a origem — não um atalho do roteiro.
if (!startCopyInitiallyChecked) {
  await clickSelector('#pricing-version-start-copy')
}

const copyPrefilled = await waitUntil(`(() => {
  const el = document.querySelector('#pricing_version_default_markup');
  return !!el && el.value === ${JSON.stringify(MARKUP_V1_INPUT)};
})()`, { timeout: 30000 })

const startCopyChecked = await evaluate(`(() => {
  const el = document.querySelector('#pricing-version-start-copy');
  return !!el && el.checked;
})()`)

record('S5-02', copyPrefilled && startCopyChecked, {
  copyPrefilled,
  startCopyChecked,
  startCopyInitiallyChecked,
})

await fillInput('#pricing_version_default_markup', MARKUP_V2_INPUT)
await sleep(350)

const versionFilled = await evaluate(`({
  markup: document.querySelector('#pricing_version_default_markup').value,
  error: (document.querySelector('#pricing_version_default_markup_error') || {}).textContent ?? null,
})`)

record('S5-03', versionFilled.markup === MARKUP_V2_INPUT && !versionFilled.error, versionFilled)

await capture('06-e16-copia-em-30.png', '#pricing-version-form')

mark = responses.length
const submitVersion = await clickSelector('#pricing-version-submit')
record('S5-04', submitVersion, { submitVersion })

const dialogOpen = await waitUntil(`!!document.querySelector('.modal-backdrop.show')`, { timeout: 20000 })
const dialogText = await bodyText('.modal-backdrop.show')

record('S5-05', dialogOpen && Boolean(dialogText && dialogText.includes(CONFIRM_PUBLISH_TITLE)), {
  dialogOpen,
  dialogText,
})

await capture('07-confirmacao-publicar-dialogo.png', '.modal-backdrop.show')

const confirmed = await clickByText(CONFIRM_PUBLISH_LABEL, '.modal-backdrop.show button')
record('S5-06', confirmed, { confirmed })

const postVersion = await waitForEntry(
  `/commercial/pricing-policies/${policyId}/versions`,
  'POST',
  mark,
)
const postVersionBody = await responseBodyOf(postVersion)

record('S5-07', postVersion?.status === 201, {
  status: postVersion?.status ?? null,
  postData: postVersion?.postData ?? null,
  url: postVersion ? postVersion.url.replace(BASE_URL, '') : null,
})

const versionV2 = postVersionBody?.data?.version ?? null
const hashV2 = versionV2?.policy_hash ?? null

record(
  'S5-08',
  Number(versionV2?.version) === 2
    && String(versionV2?.default_markup_percent ?? '') === MARKUP_V2_DECIMAL
    && Boolean(hashV2)
    && hashV2 !== hashV1,
  {
    version: versionV2?.version ?? null,
    markup: versionV2?.default_markup_percent ?? null,
    hash: hashV2,
    hashV1,
    numeroPedidoNoPayload: postVersion?.postData ?? null,
  },
)

const landedOnV2 = await waitUntil(
  `(() => location.pathname === ${JSON.stringify(`${LIST_PATH}/${policyId}`)} && new URLSearchParams(location.search).get('version') === '2')()`,
  { timeout: 45000 },
)

record('S5-09', landedOnV2, {
  pathname: await evaluate('location.pathname'),
  search: await evaluate('location.search'),
})

const v2Rendered = await waitUntil(
  `(() => {
    const el = document.querySelector('#pricing-detail-default-markup');
    return !!el && (el.textContent || '').includes('30,0000');
  })()`,
  { timeout: 45000 },
)
record('S5-10', v2Rendered, {
  markup: await readText('#pricing-detail-default-markup'),
})

await capture('08-detalhe-apos-201-v2.png', '#pricing-detail-versions')

// ---------------------------------------------------------------------------
// S6 — histórico: a versão 1 continua valendo o que valia
// ---------------------------------------------------------------------------

currentStep = 'S6'

const apiV1 = await apiGet(`/commercial/pricing-policies/${policyId}?version=1`)
const apiV2 = await apiGet(`/commercial/pricing-policies/${policyId}?version=2`)
const v1 = apiV1.body?.data?.version ?? null
const v2 = apiV2.body?.data?.version ?? null

record(
  'S6-01',
  apiV1.status === 200 && String(v1?.default_markup_percent ?? '') === MARKUP_V1_DECIMAL
    && v1?.policy_hash === hashV1
    && Number(v1?.version) === 1,
  {
    status: apiV1.status,
    version: v1?.version ?? null,
    markup: v1?.default_markup_percent ?? null,
    hash: v1?.policy_hash ?? null,
    hashDaCriacao: hashV1,
  },
)

record(
  'S6-02',
  apiV2.status === 200 && String(v2?.default_markup_percent ?? '') === MARKUP_V2_DECIMAL
    && v2?.policy_hash === hashV2
    && Number(v2?.version) === 2,
  {
    status: apiV2.status,
    version: v2?.version ?? null,
    markup: v2?.default_markup_percent ?? null,
    hash: v2?.policy_hash ?? null,
    hashDaCriacao: hashV2,
  },
)

record('S6-03', Boolean(hashV1) && Boolean(hashV2) && hashV1 !== hashV2, { hashV1, hashV2 })

record('S6-04', v1?.created_at === writtenVersion?.created_at, {
  created_atAgora: v1?.created_at ?? null,
  created_atDaCriacao: writtenVersion?.created_at ?? null,
})

const historyList = await evaluate(`(() => {
  return [...document.querySelectorAll('[id^="pricing-version-"]')]
    .filter((el) => el.tagName === 'BUTTON')
    .map((el) => ({ id: el.id, text: (el.textContent || '').replace(/\\s+/g, ' ').trim() }));
})()`)

record(
  'S6-05',
  historyList.length === 2 && historyList.some((item) => item.text.includes('v1')) && historyList.some((item) => item.text.includes('v2')),
  { historyList },
)

await clickSelector('#pricing-version-1')
const v1UiBack = await waitUntil(
  `(() => {
    const el = document.querySelector('#pricing-detail-default-markup');
    return !!el && (el.textContent || '').includes('25,0000');
  })()`,
  { timeout: 30000 },
)
const uiV1Markup = await readText('#pricing-detail-default-markup')
const uiV1Hash = await readText('#pricing-detail-hash')
await capture('09-detalhe-v1-reaberta.png', '#pricing-detail-versions')

await clickSelector('#pricing-version-2')
const v2UiBack = await waitUntil(
  `(() => {
    const el = document.querySelector('#pricing-detail-default-markup');
    return !!el && (el.textContent || '').includes('30,0000');
  })()`,
  { timeout: 30000 },
)
const uiV2Markup = await readText('#pricing-detail-default-markup')
const uiV2Hash = await readText('#pricing-detail-hash')
await capture('10-detalhe-v2-reaberta.png', '#pricing-detail-versions')

record(
  'S6-06',
  v1UiBack && v2UiBack
    && Boolean(uiV1Markup && uiV1Markup.includes('25,0000'))
    && Boolean(uiV2Markup && uiV2Markup.includes('30,0000'))
    && uiV1Hash !== uiV2Hash,
  { v1UiBack, v2UiBack, uiV1Markup, uiV2Markup, uiV1Hash, uiV2Hash },
)

// ---------------------------------------------------------------------------
// S7 — persistência real: banco do DEV (somente SELECT)
// ---------------------------------------------------------------------------

currentStep = 'S7'
const after = countSnapshot()

record(
  'S7-01',
  after.policies === before.policies + 1
    && after.versions === before.versions + 2
    && after.itemMarkups === before.itemMarkups,
  { antes: before, depois: after },
)

const policyRows = sql(`select id, company_id, created_by, name from pricing_policies where id = ${Number(policyId)}`)

record(
  'S7-02',
  policyRows.length === 1
    && Number(policyRows[0][1]) === Number(companyId)
    && Number(policyRows[0][2]) === Number(userId)
    && policyRows[0][3] === POLICY_NAME,
  { policyRows, companyId, userId },
)

const versionRows = sql(`select version, default_markup_percent, policy_hash, pricing_policy_id, company_id, created_by from pricing_policy_versions where pricing_policy_id = ${Number(policyId)} order by version`)

record(
  'S7-03',
  versionRows.length === 2
    && versionRows[0][0] === '1' && versionRows[0][1] === MARKUP_V1_DECIMAL
    && versionRows[1][0] === '2' && versionRows[1][1] === MARKUP_V2_DECIMAL
    && versionRows[0][2] !== versionRows[1][2],
  { versionRows },
)

record(
  'S7-04',
  versionRows.every((row) => Number(row[3]) === Number(policyId) && Number(row[4]) === Number(companyId)),
  { versionRows },
)

const auditRows = sql(`select action, entity, entity_id, origin, user_id, company_id from audit_log where entity = 'pricing_policy' and entity_id = ${Number(policyId)} order by id`)

record(
  'S7-05',
  auditRows.length === 2
    && auditRows[0][0] === 'pricing_policy.created'
    && auditRows[1][0] === 'pricing_policy.version_created'
    && auditRows.every((row) => Number(row[5]) === Number(companyId)),
  { auditRows },
)

const itemMarkupRows = sql(`select count(*) from pricing_policy_item_markups where pricing_policy_version_id in (select id from pricing_policy_versions where pricing_policy_id = ${Number(policyId)})`)
record('S7-06', Number(itemMarkupRows[0][0]) === 0, { itemMarkupRows })

// ---------------------------------------------------------------------------
// R1 — higiene: exatamente duas escritas de negócio, nenhum erro
// ---------------------------------------------------------------------------

currentStep = 'R1'

const unsafe = responses.filter(
  (entry) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method)
    && !entry.url.includes('127.0.0.1')
    && !entry.url.includes('devtools'),
)

const businessWrites = unsafe.filter((entry) => !entry.url.includes('/auth/login'))

record('R1-01', businessWrites.length === 2 && businessWrites.every((entry) => entry.status === 201), {
  writes: businessWrites.map((entry) => ({
    method: entry.method,
    url: entry.url.replace(BASE_URL, ''),
    status: entry.status,
  })),
})

record('R1-02', unsafe.length === 3, {
  unsafe: unsafe.map((entry) => ({
    method: entry.method,
    url: entry.url.replace(BASE_URL, ''),
    status: entry.status,
  })),
})

record('R1-03', consoleErrors.length === 0, { consoleErrors })
record('R1-04', pageErrors.length === 0, { pageErrors })

const unexpectedApiErrors = responses.filter(
  (entry) => entry.url.includes('/api/') && typeof entry.status === 'number' && entry.status >= 400,
)

record('R1-05', unexpectedApiErrors.length === 0, {
  apiErrors: unexpectedApiErrors.map((entry) => ({
    method: entry.method,
    url: entry.url.replace(BASE_URL, ''),
    status: entry.status,
  })),
})

// ---------------------------------------------------------------------------
// Encerramento — evidência em JSON
// ---------------------------------------------------------------------------

const failed = checks.filter((check) => !check.ok)
const evidence = {
  spec: 'GRAF-COM-B2-DEV-05',
  executedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  environment: {
    environment: credentials.environment,
    company: credentials.company,
    group: credentials.group,
  },
  session: { email, companyId, userId, loginSubmissions },
  policy: { id: policyId, name: POLICY_NAME },
  versions: {
    v1: { markup: MARKUP_V1_DECIMAL, hash: hashV1 },
    v2: { markup: MARKUP_V2_DECIMAL, hash: hashV2 },
  },
  checks,
  summary: { total: checks.length, approved: checks.length - failed.length, failed: failed.length },
  screenshots,
  consoleErrors,
  consoleWarnings,
  pageErrors,
  unsafeRequests: unsafe.map((entry) => ({
    method: entry.method,
    url: entry.url.replace(BASE_URL, ''),
    status: entry.status,
  })),
}

writeFileSync(join(OUT_DIR, 'b2dev05-qa.json'), `${JSON.stringify(evidence, null, 2)}\n`)

process.stdout.write(`${JSON.stringify(evidence.summary, null, 2)}\n`)
process.stdout.write(`policyId=${policyId} nome=${POLICY_NAME}\n`)
process.stdout.write(`hashV1=${hashV1}\nhashV2=${hashV2}\n`)

socket.close()
chrome.kill('SIGTERM')
process.exit(failed.length === 0 ? 0 : 1)

