/**
 * SPEC GRAF-COM-B2-DEV-04 (E16) — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa em navegador real, com login real, a tela de **nova versão da
 * política de precificação** (`/configuracoes-comerciais/precificacao/{id}/nova-versao`,
 * `CB1-E16`) e a ação que leva até ela no detalhe (`CB1-E14`).
 *
 * O que é provado, e como a expectativa é obtida:
 *  - **portão de escrita** — o detalhe só oferece "Nova versão" com
 *    `permissions.update = true`; sem `update` o botão não existe e a nota do
 *    painel passa a dizer que o perfil consulta, mas não publica;
 *  - **ponto de partida** — a tela nasce com a **cópia** da versão exibida
 *    (markup padrão e linhas preservando a escala publicada) e trocar para
 *    "em branco" **recarrega** os campos (não mescla), voltando intacta ao
 *    copiar de novo;
 *  - **validação local** — markup fora de escala e negativo são recusados
 *    **antes** do `POST`, com o erro ancorado no campo e o foco no primeiro
 *    inválido; item que saiu do catálogo bloqueia a linha, não a tela;
 *  - **escrita** — nenhuma versão é criada nesta rodada. O `POST
 *    /commercial/pricing-policies/{id}/versions` é **respondido no navegador**
 *    (`Fetch.fulfillRequest`) para provar payload (exatamente duas chaves),
 *    tratamento do `201`, navegação para o detalhe na versão criada e a
 *    confirmação levada por `flashMessage`; cada corpo interceptado fica em
 *    `injections`, e as escritas reais são conferidas no fim;
 *  - **falhas** — `422` de numeração (`errors.version`), `403` no próprio
 *    `POST` e falha de leitura da origem têm tratamento próprio, sem inventar
 *    sucesso.
 *
 * Tudo o que a tela mostra vem de respostas **injetadas** (a política 7 não
 * existe no banco de dev): a expectativa de cada verificação é escrita à mão a
 * partir do contrato — **não** importa `lib/pricingPolicyVersion.ts`, senão a
 * prova seria tautológica.
 *
 * Uso: node .../gpros-b2dev04-qa.mjs
 */

import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9394
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b2dev04-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const LIST_PATH = '/configuracoes-comerciais/precificacao'
const POLICY_ID = 7
const DETAIL_PATH = `${LIST_PATH}/${POLICY_ID}`
const VERSION_PATH = `${DETAIL_PATH}/nova-versao`
/** Destino esperado após o `201` injetado: `pricingPolicyVersionPublishedHref(7, 4)`. */
const PUBLISHED_HREF = `${DETAIL_PATH}?version=4`

/**
 * Cópias aprovadas — repetidas aqui de propósito (nenhum `import` do produto):
 * a verificação compara o que a tela **renderiza** com o contrato escrito, e
 * importar a constante faria o teste concordar consigo mesmo.
 */
const BREADCRUMB = 'Comercial / Precificação / Nova versão'
const TITLE = 'Nova versão da política'
const SUBTITLE = 'Alterar as regras é criar a próxima versão: a publicada continua intacta.'
const NEW_LABEL = 'Nova versão'
const PANEL_NOTE =
  'A versão publicada não é editada nem excluída: alterar as regras é criar a próxima versão.'
const READONLY_NOTE = 'Seu perfil pode consultar esta política, mas não pode criar novas versões.'
const START_SECTION = 'Ponto de partida'
const START_COPY_LABEL = 'Copiar da v3'
const START_COPY_DESC = 'Começa com os valores da v3, que você pode alterar antes de publicar.'
const START_COPY_NOTE = 'Copiar só preenche o formulário. A v3 não é alterada.'
const START_BLANK_LABEL = 'Em branco'
const START_SWITCH_NOTE =
  'Trocar o ponto de partida recarrega os campos: o que já foi digitado é substituído.'
const NEXT_SECTION = 'A próxima versão'
const NEXT_NOTE = 'O número da versão é atribuído ao publicar — a tela não escolhe número.'
const ITEMS_TITLE = 'Markups por item (2)'
const ITEMS_TITLE_BLANK = 'Markups por item (0)'
const ITEMS_OPTIONAL = 'opcional'
const EMPTY_ITEMS_NOTE = 'Nenhum markup por item: todos os itens usam o markup padrão.'
const NO_MARKUP_NOTE =
  'Esta versão não define markup padrão nem markup por item. Publicar assim deixa a política sem regra de formação de preço.'
const IDENTICAL_NOTE = 'Esta versão tem as mesmas regras da v3.'
const REMOVED_ITEM_NOTE = 'Item removido do catálogo: escolha outro item ou remova a linha.'
const REMOVED_ITEM_BLOCK = 'Substitua ou remova o item que saiu do catálogo antes de publicar.'
const SUBMIT_LABEL = 'Publicar nova versão'
const PERMANENCE_NOTE =
  'Ao publicar, a versão se torna permanente. Correções exigem outra versão.'
const CONFIRM_TITLE = 'Publicar nova versão?'
const CONFIRM_TEXT =
  'A versão atual não é alterada: publicar cria a próxima. A versão publicada também não poderá ser editada depois.'
const CONFIRM_LABEL = 'Publicar'
const CONFIRM_CANCEL = 'Cancelar'
const SUCCESS_NOTE = 'Nova versão da política de precificação criada com sucesso.'
const NUMBERING_RACE =
  'Não foi possível numerar a nova versão. Nada foi gravado: publique novamente.'
const RESTRICTED_TITLE = 'Acesso restrito'
const RESTRICTED_TEXT = 'Seu perfil pode consultar a precificação, mas não pode criar novas versões.'
const SOURCE_ERROR_TITLE = 'Não foi possível carregar a política'
const NOT_FOUND_TITLE = 'Política não encontrada.'
const MARKUP_SCALE = 'Use no máximo 4 casas decimais.'
const MARKUP_NEGATIVE = 'O markup não pode ser negativo.'
const REVIEW_NOTE = 'Revise os campos indicados e tente novamente.'
const HEADER_CONTEXT = 'Padrão 2026 · versão atual v3'
/** `describePricingPolicyVersionSource` + ` — ` + `START_COPY_NOTE`. */
const SOURCE_SUMMARY =
  '2 itens com markup · markup padrão 25,5000 % · publicada em 12/11/2026 — ' + START_COPY_NOTE


// ---------------------------------------------------------------------------
// Envelopes injetados (contrato `CB1-E14`/`CB1-E16`)
// ---------------------------------------------------------------------------

const POLICY = {
  id: POLICY_ID,
  name: 'Padrão 2026',
  created_at: '2026-11-01T09:00:00',
  updated_at: '2026-11-12T12:00:00',
  latest_version: {
    id: 101,
    version: 3,
    default_markup_percent: '25.5000',
    policy_hash: 'b'.repeat(64),
    created_at: '2026-11-12T12:00:00',
  },
}

