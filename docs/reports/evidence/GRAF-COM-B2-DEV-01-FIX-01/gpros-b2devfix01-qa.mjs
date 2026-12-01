/**
 * SPEC GRAF-COM-B2-DEV-01-FIX-01 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Prova, no navegador real e **sem injetar nenhuma resposta**, que a tela de
 * Precificação deixou de cair no estado restrito depois do provisionamento do
 * escopo `commercial.pricing_policies` no DEV (migrations aplicadas em
 * 2026-11-19, batch 21):
 *  - `CB1-E12` (porta de entrada): sessão real, `GET /permissions` 200 com
 *    `view/create/update` e **nada** de "Acesso restrito";
 *  - `CB1-E13` (listagem): `GET /` 200 com `data: []` — estado vazio honesto,
 *    nenhuma linha inventada;
 *  - atalho do Catálogo levando à tela;
 *  - higiene: nenhum método não seguro fora de `POST /auth/login`, nenhum
 *    `4xx/5xx` em `/api/` e nenhum erro de console.
 *
 * Escopo declarado: **opção A** da autorização do Gerente (aplicar as
 * migrations e validar a listagem vazia) — **nenhum** dado é criado, então
 * colunas preenchidas, ordenação e busca com resultado **não** são medidos
 * aqui; ficam como `B2DEV-P05`.
 *
 * Uso: node .../gpros-b2devfix01-qa.mjs
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const PRICING_PATH = '/configuracoes-comerciais/precificacao'
const CATALOG_PATH = '/catalogo'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9394
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b2devfix01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/**
 * Cópias aprovadas — nenhuma delas importa módulo do produto (`lib/pricingPolicy.ts`),
 * senão a verificação seria tautológica.
 */
const PAGE_TITLE = 'Precificação'
const PAGE_SUBTITLE = 'Defina markup sobre o custo. A política não contém preço.'
const RESTRICTED_TITLE = 'Acesso restrito'
const EMPTY_TITLE = 'Nenhuma política de precificação ainda.'
const LIST_ERROR = 'Não foi possível carregar as políticas.'
const PERMISSION_ERROR = 'Não foi possível verificar suas permissões.'
const EXPECTED_CAPABILITIES = { view: true, create: true, update: true, delete: false }

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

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

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const entry = {
      step: currentStep,
      method: String(request.method || 'GET').toUpperCase(),
      url: request.url,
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

async function evaluate(expression, attempt = 1) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    const text = result.exceptionDetails.text
    /*
     * `Uncaught` sem descrição aparece quando a navegação troca o documento no
     * meio da leitura (`next dev` recompila a rota). Repetir a leitura é mais
     * fiel do que abortar: a tela continua sendo a mesma.
     */
    if (attempt < 4 && (!text || text === 'Uncaught')) {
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

const checks = []
const record = (id, ok, detail) => {
  checks.push({ id, ok: Boolean(ok), detail })
  return Boolean(ok)
}

const screenshots = []
async function capture(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
}

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  user: email,
  mode: 'opcao A — migrations aplicadas, listagem validada vazia (sem criacao de dado)',
  steps: {},
  checks,
  screenshots,
  consoleErrors,
}

let finished = false
const flush = (reason) => {
  if (finished) return
  finished = true
  const failed = checks.filter((check) => !check.ok).map((check) => check.id)
  const payload = {
    ...result,
    aborted: { step: currentStep, reason: String(reason && reason.message ? reason.message : reason) },
    httpErrors: responses
      .filter((entry) => entry.status !== null && entry.status >= 400 && entry.url.includes('/api/'))
      .map((entry) => `${entry.step} ${entry.method} ${entry.status} ${entry.url}`),
    summary: {
      checks: checks.length,
      passed: checks.length - failed.length,
      failed,
      veredito: 'REPROVADO',
      requests: responses.length,
      aborted: true,
    },
  }
  writeFileSync(join(OUT_DIR, 'b2devfix01-qa.json'), JSON.stringify(payload, null, 2))
  const lines = [
    'SPEC GRAF-COM-B2-DEV-01-FIX-01 (E12/E13) — driver CDP (execucao abortada)',
    `etapa: ${currentStep}`,
    `motivo: ${payload.aborted.reason}`,
    '',
    ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id}`),
    '',
    `veredito: REPROVADO — abortado em "${currentStep}" com `
      + `${checks.length - failed.length}/${checks.length} verificacoes aprovadas`,
  ]
  writeFileSync(join(OUT_DIR, 'b2devfix01-qa-run.log'), `${lines.join('\n')}\n`)
  console.error(lines.join('\n'))
}
process.on('uncaughtException', (error) => {
  flush(error)
  process.exit(1)
})
process.on('unhandledRejection', (error) => {
  flush(error)
  process.exit(1)
})

// --- Sessão real -----------------------------------------------------------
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

async function probeSession() {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    if (!token) return { status: 0, ok: false };
    const response = await fetch('/api/v1/auth/me', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    const body = await response.json().catch(() => null);
    return { status: response.status, ok: response.status === 200, email: body?.data?.user?.email ?? null };
  })()`)
}

