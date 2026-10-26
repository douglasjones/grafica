/**
 * GRAF-BASE-04.C1.H03 — correção do seletor de versões (achado H01-F01).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade;
 *  - banco intocado: nenhuma ficha é criada, salva, ativada ou descartada;
 *    toda requisição de escrita (`POST`/`PUT`/`PATCH`/`DELETE`) é contabilizada
 *    e deve ser zero;
 *  - a expectativa do texto de cada opção é derivada da **API real**
 *    (`GET /technical-sheets/{id}` → `versions[].calculation_ready`), não
 *    escrita à mão: o roteiro prova que o seletor reflete o dado do backend;
 *  - as duas situações exigidas pela SPEC são reais nesta base:
 *      · estrutura apta **com custo zero** — ficha 33 / v1 (id 38), cujo painel
 *        de custo devolve 422 por D-2 (`material.zero_cost`);
 *      · estrutura **pendente** — ficha 30 / v2 (id 44), rascunho sem etapas
 *        (`version.no_stages`), na mesma tela em que v1 (id 35) está apta.
 *
 * Verificações:
 *  V1  Seletor da aba Versão usa "estrutura apta" na versão estruturalmente
 *      apta e não acrescenta sufixo na versão com pendências (comportamento
 *      anterior preservado); nenhuma opção promete cálculo.
 *  V2  Estrutura apta **com custo zero**: o seletor diz "estrutura apta" e o
 *      painel bloqueia a estimativa por D-2 — sem promessa contraditória.
 *  V3  Estrutura pendente: selo do editor continua "N pendência(s)" +
 *      checklist; nenhuma promessa de cálculo.
 *  V4  Fluxo de seleção preservado: trocar v2 → v1 → v2 carrega a versão
 *      certa (requisição real), alterna somente leitura/rascunho e mantém o
 *      texto novo do seletor.
 *  V5  Nenhuma ocorrência visível de "pronto/pronta para cálculo" na listagem
 *      nem nas abas do detalhe.
 *  V6  Somente leitura: zero escritas, login real validado, apenas o 422
 *      esperado do motor de custo.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9351
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-04c1h03-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Ficha com as duas situações no mesmo seletor: v2 (id 44) pendente, v1 (id 35) apta. */
const SHEET_MIXED = 30
const VERSION_READY = 35
const VERSION_PENDING = 44
/** Ficha com estrutura apta e custo zero (D-2): v1 (id 38). */
const SHEET_APT_ZERO_COST = 33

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

listeners.push((message) => {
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
async function scrollTo(selector, block = 'start') {
  const found = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el) el.scrollIntoView({ block: ${JSON.stringify(block)} });
    return !!el;
  })()`)
  await sleep(500)
  return found
}

/**
 * Troca a versão pelo próprio seletor, como o usuário faria (evento `change` real).
 *
 * O valor é lido **depois** do ciclo de render do React: ler `el.value` dentro
 * do mesmo `dispatchEvent` devolveria o valor que o estado controlado ainda
 * tinha antes da troca.
 */
async function selectVersion(value) {
  await evaluate(`(() => {
    const el = document.querySelector('#version-selector');
    if (!el) throw new Error('seletor de versões ausente');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`)
  await sleep(400)
  return evaluate(`document.querySelector('#version-selector').value`)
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

/** "Promessa de cálculo" é o vocabulário que a correção H01-F01 eliminou. */
const PROMISE = /pront[ao] para o cálculo|pront[ao] para cálculo/i

/** Estado do seletor de versões e do contexto da aba Versão. */
const SELECTOR_STATE = `(() => {
  const raw = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.textContent : null;
  };
  const select = document.querySelector('#version-selector');
  const options = select ? [...select.options].map((option) => ({
    value: option.value,
    text: option.textContent,
  })) : [];
  const banner = [...document.querySelectorAll('div, span, p')]
    .map((el) => el.textContent || '')
    .find((text) => text.includes('somente leitura. Para alterar') && text.length < 240) || null;
  const saveButton = [...document.querySelectorAll('button')]
    .map((el) => (el.textContent || '').trim())
    .find((text) => text === 'Salvar rascunho') || null;

  return {
    hasSelector: !!select,
    selectedValue: select ? select.value : null,
    options,
    versionBadge: raw('#version-readiness-badge'),
    blockersPresent: !!document.querySelector('#version-blockers'),
    blockerItems: document.querySelectorAll('#version-blockers li').length,
    readOnlyBanner: banner,
    saveButton,
    activeTab: (() => {
      const tab = [...document.querySelectorAll('[role="tab"]')]
        .find((el) => el.getAttribute('aria-selected') === 'true');
      return tab ? tab.textContent : null;
    })(),
    bodyText: (document.body.innerText || '').slice(0, 20000),
  };
})()`

const readSelector = () => read(SELECTOR_STATE)

/** Versões do detalhe, direto da API real (fonte da expectativa do roteiro). */
const readVersionsFromApi = async (sheetId) => evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/technical-sheets/${sheetId}', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
  });
  if (!response.ok) throw new Error('GET /technical-sheets/${sheetId} devolveu ' + response.status);
  const payload = await response.json();
  const detail = payload.data || payload;
  return (detail.versions || []).map((item) => ({
    id: item.id,
    version: item.version,
    status: item.status,
    statusLabel: item.status_label,
    calculationReady: item.calculation_ready,
  }));
})()`)

