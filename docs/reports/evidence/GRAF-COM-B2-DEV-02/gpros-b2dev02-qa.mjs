/**
 * SPEC GRAF-COM-B2-DEV-02 (E14) — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa o detalhe `/configuracoes-comerciais/precificacao/{id}` — **política
 * com histórico de versões**, somente leitura — em navegador real, com login
 * real.
 *
 * O que é provado, e como a expectativa é obtida:
 *  - **estado real** — o DEV tem `0` políticas (`GET /commercial/pricing-policies`
 *    devolve `{"data":[]}`), então a leitura real de um id inexistente é
 *    conferida **sem injeção**: `404` do backend → tela cheia "Política não
 *    encontrada." com retorno e atualizar, e **nenhum** histórico inventado;
 *  - **envelope `{policy, versions[], version}`** — os estados que o DEV não
 *    oferece (política com duas versões, override de markup, `404` de versão,
 *    `422` de parâmetro) são injetados **só na resposta** (`Fetch.fulfillRequest`),
 *    sempre registrados em `injections`, e a injeção é desligada antes do passo
 *    seguinte;
 *  - **conteúdo da versão** — markup padrão, contagem de itens com markup
 *    próprio, as três colunas do grid (item/código/markup, com item removido do
 *    catálogo e markup `0` valendo nota própria), a nota de cobertura **derivada**
 *    do envelope e o `policy_hash` abreviado: cada valor é reimplementado aqui a
 *    partir do payload, nunca lido de `lib/pricingPolicyDetail.ts`;
 *  - **histórico como navegação** — a lista lateral marca `última`/`exibida`, o
 *    clique troca `?version=`, a chamada sai **uma** vez por troca e a versão
 *    anterior muda o conteúdo (markup padrão ausente → nota de cobertura
 *    "somente as linhas abaixo");
 *  - **falha de versão não derruba a política** — `404` e `422` ancorados em
 *    `version` mantêm o histórico em tela, com aviso + "Abrir a última versão",
 *    e **nenhum** conteúdo de versão anterior fica em tela rotulado como se
 *    fosse a pedida;
 *  - **somente leitura** — nenhum `PUT`/`POST`/`DELETE` de negócio, nenhum botão
 *    de criar versão/política, e a nota de imutabilidade diz o que a tela faz.
 *
 * Uso: node .../gpros-b2dev02-qa.mjs
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9392
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b2dev02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/**
 * Cópias aprovadas — nenhuma delas importa o módulo do produto: as constantes de
 * `lib/pricingPolicyDetail.ts` e `lib/pricingPolicy.ts` são repetidas aqui de
 * propósito, senão a verificação seria tautológica.
 */
const BREADCRUMB = 'Comercial / Precificação / Política'
const FALLBACK_TITLE = 'Política de precificação'
const IDENTIFICATION_TITLE = 'Identificação'
const VERSIONS_TITLE = 'Versões'
const VERSIONS_NOTE = 'Histórico append-only: uma versão publicada não é editada nem excluída.'
const LATEST_MARKER = 'última'
const CURRENT_MARKER = 'exibida'
const DEFAULT_MARKUP_LABEL = 'Markup padrão'
const ITEMS_WITH_MARKUP_LABEL = 'Itens com markup próprio'
const HASH_LABEL = 'policy_hash'
const HASH_NOTE = 'Identifica o conteúdo exato desta versão; muda só quando nasce outra versão.'
const COPY_HASH_LABEL = 'Copiar policy_hash'
const ZERO_MARKUP_NOTE = '0 significa vender pelo custo.'
const ITEM_MARKUPS_COLUMNS = ['Item', 'Código', 'Markup']
const REMOVED_ITEM = 'Item removido do catálogo'
const OVERRIDE_NOTE = 'Estas linhas substituem o markup padrão; os demais itens usam o padrão.'
const ONLY_OVERRIDE_NOTE =
  'Sem markup padrão: somente as linhas abaixo são precificadas por esta versão.'
const IMMUTABILITY_NOTE = 'Alterações posteriores exigem uma nova versão.'
const CREATE_VERSION_UNAVAILABLE =
  'A criação de nova versão entra em uma etapa seguinte desta entrega; esta tela apenas consulta.'
const LOAD_ERROR_COPY = 'Não foi possível carregar a política.'
const NOT_FOUND_TITLE = 'Política não encontrada.'
const NOT_FOUND_TEXT =
  'A política não existe ou não pertence a esta empresa. Nenhum dado de outra empresa é exibido.'
const VERSION_NOT_FOUND_TITLE = 'Esta versão não existe nesta política.'
const VERSION_NOT_FOUND_TEXT =
  'O histórico não é aproximado: escolha uma das versões da lista ou abra a última.'
const INVALID_VERSION_TITLE = 'Número de versão inválido.'
const OPEN_LATEST_LABEL = 'Abrir a última versão'
const BACK_LABEL = 'Voltar para a precificação'
const PUBLISHED_TITLE = 'Publicação da versão'
const EMPTY_VALUE = '—'

/** `{n} versões` com singular correto — reimplementado fora da tela (sem tautologia). */
function expectedVersionsCount(count) {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
  return safe === 1 ? '1 versão' : `${safe} versões`
}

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

