/**
 * SPEC GRAF-COM-B2-DEV-03 (E15) — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa em navegador real, com login real, a tela de **criação** da política
 * de precificação (`/configuracoes-comerciais/precificacao/nova`, `CB1-E15`) e o
 * CTA que leva até ela na listagem (`CB1-E13`).
 *
 * O que é provado, e como a expectativa é obtida:
 *  - **estado real** — o DEV responde `GET /commercial/pricing-policies` com
 *    `{"data":[]}` (nenhuma política): a lista vazia, o CTA de cabeçalho, o CTA
 *    do estado vazio e o catálogo do seletor (itens **reais**) são conferidos
 *    **sem injeção**;
 *  - **validação local** — o envio vazio e os markups inválidos são recusados
 *    **antes** do `POST`: a prova é a ausência de requisição de escrita, com o
 *    erro ancorado no campo e o foco no primeiro inválido;
 *  - **escrita** — nenhuma política é criada nesta rodada. O `POST
 *    /commercial/pricing-policies` é **respondido no navegador**
 *    (`Fetch.fulfillRequest`) para provar payload, tratamento do `201` e
 *    navegação; o corpo de cada requisição interceptada é registrado em
 *    `injections`, e a contagem de escritas reais é conferida no fim;
 *  - **portões** — `create` falso (capacidade), `403` no próprio `POST`
 *    (revogação no meio da sessão) e `422` do servidor com mensagem de campo:
 *    a mensagem do servidor tem precedência sobre a cópia local;
 *  - **vocabulário** — a tela não promete margem/vigência/ativação: as cópias
 *    são conferidas contra o texto aprovado, e "margem" só é aceita na nota
 *    negativa "Markup não é margem…".
 *
 * Uso: node .../gpros-b2dev03-qa.mjs
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9393
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b2dev03-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const LIST_PATH = '/configuracoes-comerciais/precificacao'
const CREATE_PATH = `${LIST_PATH}/nova`
/** Destino esperado após o `201` injetado: `pricingPolicyDetailHref(999999, 1)`. */
const DETAIL_HREF = `${LIST_PATH}/999999?version=1`

/**
 * Cópias aprovadas — nenhuma delas importa o módulo do produto: as constantes de
 * `lib/pricingPolicyCreate.ts`/`lib/pricingPolicy.ts` são repetidas aqui de
 * propósito, senão a verificação seria tautológica.
 */
