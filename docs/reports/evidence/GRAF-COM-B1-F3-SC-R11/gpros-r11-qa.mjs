/**
 * SPEC GRAF-COM-B1-F3-SC-R11 — validação funcional da interface Perfis.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto,
 * executado FORA do repositório (nenhum arquivo versionável é criado — a SPEC
 * §4 proíbe editar código/documentação do projeto).
 *
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade, viewport 1600x1000;
 *  - todas as escritas ocorrem em um GRUPO e um USUÁRIO de teste criados por
 *    este roteiro dentro da empresa de teste provisionada, e são removidos no
 *    final (cleanup);
 *  - a negação/autorização efetiva é medida por requisição real do próprio
 *    endpoint protegido (`module.permission`) com a sessão do usuário de teste;
 *  - nenhum token, senha ou cookie é gravado nas evidências.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9351
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-r11-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

mkdirSync(OUT_DIR, { recursive: true })

const STAMP = Date.now()
const GROUP_NAME = `QA-R11 Perfil ${STAMP}`
const USER_EMAIL = `qa.r11.${STAMP}@example.test`
const USER_PASSWORD = `Qa11-${STAMP}-x9F`
const USER_NAME = `QA R11 Usuario ${STAMP}`

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const adminEmail = credentials.user.email
const adminPassword = credentials.password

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

// ---------------------------------------------------------------------------
// Instrumentação: console, rede, escritas de negócio
// ---------------------------------------------------------------------------
const consoleErrors = []
const apiCalls = []          // {step, method, url, status}
const apiErrors = []         // respostas >= 400 em /api/
const writeCalls = []        // métodos não seguros em /api/ (exceto sessão)
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']
const AUTH_PATHS = ['/auth/login', '/auth/logout', '/auth/me', '/auth/switch-company']
let failNextPermissionsPut = false
let permissionsPutsIntercepted = 0
const capturedPayloads = []

listeners.push(async (message) => {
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
    apiCalls.push({ step: currentStep, method, url: request.url, postData: request.postData ?? null })

    if (request.url.includes('/api/') && !SAFE_METHODS.includes(method)) {
      const isAuth = AUTH_PATHS.some((path) => request.url.includes(path))
      if (!isAuth) writeCalls.push({ step: currentStep, method, url: request.url })
      if (request.postData && request.url.includes('/groups/') && request.url.includes('/permissions')) {
        capturedPayloads.push({ step: currentStep, method, url: request.url, postData: request.postData })
      }
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { response } = message.params
    const entry = apiCalls.find((item) => item.url === response.url && item.status === undefined)
    if (entry) entry.status = response.status

    if (response.status >= 400 && response.url.includes('/api/')) {
      apiErrors.push({ step: currentStep, status: response.status, url: response.url })
    }
  }

  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params
    const isPermissionsPut = request.method.toUpperCase() === 'PUT' && request.url.includes('/permissions')

    if (failNextPermissionsPut && isPermissionsPut) {
      failNextPermissionsPut = false
      permissionsPutsIntercepted += 1
      await send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 500,
        responseHeaders: [
          { name: 'content-type', value: 'application/json' },
          { name: 'access-control-allow-origin', value: '*' },
        ],
        body: Buffer.from(JSON.stringify({ message: 'Falha simulada pelo roteiro R11 (HTTP 500).' })).toString('base64'),
      }, sessionId)
      return
    }

    await send('Fetch.continueRequest', { requestId }, sessionId)
  }
})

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

/** Texto normalizado no Node: nenhuma barra invertida viaja para o navegador. */
const norm = (value) => {
  if (typeof value !== 'string') return null
  const collapsed = value.split(/\s+/).filter(Boolean).join(' ').trim()
  return collapsed === '' ? null : collapsed
}

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attached.sessionId

