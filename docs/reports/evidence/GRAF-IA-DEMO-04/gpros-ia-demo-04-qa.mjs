/**
 * GRAF-IA-DEMO-04 — homologação em navegador real da naturalidade da fala do
 * Super Agente e do rótulo de entrada ("Demonstração").
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependência nova.
 *
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade, viewport 1600x1000;
 *  - a expectativa de cada resposta é **derivada do payload real da API**
 *    (fichas ativas, custo da versão ativa, material) com formatador e
 *    conversor de dinheiro escritos neste arquivo — nada é redigitado à mão e
 *    nada é importado do módulo do produto;
 *  - o texto falado esperado é calculado aqui a partir do texto exibido,
 *    aplicando as mesmas regras de apresentação declaradas no módulo (dinheiro
 *    por extenso, hífen de código, ponto de milhar, aspas, parêntese curto de
 *    abreviação e travessão);
 *  - a fala é observada por instrumentação de `speechSynthesis.speak`, que
 *    registra texto, idioma e **voz escolhida** antes de entregar (ou não) ao
 *    navegador: é a única forma de provar o que seria dito em voz alta;
 *  - a lista de vozes do macOS (10 pt-BR, 8 delas de novidade) é **simulada**
 *    quando o Chrome de automação expõe só a voz de nuvem do Google. A lista
 *    simulada reproduz a ordem relatada no diagnóstico (novidades primeiro: o
 *    critério antigo, "primeira pt-BR da lista", elegia `Eddy`) e injeta
 *    **somente** vozes de novidade e `pt-PT`, que nunca podem vencer — objetos
 *    fabricados são recusados por `utterance.voice`, então a voz realmente
 *    escolhida é sempre um objeto de voz do próprio navegador;
 *  - nenhuma escrita no produto: todo método não seguro em `/api/` é contado
 *    (o `POST /auth/login` da tela é o único esperado).
 *
 * Limitação declarada: o áudio não é capturado (headless não tem saída de som).
 * O que se prova é a entrega à API de fala com texto preparado e voz escolhida;
 * a conferência auditiva é manual e está registrada no relatório.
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
const PORT = 9353
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-ia-demo-04-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Rota onde o cabeçalho do shell e a própria página têm entrada do agente. */
const ROUTE = '/fichas-tecnicas'

/** Rótulo novo da entrada (era "Em breve" até a DEMO-02). */
const EXPECTED_STATUS_LABEL = 'Demonstração'
const LEGACY_STATUS_LABEL = 'Em breve'

/** As três perguntas de exemplo do painel — o caminho de quem só clica. */
const QUESTION_LIST = 'Quais fichas técnicas estão ativas?'
const QUESTION_COST = 'Qual o custo de 3 lotes da ficha LUM?'
const QUESTION_MATERIAL = 'Quanto custa o metro quadrado da placa ACM?'