/** Reimplementação de `dd/mm/aaaa` a partir do ISO do envelope. */
function expectedDate(iso) {
  if (typeof iso !== 'string' || iso.trim() === '') return EMPTY_VALUE
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return EMPTY_VALUE
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** `v{n}` do envelope. */
const expectedVersion = (version) => (version ? `v${version}` : EMPTY_VALUE)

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
  writeFileSync(join(OUT_DIR, 'b2dev02-qa.json'), JSON.stringify(payload, null, 2))
  const lines = [
    'SPEC GRAF-COM-B2-DEV-02 (E14) — driver CDP (execucao abortada)',
    `etapa: ${currentStep}`,
    `motivo: ${payload.aborted.reason}`,
    '',
    ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id}`),
    '',
    `veredito: REPROVADO — abortado em "${currentStep}" com `
      + `${checks.length - failed.length}/${checks.length} verificacoes aprovadas`,
  ]
  writeFileSync(join(OUT_DIR, 'b2dev02-qa-run.log'), `${lines.join('\n')}\n`)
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


// --- Injeção de resposta (`Fetch.fulfillRequest`) -------------------------
/*
 * O DEV não tem política cadastrada (medido: `GET /commercial/pricing-policies`
 * → `{"data":[]}`), e os estados que o dado real não oferece (política com duas
 * versões, `404`/`422` de versão) entram **só na resposta**. Cada requisição
 * atendida é registrada em `injections`, e a injeção é desligada antes do passo
 * seguinte.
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


// --- Payload injetado (§5.7 + `PricingPolicyPresenter`) -------------------
/*
 * Duas versões de propósito, com valores que cobrem os casos do §8.4:
 *  - **v2** (última): markup padrão `22.5000` e dois overrides — um de item que
 *    saiu do catálogo (`catalog_item: null`) e outro com markup `0.0000`, que é
 *    valor legítimo e ganha nota própria;
 *  - **v1**: **sem** markup padrão e com um override — a nota de cobertura muda
 *    para "somente as linhas abaixo são precificadas".
 * `policy_hash` tem 64 caracteres: a tela abrevia em 12 + reticências.
 */
const POLICY_HASH_V2 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'
const POLICY_HASH_V1 = 'ffeeddccbbaa99887766554433221100ffeeddccbbaa998877665544332211'

const POLICY_SUMMARY = {
  id: 77,
  name: 'Política Padrão 2026',
  created_at: '2026-02-10T09:30:00',
  updated_at: '2026-11-18T16:45:00',
}

const VERSION_V2_SUMMARY = {
  id: 902,
  version: 2,
  default_markup_percent: '22.5000',
  policy_hash: POLICY_HASH_V2,
  created_at: '2026-11-18T16:45:00',
}

const VERSION_V1_SUMMARY = {
  id: 901,
  version: 1,
  default_markup_percent: null,
  policy_hash: POLICY_HASH_V1,
  created_at: '2026-02-10T09:30:00',
}

const CATALOG_ITEM = {
  id: 42,
  code: 'PAP-250',
  name: 'Papel couché 250g',
  unit: 'sheet',
  unit_label: 'Folha',
  status: 'active',
}

const VERSION_V2_DETAIL = {
  ...VERSION_V2_SUMMARY,
  item_markups: [
    { catalog_item_id: 501, catalog_item: null, markup_percent: '5.0000' },
    { catalog_item_id: 42, catalog_item: CATALOG_ITEM, markup_percent: '0.0000' },
  ],
}

const VERSION_V1_DETAIL = {
  ...VERSION_V1_SUMMARY,
  item_markups: [
    { catalog_item_id: 42, catalog_item: CATALOG_ITEM, markup_percent: '35.0000' },
  ],
}

/* A API entrega o histórico em ordem **crescente**; a tela ordena decrescente. */
const DETAIL_BODY = (which) => ({
  data: {
    policy: POLICY_SUMMARY,
    versions: [VERSION_V1_SUMMARY, VERSION_V2_SUMMARY],
    version: which === 'v1' ? VERSION_V1_DETAIL : VERSION_V2_DETAIL,
  },
})

const DETAIL_PATH = '/api/v1/commercial/pricing-policies/77'

/** Envelope de erro com a âncora `errors.version` — é ela que classifica a falha. */
const versionErrorBody = (code, message) => ({
  code,
  message,
  errors: { version: [message] },
})

// --- Leitura do DOM ------------------------------------------------------
const pathOf = (url) => {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}
/**
 * Método que muda estado de negócio. O `POST /auth/login` é **sessão**, não
 * escrita da tela: ele acontece uma vez, antes das leituras, e é medido em
 * `V0`/`sessao` — não entra aqui.
 */
const isUnsafe = (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method)
  && !/\/auth\/login$/.test(pathOf(entry.url))
const isPricing = (entry) => pathOf(entry.url).startsWith('/api/v1/commercial/pricing-policies')
const isDetailCall = (entry) => pathOf(entry.url) === DETAIL_PATH
const isCostCall = (entry) => pathOf(entry.url).includes('/cost')

const DETAIL_URL = (id, query = '') =>
  `${BASE_URL}/configuracoes-comerciais/precificacao/${id}${query}`


const DETAIL_STATE = `(() => {
  const text = document.body.textContent ?? '';
  const markupTable = document.querySelector('#pricing-detail-item-markups table');
  const versionsList = document.querySelector('#pricing-detail-versions .pricing-version-list');
  const notFound = document.querySelector('#pricing-detail-not-found');
  const errorCard = document.querySelector('#pricing-detail-error');
  const versionError = document.querySelector('#pricing-detail-version-error');
  const hash = document.querySelector('#pricing-detail-hash');
  const facts = (id) => {
    const el = document.querySelector(id);
    return el ? (el.textContent ?? '').trim() : null;
  };
  return {
    pathname: location.pathname,
    search: location.search,
    h1: (document.querySelector('.page-header h1')?.textContent ?? '').trim(),
    temTrilha: text.includes(${JSON.stringify(BREADCRUMB)}),
    identificacao: text.includes(${JSON.stringify(IDENTIFICATION_TITLE)}),
    identificacaoFatos: {
      nome: facts('#pricing-detail-identification-name'),
      versoes: facts('#pricing-detail-identification-versions'),
      ultima: facts('#pricing-detail-identification-latest'),
      id: facts('#pricing-detail-identification-id'),
    },
    /* tela cheia */
    naoEncontrada: notFound !== null,
    naoEncontradaTitulo: notFound ? (notFound.querySelector('h3')?.textContent ?? '').trim() : null,
    naoEncontradaTexto: notFound ? (notFound.textContent ?? '').replace(/\\s+/g, ' ').trim() : null,
    falhaDaPolitica: errorCard !== null,
    temVoltar: document.querySelector('#pricing-detail-back') !== null,
    temAtualizar: document.querySelector('#pricing-detail-reload') !== null,
    /* histórico */
    historico: versionsList !== null,
    notaDoHistorico: text.includes(${JSON.stringify(VERSIONS_NOTE)}),
    versoes: versionsList
      ? Array.from(versionsList.querySelectorAll('button')).map((button) => ({
          id: button.id,
          rotulo: (button.querySelector('.pricing-version-item-number')?.textContent ?? '').trim(),
          markup: (button.querySelector('.pricing-version-item-meta')?.textContent ?? '').trim(),
          marcador: (button.querySelector('.pricing-version-item-marker')?.textContent ?? '').trim(),
          atual: button.getAttribute('aria-current'),
        }))
      : [],
    falhaDeVersao: versionError !== null,
    falhaDeVersaoTitulo: versionError ? (versionError.querySelector('strong')?.textContent ?? '').trim() : null,
    falhaDeVersaoTexto: versionError ? (versionError.textContent ?? '').replace(/\\s+/g, ' ').trim() : null,
    temAbrirUltima: document.querySelector('#pricing-detail-open-latest') !== null,
    temTentarDeNovoNaVersao: document.querySelector('#pricing-detail-version-retry') !== null,
    /* conteúdo da versão */
    conteudo: document.querySelector('#pricing-detail-content') !== null,
    tituloDaVersao: facts('#pricing-detail-version-title'),
    markupPadrao: facts('#pricing-detail-default-markup'),
    itensComMarkup: facts('#pricing-detail-items-with-markup'),
    cobertura: facts('#pricing-detail-coverage'),
    publicadoEm: facts('#pricing-detail-published-at'),
    hashAbreviado: hash ? (hash.textContent ?? '').trim() : null,
    hashCompleto: hash ? hash.getAttribute('title') : null,
    temCopiarHash: document.querySelector('#pricing-detail-copy-hash') !== null,
    imutabilidade: text.includes(${JSON.stringify(IMMUTABILITY_NOTE)}),
    semNovaVersao: text.includes(${JSON.stringify(CREATE_VERSION_UNAVAILABLE)}),
    notasDeMarkup: markupTable
      ? Array.from(markupTable.querySelectorAll('tbody tr td:last-child span[title]'))
          .map((el) => el.getAttribute('title'))
      : [],
    gradeCabecalhos: markupTable
      ? Array.from(markupTable.querySelectorAll('thead th')).map((th) =>
          (th.textContent ?? '').replace(/[▲▼↕]/g, '').trim())
      : [],
    gradeLinhas: markupTable
      ? Array.from(markupTable.querySelectorAll('tbody tr')).map((tr) =>
          Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent ?? '').trim()))
      : [],
    /* ação de escrita, se alguma existisse (limite de palavra evita "novamente" = "nova") */
    botoesDeEscrita: Array.from(document.querySelectorAll('#pricing-detail button')).filter((button) =>
      /\b(nova|novo|criar|salvar|editar|excluir|remover|ativar|publicar)\b/i.test(button.textContent ?? '')).length,
    botoes: Array.from(document.querySelectorAll('#pricing-detail button')).map((button) =>
      (button.textContent ?? '').replace(/\\s+/g, ' ').trim()),
  };
})()`

async function openDetail(url, readyExpression) {
  await send('Page.navigate', { url }, sessionId)

  /*
   * Antes de esperar o estado da tela é preciso saber **onde** a navegação caiu:
   * se a sessão foi descartada, a espera terminaria em `/login` e o roteiro
   * acusaria “não saiu do carregamento” sem a causa.
   */
  const arrived = await waitUntil(
    `location.pathname.startsWith('/configuracoes-comerciais/precificacao/') || location.pathname === '/login'`,
    { timeout: 60000 },
  )
  if (arrived && await ensureSession()) {
    await send('Page.navigate', { url }, sessionId)
  }

  const ready = await waitUntil(readyExpression, { timeout: 90000 })
  if (!ready) throw new Error(`o detalhe não saiu do carregamento: ${url}`)
  await sleep(500)
  return evaluate(DETAIL_STATE)
}

/** Qualquer estado estável do detalhe (tela cheia, aviso de versão ou conteúdo). */
const READY_ANY = `(() => {
  const state = ${DETAIL_STATE};
  return state.naoEncontrada || state.falhaDaPolitica
    || state.falhaDeVersao || state.conteudo;
})()`



// --- V0: estado real, sem injeção ----------------------------------------
currentStep = 'v0-estado-real'

/*
 * O DEV está **sem política cadastrada** — isso é medido, não presumido, e é o
 * que justifica a injeção dos demais estados. Se um dia houver política real, a
 * primeira verificação falha e o roteiro precisa ser revisto em vez de mascarar
 * a mudança do ambiente.
 */
const realList = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/pricing-policies', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, total: Array.isArray(body?.data) ? body.data.length : null };
})()`)
result.steps.listaReal = realList
record('V0-01', realList.status === 200, `GET /pricing-policies → ${realList.status}`)