const NEW_LABEL = 'Nova política'
const FIRST_LABEL = 'Criar a primeira política'
const CREATE_TITLE = 'Nova política de precificação'
const SECTION_POLICY = 'Política'
const SECTION_VERSION = 'Versão 1'
const SECTION_ITEMS = 'Markups por item'
const NAME_LABEL = 'Nome da política'
const DEFAULT_MARKUP_LABEL = 'Markup padrão'
const SUBMIT_LABEL = 'Criar política'
const NO_MARKUP_NOTE = 'Sem markup padrão e sem markup por item, esta versão não precifica nenhum item: a precificação do item responde que falta markup.'
const NOT_MARGIN_NOTE = 'Markup não é margem: incide sobre o custo, não sobre o preço.'
const EMPTY_TITLE = 'Nenhuma política de precificação ainda.'
const OWNER_HINT = 'Peça ao gestor comercial para criar a política.'
const NAME_REQUIRED = 'Informe o nome da política de precificação.'
const MARKUP_NEGATIVE = 'O markup não pode ser negativo.'
const MARKUP_SCALE = 'Use no máximo 4 casas decimais.'
const REVIEW_NOTE = 'Revise os campos indicados e tente novamente.'
const DISCARD_TITLE = 'Descartar esta política?'
const DISCARD_TEXT = 'As regras preenchidas serão perdidas.'
const DISCARD_CANCEL = 'Continuar editando'
const DISCARD_CONFIRM = 'Descartar'
const RESTRICTED_TITLE = 'Acesso restrito'
const SERVER_422_MESSAGE = 'Já existe uma política com este nome nesta empresa.'
/** Mensagem de envelope do `422` (a faixa do topo) e o código exibido junto. */
const SERVER_422_ENVELOPE = 'Os dados informados são inválidos.'
const SERVER_422_CODE = 'validation.failed'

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
const consoleWarnings = []
const responses = []
const requestIndex = new Map()
/** `requestId`s respondidos por injeção (o `Fetch` pausa antes do `Network`). */
const fulfilledIds = new Set()
const injections = []
const pageErrors = []
let currentStep = null
/** Injeção ativa: `null` ⇒ toda requisição pausada segue para o servidor. */
let injection = null

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'warning') {
    consoleWarnings.push({
      step: currentStep,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Runtime.exceptionThrown') {
    pageErrors.push({
      step: currentStep,
      text: message.params.exceptionDetails?.text ?? 'exceção sem texto',
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const entry = {
      step: currentStep,
      method: String(request.method || 'GET').toUpperCase(),
      url: request.url,
      postData: request.postData ?? null,
      status: null,
      fulfilledByInjection: fulfilledIds.has(requestId),
    }
    responses.push(entry)
    requestIndex.set(requestId, entry)
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (entry) entry.status = message.params.response.status
  }
})


/*
 * `Fetch.requestPaused` só chega porque `Fetch.enable` foi chamado com o padrão
 * de `commercial/pricing-policies`. Sem injeção ativa (ou com método/URL fora
 * do alvo) a requisição é **liberada** — nunca descartada em silêncio, senão a
 * tela ficaria esperando para sempre.
 */
listeners.push((message) => {
  if (message.sessionId !== sessionId) return
  if (message.method !== 'Fetch.requestPaused') return

  const { requestId, request } = message.params
  const method = String(request.method || 'GET').toUpperCase()
  const matches = injection !== null &&
    method === injection.method &&
    request.url.includes(injection.urlIncludes)

  if (!matches) {
    send('Fetch.continueRequest', { requestId }, message.sessionId).catch(() => {})
    return
  }

  /*
   * O `Fetch.requestPaused` chega **antes** do `Network.requestWillBeSent`, logo
   * a marca é guardada por `requestId` e aplicada quando a requisição aparece na
   * rede — buscar por URL/método pegaria a primeira ocorrência e deixaria as
   * seguintes (`403`, `422`) contadas como escritas reais.
   */
  fulfilledIds.add(requestId)
  const paused = requestIndex.get(requestId)
  if (paused) paused.fulfilledByInjection = true

  injections.push({
    step: currentStep,
    method,
    url: request.url,
    status: injection.status,
    body: request.postData ?? null,
  })

  send('Fetch.fulfillRequest', {
    requestId,
    responseCode: injection.status,
    responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }],
    body: Buffer.from(JSON.stringify(injection.body)).toString('base64'),
  }, message.sessionId).catch(() => {})
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

/** Liga a interceptação **antes** do passo que dispara a requisição. */
async function enableInterception() {
  await send('Fetch.enable', { patterns: [{ urlPattern: '*commercial/pricing-policies*' }] }, sessionId)
}

async function disableInterception() {
  injection = null
  try {
    await send('Fetch.disable', {}, sessionId)
  } catch {
    // Sem `Fetch` ligado não há o que desligar.
  }
}

const checks = []
const record = (id, ok, detail) => {
  checks.push({ id, ok: Boolean(ok), detail })
  if (!ok) process.stderr.write(`FALHOU ${id}: ${JSON.stringify(detail)}\n`)
  return Boolean(ok)
}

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
    if (attempt < 5 && (!text || text === 'Uncaught')) {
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

const screenshots = []
async function capture(name, selector = null) {
  if (selector) {
    const scrolled = await evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return false;
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
      window.scrollBy(0, -80);
      return true;
    })()`)
    if (!scrolled) throw new Error(`captura ${name}: alvo ${selector} ausente`)
    await sleep(350)
  }

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
}

/** Escreve valor em `input` de forma que o React registre a mudança. */
const fillInput = (selector, value) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`)

const clickSelector = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  el.click();
  return true;
})()`)

const clickByText = (text, scope = 'button') => evaluate(`(() => {
  const target = [...document.querySelectorAll(${JSON.stringify(scope)})]
    .find((el) => (el.textContent || '').trim() === ${JSON.stringify(text)});
  if (!target) return false;
  target.click();
  return true;
})()`)


// ---------------------------------------------------------------------------
// Sessão: login real, com prova por `/auth/me` (padrão da B2-DEV-02)
// ---------------------------------------------------------------------------

const LOGIN_FIELDS = `(() => {
  const emailEl = document.querySelector('#email');
  const passwordEl = document.querySelector('#password');
  return {
    email: emailEl ? emailEl.value : null,
    passwordLength: passwordEl ? passwordEl.value.length : null,
  };
})()`

const submitLogin = () =>
  evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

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

let loginFields = null
let loginSubmissions = 0

/**
 * `POST /auth/login` **substitui** o token do usuário: duas submissões em
 * sequência deixam a sessão dividida. Daí: `localStorage` limpo antes de
 * submeter, **uma** submissão por tentativa e token provado por `/auth/me`.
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

async function loginWithProof({ reload = false } = {}) {
  if (reload) {
    await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
    await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })
  }

  await evaluate('(() => { localStorage.clear(); return true; })()')

  for (let attempt = 1; attempt <= 6; attempt += 1) {
    loginFields = await fillLoginForm()
    if (loginFields.email === email && loginFields.passwordLength === password.length) break
  }

  await submitLogin()
  loginSubmissions += 1

  const gotToken = await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })
  if (!gotToken) return { gotToken: false, probe: { status: 0, ok: false } }

  await sleep(600)
  return { gotToken: true, probe: await probeSession() }
}

currentStep = 'login'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

let loginRun = await loginWithProof()
if (!loginRun.probe.ok) loginRun = await loginWithProof({ reload: true })

const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')

record('S0-01', loginRun.probe.ok && loggedIn.hasToken, {
  sonda: loginRun.probe,
  submissoes: loginSubmissions,
  pathname: loggedIn.pathname,
})

/** Navega e espera a condição da tela (recarrega o login se a sessão cair). */
async function openPage(path, readyExpression, step) {
  currentStep = step
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  await sleep(600)
  const ready = await waitUntil(readyExpression, { timeout: 45000 })

  if (!ready) {
    const pathname = await evaluate('location.pathname')
    if (pathname.startsWith('/login')) {
      await loginWithProof({ reload: true })
      await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
      await sleep(600)
      return waitUntil(readyExpression, { timeout: 45000 })
    }
  }

  return ready
}

/** Status HTTP observado para o primeiro `match` a partir de `from`. */
function statusOf(match, from = 0) {
  const found = responses.slice(from).find((entry) => entry.url.includes(match))
  return found ? found.status : null
}

/**
 * Status da requisição cuja URL **termina** no caminho informado: distingue a
 * listagem (`…/pricing-policies`) das rotas irmãs (`…/permissions`, `…/{id}`),
 * que `statusOf` confundiria por prefixo.
 */
function statusOfExactSuffix(suffix, from = 0) {
  const found = responses
    .slice(from)
    .find((entry) => entry.url.split('?')[0].endsWith(suffix))
  return found ? found.status : null
}

/** Todas as escritas de negócio (métodos não seguros) desde `from`. */
function unsafeRequests(from = 0) {
  return responses
    .slice(from)
    .filter((entry) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method))
    .filter((entry) => !entry.url.includes('127.0.0.1') && !entry.url.includes('devtools'))
}

const indexOfResponses = () => responses.length


// ---------------------------------------------------------------------------
// S1 — listagem real: CTA de cabeçalho e CTA do estado vazio
// ---------------------------------------------------------------------------

let mark = indexOfResponses()
const listReady = await openPage(LIST_PATH, '!!document.querySelector("#pricing-list-empty")', 'S1')

const listState = await evaluate(`(() => {
  const headerCta = document.querySelector('#pricing-list-new');
  const empty = document.querySelector('#pricing-list-empty');
  const emptyCta = document.querySelector('#pricing-list-empty-create');
  return {
    pathname: location.pathname,
    headerCta: headerCta ? headerCta.textContent.trim() : null,
    emptyTitle: empty ? (empty.querySelector('strong')?.textContent ?? '').trim() : null,
    emptyCta: emptyCta ? emptyCta.textContent.trim() : null,
    ownerHint: empty ? (empty.querySelector('.form-hint')?.textContent ?? '').trim() : null,
    rowCount: document.querySelectorAll('#pricing-list-grid tbody tr, #pricing-list-search tbody tr').length,
  };
})()`)

record('S1-01', listReady && listState.headerCta === NEW_LABEL &&
  listState.emptyCta === FIRST_LABEL && listState.ownerHint === '' &&
  listState.emptyTitle === EMPTY_TITLE, listState)

const permissionsStatus = statusOf('/commercial/pricing-policies/permissions', mark)
const listStatus = statusOfExactSuffix('/commercial/pricing-policies', mark)
record('S1-02', permissionsStatus === 200 && Number(listStatus) === 200, {
  permissions: permissionsStatus,
  lista: listStatus,
})

await capture('01-lista-cta.png', '#pricing-list-empty')

// ---------------------------------------------------------------------------
// S2 — o CTA abre a tela de criação (`router.push`, sem recarga)
// ---------------------------------------------------------------------------

mark = indexOfResponses()
const clickedNew = await clickSelector('#pricing-list-new')
const formReady = await waitUntil('!!document.querySelector("#pricing-create-form")', { timeout: 45000 })
await waitUntil('!!document.querySelector("#pricing-create-items-empty")', { timeout: 20000 })
await sleep(500)

const createState = await evaluate(`(() => {
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.textContent.trim().replace(/\\s+/g, ' ') : null;
  };
  return {
    pathname: location.pathname,
    title: text('.page-header h1'),
    policySection: text('#pricing-create-policy-title'),
    versionSection: text('#pricing-create-version-title'),
    itemsSection: text('#pricing-create-items-title'),
    nameLabel: text('label[for="pricing_policy_name"]'),
    defaultMarkupLabel: text('label[for="pricing_policy_default_markup"]'),
    submit: text('#pricing-create-submit'),
    noMarkup: text('#pricing-create-no-markup'),
    pricingNote: text('#pricing-create-pricing-note'),
    itemsEmpty: text('#pricing-create-items-empty'),
    addItem: text('#pricing-create-add-item'),
    catalogLoading: !!document.querySelector('#pricing-create-catalog-loading'),
    restricted: !!document.querySelector('#pricing-create-restricted'),
  };
})()`)

/*
 * O título do bloco carrega a dica `opcional` no próprio `<h3>` (span
 * `form-hint`): a conferência é do texto composto, não de um prefixo solto.
 */
record('S2-01', clickedNew && formReady &&
  createState.pathname === CREATE_PATH &&
  createState.title === CREATE_TITLE &&
  createState.policySection === SECTION_POLICY &&
  createState.versionSection === SECTION_VERSION &&
  createState.itemsSection === `${SECTION_ITEMS} opcional` &&
  createState.submit === SUBMIT_LABEL &&
  createState.restricted === false, createState)

const catalogStatus = statusOf('/catalog/items', mark)
record('S2-02', Number(catalogStatus) === 200 &&
  createState.noMarkup === NO_MARKUP_NOTE &&
  createState.pricingNote === NOT_MARGIN_NOTE &&
  typeof createState.itemsEmpty === 'string' && createState.itemsEmpty.length > 0, {
  catalogo: catalogStatus,
  notaSemMarkup: createState.noMarkup,
  notaVocabulario: createState.pricingNote,
})

await capture('02-form-vazio.png', '#pricing-create-version')


// ---------------------------------------------------------------------------
// S3 — envio vazio: validação local, zero requisição de escrita
// ---------------------------------------------------------------------------

mark = indexOfResponses()
currentStep = 'S3'
await clickSelector('#pricing-create-submit')
await waitUntil('!!document.querySelector("#pricing_policy_name_error")', { timeout: 10000 })
await sleep(400)

const emptySubmit = await evaluate(`(() => {
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.textContent.trim().replace(/\\s+/g, ' ') : null;
  };
  const nameInput = document.querySelector('#pricing_policy_name');
  return {
    nameError: text('#pricing_policy_name_error'),
    review: text('#pricing-create-review'),
    failureBanner: !!document.querySelector('#pricing-create-failure'),
    nameInvalid: nameInput ? nameInput.getAttribute('aria-invalid') : null,
    focusId: document.activeElement ? document.activeElement.id : null,
    itemsNoteVisible: !!document.querySelector('#pricing-create-items-empty'),
  };
})()`)

const writesInS3 = unsafeRequests(mark)
record('S3-01', emptySubmit.nameError === NAME_REQUIRED &&
  emptySubmit.review === REVIEW_NOTE &&
  emptySubmit.nameInvalid === 'true' &&
  emptySubmit.focusId === 'pricing_policy_name' &&
  emptySubmit.failureBanner === false &&
  writesInS3.length === 0, { ...emptySubmit, escritas: writesInS3.length })

await capture('03-validacao-vazia.png', '#pricing-create-review')

// ---------------------------------------------------------------------------
// S4 — markup: negativo e excesso de casas são recusados no campo
// ---------------------------------------------------------------------------

mark = indexOfResponses()
currentStep = 'S4'

await fillInput('#pricing_policy_name', 'QA E15 — política de validação')
await fillInput('#pricing_policy_default_markup', '-5')
await clickSelector('#pricing-create-submit')
await waitUntil(`(() => {
  const el = document.querySelector('#pricing_policy_default_markup_error');
  return !!el;
})()`, { timeout: 10000 })
await sleep(300)

const negativeState = await evaluate(`(() => {
  const error = document.querySelector('#pricing_policy_default_markup_error');
  return {
    error: error ? error.textContent.trim() : null,
    focusId: document.activeElement ? document.activeElement.id : null,
    nameError: !!document.querySelector('#pricing_policy_name_error'),
  };
})()`)

record('S4-01', negativeState.error === MARKUP_NEGATIVE &&
  negativeState.focusId === 'pricing_policy_default_markup' &&
  negativeState.nameError === false &&
  unsafeRequests(mark).length === 0, { ...negativeState, escritas: unsafeRequests(mark).length })

await fillInput('#pricing_policy_default_markup', '35,12345')
await clickSelector('#pricing-create-submit')
await waitUntil(`(() => {
  const el = document.querySelector('#pricing_policy_default_markup_error');
  return el ? el.textContent.trim() === ${JSON.stringify(MARKUP_SCALE)} : false;
})()`, { timeout: 10000 })
await sleep(200)

const scaleState = await evaluate(`(() => {
  const error = document.querySelector('#pricing_policy_default_markup_error');
  const input = document.querySelector('#pricing_policy_default_markup');
  return {
    error: error ? error.textContent.trim() : null,
    value: input ? input.value : null,
  };
})()`)

record('S4-02', scaleState.error === MARKUP_SCALE && scaleState.value === '35,12345' &&
  unsafeRequests(mark).length === 0, { ...scaleState, escritas: unsafeRequests(mark).length })

await capture('04-markup-invalido.png', '#pricing-create-version')

// O campo volta ao valor válido: a próxima etapa é sobre a linha de item.
await fillInput('#pricing_policy_default_markup', '35,5')
await sleep(200)


// ---------------------------------------------------------------------------
// S5 — linha de markup por item: catálogo real, seleção e remoção
// ---------------------------------------------------------------------------

currentStep = 'S5'
const addClicked = await clickSelector('#pricing-create-add-item')
const rowReady = await waitUntil(
  '!!document.querySelector(\'[id^="pricing_policy_item_"][id$="_catalog_item"]\')',
  { timeout: 10000 },
)
await sleep(400)

const rowFocus = await evaluate(`(() => {
  const trigger = document.querySelector('[id^="pricing_policy_item_"][id$="_catalog_item"]');
  return {
    rowId: trigger ? trigger.id : null,
    focusId: document.activeElement ? document.activeElement.id : null,
    rows: document.querySelectorAll('[id^="pricing-create-item-"]').length,
  };
})()`)

/*
 * O seletor abre por clique no gatilho e as opções vêm do **catálogo real**
 * (`GET /catalog/items`, todas as páginas): a contagem é lida da lista aberta,
 * não de um número escrito aqui.
 */
const opened = await clickSelector(`#${rowFocus.rowId}`)
await waitUntil('!!document.querySelector(\'[role="option"]\')', { timeout: 15000 })
await sleep(300)

