/**
 * TAREFA 15 — rodada real da tela de **Orçamentos** reconstruída (Chrome
 * headless + CDP), no fluxo **lista → editor**.
 *
 * O que esta rodada prova:
 *  - a lista é o estado inicial (`#quote-list`) e a ação única é
 *    **Novo orçamento** (`#quote-new`);
 *  - "Novo orçamento" abre o formulário **sem gravar nada** (nenhum `POST`
 *    `/quotes` antes da primeira inclusão);
 *  - duas linhas são gravadas pelo produto: item de catálogo **4**
 *    (`HML04B-ACM`, configuração **570**) com `Q = 1,08 m²` e item **5**
 *    (`HML04B-LUM`, configuração **18**) com medida declarada na linha
 *    `1,5000 × 0,5000 m`;
 *  - o total exibido (`#quote-total`) é o que a **API** publicou — nenhum
 *    valor é calculado na tela;
 *  - TAREFA 15: a medida do item (`#quote-item-measure`, "Medidas (opcional)")
 *    fica no **próprio formulário**, logo abaixo de Produto, e é digitável sem
 *    abrir "Ver detalhes" — o painel de detalhes sobrou com a tabela de preço;
 *  - "Voltar para a lista" não grava nada, a lista mostra o orçamento e o
 *    clique na linha o reabre com as duas linhas;
 *  - o descarte pela confirmação inline (`#quote-discard` →
 *    `#quote-discard-confirm`) é o desfecho da rodada.
 *
 * Regras da rodada:
 *  - as âncoras de valor são **externas** (respostas da API e `SELECT`), nunca
 *    o que a tela devolve;
 *  - escrita só pelo produto: login, inclusão e descarte; a prévia
 *    (`POST /quotes/preview`) não persiste;
 *  - nenhuma credencial é impressa: o token fica no `localStorage`.
 *
 * Uso: `node gpros-t15-qa.mjs` → `t15-qa.json` + capturas neste diretório.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'
const PORT = 9401
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-t15-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/* Insumos fixos — conferidos por `SELECT` antes do navegador. */
const CONFIG4_ID = 570
const ITEM4_ID = 4
const CONFIG5_ID = 18
const ITEM5_ID = 5
const CUSTOMER_ID = 1

const QUANTITY_1 = '1.08'
const QUANTITY_2 = '1'
const WIDTH_2 = '1,5'
const HEIGHT_2 = '0,5'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/* Chrome configurado para a captura pedida pela tarefa (1600 × 913). */
const VIEWPORT = { width: 1600, height: 913 }

/* ------------------------------------------------------------------------- */
/* Banco DEV — somente leitura                                               */
/* ------------------------------------------------------------------------- */

function runMysql(sql) {
  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) throw new Error(`Falha no MySQL: ${result.stderr || 'sem detalhe'}`)

  return result.stdout.trim()
}

/** Leitura: só `SELECT` (a guarda aborta qualquer outra coisa). */
function db(sql) {
  if (!/^\s*SELECT/i.test(sql)) throw new Error(`Consulta não permitida: ${sql}`)

  return runMysql(sql)
}

function rows(sql) {
  const output = db(sql)

  return output === '' ? [] : output.split('\n').map((line) => line.split('\t'))
}

const scalar = (sql) => rows(sql)[0]?.[0] ?? null

const config4 = rows(
  `SELECT c.id, c.catalog_item_id, ci.code, ci.name, c.status, c.technical_sheet_version_id,`
    + ` c.width_m, c.height_m`
    + ` FROM quote_item_configurations c JOIN catalog_items ci ON ci.id = c.catalog_item_id`
    + ` WHERE c.id = ${CONFIG4_ID};`,
)[0] ?? null
const config5 = rows(
  `SELECT c.id, c.catalog_item_id, ci.code, ci.name, c.status, c.technical_sheet_version_id,`
    + ` c.width_m, c.height_m`
    + ` FROM quote_item_configurations c JOIN catalog_items ci ON ci.id = c.catalog_item_id`
    + ` WHERE c.id = ${CONFIG5_ID};`,
)[0] ?? null
const customerName = scalar(`SELECT name FROM customers WHERE id = ${CUSTOMER_ID};`)

const counterSql = 'SELECT (SELECT COUNT(*) FROM quotes), (SELECT COUNT(*) FROM quote_items),'
  + ' (SELECT COUNT(*) FROM quote_item_cost_snapshots), (SELECT COUNT(*) FROM quote_item_price_snapshots),'
  + ' (SELECT COUNT(*) FROM quote_item_configurations);'

const counters = () => {
  const [quotes, items, costSnapshots, priceSnapshots, configurations] = rows(counterSql)[0].map(Number)

  return { quotes, items, costSnapshots, priceSnapshots, configurations }
}

const baseline = counters()

console.log('Banco antes da rodada:', JSON.stringify({ baseline, config4, config5, customerName }))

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
let currentStep = 'boot'
const consoleErrors = []
const apiCalls = []
const unexpectedWrites = []
let apiSeq = 0
let interactions = 0
let clickCount = 0
let fillCount = 0

