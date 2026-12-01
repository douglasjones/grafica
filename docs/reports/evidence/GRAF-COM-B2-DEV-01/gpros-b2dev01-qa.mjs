/**
 * SPEC GRAF-COM-B2-DEV-01 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa no navegador real (DEV, `next dev` atrás do nginx) as duas
 * superfícies desta entrega, sem tocar em backend, banco ou contrato:
 *  - **`CB1-E12` porta de entrada** — o `403` do portão vira estado restrito
 *    explicativo (e **não** erro), a falha não-`403` é falha fechada (nada de
 *    lista, nada de dado) e o atalho do Catálogo leva à tela;
 *  - **`CB1-E13` listagem** — cinco colunas do §8.3, situação derivada,
 *    markup formatado sem arredondar, ordenação pt-BR, busca local e vazio/
 *    erro com ação de tentar novamente.
 *
 * Como a expectativa é obtida (nada é escrito à mão sobre o dado):
 *  - **estado real** — a tela é comparada com o que a própria API responde para
 *    o usuário logado (`/permissions` e `/`), lidos pelo `fetch` do navegador;
 *  - **estados que o DEV não tem** (lista com políticas, `403`, `5xx`) são
 *    **injetados por `Fetch.fulfillRequest`** só na resposta, e a expectativa de
 *    cada célula é **recalculada em Node** a partir do payload injetado — o
 *    roteiro não importa `lib/pricingPolicy.ts`, então não é tautológico;
 *  - **higiene** — fora `POST /auth/login` nenhum método não seguro é aceito, e
 *    nenhuma requisição de escrita à precificação pode existir (a tela é
 *    somente leitura por contrato: `CB1-E14`/`E15`/`E16` são etapa seguinte).
 *
 * Uso: node .../gpros-b2dev01-qa.mjs
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9391
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b2dev01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/**
 * Cópias aprovadas — nenhuma delas importa o módulo do produto: as constantes
 * de `lib/pricingPolicy.ts` são repetidas aqui de propósito (§8.1/§8.2/§8.3),
 * senão a verificação seria tautológica.
 */
const BREADCRUMB = 'Comercial / Precificação'
const PAGE_TITLE = 'Precificação'
const PAGE_SUBTITLE = 'Defina markup sobre o custo. A política não contém preço.'
const RESTRICTED_TITLE = 'Acesso restrito'
const RESTRICTED_TEXT = 'Seu perfil não tem permissão para ver a precificação desta empresa.'
const EMPTY_TITLE = 'Nenhuma política de precificação ainda.'
const PERMISSION_ERROR = 'Não foi possível verificar suas permissões.'
const LIST_ERROR = 'Não foi possível carregar as políticas.'
const EMPTY_VALUE = '—'
const HEADERS = ['Política', 'Última versão', 'Markup padrão', 'Situação', 'Publicada']
const SEARCH_PLACEHOLDER = 'Buscar por nome'
const EMPTY_SEARCH_MESSAGE = 'Nenhuma política corresponde à busca.'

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
      // Chrome ainda subindo.
    }
    await sleep(250)
  }
  throw new Error('DevTools não respondeu')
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

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    if (message.error) entry.reject(new Error(`${message.error.message}`))
    else entry.resolve(message.result)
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

const consoleErrors = []
const responses = []
const requestIndex = new Map()
let currentStep = null

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const entry = {
      step: currentStep,
      method: String(request.method || 'GET').toUpperCase(),
      url: request.url,
      status: null,
    }
    responses.push(entry)
    requestIndex.set(requestId, entry)
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (entry) entry.status = message.params.response.status
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

async function evaluate(expression, attempt = 1) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    const text = result.exceptionDetails.text
    /*
     * `Uncaught` sem descrição aparece quando a navegação troca o documento no
     * meio da leitura (`next dev` recarrega a rota). Repetir a leitura é mais
     * fiel do que abortar a execução: a tela continua sendo a mesma.
     */
    if (attempt < 4 && (!text || text === 'Uncaught')) {
      await sleep(300 * attempt)
      return evaluate(expression, attempt + 1)
    }

    throw new Error(`Falha ao avaliar no navegador: ${text}`)
  }

  return result.result.value
}

async function waitUntil(predicateExpression, { timeout = 30000, interval = 150 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

const checks = []
const record = (id, ok, detail) => {
  checks.push({ id, ok: Boolean(ok), detail })
  return Boolean(ok)
}

const screenshots = []
/*
 * A área de manutenção fica bem abaixo do topo da configuração: sem rolar até
 * ela, todas as capturas sairiam idênticas (só o cabeçalho da tela). O alvo é
 * rolado para o topo e o deslocamento do cabeçalho fixo é descontado.
 */
async function capture(name, selector = null) {
  if (selector) {
    const scrolled = await evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return false;
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      window.scrollBy(0, -90);
      return true;
    })()`)
    if (!scrolled) throw new Error(`captura ${name}: alvo ${selector} ausente`)
    await sleep(400)
  }
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
}

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  user: email,
  steps: {},
  checks,
  screenshots,
  consoleErrors,
  notes: [],
}

/*
 * Se o roteiro abortar (elemento esperado ausente, `evaluate` com exceção), o
 * resultado parcial precisa sobreviver: sem isso o defeito some e sobra só o
 * stack trace. O `flush` grava o que já foi medido e marca o veredito REPROVADO.
 */
let finished = false
const flush = (reason) => {
  if (finished) return
  finished = true
  const failed = checks.filter((check) => !check.ok).map((check) => check.id)
  const payload = {
    ...result,
    aborted: { step: currentStep, reason: String(reason && reason.message ? reason.message : reason) },
    /*
     * Diagnóstico de aborto: sem a URL o erro de console (“Failed to load
     * resource”) não diz qual requisição falhou, e a etapa perdida não pode ser
     * reconstruída depois.
     */
    httpErrors: responses
      .filter((entry) => entry.status !== null && entry.status >= 400 && entry.url.includes('/api/'))
      .map((entry) => `${entry.step} ${entry.method} ${entry.status} `
        + `/api/${entry.url.split('/api/')[1] ?? entry.url}`),
    summary: {
      checks: checks.length,
      passed: checks.length - failed.length,
      failed,
      veredito: 'REPROVADO',
      requests: responses.length,
      aborted: true,
    },
  }
  writeFileSync(join(OUT_DIR, 'b2dev01-qa.json'), JSON.stringify(payload, null, 2))
  const lines = [
    'SPEC GRAF-COM-B2-DEV-01 (E12/E13) — driver CDP (execucao abortada)',
    `etapa: ${currentStep}`,
    `motivo: ${payload.aborted.reason}`,
    '',
    ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id}`),
    '',
    `veredito: REPROVADO — abortado em "${currentStep}" com `
      + `${checks.length - failed.length}/${checks.length} verificacoes aprovadas`,
  ]
  writeFileSync(join(OUT_DIR, 'b2dev01-qa-run.log'), `${lines.join('\n')}\n`)
  console.error(lines.join('\n'))
}
process.on('uncaughtException', (error) => {
  flush(error)
  process.exit(1)
})
process.on('unhandledRejection', (error) => {
  flush(error)
  process.exit(1)
})