const real = await openDetail(DETAIL_URL(999999), READY_ANY)
result.steps.realNaoEncontrada = real

/*
 * Texto do `404` da política: medido do servidor, nunca copiado do código da
 * tela. É o que §8.6/`CA-UX-13` manda prevalecer sobre a cópia local.
 */
const realNotFound = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/pricing-policies/999999', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
  const body = await response.json().catch(() => null);
  return {
    status: response.status,
    code: typeof body?.code === 'string' ? body.code : null,
    message: typeof body?.message === 'string' ? body.message : null,
  };
})()`)
result.steps.mensagemDoServidor404 = realNotFound

record(
  'V0-02',
  real.naoEncontrada && real.naoEncontradaTitulo === NOT_FOUND_TITLE,
  `tela cheia "${real.naoEncontradaTitulo}"`,
)
record(
  'V0-03',
  real.naoEncontradaTexto !== null
    && realNotFound.status === 404
    && realNotFound.message !== null
    && real.naoEncontradaTexto.includes(realNotFound.message)
    && realNotFound.code !== null
    && real.naoEncontradaTexto.includes(realNotFound.code)
    && real.naoEncontradaTexto.includes(BACK_LABEL)
    && !real.naoEncontradaTexto.includes(NOT_FOUND_TEXT)
    && !real.naoEncontradaTexto.includes('Request failed with status code'),
  `texto de ausência + retorno: "${real.naoEncontradaTexto}"`,
)
record(
  'V0-04',
  real.historico === false && real.conteudo === false && real.gradeCabecalhos.length === 0,
  'sem histórico, conteúdo ou grade inventados',
)
record(
  'V0-05',
  real.temVoltar && real.botoesDeEscrita === 0,
  `retorno presente, botões de escrita = ${real.botoesDeEscrita}`,
)
record('V0-06', real.temTrilha, `trilha "${BREADCRUMB}"`)
record(
  'V0-07',
  real.h1 === FALLBACK_TITLE,
  `título sem política carregada = "${real.h1}"`,
)

await capture('01-politica-inexistente.png')

/*
 * Id não numérico não é política inexistente **no servidor**: a rota nem é
 * chamada. Nenhum `GET` novo pode sair, e a tela precisa cair no mesmo estado.
 */
const detailCallsBefore = responses.filter(isDetailCall).length
const invalidId = await openDetail(DETAIL_URL('abc'), READY_ANY)
const detailCallsAfterInvalidId = responses.filter(isDetailCall).length

record(
  'V0-08',
  detailCallsAfterInvalidId === detailCallsBefore && invalidId.naoEncontrada,
  `id inválido: ${detailCallsAfterInvalidId - detailCallsBefore} chamada(s), tela cheia=${invalidId.naoEncontrada}`,
)


// --- V1: política com duas versões (resposta injetada) -------------------
currentStep = 'v1-politica-com-historico'

await setInterception([
  { match: `${DETAIL_PATH}?version=1`, status: 200, body: DETAIL_BODY('v1') },
  { match: DETAIL_PATH, status: 200, body: DETAIL_BODY('v2') },
])

const callsBeforeV1 = responses.filter(isDetailCall).length
const detailV2 = await openDetail(DETAIL_URL(77), READY_ANY)
await setInterception([])

const callsV1 = responses.filter(isDetailCall).slice(callsBeforeV1)
result.steps.detalheV2 = detailV2

/* Histórico: a API manda crescente; a tela mostra decrescente (§8.4). */
const expectedVersions = [VERSION_V2_SUMMARY, VERSION_V1_SUMMARY].map((version) => ({
  id: `pricing-version-${version.version}`,
  rotulo: `${expectedVersion(version.version)} · ${expectedDate(version.created_at)}`,
  markup: expectedMarkup(version.default_markup_percent),
}))
const shownVersions = detailV2.versoes.map(({ id, rotulo, markup }) => ({ id, rotulo, markup }))

record(
  'V1-01',
  detailV2.pathname.endsWith('/77')
    && detailV2.h1 === POLICY_SUMMARY.name
    && detailV2.temTrilha
    && detailV2.identificacao
    && detailV2.identificacaoFatos.nome === POLICY_SUMMARY.name
    && detailV2.identificacaoFatos.versoes === expectedVersionsCount(detailV2.versoes.length)
    && detailV2.identificacaoFatos.ultima === expectedVersions[0].rotulo
    && detailV2.identificacaoFatos.id === `#${POLICY_SUMMARY.id}`,
  `h1 "${detailV2.h1}" · trilha=${detailV2.temTrilha} · identificação=${JSON.stringify(detailV2.identificacaoFatos)}`,
)

