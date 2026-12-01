/**
 * GRAF-IA-DEMO-02 — homologação em navegador real do assistente controlado
 * (voz + texto) do Super Agente.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependência nova.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade, viewport 1600x1000;
 *  - a expectativa de cada resposta é **derivada do payload real da API**
 *    (busca, detalhe e custo), nunca redigitada à mão — o roteiro tem o seu
 *    próprio formatador, independente do módulo do produto;
 *  - a pergunta entra pelo campo de texto do painel (o que a voz produz é a
 *    mesma string); o microfone é exercitado à parte, verificando que o
 *    assistente nunca fica preso;
 *  - a fala é observada por instrumentação de `speechSynthesis.speak`, para
 *    provar o que seria dito em voz alta;
 *  - nenhuma escrita no produto: todo método não seguro em `/api/` é contado
 *    (o `POST /auth/login` da tela é o único esperado).
 *
 * Limitação declarada: captura real de microfone (áudio) não é verificável em
 * headless; o roteiro cobre o caminho de erro/recuperação e o relatório registra
 * a pendência de validação manual.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const API_URL = `${BASE_URL}/api/v1`
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9352
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-ia-demo-02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Rota onde o cabeçalho do shell oferece a entrada global do Super Agente. */
const ROUTE = '/fichas-tecnicas'

/**
 * Origens externas do layout já existente (fontes web declaradas no CSS do
 * produto). Não são do assistente: entram na allowlist para que a rodada saiba
 * distinguir "fonte do layout" de "requisição estranha" ao assistente.
 */
const WEBFONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']
const WEBSAFE_ORIGINS = [BASE_URL, ...WEBFONT_ORIGINS]

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))


// ---------------------------------------------------------------------------
// Infra CDP
// ---------------------------------------------------------------------------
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
const insecureMethods = []
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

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

listeners.push((message) => {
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

    if (request.url.includes('/api/')) {
      apiRequests.push({ step: currentStep, method, url: request.url })

      if (!SAFE_METHODS.includes(method)) {
        insecureMethods.push({ step: currentStep, method, url: request.url })
      }
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { response } = message.params

    if (response.status >= 400 && response.url.includes('/api/')) {
      apiErrors.push({ step: currentStep, status: response.status, url: response.url })
    }
  }
})

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attached.sessionId

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false,
}, sessionId)

/**
 * Instrumentação da fala: registra cada `speak()` (texto, idioma e voz) antes de
 * delegar ao navegador. O áudio em si não é capturado — o que se prova é que a
 * resposta é falada, em pt-BR, com o mesmo texto exibido na tela.
 */
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const state = { spoken: [], cancels: 0 };
    window.__gprosSpeech = state;
    if (typeof window.speechSynthesis === 'undefined') return;
    const synth = window.speechSynthesis;
    const originalSpeak = synth.speak.bind(synth);
    synth.speak = (utterance) => {
      state.spoken.push({
        text: utterance.text,
        lang: utterance.lang,
        voice: utterance.voice ? utterance.voice.name : null,
      });
      try {
        return originalSpeak(utterance);
      } catch (error) {
        state.speakError = String(error && error.message ? error.message : error);
        return undefined;
      }
    };
    const originalCancel = synth.cancel.bind(synth);
    synth.cancel = () => {
      state.cancels += 1;
      return originalCancel();
    };
  })()`,
}, sessionId)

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

/** Texto normalizado no Node: nenhuma barra invertida viaja para o navegador. */
const norm = (value) => {
  if (typeof value !== 'string') return null
  const collapsed = value.split(/\s+/).filter(Boolean).join(' ').trim()
  return collapsed === '' ? null : collapsed
}

/** Leitura do log do assistente + estado + microfone + avisos. */
const READ_ASSISTANT = `(() => {
  const textOf = (node) => (node && typeof node.innerText === 'string' ? node.innerText : '');
  const attr = (selector, name) => {
    const node = document.querySelector(selector);

    return node ? node.getAttribute(name) : null;
  };
  const nodes = Array.from(document.querySelectorAll('[data-super-agent-message]')).map((node) => ({
    role: node.getAttribute('data-super-agent-message'),
    status: node.getAttribute('data-super-agent-reply-status'),
    intent: node.getAttribute('data-super-agent-intent'),
    text: textOf(node.querySelector('p')),
    source: textOf(node.querySelector('[data-super-agent-source]')),
  }));
  const last = nodes.length > 0 ? nodes[nodes.length - 1] : null;
  const mic = document.querySelector('[data-super-agent-mic]');

  return {
    count: nodes.length,
    assistantCount: nodes.filter((entry) => entry.role === 'assistant').length,
    userTexts: nodes.filter((entry) => entry.role === 'user').map((entry) => entry.text),
    last,
    state: attr('[data-super-agent-state]', 'data-super-agent-state'),
    stateLabel: textOf(document.querySelector('[data-super-agent-state]')),
    mic: mic ? mic.getAttribute('data-super-agent-mic') : null,
    micDisabled: mic ? mic.disabled : null,
    micError: textOf(document.querySelector('[data-super-agent-mic-error]')),
    speechError: textOf(document.querySelector('[data-super-agent-speech-error]')),
    voiceNotice: textOf(document.querySelector('[data-super-agent-voice-notice]')),
    voiceLabel: textOf(document.querySelector('[data-super-agent-voice]')),
    stopVisible: !!document.querySelector('[data-super-agent-stop-speech]'),
    examples: Array.from(document.querySelectorAll('[aria-label="Perguntas de exemplo"] button'))
      .map((button) => textOf(button)),
    inputReadOnly: (() => {
      const input = document.querySelector('[data-super-agent-input]');

      return input ? input.readOnly : null;
    })(),
    spoken: (window.__gprosSpeech && window.__gprosSpeech.spoken) || [],
    cancels: (window.__gprosSpeech && window.__gprosSpeech.cancels) || 0,
    recognition: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    synthesis: typeof window.speechSynthesis !== 'undefined'
      && typeof window.SpeechSynthesisUtterance !== 'undefined',
    secureContext: window.isSecureContext === true,
    voices: (typeof window.speechSynthesis !== 'undefined'
      ? window.speechSynthesis.getVoices()
      : []).map((voice) => voice.lang + '|' + voice.name),
  };
})()`

const readAssistant = async () => JSON.parse(JSON.stringify(await evaluate(READ_ASSISTANT) ?? null))


/**
 * Envia uma pergunta pelo campo de texto do painel e espera a resposta.
 *
 * O React é controlado: o valor entra pelo setter nativo + `input`, senão o
 * estado do componente não vê a digitação.
 */
async function ask(question) {
  const before = await evaluate(`document.querySelectorAll('[data-super-agent-message]').length`)

  await evaluate(`(() => {
    const input = document.querySelector('[data-super-agent-input]');
    if (!input) throw new Error('campo de pergunta ausente');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(question)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return input.value;
  })()`)
  await sleep(160)

  await evaluate(`(() => {
    const send = document.querySelector('[data-super-agent-send]');
    if (!send) throw new Error('botão enviar ausente');
    if (send.disabled) throw new Error('botão enviar desabilitado com pergunta preenchida');
    send.click();
    return true;
  })()`)

  const replied = await waitForReply(before)

  await sleep(450)

  return { replied, log: await readAssistant() }
}

/** Espera a última mensagem virar uma resposta de assistente já concluída. */
const waitForReply = (before) => waitUntil(`(() => {
  const nodes = Array.from(document.querySelectorAll('[data-super-agent-message]'));
  if (nodes.length <= ${before}) return false;
  const last = nodes[nodes.length - 1];
  if (!last || last.getAttribute('data-super-agent-message') !== 'assistant') return false;
  if (!last.getAttribute('data-super-agent-reply-status')) return false;
  const status = document.querySelector('[data-super-agent-state]');
  return !status || status.getAttribute('data-super-agent-state') !== 'querying';
})()`, { timeout: 30000 })

/** Pergunta pelo botão de exemplo (o caminho de quem só clica). */
async function askExample(index, expectedText) {
  const before = await evaluate(`document.querySelectorAll('[data-super-agent-message]').length`)
  await click(`[aria-label="Perguntas de exemplo"] li:nth-child(${index}) button`)

  const replied = await waitForReply(before)
  await sleep(450)

  return { replied, expectedText, log: await readAssistant() }
}

/** Encerra a leitura em voz alta e devolve o assistente ao estado pronto. */
async function releaseSpeech() {
  const state = await evaluate(
    `(() => { const el = document.querySelector('[data-super-agent-state]'); return el ? el.getAttribute('data-super-agent-state') : null; })()`,
  )

  if (state !== 'responding') return state

  const stopped = await evaluate(`(() => {
    const button = document.querySelector('[data-super-agent-stop-speech]');
    if (!button) return false;
    button.click();
    return true;
  })()`)

  await waitUntil(
    `(() => { const el = document.querySelector('[data-super-agent-state]'); return el && el.getAttribute('data-super-agent-state') === 'ready'; })()`,
    { timeout: 8000 },
  )

  return stopped ? 'ready' : state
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

// ---------------------------------------------------------------------------
// Expectativa externa: leitura direta da API com o próprio login do sistema
// ---------------------------------------------------------------------------

const loginResponse = await fetch(`${API_URL}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({ email, password }),
})
const loginBody = await loginResponse.json()
const token = loginBody.token ?? loginBody.data?.token ?? null