// --- Login real -----------------------------------------------------------
currentStep = 'login'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

/*
 * O HTML de `/login` chega pelo SSR **antes** da hidratação; preencher nesse
 * intervalo devolve os inputs ao estado vazio e o `POST /auth/login` sai `422`.
 * O preenchimento é conferido por leitura do DOM e repetido até permanecer.
 */
const LOGIN_FIELDS = `(() => {
  const emailEl = document.querySelector('#email');
  const passwordEl = document.querySelector('#password');
  return {
    email: emailEl ? emailEl.value : null,
    passwordLength: passwordEl ? passwordEl.value.length : null,
  };
})()`

async function fillLoginForm() {
  await evaluate(`(() => {
    const setValue = (selector, value) => {
      const el = document.querySelector(selector);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue('#email', ${JSON.stringify(email)});
    setValue('#password', ${JSON.stringify(password)});
    return true;
  })()`)

  await sleep(900)

  return evaluate(LOGIN_FIELDS)
}

const submitLogin = () =>
  evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

let loginFields = null
let loginSubmissions = 0
let lastProbe = null

/*
 * `POST /auth/login` **substitui** o token do usuário: `AuthService::createToken`
 * apaga todos os tokens e grava um novo. Duas submissões em sequência (retry do
 * preenchimento, duplo clique, StrictMode) deixam a sessão dividida — o
 * `localStorage` pode guardar o token já apagado, e a requisição seguinte
 * recebe `401`, o interceptor de `services/api.ts` limpa a sessão e manda para
 * `/login`. Daí as regras: **uma** submissão por tentativa, `localStorage`
 * limpo antes de submeter e token **provado** por `/auth/me` antes de medir.
 */
async function probeSession() {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    if (!token) return { status: 0, ok: false };
    const response = await fetch('/api/v1/auth/me', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    return { status: response.status, ok: response.status === 200 };
  })()`)
}

async function fillLoginFormPersisted() {
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    loginFields = await fillLoginForm()
    if (loginFields.email === email && loginFields.passwordLength === password.length) break
  }
  return loginFields
}

async function loginWithProof({ reload = false } = {}) {
  if (reload) {
    await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
    await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })
  }

  await evaluate('(() => { localStorage.clear(); return true; })()')
  await fillLoginFormPersisted()
  await submitLogin()
  loginSubmissions += 1

  const gotToken = await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })
  if (!gotToken) return { gotToken: false, probe: { status: 0, ok: false } }

  await sleep(600)
  lastProbe = await probeSession()
  return { gotToken: true, probe: lastProbe }
}

let loginRun = await loginWithProof()
if (!loginRun.probe.ok) {
  loginRun = await loginWithProof({ reload: true })
}

const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')

result.steps.loginPreenchimento = { ...loginFields, submissaoUnica: true }
result.steps.sessao = {
  submissoesDeLogin: loginSubmissions,
  sonda: loginRun.probe,
  pathnameAposLogin: loggedIn.pathname,
  hasToken: loggedIn.hasToken,
}

/*
 * Quando a navegação cai em `/login` ou o token guardado não autentica, o login
 * é refeito com recarga completa (estado limpo, uma submissão) e a etapa
 * continua; o número de reautenticações fica registrado nas verificações.
 */
let reauthentications = 0

async function ensureSession() {
  const onLogin = (await evaluate('location.pathname')) === '/login'
  if (!onLogin) {
    lastProbe = await probeSession()
    if (lastProbe.ok) return false
  }

  reauthentications += 1
  const run = await loginWithProof({ reload: true })
  return run.probe.ok
}

// --- Expectativa derivada da API real -------------------------------------
currentStep = 'api-expectativa'

const apiRetries = []

async function api(path, attempt = 1) {
  const response = await evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const response = await fetch(${JSON.stringify(path)}, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  })()`)

  if ((response.status === 401 || response.status >= 500) && attempt < 4) {
    apiRetries.push({ path, status: response.status, attempt })
    await sleep(300 * attempt)
    return api(path, attempt + 1)
  }

  return response
}

// --- Expectativa independente --------------------------------------------
/*
 * As expectativas de cada célula (§8.3) são reimplementadas aqui a partir do
 * payload — nunca lidas de `lib/pricingPolicy.ts`.
 */

/** Reimplementação de §8.3: 4 casas, vírgula decimal, sem arredondar. */
function expectedMarkup(raw) {
  if (raw === null || raw === undefined || raw === '') return EMPTY_VALUE
  const normalized = String(raw).replace(',', '.')
  if (!Number.isFinite(Number(normalized))) return EMPTY_VALUE
  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [integerPart, fractionPart = ''] = unsigned.split('.')
  const integer = (integerPart === '' ? '0' : integerPart).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const fraction = fractionPart.length > 4 ? fractionPart : `${fractionPart}0000`.slice(0, 4)
  return `${negative ? '-' : ''}${integer},${fraction} %`
}