const menuState = await evaluate(`(() => {
  const options = [...document.querySelectorAll('[role="option"]')];
  return {
    optionCount: options.length,
    firstLabel: options.length > 0 ? options[0].textContent.trim().replace(/\\s+/g, ' ') : null,
  };
})()`)

await capture('05-seletor-item.png', `#${rowFocus.rowId}`)

const selected = await evaluate(`(() => {
  const option = document.querySelector('[role="option"]');
  if (!option) return false;
  option.click();
  return true;
})()`)
await sleep(500)

const afterSelect = await evaluate(`(() => {
  const trigger = document.querySelector('[id^="pricing_policy_item_"][id$="_catalog_item"]');
  const markup = document.querySelector('[id^="pricing_policy_item_"][id$="_markup"]');
  return {
    triggerText: trigger ? trigger.textContent.trim().replace(/\\s+/g, ' ') : null,
    hasPlaceholder: trigger ? trigger.textContent.includes('Selecione o item do catálogo') : true,
    markupPresent: markup !== null,
    markupId: markup ? markup.id : null,
  };
})()`)

record('S5-01', addClicked && rowReady && opened && selected &&
  rowFocus.rows === 1 &&
  rowFocus.focusId === rowFocus.rowId &&
  menuState.optionCount > 0 &&
  afterSelect.hasPlaceholder === false &&
  afterSelect.markupPresent === true, {
  ...rowFocus,
  opcoes: menuState.optionCount,
  primeiroRotulo: menuState.firstLabel,
  selecionado: afterSelect.triggerText,
})