const EXPECTED_WRITE_RULES = [
  { method: 'POST', pattern: /\/api\/v1\/auth\/login$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes\/\d+\/items$/ },
  { method: 'PATCH', pattern: /\/api\/v1\/commercial\/quotes\/\d+\/discard$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes\/preview$/ },
]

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
    consoleErrors.push({
      step: currentStep,
      origin: 'log',
      text: message.params.entry.text,
      url: message.params.entry.url ?? null,
    })
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      origin: 'console',
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 400),
      url: null,
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const safe = ['GET', 'OPTIONS', 'HEAD'].includes(request.method)
    const isApi = request.url.includes('/api/v1/')

    if (isApi) {
      apiSeq += 1
      apiCalls.push({
        seq: apiSeq,
        step: currentStep,
        requestId,
        method: request.method,
        url: request.url,
        status: null,
        body: null,
      })
    }

    if (!safe && isApi) {
      const allowed = EXPECTED_WRITE_RULES.some((rule) => rule.method === request.method && rule.pattern.test(request.url))

      if (!allowed) unexpectedWrites.push({ step: currentStep, method: request.method, url: request.url })
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response } = message.params
    const entry = apiCalls.find((call) => call.requestId === requestId)

    if (entry) {
      entry.status = response.status
      entry.responseUrl = response.url
    }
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

async function screenshot(name, clip = null) {
  const shot = await send(
    'Page.captureScreenshot',
    clip === null ? { format: 'png' } : { format: 'png', clip: { ...clip, scale: 1 }, captureBeyondViewport: true },
    sessionId,
  )
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
}

/** Retângulo do elemento, para a captura recortada de um bloco específico. */
async function boxOf(selector) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.floor(rect.x)),
      y: Math.max(0, Math.floor(rect.y)),
      width: Math.ceil(rect.width),
      height: Math.ceil(rect.height),
    };
  })()`)
}

async function textOf(selector) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
  })()`)
}

async function exists(selector) {
  return evaluate(`document.querySelector(${q(selector)}) !== null`)
}

async function countOf(selector) {
  return evaluate(`document.querySelectorAll(${q(selector)}).length`)
}

async function click(selector) {
  clickCount += 1
  interactions += 1

  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('elemento ausente: ' + ${q(selector)});
    el.click();
    return true;
  })()`)
}

async function fill(selector, value) {
  fillCount += 1
  interactions += 1

  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('campo ausente: ' + ${q(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${q(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}

/** Texto do gatilho de um `SearchableSelect`: [rótulo, metadado]. */
async function triggerText(triggerId) {
  return evaluate(`(() => {
    const el = document.getElementById(${q(triggerId)});
    if (el === null) return null;
    return Array.from(el.querySelectorAll('span > span'))
      .map((part) => part.textContent.replace(/\\s+/g, ' ').trim());
  })()`)
}

/** Abre o `SearchableSelect`, digita o termo real e devolve as opções. */
async function searchOptions(triggerId, term) {
  const opened = await evaluate(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') === 'true'`)

  if (!opened) await click(`#${triggerId}`)

  const open = await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') === 'true'`)

  if (!open) throw new Error(`seletor não abriu: ${triggerId}`)

  await evaluate(`(() => {
    const trigger = document.getElementById(${q(triggerId)});
    const input = trigger.parentElement.querySelector('input[type="text"]');
    if (input === null) throw new Error('busca ausente em ${triggerId}');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${q(term)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return input.value;
  })()`)
  interactions += 1

  await sleep(450)

  return evaluate(`(() => Array.from(
    document.querySelectorAll('#${triggerId}-listbox [role="option"]')
  ).map((el) => ({
    id: el.id,
    label: (el.querySelector('span')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    description: (el.querySelectorAll('span')[1]?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    selected: el.getAttribute('aria-selected') === 'true',
  })))()`)
}

async function chooseOption(triggerId, optionId) {
  await click(`#${optionId}`)

  const closed = await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') !== 'true'`)
  if (!closed) throw new Error(`menu não fechou: ${triggerId}`)

  await sleep(250)
}

/** Cabeçalhos + linhas de um grid (o DataGrid renderiza `<table>`). */
async function readGrid(containerSelector) {
  return evaluate(`(() => {
    const container = document.querySelector(${q(containerSelector)});
    if (container === null) return null;
    const table = container.querySelector('table');
    if (table === null) return null;
    const headerLabels = Array.from(table.querySelectorAll('thead th'))
      .map((th) => th.textContent.replace(/\\s+/g, ' ').trim());
    const body = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.replace(/\\s+/g, ' ').trim())
    );
    return { headers: headerLabels, body };
  })()`)
}

/**
 * Número a partir de **texto pt-BR** ("R$ 1.238,10" → 1238.10) e também de
 * valor cru de API/banco ("296.254366" → 296.254366).
 */
