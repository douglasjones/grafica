/**
 * GRAF-BASE-04.R13-F2 — modalidade do custo de preparação no editor da etapa.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade, rota do módulo de fichas técnicas;
 *  - a expectativa (rótulos da modalidade, custo fixo por recurso, aritmética por
 *    lote) é derivada da **API real** (`/technical-sheets/options` e
 *    `GET /technical-sheets/{id}/versions/{id}`), nunca escrita à mão;
 *  - nada é gravado no banco: o único `PUT` do roteiro é respondido no navegador
 *    (`Fetch.fulfillRequest`) e existe apenas para **ler o payload** que o editor
 *    monta; o `GET` da versão também é reescrito uma vez para provar que a
 *    modalidade vem do contrato do servidor (hidratação), não do estado local.
 *
 * Alvo: ficha 28, rascunho v7 (versão 43) — etapa 36, recurso principal 1
 * (custo fixo 0,0000 na base de dev, caso do aviso de custo zero) e
 * `setup_cost` 25,5000 declarado. A troca para o recurso 9 (45,9000) é feita no
 * editor **sem salvar**, só para provar a aritmética por lote.
 *
 * Verificações:
 *  V1  Contrato consumido: `/options` traz `setup_cost_modes` (3 valores, rótulos
 *      do servidor) e `fixed_setup_cost` por recurso; o seletor da etapa abre na
 *      modalidade **gravada** (`stage`) com o campo declarado exigido e o bloco
 *      de recursos marcado como informativo.
 *  V2  Modalidade `resource`: o campo "Custo fixo da etapa" sai de cena sem
 *      apagar o valor declarado (texto de retorno) e o bloco passa a cobrado.
 *  V3  Aritmética por lote derivada da API: com recurso de custo fixo 45,9000 e
 *      multiplicidade 2, a linha mostra `R$ 45,90 × 2 = R$ 91,80`; o aviso de
 *      custo zero desaparece quando o vínculo de custo zero sai da etapa.
 *  V4  Modalidade `stage_plus_resource`: campo declarado volta com o valor
 *      preservado, bloco cobrado; etapa nova nasce na modalidade legada `stage`.
 *  V5  Leitura do contrato: `GET` da versão com `setup_cost_mode = resource`
 *      abre o seletor em `resource` (hidratação) e o `PUT` montado pelo editor
 *      carrega `setup_cost_mode` explícito — sem gravar nada no servidor.
 *  V6  Somente leitura: zero escrita real, sem erro inesperado de API/console.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9352
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-r13f2-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Ficha e rascunho alvo (dados reais do dev). */
const SHEET_ID = 28
const VERSION_ID = 43
/** Recurso com custo fixo zero (aviso) e recurso custeado (aritmética por lote). */
const RESOURCE_ZERO_COST = 1
const RESOURCE_COSTED = 9
/** Multiplicidade digitada no editor (não é gravada). */
const QUANTITY_EDITED = '2'
/** Modalidade trocada no editor para o payload de prova (não é gravada). */
const MODE_FOR_PAYLOAD = 'stage_plus_resource'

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
      /* subindo */
    }
    await sleep(250)
  }

  throw new Error('DevTools não respondeu na porta ' + PORT)
}

const browserSocketUrl = await waitForDevtools()
const socket = new WebSocket(browserSocketUrl)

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
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text} :: ${expression.slice(0, 160)}`)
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
  await sleep(350)
}

async function scrollTo(selector, block = 'center') {
  const found = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el) el.scrollIntoView({ block: ${JSON.stringify(block)} });
    return !!el;
  })()`)
  await sleep(450)
  return found
}

/** Texto normalizado no Node: nenhuma barra invertida viaja para o navegador. */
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

/** `25.5000` → `25,5` — mesma máscara do editor (`toDecimalDisplay`). */
const displayOf = (value) => {
  if (value === null || value === undefined || value === '') return ''
  const trimmed = String(value).trim()
  const normalized = trimmed.includes('.')
    ? trimmed.replace(/0+$/, '').replace(/\.$/, '')
    : trimmed

  return normalized.replace('.', ',')
}

/** Dinheiro no padrão da tela: 2 a 4 casas, vírgula decimal. */
const money = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
}).format(Number(value))

const quantity = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
}).format(Number(value))

/** 4 casas, como o motor: `fixed × multiplicidade` por lote. */
const perBatch = (fixed, multiplicity) =>
  (Math.round(Number(fixed) * 10000) * Math.round(Number(multiplicity) * 10000)) / 100000000



// ---------------------------------------------------------------------------
// Interceptação (prova de contrato, sem gravar no servidor)
// ---------------------------------------------------------------------------

const VERSION_ENDPOINT = `/technical-sheets/${SHEET_ID}/versions/${VERSION_ID}`