/** Texto que o seletor **deve** exibir, derivado do contrato da API. */
const expectedOptionText = (item) => {
  const base = `v${item.version} · ${item.statusLabel}`

  return item.calculationReady ? `${base} · estrutura apta` : base
}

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

// --- V1: seletor da aba Versão com o vocabulário estrutural ---------------
currentStep = 'v1-selector-copy'
await navigate(
  `/fichas-tecnicas/${SHEET_MIXED}?tab=versao&version=${VERSION_PENDING}`,
  `!!document.querySelector('#version-selector') && document.querySelectorAll('#version-selector option').length === 2`,
)

const mixedApi = await readVersionsFromApi(SHEET_MIXED)
const mixedState = await readSelector()
const mixedExpected = mixedApi.map(expectedOptionText)
const mixedActual = (mixedState.options ?? []).map((option) => norm(option.text))
const readyApi = mixedApi.find((item) => item.id === VERSION_READY) ?? null
const pendingApi = mixedApi.find((item) => item.id === VERSION_PENDING) ?? null
const readyOption = (mixedState.options ?? []).find((option) => option.value === String(VERSION_READY)) ?? null
const pendingOption = (mixedState.options ?? []).find((option) => option.value === String(VERSION_PENDING)) ?? null

await scrollTo('#version-selector')
await shot('01-seletor-versao-estrutura-apta.png')

record('v1', 'V1 — seletor usa "estrutura apta" e preserva a versão com pendências', [
  {
    label: 'API confirma as duas situações na mesma ficha',
    ok: readyApi?.calculationReady === true && pendingApi?.calculationReady === false,
    actual: { ready: readyApi?.calculationReady ?? null, pending: pendingApi?.calculationReady ?? null },
  },
  {
    label: 'seletor presente na aba Versão',
    ok: mixedState.hasSelector === true && mixedState.activeTab === 'Versão',
    actual: { hasSelector: mixedState.hasSelector, activeTab: mixedState.activeTab },
  },
  {
    label: 'texto de cada opção é exatamente o derivado da API',
    ok: JSON.stringify(mixedActual) === JSON.stringify(mixedExpected),
    actual: mixedActual,
    expected: mixedExpected,
  },
  {
    label: 'opção apta diz "estrutura apta"',
    ok: / · estrutura apta$/.test(norm(readyOption?.text) ?? ''),
    actual: norm(readyOption?.text),
  },
  {
    label: 'opção com pendência estrutural segue sem sufixo (comportamento anterior)',
    ok: norm(pendingOption?.text) === `v${pendingApi?.version} · ${pendingApi?.statusLabel}`,
    actual: norm(pendingOption?.text),
  },
  {
    label: 'nenhuma opção promete cálculo',
    ok: mixedActual.every((text) => !PROMISE.test(text ?? '')),
    actual: mixedActual.filter((text) => PROMISE.test(text ?? '')),
  },
  {
    label: 'nenhuma ocorrência de "pronto/pronta para cálculo" na aba Versão',
    ok: !PROMISE.test(mixedState.bodyText ?? ''),
    actual: PROMISE.test(mixedState.bodyText ?? ''),
  },
])

