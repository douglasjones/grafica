/**
 * GRAF-BASE-04.C1.H02 — homologação numérica do motor de custo (banco → API → UI).
 *
 * Diferença central em relação ao H01: aqui há **aritmética real a conferir**.
 * Para isso o único material da versão ativa da ficha #30 recebe um
 * `reference_cost` positivo temporário, e o roteiro confere:
 *
 *  - a expectativa externa (`h02-expected.json`, gerada por
 *    `gpros-base04c1h02-independent.mjs` a partir de SELECTs no MySQL);
 *  - a resposta real da API para **três quantidades** (lote base, abaixo do lote
 *    e acima do lote não múltipla — esta última prova o D-3 com 3 lotes);
 *  - os números que a tela apresenta, digitando a quantidade e clicando;
 *  - o retorno do bloqueio D-2 e a igualdade da linha do material após a
 *    restauração, além de provar que nenhum outro dado mudou.
 *
 * Regras: nenhuma resposta é interceptada; só o utilitário
 * `gpros-base04c1h02-cost.mjs` escreve, e apenas a coluna `reference_cost` do
 * material #2 — tudo o mais é GET. A restauração acontece em `finally`.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const COST_TOOL = join(OUT_DIR, 'gpros-base04c1h02-cost.mjs')
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'
const PORT = 9344
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-04c1h02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

mkdirSync(OUT_DIR, { recursive: true })

const expected = JSON.parse(readFileSync(join(OUT_DIR, 'h02-expected.json'), 'utf8'))
const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

if (!expected.testCost || !expected.numeric.ready || expected.numeric.quantities.length !== 3) {
  throw new Error('h02-expected.json sem expectativa numérica: rode o roteiro independente com --cost=<valor>.')
}

const TEST_COST = expected.testCost
const SHEET_ID = expected.target.sheetId
const VERSION_ID = expected.target.versionId
const MATERIAL_ID = expected.target.material.id

/** SELECT com guarda — este roteiro só lê o banco. */
function query(sql) {
  if (!/^\s*select\b/i.test(sql)) {
    throw new Error('Consulta recusada: apenas SELECT nesta conferência.')
  }

  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql --default-character-set=utf8mb4 -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(`Falha no MySQL: ${result.stderr || 'sem detalhe'}`)
  }

  return result.stdout.split('\n').filter((line) => line.length > 0).map((line) => line.split('\t'))
}

/** Snapshot amplo: prova que nada além do custo temporário foi tocado. */
function dbSnapshot(label) {
  const [row] = query(`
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
      (SELECT IFNULL(SUM(hourly_cost), 0) FROM productive_resources),
      (SELECT IFNULL(MAX(updated_at), 'NULL') FROM technical_sheet_stage_materials)
  `)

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
    stageMaterialsMaxUpdatedAt: row[10],
  }
}

const materialCost = () => {
  const [row] = query(`SELECT reference_cost FROM materials WHERE id = ${MATERIAL_ID}`)

  return row ? row[0] : null
}

/** Linha completa do material, coluna a coluna (comparada com o snapshot). */
function materialRow() {
  const columns = Object.keys(expected.target.material)
  const rows = query(`SELECT ${columns.join(', ')} FROM materials WHERE id = ${MATERIAL_ID}`)

  if (rows.length === 0) return null

  return Object.fromEntries(columns.map((column, index) => [column, rows[0][index]]))
}

const snapshotBefore = dbSnapshot('antes')

/** Utilitário de custo (única escrita autorizada). */
function runCostTool(args) {
  const result = spawnSync('node', [COST_TOOL, ...args], { encoding: 'utf8' })

  return { code: result.status, stdout: (result.stdout ?? '').trim(), stderr: (result.stderr ?? '').trim() }
}

const stateSnapshot = () => JSON.parse(readFileSync(join(OUT_DIR, 'h02-cost-change.json'), 'utf8'))

// --- Chrome headless + CDP --------------------------------------------------
const CHROME_ARGS = [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1600,1000',
  'about:blank',
]

const chrome = spawn(CHROME, CHROME_ARGS, { stdio: ['ignore', 'ignore', 'pipe'] })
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

async function evaluate(expression, awaitPromise = false) {
  const result = await send(
    'Runtime.evaluate',
    { expression, returnByValue: true, awaitPromise, userGesture: true },
    sessionId,
  )

  if (result.exceptionDetails) {
    throw new Error(`Erro na página: ${result.exceptionDetails.text} ${result.exceptionDetails.exception?.description ?? ''}`)
  }

  return result.result.value
}

