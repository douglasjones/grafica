/**
 * GRAF-BASE-04.R13-F3 — homologação da decomposição da preparação no painel
 * "Custo estimado" (aba Visão geral da ficha técnica).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade, viewport 1600x1000;
 *  - o frontend **não** recalcula nada: a expectativa de cada asserção é lida
 *    dos próprios campos do payload (`setup_breakdown`, `setup_cost_charged`,
 *    `totals.setup_stage`/`setup_resource`), nunca redigitada à mão;
 *  - as respostas do endpoint de custo são injetadas por `Fetch.fulfillRequest`
 *    porque as versões ativas desta base de desenvolvimento estão bloqueadas
 *    por `material.zero_cost` (D-2) — o motor real é provado no backend
 *    (`TechnicalSheetCostCalculationTest`) e no relatório do R13-F1;
 *  - nenhuma escrita no produto: todo `POST`/`PUT`/`PATCH`/`DELETE` é contado.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9347
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-r13f3-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Ficha 28 / versão ativa v1 (id 32): roteiro com 1 etapa e recurso com custo fixo. */
const SHEET_ID = 28
const VERSION_ID = 32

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
let currentStep = 'boot'
const consoleErrors = []
const apiRequests = []
const apiErrors = []
let costRequests = 0
let costFulfilled = 0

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


// ---------------------------------------------------------------------------
// Cenários: payloads do contrato `GET .../cost` do R13-F1 (um por modalidade)
// ---------------------------------------------------------------------------

/** Dinheiro com 2..4 casas — a mesma expressão do painel (`money()`). */
const MONEY = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
const money = (value) => (value === null || value === undefined || value === ''
  ? '-'
  : `R$ ${MONEY.format(Number(value))}`)

/** Soma em "centavos de 4 casas" — confere o payload, nunca o motor. */
const cents = (value) => Math.round(Number(value ?? 0) * 10000)

/**
 * Células numéricas dos grids usam decimal puro (o “R$” está no cabeçalho),
 * exatamente como `formatTechnicalSheetMoney` na tela.
 */
const decimal = (value) => (value === null || value === undefined || value === ''
  ? '-'
  : MONEY.format(Number(value)))

const MATERIAL_ROW = {
  id: 8101,
  material_id: 11,
  material_code: 'MAT-001',
  material_name: 'Papel couché 300g',
  consumption_mode: 'per_unit',
  consumption_mode_label: 'Por unidade produzida',
  unit: 'unit',
  unit_label: 'Unidade (un)',
  material_unit: 'kg',
  material_unit_label: 'Quilograma (kg)',
  material_unit_factor: '0.250000',
  declared_quantity: '2.0000',
  consumed_base_quantity: '2000.000000',
  consumed_material_quantity: '500.000000',
  consumed_with_waste_quantity: '525.000000',
  waste_percent: '5.00',
  unit_cost: '0.100000',
  cost: '52.5000',
}

const resourceRow = ({ id, resourceId, code, name, primary, quantity, fixedSetup, perBatch, period, charged }) => ({
  id,
  productive_resource_id: resourceId,
  code,
  name,
  is_primary: primary,
  quantity,
  hourly_cost: '120.000000',
  minutes: '60.0000',
  cost: '240.0000',
  fixed_setup_cost: fixedSetup,
  setup_per_batch: perBatch,
  setup_cost: period,
  setup_cost_charged: charged,
})

/** Resposta anterior ao R13-F1: sem as chaves de preparação por recurso. */
const legacyResourceRow = ({ id, resourceId, code, name, primary, quantity }) => ({
  id,
  productive_resource_id: resourceId,
  code,
  name,
  is_primary: primary,
  quantity,
  hourly_cost: '120.000000',
  minutes: '60.0000',
  cost: '240.0000',
})

/** 1 recurso com custo fixo 45,90 (qtd 2) + 1 sem custo fixo. */
const resourcesFor = (charged, { fixedSetup = '45.9000', perBatch = '91.8000', period = '275.4000' } = {}) => [
  resourceRow({
    id: 8001,
    resourceId: 1,
    code: 'REC-01',
    name: 'Impressora offset',
    primary: true,
    quantity: '2.0000',
    fixedSetup,
    perBatch,
    period,
    charged,
  }),
  resourceRow({
    id: 8002,
    resourceId: 9,
    code: 'REC-02',
    name: 'Ajudante de impressão',
    primary: false,
    quantity: '1.0000',
    fixedSetup: '0.0000',
    perBatch: '0.0000',
    period: '0.0000',
    charged,
  }),
]

const buildStage = (overrides) => ({
  id: 9001,
  sequence: 1,
  label: 'Impressão offset',
  productive_operation_id: 9,
  operation_code: 'IMP',
  operation_name: 'Impressão offset',
  is_outsourced: false,
  outsourced_cost_basis: null,
  outsourced_cost_basis_label: null,
  run_minutes: '30.0000',
  setup_minutes: '30.0000',
  total_minutes: '60.0000',
  materials: [MATERIAL_ROW],
  resources: resourcesFor(false),
  materials_cost: '52.5000',
  time_cost: '280.0000',
  outsourced_cost: '0.0000',
  total: '409.5000',
  ...overrides,
})

