/**
 * GRAF-BASE-04.C1.H01 — homologação integrada do motor de custo (DB → API → UI).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela; nenhuma resposta é interceptada ou simulada;
 *  - a expectativa vem de fora do produto: `h01-expected.json`, gerado por
 *    `gpros-base04c1h01-independent.mjs` a partir de SELECTs no MySQL;
 *  - toda chamada de custo é feita com o token da sessão real do navegador;
 *  - o painel é provocado pela tela (clique em "Calcular custo") e lido do DOM;
 *  - nada é escrito: contagens e `MAX(updated_at)` são comparadas antes/depois
 *    e qualquer requisição não-GET é contabilizada como violação.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'
const PORT = 9343
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-04c1h01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

mkdirSync(OUT_DIR, { recursive: true })

const expected = JSON.parse(readFileSync(join(OUT_DIR, 'h01-expected.json'), 'utf8'))
const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/** Snapshot somente leitura — prova de que a homologação não alterou dados. */
function dbSnapshot(label) {
  const sql = `
    SELECT
      (SELECT COUNT(*) FROM technical_sheets),
      (SELECT COUNT(*) FROM technical_sheet_versions),
      (SELECT COUNT(*) FROM technical_sheet_stages),
      (SELECT COUNT(*) FROM technical_sheet_stage_materials),
      (SELECT COUNT(*) FROM technical_sheet_stage_resources),
      (SELECT COUNT(*) FROM materials),
      (SELECT COUNT(*) FROM productive_resources),
      (SELECT IFNULL(MAX(updated_at), 'NULL') FROM technical_sheet_versions),
      (SELECT IFNULL(SUM(reference_cost), 0) FROM materials),
      (SELECT IFNULL(SUM(hourly_cost), 0) FROM productive_resources)
  `

  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(`Falha no snapshot: ${result.stderr || 'sem detalhe'}`)
  }

  const [row] = result.stdout.split('\n').filter((line) => line.length > 0).map((line) => line.split('\t'))

  return {
    label,
    at: new Date().toISOString(),
    sheets: Number(row[0]),
    versions: Number(row[1]),
    stages: Number(row[2]),
    stageMaterials: Number(row[3]),
    stageResources: Number(row[4]),
    materials: Number(row[5]),
    resources: Number(row[6]),
    versionsMaxUpdatedAt: row[7],
    materialsCostSum: row[8],
    resourcesCostSum: row[9],
  }
}

const snapshotBefore = dbSnapshot('antes')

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
let currentStep = 'boot'
const consoleErrors = []
const apiCalls = []
const unexpectedWrites = []
let sessionId = null

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    if (message.error) {
      entry.reject(new Error(`${message.error.message} (${JSON.stringify(message.error.data ?? {})})`))
    } else {
      entry.resolve(message.result)
    }
    return
  }

  listeners.forEach((listener) => listener(message))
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

listeners.push((message) => {
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request } = message.params
    const record = { step: currentStep, method: request.method, url: request.url }

    apiCalls.push(record)

    if (!['GET', 'OPTIONS', 'HEAD'].includes(request.method)
      && request.url.includes('/api/')
      && !request.url.includes('/auth/login')) {
      unexpectedWrites.push(record)
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { response } = message.params
    if (response.status >= 400 && response.url.includes('/api/')) {
      apiCalls.push({ step: currentStep, method: 'RESPONSE', url: response.url, status: response.status })
    }
  }
})

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
sessionId = attached.sessionId

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text} :: ${expression.slice(0, 140)}`)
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

async function navigate(path, readyExpression, { settle = 1200 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 30000 }) : true

  if (!ready) {
    throw new Error(`Tela não ficou pronta em ${path} (aguardando ${readyExpression}) [passo: ${currentStep}]`)
  }

  await sleep(settle)
  return ready
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  return name
}

async function click(selector) {
  await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('elemento ausente: ' + ${JSON.stringify(selector)});
    el.scrollIntoView({ block: 'center' });
    el.click();
    return true;
  })()`)
  await sleep(400)
}

/** Escreve no input pelo setter nativo, para o React ver o evento `input`. */
async function fillQuantity(value) {
  const written = await evaluate(`(() => {
    const el = document.querySelector('#cost-quantity');
    if (!el) throw new Error('campo de quantidade ausente');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
  await sleep(150)
  return written
}

/** Chamada real do endpoint de custo, com o token da sessão logada. */
async function callCost(sheetId, versionId, quantity) {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const url = '/api/v1/technical-sheets/${sheetId}/versions/${versionId}/cost?quantity=' + encodeURIComponent(${JSON.stringify(quantity)});
    const response = await fetch(url, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    const text = await response.text();
    let body = null;
    try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 400) }; }
    return { url, status: response.status, body };
  })()`)
}

