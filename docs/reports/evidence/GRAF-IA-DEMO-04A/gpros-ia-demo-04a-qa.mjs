/**
 * GRAF-IA-DEMO-04A — evidência em navegador real (Chrome headless + CDP).
 *
 * O que esta rodada prova, sem tocar em dados de negócio:
 *   V1  a fala sai em pt-BR, com voz brasileira resolvida, e o navegador
 *       dispara `start` de verdade (antes: lista vazia → voz padrão em inglês);
 *   V2  lista de vozes que chega atrasada (macOS) é esperada na hora da fala —
 *       `getVoices()` vazio não decide mais a voz;
 *   V3  `cancel()` → `speak()` em sequência não deixa a leitura travada
 *       (antes: utterance aceita, sem `start`, painel preso em "respondendo");
 *   V4  o código ditado pelo reconhecedor (`lmu`) chega à ficha LUM, com a
 *       interpretação anunciada no texto e na fala;
 *   V5  variante `mll` também chega ao LUM e número ditado sozinho é recusado;
 *   R1  nenhuma escrita de negócio: só `POST /auth/login`.
 *
 * A síntese é real (voz do sistema), mas com `volume = 0` para a rodada ficar
 * silenciosa: `start`/`end`/`error` e a voz escolhida continuam sendo os do
 * Chrome. O que não dá para provar por CDP é o áudio em si — a captura é do
 * navegador, não do alto-falante (limitação declarada no relatório).
 *
 * Uso: node gpros-ia-demo-04a-qa.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const API_URL = `${BASE_URL}/api/v1`
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9357
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-ia-demo-04a-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const ROUTE = '/fichas-tecnicas'
const QUESTION_LIST = 'Quais fichas técnicas estão ativas?'
const QUESTION_COST = 'Qual o custo de 3 lotes da ficha LUM?'
const QUESTION_MATERIAL = 'Quanto custa o metro quadrado da placa ACM?'
const QUESTION_SPOKEN_LMU = 'Qual o custo de 3 lotes da ficha lmu?'
const QUESTION_SPOKEN_MLL = 'Qual o custo de 2 lotes da ficha mll?'

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------------------------------------------------------------------------
// Chrome + CDP
// ---------------------------------------------------------------------------
const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  '--autoplay-policy=no-user-gesture-required',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1600,1000',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] })
chrome.stderr.on('data', () => {})

async function waitForDevtools() {
  for (let attempt = 0; attempt < 150; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)

      if (response.ok) return (await response.json()).webSocketDebuggerUrl
    } catch {
      /* ainda subindo */
    }

    await sleep(200)
  }

  throw new Error('DevTools não respondeu')
}

const wsUrl = await waitForDevtools()
const socket = new WebSocket(wsUrl)
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }))

