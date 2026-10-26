/**
 * GRAF-UX-03 F0/F1 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Mede a linha de base de requisições das telas afetadas, confirma/descarta o
 * achado D-12 (sobreposição dos filtros) e registra capturas de antes/depois.
 *
 * Uso: node docs/reports/evidence/GRAF-UX-03/gpros-ux03-qa.mjs antes|depois
 *
 * Nada aqui grava dados no produto: o driver só navega, mede e captura.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LABEL = 'antes'
const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9337
const PROFILE = mkdtempSync(join(tmpdir(), `gpros-ux03-${LABEL}-`))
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
    if (message.error) entry.reject(new Error(`${message.error.message} (${JSON.stringify(message.error.data ?? {})})`))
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
const apiErrors = []
let recording = false
let currentScreen = null
const perScreen = new Map()

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      screen: currentScreen,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ screen: currentScreen, text: message.params.entry.text })
  }

  if (message.method === 'Network.responseReceived') {
    const { response, type } = message.params
    if (response.status >= 400) {
      apiErrors.push({ screen: currentScreen, status: response.status, url: response.url, type })
    }
  }

  if (message.method === 'Network.requestWillBeSent' && recording) {
    const { request } = message.params
    if (!perScreen.has(currentScreen)) {
      perScreen.set(currentScreen, { all: [], api: [] })
    }
    const bucket = perScreen.get(currentScreen)
    bucket.all.push({ url: request.url, method: request.method })
    if (request.url.includes('/api/v1/')) {
      bucket.api.push({ url: request.url, method: request.method })
    }
  }
})

/**
 * Interceptação usada SÓ na captura `depois`, para evidenciar o estado de
 * onboarding (base vazia) sem gravar/remover dados no produto: a resposta da
 * listagem é substituída por uma página vazia dentro do navegador de teste.
 */
let fulfillListWithEmpty = false

listeners.push((message) => {
  if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return

  const { requestId, request } = message.params
  const isListRequest = request.url.includes('/api/v1/technical-sheets?')

  if (fulfillListWithEmpty && isListRequest) {
    const body = Buffer.from(JSON.stringify({
      data: [],
      meta: { current_page: 1, per_page: 10, total: 0, last_page: 1, from: null, to: null },
    })).toString('base64')

    void send('Fetch.fulfillRequest', {
      requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }],
      body,
    }, sessionId)
    return
  }

  void send('Fetch.continueRequest', { requestId }, sessionId)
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
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text} :: ${expression.slice(0, 120)}`)
  }

  return result.result.value
}

async function waitUntil(predicateExpression, { timeout = 20000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

async function navigate(path, readyExpression, { settle = 1800 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 30000 }) : true
  await sleep(settle)
  return ready
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  return name
}

function startScreen(name) {
  currentScreen = name
  recording = true
}

function stopScreen() {
  recording = false
  currentScreen = null
}

const screenshots = []
const result = {
  label: LABEL,
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  screens: {},
  menu: null,
  menuSubitems: null,
  listing: null,
  f1: {},
  d12: null,
  screenshots,
  consoleErrors,
  apiErrors,
}

// --- Login real pela tela -------------------------------------------------
await navigate('/login', '!!document.querySelector("#email")', { settle: 800 })

await evaluate(`(() => {
  const setValue = (selector, value) => {
    const el = document.querySelector(selector);
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue('#email', ${JSON.stringify(email)});
  setValue('#password', ${JSON.stringify(password)});
  const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]');
  submit.click();
  return true;
})()`)

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 30000 })
result.login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  inputValues: await evaluate(`(() => ({
    email: document.querySelector('#email')?.value ?? null,
    passwordLength: (document.querySelector('#password')?.value ?? '').length,
  }))()`),
  alertText: await evaluate(`((document.querySelector('.modal-backdrop.show, [role="alert"], .alert')?.innerText) || '').trim()`),
}
await sleep(2500)
// Variante F: uma única rota, escolhida por UX03_ROUTE.
const route = process.env.UX03_ROUTE || '/materiais'
await navigate(route, "!!document.querySelector('table')", { settle: 3500 })
await sleep(1500)
console.log(JSON.stringify({ variant: `single:${route}`, pathname: await evaluate('location.pathname'), consoleErrors: consoleErrors.map((e) => ({ screen: e.screen, text: e.text.slice(0, 90) })), apiErrors: apiErrors.length }, null, 2))
socket.close()
chrome.kill('SIGKILL')
process.exit(0)