/*
 * `POST /auth/login` **substitui** o token do usuário (apaga os anteriores):
 * uma única submissão, `localStorage` limpo antes e token provado por
 * `/auth/me` antes de medir.
 */
for (let attempt = 1; attempt <= 6; attempt += 1) {
  const fields = await fillLoginForm()
  if (fields.email === email && fields.passwordLength === password.length) break
}

await evaluate('(() => { localStorage.clear(); return true; })()')
await evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

const gotToken = await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })
await sleep(600)
const sessionProof = gotToken ? await probeSession() : { status: 0, ok: false, email: null }

result.steps.login = sessionProof
record('V1 · login real com o usuário do Gerente', sessionProof.ok && sessionProof.email === email,
  `HTTP ${sessionProof.status} · ${sessionProof.email}`)

// --- Capacidades e listagem (verdade do backend, lida pelo navegador) ------
currentStep = 'api'
const apiProbe = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
  const capabilities = await fetch('/api/v1/commercial/pricing-policies/permissions', { headers });
  const capabilitiesBody = await capabilities.json().catch(() => null);
  const list = await fetch('/api/v1/commercial/pricing-policies', { headers });
  const listBody = await list.json().catch(() => null);
  return {
    capabilitiesStatus: capabilities.status,
    capabilities: capabilitiesBody?.data ?? null,
    listStatus: list.status,
    listIsArray: Array.isArray(listBody?.data),
    listLength: Array.isArray(listBody?.data) ? listBody.data.length : null,
  };
})()`)

result.steps.api = apiProbe

const capabilitiesMatch = JSON.stringify(apiProbe.capabilities) === JSON.stringify(EXPECTED_CAPABILITIES)
record('V2 · GET /permissions = 200 e capacidades do Gerente', apiProbe.capabilitiesStatus === 200 && capabilitiesMatch,
  `HTTP ${apiProbe.capabilitiesStatus} · ${JSON.stringify(apiProbe.capabilities)}`)

record('V3 · GET / = 200 com lista real vazia', apiProbe.listStatus === 200 && apiProbe.listIsArray,
  `HTTP ${apiProbe.listStatus} · data.length = ${apiProbe.listLength}`)



// --- Tela de Precificação (real, sem injeção) ------------------------------
currentStep = 'precificacao'
await send('Page.navigate', { url: `${BASE_URL}${PRICING_PATH}` }, sessionId)
const settled = await waitUntil(
  `(() => {
     const text = document.body.innerText;
     return text.includes(${JSON.stringify(EMPTY_TITLE)})
       || text.includes(${JSON.stringify(RESTRICTED_TITLE)})
       || text.includes(${JSON.stringify(LIST_ERROR)})
       || text.includes(${JSON.stringify(PERMISSION_ERROR)});
   })()`,
  { timeout: 60000 },
)

const pageState = await evaluate(`(() => {
  const text = document.body.innerText;
  return {
    path: location.pathname,
    hasTitle: text.includes(${JSON.stringify(PAGE_TITLE)}),
    hasSubtitle: text.includes(${JSON.stringify(PAGE_SUBTITLE)}),
    hasRestricted: text.includes(${JSON.stringify(RESTRICTED_TITLE)}),
    hasEmptyTitle: text.includes(${JSON.stringify(EMPTY_TITLE)}),
    hasListError: text.includes(${JSON.stringify(LIST_ERROR)}),
    hasPermissionError: text.includes(${JSON.stringify(PERMISSION_ERROR)}),
    rows: document.querySelectorAll('tbody tr').length,
    tables: document.querySelectorAll('table').length,
    hasRefreshButton: Array.from(document.querySelectorAll('button'))
      .some((button) => (button.textContent || '').trim() === 'Atualizar'),
  };
})()`)

const pricingRequests = responses.filter((entry) => entry.url.includes('/api/v1/commercial/pricing-policies'))
const capabilities200 = pricingRequests.filter((entry) => entry.url.includes('/permissions') && entry.status === 200)
const list200 = pricingRequests.filter((entry) => !entry.url.includes('/permissions') && entry.status === 200)
const pricingBadStatuses = pricingRequests.filter((entry) => entry.status !== null && entry.status >= 400)

result.steps.precificacao = {
  settled,
  state: pageState,
  requests: pricingRequests.map((entry) => `${entry.method} ${entry.status} ${entry.url}`),
}

record('V4 · tela abre sem "Acesso restrito"', settled && pageState.hasTitle && pageState.hasSubtitle
  && !pageState.hasRestricted && !pageState.hasPermissionError,
  `título=${pageState.hasTitle} subtítulo=${pageState.hasSubtitle} restrito=${pageState.hasRestricted}`)

record('V5 · estado vazio honesto, nenhuma linha inventada', pageState.hasEmptyTitle && !pageState.hasListError
  && pageState.rows === 0,
  `vazio=${pageState.hasEmptyTitle} erroLista=${pageState.hasListError} linhas=${pageState.rows} tabelas=${pageState.tables}`)

record('V6 · rede da tela: /permissions e / 200, zero 4xx/5xx',
  capabilities200.length >= 1 && list200.length >= 1 && pricingBadStatuses.length === 0,
  `permissions200=${capabilities200.length} lista200=${list200.length} erros=${pricingBadStatuses.length}`)

await capture('01-precificacao-liberada.png')

// --- Atalho do Catálogo ----------------------------------------------------
currentStep = 'catalogo'
await send('Page.navigate', { url: `${BASE_URL}${CATALOG_PATH}` }, sessionId)
const shortcutReady = await waitUntil('!!document.querySelector("#catalog-pricing-link")', { timeout: 60000 })
await capture('02-catalogo-atalho.png')

let shortcutState = null
if (shortcutReady) {
  await evaluate('document.querySelector("#catalog-pricing-link").click()')
  await waitUntil(`location.pathname.includes('/configuracoes-comerciais/precificacao')`, { timeout: 45000 })
  await waitUntil(`(() => {
    const text = document.body.innerText;
    return text.includes(${JSON.stringify(EMPTY_TITLE)}) || text.includes(${JSON.stringify(RESTRICTED_TITLE)});
  })()`, { timeout: 45000 })

  shortcutState = await evaluate(`(() => {
    const text = document.body.innerText;
    return {
      path: location.pathname,
      hasEmptyTitle: text.includes(${JSON.stringify(EMPTY_TITLE)}),
      hasRestricted: text.includes(${JSON.stringify(RESTRICTED_TITLE)}),
    };
  })()`)
  await capture('03-precificacao-via-atalho.png')
}

result.steps.catalogo = { shortcutReady, after: shortcutState }

record('V7 · atalho do Catálogo leva à tela liberada',
  Boolean(shortcutReady) && Boolean(shortcutState)
    && shortcutState.path.includes('/configuracoes-comerciais/precificacao')
    && shortcutState.hasEmptyTitle && !shortcutState.hasRestricted,
  shortcutState ? `${shortcutState.path} · vazio=${shortcutState.hasEmptyTitle} · restrito=${shortcutState.hasRestricted}`
    : 'atalho #catalog-pricing-link ausente')

// --- Higiene ---------------------------------------------------------------
currentStep = 'higiene'
const unsafeMethods = responses.filter((entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method)
  && !entry.url.endsWith('/api/v1/auth/login'))
const apiErrors = responses.filter((entry) => entry.status !== null && entry.status >= 400 && entry.url.includes('/api/'))

result.steps.higiene = {
  unsafeMethods: unsafeMethods.map((entry) => `${entry.method} ${entry.status} ${entry.url}`),
  apiErrors: apiErrors.map((entry) => `${entry.method} ${entry.status} ${entry.url}`),
  consoleErrors,
}

record('V8 · nenhuma escrita e nenhum erro', unsafeMethods.length === 0 && apiErrors.length === 0
  && consoleErrors.length === 0,
  `escritas=${unsafeMethods.length} apiErrors=${apiErrors.length} consoleErrors=${consoleErrors.length}`)

// --- Veredito --------------------------------------------------------------
const failed = checks.filter((check) => !check.ok).map((check) => check.id)
const payload = {
  ...result,
  summary: {
    checks: checks.length,
    passed: checks.length - failed.length,
    failed,
    veredito: failed.length === 0 ? 'APROVADO' : 'REPROVADO',
    requests: responses.length,
    capabilities: apiProbe.capabilities,
    listLength: apiProbe.listLength,
    unsafeWrites: unsafeMethods.length,
  },
}

writeFileSync(join(OUT_DIR, 'b2devfix01-qa.json'), JSON.stringify(payload, null, 2))

const lines = [
  'SPEC GRAF-COM-B2-DEV-01-FIX-01 (E12/E13) — driver CDP',
  `executado em ${payload.generatedAt} · ${BASE_URL} · usuario ${email}`,
  `modo: ${payload.mode}`,
  '',
  ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id} — ${check.detail}`),
  '',
  `capacidades: ${JSON.stringify(apiProbe.capabilities)} · lista: ${apiProbe.listLength} politica(s)`,
  `escritas nao seguras: ${unsafeMethods.length} · apiErrors: ${apiErrors.length} · consoleErrors: ${consoleErrors.length}`,
  `veredito: ${payload.summary.veredito} — ${payload.summary.passed}/${payload.summary.checks} verificacoes aprovadas`,
]

writeFileSync(join(OUT_DIR, 'b2devfix01-qa-run.log'), `${lines.join('\n')}\n`)
console.log(lines.join('\n'))

socket.close()
chrome.kill('SIGKILL')
process.exit(failed.length === 0 ? 0 : 1)

