/**
 * Pacote 1B — driver CDP próprio (Node 22 + Chrome headless) do **commit 6**.
 *
 * Mede, no navegador real e com login real, o que os commits 3–5 prometeram na
 * tela `/orcamentos`, sem gravar nada além do próprio rascunho de teste (que é
 * **descartado** no fim, com contagem antes/depois):
 *
 *  - **(a) procedência da medida** — um orçamento com duas linhas, uma com
 *    medida da linha e outra herdando a da configuração, mostra o resumo
 *    derivado (`#quote-measure-provenance`) e a origem em cada célula
 *    (`data-measure-source`); com as duas herdando, o aviso de mistura
 *    **desaparece** (o texto é derivado, não decorativo);
 *  - **(b) política pré-selecionada** — o seletor do item já vem com a primeira
 *    política que tem versão publicada, e o corpo da simulação confirma a
 *    versão escolhida (`pricing_policy_version_id`);
 *  - **(c) custo bloqueado** — com a simulação da seleção **atual** sem custo, a
 *    inclusão fica desabilitada e o motivo do motor aparece no formulário;
 *  - **(d) falha do 2º passo** — `422` na inclusão **não** descarta o rascunho
 *    nem a seleção: aviso próprio e botão de reenvio;
 *  - **(e) simulação com debounce** — rajada de teclas gera **um** `POST`, a
 *    resposta atrasada não pinta número velho e resultado de outra seleção não
 *    bloqueia a inclusão (aviso de "simulação anterior", botão ativo).
 *
 * Como a expectativa é obtida: as frases conferidas são **cópias aprovadas** do
 * vocabulário de `lib/commercialQuote.ts` (repetidas aqui de propósito, para a
 * verificação não importar o módulo do produto e virar tautológica); as
 * políticas e configurações vêm da **API real**; os envelopes de `GET` do
 * orçamento, `POST /preview`, `POST /items` e `GET /cost-snapshots` são
 * **injetados** pelo próprio driver (`Fetch.fulfillRequest`), com números que só
 * existem no roteiro — a tela não tem como produzi-los sozinha.
 *
 * Uso: node .../gpros-pacote1b-qa.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9387
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-pacote1b-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/* -------------------------------------------------------------------------
 * Cópias aprovadas do vocabulário da tela (ver `lib/commercialQuote.ts`)
 * ---------------------------------------------------------------------- */
const PROVENANCE_MIXED = 'Este orçamento mistura medida própria e medida herdada.'
const PROVENANCE_HEAD = 'Procedência da medida nas linhas:'
const PROVENANCE_LINE = 'com medida da linha'
const PROVENANCE_CONFIGURATION = 'herdando a medida da configuração'
const MEASURE_LINE_LABEL = 'medida da linha'
const MEASURE_CONFIGURATION_LABEL = 'medida da configuração'
const PREVIEW_STALE_NOTE =
  'Esta simulação é de uma seleção anterior: complete os campos para simular de novo.'
const ITEM_BLOCKED_ADD =
  'Inclusão indisponível: a simulação desta seleção não conseguiu calcular o custo.'
const ITEM_KEPT_DRAFT =
  'O rascunho continua aberto e a seleção foi mantida: nada foi gravado. '
  + 'Corrija o motivo acima e inclua de novo.'
const ITEM_RETRY = 'Tentar incluir de novo'
const STATUS_DRAFT = 'Rascunho'
const STATUS_DISCARDED = 'Descartado'
const EMPTY_VALUE = '—'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/** Credencial nunca vai para a evidência: só o suficiente para auditá-la. */
const redactEmail = (address) => {
  const [local, domain] = String(address).split('@')
  const head = local.slice(0, 1)

  return `${head}${'*'.repeat(Math.max(local.length - 1, 1))}@${domain ?? ''}`
}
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
const requests = []
const requestIndex = new Map()
let currentStep = null
/**
 * Rede observada. `Network` dá o **status** de cada resposta (inclusive as
 * injetadas) e o corpo do `POST /preview`, que é a prova do que a tela pediu.
 */
listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params

    requestIndex.set(requestId, {
      method: request.method,
      url: request.url,
      step: currentStep,
      postData: request.postData ?? null,
    })

    return
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (!entry) return
    entry.status = message.params.response.status
    return
  }

  if (message.method === 'Network.loadingFinished') {
    const entry = requestIndex.get(message.params.requestId)
    if (!entry) return
    requests.push(entry)
    responses.push({ ...entry })
    return
  }

  if (message.method === 'Network.loadingFailed') {
    const entry = requestIndex.get(message.params.requestId)
    if (!entry) return
    entry.failure = message.params.errorText ?? 'failed'
    entry.aborted = message.params.canceled === true
    requests.push(entry)
    requestIndex.delete(message.params.requestId)
    return
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: message.params.args
        .map((arg) => arg.value ?? arg.description ?? arg.type)
        .join(' ')
        .slice(0, 500),
    })
    return
  }

  if (message.method === 'Runtime.exceptionThrown') {
    consoleErrors.push({
      step: currentStep,
      text: String(message.params.exceptionDetails?.text ?? 'exception').slice(0, 500),
    })
  }
})