const buildPayload = ({ stage, totals }) => ({
  technical_sheet_id: SHEET_ID,
  technical_sheet_version_id: VERSION_ID,
  version: 1,
  status: 'active',
  status_label: 'Ativa',
  base_quantity: '1000.0000',
  base_unit: 'unit',
  base_unit_label: 'Unidade (un)',
  quantity: '1000.0000',
  setup_batches: 3,
  commercial_unit: null,
  commercial_unit_label: null,
  commercial_unit_factor: null,
  commercial_quantity: null,
  totals: {
    materials: '52.5000',
    time: '280.0000',
    outsourced: '0.0000',
    unit_cost: '0.4095',
    ...totals,
  },
  stages: [stage],
})

const LABEL_STAGE = 'Somente custo da etapa'
const LABEL_RESOURCE = 'Somente custo dos recursos'
const LABEL_BOTH = 'Etapa + recursos'

/** V1 — modalidade `stage`: parcela da etapa cobrada, recursos informativos. */
const PAYLOAD_STAGE = buildPayload({
  stage: buildStage({
    resources: resourcesFor(false),
    setup_cost: '76.5000',
    setup_cost_declared: '25.5000',
    setup_cost_stage: '76.5000',
    setup_cost_resource: '0.0000',
    setup_cost_mode: 'stage',
    setup_cost_mode_label: LABEL_STAGE,
    setup_breakdown: {
      mode: 'stage',
      mode_label: LABEL_STAGE,
      batches: 3,
      stage: { declared: true, per_batch: '25.5000', amount: '76.5000', charged: true },
      resources: { per_batch: '91.8000', amount: '275.4000', charged: false, count: 2 },
      charged_total: '76.5000',
      not_charged_total: '275.4000',
    },
  }),
  totals: {
    materials: '52.5000',
    time: '280.0000',
    setup: '76.5000',
    setup_stage: '76.5000',
    setup_resource: '0.0000',
    outsourced: '0.0000',
    total: '409.5000',
    unit_cost: '0.4095',
  },
})

/** V2 — modalidade `resource`: parcela da etapa apenas informativa. */
const PAYLOAD_RESOURCE = buildPayload({
  stage: buildStage({
    resources: resourcesFor(true),
    setup_cost: '275.4000',
    setup_cost_declared: '25.5000',
    setup_cost_stage: '0.0000',
    setup_cost_resource: '275.4000',
    setup_cost_mode: 'resource',
    setup_cost_mode_label: LABEL_RESOURCE,
    setup_breakdown: {
      mode: 'resource',
      mode_label: LABEL_RESOURCE,
      batches: 3,
      stage: { declared: true, per_batch: '25.5000', amount: '76.5000', charged: false },
      resources: { per_batch: '91.8000', amount: '275.4000', charged: true, count: 2 },
      charged_total: '275.4000',
      not_charged_total: '76.5000',
    },
  }),
  totals: {
    materials: '52.5000',
    time: '280.0000',
    setup: '275.4000',
    setup_stage: '0.0000',
    setup_resource: '275.4000',
    outsourced: '0.0000',
    total: '608.4000',
    unit_cost: '0.6084',
  },
})

/** V3 — modalidade `stage_plus_resource`: as duas parcelas cobradas. */
const PAYLOAD_BOTH = buildPayload({
  stage: buildStage({
    resources: resourcesFor(true),
    setup_cost: '351.9000',
    setup_cost_declared: '25.5000',
    setup_cost_stage: '76.5000',
    setup_cost_resource: '275.4000',
    setup_cost_mode: 'stage_plus_resource',
    setup_cost_mode_label: LABEL_BOTH,
    setup_breakdown: {
      mode: 'stage_plus_resource',
      mode_label: LABEL_BOTH,
      batches: 3,
      stage: { declared: true, per_batch: '25.5000', amount: '76.5000', charged: true },
      resources: { per_batch: '91.8000', amount: '275.4000', charged: true, count: 2 },
      charged_total: '351.9000',
      not_charged_total: '0.0000',
    },
  }),
  totals: {
    materials: '52.5000',
    time: '280.0000',
    setup: '351.9000',
    setup_stage: '76.5000',
    setup_resource: '275.4000',
    outsourced: '0.0000',
    total: '684.9000',
    unit_cost: '0.6849',
  },
})