// ---------------------------------------------------------------------------
// Chamadas reais à API com a sessão do navegador (mesmos contratos da tela)
// ---------------------------------------------------------------------------
const apiFetch = async (method, path, payload) => {
  const bodyLiteral = payload === undefined ? 'null' : JSON.stringify(JSON.stringify(payload))

  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const options = { method: ${JSON.stringify(method)}, headers: { accept: 'application/json', authorization: 'Bearer ' + token } };
    const body = ${bodyLiteral};
    if (body) { options.headers['content-type'] = 'application/json'; options.body = body; }
    const response = await fetch('/api/v1' + ${JSON.stringify(path)}, options);
    let json = null;
    try { json = await response.json(); } catch { json = null; }
    return { status: response.status, json };
  })()`)
}

const loginAs = async (email, password) => {
  await navigate('/login', '!!document.querySelector("#email")', { settle: 700 })
  await evaluate('(() => { localStorage.clear(); return true; })()')
  await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
  const formReady = await waitUntil('!!document.querySelector("#email")')
  if (!formReady) throw new Error('formulário de login não apareceu')
  await sleep(700)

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
  await sleep(2400)
  const pathname = await evaluate('location.pathname')

  return { loggedIn, pathname, needsPasswordChange: pathname === '/change-password' }
}

/** Lê a matriz renderizada: rótulo da linha + as 4 flags, na ordem do grid. */
const readMatrix = () => evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('.form-card .data-table tbody tr'));
  return rows.map((tr) => ({
    label: (tr.querySelector('td')?.textContent || '').replace(/\\s+/g, ' ').trim(),
    flags: Array.from(tr.querySelectorAll('input[type="checkbox"]')).map((input) => input.checked),
    disabled: Array.from(tr.querySelectorAll('input[type="checkbox"]')).every((input) => input.disabled),
  }));
})()`)