const asNumber = (value) => {
  if (typeof value === 'number') return value

  const text = String(value ?? '').trim().replace(/[^0-9,.-]/g, '')

  if (text === '') return Number.NaN
  if (text.includes(',')) return Number(text.replace(/\./g, '').replace(',', '.'))
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ''))

  return Number(text)
}

const moneyEqual = (displayed, expected) => Math.abs(asNumber(displayed) - asNumber(expected)) < 0.005

/** Puxa o corpo de cada chamada de API concluída (JSON quando possível). */
async function pullBodies() {
  for (const call of apiCalls) {
    if (call.body !== null || call.status === null) continue

    try {
      const body = await send('Network.getResponseBody', { requestId: call.requestId }, sessionId)
      const raw = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body

      try {
        call.body = JSON.parse(raw)
      } catch {
        call.body = raw.slice(0, 2000)
      }
    } catch {
      call.body = { unavailable: true }
    }
  }
}

const callsOf = (method, urlPattern) =>
  apiCalls.filter((call) => call.method === method && urlPattern.test(call.url))

const lastCall = (method, urlPattern) => {
  const matches = callsOf(method, urlPattern)

  return matches.length === 0 ? null : matches[matches.length - 1]
}

const findings = []

function record(step, title, assertions) {
  const failed = assertions.filter((assertion) => !assertion.ok)
  findings.push({ step, title, assertions })
  console.log(`\n[${step}] ${title} — ${assertions.length - failed.length}/${assertions.length} OK`)
  failed.forEach((item) =>
    console.log(
      `  FALHOU: ${item.label} | atual=${JSON.stringify(item.actual)} esperado=${JSON.stringify(item.expected)}`,
    ),
  )
}

const ok = (label, actual, expected) => ({ label, ok: Object.is(actual, expected), actual, expected })
const okTrue = (label, actual) => ({ label, ok: actual === true, actual, expected: true })
const okMoney = (label, actual, expected) => ({ label, ok: moneyEqual(actual, expected), actual, expected })

/* ------------------------------------------------------------------------- */
/* Relatório — escrito também no `exit`, para não perder o que correu        */
/* ------------------------------------------------------------------------- */

const startedAt = new Date().toISOString()

/** Totais em objeto mutável: o relatório os lê mesmo se a rodada parar antes. */
const runTotals = { quoteId: null, screen: null, api: null, reopened: null, listRow: null }

let reportWritten = false

function writeReport(status) {
  mergeBodiesIntoReport()

  const failed = findings.flatMap((step) =>
    step.assertions.filter((assertion) => !assertion.ok).map((assertion) => ({ step: step.step, ...assertion })),
  )

  const report = {
    task: 'TAREFA-15',
    status,
    startedAt,
    finishedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    lastStep: currentStep,
    inputs: {
      config4: {
        id: CONFIG4_ID,
        catalogItemId: ITEM4_ID,
        code: config4?.[2] ?? null,
        name: config4?.[3] ?? null,
        status: config4?.[4] ?? null,
      },
      config5: {
        id: CONFIG5_ID,
        catalogItemId: ITEM5_ID,
        code: config5?.[2] ?? null,
        name: config5?.[3] ?? null,
        status: config5?.[4] ?? null,
      },
      customer: { id: CUSTOMER_ID, name: customerName },
      quantity1: QUANTITY_1,
      quantity2: QUANTITY_2,
      measure2: { width: WIDTH_2, height: HEIGHT_2 },
    },
    counters: { baseline, after: counters() },
    totals: runTotals,
    interactions: { clicks: clickCount, fills: fillCount, total: interactions },
    apiCalls: apiCalls.map((call) => ({
      seq: call.seq,
      step: call.step,
      method: call.method,
      url: call.url.replace(BASE_URL, ''),
      status: call.status,
    })),
    consoleErrors,
    unexpectedWrites,
    findings,
    failed,
  }

  writeFileSync(join(OUT_DIR, 't15-qa.json'), `${JSON.stringify(report, null, 2)}\n`)
  reportWritten = true

  return report
}

process.on('exit', () => {
  if (reportWritten) return

  try {
    writeReport('interrompido')
  } catch (error) {
    console.error('Falha ao gravar o relatório parcial:', error)
  }
})

/** O `pullBodies` é assíncrono; no `exit` só o que já veio é usado. */
function mergeBodiesIntoReport() {
  for (const call of apiCalls) {
    if (call.body !== null) continue
    call.body = { pending: true }
  }
}

/* ------------------------------------------------------------------------- */
/* S1 — login real                                                           */
/* ------------------------------------------------------------------------- */

currentStep = 'S1'

await navigate('/login', `document.getElementById('email') !== null`)
await fill('#email', email)
await fill('#password', password)
await click('form button[type="submit"]')

const loginLeft = await waitUntil(`window.location.pathname !== '/login'`, { timeout: 45000 })
await sleep(2200)

record('S1', 'Login real na aplicação', [
  okTrue('saiu de /login após autenticar', loginLeft),
  okTrue('sessão guardada no navegador', (await evaluate(`Boolean(window.localStorage.getItem('gpros_token'))`)) === true),
])