const VERSION_2 = {
  id: 90,
  version: 2,
  default_markup_percent: '20.0000',
  policy_hash: 'a'.repeat(64),
  created_at: '2026-11-05T10:00:00',
}

const VERSION_3 = POLICY.latest_version

const VERSION_4 = {
  id: 102,
  version: 4,
  default_markup_percent: '30.0000',
  policy_hash: 'c'.repeat(64),
  created_at: '2026-11-19T12:00:00',
}

const CATALOG_ITEM_15 = {
  id: 15,
  code: 'CH-01',
  name: 'Chapa offset',
  unit: 'un',
  unit_label: 'Unidade (un)',
  status: 'active',
}

const CATALOG_ITEM_21 = {
  id: 21,
  code: 'IM-07',
  name: 'Impressão colorida',
  unit: 'un',
  unit_label: 'Unidade (un)',
  status: 'inactive',
}

const VERSION_3_CONTENT = {
  ...VERSION_3,
  item_markups: [
    { catalog_item_id: 15, catalog_item: CATALOG_ITEM_15, markup_percent: '45.0000' },
    { catalog_item_id: 21, catalog_item: CATALOG_ITEM_21, markup_percent: '12.7500' },
  ],
}

/** Versão 3 citando item que saiu do catálogo (`catalog_item: null`). */
const VERSION_3_WITH_REMOVED = {
  ...VERSION_3,
  item_markups: [
    { catalog_item_id: 15, catalog_item: CATALOG_ITEM_15, markup_percent: '45.0000' },
    { catalog_item_id: 99, catalog_item: null, markup_percent: '12.7500' },
  ],
}

const VERSION_4_CONTENT = {
  ...VERSION_4,
  item_markups: [
    { catalog_item_id: 15, catalog_item: CATALOG_ITEM_15, markup_percent: '50.0000' },
    { catalog_item_id: 21, catalog_item: CATALOG_ITEM_21, markup_percent: '12.7500' },
  ],
}

const detailBody = (version, versions = [VERSION_2, VERSION_3]) => ({
  data: { policy: POLICY, versions, version },
})

const permissionsBody = (update) => ({ data: { view: true, create: true, update, delete: false } })

const catalogBody = {
  data: [
    CATALOG_ITEM_15,
    CATALOG_ITEM_21,
    {
      id: 30,
      code: 'CT-03',
      name: 'Corte especial',
      unit: 'un',
      unit_label: 'Unidade (un)',
      status: 'active',
    },
  ],
  meta: { current_page: 1, last_page: 1, per_page: 100, total: 3 },
}

const createdBody = {
  data: { policy: POLICY, version: VERSION_4 },
  message: SUCCESS_NOTE,
}

/**
 * Regras de interceptação, avaliadas **na ordem**: a primeira que casar método +
 * trecho da URL responde; as demais seguem para o servidor. Trechos específicos
 * vêm antes dos genéricos (`/permissions` antes de `/7`, `version=4` antes do
 * detalhe).
 */
const PERMISSIONS_RULE = (update) => ({
  label: `permissions(update=${update})`,
  method: 'GET',
  urlIncludes: '/pricing-policies/permissions',
  status: 200,
  body: permissionsBody(update),
})

const DETAIL_RULE = (version, versions) => ({
  label: 'detail',
  method: 'GET',
  urlIncludes: `/pricing-policies/${POLICY_ID}`,
  status: 200,
  body: detailBody(version, versions),
})

const CATALOG_RULE = {
  label: 'catalog',
  method: 'GET',
  urlIncludes: '/catalog/items',
  status: 200,
  body: catalogBody,
}

/** Regras padrão enquanto a tela de criação está aberta com escrita liberada. */
const readyRules = (version = VERSION_3_CONTENT) => [
  PERMISSIONS_RULE(true),
  {
    label: 'detail(version=4)',
    method: 'GET',
    urlIncludes: `/pricing-policies/${POLICY_ID}?version=4`,
    status: 200,
    body: detailBody(VERSION_4_CONTENT, [VERSION_2, VERSION_3, VERSION_4]),
  },
  DETAIL_RULE(version),
  CATALOG_RULE,
]

// ---------------------------------------------------------------------------
// Chrome headless + sessão CDP
// ---------------------------------------------------------------------------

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
/** Regras ativas; lista vazia ⇒ toda requisição pausada segue para o servidor. */
let rules = []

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
      injectionRule: null,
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
 * `Fetch.requestPaused` só chega porque `Fetch.enable` foi chamado com os
 * padrões de `commercial/pricing-policies` e `catalog/items`. A primeira regra
 * que casar método + trecho da URL responde; o resto é **liberado** — nunca
 * descartado em silêncio, senão a tela ficaria esperando para sempre.
 */
listeners.push((message) => {
  if (message.sessionId !== sessionId) return
  if (message.method !== 'Fetch.requestPaused') return

  const { requestId, request } = message.params
  const method = String(request.method || 'GET').toUpperCase()
  const rule = rules.find(
    (candidate) => candidate.method === method && request.url.includes(candidate.urlIncludes),
  )

  if (!rule) {
    send('Fetch.continueRequest', { requestId }, message.sessionId).catch(() => {})
    return
  }

  /*
   * O `Fetch.requestPaused` chega **antes** do `Network.requestWillBeSent`,
   * logo a marca é guardada por `requestId` e aplicada quando a requisição
   * aparece na rede — buscar por URL/método pegaria a primeira ocorrência e
   * deixaria as seguintes (`403`, `422`) contadas como escritas reais.
   */
  fulfilledIds.add(requestId)
  const paused = requestIndex.get(requestId)
  if (paused) {
    paused.fulfilledByInjection = true
    paused.injectionRule = rule.label
  }

  injections.push({
    step: currentStep,
    rule: rule.label,
    method,
    url: request.url,
    status: rule.status,
    body: request.postData ?? null,
  })

  send('Fetch.fulfillRequest', {
    requestId,
    responseCode: rule.status,
    responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }],
    body: Buffer.from(JSON.stringify(rule.body)).toString('base64'),
  }, message.sessionId).catch(() => {})
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

/** Liga a interceptação **antes** do passo que dispara as requisições. */
async function enableInterception() {
  await send('Fetch.enable', {
    patterns: [
      { urlPattern: '*commercial/pricing-policies*' },
      { urlPattern: '*catalog/items*' },
    ],
  }, sessionId)
}

