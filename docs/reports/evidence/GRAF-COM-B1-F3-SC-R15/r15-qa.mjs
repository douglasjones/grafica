/**
 * GRAF-COM-B1-F3-SC-R15 — homologação integrada de Perfis & Permissões
 * (R06 / R07 / R13 / R14), em navegador real + backend real + banco isolado.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - empilhamento descartável: frontend/backend/MySQL/nginx do projeto
 *    `gpros-grafica-r15` (banco próprio, nenhuma escrita no ambiente de dev);
 *  - login real pela tela, sessão de verdade, viewport 1600x1000;
 *  - toda escrita é feita pela UI (clique/tecla) ou pelo contrato HTTP com o
 *    token real da sessão; nenhum `UPDATE` de conveniência no banco;
 *  - o banco é lido por `docker exec … mysql` apenas como **prova** do estado
 *    persistido (nunca para alterar dados de negócio);
 *  - senhas nunca são impressas: lidas de /tmp/gpros-r15/creds-a.json e de
 *    /tmp/gpros-r15/env.r15, ambos fora do repositório e 0600.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8199'
// next dev compila rotas sob demanda: a primeira visita pode levar dezenas de segundos.
const LOGIN_TIMEOUT_MS = 60000
const PAGE_TIMEOUT_MS = 180000
const TMP_DIR = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = `${TMP_DIR}/evidence`
const PORT = 9351
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-r15-'))

/**
 * Progresso em tempo real. Sem isto uma rodada presa em um `waitUntil` de 180 s
 * fica muda no log — foi o que fez a primeira execução parecer travada.
 */
function progress(message) {
  console.log(`[${String(Math.round((Date.now() - BOOT_AT) / 1000)).padStart(4)}s] ${message}`)
}
const BOOT_AT = Date.now()

const MYSQL_CONTAINER = 'gpros_grafica_r15_mysql'
const MYSQL_DB = 'gpros_r15'
const MYSQL_USER = 'gpros_r15'

mkdirSync(OUT_DIR, { recursive: true })

// --- Segredos: lidos de arquivos fora do repositório ------------------------
const credsA = JSON.parse(readFileSync(join(TMP_DIR, 'creds-a.json'), 'utf8'))
const envFile = readFileSync(join(TMP_DIR, 'env.r15'), 'utf8')
const envValue = (key) => {
  const line = envFile.split('\n').find((item) => item.startsWith(`${key}=`))
  return line ? line.slice(key.length + 1).trim() : ''
}

const ADMIN_A = { email: credsA.user.email, password: credsA.password }
const TEST_PASSWORD = envValue('R15_TEST_PASSWORD')
const MYSQL_PASSWORD = envValue('R15_MYSQL_APP_PASSWORD')

const ACCOUNTS = {
  adminA: ADMIN_A,
  adminB: { email: 'r15.admin.b@gpros-grafica.test', password: TEST_PASSWORD },
  limitedA: { email: 'r15.limitado.a@gpros-grafica.test', password: TEST_PASSWORD },
}

const COMPANY_A_ID = Number(credsA.company.id)
const LIMITED_USER_ID = 3
const CUSTOMER_SLUG = 'commercial.customers'
const CUSTOMER_LABEL = 'Clientes'

// --- Chrome + DevTools -----------------------------------------------------
// Uma instância órfã da rodada anterior segura a porta CDP e o novo Chrome não
// consegue publicar a própria sessão: as execuções seguintes passam a falar com
// o navegador antigo (perfil temporário morto) e travam sem log.
const stale = spawnSync('pkill', ['-f', `remote-debugging-port=${PORT}`], { encoding: 'utf8' })
if (stale.status === 0) progress(`PRE-FLIGHT navegador orfao na porta ${PORT} encerrado`)
await new Promise((resolve) => setTimeout(resolve, 600))

progress(`BOOT chrome porta ${PORT} perfil ${PROFILE}`)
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
  throw new Error('Chrome/DevTools nao respondeu')
}

const wsUrl = await waitForDevtools()
progress(`CDP ${wsUrl}`)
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
const apiCalls = []
const writes = []
const httpErrors = []
const screenshots = []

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

function send(method, params = {}, sid) {
  messageId += 1
  const id = messageId
  const payload = { id, method, params }
  if (sid) payload.sessionId = sid

  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify(payload))
  })
}

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attached.sessionId

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)


// --- Captura de tráfego: só o que o roteiro precisa provar -----------------
listeners.push((message) => {
  if (message.method === 'Network.requestWillBeSent') {
    const { request } = message.params
    if (!request.url.includes('/api/v1')) return

    apiCalls.push({
      step: currentStep,
      requestId: message.params.requestId,
      method: request.method,
      url: request.url.replace(BASE_URL, ''),
      body: request.postData ? request.postData.slice(0, 6000) : null,
      status: null,
    })

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      writes.push({ step: currentStep, method: request.method, url: request.url.replace(BASE_URL, '') })
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { response } = message.params
    if (!response.url.includes('/api/v1')) return

    const call = apiCalls.find((item) => item.requestId === message.params.requestId)
    if (call) call.status = response.status

    if (response.status >= 400) {
      httpErrors.push({ step: currentStep, status: response.status, url: response.url.replace(BASE_URL, '') })
    }
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Runtime.exceptionThrown') {
    consoleErrors.push({
      step: currentStep,
      text: message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text,
    })
  }
})

// --- Utilitários de driver -------------------------------------------------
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

async function waitUntil(expression, { timeout = 30000, interval = 180 } = {}) {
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

async function navigate(path, readyExpression, { settle = 900, timeout = PAGE_TIMEOUT_MS } = {}) {
  const legStart = Date.now()
  progress(`nav ${path}`)
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)

  if (!(await waitUntil(readyExpression, { timeout }))) {
    throw new Error(`tela nao ficou pronta em ${path} [passo: ${currentStep}]`)
  }

  await sleep(settle)
  progress(`ok  ${path} ${Date.now() - legStart}ms`)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
  return name
}

