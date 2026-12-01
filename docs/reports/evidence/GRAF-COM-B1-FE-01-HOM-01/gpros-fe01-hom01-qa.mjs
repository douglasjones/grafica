/**
 * GRAF-COM-B1-FE-01-HOM-01 — roteiro CDP de homologação integrada do frontend de
 * configuração comercial (Catálogo + `ItemConfigurationWorkspace`).
 *
 * Driver próprio (Node 22 + Chrome headless), sem dependência do projeto:
 *  - login real pela tela, sessão de verdade, backend de desenvolvimento real
 *    (`gpros-grafica-dev`, entrada única `http://127.0.0.1:8090`);
 *  - **nenhuma interceptação**: todas as respostas observadas vêm do Laravel;
 *  - nenhuma escrita no produto: todo método não seguro é contado e a origem é
 *    reportada;
 *  - o roteiro **não** afirma comportamento que não conseguiu observar: cada
 *    verificação carrega valor esperado e valor observado.
 *
 * Contexto desta execução: o banco de desenvolvimento não tem o escopo
 * `commercial.configurations` provisionado, logo `CB1-E01`…`CB1-E06` respondem
 * 403 no middleware `module.permission`. O roteiro mede exatamente isso e prova
 * o **lado negativo** do portão (ação escondida, ausência de menu/listagem
 * global, nenhuma chamada de prévia/cópia).
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9411
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fe01hom-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Item ativo do catálogo de desenvolvimento (id 3) — apenas para a URL. */
const CATALOG_ITEM_ID = 3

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
  for (let attempt = 0; attempt < 160; attempt += 1) {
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
const checks = []
const consoleErrors = []
const requests = new Map()
const apiCalls = []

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
  if (message.sessionId !== sessionId) return

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    requests.set(requestId, { url: request.url, method: request.method, step: currentStep, status: null })
    return
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response } = message.params
    const entry = requests.get(requestId)
    if (entry) {
      entry.status = response.status
      entry.mime = response.mimeType
    }

    if (/\/api\/v1\//.test(response.url)) {
      apiCalls.push({
        step: entry?.step ?? currentStep,
        method: entry?.method ?? 'GET',
        url: response.url.replace(BASE_URL, ''),
        status: response.status,
      })
    }
    return
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: (message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 300),
    })
    return
  }

  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params.exceptionDetails ?? {}
    consoleErrors.push({
      step: currentStep,
      text: (details.exception?.description ?? details.text ?? '').slice(0, 300),
    })
  }
})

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

async function waitUntil(expression, { timeout = 25000, interval = 200 } = {}) {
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

async function navigate(path, readyExpression, { settle = 900 } = {}) {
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

function check(id, label, ok, expected, observed) {
  checks.push({ id, step: currentStep, label, ok: ok === true, expected, observed })
  return ok === true
}

/** Chamadas HTTP observadas para a superfície `commercial/configurations`. */
function configurationCalls() {
  return apiCalls.filter((call) => /commercial\/configurations/.test(call.url))
}

/** Métodos não seguros disparados fora do login. */
function unsafeCalls() {
  return apiCalls.filter((call) => call.method !== 'GET' && !/\/auth\/login$/.test(call.url))
}

// ---------------------------------------------------------------------------
// Login real pela tela
// ---------------------------------------------------------------------------
currentStep = 'login'
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false,
}, sessionId)

await navigate('/login', '!!document.querySelector("#email")', { settle: 1200 })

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

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
await sleep(3000)

const login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
}

if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')

// ---------------------------------------------------------------------------
// HOM-01 — entrada pelo Catálogo (lado negativo do portão)
// ---------------------------------------------------------------------------
currentStep = 'hom-01-catalogo'
await navigate('/catalogo', '!!document.querySelector("table tbody tr")', { settle: 2500 })