/** Reimplementação de "Publicada": `dd/mm/aaaa` da **última versão**. */
function expectedDate(iso) {
  if (typeof iso !== 'string' || iso.trim() === '') return EMPTY_VALUE
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return EMPTY_VALUE
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** Uma linha esperada da grade, derivada só do payload. */
function expectRow(policy) {
  const latest = policy.latest_version ?? null
  return [
    policy.name,
    latest ? `v${latest.version}` : EMPTY_VALUE,
    expectedMarkup(latest ? latest.default_markup_percent : null),
    latest === null ? EMPTY_VALUE : latest.default_markup_percent === null ? 'Incompleta' : 'Completa',
    expectedDate(latest ? latest.created_at : null),
  ]
}

/*
 * Payload injetado (§5.7 + `PricingPolicyPresenter`). A ordem chega
 * **propositalmente trocada** (e com acento e caixa misturados) para provar a
 * ordenação pt-BR da tela; os valores cobrem os quatro casos do §8.3:
 * markup com milhar, markup sem casa decimal, markup ausente e política sem
 * versão.
 */
const INJECTED_POLICIES = [
  {
    id: 31,
    name: 'Zebra',
    latest_version: {
      id: 90,
      version: 2,
      default_markup_percent: '7.5000',
      policy_hash: 'a'.repeat(64),
      created_at: '2026-03-09T11:20:00',
    },
    created_at: '2026-03-01T08:00:00',
    updated_at: '2026-03-09T11:20:00',
  },
  {
    id: 12,
    name: 'ábaco',
    latest_version: {
      id: 88,
      version: 4,
      default_markup_percent: '1234.5',
      policy_hash: 'b'.repeat(64),
      created_at: '2026-11-18T09:05:00',
    },
    created_at: '2026-11-01T10:00:00',
    updated_at: '2026-11-18T09:05:00',
  },
  {
    id: 7,
    name: 'Acabamento',
    latest_version: {
      id: 70,
      version: 1,
      default_markup_percent: null,
      policy_hash: 'c'.repeat(64),
      created_at: '2026-06-30T23:59:00',
    },
    created_at: '2026-06-30T23:59:00',
    updated_at: '2026-06-30T23:59:00',
  },
  {
    id: 9,
    name: 'Sem versão',
    latest_version: null,
    created_at: '2026-05-02T12:00:00',
    updated_at: '2026-05-02T12:00:00',
  },
]

// A ordem esperada é a do collator pt-BR base + desempate por id (recalculada
// aqui com a mesma API do runtime, não copiada do módulo do produto).
const EXPECTED_ORDER = [...INJECTED_POLICIES]
  .sort((left, right) => {
    const byName = new Intl.Collator('pt-BR', { sensitivity: 'base' }).compare(left.name, right.name)
    return byName !== 0 ? byName : left.id - right.id
  })
  .map(expectRow)

// --- Injeção de resposta (`Fetch.fulfillRequest`) -------------------------
/*
 * O DEV pode não ter política cadastrada e o usuário logado normalmente tem o
 * escopo — os estados que o dado real não oferece (lista preenchida, `403`,
 * `5xx`) são injetados **só na resposta**. A injeção é observável: cada
 * requisição atendida é registrada em `injections`, e o roteiro sempre desliga
 * antes de seguir para o próximo passo.
 */
const injections = []
const interceptRules = []
let intercepting = false

listeners.push((message) => {
  if (message.sessionId !== sessionId) return
  if (message.method !== 'Fetch.requestPaused') return

  const { requestId, request } = message.params
  const rule = interceptRules.find((candidate) => request.url.includes(candidate.match))

  if (!rule) {
    send('Fetch.continueRequest', { requestId }, sessionId).catch(() => {})
    return
  }

  injections.push({ step: currentStep, status: rule.status, url: request.url })
  send(
    'Fetch.fulfillRequest',
    {
      requestId,
      responseCode: rule.status,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      body: Buffer.from(JSON.stringify(rule.body ?? {})).toString('base64'),
    },
    sessionId,
  ).catch((error) => injections.push({ step: currentStep, url: request.url, error: String(error.message) }))
})

async function setInterception(rules) {
  interceptRules.length = 0
  interceptRules.push(...rules)

  if (rules.length > 0 && !intercepting) {
    await send(
      'Fetch.enable',
      { patterns: [{ urlPattern: '*pricing-policies*', requestStage: 'Request' }] },
      sessionId,
    )
    intercepting = true
  }

  if (rules.length === 0 && intercepting) {
    await send('Fetch.disable', {}, sessionId)
    intercepting = false
  }
}

// --- Leitura do DOM ------------------------------------------------------
const pathOf = (url) => {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}
const isUnsafe = (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method)
const isPricing = (entry) => pathOf(entry.url).startsWith('/api/v1/commercial/pricing-policies')
const isListCall = (entry) => pathOf(entry.url) === '/api/v1/commercial/pricing-policies'
const isGateCall = (entry) => pathOf(entry.url) === '/api/v1/commercial/pricing-policies/permissions'

const GRID_STATE = `(() => {
  const scope = document.querySelector('#pricing-list-search');
  if (!scope) return null;
  const table = scope.querySelector('table');
  const search = scope.querySelector('input');
  return {
    headers: table
      /* O DataGrid põe o marcador de ordenação dentro do th: o texto do
         cabeçalho é lido sem ele. */
      ? Array.from(table.querySelectorAll('thead th')).map((th) =>
          (th.textContent ?? '').replace(/[▲▼↕]/g, '').trim())
      : [],
    rows: table
      ? Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
          Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent ?? '').trim()))
      : [],
    searchPlaceholder: search ? search.getAttribute('placeholder') : null,
    buttons: scope.querySelectorAll('button, a[href]').length,
    badges: table
      ? Array.from(table.querySelectorAll('tbody .badge')).map((badge) => ({
          text: (badge.textContent ?? '').trim(),
          className: badge.className,
        }))
      : [],
  };
})()`

const PAGE_STATE = `(() => {
  const text = document.body.textContent ?? '';
  const card = document.querySelector('#pricing-restricted');
  const gateError = document.querySelector('#pricing-gate-error');
  const listError = document.querySelector('#pricing-list-error');
  const empty = document.querySelector('#pricing-list-empty');
  return {
    pathname: location.pathname,
    h1: (document.querySelector('.page-header h1')?.textContent ?? '').trim(),
    subtitle: (document.querySelector('.page-header p')?.textContent ?? '').trim(),
    temTrilha: text.includes(${JSON.stringify(BREADCRUMB)}),
    restrito: card !== null,
    restritoTitulo: card ? (card.querySelector('h3')?.textContent ?? '').trim() : null,
    restritoTexto: card ? (card.textContent ?? '').trim() : null,
    temVoltar: document.querySelector('#pricing-restricted-back') !== null,
    falhaDoPortao: gateError !== null,
    falhaDoPortaoTexto: gateError ? (gateError.textContent ?? '').trim() : null,
    temTentarNovamente: document.querySelector('#pricing-gate-retry') !== null,
    lista: document.querySelector('#pricing-list') !== null,
    carregando: document.querySelector('#pricing-list-loading') !== null,
    vazio: empty !== null,
    vazioTexto: empty ? (empty.textContent ?? '').trim() : null,
    erroDaLista: listError !== null,
    erroDaListaTexto: listError ? (listError.textContent ?? '').trim() : null,
    temAtualizar: document.querySelector('#pricing-list-reload') !== null,
    grade: document.querySelector('#pricing-list-search table') !== null,
    botoesDeEscrita: Array.from(document.querySelectorAll('#pricing-list button')).filter((button) =>
      /nova|novo|criar|editar|excluir|remover|salvar/i.test(button.textContent ?? '')).length,
    notaMargem: text.includes('Markup não é margem'),
  };
})()`

const PRICING_URL = `${BASE_URL}/configuracoes-comerciais/precificacao`

async function openPricing() {
  await send('Page.navigate', { url: PRICING_URL }, sessionId)

  /*
   * Antes de esperar o estado da tela é preciso saber **onde** a navegação caiu:
   * se a sessão foi descartada, a espera terminaria em `/login` e o roteiro
   * acusaria “não saiu do carregamento” sem a causa.
   */
  const arrived = await waitUntil(
    `location.pathname === '/configuracoes-comerciais/precificacao' || location.pathname === '/login'`,
    { timeout: 60000 },
  )
  if (arrived && await ensureSession()) {
    await send('Page.navigate', { url: PRICING_URL }, sessionId)
  }

  const ready = await waitUntil(
    `(() => {
      const state = ${PAGE_STATE};
      return state.restrito || state.falhaDoPortao || (state.lista && !state.carregando);
    })()`,
    { timeout: 90000 },
  )
  if (!ready) throw new Error('a tela de precificação não saiu do carregamento')
  await sleep(500)
  return evaluate(PAGE_STATE)
}

// --- V0: contrato real (expectativa derivada da própria API) ---------------
currentStep = 'V0-contrato-real'
const gateApi = await api('/api/v1/commercial/pricing-policies/permissions')
const listApi = await api('/api/v1/commercial/pricing-policies')
const abilities = gateApi.body?.data ?? null
const realPolicies = Array.isArray(listApi.body?.data) ? listApi.body.data : null

result.steps.contratoReal = {
  permissoes: { status: gateApi.status, data: abilities },
  lista: { status: listApi.status, itens: realPolicies === null ? null : realPolicies.length },
}

/*
 * O contrato tem **dois** estados legítimos para o usuário logado: com o escopo
 * `commercial.pricing_policies` o portão responde `200` com as capacidades; sem
 * ele, **`403`** — e o `403` é o estado restrito, não uma falha do roteiro. A
 * expectativa é derivada do `status` que a própria API devolveu.
 */
const gateOpenInDev = gateApi.status === 200

record(
  'V0.contrato-real',
  loginRun.probe.ok
    && loggedIn.hasToken
    && (gateApi.status === 200 || gateApi.status === 403)
    && (gateOpenInDev
      ? abilities !== null
        && typeof abilities.view === 'boolean'
        && typeof abilities.create === 'boolean'
        && abilities.delete === false
        && listApi.status === 200
        && realPolicies !== null
      : abilities === null && listApi.status === 403),
  {
    pathnameAposLogin: loggedIn.pathname,
    hasToken: loggedIn.hasToken,
    sessaoProvada: lastProbe,
    estadoDoPortao: gateOpenInDev ? 'liberado (200)' : 'restrito (403)',
    permissoes: { status: gateApi.status, ...abilities },
    lista: { status: listApi.status, itens: realPolicies === null ? null : realPolicies.length },
    camposDoLogin: {
      emailConfere: loginFields?.email === email,
      submissoes: loginSubmissions,
    },
  },
)

// --- V1: atalho do Catálogo ----------------------------------------------
currentStep = 'V1-atalho-do-catalogo'
const beforeCatalog = responses.length

async function openCatalogShortcut() {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await send('Page.navigate', { url: `${BASE_URL}/catalogo` }, sessionId)
    await waitUntil(
      `location.pathname === '/catalogo' || location.pathname === '/login'`,
      { timeout: 60000 },
    )
    if (await ensureSession()) {
      await send('Page.navigate', { url: `${BASE_URL}/catalogo` }, sessionId)
    }

    const present = await waitUntil('!!document.querySelector("#catalog-pricing-link")', {
      timeout: 60000,
    })
    if (present) return present

    // A página do catálogo também consulta a própria permissão: um `401` ali
    // derruba a sessão e a espera acima termina em `/login`.
    if (!await ensureSession()) return false
  }
  return false
}