record(
  'V1-02',
  detailV2.historico
    && detailV2.notaDoHistorico
    && JSON.stringify(shownVersions) === JSON.stringify(expectedVersions),
  `histórico: ${JSON.stringify(shownVersions)}`,
)

record(
  'V1-03',
  JSON.stringify(detailV2.versoes.map((v) => v.marcador)) === JSON.stringify([`${LATEST_MARKER} · ${CURRENT_MARKER}`, ''])
    && JSON.stringify(detailV2.versoes.map((v) => v.atual)) === JSON.stringify(['true', null]),
  `marcadores: ${JSON.stringify(detailV2.versoes.map((v) => `${v.marcador}|${v.atual}`))}`,
)

record(
  'V1-04',
  detailV2.conteudo
    && detailV2.tituloDaVersao === expectedVersions[0].rotulo
    && detailV2.markupPadrao === expectedMarkup(VERSION_V2_SUMMARY.default_markup_percent)
    && detailV2.itensComMarkup === String(VERSION_V2_DETAIL.item_markups.length),
  `versão "${detailV2.tituloDaVersao}" · padrão ${detailV2.markupPadrao} · itens ${detailV2.itensComMarkup}`,
)

/* Grade: item fora do catálogo não tem nome inventado, só o id (§8.4). */
const expectedRows = VERSION_V2_DETAIL.item_markups
  .map((row) => [
    row.catalog_item === null ? `${REMOVED_ITEM} · ${row.catalog_item_id}` : row.catalog_item.name,
    row.catalog_item === null ? EMPTY_VALUE : row.catalog_item.code,
    expectedMarkup(row.markup_percent),
  ])
  .sort((a, b) => a[0].localeCompare(b[0]))
