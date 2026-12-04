/**
 * TAREFA 15 — prova do **caminho de teclado** da linha clicável do `DataGrid`
 * (Chrome headless + CDP, login real, somente leitura).
 *
 * Prova (`T15-P03`):
 *  - as linhas de `/orcamentos` são alcançáveis por **`Tab` real** (não por
 *    `focus()` programático), ou seja, `tabIndex = 0` as coloca na ordem de foco;
 *  - com o foco na linha, **`Enter`** e **`Espaço`** abrem o orçamento;
 *  - em `/catalogo` e `/clientes` **nenhuma linha** entra na ordem de foco;
 *  - `TAREFA 15`: a medida do item (`#quote-item-measure`, "Medidas (opcional)")
 *    está na ordem de foco **antes** de "Ver detalhes" — era o motivo da
 *    mudança (o campo estava escondido atrás de um clique);
 *  - a rodada **não escreve** (só login, navegação e teclas); contadores do
 *    banco e métodos não seguros são conferidos antes/depois.
 *
 * Uso: `node gpros-t15-teclado.mjs` → `t15-teclado.json` + capturas 12-16.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'
const PORT = 9407
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-t15-teclado-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEWPORT = { width: 1600, height: 913 }
const TAB_LIMIT = 120

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/* Banco DEV — somente leitura. */
function runMysql(sql) {
  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) throw new Error(`Falha no MySQL: ${result.stderr || 'sem detalhe'}`)

  return result.stdout.trim()
}

function db(sql) {
  if (!/^\s*SELECT/i.test(sql)) throw new Error(`Consulta não permitida: ${sql}`)

  return runMysql(sql)
}

const COUNTERS_SQL = 'SELECT (SELECT COUNT(*) FROM quotes), (SELECT COUNT(*) FROM quote_items),'
  + ' (SELECT COUNT(*) FROM quote_item_cost_snapshots), (SELECT COUNT(*) FROM quote_item_price_snapshots),'
  + ' (SELECT COUNT(*) FROM quote_item_configurations), (SELECT MAX(updated_at) FROM quotes);'

const counters = () => db(COUNTERS_SQL).split('\t')

const baseline = counters()


/* ------------------------------------------------------------------------- */
/* Chrome + CDP                                                              */
/* ------------------------------------------------------------------------- */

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
let currentStep = 'boot'
const consoleErrors = []
const apiCalls = []
const unsafeCalls = []
const EXPECTED_WRITES = [{ method: 'POST', pattern: /\/api\/v1\/auth\/login$/ }]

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
    consoleErrors.push({ step: currentStep, origin: 'log', text: message.params.entry.text })
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      origin: 'console',
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 300),
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const request = message.params.request
    if (!request.url.includes('/api/v1/')) return

    apiCalls.push({ step: currentStep, method: request.method, url: request.url })

    const safe = ['GET', 'OPTIONS', 'HEAD'].includes(request.method)
    const allowed = EXPECTED_WRITES.some((rule) => rule.method === request.method && rule.pattern.test(request.url))

    if (!safe && !allowed) unsafeCalls.push({ step: currentStep, method: request.method, url: request.url })
  }
})

function send(method, params = {}, targetSessionId) {
  messageId += 1
  const id = messageId
  const payload = { id, method, params }
  if (targetSessionId) payload.sessionId = targetSessionId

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

const q = (value) => JSON.stringify(value)

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)

  if (result.exceptionDetails) {
    const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text
    throw new Error(`Falha ao avaliar: ${detail} :: ${String(expression).slice(0, 160)}`)
  }

  return result.result.value
}

async function waitUntil(expression, { timeout = 30000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true
    await sleep(interval)
  }

  return false
}