await send('Page.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId)
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__gprosErrors = [];
    window.addEventListener('unhandledrejection', (event) => {
      window.__gprosErrors.push(String(event.reason && event.reason.message || event.reason));
    });
  `,
}, sessionId)

async function evaluate(expression) {
  const outcome = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  }, sessionId)

  if (outcome.exceptionDetails) {
    throw new Error(`evaluate falhou: ${outcome.exceptionDetails.text} :: ${expression.slice(0, 160)}`)
  }

  return outcome.result?.value ?? null
}

/** Espera a expressão devolver `truthy`; devolve `null` no estouro. */
async function waitUntil(expression, { timeout = 20000, interval = 100 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    const value = await evaluate(expression)
    if (value) return value
    await sleep(interval)
  }

  return null
}

const result = {
  driver: 'gpros-pacote1b-qa.mjs',
  baseUrl: BASE_URL,
  startedAt: new Date().toISOString(),
  operator: redactEmail(email),
  steps: {},
  checks: [],
}

function record(id, passed, payload = {}) {
  result.checks.push({ id, passed: passed === true, ...payload })

  return passed === true
}

async function capture(name) {
  try {
    const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
    writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  } catch (error) {
    consoleErrors.push({ step: currentStep, text: `captura falhou: ${error.message}` })
  }
}

/**
 * O corpo de `POST /auth/login` carrega a senha em claro; a evidência guarda a
 * forma do corpo e nunca a credencial.
 */
function redactPostData(entry) {
  if (entry.postData === null || entry.postData === undefined) return null
  if (!/\/auth\/login$/.test(entry.url)) return entry.postData

  const parsed = parseBody(entry.postData)

  if (parsed === null) return '***'

  return JSON.stringify({
    ...parsed,
    email: typeof parsed.email === 'string' ? redactEmail(parsed.email) : parsed.email,
    password: '***',
  })
}

function writeReport() {
  const failed = result.checks.filter((check) => !check.passed)
  const report = {
    ...result,
    finishedAt: new Date().toISOString(),
    credential: { email: redactEmail(email), password: '***' },
    totals: {
      checks: result.checks.length,
      passed: result.checks.length - failed.length,
      failed: failed.length,
    },
    consoleErrors,
    requests: requests.map((entry) => ({
      method: entry.method,
      url: entry.url.replace(BASE_URL, ''),
      status: entry.status ?? null,
      step: entry.step,
      aborted: entry.aborted === true,
      postData: redactPostData(entry),
    })),
  }

  writeFileSync(join(OUT_DIR, 'pacote1b-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

  return report
}

const timeline = []
const mark = (key) => {
  timeline.push({ key, at: Date.now() })
  result.steps[key] = timeline.find((entry) => entry.key === key).at
}
/* -------------------------------------------------------------------------
 * Interceptação das respostas que o roteiro controla
 * ---------------------------------------------------------------------- */
const handlers = {
  preview: null,
  quote: null,
  item: null,
  snapshot: null,
}

const paused = []
let previewDelayMs = 0
let fulfillFailures = 0

async function fulfill(requestId, status, payload) {
  try {
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: status,
      responseHeaders: [
        { name: 'Content-Type', value: 'application/json; charset=utf-8' },
      ],
      body: Buffer.from(JSON.stringify(payload)).toString('base64'),
    }, sessionId)
  } catch {
    // A tela abortou a requisição antes da resposta voluntariamente: é o
    // comportamento esperado da rajada (o `POST` velho é cancelado).
    fulfillFailures += 1
  }
}

async function continueRequest(requestId) {
  try {
    await send('Fetch.continueRequest', { requestId }, sessionId)
  } catch {
    fulfillFailures += 1
  }
}

function parseBody(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return null

  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

async function handlePaused(params) {
  const requestId = params.requestId
  const method = String(params.request.method ?? 'GET').toUpperCase()
  const pathname = new URL(params.request.url).pathname
  const body = parseBody(params.request.postData)

  const entry = {
    step: currentStep,
    method,
    pathname,
    url: params.request.url.replace(BASE_URL, ''),
    body,
    decision: 'continue',
  }

  paused.push(entry)

  if (pathname.endsWith('/commercial/quotes/preview')) {
    if (typeof handlers.preview !== 'function') {
      await continueRequest(requestId)
      return
    }

    entry.decision = 'preview-injetada'
    const status = handlers.preview(body)?.status ?? 200
    const delay = previewDelayMs

    previewDelayMs = 0

    if (delay > 0) await sleep(delay)

    await fulfill(requestId, status, handlers.preview(body)?.payload ?? {})
    return
  }

  if (/\/commercial\/quotes\/\d+\/items$/.test(pathname)) {
    if (typeof handlers.item !== 'function') {
      await continueRequest(requestId)
      return
    }

    entry.decision = 'item-injetado'
    const injected = handlers.item(body)
    await fulfill(requestId, injected.status, injected.payload)
    return
  }

  if (/\/commercial\/quotes\/\d+$/.test(pathname) && method === 'GET') {
    if (typeof handlers.quote !== 'function') {
      await continueRequest(requestId)
      return
    }

    entry.decision = 'orcamento-injetado'
    await fulfill(requestId, 200, handlers.quote())
    return
  }

  if (/\/commercial\/cost-snapshots\/\d+$/.test(pathname)) {
    if (typeof handlers.snapshot !== 'function') {
      await continueRequest(requestId)
      return
    }

    entry.decision = 'snapshot-injetado'
    const injected = handlers.snapshot(pathname)
    await fulfill(requestId, injected.status ?? 200, injected.payload)
    return
  }

  await continueRequest(requestId)
}

listeners.push((message) => {
  if (message.sessionId !== sessionId) return
  if (message.method !== 'Fetch.requestPaused') return
  void handlePaused(message.params)
})

await send('Fetch.enable', {
  patterns: [
    { urlPattern: '*commercial/quotes*', requestStage: 'Request' },
    { urlPattern: '*commercial/cost-snapshots*', requestStage: 'Request' },
  ],
}, sessionId)

/* -------------------------------------------------------------------------
 * Ajudantes de tela
 * ---------------------------------------------------------------------- */
const setInputValue = (selector, value) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`)

