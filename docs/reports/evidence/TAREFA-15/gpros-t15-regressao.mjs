/**
 * TAREFA 15 — regressão dos **outros consumidores** do `DataGrid` e do
 * `ui-kit.css` depois das edições compartilhadas desta tarefa.
 *
 * O que esta rodada mede (somente leitura, nenhuma escrita):
 *  - telas que usam `DataGrid` — `/catalogo`, `/catalogo/categorias`,
 *    `/clientes` e `/configuracoes-comerciais` — em navegador real
 *    (1600 × 913), com captura PNG + assinatura estrutural;
 *  - a assinatura é `innerText` do `<main>`, cabeçalhos/linhas/larguras das
 *    colunas de cada `<table>`, a geometria da tabela e a contagem de linhas
 *    com `tabindex` (o novo `onRowClick` marcaria as linhas de `/orcamentos`,
 *    e **só** dela).
 *
 * Uso: `node gpros-t15-regressao.mjs <fase>` (`antes` | `depois`).
 * Saída: `regressao/<fase>/` com PNGs + `regressao-<fase>.json`.
 *
 * A rodada `antes` é feita com `DataGrid.tsx`, `DataGrid.module.css` e
 * `ui-kit.css` no estado do HEAD (cópias de segurança em `/tmp`, restauradas
 * por `shasum` + `diff` depois da captura).
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PHASE = process.argv[2] ?? ''
if (!['antes', 'depois'].includes(PHASE)) {
  throw new Error('informe a fase: antes | depois')
}

const BASE_URL = 'http://127.0.0.1:8090'
const ROOT = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(ROOT, 'regressao', PHASE)
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9411
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-t15reg-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEWPORT = { width: 1600, height: 913 }

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))

/** Telas medidas: nenhuma delas é a tela desta tarefa. */
const SCREENS = [
  { slug: 'catalogo', path: '/catalogo' },
  { slug: 'catalogo-categorias', path: '/catalogo/categorias' },
  { slug: 'clientes', path: '/clientes' },
  { slug: 'configuracoes-comerciais', path: '/configuracoes-comerciais' },
]

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
chrome.stderr.on('data', () => {})

const killChrome = () => {
  try {
    chrome.kill('SIGTERM')
  } catch {
    /* já encerrado */
  }
}
process.on('exit', killChrome)
process.on('SIGINT', () => {
  killChrome()
  process.exit(130)
})

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForDevtools() {
  for (let attempt = 0; attempt < 160; attempt += 1) {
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

const socket = new WebSocket(await waitForDevtools())
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let messageId = 0
const pending = new Map()
const consoleErrors = []

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result)
    return
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ origin: 'log', text: message.params.entry.text })
  }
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

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send(
  'Emulation.setDeviceMetricsOverride',
  { width: VIEWPORT.width, height: VIEWPORT.height, deviceScaleFactor: 1, mobile: false },
  sessionId,
)

/* ------------------------------------------------------------------------- */
/* Utilitários de tela                                                       */
/* ------------------------------------------------------------------------- */

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)

  if (result.exceptionDetails) {
    const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text
    throw new Error(`Falha ao avaliar: ${detail}`)
  }

  return result.result.value
}

/** Executa uma função de navegador sem escapar texto: o corpo vai como está. */
async function evaluateFunction(fn, ...args) {
  const call = args.map((arg) => JSON.stringify(arg)).join(', ')

  return evaluate(`(${fn.toString()})(${call})`)
}

async function waitUntil(fn, { timeout = 40000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (await evaluateFunction(fn)) return true
    await sleep(interval)
  }

  return false
}

async function navigate(path) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
}

async function screenshot() {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)

  return Buffer.from(shot.data, 'base64')
}

async function fillField(selector, value) {
  return evaluateFunction(
    (sel, val) => {
      const el = document.querySelector(sel)
      if (el === null) throw new Error(`campo ausente: ${sel}`)
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(el, val)
      el.dispatchEvent(new Event('input', { bubbles: true }))

      return el.value
    },
    selector,
    value,
  )
}

async function clickSelector(selector) {
  return evaluateFunction((sel) => {
    const el = document.querySelector(sel)
    if (el === null) throw new Error(`elemento ausente: ${sel}`)

    el.click()

    return true
  }, selector)
}

const gridReady = () => document.querySelector('main table tbody tr') !== null

/**
 * Assinatura estrutural da tela.
 *
 * `text` é o `innerText` do `<main>` normalizado; `textMasked` esconde datas e
 * horários, que mudam entre duas execuções do mesmo estado e não dizem nada
 * sobre layout.
 */