/* ------------------------------------------------------------------------- */
/* S2 — a lista é o estado inicial, com a ação única "Novo orçamento"        */
/* ------------------------------------------------------------------------- */

currentStep = 'S2'

const listStartedAt = Date.now()
await navigate('/orcamentos', `document.getElementById('quote-new') !== null`)
await waitUntil(`document.getElementById('quote-list') !== null`, { timeout: 45000 })
const listReady = await waitUntil(
  `document.querySelector('#quote-list table tbody tr') !== null`
    + ` || document.querySelector('#quote-list')?.textContent?.includes('nenhum') === true`,
  { timeout: 45000 },
)
const listReadyMs = Date.now() - listStartedAt
await sleep(600)
await screenshot('01-lista.png')

const listGrid = await readGrid('#quote-list')
const newLabel = await textOf('#quote-new')
const listNotes = {
  title: await textOf('#quote-list h2'),
  newLabel,
  footer: await textOf('.quote-list-footer'),
  count: await textOf('#quote-list-status').then(() => countOf('#quote-list tbody tr')),
}
const oldOpenDialog = await exists('#quote-open')
const oldCustomerInList = await exists('#quote-customer')

record('S2', 'lista primeiro: grid + ação única "Novo orçamento"', [
  okTrue('listagem de orçamentos carregou', listReady),
  okTrue('o grid da lista existe', listGrid !== null),
  ok('a lista é o estado inicial (editor ausente)', await exists('#quote-item-form'), false),
  okTrue('a ação "Novo orçamento" está no cabeçalho da página', (newLabel ?? '').includes('Novo orçamento')),
  ok('a abertura por diálogo (TAREFA 14) não existe mais', oldOpenDialog, false),
  ok('o cliente não é perguntado na lista (só no editor)', oldCustomerInList, false),
  okTrue('a lista tem filtro de situação', await exists('#quote-list-status')),
  okTrue('a lista tem busca', (await evaluate(`Boolean(document.querySelector('#quote-list input[type="search"], #quote-list input[type="text"]'))`)) === true),
  ok('tempo até a lista ficar utilizável (ms)', listReadyMs < 20000, true),
])

/* ------------------------------------------------------------------------- */
/* S3 — "Novo orçamento" abre o formulário SEM gravar                        */
/* ------------------------------------------------------------------------- */

currentStep = 'S3'

const newStartedAt = Date.now()
await click('#quote-new')
const editorReady = await waitUntil(`document.getElementById('quote-item-form') !== null`, { timeout: 30000 })
const editorReadyMs = Date.now() - newStartedAt
await sleep(600)
await screenshot('02-novo-orcamento.png')

const quotePostsAfterNew = callsOf('POST', /\/api\/v1\/commercial\/quotes$/).length
const focusedAfterNew = await evaluate(`document.activeElement?.id ?? null`)

record('S3', '"Novo orçamento" abre o formulário sem gravar no servidor', [
  okTrue('o formulário do produto apareceu', editorReady),
  ok('nenhum POST /quotes antes da primeira inclusão', quotePostsAfterNew, 0),
  ok('o editor não tem orçamento persistido ainda (título)', await textOf('#quote-editor h2'), 'Novo orçamento'),
  ok('o bloco de itens não aparece sem orçamento', await exists('#quote-items'), false),
  okTrue('o foco vai para o seletor de produto', focusedAfterNew === 'quote-item-product'),
  ok('tempo até o formulário (ms)', editorReadyMs < 15000, true),
])

/* ------------------------------------------------------------------------- */
/* S4 — cliente no editor                                                    */
/* ------------------------------------------------------------------------- */

currentStep = 'S4'

const customerOptions = await searchOptions('quote-customer', customerName ?? '')
const customerOption = customerOptions.find((option) => option.label.includes(customerName ?? '\u0000')) ?? null
if (customerOption === null) throw new Error(`cliente "${customerName}" não oferecido no editor`)
await chooseOption('quote-customer', customerOption.id)
await sleep(400)

record('S4', 'cliente escolhido no editor', [
  okTrue('cliente apareceu na lista do seletor', customerOption !== null),
  okTrue('cliente ficou selecionado no gatilho', (await triggerText('quote-customer')).join(' · ').includes(customerName)),
  ok('nenhuma gravação só por escolher cliente', callsOf('POST', /\/api\/v1\/commercial\/quotes$/).length, 0),
])

/* ------------------------------------------------------------------------- */
/* S5 — linha 1: ACM 4 com Q = 1,08 m²                                       */
/* ------------------------------------------------------------------------- */

currentStep = 'S5'

/**
 * Escolhe a configuração pelo id (o `SearchableSelect` numera as opções).
 *
 * T16: o texto da opção passou a ser `produto` + `medida · #id` — o **código
 * interno** deixou de aparecer no seletor, então a busca usa o nome do produto
 * (o que o vendedor vê) e a escolha continua sendo pelo id exato da opção.
 */