const click = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return false;
  el.click();
  return true;
})()`)

const textOf = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el ? el.textContent.trim() : null;
})()`)

const exists = (selector) => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)

/**
 * `SearchableSelect` só abre por clique no gatilho e escolhe por clique na
 * opção (`role="option"`, id `{campo}-listbox-option-{valor}`) — é o caminho
 * real do operador, sem atalho de estado do React.
 */
async function pickOption(fieldId, value) {
  await click(`#${fieldId}`)
  await waitUntil(`!!document.querySelector('#${fieldId}-listbox-option-${value}')`, { timeout: 5000 })
  const picked = await click(`#${fieldId}-listbox-option-${value}`)
  await sleep(250)

  return picked
}

async function api(path) {
  const response = await evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const response = await fetch(${JSON.stringify(path)}, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  })()`)

  return response
}
/* -------------------------------------------------------------------------
 * Login real
 * ---------------------------------------------------------------------- */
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
  await setInputValue('#email', email)
  await setInputValue('#password', password)
  await sleep(700)

  return evaluate(LOGIN_FIELDS)
}

const submitLogin = () => evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

let loginFields = null
let loginAttempts = 0

for (let attempt = 1; attempt <= 6; attempt += 1) {
  loginAttempts = attempt
  loginFields = await fillLoginForm()
  if (loginFields?.email === email && loginFields?.passwordLength === password.length) break
}

await submitLogin()

const AUTH_PROBE = '/api/v1/auth/me'

/** Sessão utilizável = `GET /auth/me` 200 com o token que a tela guardou. */
async function sessionIsLive() {
  const probe = await api(AUTH_PROBE)

  return probe.status === 200
}

/*
 * O token aparecer em `localStorage` **não** prova login: se a submissão cair
 * antes da hidratação, a tela guarda um valor inútil (`"null"`) e todo pedido
 * seguinte volta `401`. A sessão só é dada por boa quando `/auth/me` responde
 * `200`; até lá o formulário é reenviado.
 */
let hasToken = false
let loginRounds = 0

for (let round = 1; round <= 3 && !hasToken; round += 1) {
  loginRounds = round
  await submitLogin()
  await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })

  for (let attempt = 1; attempt <= 20 && !hasToken; attempt += 1) {
    hasToken = await sessionIsLive()
    if (!hasToken) await sleep(500)
  }

  if (!hasToken) {
    loginFields = await fillLoginForm()
  }
}

/*
 * O redirecionamento é a prova visível de que o login foi aceito pela tela; a
 * espera é curta e o resultado vai para a evidência (não derruba o roteiro, que
 * segue navegando explicitamente para `/orcamentos` logo depois).
 */
const redirectedAfterLogin = await waitUntil('location.pathname !== "/login"', { timeout: 20000 })

const loggedIn = await evaluate(`(() => {
  const raw = localStorage.getItem('gpros_token');
  return {
    pathname: location.pathname,
    hasToken: !!raw,
    tokenLength: raw === null ? 0 : raw.length,
    tokenIsNullString: raw === 'null',
  };
})()`)

/* -------------------------------------------------------------------------
 * Expectativa vinda da API real (nada é criado aqui)
 * ---------------------------------------------------------------------- */
currentStep = 'api-expectativa'

const policiesResponse = await api('/api/v1/commercial/pricing-policies?per_page=100')
const policies = policiesResponse.body?.data ?? []
const publishedPolicy = policies.find((policy) => policy.latest_version !== null && policy.latest_version !== undefined) ?? null
const unpublishedPolicy = policies.find((policy) => policy.latest_version === null || policy.latest_version === undefined) ?? null

/*
 * `exclude_archived` é booleano no `boolean` do Laravel: `1`/`0` (o serviço do
 * frontend envia `1`); `true` em texto devolve `422` e devolveria zero linhas
 * ao roteiro por um erro de contrato, não por ausência de dado.
 */
const configurationsResponse = await api('/api/v1/commercial/configurations?per_page=100&exclude_archived=1&page=1')
const configurations = (configurationsResponse.body?.data ?? []).filter((entry) => entry.status !== 'archived')
const targetConfiguration = configurations[0] ?? null

const baselineResponse = await api('/api/v1/commercial/quotes?status=draft&per_page=100&page=1')
const baselineDrafts = baselineResponse.body?.meta?.total ?? (baselineResponse.body?.data ?? []).length

record('V0.login-e-expectativa', loggedIn.hasToken === true && publishedPolicy !== null && targetConfiguration !== null, {
  pathnameAposLogin: loggedIn.pathname,
  redirecionouAposLogin: redirectedAfterLogin === true,
  hasToken: loggedIn.hasToken,
  tokenLength: loggedIn.tokenLength,
  tokenIsNullString: loggedIn.tokenIsNullString,
  rodadasDeLogin: loginRounds,
  camposDoLogin: { emailConfere: loginFields?.email === email, tentativasDePreenchimento: loginAttempts },
  policiesStatus: policiesResponse.status,
  policies: policies.length,
  politicaEsperada: publishedPolicy === null
    ? null
    : { id: publishedPolicy.id, name: publishedPolicy.name, versao: publishedPolicy.latest_version.version },
  politicaSemVersaoPublicada: unpublishedPolicy === null ? null : unpublishedPolicy.name,
  configurationsStatus: configurationsResponse.status,
  configuracoes: configurations.length,
  configuracaoAlvo: targetConfiguration === null
    ? null
    : { id: targetConfiguration.id, catalogItemId: targetConfiguration.catalog_item?.id ?? null },
  rascunhosAntes: baselineDrafts,
})

if (loggedIn.hasToken !== true) {
  writeReport()
  throw new Error('Login não ficou utilizável: /auth/me não respondeu 200 com o token da tela.')
}

/* -------------------------------------------------------------------------
 * 1) Abrir um rascunho real (o único dado criado; descartado no fim)
 * ---------------------------------------------------------------------- */
currentStep = 'abrir-rascunho'

await send('Page.navigate', { url: `${BASE_URL}/orcamentos` }, sessionId)
await waitUntil('!!document.querySelector("#quote-open-submit")', { timeout: 60000 })

const customersResponse = await api('/api/v1/customers?status=active&per_page=100')
const customers = customersResponse.body?.data ?? []
const targetCustomer = customers[0] ?? null

if (targetCustomer === null) {
  record('V1.rascunho-aberto', false, {
    motivo: 'nenhum cliente ativo disponível para abrir o rascunho',
    customersStatus: customersResponse.status,
  })
  writeReport()
  throw new Error('Sem cliente ativo: impossível abrir um rascunho para a verificação.')
}

const customersReady = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-customer');
    return el !== null && el.disabled === false;
  })()`,
  { timeout: 30000 },
)