// --- Leitura e registro ----------------------------------------------------
const checks = {}
let assertionCount = 0
let assertionTotal = 0
const screenshots = []

function record(key, title, assertions) {
  assertions.forEach((item) => {
    assertionTotal += 1
    if (item.ok) assertionCount += 1
  })

  checks[key] = {
    title,
    passed: assertions.every((item) => item.ok),
    assertions: assertions.map((item) => ({
      label: item.label,
      ok: Boolean(item.ok),
      actual: item.actual ?? null,
      expected: item.expected ?? null,
    })),
  }

  const failed = assertions.filter((item) => !item.ok)
  console.log(`${failed.length === 0 ? 'OK  ' : 'FALHA'} ${key} — ${title} (${assertions.length - failed.length}/${assertions.length})`)
  failed.forEach((item) => console.log(`      · ${item.label} :: ${JSON.stringify(item.actual)}`))
}

const shot = async (name) => {
  screenshots.push(await screenshot(name))
}

const normalize = (value) => (value ?? '').replace(/\s+/g, ' ').replace(/[\u201c\u201d]/g, '"').trim()

const PANEL_STATE = `(() => {
  const panel = document.querySelector('#cost-estimated');
  const text = (selector) => (document.querySelector(selector)?.textContent) || null;
  return {
    hasPanel: !!panel,
    badge: ((panel?.querySelector('.badge')?.textContent) || '').trim() || null,
    quantityLabel: text('#cost-estimated label[for="cost-quantity"]'),
    quantityValue: document.querySelector('#cost-quantity')?.value ?? null,
    idle: text('#cost-idle'),
    error: text('#cost-error'),
    blockers: text('#cost-blockers'),
    blockerItems: document.querySelectorAll('#cost-blockers li').length,
    blockerTexts: [...document.querySelectorAll('#cost-blockers li')].map((el) => el.textContent || ''),
    hint: text('#cost-blockers-hint'),
    readinessGate: text('#cost-readiness-gate'),
    hasTotals: !!document.querySelector('#cost-totals'),
    total: text('#cost-total'),
  };
})()`

const readPanel = () => evaluate(PANEL_STATE)

// --- Login real pela tela -------------------------------------------------
currentStep = 'login'
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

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
const login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
}
await sleep(2000)

if (!login.loggedIn || !login.hasToken) {
  throw new Error(`Login real falhou: ${JSON.stringify(login)}`)
}

// --- M1: matriz da API (resposta real, sem mock) --------------------------
currentStep = 'm1-api'
const apiResults = []

for (const version of expected.versions) {
  const quantity = String(Number(version.baseQuantity) || 1)
  const response = await callCost(version.sheetId, version.versionId, quantity)
  const body = response.body ?? {}
  const blockers = body?.errors?.calculation_blockers ?? []

  apiResults.push({
    versionId: version.versionId,
    sheetId: version.sheetId,
    sheetName: version.sheetName,
    version: version.version,
    versionStatus: version.status,
    sheetDeleted: version.sheetDeleted,
    quantity,
    httpStatus: response.status,
    envelopeCode: body?.code ?? null,
    envelopeMessage: body?.message ?? null,
    blockerCodes: blockers.map((item) => item.code),
    blockerMessages: blockers.map((item) => item.message),
    blockerPaths: blockers.map((item) => item.path),
    hasCalculatedResult: Boolean(body?.data),
  })
}

const sortedCodes = (codes) => [...codes].sort().join('|')

const matrixAssertions = apiResults.flatMap((item) => {
  const reference = expected.versions.find((version) => version.versionId === item.versionId)

  return [
    {
      label: `#${item.versionId} (ficha ${item.sheetId} v${item.version}) HTTP ${reference.expectedHttpStatus}`,
      ok: item.httpStatus === reference.expectedHttpStatus,
      actual: item.httpStatus,
      expected: reference.expectedHttpStatus,
    },
    {
      label: `#${item.versionId} bloqueios idênticos à expectativa independente`,
      ok: sortedCodes(item.blockerCodes) === sortedCodes(reference.expectedBlockerCodes),
      actual: item.blockerCodes,
      expected: reference.expectedBlockerCodes,
    },
  ]
})