if (!token) throw new Error('não foi possível obter token para a expectativa externa')

const api = async (path) => {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
  let body = null
  try {
    body = await response.json()
  } catch {
    body = null
  }

  return { status: response.status, body }
}

/** Formatador próprio do roteiro — independente do módulo do produto. */
const MONEY = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const QUANTITY = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })
const money = (value) => `R$ ${MONEY.format(Number(value))}`
const quantityText = (value) => QUANTITY.format(Number(value))
const listCodes = (codes) => (codes.length === 1
  ? codes[0]
  : `${codes.slice(0, -1).join(', ')} e ${codes[codes.length - 1]}`)


// ---------------------------------------------------------------------------
// Expectativa Q1 — fichas técnicas ativas
// ---------------------------------------------------------------------------
const activeList = await api('/technical-sheets?status=active&per_page=100')
const activeRows = activeList.body?.data ?? []
const activeTotal = typeof activeList.body?.meta?.total === 'number'
  ? activeList.body.meta.total
  : activeRows.length
const activeCodes = activeRows.slice(0, 3).map((sheet) => sheet.code)

const expectQ1 = {
  status: activeList.status,
  total: activeTotal,
  codes: activeCodes,
  text: (() => {
    if (activeTotal === 0) return 'Nenhuma ficha técnica está ativa nesta empresa agora.'
    if (activeCodes.length === 0) return `São ${activeTotal} fichas técnicas ativas.`
    if (activeTotal <= 3) {
      const opening = activeTotal === 1
        ? 'Há 1 ficha técnica ativa'
        : `São ${activeTotal} fichas técnicas ativas`

      return `${opening}: ${listCodes(activeCodes)}.`
    }

    return `São ${activeTotal} fichas técnicas ativas. As três primeiras são ${listCodes(activeCodes)}.`
  })(),
  source: `GET /technical-sheets?status=active&per_page=100 · ${activeTotal} registro(s)`,
}

// ---------------------------------------------------------------------------
// Expectativa Q2 — custo de 3 lotes da ficha LUM (versão ativa, motor real)
// ---------------------------------------------------------------------------
const LUM_TERM = 'LUM'
const LUM_QUESTION = 'Qual o custo de 3 lotes da ficha LUM?'
const LUM_QUANTITY = 3

const lumSearch = await api(`/technical-sheets?q=${LUM_TERM}&per_page=100`)
const lumRows = lumSearch.body?.data ?? []
const lumSheet = lumRows[0] ?? null
const lumDetail = lumSheet
  ? await api(`/technical-sheets/${lumSheet.id}`)
  : { status: 0, body: null }