/** Clique DOM real (mesmo caminho que o usuário: `click()` do elemento). */
async function click(selector) {
  await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('elemento ausente: ' + ${JSON.stringify(selector)});
    el.scrollIntoView({ block: 'center' });
    el.click();
    return true;
  })()`)
  await sleep(450)
}

/** Clique por texto exato em um seletor (botões da tela). */
async function clickByText(selector, text) {
  await evaluate(`(() => {
    const items = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
    const el = items.find((item) => (item.textContent || '').trim() === ${JSON.stringify(text)});
    if (!el) throw new Error('botao ausente: ' + ${JSON.stringify(text)});
    el.scrollIntoView({ block: 'center' });
    el.click();
    return true;
  })()`)
  await sleep(450)
}

/**
 * Preenche campos controlados pelo React usando o setter nativo + evento
 * `input` — o mesmo caminho que a digitação dispara.
 */
async function typeByLabel(label, text) {
  return evaluate(`(() => {
    const groups = Array.from(document.querySelectorAll('.form-group'));
    const group = groups.find((item) => (item.querySelector('.form-label')?.textContent || '').trim() === ${JSON.stringify(label)});
    const el = group?.querySelector('input, textarea');
    if (!el) throw new Error('campo ausente: ' + ${JSON.stringify(label)});
    el.focus();
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}

/** Alterar o `<select>` de Status (React escuta `change`). */
async function selectByLabel(label, value) {
  return evaluate(`(() => {
    const groups = Array.from(document.querySelectorAll('.form-group'));
    const group = groups.find((item) => (item.querySelector('.form-label')?.textContent || '').trim() === ${JSON.stringify(label)});
    const el = group?.querySelector('select');
    if (!el) throw new Error('select ausente: ' + ${JSON.stringify(label)});
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value;
  })()`)
}

/** Marca/desmarca a célula da matriz (0=Visualizar, 1=Registrar, 2=Editar, 3=Excluir). */
async function toggleMatrix(label, column, checked) {
  return evaluate(`(() => {
    const rows = Array.from(document.querySelectorAll('table.data-table tbody tr'));
    const row = rows.find((tr) => ((tr.querySelector('td')?.textContent) || '').trim().startsWith(${JSON.stringify(label)}));
    if (!row) throw new Error('linha da matriz ausente: ' + ${JSON.stringify(label)});
    const boxes = row.querySelectorAll('input[type="checkbox"]');
    const box = boxes[${column}];
    if (!box) throw new Error('coluna ' + ${column} + ' ausente');
    box.scrollIntoView({ block: 'center' });
    if (box.checked !== ${Boolean(checked)}) box.click();
    return { checked: box.checked, columns: boxes.length };
  })()`)
}


/**
 * Desmarca as 4 colunas de uma linha da matriz. A ordem importa: o editor aplica
 * `normalizeRule`, que reacende "Visualizar" enquanto houver Registrar/Editar/
 * Excluir marcados — desmarcar "Visualizar" primeiro seria revertido na hora,
 * sem aviso na tela.
 */
async function clearRow(label) {
  const steps = []
  for (const column of [3, 2, 1, 0]) {
    steps.push(await toggleMatrix(label, column, false))
  }

  return { steps, ...(await readRow(label)) }
}

/** Estado final de uma linha da matriz, lido do DOM. */
const readRow = (label) => evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('table.data-table tbody tr'));
  const row = rows.find((tr) => ((tr.querySelector('td')?.textContent) || '').trim().startsWith(${JSON.stringify(label)}));
  if (!row) throw new Error('linha da matriz ausente: ' + ${JSON.stringify(label)});
  const boxes = Array.from(row.querySelectorAll('input[type="checkbox"]'));
  return { checked: boxes[0]?.checked ?? null, flags: boxes.map((box) => box.checked) };
})()`)

const readMatrix = () => evaluate(`(() => {
  return Array.from(document.querySelectorAll('table.data-table tbody tr')).map((tr) => {
    const cell = tr.querySelector('td');
    const label = ((cell?.textContent) || '').trim().split('\\n')[0].trim();
    const boxes = Array.from(tr.querySelectorAll('input[type="checkbox"]')).map((box) => box.checked);
    return { label, flags: boxes };
  });
})()`)

/** Linhas da listagem de perfis (nome, base, usuários, status). */
const readProfileRows = () => evaluate(`(() => {
  return Array.from(document.querySelectorAll('table.data-table tbody tr')).map((tr) => {
    const cells = Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').trim());
    return { name: cells[0], template: cells[1], users: cells[2], status: cells[3] };
  });
})()`)

const pagePath = () => evaluate('location.pathname + location.search')

// --- Banco isolado: leitura somente (prova do estado persistido) -----------
function dbRows(sql) {
  const result = spawnSync('docker', [
    'exec', '-e', `MYSQL_PWD=${MYSQL_PASSWORD}`, MYSQL_CONTAINER,
    'mysql', '-N', '-B', `-u${MYSQL_USER}`, MYSQL_DB, '-e', sql,
  ], { encoding: 'utf8' })

  if (result.status !== 0) {
    throw new Error(`mysql falhou: ${(result.stderr || '').slice(0, 400)}`)
  }

  return (result.stdout || '')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => line.split('\t'))
}

const dbScalar = (sql) => dbRows(sql)[0]?.[0] ?? null

// `groups` e palavra reservada do MySQL: o identificador precisa de crase.
const GROUPS = String.fromCharCode(96) + 'groups' + String.fromCharCode(96)

// --- Contrato HTTP com o token real da sessão ------------------------------
async function apiCall(method, path, body) {
  const result = await evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const options = {
      method: ${JSON.stringify(method)},
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
    };
    const payload = ${body === undefined ? 'null' : JSON.stringify(JSON.stringify(body))};
    if (payload !== null) options.body = payload;

    const response = await fetch(${JSON.stringify(`/api/v1${path}`)}, options);
    let parsed = null;
    try { parsed = await response.json(); } catch (error) { parsed = null; }
    return { status: response.status, body: parsed };
  })()`)

  return result
}

// --- Sessões ---------------------------------------------------------------
/**
 * O React só reage ao evento depois de hidratar; escrever antes disso deixa o
 * estado do formulário vazio e o POST sai com `login` obrigatório (422).
 */
const HYDRATED_EXPR = `(() => {
  const el = document.querySelector('#email');
  if (!el) return false;
  return Object.keys(el).some((key) => key.startsWith('__reactFiber$') || key.startsWith('__reactProps$'));
})()`

async function fillLoginForm(account) {
  await waitUntil(HYDRATED_EXPR, { timeout: PAGE_TIMEOUT_MS })

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const state = await evaluate(`(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      const email = document.querySelector('#email');
      const password = document.querySelector('#password');
      setter.call(email, ${JSON.stringify(account.email)});
      email.dispatchEvent(new Event('input', { bubbles: true }));
      email.dispatchEvent(new Event('change', { bubbles: true }));
      setter.call(password, ${JSON.stringify(account.password)});
      password.dispatchEvent(new Event('input', { bubbles: true }));
      password.dispatchEvent(new Event('change', { bubbles: true }));
      const tracked = !email._valueTracker || email._valueTracker.getValue() === email.value;
      return { email: email.value, passwordLength: password.value.length, tracked };
    })()`)

    if (state.tracked && state.email === account.email) return state
    await sleep(400)
  }

  throw new Error('formulario de login nao aceitou os valores digitados')
}

async function attemptLogin(account) {
  progress(`login ${account.email}`)
  await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)

  if (!(await waitUntil("!!document.querySelector('#email')", { timeout: PAGE_TIMEOUT_MS }))) {
    return { ok: false, status: null }
  }

  await fillLoginForm(account)
  await sleep(200)

  const from = mark()
  await evaluate("document.querySelector('form button[type=\"submit\"]').click()")

  const ok = await waitUntil(
    "location.pathname !== '/login' && !!localStorage.getItem('gpros_token')",
    { timeout: LOGIN_TIMEOUT_MS },
  )
  const post = callsMatching('POST', '/api/v1/auth/login', from)[0] ?? null

  progress(`login ${account.email} ${ok ? 'ok' : 'FALHOU'} status=${post?.status ?? '-'}`)
  return { ok, status: post?.status ?? null }
}

async function login(account, { expectSuccess = true } = {}) {
  let last = { ok: false, status: null }

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    last = await attemptLogin(account)
    if (last.ok || !expectSuccess) break
    console.log(`LOGIN retry ${account.email} tentativa ${attempt} status=${last.status}`)
    await sleep(1500)
  }

  if (expectSuccess && !last.ok) {
    const diagnosis = await evaluate(
      "({ path: location.pathname, token: !!localStorage.getItem('gpros_token'), text: (document.body.innerText || '').slice(0, 200) })",
    ).catch(() => ({}))
    const lastCalls = apiCalls.slice(-4).map((item) => `${item.method} ${item.url} -> ${item.status}`)
    throw new Error(
      `login falhou para ${account.email} ${JSON.stringify(diagnosis)} ultimas chamadas: ${JSON.stringify(lastCalls)}`,
    )
  }

  // Overlay de transição (GRAF-ESTAB-02.D2) precisa liberar antes de seguir.
  await waitUntil("!document.querySelector('.app-transition, [data-auth-transition=\"true\"]')", { timeout: 30000 })
  await sleep(900)

  return last.ok
}

/** Logout pelo botão real do cabeçalho. */
async function logout() {
  currentStep = `logout:${currentStep}`
  await evaluate(`(() => {
    const button = document.querySelector('button[aria-label="Sair do sistema"]');
    if (button) { button.click(); return 'clicked'; }
    localStorage.removeItem('gpros_token');
    return 'storage';
  })()`)

  await waitUntil("location.pathname.startsWith('/login') || !localStorage.getItem('gpros_token')", { timeout: PAGE_TIMEOUT_MS })
  await sleep(800)
}

// --- Registro das verificações --------------------------------------------
const checks = {}
let assertionCount = 0

/**
 * Defeito de produto observado: não é falha do roteiro, é a evidência de que o
 * comportamento real difere do contrato. Fica no relatório separado das
 * asserções para que a rodada continue provando os demais fluxos.
 */
const defects = []

function finding(id, title, { observed, expected, evidence = [], severity = 'defeito', note = null }) {
  defects.push({ id, title, severity, observed, expected, evidence, note })
}