const shownRows = [...detailV2.gradeLinhas].sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? ''))

record(
  'V1-05',
  JSON.stringify(detailV2.gradeCabecalhos) === JSON.stringify(ITEM_MARKUPS_COLUMNS)
    && JSON.stringify(shownRows) === JSON.stringify(expectedRows),
  `grade ${JSON.stringify(detailV2.gradeCabecalhos)} · linhas ${JSON.stringify(shownRows)}`,
)

record(
  'V1-06',
  detailV2.notasDeMarkup.length === 1 && detailV2.notasDeMarkup[0] === ZERO_MARKUP_NOTE,
  `nota do markup zero: ${JSON.stringify(detailV2.notasDeMarkup)}`,
)

record(
  'V1-07',
  detailV2.cobertura === OVERRIDE_NOTE,
  `cobertura: "${detailV2.cobertura}"`,
)

record(
  'V1-08',
  detailV2.hashAbreviado === `${POLICY_HASH_V2.slice(0, 12)}…`
    && detailV2.hashCompleto === POLICY_HASH_V2
    && detailV2.temCopiarHash,
  `hash ${detailV2.hashAbreviado} (${String(detailV2.hashCompleto).length} car.)`,
)

record(
  'V1-09',
  detailV2.publicadoEm !== null
    && detailV2.publicadoEm.startsWith(expectedDate(VERSION_V2_SUMMARY.created_at))
    && detailV2.publicadoEm.length > expectedDate(VERSION_V2_SUMMARY.created_at).length,
  `publicada em "${detailV2.publicadoEm}"`,
)

/* Somente leitura: nem criação de versão, nem edição, nem exclusão. */
record(
  'V1-10',
  detailV2.imutabilidade
    && detailV2.semNovaVersao
    && detailV2.botoesDeEscrita === 0
    && detailV2.temAtualizar,
  `botões: ${JSON.stringify(detailV2.botoes)}`,
)

/*
 * Uma carga, uma chamada sem `version`. O `2` do React em modo estrito é
 * visível na primeira montagem (efeito executado duas vezes) e é o mesmo
 * comportamento registrado nas fases anteriores — o que não se admite é
 * chamada **com** `version` ou parâmetro divergente.
 */
record(
  'V1-11',
  callsV1.length >= 1
    && callsV1.every((call) => !call.url.includes('version=')),
  `chamadas ao detalhe neste passo: ${callsV1.length} (${callsV1.map((call) => call.url.split('?')[1] ?? '(sem query)').join(', ')})`,
)

await capture('02-politica-com-historico.png', '#pricing-detail')



// --- V2: troca de versão pela lista (§8.4.1) -----------------------------
currentStep = 'v2-troca-de-versao'

await setInterception([
  { match: `${DETAIL_PATH}?version=1`, status: 200, body: DETAIL_BODY('v1') },
  { match: DETAIL_PATH, status: 200, body: DETAIL_BODY('v2') },
])

const callsBeforeV2 = responses.filter(isDetailCall).length
/* O clique na lista é a **única** entrada: a URL vira `?version=1` e um `GET` sai. */
await evaluate(`document.querySelector('#pricing-version-1').click()`)