const capture = {
  /** Corpo real da versão, lido pelo navegador: base das respostas injetadas. */
  versionBody: null,
  /** Modalidade forçada no `GET` da versão (`null` = resposta real). */
  hydrationMode: null,
  /** `PUT` do botão "Salvar rascunho" respondido no navegador. */
  saveActive: false,
  savedPayload: null,
  /** Requisições que **não** chegaram ao servidor. */
  injected: [],
}

const MODE_LABEL = {
  stage: 'Somente custo da etapa',
  resource: 'Somente custo dos recursos',
  stage_plus_resource: 'Etapa + recursos',
}

async function fulfillJson(requestId, payload, status = 200) {
  await send('Fetch.fulfillRequest', {
    requestId,
    responseCode: status,
    responseHeaders: [
      { name: 'content-type', value: 'application/json' },
      { name: 'cache-control', value: 'no-store' },
    ],
    body: Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'),
  }, sessionId)
}

async function handleFetchPaused(params) {
  const requestId = params.requestId
  const method = String(params.request.method || 'GET').toUpperCase()
  const url = params.request.url
  const path = url.split('?')[0]

  try {
    if (path.endsWith(VERSION_ENDPOINT)) {
      if (method === 'PUT' && capture.saveActive) {
        capture.savedPayload = params.request.postData ? JSON.parse(params.request.postData) : null
        capture.injected.push({ method, url, step: currentStep })

        /**
         * Resposta devolvida ao editor: a versão real com a modalidade que ele
         * acabou de enviar — o servidor não é tocado.
         */
        const body = JSON.parse(JSON.stringify(capture.versionBody))
        const sentMode = capture.savedPayload?.stages?.[0]?.setup_cost_mode ?? 'stage'

        if (body.stages?.[0]) {
          body.stages[0].setup_cost_mode = sentMode
          body.stages[0].setup_cost_mode_label = MODE_LABEL[sentMode] ?? sentMode
        }

        await fulfillJson(requestId, {
          data: body,
          message: 'Rascunho salvo (resposta injetada pela QA, nada gravado).',
        })
        return
      }

      if (method === 'GET' && capture.hydrationMode) {
        capture.injected.push({ method, url, step: currentStep })

        const body = JSON.parse(JSON.stringify(capture.versionBody))
        const forced = capture.hydrationMode

        if (body.stages?.[0]) {
          body.stages[0].setup_cost_mode = forced
          body.stages[0].setup_cost_mode_label = MODE_LABEL[forced] ?? forced
        }

        await fulfillJson(requestId, { data: body })
        return
      }
    }

    await send('Fetch.continueRequest', { requestId }, sessionId)
  } catch (error) {
    consoleErrors.push({ step: currentStep, text: `interceptação falhou: ${error.message}` })
    await send('Fetch.continueRequest', { requestId }, sessionId).catch(() => {})
  }
}

listeners.push((message) => {
  if (message.method !== 'Fetch.requestPaused' || message.sessionId !== sessionId) return
  void handleFetchPaused(message.params)
})

// ---------------------------------------------------------------------------
// Leitores de estado (primeira etapa da versão aberta)
// ---------------------------------------------------------------------------

/**
 * Estado do bloco "Custo de preparação do lote" da primeira etapa. Os ids são
 * derivados da chave da etapa (`stage-setup-cost-mode-<key>`), por isso o
 * roteiro não fixa nenhuma chave.
 */