async function waitUntil(expression, { timeout = 20000, interval = 150, label = expression } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true
    await sleep(interval)
  }

  throw new Error(`Tempo esgotado aguardando: ${label}`)
}

async function navigate(path, readyExpression, { settle = 600, timeout = 40000 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  await waitUntil(readyExpression, { timeout, label: `${path} pronto` })
  await sleep(settle)
}

async function screenshot(name) {
  const result = await send(
    'Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: false },
    sessionId,
  )
  writeFileSync(join(OUT_DIR, name), Buffer.from(result.data, 'base64'))
}

/** O painel de custo fica abaixo da dobra: a captura rola até o bloco. */
async function screenshotAt(name, selector) {
  await evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)})
    if (!node) return false
    node.scrollIntoView({ block: 'start' })
    return true
  })()`)
  await sleep(400)
  await screenshot(name)
}

const COST_URL = '/fichas-tecnicas'
const PANEL_READY = '!!document.querySelector("#cost-estimated")'

async function openPanel() {
  await navigate(`${COST_URL}/${SHEET_ID}?tab=visao-geral&version=${VERSION_ID}`, PANEL_READY, { settle: 1200 })

  /**
   * O painel não tem seletor de versão: a versão em foco vem do cabeçalho da
   * ficha (aba/`?version=`). O selo prova qual versão o painel vai calcular
   * antes de qualquer clique.
   */
  return evaluate(`(() => {
    const badge = document.querySelector('#cost-estimated .form-card-header .badge')
    return {
      badge: badge ? badge.textContent.trim().replace(/\\s+/g, ' ') : null,
      readiness: document.querySelector('#cost-readiness-gate')?.textContent.trim() ?? null,
    }
  })()`)
}

/** Digita a quantidade e clica em "Calcular custo", sem interceptar nada. */
async function calculateInUi(quantity, expectedLabel = null) {
  await evaluate(`(() => {
    const panel = document.querySelector('#cost-estimated')
    const input = panel.querySelector('input[type="text"], input[type="number"], input:not([type])')
    if (!input) return false
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, ${JSON.stringify(String(quantity))})
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)

  const clicked = await evaluate(`(() => {
    const panel = document.querySelector('#cost-estimated')
    const button = [...panel.querySelectorAll('button')].find((item) => /calcular custo|calculando/i.test(item.textContent))
    if (!button) return false
    button.click()
    return true
  })()`)

  if (!clicked) throw new Error('Botão "Calcular custo" não encontrado')

  /**
   * Trocar só a quantidade mantém o resultado anterior na tela: a convergência é
   * provada pela quantidade calculada exibida, nunca por um `sleep` genérico.
   */
  const ready = expectedLabel === null
    ? '!!document.querySelector("#cost-totals") || !!document.querySelector("#cost-error")'
    : `(() => {
        const node = document.querySelector('#cost-quantity-result')
        return (node !== null && node.textContent.trim() === ${JSON.stringify(expectedLabel)})
          || !!document.querySelector('#cost-error')
      })()`

  await waitUntil(ready, { timeout: 25000, label: `resultado de custo para ${quantity}` })

  await sleep(350)

  return readPanel()
}

/** Lê o que a tela mostra (somente texto já renderizado). */
async function readPanel() {
  return evaluate(`(() => {
    const text = (selector) => document.querySelector(selector)?.textContent?.trim() ?? null
    const strongs = [...document.querySelectorAll('#cost-totals strong')].map((item) => item.textContent.trim())
    const rows = (selector) => [...document.querySelectorAll(selector + ' tbody tr')].map(
      (row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent.trim().replace(/\\s+/g, ' ')),
    )

    return {
      error: text('#cost-error'),
      hasTotals: !!document.querySelector('#cost-totals'),
      totals: strongs,
      total: text('#cost-total'),
      unit: text('#cost-unit'),
      setupBatches: text('#cost-setup-batches'),
      quantityResult: text('#cost-quantity-result'),
      blockersHeading: (() => {
        const node = document.querySelector('#cost-blockers h4')
        return node ? node.textContent.trim().replace(/\\s+/g, ' ') : null
      })(),
      blockerHints: [...document.querySelectorAll('#cost-blockers li')].map(
        (item) => item.textContent.trim().replace(/\\s+/g, ' '),
      ),
      blockersHint: text('#cost-blockers-hint'),
      stageRows: rows('#cost-stages'),
      materialRows: rows('#cost-materials'),
      resourceRows: rows('#cost-resources'),
    }
  })()`)
}