const shownV1Title = `${expectedVersion(1)} · ${expectedDate(VERSION_V1_SUMMARY.created_at)}`
const switched = await waitUntil(
  `${DETAIL_STATE}.search === '?version=1' && ${DETAIL_STATE}.tituloDaVersao === ${JSON.stringify(shownV1Title)}`,
  { timeout: 60000 },
)

const detailV1 = await evaluate(DETAIL_STATE)
const callsV2 = responses.filter(isDetailCall).slice(callsBeforeV2)
await setInterception([])

result.steps.detalheV1 = detailV1

record('V2-01', switched, `URL "${detailV1.search}" · título "${detailV1.tituloDaVersao}"`)

record(
  'V2-02',
  callsV2.length === 1 && callsV2[0] && callsV2[0].url.includes('version=1'),
  `chamadas na troca: ${callsV2.length} (${callsV2.map((call) => call.url).join(', ')})`,
)

/*
 * Versão sem markup padrão: o padrão aparece como ausente e a nota de cobertura
 * muda para "somente as linhas abaixo" — não é "0 %", é "não há padrão".
 */
record(
  'V2-03',
  detailV1.markupPadrao === EMPTY_VALUE
    && detailV1.itensComMarkup === '1'
    && detailV1.cobertura === ONLY_OVERRIDE_NOTE,
  `padrão ${detailV1.markupPadrao} · itens ${detailV1.itensComMarkup} · cobertura "${detailV1.cobertura}"`,
)

const expectedV1Rows = [VERSION_V1_DETAIL.item_markups[0]].map((row) => [
  row.catalog_item.name,
  row.catalog_item.code,
  expectedMarkup(row.markup_percent),
])

record(
  'V2-04',
  JSON.stringify(detailV1.gradeLinhas) === JSON.stringify(expectedV1Rows)
    && detailV1.hashAbreviado === `${POLICY_HASH_V1.slice(0, 12)}…`,
  `linhas ${JSON.stringify(detailV1.gradeLinhas)} · hash ${detailV1.hashAbreviado}`,
)

record(
  'V2-05',
  JSON.stringify(detailV1.versoes.map((v) => v.marcador)) === JSON.stringify([LATEST_MARKER, CURRENT_MARKER])
    && JSON.stringify(detailV1.versoes.map((v) => v.atual)) === JSON.stringify([null, 'true']),
  `marcadores: ${JSON.stringify(detailV1.versoes.map((v) => `${v.marcador}|${v.atual}`))}`,
)

/* Clicar na versão já exibida não é chamada de rede (§8.4.1). */
const callsBeforeNoop = responses.filter(isDetailCall).length
await evaluate(`document.querySelector('#pricing-version-1').click()`)
await sleep(1200)
const callsAfterNoop = responses.filter(isDetailCall).length

record(
  'V2-06',
  callsAfterNoop === callsBeforeNoop,
  `clique repetido: ${callsAfterNoop - callsBeforeNoop} chamada(s)`,
)

await capture('03-versao-anterior-selecionada.png', '#pricing-detail-content')


// --- V3: versão inexistente (`404`) — histórico preservado ---------------
currentStep = 'v3-versao-inexistente'

const MISSING_VERSION = 9
const missingVersionMessage = `Versão ${MISSING_VERSION} não encontrada nesta política.`

await setInterception([
  {
    match: `${DETAIL_PATH}?version=${MISSING_VERSION}`,
    status: 404,
    body: versionErrorBody('pricing.version_not_found', missingVersionMessage),
  },
  { match: DETAIL_PATH, status: 200, body: DETAIL_BODY('v2') },
])

const missing = await openDetail(DETAIL_URL(77, `?version=${MISSING_VERSION}`), READY_ANY)
result.steps.versaoInexistente = missing

record(
  'V3-01',
  missing.falhaDeVersao
    && missing.falhaDeVersaoTitulo === VERSION_NOT_FOUND_TITLE,
  `aviso "${missing.falhaDeVersaoTitulo}"`,
)

/*
 * §8.4/`CA-UX-13` — a mensagem do **servidor** vem primeiro: quando o envelope
 * traz `code` + `message`, é o texto do backend que aparece (a tela não
 * reescreve), e nunca o texto do transporte.
 */
record(
  'V3-02',
  missing.falhaDeVersaoTexto !== null
    && missing.falhaDeVersaoTexto.includes(missingVersionMessage)
    && !missing.falhaDeVersaoTexto.includes(VERSION_NOT_FOUND_TEXT)
    && !missing.falhaDeVersaoTexto.includes('Request failed with status code'),
  `texto do aviso: "${missing.falhaDeVersaoTexto}"`,
)

/* §8.4 — a falha da versão não esconde o histórico nem marca versão exibida. */
record(
  'V3-03',
  missing.historico
    && missing.versoes.length === 2
    && missing.versoes.every((version) => version.atual === null)
    && missing.versoes[0].marcador === LATEST_MARKER,
  `histórico: ${JSON.stringify(missing.versoes.map((v) => `${v.rotulo}|${v.marcador}|${v.atual}`))}`,
)

/*
 * Nada de conteúdo antigo rotulado como outra versão. A política volta do
 * servidor (segunda leitura, sem `version`) só para o histórico ficar em tela:
 * o bloco da versão continua fora, sem título, sem markup e sem grade.
 */