const STAGE_STATE = `(() => {
  const text = (el) => (el ? el.textContent : null);
  const select = document.querySelector('select[id^="stage-setup-cost-mode-"]');
  const key = select ? select.id.replace('stage-setup-cost-mode-', '') : null;
  const block = key ? document.getElementById('stage-setup-cost-block-' + key) : null;
  const costInput = key ? document.getElementById('stage-setup-cost-' + key) : null;
  const notCharged = key ? document.getElementById('stage-setup-cost-not-charged-' + key) : null;
  const primaryTrigger = [...document.querySelectorAll('[id^="stage-resource-"]')]
    .find((el) => el.tagName === 'BUTTON' && !el.id.includes('-qty-')) || null;
  const primaryKey = primaryTrigger ? primaryTrigger.id.replace('stage-resource-', '') : null;
  const quantityInput = primaryKey
    ? document.getElementById('stage-resource-qty-' + primaryKey)
    : null;
  const saveButton = [...document.querySelectorAll('button')]
    .find((el) => (el.textContent || '').trim() === 'Salvar rascunho') || null;

  return {
    stageKey: key,
    stageCount: document.querySelectorAll('[id^="stage-card-"]').length,
    modeValue: select ? select.value : null,
    modeOptions: select
      ? [...select.options].map((option) => ({ value: option.value, text: option.textContent }))
      : [],
    modeHint: key ? text(document.getElementById('stage-setup-cost-mode-hint-' + key)) : null,
    costInputPresent: !!costInput,
    costInputValue: costInput ? costInput.value : null,
    notChargedText: text(notCharged),
    primaryTriggerId: primaryTrigger ? primaryTrigger.id : null,
    primaryTriggerText: primaryTrigger ? primaryTrigger.textContent : null,
    quantityValue: quantityInput ? quantityInput.value : null,
    blockPresent: !!block,
    blockChargedHint: block ? text(block.querySelector('.stage-setup-cost-subtitle-hint')) : null,
    rows: block
      ? [...block.querySelectorAll('.stage-setup-cost-row')].map((row) => ({
        name: text(row.querySelector('.stage-setup-cost-name')),
        math: text(row.querySelector('.stage-setup-cost-math')),
      }))
      : [],
    total: block ? text(block.querySelector('.stage-setup-cost-total')) : null,
    warning: block ? text(block.querySelector('.stage-setup-cost-warning')) : null,
    warningRole: block && block.querySelector('.stage-setup-cost-warning')
      ? block.querySelector('.stage-setup-cost-warning').getAttribute('role')
      : null,
    hints: block ? [...block.querySelectorAll('.form-hint')].map(text) : [],
    saveDisabled: saveButton ? saveButton.disabled : null,
    bodyText: (document.body.innerText || '').slice(0, 30000),
  };
})()`

const readStage = () => read(STAGE_STATE)

/** Modalidade de **todas** as etapas (etapa nova incluída). */
const ALL_MODES = `[...document.querySelectorAll('select[id^="stage-setup-cost-mode-"]')]
  .map((select) => ({
    key: select.id.replace('stage-setup-cost-mode-', ''),
    value: select.value,
    options: [...select.options].map((option) => option.value),
  }))`


/** Troca a modalidade pelo próprio `<select>` (evento `change` real do usuário). */
async function selectMode(value) {
  await evaluate(`(() => {
    const el = document.querySelector('select[id^="stage-setup-cost-mode-"]');
    if (!el) throw new Error('seletor de modalidade ausente');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`)
  await sleep(350)
  return evaluate(`document.querySelector('select[id^="stage-setup-cost-mode-"]').value`)
}

/**
 * Escolhe o recurso principal pelo seletor com busca (clique real na opção).
 *
 * `triggerId` é o id do vínculo primário (`stage-resource-<chave do vínculo>`),
 * lido do DOM: a chave do vínculo não é a chave da etapa.
 */
async function selectPrimaryResource(triggerId, resourceId) {
  await click(`#${triggerId}`)
  const optionId = `${triggerId}-listbox-option-${resourceId}`
  const opened = await waitUntil(`!!document.getElementById('${optionId}')`)

  if (!opened) throw new Error(`opção ${resourceId} não apareceu no seletor de recursos`)

  await click(`#${optionId}`)
  await sleep(400)
  return norm(await evaluate(`document.getElementById('${triggerId}').textContent`))
}

/** Multiplicidade digitada como o usuário digita (não é gravada). */
async function setQuantity(triggerId, value) {
  const inputId = triggerId.replace('stage-resource-', 'stage-resource-qty-')

  await evaluate(`(() => {
    const el = document.getElementById(${JSON.stringify(inputId)});
    if (!el) throw new Error('campo de quantidade ausente: ' + ${JSON.stringify(inputId)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`)
  await sleep(300)
  return evaluate(`document.getElementById(${JSON.stringify(inputId)}).value`)
}

// ---------------------------------------------------------------------------
// Leitura do contrato real (fonte da expectativa)
// ---------------------------------------------------------------------------