let messageId = 0
let currentStep = 'boot'
const pending = new Map()
const listeners = []
const consoleErrors = []
const apiRequests = []
const apiErrors = []
const unsafeRequests = []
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

      if (!SAFE_METHODS.includes(method)) unsafeRequests.push({ step: currentStep, method, url: request.url })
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
 * Instrumentação da síntese de voz.
 *
 * `speak` continua chamando a síntese real (voz do sistema), mas com
 * `volume = 0`: o que interessa aqui é qual voz foi escolhida, qual `lang` foi
 * para a utterance, se o navegador disparou `start` e em quanto tempo. Nada é
 * simulado — `start`/`end`/`error` são eventos do próprio Chrome.
 *
 * `__gprosLateVoices(ms)` reproduz o macOS: a partir da armação, `getVoices()`
 * devolve lista vazia e o evento `voiceschanged` só chega `ms` depois da
 * **primeira leitura** — o relógio começa na leitura, não na armação, porque o
 * que o macOS faz é responder vazio na hora em que se pergunta.
 */
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const state = {
      spoken: [],
      started: 0,
      ended: 0,
      errors: [],
      cancels: 0,
      reads: 0,
      emptyReads: 0,
      armedAt: null,
      armedDelay: null,
      releaseTimer: null,
      releasedAt: null,
      lastCancelAt: null,
    };
    window.__gprosSpeech = state;
    if (typeof window.speechSynthesis === 'undefined') return;
    const synth = window.speechSynthesis;
    const realGetVoices = synth.getVoices.bind(synth);

    synth.getVoices = () => {
      state.reads += 1;
      if (state.armedDelay === null) return realGetVoices();
      if (state.releasedAt !== null) return realGetVoices();

      state.emptyReads += 1;

      if (state.releaseTimer === null) {
        state.releaseTimer = setTimeout(() => {
          state.releasedAt = Date.now();
          state.armedDelay = null;
          state.releaseTimer = null;
          synth.dispatchEvent(new Event('voiceschanged'));
        }, state.armedDelay);
      }

      return [];
    };

    window.__gprosLateVoices = (delay) => {
      state.armedAt = Date.now();
      state.armedDelay = delay;
      state.releaseTimer = null;
      state.releasedAt = null;
      state.emptyReads = 0;
      return true;
    };

    const originalSpeak = synth.speak.bind(synth);
    synth.speak = (utterance) => {
      const entry = {
        at: Date.now(),
        text: utterance.text,
        lang: utterance.lang,
        voice: utterance.voice ? utterance.voice.name : null,
        voiceLang: utterance.voice ? utterance.voice.lang : null,
        emptyReads: state.emptyReads,
        armedAt: state.armedAt,
        releasedAt: state.releasedAt,
        startedAt: null,
        endedAt: null,
        error: null,
      };
      state.spoken.push(entry);
      utterance.volume = 0;
      utterance.addEventListener('start', () => {
        entry.startedAt = Date.now();
        state.started += 1;
      });
      utterance.addEventListener('end', () => {
        entry.endedAt = Date.now();
        state.ended += 1;
      });
      utterance.addEventListener('error', (event) => {
        entry.error = String(event && event.error ? event.error : 'error');
        state.errors.push(entry.error);
      });
      try {
        return originalSpeak(utterance);
      } catch (error) {
        entry.error = String(error && error.message ? error.message : error);
        state.errors.push(entry.error);
        return undefined;
      }
    };

    const originalCancel = synth.cancel.bind(synth);
    synth.cancel = () => {
      state.cancels += 1;
      state.lastCancelAt = Date.now();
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


/**
 * Leitura do painel: mensagens, estado, etiqueta de voz e tudo o que a
 * instrumentação registrou (falas, `start`, `cancel`, leituras de `getVoices`).
 */
const READ_PANEL = `(() => {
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
  const speech = window.__gprosSpeech || { spoken: [], started: 0, cancels: 0 };

  return {
    panelOpen: !!document.querySelector('#super-agent-panel'),
    count: nodes.length,
    messages: nodes,
    state: attr('[data-super-agent-state]', 'data-super-agent-state'),
    stopVisible: !!document.querySelector('[data-super-agent-stop-speech]'),
    voiceQuality: attr('[data-super-agent-assistant]', 'data-super-agent-voice-quality'),
    voiceLabel: textOf(document.querySelector('[data-super-agent-voice]')),
    voiceNotice: textOf(document.querySelector('[data-super-agent-voice-notice]')),
    speechError: textOf(document.querySelector('[data-super-agent-speech-error]')),
    voices: (typeof window.speechSynthesis !== 'undefined'
      ? window.speechSynthesis.getVoices()
      : []).map((voice) => ({ name: voice.name, lang: voice.lang })),
    speech: {
      spoken: speech.spoken,
      started: speech.started,
      ended: speech.ended,
      errors: speech.errors,
      cancels: speech.cancels,
      reads: speech.reads,
      emptyReads: speech.emptyReads,
      armedAt: speech.armedAt,
      releasedAt: speech.releasedAt,
      lastCancelAt: speech.lastCancelAt,
    },
  };
})()`

const readPanel = async () => JSON.parse(JSON.stringify(await evaluate(READ_PANEL) ?? null))

/** Abre o painel pela entrada global (o header é SSR: insiste até montar). */
async function openPanel() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await evaluate(`(() => {
      const entry = document.querySelector('[data-super-agent-entry="global"]');
      if (!entry) return false;
      entry.click();
      return true;
    })()`)
    await sleep(400)

    if (await evaluate(`!!document.querySelector('#super-agent-panel')`)) return true
  }

  throw new Error('painel do Super Agente não abriu')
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
  await sleep(180)

  await evaluate(`(() => {
    const button = document.querySelector('[data-super-agent-send]');
    if (!button) throw new Error('botão enviar ausente');
    if (button.disabled) throw new Error('botão enviar desabilitado com pergunta preenchida');
    button.click();
    return true;
  })()`)

  const replied = await waitForReply(before)

  await sleep(400)

  return { replied, panel: await readPanel() }
}