async function pickConfiguration(configId) {
  const term = configId === CONFIG4_ID ? (config4?.[3] ?? 'Placa') : (config5?.[3] ?? 'Letreiro')
  const options = await searchOptions('quote-item-product', term)
  const option = options.find((entry) => entry.id === `quote-item-product-listbox-option-${configId}`) ?? null
  if (option === null) throw new Error(`configuração ${configId} não oferecida entre ${options.length} opções`)
  await chooseOption('quote-item-product', option.id)

  return { options, option }
}

/**
 * Espera o valor do item virar dinheiro — a prévia roda no servidor e é a
 * única fonte do número (nada é calculado na tela).
 */
async function waitPreviewValue() {
  const ready = await waitUntil(
    `(() => {
      const el = document.getElementById('quote-item-value');
      if (el === null) return false;
      const text = (el.querySelector('strong')?.textContent ?? '').trim();
      return text.includes('R$');
    })()`,
    { timeout: 20000 },
  )

  return {
    ready,
    text: await evaluate(`(document.querySelector('#quote-item-value strong')?.textContent ?? '').trim()`),
  }
}

const line1StartedAt = Date.now()
const pick1 = await pickConfiguration(CONFIG4_ID)
await fill('#quote-item-quantity', QUANTITY_1)
const preview1 = await waitPreviewValue()
await screenshot('03-item-1-previa.png')

const previewCallsBefore1 = callsOf('POST', /\/api\/v1\/commercial\/quotes\/preview$/).length

await click('#quote-item-submit')
const row1 = await waitUntil(`document.querySelectorAll('#quote-items tbody tr').length >= 1`, { timeout: 45000 })
await sleep(900)
const line1Ms = Date.now() - line1StartedAt

await screenshot('04-item-1-adicionado.png')

const grid1 = await readGrid('#quote-items')
const quotePost1 = lastCall('POST', /\/api\/v1\/commercial\/quotes$/)
const itemPost1 = lastCall('POST', /\/api\/v1\/commercial\/quotes\/\d+\/items$/)

record('S5', `linha 1 — ${config4?.[3]} · Q = ${QUANTITY_1}`, [
  okTrue('o produto ACM foi oferecido na busca', pick1.options.length > 0),
  okTrue('a prévia do servidor devolveu valor', preview1.ready),
  okTrue('a prévia executou no servidor (nada local)', previewCallsBefore1 >= 1),
  okTrue('a linha entrou no grid', row1),
  okTrue('o orçamento foi criado na primeira inclusão', quotePost1 !== null && quotePost1.status === 201),
  okTrue('a inclusão respondeu 201', itemPost1 !== null && itemPost1.status === 201),
  ok('o editor passou a mostrar o número do orçamento', (await textOf('#quote-editor h2'))?.startsWith('Orçamento #'), true),
  ok('a linha mostra o produto do catálogo', grid1?.body?.[0]?.[0]?.includes(config4?.[3] ?? '\u0000'), true),
  ok('a linha mostra a quantidade digitada', asNumber(grid1?.body?.[0]?.[2]), asNumber(QUANTITY_1)),
])

/* ------------------------------------------------------------------------- */
/* S6 — linha 2: letreiro 5 com medida declarada 1,5 × 0,5 m                 */
/* ------------------------------------------------------------------------- */

currentStep = 'S6'

const line2StartedAt = Date.now()
const pick2 = await pickConfiguration(CONFIG5_ID)
await fill('#quote-item-quantity', QUANTITY_2)

/*
 * TAREFA 15 — a medida do item passou a viver no **próprio formulário**, logo
 * abaixo de Produto. A rodada prova as duas metades da mudança:
 *  1. largura/altura existem e são digitáveis **sem nenhum clique** (antes era
 *     preciso abrir "Ver detalhes");
 *  2. o painel de detalhes, quando aberto, tem **só** a tabela de preço — a
 *     medida não está mais lá dentro.
 */
const measureFieldsetId = 'quote-item-measure'
const measureWithoutClick = await exists('#quote-item-measure')
const measureLegend = await textOf('#quote-item-measure legend')
const measureFieldsVisible = await evaluate(`(() => {
  const form = document.getElementById('quote-item-form');
  const box = document.getElementById(${q(measureFieldsetId)});
  if (form === null || box === null) return false;
  const insideForm = form.contains(box);
  const rect = box.getBoundingClientRect();
  const width = document.getElementById('quote-item-width');
  const height = document.getElementById('quote-item-height');
  if (width === null || height === null) return false;
  const widthRect = width.getBoundingClientRect();
  return insideForm
    && rect.width > 0 && rect.height > 0
    && widthRect.width > 0 && widthRect.height > 0
    && !width.disabled && !height.disabled;
})()`)
const measureAboveDetails = await evaluate(`(() => {
  const box = document.getElementById(${q(measureFieldsetId)});
  const toggle = document.getElementById('quote-item-details-toggle');
  if (box === null || toggle === null) return false;
  return box.getBoundingClientRect().top < toggle.getBoundingClientRect().top;
})()`)
const detailsClosedBeforeMeasure = await exists('#quote-item-details')