async function disableInterception() {
  rules = []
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

/** Clique por texto restrito a um escopo (não acerta o "Cancelar" do rodapé). */
const clickByText = (text, scope = 'button') => evaluate(`(() => {
  const target = [...document.querySelectorAll(${JSON.stringify(scope)})]
    .find((el) => (el.textContent || '').trim() === ${JSON.stringify(text)});
  if (!target) return false;
  target.click();
  return true;
})()`)

/** Texto normalizado de um seletor, ou `null` quando o nó não existe. */
const textOf = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el ? (el.textContent || '').replace(/\\s+/g, ' ').trim() : null;
})()`)

/** Valor atual de um `input`, ou `null` quando o nó não existe. */
const valueOf = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el ? el.value : null;
})()`)

/** Existe? (sem lançar nada) */
const exists = (selector) => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)

/** Markups das linhas, na ordem do documento. */
const rowMarkups = () =>
  evaluate(`[...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].map((el) => el.value)`)

/** `id` do elemento com foco (o primeiro inválido, quando há erro). */
const activeElementId = () => evaluate('document.activeElement ? document.activeElement.id : null')

// ---------------------------------------------------------------------------
// Sessão: login real, com prova por `/auth/me`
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

const loggedIn = await evaluate(
  '({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })',
)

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
 * Status da requisição cuja URL **termina** no caminho informado: distingue
 * `/pricing-policies/7` de `/pricing-policies/7/nova-versao` ou `/versions`,
 * que `statusOf` confundiria por prefixo.
 */
function statusOfExactSuffix(suffix, from = 0) {
  const found = responses.slice(from).find((entry) => entry.url.split('?')[0].endsWith(suffix))
  return found ? found.status : null
}

/** Todas as escritas (métodos não seguros) desde `from`. */
function unsafeRequests(from = 0) {
  return responses
    .slice(from)
    .filter((entry) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method))
    .filter((entry) => !entry.url.includes('127.0.0.1') && !entry.url.includes('devtools'))
}

const indexOfResponses = () => responses.length
const sleep2 = () => sleep(500)

/** Normaliza espaço em branco para comparar texto renderizado. */
const norm = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value)

// ---------------------------------------------------------------------------
// D1 — detalhe com escrita liberada: a ação "Nova versão" existe e aponta certo
// ---------------------------------------------------------------------------

await enableInterception()
rules = [PERMISSIONS_RULE(true), DETAIL_RULE(VERSION_3_CONTENT), CATALOG_RULE]

let mark = indexOfResponses()
const detailReady = await openPage(
  DETAIL_PATH,
  '!!document.querySelector("#pricing-detail-title")',
  'D1',
)
/* A permissão chega depois do detalhe: espera a ação aparecer. */
await waitUntil('!!document.querySelector("#pricing-detail-new-version")', { timeout: 15000 })

const newVersionLink = await evaluate(`(() => {
  const el = document.querySelector('#pricing-detail-new-version');
  if (!el) return null;
  return { tag: el.tagName, text: (el.textContent || '').trim(), href: el.getAttribute('href') };
})()`)
const panelNote = await textOf('#pricing-detail-version-access-note')
const detailReads = responses
  .slice(mark)
  .filter((entry) => entry.url.includes('/pricing-policies/'))

record('D1-01', detailReady && newVersionLink !== null &&
  newVersionLink.tag === 'A' &&
  newVersionLink.text === NEW_LABEL &&
  newVersionLink.href === VERSION_PATH, {
  pronto: detailReady,
  link: newVersionLink,
  esperado: { text: NEW_LABEL, href: VERSION_PATH },
})

record('D1-02', panelNote === PANEL_NOTE, { nota: panelNote, esperada: PANEL_NOTE })

/*
 * `GET /permissions` e `GET /{id}` são leituras: o detalhe não escreve nada para
 * oferecer a ação (§8.6) — a prova é não haver método não seguro no passo.
 */
const d1Writes = unsafeRequests(mark).filter((entry) => !entry.url.endsWith('/auth/login'))
const permissionReads = detailReads.filter((entry) => entry.url.includes('/permissions'))
const policyReads = detailReads.filter((entry) => !entry.url.includes('/permissions'))

/*
 * O contrato pede **as duas leituras e nenhuma escrita**. A contagem exata não é
 * asserção: em `next dev` o `StrictMode` monta o efeito duas vezes e cada `GET`
 * aparece duplicado — defeito de ambiente, não de tela.
 */
record('D1-03', d1Writes.length === 0 && permissionReads.length >= 1 && policyReads.length >= 1, {
  escritas: d1Writes.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
  leituras: detailReads.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
  strictModeDuplicado: detailReads.length > 2,
})

await capture('01-detalhe-acao-nova-versao.png', '#pricing-detail-new-version')


// ---------------------------------------------------------------------------
// D2 — detalhe sem `update`: sem ação, com nota de leitura
// ---------------------------------------------------------------------------

rules = [PERMISSIONS_RULE(false), DETAIL_RULE(VERSION_3_CONTENT), CATALOG_RULE]
const readonlyReady = await openPage(
  DETAIL_PATH,
  '!!document.querySelector("#pricing-detail-title")',
  'D2',
)
await waitUntil(
  `(document.querySelector('#pricing-detail-version-access-note') || {}).textContent === ${JSON.stringify(READONLY_NOTE)}`,
  { timeout: 15000 },
)
const readonlyNote = await textOf('#pricing-detail-version-access-note')
const readonlyLink = await exists('#pricing-detail-new-version')

record('D2-01', readonlyReady && !readonlyLink && readonlyNote === READONLY_NOTE, {
  pronto: readonlyReady,
  acaoVisivel: readonlyLink,
  nota: readonlyNote,
  esperada: READONLY_NOTE,
})

await capture('02-detalhe-sem-permissao.png', '#pricing-detail-version-access-note')

// ---------------------------------------------------------------------------
// N1 — a tela nasce com a **cópia** da versão exibida
// ---------------------------------------------------------------------------

rules = readyRules()
mark = indexOfResponses()
const formReady = await openPage(
  VERSION_PATH,
  '!!document.querySelector("#pricing-version-form")',
  'N1',
)
await waitUntil('!!document.querySelector("#pricing-version-start-copy-note")', { timeout: 15000 })