const lumVersions = lumDetail.body?.data?.versions ?? []
const lumActiveVersion = lumVersions.find((version) => version.status === 'active') ?? null
const lumCostResponse = lumSheet && lumActiveVersion
  ? await api(
    `/technical-sheets/${lumSheet.id}/versions/${lumActiveVersion.id}/cost?quantity=${LUM_QUANTITY}`,
  )
  : { status: 0, body: null }
const lumCost = lumCostResponse.body?.data ?? null

const expectQ2 = {
  searchStatus: lumSearch.status,
  searchTotal: lumSearch.body?.meta?.total ?? lumRows.length,
  sheetId: lumSheet?.id ?? null,
  sheetCode: lumSheet?.code ?? null,
  activeVersionId: lumActiveVersion?.id ?? null,
  activeVersionNumber: lumActiveVersion?.version ?? null,
  costStatus: lumCostResponse.status,
  totals: lumCost?.totals ?? null,
  quantity: lumCost?.quantity ?? null,
  baseQuantity: lumCost?.base_quantity ?? null,
  baseUnit: lumCost?.base_unit ?? null,
  text: lumCost?.totals
    ? `A ficha ${lumSheet.code}, versão ${lumCost.version}, custa ${money(lumCost.totals.total)} para ` +
      `${quantityText(lumCost.quantity)} lotes — ${money(lumCost.totals.unit_cost)} por lote.`
    : null,
  source: lumCost?.totals
    ? `ficha ${lumSheet.id} · versão ${lumActiveVersion.id} (nº ${lumCost.version}) · ` +
      `Q=${quantityText(lumCost.quantity)} · lote base ` +
      `${quantityText(lumCost.base_quantity)} ${lumCost.base_unit}`
    : null,
}



// ---------------------------------------------------------------------------
// Expectativa Q4 — custo de referência do material ACM
// ---------------------------------------------------------------------------
const ACM_TERM = 'ACM'
const ACM_QUESTION = 'Quanto custa o metro quadrado da placa ACM?'
const acmSearch = await api(`/materials?search=${ACM_TERM}&per_page=50`)
const acmRows = acmSearch.body?.data ?? []
const acmMaterial = acmRows[0] ?? null

const expectQ4 = {
  searchStatus: acmSearch.status,
  searchTotal: acmSearch.body?.meta?.total ?? acmRows.length,
  id: acmMaterial?.id ?? null,
  code: acmMaterial?.code ?? null,
  name: acmMaterial?.name ?? null,
  referenceCost: acmMaterial?.reference_cost ?? null,
  unitLabel: acmMaterial?.unit_label ?? null,
  text: acmMaterial
    ? `${acmMaterial.name} está a ${money(acmMaterial.reference_cost)} por ${acmMaterial.unit_label}.`
    : null,
  source: acmMaterial ? `material ${acmMaterial.id} · ${acmMaterial.code}` : null,
}

// ---------------------------------------------------------------------------
// Expectativa de ambiguidade — termo que casa com várias fichas
// ---------------------------------------------------------------------------
const AMBIGUOUS_TERM = '407447'
const AMBIGUOUS_QUESTION = 'Qual o custo de 1 lote da ficha 407447?'
const ambiguousSearch = await api(`/technical-sheets?q=${AMBIGUOUS_TERM}&per_page=100`)
const ambiguousRows = ambiguousSearch.body?.data ?? []

const expectAmbiguous = {
  status: ambiguousSearch.status,
  matched: ambiguousRows.length,
  codes: ambiguousRows.map((sheet) => sheet.code),
  text: `Encontrei ${ambiguousRows.length} fichas para "${AMBIGUOUS_TERM}": ` +
    `${listCodes(ambiguousRows.slice(0, 3).map((sheet) => `${sheet.code} (${sheet.name})`))}. ` +
    'Qual delas você quer?',
  source: `GET /technical-sheets?q=${AMBIGUOUS_TERM} · ${ambiguousRows.length} resultado(s)`,
}

// ---------------------------------------------------------------------------
// Expectativas de recusa honesta
// ---------------------------------------------------------------------------
const NOT_FOUND_TERM = 'ZZZNAOEXISTE'
const NOT_FOUND_QUESTION = `Qual o custo de 1 lote da ficha ${NOT_FOUND_TERM}?`
const expectNotFound = {
  text: `Não encontrei ficha técnica para "${NOT_FOUND_TERM}". Diga o código ou o nome do produto.`,
  source: `GET /technical-sheets?q=${NOT_FOUND_TERM} · 0 resultado(s)`,
}

const OUT_OF_SCOPE_QUESTION = 'Qual a previsão do tempo em São Paulo amanhã?'
const OUT_OF_SCOPE_TEXT =
  'Não tenho esse dado no sistema. Posso mostrar as fichas técnicas ativas, o custo de uma ficha por lote e o custo de um material.'

const OUT_OF_RANGE_QUESTION = 'Qual o custo de 100 lotes da ficha LUM?'
const OUT_OF_RANGE_TEXT = 'Consigo calcular de 1 a 99 lotes por pergunta. Quantos lotes você quer?'

const MISSING_TERM_QUESTION = 'Qual o custo da ficha?'
const MISSING_TERM_TEXT =
  'Qual ficha você quer consultar? Diga o código ou o nome do produto, como LUM.'

console.log('[expectativa] Q1', expectQ1.total, 'fichas |', expectQ1.text)
console.log('[expectativa] Q2', expectQ2.costStatus, '|', expectQ2.text)
console.log('[expectativa] Q4', expectQ4.searchStatus, '|', expectQ4.text)
console.log('[expectativa] ambíguo', expectAmbiguous.matched, 'fichas |', expectAmbiguous.text)

// ---------------------------------------------------------------------------
// Login real pela tela
// ---------------------------------------------------------------------------
const T0 = Date.now()

currentStep = 'login'
await navigate('/login', `!!document.querySelector('#email')`, { settle: 900 })