record('m1', 'M1 — matriz da API: status e bloqueios conferem com a reimplementação independente', [
  ...matrixAssertions,
  { label: 'nenhuma versão produziu resultado calculado', ok: apiResults.every((item) => !item.hasCalculatedResult), actual: apiResults.filter((item) => item.hasCalculatedResult).length },
  {
    label: 'ficha descartada responde 404 (isolamento por soft delete)',
    ok: apiResults.filter((item) => item.sheetDeleted).every((item) => item.httpStatus === 404),
    actual: apiResults.filter((item) => item.sheetDeleted).map((item) => `${item.versionId}:${item.httpStatus}`),
  },
])

// --- M2: D-5 — somente versão ativa é precificada (409) -------------------
currentStep = 'm2-d5'
const drafts = apiResults.filter((item) => item.versionStatus !== 'active' && !item.sheetDeleted)
const draftReference = expected.versions.find((version) => version.status !== 'active' && !version.sheetDeleted)
const draftDetail = await callCost(draftReference.sheetId, draftReference.versionId, '1')

record('m2', 'M2 — D-5: versão não ativa responde 409 (conflito de estado), nunca número', [
  { label: 'há versões não ativas na base', ok: drafts.length > 0, actual: drafts.map((item) => item.versionId) },
  { label: 'todas responderam 409', ok: drafts.every((item) => item.httpStatus === 409), actual: drafts.map((item) => `${item.versionId}:${item.httpStatus}`) },
  { label: 'envelope traz code version.not_active', ok: drafts.every((item) => item.envelopeCode === 'version.not_active'), actual: drafts.map((item) => item.envelopeCode) },
  { label: 'sem lista de pendências de cálculo no 409', ok: drafts.every((item) => item.blockerCodes.length === 0), actual: drafts.map((item) => item.blockerCodes.length) },
  {
    label: 'errors.status preenchido (contrato do conflito)',
    ok: Array.isArray(draftDetail.body?.errors?.status) && draftDetail.body.errors.status.length > 0,
    actual: draftDetail.body?.errors?.status ?? null,
  },
  { label: 'mensagem do conflito nameia versão ativa', ok: /somente versões ativas/i.test(draftDetail.body?.message ?? ''), actual: draftDetail.body?.message ?? null },
])

// --- M3: validação de quantidade não consome o motor ----------------------
currentStep = 'm3-quantity'
const activeReference = expected.activeVersions[0]
const zeroQuantity = await callCost(activeReference.sheetId, activeReference.versionId, '0')

record('m3', 'M3 — quantidade inválida é 422 de formulário, sem lista de pendências de custo', [
  { label: 'HTTP 422', ok: zeroQuantity.status === 422, actual: zeroQuantity.status },
  { label: 'erro no campo quantity', ok: /maior que zero/i.test(JSON.stringify(zeroQuantity.body?.errors?.quantity ?? '')), actual: zeroQuantity.body?.errors?.quantity ?? null },
  { label: 'não é o envelope de bloqueio de cálculo', ok: zeroQuantity.body?.code !== 'cost.blocked', actual: zeroQuantity.body?.code ?? null },
  { label: 'sem calculation_blockers', ok: !zeroQuantity.body?.errors?.calculation_blockers, actual: Boolean(zeroQuantity.body?.errors?.calculation_blockers) },
])

// --- U1: painel real por ficha ativa (DOM × API × expectativa) ------------
const uiResults = []