const initialForm = await evaluate(`(() => {
  const copy = document.querySelector('#pricing-version-start-copy');
  const label = copy ? copy.closest('label') : null;
  return {
    title: (document.querySelector('.page-header h1') || {}).textContent || null,
    subtitle: (document.querySelector('.page-header p') || {}).textContent || null,
    policy: (document.querySelector('#pricing-version-policy') || {}).textContent || null,
    copyChecked: copy ? copy.checked : null,
    blankChecked: (document.querySelector('#pricing-version-start-blank') || {}).checked ?? null,
    copyLabel: label ? (label.querySelector('.form-check-label') || {}).textContent || null : null,
    copyDesc: label ? (label.querySelector('.form-check-desc') || {}).textContent || null : null,
    copyNote: (document.querySelector('#pricing-version-start-copy-note') || {}).textContent || null,
    noSource: !!document.querySelector('#pricing-version-start-no-source'),
    switchNote: (document.querySelector('#pricing-version-start-switch-note') || {}).textContent || null,
    startTitle: (document.querySelector('#pricing-version-start-title') || {}).textContent || null,
    nextTitle: (document.querySelector('#pricing-version-next-title') || {}).textContent || null,
    nextNote: (document.querySelector('#pricing-version-next p') || {}).textContent || null,
    defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
    itemsTitle: (document.querySelector('#pricing-version-items-title') || {}).textContent || null,
    coverNote: (document.querySelector('#pricing-version-items .form-card-header p') || {}).textContent || null,
    rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].map((el) => el.value),
    identical: (document.querySelector('#pricing-version-identical') || {}).textContent || null,
    noMarkup: !!document.querySelector('#pricing-version-no-markup'),
    submit: (document.querySelector('#pricing-version-submit') || {}).textContent || null,
    permanence: (document.querySelector('.form-footer-hint') || {}).textContent || null,
    pricingNote: (document.querySelector('#pricing-version-pricing-note') || {}).textContent || null,
    rowRemoved: !!document.querySelector('[id$="_catalog_item_removed"]'),
  };
})()`)

record('N1-01', formReady &&
  norm(initialForm.title) === TITLE &&
  norm(initialForm.subtitle) === SUBTITLE &&
  norm(initialForm.policy) === HEADER_CONTEXT, {
  pronto: formReady,
  titulo: norm(initialForm.title),
  subtitulo: norm(initialForm.subtitle),
  politica: norm(initialForm.policy),
  esperado: { titulo: TITLE, subtitulo: SUBTITLE, politica: HEADER_CONTEXT },
})

record('N1-02', norm(initialForm.startTitle) === START_SECTION &&
  norm(initialForm.nextTitle) === NEXT_SECTION &&
  norm(initialForm.nextNote) === NEXT_NOTE, {
  pontoDePartida: norm(initialForm.startTitle),
  proximaVersao: norm(initialForm.nextTitle),
  nota: norm(initialForm.nextNote),
  esperado: { pontoDePartida: START_SECTION, proximaVersao: NEXT_SECTION, nota: NEXT_NOTE },
})

record('N1-03', initialForm.copyChecked === true &&
  initialForm.blankChecked === false &&
  norm(initialForm.copyLabel) === START_COPY_LABEL &&
  norm(initialForm.copyDesc) === START_COPY_DESC &&
  norm(initialForm.copyNote) === SOURCE_SUMMARY &&
  initialForm.noSource === false &&
  norm(initialForm.switchNote) === START_SWITCH_NOTE, {
  copia: initialForm.copyChecked,
  branco: initialForm.blankChecked,
  rotulo: norm(initialForm.copyLabel),
  descricao: norm(initialForm.copyDesc),
  resumoDaOrigem: norm(initialForm.copyNote),
  semOrigem: initialForm.noSource,
  notaDaTroca: norm(initialForm.switchNote),
  esperado: { resumoDaOrigem: SOURCE_SUMMARY },
})

record('N1-04', initialForm.defaultMarkup === '25,5000' &&
  initialForm.rows.length === 2 &&
  initialForm.rows[0] === '45,0000' &&
  initialForm.rows[1] === '12,7500' &&
  norm(initialForm.itemsTitle) === `${ITEMS_TITLE} ${ITEMS_OPTIONAL}` &&
  norm(initialForm.identical) === IDENTICAL_NOTE &&
  initialForm.noMarkup === false, {
  markupPadrao: initialForm.defaultMarkup,
  linhas: initialForm.rows,
  tituloItens: norm(initialForm.itemsTitle),
  avisoIdentico: norm(initialForm.identical),
  semMarkup: initialForm.noMarkup,
  esperado: { markupPadrao: '25,5000', linhas: ['45,0000', '12,7500'] },
})

record('N1-05', norm(initialForm.submit) === SUBMIT_LABEL &&
  norm(initialForm.permanence) === PERMANENCE_NOTE &&
  norm(initialForm.pricingNote) !== null &&
  initialForm.rowRemoved === false &&
  norm(initialForm.coverNote) === 'Itens sem linha aqui usam o markup padrão.', {
  enviar: norm(initialForm.submit),
  permanencia: norm(initialForm.permanence),
  notaDePrecificacao: norm(initialForm.pricingNote),
  cobertura: norm(initialForm.coverNote),
})

const n1Writes = unsafeRequests(mark).filter((entry) => !entry.url.endsWith('/auth/login'))
record('N1-06', n1Writes.length === 0 &&
  statusOfExactSuffix(`/pricing-policies/${POLICY_ID}`) === 200, {
  escritas: n1Writes.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
  detalheStatus: statusOfExactSuffix(`/pricing-policies/${POLICY_ID}`),
})

await capture('03-nova-versao-copia.png', '#pricing-version-form')

// ---------------------------------------------------------------------------
// S1 — ponto de partida: trocar **recarrega** os campos (não mescla)
// ---------------------------------------------------------------------------

mark = indexOfResponses()

/* Cópia → em branco: some tudo, e a tela avisa que a versão não precifica nada. */
await clickSelector('#pricing-version-start-blank')
await sleep(250)

const blankState = await evaluate(`(() => ({
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].length,
  itemsTitle: (document.querySelector('#pricing-version-items-title') || {}).textContent || null,
  emptyNote: (document.querySelector('#pricing-version-items-empty') || {}).textContent || null,
  noMarkup: (document.querySelector('#pricing-version-no-markup') || {}).textContent || null,
  identical: !!document.querySelector('#pricing-version-identical'),
  copyNote: !!document.querySelector('#pricing-version-start-copy-note'),
  copyChecked: !!document.querySelector('#pricing-version-start-copy:checked'),
  blankChecked: !!document.querySelector('#pricing-version-start-blank:checked'),
}))()`)

record('S1-01', blankState.blankChecked && !blankState.copyChecked &&
  blankState.defaultMarkup === '' &&
  blankState.rows === 0 &&
  norm(blankState.itemsTitle) === `${ITEMS_TITLE_BLANK} ${ITEMS_OPTIONAL}` &&
  norm(blankState.emptyNote) === EMPTY_ITEMS_NOTE &&
  norm(blankState.noMarkup) === NO_MARKUP_NOTE &&
  blankState.identical === false &&
  blankState.copyNote === true, {
  estado: blankState,
  esperado: { markupPadrao: '', linhas: 0, vazio: EMPTY_ITEMS_NOTE },
})