await evaluate(`(() => {
  const set = (selector, value) => {
    const input = document.querySelector(selector);
    if (!input) throw new Error('campo ausente: ' + selector);
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  set('#email', ${JSON.stringify(email)});
  set('#password', ${JSON.stringify(password)});
  const submit = document.querySelector('form button[type="submit"]')
    || document.querySelector('button[type="submit"]');
  if (!submit) throw new Error('botão de login ausente');
  submit.click();
  return true;
})()`)

const loggedIn = await waitUntil(`location.pathname !== '/login'`, { timeout: 30000 })

if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')

// A casca autentica (empresa/funções) depois do redirect: sem esta espera o
// app ainda está resolvendo contexto e pode devolver a pessoa ao login.
await sleep(2500)

// Rota-alvo vinda de link direto, com a casca já pronta.
await send('Page.navigate', { url: `${BASE_URL}${ROUTE}` }, sessionId)
await waitUntil(
  `location.pathname === ${JSON.stringify(ROUTE)} && !!document.querySelector('[data-super-agent-entry="global"]')`,
  { timeout: 25000 },
)
await waitUntil(
  `!document.body.innerText.includes('Empresa não definida')`,
  { timeout: 15000 },
)
await sleep(1500)

const loginMs = Date.now() - T0
const shell = await evaluate(`(() => ({
  pathname: location.pathname,
  hasEntry: !!document.querySelector('[data-super-agent-entry="global"]'),
  userVisible: document.body.innerText.includes('Administrador'),
}))()`)

console.log('[login] sessão pronta em', loginMs, 'ms ·', shell)



// ---------------------------------------------------------------------------
// V1 — entrada global e conteúdo declarado do painel
// ---------------------------------------------------------------------------
currentStep = 'V1-abertura'
const trigger = await evaluate(`(() => {
  const entry = document.querySelector('[data-super-agent-entry="global"]');
  if (!entry) return null;
  return { label: (entry.getAttribute('aria-label') || entry.textContent || '').trim() };
})()`)

// O header é SSR: o botão existe antes da hidratação. Clicar cedo não abre nada,
// então o roteiro insiste até o painel montar (dev compila a rota na primeira vez).
let openAttempts = 0
let opened = false

while (openAttempts < 6 && !opened) {
  openAttempts += 1
  const currentPath = await evaluate('location.pathname')

  if (currentPath !== ROUTE) {
    throw new Error(`rota saiu de ${ROUTE} para ${currentPath} antes de abrir o painel`)
  }

  await click('[data-super-agent-entry="global"]')
  opened = await waitUntil(
    `!!document.querySelector('[data-super-agent-assistant]')
      && !!document.querySelector('[data-super-agent-overlay]')
      && document.querySelectorAll('[aria-label="Perguntas de exemplo"] li button').length > 0`,
    { timeout: 5000 },
  )

  if (!opened) await sleep(1500)
}
await sleep(700)

const opening = await readAssistant()
const panel = await evaluate(`(() => {
  const dialog = document.querySelector('[data-super-agent-mode]');
  const title = document.querySelector('[role="dialog"] h2');
  const badge = title && title.parentElement ? title.parentElement.querySelector('span') : null;
  const context = document.querySelector('[data-super-agent-context]');
  const texts = Array.from(document.querySelectorAll('[role="dialog"] p'))
    .map((node) => node.innerText.replace(/\\s+/g, ' ').trim());
  const lead = texts.find((text) => text.startsWith('Eu falo e ouço'));

  return {
    mode: dialog ? dialog.getAttribute('data-super-agent-mode') : null,
    title: title ? title.innerText.trim() : null,
    badge: badge ? badge.innerText.trim() : null,
    context: context ? context.innerText.replace(/\\s+/g, ' ').trim() : null,
    lead: lead || null,
    readOnlyNote: texts.some((text) => text.startsWith('Consultas somente leitura')),
    focusInsidePanel: (() => {
      const active = document.activeElement;

      return !!(active && dialog && dialog.contains(active));
    })(),
  };
})()`)
await shot('01-painel-aberto.png')

record('V1', 'Entrada global abre o painel com o conteúdo declarado', [
  { label: 'entrada global presente no cabeçalho', ok: trigger !== null, actual: trigger },
  { label: 'painel montado', ok: opened === true, actual: { opened, openAttempts } },
  { label: 'contexto do painel é global', ok: panel.mode === 'global', actual: panel.mode },
  { label: 'título é o Super Agente', ok: panel.title === 'Super Agente', actual: panel.title },
  { label: 'selo Demonstração', ok: (norm(panel.badge) ?? '').toLowerCase() === 'demonstração', actual: panel.badge },
  {
    label: 'rota do contexto é a rota atual',
    ok: panel.context === `Global · ${ROUTE}`,
    actual: panel.context,
    expected: `Global · ${ROUTE}`,
  },
  {
    label: 'lead descreve as três consultas reais',
    ok: norm(panel.lead) === norm('Eu falo e ouço em português do Brasil e respondo com os dados do próprio sistema: fichas técnicas ativas, custo estimado de uma ficha por lote e custo de um material.'),
    actual: panel.lead,
  },
  {
    label: 'saudação do assistente',
    ok: norm(opening.last?.text) === norm('Pergunte em voz alta ou por texto. Sei listar as fichas técnicas ativas, calcular o custo de uma ficha por lote e informar o custo de um material.'),
    actual: opening.last?.text ?? null,
  },
  {
    label: 'estado inicial pronto para ouvir',
    ok: opening.state === 'ready' && opening.stateLabel === 'Pronto para ouvir',
    actual: `${opening.state} / ${opening.stateLabel}`,
  },
  {
    label: 'três perguntas de exemplo',
    ok: JSON.stringify(opening.examples) === JSON.stringify([
      'Quais fichas técnicas estão ativas?',
      'Qual o custo de 3 lotes da ficha LUM?',
      'Quanto custa o metro quadrado da placa ACM?',
    ]),
    actual: opening.examples,
  },
  { label: 'reconhecimento de voz disponível', ok: opening.recognition === true, actual: opening.recognition },
  { label: 'síntese de voz disponível', ok: opening.synthesis === true, actual: opening.synthesis },
  {
    label: 'microfone habilitado, sem aviso de indisponibilidade',
    ok: opening.micDisabled === false && norm(opening.voiceNotice) === null,
    actual: { disabled: opening.micDisabled, notice: opening.voiceNotice },
  },
  { label: 'nota de consulta somente leitura', ok: panel.readOnlyNote === true },
  { label: 'foco já dentro do painel', ok: panel.focusInsidePanel === true },
])