await fill('#quote-item-width', WIDTH_2)
await fill('#quote-item-height', HEIGHT_2)
const preview2 = await waitPreviewValue()
await screenshot('05-item-2-medida.png')

const previewCallsBefore2 = callsOf('POST', /\/api\/v1\/commercial\/quotes\/preview$/).length

/* Detalhes: agora só a tabela de preço, e a medida continua fora dela. */
await click('#quote-item-details-toggle')
const detailsReady = await waitUntil(`document.getElementById('quote-item-details') !== null`, { timeout: 15000 })
const detailsText = (await textOf('#quote-item-details')) ?? ''
const detailsHasWidth = await evaluate(
  `document.querySelector('#quote-item-details #quote-item-width') !== null`,
)
const detailsHasHeight = await evaluate(
  `document.querySelector('#quote-item-details #quote-item-height') !== null`,
)
const measureStillInForm = await evaluate(
  `document.getElementById('quote-item-form')?.contains(document.getElementById('quote-item-measure')) === true`,
)
await screenshot('05b-item-2-detalhes.png')

await click('#quote-item-submit')
const row2 = await waitUntil(`document.querySelectorAll('#quote-items tbody tr').length >= 2`, { timeout: 45000 })
await sleep(900)
const line2Ms = Date.now() - line2StartedAt

await screenshot('06-item-2-adicionado.png')

const grid2 = await readGrid('#quote-items')
const itemPost2 = lastCall('POST', /\/api\/v1\/commercial\/quotes\/\d+\/items$/)

await pullBodies()

record('S6', `linha 2 — ${config5?.[3]} · ${WIDTH_2} × ${HEIGHT_2} m`, [
  okTrue('o letreiro foi oferecido na busca', pick2.options.length > 0),
  // TAREFA 15 — medida no formulário, sem clique.
  okTrue('o bloco de medidas existe sem abrir os detalhes', measureWithoutClick),
  ok('o bloco se chama "Medidas (opcional)"', measureLegend, 'Medidas (opcional)'),
  okTrue('largura e altura estão visíveis e habilitadas no formulário', measureFieldsVisible),
  okTrue('o bloco de medidas fica acima da ação "Ver detalhes"', measureAboveDetails),
  ok('os detalhes continuam fechados por padrão', detailsClosedBeforeMeasure, false),
  okTrue('a prévia da linha com medida devolveu valor', preview2.ready),
  okTrue('a prévia executou no servidor', previewCallsBefore2 >= 1),
  okTrue('a segunda linha entrou no grid', row2),
  okTrue('a inclusão respondeu 201', itemPost2 !== null && itemPost2.status === 201),
  ok('o grid tem duas linhas', grid2?.body?.length, 2),
  ok('a linha 2 mostra a medida declarada', grid2?.body?.[1]?.[1]?.includes('1,5'), true),
  ok('a API marcou a medida como declarada na linha', itemPost2?.body?.data?.item?.measure_source, 'line'),
  // TAREFA 15 — os detalhes ficaram só com a tabela de preço.
  okTrue('os detalhes abriram sob demanda', detailsReady),
  okTrue('os detalhes mostram a tabela de preço', detailsText.includes('Tabela de preço')),
  ok('os detalhes não têm mais o campo de largura', detailsHasWidth, false),
  ok('os detalhes não têm mais o campo de altura', detailsHasHeight, false),
  okTrue('a medida continua no formulário com os detalhes abertos', measureStillInForm),
])

/* ------------------------------------------------------------------------- */
/* S7 — total do orçamento = total publicado pela API                        */
/* ------------------------------------------------------------------------- */

currentStep = 'S7'

await pullBodies()

const quoteId = (() => {
  const created = quotePost1?.body?.data?.id ?? quotePost1?.body?.quote?.id ?? null

  return created === null ? null : Number(created)
})()

/** `storeItem` devolve `{ data: { quote, item } }`: o total final vem daí. */
const quoteFromApi = itemPost2?.body?.data?.quote ?? quotePost1?.body?.data ?? null
const totalOnScreen = await textOf('#quote-total')
const totalsNote = await textOf('#quote-total-block .form-hint')

runTotals.quoteId = quoteId
runTotals.screen = totalOnScreen
runTotals.api = quoteFromApi?.total ?? null

record('S7', 'total da tela é o total da API (nenhum recálculo)', [
  okTrue('o orçamento tem id', quoteId !== null),
  ok('o total na tela é o `total` da API', asNumber(totalOnScreen), asNumber(quoteFromApi?.total)),
  ok('o total não é zero', asNumber(totalOnScreen) > 0, true),
  ok('a nota diz que o total é do servidor', (totalsNote ?? '').includes('servidor'), true),
  ok('o bloco de total existe', await exists('#quote-total-block'), true),
])

const totalBox = await boxOf('#quote-total-block')
await screenshot('07-total.png', totalBox)