await pickOption('quote-customer', targetCustomer.id)

const openedAt = Date.now()
await click('#quote-open-submit')

const panelReady = await waitUntil('!!document.querySelector("#quote-panel")', { timeout: 30000 })
const openDraftMs = Date.now() - openedAt

const quoteTitle = await textOf('#quote-panel-title')
const quoteId = Number(String(quoteTitle ?? '').replace(/\D+/g, '')) || null

const afterOpenResponse = await api('/api/v1/commercial/quotes?status=draft&per_page=100&page=1')
const draftsDuring = afterOpenResponse.body?.meta?.total ?? (afterOpenResponse.body?.data ?? []).length

record('V1.rascunho-aberto', panelReady === true && quoteId !== null && draftsDuring === baselineDrafts + 1, {
  clientesAtivos: customers.length,
  clienteEscolhido: targetCustomer === null ? null : { id: targetCustomer.id, name: targetCustomer.name ?? null },
  clienteSelecionavel: customersReady !== null,
  tituloDoPainel: quoteTitle,
  orcamentoId: quoteId,
  aberturaMs: openDraftMs,
  rascunhosDurante: draftsDuring,
  rascunhosAntes: baselineDrafts,
})

if (quoteId === null) {
  writeReport()
  throw new Error('Rascunho não identificado: sem id, o roteiro não prossegue.')
}

/* -------------------------------------------------------------------------
 * 2) (b) Política pré-selecionada — primeira com versão publicada
 * ---------------------------------------------------------------------- */
currentStep = 'b-politica'