// --- V2: estrutura apta com custo zero (D-2) ------------------------------
currentStep = 'v2-ready-zero-cost'
await navigate(
  `/fichas-tecnicas/${SHEET_APT_ZERO_COST}?tab=versao`,
  `!!document.querySelector('#version-selector') && document.querySelectorAll('#version-selector option').length >= 1`,
)

const zeroCostApi = await readVersionsFromApi(SHEET_APT_ZERO_COST)
const zeroCostTab = await readSelector()
const zeroCostExpected = zeroCostApi.map(expectedOptionText)
const zeroCostActual = (zeroCostTab.options ?? []).map((option) => norm(option.text))
const zeroCostReadyOption = (zeroCostActual ?? []).find((text) => / · estrutura apta$/.test(text ?? '')) ?? null
await scrollTo('#version-selector')
await shot('02-ficha-33-seletor-versao.png')

await navigate(
  `/fichas-tecnicas/${SHEET_APT_ZERO_COST}?tab=visao-geral`,
  '!!document.querySelector("#cost-estimated") && !!document.querySelector("#readiness-card")',
)

await click('#cost-calculate')
const zeroCostBlocked = await waitUntil('!!document.querySelector("#cost-blockers")', { timeout: 20000 })
const zeroCostOverview = await read(`(() => {
  const raw = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.textContent : null;
  };

  return {
    badge: raw('#readiness-badge'),
    error: raw('#cost-error'),
    blockers: raw('#cost-blockers'),
    hasTotals: !!document.querySelector('#cost-totals'),
    bodyText: (document.body.innerText || '').slice(0, 20000),
  };
})()`)
const zeroCost422 = apiErrors.filter((item) => item.url.includes('/cost') && item.status === 422)
await scrollTo('#cost-blockers')
await shot('03-ficha-33-estrutura-apta-custo-zero.png')

record('v2', 'V2 — estrutura apta com custo zero: seletor não promete cálculo e o painel bloqueia (D-2)', [
  {
    label: 'opções do seletor batem com a API',
    ok: JSON.stringify(zeroCostActual) === JSON.stringify(zeroCostExpected),
    actual: zeroCostActual,
    expected: zeroCostExpected,
  },
  {
    label: 'ao menos uma versão exibe "estrutura apta"',
    ok: zeroCostApi.some((item) => item.calculationReady) && zeroCostReadyOption !== null,
    actual: zeroCostReadyOption,
  },
  {
    label: 'nenhuma promessa de cálculo na aba Versão',
    ok: !PROMISE.test(zeroCostTab.bodyText ?? ''),
    actual: PROMISE.test(zeroCostTab.bodyText ?? ''),
  },
  { label: 'painel devolveu bloqueio real', ok: zeroCostBlocked === true, actual: zeroCostBlocked },
  {
    label: 'bloqueio é de custo zero (D-2), não de estrutura',
    ok: /custo zero cadastrado \(D-2\)/i.test(zeroCostOverview.error ?? '')
      && !/pendências estruturais que impedem a estimativa/i.test(zeroCostOverview.error ?? ''),
    actual: zeroCostOverview.error,
  },
  {
    label: 'selo estrutural mantido ("Estrutura apta") acima do bloqueio',
    ok: zeroCostOverview.badge === 'Estrutura apta',
    actual: zeroCostOverview.badge,
  },
  { label: 'nenhum total exibido com pendência', ok: zeroCostOverview.hasTotals === false, actual: zeroCostOverview.hasTotals },
  { label: 'HTTP 422 registrado no /cost', ok: zeroCost422.length === 1, actual: zeroCost422.length },
  {
    label: 'nenhuma promessa de cálculo na Visão geral',
    ok: !PROMISE.test(zeroCostOverview.bodyText ?? ''),
    actual: PROMISE.test(zeroCostOverview.bodyText ?? ''),
  },
])

// --- V3: estrutura pendente preservada ------------------------------------
currentStep = 'v3-structural-pending'
await navigate(
  `/fichas-tecnicas/${SHEET_MIXED}?tab=versao&version=${VERSION_PENDING}`,
  `!!document.querySelector('#version-selector')
    && document.querySelector('#version-selector').value === '${VERSION_PENDING}'
    && !!document.querySelector('#version-readiness-badge')`,
)

