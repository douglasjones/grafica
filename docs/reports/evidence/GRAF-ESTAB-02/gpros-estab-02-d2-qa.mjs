/**
 * GRAF-ESTAB-02.D2 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Verifica, em navegador real e com login de verdade, apenas os cenários
 * delimitados pela tarefa:
 *  1. login inválido → mensagem de erro visível e overlay liberado;
 *  2. login válido → overlay "Entrando no sistema..." desaparece sozinho,
 *     sem recarregar a página;
 *  3. navegação entre módulos → nenhuma repetição de `/auth/me` nem de
 *     `/me/modules` (cache da GRAF-ESTAB-01 preservado);
 *  4. atualização (F5) de rota protegida → sessão continua válida.
 *
 * Nada aqui grava no produto: só há POST em `/auth/login` (um inválido e um
 * válido, o mesmo de qualquer login manual). Nenhum logout é executado, para
 * não exercitar `AuthService::createToken()` além do necessário.
 *
 * Uso: node .../gpros-estab-02-d2-qa.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9355
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-estab02-d2-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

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
      /* ainda subindo */
    }
    await sleep(250)
  }
  throw new Error('Chrome/DevTools não respondeu')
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
      at: Date.now(),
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

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text}`)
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

/** Estado dos overlays fixos (`z-index: 9999`): provider e tela de login. */
const OVERLAY_STATE = `(() => {
  const nodes = [...document.querySelectorAll('div')].filter((el) => {
    const style = getComputedStyle(el);
    return style.position === 'fixed' && style.zIndex === '9999' && el.offsetWidth > 0;
  });
  const texts = nodes.map((node) => (node.innerText || '').replace(/\\s+/g, ' ').trim());
  return {
    count: nodes.length,
    provider: texts.some((text) => text.includes('Estamos validando sua sessao')),
    loginScreen: texts.some((text) => text.includes('Suas credenciais foram enviadas')),
    texts,
    pathname: location.pathname,
    bodyLength: (document.body.innerText || '').trim().length,
  };
})()`

const overlayState = () => evaluate(OVERLAY_STATE)

const checks = []
const record = (id, ok, detail) => {
  checks.push({ id, ok: Boolean(ok), detail })
  return Boolean(ok)
}

const since = (marker, needle) => responses
  .slice(marker)
  .filter((entry) => entry.url.includes(needle))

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
  steps: {},
  checks,
  screenshots,
  consoleErrors,
  apiErrors: [],
  notes: [],
}

/** Digita nos campos controlados do login (setter nativo + evento `input`). */
async function fillLogin(nextEmail, nextPassword) {
  await evaluate(`(() => {
    const setValue = (selector, value) => {
      const el = document.querySelector(selector);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue('#email', ${JSON.stringify(nextEmail)});
    setValue('#password', ${JSON.stringify(nextPassword)});
    return true;
  })()`)
  await sleep(350)
  return evaluate(`(() => ({
    email: document.querySelector('#email').value,
    passwordLength: document.querySelector('#password').value.length,
  }))()`)
}

const submitLogin = () => evaluate(`(() => {
  const submit = document.querySelector('form button[type="submit"]');
  submit.click();
  return true;
})()`)

// --- Cenário 1: login inválido --------------------------------------------
currentStep = 'login-invalido'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })
await sleep(1000)

const invalidMarker = responses.length
const invalidFields = await fillLogin(email, `${password}-invalida-D2`)
const overlayBeforeInvalidSubmit = await overlayState()
await submitLogin()

const invalidErrorVisible = await waitUntil(
  '!!(document.querySelector(".error-text") && document.querySelector(".error-text").innerText.trim())',
  { timeout: 25000 },
)
const invalidOverlayCleared = await waitUntil(
  '!([...document.querySelectorAll("div")].some((el) => { const s = getComputedStyle(el); return s.position === "fixed" && s.zIndex === "9999" && (el.innerText || "").includes("Estamos validando sua sessao"); }))',
  { timeout: 15000, interval: 80 },
)
const invalidState = await overlayState()
const invalidDetail = await evaluate(`(() => ({
  errorText: ((document.querySelector('.error-text') || {}).innerText || '').trim(),
  submitDisabled: !!(document.querySelector('form button[type="submit"]') || {}).disabled,
  pathname: location.pathname,
}))()`)

const invalidLoginRequests = since(invalidMarker, '/auth/login').map((entry) => ({
  method: entry.method,
  status: entry.status,
}))

result.steps.loginInvalido = {
  fieldsBeforeSubmit: invalidFields,
  overlayBeforeSubmit: overlayBeforeInvalidSubmit,
  errorVisible: invalidErrorVisible,
  overlayProviderCleared: invalidOverlayCleared,
  stateAfter: invalidState,
  errorText: invalidDetail.errorText,
  submitDisabled: invalidDetail.submitDisabled,
  loginRequests: invalidLoginRequests,
}

record('login-invalido.mensagem-erro-visivel', invalidErrorVisible && invalidDetail.errorText.length > 0, {
  errorText: invalidDetail.errorText,
})
record('login-invalido.overlay-provider-liberado', !invalidState.provider && invalidOverlayCleared, {
  provider: invalidState.provider,
  texts: invalidState.texts,
})
record('login-invalido.permite-nova-tentativa', !invalidDetail.submitDisabled, {
  submitDisabled: invalidDetail.submitDisabled,
})
record('login-invalido.permanece-no-login', invalidState.pathname === '/login', {
  pathname: invalidState.pathname,
})
record(
  'login-invalido.status-http-esperado',
  invalidLoginRequests.length === 1 && [401, 422].includes(invalidLoginRequests[0].status),
  invalidLoginRequests,
)

// Fecha o diálogo de erro antes da tentativa válida (mesmo gesto do usuário).
await evaluate(`(() => {
  const backdrop = document.querySelector('.modal-backdrop.show');
  if (backdrop) backdrop.click();
  return true;
})()`)
await sleep(400)

// --- Cenário 2: login válido ----------------------------------------------
currentStep = 'login-valido'
const validMarker = responses.length
const validFields = await fillLogin(email, password)
const overlayBeforeValidSubmit = await overlayState()

const validStartedAt = Date.now()
await submitLogin()

let providerSeen = false
let providerClearedAtMs = null
let redirectedAtMs = null

while (Date.now() - validStartedAt < 40000) {
  const state = await overlayState()
  if (state.provider) providerSeen = true
  if (providerSeen && !state.provider && providerClearedAtMs === null) {
    providerClearedAtMs = Date.now() - validStartedAt
  }
  if (state.pathname !== '/login' && redirectedAtMs === null) {
    redirectedAtMs = Date.now() - validStartedAt
  }
  if (redirectedAtMs !== null && providerClearedAtMs !== null) break
  await sleep(80)
}

const contentReady = await waitUntil('document.body.innerText.trim().length > 300', { timeout: 40000 })
await sleep(1200)
const validState = await overlayState()
const validPage = await evaluate(`(() => ({
  pathname: location.pathname,
  hasToken: !!localStorage.getItem('gpros_token'),
  heading: ((document.querySelector('h1') || {}).innerText || '').trim(),
  mainTextLength: ((document.querySelector('main') || {}).innerText || '').trim().length,
  sessionExpiredFlash: (document.body.innerText || '').includes('Não autenticado'),
}))()`)

result.steps.loginValido = {
  fieldsBeforeSubmit: validFields,
  overlayBeforeSubmit: overlayBeforeValidSubmit,
  providerOverlaySeen: providerSeen,
  providerClearedAtMs,
  redirectedAtMs,
  contentReady,
  stateAfter: validState,
  page: validPage,
}

record('login-valido.overlay-aparece-durante-login', providerSeen, {
  providerSeen,
  overlayBeforeSubmit: overlayBeforeValidSubmit.texts,
})
record('login-valido.redireciona-sem-recarregar', validPage.pathname !== '/login', {
  pathname: validPage.pathname,
  redirectAfterMs: redirectedAtMs,
})
record('login-valido.overlay-desaparece-sozinho', contentReady && !validState.provider, {
  provider: validState.provider,
  clearedAfterMs: providerClearedAtMs,
  texts: validState.texts,
})
record('login-valido.conteudo-renderizado', validPage.mainTextLength > 0, {
  heading: validPage.heading,
  mainTextLength: validPage.mainTextLength,
})
record('login-valido.sessao-gravada', validPage.hasToken, { hasToken: validPage.hasToken })

await capture('d2-login-valido-apos-redirect.png')

// --- Cenário 3: navegação entre módulos -----------------------------------
currentStep = 'navegacao-modulos'
const navMarker = responses.length

const sidebarLinks = await evaluate(`(() => Array.from(new Set(
  [...document.querySelectorAll('a[href^="/"]')]
    .map((link) => link.getAttribute('href'))
    .filter((href) => href
      && href.startsWith('/')
      && !href.startsWith('/login')
      && !href.startsWith('/esqueci-senha')
      && !href.startsWith('/change-password')
      && href !== location.pathname)
)))()`)

const preferredOrder = ['/catalogo', '/fichas-tecnicas', '/operacoes-produtivas', '/clientes', '/materiais']
const authRoutes = ['/login', '/esqueci-senha', '/change-password']
const visitedTargets = []
const navVisits = []

for (let attempt = 0; attempt < 2; attempt += 1) {
  const currentPath = await evaluate('location.pathname')
  const hrefsBeforeClick = await evaluate(`(() => [...document.querySelectorAll('a')]
    .map((link) => link.getAttribute('href'))
    .filter((href) => href && href.startsWith('/'))
    .filter((href, index, list) => list.indexOf(href) === index))()`)

  /** Rotas visíveis no menu agora (o agrupamento do menu muda por módulo). */
  const candidates = hrefsBeforeClick
    .map((href) => href.split('?')[0])
    .filter((href) => href !== currentPath
      && !authRoutes.includes(href)
      && !visitedTargets.includes(href))

  const target = preferredOrder.find((path) => candidates.includes(path)) ?? candidates[0]
  if (!target) {
    navVisits.push({ target: null, clicked: false, navigated: false, hrefsBeforeClick })
    continue
  }

  const clicked = await evaluate(`(() => {
    // O menu contextual acrescenta \`?from=\` ao href: casa por prefixo.
    const link = document.querySelector('a[href^="${target}"]');
    if (!link) return false;
    link.click();
    return true;
  })()`)

  const navigated = clicked
    ? await waitUntil(`location.pathname === ${JSON.stringify(target)}`, { timeout: 45000 })
    : false

  if (navigated) {
    await waitUntil('document.body.innerText.trim().length > 300', { timeout: 45000 })
    await sleep(1600)
    visitedTargets.push(target)
  }

  const state = navigated ? await overlayState() : null
  navVisits.push({ target, clicked, navigated, hrefsBeforeClick, overlay: state })
}

const navTargets = visitedTargets

const navAuthMe = since(navMarker, '/api/v1/auth/me')
const navMenuModules = since(navMarker, '/api/v1/me/modules')

result.steps.navegacao = {
  availableLinks: sidebarLinks,
  targets: navTargets,
  visits: navVisits,
  authMeRequests: navAuthMe,
  menuModuleRequests: navMenuModules,
}

record(
  'navegacao.modulos-carregam',
  navVisits.length >= 2 && navVisits.every((visit) => visit.navigated && visit.overlay),
  navVisits.map((visit) => ({ target: visit.target, navigated: visit.navigated })),
)
record('navegacao.sem-repeticao-auth-me', navAuthMe.length === 0, { requests: navAuthMe.length })
record('navegacao.sem-repeticao-me-modules', navMenuModules.length === 0, {
  requests: navMenuModules.length,
})
record(
  'navegacao.sem-overlay-preso',
  navVisits.every((visit) => visit.overlay && !visit.overlay.provider),
  navVisits.map((visit) => ({ target: visit.target, provider: visit.overlay?.provider })),
)

// --- Cenário 4: atualização de rota protegida ------------------------------
/** Aguarda o `load` real da navegação (não confunde com o documento antigo). */
let loadEventResolve = null
listeners.push((message) => {
  if (message.sessionId !== sessionId) return
  if (message.method === 'Page.loadEventFired' && loadEventResolve) {
    const resolve = loadEventResolve
    loadEventResolve = null
    resolve()
  }
})
const loadEventPromise = () => new Promise((resolve) => { loadEventResolve = resolve })

currentStep = 'refresh-rota-protegida'
const refreshPath = await evaluate('location.pathname')
const refreshMarker = responses.length

const loaded = loadEventPromise()
await send('Page.reload', {}, sessionId)
await Promise.race([loaded, sleep(30000)])
await waitUntil('document.body.innerText.trim().length > 300', { timeout: 45000 })
await sleep(1600)

const refreshState = await overlayState()
const refreshPage = await evaluate(`(() => ({
  pathname: location.pathname,
  hasToken: !!localStorage.getItem('gpros_token'),
  heading: ((document.querySelector('h1') || {}).innerText || '').trim(),
  loginFormVisible: !!document.querySelector('#email'),
  mainTextLength: ((document.querySelector('main') || {}).innerText || '').trim().length,
}))()`)

const refreshAuthMe = since(refreshMarker, '/api/v1/auth/me')
const refreshMenuModules = since(refreshMarker, '/api/v1/me/modules')

result.steps.refresh = {
  path: refreshPath,
  stateAfter: refreshState,
  page: refreshPage,
  authMeRequests: refreshAuthMe,
  menuModuleRequests: refreshMenuModules,
}

record(
  'refresh.sessao-continua-valida',
  refreshPage.pathname === refreshPath && !refreshPage.loginFormVisible && refreshPage.mainTextLength > 0,
  refreshPage,
)
record('refresh.overlay-liberado', !refreshState.provider, { provider: refreshState.provider })
record(
  'refresh.valida-a-sessao',
  refreshAuthMe.length >= 1 && refreshAuthMe.every((entry) => entry.status === 200),
  refreshAuthMe.map((entry) => entry.status),
)

if (refreshAuthMe.length > 1) {
  const [first, second] = refreshAuthMe
  result.notes.push({
    item: 'refresh.authMe-duplicado',
    detail:
      `A atualização disparou ${refreshAuthMe.length} GET /auth/me em ${second.at - first.at} ms `
      + 'de intervalo. É a dupla invocação de efeitos do React StrictMode no `next dev` '
      + '(dois mounts do provider antes de `validatedTokenRef` ser preenchido), não um laço de '
      + 'revalidação: as navegações do cenário 3 não repetiram nenhuma chamada.',
  })
}


// --- Fechamento -----------------------------------------------------------
result.apiErrors = responses
  .filter((entry) => typeof entry.status === 'number' && entry.status >= 400)
  .map((entry) => ({ step: entry.step, method: entry.method, url: entry.url, status: entry.status }))
result.expectedApiErrors = result.apiErrors.filter((entry) => entry.step === 'login-invalido')
result.unexpectedApiErrors = result.apiErrors.filter((entry) => entry.step !== 'login-invalido')
result.requestsSummary = {
  total: responses.length,
  authMe: responses.filter((entry) => entry.url.includes('/api/v1/auth/me')).length,
  meModules: responses.filter((entry) => entry.url.includes('/api/v1/me/modules')).length,
  authLogin: responses.filter((entry) => entry.url.includes('/auth/login')).length,
}
result.summary = {
  passed: checks.filter((check) => check.ok).length,
  total: checks.length,
  failed: checks.filter((check) => !check.ok).map((check) => check.id),
}
/** Erros de console esperados: o 422 do teste de senha inválida. */
result.expectedConsoleErrors = consoleErrors.filter((entry) => entry.step === 'login-invalido')
result.unexpectedConsoleErrors = consoleErrors.filter((entry) => entry.step !== 'login-invalido')

writeFileSync(join(OUT_DIR, 'd2-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

console.log(JSON.stringify({
  summary: result.summary,
  loginInvalido: result.steps.loginInvalido && {
    errorText: result.steps.loginInvalido.errorText,
    statuses: result.steps.loginInvalido.loginRequests,
    overlay: result.steps.loginInvalido.stateAfter.texts,
  },
  loginValido: result.steps.loginValido && {
    pathname: result.steps.loginValido.page.pathname,
    redirectedAtMs: result.steps.loginValido.redirectedAtMs,
    providerClearedAtMs: result.steps.loginValido.providerClearedAtMs,
    overlayAfter: result.steps.loginValido.stateAfter.texts,
    heading: result.steps.loginValido.page.heading,
  },
  navegacao: result.steps.navegacao && {
    targets: result.steps.navegacao.targets,
    authMe: result.steps.navegacao.authMeRequests.length,
    meModules: result.steps.navegacao.menuModuleRequests.length,
  },
  refresh: result.steps.refresh && {
    pathname: result.steps.refresh.page.pathname,
    authMe: result.steps.refresh.authMeRequests.length,
    provider: result.steps.refresh.stateAfter.provider,
  },
  requestsSummary: result.requestsSummary,
  unexpectedApiErrors: result.unexpectedApiErrors,
  consoleErrors,
  checks: checks.map((check) => `${check.ok ? 'OK  ' : 'FAIL'} ${check.id}`),
}, null, 2))

chrome.kill('SIGTERM')
process.exit(checks.every((check) => check.ok) ? 0 : 1)