/** Caminhos de API (`/api/v1/...`) chamados durante o passo corrente. */
const stepPaths = () => apiRequests
  .filter((entry) => entry.step === currentStep)
  .map((entry) => entry.url.replace(`${API_URL}`, ''))

/** Última fala registrada no log lido (texto, idioma e voz). */
const lastSpeech = (log) => (Array.isArray(log?.spoken) && log.spoken.length > 0
  ? log.spoken[log.spoken.length - 1]
  : null)


// ---------------------------------------------------------------------------
// V2 — Q1 pelo botão de exemplo (fichas técnicas ativas)
// ---------------------------------------------------------------------------
currentStep = 'V2-lista-ativas'
const v2 = await askExample(1, 'Quais fichas técnicas estão ativas?')
const v2Speech = lastSpeech(v2.log)
const v2Paths = stepPaths()
await releaseSpeech()
await shot('02-q1-lista-ativas.png')

record('V2', 'Q1 — lista as fichas técnicas ativas com o total real', [
  { label: 'resposta chegou', ok: v2.replied === true },
  {
    label: 'texto igual ao derivado da API',
    ok: norm(v2.log.last?.text) === norm(expectQ1.text),
    actual: v2.log.last?.text ?? null,
    expected: expectQ1.text,
  },
  {
    label: 'intenção sheets.list',
    ok: v2.log.last?.intent === 'sheets.list',
    actual: v2.log.last?.intent,
  },
  {
    label: 'situação answered',
    ok: v2.log.last?.status === 'answered',
    actual: v2.log.last?.status,
  },
  {
    label: 'rodapé de origem com o total real',
    ok: norm(v2.log.last?.source) === norm(expectQ1.source),
    actual: v2.log.last?.source ?? null,
    expected: expectQ1.source,
  },
  {
    label: 'pergunta registrada como foi clicada',
    ok: v2.log.userTexts[0] === 'Quais fichas técnicas estão ativas?',
    actual: v2.log.userTexts[0] ?? null,
  },
  {
    label: 'fala idêntica ao texto exibido, em pt-BR',
    ok: norm(v2Speech?.text) === norm(expectQ1.text) && (v2Speech?.lang ?? '').startsWith('pt'),
    actual: v2Speech,
  },
  {
    label: 'uma única chamada, só de leitura, ao recurso certo',
    ok: v2Paths.length === 1 && v2Paths[0] === '/technical-sheets?status=active&per_page=100',
    actual: v2Paths,
  },
  {
    label: 'campo de pergunta limpo e liberado',
    ok: v2.log.inputReadOnly === false && v2.log.userTexts.length === 1,
    actual: { readOnly: v2.log.inputReadOnly, userTexts: v2.log.userTexts.length },
  },
])

// ---------------------------------------------------------------------------
// V3 — Q2 por texto (custo de 3 lotes da ficha LUM, motor real)
// ---------------------------------------------------------------------------
currentStep = 'V3-custo-lotes'
const v3 = await ask(LUM_QUESTION)
const v3Speech = lastSpeech(v3.log)
const v3Paths = stepPaths()
await releaseSpeech()
await shot('03-q2-custo-3-lotes.png')

const v3ExpectedPaths = [
  `/technical-sheets?q=${LUM_TERM}&per_page=100`,
  `/technical-sheets/${expectQ2.sheetId}`,
  `/technical-sheets/${expectQ2.sheetId}/versions/${expectQ2.activeVersionId}/cost?quantity=${LUM_QUANTITY}`,
]

record('V3', 'Q2 — custo de 3 lotes da ficha LUM pela versão ativa', [
  { label: 'resposta chegou', ok: v3.replied === true },
  {
    label: 'custo calculado pelo motor (status 200 na expectativa)',
    ok: expectQ2.costStatus === 200 && expectQ2.totals !== null,
    actual: { status: expectQ2.costStatus, totals: expectQ2.totals },
  },
  {
    label: 'texto igual ao derivado da API',
    ok: norm(v3.log.last?.text) === norm(expectQ2.text),
    actual: v3.log.last?.text ?? null,
    expected: expectQ2.text,
  },
  {
    label: 'intenção sheets.cost',
    ok: v3.log.last?.intent === 'sheets.cost',
    actual: v3.log.last?.intent,
  },
  {
    label: 'situação answered',
    ok: v3.log.last?.status === 'answered',
    actual: v3.log.last?.status,
  },
  {
    label: 'rodapé de origem com ficha, versão, quantidade e lote base',
    ok: norm(v3.log.last?.source) === norm(expectQ2.source),
    actual: v3.log.last?.source ?? null,
    expected: expectQ2.source,
  },
  {
    label: 'fala idêntica ao texto exibido, em pt-BR',
    ok: norm(v3Speech?.text) === norm(expectQ2.text) && (v3Speech?.lang ?? '').startsWith('pt'),
    actual: v3Speech,
  },
  {
    label: 'três chamadas só de leitura: busca, detalhe e custo da versão ativa',
    ok: JSON.stringify(v3Paths) === JSON.stringify(v3ExpectedPaths),
    actual: v3Paths,
    expected: v3ExpectedPaths,
  },
])


// ---------------------------------------------------------------------------
// V4 — Q4 (custo de referência do material ACM; nenhuma ficha envolvida)
// ---------------------------------------------------------------------------
currentStep = 'V4-custo-material'
const v4 = await ask(ACM_QUESTION)
const v4Speech = lastSpeech(v4.log)
const v4Paths = stepPaths()
await releaseSpeech()
await shot('04-q4-custo-material.png')