let shortcutPresent = await openCatalogShortcut()
const shortcutLabel = shortcutPresent
  ? await evaluate('document.querySelector("#catalog-pricing-link").textContent.trim()')
  : null

async function clickShortcut() {
  await evaluate(`(() => {
    const button = document.querySelector('#catalog-pricing-link');
    if (!button) return false;
    button.click();
    return true;
  })()`)

  const navigated = await waitUntil(
    `location.pathname === '/configuracoes-comerciais/precificacao' || location.pathname === '/login'`,
    { timeout: 45000 },
  )
  return { navigated, pathname: await evaluate('location.pathname') }
}

let shortcutClick = await clickShortcut()
let shortcutRetried = false

/*
 * Se a navegação do atalho cair em `/login`, a sessão foi descartada no meio do
 * gesto: refaz o login, reabre o catálogo e repete o clique **uma** vez, para
 * que a verificação meça o atalho e não a instabilidade da sessão.
 */
if (shortcutClick.pathname === '/login') {
  shortcutRetried = true
  if (await ensureSession()) {
    shortcutPresent = await openCatalogShortcut()
    shortcutClick = shortcutPresent ? await clickShortcut() : { navigated: false, pathname: null }
  }
}

const navigatedToPricing = shortcutClick.navigated
const pricingReady = await waitUntil(
  `(() => {
    const state = ${PAGE_STATE};
    return state.restrito || state.falhaDoPortao || (state.lista && !state.carregando);
  })()`,
  { timeout: 90000 },
)
await sleep(600)