function record(key, title, assertions, notes = [], blockedBy = null) {
  assertionCount += assertions.filter((item) => item.ok).length

  checks[key] = {
    title,
    // Um defeito de produto bloqueia a verificação mesmo com asserções verdes:
    // aprovar R15-01 com aviso técnico na tela seria evidência falsa.
    passed: assertions.every((item) => item.ok) && blockedBy === null,
    blockedBy,
    assertions: assertions.map((item) => ({
      label: item.label,
      ok: Boolean(item.ok),
      actual: item.actual ?? null,
      expected: item.expected ?? null,
    })),
    notes,
  }

  const failed = assertions.filter((item) => !item.ok)
  console.log(`${failed.length === 0 && !blockedBy ? 'OK  ' : 'FALHA'} ${key} — ${title} (${assertions.length} asserções)`)
  failed.forEach((item) => {
    console.log(`      x ${item.label} | atual=${JSON.stringify(item.actual)} esperado=${JSON.stringify(item.expected)}`)
  })
  if (blockedBy) console.log(`      ! BLOQUEADO POR DEFEITO DE PRODUTO: ${blockedBy}`)
}

const assert = (label, actual, expected) => ({
  label,
  ok: JSON.stringify(actual) === JSON.stringify(expected),
  actual,
  expected,
})

const lastCall = (method, urlIncludes) => [...apiCalls]
  .reverse()
  .find((call) => call.method === method && call.url.includes(urlIncludes))

const callsMatching = (method, urlIncludes, fromIndex = 0) => apiCalls
  .slice(fromIndex)
  .filter((call) => call.method === method && call.url.includes(urlIncludes))

const mark = () => apiCalls.length


// ---------------------------------------------------------------------------
// Cenários
// ---------------------------------------------------------------------------

const PROFILE_NAME = 'R15 Perfil Operacao'
const PROFILE_NAME_EDITED = 'R15 Perfil Operacao (editado)'
const PROFILE_DESCRIPTION = 'Perfil criado pela tela durante a homologacao R15.'

const MATRIX_READY = "document.querySelectorAll('table.data-table tbody tr').length > 8"
const LIST_READY = "!!document.querySelector('h1') && (document.querySelectorAll('table.data-table tbody tr').length > 0 || !!document.querySelector('.empty-state'))"
/**
 * Shell autenticado: `/` é um redirect de servidor para `/login`, portanto a
 * entrada real depois do login é `/meu-trabalho` (DEFAULT_AUTHENTICATED_ROUTE) —
 * navegar para `/` sempre termina no formulário de login, sem barra lateral. O
 * link fixo "Meu Trabalho" da barra lateral existe para todo mundo, inclusive
 * para quem não tem nenhum módulo liberado.
 */
const SHELL_READY = `!!document.querySelector('nav a[href="/meu-trabalho"]')`

const profileRowByName = (rows, name) => rows.find((row) => row.name === name) ?? null

async function scenario01() {
  currentStep = 'R15-01'
  await login(ACCOUNTS.adminA)
  await navigate('/perfis', LIST_READY)

  const modulesResponse = await apiCall('GET', '/modules')
  const modulesCatalog = Array.isArray(modulesResponse.body?.data) ? modulesResponse.body.data : []
  const moduleCount = modulesCatalog.length
  // A matriz desenha apenas nível 2 (módulos) e nível 3 (funcionalidades).
  const matrixRowCount = modulesCatalog.filter((item) => item.level === 2 || item.level === 3).length

  await clickByText('button.btn-primary', 'Novo Perfil')
  const opened = await waitUntil(
    "(document.querySelector('h1')?.textContent || '').trim() === 'Novo Perfil' && " + MATRIX_READY,
    { timeout: PAGE_TIMEOUT_MS },
  )
  await sleep(700)

  const newMatrixRows = await readMatrix()
  await typeByLabel('Nome', PROFILE_NAME)
  await typeByLabel('Descrição', PROFILE_DESCRIPTION)
  const toggle = await toggleMatrix(CUSTOMER_LABEL, 0, true)
  const createBanner = await evaluate(
    "(document.querySelector('.alert-danger')?.textContent || '').trim()",
  )
  await screenshot('01-r15-novo-perfil-preenchido.png')

  const postMark = mark()
  await clickByText('button.btn-primary', 'Salvar')
  const returned = await waitUntil("location.pathname === '/perfis'", { timeout: PAGE_TIMEOUT_MS })
  await sleep(1400)

  const post = callsMatching('POST', '/api/v1/groups', postMark)[0] ?? null
  const postBody = post?.body ? JSON.parse(post.body) : null
  const sentItem = (postBody?.permissions ?? []).find((item) => item.slug === CUSTOMER_SLUG) ?? null
  const grantCount = (postBody?.permissions ?? []).filter((item) => item.can_view).length

  const dbGroup = dbRows(
    `SELECT id, company_id, name, is_active, created_by FROM ${GROUPS} WHERE company_id = ${COMPANY_A_ID} AND name = '${PROFILE_NAME}'`,
  )[0] ?? null
  const profileId = dbGroup ? Number(dbGroup[0]) : 0
  globalThis.profileId = profileId
  globalThis.matrixRowCount = matrixRowCount
  // Preenchido de fato no R15-02 (envelope completo); aqui é só o fallback.
  globalThis.persistedRows = moduleCount

  const dbRowsCount = dbSnapshot(profileId)
  const sentPermissionCount = (postBody?.permissions ?? []).length
  await screenshot('02-r15-perfil-criado-listado.png')

  const listRows = await readProfileRows()
  const listedRow = profileRowByName(listRows, PROFILE_NAME)

  // D-R15-01: `GET /api/v1/modules` devolve módulos crus (sem `permissions`) e
  // `emptyPermissionState()` estoura em `module.permissions.can_view`. A tela
  // exibe o erro técnico, a matriz nasce vazia e o payload leva só o que foi
  // tocado — em vez das 24 entradas que o contrato do POST espera.
  if (sentPermissionCount !== moduleCount) {
    finding('D-R15-01', 'Tela /perfis/novo nao inicializa a matriz de permissoes', {
      observed: {
        avisoNaTela: createBanner,
        linhasDesenhadas: newMatrixRows.length,
        modulosNoPayload: sentPermissionCount,
        linhasPersistidas: dbRowsCount.total,
      },
      expected: {
        avisoNaTela: '',
        linhasDesenhadas: matrixRowCount,
        modulosNoPayload: moduleCount,
        linhasPersistidas: moduleCount,
      },
      evidence: ['01-r15-novo-perfil-preenchido.png'],
    })
  }

  record('R15-01', 'Criacao de perfil com matriz pela tela', [
    assert('tela "Novo Perfil" abriu com a matriz carregada', opened, true),
    assert('matriz desenha 1 linha por modulo de nivel 2/3', newMatrixRows.length, matrixRowCount),
    assert('checkbox "Visualizar" de Clientes tinha 4 colunas', toggle.columns, 4),
    assert('"Visualizar" de Clientes marcado', toggle.checked, true),
    assert('exatamente 1 POST /groups', callsMatching('POST', '/api/v1/groups', postMark).length, 1),
    assert('POST /groups responde 201', post?.status, 201),
    assert('payload concedeu somente Clientes (visualizar)', grantCount, 1),
    assert('payload carrega can_view=true para Clientes', sentItem?.can_view ?? null, true),
    assert('payload carrega can_create=false para Clientes', sentItem?.can_create ?? null, false),
    assert('tela voltou para /perfis', returned, true),
    assert('perfil persistido na empresa A', dbGroup ? Number(dbGroup[1]) : null, COMPANY_A_ID),
    assert('perfil nasce ativo', dbGroup ? Number(dbGroup[3]) : null, 1),
    assert('perfil registra o autor (created_by)', dbGroup ? Number(dbGroup[4]) : null, 1),
    assert('linhas gravadas acompanham o payload enviado', dbRowsCount.total, sentPermissionCount),
    assert('matriz persiste 1 concessao', dbRowsCount.granted, 1),
    assert('listagem mostra o perfil como Ativo', listedRow?.status ?? null, 'Ativo'),
    assert('listagem mostra 0 usuarios vinculados', listedRow?.users ?? null, '0'),
  ], [sentPermissionCount === moduleCount
    ? 'Matriz enviada inteira (24 entradas).'
    : `DEFEITO D-R15-01: payload enviado com ${sentPermissionCount} de ${moduleCount} modulos e aviso tecnico na tela: ${createBanner}`],
  sentPermissionCount === moduleCount ? null : 'D-R15-01')
}