record('V4', 'Q4 — custo de referência do material ACM', [
  { label: 'resposta chegou', ok: v4.replied === true },
  {
    label: 'material encontrado na busca real',
    ok: expectQ4.searchStatus === 200 && expectQ4.id !== null,
    actual: { status: expectQ4.searchStatus, id: expectQ4.id, code: expectQ4.code },
  },
  {
    label: 'texto igual ao derivado da API',
    ok: norm(v4.log.last?.text) === norm(expectQ4.text),
    actual: v4.log.last?.text ?? null,
    expected: expectQ4.text,
  },
  {
    label: 'intenção materials.cost',
    ok: v4.log.last?.intent === 'materials.cost',
    actual: v4.log.last?.intent,
  },
  {
    label: 'situação answered',
    ok: v4.log.last?.status === 'answered',
    actual: v4.log.last?.status,
  },
  {
    label: 'rodapé de origem com id e código do material',
    ok: norm(v4.log.last?.source) === norm(expectQ4.source),
    actual: v4.log.last?.source ?? null,
    expected: expectQ4.source,
  },
  {
    label: 'fala idêntica ao texto exibido, em pt-BR',
    ok: norm(v4Speech?.text) === norm(expectQ4.text) && (v4Speech?.lang ?? '').startsWith('pt'),
    actual: v4Speech,
  },
  {
    label: 'uma única chamada, ao recurso de materiais (nenhuma ficha)',
    ok: v4Paths.length === 1 && v4Paths[0] === `/materials?search=${ACM_TERM}&per_page=50`,
    actual: v4Paths,
  },
])

// ---------------------------------------------------------------------------
// V5 — ambiguidade: o assistente não escolhe no chute
// ---------------------------------------------------------------------------
currentStep = 'V5-ambiguidade'
const v5 = await ask(AMBIGUOUS_QUESTION)
const v5Paths = stepPaths()
await releaseSpeech()
await shot('05-ambiguidade-407447.png')

record('V5', 'Termo com várias fichas pede refinamento e não consulta custo', [
  { label: 'resposta chegou', ok: v5.replied === true },
  {
    label: 'a busca real devolve mais de uma ficha com o mesmo peso',
    ok: expectAmbiguous.matched > 1,
    actual: { matched: expectAmbiguous.matched, codes: expectAmbiguous.codes },
  },
  {
    label: 'texto igual ao derivado da API (até três fichas, sem escolher)',
    ok: norm(v5.log.last?.text) === norm(expectAmbiguous.text),
    actual: v5.log.last?.text ?? null,
    expected: expectAmbiguous.text,
  },
  {
    label: 'situação needs_refinement',
    ok: v5.log.last?.status === 'needs_refinement',
    actual: v5.log.last?.status,
  },
  {
    label: 'rodapé de origem com o termo e a contagem',
    ok: norm(v5.log.last?.source) === norm(expectAmbiguous.source),
    actual: v5.log.last?.source ?? null,
    expected: expectAmbiguous.source,
  },
  {
    label: 'nenhuma consulta de custo foi feita',
    ok: v5Paths.every((path) => !path.includes('/cost')),
    actual: v5Paths,
  },
  {
    label: 'uma única chamada de busca',
    ok: v5Paths.length === 1,
    actual: v5Paths,
  },
])

// ---------------------------------------------------------------------------
// V6 — termo inexistente: recusa honesta, sem inventar número
// ---------------------------------------------------------------------------
currentStep = 'V6-nao-encontrado'
const v6 = await ask(NOT_FOUND_QUESTION)
const v6Paths = stepPaths()
await releaseSpeech()
await shot('06-nao-encontrado.png')

record('V6', 'Termo inexistente recebe recusa honesta com a origem da busca', [
  { label: 'resposta chegou', ok: v6.replied === true },
  {
    label: 'texto igual ao derivado da API',
    ok: norm(v6.log.last?.text) === norm(expectNotFound.text),
    actual: v6.log.last?.text ?? null,
    expected: expectNotFound.text,
  },
  {
    label: 'situação not_found',
    ok: v6.log.last?.status === 'not_found',
    actual: v6.log.last?.status,
  },
  {
    label: 'rodapé de origem mostra 0 resultado(s)',
    ok: norm(v6.log.last?.source) === norm(expectNotFound.source),
    actual: v6.log.last?.source ?? null,
    expected: expectNotFound.source,
  },
  {
    label: 'nenhuma chamada de custo',
    ok: v6Paths.every((path) => !path.includes('/cost')),
    actual: v6Paths,
  },
])


// ---------------------------------------------------------------------------
// V7 — guardas locais: fora do escopo, quantidade inválida e termo ausente
//        (nenhuma delas pode gerar requisição)
// ---------------------------------------------------------------------------
currentStep = 'V7-guardas'
const v7a = await ask(OUT_OF_SCOPE_QUESTION)
await releaseSpeech()
const v7b = await ask(OUT_OF_RANGE_QUESTION)
await releaseSpeech()
const v7c = await ask(MISSING_TERM_QUESTION)
await releaseSpeech()
const v7Paths = stepPaths()
await shot('07-guardas-locais.png')

record('V7', 'Guardas locais respondem sem consultar a API', [
  { label: 'as três respostas chegaram', ok: v7a.replied && v7b.replied && v7c.replied },
  {
    label: 'pergunta fora do escopo devolve a lista do que eu sei fazer',
    ok: norm(v7a.log.last?.text) === norm(OUT_OF_SCOPE_TEXT),
    actual: v7a.log.last?.text ?? null,
    expected: OUT_OF_SCOPE_TEXT,
  },
  {
    label: 'fora do escopo: situação unsupported e sem rodapé de origem',
    ok: v7a.log.last?.status === 'unsupported' && v7a.log.last?.intent === 'unknown' && !v7a.log.last?.source,
    actual: { status: v7a.log.last?.status, intent: v7a.log.last?.intent, source: v7a.log.last?.source },
  },
  {
    label: 'quantidade acima do limite pede repetição',
    ok: norm(v7b.log.last?.text) === norm(OUT_OF_RANGE_TEXT)
      && v7b.log.last?.status === 'needs_refinement',
    actual: v7b.log.last?.text ?? null,
    expected: OUT_OF_RANGE_TEXT,
  },
  {
    label: 'ficha sem termo pede o código ou o nome',
    ok: norm(v7c.log.last?.text) === norm(MISSING_TERM_TEXT)
      && v7c.log.last?.status === 'needs_refinement',
    actual: v7c.log.last?.text ?? null,
    expected: MISSING_TERM_TEXT,
  },
  {
    label: 'nenhuma requisição de API nas três guardas',
    ok: v7Paths.length === 0,
    actual: v7Paths,
  },
])