/** Termos das expectativas (os mesmos das perguntas acima). */
const SHEET_TERM = 'LUM'
const MATERIAL_TERM = 'ACM'
const SHEET_QUANTITY = 3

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
 * Instrumentação da fala + lista de vozes no formato do macOS.
 *
 * `hold` começa ligado: texto e voz de cada `speak()` são registrados e **não**
 * entregues ao alto-falante. Isso deixa o estado "respondendo em voz alta"
 * determinístico (a fala só termina quando o roteiro manda) e mantém a rodada
 * silenciosa — o áudio real não é o objeto desta evidência.
 */
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const state = { spoken: [], cancels: 0, started: 0, speakCalls: 0, hold: true, speakError: null };
    window.__gprosSpeech = state;
    if (typeof window.speechSynthesis === 'undefined') return;
    const synth = window.speechSynthesis;
    const realGetVoices = synth.getVoices.bind(synth);

    // Vozes que o macOS entrega ao Chrome, na ordem em que o diagnóstico as
    // encontrou: as de novidade vêm primeiro e a primeira pt-BR era 'Eddy'.
    const MACOS_NOVELTY = ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'];
    const simulated = MACOS_NOVELTY.map((name) => ({
      name,
      lang: 'pt-BR',
      localService: true,
      default: false,
      voiceURI: 'com.apple.voice.compact.pt-BR.' + name,
    }));
    simulated.push({
      name: 'Joana',
      lang: 'pt-PT',
      localService: true,
      default: false,
      voiceURI: 'com.apple.voice.compact.pt-PT.Joana',
    });

    state.simulated = simulated.map((voice) => voice.name);

    synth.getVoices = () => simulated.concat(realGetVoices());

    const originalSpeak = synth.speak.bind(synth);
    synth.speak = (utterance) => {
      state.speakCalls += 1;
      state.spoken.push({
        text: utterance.text,
        lang: utterance.lang,
        voice: utterance.voice ? utterance.voice.name : null,
        voiceLang: utterance.voice ? utterance.voice.lang : null,
        held: state.hold,
      });
      try {
        utterance.addEventListener('start', () => { state.started += 1; });
      } catch (error) {
        state.listenError = String(error && error.message ? error.message : error);
      }
      if (state.hold) return undefined;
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

/**
 * Leitura do painel: rótulos das duas entradas, log, estado, aviso de voz,
 * etiqueta da voz detectada e tudo o que a instrumentação registrou.
 */
const READ_PANEL = `(() => {
  const textOf = (node) => (node && typeof node.innerText === 'string' ? node.innerText : '');
  const attr = (selector, name) => {
    const node = document.querySelector(selector);

    return node ? node.getAttribute(name) : null;
  };
  const entries = Array.from(document.querySelectorAll('[data-super-agent-entry]')).map((node) => {
    const badge = node.querySelector('span:last-of-type');

    return {
      mode: node.getAttribute('data-super-agent-entry'),
      // Texto intrínseco do selo: o CSS aplica text-transform uppercase, então
      // innerText devolveria a caixa visual, não o rótulo que o produto declara.
      badge: badge ? badge.textContent.trim() : '',
      badgeRendered: textOf(badge),
      title: node.getAttribute('title'),
    };
  });
  const nodes = Array.from(document.querySelectorAll('[data-super-agent-message]')).map((node) => ({
    role: node.getAttribute('data-super-agent-message'),
    status: node.getAttribute('data-super-agent-reply-status'),
    intent: node.getAttribute('data-super-agent-intent'),
    text: textOf(node.querySelector('p')),
    source: textOf(node.querySelector('[data-super-agent-source]')),
  }));
  const speech = window.__gprosSpeech || { spoken: [], cancels: 0, started: 0, speakCalls: 0 };

  return {
    panelOpen: !!document.querySelector('#super-agent-panel'),
    entries,
    count: nodes.length,
    messages: nodes,
    state: attr('[data-super-agent-state]', 'data-super-agent-state'),
    stopVisible: !!document.querySelector('[data-super-agent-stop-speech]'),
    voiceLabel: textOf(document.querySelector('[data-super-agent-voice]')),
    voiceNotice: textOf(document.querySelector('[data-super-agent-voice-notice]')),
    speechError: textOf(document.querySelector('[data-super-agent-speech-error]')),
    examples: Array.from(document.querySelectorAll('[aria-label="Perguntas de exemplo"] button'))
      .map((button) => textOf(button)),
    hasSynthesis: typeof window.speechSynthesis !== 'undefined',
    voices: (typeof window.speechSynthesis !== 'undefined'
      ? window.speechSynthesis.getVoices()
      : []).map((voice) => ({
        name: voice.name,
        lang: voice.lang,
        localService: voice.localService === true,
      })),
    simulated: speech.simulated ?? [],
    spoken: speech.spoken,
    cancels: speech.cancels,
    started: speech.started,
    speakCalls: speech.speakCalls,
    speakError: speech.speakError ?? null,
    htmlHasLegacyLabel: document.documentElement.outerHTML.includes(${JSON.stringify(LEGACY_STATUS_LABEL)}),
    bodyText: document.body.innerText,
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

  await sleep(500)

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

/* --- Formatadores do roteiro (independentes do módulo do produto) --------- */

const MONEY = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const QUANTITY = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })
const money = (value) => `R$ ${MONEY.format(Number(value))}`
const quantityText = (value) => QUANTITY.format(Number(value))
const listCodes = (codes) => (codes.length === 1
  ? codes[0]
  : `${codes.slice(0, -1).join(', ')} e ${codes[codes.length - 1]}`)

/* --- Dinheiro por extenso ------------------------------------------------ */

const ONES = [
  'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez',
  'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove',
]
const TENS = [
  '', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa',
]
const HUNDREDS = [
  '', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos',
  'setecentos', 'oitocentos', 'novecentos',
]
const SCALES = [
  { size: 1_000_000_000, one: 'um bilhão', many: 'bilhões' },
  { size: 1_000_000, one: 'um milhão', many: 'milhões' },
  { size: 1_000, one: 'mil', many: 'mil' },
]

const under100 = (value) => {
  if (value < 20) return ONES[value]

  const ten = TENS[Math.floor(value / 10)]
  const unit = value % 10

  return unit === 0 ? ten : `${ten} e ${ONES[unit]}`
}

const under1000 = (value) => {
  if (value === 100) return 'cem'
  if (value < 100) return under100(value)

  const hundred = HUNDREDS[Math.floor(value / 100)]
  const rest = value % 100

  return rest === 0 ? hundred : `${hundred} e ${under100(rest)}`
}

const inWords = (value) => {
  const amount = Math.trunc(Math.abs(value))

  if (amount === 0) return 'zero'

  const pieces = []
  let rest = amount

  for (const scale of SCALES) {
    if (rest < scale.size) continue

    const count = Math.floor(rest / scale.size)
    rest %= scale.size

    pieces.push(scale.size === 1_000
      ? (count === 1 ? 'mil' : `${under1000(count)} mil`)
      : (count === 1 ? scale.one : `${under1000(count)} ${scale.many}`))
  }

  if (rest > 0) pieces.push(rest < 100 && pieces.length > 0 ? `e ${under100(rest)}` : under1000(rest))

  return pieces.join(' ')
}

const moneyInWords = (reais, centavos) => {
  const whole = Math.trunc(Math.abs(reais))
  const cents = Math.trunc(Math.abs(centavos))
  const pieces = []

  if (whole > 0) {
    const words = inWords(whole)
    // `um milhão de reais`, mas `mil e duzentos reais`.
    const needsDe = /(milh(?:ão|ões)|bilh(?:ão|ões))$/.test(words)

    pieces.push(`${words} ${needsDe ? 'de ' : ''}${whole === 1 ? 'real' : 'reais'}`)
  }

  if (cents > 0) pieces.push(`${inWords(cents)} ${cents === 1 ? 'centavo' : 'centavos'}`)

  return pieces.length > 0 ? pieces.join(' e ') : 'zero reais'
}

/* --- Texto falado esperado ---------------------------------------------- */

/**
 * Aplica ao texto exibido exatamente as seis regras de apresentação do módulo
 * de voz (GRAF-IA-DEMO-04), nesta ordem: dinheiro por extenso, hífen de código,
 * ponto de milhar, aspas, parêntese curto de abreviação e travessão.
 *
 * Nada de arredondar, traduzir palavra ou reescrever frase: o que muda é só o
 * que a voz não sabe ler.
 */
const speakable = (text) => text
  .replace(/R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g, (match, whole, cents) => {
    const reais = Number.parseInt(String(whole).replace(/\./g, ''), 10)
    const centavos = cents === undefined
      ? 0
      : Number.parseInt(cents.length === 1 ? `${cents}0` : cents, 10)

    if (!Number.isFinite(reais) || !Number.isFinite(centavos)) return match

    return moneyInWords(reais, centavos)
  })
  .replace(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+/gu, (token) =>
    (/[\p{L}]/u.test(token) && /[\p{N}]/u.test(token) ? token.replace(/-/g, ' ') : token))
  .replace(/(?<![\p{L}\p{N}.,])\d{1,3}(?:\.\d{3})+(?:,\d+)?(?![\p{L}\p{N}])/gu, (number) =>
    number.replace(/\./g, ''))
  .replace(/[“”"]/g, '')
  .replace(/\s*\([^()]{1,6}\)/g, ' ')
  .replace(/\s*[—–]\s*/g, ', ')
  .replace(/\s+/g, ' ')
  .replace(/\s+([,.;:!?])/g, '$1')
  .replace(/([,;:])\1+/g, '$1')
  .trim()

/* --- Ranking de vozes esperado ------------------------------------------- */

/** Vozes conhecidas por boa leitura em português, em ordem de preferência. */
const PREFERRED_VOICES = [
  'Luciana',
  'Google português do Brasil',
  'Felipe',
  'Fernanda',
  'Microsoft Francisca',
  'Microsoft Antonio',
  'Microsoft Maria',
  'Microsoft Daniel',
]

/** Vozes de novidade do macOS: efeito cômico, impróprias para ler números. */
const NOVELTY_VOICES = [
  'Albert', 'Bad News', 'Bahh', 'Bells', 'Boing', 'Bubbles', 'Cellos', 'Deranged', 'Eddy',
  'Flo', 'Good News', 'Grandma', 'Grandpa', 'Hysterical', 'Jester', 'Junior', 'Kathy', 'Organ',
  'Pipe Organ', 'Ralph', 'Reed', 'Rocko', 'Sandy', 'Shelley', 'Superstar', 'Trinoids', 'Whisper',
  'Wobble', 'Zarvox',
]

const voiceScore = (voice) => {
  const lang = (voice.lang ?? '').toLowerCase().replace(/_/g, '-')
  const name = (voice.name ?? '').trim().toLowerCase()

  if (!lang.startsWith('pt')) return null

  let score = 0

  if (lang === 'pt-br') score += 50
  else if (lang.startsWith('pt-br')) score += 40

  const preferred = PREFERRED_VOICES.findIndex((candidate) => name.startsWith(candidate.toLowerCase()))

  if (preferred >= 0) score += 100 - preferred
  if (NOVELTY_VOICES.some((candidate) => name.startsWith(candidate.toLowerCase()))) score -= 200
  if (voice.localService) score += 5

  return score
}

/** Ranking estável (empate mantém a ordem do navegador), do melhor para o pior. */
const rankPortugueseVoices = (voices) => (voices ?? [])
  .map((voice, index) => ({ voice, index, score: voiceScore(voice) }))
  .filter((entry) => entry.score !== null)
  .sort((left, right) => (right.score - left.score) || (left.index - right.index))
  .map((entry) => ({ ...entry.voice, score: entry.score }))

const isNoveltyVoiceName = (name) =>
  NOVELTY_VOICES.some((candidate) => (name ?? '').toLowerCase().startsWith(candidate.toLowerCase()))

// ---------------------------------------------------------------------------
// Expectativas das três perguntas (todas derivadas da API real)
// ---------------------------------------------------------------------------

/* Q1 — fichas técnicas ativas */
const activeList = await api('/technical-sheets?status=active&per_page=100')
const activeRows = activeList.body?.data ?? []
const activeTotal = typeof activeList.body?.meta?.total === 'number'
  ? activeList.body.meta.total
  : activeRows.length
const activeCodes = activeRows.slice(0, 3).map((sheet) => sheet.code)

/* Q2 — custo de 3 lotes da versão ativa da ficha LUM (motor real) */
const sheetSearch = await api(`/technical-sheets?q=${SHEET_TERM}&per_page=100`)
const sheetRows = sheetSearch.body?.data ?? []
const sheet = sheetRows[0] ?? null
const sheetDetail = sheet ? await api(`/technical-sheets/${sheet.id}`) : { status: 0, body: null }
const sheetVersions = sheetDetail.body?.data?.versions ?? []
const sheetActiveVersion = sheetVersions.find((version) => version.status === 'active') ?? null
const sheetCostResponse = sheet && sheetActiveVersion
  ? await api(`/technical-sheets/${sheet.id}/versions/${sheetActiveVersion.id}/cost?quantity=${SHEET_QUANTITY}`)
  : { status: 0, body: null }
const sheetCost = sheetCostResponse.body?.data ?? null
const sheetUnitLabel = sheetCost && Number(sheetCost.quantity) === 1 ? 'lote' : 'lotes'

/* Q4 — custo de referência do material ACM */
const materialSearch = await api(`/materials?search=${MATERIAL_TERM}&per_page=50`)
const materialRows = materialSearch.body?.data ?? []
const material = materialRows[0] ?? null

const expectQ1 = {
  status: activeList.status,
  total: activeTotal,
  codes: activeCodes,
  source: `GET /technical-sheets?status=active&per_page=100 · ${activeTotal} registro(s)`,
}

const expectQ2 = {
  searchStatus: sheetSearch.status,
  searchTotal: sheetSearch.body?.meta?.total ?? sheetRows.length,
  sheetId: sheet?.id ?? null,
  sheetCode: sheet?.code ?? null,
  activeVersionId: sheetActiveVersion?.id ?? null,
  costStatus: sheetCostResponse.status,
  totals: sheetCost?.totals ?? null,
  quantity: sheetCost?.quantity ?? null,
  baseQuantity: sheetCost?.base_quantity ?? null,
  baseUnit: sheetCost?.base_unit ?? null,
}

const expectQ4 = {
  searchStatus: materialSearch.status,
  searchTotal: materialSearch.body?.meta?.total ?? materialRows.length,
  id: material?.id ?? null,
  code: material?.code ?? null,
  name: material?.name ?? null,
  referenceCost: material?.reference_cost ?? null,
  unitLabel: material?.unit_label ?? null,
}

console.log('[expectativa] Q1', expectQ1.status, '| total', expectQ1.total, '|', listCodes(activeCodes))
console.log(
  '[expectativa] Q2', expectQ2.costStatus, '| ficha', expectQ2.sheetId, 'versão', expectQ2.activeVersionId,
  '| total', expectQ2.totals ? money(expectQ2.totals.total) : '(sem totais)',
)
console.log(
  '[expectativa] Q4', expectQ4.searchStatus, '| material', expectQ4.id,
  '|', expectQ4.referenceCost === null ? '(sem custo)' : money(expectQ4.referenceCost),
)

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

  if (loggedIn === false) {
    console.log('[login] tentativa', loginAttempts, 'não entrou: recarregando')
  }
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

const loginMs = Date.now() - T0
console.log('[login] sessão pronta em', loginMs, 'ms')

// ---------------------------------------------------------------------------
// V1 — entrada do agente anuncia "Demonstração" (e não a promessa antiga)
// ---------------------------------------------------------------------------
currentStep = 'V1-rotulo'
const shell = await readPanel()

const globalEntry = shell.entries.find((entry) => entry.mode === 'global') ?? null
const contextualEntry = shell.entries.find((entry) => entry.mode === 'contextual') ?? null

record('V1', `entrada do agente anuncia "${EXPECTED_STATUS_LABEL}" nas duas origens`, [
  {
    label: 'entrada global presente',
    ok: Boolean(globalEntry),
    actual: globalEntry?.mode ?? null,
    expected: 'global',
  },
  {
    label: `selo da entrada global é "${EXPECTED_STATUS_LABEL}"`,
    ok: globalEntry?.badge === EXPECTED_STATUS_LABEL,
    actual: globalEntry?.badge ?? null,
    expected: EXPECTED_STATUS_LABEL,
  },
  {
    label: 'title da entrada global anuncia a demonstração',
    ok: globalEntry?.title === `Super Agente — ${EXPECTED_STATUS_LABEL}`,
    actual: globalEntry?.title ?? null,
    expected: `Super Agente — ${EXPECTED_STATUS_LABEL}`,
  },
  {
    label: 'entrada contextual da página presente',
    ok: Boolean(contextualEntry),
    actual: contextualEntry?.mode ?? null,
    expected: 'contextual',
  },
  {
    label: `selo da entrada contextual é "${EXPECTED_STATUS_LABEL}"`,
    ok: contextualEntry?.badge === EXPECTED_STATUS_LABEL,
    actual: contextualEntry?.badge ?? null,
    expected: EXPECTED_STATUS_LABEL,
  },
  {
    label: 'title da entrada contextual anuncia a demonstração',
    ok: contextualEntry?.title === `Super Agente — ${EXPECTED_STATUS_LABEL}`,
    actual: contextualEntry?.title ?? null,
    expected: `Super Agente — ${EXPECTED_STATUS_LABEL}`,
  },
  {
    label: 'selo é exibido em caixa alta pelo CSS, com o mesmo rótulo intrínseco',
    ok: globalEntry?.badgeRendered === EXPECTED_STATUS_LABEL.toUpperCase()
      && contextualEntry?.badgeRendered === EXPECTED_STATUS_LABEL.toUpperCase(),
    actual: [globalEntry?.badgeRendered ?? null, contextualEntry?.badgeRendered ?? null],
    expected: [EXPECTED_STATUS_LABEL.toUpperCase(), EXPECTED_STATUS_LABEL.toUpperCase()],
  },
  {
    label: `nenhum "${LEGACY_STATUS_LABEL}" no DOM da tela`,
    ok: shell.htmlHasLegacyLabel === false,
    actual: shell.htmlHasLegacyLabel,
    expected: false,
  },
  {
    label: `nenhum "${LEGACY_STATUS_LABEL}" no texto visível`,
    ok: shell.bodyText.includes(LEGACY_STATUS_LABEL) === false,
    actual: shell.bodyText.includes(LEGACY_STATUS_LABEL),
    expected: false,
  },
])

await shot('01-entrada-demonstracao.png')

// ---------------------------------------------------------------------------
// V2 — painel abre e a voz escolhida é a melhor da lista, não a primeira
// ---------------------------------------------------------------------------
currentStep = 'V2-painel'
await openPanel()

const panelOpened = await waitUntil(
  `!!document.querySelector('[data-super-agent-input]') && !!document.querySelector('[data-super-agent-voice]')`,
  { timeout: 15000 },
)
await sleep(600)

const opened = await readPanel()
const ranked = rankPortugueseVoices(opened.voices)
const bestVoice = ranked[0] ?? null
const firstBrazilian = opened.voices.find(
  (voice) => (voice.lang ?? '').toLowerCase().replace(/_/g, '-') === 'pt-br',
) ?? null
const simulatedNames = opened.simulated
const isSimulatedVoice = (name) => simulatedNames.includes(name)
const realBestVoice = rankPortugueseVoices(
  opened.voices.filter((voice) => isSimulatedVoice(voice.name) === false),
)[0] ?? null

// Bloqueio ambiental declarado: a lista simulada existe só para reproduzir a
// ordem do macOS (novidades primeiro). Sem uma voz real fora dela, a escolha do
// produto não é observável (objeto fabricado é recusado por `utterance.voice`)
// e o roteiro para aqui em vez de produzir um resultado falso.
if (bestVoice === null || isSimulatedVoice(bestVoice.name)) {
  throw new Error(
    'bloqueio ambiental: a melhor voz do ranking é "'
    + (bestVoice?.name ?? '(nenhuma)')
    + '", que não é voz real do navegador nesta sessão de automação',
  )
}

record('V2', 'painel abre com a melhor voz portuguesa, não a primeira da lista', [
  {
    label: 'painel abriu com campo, exemplos e etiqueta de voz',
    ok: panelOpened && opened.panelOpen && opened.examples.length === 3 && opened.count === 1,
    actual: { open: opened.panelOpen, exemplos: opened.examples.length, mensagens: opened.count },
    expected: { open: true, exemplos: 3, mensagens: 1 },
  },
  {
    label: 'lista de vozes traz as de novidade do macOS (Eddy, Flo, Grandma…)',
    ok: ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'].every(
      (name) => opened.voices.some((voice) => voice.name === name),
    ),
    actual: opened.voices.filter((voice) => isNoveltyVoiceName(voice.name)).map((voice) => voice.name),
    expected: ['Eddy', 'Flo', 'Grandma', 'Grandpa', 'Reed', 'Rocko', 'Sandy', 'Shelley'],
  },
  {
    label: 'a primeira pt-BR da lista é uma voz de novidade (critério antigo)',
    ok: firstBrazilian !== null && isNoveltyVoiceName(firstBrazilian.name),
    actual: firstBrazilian?.name ?? null,
    expected: 'voz de novidade (ex.: Eddy)',
  },
  {
    label: 'lista simulada do macOS põe as novidades na frente e uma voz pt-PT no fim (chamariz)',
    ok: simulatedNames.length > 1
      && simulatedNames.slice(0, -1).every((name) => isNoveltyVoiceName(name))
      && isNoveltyVoiceName(simulatedNames[simulatedNames.length - 1]) === false,
    actual: simulatedNames,
    expected: 'novidades do macOS primeiro e a voz pt-PT por último',
  },
  {
    label: 'melhor voz do ranking não é de novidade nem pt-PT de outra variante',
    ok: bestVoice !== null
      && isNoveltyVoiceName(bestVoice.name) === false
      && (bestVoice.lang ?? '').toLowerCase().replace(/_/g, '-') === 'pt-br',
    actual: bestVoice ? { name: bestVoice.name, lang: bestVoice.lang } : null,
    expected: `pt-BR de qualidade (melhor voz real disponível: ${realBestVoice?.name ?? '—'})`,
  },
  {
    label: 'melhor voz do ranking é voz real do navegador (a lista simulada nunca vence)',
    ok: bestVoice !== null && isSimulatedVoice(bestVoice.name) === false,
    actual: { escolhida: bestVoice?.name ?? null, simuladas: simulatedNames },
    expected: 'voz real fora da lista simulada',
  },
  {
    label: 'painel anuncia a voz escolhida como a melhor do ranking',
    ok: bestVoice !== null && opened.voiceLabel === `Voz: ${bestVoice.name} (${bestVoice.lang})`,
    actual: opened.voiceLabel,
    expected: bestVoice ? `Voz: ${bestVoice.name} (${bestVoice.lang})` : null,
  },
  {
    label: 'painel não anuncia voz de novidade',
    ok: isNoveltyVoiceName((opened.voiceLabel ?? '').replace(/^Voz:\s*/, '').split(' (')[0]) === false,
    actual: opened.voiceLabel,
    expected: 'voz de qualidade',
  },
  {
    label: 'navegador reconhecido como apto a falar (sem aviso de indisponibilidade)',
    ok: opened.hasSynthesis === true && opened.voiceNotice === '',
    actual: { synthesis: opened.hasSynthesis, aviso: opened.voiceNotice },
    expected: { synthesis: true, aviso: '' },
  },
  {
    label: 'nenhuma fala disparada antes da primeira pergunta',
    ok: opened.speakCalls === 0,
    actual: opened.speakCalls,
    expected: 0,
  },
])

await shot('02-painel-voz-escolhida.png')
console.log('[voz] melhor voz esperada:', bestVoice?.name ?? '(nenhuma)', '| painel:', opened.voiceLabel)

/**
 * Asserções comuns a toda resposta falada.
 *
 * `before` é o total de falas antes da pergunta: cada verificação olha
 * exatamente a sua fala, não "a última".
 */
const spokenAssertions = ({ panel, before, question, moneyWords, originalToken = null }) => {
  const last = panel.messages[panel.messages.length - 1] ?? null
  const user = panel.messages[panel.messages.length - 2] ?? null
  const entry = panel.spoken[before] ?? null
  const displayed = norm(last?.text)
  const prepared = displayed === null ? null : speakable(displayed)

  return {
    displayed,
    entry,
    prepared,
    assertions: [
      {
        label: 'pergunta enviada aparece no log',
        ok: norm(user?.text) === question,
        actual: norm(user?.text),
        expected: question,
      },
      {
        label: 'resposta do assistente concluída (com origem declarada)',
        ok: last?.role === 'assistant' && Boolean(last?.status) && Boolean(norm(last?.source)),
        actual: { role: last?.role ?? null, status: last?.status ?? null, origem: norm(last?.source) },
        expected: 'assistant com status e origem',
      },
      {
        label: 'painel anuncia "Respondendo em voz alta" com botão de parar',
        ok: panel.state === 'responding' && panel.stopVisible === true,
        actual: { state: panel.state, parar: panel.stopVisible },
        expected: { state: 'responding', parar: true },
      },
      {
        label: 'exatamente uma fala entregue nesta pergunta',
        ok: panel.speakCalls === before + 1,
        actual: panel.speakCalls - before,
        expected: 1,
      },
      {
        label: 'voz escolhida é a melhor do ranking',
        ok: entry !== null && bestVoice !== null && entry.voice === bestVoice.name,
        actual: entry?.voice ?? null,
        expected: bestVoice?.name ?? null,
      },
      {
        label: 'voz escolhida não é de novidade',
        ok: entry !== null && isNoveltyVoiceName(entry.voice) === false,
        actual: entry?.voice ?? null,
        expected: 'voz de qualidade',
      },
      {
        label: 'idioma da fala é pt-BR',
        ok: entry !== null
          && String(entry.voiceLang ?? entry.lang).toLowerCase().replace('_', '-') === 'pt-br',
        actual: entry ? { voiceLang: entry.voiceLang, lang: entry.lang } : null,
        expected: 'pt-BR',
      },
      {
        label: 'texto falado é a versão preparada do texto exibido',
        ok: prepared !== null && entry !== null && entry.text === prepared,
        actual: entry?.text ?? null,
        expected: prepared,
      },
      {
        label: 'texto falado sem símbolo de dinheiro, ponto de milhar e travessão',
        ok: entry !== null && !/R\$|\d\.\d{3}|—|–/.test(entry.text),
        actual: entry?.text ?? null,
        expected: 'sem R$, sem 1.000, sem travessão',
      },
      {
        label: originalToken === null
          ? 'texto exibido na tela não foi reescrito pela fala'
          : `texto exibido preserva o dado original (${originalToken})`,
        ok: displayed !== null && (originalToken === null || displayed.includes(originalToken)),
        actual: displayed,
        expected: originalToken ?? 'texto de tela intacto',
      },
      {
        label: moneyWords === null
          ? 'sem valor monetário nesta resposta'
          : `valor por extenso presente na fala ("${moneyWords}")`,
        ok: moneyWords === null
          ? (entry !== null && !/reais|centavo/.test(entry.text ?? ''))
          : (entry !== null && entry.text.includes(moneyWords)),
        actual: entry?.text ?? null,
        expected: moneyWords ?? 'sem dinheiro',
      },
      {
        label: 'sem erro de fala na interface',
        ok: panel.speechError === '' && panel.speakError === null,
        actual: { interface: panel.speechError, driver: panel.speakError },
        expected: { interface: '', driver: null },
      },
    ],
  }
}

// ---------------------------------------------------------------------------
// V3 — pergunta de exemplo 1 (fichas ativas): resposta falada sem número cru
// ---------------------------------------------------------------------------
const splitMoney = (value) => {
  const cents = Math.round(Number(value) * 100)

  return { reais: Math.floor(cents / 100), centavos: cents % 100 }
}

currentStep = 'V3-Q1'
const beforeQ1 = (await readPanel()).speakCalls
const q1 = await ask(QUESTION_LIST)
const q1Check = spokenAssertions({
  panel: q1.panel,
  before: beforeQ1,
  question: QUESTION_LIST,
  moneyWords: null,
  originalToken: expectQ1.codes[0] ?? null,
})

record('V3', `"${QUESTION_LIST}" — resposta falada sem números crus`, [
  {
    label: 'resposta chegou',
    ok: q1.replied === true,
    actual: q1.replied,
    expected: true,
  },
  {
    label: `resposta traz o total real de fichas ativas (${expectQ1.total})`,
    ok: (q1Check.displayed ?? '').includes(String(expectQ1.total)),
    actual: q1Check.displayed,
    expected: `contém ${expectQ1.total}`,
  },
  {
    label: `resposta cita o código real da primeira ficha (${expectQ1.codes[0] ?? '—'})`,
    ok: expectQ1.codes.length === 0 || (q1Check.displayed ?? '').includes(expectQ1.codes[0]),
    actual: q1Check.displayed,
    expected: expectQ1.codes[0] ?? null,
  },
  ...q1Check.assertions,
])

await shot('03-q1-fichas-ativas.png')
const q1Speech = q1Check.entry?.text ?? null
console.log('[Q1] exibido  |', q1Check.displayed)
console.log('[Q1] falado   |', q1Speech)
console.log('[Q1] voz      |', q1Check.entry?.voice)

// ---------------------------------------------------------------------------
// V4 — pergunta de exemplo 2 (custo de 3 lotes da LUM): dinheiro por extenso
// ---------------------------------------------------------------------------
const costSplit = expectQ2.totals ? splitMoney(expectQ2.totals.total) : null
const costWords = costSplit ? moneyInWords(costSplit.reais, costSplit.centavos) : null

currentStep = 'V4-Q2'
const panelBeforeQ2 = await readPanel()
const beforeQ2 = panelBeforeQ2.speakCalls
const q2 = await ask(QUESTION_COST)
const q2Check = spokenAssertions({
  panel: q2.panel,
  before: beforeQ2,
  question: QUESTION_COST,
  moneyWords: costWords,
  originalToken: expectQ2.totals ? money(expectQ2.totals.total) : null,
})

record('V4', `"${QUESTION_COST}" — valor em reais por extenso na fala`, [
  {
    label: 'resposta chegou',
    ok: q2.replied === true,
    actual: q2.replied,
    expected: true,
  },
  {
    label: `motor de custo respondeu 200 para ${SHEET_TERM} (ficha ${expectQ2.sheetId})`,
    ok: expectQ2.costStatus === 200 && expectQ2.totals !== null,
    actual: { status: expectQ2.costStatus, ficha: expectQ2.sheetId },
    expected: { status: 200, ficha: expectQ2.sheetId },
  },
  {
    label: `texto exibido traz o total real (${expectQ2.totals ? money(expectQ2.totals.total) : '—'})`,
    ok: costSplit !== null && (q2Check.displayed ?? '').includes(money(expectQ2.totals.total)),
    actual: q2Check.displayed,
    expected: expectQ2.totals ? money(expectQ2.totals.total) : null,
  },
  {
    label: 'texto exibido cita a quantidade pedida e o custo por lote',
    ok: costSplit !== null
      && (q2Check.displayed ?? '').includes(`${quantityText(expectQ2.quantity)} ${sheetUnitLabel}`)
      && (q2Check.displayed ?? '').includes(money(expectQ2.totals.unit_cost)),
    actual: q2Check.displayed,
    expected: `${quantityText(expectQ2.quantity)} ${sheetUnitLabel} · ${money(expectQ2.totals.unit_cost)}`,
  },
  {
    label: 'nenhum "R$" sobrou na fala',
    ok: q2Check.entry !== null && (q2Check.entry.text ?? '').includes('R$') === false,
    actual: q2Check.entry?.text ?? null,
    expected: 'sem R$',
  },
  {
    label: 'fala anterior foi interrompida antes desta (uma fala por vez)',
    ok: q2.panel.cancels > panelBeforeQ2.cancels,
    actual: { antes: panelBeforeQ2.cancels, depois: q2.panel.cancels },
    expected: 'cancelamentos aumentam',
  },
  ...q2Check.assertions,
])

await shot('04-q2-custo-por-extenso.png')
const q2Speech = q2Check.entry?.text ?? null
console.log('[Q2] exibido  |', q2Check.displayed)
console.log('[Q2] falado   |', q2Speech)
console.log('[Q2] esperado |', costWords)

// ---------------------------------------------------------------------------
// V5 — pergunta de exemplo 3 (material ACM): unidade e dinheiro na fala
// ---------------------------------------------------------------------------
const materialSplit = expectQ4.referenceCost === null ? null : splitMoney(expectQ4.referenceCost)
const materialWords = materialSplit ? moneyInWords(materialSplit.reais, materialSplit.centavos) : null

currentStep = 'V5-Q4'
const beforeQ4 = (await readPanel()).speakCalls
const q4 = await ask(QUESTION_MATERIAL)
const q4Check = spokenAssertions({
  panel: q4.panel,
  before: beforeQ4,
  question: QUESTION_MATERIAL,
  moneyWords: materialWords,
  originalToken: expectQ4.referenceCost === null ? null : money(expectQ4.referenceCost),
})

record('V5', `"${QUESTION_MATERIAL}" — dinheiro e unidade sem símbolo na fala`, [
  {
    label: 'resposta chegou',
    ok: q4.replied === true,
    actual: q4.replied,
    expected: true,
  },
  {
    label: `material real encontrado no acervo (${expectQ4.code ?? '—'})`,
    ok: expectQ4.id !== null && expectQ4.searchStatus === 200,
    actual: { id: expectQ4.id, status: expectQ4.searchStatus },
    expected: 'material com id',
  },
  {
    label: 'texto exibido traz o custo de referência real',
    ok: materialSplit !== null && (q4Check.displayed ?? '').includes(money(expectQ4.referenceCost)),
    actual: q4Check.displayed,
    expected: expectQ4.referenceCost === null ? null : money(expectQ4.referenceCost),
  },
  {
    label: 'texto exibido cita a unidade de cobrança',
    ok: (q4Check.displayed ?? '').includes(String(expectQ4.unitLabel ?? '###')),
    actual: q4Check.displayed,
    expected: expectQ4.unitLabel,
  },
  {
    label: 'fala sem parêntese de abreviação',
    ok: q4Check.entry !== null && /\([^()]{1,6}\)/.test(q4Check.entry.text ?? '') === false,
    actual: q4Check.entry?.text ?? null,
    expected: 'sem (un), (m²), (kg)',
  },
  ...q4Check.assertions,
])

await shot('05-q4-material-sem-simbolo.png')
const q4Speech = q4Check.entry?.text ?? null
console.log('[Q4] exibido  |', q4Check.displayed)
console.log('[Q4] falado   |', q4Speech)
console.log('[Q4] esperado |', materialWords)

// ---------------------------------------------------------------------------
// V6 — "Parar leitura" encerra a fala e devolve o painel a "pronto"
// ---------------------------------------------------------------------------
currentStep = 'V6-parar-leitura'
const beforeStop = await readPanel()
const stopped = await stopSpeech()
await sleep(500)
const afterStop = await readPanel()

record('V6', '"Parar leitura" interrompe a fala e devolve o estado pronto', [
  {
    label: 'havia fala em curso antes do clique',
    ok: beforeStop.state === 'responding' && beforeStop.stopVisible === true,
    actual: { state: beforeStop.state, parar: beforeStop.stopVisible },
    expected: { state: 'responding', parar: true },
  },
  {
    label: 'estado voltou a "pronto"',
    ok: stopped === true && afterStop.state === 'ready',
    actual: afterStop.state,
    expected: 'ready',
  },
  {
    label: 'botão "Parar leitura" desapareceu',
    ok: afterStop.stopVisible === false,
    actual: afterStop.stopVisible,
    expected: false,
  },
  {
    label: 'síntese do navegador recebeu cancelamento',
    ok: afterStop.cancels > beforeStop.cancels,
    actual: { antes: beforeStop.cancels, depois: afterStop.cancels },
    expected: 'cancelamentos aumentam',
  },
  {
    label: 'nenhuma fala nova foi criada pelo cancelamento',
    ok: afterStop.speakCalls === beforeStop.speakCalls,
    actual: afterStop.speakCalls - beforeStop.speakCalls,
    expected: 0,
  },
])

await shot('06-parar-leitura.png')

// ---------------------------------------------------------------------------
// V7 — fechar o painel no meio da fala corta o áudio (nada fica falando)
// ---------------------------------------------------------------------------
currentStep = 'V7-fechar-painel'
const beforeClose = await readPanel()
const reopenSpeakCalls = beforeClose.speakCalls
await ask(QUESTION_LIST)
const speakingAgain = await readPanel()

await evaluate(`(() => {
  document.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'Escape',
    code: 'Escape',
    bubbles: true,
    cancelable: true,
  }));
  return true;
})()`)
const closed = await waitUntil(`!document.querySelector('#super-agent-panel')`, { timeout: 8000 })
await sleep(600)

const afterClose = await readPanel()

record('V7', 'fechar o painel durante a fala cancela o áudio', [
  {
    label: 'pergunta nova voltou a falar com a mesma voz',
    ok: speakingAgain.state === 'responding'
      && speakingAgain.speakCalls === reopenSpeakCalls + 1
      && speakingAgain.spoken[speakingAgain.spoken.length - 1]?.voice === bestVoice?.name,
    actual: {
      state: speakingAgain.state,
      falas: speakingAgain.speakCalls - reopenSpeakCalls,
      voz: speakingAgain.spoken[speakingAgain.spoken.length - 1]?.voice ?? null,
    },
    expected: { state: 'responding', falas: 1, voz: bestVoice?.name ?? null },
  },
  {
    label: 'painel fechou com Escape',
    ok: closed === true && afterClose.panelOpen === false,
    actual: { fechou: closed, painel: afterClose.panelOpen },
    expected: { fechou: true, painel: false },
  },
  {
    label: 'síntese recebeu cancelamento ao fechar',
    ok: afterClose.cancels > speakingAgain.cancels,
    actual: { antes: speakingAgain.cancels, depois: afterClose.cancels },
    expected: 'cancelamentos aumentam',
  },
  {
    label: 'nenhuma fala nova disparada no fechamento',
    ok: afterClose.speakCalls === speakingAgain.speakCalls,
    actual: afterClose.speakCalls - speakingAgain.speakCalls,
    expected: 0,
  },
])

await shot('07-painel-fechado-na-fala.png')

// ---------------------------------------------------------------------------
// V8 — reabrir volta ao estado inicial, com o mesmo rótulo e a mesma voz
// ---------------------------------------------------------------------------
currentStep = 'V8-reabrir'
await openPanel()
await sleep(700)

const reopened = await readPanel()

record('V8', 'reabrir o painel volta ao estado inicial (sem fala pendente)', [
  {
    label: 'painel reabriu',
    ok: reopened.panelOpen === true,
    actual: reopened.panelOpen,
    expected: true,
  },
  {
    label: 'estado inicial é "pronto"',
    ok: reopened.state === 'ready',
    actual: reopened.state,
    expected: 'ready',
  },
  {
    label: 'log voltou ao cumprimento (1 mensagem)',
    ok: reopened.count === 1,
    actual: reopened.count,
    expected: 1,
  },
  {
    label: 'voz escolhida continua a melhor do ranking',
    ok: reopened.voiceLabel === (bestVoice ? `Voz: ${bestVoice.name} (${bestVoice.lang})` : ''),
    actual: reopened.voiceLabel,
    expected: bestVoice ? `Voz: ${bestVoice.name} (${bestVoice.lang})` : null,
  },
  {
    label: `rótulo continua "${EXPECTED_STATUS_LABEL}" nas duas entradas`,
    ok: reopened.htmlHasLegacyLabel === false
      && reopened.entries.length === 2
      && reopened.entries.every((entry) => entry.badge === EXPECTED_STATUS_LABEL),
    actual: reopened.entries.map((entry) => entry.badge),
    expected: EXPECTED_STATUS_LABEL,
  },
])

await shot('08-painel-reaberto.png')

// ---------------------------------------------------------------------------
// R1 — a rodada inteira foi de leitura (só o login da tela escreve)
// ---------------------------------------------------------------------------
currentStep = 'R1-higiene'
await sleep(1200)

const unexpectedWrites = insecureMethods.filter(
  (entry) => !(entry.method === 'POST' && entry.url.endsWith('/auth/login')),
)
const apiPaths = [...new Set(apiRequests.map((entry) => `${entry.method} ${new URL(entry.url).pathname}`))]

record('R1', 'rodada somente leitura: só o login da tela usou método não seguro', [
  {
    label: 'nenhuma escrita além do POST /auth/login',
    ok: unexpectedWrites.length === 0,
    actual: unexpectedWrites,
    expected: [],
  },
  {
    label: 'síntese do navegador recusou alguma fala',
    ok: q4.panel.speakError === null && q4.panel.speechError === '',
    actual: { driver: q4.panel.speakError, interface: q4.panel.speechError },
    expected: { driver: null, interface: '' },
  },
  {
    label: 'respostas 4xx/5xx não previstas na API',
    ok: apiErrors.length === 0,
    actual: apiErrors,
    expected: [],
  },
  {
    label: 'erros de console no navegador',
    ok: consoleErrors.length === 0,
    actual: consoleErrors,
    expected: [],
  },
  {
    label: 'ausência do rótulo legado na tela final',
    ok: reopened.htmlHasLegacyLabel === false,
    actual: reopened.htmlHasLegacyLabel,
    expected: false,
  },
])

// ---------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------
const checkList = Object.entries(checks).map(([key, value]) => ({ key, ...value }))
const totalAssertions = checkList.reduce((sum, item) => sum + item.assertions.length, 0)
const passedAssertions = checkList.reduce(
  (sum, item) => sum + item.assertions.filter((assertion) => assertion.ok).length,
  0,
)
const failedChecks = checkList.filter((item) => !item.passed)
const allPassed = failedChecks.length === 0
  && unexpectedWrites.length === 0
  && apiErrors.length === 0
  && consoleErrors.length === 0

const result = {
  suite: 'GRAF-IA-DEMO-04',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  route: ROUTE,
  viewport: { width: 1600, height: 1000 },
  loginMs,
  label: { expected: EXPECTED_STATUS_LABEL, legacy: LEGACY_STATUS_LABEL },
  voice: {
    simulatedForMacOS: true,
    browserVoices: opened.voices.length,
    expectedBest: bestVoice,
    firstBrazilianBeforeFix: firstBrazilian,
    panel: reopened.voiceLabel,
    ranking: ranked.map((voice) => ({
      name: voice.name,
      lang: voice.lang,
      localService: voice.localService,
      score: voice.score,
    })),
  },
  questions: {
    q1: { question: QUESTION_LIST, displayed: q1Check.displayed, spoken: q1Speech },
    q2: { question: QUESTION_COST, displayed: q2Check.displayed, spoken: q2Speech, moneyInWords: costWords },
    q4: { question: QUESTION_MATERIAL, displayed: q4Check.displayed, spoken: q4Speech, moneyInWords: materialWords },
  },
  expectation: { q1: expectQ1, q2: expectQ2, q4: expectQ4 },
  api: {
    requests: apiRequests.length,
    insecure: insecureMethods,
    unexpectedWrites,
    errors: apiErrors,
    paths: apiPaths.sort(),
  },
  consoleErrors,
  speech: {
    speakCalls: afterClose.speakCalls,
    cancels: afterClose.cancels,
    utterances: reopened.spoken,
  },
  checks: checkList,
  totals: {
    checks: checkList.length,
    checksPassed: checkList.length - failedChecks.length,
    assertions: totalAssertions,
    assertionsPassed: passedAssertions,
  },
  screenshots,
  passed: allPassed,
}

writeFileSync(join(OUT_DIR, 'ia-demo-04-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

for (const check of checkList) {
  const mark = check.passed ? 'OK   ' : 'FALHA'
  const inner = check.assertions.filter((assertion) => assertion.ok).length
  console.log(`${mark} ${check.key} — ${check.title} (${inner}/${check.assertions.length})`)

  check.assertions
    .filter((assertion) => !assertion.ok)
    .forEach((assertion) => {
      console.log(`      · ${assertion.label}`)
      console.log(`        atual:    ${JSON.stringify(assertion.actual)}`)
      console.log(`        esperado: ${JSON.stringify(assertion.expected)}`)
    })
}

console.log(
  `\n${result.totals.checksPassed}/${result.totals.checks} verificações · `
  + `${result.totals.assertionsPassed}/${result.totals.assertions} asserções · `
  + `escritas inesperadas: ${unexpectedWrites.length} · erros de API: ${apiErrors.length} · `
  + `erros de console: ${consoleErrors.length}`,
)
console.log(`capturas: ${screenshots.length} · relatório: ia-demo-04-qa.json`)

socket.close()
chrome.kill()
process.exit(allPassed ? 0 : 1)