/** Estado persistido da matriz de um perfil (linhas vivas + concessões). */
function dbSnapshot(groupId) {
  const row = dbRows(
    `SELECT COUNT(*), SUM(can_view = 1), SUM(can_create = 1), SUM(can_update = 1), SUM(can_delete = 1) `
    + `FROM group_module_permissions WHERE group_id = ${groupId} AND deleted_at IS NULL`,
  )[0] ?? []

  return {
    total: Number(row[0] ?? -1),
    granted: Number(row[1] ?? -1),
    canCreate: Number(row[2] ?? -1),
    canUpdate: Number(row[3] ?? -1),
    canDelete: Number(row[4] ?? -1),
  }
}



/** Chamadas com URL exata (sem query string) — separa /groups/{id} de /groups/{id}/profile. */
const callsExact = (method, url, fromIndex = 0) => apiCalls
  .slice(fromIndex)
  .filter((call) => call.method === method && call.url.split('?')[0] === url)

async function openProfile(id) {
  await navigate(`/perfis/${id}`, MATRIX_READY)
  await waitUntil("(document.querySelector('.form-group .form-input')?.value || '') !== ''", { timeout: PAGE_TIMEOUT_MS })
  await sleep(400)
}

async function saveProfileUI() {
  const from = mark()
  await clickByText('button.btn-primary', 'Salvar')
  await waitUntil("!document.querySelector('button.btn-primary')?.disabled", { timeout: PAGE_TIMEOUT_MS })
  await sleep(1200)
  return from
}

async function scenario02() {
  currentStep = 'R15-02'
  const id = globalThis.profileId
  await openProfile(id)

  const beforeMatrix = await readMatrix()
  await typeByLabel('Nome', PROFILE_NAME_EDITED)
  const toggle = await toggleMatrix(CUSTOMER_LABEL, 1, true)
  await screenshot('03-r15-edicao-nome-e-matriz.png')

  const from = await saveProfileUI()

  const putProfile = callsExact('PUT', `/api/v1/groups/${id}/profile`, from)
  const putLegacy = callsExact('PUT', `/api/v1/groups/${id}`, from)
  const putMatrix = callsExact('PUT', `/api/v1/groups/${id}/permissions`, from)
  const putBody = putProfile[0]?.body ? JSON.parse(putProfile[0].body) : null
  const sentItem = (putBody?.permissions ?? []).find((item) => item.slug === CUSTOMER_SLUG) ?? null

  const dbRow = dbRows(`SELECT name, description, is_active FROM ${GROUPS} WHERE id = ${id}`)[0] ?? []
  const customerFlags = dbRows(
    `SELECT p.can_view, p.can_create, p.can_update, p.can_delete `
    + `FROM group_module_permissions p JOIN modules m ON m.id = p.module_id `
    + `WHERE p.group_id = ${id} AND m.slug = '${CUSTOMER_SLUG}' AND p.deleted_at IS NULL`,
  )[0] ?? []
  const snapshot = dbSnapshot(id)
  const sentCount = (putBody?.permissions ?? []).length
  globalThis.persistedRows = snapshot.total

  const matrixApi = await apiCall('GET', `/groups/${id}/permissions`)
  const apiGroup = matrixApi.body?.data?.group ?? {}
  const apiCustomer = (matrixApi.body?.data?.modules ?? []).find((item) => item.slug === CUSTOMER_SLUG) ?? {}
  await screenshot('04-r15-perfil-editado.png')

  record('R15-02', 'Edicao de perfil pelo contrato composto (metadados + matriz)', [
    assert('matriz carregada na edicao', beforeMatrix.length >= globalThis.matrixRowCount, true),
    assert('"Registrar" de Clientes marcado pela tela', toggle.checked, true),
    assert('exatamente 1 PUT /groups/{id}/profile', putProfile.length, 1),
    assert('nenhum PUT /groups/{id} legado', putLegacy.length, 0),
    assert('nenhum PUT /groups/{id}/permissions', putMatrix.length, 0),
    assert('PUT composto responde 200', putProfile[0]?.status, 200),
    assert('payload do PUT carrega can_create=true para Clientes', sentItem?.can_create ?? null, true),
    assert('nome persistido', dbRow[0] ?? null, PROFILE_NAME_EDITED),
    assert('descricao persistida', dbRow[1] ?? null, PROFILE_DESCRIPTION),
    assert('perfil segue ativo', Number(dbRow[2] ?? -1), 1),
    assert('matriz continua inteira (sem revogacao por omissao)', snapshot.total, sentCount),
    assert('concessao de Clientes preserva visualizar', Number(customerFlags[0] ?? -1), 1),
    assert('concessao de Clientes ganhou registrar', Number(customerFlags[1] ?? -1), 1),
    assert('concessao nao ganhou editar', Number(customerFlags[2] ?? -1), 0),
    assert('API devolve o nome canonico', apiGroup.name ?? null, PROFILE_NAME_EDITED),
    assert('API devolve Clientes com can_create=true', apiCustomer?.permissions?.can_create ?? null, true),
    assert('API marca o escopo concedido como is_overridden', apiCustomer?.is_overridden ?? null, true),
  ])
}

async function scenario03() {
  currentStep = 'R15-03'
  const id = globalThis.profileId
  await openProfile(id)

  const matrixBefore = await readMatrix()
  const snapshotBefore = dbSnapshot(id)

  await selectByLabel('Status', '0')
  const from = await saveProfileUI()
  const putProfile = callsExact('PUT', `/api/v1/groups/${id}/profile`, from)

  const isActive = Number(dbScalar(`SELECT is_active FROM ${GROUPS} WHERE id = ${id}`) ?? -1)
  const snapshotAfter = dbSnapshot(id)

  const withInactive = await apiCall('GET', '/groups?include_inactive=1')
  const withoutInactive = await apiCall('GET', '/groups')
  const inWith = (withInactive.body?.data ?? []).find((group) => group.id === id) ?? null
  const inWithout = (withoutInactive.body?.data ?? []).find((group) => group.id === id) ?? null

  await navigate('/perfis', LIST_READY)
  await sleep(1200)
  const rows = await readProfileRows()
  const hint = await evaluate("(document.querySelector('#perfis-inactive-hint')?.textContent || '').trim()")
  const row = profileRowByName(rows, PROFILE_NAME_EDITED)
  await screenshot('05-r15-perfil-inativo-na-lista.png')

  record('R15-03', 'Desativacao de perfil pela tela', [
    assert('1 PUT /groups/{id}/profile', putProfile.length, 1),
    assert('PUT responde 200', putProfile[0]?.status, 200),
    assert('banco marca is_active = 0', isActive, 0),
    assert('matriz permanece gravada na desativacao (linhas vivas)', snapshotAfter.total, snapshotBefore.total),
    assert('concessoes seguem intactas', snapshotAfter.granted, snapshotBefore.granted),
    assert('matriz na tela inalterada', matrixBefore.length, globalThis.matrixRowCount),
    assert('include_inactive=1 devolve o perfil inativo', inWith?.is_active ?? null, false),
    assert('listagem sem o parametro nao oferece o inativo', inWithout, null),
    assert('lista da tela mostra o selo Inativo', row?.status ?? null, 'Inativo'),
    assert('lista avisa sobre perfil inativo', hint.includes('1 perfil inativo'), true),
  ])
}