const readJson = async (path) => evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch(${JSON.stringify(path)}, {
    headers: { accept: 'application/json', authorization: 'Bearer ' + token },
  });
  if (!response.ok) {
    throw new Error('GET ' + ${JSON.stringify(path)} + ' devolveu ' + response.status);
  }
  return (await response.json()).data;
})()`)

// --- Registro das verificações --------------------------------------------

const checks = {}
let assertionCount = 0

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
  return name
}


// ---------------------------------------------------------------------------
// Login real pela tela
// ---------------------------------------------------------------------------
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

/**
 * Interceptação só depois do login e só nas rotas de fichas técnicas: as duas
 * respostas do roteiro (GET de hidratação e PUT de payload) são montadas a
 * partir do corpo real lido uma única vez, e nada sai para o servidor.
 */
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*technical-sheets*', requestStage: 'Request' }],
}, sessionId)

// ---------------------------------------------------------------------------
// V1 — contrato consumido e modalidade gravada da etapa
// ---------------------------------------------------------------------------
currentStep = 'v1-contract'
await navigate(
  `/fichas-tecnicas/${SHEET_ID}?tab=versao&version=${VERSION_ID}`,
  '!!document.querySelector(\'select[id^="stage-setup-cost-mode-"]\')',
  { settle: 2200 },
)

/** Contrato real: vocabulário + custo fixo por recurso (fonte da expectativa). */
const options = await readJson('/api/v1/technical-sheets/options')
const serverModes = options.setup_cost_modes ?? []
const resourceOption = (id) => (options.resources ?? []).find((item) => item.id === id) ?? null
const zeroResource = resourceOption(RESOURCE_ZERO_COST)
const costedResource = resourceOption(RESOURCE_COSTED)

/** Versão real: base das respostas injetadas e da expectativa de aritmética. */
capture.versionBody = await readJson(`/api/v1/technical-sheets/${SHEET_ID}/versions/${VERSION_ID}`)
const stageApi = capture.versionBody.stages?.[0] ?? null
const stageResourceApi = stageApi?.resources?.[0] ?? null

const v1 = await readStage()
const v1Fixed = stageResourceApi?.fixed_setup_cost ?? zeroResource?.fixed_setup_cost ?? null
const v1Multiplicity = stageResourceApi?.quantity ?? '1'

record('v1', 'V1 — contrato de /options e modalidade gravada da etapa', [
  {
    label: 'etapa aberta é a da versão (1 etapa carregada)',
    ok: v1.stageCount === 1 && v1.stageKey !== null,
    actual: { stageCount: v1.stageCount, stageKey: v1.stageKey },
    expected: { stageCount: 1 },
  },
  {
    label: '/options expõe as 3 modalidades do servidor',
    ok: (serverModes ?? []).length === 3,
    actual: serverModes,
    expected: ['stage', 'resource', 'stage_plus_resource'],
  },
  {
    label: 'seletor renderiza exatamente o vocabulário e os rótulos do servidor',
    ok: JSON.stringify((v1.modeOptions ?? []).map((option) => option.value))
      === JSON.stringify(serverModes.map((mode) => mode.value))
      && JSON.stringify((v1.modeOptions ?? []).map((option) => option.text))
        === JSON.stringify(serverModes.map((mode) => mode.label)),
    actual: v1.modeOptions,
    expected: serverModes,
  },
  {
    label: 'seletor abre na modalidade gravada (setup_cost_mode da versão)',
    ok: v1.modeValue === (stageApi?.setup_cost_mode ?? 'stage'),
    actual: { rendered: v1.modeValue, api: stageApi?.setup_cost_mode ?? null },
    expected: { rendered: 'stage', api: 'stage' },
  },
  {
    label: 'campo "Custo fixo da etapa" exigido e com o valor declarado',
    ok: v1.costInputPresent === true && v1.costInputValue === displayOf(stageApi?.setup_cost),
    actual: { present: v1.costInputPresent, value: v1.costInputValue },
    expected: { present: true, value: displayOf(stageApi?.setup_cost) },
  },
  {
    label: 'custo da etapa é cobrado nesta modalidade (sem texto de dispensa)',
    ok: v1.notChargedText === null,
    actual: v1.notChargedText,
    expected: null,
  },
  {
    label: 'bloco de recursos marcado como informativo em "stage"',
    ok: v1.blockChargedHint === 'informativo — não cobrado nesta modalidade',
    actual: v1.blockChargedHint,
    expected: 'informativo — não cobrado nesta modalidade',
  },
  {
    label: 'leitura por lote do vínculo real (custo fixo × multiplicidade)',
    ok: (v1.rows ?? []).length === 1
      && norm(v1.rows[0].math)
        === `R$ ${money(v1Fixed)} × ${quantity(v1Multiplicity)} = R$ ${money(perBatch(v1Fixed, v1Multiplicity))}`,
    actual: v1.rows,
    expected: `R$ ${money(v1Fixed)} × ${quantity(v1Multiplicity)} = R$ ${money(perBatch(v1Fixed, v1Multiplicity))}`,
  },
  {
    label: 'nenhum aviso de custo zero enquanto só a etapa é cobrada',
    ok: v1.warning === null,
    actual: v1.warning,
    expected: null,
  },
  {
    label: 'recurso com custo fixo real conhecido (dado de dev)',
    ok: zeroResource !== null && costedResource !== null
      && Number(zeroResource.fixed_setup_cost) === 0
      && Number(costedResource.fixed_setup_cost) > 0,
    actual: {
      zero: zeroResource ? { id: zeroResource.id, fixed: zeroResource.fixed_setup_cost } : null,
      costed: costedResource ? { id: costedResource.id, fixed: costedResource.fixed_setup_cost } : null,
    },
    expected: 'recurso 1 com custo fixo 0 e recurso 9 com custo fixo > 0',
  },
])

await scrollTo(`#stage-setup-cost-block-${v1.stageKey}`, 'center')
await shot('01-v1-modalidade-stage.png')