/* Remover a linha devolve o bloco ao estado vazio — e nenhuma escrita saiu. */
const removeId = `${rowFocus.rowId.slice(0, -'_catalog_item'.length)}_remove`
const removed = await clickSelector(`#${removeId}`)
const rowsAfterRemove = await waitUntil(
  'document.querySelectorAll(\'[id^="pricing-create-item-"]\').length === 0',
  { timeout: 10000 },
)

const emptyBack = await evaluate('!!document.querySelector("#pricing-create-items-empty")')
record('S5-02', removed && rowsAfterRemove && emptyBack, { removido: removeId, blocoVazio: emptyBack })

await capture('06-linha-removida.png', '#pricing-create-items')

// ---------------------------------------------------------------------------
// S6 — saída com conteúdo: diálogo de descarte (continuar × descartar)
// ---------------------------------------------------------------------------

currentStep = 'S6'
const nameValue = await evaluate('document.querySelector("#pricing_policy_name").value')
const cancelClicked = await clickSelector('#pricing-create-cancel')
const dialogReady = await waitUntil('!!document.querySelector(".app-alert-dialog")', { timeout: 10000 })
await sleep(300)

const dialogState = await evaluate(`(() => {
  const dialog = document.querySelector('.app-alert-dialog');
  const text = (selector) => {
    const el = dialog ? dialog.querySelector(selector) : null;
    return el ? el.textContent.trim().replace(/\\s+/g, ' ') : null;
  };
  return {
    title: text('.modal-header'),
    body: text('.modal-body'),
    buttons: [...(dialog ? dialog.querySelectorAll('button') : [])]
      .map((button) => button.textContent.trim()),
    pathname: location.pathname,
  };
})()`)