/** Clique em "Parar leitura" e espera o estado voltar a "pronto". */
async function stopSpeech() {
  await click('[data-super-agent-stop-speech]')

  return waitUntil(
    `(() => { const el = document.querySelector('[data-super-agent-state]'); return el && el.getAttribute('data-super-agent-state') === 'ready'; })()`,
    { timeout: 8000 },
  )
}

const waitForSpeech = (index, { timeout = 12000 } = {}) => waitUntil(
  `(() => {
    const state = window.__gprosSpeech;
    const entry = state && state.spoken[${index}];
    return Boolean(entry && entry.startedAt);
  })()`,
  { timeout },
)

const SPOKEN = (index) => `(() => {
  const entry = window.__gprosSpeech && window.__gprosSpeech.spoken[${index}];

  return entry ? JSON.parse(JSON.stringify(entry)) : null;
})()`

const STATE_IS_READY = `(() => {
  const el = document.querySelector('[data-super-agent-state]');

  return el && el.getAttribute('data-super-agent-state') === 'ready';
})()`

// --- Registro das verificações --------------------------------------------

const checks = {}
const screenshots = []

function record(key, title, assertions) {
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

const MONEY = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const money = (value) => `R$ ${MONEY.format(Number(value))}`

/* Q1 — fichas técnicas ativas */
const activeList = await api('/technical-sheets?status=active&per_page=100')
const activeRows = activeList.body?.data ?? []
const activeTotal = typeof activeList.body?.meta?.total === 'number'
  ? activeList.body.meta.total
  : activeRows.length

/* Q2 — custo de 3 e de 2 lotes da versão ativa da ficha LUM (motor real) */
const lumSearch = await api('/technical-sheets?q=LUM&per_page=100')
const lumSheet = (lumSearch.body?.data ?? [])[0] ?? null
const lumDetail = lumSheet ? await api(`/technical-sheets/${lumSheet.id}`) : { status: 0, body: null }
const lumVersions = lumDetail.body?.data?.versions ?? []
const lumActive = lumVersions.find((version) => version.status === 'active') ?? null
const lumCost3 = lumSheet && lumActive
  ? await api(`/technical-sheets/${lumSheet.id}/versions/${lumActive.id}/cost?quantity=3`)
  : { status: 0, body: null }
const lumCost2 = lumSheet && lumActive
  ? await api(`/technical-sheets/${lumSheet.id}/versions/${lumActive.id}/cost?quantity=2`)
  : { status: 0, body: null }
const lumCode = lumDetail.body?.data?.code ?? lumSheet?.code ?? null

/* V4/V5 — a busca literal do backend para o que o microfone ouviu */
const literalLmu = await api('/technical-sheets?q=lmu&per_page=100')
const literalMll = await api('/technical-sheets?q=mll&per_page=100')
/* Número ditado que não existe no acervo: não pode virar código por dedução */
const literalNumber = await api('/technical-sheets?q=555999&per_page=100')

/* V3 — resposta longa para manter a fala em curso enquanto o roteiro apara */
const materialSearch = await api('/materials?search=ACM&per_page=50')
const material = (materialSearch.body?.data ?? [])[0] ?? null

const expect = {
  activeTotal,
  lum: {
    id: lumSheet?.id ?? null,
    code: lumCode,
    name: lumDetail.body?.data?.name ?? lumSheet?.name ?? null,
    activeVersionId: lumActive?.id ?? null,
    costStatus3: lumCost3.status,
    total3: lumCost3.body?.data?.totals?.total ?? null,
    costStatus2: lumCost2.status,
    total2: lumCost2.body?.data?.totals?.total ?? null,
  },
  literal: {
    lmu: literalLmu.body?.meta?.total ?? null,
    mll: literalMll.body?.meta?.total ?? null,
    number: literalNumber.body?.meta?.total ?? null,
  },
  material: {
    id: material?.id ?? null,
    code: material?.code ?? null,
    referenceCost: material?.reference_cost ?? null,
  },
}

console.log(
  '[expectativa] ativas', activeTotal,
  '| LUM', expect.lum.id, expect.lum.code, 'versão', expect.lum.activeVersionId,
  '| custo 3', expect.lum.costStatus3, expect.lum.total3 === null ? '(sem total)' : money(expect.lum.total3),
  '| custo 2', expect.lum.costStatus2, expect.lum.total2 === null ? '(sem total)' : money(expect.lum.total2),
)
console.log('[expectativa] busca literal: lmu =', expect.literal.lmu, '| mll =', expect.literal.mll)


// ---------------------------------------------------------------------------
// Login real pela tela
// ---------------------------------------------------------------------------
const T0 = Date.now()

// O formulário só intercepta o envio depois da hidratação do cliente. Sem esta
// espera, o clique dispara o submit nativo (`GET /login?email=…`) e a sessão
// nunca abre — corrida de ambiente observada no container de desenvolvimento.
const LOGIN_HYDRATED = `(() => {
  const field = document.querySelector('#email');
  const form = field ? field.closest('form') : null;
  if (!form) return false;
  return Object.keys(form).some((key) => key.startsWith('__reactProps'));
})()`

const submitLogin = `(() => {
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
})()`

let loginAttempts = 0
let loggedIn = false

while (loggedIn === false && loginAttempts < 3) {
  loginAttempts += 1
  currentStep = `login-${loginAttempts}`

  await navigate('/login', `!!document.querySelector('#email')`, { settle: 900 })

  if (await waitUntil(LOGIN_HYDRATED, { timeout: 25000 }) === false) {
    console.log('[login] tentativa', loginAttempts, 'sem hidratação: recarregando')
    continue
  }

  await evaluate(submitLogin)

  loggedIn = await waitUntil(`location.pathname !== '/login'`, { timeout: 30000 })

  if (loggedIn === false) console.log('[login] tentativa', loginAttempts, 'não entrou: recarregando')
}

if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')

// A casca autentica (empresa/funções) depois do redirect: sem esta espera o app
// ainda está resolvendo contexto e pode devolver a pessoa ao login.
await sleep(2500)

await send('Page.navigate', { url: `${BASE_URL}${ROUTE}` }, sessionId)
await waitUntil(
  `location.pathname === ${JSON.stringify(ROUTE)} && !!document.querySelector('[data-super-agent-entry="global"]')`,
  { timeout: 25000 },
)
await waitUntil(`!document.body.innerText.includes('Empresa não definida')`, { timeout: 15000 })
await sleep(1500)

console.log('[login] sessão pronta em', Date.now() - T0, 'ms')


// ---------------------------------------------------------------------------
// V1 — a primeira fala sai em pt-BR, com voz brasileira e `start` real
// ---------------------------------------------------------------------------
currentStep = 'V1-primeira-fala'
await openPanel()
await sleep(600)

const opened = await readPanel()
const firstQuestion = await ask(QUESTION_LIST)
const firstSpeechStarted = await waitForSpeech(0, { timeout: 12000 })
await sleep(600)
const firstSpoken = await evaluate(SPOKEN(0))
const firstReply = firstQuestion.panel.messages.at(-1) ?? null
const brazilianVoices = (opened.voices ?? []).filter((voice) => /^pt[-_]br$/i.test(voice.lang ?? ''))
const firstBackToReady = await waitUntil(STATE_IS_READY, { timeout: 45000 })
const afterFirst = await readPanel()

record('V1', 'primeira fala em pt-BR, voz brasileira escolhida e `start` real do navegador', [
  {
    label: 'painel aberto pela entrada global',
    ok: opened.panelOpen === true,
    actual: opened.panelOpen,
    expected: true,
  },
  {
    label: 'Chrome expõe voz pt-BR nesta máquina',
    ok: brazilianVoices.length > 0,
    actual: brazilianVoices.map((voice) => `${voice.name} (${voice.lang})`).join(', ') || '(nenhuma)',
    expected: 'pelo menos 1',
  },
  {
    label: 'painel anuncia qualidade de voz brasileira (não "none")',
    ok: ['preferred', 'brazilian'].includes(opened.voiceQuality),
    actual: opened.voiceQuality,
    expected: 'preferred | brazilian',
  },
  {
    label: 'pergunta Q1 respondida pela API real',
    ok: firstQuestion.replied === true
      && firstReply?.status === 'answered'
      && String(firstReply?.text ?? '').includes(String(activeTotal)),
    actual: { replied: firstQuestion.replied, status: firstReply?.status, total: activeTotal },
    expected: { replied: true, status: 'answered', total: activeTotal },
  },
  {
    label: 'utterance enviada com lang pt-BR',
    ok: firstSpoken?.lang === 'pt-BR',
    actual: firstSpoken?.lang ?? null,
    expected: 'pt-BR',
  },
  {
    label: 'voz brasileira resolvida antes de falar (o defeito era voz nula)',
    ok: Boolean(firstSpoken?.voice) && /^pt[-_]br$/i.test(firstSpoken?.voiceLang ?? ''),
    actual: { voice: firstSpoken?.voice ?? null, voiceLang: firstSpoken?.voiceLang ?? null },
    expected: 'voz pt-BR',
  },
  {
    label: 'navegador disparou `start` (a fala realmente começou)',
    ok: firstSpeechStarted === true && Boolean(firstSpoken?.startedAt),
    actual: firstSpoken?.startedAt ?? null,
    expected: 'timestamp de start',
  },
  {
    label: 'painel voltou a pronto sozinho (fim pelo `end` ou pelo vigia de fim)',
    ok: firstBackToReady === true,
    actual: {
      state: afterFirst.state,
      utterances: afterFirst.speech?.spoken?.length ?? 0,
      endEvents: afterFirst.speech?.ended ?? 0,
    },
    expected: 'ready',
  },
  {
    label: 'nenhum erro de síntese',
    ok: (firstSpoken?.error ?? null) === null,
    actual: firstSpoken?.error ?? null,
    expected: null,
  },
])

await shot('01-primeira-fala-ptbr.png')

// ---------------------------------------------------------------------------
// V2 — lista de vozes que chega atrasada (macOS) é esperada na hora da fala
// ---------------------------------------------------------------------------
currentStep = 'V2-vozes-tardias'

// `getVoices()` devolve vazio na primeira leitura e o evento `voiceschanged`
// só chega 1,6 s depois: exatamente o que o Chrome do macOS fazia depois do
// login. O produto tem 2,5 s de espera — sem a espera, esta fala sairia com voz
// nula e em inglês.
await evaluate(`window.__gprosLateVoices(1600)`)
const lateQuestion = await ask(QUESTION_COST)
const lateSpeechStarted = await waitForSpeech(1, { timeout: 15000 })
await sleep(600)
const lateSpoken = await evaluate(SPOKEN(1))
const lateReply = lateQuestion.panel.messages.at(-1) ?? null
const expectedTotal3 = expect.lum.total3 === null ? null : money(expect.lum.total3)

record('V2', 'lista de vozes vazia na primeira leitura: a voz é resolvida na hora da fala', [
  {
    label: 'produto perguntou `getVoices()` e recebeu lista vazia',
    ok: Number(lateSpoken?.emptyReads ?? 0) > 0,
    actual: lateSpoken?.emptyReads ?? 0,
    expected: '> 0',
  },
  {
    label: 'resposta de custo veio do motor real',
    ok: lateQuestion.replied === true
      && lateReply?.status === 'answered'
      && (expectedTotal3 === null || String(lateReply?.text ?? '').includes(expectedTotal3)),
    actual: { status: lateReply?.status, esperado: expectedTotal3 },
    expected: { status: 'answered', esperado: expectedTotal3 },
  },
  {
    label: 'fala só saiu depois do `voiceschanged` (esperou em vez de falar sem voz)',
    ok: Number(lateSpoken?.releasedAt ?? 0) > 0
      && Number(lateSpoken?.at ?? 0) >= Number(lateSpoken?.releasedAt ?? Number.MAX_SAFE_INTEGER),
    actual: {
      armedAt: lateSpoken?.armedAt ?? null,
      releasedAt: lateSpoken?.releasedAt ?? null,
      speakAt: lateSpoken?.at ?? null,
    },
    expected: 'speak ≥ voiceschanged',
  },
  {
    label: 'mesmo assim escolheu voz brasileira (antes: voz nula → inglês)',
    ok: Boolean(lateSpoken?.voice) && /^pt[-_]br$/i.test(lateSpoken?.voiceLang ?? ''),
    actual: { voice: lateSpoken?.voice ?? null, voiceLang: lateSpoken?.voiceLang ?? null },
    expected: 'voz pt-BR',
  },
  {
    label: 'lang da utterance continua pt-BR',
    ok: lateSpoken?.lang === 'pt-BR',
    actual: lateSpoken?.lang ?? null,
    expected: 'pt-BR',
  },
  {
    label: '`start` real disparado (fala não ficou presa)',
    ok: lateSpeechStarted === true && Boolean(lateSpoken?.startedAt),
    actual: lateSpoken?.startedAt ?? null,
    expected: 'timestamp de start',
  },
])

await shot('02-vozes-tardias.png')

// Apara a leitura para o próximo passo começar do zero.
await stopSpeech().catch(() => false)
await sleep(500)


// ---------------------------------------------------------------------------
// V3 — `cancel()` e `speak()` em sequência não travam mais a leitura
// ---------------------------------------------------------------------------
currentStep = 'V3-cancelar-e-falar'

const longQuestion = await ask(QUESTION_MATERIAL)
const longStarted = await waitForSpeech(2, { timeout: 12000 })
const speakingBeforeStop = (await readPanel()).state === 'responding'
const stopOk = await stopSpeech()
const afterStop = await readPanel()

// Imediatamente depois de cancelar, uma nova pergunta: é este encadeamento que
// deixava a utterance aceita e sem `start` (painel preso em "respondendo").
const afterCancelQuestion = await ask(QUESTION_LIST)
const afterCancelStarted = await waitForSpeech(3, { timeout: 15000 })
await sleep(600)
const afterCancelSpoken = await evaluate(SPOKEN(3))
const speechAfter = (await readPanel()).speech
const drainMs = afterCancelSpoken && speechAfter?.lastCancelAt
  ? afterCancelSpoken.at - speechAfter.lastCancelAt
  : null
const afterCancelReady = await waitUntil(STATE_IS_READY, { timeout: 45000 })

record('V3', 'cancelar a leitura e perguntar de novo: a nova fala inicia (antes ficava presa)', [
  {
    label: 'a resposta do material estava sendo lida quando o roteiro cancelou',
    ok: longStarted === true && speakingBeforeStop && longQuestion.replied === true,
    actual: { started: longStarted, state: speakingBeforeStop ? 'responding' : 'outro' },
    expected: { started: true, state: 'responding' },
  },
  {
    label: '"Parar leitura" devolveu o painel a pronto',
    ok: stopOk === true && afterStop.state === 'ready',
    actual: afterStop.state,
    expected: 'ready',
  },
  {
    label: 'o cancelamento passou pelo `speechSynthesis.cancel()`',
    ok: Number(speechAfter?.cancels ?? 0) >= 1,
    actual: speechAfter?.cancels ?? 0,
    expected: '≥ 1',
  },
  {
    label: 'a nova pergunta foi respondida',
    ok: afterCancelQuestion.replied === true
      && afterCancelQuestion.panel.messages.at(-1)?.status === 'answered',
    actual: afterCancelQuestion.panel.messages.at(-1)?.status ?? null,
    expected: 'answered',
  },
  {
    label: 'a nova utterance saiu só depois do dreno da fila',
    ok: drainMs !== null && drainMs >= 0,
    actual: { drainMs, speakAt: afterCancelSpoken?.at ?? null, lastCancelAt: speechAfter?.lastCancelAt ?? null },
    expected: 'speak ≥ cancel',
  },
  {
    label: 'o navegador disparou `start` na nova fala (defeito: aceita e sem start)',
    ok: afterCancelStarted === true && Boolean(afterCancelSpoken?.startedAt),
    actual: afterCancelSpoken?.startedAt ?? null,
    expected: 'timestamp de start',
  },
  {
    label: 'voz brasileira e lang pt-BR preservados após o cancelamento',
    ok: afterCancelSpoken?.lang === 'pt-BR' && /^pt[-_]br$/i.test(afterCancelSpoken?.voiceLang ?? ''),
    actual: { lang: afterCancelSpoken?.lang ?? null, voice: afterCancelSpoken?.voice ?? null },
    expected: { lang: 'pt-BR', voice: 'voz pt-BR' },
  },
  {
    label: 'painel volta a pronto sozinho ao terminar a fala',
    ok: afterCancelReady === true,
    actual: (await readPanel()).state,
    expected: 'ready',
  },
])

await shot('03-cancelar-e-falar.png')


// ---------------------------------------------------------------------------
// V4 — código ditado pelo reconhecedor (`lmu`) chega à ficha certa
// ---------------------------------------------------------------------------
currentStep = 'V4-lmu'

const lmuQuestion = await ask(QUESTION_SPOKEN_LMU)
const lmuStarted = await waitForSpeech(4, { timeout: 15000 })
await sleep(500)
const lmuSpoken = await evaluate(SPOKEN(4))
const lmuReply = lmuQuestion.panel.messages.at(-1) ?? null
const lmuRequests = apiRequests.filter((request) => request.url.includes('q=lmu'))
const expectedTotal3Text = expect.lum.total3 === null ? null : money(expect.lum.total3)
const lmuNote = `Interpretei "lmu" como ${expect.lum.code}`

record('V4', 'a busca literal por "lmu" devolve 0 e o assistente chega ao LUM anunciando a interpretação', [
  {
    label: 'API real: `/technical-sheets?q=lmu` devolve zero',
    ok: expect.literal.lmu === 0,
    actual: expect.literal.lmu,
    expected: 0,
  },
  {
    label: 'a mesma busca foi feita pelo painel (nada foi inventado no cliente)',
    ok: lmuRequests.length >= 1,
    actual: lmuRequests.map((request) => request.url.replace(API_URL, '')),
    expected: '≥ 1 requisição ?q=lmu',
  },
  {
    label: 'resposta começa anunciando a interpretação',
    ok: String(lmuReply?.text ?? '').startsWith(`${lmuNote} (`),
    actual: String(lmuReply?.text ?? '').slice(0, 120),
    expected: `${lmuNote} (…). …`,
  },
  {
    label: 'custo é o da versão ativa do LUM (motor real, 3 lotes)',
    ok: lmuReply?.status === 'answered'
      && expectedTotal3Text !== null
      && String(lmuReply?.text ?? '').includes(expectedTotal3Text),
    actual: { status: lmuReply?.status, total: expectedTotal3Text },
    expected: { status: 'answered', total: expectedTotal3Text },
  },
  {
    label: 'rastreabilidade cita interpretação e código casado',
    ok: String(lmuReply?.source ?? '').includes(`interpretação "lmu" → ${expect.lum.code}`),
    actual: lmuReply?.source ?? null,
    expected: `interpretação "lmu" → ${expect.lum.code}`,
  },
  {
    label: 'a fala também começa pela interpretação (quem ouve sabe o que foi entendido)',
    ok: String(lmuSpoken?.text ?? '').startsWith('Interpretei')
      && String(lmuSpoken?.text ?? '').includes('lmu')
      && String(lmuSpoken?.text ?? '').includes(String(expect.lum.code ?? '').replace(/-/g, ' ')),
    actual: String(lmuSpoken?.text ?? '').slice(0, 90),
    expected: `Interpretei lmu … ${expect.lum.code} … (texto de fala normalizado)`,
  },
  {
    label: 'interpretação foi falada em pt-BR e iniciou',
    ok: lmuStarted === true && lmuSpoken?.lang === 'pt-BR',
    actual: { started: lmuStarted, lang: lmuSpoken?.lang ?? null },
    expected: { started: true, lang: 'pt-BR' },
  },
])

await shot('04-lmu-interpretado.png')

await stopSpeech().catch(() => false)
await sleep(500)

// ---------------------------------------------------------------------------
// V5 — variante `mll` (vogal trocada) e o número puro sem reparo
// ---------------------------------------------------------------------------
currentStep = 'V5-mll'

const mllQuestion = await ask(QUESTION_SPOKEN_MLL)
const mllReply = mllQuestion.panel.messages.at(-1) ?? null
const expectedTotal2Text = expect.lum.total2 === null ? null : money(expect.lum.total2)
const mllNote = `Interpretei "mll" como ${expect.lum.code}`

await stopSpeech().catch(() => false)
await sleep(400)

const numberQuestion = await ask('Qual o custo de 2 lotes da ficha 555999?')
const numberReply = numberQuestion.panel.messages.at(-1) ?? null

await stopSpeech().catch(() => false)

record('V5', '"mll" chega ao LUM; número ditado sozinho não é reparado', [
  {
    label: 'API real: `/technical-sheets?q=mll` devolve zero',
    ok: expect.literal.mll === 0,
    actual: expect.literal.mll,
    expected: 0,
  },
  {
    label: '"mll" é interpretado como o código do LUM (e não como o prefixo `hml`)',
    ok: String(mllReply?.text ?? '').startsWith(`${mllNote} (`),
    actual: String(mllReply?.text ?? '').slice(0, 120),
    expected: `${mllNote} (…). …`,
  },
  {
    label: 'custo de 2 lotes é o do motor real',
    ok: mllReply?.status === 'answered'
      && expectedTotal2Text !== null
      && String(mllReply?.text ?? '').includes(expectedTotal2Text),
    actual: { status: mllReply?.status, total: expectedTotal2Text },
    expected: { status: 'answered', total: expectedTotal2Text },
  },
  {
    label: 'API real: `/technical-sheets?q=555999` devolve zero',
    ok: expect.literal.number === 0,
    actual: expect.literal.number,
    expected: 0,
  },
  {
    label: 'número ditado sozinho continua pedindo o código (sem chute)',
    ok: numberReply?.status === 'not_found'
      && String(numberReply?.text ?? '').includes('555999')
      && !String(numberReply?.text ?? '').includes('Interpretei'),
    actual: { status: numberReply?.status, text: String(numberReply?.text ?? '').slice(0, 120) },
    expected: { status: 'not_found', text: 'não encontrei ficha para "555999"' },
  },
])

await shot('05-mll-interpretado.png')


// ---------------------------------------------------------------------------
// R1 — nenhuma escrita de negócio na rodada
// ---------------------------------------------------------------------------
currentStep = 'R1-nao-escrita'

const businessWrites = unsafeRequests.filter((request) => !request.url.endsWith('/api/v1/auth/login'))
const lastPanel = await readPanel()

record('R1', 'rodada só de leitura: nenhuma escrita de negócio', [
  {
    label: 'única requisição não segura é o login',
    ok: businessWrites.length === 0 && unsafeRequests.length === 1,
    actual: unsafeRequests.map((request) => `${request.method} ${request.url}`),
    expected: ['POST http://localhost:8090/api/v1/auth/login'],
  },
  {
    label: 'nenhum erro de console',
    ok: consoleErrors.length === 0,
    actual: consoleErrors,
    expected: [],
  },
  {
    label: 'nenhuma resposta de API com erro',
    ok: apiErrors.length === 0,
    actual: apiErrors,
    expected: [],
  },
  {
    label: 'nenhum erro de síntese além dos cancelamentos que o roteiro pediu',
    ok: (lastPanel.speech?.errors ?? []).every((error) => error === 'interrupted'),
    actual: lastPanel.speech?.errors ?? [],
    expected: 'somente "interrupted" (cancelamentos do roteiro)',
  },
  {
    label: 'painel terminou em pronto',
    ok: lastPanel.state === 'ready',
    actual: lastPanel.state,
    expected: 'ready',
  },
])

await shot('06-rodada-final.png')

// ---------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------
const keys = Object.keys(checks)
const failedChecks = keys.filter((key) => checks[key].passed === false)
const assertionCount = keys.reduce((total, key) => total + checks[key].assertions.length, 0)
const failedAssertions = keys.reduce(
  (total, key) => total + checks[key].assertions.filter((item) => item.ok === false).length,
  0,
)

const summary = {
  spec: 'GRAF-IA-DEMO-04A',
  startedAt: new Date(T0).toISOString(),
  finishedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  route: ROUTE,
  viewport: '1600x1000',
  expect,
  totals: {
    checks: keys.length,
    passed: keys.length - failedChecks.length,
    failed: failedChecks.length,
    assertions: assertionCount,
    failedAssertions,
  },
  requests: apiRequests.length,
  voice: {
    label: lastPanel.voiceLabel,
    quality: lastPanel.voiceQuality,
    ptBrVoices: (lastPanel.voices ?? []).filter((voice) => /^pt[-_]br$/i.test(voice.lang ?? '')),
  },
  speech: {
    utterances: lastPanel.speech?.spoken?.length ?? 0,
    started: lastPanel.speech?.started ?? 0,
    ended: lastPanel.speech?.ended ?? 0,
    cancels: lastPanel.speech?.cancels ?? 0,
    reads: lastPanel.speech?.reads ?? 0,
    errors: lastPanel.speech?.errors ?? [],
  },
  writes: unsafeRequests,
  consoleErrors,
  apiErrors,
  checks,
  screenshots,
}

writeFileSync(join(OUT_DIR, 'ia-demo-04a-qa.json'), JSON.stringify(summary, null, 2))

console.log('')
keys.forEach((key) => {
  console.log(`${checks[key].passed ? 'OK   ' : 'FALHA'} ${key} — ${checks[key].title}`)
  checks[key].assertions.forEach((item) => {
    if (item.ok) {
      console.log(`        · ${item.label}`)
    } else {
      console.log(`        x ${item.label} → atual ${JSON.stringify(item.actual)} | esperado ${JSON.stringify(item.expected)}`)
    }
  })
})
console.log('')
console.log(
  `verificações ${keys.length - failedChecks.length}/${keys.length} ·`,
  `asserções ${assertionCount - failedAssertions}/${assertionCount}`,
)
console.log('capturas:', screenshots.join(', '))

socket.close()
chrome.kill('SIGTERM')
await sleep(400)
process.exit(failedChecks.length === 0 && failedAssertions === 0 ? 0 : 1)