async function scenario04() {
  currentStep = 'R15-04'
  const id = globalThis.profileId
  await openProfile(id)

  const noticeVisible = await evaluate("!!document.querySelector('#profile-inactive-notice')")
  const snapshotBefore = dbSnapshot(id)

  await selectByLabel('Status', '1')
  const from = await saveProfileUI()
  const putProfile = callsExact('PUT', `/api/v1/groups/${id}/profile`, from)

  const isActive = Number(dbScalar(`SELECT is_active FROM ${GROUPS} WHERE id = ${id}`) ?? -1)
  const snapshotAfter = dbSnapshot(id)

  await navigate('/perfis', LIST_READY)
  await sleep(1200)
  const rows = await readProfileRows()
  const hint = await evaluate("(document.querySelector('#perfis-inactive-hint')?.textContent || '').trim()")
  const row = profileRowByName(rows, PROFILE_NAME_EDITED)
  await screenshot('06-r15-perfil-reativado.png')

  record('R15-04', 'Reativacao de perfil pela tela', [
    assert('tela avisa que o perfil esta inativo', noticeVisible, true),
    assert('1 PUT /groups/{id}/profile', putProfile.length, 1),
    assert('PUT responde 200', putProfile[0]?.status, 200),
    assert('banco marca is_active = 1', isActive, 1),
    assert('matriz sobrevive ao ciclo desativar/reativar', snapshotAfter.total, snapshotBefore.total),
    assert('concessoes sobrevivem ao ciclo', snapshotAfter.granted, snapshotBefore.granted),
    assert('concessao de Clientes preservada', snapshotAfter.granted >= 1, true),
    assert('lista volta a mostrar Ativo', row?.status ?? null, 'Ativo'),
    assert('aviso de inativos desaparece', hint, ''),
  ])
}

/**
 * Menu lateral da sessao atual (hrefs), com os grupos expandidos um a um.
 * O Sidebar monta os filhos apenas do grupo aberto (`expandedMenu` guarda um
 * unico id), logo ler o DOM sem expandir perde todo link de segundo nivel e da
 * falso negativo em escopo concedido.
 */
async function menuPaths() {
  const hrefs = new Set()
  const collect = async () => {
    const found = await evaluate(`(() => {
      return Array.from(document.querySelectorAll('nav a[href]'))
        .map((link) => link.getAttribute('href'))
        .filter((href) => href && href.startsWith('/'));
    })()`)
    for (const href of found ?? []) hrefs.add(href)
  }

  await collect()
  const groups = await evaluate('(() => document.querySelectorAll(\'nav button[aria-expanded]\').length)()')
  for (let index = 0; index < groups; index += 1) {
    await evaluate(`(() => {
      const button = document.querySelectorAll('nav button[aria-expanded]')[${index}];
      if (button && button.getAttribute('aria-expanded') === 'false') button.click();
      return button ? button.textContent.trim() : null;
    })()`)
    await sleep(200)
    await collect()
  }

  return [...hrefs]
}

/** Escopos liberados para o usuário autenticado, na fonte oficial (`/me/modules`). */
async function menuSlugs() {
  const response = await apiCall('GET', '/me/modules')
  const flat = []
  const walk = (items) => {
    for (const item of items ?? []) {
      if (item?.slug) flat.push(item.slug)
      walk(item?.children)
    }
  }
  walk(response.body?.data ?? [])

  return { status: response.status, slugs: flat }
}

async function assignProfileToLimitedUser(id) {
  currentStep = 'R15-05/pre'
  const response = await apiCall('PUT', `/users/${LIMITED_USER_ID}`, {
    name: 'Usuario Limitado R15 A',
    email: ACCOUNTS.limitedA.email,
    group_id: id,
    role: 'user',
    status: 'active',
  })

  const groupId = Number(dbScalar(
    `SELECT group_id FROM users WHERE id = ${LIMITED_USER_ID} AND company_id = ${COMPANY_A_ID}`,
  ) ?? -1)

  return { status: response.status, groupId }
}


async function revokeCustomerByUI() {
  const id = globalThis.profileId
  await openProfile(id)

  // Sonda (observação): desmarcar só "Visualizar" com "Registrar" marcado é
  // revertido pelo `normalizeRule` do editor, sem aviso na tela.
  const beforeProbe = await readRow(CUSTOMER_LABEL)
  const viewOnly = await toggleMatrix(CUSTOMER_LABEL, 0, false)
  await sleep(250)
  const afterViewOnly = await readRow(CUSTOMER_LABEL)

  const cleared = await clearRow(CUSTOMER_LABEL)
  const from = await saveProfileUI()

  return {
    toggle: cleared,
    viewOnly: {
      immediate: viewOnly.checked,
      settled: afterViewOnly.checked,
      flagsBeforeProbe: beforeProbe.flags,
      flagsAfterProbe: afterViewOnly.flags,
    },
    putProfile: callsExact('PUT', `/api/v1/groups/${id}/profile`, from),
    snapshot: dbSnapshot(id),
    flags: dbRows(
      `SELECT p.can_view, p.can_create, p.can_update, p.can_delete `
      + `FROM group_module_permissions p JOIN modules m ON m.id = p.module_id `
      + `WHERE p.group_id = ${id} AND m.slug = '${CUSTOMER_SLUG}' AND p.deleted_at IS NULL`,
    )[0] ?? [],
  }
}

async function scenario05() {
  currentStep = 'R15-05'
  const assigned = await assignProfileToLimitedUser(globalThis.profileId)
  const revoked = await revokeCustomerByUI()
  await screenshot('07-r15-clientes-revogado.png')

  await logout()
  await login(ACCOUNTS.limitedA)
  const denied = await apiCall('GET', '/customers')
  const deniedPerfis = await apiCall('GET', '/groups?include_inactive=1')
  const menuApi = await menuSlugs()
  await navigate('/meu-trabalho', SHELL_READY)
  await sleep(1500)
  const menuWithout = await menuPaths()
  await screenshot('08-r15-limitado-sem-clientes.png')

  // O administrador continua autorizado: a revogacao vale para o perfil do
  // usuario limitado, nao para a empresa. Medido de novo com a sessao de admin.
  await logout()
  await login(ACCOUNTS.adminA)
  const adminBlocked = await apiCall('GET', '/customers')
  await logout()

  // Observação de UX (não bloqueia): a caixa volta a marcar sozinha.
  if (revoked.viewOnly.settled !== false) {
    finding('O-R15-01', 'Desmarcar "Visualizar" com "Registrar" marcado e revertido sem aviso', {
      observed: revoked.viewOnly,
      expected: { immediate: false, settled: false },
      evidence: ['07-r15-clientes-revogado.png'],
      severity: 'observacao',
      note: 'O `normalizeRule` do PermissionMatrixEditor reacende "Visualizar" enquanto Registrar/Editar/Excluir estiverem marcados — e a regra nao e comunicada na tela. Aqui a linha estava com Visualizar + Registrar antes da sonda; a unica forma de chegar a [false,false,false,false] e desmarcar de 3 -> 0 (clearRow), como o cenario faz em seguida.',
    })
  }

  record('R15-05', 'Revogacao de permissao tem efeito real para o usuario do perfil', [
    assert('tela desmarcou "Visualizar" de Clientes', revoked.toggle.checked, false),
    assert('tela desmarcou as 4 colunas do escopo', revoked.toggle.flags, [false, false, false, false]),
    assert('1 PUT /groups/{id}/profile', revoked.putProfile.length, 1),
    assert('PUT responde 200', revoked.putProfile[0]?.status, 200),
    assert('linha do escopo continua viva (negacao, nao soft delete)', revoked.flags.length, 4),
    assert('can_view = 0 no banco', Number(revoked.flags[0] ?? -1), 0),
    assert('can_create = 0 no banco (cascata da tela)', Number(revoked.flags[1] ?? -1), 0),
    assert('matriz nao perdeu linhas', revoked.snapshot.total, globalThis.persistedRows),
    assert('usuario do perfil recebe 403 em GET /customers', denied.status, 403),
    assert('usuario do perfil recebe 403 em GET /groups (sem users.perfis)', deniedPerfis.status, 403),
    assert('/me/modules deixa de oferecer commercial.customers', menuApi.slugs.includes(CUSTOMER_SLUG), false),
    assert('barra lateral montada para o usuario limitado', menuWithout.length >= 1, true),
    assert('menu do usuario nao oferece /clientes', menuWithout.includes('/clientes'), false),
    assert('administrador continua autorizado em GET /customers', adminBlocked.status, 200),
    assert('vinculo do usuario limitado com o perfil foi gravado', assigned.groupId, globalThis.profileId),
    assert('PUT /users respondeu 200', assigned.status, 200),
  ])
}