const catalog = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('table tbody tr'));
  const body = document.body.innerText || '';
  return {
    rows: rows.length,
    configurarButtons: document.querySelectorAll('[aria-label^="Configurar item"]').length,
    editButtons: document.querySelectorAll('[aria-label^="Editar item"]').length,
    hasMenuEntry: /configura[çc][õo]es comerciais/i.test(body),
    hasCatalogHeading: /cat[aá]logo/i.test(body),
    moneyMentions: (body.match(/R\$/g) || []).length,
    firstRowText: rows[0] ? rows[0].innerText.replace(/\s+/g, ' ').trim().slice(0, 160) : null,
  };
})()`)

await screenshot('01-catalogo-sem-acao-configurar.png')

const permissionsCallCatalog = configurationCalls().find((call) => /\/permissions$/.test(call.url))

check(
  'HOM01-1',
  'item ativo listado no catálogo com o perfil de teste',
  catalog.rows > 0,
  'pelo menos 1 linha na tabela',
  `${catalog.rows} linha(s) · primeira: ${catalog.firstRowText}`,
)

check(
  'HOM01-2',
  'ação "Configurar" NÃO aparece sem permissão efetiva (servidor respondeu 403)',
  catalog.configurarButtons === 0,
  '0 botões "Configurar item"',
  `${catalog.configurarButtons} botão(ões) · CB1-E01 => ${permissionsCallCatalog?.status ?? 'sem chamada'}`,
)

check(
  'HOM01-3',
  'catálogo continua operável nas demais ações (perfil tem commercial.catalog)',
  catalog.editButtons > 0,
  'pelo menos 1 ação "Editar item"',
  `${catalog.editButtons} botão(ões) "Editar item"`,
)

check(
  'HOM01-4',
  'ausência de entrada de menu para configurações comerciais',
  catalog.hasMenuEntry === false,
  'nenhuma menção a "Configurações comerciais" na navegação',
  catalog.hasMenuEntry ? 'menção encontrada' : 'nenhuma menção',
)

check(
  'HOM01-5',
  'catálogo não exibe cálculo monetário',
  catalog.moneyMentions === 0,
  '0 ocorrências de "R$"',
  `${catalog.moneyMentions} ocorrência(s)`,
)

// ---------------------------------------------------------------------------
// HOM-02/HOM-06 — workspace com o backend real negando (403)
// ---------------------------------------------------------------------------
currentStep = 'hom-02-workspace'
await navigate(
  `/configuracoes-comerciais/nova?item=${CATALOG_ITEM_ID}`,
  '!!document.querySelector(".form-card")',
  { settle: 2500 },
)

const workspace = await evaluate(`(() => {
  const body = document.body.innerText || '';
  return {
    hasRestrictedTitle: /Acesso restrito/.test(body),
    mentionsScope: /commercial\\.configurations\\.view/.test(body),
    hasWidthInput: !!document.querySelector('#width_m, input[name="width_m"]'),
    hasHeightInput: !!document.querySelector('#height_m, input[name="height_m"]'),
    saveButtons: document.querySelectorAll('button[type="submit"]').length,
    moneyMentions: (body.match(/R\$/g) || []).length,
    text: body.replace(/\s+/g, ' ').trim().slice(0, 420),
  };
})()`)

await screenshot('02-workspace-acesso-restrito.png')

const workspaceCalls = configurationCalls().filter((call) => call.step === 'hom-02-workspace')
const permissionsCall = workspaceCalls.find((call) => /\/permissions$/.test(call.url))

check(
  'HOM02-1',
  'CB1-E01 chamado pelo workspace e recusado pelo backend real',
  permissionsCall?.status === 403,
  'GET /commercial/configurations/permissions => 403',
  permissionsCall
    ? `${permissionsCall.method} ${permissionsCall.url} => ${permissionsCall.status}`
    : 'nenhuma chamada observada',
)

check(
  'HOM02-2',
  'tela cai no estado de acesso restrito em vez de anunciar ação impossível',
  workspace.hasRestrictedTitle === true && workspace.mentionsScope === true,
  'título "Acesso restrito" + escopo citado',
  `restrito=${workspace.hasRestrictedTitle} escopo=${workspace.mentionsScope}`,
)

check(
  'HOM02-3',
  'nenhum formulário de medidas é renderizado sem permissão',
  workspace.hasWidthInput === false && workspace.hasHeightInput === false && workspace.saveButtons === 0,
  '0 campos de medida e 0 submit',
  `width=${workspace.hasWidthInput} height=${workspace.hasHeightInput} submit=${workspace.saveButtons}`,
)

check(
  'HOM02-4',
  'estado restrito não exibe cálculo monetário',
  workspace.moneyMentions === 0,
  '0 ocorrências de "R$"',
  `${workspace.moneyMentions} ocorrência(s)`,
)

// ---------------------------------------------------------------------------
// HOM-01/HOM-08 — ausência de listagem global de configurações
// ---------------------------------------------------------------------------
currentStep = 'hom-08-sem-listagem'
await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais` }, sessionId)
await sleep(3000)
await waitUntil('document.readyState === "complete"', { timeout: 15000 })