// ---------------------------------------------------------------------------
// V2 — modalidade "resource": dispensa o valor declarado sem apagá-lo
// ---------------------------------------------------------------------------
currentStep = 'v2-resource-mode'
const modeResource = await selectMode('resource')
const v2 = await readStage()
const expectedNotCharged = `Não cobrado nesta modalidade. Valor declarado mantido em R$ ${
  money(stageApi?.setup_cost)} — volta a valer se a modalidade mudar.`
const expectedZeroWarning = `${zeroResource?.name}: custo fixo de preparação R$ ${
  money(zeroResource?.fixed_setup_cost)} no cadastro do recurso — `
  + 'não acrescenta custo ao lote nesta modalidade.'

record('v2', 'V2 — modalidade "resource" dispensa o custo declarado', [
  {
    label: 'seletor assume a modalidade escolhida',
    ok: modeResource === 'resource' && v2.modeValue === 'resource',
    actual: { afterChange: modeResource, rendered: v2.modeValue },
    expected: 'resource',
  },
  {
    label: 'campo "Custo fixo da etapa" sai de cena',
    ok: v2.costInputPresent === false,
    actual: v2.costInputPresent,
    expected: false,
  },
  {
    label: 'valor declarado preservado e anunciado como informativo',
    ok: v2.notChargedText === expectedNotCharged,
    actual: v2.notChargedText,
    expected: expectedNotCharged,
  },
  {
    label: 'bloco de recursos passa a ser cobrado',
    ok: v2.blockChargedHint === 'soma cobrada nesta modalidade',
    actual: v2.blockChargedHint,
    expected: 'soma cobrada nesta modalidade',
  },
  {
    label: 'dica da modalidade explica a soma por recurso',
    ok: v2.modeHint
      === 'Soma o custo fixo cadastrado em cada recurso vinculado, multiplicado pela quantidade do vínculo.',
    actual: v2.modeHint,
    expected: 'Soma o custo fixo cadastrado em cada recurso vinculado, multiplicado pela quantidade do vínculo.',
  },
  {
    label: 'aviso de custo zero do recurso vinculado',
    ok: v2.warning === expectedZeroWarning && v2.warningRole === 'status',
    actual: { text: v2.warning, role: v2.warningRole },
    expected: { text: expectedZeroWarning, role: 'status' },
  },
])

await scrollTo(`#stage-setup-cost-block-${v2.stageKey}`, 'center')
await shot('02-v2-modalidade-resource.png')

// ---------------------------------------------------------------------------
// V3 — aritmética por lote com recurso custeado e multiplicidade 2
// ---------------------------------------------------------------------------
currentStep = 'v3-per-batch'
const v2TriggerId = v2.primaryTriggerId
const selectedCosted = await selectPrimaryResource(v2TriggerId, RESOURCE_COSTED)
const editedQuantity = await setQuantity(v2TriggerId, QUANTITY_EDITED)
const v3 = await readStage()
const costedFixed = costedResource?.fixed_setup_cost ?? null
const expectedV3Math = `R$ ${money(costedFixed)} × ${quantity(QUANTITY_EDITED)} = R$ ${
  money(perBatch(costedFixed, QUANTITY_EDITED))}`

record('v3', 'V3 — custo fixo do recurso por lote (custo fixo × multiplicidade)', [
  {
    label: 'troca do recurso principal pelo seletor com busca',
    ok: typeof selectedCosted === 'string'
      && selectedCosted.includes(costedResource?.name ?? '###'),
    actual: selectedCosted,
    expected: `texto contendo "${costedResource?.name}"`,
  },
  {
    label: 'multiplicidade digitada preservada no campo',
    ok: editedQuantity === QUANTITY_EDITED,
    actual: editedQuantity,
    expected: QUANTITY_EDITED,
  },
  {
    label: 'linha por lote calculada na escala de 4 casas',
    ok: (v3.rows ?? []).length === 1 && norm(v3.rows[0].math) === expectedV3Math,
    actual: v3.rows,
    expected: expectedV3Math,
  },
  {
    label: 'nome do recurso custeado na linha',
    ok: norm(v3.rows?.[0]?.name) === costedResource?.name,
    actual: v3.rows?.[0]?.name,
    expected: costedResource?.name,
  },
  {
    label: 'aviso de custo zero desaparece com o vínculo custeado',
    ok: v3.warning === null,
    actual: v3.warning,
    expected: null,
  },
  {
    label: 'sem total parcial para um único vínculo',
    ok: v3.total === null,
    actual: v3.total,
    expected: null,
  },
  {
    label: 'nenhuma dica de custo desconhecido',
    ok: (v3.hints ?? []).every((hint) => !/sem custo fixo conhecido/i.test(hint ?? '')),
    actual: v3.hints,
    expected: 'sem a dica de custo desconhecido',
  },
])