async function scenario06() {
  currentStep = 'R15-06'
  const id = globalThis.profileId

  await login(ACCOUNTS.adminA)
  await openProfile(id)
  const toggle = await toggleMatrix(CUSTOMER_LABEL, 0, true)
  const from = await saveProfileUI()
  const putProfile = callsExact('PUT', `/api/v1/groups/${id}/profile`, from)
  const flags = dbRows(
    `SELECT p.can_view FROM group_module_permissions p JOIN modules m ON m.id = p.module_id `
    + `WHERE p.group_id = ${id} AND m.slug = '${CUSTOMER_SLUG}' AND p.deleted_at IS NULL`,
  )[0] ?? []
  await screenshot('09-r15-clientes-reconcedido.png')

  await logout()
  await login(ACCOUNTS.limitedA)
  const allowed = await apiCall('GET', '/customers')
  const menuApi = await menuSlugs()
  await navigate('/meu-trabalho', SHELL_READY)
  await sleep(1500)
  const menuWith = await menuPaths()
  await screenshot('10-r15-limitado-com-clientes.png')

  record('R15-06', 'Reconcessao devolve o acesso ao usuario do perfil', [
    assert('tela remarcou "Visualizar" de Clientes', toggle.checked, true),
    assert('1 PUT /groups/{id}/profile', putProfile.length, 1),
    assert('PUT responde 200', putProfile[0]?.status, 200),
    assert('can_view = 1 no banco', Number(flags[0] ?? -1), 1),
    assert('usuario do perfil volta a receber 200 em GET /customers', allowed.status, 200),
    assert('/me/modules volta a oferecer commercial.customers', menuApi.slugs.includes(CUSTOMER_SLUG), true),
    assert('menu do usuario volta a oferecer /clientes', menuWith.includes('/clientes'), true),
  ])
}


async function scenario07() {
  currentStep = 'R15-07'
  const id = globalThis.profileId

  await logout()
  await login(ACCOUNTS.adminA)

  const rows = dbRows(
    `SELECT action, entity, entity_id, user_id, company_id, origin, ip, `
    + `before_json IS NULL, after_json IS NULL, after_json `
    + `FROM audit_log WHERE company_id = ${COMPANY_A_ID} AND entity_id = ${id} ORDER BY id`,
  )

  const byAction = (action) => rows.filter((row) => row[0] === action)
  const created = byAction('group.created')
  const updated = byAction('group.updated')
  const permissions = byAction('group_permissions.updated')
  // O `after_json` da matriz e a lista completa (24 itens) com o estado de cada
  // escopo; comparar texto da falso negativo (o JSON serializa com espaco depois
  // dos dois pontos), logo a leitura e estrutural.
  const customerEntry = (row) => {
    try {
      const modules = JSON.parse(row[9] || '{}').modules ?? []
      return modules.find((item) => item.module_slug === CUSTOMER_SLUG) ?? null
    } catch {
      return null
    }
  }
  const grantedEvents = permissions.filter((row) => customerEntry(row)?.can_view === true)
  const revokedEvents = permissions.filter((row) => customerEntry(row)?.can_view === false)

  record('R15-07', 'Auditoria das operacoes de perfil e matriz', [
    // Composicao das operacoes que rodam ate aqui: 1 criacao (`group.created`)
    // + 3 alteracoes de perfil (edicao R15-02, desativar R15-03, reativar
    // R15-04) + 4 eventos de matriz (a criacao ja grava a matriz e cada gravacao
    // composta de R15-02/R15-05/R15-06 gera 1) = 8. R15-10 renomeia o perfil
    // depois desta verificacao e fecha a rodada em 9 eventos.
    assert('8 eventos registrados para o perfil', rows.length, 8),
    assert('1 evento group.created', created.length, 1),
    assert('3 eventos group.updated (edicao + desativar + reativar)', updated.length, 3),
    assert('4 eventos group_permissions.updated (criacao + 3 gravacoes)', permissions.length, 4),
    assert('todos os eventos sao da empresa A', [...new Set(rows.map((row) => row[4]))], [`${COMPANY_A_ID}`]),
    assert('todos os eventos tem o administrador como autor', [...new Set(rows.map((row) => row[3]))], ['1']),
    assert('todos os eventos sao de origem api', [...new Set(rows.map((row) => row[5]))], ['api']),
    assert('todos os eventos registram IP', rows.every((row) => (row[6] || '').length > 3), true),
    assert('criacao nao tem estado anterior', created.every((row) => row[7] === '1'), true),
    assert('criacao registra o estado posterior', created.every((row) => row[8] === '0'), true),
    assert('alteracoes registram antes e depois', updated.every((row) => row[7] === '0' && row[8] === '0'), true),
    assert('todos os eventos de matriz citam o escopo de Clientes', permissions.every((row) => customerEntry(row) !== null), true),
    assert('3 eventos com o escopo concedido (criacao, edicao e reconcessao)', grantedEvents.length, 3),
    assert('a revogacao explicita ficou registrada', revokedEvents.length, 1),
  ], [
    'A coluna `company_id` do relatorio sai da 4a coluna projetada; o autor vem de `user_id`.',
  ])
}


async function scenario08() {
  currentStep = 'R15-08'
  const id = globalThis.profileId

  await logout()
  await login(ACCOUNTS.adminB)

  const ownList = await apiCall('GET', '/groups?include_inactive=1')
  const ownIds = (ownList.body?.data ?? []).map((group) => group.id)
  const ownGroupId = ownIds[0] ?? 0

  const ownMatrix = await apiCall('GET', `/groups/${ownGroupId}/permissions`)
  const ownModules = ownMatrix.body?.data?.modules ?? []
  const ownSeed = ownModules.find((item) => item?.slug === CUSTOMER_SLUG) ?? ownModules[0] ?? null
  // Payload valido do ponto de vista do contrato: cada item identifica o modulo
  // por `module_id`/`slug` (PermissionPayloadRules::validateItems).
  const validItem = ownSeed
    ? {
      module_id: ownSeed.id ?? null,
      slug: ownSeed.slug ?? null,
      can_view: true,
      can_create: false,
      can_update: false,
      can_delete: false,
    }
    : null

  const showForeign = await apiCall('GET', `/groups/${id}`)
  const matrixForeign = await apiCall('GET', `/groups/${id}/permissions`)
  // `permissions: []` viola `required` no Laravel (array vazio e "vazio"): a
  // validacao do contrato composto roda antes da checagem de escopo e responde
  // 422 em vez de 404. Por isso a sonda de invasao usa payload valido.
  const putForeignEmpty = await apiCall('PUT', `/groups/${id}/profile`, {
    name: 'R15 Invasao',
    description: null,
    is_active: true,
    permissions: [],
  })
  const putForeign = await apiCall('PUT', `/groups/${id}/profile`, {
    name: 'R15 Invasao',
    description: null,
    is_active: true,
    permissions: validItem ? [validItem] : [],
  })

  await navigate('/perfis', LIST_READY)
  await sleep(1200)
  const rows = await readProfileRows()
  await screenshot('11-r15-empresa-b-lista.png')

  const dbName = dbScalar(`SELECT name FROM ${GROUPS} WHERE id = ${id}`)
  const dbActive = Number(dbScalar(`SELECT is_active FROM ${GROUPS} WHERE id = ${id}`) ?? -1)
  const dbSnapshotA = dbSnapshot(id)
  // Empresa B vem do próprio ator: o id não é constante do roteiro.
  const companyBId = Number(dbScalar(
    `SELECT company_id FROM users WHERE email = '${ACCOUNTS.adminB.email}'`,
  ) ?? -1)
  const crossAudit = Number(dbScalar(
    `SELECT COUNT(*) FROM audit_log WHERE entity_id = ${id} AND company_id = ${companyBId}`,
  ) ?? -1)

  await logout()

  record('R15-08', 'Isolamento multiempresa do contrato de Perfis', [
    assert('empresa B lista apenas os proprios perfis', ownIds.length > 0 && !ownIds.includes(id), true),
    assert('empresa B le o proprio perfil', ownMatrix.status, 200),
    assert('GET de perfil de outra empresa responde 404', showForeign.status, 404),
    assert('GET de matriz de outra empresa responde 404', matrixForeign.status, 404),
    assert('PUT com matriz vazia responde 422 (validacao antes do escopo)', putForeignEmpty.status, 422),
    assert('PUT composto em perfil de outra empresa responde 404', putForeign.status, 404),
    assert('nome do perfil da empresa A intacto', dbName, PROFILE_NAME_EDITED),
    assert('perfil da empresa A segue ativo', dbActive, 1),
    assert('matriz da empresa A intacta', dbSnapshotA.total, globalThis.persistedRows),
    assert('nenhum evento de auditoria cruzado foi gravado', crossAudit, 0),
    assert('lista da empresa B nao mostra o perfil da empresa A',
      rows.some((row) => row.name === PROFILE_NAME_EDITED), false),
  ])
}