await capture('07-dialogo-descarte.png', '.app-alert-dialog')

await clickByText(DISCARD_CANCEL)
const dialogClosed = await waitUntil('!document.querySelector(".app-alert-dialog")', { timeout: 10000 })
await sleep(300)

const afterContinue = await evaluate(`({
  name: document.querySelector('#pricing_policy_name').value,
  markup: document.querySelector('#pricing_policy_default_markup').value,
  pathname: location.pathname,
})`)

record('S6-01', cancelClicked && dialogReady &&
  dialogState.title === DISCARD_TITLE &&
  dialogState.body === DISCARD_TEXT &&
  dialogState.buttons.includes(DISCARD_CONFIRM) &&
  dialogState.buttons.includes(DISCARD_CANCEL) &&
  dialogState.pathname === CREATE_PATH &&
  dialogClosed &&
  afterContinue.name === nameValue &&
  afterContinue.pathname === CREATE_PATH, { ...dialogState, aposContinuar: afterContinue })

await clickSelector('#pricing-create-cancel')
await waitUntil('!!document.querySelector(".app-alert-dialog")', { timeout: 10000 })
await sleep(300)
await clickByText(DISCARD_CONFIRM)
const backToList = await waitUntil(`location.pathname === ${JSON.stringify(LIST_PATH)}`, { timeout: 20000 })
await sleep(600)

const afterDiscard = await evaluate(`({
  pathname: location.pathname,
  formPresent: !!document.querySelector('#pricing-create-form'),
})`)

record('S6-02', backToList && afterDiscard.pathname === LIST_PATH && afterDiscard.formPresent === false,
  afterDiscard)


// ---------------------------------------------------------------------------
// S7 — sucesso: `201` respondido no navegador → redirect com `?version=1`
// ---------------------------------------------------------------------------

const SMOKE_NAME = 'QA E15 — política de smoke'
const SMOKE_MARKUP = '35,5'
const SUCCESS_MESSAGE = 'Política de precificação criada com sucesso.'
const CREATED_ID = 999999
const CREATED_VERSION_ID = 1000001

const createdEnvelope = {
  data: {
    policy: {
      id: CREATED_ID,
      name: SMOKE_NAME,
      latest_version: {
        id: CREATED_VERSION_ID,
        version: 1,
        policy_hash: 'qa-e15-smoke-hash',
        default_markup_percent: '35.5000',
        item_markups_count: 0,
        created_at: '2026-11-19T12:00:00+00:00',
      },
      created_at: '2026-11-19T12:00:00+00:00',
      updated_at: '2026-11-19T12:00:00+00:00',
    },
    version: {
      id: CREATED_VERSION_ID,
      version: 1,
      policy_hash: 'qa-e15-smoke-hash',
      default_markup_percent: '35.5000',
      item_markups_count: 0,
      item_markups: [],
      created_at: '2026-11-19T12:00:00+00:00',
    },
  },
  message: SUCCESS_MESSAGE,
}
await enableInterception()
injection = {
  method: 'POST',
  urlIncludes: '/commercial/pricing-policies',
  status: 201,
  body: createdEnvelope,
}