record(
  'V3-04',
  missing.tituloDaVersao === null
    && missing.markupPadrao === null
    && missing.itensComMarkup === null
    && missing.hashAbreviado === null
    && missing.gradeCabecalhos.length === 0
    && missing.gradeLinhas.length === 0,
  `título=${missing.tituloDaVersao} · padrão=${missing.markupPadrao} · hash=${missing.hashAbreviado} · linhas=${missing.gradeLinhas.length}`,
)

record(
  'V3-05',
  missing.temAbrirUltima && missing.temTentarDeNovoNaVersao && missing.botoesDeEscrita === 0,
  `ações do aviso: ${JSON.stringify(missing.botoes)}`,
)

await capture('04-versao-inexistente.png', '#pricing-detail-version-error')

/* Saída sem perder a política: "Abrir a última versão" volta para a v2. */
const callsBeforeRecover = responses.filter(isDetailCall).length
await evaluate(`document.querySelector('#pricing-detail-open-latest').click()`)

/* A contagem só é medida depois de a resposta da troca entrar no log. */
for (
  let attempt = 0;
  attempt < 120 && responses.filter(isDetailCall).length <= callsBeforeRecover;
  attempt += 1
) {
  await sleep(150)
}

const recovered = await waitUntil(
  `${DETAIL_STATE}.search === '' && ${DETAIL_STATE}.conteudo === true`
    + ` && ${DETAIL_STATE}.tituloDaVersao !== null`,
  { timeout: 60000 },
)
await sleep(400)
const recoveredState = await evaluate(DETAIL_STATE)
const callsRecover = responses.filter(isDetailCall).slice(callsBeforeRecover)
await setInterception([])

record(
  'V3-06',
  recovered
    && recoveredState.tituloDaVersao === `${expectedVersion(2)} · ${expectedDate(VERSION_V2_SUMMARY.created_at)}`
    && recoveredState.markupPadrao === expectedMarkup(VERSION_V2_SUMMARY.default_markup_percent)
    && callsRecover.length === 1
    && !callsRecover[0].url.includes('version='),
  `recuperação: "${recoveredState.tituloDaVersao}" · padrão ${recoveredState.markupPadrao} · ${callsRecover.length} chamada(s)`,
)

await capture('05-recuperacao-ultima-versao.png', '#pricing-detail-content')


// --- V4: versão inválida (`422` ancorado em `version`) -------------------
currentStep = 'v4-versao-invalida'

/*
 * `?version=abc` não é corrigido no cliente: o valor vai **cru** e o backend
 * responde `422` com a mensagem de campo. A tela mostra o que o servidor disse
 * e mantém o histórico; nenhum "número mais próximo" é escolhido.
 */
const INVALID_VERSION = 'abc'
const invalidVersionMessage =
  'O campo version deve ser um número inteiro maior ou igual a 1.'

await setInterception([
  {
    match: `${DETAIL_PATH}?version=${INVALID_VERSION}`,
    status: 422,
    body: versionErrorBody('pricing.invalid_version', invalidVersionMessage),
  },
  { match: DETAIL_PATH, status: 200, body: DETAIL_BODY('v2') },
])

const callsBeforeV4 = responses.filter(isDetailCall).length
const invalid = await openDetail(DETAIL_URL(77, `?version=${INVALID_VERSION}`), READY_ANY)
const callsV4 = responses.filter(isDetailCall).slice(callsBeforeV4)
await setInterception([])

result.steps.versaoInvalida = invalid

const callsWithVersionV4 = callsV4.filter((call) => call.url.includes('version='))
const callsWithoutVersionV4 = callsV4.filter((call) => !call.url.includes('version='))

record(
  'V4-01',
  callsWithVersionV4.length >= 1
    && callsWithVersionV4.every((call) => call.url.includes(`version=${INVALID_VERSION}`))
    /* no máximo uma segunda leitura, só para o histórico ficar em tela */
    && callsWithoutVersionV4.length <= 1,
  `parâmetro enviado cru: ${callsV4.map((call) => call.url.split('?')[1] ?? '(sem query)').join(', ')}`,
)

record(
  'V4-02',
  invalid.falhaDeVersao
    && invalid.falhaDeVersaoTitulo === INVALID_VERSION_TITLE
    && invalid.falhaDeVersaoTexto !== null
    && invalid.falhaDeVersaoTexto.includes(invalidVersionMessage),
  `aviso "${invalid.falhaDeVersaoTitulo}": "${invalid.falhaDeVersaoTexto}"`,
)

record(
  'V4-03',
  invalid.historico
    && invalid.versoes.length === 2
    && invalid.versoes.every((version) => version.atual === null)
    && invalid.tituloDaVersao === null
    && invalid.gradeLinhas.length === 0
    && invalid.temAbrirUltima,
  `histórico ${invalid.versoes.length} · título=${invalid.tituloDaVersao} · abrir última=${invalid.temAbrirUltima}`,
)

await capture('06-versao-invalida.png', '#pricing-detail-version-error')

// --- V5: falha sem envelope (`500`) — cópia local, sem texto de transporte -
currentStep = 'v5-falha-sem-envelope'

await setInterception([
  {
    match: `${DETAIL_PATH}?version=5`,
    status: 500,
    body: { message: 'Request failed with status code 500' },
  },
  { match: DETAIL_PATH, status: 200, body: DETAIL_BODY('v2') },
])