/* ------------------------------------------------------------------------- */
/* S8 — voltar para a lista e reabrir pela linha                             */
/* ------------------------------------------------------------------------- */

currentStep = 'S8'

await click('#quote-back-to-list')
const backToGrid = await waitUntil(`document.getElementById('quote-list') !== null`, { timeout: 30000 })
await sleep(1200)
await screenshot('08-voltar-para-lista.png')

const listAfter = await readGrid('#quote-list')
const listRow = listAfter?.body?.find((cells) => cells[0] === `#${quoteId}`) ?? null
const writesAtBack = callsOf('POST', /\/api\/v1\/commercial\/quotes$/).length + callsOf('POST', /\/api\/v1\/commercial\/quotes\/\d+\/items$/).length

record('S8', 'voltar para a lista não grava e a linha aparece', [
  okTrue('voltou para a lista', backToGrid),
  okTrue('o orçamento aparece na lista', listRow !== null),
  ok('a linha mostra a situação Em elaboração', listRow?.includes('Em elaboração'), true),
  okMoney('a linha mostra o mesmo total', listRow?.[3], quoteFromApi?.total),
  ok('nenhuma gravação ao voltar', writesAtBack, 3),
])

/* Reabrir pela linha: o mesmo orçamento, com as duas linhas. */
const reopenClick = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('#quote-list tbody tr'));
  const row = rows.find((tr) => (tr.textContent ?? '').includes('#${quoteId}'));
  if (row === undefined) return false;
  row.click();
  return true;
})()`)
clickCount += 1
interactions += 1

const reopened = await waitUntil(`document.querySelectorAll('#quote-items tbody tr').length === 2`, { timeout: 45000 })
await sleep(800)
await screenshot('09-reaberto-pela-lista.png')

const reopenedTotal = await textOf('#quote-total')
const reopenedGrid = await readGrid('#quote-items')

await pullBodies()
const showBody = lastCall('GET', new RegExp(`/api/v1/commercial/quotes/${quoteId}$`))?.body?.data ?? null

runTotals.reopened = reopenedTotal
runTotals.listRow = listRow ?? null

record('S9', 'reabrir pela linha devolve o mesmo orçamento com as duas linhas', [
  okTrue('a linha foi clicada', reopenClick),
  okTrue('o editor reabriu com duas linhas', reopened),
  okMoney('o total reaberto é o mesmo', reopenedTotal, quoteFromApi?.total),
  okMoney('a leitura do servidor confirma o total reaberto', reopenedTotal, showBody?.total),
  ok('o servidor devolve as duas linhas', showBody?.items?.length, 2),
  ok('as duas linhas continuam no grid', reopenedGrid?.body?.length, 2),
  ok('o orçamento reaberto é o mesmo id', (await textOf('#quote-editor h2')), `Orçamento #${quoteId}`),
])

/* ------------------------------------------------------------------------- */
/* S10 — descarte em dois passos, direto no editor                           */
/* ------------------------------------------------------------------------- */

currentStep = 'S10'

const patchesBeforeConfirm = callsOf('PATCH', /\/discard$/).length
await click('#quote-discard')
const confirmReady = await waitUntil(`document.getElementById('quote-discard-confirm') !== null`, { timeout: 15000 })
await sleep(350)
await screenshot('10-descarte-confirmacao.png')

const confirmText = await textOf('#quote-discard-text')
const patchesWithConfirmOpen = callsOf('PATCH', /\/discard$/).length

await click('#quote-discard-confirm')
const discarded = await waitUntil(`document.getElementById('quote-discarded-note') !== null`, { timeout: 45000 })
await sleep(1000)
await screenshot('11-orcamento-descartado.png')

await pullBodies()

const discardCall = lastCall('PATCH', /\/discard$/)
const totalAfterDiscard = await textOf('#quote-total')
const itemsAfterDiscard = await readGrid('#quote-items')

record('S10', 'descarte exige confirmação e encerra o orçamento', [
  okTrue('o botão de descarte abriu a confirmação', confirmReady),
  ok('nenhum PATCH só por abrir a confirmação', patchesWithConfirmOpen - patchesBeforeConfirm, 0),
  ok('a confirmação explica a consequência', (confirmText ?? '').includes('não aceita novos itens'), true),
  okTrue('o descarte foi aceito pelo servidor', discardCall !== null && discardCall.status === 200),
  okTrue('a tela passou a mostrar o aviso de somente leitura', discarded),
  ok('o aviso diz "somente leitura"', (await textOf('#quote-discarded-note'))?.includes('somente leitura'), true),
  ok('o formulário de produto saiu de cena', await exists('#quote-item-form'), false),
  ok('o botão de descarte não se repete', await exists('#quote-discard'), false),
  ok('as duas linhas continuam listadas', itemsAfterDiscard?.body?.length, 2),
  okMoney('o total do orçamento descartado não muda', totalAfterDiscard, quoteFromApi?.total),
])

