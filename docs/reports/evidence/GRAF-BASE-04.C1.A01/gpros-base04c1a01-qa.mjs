/**
 * GRAF-BASE-04.C1.A01 — homologação do risco A-01 (aptidão x custo) em navegador.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade;
 *  - banco intocado: nenhuma ficha é criada, salva ou ativada. Toda requisição
 *    de escrita (`POST`/`PUT`/`PATCH`/`DELETE`) é contabilizada e deve ser zero;
 *  - o 422 de custo zero roda contra o backend real (ficha 33 / v1, que está
 *    com material de custo zero em D-2);
 *  - a apresentação "com custo disponível" e o 422 **estrutural** são provados
 *    por interceptação de resposta (`Fetch.fulfillRequest`), porque nenhuma
 *    versão ativa desta base reúne custo cadastrado ponta a ponta;
 *  - a versão estruturalmente inapta é real: ficha 30 / v2 (id 44) não tem
 *    etapas (`version.no_stages`).
 *
 * Verificações:
 *  C1  Visão geral: aptidão estrutural nomeada ("Estrutura apta"), escopo
 *      declarado, nenhuma ocorrência de "pronto para cálculo" na tela.
 *  C2  422 real de custo zero: painel explica a condição de custo, lista as
 *      pendências de cadastro, mantém o selo estrutural (sem contradição).
 *  C3  Resposta 200 interceptada: painel apresenta os números, sem pendências.
 *  C4  422 estrutural interceptado: mensagem distingue a origem do bloqueio
 *      (roteiro/lote) da pendência de custo.
 *  C5  Versão estruturalmente inapta (v44): 'Pendente' + checklist preservado
 *      na Visão geral e no cabeçalho do editor.
 *  C6  Somente leitura: zero escritas, login real validado.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9342
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-04c1a01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Ficha 33 / v1 (id 38): estrutura apta e material de custo zero → 422 real. */
const SHEET_APT_ZERO_COST = 33
/** Ficha 30 / v2 (id 44): rascunho sem etapas → pendência estrutural real. */
const SHEET_STRUCT_INAPT = 30
const VERSION_STRUCT_INAPT = 44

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

/** Payload de sucesso do contrato `GET .../cost` (fixture do relatório 04.C1). */
const MOCK_COST = {
  technical_sheet_id: SHEET_APT_ZERO_COST,
  technical_sheet_version_id: 38,
  version: 1,
  status: 'active',
  status_label: 'Ativa',
  base_quantity: '1.0000',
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
  ],
  calculated_at: '2026-10-22T12:00:00-03:00',
}

const MOCK_COST_BODY = Buffer.from(
  JSON.stringify({ data: MOCK_COST, message: 'Custo estimado calculado.' }),
  'utf8',
).toString('base64')

/** 422 do motor com pendência **estrutural** — só para provar a distinção na tela. */
const MOCK_STRUCTURAL_BODY = Buffer.from(
  JSON.stringify({
    message: 'A versão não está pronta para o cálculo de custo.',
    code: 'technical_sheet.cost_blocked',
    errors: {
      calculation_blockers: [
        {
          code: 'version.no_stages',
          message: 'A versão não possui etapas.',
          path: 'stages',
        },
      ],
    },
  }),
  'utf8',
).toString('base64')

/** `null` = sem interceptação; 'cost' = 200 do contrato; 'structural' = 422. */
let mockMode = null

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

    if (mockMode === null) {
      await send('Fetch.continueRequest', { requestId }, sessionId)
      return
    }

    const structural = mockMode === 'structural'
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: structural ? 422 : 200,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      body: structural ? MOCK_STRUCTURAL_BODY : MOCK_COST_BODY,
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