// ---------------------------------------------------------------------------
// V8 — a resposta é falada em pt-BR e a leitura pode ser interrompida
// ---------------------------------------------------------------------------
currentStep = 'V8-voz'
const spokenSoFar = (v4.log.spoken ?? []).map((entry) => entry.text)
const languages = (v4.log.spoken ?? []).map((entry) => entry.lang)
const v8 = await ask(LUM_QUESTION)
const duringSpeech = await readAssistant()
const stopAvailable = duringSpeech.state === 'responding' && duringSpeech.stopVisible === true
const cancelsBefore = duringSpeech.cancels
await click('[data-super-agent-stop-speech]')
const stoppedToReady = await waitUntil(
  `(() => { const el = document.querySelector('[data-super-agent-state]'); return el && el.getAttribute('data-super-agent-state') === 'ready'; })()`,
  { timeout: 8000 },
)
const afterStop = await readAssistant()
await shot('08-leitura-interrompida.png')

record('V8', 'Respostas faladas em pt-BR com leitura interrompível', [
  {
    label: 'as respostas de Q1, Q2 e Q4 foram faladas',
    ok: spokenSoFar.length >= 3,
    actual: spokenSoFar,
  },
  {
    label: 'o que é falado é igual ao que é exibido',
    ok: norm(spokenSoFar[0]) === norm(expectQ1.text)
      && norm(spokenSoFar[1]) === norm(expectQ2.text)
      && norm(spokenSoFar[2]) === norm(expectQ4.text),
    actual: spokenSoFar,
    expected: [expectQ1.text, expectQ2.text, expectQ4.text],
  },
  {
    label: 'todas as falas em pt-BR',
    ok: languages.length >= 3 && languages.every((lang) => (lang ?? '').startsWith('pt-BR')),
    actual: languages,
  },
  {
    label: 'estado "Respondendo em voz alta…" com botão de parar',
    ok: stopAvailable,
    actual: { state: duringSpeech.state, stopVisible: duringSpeech.stopVisible },
  },
  {
    label: 'parar a leitura devolve o estado pronto',
    ok: stoppedToReady === true && afterStop.state === 'ready',
    actual: { stoppedToReady, state: afterStop.state },
  },
  {
    label: 'o cancelamento da fala foi contabilizado pelo navegador',
    ok: afterStop.cancels > cancelsBefore,
    actual: { before: cancelsBefore, after: afterStop.cancels },
  },
  {
    label: 'nenhum erro de síntese exibido',
    ok: norm(afterStop.speechError) === null,
    actual: afterStop.speechError,
  },
])


// ---------------------------------------------------------------------------
// V9 — microfone: ouve ou avisa, e nunca deixa o assistente preso
//        (limitação declarada: em headless não há áudio real a capturar)
// ---------------------------------------------------------------------------
currentStep = 'V9-microfone'
const micBefore = await readAssistant()
await click('[data-super-agent-mic]')

const micResolved = await waitUntil(`(() => {
  const state = document.querySelector('[data-super-agent-state]');
  const error = document.querySelector('[data-super-agent-mic-error]');
  const value = state ? state.getAttribute('data-super-agent-state') : null;
  return value === 'listening' || !!error || value === 'ready';
})()`, { timeout: 15000 })

const micDuring = await readAssistant()
const micListened = micDuring.state === 'listening' && micDuring.mic === 'listening'

if (micListened) {
  await click('[data-super-agent-mic]')
  await waitUntil(
    `(() => { const el = document.querySelector('[data-super-agent-state]'); return el && el.getAttribute('data-super-agent-state') === 'ready'; })()`,
    { timeout: 8000 },
  )
}

const micAfter = await readAssistant()
const micLabelWhileListening = await evaluate(`(() => {
  const button = document.querySelector('[data-super-agent-mic]');

  return button ? button.getAttribute('aria-label') : null;
})()`)
await shot('09-microfone.png')

const v9 = await ask(MISSING_TERM_QUESTION)
await releaseSpeech()
const micRecovered = norm(v9.log.last?.text) === norm(MISSING_TERM_TEXT)
const micQuestionPaths = stepPaths().length

record('V9', 'Microfone responde sem travar o assistente', [
  {
    label: 'botão do microfone habilitado antes do clique',
    ok: micBefore.micDisabled === false,
    actual: micBefore.micDisabled,
  },
  {
    label: 'clique no microfone resolve em ouvir ou avisar',
    ok: micResolved === true && (micListened || norm(micDuring.micError) !== null),
    actual: { resolved: micResolved, listening: micListened, error: micDuring.micError },
  },
  {
    label: 'se ouviu, o botão passou a "Parar de ouvir"',
    ok: micListened ? micLabelWhileListening === 'Parar de ouvir' : true,
    actual: { listening: micListened, label: micLabelWhileListening },
  },
  {
    label: 'se não pôde ouvir, a mensagem é honesta e em português',
    ok: micListened
      ? true
      : norm(micAfter.micError) !== null && /microfone|Reconhecimento/i.test(micAfter.micError),
    actual: micAfter.micError,
  },
  {
    label: 'estado final pronto para ouvir (nunca preso em "Ouvindo…")',
    ok: micAfter.state === 'ready',
    actual: micAfter.state,
  },
  {
    label: 'o microfone não disparou nenhuma consulta',
    ok: micQuestionPaths === 0,
    actual: micQuestionPaths,
  },
  {
    label: 'assistente continua respondendo por texto depois do microfone',
    ok: v9.replied === true && micRecovered,
    actual: v9.log.last?.text ?? null,
    expected: MISSING_TERM_TEXT,
  },
])