/** V4 — tudo zero: “R$ 0,00” é valor apurado, não dado ausente. */
const PAYLOAD_ZERO = buildPayload({
  stage: buildStage({
    resources: resourcesFor(false, { fixedSetup: '0.0000', perBatch: '0.0000', period: '0.0000' }),
    setup_cost: '0.0000',
    setup_cost_declared: '0.0000',
    setup_cost_stage: '0.0000',
    setup_cost_resource: '0.0000',
    setup_cost_mode: 'stage',
    setup_cost_mode_label: LABEL_STAGE,
    setup_breakdown: {
      mode: 'stage',
      mode_label: LABEL_STAGE,
      batches: 3,
      stage: { declared: true, per_batch: '0.0000', amount: '0.0000', charged: true },
      resources: { per_batch: '0.0000', amount: '0.0000', charged: false, count: 2 },
      charged_total: '0.0000',
      not_charged_total: '0.0000',
    },
  }),
  totals: {
    materials: '52.5000',
    time: '280.0000',
    setup: '0.0000',
    setup_stage: '0.0000',
    setup_resource: '0.0000',
    outsourced: '0.0000',
    total: '332.5000',
    unit_cost: '0.3325',
  },
})

/** V5 — resposta legada (sem `setup_breakdown`): nada é inventado na tela. */
const PAYLOAD_LEGACY = buildPayload({
  stage: buildStage({
    resources: [
      legacyResourceRow({
        id: 8001, resourceId: 1, code: 'REC-01', name: 'Impressora offset', primary: true, quantity: '2.0000',
      }),
    ],
    setup_cost: '76.5000',
    setup_cost_mode: 'stage',
    setup_cost_mode_label: LABEL_STAGE,
  }),
  totals: {
    materials: '52.5000',
    time: '280.0000',
    setup: '76.5000',
    outsourced: '0.0000',
    total: '409.5000',
    unit_cost: '0.4095',
  },
})

// ---------------------------------------------------------------------------
// Instrumentação: console, rede, métodos inseguros e injeção do custo
// ---------------------------------------------------------------------------

/** Payload devolvido no próximo `GET .../cost` (null = pedido real ao backend). */
let mockPayload = null
const insecureMethods = []
const costStatuses = []
const costUrl = new RegExp(`/technical-sheets/${SHEET_ID}/versions/\\d+/cost`)
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

listeners.push(async (message) => {
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: message.params.args
        .map((arg) => arg.value ?? arg.description ?? arg.preview?.description ?? '')
        .join(' ')
        .slice(0, 300),
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request } = message.params
    const method = request.method.toUpperCase()

    if (costUrl.test(request.url)) costRequests += 1

    if (request.url.includes('/api/') && !SAFE_METHODS.includes(method)) {
      insecureMethods.push({ step: currentStep, method, url: request.url })
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { response } = message.params

    if (costUrl.test(response.url)) costStatuses.push(response.status)

    if (response.status >= 400 && response.url.includes('/api/')) {
      apiErrors.push({ step: currentStep, status: response.status, url: response.url })
    }
  }

  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params

    if (mockPayload && request.method === 'GET' && costUrl.test(request.url)) {
      costFulfilled += 1
      await send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [
          { name: 'content-type', value: 'application/json' },
          { name: 'access-control-allow-origin', value: '*' },
        ],
        body: Buffer.from(JSON.stringify({ data: mockPayload })).toString('base64'),
      }, sessionId)
      return
    }

    await send('Fetch.continueRequest', { requestId }, sessionId)
  }
})

// ---------------------------------------------------------------------------
// Utilitários de driver
// ---------------------------------------------------------------------------

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(
      `evaluate falhou [${currentStep}]: ${result.exceptionDetails.exception?.description
        ?? result.exceptionDetails.text}`,
    )
  }

  return result.result?.value
}

async function waitUntil(expression, { timeout = 20000, interval = 180 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    try {
      if (await evaluate(expression)) return true
    } catch {
      /* navegação em curso */
    }

    await sleep(interval)
  }

  return false
}

async function navigate(path, readyExpression, { settle = 700 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)

  const ready = await waitUntil(readyExpression)

  if (!ready) throw new Error(`tela não ficou pronta em ${path} [passo: ${currentStep}]`)

  await sleep(settle)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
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
  await sleep(320)
}