const s7Ready = await openPage(CREATE_PATH, '!!document.querySelector("#pricing-create-form")', 'S7')
await fillInput('#pricing_policy_name', SMOKE_NAME)
await fillInput('#pricing_policy_default_markup', SMOKE_MARKUP)
await sleep(300)

const injectionsBefore = injections.length
await clickSelector('#pricing-create-submit')

const redirected = await waitUntil(`location.pathname.includes('/${CREATED_ID}')`, { timeout: 40000 })
/*
 * O aviso é consumido por um efeito da tela de destino: esperar o selo aparecer
 * no DOM evita ler antes do commit do React (o `sessionStorage` já foi limpo).
 */
const bannerShown = await waitUntil(`!!document.querySelector('#pricing-detail-flash')`, {
  timeout: 20000,
})
const arrivedAt = await evaluate(`({
  href: location.pathname + location.search,
  flash: sessionStorage.getItem('gpros_flash_message'),
  flashBanner: document.querySelector('#pricing-detail-flash')?.textContent?.trim() ?? null,
  bodyHasSuccess: document.body.innerText.includes('criada com sucesso'),
})`)

const createdPost = injections
  .slice(injectionsBefore)
  .filter((entry) => entry.method === 'POST')

let sentPayload = null
try {
  sentPayload = createdPost.length > 0 && createdPost[0].body ? JSON.parse(createdPost[0].body) : null
} catch {
  sentPayload = null
}

const payloadKeys = sentPayload ? Object.keys(sentPayload).sort() : []

record('S7-01', s7Ready && createdPost.length === 1 &&
  payloadKeys.join(',') === 'default_markup_percent,item_markups,name' &&
  sentPayload.name === SMOKE_NAME &&
  sentPayload.default_markup_percent === '35.5' &&
  Array.isArray(sentPayload.item_markups) && sentPayload.item_markups.length === 0, {
  postsInterceptados: createdPost.length,
  chaves: payloadKeys,
  payload: sentPayload,
})

/*
 * A confirmação precisa **aparecer**: o aviso é gravado antes do `router.push`
 * e consumido pela tela de destino (detalhe), com a chave já removida do
 * `sessionStorage` — se ficasse lá, apareceria numa tela futura qualquer.
 */
record('S7-02', redirected && bannerShown && arrivedAt.href === DETAIL_HREF &&
  arrivedAt.flashBanner === SUCCESS_MESSAGE &&
  arrivedAt.bodyHasSuccess === true &&
  arrivedAt.flash === null, {
  esperado: DETAIL_HREF,
  observado: arrivedAt.href,
  avisoNaTela: arrivedAt.flashBanner,
  chaveConsumida: arrivedAt.flash === null,
})

await disableInterception()
await sleep(800)
await capture('08-detalhe-apos-201.png')


// ---------------------------------------------------------------------------
// S8 — `create: false`: o CTA some da lista e o formulário não existe
// ---------------------------------------------------------------------------

await enableInterception()
injection = {
  method: 'GET',
  urlIncludes: '/commercial/pricing-policies/permissions',
  status: 200,
  body: { data: { view: true, create: false, update: false, delete: false } },
}

const listRestrictedReady = await openPage(
  LIST_PATH,
  '!!document.querySelector("#pricing-list-empty")',
  'S8',
)
await sleep(500)

const listRestricted = await evaluate(`(() => {
  const empty = document.querySelector('#pricing-list-empty');
  return {
    headerCta: !!document.querySelector('#pricing-list-new'),
    emptyCta: !!document.querySelector('#pricing-list-empty-create'),
    ownerHint: empty ? (empty.querySelector('.form-hint')?.textContent ?? '').trim() : null,
    reloadCta: !!document.querySelector('#pricing-list-reload'),
  };
})()`)

record('S8-01', listRestrictedReady &&
  listRestricted.headerCta === false &&
  listRestricted.emptyCta === false &&
  listRestricted.ownerHint === OWNER_HINT &&
  listRestricted.reloadCta === true, listRestricted)

const restrictedReady = await openPage(
  CREATE_PATH,
  '!!document.querySelector("#pricing-create-restricted")',
  'S8',
)
await sleep(400)

const restrictedState = await evaluate(`(() => {
  const card = document.querySelector('#pricing-create-restricted');
  const text = (selector) => {
    const el = card ? card.querySelector(selector) : null;
    return el ? el.textContent.trim().replace(/\\s+/g, ' ') : null;
  };
  return {
    title: text('#pricing-create-restricted-title'),
    text: text('.form-card-header p'),
    help: text('.form-card-body .form-hint'),
    form: !!document.querySelector('#pricing-create-form'),
    backCta: !!document.querySelector('#pricing-create-restricted-back'),
  };
})()`)