const pendingState = await readSelector()
const pendingOptionText = norm(
  (pendingState.options ?? []).find((option) => option.value === String(VERSION_PENDING))?.text,
)
await scrollTo('#version-readiness-badge')
await shot('04-versao-pendente-estrutural.png')

record('v3', 'V3 — versão com pendências estruturais mantém selo negativo e checklist', [
  {
    label: 'selo do editor quantifica as pendências (não diz "estrutura apta")',
    ok: /^\d+ pendência\(s\)$/.test(pendingState.versionBadge ?? '')
      && pendingState.versionBadge !== 'Estrutura apta',
    actual: pendingState.versionBadge,
  },
  {
    label: 'checklist de pendências presente',
    ok: pendingState.blockersPresent === true && pendingState.blockerItems >= 1,
    actual: { present: pendingState.blockersPresent, items: pendingState.blockerItems },
  },
  {
    label: 'seletor mantém a opção pendente sem sufixo',
    ok: pendingOptionText === `v${pendingApi?.version} · ${pendingApi?.statusLabel}`,
    actual: pendingOptionText,
  },
  {
    label: 'nenhuma promessa de cálculo na aba da versão pendente',
    ok: !PROMISE.test(pendingState.bodyText ?? ''),
    actual: PROMISE.test(pendingState.bodyText ?? ''),
  },
])

// --- V4: fluxo de seleção preservado --------------------------------------
currentStep = 'v4-select-flow'
const appliedPending = await selectVersion(String(VERSION_PENDING))
await waitUntil(`document.querySelector('#version-selector').value === '${VERSION_PENDING}'`)
const beforeSwitch = await readSelector()

const appliedReady = await selectVersion(String(VERSION_READY))
const readyLoaded = await waitUntil(
  `document.querySelector('#version-selector')
    && document.querySelector('#version-selector').value === '${VERSION_READY}'
    && document.body.innerText.includes('somente leitura. Para alterar')`,
  { timeout: 20000 },
)
const afterReady = await readSelector()
await scrollTo('#version-selector', 'center')
await shot('05-selecao-versao-apta-somente-leitura.png')

const appliedBack = await selectVersion(String(VERSION_PENDING))
await waitUntil(
  `document.querySelector('#version-selector')
    && document.querySelector('#version-selector').value === '${VERSION_PENDING}'
    && !!document.querySelector('#stage-add-stage')`,
  { timeout: 20000 },
)
const afterBack = await readSelector()
await shot('06-selecao-de-volta-rascunho.png')

const versionRequests = apiRequests
  .filter((item) => item.method === 'GET' && item.url.includes(`/technical-sheets/${SHEET_MIXED}/versions/`))
  .map((item) => item.url.split('/versions/')[1]?.split('?')[0] ?? '')
const postSwitchOptions = (afterBack.options ?? []).map((option) => norm(option.text))

record('v4', 'V4 — fluxo de seleção de versões preservado (v2 → v1 → v2)', [
  {
    label: 'seletor aplicou o valor escolhido nas três trocas',
    ok: appliedPending === String(VERSION_PENDING)
      && appliedReady === String(VERSION_READY)
      && appliedBack === String(VERSION_PENDING),
    actual: [appliedPending, appliedReady, appliedBack],
  },
  {
    label: 'estado inicial do seletor é a versão pedida na URL',
    ok: beforeSwitch.selectedValue === String(VERSION_PENDING),
    actual: beforeSwitch.selectedValue,
  },
  {
    label: 'versão escolhida é carregada pelo backend',
    ok: readyLoaded === true && versionRequests.includes(String(VERSION_READY)),
    actual: versionRequests,
  },
  {
    label: 'v1 (ativa) abre em somente leitura',
    ok: /somente leitura/i.test(afterReady.readOnlyBanner ?? '') && afterReady.saveButton === null,
    actual: { banner: afterReady.readOnlyBanner, saveButton: afterReady.saveButton },
  },
  {
    label: 'seletor troca o conteúdo do editor (badge estrutural da v1)',
    ok: afterReady.versionBadge === 'Estrutura apta',
    actual: afterReady.versionBadge,
  },
  {
    label: 'v2 (rascunho) volta editável, sem faixa de leitura',
    ok: afterBack.readOnlyBanner === null
      && afterBack.saveButton === 'Salvar rascunho'
      && versionRequests.includes(String(VERSION_PENDING)),
    actual: { banner: afterBack.readOnlyBanner, saveButton: afterBack.saveButton, requests: versionRequests },
  },
  {
    label: 'selo volta ao estado de pendências',
    ok: /^\d+ pendência\(s\)$/.test(afterBack.versionBadge ?? ''),
    actual: afterBack.versionBadge,
  },
  {
    label: 'texto novo do seletor permanece após as trocas',
    ok: JSON.stringify(postSwitchOptions) === JSON.stringify(mixedExpected),
    actual: postSwitchOptions,
    expected: mixedExpected,
  },
])