/* ------------------------------------------------------------------------- */
/* S11 — higiene: banco idêntico ao esperado, sem escrita fora do produto    */
/* ------------------------------------------------------------------------- */

currentStep = 'S11'

await sleep(700)

const after = counters()
const delta = {
  quotes: after.quotes - baseline.quotes,
  items: after.items - baseline.items,
  costSnapshots: after.costSnapshots - baseline.costSnapshots,
  priceSnapshots: after.priceSnapshots - baseline.priceSnapshots,
  configurations: after.configurations - baseline.configurations,
}

const quoteRow = rows(`SELECT id, status, total FROM quotes WHERE id = ${quoteId};`)[0] ?? []
const itemRows = rows(
  `SELECT i.id, i.quote_item_configuration_id, s.quantity, i.width_m, i.height_m, p.total_price`
    + ` FROM quote_items i`
    + ` JOIN quote_item_cost_snapshots s ON s.id = i.quote_item_cost_snapshot_id`
    + ` JOIN quote_item_price_snapshots p ON p.id = i.quote_item_price_snapshot_id`
    + ` WHERE i.quote_id = ${quoteId} ORDER BY i.id;`,
)
const apiItems = quoteFromApi?.items ?? []

const allowedConsole = [/favicon/i, /React DevTools/i, /Download the React DevTools/i, /Warning:/i]
const realConsoleErrors = consoleErrors.filter(
  (entry) => !allowedConsole.some((rule) => rule.test(entry.text ?? '')),
)

const apiSummary = apiCalls.reduce((acc, call) => {
  const key = `${call.method} ${call.url.replace(/^https?:\/\/[^/]+/, '')}`
  acc[key] = (acc[key] ?? 0) + 1
  return acc
}, {})

record('S11', 'higiene da rodada: banco e rede', [
  ok('nenhuma escrita inesperada', unexpectedWrites.length, 0),
  ok('nenhum erro de console inesperado', realConsoleErrors.length, 0),
  ok('exatamente 1 orçamento criado', delta.quotes, 1),
  ok('exatamente 2 linhas criadas', delta.items, 2),
  ok('exatamente 2 custos congelados (1 por linha)', delta.costSnapshots, 2),
  ok('exatamente 2 preços congelados (1 por linha)', delta.priceSnapshots, 2),
  ok('nenhuma configuração de produto foi criada', delta.configurations, 0),
  ok('o orçamento está descartado no banco', quoteRow[1], 'discarded'),
  okMoney('o total do banco é o total que a tela mostrou', quoteRow[2], totalOnScreen),
  ok('a linha 1 gravou a quantidade que a API publicou', asNumber(itemRows[0]?.[2]), asNumber(apiItems[0]?.quantity)),
  ok('a linha 2 gravou a quantidade que a API publicou', asNumber(itemRows[1]?.[2]), asNumber(apiItems[1]?.quantity)),
  ok('a linha 1 não declara medida própria', itemRows[0]?.[3], 'NULL'),
  ok('a largura da linha 2 é a digitada', asNumber(itemRows[1]?.[3]), asNumber(WIDTH_2)),
  ok('a altura da linha 2 é a digitada', asNumber(itemRows[1]?.[4]), asNumber(HEIGHT_2)),
  okMoney(
    'a soma dos itens gravados é o total do orçamento',
    itemRows.reduce((sum, row) => sum + asNumber(row[5]), 0),
    quoteRow[2],
  ),
  okTrue('a prévia rodou no servidor (>= 2 chamadas)', callsOf('POST', /\/quotes\/preview$/).length >= 2),
])

/* ------------------------------------------------------------------------- */
/* Fecho                                                                     */
/* ------------------------------------------------------------------------- */

const report = writeReport('concluído')
const totalAssertions = findings.reduce((sum, step) => sum + step.assertions.length, 0)

console.log('\n================ TAREFA 15 — resumo ================')
console.log(`orçamento exercitado: #${quoteId}`)
console.log(`total na tela: ${runTotals.screen} | total da API: ${runTotals.api} | total reaberto: ${runTotals.reopened}`)
console.log(`cliques: ${clickCount} | preenchimentos: ${fillCount} | interações: ${interactions}`)
console.log(`asserções: ${totalAssertions - report.failed.length}/${totalAssertions}`)
console.log(`chamadas de API: ${JSON.stringify(apiSummary)}`)
console.log(`escritas inesperadas: ${unexpectedWrites.length} | erros de console inesperados: ${realConsoleErrors.length}`)
console.log(`contadores: ${JSON.stringify({ baseline, after, delta })}`)
console.log(`evidência: ${join(OUT_DIR, 't15-qa.json')}`)
console.log('====================================================')

if (report.failed.length > 0) {
  console.log('\nFalhas:')
  report.failed.forEach((item) =>
    console.log(`  [${item.step}] ${item.label} → atual=${JSON.stringify(item.actual)} esperado=${JSON.stringify(item.expected)}`),
  )
}

killChrome()
process.exitCode = report.failed.length > 0 ? 1 : 0