record('S8-02', restrictedReady &&
  restrictedState.title === RESTRICTED_TITLE &&
  typeof restrictedState.help === 'string' &&
  restrictedState.help.includes('commercial.pricing_policies') &&
  restrictedState.form === false &&
  restrictedState.backCta === true, restrictedState)

await capture('09-acesso-restrito.png', '#pricing-create-restricted')

// ---------------------------------------------------------------------------
// S9 — `403` no próprio `POST` (revogação no meio da sessão)
// ---------------------------------------------------------------------------

injection = null
await disableInterception()
await enableInterception()
injection = {
  method: 'POST',
  urlIncludes: '/commercial/pricing-policies',
  status: 403,
  body: { message: 'Você não tem permissão para executar esta ação.', code: 'authorization.forbidden' },
}

const s9Ready = await openPage(CREATE_PATH, '!!document.querySelector("#pricing-create-form")', 'S9')
await fillInput('#pricing_policy_name', 'QA E15 — 403 no POST')
await fillInput('#pricing_policy_default_markup', '10')
await sleep(300)

const deniedBefore = injections.length
await clickSelector('#pricing-create-submit')
const deniedReady = await waitUntil('!!document.querySelector("#pricing-create-restricted")', { timeout: 30000 })
await sleep(400)

const deniedState = await evaluate(`(() => {
  const card = document.querySelector('#pricing-create-restricted');
  return {
    restricted: card !== null,
    title: card ? (card.querySelector('#pricing-create-restricted-title')?.textContent ?? '').trim() : null,
    form: !!document.querySelector('#pricing-create-form'),
    pathname: location.pathname,
  };
})()`)

const deniedPosts = injections.slice(deniedBefore).filter((entry) => entry.method === 'POST')

record('S9-01', s9Ready && deniedReady && deniedState.restricted &&
  deniedState.title === RESTRICTED_TITLE && deniedState.form === false &&
  deniedState.pathname === CREATE_PATH && deniedPosts.length === 1, {
  ...deniedState,
  postsInterceptados: deniedPosts.length,
})

await capture('10-403-no-post.png', '#pricing-create-restricted')


// ---------------------------------------------------------------------------
// S10 — `422` do servidor: a mensagem do servidor vence a cópia local
// ---------------------------------------------------------------------------

injection = null
await disableInterception()
await enableInterception()
injection = {
  method: 'POST',
  urlIncludes: '/commercial/pricing-policies',
  status: 422,
  body: {
    message: 'Os dados informados são inválidos.',
    code: 'validation.failed',
    errors: { name: [SERVER_422_MESSAGE] },
  },
}

const s10Ready = await openPage(CREATE_PATH, '!!document.querySelector("#pricing-create-form")', 'S10')
await fillInput('#pricing_policy_name', 'QA E15 — 422 do servidor')
await fillInput('#pricing_policy_default_markup', '10')
await sleep(300)

await clickSelector('#pricing-create-submit')
const failureReady = await waitUntil(`(() => {
  const banner = document.querySelector('#pricing-create-failure');
  return banner !== null && banner.innerText.includes(${JSON.stringify(SERVER_422_ENVELOPE)});
})()`, { timeout: 30000 })
await sleep(400)

const failureState = await evaluate(`(() => {
  const banner = document.querySelector('#pricing-create-failure');
  const fieldError = document.querySelector('#pricing_policy_name_error');
  const input = document.querySelector('#pricing_policy_name');
  return {
    banner: banner ? banner.innerText.trim().replace(/\\s+/g, ' ') : null,
    fieldError: fieldError ? fieldError.textContent.trim() : null,
    nameInvalid: input ? input.getAttribute('aria-invalid') : null,
    nameValue: input ? input.value : null,
    focusId: document.activeElement ? document.activeElement.id : null,
    restricted: !!document.querySelector('#pricing-create-restricted'),
  };
})()`)

/*
 * Duas camadas: a faixa do topo fala o **envelope** (`message` + `code`) e o
 * campo recebe a mensagem do **servidor** para aquela chave (`errors.name`),
 * que vence a cópia local de "informe o nome".
 */
record('S10-01', s10Ready && failureReady &&
  failureState.fieldError === SERVER_422_MESSAGE &&
  failureState.nameInvalid === 'true' &&
  failureState.focusId === 'pricing_policy_name' &&
  failureState.restricted === false &&
  failureState.nameValue === 'QA E15 — 422 do servidor' &&
  failureState.banner.includes(SERVER_422_ENVELOPE) &&
  failureState.banner.includes(SERVER_422_CODE), failureState)

await capture('11-422-servidor.png', '#pricing-create-failure')

injection = null
await disableInterception()

// ---------------------------------------------------------------------------
// S11 — vocabulário: a tela não promete margem/vigência/ativação nem preço
// ---------------------------------------------------------------------------

const s11Ready = await openPage(CREATE_PATH, '!!document.querySelector("#pricing-create-form")', 'S11')
await sleep(400)

const vocabulary = await evaluate(`(() => {
  const main = document.querySelector('main');
  const note = document.querySelector('#pricing-create-pricing-note');
  const noteText = note ? note.textContent.trim().replace(/\\s+/g, ' ') : '';
  const full = main ? main.innerText : '';
  const withoutNote = noteText ? full.split(noteText).join(' ') : full;
  const lower = withoutNote.toLowerCase();
  const forbidden = ['margem', 'vigência', 'vigencia', 'ativação', 'ativacao', 'r$']
    .filter((word) => lower.includes(word));
  return {
    forbidden,
    noteText,
    noteCount: main ? (main.innerText.match(/margem/gi) || []).length : 0,
    headings: [...document.querySelectorAll('#pricing-create-form .form-card-header h3')]
      .map((el) => el.textContent.trim().replace(/\\s+/g, ' ')),
  };
})()`)

