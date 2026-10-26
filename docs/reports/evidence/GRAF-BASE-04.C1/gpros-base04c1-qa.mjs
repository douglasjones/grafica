/**
 * GRAF-BASE-04.C1 — homologação do bloco "Custo estimado" (frontend).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade;
 *  - banco intocado: nenhuma ficha é criada, salva ou ativada. O caminho de
 *    sucesso é provado por **interceptação de resposta** (`Fetch.fulfillRequest`)
 *    com um payload do contrato `GET .../cost`, porque as versões ativas desta
 *    base de desenvolvimento estão com material de custo zero (D-2) e o
 *    backend responde 422 — o que é justamente a verificação 2;
 *  - o caminho 422 roda contra o backend real (sem mock);
 *  - toda requisição de escrita (`POST`/`PUT`/`PATCH`/`DELETE`) é contabilizada.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9341
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-04c1-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Ficha 33: única versão (v1) ativa → painel usa a versão em foco. */
const SHEET_ACTIVE_ONLY = 33
/** Ficha 30: rascunho v2 + ativa v1 → painel cai na ativa (D-5). */
const SHEET_WITH_DRAFT = 30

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


/** Payload do contrato usada na verificação de apresentação (sem tocar no banco). */
const MOCK_COST = {
  technical_sheet_id: SHEET_ACTIVE_ONLY,
  technical_sheet_version_id: 38,
  version: 1,
  status: 'active',
  status_label: 'Ativa',
  base_quantity: '400.0000',
  base_unit: 'unit',
  base_unit_label: 'Unidade (un)',
  quantity: '1000.5000',
  setup_batches: 3,
  commercial_unit: 'thousand',
  commercial_unit_label: 'Milheiro',
  commercial_unit_factor: '1000.000000',
  commercial_quantity: '1.000500',
  totals: {
    materials: '800.0000',
    time: '160.0000',
    setup: '100.0000',
    outsourced: '34.5000',
    total: '1094.5000',
    unit_cost: '1.0945',
  },
  stages: [
    {
      id: 501,
      sequence: 1,
      label: 'Impressão',
      productive_operation_id: 9,
      operation_code: 'IMP',
      operation_name: 'Impressão offset',
      is_outsourced: false,
      outsourced_cost_basis: null,
      outsourced_cost_basis_label: null,
      run_minutes: '30.0000',
      setup_minutes: '15.0000',
      total_minutes: '45.0000',
      materials: [
        {
          id: 601,
          material_id: 11,
          material_code: 'MAT-001',
          material_name: 'Papel couche 300g',
          consumption_mode: 'per_unit',
          consumption_mode_label: 'Por unidade produzida',
          unit: 'unit',
          unit_label: 'Unidade (un)',
          material_unit: 'kg',
          material_unit_label: 'Quilograma (kg)',
          material_unit_factor: '0.250000',
          declared_quantity: '2.0000',
          consumed_base_quantity: '2000.000000',
          consumed_material_quantity: '8000.000000',
          consumed_with_waste_quantity: '8400.000000',
          waste_percent: '5.00',
          unit_cost: '0.100000',
          cost: '800.0000',
        },
      ],
      resources: [
        {
          id: 701,
          productive_resource_id: 21,
          code: 'REC-001',
          name: 'Impressora offset',
          is_primary: true,
          quantity: '1.0000',
          hourly_cost: '120.000000',
          minutes: '45.0000',
          cost: '90.0000',
        },
      ],
      materials_cost: '800.0000',
      time_cost: '90.0000',
      setup_cost: '100.0000',
      outsourced_cost: '0.0000',
      total: '990.0000',
    },
    {
      id: 502,
      sequence: 2,
      label: 'Acabamento',
      productive_operation_id: 12,
      operation_code: 'ACB',
      operation_name: 'Corte e vinco',
      is_outsourced: true,
      outsourced_cost_basis: 'per_batch',
      outsourced_cost_basis_label: 'Por lote base',
      run_minutes: '20.0000',
      setup_minutes: '10.0000',
      total_minutes: '30.0000',
      materials: [],
      resources: [
        {
          id: 702,
          productive_resource_id: 24,
          code: 'REC-004',
          name: 'Guilhotina',
          is_primary: true,
          quantity: '2.0000',
          hourly_cost: '70.000000',
          minutes: '30.0000',
          cost: '70.0000',
        },
      ],
      materials_cost: '0.0000',
      time_cost: '70.0000',
      setup_cost: '0.0000',
      outsourced_cost: '34.5000',
      total: '104.5000',
    },
  ],
  calculated_at: '2026-10-22T12:00:00-03:00',
}