for (const version of expected.activeVersions) {
  const step = `u1-ficha-${version.sheetId}`
  currentStep = step

  await navigate(
    `/fichas-tecnicas/${version.sheetId}?tab=visao-geral`,
    '!!document.querySelector("#cost-estimated")',
  )

  const idle = await readPanel()
  const typed = await fillQuantity('1')
  await click('#cost-calculate')

  const shown = await waitUntil('!!document.querySelector("#cost-blockers")', { timeout: 20000 })
  const panel = await readPanel()
  const api = apiResults.find((item) => item.versionId === version.versionId)
  const costRequests = apiCalls.filter(
    (item) => item.step === step && item.method === 'GET' && item.url.includes('/cost'),
  )

  await shot(`ui-ficha-${version.sheetId}-bloqueio.png`)

  const uiResult = {
    sheetId: version.sheetId,
    sheetName: version.sheetName,
    versionId: version.versionId,
    version: version.version,
    quantityTyped: typed,
    badge: idle.badge,
    quantityInitial: idle.quantityValue,
    blockersShown: shown,
    blockerItems: panel.blockerItems,
    expectedBlockers: version.blockers.length,
    apiBlockers: api.blockerCodes.length,
    blockerTexts: panel.blockerTexts.map(normalize),
    error: normalize(panel.error),
    hint: normalize(panel.hint),
    readinessGate: normalize(panel.readinessGate),
    hasTotals: panel.hasTotals,
    costRequests: costRequests.length,
  }

  uiResults.push(uiResult)

  const apiMessagesCovered = (api.blockerMessages ?? []).every(
    (message) => normalize(panel.blockers).includes(normalize(message)),
  )

  record(`u1-ficha-${version.sheetId}`, `U1 — ficha ${version.sheetId} (v${version.version}): painel reproduz o bloqueio real do motor`, [
    { label: 'painel presente na Visão geral', ok: panel.hasPanel, actual: panel.hasPanel },
    {
      label: 'painel declara a versão ativa que precifica',
      ok: new RegExp(`v${version.version} · versão (em foco|ativa)`, 'i').test(idle.badge ?? ''),
      actual: idle.badge,
    },
    { label: 'quantidade aceita pelo campo', ok: typed === '1', actual: typed },
    { label: 'lista de pendências exibida', ok: shown, actual: shown },
    {
      label: 'quantidade de pendências exibidas = expectativa independente',
      ok: panel.blockerItems === version.blockers.length,
      actual: panel.blockerItems,
      expected: version.blockers.length,
    },
    {
      label: 'quantidade de pendências exibidas = resposta da API',
      ok: panel.blockerItems === (api.blockerCodes ?? []).length,
      actual: panel.blockerItems,
      expected: (api.blockerCodes ?? []).length,
    },
    { label: 'todas as mensagens da API aparecem na tela', ok: apiMessagesCovered, actual: apiMessagesCovered },
    {
      label: 'mensagem de bloqueio do motor',
      ok: /não está pronta para o cálculo de custo|não pode ser estimado enquanto houver material ou recurso com custo zero/i.test(panel.error ?? ''),
      actual: normalize(panel.error).slice(0, 160),
    },
    { label: 'nenhum total inventado na tela', ok: panel.hasTotals === false, actual: panel.hasTotals },
    { label: 'uma única chamada de custo por cálculo', ok: costRequests.length === 1, actual: costRequests.length },
  ])
}

// --- R1: leitura somente — nada foi gravado -------------------------------
currentStep = 'r1-readonly'
const snapshotAfter = dbSnapshot('depois')

const sameSnapshot = ['sheets', 'versions', 'stages', 'stageMaterials', 'stageResources', 'materials', 'resources', 'versionsMaxUpdatedAt', 'materialsCostSum', 'resourcesCostSum']
  .every((key) => snapshotBefore[key] === snapshotAfter[key])

record('r1', 'R1 — homologação sem escrita: contagens, custos e MAX(updated_at) intactos', [
  { label: 'snapshot do banco idêntico antes/depois', ok: sameSnapshot, actual: sameSnapshot },
  { label: 'nenhuma requisição não-GET em /api', ok: unexpectedWrites.length === 0, actual: unexpectedWrites },
  {
    label: 'erros de console são apenas os 4xx esperados do /cost',
    ok: consoleErrors.every((entry) => /cost|technical-sheets|422|Failed to load resource/i.test(entry.text)),
    actual: consoleErrors,
  },
])

// --- Consolidação --------------------------------------------------------
const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  expectationSource: 'h01-expected.json (reimplementação independente sobre SELECTs no MySQL)',
  login,
  activeVersions: expected.activeVersions.length,
  draftVersions: expected.versions.length - expected.activeVersions.length,
  snapshotBefore,
  snapshotAfter,
  apiResults,
  uiResults,
  checks,
  assertionCount,
  assertionTotal,
  consoleErrors,
  unexpectedWrites,
  costCalls: apiCalls.filter((item) => item.url.includes('/cost') && item.method === 'GET').length,
  screenshots,
  verdict: Object.values(checks).every((check) => check.passed) ? 'APROVADO' : 'DIVERGENTE',
  engineProducedNumbers: apiResults.some((item) => item.hasCalculatedResult),
}

writeFileSync(join(OUT_DIR, 'h01-qa.json'), `${JSON.stringify(summary, null, 2)}\n`)

console.log('')
console.log(`Verificações: ${Object.values(checks).filter((check) => check.passed).length}/${Object.keys(checks).length}`)
console.log(`Asserções: ${assertionCount}/${assertionTotal}`)
console.log(`Chamadas GET /cost: ${summary.costCalls}`)
console.log(`Escritas inesperadas: ${unexpectedWrites.length}`)
console.log(`Resultado do motor produziu números? ${summary.engineProducedNumbers}`)
console.log(`Veredito: ${summary.verdict}`)

chrome.kill('SIGTERM')
process.exit(summary.verdict === 'APROVADO' ? 0 : 1)