const policyTriggerReady = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-item-policy');
    return el !== null && el.textContent.trim().length > 0;
  })()`,
  { timeout: 30000 },
)

const policyTriggerText = await textOf('#quote-item-policy')
const expectedPolicyText = publishedPolicy === null
  ? null
  : `${publishedPolicy.name}${publishedPolicy.latest_version === null ? '' : `v${publishedPolicy.latest_version.version}`}`

record('V2.politica-pre-selecionada', policyTriggerReady === true
  && policyTriggerText !== null
  && publishedPolicy !== null
  && policyTriggerText.startsWith(publishedPolicy.name)
  && policyTriggerText.includes(`v${publishedPolicy.latest_version.version}`), {
  textoDoSeletor: policyTriggerText,
  esperado: expectedPolicyText,
  politicaSemVersaoPublicada: unpublishedPolicy === null ? null : unpublishedPolicy.name,
  naoPreSelecionouPoliticaSemVersao: unpublishedPolicy === null || policyTriggerText === null
    ? true
    : !policyTriggerText.startsWith(unpublishedPolicy.name),
  seletorHabilitado: await evaluate(
    '(() => { const el = document.querySelector("#quote-item-policy"); return el !== null && el.disabled === false; })()',
  ),
})

await capture('01-politica-pre-selecionada.png')
/* -------------------------------------------------------------------------
 * 3) (a) Procedência da medida — orçamento misto e orçamento homogêneo
 * ---------------------------------------------------------------------- */
currentStep = 'a-procedencia'

const measureRow = (overrides) => ({
  id: 9101,
  catalog_item_id: 1,
  quote_item_configuration_id: 11,
  quote_item_cost_snapshot_id: 9001,
  quote_item_price_snapshot_id: 9002,
  quantity: '10.0000',
  width_m: null,
  height_m: null,
  area_m2: null,
  measure_source: 'configuration',
  cost_hash: null,
  price_hash: null,
  pricing_policy_version_id: null,
  markup_percent: null,
  markup_source: null,
  total_price: null,
  unit_price: null,
  commercial_unit_price: null,
  cost_created_at: '2026-12-02T10:00:00.000000Z',
  cost_calculated_at: '2026-12-02T10:00:00.000000Z',
  price_calculated_at: '2026-12-02T10:00:00.000000Z',
  ...overrides,
})

const LINE_ROW = measureRow({
  id: 9101,
  quote_item_configuration_id: 11,
  quote_item_cost_snapshot_id: 9001,
  quote_item_price_snapshot_id: 9002,
  width_m: '0.9000',
  height_m: '0.5000',
  area_m2: '0.4500',
  measure_source: 'line',
})

const CONFIGURATION_ROW = measureRow({
  id: 9102,
  quote_item_configuration_id: 12,
  quote_item_cost_snapshot_id: 9003,
  quote_item_price_snapshot_id: 9004,
  width_m: '1.2000',
  height_m: '2.0000',
  area_m2: '2.4000',
  measure_source: 'configuration',
})

const injectedQuote = (rows) => ({
  data: {
    id: quoteId,
    customer_id: targetCustomer.id,
    status: 'draft',
    currency: 'BRL',
    subtotal: '0.00',
    total: '0.00',
    created_at: '2026-12-02T10:00:00.000000Z',
    updated_at: '2026-12-02T10:00:00.000000Z',
    items: rows,
  },
})

handlers.snapshot = () => ({
  payload: { data: { result: { totals: { total: '10.0000', unit_cost: '1.0000' } } } },
})

const readProvenance = async () => ({
  note: await textOf('#quote-measure-provenance'),
  sources: await evaluate(
    `[...document.querySelectorAll('#quote-items [data-measure-source]')]
      .map((el) => el.getAttribute('data-measure-source'))`,
  ),
  cells: await evaluate(
    `[...document.querySelectorAll('#quote-items [data-measure-source]')]
      .map((el) => el.textContent.trim())`,
  ),
})

handlers.quote = () => injectedQuote([LINE_ROW, CONFIGURATION_ROW])
await click('#quote-page-reload')

const mixedReady = await waitUntil('!!document.querySelector("#quote-measure-provenance")', { timeout: 20000 })
const mixed = await readProvenance()
const mixedExpected = `${PROVENANCE_MIXED} ${PROVENANCE_HEAD} 1 ${PROVENANCE_LINE} · 1 ${PROVENANCE_CONFIGURATION}.`

record('V3.procedencia-mista', mixedReady === true
  && mixed.note === mixedExpected
  && Array.isArray(mixed.sources)
  && mixed.sources.length === 2
  && mixed.sources[0] === 'line'
  && mixed.sources[1] === 'configuration'
  && mixed.cells.some((cell) => cell.includes('0,9 × 0,5 m') && cell.includes('0,45 m²') && cell.includes(MEASURE_LINE_LABEL))
  && mixed.cells.some((cell) => cell.includes('1,2 × 2 m') && cell.includes('2,4 m²') && cell.includes(MEASURE_CONFIGURATION_LABEL)), {
  nota: mixed.note,
  notaEsperada: mixedExpected,
  origens: mixed.sources,
  celulas: mixed.cells,
})

await capture('02-procedencia-mista.png')

handlers.quote = () => injectedQuote([
  { ...CONFIGURATION_ROW, id: 9102 },
  { ...CONFIGURATION_ROW, id: 9103, quote_item_configuration_id: 13, quote_item_cost_snapshot_id: 9005, quote_item_price_snapshot_id: 9006 },
])
await click('#quote-page-reload')

await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-measure-provenance');
    return el !== null && !el.textContent.includes(${JSON.stringify(PROVENANCE_MIXED)});
  })()`,
  { timeout: 20000 },
)

const homogeneous = await readProvenance()
const homogeneousExpected = `${PROVENANCE_HEAD} 2 ${PROVENANCE_CONFIGURATION}.`

record('V4.procedencia-homogenea', homogeneous.note === homogeneousExpected
  && Array.isArray(homogeneous.sources)
  && homogeneous.sources.length === 2
  && homogeneous.sources.every((source) => source === 'configuration'), {
  nota: homogeneous.note,
  notaEsperada: homogeneousExpected,
  origens: homogeneous.sources,
})

await capture('03-procedencia-homogenea.png')

handlers.quote = null
handlers.snapshot = null
/* -------------------------------------------------------------------------
 * 4) (c) Custo bloqueado na seleção atual — inclusão desabilitada com motivo
 * ---------------------------------------------------------------------- */
currentStep = 'c-bloqueado'

const BLOCKER_ZERO_COST = 'O material M1 está sem custo de referência.'
const BLOCKER_RESOURCE_ZERO = 'O recurso preparação está sem custo fixo informado.'

const blockedPreview = (body) => ({
  status: 200,
  payload: {
    data: {
      configuration_id: Number(body?.quote_item_configuration_id ?? 0) || targetConfiguration.id,
      catalog_item_id: Number(body?.catalog_item_id ?? 0) || 1,
      technical_sheet_id: null,
      technical_sheet_version_id: null,
      quantity: body?.quantity ?? null,
      persisted: false,
      cost: {
        ready: false,
        status: 'blocked',
        blockers: [
          { code: 'material.zero_cost', message: BLOCKER_ZERO_COST, path: 'materials.0' },
          { code: 'stage.resource_zero_cost', message: BLOCKER_RESOURCE_ZERO, path: 'stages.0.resources.0' },
        ],
        total: null,
        unit_cost: null,
        calculated_at: null,
      },
      price: null,
    },
  },
})