// --- V5: nenhuma promessa visível no módulo --------------------------------
currentStep = 'v5-module-copy'
await navigate('/fichas-tecnicas', 'document.querySelectorAll("table tbody tr").length > 0')
const listState = await read(`(() => ({
  rows: document.querySelectorAll('table tbody tr').length,
  bodyText: (document.body.innerText || '').slice(0, 20000),
}))()`)
await scrollTo('table')
await shot('07-listagem-sem-promessa.png')

await navigate(
  `/fichas-tecnicas/${SHEET_MIXED}?tab=visao-geral`,
  '!!document.querySelector("#readiness-card")',
)
const overviewState = await read(`(() => ({
  bodyText: (document.body.innerText || '').slice(0, 20000),
}))()`)
await scrollTo('#readiness-card')
await shot('08-visao-geral-sem-promessa.png')

record('v5', 'V5 — nenhuma ocorrência visível de "pronto/pronta para cálculo" no módulo', [
  { label: 'listagem com linhas', ok: listState.rows > 0, actual: listState.rows },
  {
    label: 'listagem sem promessa de cálculo',
    ok: !PROMISE.test(listState.bodyText ?? ''),
    actual: PROMISE.test(listState.bodyText ?? ''),
  },
  {
    label: 'Visão geral sem promessa de cálculo',
    ok: !PROMISE.test(overviewState.bodyText ?? ''),
    actual: PROMISE.test(overviewState.bodyText ?? ''),
  },
])

// --- V6: somente leitura --------------------------------------------------
currentStep = 'v6-writes'
const writes = apiRequests.filter(
  (item) => item.step !== 'login' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(item.method),
)
const unexpectedConsoleErrors = consoleErrors.filter((item) => !/status of 422/.test(item.text ?? ''))
const unexpectedApiErrors = apiErrors.filter((item) => !(item.url.includes('/cost') && item.status === 422))

record('v6', 'V6 — homologação somente leitura', [
  { label: 'zero POST/PUT/PATCH/DELETE após o login', ok: writes.length === 0, actual: writes.length },
  {
    label: 'login real validado',
    ok: login.loggedIn === true && login.hasToken === true,
    actual: { loggedIn: login.loggedIn, hasToken: login.hasToken },
  },
  {
    label: 'nenhum erro de API inesperado',
    ok: unexpectedApiErrors.length === 0,
    actual: unexpectedApiErrors.length,
  },
  {
    label: 'erros de console apenas o 422 esperado do motor de custo',
    ok: unexpectedConsoleErrors.length === 0,
    actual: unexpectedConsoleErrors.map((item) => item.text),
  },
])

// --- Encerramento ---------------------------------------------------------
const checkValues = Object.values(checks)

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  target: {
    sheetMixedReadiness: SHEET_MIXED,
    versionReady: VERSION_READY,
    versionPending: VERSION_PENDING,
    sheetAptZeroCost: SHEET_APT_ZERO_COST,
  },
  apiExpectation: {
    sheetMixedVersions: mixedApi,
    sheetAptZeroCostVersions: zeroCostApi,
    expectedSelectorTexts: mixedExpected,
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
    unexpectedConsoleErrors: unexpectedConsoleErrors.length,
    consoleErrors: consoleErrors.length,
  },
  checks,
  screenshots,
  consoleErrors,
  apiErrors,
  writes,
}

writeFileSync(join(OUT_DIR, 'h03-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

await send('Browser.close').catch(() => {})
chrome.kill()

console.log(JSON.stringify(result.totals, null, 2))
console.log('checks com falha:', checkValues.filter((item) => !item.passed).map((item) => item.title))
process.exit(result.totals.checksPassed === result.totals.checks ? 0 : 1)