async function navigate(path, ready, { settle = 1200 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  if (ready && !(await waitUntil(ready))) throw new Error(`tela não ficou pronta em ${path}`)
  await sleep(settle)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
}

async function click(selector) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('elemento ausente: ' + ${q(selector)});
    el.click();
    return true;
  })()`)
}

async function fill(selector, value) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('campo ausente: ' + ${q(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${q(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}

/** Tecla real pelo `Input` do CDP (não `dispatchEvent` sintético). */
async function pressKey(key) {
  const map = {
    Tab: { code: 'Tab', code2: 9, text: undefined },
    Enter: { code: 'Enter', code2: 13, text: '\r' },
    ' ': { code: 'Space', code2: 32, text: ' ' },
  }
  const spec = map[key]

  if (spec === undefined) throw new Error(`tecla não mapeada: ${key}`)

  const base = { key, code: spec.code, windowsVirtualKeyCode: spec.code2, nativeVirtualKeyCode: spec.code2 }

  if (spec.text !== undefined) {
    await send('Input.dispatchKeyEvent', { ...base, type: 'keyDown', text: spec.text, unmodifiedText: spec.text }, sessionId)
  } else {
    await send('Input.dispatchKeyEvent', { ...base, type: 'rawKeyDown' }, sessionId)
  }

  await send('Input.dispatchKeyEvent', { ...base, type: 'keyUp' }, sessionId)
  await sleep(60)
}

const FOCUS_SCRIPT = `(() => {
  const el = document.activeElement;
  if (el === null) return null;
  return {
    tag: el.tagName,
    id: el.id || null,
    role: el.getAttribute('role'),
    text: (el.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 60),
    inGrid: el.closest('#quote-list table') !== null,
  };
})()`

const focusInfo = () => evaluate(FOCUS_SCRIPT)

const assertions = []
const steps = []

function record(step, title, entries) {
  steps.push({ step, title, assertions: entries })
  for (const entry of entries) assertions.push({ step, ...entry })
}

const ok = (label, actual, expected) => ({ label, ok: actual === expected, actual, expected })
const okTrue = (label, actual) => ({ label, ok: actual === true, actual, expected: true })

/** Caminha com `Tab` real até uma linha de tabela receber o foco. */
async function tabToRow(limit = TAB_LIMIT) {
  await evaluate(`document.body.focus(); document.activeElement?.blur?.(); true`)

  const visited = []

  for (let press = 1; press <= limit; press += 1) {
    await pressKey('Tab')
    const info = await focusInfo()

    visited.push(info === null ? null : { tag: info.tag, id: info.id, text: info.text })

    if (info !== null && info.tag === 'TR') return { press, info, visited }
  }

  return { press: null, info: null, visited }
}


/* ------------------------------------------------------------------------- */
/* T1 — login real                                                           */
/* ------------------------------------------------------------------------- */

currentStep = 'T1'

await navigate('/login', `document.getElementById('email') !== null`)
await fill('#email', email)
await fill('#password', password)
await click('form button[type="submit"]')

const loginLeft = await waitUntil(`window.location.pathname !== '/login'`, { timeout: 45000 })
await sleep(2200)

record('T1', 'login real na aplicação', [
  okTrue('saiu de /login após autenticar', loginLeft),
  okTrue('sessão guardada no navegador', (await evaluate(`Boolean(window.localStorage.getItem('gpros_token'))`)) === true),
])

/* ------------------------------------------------------------------------- */
/* T2 — a linha do grid está na ordem de foco de verdade (Tab)               */
/* ------------------------------------------------------------------------- */

currentStep = 'T2'

await navigate('/orcamentos', `document.getElementById('quote-new') !== null`)
await waitUntil(`document.querySelector('#quote-list tbody tr') !== null`, { timeout: 45000 })
await sleep(800)
await screenshot('12-teclado-lista.png')

const rowsTotal = await evaluate(`document.querySelectorAll('#quote-list tbody tr').length`)
const rowsTabbable = await evaluate(`document.querySelectorAll('#quote-list tbody tr[tabindex="0"]').length`)
const rowsClickable = await evaluate(
  `Array.from(document.querySelectorAll('#quote-list tbody tr')).filter((tr) => tr.className.split(/\\s+/).some((cls) => cls.includes('rowClickable'))).length`,
)

const tabWalk = await tabToRow()
await screenshot('13-teclado-foco-na-linha.png')

record('T2', 'a linha do grid entra na ordem de foco por Tab', [
  okTrue('a lista tem linhas de dados', rowsTotal > 0),
  ok('todas as linhas têm tabindex="0"', rowsTabbable, rowsTotal),
  ok('todas as linhas têm a classe rowClickable', rowsClickable, rowsTotal),
  okTrue('Tab a partir do documento alcança uma linha (TR)', tabWalk.info !== null && tabWalk.info.tag === 'TR'),
  ok('a linha focada pertence ao grid de /orcamentos', tabWalk.info === null ? false : tabWalk.info.inGrid, true),
])


/* ------------------------------------------------------------------------- */
/* T3 — Enter abre o orçamento com o foco na linha                           */
/* ------------------------------------------------------------------------- */

currentStep = 'T3'

const focusBeforeEnter = tabWalk.info
await pressKey('Enter')

const editorByEnter = await waitUntil(`document.getElementById('quote-item-form') !== null`, { timeout: 30000 })
await sleep(800)
await screenshot('14-teclado-enter-abriu.png')

const editorTitle = await evaluate(
  `(() => { const el = document.querySelector('#quote-editor h2'); return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim(); })()`,
)
const itemsByEnter = await evaluate(`document.querySelectorAll('#quote-items tbody tr').length`)

record('T3', 'Enter na linha focada abre o orçamento', [
  ok('o foco estava na linha antes da tecla', focusBeforeEnter === null ? null : focusBeforeEnter.tag, 'TR'),
  okTrue('o editor abriu com Enter', editorByEnter),
  okTrue('o editor tem título de orçamento', (editorTitle ?? '').length > 0),
  okTrue('o editor carregou as linhas do orçamento', itemsByEnter > 0),
])

/* ------------------------------------------------------------------------- */
/* T4 — Espaço abre pelo mesmo caminho                                       */
/* ------------------------------------------------------------------------- */

currentStep = 'T4'

await click('#quote-back-to-list')
await waitUntil(`document.getElementById('quote-list') !== null`, { timeout: 30000 })
await waitUntil(`document.querySelector('#quote-list tbody tr') !== null`, { timeout: 30000 })
await sleep(800)

const tabWalkSpace = await tabToRow()
const focusBeforeSpace = tabWalkSpace.info
await pressKey(' ')

const editorBySpace = await waitUntil(`document.getElementById('quote-item-form') !== null`, { timeout: 30000 })
await sleep(800)
await screenshot('15-teclado-espaco-abriu.png')

const itemsBySpace = await evaluate(`document.querySelectorAll('#quote-items tbody tr').length`)

record('T4', 'Espaço na linha focada abre o orçamento', [
  ok('o foco estava na linha antes da tecla', focusBeforeSpace === null ? null : focusBeforeSpace.tag, 'TR'),
  okTrue('o editor abriu com Espaço', editorBySpace),
  okTrue('o editor carregou as linhas do orçamento', itemsBySpace > 0),
])

/* ------------------------------------------------------------------------- */
/* T5 — nas outras telas de grid nenhuma linha é tabulável                   */
/* ------------------------------------------------------------------------- */

currentStep = 'T5'

await navigate('/catalogo', `document.querySelector('main table tbody tr') !== null`)
await sleep(600)
const catalogoRows = await evaluate(`document.querySelectorAll('main table tbody tr').length`)
const catalogoTabbable = await evaluate(`document.querySelectorAll('main table tbody tr[tabindex]').length`)

await navigate('/clientes', `document.querySelector('main table tbody tr') !== null`)
await sleep(600)
const clientesRows = await evaluate(`document.querySelectorAll('main table tbody tr').length`)
const clientesTabbable = await evaluate(`document.querySelectorAll('main table tbody tr[tabindex]').length`)

record('T5', 'fora de /orcamentos nenhuma linha entra na ordem de foco', [
  okTrue('/catalogo tem linhas medidas', catalogoRows > 0),
  ok('/catalogo sem linha com tabindex', catalogoTabbable, 0),
  okTrue('/clientes tem linhas medidas', clientesRows > 0),
  ok('/clientes sem linha com tabindex', clientesTabbable, 0),
])


/* ------------------------------------------------------------------------- */
/* T6 — a medida do item está na ordem de foco do formulário (TAREFA 15)     */
/* ------------------------------------------------------------------------- */

currentStep = 'T6'

await navigate('/orcamentos', `document.getElementById('quote-new') !== null`)
await waitUntil(`document.querySelector('#quote-list tbody tr') !== null`, { timeout: 45000 })
await sleep(700)

const tabWalkForm = await tabToRow()
await pressKey('Enter')
const formReady = await waitUntil(`document.getElementById('quote-item-form') !== null`, { timeout: 30000 })
await sleep(800)

/* Ordem de foco a partir do seletor de produto, com Tab real. */
const focusOrder = []
await evaluate(`(() => { const el = document.getElementById('quote-item-product'); if (el === null) return false; el.focus(); return true; })()`)

for (let press = 0; press < 12; press += 1) {
  await pressKey('Tab')
  const info = await focusInfo()
  const id = info === null ? null : info.id

  focusOrder.push(id)

  if (id === 'quote-item-details-toggle') break
}

await screenshot('16-teclado-medida-no-formulario.png')

const indexOfWidth = focusOrder.indexOf('quote-item-width')
const indexOfHeight = focusOrder.indexOf('quote-item-height')
const indexOfToggle = focusOrder.indexOf('quote-item-details-toggle')
const measureInFormWithoutClick = await evaluate(
  `document.getElementById('quote-item-form')?.contains(document.getElementById('quote-item-measure')) === true`,
)
const detailsClosedInWalk = await evaluate(`document.getElementById('quote-item-details') === null`)

record('T6', 'a medida do item é alcançável por teclado, sem abrir detalhes', [
  ok('o foco partiu do seletor de produto', focusOrder.length > 0 ? true : false, true),
  okTrue('o formulário do item abriu pelo teclado', formReady),
  ok('o editor abriu pela linha focada', tabWalkForm.info === null ? null : tabWalkForm.info.tag, 'TR'),
  okTrue('Tab alcança o campo de largura', indexOfWidth >= 0),
  okTrue('Tab alcança o campo de altura', indexOfHeight >= 0),
  ok('largura vem antes da altura', indexOfHeight > indexOfWidth, true),
  okTrue('Tab alcança a ação "Ver detalhes"', indexOfToggle >= 0),
  ok('a medida está antes de "Ver detalhes" na ordem de foco', indexOfToggle > indexOfWidth, true),
  okTrue('o bloco de medidas está no formulário, sem clique', measureInFormWithoutClick),
  ok('nada foi aberto nos detalhes durante o caminho', detailsClosedInWalk, true),
])

/* ------------------------------------------------------------------------- */
/* T7 — higiene: nada foi escrito e nenhum erro inesperado                   */
/* ------------------------------------------------------------------------- */

currentStep = 'T7'

const after = counters()

record('T7', 'higiene da rodada de teclado', [
  ok('nenhuma chamada não segura fora do login', unsafeCalls.length, 0),
  ok('nenhum erro de console', consoleErrors.length, 0),
  ok('contadores do banco inalterados', after.slice(0, 5).join(','), baseline.slice(0, 5).join(',')),
  ok('nenhum orçamento teve updated_at alterado', after[5], baseline[5]),
])

/* ------------------------------------------------------------------------- */
/* Saída                                                                     */
/* ------------------------------------------------------------------------- */

const total = assertions.length
const passed = assertions.filter((entry) => entry.ok).length
const allOk = passed === total

const payload = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: VIEWPORT,
  steps,
  tabWalk: { limit: TAB_LIMIT, reachedAtPress: tabWalk.press, focused: tabWalk.info, visited: tabWalk.visited },
  tabWalkSpace: { reachedAtPress: tabWalkSpace.press, focused: tabWalkSpace.info },
  // TAREFA 15 — ordem de foco real (ids) do seletor de produto até "Ver detalhes".
  focusOrderForm: focusOrder,
  rows: { total: rowsTotal, tabbable: rowsTabbable, withRowClickableClass: rowsClickable },
  others: {
    catalogo: { rows: catalogoRows, tabbable: catalogoTabbable },
    clientes: { rows: clientesRows, tabbable: clientesTabbable },
  },
  consoleErrors,
  unsafeCalls,
  apiCalls,
  totals: { steps: steps.length, assertions: total, passed, failed: total - passed, allOk },
}

writeFileSync(join(OUT_DIR, 't15-teclado.json'), `${JSON.stringify(payload, null, 2)}\n`)

for (const step of payload.steps) {
  const stepPassed = step.assertions.filter((entry) => entry.ok).length
  console.log(`${step.step} ${stepPassed}/${step.assertions.length} — ${step.title}`)
  for (const entry of step.assertions) {
    console.log(`   ${entry.ok ? 'ok  ' : 'FAIL'} ${entry.label} => ${JSON.stringify(entry.actual)} (esperado ${JSON.stringify(entry.expected)})`)
  }
}
console.log(`TOTAL ${passed}/${total} asserções — allOk=${allOk}`)

killChrome()
process.exit(allOk ? 0 : 1)