handlers.preview = blockedPreview

const configurationReady = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-item-configuration');
    return el !== null && el.disabled === false;
  })()`,
  { timeout: 30000 },
)

await pickOption('quote-item-configuration', targetConfiguration.id)

const configurationTriggerText = await textOf('#quote-item-configuration')
const targetCatalogName = targetConfiguration.catalog_item?.name ?? null

await setInputValue('#quote-item-quantity', '1000')
const blockedAppeared = await waitUntil('!!document.querySelector("#quote-item-blocked")', { timeout: 20000 })
const blockedReasonsText = await textOf('#quote-item-blocked-reasons')
const blockedReasonsExpected =
  `${BLOCKER_ZERO_COST} (material.zero_cost); ${BLOCKER_RESOURCE_ZERO} (stage.resource_zero_cost)`
const blockedListCount = await evaluate('document.querySelectorAll("#quote-preview-blockers li").length')
const blockedSubmit = await evaluate(`(() => {
  const el = document.querySelector('#quote-item-submit');
  return el === null ? null : { disabled: el.disabled, title: el.getAttribute('title') };
})()`)
const blockedPreviewSubmit = await evaluate(`(() => {
  const el = document.querySelector('#quote-preview-submit');
  return el === null ? null : { disabled: el.disabled };
})()`)
const blockedPriceTotal = await textOf('#quote-preview-price-total')
const blockedStale = await exists('#quote-preview-stale')

record('V5.custo-bloqueado-barra-inclusao', blockedAppeared === true
  && blockedReasonsText === blockedReasonsExpected
  && blockedListCount === 2
  && blockedSubmit?.disabled === true
  && blockedSubmit?.title === ITEM_BLOCKED_ADD
  && blockedPreviewSubmit?.disabled === false
  && blockedPriceTotal === EMPTY_VALUE
  && blockedStale === false
  && configurationTriggerText !== null
  && (targetCatalogName === null || configurationTriggerText.startsWith(targetCatalogName)), {
  configuracaoSelecionavel: configurationReady !== null,
  textoDaConfiguracao: configurationTriggerText,
  motivos: blockedReasonsText,
  motivosEsperados: blockedReasonsExpected,
  bloqueiosNaSimulacao: blockedListCount,
  botaoIncluir: blockedSubmit,
  botaoSimular: blockedPreviewSubmit,
  precoTotal: blockedPriceTotal,
  avisoDeSimulacaoAnterior: blockedStale,
})

await capture('04-custo-bloqueado.png')
/* -------------------------------------------------------------------------
 * 5) (e) Simulação automática — rajada, resposta atrasada e resultado velho
 * ---------------------------------------------------------------------- */
const publishedVersionId = publishedPolicy.latest_version.id

const readyPreview = (body) => ({
  status: 200,
  payload: {
    data: {
      configuration_id: Number(body?.quote_item_configuration_id ?? 0) || targetConfiguration.id,
      catalog_item_id: Number(body?.catalog_item_id ?? 0) || 1,
      technical_sheet_id: 41,
      technical_sheet_version_id: 77,
      quantity: body?.quantity ?? null,
      persisted: false,
      cost: {
        ready: true,
        status: 'ready',
        blockers: [],
        total: '1238.1000',
        unit_cost: '1.2381',
        calculated_at: '2026-12-02T10:00:00.000000Z',
      },
      price: {
        pricing_policy_version_id: publishedVersionId,
        pricing_policy_version: publishedPolicy.latest_version.version,
        markup_percent: '20.0000',
        markup_source: 'policy',
        total_price: '1485.72',
        unit_price: '1.4857',
        commercial_unit_price: '1.4857',
        base_quantity: '1000.0000',
        base_unit: 'un',
        commercial_factor: '1.0000',
        currency: 'BRL',
      },
    },
  },
})

currentStep = 'e-rajada'
handlers.preview = readyPreview

const burstStart = paused.length
const burstValues = ['300', '600', '900']

for (const value of burstValues) {
  await setInputValue('#quote-item-quantity', value)
  await sleep(120)
}

const lastKeystrokeAt = Date.now()
const burstRendered = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-preview-quantity');
    return el !== null && el.textContent.trim() === '900';
  })()`,
  { timeout: 15000 },
)
const burstLatencyMs = Date.now() - lastKeystrokeAt

await sleep(600)

const burstRequests = paused
  .slice(burstStart)
  .filter((entry) => entry.pathname.endsWith('/commercial/quotes/preview'))
const burstBodies = burstRequests.map((entry) => entry.body)
const burstBlockedGone = await exists('#quote-item-blocked')
const burstSubmit = await evaluate(`(() => {
  const el = document.querySelector('#quote-item-submit');
  return el === null ? null : { disabled: el.disabled, title: el.getAttribute('title') };
})()`)

record('V6.rajada-um-unico-pedido', burstRendered !== null
  && burstRequests.length === 1
  && burstBodies[0]?.quantity === '900'
  && burstBodies[0]?.pricing_policy_version_id === publishedVersionId
  && burstBlockedGone === false
  && burstSubmit?.disabled === false, {
  teclas: burstValues,
  pedidosDeSimulacao: burstRequests.length,
  corpos: burstBodies,
  quantidadeExibida: await textOf('#quote-preview-quantity'),
  latenciaAtePintar: burstLatencyMs,
  bloqueioSumiu: burstBlockedGone === false,
  botaoIncluir: burstSubmit,
  custoTotal: await textOf('#quote-preview-cost-total'),
  precoTotal: await textOf('#quote-preview-price-total'),
  markup: await textOf('#quote-preview-markup'),
  politicaDaSimulacao: await textOf('#quote-preview-policy'),
})