const rootRoute = await evaluate(`(() => {
  const body = document.body.innerText || '';
  return {
    pathname: location.pathname,
    isNotFound: /404|This page could not be found|n[ãa]o foi encontrad/i.test(body),
    hasTable: !!document.querySelector('table'),
    text: body.replace(/\s+/g, ' ').trim().slice(0, 200),
  };
})()`)

await screenshot('03-rota-raiz-sem-listagem.png')

check(
  'HOM08-1',
  'rota raiz de configurações não é listagem administrativa',
  rootRoute.pathname === '/configuracoes-comerciais' && rootRoute.hasTable === false,
  'sem tabela/listagem em /configuracoes-comerciais',
  `pathname=${rootRoute.pathname} tabela=${rootRoute.hasTable} 404=${rootRoute.isNotFound} texto="${rootRoute.text}"`,
)

// ---------------------------------------------------------------------------
// HOM-08 — contenção de chamadas (E07/E08, escrita, exclusão)
// ---------------------------------------------------------------------------
currentStep = 'hom-08-contencao'
await sleep(800)

const allConfig = configurationCalls()
const previewOrCopy = allConfig.filter((call) => /\/preview$|\/copy$/.test(call.url))
const writes = allConfig.filter((call) => call.method !== 'GET')
const deletes = apiCalls.filter((call) => call.method === 'DELETE')

check(
  'HOM08-2',
  'nenhuma chamada a CB1-E07 (preview) ou CB1-E08 (copy)',
  previewOrCopy.length === 0,
  '0 chamadas a /preview e /copy',
  `${previewOrCopy.length} chamada(s)`,
)

check(
  'HOM08-3',
  'nenhuma escrita na superfície de configurações',
  writes.length === 0,
  '0 POST/PUT/PATCH/DELETE em /commercial/configurations',
  `${writes.length} escrita(s): ${writes.map((call) => `${call.method} ${call.url}`).join(', ') || 'nenhuma'}`,
)

check(
  'HOM08-4',
  'nenhum DELETE em nenhuma rota da API',
  deletes.length === 0,
  '0 DELETE',
  `${deletes.length} DELETE`,
)

check(
  'HOM08-5',
  'nenhum método não seguro fora do login',
  unsafeCalls().length === 0,
  'apenas o POST /auth/login',
  unsafeCalls().map((call) => `${call.method} ${call.url}`).join(', ') || 'nenhum',
)

// ---------------------------------------------------------------------------
// Resumo
// ---------------------------------------------------------------------------
const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  login,
  checks,
  totals: {
    checks: checks.length,
    passed: checks.filter((item) => item.ok).length,
    failed: checks.filter((item) => !item.ok).length,
  },
  http: {
    configurationCalls: allConfig,
    consoleErrors,
  },
  screens: {
    catalog,
    workspace,
    rootRoute,
  },
}

writeFileSync(join(OUT_DIR, 'hom01-qa.json'), `${JSON.stringify(summary, null, 2)}\n`)

console.log(JSON.stringify({
  login,
  totals: summary.totals,
  failed: checks.filter((item) => !item.ok).map((item) => `${item.id}: ${item.label} (${item.observed})`),
  configurationCalls: allConfig,
  consoleErrors: consoleErrors.length,
  unsafe: unsafeCalls(),
}, null, 2))

socket.close()
chrome.kill('SIGTERM')
await sleep(500)
process.exit(summary.totals.failed === 0 ? 0 : 1)