/** Centraliza o trecho avaliado na captura (evidência legível). */
async function scrollTo(selector) {
  const found = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el) el.scrollIntoView({ block: 'start' });
    return !!el;
  })()`)
  await sleep(500)
  return found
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

/** Normalização de texto feita no Node: nenhuma barra invertida vai ao navegador. */
const norm = (value) => {
  if (typeof value !== 'string') return null
  const collapsed = value.replace(/\s+/g, ' ').trim()
  return collapsed === '' ? null : collapsed
}

const read = async (expression) => {
  const raw = await evaluate(expression)
  return Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, typeof value === 'string' ? norm(value) : value]),
  )
}

// --- Registro das verificações --------------------------------------------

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
 * Estado da aptidão (card da Visão geral e selo do editor) em um único
 * round-trip. Sem regex no navegador: o texto bruto é normalizado no Node.
 */
const READINESS_STATE = `(() => {
  const raw = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.textContent : null;
  };
  const card = document.querySelector('#readiness-card');

  return {
    hasCard: !!card,
    heading: raw('#readiness-card h3'),
    badge: raw('#readiness-badge'),
    scopeNote: raw('#readiness-scope-note'),
    empty: raw('#readiness-empty'),
    blockers: raw('#readiness-card ul'),
    blockerItems: card ? card.querySelectorAll('ul li').length : 0,
    versionBadge: raw('#version-readiness-badge'),
    versionBlockers: raw('#version-blockers'),
    versionBlockerButtons: document.querySelectorAll('#version-blockers button').length,
    bodyText: (document.body.innerText || '').slice(0, 20000),
  };
})()`

const readReadiness = () => read(READINESS_STATE)

/** Estado do painel de custo, incluindo a nota fixa da condição de custo. */
const PANEL_STATE = `(() => {
  const raw = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.textContent : null;
  };
  const rows = (selector) => document.querySelectorAll(selector + ' tbody tr').length;
  const gate = document.querySelector('#cost-readiness-gate');
  const panel = document.querySelector('#cost-estimated');

  return {
    hasPanel: !!panel,
    gate: raw('#cost-readiness-gate'),
    gateVisible: !!gate && gate.getBoundingClientRect().height > 0,
    idle: raw('#cost-idle'),
    error: raw('#cost-error'),
    blockers: raw('#cost-blockers'),
    blockersHeading: raw('#cost-blockers h4'),
    blockersHint: raw('#cost-blockers-hint'),
    blockerButtons: [...document.querySelectorAll('#cost-blockers button')]
      .filter((el) => (el.textContent || '').toLowerCase().includes('ir para o campo')).length,
    hasTotals: !!document.querySelector('#cost-totals'),
    total: raw('#cost-total'),
    unit: raw('#cost-unit'),
    stageRows: rows('#cost-stages'),
    fallbackNote: raw('#cost-fallback-note'),
  };
})()`

const readPanel = () => read(PANEL_STATE)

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

// --- C1: aptidão estrutural nomeada na Visão geral ------------------------
currentStep = 'c1-readiness'
await navigate(
  `/fichas-tecnicas/${SHEET_APT_ZERO_COST}?tab=visao-geral`,
  '!!document.querySelector("#readiness-card") && !!document.querySelector("#cost-estimated")',
)

const readyState = await readReadiness()
const panelIdleReady = await readPanel()
await scrollTo('#readiness-card')
await shot('01-visao-geral-estrutura-apta.png')

record('c1', 'C1 — Visão geral nomeia a aptidão como estrutural (fim do "pronto para cálculo")', [
  { label: 'card de aptidão presente', ok: readyState.hasCard === true, actual: readyState.hasCard },
  {
    label: 'card intitulado "Aptidão para cálculo"',
    ok: readyState.heading === 'Aptidão para cálculo',
    actual: readyState.heading,
  },
  {
    label: 'selo diz "Estrutura apta"',
    ok: readyState.badge === 'Estrutura apta',
    actual: readyState.badge,
  },
  {
    label: 'escopo declara que o custo de cadastro não é conferido (D-2)',
    ok: /não confere custo de cadastro/i.test(readyState.scopeNote ?? '')
      && /\(D-2\)/.test(readyState.scopeNote ?? ''),
    actual: readyState.scopeNote,
  },
  {
    label: 'estado vazio fala de pendências estruturais, não de custo',
    ok: readyState.empty === 'Sem pendências estruturais. O custo estimado ainda depende de todos os materiais e recursos terem custo cadastrado.',
    actual: readyState.empty,
  },
  {
    label: 'nenhuma ocorrência de "pronto para cálculo" na tela',
    ok: !(readyState.bodyText ?? '').toLowerCase().includes('pronto para cálculo'),
    actual: (readyState.bodyText ?? '').toLowerCase().includes('pronto para cálculo'),
  },
  {
    label: 'painel de custo declara as duas condições antes do clique',
    ok: /duas condições/i.test(panelIdleReady.gate ?? '') && /custo zero bloqueia/i.test(panelIdleReady.gate ?? ''),
    actual: panelIdleReady.gate,
  },
  { label: 'nota da condição de custo visível', ok: panelIdleReady.gateVisible === true, actual: panelIdleReady.gateVisible },
])

// --- C2: 422 real do motor (custo zero em D-2) ----------------------------
currentStep = 'c2-zero-cost'
await click('#cost-calculate')
const zeroCostShown = await waitUntil('!!document.querySelector("#cost-blockers")', { timeout: 20000 })
const panelZeroCost = await readPanel()
const readinessAfterBlock = await readReadiness()
const zeroCost422 = apiErrors.filter((item) => item.url.includes('/cost') && item.status === 422)
await scrollTo('#cost-blockers')
await shot('02-custo-bloqueio-custo-zero.png')

record('c2', 'C2 — 422 real de custo zero explica a origem do bloqueio sem contradizer a aptidão', [
  { label: 'lista de pendências exibida', ok: zeroCostShown === true && !!panelZeroCost.blockers, actual: zeroCostShown },
  {
    label: 'mensagem nomeia custo zero e D-2 (não "não está pronta")',
    ok: /custo zero cadastrado \(D-2\)/i.test(panelZeroCost.error ?? '')
      && !/não está pronta para o cálculo de custo/i.test(panelZeroCost.error ?? ''),
    actual: panelZeroCost.error,
  },
  {
    label: 'pendência real do material listada',
    ok: /custo unitário zero/i.test(panelZeroCost.blockers ?? ''),
    actual: (panelZeroCost.blockers ?? '').slice(0, 160),
  },
  {
    label: 'título da lista quantifica as pendências',
    ok: /^Pendências que impedem a estimativa \(\d+\)$/.test(panelZeroCost.blockersHeading ?? ''),
    actual: panelZeroCost.blockersHeading,
  },
  {
    label: 'orientação aponta o cadastro de materiais/recursos',
    ok: /cadastros de Materiais e de Recursos produtivos/i.test(panelZeroCost.blockersHint ?? ''),
    actual: panelZeroCost.blockersHint,
  },
  {
    label: 'reuso somente leitura (sem CTA "Ir para o campo")',
    ok: panelZeroCost.blockerButtons === 0,
    actual: panelZeroCost.blockerButtons,
  },
  { label: 'nenhum total exibido com pendência', ok: panelZeroCost.hasTotals === false, actual: panelZeroCost.hasTotals },
  {
    label: 'selo estrutural mantido durante o bloqueio de custo',
    ok: readinessAfterBlock.badge === 'Estrutura apta',
    actual: readinessAfterBlock.badge,
  },
  { label: 'HTTP 422 registrado no /cost', ok: zeroCost422.length === 1, actual: zeroCost422.length },
])

// --- C3: com custo cadastrado, o painel apresenta os números -------------
currentStep = 'c3-cost-available'
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*/cost*', requestStage: 'Request' }],
}, sessionId)
mockMode = 'cost'

const writtenQuantity = await fillQuantity('1000,5')
await click('#cost-calculate')
const pricedShown = await waitUntil('!!document.querySelector("#cost-total")', { timeout: 20000 })
const panelPriced = await readPanel()
await scrollTo('#cost-totals')
await shot('03-custo-disponivel-apresentacao.png')

await send('Fetch.disable', {}, sessionId)
mockMode = null

record('c3', 'C3 — com custo cadastrado o painel apresenta os números e nenhuma pendência', [
  { label: 'totais exibidos', ok: pricedShown === true && panelPriced.hasTotals === true, actual: pricedShown },
  { label: 'total formatado em pt-BR', ok: panelPriced.total === 'R$ 1.094,50', actual: panelPriced.total },
  { label: 'custo unitário com 4 casas', ok: panelPriced.unit === 'R$ 1,0945', actual: panelPriced.unit },
  { label: 'composição por etapa apresentada', ok: panelPriced.stageRows === 1, actual: panelPriced.stageRows },
  { label: 'nenhuma pendência listada', ok: panelPriced.blockers === null, actual: panelPriced.blockers },
  { label: 'mensagem de erro ausente', ok: panelPriced.error === null, actual: panelPriced.error },
  {
    label: 'nota da condição de custo permanece visível',
    ok: /duas condições/i.test(panelPriced.gate ?? '') && panelPriced.gateVisible === true,
    actual: panelPriced.gate,
  },
  {
    label: 'vírgula convertida para ponto na API',
    ok: writtenQuantity === '1000,5' && apiRequests
      .filter((item) => item.step === 'c3-cost-available' && item.url.includes('/cost'))
      .some((item) => item.url.includes('quantity=1000.5')),
    actual: writtenQuantity,
  },
])

// --- C4: 422 estrutural é distinguido da pendência de custo --------------
currentStep = 'c4-structural-422'
mockMode = 'structural'
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*/cost*', requestStage: 'Request' }],
}, sessionId)

await click('#cost-calculate')
const structuralShown = await waitUntil('!!document.querySelector("#cost-blockers")', { timeout: 20000 })
const panelStructural = await readPanel()
await scrollTo('#cost-blockers')
await shot('04-custo-pendencia-estrutural.png')

await send('Fetch.disable', {}, sessionId)
mockMode = null

record('c4', 'C4 — pendência estrutural tem mensagem e orientação distintas do custo zero', [
  { label: 'lista de pendências exibida', ok: structuralShown === true && !!panelStructural.blockers, actual: structuralShown },
  {
    label: 'mensagem aponta pendências estruturais',
    ok: /pendências estruturais que impedem a estimativa/i.test(panelStructural.error ?? ''),
    actual: panelStructural.error,
  },
  {
    label: 'mensagem não fala de custo zero',
    ok: !/custo zero/i.test(panelStructural.error ?? ''),
    actual: panelStructural.error,
  },
  {
    label: 'pendência estrutural listada (version.no_stages)',
    ok: /não possui etapas/i.test(panelStructural.blockers ?? ''),
    actual: (panelStructural.blockers ?? '').slice(0, 160),
  },
  {
    label: 'orientação aponta a aba Versão (roteiro/lote)',
    ok: /na aba Versão/i.test(panelStructural.blockersHint ?? ''),
    actual: panelStructural.blockersHint,
  },
  { label: 'nenhum total exibido com pendência', ok: panelStructural.hasTotals === false, actual: panelStructural.hasTotals },
])

// --- C5: versão estruturalmente inapta (real: ficha 30 / v2 sem etapas) --
currentStep = 'c5-structurally-inapt'
await navigate(
  `/fichas-tecnicas/${SHEET_STRUCT_INAPT}?tab=visao-geral&version=${VERSION_STRUCT_INAPT}`,
  '!!document.querySelector("#readiness-card") && !!document.querySelector("#cost-estimated")',
)

const inaptOverview = await readReadiness()
const panelInapt = await readPanel()
await scrollTo('#readiness-card')
await shot('05-aptidao-pendente-visao-geral.png')

await navigate(
  `/fichas-tecnicas/${SHEET_STRUCT_INAPT}?tab=versao&version=${VERSION_STRUCT_INAPT}`,
  '!!document.querySelector("#version-readiness-badge")',
)
const inaptEditor = await readReadiness()
await scrollTo('#version-blockers')
await shot('06-aptidao-pendente-editor.png')

record('c5', 'C5 — versão sem etapas permanece "Pendente" e com o checklist preservado', [
  {
    label: 'Visão geral: selo "Pendente"',
    ok: inaptOverview.badge === 'Pendente',
    actual: inaptOverview.badge,
  },
  {
    label: 'Visão geral: pendência real listada (version.no_stages)',
    ok: /não possui etapas/i.test(inaptOverview.blockers ?? '') && inaptOverview.blockerItems > 0,
    actual: (inaptOverview.blockers ?? '').slice(0, 160),
  },
  {
    label: 'Visão geral: sem mensagem de estado vazio',
    ok: inaptOverview.empty === null,
    actual: inaptOverview.empty,
  },
  {
    label: 'Visão geral: painel de custo cai na versão ativa (D-5)',
    ok: !!panelInapt.fallbackNote,
    actual: panelInapt.fallbackNote,
  },
  {
    label: 'editor: selo conta a pendência',
    ok: inaptEditor.versionBadge === '1 pendência(s)',
    actual: inaptEditor.versionBadge,
  },
  {
    label: 'editor: checklist com CTA para o campo (preservado)',
    ok: !!inaptEditor.versionBlockers
      && /não possui etapas/i.test(inaptEditor.versionBlockers)
      && inaptEditor.versionBlockerButtons > 0,
    actual: {
      blockers: (inaptEditor.versionBlockers ?? '').slice(0, 120),
      buttons: inaptEditor.versionBlockerButtons,
    },
  },
  {
    label: 'editor: nenhuma ocorrência de "pronto para cálculo"',
    ok: !(inaptEditor.bodyText ?? '').toLowerCase().includes('pronto para cálculo'),
    actual: (inaptEditor.bodyText ?? '').toLowerCase().includes('pronto para cálculo'),
  },
])

// --- C7: listagem também sem a promessa de "pronto para cálculo" ---------
currentStep = 'c7-list'
await navigate('/fichas-tecnicas', 'document.querySelectorAll("table tbody tr").length > 0')

const LIST_STATE = `(() => {
  const rows = [...document.querySelectorAll('table tbody tr')];
  const row = rows.find((tr) => (tr.textContent || '').includes('HML04B-ADE-407447'));
  const badges = row
    ? [...row.querySelectorAll('.badge')].map((el) => ({ text: el.textContent, title: el.getAttribute('title') }))
    : [];

  return {
    rowCount: rows.length,
    headers: [...document.querySelectorAll('table thead th')].map((el) => el.textContent),
    rowFound: !!row,
    badges,
    bodyText: (document.body.innerText || '').slice(0, 20000),
  };
})()`

const listState = await evaluate(LIST_STATE)
/** A coluna `Situação` também é um badge: o selo de aptidão é o que tem `title`. */
const readyBadge = (listState.badges ?? []).find((badge) => (badge.title ?? '').includes('Estrutura apta')) ?? null
await scrollTo('table')
await shot('07-listagem-aptidao.png')

record('c7', 'C7 — listagem usa o mesmo vocabulário e mantém a coluna de cálculo', [
  { label: 'linha da ficha 33 na grid', ok: listState.rowFound === true, actual: listState.rowCount },
  {
    label: 'coluna "Cálculo" preservada',
    ok: (listState.headers ?? []).some((header) => (header ?? '').trim() === 'Cálculo'),
    actual: listState.headers,
  },
  {
    label: 'selo da linha diz "Apta"',
    ok: (readyBadge?.text ?? '').trim() === 'Apta',
    actual: (readyBadge?.text ?? '').trim() || null,
  },
  {
    label: 'title do selo explicita o escopo estrutural',
    ok: (readyBadge?.title ?? '').includes('Estrutura apta para cálculo'),
    actual: readyBadge?.title ?? null,
  },
  {
    label: 'nenhuma ocorrência de "pronto para cálculo"',
    ok: !(listState.bodyText ?? '').toLowerCase().includes('pronto para cálculo'),
    actual: (listState.bodyText ?? '').toLowerCase().includes('pronto para cálculo'),
  },
])

// --- C6: nenhuma escrita no produto ---------------------------------------
currentStep = 'c6-writes'
const writes = apiRequests.filter(
  (item) => item.step !== 'login' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(item.method),
)

record('c6', 'C6 — homologação somente leitura (nenhuma escrita de negócio)', [
  { label: 'zero POST/PUT/PATCH/DELETE após o login', ok: writes.length === 0, actual: writes.length },
  {
    label: 'login real validado',
    ok: login.loggedIn === true && login.hasToken === true,
    actual: { loggedIn: login.loggedIn, hasToken: login.hasToken },
  },
])

// --- Encerramento ---------------------------------------------------------
const checkValues = Object.values(checks)
const unexpectedApiErrors = apiErrors.filter((item) => !(item.url.includes('/cost') && item.status === 422))

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  target: {
    sheetAptZeroCost: SHEET_APT_ZERO_COST,
    sheetStructurallyInapt: SHEET_STRUCT_INAPT,
    versionStructurallyInapt: VERSION_STRUCT_INAPT,
  },
  login,
  totals: {
    checks: checkValues.length,
    checksPassed: checkValues.filter((item) => item.passed).length,
    assertions: checkValues.reduce((total, item) => total + item.assertions.length, 0),
    assertionsPassed: assertionCount,
    costRequests,
    writes: writes.length,
    unexpectedApiErrors: unexpectedApiErrors.length,
    consoleErrors: consoleErrors.length,
  },
  checks,
  screenshots,
  consoleErrors,
  apiErrors,
  writes,
}

writeFileSync(join(OUT_DIR, 'a01-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

await send('Browser.close').catch(() => {})
chrome.kill()

console.log(JSON.stringify(result.totals, null, 2))
console.log('checks com falha:', checkValues.filter((item) => !item.passed).map((item) => item.title))
process.exit(result.totals.checksPassed === result.totals.checks ? 0 : 1)