await scrollTo(`#stage-setup-cost-block-${v3.stageKey}`, 'center')
await shot('03-v3-custo-por-lote.png')


// ---------------------------------------------------------------------------
// V4 — modalidade "stage_plus_resource" e modalidade da etapa nova
// ---------------------------------------------------------------------------
currentStep = 'v4-stage-plus-resource'
const modeCombined = await selectMode(MODE_FOR_PAYLOAD)
const v4 = await readStage()

record('v4', 'V4 — modalidade "Etapa + recursos" e etapa nova', [
  {
    label: 'seletor assume "Etapa + recursos"',
    ok: modeCombined === MODE_FOR_PAYLOAD && v4.modeValue === MODE_FOR_PAYLOAD,
    actual: { afterChange: modeCombined, rendered: v4.modeValue },
    expected: MODE_FOR_PAYLOAD,
  },
  {
    label: 'campo declarado volta com o valor preservado (não foi apagado)',
    ok: v4.costInputPresent === true && v4.costInputValue === displayOf(stageApi?.setup_cost),
    actual: { present: v4.costInputPresent, value: v4.costInputValue },
    expected: { present: true, value: displayOf(stageApi?.setup_cost) },
  },
  {
    label: 'sem texto de dispensa nesta modalidade',
    ok: v4.notChargedText === null,
    actual: v4.notChargedText,
    expected: null,
  },
  {
    label: 'soma dos recursos cobrada junto do valor declarado',
    ok: v4.blockChargedHint === 'soma cobrada nesta modalidade'
      && norm(v4.rows?.[0]?.math) === expectedV3Math,
    actual: { hint: v4.blockChargedHint, rows: v4.rows },
    expected: { hint: 'soma cobrada nesta modalidade', math: expectedV3Math },
  },
  {
    label: 'nenhum aviso de custo zero com o recurso custeado',
    ok: v4.warning === null,
    actual: v4.warning,
    expected: null,
  },
])

await scrollTo(`#stage-setup-cost-block-${v4.stageKey}`, 'center')
await shot('04-v4-modalidade-etapa-mais-recursos.png')

currentStep = 'v4-new-stage'
await click('#stage-add-stage')
const newStageReady = await waitUntil(
  `document.querySelectorAll('select[id^="stage-setup-cost-mode-"]').length === 2`,
)
const allModes = await evaluate(ALL_MODES)
const newStage = await readStage()

record('v4b', 'V4b — etapa nova nasce na modalidade legada', [
  {
    label: 'etapa nova aparece no editor',
    ok: newStageReady === true && (allModes ?? []).length === 2,
    actual: allModes,
    expected: '2 etapas',
  },
  {
    label: 'etapa nova começa em "stage" (comportamento anterior preservado)',
    ok: allModes?.[1]?.value === 'stage',
    actual: allModes?.[1]?.value,
    expected: 'stage',
  },
  {
    label: 'etapa nova oferece as 3 modalidades',
    ok: JSON.stringify(allModes?.[1]?.options ?? [])
      === JSON.stringify(['stage', 'resource', 'stage_plus_resource']),
    actual: allModes?.[1]?.options,
    expected: ['stage', 'resource', 'stage_plus_resource'],
  },
  {
    label: 'etapa existente mantém a modalidade escolhida',
    ok: allModes?.[0]?.value === MODE_FOR_PAYLOAD,
    actual: allModes?.[0]?.value,
    expected: MODE_FOR_PAYLOAD,
  },
  {
    label: 'seletor da etapa 1 continua sendo o lido pelo roteiro',
    ok: newStage.stageKey === v4.stageKey && newStage.stageCount === 2,
    actual: { stageKey: newStage.stageKey, stageCount: newStage.stageCount },
    expected: { stageKey: v4.stageKey, stageCount: 2 },
  },
])

await scrollTo(`#stage-setup-cost-block-${newStage.stageKey}`, 'start')
await shot('05-v4b-etapa-nova-stage.png')



// ---------------------------------------------------------------------------
// V5 — a modalidade vem do contrato do servidor e volta explícita no payload
// ---------------------------------------------------------------------------
currentStep = 'v5-hydration'

/**
 * `GET` da versão respondido com `setup_cost_mode = resource` (base: a versão
 * real). Se o editor pintar o seletor a partir do contrato, ele abre em
 * `resource` — mesmo que a etapa gravada esteja em `stage`.
 */