async function scenario09() {
  currentStep = 'R15-09'
  const id = globalThis.profileId

  await login(ACCOUNTS.adminA)

  const baselineName = dbScalar(`SELECT name FROM ${GROUPS} WHERE id = ${id}`)
  const baselineSnapshot = dbSnapshot(id)
  const baselineFlags = dbRows(
    `SELECT p.can_view, p.can_create, p.can_update, p.can_delete `
    + `FROM group_module_permissions p JOIN modules m ON m.id = p.module_id `
    + `WHERE p.group_id = ${id} AND m.slug = '${CUSTOMER_SLUG}' AND p.deleted_at IS NULL`,
  )[0] ?? []

  const invalidModule = await apiCall('PUT', `/groups/${id}/profile`, {
    name: 'R15 Nome Fantasma',
    description: null,
    is_active: true,
    permissions: [{ module_id: 999999, can_view: true }],
  })
  const duplicateName = await apiCall('PUT', `/groups/${id}/profile`, {
    name: 'Administrador',
    description: null,
    is_active: true,
    permissions: [{ slug: CUSTOMER_SLUG, can_view: true }],
  })
  const noPermissions = await apiCall('PUT', `/groups/${id}/profile`, {
    name: 'R15 Sem Matriz',
    description: null,
    is_active: true,
  })

  const nameAfter = dbScalar(`SELECT name FROM ${GROUPS} WHERE id = ${id}`)
  const snapshotAfter = dbSnapshot(id)
  const flagsAfter = dbRows(
    `SELECT p.can_view, p.can_create, p.can_update, p.can_delete `
    + `FROM group_module_permissions p JOIN modules m ON m.id = p.module_id `
    + `WHERE p.group_id = ${id} AND m.slug = '${CUSTOMER_SLUG}' AND p.deleted_at IS NULL`,
  )[0] ?? []

  // Mesma falha pela tela: nome duplicado precisa aparecer e nao gravar nada.
  await openProfile(id)
  await typeByLabel('Nome', 'Administrador')
  const from = mark()
  await clickByText('button.btn-primary', 'Salvar')
  await sleep(1800)
  const alertText = await evaluate("(document.querySelector('.alert-danger')?.textContent || '').trim()")
  const rejected = callsExact('PUT', `/api/v1/groups/${id}/profile`, from)
  await screenshot('12-r15-erro-na-tela.png')
  const nameAfterUi = dbScalar(`SELECT name FROM ${GROUPS} WHERE id = ${id}`)

  // Observação (não bloqueia): a tela mostra a `message` crua da API e o backend
  // não tem tradução pt-BR — o usuário lê a mensagem de validação em inglês.
  if (/ already been taken|has already|is required/i.test(alertText)) {
    finding('O-R15-02', 'Mensagem de validacao chega em ingles para o usuario', {
      observed: { mensagemNaTela: alertText },
      expected: { mensagemNaTela: 'mensagem em pt-BR' },
      evidence: ['12-r15-erro-na-tela.png'],
      severity: 'observacao',
      note: 'O backend nao tem diretorio de traducao (nem `lang/` nem `resources/lang/`), entao o 422 do Laravel sai em ingles; a tela exibe `err.response.data.message` sem traduzir. O 422 em si e o comportamento correto (validacao antes de qualquer escrita) e esta provado nas assercoes acima.',
    })
  }

  record('R15-09', 'Falha de validacao nao deixa escrita parcial', [
    assert('module_id inexistente responde 422', invalidModule.status, 422),
    assert('422 aponta o item invalido da matriz',
      Object.keys(invalidModule.body?.errors ?? {}).some((key) => key.startsWith('permissions.0')), true),
    assert('nome duplicado responde 422', duplicateName.status, 422),
    assert('422 aponta o campo name', Object.keys(duplicateName.body?.errors ?? {}).includes('name'), true),
    assert('matriz ausente responde 422', noPermissions.status, 422),
    assert('422 aponta o campo permissions',
      Object.keys(noPermissions.body?.errors ?? {}).includes('permissions'), true),
    assert('nome nao foi alterado por nenhuma tentativa', nameAfter, baselineName),
    assert('linhas da matriz nao mudaram', snapshotAfter.total, baselineSnapshot.total),
    assert('concessoes nao mudaram', snapshotAfter.granted, baselineSnapshot.granted),
    assert('flags do escopo intactos', flagsAfter, baselineFlags),
    assert('tela tentou salvar o nome duplicado', rejected.length, 1),
    assert('tela recebeu 422', rejected[0]?.status, 422),
    assert('tela exibiu o erro ao usuario', alertText.length > 0, true),
    assert('tela nao gravou o nome invalido', nameAfterUi, baselineName),
  ], [alertText ? `Mensagem exibida: ${alertText}` : 'Sem mensagem visivel.'])
}



async function scenario10() {
  currentStep = 'R15-10'
  const id = globalThis.profileId
  const snapshotBefore = dbSnapshot(id)

  const show = await apiCall('GET', `/groups/${id}`)
  const legacyPut = await apiCall('PUT', `/groups/${id}`, {
    name: 'R15 Perfil Operacao (final)',
    description: PROFILE_DESCRIPTION,
    is_active: true,
  })
  const nameAfterLegacy = dbScalar(`SELECT name FROM ${GROUPS} WHERE id = ${id}`)
  const snapshotAfterLegacy = dbSnapshot(id)

  // Reenvia a matriz lida agora: semântica de lista completa, estado idêntico.
  const matrix = await apiCall('GET', `/groups/${id}/permissions`)
  const fullList = (matrix.body?.data?.modules ?? []).map((module) => ({
    module_id: module.id,
    slug: module.slug,
    can_view: module.permissions.can_view,
    can_create: module.permissions.can_create,
    can_update: module.permissions.can_update,
    can_delete: module.permissions.can_delete,
  }))

  const postMatrix = await apiCall('POST', `/groups/${id}/permissions`, { permissions: fullList })
  const putMatrix = await apiCall('PUT', `/groups/${id}/permissions`, { permissions: fullList })
  const snapshotAfterMatrix = dbSnapshot(id)

  const duplicate = await apiCall('POST', `/groups/${id}/duplicate`)
  const copy = duplicate.body?.data ?? {}
  const copySnapshot = copy.id ? dbSnapshot(copy.id) : { total: -1, granted: -1 }

  const deleteGuard = await apiCall('DELETE', `/groups/${id}`)
  const deleteCopy = await apiCall('DELETE', `/groups/${copy.id}`)
  const copyAfter = await apiCall('GET', `/groups/${copy.id}`)
  const nameAfterDelete = dbScalar(`SELECT name FROM ${GROUPS} WHERE id = ${id}`)
  const snapshotFinal = dbSnapshot(id)
  const copyDeletedAudit = Number(dbScalar(
    `SELECT COUNT(*) FROM audit_log WHERE action = 'group.deleted' AND entity_id = ${copy.id}`,
  ) ?? -1)
  const duplicatedAudit = Number(dbScalar(
    `SELECT COUNT(*) FROM audit_log WHERE action = 'group.duplicated' AND entity_id = ${copy.id}`,
  ) ?? -1)
  const telaFinal = await apiCall('GET', '/groups?include_inactive=1')
  await openProfile(id)
  await screenshot('13-r15-estado-final.png')

  record('R15-10', 'Contratos legados de Perfis continuam funcionando', [
    assert('GET /groups/{id} responde 200', show.status, 200),
    assert('GET /groups/{id} devolve o nome canonico', show.body?.data?.name ?? null, PROFILE_NAME_EDITED),
    assert('PUT legado de metadados responde 200', legacyPut.status, 200),
    assert('PUT legado atualiza o nome', nameAfterLegacy, 'R15 Perfil Operacao (final)'),
    assert('PUT legado nao toca a matriz', snapshotAfterLegacy.total, snapshotBefore.total),
    assert('PUT legado preserva as concessoes', snapshotAfterLegacy.granted, snapshotBefore.granted),
    assert('POST /groups/{id}/permissions responde 200', postMatrix.status, 200),
    assert('PUT /groups/{id}/permissions responde 200', putMatrix.status, 200),
    assert('reenviar a matriz inteira nao altera o estado', snapshotAfterMatrix.total, snapshotBefore.total),
    assert('reenviar a matriz inteira nao perde concessao', snapshotAfterMatrix.granted, snapshotBefore.granted),
    assert('duplicar responde 201', duplicate.status, 201),
    assert('copia recebe id proprio', copy.id !== id, true),
    assert('copia nasce com nome derivado', (copy.name || '').startsWith('R15 Perfil Operacao'), true),
    assert('copia herda a matriz inteira', copySnapshot.total, globalThis.persistedRows),
    assert('copia herda as concessoes', copySnapshot.granted, snapshotBefore.granted),
    assert('excluir perfil com usuario vinculado responde 422', deleteGuard.status, 422),
    assert('perfil original sobrevive a exclusao recusada', nameAfterDelete, 'R15 Perfil Operacao (final)'),
    assert('matriz original sobrevive a exclusao recusada', snapshotFinal.total, globalThis.persistedRows),
    assert('excluir a copia responde 200', deleteCopy.status, 200),
    assert('copia deixa de ser consultavel (404)', copyAfter.status, 404),
    assert('exclusao da copia gerou evento de auditoria', copyDeletedAudit, 1),
    assert('duplicacao gerou evento de auditoria', duplicatedAudit, 1),
    assert('perfil final aparece na lista da empresa', (telaFinal.body?.data ?? []).some((group) => group.id === id), true),
  ])
}