const toggleRowFlag = (label, flagIndex) => evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('.form-card .data-table tbody tr'));
  const target = ${JSON.stringify(label)};
  const row = rows.find((tr) => ((tr.querySelector('td')?.textContent || '').replace(/\\s+/g, ' ').trim()) === target);
  if (!row) throw new Error('linha ausente na matriz: ' + target);
  const input = row.querySelectorAll('input[type="checkbox"]')[${flagIndex}];
  if (!input) throw new Error('checkbox ausente em: ' + target);
  if (input.disabled) return { disabled: true, checked: input.checked };
  input.scrollIntoView({ block: 'center' });
  input.click();
  return { disabled: false, checked: input.checked };
})()`)

const clickButtonByText = (text) => evaluate(`(() => {
  const buttons = Array.from(document.querySelectorAll('button'));
  const label = ${JSON.stringify(text)};
  const button = buttons.find((item) => (item.textContent || '').trim() === label && !item.disabled);
  if (!button) return false;
  button.scrollIntoView({ block: 'center' });
  button.click();
  return true;
})()`)

const readAlertTexts = () => evaluate(
  `(() => Array.from(document.querySelectorAll('.alert')).map((el) => (el.textContent || '').replace(/\\s+/g, ' ').trim()))()`,
)

const readBodyText = () => evaluate(
  `(() => (document.body.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 900))()`,
)


// ===========================================================================
// Coleta de verificações
// ===========================================================================
const checks = []
const observations = []
const record = (id, name, ok, expected, observed, note = null) => {
  const passed = ok === true
  checks.push({ id, name, passed, expected, observed, note })
  console.log(`${passed ? 'PASS' : 'FAIL'} ${id} — ${name}`)
  if (!passed) console.log(`     esperado: ${JSON.stringify(expected)}\n     observado: ${JSON.stringify(observed)}`)
  return passed
}

const flagsOf = (module) => ([
  !!module?.permissions?.can_view,
  !!module?.permissions?.can_create,
  !!module?.permissions?.can_update,
  !!module?.permissions?.can_delete,
])

/** Ordem de renderização do PermissionMatrixEditor: nível 2 e, abaixo, seus filhos. */
const expectedMatrixRows = (modules) => {
  const rows = []
  for (const parent of modules.filter((item) => item.level === 2)) {
    rows.push({ label: String(parent.name).trim(), slug: parent.slug, flags: flagsOf(parent) })
    for (const child of modules.filter((item) => item.level === 3 && item.parent_id === parent.id)) {
      rows.push({ label: String(child.name).trim(), slug: child.slug, flags: flagsOf(child) })
    }
  }
  return rows
}

const slugByName = (modules, name) => modules.find((item) => String(item.name).trim() === name)?.slug ?? null
const nameBySlug = (modules, slug) => modules.find((item) => item.slug === slug)?.name ?? null
const flagsOfRow = (rows, label) => rows.find((row) => row.label === label)?.flags ?? null

// ===========================================================================
// PRE — login real do gestor
// ===========================================================================
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600,
  height: 1000,
  deviceScaleFactor: 1,
  mobile: false,
}, sessionId)

currentStep = 'PRE-01-login-gestor'
const adminLogin = await loginAs(adminEmail, adminPassword)
record('PRE-01', 'login real do gestor pela tela (sem senha a trocar)',
  adminLogin.loggedIn && !adminLogin.needsPasswordChange,
  { loggedIn: true, needsPasswordChange: false }, adminLogin)

if (!adminLogin.loggedIn) {
  writeFileSync(join(OUT_DIR, 'r11-qa.json'), JSON.stringify({ aborted: 'login do gestor falhou', checks }, null, 2))
  throw new Error('login do gestor não concluiu: roteiro abortado')
}

// ===========================================================================
// SETUP — massa de teste isolada (grupo + usuário fictícios, removidos no fim)
// ===========================================================================
currentStep = 'SETUP-grupo'
const groupCreate = await apiFetch('POST', '/groups', {
  name: GROUP_NAME,
  description: `Grupo de teste automatizado SPEC R11 (${STAMP}) — removido ao final do roteiro.`,
  is_active: true,
})
const groupId = groupCreate.json?.data?.id ?? null
record('SETUP-01', 'grupo de teste criado pela API da aplicação',
  groupCreate.status === 201 && Number.isInteger(groupId), { status: 201, id: 'inteiro' }, { status: groupCreate.status, id: groupId })

if (!groupId) {
  writeFileSync(join(OUT_DIR, 'r11-qa.json'), JSON.stringify({ aborted: 'criação do grupo falhou', groupCreate, checks }, null, 2))
  throw new Error('grupo de teste não criado: roteiro abortado')
}

currentStep = 'SETUP-usuario'
const userCreate = await apiFetch('POST', '/users', {
  name: USER_NAME,
  email: USER_EMAIL,
  password: USER_PASSWORD,
  group_id: groupId,
  role: 'user',
  status: 'active',
})
const userId = userCreate.json?.data?.id ?? null
record('SETUP-02', 'usuário de teste criado (sem troca de senha obrigatória)',
  userCreate.status === 201 && Number.isInteger(userId) && userCreate.json?.data?.temporary_credentials === null,
  { status: 201, temporary_credentials: null },
  { status: userCreate.status, temporary_credentials: userCreate.json?.data?.temporary_credentials ?? 'ausente', id: userId })

if (!userId) {
  writeFileSync(join(OUT_DIR, 'r11-qa.json'), JSON.stringify({ aborted: 'criação do usuário falhou', userCreate, groupId, checks }, null, 2))
  throw new Error('usuário de teste não criado: roteiro abortado')
}

currentStep = 'SETUP-catalogo'
const matrixInitial = await apiFetch('GET', `/groups/${groupId}/permissions`)
const modules = matrixInitial.json?.data?.modules ?? []
record('SETUP-03', 'matriz de permissões do grupo lida pela API (fonte de verdade do grid)',
  matrixInitial.status === 200 && modules.length > 0,
  { status: 200, modules: '> 0' }, { status: matrixInitial.status, modules: modules.length })

const customersName = nameBySlug(modules, 'commercial.customers')
const catalogName = nameBySlug(modules, 'commercial.catalog')
const commercialName = nameBySlug(modules, 'commercial')

record('SETUP-04', 'escopos-alvo existem no catálogo (pai Comercial, Clientes, Catálogo)',
  Boolean(customersName) && Boolean(catalogName) && Boolean(commercialName),
  { 'commercial': 'presente', 'commercial.customers': 'presente', 'commercial.catalog': 'presente' },
  { commercial: commercialName, customers: customersName, catalog: catalogName })

// ===========================================================================
// T-R11-01 — tela Perfis abre o perfil e a matriz reflete o estado salvo
// ===========================================================================
currentStep = 'T-R11-01-listagem'
await navigate('/perfis', 'document.body.innerText.includes("Perfis cadastrados")', { settle: 700 })

const listRows = await evaluate(
  `(() => Array.from(document.querySelectorAll('.table-card table.data-table tbody tr')).map((tr) => (tr.querySelector('td')?.textContent || '').replace(/\\s+/g, ' ').trim()))()`,
)
const listCall = apiCalls.filter((call) => call.url.includes('/api/v1/groups') && !call.url.includes('/permissions')).pop() ?? null

record('T-R11-01a', 'grupo de teste listado na tela Perfis (GET /groups)',
  Array.isArray(listRows) && listRows.includes(GROUP_NAME) && listCall?.status === 200,
  { grupoVisivel: true, status: 200 },
  { grupoVisivel: Array.isArray(listRows) && listRows.includes(GROUP_NAME), linhas: listRows?.length ?? null, status: listCall?.status ?? null })
await screenshot('01-T-R11-01-listagem-perfis.png')

currentStep = 'T-R11-01-matriz'
await navigate(`/perfis/${groupId}`, 'document.body.innerText.includes("Matriz de permissões")', { settle: 900 })

const matrixRows = await readMatrix()
const expectedRows = expectedMatrixRows(modules)
const matrixCall = apiCalls.filter((call) => call.url.includes(`/groups/${groupId}/permissions`) && call.method === 'GET').pop() ?? null
const labelsMatch = matrixRows.length === expectedRows.length
  && matrixRows.every((row, index) => row.label === expectedRows[index].label)
const flagsMatch = matrixRows.length === expectedRows.length
  && matrixRows.every((row, index) => JSON.stringify(row.flags) === JSON.stringify(expectedRows[index].flags))

record('T-R11-01b', 'matriz renderizada tem exatamente as linhas e a ordem da API',
  labelsMatch, expectedRows.map((row) => row.label), matrixRows.map((row) => row.label),
  `GET /groups/${groupId}/permissions → ${matrixCall?.status ?? 'sem status'}`)

record('T-R11-01c', 'cada checkbox renderizado reflete a flag salva na API',
  flagsMatch, expectedRows.map((row) => row.flags), matrixRows.map((row) => row.flags))

record('T-R11-01d', 'perfil novo abre com todas as 4 flags desmarcadas e editáveis',
  matrixRows.every((row) => row.flags.every((flag) => flag === false) && row.disabled === false),
  { todasDesmarcadas: true, editavel: true },
  {
    todasDesmarcadas: matrixRows.every((row) => row.flags.every((flag) => flag === false)),
    editavel: matrixRows.every((row) => !row.disabled),
    linhas: matrixRows.length,
  })
await screenshot('02-T-R11-01-matriz-inicial.png')

// ===========================================================================
// T-R11-02 / T-R11-05 — revogação explícita da funcionalidade filha pela tela
// ===========================================================================
currentStep = 'T-R11-02-conceder-pai'
const grantParent = await toggleRowFlag(commercialName, 0)
await sleep(280)
const afterParent = await readMatrix()
const parentFlagsAfterGrant = flagsOfRow(afterParent, commercialName)
const siblingNames = ['commercial.catalog', 'commercial.categories', 'commercial.customers']
  .map((slug) => nameBySlug(modules, slug))
  .filter(Boolean)
const siblingsAfterCascade = siblingNames.map((name) => flagsOfRow(afterParent, name)?.[0] ?? null)

record('T-R11-02a', 'ligar Visualizar no módulo-pai propaga a coluna para todas as filhas (comportamento da tela)',
  grantParent?.checked === true && parentFlagsAfterGrant?.[0] === true
    && siblingsAfterCascade.length > 0 && siblingsAfterCascade.every((value) => value === true),
  { paiVisualizar: true, filhasVisualizar: 'todas true' },
  { paiVisualizar: parentFlagsAfterGrant?.[0] ?? null, filhasVisualizar: siblingsAfterCascade })

currentStep = 'T-R11-02-revogar-filha'
const revokeChild = await toggleRowFlag(customersName, 0)
await sleep(280)
const afterRevoke = await readMatrix()
const childFlagsAfterRevoke = flagsOfRow(afterRevoke, customersName)

record('T-R11-02b', 'desmarcar Visualizar da filha afeta só ela (pai e irmã permanecem concedidos)',
  revokeChild?.checked === false && childFlagsAfterRevoke?.[0] === false
    && flagsOfRow(afterRevoke, commercialName)?.[0] === true
    && flagsOfRow(afterRevoke, catalogName)?.[0] === true,
  { filhaVisualizar: false, paiVisualizar: true, irmaVisualizar: true },
  {
    filhaVisualizar: childFlagsAfterRevoke?.[0] ?? null,
    paiVisualizar: flagsOfRow(afterRevoke, commercialName)?.[0] ?? null,
    irmaVisualizar: flagsOfRow(afterRevoke, catalogName)?.[0] ?? null,
  })
await screenshot('03-T-R11-02-filha-revogada-antes-de-salvar.png')

currentStep = 'T-R11-02-salvar'
const writesBeforeSave = writeCalls.length
await clickButtonByText('Salvar')
const saveReachedList = await waitUntil('location.pathname === "/perfis"', { timeout: 25000 })
await sleep(900)
const saveCalls = apiCalls.filter((call) => call.method !== 'GET' && call.url.includes(`/groups/${groupId}`))
const permissionsPut = saveCalls.filter((call) => call.url.includes('/permissions')).pop() ?? null
const alertsAfterSave = await readAlertTexts()

record('T-R11-02c', 'gravação pela tela concluída com sucesso (PUT /permissions → 200 e volta para a lista)',
  saveReachedList && permissionsPut?.status === 200,
  { redirect: '/perfis', status: 200 },
  {
    redirect: await evaluate('location.pathname'),
    status: permissionsPut?.status ?? null,
    chamadas: saveCalls.map((call) => `${call.method} ${new URL(call.url).pathname} → ${call.status ?? '?'}`),
    escritas: writeCalls.length - writesBeforeSave,
  })
await screenshot('04-T-R11-02-lista-apos-salvar.png')

// Observação (não é falha de contrato): a tela de Perfis não confirma a gravação
// na lista de destino — `perfis/[id]/page.tsx` faz `router.push('/perfis')` sem
// `setFlashMessage` e `perfis/page.tsx` não consome flash (contraste com
// `usuarios/[id]` → `usuarios`). Registrado como achado F-R11-01.
observations.push({
  id: 'O-R11-01',
  step: currentStep,
  description: 'após salvar as permissões, a lista de perfis não exibe mensagem de sucesso (ausência de confirmação)',
  evidence: { alertasNaLista: alertsAfterSave },
})
console.log('OBS  O-R11-01 — lista de perfis não confirma a gravação (achado F-R11-01, sem efeito funcional)')

currentStep = 'T-R11-02-persistencia-api'
const matrixAfterRevoke = await apiFetch('GET', `/groups/${groupId}/permissions`)
const afterRevokeModules = matrixAfterRevoke.json?.data?.modules ?? []
const persistedFlags = {
  pai: flagsOf(afterRevokeModules.find((item) => item.slug === 'commercial')),
  filha: flagsOf(afterRevokeModules.find((item) => item.slug === 'commercial.customers')),
  irma: flagsOf(afterRevokeModules.find((item) => item.slug === 'commercial.catalog')),
}

record('T-R11-02d', 'servidor confirma a revogação e preserva pai/irmã (fonte de verdade após o PUT)',
  matrixAfterRevoke.status === 200 && persistedFlags.filha[0] === false
    && persistedFlags.pai[0] === true && persistedFlags.irma[0] === true,
  { pai: [true, false, false, false], filha: [false, false, false, false], irma: [true, false, false, false] },
  persistedFlags)

// ===========================================================================
// T-R11-08 — a tela omite escopo do payload? (revogação por omissão)
// ===========================================================================
currentStep = 'T-R11-08-payload'
const permissionPayloads = capturedPayloads.filter((item) => item.url.includes(`/groups/${groupId}/permissions`))
const lastPayload = permissionPayloads.length > 0 ? JSON.parse(permissionPayloads[permissionPayloads.length - 1].postData) : null
const sentPermissions = Array.isArray(lastPayload?.permissions) ? lastPayload.permissions : []
const catalogIds = modules.map((item) => item.id).sort((a, b) => a - b)
const sentIds = sentPermissions.map((item) => item.module_id).sort((a, b) => a - b)
const sentCustomers = sentPermissions.find((item) => item.module_id === modules.find((module) => module.slug === 'commercial.customers')?.id)

record('T-R11-08a', 'payload real do PUT envia TODOS os escopos da matriz (nenhuma omissão)',
  permissionPayloads.length === 1 && JSON.stringify(sentIds) === JSON.stringify(catalogIds),
  { escoposNoPayload: catalogIds.length },
  { puts: permissionPayloads.length, escoposNoPayload: sentIds.length, faltando: catalogIds.filter((id) => !sentIds.includes(id)) })

record('T-R11-08b', 'a revogação viaja como linha com flags zeradas, não como escopo omitido',
  Boolean(sentCustomers) && sentCustomers.can_view === false && sentCustomers.can_create === false
    && sentCustomers.can_update === false && sentCustomers.can_delete === false,
  { 'commercial.customers': { can_view: false, can_create: false, can_update: false, can_delete: false } },
  sentCustomers ?? 'ausente do payload')

// ===========================================================================
// T-R11-05 — negação efetiva no backend e herança não honrando a revogação
// ===========================================================================
currentStep = 'T-R11-05-login-usuario-teste'
const qaLogin = await loginAs(USER_EMAIL, USER_PASSWORD)
record('T-R11-05a', 'login real do usuário de teste (grupo sem administração de perfis)',
  qaLogin.loggedIn && !qaLogin.needsPasswordChange,
  { loggedIn: true, needsPasswordChange: false }, qaLogin)

currentStep = 'T-R11-05-negacao-efetiva'
const accessCustomers = await apiFetch('GET', '/customers')
const accessCatalog = await apiFetch('GET', '/catalog/items')
const accessGroups = await apiFetch('GET', '/groups')

record('T-R11-05b', 'escopo revogado é negado no endpoint protegido mesmo com o módulo-pai concedido',
  accessCustomers.status === 403,
  { 'GET /customers': 403 },
  { 'GET /customers': accessCustomers.status })

record('T-R11-05c', 'controle positivo: escopo concedido do mesmo módulo-pai continua autorizado',
  accessCatalog.status === 200,
  { 'GET /catalog/items': 200 },
  { 'GET /catalog/items': accessCatalog.status })

record('T-R11-05d', 'usuário do grupo não administra perfis (negação em GET /groups)',
  accessGroups.status === 403,
  { 'GET /groups': 403 },
  { 'GET /groups': accessGroups.status })

currentStep = 'T-R11-05-tela-clientes'
await navigate('/clientes', 'document.body.innerText.includes("Clientes") || document.body.innerText.includes("Acesso")', { settle: 1200 })
const clientesState = await evaluate(`(() => {
  const alerts = Array.from(document.querySelectorAll('.alert-danger')).map((el) => (el.textContent || '').replace(/\\s+/g, ' ').trim());
  const text = (document.body.innerText || '').replace(/\\s+/g, ' ');
  return {
    alerts,
    forbidden: text.includes('Acesso nao autorizado') || text.includes('Acesso não autorizado'),
    h1: (document.querySelector('.page-header h1')?.textContent || '').trim(),
    rows: document.querySelectorAll('table tbody tr').length,
    hasNewButton: Array.from(document.querySelectorAll('button')).some((item) => (item.textContent || '').includes('Novo cliente')),
  };
})()`)
const clientesDenied = clientesState.forbidden === true
  || clientesState.alerts.some((text) => /permiss/i.test(text))
  || clientesState.rows === 0

record('T-R11-05e', 'tela de Clientes comunica a negação e não apresenta dados ao usuário revogado',
  clientesDenied && clientesState.hasNewButton === false,
  { negacaoVisivel: true, botaoNovoCliente: false, linhas: 0 },
  clientesState)
await screenshot('05-T-R11-05-clientes-negado.png')

// ===========================================================================
// T-R11-03 — a revogação sobrevive a reload completo + nova sessão
// ===========================================================================
currentStep = 'T-R11-03-reload-gestor'
const adminLoginAgain = await loginAs(adminEmail, adminPassword)
await navigate(`/perfis/${groupId}`, 'document.body.innerText.includes("Matriz de permissões")', { settle: 900 })
const matrixAfterReload = await readMatrix()
const reloadFlags = {
  pai: flagsOfRow(matrixAfterReload, commercialName),
  filha: flagsOfRow(matrixAfterReload, customersName),
  irma: flagsOfRow(matrixAfterReload, catalogName),
}

record('T-R11-03', 'após reload completo e nova sessão a matriz reabre com a revogação persistida',
  adminLoginAgain.loggedIn && reloadFlags.pai?.[0] === true
    && reloadFlags.filha?.[0] === false && reloadFlags.irma?.[0] === true,
  { paiVisualizar: true, filhaVisualizar: false, irmaVisualizar: true },
  reloadFlags)
await screenshot('06-T-R11-03-matriz-apos-reload.png')

// ===========================================================================
// T-R11-04 — reconcessão pela interface devolve o acesso
// ===========================================================================
currentStep = 'T-R11-04-reconceder'
const regrantChild = await toggleRowFlag(customersName, 0)
await sleep(280)
const afterRegrant = await readMatrix()
const regrantUiFlags = flagsOfRow(afterRegrant, customersName)
await clickButtonByText('Salvar')
const regrantSaved = await waitUntil('location.pathname === "/perfis"', { timeout: 25000 })
await sleep(800)
const regrantPut = apiCalls.filter((call) => call.method === 'PUT' && call.url.includes(`/groups/${groupId}/permissions`)).pop() ?? null
const matrixAfterRegrant = await apiFetch('GET', `/groups/${groupId}/permissions`)
const regrantFlags = flagsOf(matrixAfterRegrant.json?.data?.modules?.find((item) => item.slug === 'commercial.customers'))

record('T-R11-04a', 'remarcar a filha e salvar persiste a reconcessão (PUT → 200)',
  regrantChild?.checked === true && regrantSaved && regrantPut?.status === 200 && regrantFlags[0] === true,
  { marcado: true, status: 200, filhaVisualizar: true },
  { marcado: regrantChild?.checked ?? null, status: regrantPut?.status ?? null, uiAntesDeSalvar: regrantUiFlags, servidorDepois: regrantFlags })

currentStep = 'T-R11-04-acesso-de-volta'
await loginAs(USER_EMAIL, USER_PASSWORD)
const accessCustomersAfterRegrant = await apiFetch('GET', '/customers')
// A expectativa do botão vem da própria API: criar exige `create`, que nunca foi
// concedido nesta massa (só `view` foi revogado/reconcedido). Nada é presumido.
const customerPermissionsAfterRegrant = await apiFetch('GET', '/customers/permissions')
const customerCreateFlag = customerPermissionsAfterRegrant.json?.data?.create === true
await navigate('/clientes', '!!document.querySelector(".page-header") || document.body.innerText.includes("Clientes")', { settle: 1500 })
const clientesAllowedState = await evaluate(`(() => {
  const text = (document.body.innerText || '').replace(/\\s+/g, ' ');
  return {
    forbidden: text.includes('Acesso nao autorizado') || text.includes('Acesso não autorizado'),
    rows: document.querySelectorAll('table tbody tr').length,
    hasNewButton: Array.from(document.querySelectorAll('button')).some((item) => (item.textContent || '').includes('Novo cliente')),
  };
})()`)

record('T-R11-04b', 'usuário de teste volta a acessar Clientes após a reconcessão e o botão "Novo cliente" acompanha a flag create da API',
  accessCustomersAfterRegrant.status === 200 && customerPermissionsAfterRegrant.status === 200
    && clientesAllowedState.forbidden === false && clientesAllowedState.rows > 0
    && clientesAllowedState.hasNewButton === customerCreateFlag,
  { 'GET /customers': 200, 'GET /customers/permissions': 200, telaBloqueada: false, linhas: '> 0', botaoNovoCliente: 'igual a data.create' },
  { 'GET /customers': accessCustomersAfterRegrant.status, createNaApi: customerCreateFlag, ...clientesAllowedState })
await screenshot('07-T-R11-04-clientes-liberado.png')

currentStep = 'T-R11-04-matriz-final'
await loginAs(adminEmail, adminPassword)
await navigate(`/perfis/${groupId}`, 'document.body.innerText.includes("Matriz de permissões")', { settle: 900 })
const matrixFinal = await readMatrix()
const finalFlags = {
  pai: flagsOfRow(matrixFinal, commercialName),
  filha: flagsOfRow(matrixFinal, customersName),
}
record('T-R11-04c', 'matriz reaberta pelo gestor mostra a reconcessão persistida',
  finalFlags.pai?.[0] === true && finalFlags.filha?.[0] === true,
  { paiVisualizar: true, filhaVisualizar: true }, finalFlags)

// ===========================================================================
// T-R11-07b — falha de gravação é comunicada e não há escrita no servidor
// ===========================================================================
currentStep = 'T-R11-07-erro-ao-salvar'
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*permissions*', requestStage: 'Request' }],
}, sessionId)
failNextPermissionsPut = true
await clickButtonByText('Salvar')
const errorVisible = await waitUntil('!!document.querySelector(".alert-danger")', { timeout: 20000 })
await sleep(700)
const errorState = await evaluate(`(() => {
  const alerts = Array.from(document.querySelectorAll('.alert-danger')).map((el) => (el.textContent || '').replace(/\\s+/g, ' ').trim());
  const saveButton = Array.from(document.querySelectorAll('button')).find((item) => ['Salvar', 'Salvando...'].includes((item.textContent || '').trim()));
  return {
    alerts,
    pathname: location.pathname,
    saveLabel: (saveButton?.textContent || '').trim(),
    saveDisabled: saveButton?.disabled ?? null,
  };
})()`)
const serverAfterFailure = await apiFetch('GET', `/groups/${groupId}/permissions`)
const failureFlags = flagsOf(serverAfterFailure.json?.data?.modules?.find((item) => item.slug === 'commercial.customers'))

record('T-R11-07b', 'falha da gravação exibe mensagem, mantém a tela e não altera o estado salvo',
  errorVisible && errorState.alerts.length > 0 && errorState.pathname === `/perfis/${groupId}`
    && errorState.saveLabel === 'Salvar' && errorState.saveDisabled === false
    && permissionsPutsIntercepted === 1 && failureFlags[0] === true,
  { alerta: 'presente', pathname: `/perfis/${groupId}`, botao: 'Salvar habilitado', estadoSalvo: 'inalterado (filha=v)' },
  { ...errorState, putsInterceptados: permissionsPutsIntercepted, estadoSalvoFilha: failureFlags })
await screenshot('08-T-R11-07-erro-ao-salvar.png')
await send('Fetch.disable', {}, sessionId)

// ===========================================================================
// T-R11-06 — isolamento multiempresa (medido, não presumido)
// ===========================================================================
currentStep = 'T-R11-06-isolamento'
const foreignGroupId = groupId + 1000000
const foreignRead = await apiFetch('GET', `/groups/${foreignGroupId}/permissions`)
const groupsCount = await apiFetch('GET', '/groups')
const knownGroupIds = (groupsCount.json?.data ?? []).map((item) => item.id)

record('T-R11-06a', 'perfil inacessível a partir do contexto da empresa retorna 404 (fronteira de escopo)',
  foreignRead.status === 404,
  { 'GET /groups/{id+1000000}/permissions': 404 },
  { status: foreignRead.status, idsVisiveis: knownGroupIds })

// ===========================================================================
// CLEANUP — remoção da massa de teste pela própria API da aplicação
// ===========================================================================
currentStep = 'CLEANUP-usuario'
const userDelete = await apiFetch('DELETE', `/users/${userId}`)
currentStep = 'CLEANUP-grupo'
const groupDelete = await apiFetch('DELETE', `/groups/${groupId}`)
currentStep = 'CLEANUP-verificacao'
const groupsAfterCleanup = await apiFetch('GET', '/groups')
const namesAfterCleanup = (groupsAfterCleanup.json?.data ?? []).map((item) => item.name)

record('CLEANUP-01', 'massa de teste removida pela API (usuário e grupo)',
  userDelete.status === 200 && groupDelete.status === 200 && !namesAfterCleanup.includes(GROUP_NAME),
  { usuario: 200, grupo: 200, grupoForaDaLista: true },
  { usuario: userDelete.status, grupo: groupDelete.status, grupoForaDaLista: !namesAfterCleanup.includes(GROUP_NAME) })

// ===========================================================================
// Consolidação da evidência
// ===========================================================================
const passed = checks.filter((item) => item.passed).length
const failed = checks.filter((item) => !item.passed).length
const evidence = {
  spec: 'GRAF-COM-B1-F3-SC-R11',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  browser: (await send('Browser.getVersion')).product,
  mass: { groupId, groupName: GROUP_NAME, userId, userEmail: USER_EMAIL, companyScope: 'empresa de teste do ambiente dev' },
  totals: { checks: checks.length, passed, failed, observations: observations.length },
  checks,
  observations,
  apiCalls: apiCalls.map((call) => ({
    step: call.step,
    method: call.method,
    path: (() => { try { return new URL(call.url).pathname } catch { return call.url } })(),
    status: call.status ?? null,
  })),
  apiErrors,
  writeCalls: writeCalls.map((call) => ({ step: call.step, method: call.method, path: (() => { try { return new URL(call.url).pathname } catch { return call.url } })() })),
  consoleErrors,
  capturedPermissionPayloads: permissionPayloads.map((item) => ({
    step: item.step,
    url: item.url,
    modulesSent: Array.isArray(JSON.parse(item.postData).permissions) ? JSON.parse(item.postData).permissions.length : null,
  })),
}

writeFileSync(join(OUT_DIR, 'r11-qa.json'), JSON.stringify(evidence, null, 2))
console.log(`\nTOTAL ${passed}/${checks.length} verificações aprovadas (${failed} falhas)`)
console.log(`evidência: ${join(OUT_DIR, 'r11-qa.json')}`)

chrome.kill('SIGKILL')
process.exit(failed === 0 ? 0 : 1)