const afterShortcut = await evaluate(PAGE_STATE)
const shortcutCalls = responses.slice(beforeCatalog)

result.steps.atalho = {
  rotulo: shortcutLabel,
  pathname: afterShortcut.pathname,
  chamadas: shortcutCalls.filter(isPricing).map((entry) => `${entry.method} ${pathOf(entry.url)}`),
}

record(
  'V1.atalho-do-catalogo',
  shortcutPresent
    && shortcutLabel === PAGE_TITLE
    && navigatedToPricing
    && pricingReady
    && afterShortcut.pathname === '/configuracoes-comerciais/precificacao'
    && afterShortcut.h1 === PAGE_TITLE
    && afterShortcut.subtitle === PAGE_SUBTITLE
    && afterShortcut.temTrilha,
  {
    atalhoPresente: shortcutPresent,
    rotulo: shortcutLabel,
    navegou: navigatedToPricing,
    tentativaRepetida: shortcutRetried,
    caminhoFinal: shortcutClick.pathname,
    telaPronta: pricingReady,
    cabecalho: { h1: afterShortcut.h1, subtitulo: afterShortcut.subtitle, trilha: afterShortcut.temTrilha },
    chamadasDePrecificacao: shortcutCalls.filter(isPricing).length,
    reautenticacoes: reauthentications,
  },
)

// --- V2: estado real (sem injeção) ---------------------------------------
currentStep = 'V2-estado-real'
await setInterception([])
const realState = await evaluate(PAGE_STATE)
const realGrid = realState.grade ? await evaluate(GRID_STATE) : null

/*
 * As chamadas feitas pelo próprio roteiro (`api()`, passo `V0`) não são
 * chamadas da tela, e o `next dev` executa o efeito duas vezes (StrictMode):
 * a contagem é `>= 1` e o número medido fica registrado.
 */
const pagePricingCalls = responses.filter(
  (entry) => isPricing(entry) && entry.step !== 'V0-contrato-real',
)
const realGateCalls = pagePricingCalls.filter(isGateCall)
const realListCalls = pagePricingCalls.filter(isListCall)

/*
 * A expectativa do estado real sai da própria API: portão `200` → lista vazia
 * ou grade com as linhas recalculadas aqui; portão `403` → estado restrito,
 * sem lista e sem grade (§8.2).
 */
const realExpectedRows = (realPolicies ?? [])
  .slice()
  .sort((left, right) => {
    const byName = new Intl.Collator('pt-BR', { sensitivity: 'base' }).compare(left.name, right.name)
    return byName !== 0 ? byName : left.id - right.id
  })
  .map(expectRow)

const realStateMatches = gateOpenInDev
  ? (realPolicies !== null && realPolicies.length > 0
    ? realState.grade
      && realState.lista
      && JSON.stringify(realGrid?.rows ?? []) === JSON.stringify(realExpectedRows)
      && JSON.stringify(realGrid?.headers ?? []) === JSON.stringify(HEADERS)
    : realState.vazio
      && realState.vazioTexto?.includes(EMPTY_TITLE)
      && realState.lista
      && realState.grade === false)
  : realState.restrito
    && realState.restritoTitulo === RESTRICTED_TITLE
    && realState.lista === false
    && realState.grade === false

record(
  'V2.estado-real-de-acordo-com-a-api',
  (gateOpenInDev
    ? realGateCalls.length >= 1 && realListCalls.length >= 1 && realState.restrito === false
    : realGateCalls.length >= 1 && realListCalls.length === 0)
    && realState.falhaDoPortao === false
    && realStateMatches
    && realState.botoesDeEscrita === 0
    && (gateOpenInDev ? realState.temAtualizar && realState.notaMargem : realState.temVoltar),
  {
    estadoDoPortao: gateOpenInDev ? 'liberado (200)' : 'restrito (403)',
    chamadasDoPortao: realGateCalls.length,
    chamadasDaLista: realListCalls.length,
    estado: {
      lista: realState.lista,
      vazio: realState.vazio,
      grade: realState.grade,
      restrito: realState.restrito,
      atualizar: realState.temAtualizar,
      notaMargem: realState.notaMargem,
    },
    vazioTexto: realState.vazioTexto,
    linhasNaTela: realGrid?.rows ?? null,
    linhasEsperadas: realExpectedRows,
    escritasNaTela: realState.botoesDeEscrita,
  },
)

// --- V3: listagem injetada (§8.3) ----------------------------------------
currentStep = 'V3-listagem-injetada'
/*
 * As duas respostas são injetadas: o portão libera `view` e a lista devolve o
 * payload fixture. Só o `GET` de precificação é atendido pelo CDP — todo o
 * resto (auth, módulos, etc.) continua indo ao backend real.
 */