capture.hydrationMode = 'resource'
await navigate(
  `/fichas-tecnicas/${SHEET_ID}?tab=versao&version=${VERSION_ID}`,
  `(() => {
    const el = document.querySelector('select[id^="stage-setup-cost-mode-"]');
    return !!el && el.value === 'resource';
  })()`,
  { settle: 1200 },
)
const v5a = await readStage()
capture.hydrationMode = null

record('v5a', 'V5a — modalidade lida do contrato da versão (hidratação)', [
  {
    label: 'seletor abre na modalidade que o servidor devolveu',
    ok: v5a.modeValue === 'resource',
    actual: { rendered: v5a.modeValue, injected: 'resource', stored: stageApi?.setup_cost_mode },
    expected: 'resource',
  },
  {
    label: 'campo declarado dispensado nessa modalidade',
    ok: v5a.costInputPresent === false,
    actual: v5a.costInputPresent,
    expected: false,
  },
  {
    label: 'valor gravado continua legível como informativo',
    ok: v5a.notChargedText === expectedNotCharged,
    actual: v5a.notChargedText,
    expected: expectedNotCharged,
  },
  {
    label: 'bloco de recursos cobrado pela modalidade hidratada',
    ok: v5a.blockChargedHint === 'soma cobrada nesta modalidade',
    actual: v5a.blockChargedHint,
    expected: 'soma cobrada nesta modalidade',
  },
  {
    label: 'GET da versão respondido no navegador (o dev pode repetir o efeito)',
    ok: capture.injected.filter(
      (item) => item.method === 'GET' && item.step === 'v5-hydration',
    ).length >= 1,
    actual: capture.injected.filter(
      (item) => item.method === 'GET' && item.step === 'v5-hydration',
    ).length,
    expected: 1,
  },
])

await scrollTo(`#stage-setup-cost-block-${v5a.stageKey}`, 'center')
await shot('06-v5a-hidratacao-resource.png')

// --- V5b: payload do editor (PUT respondido no navegador, nada gravado) ----
currentStep = 'v5-payload'
await navigate(
  `/fichas-tecnicas/${SHEET_ID}?tab=versao&version=${VERSION_ID}`,
  '!!document.querySelector(\'select[id^="stage-setup-cost-mode-"]\')',
  { settle: 1800 },
)

const beforeSave = await readStage()
const modeForPayload = await selectMode(MODE_FOR_PAYLOAD)

await scrollTo('button.btn-primary.btn-sm', 'center')
await shot('07-v5b-antes-de-salvar.png')