function readSignature() {
  const norm = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
  const main = document.querySelector('main') ?? document.body
  const text = norm(main.innerText)
  const masked = text
    .replace(/\d{2}\/\d{2}\/\d{4}(\s+\d{2}:\d{2}(:\d{2})?)?/g, '<DATA>')
    .replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g, '<DATA>')
    .replace(/\b\d{2}:\d{2}(:\d{2})?\b/g, '<HORA>')
    .replace(/\bh[áa] \d+ (minuto|hora|dia)s?\b/gi, 'há <INTERVALO>')

  const tableNodes = Array.from(main.querySelectorAll('table'))

  const tables = tableNodes.map((table) => ({
    headers: Array.from(table.querySelectorAll('thead th')).map((th) => norm(th.textContent)),
    rows: Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => norm(td.textContent)),
    ),
    columnWidths: Array.from(table.querySelectorAll('thead th')).map((th) => Math.round(th.getBoundingClientRect().width)),
    box: (() => {
      const rect = table.getBoundingClientRect()

      return { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) }
    })(),
  }))

  return {
    url: `${location.pathname}${location.search}`,
    text,
    textMasked: masked,
    tables,
    rowsWithTabindex: main.querySelectorAll('table tbody tr[tabindex]').length,
    tableBoxes: tables.map((table) => table.box),
  }
}

const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex')

/* ------------------------------------------------------------------------- */
/* Login real                                                                */
/* ------------------------------------------------------------------------- */

/**
 * O `next dev` recompila quando o código muda (esta rodada troca arquivos
 * compartilhados de propósito): a primeira navegação pode receber um *reload*
 * no meio do preenchimento e perder os campos. Por isso há aquecimento e uma
 * segunda tentativa, e a prova de sessão é o token no `localStorage`.
 */
async function attemptLogin() {
  await navigate('/login')
  const ready = await waitUntil(() => document.getElementById('email') !== null)
  if (!ready) return { ok: false, why: 'campos de login ausentes' }

  await sleep(2500)
  await fillField('#email', credentials.user.email)
  await fillField('#password', credentials.password)
  await clickSelector('form button[type="submit"]')

  const ok = await waitUntil(() => window.localStorage.getItem('gpros_token') !== null, { timeout: 45000 })
  await sleep(2500)

  return { ok, why: ok ? 'sessão guardada' : `sem token em ${await evaluate('location.pathname')}` }
}

let loginResult = await attemptLogin()

if (!loginResult.ok) {
  console.log(`login: 1ª tentativa falhou (${loginResult.why}) — repetindo`)
  loginResult = await attemptLogin()
}

console.log(`login: ${loginResult.ok ? 'ok' : 'FALHOU'} · ${loginResult.why}`)

if (!loginResult.ok) throw new Error('login não concluiu — sem sessão não há o que medir')


/* ------------------------------------------------------------------------- */
/* Medição das telas                                                         */
/* ------------------------------------------------------------------------- */

const screens = []

for (const [index, screen] of SCREENS.entries()) {
  await navigate(screen.path)

  const ready = await waitUntil(gridReady, { timeout: 45000 })
  await sleep(1800)

  const file = `${String(index + 1).padStart(2, '0')}-${screen.slug}-${PHASE}.png`
  const png = await screenshot()
  writeFileSync(join(OUT_DIR, file), png)

  const signature = await evaluateFunction(readSignature)
  const rowCount = signature.tables.reduce((total, table) => total + table.rows.length, 0)

  screens.push({ slug: screen.slug, path: screen.path, ready, file, sha256: sha256(png), signature })

  console.log(
    `[${screen.slug}] pronto=${ready} · tabelas=${signature.tables.length} · linhas=${rowCount}`
      + ` · tr[tabindex]=${signature.rowsWithTabindex} · png=${file}`,
  )
}

const report = {
  task: 'TAREFA-15',
  phase: PHASE,
  measuredAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: VIEWPORT,
  sharedFiles: [
    'frontend/components/ui/DataGrid.tsx',
    'frontend/components/ui/DataGrid.module.css',
    'frontend/styles/ui-kit.css',
  ],
  consoleErrors,
  screens,
}

writeFileSync(join(OUT_DIR, `regressao-${PHASE}.json`), `${JSON.stringify(report, null, 2)}\n`)
console.log(`\nrelatório: regressao/${PHASE}/regressao-${PHASE}.json · erros de console: ${consoleErrors.length}`)

killChrome()
process.exit(0)