await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 200,
    body: { data: { view: true, create: false, update: false, delete: false } },
  },
  { match: '/commercial/pricing-policies', status: 200, body: { data: INJECTED_POLICIES } },
])

const v3State = await openPricing()
const v3Grid = await evaluate(GRID_STATE)
const v3Injections = injections.filter((entry) => entry.step === 'V3-listagem-injetada')
const v3GateInjected = v3Injections.filter((entry) => entry.url.includes('/permissions')).length
const v3ListInjected = v3Injections.length - v3GateInjected

record(
  'V3.listagem-injetada',
  /*
   * `next dev` executa o efeito duas vezes (StrictMode), então a mesma
   * requisição pode ser atendida mais de uma vez: o que importa é que as duas
   * respostas tenham sido injetadas ao menos uma vez.
   */
  v3GateInjected >= 1
    && v3ListInjected >= 1
    && v3State.lista
    && v3State.grade
    && v3State.vazio === false
    && JSON.stringify(v3Grid?.headers ?? []) === JSON.stringify(HEADERS)
    && JSON.stringify(v3Grid?.rows ?? []) === JSON.stringify(EXPECTED_ORDER)
    && v3Grid?.searchPlaceholder === SEARCH_PLACEHOLDER,
  {
    injecoes: { portao: v3GateInjected, lista: v3ListInjected },
    cabecalhosNaTela: v3Grid?.headers ?? null,
    linhasNaTela: v3Grid?.rows ?? null,
    linhasEsperadas: EXPECTED_ORDER,
    placeholder: v3Grid?.searchPlaceholder ?? null,
    selos: v3Grid?.badges ?? null,
  },
)

record(
  'V3.selos-da-situacao',
  /*
   * Situação é **derivada** (§8.3.2): selo só para `Completa`/`Incompleta`;
   * política sem versão mostra `—` sem selo. A ordem acompanha a da grade
   * (ábaco, Acabamento, Sem versão, Zebra).
   */
  JSON.stringify((v3Grid?.badges ?? []).map((badge) => badge.text)) ===
    JSON.stringify(['Completa', 'Incompleta', 'Completa'])
    && JSON.stringify((v3Grid?.badges ?? []).map((badge) => badge.className)) ===
      JSON.stringify([
        'badge badge-active',
        'badge badge-suspended',
        'badge badge-active',
      ])
    && v3Grid?.rows?.[2]?.[3] === '—',
  { selos: v3Grid?.badges ?? null, linhaSemVersao: v3Grid?.rows?.[2] ?? null },
)

// --- V4: busca local (sem requisição por tecla) --------------------------
currentStep = 'V4-busca-local'
const beforeSearch = responses.length
const ROWS_STATE = `(() => {
  const table = document.querySelector('#pricing-list-search table');
  if (!table) return null;
  const rows = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent ?? '').trim()));
  return { rows, mensagem: ${JSON.stringify(EMPTY_SEARCH_MESSAGE)} };
})()`

const typeSearch = async (value) => {
  await evaluate(`(() => {
    const input = document.querySelector('#pricing-list-search input');
    if (!input) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`)
}

await typeSearch('acab')
const filtered = await waitUntil(
  `(() => {
    const state = ${ROWS_STATE};
    return state !== null && state.rows.length === 1;
  })()`,
  { timeout: 15000 },
)
const onlyAcabamento = await evaluate(ROWS_STATE)

await typeSearch('zzz')
const noMatchShown = await waitUntil(
  `(() => {
    const table = document.querySelector('#pricing-list-search table');
    if (!table) return false;
    return (table.textContent ?? '').includes(${JSON.stringify(EMPTY_SEARCH_MESSAGE)});
  })()`,
  { timeout: 15000 },
)
const noMatchState = await evaluate(ROWS_STATE)

await typeSearch('')
const restored = await waitUntil(
  `(() => {
    const state = ${ROWS_STATE};
    return state !== null && state.rows.length === ${INJECTED_POLICIES.length};
  })()`,
  { timeout: 15000 },
)
const restoredRows = await evaluate(ROWS_STATE)

const searchCalls = responses.slice(beforeSearch).filter(isPricing)

record(
  'V4.busca-local-sem-requisicao',
  filtered
    && onlyAcabamento !== null
    && onlyAcabamento.rows.length === 1
    && onlyAcabamento.rows[0][0] === 'Acabamento'
    && noMatchShown
    && noMatchState !== null
    && noMatchState.rows.length === 1
    && noMatchState.rows[0].length === 1
    && restored
    && JSON.stringify(restoredRows?.rows ?? []) === JSON.stringify(EXPECTED_ORDER)
    && searchCalls.length === 0,
  {
    filtroAcab: onlyAcabamento?.rows ?? null,
    semCorrespondencia: noMatchState?.rows ?? null,
    restaurado: restoredRows?.rows ?? null,
    requisicoesDuranteBusca: searchCalls.length,
  },
)

// --- V5: `403` no portão = estado restrito (não é erro) -------------------
currentStep = 'V5-restrito-403'
await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 403,
    body: { message: 'Acesso restrito (403 injetado no portão).' },
  },
])

const beforeV5 = responses.length
const v5State = await openPricing()
const v5Calls = responses.slice(beforeV5).filter(isPricing)

record(
  'V5.restrito-por-403',
  v5State.restrito
    && v5State.restritoTitulo === RESTRICTED_TITLE
    && (v5State.restritoTexto ?? '').includes(RESTRICTED_TEXT)
    && (v5State.restritoTexto ?? '').includes('commercial.pricing_policies')
    && (v5State.restritoTexto ?? '').includes('gestor comercial')
    && v5State.temVoltar
    && v5State.falhaDoPortao === false
    && v5State.lista === false
    && v5Calls.filter(isListCall).length === 0,
  {
    titulo: v5State.restritoTitulo,
    texto: v5State.restritoTexto,
    botaoVoltar: v5State.temVoltar,
    chamadasDaLista: v5Calls.filter(isListCall).length,
    injecoesDoPasso: injections.filter((entry) => entry.step === 'V5-restrito-403'),
  },
)