/** Chamada real à API com o token da sessão logada (sem mock). */
async function callCost(quantity) {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token')
    const response = await fetch(
      '/api/v1/technical-sheets/${SHEET_ID}/versions/${VERSION_ID}/cost?quantity=' + ${JSON.stringify(String(quantity))},
      { headers: { Accept: 'application/json', Authorization: 'Bearer ' + token } },
    )
    let body = null
    try { body = await response.json() } catch { body = null }
    return { status: response.status, body }
  })()`, true)
}

// --- Comparação recursiva (esperado ⊆ resposta real) ------------------------
/**
 * A expectativa independente descreve só os campos que o motor calcula; a API
 * devolve rótulos e metadados extras. Comparar por subconjunto verifica cada
 * número previsto **sem** depender de campos de apresentação.
 */
function compareSubset(expectedValue, actualValue, path = '', diffs = []) {
  if (Array.isArray(expectedValue)) {
    if (!Array.isArray(actualValue)) {
      diffs.push({ path, expected: expectedValue, actual: actualValue })
      return diffs
    }

    if (expectedValue.length !== actualValue.length) {
      diffs.push({ path: `${path}.length`, expected: expectedValue.length, actual: actualValue.length })
    }

    expectedValue.slice(0, actualValue.length).forEach((item, index) => {
      compareSubset(item, actualValue[index], `${path}[${index}]`, diffs)
    })

    return diffs
  }

  if (expectedValue !== null && typeof expectedValue === 'object') {
    if (actualValue === null || typeof actualValue !== 'object') {
      diffs.push({ path, expected: expectedValue, actual: actualValue })
      return diffs
    }

    Object.entries(expectedValue).forEach(([key, value]) => {
      if (!(key in actualValue)) {
        diffs.push({ path: `${path}.${key}`, expected: value, actual: undefined })
        return
      }

      compareSubset(value, actualValue[key], `${path}.${key}`, diffs)
    })

    return diffs
  }

  if (expectedValue !== actualValue) {
    diffs.push({ path, expected: expectedValue, actual: actualValue })
  }

  return diffs
}

// --- Formatação espelhada da UI (Intl pt-BR, igual a technicalSheetService) --
const formatters = {
  money: new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }),
  quantity: new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 6 }),
  minutes: new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 4 }),
}

const money = (value) => `R$ ${formatters.money.format(Number(value))}`
const qty = (value) => formatters.quantity.format(Number(value))
const minutes = (value) => formatters.minutes.format(Number(value))
/** Célula de grid: `DataGrid` recebe o número já formatado, sem o prefixo `R$`. */
const cellMoney = (value) => formatters.money.format(Number(value))

/** O que a tela deve mostrar para uma quantidade, derivado da expectativa. */
function uiExpectation(item) {
  const stage = item.stages[0]
  const material = stage.materials[0]
  const resource = stage.resources[0]

  return {
    total: money(item.totals.total),
    unit: money(item.totals.unit_cost),
    materials: money(item.totals.materials),
    time: money(item.totals.time),
    setup: money(item.totals.setup),
    outsourced: money(item.totals.outsourced),
    setupBatches: String(item.setup_batches),
    quantityResult: `${qty(item.quantity)} Milheiro`,
    totalsBar: [
      money(item.totals.total),
      money(item.totals.unit_cost),
      money(item.totals.materials),
      money(item.totals.time),
      money(item.totals.setup),
      money(item.totals.outsourced),
      String(item.setup_batches),
      `${qty(item.quantity)} Milheiro`,
    ],
    stage: {
      label: stage.label,
      totalMinutes: minutes(stage.total_minutes),
      materialsCost: cellMoney(stage.materials_cost),
      timeCost: cellMoney(stage.time_cost),
      setupCost: cellMoney(stage.setup_cost),
      total: cellMoney(stage.total),
    },
    material: {
      code: material.material_code,
      declared: `${qty(material.declared_quantity)} Folha`,
      consumed: `${qty(material.consumed_with_waste_quantity)} Folha`,
      waste: `(+${qty(material.waste_percent)}%)`,
      unitCost: cellMoney(material.unit_cost),
      cost: cellMoney(material.cost),
    },
    resource: {
      code: resource.code,
      multiplicity: qty(resource.quantity),
      hourlyCost: cellMoney(resource.hourly_cost),
      minutes: minutes(resource.minutes),
      cost: cellMoney(resource.cost),
    },
  }
}

const joinedRow = (row) => (row ?? []).join(' | ')

const checks = []
let assertionTotal = 0

function record(id, title, assertions, extra = {}) {
  const failures = assertions.filter((item) => !item.ok)
  assertionTotal += assertions.length
  checks.push({
    id,
    title,
    ok: failures.length === 0,
    assertions: assertions.length,
    failures,
    ...extra,
  })
  const mark = failures.length === 0 ? 'OK  ' : 'FALHA'
  console.log(`[${mark}] ${id} — ${title} (${assertions.length} asserções)`)
  failures.slice(0, 6).forEach((item) => {
    console.log(`        · ${item.label} → obtido ${JSON.stringify(item.actual)} / esperado ${JSON.stringify(item.expected)}`)
  })
}

// --- Sessão real -----------------------------------------------------------
currentStep = 'login'
await send('Runtime.enable', {}, sessionId)
await send('Page.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

await navigate('/login', '!!document.querySelector("#email")', { settle: 800 })

await evaluate(`(() => {
  const setValue = (selector, value) => {
    const el = document.querySelector(selector)
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  setValue('#email', ${JSON.stringify(email)})
  setValue('#password', ${JSON.stringify(password)})
  const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]')
  submit.click()
  return true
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

const D2_UI_MESSAGE = 'O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).'
const baselineApiResults = []
const numericApiResults = []
const numericUiResults = []
let restoreRun = null
let snapshotAfter = null

try {
  // --- E1: linha de base — D-2 bloqueia banco/API/tela --------------------
  currentStep = 'e1-baseline'
  const baselineDbCost = materialCost()
  const baselineApi = await callCost(1)
  const panelTarget = await openPanel()
  const baselineUi = await calculateInUi('1')
  await screenshotAt('01-baseline-d2-422.png', '#cost-estimated')

  baselineApiResults.push({ phase: 'baseline', status: baselineApi.status, body: baselineApi.body })

  const baselineBlockers = baselineApi.body?.errors?.calculation_blockers ?? []
  const baselineCodes = baselineBlockers.map((item) => item.code)

  record('e1', 'E1 — linha de base: custo zero bloqueia o cálculo (D-2) no banco, na API e na tela', [
    {
      label: 'banco com reference_cost igual ao original documentado',
      ok: baselineDbCost === expected.baseline.referenceCost,
      actual: baselineDbCost,
      expected: expected.baseline.referenceCost,
    },
    {
      label: `API responde ${expected.baseline.expectedHttpStatus}`,
      ok: baselineApi.status === expected.baseline.expectedHttpStatus,
      actual: baselineApi.status,
      expected: expected.baseline.expectedHttpStatus,
    },
    {
      label: 'envelope cost.blocked',
      ok: baselineApi.body?.code === 'cost.blocked',
      actual: baselineApi.body?.code,
      expected: 'cost.blocked',
    },
    {
      label: 'pendências idênticas à expectativa independente',
      ok: baselineCodes.join('|') === expected.baseline.blockerCodes.join('|'),
      actual: baselineCodes,
      expected: expected.baseline.blockerCodes,
    },
    {
      label: 'path da pendência aponta o material da etapa',
      ok: baselineBlockers[0]?.path === expected.baseline.blockers[0].path,
      actual: baselineBlockers[0]?.path,
      expected: expected.baseline.blockers[0].path,
    },
    {
      label: 'mensagem da pendência nomeia o material',
      ok: String(baselineBlockers[0]?.message ?? '').includes('Papel couche 300g (04.B)'),
      actual: baselineBlockers[0]?.message,
      expected: 'contém "Papel couche 300g (04.B)"',
    },
    {
      label: 'API não devolve resultado calculado',
      ok: baselineApi.body?.data === undefined,
      actual: baselineApi.body?.data,
      expected: undefined,
    },
    {
      label: 'tela abre no painel de custo com a versão ativa em foco',
      ok: panelTarget.badge === 'v1 · versão em foco',
      actual: panelTarget.badge,
      expected: 'v1 · versão em foco',
    },
    {
      label: 'tela mostra a mensagem de cadastro (D-2)',
      ok: baselineUi.error === D2_UI_MESSAGE,
      actual: baselineUi.error,
      expected: D2_UI_MESSAGE,
    },
    {
      label: 'tela lista exatamente 1 pendência nomeando o material',
      ok: baselineUi.blockersHeading === 'Pendências que impedem a estimativa (1)'
        && baselineUi.blockerHints.length === 1
        && baselineUi.blockerHints[0].includes('Papel couche 300g (04.B)'),
      actual: { heading: baselineUi.blockersHeading, items: baselineUi.blockerHints },
      expected: { heading: 'Pendências que impedem a estimativa (1)', items: '1 item com o material' },
    },
    {
      label: 'dica da lista orienta o cadastro do material',
      ok: baselineUi.blockersHint === 'O custo unitário dos materiais e o custo/hora dos recursos são mantidos nos cadastros de Materiais e de Recursos produtivos.',
      actual: baselineUi.blockersHint,
    },
    {
      label: 'nenhum total, etapa, material ou recurso exibido',
      ok: baselineUi.hasTotals === false
        && baselineUi.stageRows.length === 0
        && baselineUi.materialRows.length === 0
        && baselineUi.resourceRows.length === 0,
      actual: {
        hasTotals: baselineUi.hasTotals,
        stages: baselineUi.stageRows.length,
        materials: baselineUi.materialRows.length,
        resources: baselineUi.resourceRows.length,
      },
      expected: { hasTotals: false, stages: 0, materials: 0, resources: 0 },
    },
  ], { baselineUi, panelTarget })



  // --- A1: alteração controlada do custo (única escrita) ------------------
  currentStep = 'a1-apply'
  const guardSemValor = runCostTool(['apply'])
  const guardCustoZero = runCostTool(['apply', '--cost=0'])
  const guardCustoNegativo = runCostTool(['apply', '--cost=-1'])
  const apply = runCostTool(['apply', `--cost=${TEST_COST}`])
  const stateAfterApply = stateSnapshot()
  const dbAfterApply = materialCost()

  record('a1', `A1 — custo temporário ${TEST_COST} aplicado por utilitário guardado (recusas provadas antes)`, [
    {
      label: 'apply sem --cost recusado',
      ok: guardSemValor.code !== 0 && /Informe --cost/.test(guardSemValor.stderr),
      actual: { code: guardSemValor.code, stderr: guardSemValor.stderr },
      expected: { code: '≠ 0', stderr: 'Informe --cost=<valor> ao aplicar.' },
    },
    {
      label: 'apply com custo zero recusado',
      ok: guardCustoZero.code !== 0 && /inválido/.test(guardCustoZero.stderr),
      actual: { code: guardCustoZero.code, stderr: guardCustoZero.stderr },
      expected: { code: '≠ 0', stderr: 'Custo de teste inválido' },
    },
    {
      label: 'apply com custo negativo recusado',
      ok: guardCustoNegativo.code !== 0,
      actual: guardCustoNegativo.code,
      expected: '≠ 0',
    },
    {
      label: `apply ${TEST_COST} concluído`,
      ok: apply.code === 0,
      actual: { code: apply.code, stdout: apply.stdout, stderr: apply.stderr },
      expected: { code: 0 },
    },
    {
      label: 'banco passou a ter exatamente o custo de teste',
      ok: dbAfterApply === TEST_COST,
      actual: dbAfterApply,
      expected: TEST_COST,
    },
    {
      label: 'snapshot registra status applied e apenas reference_cost alterado',
      ok: stateAfterApply.status === 'applied'
        && stateAfterApply.columnsChangedByApply.length === 1
        && stateAfterApply.columnsChangedByApply[0].column === 'reference_cost',
      actual: {
        status: stateAfterApply.status,
        changed: stateAfterApply.columnsChangedByApply,
      },
      expected: { status: 'applied', changed: [{ column: 'reference_cost' }] },
    },
    {
      label: 'linha anterior guardada tem o custo original',
      ok: stateAfterApply.rowBefore.reference_cost === expected.baseline.referenceCost,
      actual: stateAfterApply.rowBefore.reference_cost,
      expected: expected.baseline.referenceCost,
    },
  ], { apply, guardSemValor, guardCustoZero, guardCustoNegativo })

  // --- N1..N3: aritmética real da API nas três quantidades ----------------
  for (const [index, item] of expected.numeric.quantities.entries()) {
    currentStep = `n${index + 1}-api-${item.case}`
    const response = await callCost(item.quantity_plain)
    const body = response.body ?? {}
    const data = body.data ?? {}
    /** `case`/`quantity_plain` são auxiliares do roteiro, não campos do contrato. */
    const { case: caseKey, quantity_plain: quantityPlain, ...contract } = item
    const diffs = compareSubset(contract, data, 'data')

    numericApiResults.push({
      case: item.case,
      quantity: item.quantity_plain,
      status: response.status,
      expected: item,
      actual: data,
      diffs,
    })

    const totalsKeys = Object.keys(data.totals ?? {}).sort().join(',')

    record(`n${index + 1}`, `N${index + 1} — API ${item.quantity_plain} ${expected.target.baseUnit === 'thousand' ? 'milheiro(s)' : 'unidade(s)'} (${item.case}): HTTP 200 e todos os números previstos`, [
      {
        label: 'HTTP 200',
        ok: response.status === 200,
        actual: response.status,
        expected: 200,
      },
      {
        label: 'envelope de sucesso',
        ok: body.message === 'Custo estimado calculado.',
        actual: body.message,
        expected: 'Custo estimado calculado.',
      },
      {
        label: 'identidade da versão ativa calculada',
        ok: data.technical_sheet_id === SHEET_ID
          && data.technical_sheet_version_id === VERSION_ID
          && data.status === 'active',
        actual: {
          sheet: data.technical_sheet_id,
          version: data.technical_sheet_version_id,
          status: data.status,
        },
        expected: { sheet: SHEET_ID, version: VERSION_ID, status: 'active' },
      },
      {
        label: 'subconjunto numérico idêntico à reimplementação independente (totais, lotes, etapas, materiais, recursos)',
        ok: diffs.length === 0,
        actual: diffs.slice(0, 12),
        expected: [],
      },
      {
        label: 'contrato de totais com as 6 chaves documentadas',
        ok: totalsKeys === 'materials,outsourced,setup,time,total,unit_cost',
        actual: totalsKeys,
        expected: 'materials,outsourced,setup,time,total,unit_cost',
      },
      {
        label: 'quantidade ecoada igual à solicitada',
        ok: Number(data.quantity) === Number(item.quantity),
        actual: data.quantity,
        expected: item.quantity,
      },
      {
        label: `lotes de preparação = ${item.setup_batches} (ceil(Q / lote base))`,
        ok: data.setup_batches === item.setup_batches,
        actual: data.setup_batches,
        expected: item.setup_batches,
      },
      {
        label: 'carimbo de cálculo presente (ISO com fuso)',
        ok: typeof data.calculated_at === 'string' && /[+-]\d{2}:\d{2}$/.test(data.calculated_at),
        actual: data.calculated_at,
      },
    ], { diffsCount: diffs.length })
  }


  // --- U1..U3: os mesmos números na tela (clique real, sem mock) ----------
  for (const [index, item] of expected.numeric.quantities.entries()) {
    currentStep = `u${index + 1}-ui-${item.case}`
    const want = uiExpectation(item)
    const ui = await calculateInUi(item.quantity_plain, want.quantityResult)
    await screenshotAt(`0${index + 2}-ui-${item.case}.png`, '#cost-estimated')
    await screenshotAt(`0${index + 2}b-ui-${item.case}-tabelas.png`, '#cost-materials')

    numericUiResults.push({ case: item.case, quantity: item.quantity_plain, expected: want, actual: ui })

    const stageRow = joinedRow(ui.stageRows[0])
    const materialRow = joinedRow(ui.materialRows[0])
    const resourceRow = joinedRow(ui.resourceRows[0])

    record(`u${index + 1}`, `U${index + 1} — tela ${item.quantity_plain}: totais, composição por etapa e tabelas iguais à expectativa`, [
      {
        label: 'sem mensagem de erro e com bloco de resultados',
        ok: ui.error === null && ui.hasTotals === true,
        actual: { error: ui.error, hasTotals: ui.hasTotals },
        expected: { error: null, hasTotals: true },
      },
      {
        label: `custo total ${want.total}`,
        ok: ui.total === want.total,
        actual: ui.total,
        expected: want.total,
      },
      {
        label: `custo por unidade produzida ${want.unit}`,
        ok: ui.unit === want.unit,
        actual: ui.unit,
        expected: want.unit,
      },
      {
        label: `lotes de preparação ${want.setupBatches}`,
        ok: ui.setupBatches === want.setupBatches,
        actual: ui.setupBatches,
        expected: want.setupBatches,
      },
      {
        label: `quantidade calculada ${want.quantityResult}`,
        ok: ui.quantityResult === want.quantityResult,
        actual: ui.quantityResult,
        expected: want.quantityResult,
      },
      {
        label: 'barra de totais na ordem total/unidade/materiais/tempo/preparação/terceirizados/lotes/quantidade',
        ok: JSON.stringify(ui.totals) === JSON.stringify(want.totalsBar),
        actual: ui.totals,
        expected: want.totalsBar,
      },
      {
        label: `etapa: ${want.stage.totalMinutes} min e ${want.stage.total}`,
        ok: ui.stageRows.length === 1
          && stageRow.includes(want.stage.label)
          && ui.stageRows[0][1] === want.stage.totalMinutes
          && stageRow.includes(want.stage.materialsCost)
          && stageRow.includes(want.stage.timeCost)
          && stageRow.includes(want.stage.setupCost)
          && ui.stageRows[0][6] === want.stage.total,
        actual: { cells: ui.stageRows[0] },
        expected: {
          label: want.stage.label,
          minutes: want.stage.totalMinutes,
          materials: want.stage.materialsCost,
          time: want.stage.timeCost,
          setup: want.stage.setupCost,
          total: want.stage.total,
        },
      },
      {
        label: `material: ${want.material.declared} → ${want.material.consumed} ${want.material.waste} = ${want.material.cost}`,
        ok: ui.materialRows.length === 1
          && materialRow.includes(want.material.code)
          && materialRow.includes(want.material.declared)
          && materialRow.includes(want.material.consumed)
          && materialRow.includes(want.material.waste)
          && materialRow.includes(want.material.unitCost)
          && materialRow.includes(want.material.cost),
        actual: { cells: ui.materialRows[0] },
        expected: want.material,
      },
      {
        label: `recurso: ${want.resource.code} · ${want.resource.minutes} min · ${want.resource.cost}`,
        ok: ui.resourceRows.length === 1
          && resourceRow.includes(want.resource.code)
          && resourceRow.includes('principal')
          && resourceRow.includes(want.resource.multiplicity)
          && resourceRow.includes(want.resource.hourlyCost)
          && resourceRow.includes(want.resource.minutes)
          && resourceRow.includes(want.resource.cost),
        actual: { cells: ui.resourceRows[0] },
        expected: want.resource,
      },
    ])
  }


  // --- R1: restauração do custo original ----------------------------------
  currentStep = 'r1-restore'
  const restore = runCostTool(['restore'])
  restoreRun = restore
  const stateAfterRestore = stateSnapshot()
  const dbAfterRestore = materialCost()
  const rowAfterRestore = materialRow()

  const expectedRow = expected.target.material
  const rowDiff = Object.keys(expectedRow)
    .filter((column) => rowAfterRestore?.[column] !== expectedRow[column])
    .map((column) => ({ column, expected: expectedRow[column], actual: rowAfterRestore?.[column] }))

  record('r1', 'R1 — restauração: reference_cost volta ao original e a linha do material é idêntica em todas as colunas', [
    {
      label: 'restore concluído sem erro',
      ok: restore.code === 0,
      actual: { code: restore.code, stdout: restore.stdout, stderr: restore.stderr },
      expected: { code: 0 },
    },
    {
      label: `banco de volta em ${expected.baseline.referenceCost}`,
      ok: dbAfterRestore === expected.baseline.referenceCost,
      actual: dbAfterRestore,
      expected: expected.baseline.referenceCost,
    },
    {
      label: 'estado registra restored + identicalToSnapshot',
      ok: stateAfterRestore.status === 'restored' && stateAfterRestore.identicalToSnapshot === true,
      actual: { status: stateAfterRestore.status, identical: stateAfterRestore.identicalToSnapshot },
      expected: { status: 'restored', identical: true },
    },
    {
      label: `linha do material #${MATERIAL_ID} idêntica ao snapshot em ${Object.keys(expectedRow).length} colunas`,
      ok: rowDiff.length === 0,
      actual: rowDiff,
      expected: [],
    },
  ], { restore, stateAfterRestore, rowAfterRestore })

  // --- R2: D-2 volta a bloquear (API e tela) ------------------------------
  currentStep = 'r2-baseline-again'
  const againApi = await callCost(1)
  const againBlockers = againApi.body?.errors?.calculation_blockers ?? []
  await openPanel()
  const againUi = await calculateInUi('1')
  await screenshotAt('05-restaurado-d2-422.png', '#cost-estimated')
  baselineApiResults.push({ phase: 'after-restore', status: againApi.status, body: againApi.body })

  record('r2', 'R2 — depois da restauração o bloqueio D-2 volta idêntico (API 422 e tela)', [
    {
      label: 'API volta a responder 422',
      ok: againApi.status === expected.baseline.expectedHttpStatus,
      actual: againApi.status,
      expected: expected.baseline.expectedHttpStatus,
    },
    {
      label: 'código de pendência material.zero_cost',
      ok: againBlockers.map((item) => item.code).join('|') === expected.baseline.blockerCodes.join('|'),
      actual: againBlockers.map((item) => item.code),
      expected: expected.baseline.blockerCodes,
    },
    {
      label: 'nenhum resultado calculado na resposta',
      ok: againApi.body?.data === undefined,
      actual: againApi.body?.data,
      expected: undefined,
    },
    {
      label: 'tela volta a mostrar a mensagem de cadastro (D-2)',
      ok: againUi.error === D2_UI_MESSAGE && againUi.hasTotals === false,
      actual: { error: againUi.error, hasTotals: againUi.hasTotals },
      expected: { error: D2_UI_MESSAGE, hasTotals: false },
    },
    {
      label: 'tela lista a mesma pendência única',
      ok: againUi.blockerHints.length === 1 && againUi.blockerHints[0].includes('Papel couche 300g (04.B)'),
      actual: againUi.blockerHints,
      expected: 1,
    },
  ], { againApi, againUi })


  // --- R3: nenhuma outra escrita e console limpo --------------------------
  currentStep = 'r3-no-writes'
  snapshotAfter = dbSnapshot('depois')
  const comparable = (snapshot) => {
    const { label, at, ...rest } = snapshot
    return rest
  }
  const snapshotDiff = Object.keys(comparable(snapshotBefore))
    .filter((key) => comparable(snapshotBefore)[key] !== comparable(snapshotAfter)[key])
    .map((key) => ({ key, before: comparable(snapshotBefore)[key], after: comparable(snapshotAfter)[key] }))

  const costCalls = apiCalls.filter((call) => call.method === 'GET' && call.url.includes('/cost'))
  const unexpectedConsole = consoleErrors.filter((entry) => !/422/.test(entry.text))

  record('r3', 'R3 — nenhuma outra escrita: banco idêntico antes/depois, métodos não seguros zero e console só com os 422 esperados', [
    {
      label: 'snapshot amplo do banco idêntico (6 tabelas, MAX(updated_at), somas de custo)',
      ok: snapshotDiff.length === 0,
      actual: snapshotDiff,
      expected: [],
    },
    {
      label: 'nenhuma requisição de escrita no navegador',
      ok: unexpectedWrites.length === 0,
      actual: unexpectedWrites,
      expected: [],
    },
    {
      label: 'chamadas /cost registradas = 10 (1 base + 1 tela base + 3 API + 3 tela + 1 API e 1 tela após restaurar)',
      ok: costCalls.length === 10,
      actual: costCalls.length,
      expected: 10,
    },
    {
      label: 'erros de console apenas os 422 esperados',
      ok: unexpectedConsole.length === 0,
      actual: unexpectedConsole,
      expected: [],
    },
  ], { snapshotBefore, snapshotAfter, consoleErrors, costCalls: costCalls.map((call) => ({ step: call.step, url: call.url })) })
} finally {
  // Rede de segurança: se algo falhar no meio, o custo original volta.
  if (materialCost() !== expected.baseline.referenceCost) {
    const fallback = runCostTool(['restore'])
    console.log(`[segurança] restauração de emergência: ${fallback.stdout || fallback.stderr}`)
    restoreRun = restoreRun ?? fallback
  }

  socket.close()
  chrome.kill('SIGTERM')
}

const failed = checks.filter((item) => !item.ok)
const summary = {
  generatedAt: new Date().toISOString(),
  target: expected.target,
  testCost: TEST_COST,
  login,
  checks,
  totals: {
    checks: checks.length,
    passed: checks.length - failed.length,
    failed: failed.length,
    assertions: assertionTotal,
    assertionsOk: checks.reduce((total, item) => total + item.assertions - item.failures.length, 0),
  },
  baseline: { api: baselineApiResults },
  numeric: { api: numericApiResults, ui: numericUiResults },
  restore: { run: restoreRun, finalCost: materialCost() },
  snapshotBefore,
  snapshotAfter,
  unexpectedWrites,
  consoleErrors,
  costCalls: apiCalls.filter((call) => call.url.includes('/cost')),
}

writeFileSync(join(OUT_DIR, 'h02-qa.json'), `${JSON.stringify(summary, null, 2)}\n`)

console.log('')
console.log(`Verificações: ${summary.totals.passed}/${summary.totals.checks} aprovadas · asserções ${summary.totals.assertionsOk}/${summary.totals.assertions}`)
console.log(`Custo final do material #${MATERIAL_ID}: ${summary.restore.finalCost} (original ${expected.baseline.referenceCost})`)
console.log(`Escritas inesperadas: ${unexpectedWrites.length} · erros de console: ${consoleErrors.length}`)
console.log(`Saída: ${join(OUT_DIR, 'h02-qa.json')}`)

process.exit(failed.length === 0 ? 0 : 1)