// ---------------------------------------------------------------------------
// V10 — higiene da rodada: nenhuma escrita, nenhum erro, painel fecha limpo
// ---------------------------------------------------------------------------
currentStep = 'V10-higiene'
await click('[role="dialog"] button[aria-label^="Fechar painel"]')
const panelClosed = await waitUntil(
  `!document.querySelector('[data-super-agent-assistant]') && !document.querySelector('[data-super-agent-overlay]')`,
  { timeout: 8000 },
)
await sleep(400)

const origins = await evaluate(`Array.from(new Set(
  performance.getEntriesByType('resource')
    .map((entry) => { try { return new URL(entry.name).origin; } catch { return 'invalido'; } })
    .filter((origin) => origin !== 'invalido')
))`)

const unsafeLogin = insecureMethods.filter(
  (entry) => entry.method === 'POST' && entry.url.endsWith('/api/v1/auth/login'),
)
const otherUnsafe = insecureMethods.filter(
  (entry) => !(entry.method === 'POST' && entry.url.endsWith('/api/v1/auth/login')),
)

record('V10', 'Rodada somente leitura, sem erros e com o painel fechando limpo', [
  { label: 'painel fechado e assistente desmontado', ok: panelClosed === true },
  {
    label: 'único método não seguro foi o login da tela',
    ok: otherUnsafe.length === 0,
    actual: otherUnsafe,
  },
  {
    label: 'login feito uma vez pela tela',
    ok: unsafeLogin.length <= 1,
    actual: unsafeLogin,
  },
  {
    label: 'nenhuma resposta de API com erro',
    ok: apiErrors.length === 0,
    actual: apiErrors,
  },
  {
    label: 'nenhum erro no console',
    ok: consoleErrors.length === 0,
    actual: consoleErrors,
  },
  {
    label: 'todas as chamadas de API no próprio sistema',
    ok: apiRequests.every((entry) => entry.url.startsWith(API_URL)),
    actual: apiRequests.filter((entry) => !entry.url.startsWith(API_URL)).map((entry) => entry.url),
  },
  {
    label: 'recursos externos limitados às fontes web já usadas pelo layout',
    ok: origins.every((origin) => WEBFONT_ORIGINS.includes(origin) || origin === BASE_URL),
    actual: origins,
    expected: [BASE_URL, ...WEBFONT_ORIGINS],
  },
  {
    label: 'nenhuma origem de terceiros fora das fontes web',
    ok: origins.every((origin) => WEBSAFE_ORIGINS.includes(origin)),
    actual: origins.filter((origin) => !WEBSAFE_ORIGINS.includes(origin)),
    expected: WEBSAFE_ORIGINS,
  },
])


// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------
const checkKeys = Object.keys(checks)
const passedChecks = checkKeys.filter((key) => checks[key].passed).length
const failedAssertions = checkKeys
  .flatMap((key) => checks[key].assertions.filter((item) => !item.ok).map((item) => `${key}: ${item.label}`))

const report = {
  spec: 'GRAF-IA-DEMO-02',
  ranAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  route: ROUTE,
  viewport: '1600x1000',
  loginMs,
  verifications: { total: checkKeys.length, passed: passedChecks },
  assertions: {
    total: checkKeys.reduce((sum, key) => sum + checks[key].assertions.length, 0),
    passed: assertionCount,
  },
  expectations: {
    q1: expectQ1,
    q2: expectQ2,
    q4: expectQ4,
    ambiguous: expectAmbiguous,
    notFound: expectNotFound,
    outOfScope: { question: OUT_OF_SCOPE_QUESTION, text: OUT_OF_SCOPE_TEXT },
    outOfRange: { question: OUT_OF_RANGE_QUESTION, text: OUT_OF_RANGE_TEXT },
    missingTerm: { question: MISSING_TERM_QUESTION, text: MISSING_TERM_TEXT },
  },
  counters: {
    apiRequests: apiRequests.length,
    apiErrors: apiErrors.length,
    consoleErrors: consoleErrors.length,
    unsafeMethods: insecureMethods.length,
    unsafeLogin: unsafeLogin.length,
    resourceOrigins: origins,
  },
  failedAssertions,
  checks,
  screenshots,
}

writeFileSync(join(OUT_DIR, 'ia-demo-02-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

const lines = []
lines.push(`GRAF-IA-DEMO-02 · QA em navegador real · ${report.ranAt}`)
lines.push(`viewport ${report.viewport} · ${BASE_URL}${ROUTE} · login em ${loginMs} ms`)
lines.push('')

for (const key of checkKeys) {
  const check = checks[key]
  lines.push(`${check.passed ? 'APROVADO' : 'FALHOU  '} ${key} — ${check.title}`)

  for (const item of check.assertions) {
    if (item.ok) continue
    lines.push(`   ✗ ${item.label}`)
    lines.push(`     obtido:   ${JSON.stringify(item.actual)}`)
    lines.push(`     esperado: ${JSON.stringify(item.expected)}`)
  }
}

lines.push('')
lines.push(`Verificações: ${passedChecks}/${checkKeys.length}`)
lines.push(`Asserções: ${assertionCount}/${report.assertions.total}`)
lines.push(`Chamadas de API: ${apiRequests.length} · erros de API: ${apiErrors.length} · erros de console: ${consoleErrors.length}`)
lines.push(`Métodos não seguros: ${insecureMethods.length} (login: ${unsafeLogin.length})`)
lines.push(`Origens de recurso: ${JSON.stringify(origins)}`)
lines.push(`Capturas: ${screenshots.join(', ')}`)

const summary = `${lines.join('\n')}\n`
writeFileSync(join(OUT_DIR, 'ia-demo-02-qa-summary.txt'), summary)
console.log(`\n${summary}`)

await send('Target.closeTarget', { targetId: target.targetId })
socket.close()
chrome.kill()

process.exit(passedChecks === checkKeys.length ? 0 : 1)