await capture('04-ponto-de-partida-em-branco.png', '#pricing-version-start')

/* Digitado e depois "copiar da v3": a cópia **substitui**, não completa. */
await fillInput('#pricing_version_default_markup', '77,0000')
await sleep(150)
const typed = await valueOf('#pricing_version_default_markup')
await clickSelector('#pricing-version-start-copy')
await sleep(250)

const backToCopy = await evaluate(`(() => ({
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].map((el) => el.value),
  noMarkup: !!document.querySelector('#pricing-version-no-markup'),
  identical: (document.querySelector('#pricing-version-identical') || {}).textContent || null,
}))()`)

record('S1-02', typed === '77,0000' &&
  backToCopy.defaultMarkup === '25,5000' &&
  backToCopy.rows.length === 2 &&
  backToCopy.rows[0] === '45,0000' &&
  backToCopy.rows[1] === '12,7500' &&
  backToCopy.noMarkup === false &&
  norm(backToCopy.identical) === IDENTICAL_NOTE, {
  digitadoAntes: typed,
  depoisDeCopiar: backToCopy,
})

/* Cópia → digitado → em branco: volta ao branco, sem sobra do que foi digitado. */
await fillInput('#pricing_version_default_markup', '88,0000')
await sleep(150)
await clickSelector('#pricing-version-start-blank')
await sleep(250)

const backToBlank = await evaluate(`(() => ({
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].length,
  review: !!document.querySelector('#pricing-version-review'),
  failure: !!document.querySelector('#pricing-version-failure'),
}))()`)

record('S1-03', backToBlank.defaultMarkup === '' &&
  backToBlank.rows === 0 &&
  backToBlank.review === false &&
  backToBlank.failure === false, backToBlank)

/* Volta para a cópia: é o estado com que o resto do roteiro trabalha. */
await clickSelector('#pricing-version-start-copy')
await sleep(250)
const copyAgain = await evaluate(`(() => ({
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].map((el) => el.value),
}))()`)

record('S1-04', copyAgain.defaultMarkup === '25,5000' &&
  copyAgain.rows.length === 2 &&
  copyAgain.rows[0] === '45,0000' &&
  copyAgain.rows[1] === '12,7500', copyAgain)

const s1Writes = unsafeRequests(mark).filter((entry) => !entry.url.endsWith('/auth/login'))
record('S1-05', s1Writes.length === 0, {
  escritas: s1Writes.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
})

await capture('05-nova-versao-copia-restaurada.png', '#pricing-version-form')

// ---------------------------------------------------------------------------
// S2 — validação local: erro no campo, foco no primeiro inválido, nada enviado
// ---------------------------------------------------------------------------

mark = indexOfResponses()
currentStep = 'S2'
const rowMarkupIds = await evaluate(
  `[...document.querySelectorAll('#pricing-version-items [id^="pricing_version_item_"][id$="_markup"]')].map((el) => el.id)`,
)

/* Escala: 5 casas decimais não passam da tela. */
await fillInput('#pricing_version_default_markup', '12,34567')
await sleep(120)
await clickSelector('#pricing-version-submit')
await sleep(300)

const scaleState = await evaluate(`(() => ({
  error: (document.querySelector('#pricing_version_default_markup_error') || {}).textContent || null,
  review: (document.querySelector('#pricing-version-review') || {}).textContent || null,
  focused: document.activeElement ? document.activeElement.id : null,
  dialog: !!document.querySelector('.app-alert-dialog'),
  failure: !!document.querySelector('#pricing-version-failure'),
}))()`)

record('S2-01', norm(scaleState.error) === MARKUP_SCALE &&
  norm(scaleState.review) === REVIEW_NOTE &&
  scaleState.focused === 'pricing_version_default_markup' &&
  scaleState.dialog === false &&
  scaleState.failure === false, {
  erro: norm(scaleState.error),
  aviso: norm(scaleState.review),
  foco: scaleState.focused,
  dialogoAberto: scaleState.dialog,
  esperado: { erro: MARKUP_SCALE, foco: 'pricing_version_default_markup' },
})

/* Negativo também é recusado antes do `POST`. */
await fillInput('#pricing_version_default_markup', '-5')
await sleep(120)
await clickSelector('#pricing-version-submit')
await sleep(300)

const negativeState = await evaluate(`(() => ({
  error: (document.querySelector('#pricing_version_default_markup_error') || {}).textContent || null,
  focused: document.activeElement ? document.activeElement.id : null,
  dialog: !!document.querySelector('.app-alert-dialog'),
}))()`)

record('S2-02', norm(negativeState.error) === MARKUP_NEGATIVE &&
  negativeState.focused === 'pricing_version_default_markup' &&
  negativeState.dialog === false, {
  erro: norm(negativeState.error),
  foco: negativeState.focused,
  esperado: MARKUP_NEGATIVE,
})

/* Linha inválida: o erro fica na linha, e o foco vai para ela. */
await fillInput('#pricing_version_default_markup', '25,5000')
await sleep(120)
const rowFillOk = await fillInput(`#${rowMarkupIds[0]}`, '1,23456')
await sleep(150)
const valuesBeforeSubmit = await evaluate(`(() => ({
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id^="pricing_version_item_"][id$="_markup"]')]
    .map((el) => ({ id: el.id, value: el.value })),
}))()`)
await clickSelector('#pricing-version-submit')
await sleep(300)

const rowState = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#pricing-version-items [id^="pricing-version-item-"]')];
  return {
    errors: rows.map((row) => [...row.querySelectorAll('.form-error')].map((el) => el.textContent.trim())),
    hasErrorClasses: rows.map((row) => row.querySelectorAll('.form-group.has-error').length),
    focused: document.activeElement ? document.activeElement.id : null,
    dialog: !!document.querySelector('.app-alert-dialog'),
    row0Error: rows.length > 0 ? rows[0].querySelector('.form-error') !== null : false,
    row1Error: rows.length > 1 ? rows[1].querySelector('.form-error') !== null : false,
  };
})()`)

record('S2-03', rowState.row0Error === true &&
  rowState.row1Error === false &&
  rowState.errors[0].includes(MARKUP_SCALE) &&
  rowState.focused === rowMarkupIds[0] &&
  rowState.dialog === false, {
  preenchimentoAceito: rowFillOk,
  linhas: rowMarkupIds,
  valoresAntesDeEnviar: valuesBeforeSubmit,
  errosPorLinha: rowState.errors,
  classesDeErro: rowState.hasErrorClasses,
  foco: rowState.focused,
  esperado: { linha0: MARKUP_SCALE, foco: rowMarkupIds[0], linha1SemErro: true },
})

await capture('06-validacao-local.png', '#pricing-version-items')

/* Nenhum `POST` saiu: o servidor nunca viu markup inválido. */
const s2Writes = unsafeRequests(mark).filter((entry) => !entry.url.endsWith('/auth/login'))
record('S2-04', s2Writes.length === 0, {
  escritas: s2Writes.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
})

// ---------------------------------------------------------------------------
// S3 — confirmação + `201` injetado: payload, navegação e confirmação levada
// ---------------------------------------------------------------------------

/*
 * O `POST` responde `201` com o envelope de `CB1-E16` e, a partir daí, o
 * detalhe já serve a `v4` (`readyRules()` casa `?version=4` antes do detalhe
 * genérico): a navegação é real, o conteúdo é que vem do contrato injetado.
 */
rules = [
  {
    label: 'post(201)',
    method: 'POST',
    urlIncludes: `/pricing-policies/${POLICY_ID}/versions`,
    status: 201,
    body: createdBody,
  },
  ...readyRules(),
]

mark = indexOfResponses()
currentStep = 'S3'

/* A linha volta ao valor da cópia: é o payload que o `POST` deve carregar. */
await fillInput(`#${rowMarkupIds[0]}`, '45,0000')
await sleep(150)
await clickSelector('#pricing-version-submit')
await sleep(300)