record('S11-01', s11Ready && vocabulary.forbidden.length === 0, vocabulary)
record('S11-02', vocabulary.noteText === NOT_MARGIN_NOTE &&
  vocabulary.noteCount === 1 &&
  vocabulary.headings.join(' | ') === `${SECTION_POLICY} | ${SECTION_VERSION} | ${SECTION_ITEMS} opcional`,
  vocabulary)

await capture('12-vocabulario.png', '#pricing-create-pricing-note')



currentStep = 'R1'
const listAfter = await openPage(LIST_PATH, '!!document.querySelector("#pricing-list-empty")', 'R1')
await sleep(600)

const realList = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/pricing-policies', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
  const payload = await response.json();
  return {
    status: response.status,
    count: Array.isArray(payload?.data) ? payload.data.length : null,
    emptyTitle: document.querySelector('#pricing-list-empty strong')?.textContent?.trim() ?? null,
  };
})()`)

/*
 * Escrita "real" é a que **chegou ao servidor**. As três do `POST` desta rodada
 * foram respondidas no navegador (`Fetch.fulfillRequest`): a prova é o registro
 * de `injections` — mesma etapa, método, URL e status — e **não** o id do CDP,
 * que não é compartilhado entre os domínios `Fetch` e `Network` nesta versão.
 */
const allWrites = unsafeRequests()

const injectionFor = (entry) => injections.find((candidate) =>
  candidate.step === entry.step &&
  candidate.method === entry.method &&
  candidate.url === entry.url &&
  candidate.status === entry.status)

const writeSummary = allWrites.map((entry) => ({
  step: entry.step,
  method: entry.method,
  url: entry.url.replace(BASE_URL, ''),
  status: entry.status,
  fulfilledByInjection: injectionFor(entry) !== undefined,
  flaggedByCdpSession: entry.fulfilledByInjection,
}))

const realWrites = allWrites.filter((entry) => injectionFor(entry) === undefined)
const realBusinessWrites = realWrites.filter((entry) => !entry.url.endsWith('/auth/login'))

/*
 * `Failed to load resource: … 4xx` é ruído do próprio navegador para as
 * respostas **esperadas** desta rodada (a política fictícia do `201` injetado
 * não existe ⇒ `404` no detalhe; `403` e `422` injetados). Só o que **não** é
 * esse padrão conta como erro de console inesperado, e os status observados
 * são conferidos um a um.
 */
const HTTP_FAILURE_NOISE = /^Failed to load resource: the server responded with a status of (\d{3}) /
const expectedHttpErrors = []
const unexpectedConsoleErrors = []

for (const entry of consoleErrors) {
  const match = HTTP_FAILURE_NOISE.exec(entry.text)
  if (match) {
    expectedHttpErrors.push({ ...entry, status: match[1] })
  } else {
    unexpectedConsoleErrors.push(entry)
  }
}

record('R1-01', listAfter &&
  realList.status === 200 && realList.count === 0 &&
  realList.emptyTitle === EMPTY_TITLE &&
  realBusinessWrites.length === 0 &&
  writeSummary.filter((entry) => entry.fulfilledByInjection).length === 3 &&
  injections.filter((entry) => entry.method === 'POST').length === 3, {
  listaStatus: realList.status,
  politicas: realList.count,
  escritas: writeSummary,
  escritasReaisDeNegocio: realBusinessWrites.length,
})

record('R1-02', unexpectedConsoleErrors.length === 0 && pageErrors.length === 0 &&
  expectedHttpErrors.every((entry) => ['403', '404', '422'].includes(entry.status)), {
  consoleErrors: unexpectedConsoleErrors,
  expectedHttpErrors,
  pageErrors,
})

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------

const passed = checks.filter((check) => check.ok).length
const failed = checks.filter((check) => !check.ok)
const summary = `${passed}/${checks.length}`

const result = {
  spec: 'GRAF-COM-B2-DEV-03 (E15)',
  executedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  credentials: { email },
  login: { submissions: loginSubmissions, probe: loginRun.probe },
  checks,
  summary: { passed, total: checks.length, failed: failed.map((check) => check.id) },
  injections,
  writes: writeSummary,
  consoleErrors: unexpectedConsoleErrors,
  expectedHttpErrors,
  consoleWarnings,
  pageErrors,
  screenshots,
  aborted: null,
}

writeFileSync(join(OUT_DIR, 'b2dev03-qa.json'), `${JSON.stringify(result, null, 2)}\n`)

process.stdout.write(`\nRELATÓRIO b2dev03-qa.json: ${summary}\n`)
for (const check of checks) {
  process.stdout.write(`${check.ok ? 'OK   ' : 'FALHA'} ${check.id}\n`)
}
process.stdout.write(`\ncapturas: ${screenshots.join(', ')}\n`)
process.stdout.write(`injeções: ${injections.length} | escritas reais de negócio: ${realBusinessWrites.length}\n`)

chrome.kill('SIGTERM')
socket.close()

process.exit(failed.length === 0 ? 0 : 1)