// --- V6: falha do portão é falha fechada, com recuperação ----------------
currentStep = 'V6-falha-fechada'
await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 500,
    body: { message: 'Falha injetada ao consultar permissões.' },
  },
])

const beforeV6 = responses.length
const v6State = await openPricing()
const v6Calls = responses.slice(beforeV6).filter(isPricing)

record(
  'V6.falha-fechada',
  v6State.falhaDoPortao
    && (v6State.falhaDoPortaoTexto ?? '').includes('Falha injetada ao consultar permissões.')
    && v6State.temTentarNovamente
    && v6State.lista === false
    && v6State.restrito === false
    && v6Calls.filter(isListCall).length === 0,
  {
    texto: v6State.falhaDoPortaoTexto,
    botaoTentarNovamente: v6State.temTentarNovamente,
    chamadasDaLista: v6Calls.filter(isListCall).length,
  },
)

// Recuperação: sem injeção, "Tentar novamente" refaz o portão e a lista.
await setInterception([])
currentStep = 'V6-recuperacao'
const retryClicked = await evaluate(`(() => {
  const button = document.querySelector('#pricing-gate-retry');
  if (!button) return false;
  button.click();
  return true;
})()`)
/*
 * A recuperação é medida contra o backend **real**: com o escopo concedido a
 * lista aparece; sem ele o portão devolve `403` e a tela vai para o estado
 * restrito — os dois saem da falha fechada, e é isso que o item prova.
 */
const recovered = await waitUntil(
  `(() => {
    const state = ${PAGE_STATE};
    return (state.lista && !state.carregando) || state.restrito;
  })()`,
  { timeout: 60000 },
)
await sleep(400)
const recoveredState = await evaluate(PAGE_STATE)
const recoveredAsExpected = gateOpenInDev
  ? recoveredState.lista && recoveredState.carregando === false && recoveredState.restrito === false
  : recoveredState.restrito && recoveredState.lista === false

record(
  'V6.recuperacao-apos-falha',
  retryClicked
    && recovered
    && recoveredState.falhaDoPortao === false
    && recoveredAsExpected,
  {
    clicou: retryClicked,
    recuperou: recovered,
    estado: {
      lista: recoveredState.lista,
      restrito: recoveredState.restrito,
      esperado: gateOpenInDev ? 'lista' : 'restrito (403 real)',
    },
  },
)

// --- V7: `403` na lista descarta o que estava em tela --------------------
currentStep = 'V7-403-na-lista'
await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 200,
    body: { data: { view: true, create: false, update: false, delete: false } },
  },
  {
    match: '/commercial/pricing-policies',
    status: 403,
    body: { message: 'Permissão revogada durante a sessão.' },
  },
])

const beforeV7 = responses.length
const v7State = await openPricing()
const v7Calls = responses.slice(beforeV7).filter(isPricing)

record(
  'V7.403-na-lista-volta-ao-restrito',
  v7State.restrito
    && v7State.restritoTitulo === RESTRICTED_TITLE
    && v7State.grade === false
    && v7State.lista === false
    && v7Calls.filter(isListCall).length >= 1,
  {
    restrito: v7State.restrito,
    grade: v7State.grade,
    lista: v7State.lista,
    chamadasDaLista: v7Calls.filter(isListCall).length,
  },
)

// --- V8: erro da lista (não `403`) com ação de tentar novamente ----------
currentStep = 'V8-erro-da-lista'
await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 200,
    body: { data: { view: true, create: false, update: false, delete: false } },
  },
  {
    match: '/commercial/pricing-policies',
    status: 500,
    body: { code: 'pricing.policy_unavailable', message: 'Falha injetada ao listar políticas.' },
  },
])

const v8State = await openPricing()
const v8RetryPresent = await evaluate('!!document.querySelector("#pricing-list-retry")')

record(
  'V8.erro-da-lista',
  v8State.erroDaLista
    && (v8State.erroDaListaTexto ?? '').includes('Falha injetada ao listar políticas.')
    && (v8State.erroDaListaTexto ?? '').includes('pricing.policy_unavailable')
    && v8State.grade === false
    && v8State.restrito === false
    && v8RetryPresent,
  { texto: v8State.erroDaListaTexto, botaoTentarNovamente: v8RetryPresent },
)

// Recuperação: lista real na nova tentativa.
await setInterception([])
currentStep = 'V8-recuperacao'
const listRetryClicked = await evaluate(`(() => {
  const button = document.querySelector('#pricing-list-retry');
  if (!button) return false;
  button.click();
  return true;
})()`)
const listRecovered = await waitUntil(
  `(() => {
    const state = ${PAGE_STATE};
    return (state.lista && !state.carregando && state.erroDaLista === false) || state.restrito;
  })()`,
  { timeout: 60000 },
)
await sleep(400)
const listRecoveredState = await evaluate(PAGE_STATE)
/*
 * Mesma regra do V6: a nova tentativa vai ao backend real — lista com o escopo
 * concedido, estado restrito com `403` — e o erro injetado tem de desaparecer.
 */
const listRecoveredAsExpected = gateOpenInDev
  ? listRecoveredState.lista && listRecoveredState.erroDaLista === false
  : listRecoveredState.restrito && listRecoveredState.erroDaLista === false

record(
  'V8.recuperacao-da-lista',
  listRetryClicked && listRecovered && listRecoveredAsExpected,
  {
    clicou: listRetryClicked,
    recuperou: listRecovered,
    estado: {
      lista: listRecoveredState.lista,
      restrito: listRecoveredState.restrito,
      erroDaLista: listRecoveredState.erroDaLista,
      esperado: gateOpenInDev ? 'lista' : 'restrito (403 real)',
    },
  },
)