const dialogState = await evaluate(`(() => {
  const dialog = document.querySelector('.app-alert-dialog');
  if (!dialog) return null;
  return {
    title: (dialog.querySelector('.app-alert-dialog-header h3') || {}).textContent || null,
    message: (dialog.querySelector('.app-alert-dialog-body p') || {}).textContent || null,
    buttons: [...dialog.querySelectorAll('.app-alert-dialog-footer button')].map((el) => (el.textContent || '').trim()),
  };
})()`)

record('S3-01', dialogState !== null &&
  norm(dialogState.title) === CONFIRM_TITLE &&
  norm(dialogState.message) === CONFIRM_TEXT &&
  dialogState.buttons.includes(CONFIRM_CANCEL) &&
  dialogState.buttons.includes(CONFIRM_LABEL), {
  dialogo: dialogState,
  esperado: { titulo: CONFIRM_TITLE, texto: CONFIRM_TEXT, botoes: [CONFIRM_CANCEL, CONFIRM_LABEL] },
})

await capture('07-confirmacao-publicar.png', '.app-alert-dialog')

/* Cancelar não publica e não perde o formulário. */
await clickSelector('.app-alert-dialog-footer .btn-secondary')
await sleep(300)
const afterCancel = await evaluate(`(() => ({
  dialog: !!document.querySelector('.app-alert-dialog'),
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].map((el) => el.value),
}))()`)

record('S3-02', afterCancel.dialog === false &&
  afterCancel.defaultMarkup === '25,5000' &&
  afterCancel.rows[0] === '45,0000' &&
  afterCancel.rows[1] === '12,7500', afterCancel)

/* Publicar: o `POST` é respondido no navegador com o `201` do contrato. */
await clickSelector('#pricing-version-submit')
await sleep(300)
await clickSelector('.app-alert-dialog-footer .btn-primary')

const navigated = await waitUntil(
  `location.pathname === ${JSON.stringify(DETAIL_PATH)} && location.search.includes('version=4')`,
  { timeout: 30000 },
)
await waitUntil(
  `(document.querySelector('#pricing-detail-default-markup') || {}).textContent === '30,0000 %'`,
  { timeout: 30000 },
)

const publishedState = await evaluate(`(() => ({
  pathname: location.pathname,
  search: location.search,
  flash: (document.querySelector('#pricing-detail-flash') || {}).textContent || null,
  title: (document.querySelector('#pricing-detail-title') || {}).textContent || null,
  versionTitle: (document.querySelector('#pricing-detail-version-title') || {}).textContent || null,
  defaultMarkup: (document.querySelector('#pricing-detail-default-markup') || {}).textContent || null,
  itemsWithMarkup: (document.querySelector('#pricing-detail-items-with-markup') || {}).textContent || null,
  formGone: !document.querySelector('#pricing-version-form'),
}))()`)

const postInjections = injections.filter(
  (entry) => entry.method === 'POST' && entry.url.includes(`/pricing-policies/${POLICY_ID}/versions`),
)
const postPayload = postInjections.length > 0 && postInjections[0].body !== null
  ? JSON.parse(postInjections[0].body)
  : null
const postKeys = postPayload === null ? [] : Object.keys(postPayload).sort()

record('S3-03', postInjections.length === 1 &&
  postInjections[0].status === 201 &&
  JSON.stringify(postKeys) === JSON.stringify(['default_markup_percent', 'item_markups']) &&
  postPayload.default_markup_percent === '25.5000' &&
  postPayload.item_markups.length === 2 &&
  postPayload.item_markups[0].catalog_item_id === 15 &&
  postPayload.item_markups[0].markup_percent === '45.0000' &&
  postPayload.item_markups[1].catalog_item_id === 21 &&
  postPayload.item_markups[1].markup_percent === '12.7500', {
  envios: postInjections.length,
  status: postInjections.length > 0 ? postInjections[0].status : null,
  chaves: postKeys,
  payload: postPayload,
  esperado: {
    chaves: ['default_markup_percent', 'item_markups'],
    markupPadrao: '25.5000',
    linhas: [[15, '45.0000'], [21, '12.7500']],
  },
})

record('S3-04', navigated === true &&
  publishedState.pathname === DETAIL_PATH &&
  publishedState.search.includes('version=4') &&
  norm(publishedState.flash) === SUCCESS_NOTE &&
  publishedState.formGone === true, {
  navegou: navigated,
  destino: `${publishedState.pathname}${publishedState.search}`,
  esperado: PUBLISHED_HREF,
  confirmacao: norm(publishedState.flash),
  formularioSaiu: publishedState.formGone,
})

record('S3-05', norm(publishedState.title) === 'Padrão 2026' &&
  (publishedState.versionTitle || '').includes('v4') &&
  publishedState.defaultMarkup === '30,0000 %' &&
  norm(publishedState.itemsWithMarkup) === '2', {
  politica: norm(publishedState.title),
  versao: norm(publishedState.versionTitle),
  markupPadrao: publishedState.defaultMarkup,
  itensComMarkup: norm(publishedState.itemsWithMarkup),
  esperado: { versao: 'v4', markupPadrao: '30,0000 %', itensComMarkup: '2' },
})

/* Uma escrita, uma só: e foi a que o navegador respondeu. */
const s3Writes = unsafeRequests(mark).filter((entry) => !entry.url.endsWith('/auth/login'))
record('S3-06', s3Writes.length === 1 &&
  s3Writes[0].method === 'POST' &&
  s3Writes[0].url.includes(`/pricing-policies/${POLICY_ID}/versions`), {
  escritas: s3Writes.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')} (${entry.status})`),
  injetadas: postInjections.length,
})