const unhandled = await openDetail(DETAIL_URL(77, '?version=5'), READY_ANY)
await setInterception([])

result.steps.falhaSemEnvelope = unhandled

/*
 * Sem `code` no envelope, o texto que o cliente HTTP fabrica (`Request failed
 * with status code 500`) **não** é mensagem do contrato: a tela usa a cópia
 * própria e continua com o histórico em tela.
 */
record(
  'V5-01',
  unhandled.falhaDeVersao
    && unhandled.falhaDeVersaoTexto !== null
    && unhandled.falhaDeVersaoTexto.includes(LOAD_ERROR_COPY)
    && !unhandled.falhaDeVersaoTexto.includes('Request failed with status code'),
  `aviso "${unhandled.falhaDeVersaoTitulo}": "${unhandled.falhaDeVersaoTexto}"`,
)

record(
  'V5-02',
  unhandled.historico
    && unhandled.versoes.length === 2
    && unhandled.tituloDaVersao === null
    && unhandled.gradeLinhas.length === 0,
  `histórico preservado=${unhandled.historico} · título=${unhandled.tituloDaVersao}`,
)


// --- V6: higiene (somente leitura, sem custo, sessão estável) ------------
currentStep = 'v6-higiene'

/* Os `4xx/5xx` injetados são provocados; erro de API **real** é o que sobra. */
const injectedKeys = new Set(injections.map((item) => `${pathOf(item.url)}@${item.status}`))

/*
 * Única resposta real de erro que o roteiro provoca de propósito: a leitura do
 * `404` da política para conferir o texto do servidor em `V0-03`. Qualquer
 * outra resposta `>= 400` continua reprovando a rodada.
 */
const PROVOKED_REAL_ERRORS = new Set(['/api/v1/commercial/pricing-policies/999999@404'])

const realApiErrors = responses.filter(
  (entry) => entry.status !== null && entry.status >= 400
    && !injectedKeys.has(`${pathOf(entry.url)}@${entry.status}`)
    && !PROVOKED_REAL_ERRORS.has(`${pathOf(entry.url)}@${entry.status}`),
)

/*
 * Erro de console só é aceitável quando é o registro automático de uma resposta
 * HTTP que este roteiro **provocou** (`Failed to load resource`). Qualquer outro
 * erro — inclusive de React — reprova a rodada.
 */
const unexpectedConsoleErrors = consoleErrors.filter(
  (entry) => !/Failed to load resource/.test(entry.text),
)

const sessionDrops = responses.filter(
  (entry) => entry.status === 401
    && entry.url.includes('/api/')
    && !entry.url.includes('/auth/login')
    && !entry.url.includes('/auth/me'),
)

const unsafe = responses.filter(isUnsafe)
const costCalls = responses.filter(isCostCall)

record(
  'V6-01',
  unsafe.length === 0,
  `métodos não seguros: ${JSON.stringify(unsafe.map((entry) => `${entry.step} ${entry.method} ${pathOf(entry.url)}`))}`,
)

/* A tela de política **não** calcula custo: nenhuma chamada de motor (§8.8). */
record('V6-02', costCalls.length === 0, `chamadas de custo: ${costCalls.length}`)

record(
  'V6-03',
  realApiErrors.length === 0,
  `respostas de erro não provocadas: ${JSON.stringify(realApiErrors.map((entry) => `${entry.status} ${pathOf(entry.url)}`))}`,
)

record(
  'V6-04',
  unexpectedConsoleErrors.length === 0,
  `erros de console inesperados: ${JSON.stringify(unexpectedConsoleErrors.slice(0, 5))}`,
)

record(
  'V6-05',
  sessionDrops.length === 0 && reauthentications === 0,
  `quedas de sessão: ${sessionDrops.length} · reautenticações: ${reauthentications}`,
)

/* Toda injeção feita foi de fato exercitada — nenhuma regra morreu sem uso. */
const injectionSteps = new Set(injections.map((item) => item.step))
record(
  'V6-06',
  ['v1-politica-com-historico', 'v2-troca-de-versao', 'v3-versao-inexistente',
    'v4-versao-invalida', 'v5-falha-sem-envelope'].every((step) => injectionSteps.has(step)),
  `passos com injeção: ${JSON.stringify([...injectionSteps])}`,
)

// --- Resumo --------------------------------------------------------------
result.steps.injecoes = injections
result.steps.higiene = {
  requisicoes: responses.length,
  metodosNaoSeguros: unsafe.length,
  chamadasDeCusto: costCalls.length,
  errosDeConsole: consoleErrors.length,
  errosDeConsoleInesperados: unexpectedConsoleErrors,
  respostasReaisComErro: realApiErrors.map((entry) => `${entry.status} ${pathOf(entry.url)}`),
  reauthentications,
  capturas: screenshots,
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

writeFileSync(join(OUT_DIR, 'b2dev02-qa.json'), JSON.stringify(result, null, 2))

const lines = [
  'SPEC GRAF-COM-B2-DEV-02 (E14) — driver CDP',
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
writeFileSync(join(OUT_DIR, 'b2dev02-qa-run.log'), `${lines.join('\n')}\n`)
console.log(lines.join('\n'))

finished = true
await send('Browser.close').catch(() => {})
chrome.kill('SIGKILL')
process.exit(failed.length === 0 ? 0 : 1)