// ---------------------------------------------------------------------------
// Higiene final: nenhuma escrita fora do contrato, nenhum 5xx
// ---------------------------------------------------------------------------
function hygiene() {
  const allowedWrite = (url) => /^\/api\/v1\/(groups|users|auth)/.test(url)
  const unexpected = writes.filter((item) => !allowedWrite(item.url))
  const serverErrors = httpErrors.filter((item) => item.status >= 500)
  const statuses = httpErrors.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1
    return acc
  }, {})
  const fatalConsole = consoleErrors.filter((item) => /Uncaught|TypeError|is not a function/i.test(item.text))

  record('R15-HIGIENE', 'Higiene da rodada', [
    assert('nenhuma escrita fora de groups/users/auth', unexpected.map((item) => `${item.method} ${item.url}`), []),
    assert('nenhuma resposta 5xx', serverErrors.map((item) => `${item.status} ${item.url}`), []),
    assert('erros HTTP apenas 4xx esperados', Object.keys(statuses).every((status) => Number(status) < 500), true),
    assert('nenhum erro fatal de console', fatalConsole.map((item) => item.text), []),
    assert('perfil homologado tem matriz completa no estado final',
      dbSnapshot(globalThis.profileId).total, globalThis.persistedRows),
    assert('usuario limitado continua vinculado ao perfil ao final', Number(dbScalar(
      `SELECT group_id FROM users WHERE id = ${LIMITED_USER_ID}`,
    ) ?? -1), globalThis.profileId),
  ], [`Status 4xx observados: ${JSON.stringify(statuses)}`])
}

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------
const startedAt = Date.now()
const failures = []

async function guarded(name, fn) {
  progress(`== ${name} ==`)
  try {
    await fn()
  } catch (error) {
    failures.push({ scenario: name, error: String(error?.stack ?? error) })
    console.log(`ERRO ${name}: ${error?.message ?? error}`)
  }
}

/**
 * Aquece o `next dev`: a primeira compilação de cada rota leva dezenas de segundos
 * e não pode contaminar as asserções de tempo/estado dos cenários.
 */
async function warmUp() {
  // Critérios de "pronto" tolerantes: o objetivo do warm-up é só pagar a
  // compilação do `next dev`, não validar markup.
  const legs = [
    ['/meu-trabalho', SHELL_READY],
    ['/perfis', "document.body.innerText.includes('Perfis')"],
    ['/perfis/novo', "document.body.innerText.includes('Novo Perfil')"],
  ]

  await login(ACCOUNTS.adminA)
  for (const [path, ready] of legs) {
    const legStart = Date.now()
    await navigate(path, ready)
    console.log(`WARMUP ${path} ${Date.now() - legStart}ms`)
  }
  await logout()
}

await guarded('WARMUP', warmUp)
await guarded('R15-01', scenario01)
await guarded('R15-02', scenario02)
await guarded('R15-03', scenario03)
await guarded('R15-04', scenario04)
await guarded('R15-05', scenario05)
await guarded('R15-06', scenario06)
await guarded('R15-07', scenario07)
await guarded('R15-08', scenario08)
await guarded('R15-09', scenario09)
await guarded('R15-10', scenario10)

try {
  hygiene()
} catch (error) {
  failures.push({ scenario: 'R15-HIGIENE', error: String(error?.stack ?? error) })
}

const passed = Object.values(checks).filter((check) => check.passed).length
const totalChecks = Object.values(checks).length
const totalAssertions = Object.values(checks)
  .reduce((sum, check) => sum + check.assertions.length, 0)
const okAssertions = Object.values(checks)
  .reduce((sum, check) => sum + check.assertions.filter((item) => item.ok).length, 0)

const report = {
  spec: 'GRAF-COM-B1-F3-SC-R15',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  durationMs: Date.now() - startedAt,
  companyAId: COMPANY_A_ID,
  profileId: globalThis.profileId ?? null,
  moduleCount: globalThis.persistedRows ?? null,
  matrixRowCount: globalThis.matrixRowCount ?? null,
  defects: defects.filter((item) => item.severity === 'defeito'),
  observations: defects.filter((item) => item.severity !== 'defeito'),
  checks,
  summary: {
    checks: `${passed}/${totalChecks}`,
    assertions: `${okAssertions}/${totalAssertions}`,
  },
  failures,
  screenshots,
  writes,
  httpErrors,
  consoleErrors,
  apiCalls,
}

writeFileSync(join(OUT_DIR, 'r15-qa.json'), JSON.stringify(report, null, 2))

console.log('')
console.log(`VERIFICACOES: ${passed}/${totalChecks}`)
console.log(`ASSERCOES:    ${okAssertions}/${totalAssertions}`)
console.log(`SCREENSHOTS:  ${screenshots.length}`)
console.log(`WRITES:       ${writes.length} (${[...new Set(writes.map((item) => item.method))].join('/')})`)
console.log(`HTTP 4xx/5xx: ${httpErrors.length}`)
console.log(`CONSOLE ERR:  ${consoleErrors.length}`)
console.log(`PERFIL:       ${report.profileId} | MODULOS: ${report.moduleCount}`)
console.log(`DURACAO:      ${Math.round(report.durationMs / 1000)}s`)
if (defects.length) {
  const blocking = defects.filter((item) => item.severity === 'defeito')
  const observations = defects.filter((item) => item.severity !== 'defeito')

  const describe = (item) => {
    console.log(`  ${item.id} ${item.title}`)
    console.log(`    esperado: ${JSON.stringify(item.expected)}`)
    console.log(`    obtido:   ${JSON.stringify(item.observed)}`)
  }

  console.log('')
  console.log(`DEFEITOS DE PRODUTO: ${blocking.length}`)
  blocking.forEach(describe)
  if (observations.length) {
    console.log(`OBSERVACOES (nao bloqueiam): ${observations.length}`)
    observations.forEach(describe)
  }
}
if (failures.length) console.log(`FALHAS:       ${JSON.stringify(failures, null, 2)}`)

const exitCode = failures.length === 0 && passed === totalChecks ? 0 : 1

socket.close()
chrome.kill('SIGKILL')
await sleep(300)
process.exit(exitCode)