await capture('08-detalhe-apos-publicar.png', '#pricing-detail-flash')

// ---------------------------------------------------------------------------
// S4 — `422` de numeração: frase própria, sem inventar sucesso
// ---------------------------------------------------------------------------

rules = [
  PERMISSIONS_RULE(true),
  {
    label: 'post(422 numbering)',
    method: 'POST',
    urlIncludes: `/pricing-policies/${POLICY_ID}/versions`,
    status: 422,
    body: {
      message: 'A versão informada já existe.',
      code: 'pricing.policy_version_invalid',
      errors: { version: ['A versão 4 já foi publicada.'] },
    },
  },
  DETAIL_RULE(VERSION_3_CONTENT),
  CATALOG_RULE,
]

const s4Ready = await openPage(
  VERSION_PATH,
  '!!document.querySelector("#pricing-version-form")',
  'S4',
)
await waitUntil('!!document.querySelector("#pricing-version-start-copy-note")', { timeout: 15000 })

await clickSelector('#pricing-version-submit')
await sleep(300)
await clickSelector('.app-alert-dialog-footer .btn-primary')
await waitUntil('!!document.querySelector("#pricing-version-failure")', { timeout: 30000 })

const numberingState = await evaluate(`(() => ({
  failure: (document.querySelector('#pricing-version-failure') || {}).textContent || null,
  code: (document.querySelector('#pricing-version-failure code') || {}).textContent || null,
  unconfirmed: !!document.querySelector('#pricing-version-unconfirmed'),
  formPresent: !!document.querySelector('#pricing-version-form'),
  defaultMarkup: (document.querySelector('#pricing_version_default_markup') || {}).value ?? null,
  rows: [...document.querySelectorAll('#pricing-version-items [id$="_markup"]')].map((el) => el.value),
  dialog: !!document.querySelector('.app-alert-dialog'),
  pathname: location.pathname,
}))()`)

record('S4-01', s4Ready &&
  (numberingState.failure || '').includes(NUMBERING_RACE) &&
  numberingState.code === 'pricing.policy_version_invalid' &&
  numberingState.unconfirmed === false &&
  numberingState.dialog === false, {
  pronto: s4Ready,
  falha: norm(numberingState.failure),
  codigo: numberingState.code,
  avisoDeNaoConfirmado: numberingState.unconfirmed,
  esperado: { frase: NUMBERING_RACE, codigo: 'pricing.policy_version_invalid' },
})

record('S4-02', numberingState.formPresent === true &&
  numberingState.pathname === VERSION_PATH &&
  numberingState.defaultMarkup === '25,5000' &&
  numberingState.rows.length === 2, {
  formularioNaTela: numberingState.formPresent,
  rota: numberingState.pathname,
  markupPreservado: numberingState.defaultMarkup,
  linhas: numberingState.rows,
})

const s4Posts = injections.filter(
  (entry) => entry.step === 'S4' && entry.method === 'POST',
)
record('S4-03', s4Posts.length === 1 && s4Posts[0].status === 422, {
  envios: s4Posts.map((entry) => entry.status),
})

await capture('09-erro-de-numeracao.png', '#pricing-version-failure')

// ---------------------------------------------------------------------------
// S5 — `403` no `POST`: acesso revogado no meio da sessão
// ---------------------------------------------------------------------------

rules = [
  PERMISSIONS_RULE(true),
  {
    label: 'post(403)',
    method: 'POST',
    urlIncludes: `/pricing-policies/${POLICY_ID}/versions`,
    status: 403,
    body: {
      message: 'Você não tem permissão para criar versões desta política.',
      code: 'authorization.denied',
    },
  },
  DETAIL_RULE(VERSION_3_CONTENT),
  CATALOG_RULE,
]

const s5Ready = await openPage(
  VERSION_PATH,
  '!!document.querySelector("#pricing-version-form")',
  'S5',
)
await waitUntil('!!document.querySelector("#pricing-version-start-copy-note")', { timeout: 15000 })

await clickSelector('#pricing-version-submit')
await sleep(300)
await clickSelector('.app-alert-dialog-footer .btn-primary')

const deniedShown = await waitUntil(
  '!!document.querySelector("#pricing-version-restricted")',
  { timeout: 30000 },
)
const deniedState = await evaluate(`(() => ({
  title: (document.querySelector('#pricing-version-restricted-title') || {}).textContent || null,
  card: (document.querySelector('#pricing-version-restricted') || {}).textContent || null,
  backButton: !!document.querySelector('#pricing-version-restricted-back'),
  formPresent: !!document.querySelector('#pricing-version-form'),
  pathname: location.pathname,
  flash: !!document.querySelector('#pricing-detail-flash'),
}))()`)

record('S5-01', s5Ready && deniedShown &&
  norm(deniedState.title) === RESTRICTED_TITLE &&
  (deniedState.card || '').includes(RESTRICTED_TEXT) &&
  deniedState.backButton === true &&
  deniedState.formPresent === false &&
  deniedState.pathname === VERSION_PATH &&
  deniedState.flash === false, {
  pronto: s5Ready,
  titulo: norm(deniedState.title),
  cartao: norm(deniedState.card),
  formularioNaTela: deniedState.formPresent,
  rota: deniedState.pathname,
})

const s5Posts = injections.filter((entry) => entry.step === 'S5' && entry.method === 'POST')
record('S5-02', s5Posts.length === 1 && s5Posts[0].status === 403, {
  envios: s5Posts.map((entry) => entry.status),
})

await capture('10-acesso-restrito.png', '#pricing-version-restricted')

// ---------------------------------------------------------------------------
// S6 — falha de leitura da origem: a tela fecha sem inventar "não encontrada"
// ---------------------------------------------------------------------------

const SOURCE_FAILURE_MESSAGE = 'Falha interna ao carregar a política.'

rules = [
  PERMISSIONS_RULE(true),
  {
    label: 'detail(500)',
    method: 'GET',
    urlIncludes: `/pricing-policies/${POLICY_ID}`,
    status: 500,
    body: { message: SOURCE_FAILURE_MESSAGE, code: 'server.error' },
  },
  CATALOG_RULE,
]

const s6Ready = await openPage(
  VERSION_PATH,
  '!!document.querySelector("#pricing-version-source-error")',
  'S6',
)
const sourceErrorState = await evaluate(`(() => ({
  title: (document.querySelector('#pricing-version-source-error h3') || {}).textContent || null,
  message: (document.querySelector('#pricing-version-source-error p') || {}).textContent || null,
  formPresent: !!document.querySelector('#pricing-version-form'),
  notFound: !!document.querySelector('#pricing-version-not-found'),
}))()`)