capture.saveActive = true
await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')]
    .find((el) => (el.textContent || '').trim() === 'Salvar rascunho');
  if (!button) throw new Error('botão "Salvar rascunho" ausente');
  if (button.disabled) throw new Error('botão "Salvar rascunho" desabilitado');
  button.click();
  return true;
})()`)

const payloadDeadline = Date.now() + 20000
while (capture.savedPayload === null && Date.now() < payloadDeadline) {
  await sleep(200)
}
capture.saveActive = false

const saved = capture.savedPayload ?? null
const savedStage = saved?.stages?.[0] ?? null
const savedPayloadText = JSON.stringify(saved ?? {})

record('v5b', 'V5b — payload do editor carrega a modalidade (PUT respondido no navegador)', [
  {
    label: 'PUT do editor capturado antes de chegar ao servidor',
    ok: saved !== null,
    actual: saved !== null ? 'capturado' : null,
    expected: 'capturado',
  },
  {
    label: 'payload envia setup_cost_mode explícito',
    ok: savedStage?.setup_cost_mode === MODE_FOR_PAYLOAD,
    actual: savedStage?.setup_cost_mode,
    expected: MODE_FOR_PAYLOAD,
  },
  {
    label: 'valor declarado da etapa viaja como número',
    ok: savedStage?.setup_cost === Number(stageApi?.setup_cost),
    actual: savedStage?.setup_cost,
    expected: Number(stageApi?.setup_cost),
  },
  {
    label: 'vínculo do recurso principal preservado no payload',
    ok: savedStage?.resources?.[0]?.productive_resource_id
      === (stageResourceApi?.productive_resource_id ?? null),
    actual: savedStage?.resources?.[0]?.productive_resource_id ?? null,
    expected: stageResourceApi?.productive_resource_id ?? null,
  },
  {
    label: 'custo fixo do recurso (leitura de tela) não é enviado à API',
    ok: !savedPayloadText.includes('fixed_setup_cost'),
    actual: savedPayloadText.includes('fixed_setup_cost'),
    expected: false,
  },
  {
    label: 'uma única etapa no payload',
    ok: (saved?.stages ?? []).length === 1 && beforeSave.stageCount === 1,
    actual: (saved?.stages ?? []).length,
    expected: 1,
  },
  {
    label: 'estado antes do clique: legado "stage" e depois a modalidade escolhida',
    ok: modeForPayload === MODE_FOR_PAYLOAD && beforeSave.modeValue === 'stage',
    actual: { afterChange: modeForPayload, inicial: beforeSave.modeValue },
    expected: { afterChange: MODE_FOR_PAYLOAD, inicial: 'stage' },
  },
])


// ---------------------------------------------------------------------------
// V6 — higiene: nenhuma escrita real e nenhum erro inesperado
// ---------------------------------------------------------------------------
currentStep = 'v6-hygiene'
const injectedKeys = capture.injected.map((item) => `${item.method} ${item.url}`)
const writes = apiRequests.filter(
  (item) => item.step !== 'login' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(item.method),
)
const unexpectedWrites = writes
  .map((item) => `${item.method} ${item.url}`)
  .filter((key) => !injectedKeys.includes(key))
const costRequests = apiRequests.filter((item) => item.url.includes('/cost'))
const unexpectedApiErrors = apiErrors.filter(
  (item) => !(item.url.includes('/cost') && [409, 422].includes(item.status)),
)
const unexpectedConsoleErrors = consoleErrors.filter((item) => !/status of (409|422)/.test(item.text ?? ''))

record('v6', 'V6 — somente leitura e ausência de erro inesperado', [
  {
    label: 'login real validado',
    ok: login.loggedIn === true && login.hasToken === true,
    actual: { loggedIn: login.loggedIn, hasToken: login.hasToken },
    expected: { loggedIn: true, hasToken: true },
  },
  {
    label: 'única escrita foi o PUT respondido no navegador',
    ok: writes.length === 1 && unexpectedWrites.length === 0,
    actual: { writes: writes.length, unexpected: unexpectedWrites },
    expected: { writes: 1, unexpected: [] },
  },
  {
    label: 'respostas injetadas: 1 PUT de payload e ao menos 1 GET de hidratação',
    ok: capture.injected.filter((item) => item.method === 'PUT').length === 1
      && capture.injected.filter((item) => item.method === 'GET').length >= 1,
    actual: capture.injected.map((item) => item.method),
    expected: ['GET', 'PUT'],
  },
  {
    label: 'nenhum erro de API inesperado',
    ok: unexpectedApiErrors.length === 0,
    actual: unexpectedApiErrors,
    expected: [],
  },
  {
    label: 'erros de console apenas 4xx esperados do motor de custo',
    ok: unexpectedConsoleErrors.length === 0,
    actual: unexpectedConsoleErrors.map((item) => item.text),
    expected: [],
  },
])

// ---------------------------------------------------------------------------
// Encerramento
// ---------------------------------------------------------------------------
const checkValues = Object.values(checks)

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  target: {
    sheetId: SHEET_ID,
    versionId: VERSION_ID,
    stageId: stageApi?.id ?? null,
    storedSetupCostMode: stageApi?.setup_cost_mode ?? null,
    storedSetupCost: stageApi?.setup_cost ?? null,
    primaryResource: stageResourceApi?.productive_resource_id ?? null,
  },
  apiExpectation: {
    setupCostModes: serverModes,
    zeroCostResource: zeroResource
      ? { id: zeroResource.id, name: zeroResource.name, fixed: zeroResource.fixed_setup_cost }
      : null,
    costedResource: costedResource
      ? { id: costedResource.id, name: costedResource.name, fixed: costedResource.fixed_setup_cost }
      : null,
    expectedNotChargedText: expectedNotCharged,
    expectedZeroWarning,
    expectedPerBatchMath: expectedV3Math,
    editedQuantity: QUANTITY_EDITED,
  },
  injected: capture.injected,
  savedPayloadStage: savedStage
    ? {
      setup_cost_mode: savedStage.setup_cost_mode,
      setup_cost: savedStage.setup_cost,
      resources: savedStage.resources,
    }
    : null,
  login,
  totals: {
    checks: checkValues.length,
    checksPassed: checkValues.filter((item) => item.passed).length,
    assertions: checkValues.reduce((total, item) => total + item.assertions.length, 0),
    assertionsPassed: assertionCount,
    costRequests: costRequests.length,
    writes: writes.length,
    unexpectedWrites: unexpectedWrites.length,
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

writeFileSync(join(OUT_DIR, 'r13f2-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

await send('Browser.close').catch(() => {})
chrome.kill()

console.log(JSON.stringify(result.totals, null, 2))
console.log('checks com falha:', checkValues.filter((item) => !item.passed).map((item) => item.title))
process.exit(result.totals.checksPassed === result.totals.checks ? 0 : 1)