await capture('05-simulacao-pronta.png')
/* Resposta **atrasada** de uma seleção superada não pode pintar número velho. */
currentStep = 'e-resposta-atrasada'
handlers.preview = readyPreview
previewDelayMs = 900

const delayedStart = paused.length
await setInputValue('#quote-item-quantity', '1500')
await sleep(600)
await setInputValue('#quote-item-quantity', '1800')

const latestRendered = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-preview-quantity');
    return el !== null && el.textContent.trim() === '1.800';
  })()`,
  { timeout: 15000 },
)

await sleep(1400)

const delayedRequests = paused
  .slice(delayedStart)
  .filter((entry) => entry.pathname.endsWith('/commercial/quotes/preview'))
const abortedRequests = requests
  .slice(-40)
  .filter((entry) => entry.aborted === true)
  .map((entry) => entry.url.replace(BASE_URL, ''))

record('V7.resposta-atrasada-nao-pinta', latestRendered !== null
  && delayedRequests.length >= 1
  && (await exists('#quote-preview-error')) === false, {
  quantidadeFinal: await textOf('#quote-preview-quantity'),
  pedidosDaSegundaFase: delayedRequests.map((entry) => entry.body?.quantity ?? null),
  pedidosCancelados: abortedRequests,
  erroNaTela: await textOf('#quote-preview-error'),
})

/* Resultado de **outra** seleção não bloqueia a inclusão. */
currentStep = 'e-resultado-velho'

await setInputValue('#quote-item-quantity', '')

const staleAppeared = await waitUntil('!!document.querySelector("#quote-preview-stale")', { timeout: 10000 })
const staleSubmit = await evaluate(`(() => {
  const el = document.querySelector('#quote-item-submit');
  return el === null ? null : { disabled: el.disabled };
})()`)
const staleBlocked = await exists('#quote-item-blocked')
const staleNote = await textOf('#quote-preview-stale')

record('V8.resultado-velho-nao-bloqueia', staleAppeared === true
  && staleNote === PREVIEW_STALE_NOTE
  && staleBlocked === false
  && staleSubmit?.disabled === false, {
  aviso: staleNote,
  avisoEsperado: PREVIEW_STALE_NOTE,
  bloqueioVisivel: staleBlocked,
  botaoIncluir: staleSubmit,
})

await capture('06-simulacao-anterior.png')

await setInputValue('#quote-item-quantity', '900')
await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-preview-quantity');
    const stale = document.querySelector('#quote-preview-stale');
    return el !== null && el.textContent.trim() === '900' && stale === null;
  })()`,
  { timeout: 15000 },
)
/* -------------------------------------------------------------------------
 * 6) (d) Falha do 2º passo — `422` na inclusão preserva rascunho e seleção
 * ---------------------------------------------------------------------- */
currentStep = 'd-falha-inclusao'

const ITEM_FAILURE_MESSAGE = 'O custo da configuração está bloqueado: material sem custo.'
const ITEM_FAILURE_CODE = 'material.zero_cost'

handlers.item = () => ({
  status: 422,
  payload: {
    message: ITEM_FAILURE_MESSAGE,
    code: ITEM_FAILURE_CODE,
    errors: { quantity: ['O custo está bloqueado.'] },
  },
})

const itemPostsBefore = paused.filter((entry) => entry.pathname.endsWith('/items')).length

await click('#quote-item-submit')

const keptDraftAppeared = await waitUntil('!!document.querySelector("#quote-item-kept-draft")', { timeout: 20000 })
const itemErrorText = await textOf('#quote-item-error')
const keptDraftText = await textOf('#quote-item-kept-draft')
const retryLabel = await textOf('#quote-item-submit')
const quantityAfterFailure = await evaluate('document.querySelector("#quote-item-quantity").value')
const configurationAfterFailure = await textOf('#quote-item-configuration')
const panelAfterFailure = await exists('#quote-panel')
const restrictedAfterFailure = await exists('#quote-restricted')
const statusAfterFailure = await textOf('#quote-status')
const itemPostsAfter = paused.filter((entry) => entry.pathname.endsWith('/items')).length
const lastItemBody = paused.filter((entry) => entry.pathname.endsWith('/items')).at(-1)?.body ?? null

record('V9.falha-nao-descarta-rascunho', keptDraftAppeared === true
  && itemErrorText !== null
  && itemErrorText.includes(ITEM_FAILURE_MESSAGE)
  && itemErrorText.includes(ITEM_FAILURE_CODE)
  && keptDraftText === ITEM_KEPT_DRAFT
  && retryLabel !== null
  && retryLabel.includes(ITEM_RETRY)
  && quantityAfterFailure === '900'
  && configurationAfterFailure === configurationTriggerText
  && panelAfterFailure === true
  && restrictedAfterFailure === false
  && statusAfterFailure === STATUS_DRAFT
  && itemPostsAfter === itemPostsBefore + 1
  && lastItemBody?.quantity === '900'
  && lastItemBody?.pricing_policy_version_id === publishedVersionId, {
  erroNaTela: itemErrorText,
  avisoDeRascunhoMantido: keptDraftText,
  avisoEsperado: ITEM_KEPT_DRAFT,
  rotuloDoBotao: retryLabel,
  quantidadeMantida: quantityAfterFailure,
  configuracaoMantida: configurationAfterFailure === configurationTriggerText,
  painelVisivel: panelAfterFailure,
  telaRestrita: restrictedAfterFailure,
  situacao: statusAfterFailure,
  inclusoesEnviadas: itemPostsAfter,
  corpoDaInclusao: lastItemBody,
})