async function scrollTo(selector) {
  return evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el) el.scrollIntoView({ block: 'center' });
    return !!el;
  })()`)
}

/** Texto normalizado no Node: nenhuma barra invertida viaja para o navegador. */
const norm = (value) => {
  if (typeof value !== 'string') return null
  const collapsed = value.split(/\s+/).filter(Boolean).join(' ').trim()
  return collapsed === '' ? null : collapsed
}

const read = async (expression) => {
  const raw = await evaluate(expression)
  return JSON.parse(JSON.stringify(raw ?? null), (_key, value) => (
    typeof value === 'string' ? norm(value) : value
  ))
}

// --- Registro das verificações --------------------------------------------

const checks = {}
let assertionCount = 0
const screenshots = []

function record(key, title, assertions) {
  assertionCount += assertions.filter((item) => item.ok).length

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
}

const shot = async (name) => {
  screenshots.push(await screenshot(name))
  return name
}

/** Leitura estruturada do painel: cabeçalho + linhas de cada grid + cards. */
const READ_PANEL = `(() => {
  const textOf = (node) => (node && typeof node.innerText === 'string' ? node.innerText : '');
  const cellOf = (row, index) => {
    const cell = row.children[index] || null;

    return {
      text: textOf(cell),
      badge: textOf(cell && cell.querySelector('.badge')),
      strong: textOf(cell && cell.querySelector('strong')),
    };
  };
  const rowsOf = (root) => Array.from((root && root.querySelectorAll('table tbody tr')) || []).map((row) => ({
    cells: Array.from(row.children).map((cell, index) => cellOf(row, index)),
  }));
  const headersOf = (root) => Array.from((root && root.querySelectorAll('table thead th')) || [])
    .map((th) => textOf(th));
  const breakdown = document.querySelector('#cost-setup-breakdown');
  const resources = document.querySelector('#cost-resources');

  return {
    breakdownHeaders: headersOf(breakdown),
    breakdownRows: rowsOf(breakdown),
    resourceHeaders: headersOf(resources),
    resourceRows: rowsOf(resources),
    setupTotal: textOf(document.querySelector('#cost-setup-total')),
    setupStage: textOf(document.querySelector('#cost-setup-stage')),
    setupResource: textOf(document.querySelector('#cost-setup-resource')),
    costTotal: textOf(document.querySelector('#cost-total')),
    informativeNote: textOf(document.querySelector('#cost-setup-informative-note')),
    legend: textOf(document.querySelector('#cost-setup-breakdown-legend')),
    scopeNote: textOf(document.querySelector('#cost-setup-breakdown-note')),
    breakdownNote: textOf(document.querySelector('#cost-setup-breakdown-note')),
    errorMessage: textOf(document.querySelector('#cost-error')),
  };
})()`

/** Cabeçalho esperado da tabela “Preparação do lote” (ordem das colunas). */
const SETUP_HEADERS = [
  'Etapa',
  'Modalidade',
  'Custo da etapa (R$)',
  'Custo dos recursos (R$)',
  'Cobrado na etapa (R$)',
  'Fora do total (R$)',
]

/** O grid aplica `text-transform: uppercase` via CSS: compara sem caixa. */
const headerKey = (value) => String(value ?? '').trim().toLowerCase()

/** O cabeçalho renderizado é o esperado, na mesma ordem? */
const sameHeaders = (actual, expected) => (
  JSON.stringify((actual ?? []).map(headerKey)) === JSON.stringify(expected.map(headerKey))
)

/** Índice da coluna pelo rótulo oficial (a caixa do `th` é do CSS). */
const columnIndex = (headers, label) => (headers ?? []).findIndex((header) => (
  headerKey(header) === headerKey(label)
))

const COLUMN_PER_BATCH = 'Preparação/lote (R$)'
const COLUMN_SETUP = 'Preparação (R$)'

/** Regra exibida sob o rótulo da modalidade (cópia do módulo de apresentação). */
const MODE_RULES = {
  stage: 'Cobra só o custo fixo da etapa',
  resource: 'Cobra só o custo fixo dos recursos',
  stage_plus_resource: 'Cobra as duas parcelas',
}

const CHARGED = 'Cobrado'
const INFORMATIVE = 'Informativo'

const isZero = (value) => {
  if (value === null || value === undefined) return false
  const normalized = String(value).trim().replace(',', '.')
  if (normalized === '') return false
  const parsed = Number(normalized)
  return Number.isFinite(parsed) && parsed === 0
}

// ---------------------------------------------------------------------------
// Login real pela tela
// ---------------------------------------------------------------------------
currentStep = 'login'
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false,
}, sessionId)

await navigate('/login', '!!document.querySelector("#email")', { settle: 900 })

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
await sleep(2500)

const login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
}

if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')

/**
 * Interceptação cirúrgica: só as rotas de ficha técnica pausam, e só o
 * `GET .../cost` é respondido pelo roteiro (as demais seguem para o backend).
 */
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*technical-sheets*', requestStage: 'Request' }],
}, sessionId)

// ---------------------------------------------------------------------------
// Visão geral da ficha 28 com a versão ativa (v1 / id 32) em foco
// ---------------------------------------------------------------------------
currentStep = 'open-panel'
await navigate(
  `/fichas-tecnicas/${SHEET_ID}?tab=visao-geral&version=${VERSION_ID}`,
  '!!document.querySelector("#cost-calculate")',
  { settle: 2200 },
)

const panelOpened = await read(`(() => ({
  hasPanel: !!document.querySelector('#cost-estimated'),
  hasBreakdownSection: !document.querySelector('#cost-setup-breakdown'),
  fallbackNote: (document.querySelector('#cost-fallback-note') || {}).innerText || null,
  idle: (document.querySelector('#cost-idle') || {}).innerText || null,
  quantity: (document.querySelector('#cost-quantity') || {}).value || null,
}))()`)

record('v0', 'V0 — painel aberto na Visão geral, sem cálculo prévio', [
  {
    label: 'painel "Custo estimado" presente, com o campo de quantidade preenchido',
    ok: panelOpened.hasPanel === true && panelOpened.quantity !== null,
    actual: panelOpened,
    expected: { hasPanel: true },
  },
  {
    label: 'nenhuma decomposição antes de calcular (a seção nasce com o resultado)',
    ok: panelOpened.hasBreakdownSection === true,
    actual: panelOpened.hasBreakdownSection,
    expected: true,
  },
  {
    label: 'versão em foco é a ativa: sem nota de fallback D-5',
    ok: panelOpened.fallbackNote === null,
    actual: panelOpened.fallbackNote,
    expected: null,
  },
])

/** Caminho da Visão geral com a versão ativa em foco. */
const PANEL_PATH = `/fichas-tecnicas/${SHEET_ID}?tab=visao-geral&version=${VERSION_ID}`

/**
 * Reinicia o painel (sem resultado anterior), injeta o payload, clica em
 * calcular e devolve o DOM lido — cada cenário parte do mesmo estado.
 */
async function runScenario(payload, file) {
  await navigate(PANEL_PATH, '!!document.querySelector("#cost-calculate")', { settle: 1500 })

  mockPayload = payload
  await click('#cost-calculate')

  const ready = await waitUntil('!!document.querySelector("#cost-setup-breakdown table tbody tr")', {
    timeout: 15000,
  })

  if (!ready) throw new Error('tabela "Preparação do lote" não apareceu')

  await sleep(450)
  await scrollTo('#cost-setup-breakdown')
  await sleep(250)
  await shot(file)

  return read(READ_PANEL)
}

/** Expectativa de uma célula de parcela, derivada dos campos do payload. */
function parcelExpectation(parcel, note) {
  return {
    amount: money(parcel.amount),
    badge: parcel.charged ? CHARGED : INFORMATIVE,
    note: note ?? null,
  }
}

/** Asserções de um cenário com `setup_breakdown` (contrato do R13-F1). */
function breakdownAssertions(payload, dom) {
  const stage = payload.stages[0]
  const breakdown = stage.setup_breakdown
  const totals = payload.totals
  const row = (dom.breakdownRows ?? [])[0] ?? { cells: [] }
  const at = (index) => row.cells[index] ?? { text: null, badge: null, strong: null }

  const stageParcel = parcelExpectation(
    breakdown.stage,
    `R$ ${MONEY.format(Number(breakdown.stage.per_batch))} por lote × ${breakdown.batches} lote(s)`,
  )
  const resourceParcel = parcelExpectation(
    breakdown.resources,
    `${breakdown.resources.count} recursos vinculados · R$ ${MONEY.format(Number(breakdown.resources.per_batch))} por lote × ${breakdown.batches} lote(s)`,
  )

  const displayedParcels = (breakdown.stage.charged ? cents(breakdown.stage.amount) : 0)
    + (breakdown.resources.charged ? cents(breakdown.resources.amount) : 0)
  const expectedInformative = (!breakdown.stage.charged && !isZero(breakdown.stage.amount))
    || (!breakdown.resources.charged && !isZero(breakdown.resources.amount))

  const perBatchIndex = columnIndex(dom.resourceHeaders, COLUMN_PER_BATCH)
  const setupIndex = columnIndex(dom.resourceHeaders, COLUMN_SETUP)

  const resourceAssertions = stage.resources.flatMap((resource, index) => {
    const cells = (dom.resourceRows ?? [])[index]?.cells ?? []
    const perBatchCell = cells[perBatchIndex] ?? { text: null, badge: null }
    const setupCell = cells[setupIndex] ?? { text: null, badge: null }
    const badge = resource.setup_cost_charged ? CHARGED : INFORMATIVE

    return [
      {
        label: `recurso ${resource.code}: coluna "Preparação/lote (R$)" presente e igual a ${decimal(resource.setup_per_batch)}`,
        ok: perBatchIndex >= 0 && perBatchCell.text === decimal(resource.setup_per_batch),
        actual: { index: perBatchIndex, text: perBatchCell.text },
        expected: { index: perBatchIndex >= 0 ? perBatchIndex : 'coluna encontrada', text: decimal(resource.setup_per_batch) },
      },
      {
        label: `recurso ${resource.code}: coluna "Preparação (R$)" = ${decimal(resource.setup_cost)} com selo ${badge}`,
        ok: setupIndex >= 0 && setupCell.strong === decimal(resource.setup_cost)
          && setupCell.badge === badge,
        actual: { index: setupIndex, ...setupCell },
        expected: { index: setupIndex >= 0 ? setupIndex : 'coluna encontrada', strong: decimal(resource.setup_cost), badge },
      },
    ]
  })

  return [
    {
      label: 'cabeçalho da "Preparação do lote" na ordem oficial das colunas',
      ok: sameHeaders(dom.breakdownHeaders, SETUP_HEADERS),
      actual: dom.breakdownHeaders,
      expected: SETUP_HEADERS,
    },
    {
      label: 'uma linha por etapa do roteiro',
      ok: (dom.breakdownRows ?? []).length === payload.stages.length,
      actual: (dom.breakdownRows ?? []).length,
      expected: payload.stages.length,
    },
    {
      label: `etapa ${stage.sequence} · ${stage.label} com "${breakdown.batches} lote(s) pagos na preparação"`,
      ok: at(0).text.includes(String(stage.sequence))
        && at(0).text.includes(stage.label)
        && at(0).text.includes(`${breakdown.batches} lote(s) pagos na preparação`),
      actual: at(0).text,
      expected: `${stage.sequence} · ${stage.label} · ${breakdown.batches} lote(s) pagos na preparação`,
    },
    {
      label: `modalidade "${breakdown.mode_label}" com a regra "${MODE_RULES[breakdown.mode]}"`,
      ok: at(1).text.includes(breakdown.mode_label) && at(1).text.includes(MODE_RULES[breakdown.mode]),
      actual: at(1).text,
      expected: `${breakdown.mode_label} · ${MODE_RULES[breakdown.mode]}`,
    },
    {
      label: `parcela da etapa = ${stageParcel.amount} com selo ${stageParcel.badge}`,
      ok: at(2).strong === stageParcel.amount && at(2).badge === stageParcel.badge,
      actual: { strong: at(2).strong, badge: at(2).badge },
      expected: { strong: stageParcel.amount, badge: stageParcel.badge },
    },
    {
      label: `nota da etapa: "${stageParcel.note}"`,
      ok: at(2).text.includes(stageParcel.note),
      actual: at(2).text,
      expected: stageParcel.note,
    },
    {
      label: `parcela dos recursos = ${resourceParcel.amount} com selo ${resourceParcel.badge}`,
      ok: at(3).strong === resourceParcel.amount && at(3).badge === resourceParcel.badge,
      actual: { strong: at(3).strong, badge: at(3).badge },
      expected: { strong: resourceParcel.amount, badge: resourceParcel.badge },
    },
    {
      label: `nota dos recursos: "${resourceParcel.note}"`,
      ok: at(3).text.includes(resourceParcel.note),
      actual: at(3).text,
      expected: resourceParcel.note,
    },
    {
      label: `"Cobrado na etapa" = ${money(breakdown.charged_total)}`,
      ok: at(4).text === money(breakdown.charged_total),
      actual: at(4).text,
      expected: money(breakdown.charged_total),
    },
    {
      label: `"Fora do total" = ${money(breakdown.not_charged_total)}`,
      ok: at(5).text === money(breakdown.not_charged_total),
      actual: at(5).text,
      expected: money(breakdown.not_charged_total),
    },
    {
      label: 'card "Preparação e custo fixo" = totals.setup do payload',
      ok: dom.setupTotal === money(totals.setup),
      actual: dom.setupTotal,
      expected: money(totals.setup),
    },
    {
      label: 'card "Preparação da etapa" = totals.setup_stage do payload',
      ok: dom.setupStage === money(totals.setup_stage),
      actual: dom.setupStage,
      expected: money(totals.setup_stage),
    },
    {
      label: 'card "Preparação dos recursos" = totals.setup_resource do payload',
      ok: dom.setupResource === money(totals.setup_resource),
      actual: dom.setupResource,
      expected: money(totals.setup_resource),
    },
    {
      label: 'total exibido = soma apenas das parcelas com selo "Cobrado" no payload',
      ok: dom.setupTotal === money(displayedParcels / 10000)
        && cents(totals.setup) === displayedParcels,
      actual: { displayed: dom.setupTotal, chargedParcels: money(displayedParcels / 10000) },
      expected: money(totals.setup),
    },
    {
      label: expectedInformative
        ? 'aviso de parcela informativa presente (há parcela fora do total)'
        : 'sem aviso de parcela informativa (nada ficou fora do total)',
      ok: (dom.informativeNote !== null) === expectedInformative,
      actual: dom.informativeNote,
      expected: expectedInformative ? 'aviso presente' : null,
    },
    {
      label: 'legenda cita os dois selos e a regra do zero apurado',
      ok: (dom.legend ?? '').includes(CHARGED)
        && dom.legend.includes(INFORMATIVE)
        && dom.legend.includes('R$ 0,00 é um valor apurado pelo motor'),
      actual: dom.legend,
      expected: 'Cobrado + Informativo + nota do zero apurado',
    },
    {
      label: 'sem mensagem de erro no painel',
      ok: dom.errorMessage === null,
      actual: dom.errorMessage,
      expected: null,
    },
    ...resourceAssertions,
  ]
}

/**
 * Asserções do caminho legado (resposta anterior ao R13-F1, sem
 * `setup_breakdown`): as colunas de lote ficam “não informadas” e nenhum
 * valor é deduzido — só o `setup_cost` já cobrado aparece.
 */
function legacyAssertions(payload, dom) {
  const stage = payload.stages[0]
  const totals = payload.totals
  const row = (dom.breakdownRows ?? [])[0] ?? { cells: [] }
  const at = (index) => row.cells[index] ?? { text: null, badge: null, strong: null }
  const perBatchIndex = columnIndex(dom.resourceHeaders, COLUMN_PER_BATCH)
  const setupIndex = columnIndex(dom.resourceHeaders, COLUMN_SETUP)
  const resourceCells = (dom.resourceRows ?? [])[0]?.cells ?? []

  return [
    {
      label: 'cabeçalho completo mesmo sem `setup_breakdown`',
      ok: sameHeaders(dom.breakdownHeaders, SETUP_HEADERS),
      actual: dom.breakdownHeaders,
      expected: SETUP_HEADERS,
    },
    {
      label: 'uma linha (a etapa do roteiro)',
      ok: (dom.breakdownRows ?? []).length === 1,
      actual: (dom.breakdownRows ?? []).length,
      expected: 1,
    },
    {
      label: 'lotes não informados: a tela declara a lacuna em vez de estimar',
      ok: (at(0).text ?? '').includes('lotes não informados'),
      actual: at(0).text,
      expected: 'lotes não informados',
    },
    {
      label: 'modalidade lida do contrato antigo ("Somente custo da etapa")',
      ok: (at(1).text ?? '').includes('Somente custo da etapa')
        && at(1).text.includes(MODE_RULES.stage),
      actual: at(1).text,
      expected: 'Somente custo da etapa · ' + MODE_RULES.stage,
    },
    {
      label: `parcela da etapa = ${money(stage.setup_cost)} com selo ${CHARGED}`,
      ok: at(2).strong === money(stage.setup_cost) && at(2).badge === CHARGED,
      actual: { strong: at(2).strong, badge: at(2).badge },
      expected: { strong: money(stage.setup_cost), badge: CHARGED },
    },
    {
      label: 'sem nota de "por lote" quando o lote não foi informado',
      ok: (at(2).text ?? '') === `${money(stage.setup_cost)} ${CHARGED}`,
      actual: at(2).text,
      expected: `${money(stage.setup_cost)} ${CHARGED}`,
    },
    {
      label: 'parcela dos recursos fica "-" com selo Informativo (nada inventado)',
      ok: at(3).strong === '-' && at(3).badge === INFORMATIVE,
      actual: { strong: at(3).strong, badge: at(3).badge },
      expected: { strong: '-', badge: INFORMATIVE },
    },
    {
      label: `"Cobrado na etapa" = ${money(stage.setup_cost)}`,
      ok: at(4).text === money(stage.setup_cost),
      actual: at(4).text,
      expected: money(stage.setup_cost),
    },
    {
      label: '"Fora do total" fica "-" (o contrato antigo não decompõe)',
      ok: at(5).text === '-',
      actual: at(5).text,
      expected: '-',
    },
    {
      label: 'cards: total = totals.setup; parcelas decompostas ficam "-"',
      ok: dom.setupTotal === money(totals.setup)
        && dom.setupStage === '-'
        && dom.setupResource === '-',
      actual: { total: dom.setupTotal, stage: dom.setupStage, resource: dom.setupResource },
      expected: { total: money(totals.setup), stage: '-', resource: '-' },
    },
    {
      label: 'sem aviso de parcela informativa quando o valor não foi informado (lacuna não vira alerta)',
      ok: dom.informativeNote === null,
      actual: dom.informativeNote,
      expected: null,
    },
    {
      label: 'grid de recursos: colunas de preparação presentes e "não informado" onde o contrato antigo cala',
      ok: perBatchIndex >= 0 && setupIndex >= 0
        && resourceCells[perBatchIndex]?.text === '-'
        && resourceCells[setupIndex]?.text === '-'
        && resourceCells[setupIndex]?.badge === null,
      actual: {
        indices: { perBatchIndex, setupIndex },
        perBatch: resourceCells[perBatchIndex]?.text ?? null,
        setup: resourceCells[setupIndex] ?? null,
      },
      expected: { perBatch: '-', setup: { text: '-', badge: null } },
    },
  ]
}

// ---------------------------------------------------------------------------
// Execução dos cenários
// ---------------------------------------------------------------------------
const scenarios = [
  {
    key: 'v1',
    title: 'V1 — "Somente custo da etapa": etapa cobrada, recursos informativos',
    payload: PAYLOAD_STAGE,
    file: '01-modalidade-etapa.png',
    kind: 'breakdown',
  },
  {
    key: 'v2',
    title: 'V2 — "Somente custo dos recursos": etapa informativa, recursos cobrados',
    payload: PAYLOAD_RESOURCE,
    file: '02-modalidade-recursos.png',
    kind: 'breakdown',
  },
  {
    key: 'v3',
    title: 'V3 — "Etapa + recursos": as duas parcelas entram no total',
    payload: PAYLOAD_BOTH,
    file: '03-modalidade-etapa-mais-recursos.png',
    kind: 'breakdown',
  },
  {
    key: 'v4',
    title: 'V4 — tudo zero: "R$ 0,00" apurado, sem aviso de parcela fora do total',
    payload: PAYLOAD_ZERO,
    file: '04-tudo-zero.png',
    kind: 'breakdown',
  },
  {
    key: 'v5',
    title: 'V5 — resposta legada (sem setup_breakdown): lacuna declarada, nada inventado',
    payload: PAYLOAD_LEGACY,
    file: '05-contrato-legado.png',
    kind: 'legacy',
  },
]

for (const scenario of scenarios) {
  currentStep = scenario.key
  const dom = await runScenario(scenario.payload, scenario.file)
  const assertions = scenario.kind === 'legacy'
    ? legacyAssertions(scenario.payload, dom)
    : breakdownAssertions(scenario.payload, dom)

  record(scenario.key, scenario.title, assertions)
}

// Captura extra dos cards de preparação (visão de totais) em "Etapa + recursos".
currentStep = 'v3-totals'
mockPayload = PAYLOAD_BOTH
await navigate(PANEL_PATH, '!!document.querySelector("#cost-calculate")', { settle: 1500 })
await click('#cost-calculate')
await waitUntil('!!document.querySelector("#cost-setup-breakdown table tbody tr")', { timeout: 15000 })
await sleep(400)
await scrollTo('#cost-totals')
await sleep(250)
const totalsShot = await shot('06-totais-preparacao.png')

// ---------------------------------------------------------------------------
// R0 — controle: com a injeção desligada o painel consulta o backend real
// ---------------------------------------------------------------------------
currentStep = 'r0-control'
await navigate(PANEL_PATH, '!!document.querySelector("#cost-calculate")', { settle: 1500 })
mockPayload = null
await click('#cost-calculate')
await sleep(2500)

const control = await read(`(() => ({
  hasResult: !!document.querySelector('#cost-setup-breakdown'),
  hasError: !!document.querySelector('#cost-error'),
  hasBlockers: !!document.querySelector('#cost-blockers'),
  errorText: (document.querySelector('#cost-error') || {}).innerText || null,
  blockerCount: document.querySelectorAll('#cost-blockers li').length,
}))()`)

record('r0', 'R0 — controle sem injeção: o painel fala com o motor real e trata o retorno', [
  {
    label: 'painel assumiu um dos dois estados possíveis (resultado real ou bloqueio real)',
    ok: control.hasResult !== control.hasError,
    actual: control,
    expected: 'resultado ou erro, nunca os dois nem nenhum',
  },
  {
    label: 'o backend real do ambiente de dev respondeu a esta chamada',
    ok: costStatuses.includes(200) || costStatuses.includes(422) || costStatuses.includes(409),
    actual: costStatuses,
    expected: '200/422/409 vindos do backend',
  },
])

// ---------------------------------------------------------------------------
// R1 — nenhuma escrita, nenhum erro inesperado
// ---------------------------------------------------------------------------
currentStep = 'r1-hygiene'
const hygiene = {
  costRequests,
  costFulfilled,
  costStatuses,
  insecureMethods,
  apiErrors,
  consoleErrors,
}

record('r1', 'R1 — leitura pura: nenhuma escrita e nenhum erro inesperado', [
  {
    label: `${scenarios.length + 2} chamadas ao endpoint de custo (${scenarios.length} cenários + 1 captura extra, todas injetadas, e 1 de controle real)`,
    ok: costRequests === scenarios.length + 2 && costFulfilled === scenarios.length + 1,
    actual: { requests: costRequests, fulfilled: costFulfilled },
    expected: { requests: scenarios.length + 2, fulfilled: scenarios.length + 1 },
  },
  {
    label: 'nenhum método não seguro (POST/PUT/PATCH/DELETE) disparado fora do login',
    ok: insecureMethods.filter((item) => item.step !== 'login').length === 0,
    actual: insecureMethods,
    expected: 'apenas o POST de /auth/login',
  },
  {
    label: 'nenhum 4xx/5xx inesperado nas chamadas à API',
    ok: apiErrors.filter((item) => item.step !== 'r0-control').length === 0,
    actual: apiErrors,
    expected: [],
  },
  {
    label: 'nenhum erro de console no navegador',
    ok: consoleErrors.filter((item) => item.step !== 'r0-control').length === 0,
    actual: consoleErrors,
    expected: [],
  },
])

// ---------------------------------------------------------------------------
// Consolidação
// ---------------------------------------------------------------------------
const failed = Object.entries(checks)
  .filter(([, check]) => !check.passed)
  .map(([key]) => key)

const totalAssertions = Object.values(checks)
  .reduce((acc, check) => acc + check.assertions.length, 0)

const report = {
  spec: 'GRAF-BASE-04.R13-F3',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  sheet: { id: SHEET_ID, versionId: VERSION_ID, path: PANEL_PATH },
  login,
  checks,
  totals: {
    checks: Object.keys(checks).length,
    passed: Object.keys(checks).length - failed.length,
    assertions: totalAssertions,
    approvedAssertions: assertionCount,
    failed,
  },
  hygiene,
  control,
  screenshots: [...screenshots, totalsShot],
}

writeFileSync(join(OUT_DIR, 'r13f3-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

console.log(JSON.stringify(report.totals, null, 2))
console.log(`escritas: ${insecureMethods.length} | consoleErrors: ${consoleErrors.length} | apiErrors: ${apiErrors.length}`)
console.log(`status do custo: ${JSON.stringify(costStatuses)}`)

socket.close()
chrome.kill()

process.exit(failed.length === 0 ? 0 : 1)