const MOCK_BODY = JSON.stringify({ data: MOCK_COST, message: 'Custo estimado calculado.' })
const MOCK_BASE64 = Buffer.from(MOCK_BODY, 'utf8').toString('base64')
let mockEnabled = false

listeners.push(async (message) => {
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request, type } = message.params
    apiRequests.push({ step: currentStep, method: request.method, url: request.url, type })

    if (request.url.includes('/cost') && request.method === 'GET') costRequests += 1
  }

  if (message.method === 'Network.responseReceived') {
    const { response, type } = message.params
    if (response.status >= 400) {
      apiErrors.push({ step: currentStep, status: response.status, url: response.url, type })
    }
  }

  if (message.method === 'Fetch.requestPaused') {
    const { requestId } = message.params

    if (!mockEnabled) {
      await send('Fetch.continueRequest', { requestId }, sessionId)
      return
    }

    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      body: MOCK_BASE64,
    }, sessionId)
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

async function navigate(path, readyExpression, { settle = 1500 } = {}) {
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



// --- Verificações ----------------------------------------------------------

const checks = {}
let assertionCount = 0

/**
 * Registra uma verificação com as asserções lidas do navegador. `passed` só é
 * verdadeiro quando **todas** as asserções passam.
 */
function record(key, title, assertions) {
  assertions.forEach((item) => {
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
}

const screenshots = []
const shot = async (name) => {
  screenshots.push(await screenshot(name))
}

/**
 * Leitura do painel inteiro em um único round-trip. As barras invertidas vao
 * duplicadas porque este texto passa por um template literal antes de virar
 * codigo no navegador (`\\s` -> `\s`).
 */
const PANEL_STATE = `(() => {
  const panel = document.querySelector('#cost-estimated');
  const text = (selector) => ((document.querySelector(selector)?.textContent) || '').replace(/\\s+/g, ' ').trim() || null;
  const rows = (selector) => document.querySelectorAll(selector + ' tbody tr').length;
  const fallbackNote = document.querySelector('#cost-fallback-note');

  return {
    hasPanel: !!panel,
    badge: ((panel?.querySelector('.badge')?.textContent) || '').trim() || null,
    title: text('#cost-estimated h3'),
    quantityLabel: text('#cost-estimated label[for="cost-quantity"]'),
    quantityValue: document.querySelector('#cost-quantity')?.value ?? null,
    calculateLabel: text('#cost-calculate'),
    idle: text('#cost-idle'),
    error: text('#cost-error'),
    validation: (() => {
      const hints = [...document.querySelectorAll('#cost-estimated .form-hint')];
      const hit = hints.find((el) => /decimal maior que zero/i.test(el.textContent || ''));
      return ((hit?.textContent) || '').replace(/\\s+/g, ' ').trim() || null;
    })(),
    blockers: text('#cost-blockers'),
    blockerButtons: [...document.querySelectorAll('#cost-blockers button')]
      .filter((el) => /ir para o campo/i.test(el.textContent || '')).length,
    hasTotals: !!document.querySelector('#cost-totals'),
    total: text('#cost-total'),
    unit: text('#cost-unit'),
    setupBatches: text('#cost-setup-batches'),
    quantityResult: text('#cost-quantity-result'),
    commercial: text('#cost-commercial'),
    calculatedAt: text('#cost-calculated-at'),
    stageRows: rows('#cost-stages'),
    materialRows: rows('#cost-materials'),
    resourceRows: rows('#cost-resources'),
    fallbackNote: ((fallbackNote?.textContent) || '').replace(/\\s+/g, ' ').trim() || null,
    hasActiveVersionCta: !!fallbackNote
      && [...fallbackNote.querySelectorAll('button')].some((el) => /abrir versão ativa/i.test(el.textContent || '')),
    panelWidth: panel ? Math.round(panel.getBoundingClientRect().width) : null,
  };
})()`

const readPanel = () => evaluate(PANEL_STATE)

// --- Login real pela tela -------------------------------------------------
currentStep = 'login'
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
  hasToken: await evaluate(`!!localStorage.getItem('gpros_token')`),
}
await sleep(2500)

// --- C1: painel na Visão geral, versão em foco ativa ----------------------
currentStep = 'c1-panel'
await navigate(
  `/fichas-tecnicas/${SHEET_ACTIVE_ONLY}?tab=visao-geral`,
  '!!document.querySelector("#cost-estimated")',
)

const panelIdle = await readPanel()
await shot('01-custo-painel-versao-em-foco.png')

record('c1', 'C1 — painel "Custo estimado" na Visão geral com a versão em foco', [
  { label: 'painel presente', ok: panelIdle.hasPanel, actual: panelIdle.hasPanel },
  { label: 'título do bloco', ok: panelIdle.title === 'Custo estimado', actual: panelIdle.title },
  { label: 'rótulo da versão em foco', ok: panelIdle.badge === 'v1 · versão em foco', actual: panelIdle.badge },
  {
    label: 'quantidade inicial = lote base (1.0000 -> 1)',
    ok: panelIdle.quantityValue === '1',
    actual: panelIdle.quantityValue,
  },
  {
    label: 'rótulo do campo cita a unidade base',
    ok: /quantidade a produzir/i.test(panelIdle.quantityLabel ?? ''),
    actual: panelIdle.quantityLabel,
  },
  { label: 'estado inicial pede o cálculo', ok: /clique em calcular custo/i.test(panelIdle.idle ?? ''), actual: panelIdle.idle },
  { label: 'sem nota de fallback', ok: panelIdle.fallbackNote === null, actual: panelIdle.fallbackNote },
  { label: 'sem totais antes de calcular', ok: panelIdle.hasTotals === false, actual: panelIdle.hasTotals },
])

// --- C2: 422 real do backend (versão com material de custo zero) ----------
currentStep = 'c2-422'
await click('#cost-calculate')
const blockersShown = await waitUntil('!!document.querySelector("#cost-blockers")', { timeout: 20000 })
const panelBlocked = await readPanel()
const cost422 = apiErrors.filter((item) => item.url.includes('/cost') && item.status === 422)
await shot('02-custo-bloqueio-422.png')

record('c2', 'C2 — pendências reais do motor (422) apresentadas no painel', [
  { label: 'lista de pendências exibida', ok: blockersShown && !!panelBlocked.blockers, actual: blockersShown },
  {
    label: 'mensagem de bloqueio do backend',
    ok: /não pode ser estimado enquanto houver material ou recurso com custo zero/i.test(panelBlocked.error ?? ''),
    actual: panelBlocked.error,
  },
  {
    label: 'pendência de custo zero do material',
    ok: /custo unitário zero/i.test(panelBlocked.blockers ?? ''),
    actual: (panelBlocked.blockers ?? '').slice(0, 160),
  },
  {
    label: 'reuso somente leitura (sem CTA "Ir para o campo")',
    ok: panelBlocked.blockerButtons === 0,
    actual: panelBlocked.blockerButtons,
  },
  { label: 'nenhum total exibido com pendência', ok: panelBlocked.hasTotals === false, actual: panelBlocked.hasTotals },
  { label: 'HTTP 422 registrado no /cost', ok: cost422.length === 1, actual: cost422.length },
])



// --- C3: rascunho em foco cai na versão ativa (D-5) -----------------------
currentStep = 'c3-fallback'
await navigate(
  `/fichas-tecnicas/${SHEET_WITH_DRAFT}?tab=visao-geral`,
  '!!document.querySelector("#cost-estimated")',
)

const panelFallback = await readPanel()
await shot('03-custo-fallback-versao-ativa.png')

await evaluate(`(() => {
  const note = document.querySelector('#cost-fallback-note');
  const button = [...note.querySelectorAll('button')].find((el) => /abrir versão ativa/i.test(el.textContent || ''));
  button.click();
  return true;
})()`)

const switchedToActive = await waitUntil(
  `document.querySelector('#cost-estimated .badge')?.textContent?.includes('versão em foco') === true`,
  { timeout: 20000 },
)
const panelAfterSwitch = await readPanel()
await shot('04-custo-apos-abrir-versao-ativa.png')

record('c3', 'C3 — versão em foco não ativa: painel precifica a ativa e explica (D-5)', [
  {
    label: 'rótulo declara a versão ativa',
    ok: panelFallback.badge === 'v1 · versão ativa',
    actual: panelFallback.badge,
  },
  {
    label: 'nota de fallback explica a troca',
    ok: /não está ativa e somente versões ativas entram no cálculo/i.test(panelFallback.fallbackNote ?? ''),
    actual: (panelFallback.fallbackNote ?? '').slice(0, 120),
  },
  { label: 'CTA "Abrir versão ativa" presente', ok: panelFallback.hasActiveVersionCta, actual: panelFallback.hasActiveVersionCta },
  { label: 'CTA leva a tela para a versão ativa', ok: switchedToActive, actual: switchedToActive },
  {
    label: 'após a troca, versão em foco é a ativa',
    ok: panelAfterSwitch.badge === 'v1 · versão em foco',
    actual: panelAfterSwitch.badge,
  },
  { label: 'nota de fallback desaparece', ok: panelAfterSwitch.fallbackNote === null, actual: panelAfterSwitch.fallbackNote },
])

// --- C4: apresentação fiel do contrato (resposta interceptada) ------------
currentStep = 'c4-presentation'
await navigate(
  `/fichas-tecnicas/${SHEET_ACTIVE_ONLY}?tab=visao-geral`,
  '!!document.querySelector("#cost-estimated")',
)

await send('Fetch.enable', {
  patterns: [{ urlPattern: '*/cost*', requestStage: 'Request' }],
}, sessionId)
mockEnabled = true

const costRequestsBefore = costRequests
const writtenQuantity = await fillQuantity('1000,5')
await click('#cost-calculate')
await waitUntil('!!document.querySelector("#cost-total")', { timeout: 20000 })
const panelPriced = await readPanel()
await shot('05-custo-apresentacao-contrato.png')

const costRequestForMock = apiRequests
  .filter((item) => item.step === 'c4-presentation' && item.url.includes('/cost'))
  .at(-1)

await send('Fetch.disable', {}, sessionId)
mockEnabled = false

record('c4', 'C4 — painel apresenta os números do backend sem recalcular (contrato)', [
  { label: 'quantidade digitada com vírgula', ok: writtenQuantity === '1000,5', actual: writtenQuantity },
  {
    label: 'vírgula convertida para ponto na API',
    ok: (costRequestForMock?.url ?? '').includes('quantity=1000.5'),
    actual: (costRequestForMock?.url ?? '').split('/api/').at(-1) ?? null,
  },
  { label: 'total formatado em pt-BR', ok: panelPriced.total === 'R$ 1.094,50', actual: panelPriced.total },
  { label: 'custo unitário com 4 casas', ok: panelPriced.unit === 'R$ 1,0945', actual: panelPriced.unit },
  { label: 'lotes de preparação do backend', ok: panelPriced.setupBatches === '3', actual: panelPriced.setupBatches },
  {
    label: 'quantidade calculada reapresentada com a unidade do backend',
    ok: panelPriced.quantityResult === '1.000,5 Unidade (un)',
    actual: panelPriced.quantityResult,
  },
  {
    label: 'entrada digitada preservada após o cálculo',
    ok: panelPriced.quantityValue === '1000,5',
    actual: panelPriced.quantityValue,
  },
  {
    label: 'unidade comercial (Milheiro) explicada',
    ok: /Milheiro/i.test(panelPriced.commercial ?? '') && /quantidade equivalente/i.test(panelPriced.commercial ?? ''),
    actual: panelPriced.commercial,
  },
  {
    label: 'procedência do cálculo declarada',
    ok: /v1 \(Ativa\)/i.test(panelPriced.calculatedAt ?? ''),
    actual: (panelPriced.calculatedAt ?? '').slice(0, 120),
  },
  { label: 'composição por etapa (2 etapas)', ok: panelPriced.stageRows === 2, actual: panelPriced.stageRows },
  { label: 'materiais consumidos (1 material)', ok: panelPriced.materialRows === 1, actual: panelPriced.materialRows },
  { label: 'recursos e tempo (2 recursos)', ok: panelPriced.resourceRows === 2, actual: panelPriced.resourceRows },
  {
    label: 'uma única chamada ao endpoint de custo',
    ok: costRequests - costRequestsBefore === 1,
    actual: costRequests - costRequestsBefore,
  },
])

// --- C5: validação local da quantidade (sem chamar a API) -----------------
currentStep = 'c5-validation'
await fillQuantity('0')
const costRequestsBeforeZero = costRequests
await click('#cost-calculate')
const validationShown = await waitUntil(
  `[...document.querySelectorAll('#cost-estimated .form-hint')].some((el) => /decimal maior que zero/i.test(el.textContent || ''))`,
  { timeout: 8000 },
)
const panelValidation = await readPanel()
await shot('06-custo-validacao-quantidade.png')

record('c5', 'C5 — quantidade inválida é barrada na tela sem chamar o backend', [
  { label: 'mensagem de validação exibida', ok: validationShown, actual: validationShown },
  {
    label: 'texto orienta o formato aceito',
    ok: /decimal maior que zero/i.test(panelValidation.validation ?? ''),
    actual: (panelValidation.validation ?? '').slice(0, 120),
  },
  { label: 'totais anteriores descartados', ok: panelValidation.hasTotals === false, actual: panelValidation.hasTotals },
  {
    label: 'nenhuma requisição ao endpoint de custo',
    ok: costRequests === costRequestsBeforeZero,
    actual: costRequests - costRequestsBeforeZero,
  },
])

// --- C6: nenhuma escrita no produto ---------------------------------------
currentStep = 'c6-writes'
const writes = apiRequests.filter(
  (item) => item.step !== 'login' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(item.method),
)

record('c6', 'C6 — cálculo é somente leitura (nenhuma escrita de negócio)', [
  { label: 'zero POST/PUT/PATCH/DELETE após o login', ok: writes.length === 0, actual: writes.length },
  {
    label: 'login real validado',
    ok: login.loggedIn === true && login.hasToken === true,
    actual: { loggedIn: login.loggedIn, hasToken: login.hasToken },
  },
])

// --- Encerramento ---------------------------------------------------------
const checkValues = Object.values(checks)
const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  target: { sheetActiveOnly: SHEET_ACTIVE_ONLY, sheetWithDraft: SHEET_WITH_DRAFT },
  login,
  totals: {
    checks: checkValues.length,
    checksPassed: checkValues.filter((item) => item.passed).length,
    assertions: checkValues.reduce((total, item) => total + item.assertions.length, 0),
    assertionsPassed: assertionCount,
    costRequests,
    writes: writes.length,
  },
  checks,
  screenshots,
  consoleErrors,
  apiErrors,
  writes,
}

writeFileSync(join(OUT_DIR, 'c1-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

await send('Browser.close').catch(() => {})
chrome.kill()

console.log(JSON.stringify(result.totals, null, 2))
console.log('checks com falha:', checkValues.filter((item) => !item.passed).map((item) => item.title))
process.exit(result.totals.checksPassed === result.totals.checks ? 0 : 1)