await capture('07-falha-inclusao.png')

/* -------------------------------------------------------------------------
 * 7) Encerramento — descartar o rascunho de teste e conferir a contagem
 * ---------------------------------------------------------------------- */
currentStep = 'descartar-rascunho'

const discardStartedAt = Date.now()
await click('#quote-discard')

const confirmingAppeared = await waitUntil('!!document.querySelector("#quote-discard-confirm")', { timeout: 10000 })
await click('#quote-discard-confirm')

const discardedRendered = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-status');
    return el !== null && el.textContent.trim() === ${JSON.stringify(STATUS_DISCARDED)};
  })()`,
  { timeout: 30000 },
)
const discardMs = Date.now() - discardStartedAt

await sleep(500)

const afterDiscardResponse = await api('/api/v1/commercial/quotes?status=draft&per_page=100&page=1')
const draftsAfter = afterDiscardResponse.body?.meta?.total ?? (afterDiscardResponse.body?.data ?? []).length
const discardButtonGone = await exists('#quote-discard')
const discardRequests = requests.filter((entry) => entry.method === 'PATCH' && entry.url.includes('/discard'))

record('V10.descarte-do-rascunho', confirmingAppeared === true
  && discardedRendered !== null
  && draftsAfter === baselineDrafts
  && discardButtonGone === false
  && discardRequests.length === 1
  && discardRequests[0].status === 200, {
  confirmacaoEmDoisPassos: confirmingAppeared === true,
  situacaoFinal: await textOf('#quote-status'),
  rascunhosAntes: baselineDrafts,
  rascunhosDurante: draftsDuring,
  rascunhosDepois: draftsAfter,
  botaoDescartarSumiu: discardButtonGone === false,
  descarteMs: discardMs,
  pedidoDeDescarte: discardRequests.map((entry) => ({ url: entry.url.replace(BASE_URL, ''), status: entry.status })),
})
/* -------------------------------------------------------------------------
 * 8) Higiene — nenhuma escrita fora do roteiro, nenhum erro inesperado
 * ---------------------------------------------------------------------- */
currentStep = 'higiene'

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']
const unsafeCalls = requests
  .filter((entry) => !SAFE_METHODS.includes(entry.method))
  .filter((entry) => !entry.url.includes('/auth/login'))
  .map((entry) => ({ method: entry.method, url: entry.url.replace(BASE_URL, ''), status: entry.status ?? null }))

const allowedWrite = (call) => {
  if (call.method === 'POST' && call.url.endsWith('/commercial/quotes')) return true
  if (call.method === 'POST' && call.url.endsWith('/commercial/quotes/preview')) return true
  if (call.method === 'POST' && /\/commercial\/quotes\/\d+\/items$/.test(call.url)) return true
  if (call.method === 'PATCH' && /\/commercial\/quotes\/\d+\/discard$/.test(call.url)) return true

  return false
}

const unexpectedWrites = unsafeCalls.filter((call) => !allowedWrite(call))

/*
 * Cancelamento do agendador (`AbortController`) aparece como falha de rede no
 * console: é o comportamento esperado da corrida, não erro da tela. Só isso é
 * classificado como ruído; qualquer outro erro de console é inesperado.
 */
const expectedConsoleNoise = (entry) =>
  /net::ERR_FAILED|Failed to load resource/i.test(entry.text)
const unexpectedConsole = consoleErrors.filter((entry) => !expectedConsoleNoise(entry))
const abortNoise = consoleErrors.filter(expectedConsoleNoise)

const unhandledRejections = await evaluate('Array.isArray(window.__gprosErrors) ? window.__gprosErrors : []')
const previewErrorAtEnd = await exists('#quote-preview-error')

record('V11.higiene', unexpectedWrites.length === 0
  && unexpectedConsole.length === 0
  && Array.isArray(unhandledRejections)
  && unhandledRejections.length === 0
  && previewErrorAtEnd === false, {
  metodosNaoSeguros: unsafeCalls.length,
  escritasEsperadas: unsafeCalls.filter(allowedWrite),
  escritasInesperadas: unexpectedWrites,
  pedidosDeSimulacao: paused.filter((entry) => entry.pathname.endsWith('/preview')).length,
  respostasInjetadasQueFalharam: fulfillFailures,
  pedidoCanceladoPeloAgendador: abortNoise.length,
  errosDeConsoleInesperados: unexpectedConsole,
  promessasNaoTratadas: unhandledRejections,
  alertaDeSimulacaoNoFim: previewErrorAtEnd,
})

const report = writeReport()

for (const check of report.checks) {
  const marker = check.passed ? 'OK  ' : 'FALHA'
  console.log(`${marker} ${check.id}`)
}

console.log(
  `\n${report.totals.passed}/${report.totals.checks} verificações aprovadas · `
  + `${report.totals.failed} falha(s) · ${report.requests.length} requisições observadas`,
)
console.log(`relatório: ${join(OUT_DIR, 'pacote1b-qa.json')}`)

await send('Browser.close', {}).catch(() => {})
socket.close()
chrome.kill('SIGTERM')

process.exit(report.totals.failed === 0 ? 0 : 1)