// --- V9: higiene da execucao ---------------------------------------------
currentStep = 'V9-higiene'
const unsafeRequests = responses.filter(isUnsafe)
const unexpectedWrites = unsafeRequests.filter(
  (entry) => !(entry.method === 'POST' && /\/auth\/login$/.test(pathOf(entry.url))),
)
const pricingWrites = unexpectedWrites.filter(isPricing)
const injectedUrls = new Set(injections.map((entry) => entry.url))
/*
 * Erros reais admissíveis: os `GET` de precificação do próprio roteiro (passo
 * `V0`) e o `403` do portão quando o usuário provisioningado **não** tem o
 * escopo `commercial.pricing_policies` — estado restrito previsto em §8.2.
 */
const realApiErrors = responses.filter(
  (entry) => entry.status !== null
    && entry.status >= 400
    && !injectedUrls.has(entry.url)
    && entry.step !== 'login'
    && entry.step !== 'V0-contrato-real'
    && !(isPricing(entry) && entry.status === 403),
)
const unexpectedConsoleErrors = consoleErrors.filter(
  (entry) => !/status of (403|500)|pricing-policies/.test(entry.text),
)

record(
  'V9.somente-leitura',
  unexpectedWrites.length === 0 && pricingWrites.length === 0,
  {
    escritasForaDoLogin: unexpectedWrites.map((entry) => `${entry.step} ${entry.method} ${entry.url}`),
    escritasNaPrecificacao: pricingWrites.length,
    requisicoesObservadas: responses.length,
  },
)

record(
  'V9.higiene',
  unexpectedConsoleErrors.length === 0 && realApiErrors.length === 0 && injections.length >= 8,
  {
    errosDeConsoleInesperados: unexpectedConsoleErrors,
    respostasReaisComErro: realApiErrors.map((entry) => `${entry.status} ${entry.url}`),
    injecoes: injections.length,
  },
)

/*
 * Queda de sessão = `401` numa rota autenticada qualquer: o interceptor de
 * `services/api.ts` limpa o `localStorage` e manda para `/login`. Se acontecer,
 * alguma medição acima pode ter sido feita no lugar errado — por isso entra na
 * higiene em vez de ficar escondida no log.
 */
const sessionDrops = responses.filter(
  (entry) => entry.status === 401
    && entry.url.includes('/api/')
    && !entry.url.includes('/auth/login')
    && !entry.url.includes('/auth/me'),
)

record(
  'V9.sessao-estavel',
  sessionDrops.length === 0 && reauthentications === 0,
  {
    quedas401: sessionDrops.map((entry) => `${entry.step} ${entry.method} ${pathOf(entry.url)}`),
    reautenticacoes: reauthentications,
    submissoesDeLogin: loginSubmissions,
    sondaFinal: lastProbe,
  },
)

// --- Capturas ------------------------------------------------------------
currentStep = 'capturas'
const shots = []

/*
 * O estado real pode ser a lista (escopo concedido) ou o restrito (`403`): a
 * primeira captura segue o que a API devolveu em V0, nunca o que se esperava.
 */
const realShot = gateOpenInDev
  ? { name: '01-listagem-real.png', selector: '#pricing-list' }
  : { name: '01-estado-real-restrito.png', selector: '#pricing-restricted' }

await capture(realShot.name, realShot.selector)
shots.push(realShot.name)

await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 200,
    body: { data: { view: true, create: false, update: false, delete: false } },
  },
  { match: '/commercial/pricing-policies', status: 200, body: { data: INJECTED_POLICIES } },
])
await openPricing()
await capture('02-listagem-injetada.png', '#pricing-list')
shots.push('02-listagem-injetada.png')

await typeSearch('acab')
await waitUntil(
  `(() => {
    const state = ${ROWS_STATE};
    return state !== null && state.rows.length === 1;
  })()`,
  { timeout: 15000 },
)
await capture('03-busca-local.png', '#pricing-list-search')
shots.push('03-busca-local.png')

await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 403,
    body: { message: 'Acesso restrito (403 injetado no portão).' },
  },
])
await openPricing()
await capture('04-estado-restrito.png', '#pricing-restricted')
shots.push('04-estado-restrito.png')

await setInterception([
  {
    match: '/commercial/pricing-policies/permissions',
    status: 500,
    body: { message: 'Falha injetada ao consultar permissões.' },
  },
])
await openPricing()
await capture('05-falha-fechada.png', '#pricing-gate-error')
shots.push('05-falha-fechada.png')

await setInterception([])

// --- Resumo --------------------------------------------------------------
result.steps.capturas = shots
result.steps.injecoes = injections
result.steps.higiene = {
  requisicoes: responses.length,
  metodosNaoSeguros: responses
    .filter(isUnsafe)
    .map((entry) => `${entry.step} ${entry.method} ${pathOf(entry.url)}`),
  errosDeConsole: consoleErrors.length,
  chamadasDePrecificacao: responses.filter(isPricing).length,
  reautenticacoes: reauthentications,
}


const failed = checks.filter((check) => !check.ok).map((check) => check.id)
const passed = checks.length - failed.length
const veredito = failed.length === 0 ? 'APROVADO' : 'REPROVADO'

result.aborted = null
result.summary = {
  checks: checks.length,
  passed,
  failed,
  veredito,
  requests: responses.length,
  aborted: false,
}

writeFileSync(join(OUT_DIR, 'b2dev01-qa.json'), JSON.stringify(result, null, 2))

const lines = [
  'SPEC GRAF-COM-B2-DEV-01 (E12/E13) — driver CDP',
  `url: ${BASE_URL} (viewport ${result.viewport})`,
  `usuario: ${email}`,
  `execucao: ${result.generatedAt}`,
  '',
  ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id}`),
  '',
  `requisicoes observadas: ${responses.length}`,
  `injecoes: ${injections.length}`,
  `capturas: ${screenshots.length}`,
  `erros de console: ${consoleErrors.length}`,
  `veredito: ${veredito} — ${passed}/${checks.length} verificacoes aprovadas`,
]
writeFileSync(join(OUT_DIR, 'b2dev01-qa-run.log'), `${lines.join('\n')}\n`)
console.log(lines.join('\n'))

finished = true
await send('Browser.close').catch(() => {})
chrome.kill('SIGKILL')
process.exit(failed.length === 0 ? 0 : 1)