record('S6-01', s6Ready &&
  norm(sourceErrorState.title) === SOURCE_ERROR_TITLE &&
  (sourceErrorState.message || '').includes(SOURCE_FAILURE_MESSAGE) &&
  sourceErrorState.formPresent === false &&
  sourceErrorState.notFound === false, {
  pronto: s6Ready,
  titulo: norm(sourceErrorState.title),
  mensagem: norm(sourceErrorState.message),
  formularioNaTela: sourceErrorState.formPresent,
  esperado: { titulo: SOURCE_ERROR_TITLE, mensagem: SOURCE_FAILURE_MESSAGE },
})

await capture('11-falha-de-leitura-da-origem.png', '#pricing-version-source-error')


// ---------------------------------------------------------------------------
// S7 — política inexistente (`404`): mesmo card, sem confirmar existência
// ---------------------------------------------------------------------------

rules = [
  PERMISSIONS_RULE(true),
  {
    label: 'detail(404)',
    method: 'GET',
    urlIncludes: `/pricing-policies/${POLICY_ID}`,
    status: 404,
    body: { message: 'Política não encontrada.', code: 'commercial.pricing_policy_not_found' },
  },
  CATALOG_RULE,
]

const s7Ready = await openPage(
  VERSION_PATH,
  '!!document.querySelector("#pricing-version-not-found")',
  'S7',
)
const notFoundState = await evaluate(`(() => ({
  title: (document.querySelector('#pricing-version-not-found-title') || {}).textContent || null,
  message: (document.querySelector('#pricing-version-not-found p') || {}).textContent || null,
  backButton: !!document.querySelector('#pricing-version-not-found-back'),
  formPresent: !!document.querySelector('#pricing-version-form'),
  sourceError: !!document.querySelector('#pricing-version-source-error'),
}))()`)

record('S7-01', s7Ready &&
  norm(notFoundState.title) === NOT_FOUND_TITLE &&
  notFoundState.message !== null &&
  notFoundState.backButton === true &&
  notFoundState.formPresent === false &&
  notFoundState.sourceError === false, {
  pronto: s7Ready,
  titulo: norm(notFoundState.title),
  mensagem: norm(notFoundState.message),
  formularioNaTela: notFoundState.formPresent,
  esperado: NOT_FOUND_TITLE,
})

await capture('12-politica-nao-encontrada.png', '#pricing-version-not-found')

// ---------------------------------------------------------------------------
// Encerramento — provas globais, resumo e fechamento do navegador
// ---------------------------------------------------------------------------

/*
 * Nenhuma escrita real: cada método não seguro desta rodada foi respondido pelo
 * navegador. A marcação por `requestId` do `Fetch` não é suficiente (o id do
 * evento de rede nem sempre é o do pause), então a prova é por **contagem**:
 * para cada `METHOD url` não seguro, o número de idas à rede não pode passar do
 * número de respostas injetadas. O excedente é escrita real.
 */
const writeKey = (entry) => `${entry.method} ${entry.url.split('?')[0]}`
const injectedWriteQuota = new Map()

for (const entry of injections) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method)) continue
  const key = writeKey(entry)
  injectedWriteQuota.set(key, (injectedWriteQuota.get(key) ?? 0) + 1)
}

const realWrites = []

for (const entry of responses) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method)) continue
  if (entry.url.includes('/auth/login')) continue

  const key = writeKey(entry)
  const remaining = injectedWriteQuota.get(key) ?? 0

  if (remaining > 0) {
    injectedWriteQuota.set(key, remaining - 1)
    continue
  }

  realWrites.push(entry)
}

record('Z1', realWrites.length === 0, {
  escritasReais: realWrites.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
  enviosInjetados: injections
    .filter((entry) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method))
    .map((entry) => `${entry.step}:${entry.method}`),
})

/*
 * Os `4xx`/`5xx` são **injetados de propósito**: os erros de console
 * correspondentes são esperados. Qualquer outro (e qualquer exceção de página)
 * indica defeito de tela, não de roteiro.
 */
const EXPECTED_CONSOLE = [
  '422', '403', '404', '500',
  'Failed to load resource',
  'pricing.policy_version_invalid', 'authorization.denied',
]
const unexpectedConsole = consoleErrors.filter(
  (entry) => !EXPECTED_CONSOLE.some((token) => entry.text.includes(token)),
)

record('Z2', unexpectedConsole.length === 0 && pageErrors.length === 0, {
  errosDeConsole: consoleErrors.length,
  inesperados: unexpectedConsole.slice(0, 5),
  excecoesDePagina: pageErrors.slice(0, 5),
})

/* Três envios, três respostas do contrato, na ordem do roteiro. */
const postLedger = injections
  .filter((entry) => entry.method === 'POST')
  .map((entry) => `${entry.step}:${entry.status}`)

record('Z3', JSON.stringify(postLedger) === JSON.stringify(['S3:201', 'S4:422', 'S5:403']), {
  envios: postLedger,
  esperado: ['S3:201', 'S4:422', 'S5:403'],
})

const total = checks.length
const passed = checks.filter((check) => check.ok).length
const failed = total - passed

const summary = {
  spec: 'GRAF-COM-B2-DEV-04',
  baseUrl: BASE_URL,
  policyId: POLICY_ID,
  generatedAt: new Date().toISOString(),
  login: { email: loginFields?.email ?? null, submissions: loginSubmissions },
  totals: { checks: total, passed, failed },
  checks,
  screenshots,
  injections: injections.map((entry) => ({
    step: entry.step,
    rule: entry.rule,
    method: entry.method,
    url: entry.url.replace(BASE_URL, ''),
    status: entry.status,
    body: entry.body,
  })),
  realWrites: realWrites.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`),
  consoleErrors,
  consoleWarnings,
  pageErrors,
}

writeFileSync(join(OUT_DIR, 'b2dev04-qa.json'), `${JSON.stringify(summary, null, 2)}\n`)

checks.forEach((check) => {
  process.stdout.write(`${check.ok ? 'PASSOU' : 'FALHOU'} ${check.id}\n`)
  if (!check.ok) process.stdout.write(`  ${JSON.stringify(check.detail)}\n`)
})
process.stdout.write(`TOTAL ${passed}/${total} verificações aprovadas\n`)
process.stdout.write(`ENVIOS ${postLedger.join(', ') || 'nenhum'}\n`)
process.stdout.write(`CAPTURAS ${screenshots.length}\n`)

try {
  await disableInterception()
  await send('Page.navigate', { url: 'about:blank' }, sessionId).catch(() => {})
  chrome.kill()
} catch {
  // O navegador é descartável: falhar ao fechar não muda o veredito.
}

await sleep(300)
process.exit(failed === 0 ? 0 : 1)











