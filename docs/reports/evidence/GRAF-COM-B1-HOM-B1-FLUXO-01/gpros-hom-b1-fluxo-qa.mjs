/**
 * Homologação integrada do Comercial B1 em DEV — itens T-HM-01, T-HM-04 e T-HM-05.
 *
 * Fluxo executado **ponta a ponta em navegador real**, sem interceptação de
 * resposta e sem mock: Catálogo → “Configurar item” → Criar rascunho →
 * Calcular prévia.
 *
 * Regras do roteiro:
 *  - login real pela tela, com as credenciais do provisionamento de DEV;
 *  - **uma única escrita de negócio**: `POST /commercial/configurations`
 *    (criação do rascunho, autorizada pelo escopo da homologação). Toda
 *    requisição não segura é contabilizada e comparada com a lista permitida
 *    (`POST /auth/login` + essa criação);
 *  - a prévia é lida do DOM **e** conferida contra a resposta real da API
 *    (mesma chamada, capturada da rede) — nada é injetado;
 *  - persistência é medida de fora do produto: sonda somente-leitura no MySQL
 *    (`docker exec … php artisan tinker`) antes da criação, depois da criação e
 *    depois da prévia;
 *  - a expectativa de inventário (item 5, ficha 32, versão 37) é conferida
 *    contra `/commercial/configurations/options`, não escrita à mão.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependência do projeto.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9353
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-hom-b1-fluxo-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DB_CONTAINER = 'gpros_grafica_dev_backend'

/** Inventário declarado do DEV (`FINAL-03`): conferido contra a API em V0. */
const ITEM_ID = 5
const SHEET_ID = 32
const VERSION_ID = 37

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

// Não deixa Chrome órfão segurando a porta se o roteiro falhar no meio.
process.on('exit', () => {
  try {
    chrome.kill('SIGKILL')
  } catch {
    /* já encerrado */
  }
})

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

const socket = new WebSocket(await waitForDevtools())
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
    if (message.error) {
      entry.reject(new Error(message.error.message))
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

// --- Observação de rede / console ------------------------------------------

const consoleErrors = []
const apiCalls = []
const nonSafeRequests = []
const responsesByRequest = new Map()

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

/**
 * Escritas autorizadas pelo escopo: o login e a criação do rascunho. A prévia
 * (`POST /commercial/configurations/{id}/preview`) também é `POST` — é nomeada
 * aqui e, em V6, provada sem efeito no banco.
 */
const ALLOWED_WRITES = [
  /^POST \/api\/v1\/auth\/login$/,
  /^POST \/api\/v1\/commercial\/configurations$/,
  /^POST \/api\/v1\/commercial\/configurations\/\d+\/preview$/,
]

listeners.push((message) => {
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request, requestId } = message.params
    const url = new URL(request.url)

    if (!url.pathname.startsWith('/api/')) return

    const call = {
      requestId,
      method: request.method,
      path: url.pathname,
      search: url.search,
      status: null,
      body: request.postData ? truncate(request.postData) : null,
    }

    apiCalls.push(call)
    responsesByRequest.set(requestId, call)

    if (!SAFE_METHODS.includes(request.method)) {
      nonSafeRequests.push(`${request.method} ${url.pathname}`)
    }
  }

  if (message.method === 'Network.responseReceived') {
    const call = responsesByRequest.get(message.params.requestId)
    if (call) call.status = message.params.response.status
  }
})

function truncate(value, limit = 600) {
  const text = String(value)
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text}`)
  }

  return result.result.value
}

async function waitUntil(predicateExpression, { timeout = 20000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

async function navigate(path, readyExpression, { settle = 1500 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 45000 }) : true

  if (!ready) {
    throw new Error(`Tela não ficou pronta em ${path} (aguardando ${readyExpression})`)
  }

  await sleep(settle)
  return ready
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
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
  await sleep(400)
}

const textOf = (selector) => `((document.querySelector(${JSON.stringify(selector)})?.textContent) || '').replace(/\\s+/g, ' ').trim() || null`

/** Espera o React assumir o elemento (props internas no nó), e não só o HTML do SSR. */
async function waitHydrated(selector, { timeout = 90000 } = {}) {
  const ok = await waitUntil(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const key = Object.keys(el).find((name) => name.startsWith('__reactProps'));
    return Boolean(key && el[key]);
  })()`, { timeout, interval: 300 })

  if (!ok) throw new Error(`Elemento não hidratou: ${selector}`)

  return ok
}

/** Valor do `<div>` de um `.form-group` identificado pelo rótulo. */
const LABELED_VALUE = (label) => `(() => {
  const groups = Array.from(document.querySelectorAll('.form-card .form-group'));
  const group = groups.find((node) => (node.querySelector('.form-label')?.textContent || '').trim() === ${JSON.stringify(label)});
  if (!group) return null;
  const value = Array.from(group.children)
    .filter((child) => !child.classList.contains('form-hint') && !child.classList.contains('form-error'))
    .filter((child) => !child.classList.contains('form-label'))
    .map((child) => (child.textContent || '').replace(/\\s+/g, ' ').trim())
    .filter(Boolean);
  return value[0] ?? null;
})()`

/**
 * Sonda **somente leitura** no MySQL de DEV. Não usa model nem serviço do
 * produto: lê direto as tabelas de controle do teste, para que “persistiu” e
 * “não persistiu” sejam medidos fora do código sob teste.
 */
const PROBE_PHP = [
  "$configs = DB::table('quote_item_configurations')",
  "  ->orderBy('id')",
  "  ->get(['id','company_id','catalog_item_id','technical_sheet_version_id','status','archived_at','created_at','updated_at'])",
  "  ->map(fn ($row) => (array) $row)->all();",
  "echo json_encode([",
  "  'configurations_total' => DB::table('quote_item_configurations')->count(),",
  "  'choices_total' => DB::table('quote_item_configuration_choices')->count(),",
  "  'audit_total' => DB::table('audit_log')->count(),",
  "  'companies_total' => DB::table('companies')->count(),",
  "  'cost_rules_total' => Schema::hasTable('item_cost_effect_rules') ? DB::table('item_cost_effect_rules')->count() : null,",
  "  'configurations' => $configs,",
  "]);",
].join(' ')

function probeDb() {
  const output = execFileSync(
    'docker',
    ['exec', DB_CONTAINER, 'php', 'artisan', 'tinker', '--execute', PROBE_PHP],
    { encoding: 'utf8' },
  )

  const line = output.split('\n').map((item) => item.trim()).filter(Boolean).reverse()
    .find((item) => item.startsWith('{'))

  if (!line) throw new Error(`Sonda de banco não devolveu JSON: ${output}`)

  return JSON.parse(line)
}

// --- Verificações ----------------------------------------------------------

const checks = {}
let assertionCount = 0

function record(key, title, assertions) {
  assertionCount += assertions.filter((item) => item.ok).length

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

const screenshots = []
const shot = async (name) => {
  screenshots.push(await screenshot(name))
}

/** Mesma máscara de `formatPreviewMoney` (2 a 4 casas), para a expectativa externa. */
const money = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
}).format(Number(value))

/** Mesma máscara de `formatPreviewQuantity` (0 a 6 casas). */
const quantity = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
}).format(Number(value))

// --- V0: ambiente, inventário e sonda inicial ------------------------------

const health = await (async () => {
  try {
    const response = await fetch(`${BASE_URL}/api/v1/health`)
    return { status: response.status, ok: response.ok }
  } catch (error) {
    return { status: null, ok: false, error: String(error.message) }
  }
})()

const baseline = probeDb()

// --- Login real -----------------------------------------------------------

await navigate('/login', '!!document.querySelector("#email")', { settle: 800 })

/**
 * O `next dev` compila a rota no primeiro acesso; clicar antes da hidratação
 * dispara o submit nativo do formulário (`GET /login?password=...`). A espera é
 * pelo `onChange` do React no próprio input.
 */
const hydrated = await waitUntil(`(() => {
  const el = document.querySelector('#email');
  if (!el) return false;
  const key = Object.keys(el).find((name) => name.startsWith('__reactProps'));
  return Boolean(key && el[key] && el[key].onChange);
})()`, { timeout: 90000, interval: 300 })

if (!hydrated) {
  throw new Error('A tela de login não hidratou (onChange do React ausente)')
}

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
const login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
}
await sleep(2000)

if (!login.loggedIn || !login.hasToken) {
  throw new Error(`Login real falhou: ${JSON.stringify(login)}`)
}

const loginCall = apiCalls.find((call) => call.path === '/api/v1/auth/login' && call.method === 'POST')

/**
 * Oráculo de inventário: a **própria API** diz qual ficha/versão o item 5 tem.
 * Se o DEV divergir de `FINAL-03` (ficha 32 / versão 37), o roteiro para aqui —
 * seguir adiante provaria o fluxo contra outro dado.
 */
const oracle = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/configurations/options', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
  });
  const body = await response.json();
  const items = (body && body.data && body.data.items) || [];
  const item = items.find((candidate) => candidate.id === ${ITEM_ID}) || null;
  return { status: response.status, total: items.length, item };
})()`)

const oracleItem = oracle.item
const oracleSheet = oracleItem?.technical_sheet ?? null

record('V0', 'Ambiente, login real e inventário conferido pela API', [
  { label: 'API de DEV responde em /api/v1/health', ok: health.ok, actual: health.status, expected: 200 },
  { label: 'Login real pela tela saiu de /login com token', ok: login.loggedIn && login.hasToken, actual: login.pathname, expected: 'rota autenticada' },
  { label: 'POST /auth/login respondeu 200', ok: loginCall?.status === 200, actual: loginCall?.status ?? null, expected: 200 },
  { label: '/configurations/options respondeu 200', ok: oracle.status === 200, actual: oracle.status, expected: 200 },
  { label: `Item ${ITEM_ID} existe nas opções`, ok: Boolean(oracleItem), actual: oracleItem ? oracleItem.code : null, expected: `item ${ITEM_ID}` },
  { label: `Item ${ITEM_ID} aponta para a ficha ${SHEET_ID}`, ok: oracleSheet?.id === SHEET_ID, actual: oracleSheet?.id ?? null, expected: SHEET_ID },
  { label: `Ficha aponta para a versão ${VERSION_ID}`, ok: oracleSheet?.version_id === VERSION_ID, actual: oracleSheet?.version_id ?? null, expected: VERSION_ID },
  { label: 'Versão pinada está ativa', ok: oracleSheet?.version_status === 'active', actual: oracleSheet?.version_status ?? null, expected: 'active' },
  { label: 'Uma única versão ativa (elegível a pinagem)', ok: oracleItem?.active_versions_count === 1, actual: oracleItem?.active_versions_count ?? null, expected: 1 },
  { label: 'Item sem características cadastradas (só medidas)', ok: (oracleItem?.attributes ?? []).length === 0, actual: (oracleItem?.attributes ?? []).length, expected: 0 },
])

// --- V1: Catálogo → “Configurar item” -------------------------------------

const CONFIGURE_LABEL = `Configurar item ${oracleItem?.name ?? ''}`

await navigate('/catalogo', '!!document.querySelector("table tbody tr")', { settle: 2500 })
await waitHydrated(`button[aria-label=${JSON.stringify(CONFIGURE_LABEL)}]`)

const catalogState = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('table tbody tr'));
  const row = rows.find((node) => (node.textContent || '').includes(${JSON.stringify(oracleItem?.code ?? '')}));
  const button = document.querySelector('button[aria-label=' + JSON.stringify(${JSON.stringify(CONFIGURE_LABEL)}) + ']');
  return {
    rows: rows.length,
    hasItemRow: Boolean(row),
    rowText: row ? (row.textContent || '').replace(/\\s+/g, ' ').trim() : null,
    hasConfigure: Boolean(button),
    configureDisabled: button ? Boolean(button.disabled) : null,
  };
})()`)

await shot('01-catalogo-item5.png')

await click(`button[aria-label=${JSON.stringify(CONFIGURE_LABEL)}]`)

const arrivedWorkspace = await waitUntil('location.pathname === "/configuracoes-comerciais/nova"', { timeout: 30000 })
const workspaceReady = arrivedWorkspace
  ? await waitUntil('!!document.querySelector("#configuration-width")', { timeout: 45000 })
  : false

await sleep(1200)

record('V1', 'Catálogo lista o item 5 e oferece “Configurar item” (T-HM-01)', [
  { label: 'Grid do catálogo renderizou linhas', ok: catalogState.rows > 0, actual: catalogState.rows, expected: '> 0' },
  { label: 'Linha do item 5 presente', ok: catalogState.hasItemRow, actual: catalogState.rowText, expected: oracleItem?.code ?? null },
  { label: 'Ação “Configurar item” visível para o item', ok: catalogState.hasConfigure, actual: CONFIGURE_LABEL, expected: true },
  { label: 'Ação habilitada', ok: catalogState.configureDisabled === false, actual: catalogState.configureDisabled, expected: false },
])

// --- V2: workspace de criação pronto --------------------------------------

const createState = await evaluate(`(() => {
  const submit = Array.from(document.querySelectorAll('form button[type="submit"]'))[0] ?? null;
  const width = document.querySelector('#configuration-width');
  const characteristics = Array.from(document.querySelectorAll('.form-card .form-group'))
    .find((node) => (node.querySelector('.form-label')?.textContent || '').trim() === 'Características do item');
  return {
    h1: (document.querySelector('.page-header h1')?.textContent || '').trim(),
    badge: (document.querySelector('.form-card-header .badge')?.textContent || '').trim(),
    submitLabel: submit ? (submit.textContent || '').trim() : null,
    submitDisabled: submit ? Boolean(submit.disabled) : null,
    widthEnabled: width ? !width.disabled : null,
    widthValue: width ? width.value : null,
    characteristicsHint: characteristics ? (characteristics.textContent || '').replace(/\\s+/g, ' ').trim() : null,
    warnings: Array.from(document.querySelectorAll('.alert-warning')).map((node) => (node.textContent || '').replace(/\\s+/g, ' ').trim()),
    hasPreview: !!document.querySelector('#configuration-cost-preview'),
    sheetCode: (${LABELED_VALUE('Ficha técnica')}),
    sheetVersion: (${LABELED_VALUE('Versão da ficha técnica')}),
  };
})()`)

await shot('02-configuracao-criacao.png')

record('V2', 'Workspace de criação pronto, com a ficha/versão que o servidor vai pinar', [
  { label: 'Clique navegou para /configuracoes-comerciais/nova', ok: arrivedWorkspace, actual: await evaluate('location.pathname'), expected: '/configuracoes-comerciais/nova' },
  { label: 'Formulário de medidas renderizou', ok: workspaceReady, actual: createState.widthEnabled, expected: true },
  { label: 'Título “Configurar: <item>”', ok: createState.h1 === `Configurar: ${oracleItem?.name ?? ''}`, actual: createState.h1, expected: `Configurar: ${oracleItem?.name ?? ''}` },
  { label: 'Selo “Novo rascunho” (ainda não existe configuração)', ok: createState.badge === 'Novo rascunho', actual: createState.badge, expected: 'Novo rascunho' },
  { label: 'Ficha técnica exibida é a que a API de opções informa', ok: createState.sheetCode === (oracleSheet?.code ?? '—'), actual: createState.sheetCode, expected: oracleSheet?.code ?? '—' },
  { label: `Versão exibida é a ${VERSION_ID}`, ok: createState.sheetVersion === (oracleSheet?.version_label ?? null), actual: createState.sheetVersion, expected: oracleSheet?.version_label ?? null },
  { label: 'Medidas habilitadas e em branco', ok: createState.widthEnabled === true && createState.widthValue === '', actual: createState.widthValue, expected: '' },
  { label: 'Item sem características é informado na tela', ok: (createState.characteristicsHint || '').includes('não tem características'), actual: createState.characteristicsHint, expected: 'aviso de item sem características' },
  { label: 'Nenhum bloqueio de criação', ok: createState.warnings.length === 0, actual: createState.warnings, expected: [] },
  { label: 'Botão “Criar rascunho” habilitado', ok: createState.submitLabel === 'Criar rascunho' && createState.submitDisabled === false, actual: `${createState.submitLabel} / disabled=${createState.submitDisabled}`, expected: 'Criar rascunho / disabled=false' },
  { label: 'Prévia ainda não é oferecida (não há configuração)', ok: createState.hasPreview === false, actual: createState.hasPreview, expected: false },
])


// --- V3: criação do rascunho (única escrita de negócio) --------------------

const createCallsBefore = apiCalls.length

/** Medidas de entrada preenchidas como o usuário faria (setter + evento `input`). */
const MEASURES = { width: '0.9', height: '0.5' }

await waitHydrated('#configuration-width')

await evaluate(`(() => {
  const setValue = (selector, value) => {
    const el = document.querySelector(selector);
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue('#configuration-width', ${JSON.stringify(MEASURES.width)});
  setValue('#configuration-height', ${JSON.stringify(MEASURES.height)});
  return {
    width: document.querySelector('#configuration-width').value,
    height: document.querySelector('#configuration-height').value,
  };
})()`)

await sleep(300)

await evaluate(`(() => {
  const submit = Array.from(document.querySelectorAll('form button[type="submit"]'))[0];
  submit.scrollIntoView({ block: 'center' });
  submit.click();
  return true;
})()`)

const redirected = await waitUntil('/^\\/configuracoes-comerciais\\/\\d+$/.test(location.pathname)', { timeout: 45000 })

/** A tela de destino precisa existir e ter carregado a configuração do servidor. */
const detailReady = redirected
  ? await waitUntil('!!document.querySelector("#configuration-cost-preview")', { timeout: 45000 })
  : false

await sleep(1500)

const createdPath = await evaluate('location.pathname')
const createdId = Number((createdPath.match(/(\d+)$/) ?? [])[1] ?? 0) || null

const createPost = apiCalls
  .slice(createCallsBefore)
  .filter((call) => call.method === 'POST' && call.path === '/api/v1/commercial/configurations')

// O status chega em `Network.responseReceived`, que pode ser posterior ao redirect.
for (let attempt = 0; attempt < 30 && createPost.length > 0 && createPost[0].status === null; attempt += 1) {
  await sleep(200)
}

const detailState = await evaluate(`(() => {
  const badge = (document.querySelector('.form-card-header .badge')?.textContent || '').trim();
  return {
    h1: (document.querySelector('.page-header h1')?.textContent || '').trim(),
    description: (document.querySelector('.page-header p')?.textContent || '').trim(),
    badge,
    success: Array.from(document.querySelectorAll('.alert-success')).map((node) => (node.textContent || '').replace(/\\s+/g, ' ').trim()),
    errors: Array.from(document.querySelectorAll('.alert-danger')).map((node) => (node.textContent || '').replace(/\\s+/g, ' ').trim()),
    sheetCode: (${LABELED_VALUE('Ficha técnica')}),
    sheetVersion: (${LABELED_VALUE('Versão da ficha técnica')}),
    sheetVersionHint: ((() => {
      const group = Array.from(document.querySelectorAll('.form-card .form-group'))
        .find((node) => (node.querySelector('.form-label')?.textContent || '').trim() === 'Versão da ficha técnica');
      return group ? (group.querySelector('.form-hint')?.textContent || '').replace(/\\s+/g, ' ').trim() : null;
    })()),
  };
})()`)

/** O que a API de detalhe devolve é o oráculo do que a tela exibe após criar. */
const persisted = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/configurations/${createdId}', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
  });
  return { status: response.status, body: await response.json() };
})()`)

const persistedData = persisted.body?.data ?? null
const configReadBeforePreview = JSON.stringify(persistedData)

await shot('03-rascunho-criado.png')

record('V3', 'Criação do rascunho pela tela: POST único, 201 e redirecionamento (T-HM-04)', [
  { label: 'Exatamente 1 POST /commercial/configurations', ok: createPost.length === 1, actual: createPost.length, expected: 1 },
  { label: 'POST respondido com 201', ok: createPost[0]?.status === 201, actual: createPost[0]?.status ?? null, expected: 201 },
  { label: 'Payload enviado não carrega company/versão (só dado de entrada)', ok: !/company_id|technical_sheet_version_id|status/.test(createPost[0]?.body ?? ''), actual: createPost[0]?.body ?? null, expected: 'sem company_id/technical_sheet_version_id/status' },
  { label: 'Payload leva as medidas digitadas (0.9000 / 0.5000)', ok: /"width_m":"0\.9000"/.test(createPost[0]?.body ?? '') && /"height_m":"0\.5000"/.test(createPost[0]?.body ?? ''), actual: createPost[0]?.body ?? null, expected: 'width_m 0.9000 e height_m 0.5000' },
  { label: 'Redirecionou para /configuracoes-comerciais/{id}', ok: redirected && Number.isInteger(createdId) && createdId > 0, actual: createdPath, expected: '/configuracoes-comerciais/{id}' },
  { label: 'Detalhe carregou com o painel de prévia', ok: detailReady, actual: detailReady, expected: true },
  { label: 'Título “Configuração #<id>”', ok: detailState.h1 === `Configuração #${createdId}`, actual: detailState.h1, expected: `Configuração #${createdId}` },
  { label: 'Selo de situação “Rascunho”', ok: detailState.badge === 'Rascunho', actual: detailState.badge, expected: 'Rascunho' },
  { label: 'Confirmação “Rascunho criado” exibida', ok: (detailState.success.join(' ') || '').includes('Rascunho criado'), actual: detailState.success, expected: 'Rascunho criado…' },
  { label: 'Nenhum erro de tela', ok: detailState.errors.length === 0, actual: detailState.errors, expected: [] },
  { label: 'Ficha técnica exibida é o código que a API de detalhe devolve', ok: detailState.sheetCode === (persistedData?.technical_sheet?.code ?? '—'), actual: detailState.sheetCode, expected: persistedData?.technical_sheet?.code ?? '—' },
  { label: `Versão pinada é a ${VERSION_ID}`, ok: detailState.sheetVersion === (oracleSheet?.version_label ?? null), actual: detailState.sheetVersion, expected: oracleSheet?.version_label ?? null },
])

// --- V4: o rascunho persistiu (GET de detalhe + sonda no MySQL) ------------

const afterCreate = probeDb()
const createdRow = (afterCreate.configurations ?? []).find((row) => row.id === createdId) ?? null

record('V4', 'Rascunho existe no banco e é devolvido pela API com a versão pinada', [
  { label: 'GET /configurations/{id} respondeu 200', ok: persisted.status === 200, actual: persisted.status, expected: 200 },
  { label: 'id devolvido é o criado', ok: persistedData?.id === createdId, actual: persistedData?.id ?? null, expected: createdId },
  { label: `catalog_item.id = ${ITEM_ID}`, ok: persistedData?.catalog_item?.id === ITEM_ID, actual: persistedData?.catalog_item?.id ?? null, expected: ITEM_ID },
  { label: `technical_sheet.id = ${SHEET_ID}`, ok: persistedData?.technical_sheet?.id === SHEET_ID, actual: persistedData?.technical_sheet?.id ?? null, expected: SHEET_ID },
  { label: `technical_sheet.version_id = ${VERSION_ID} (pinada pelo servidor)`, ok: persistedData?.technical_sheet?.version_id === VERSION_ID, actual: persistedData?.technical_sheet?.version_id ?? null, expected: VERSION_ID },
  { label: 'status = draft', ok: persistedData?.status === 'draft', actual: persistedData?.status ?? null, expected: 'draft' },
  { label: 'não vinculado a orçamento e não arquivado', ok: persistedData?.linked_to_quote_item === false && persistedData?.archived_at === null, actual: `${persistedData?.linked_to_quote_item} / ${persistedData?.archived_at}`, expected: 'false / null' },
  { label: 'medidas de entrada gravadas (0,9 × 0,5)', ok: Number(persistedData?.width_m) === Number(MEASURES.width) && Number(persistedData?.height_m) === Number(MEASURES.height), actual: `${persistedData?.width_m} / ${persistedData?.height_m}`, expected: `${MEASURES.width} / ${MEASURES.height}` },
  { label: 'área derivada pelo servidor (0,45 m²)', ok: Number(persistedData?.area_m2) === 0.45, actual: persistedData?.area_m2 ?? null, expected: '0.4500' },
  { label: 'escolhas vazias (item sem características: nada inventado)', ok: (persistedData?.choices ?? []).length === 0, actual: (persistedData?.choices ?? []).length, expected: 0 },
  { label: 'linha existe em quote_item_configurations', ok: Boolean(createdRow), actual: createdRow, expected: `id=${createdId}` },
  { label: `banco gravou catalog_item_id=${ITEM_ID} e version_id=${VERSION_ID}`, ok: createdRow?.catalog_item_id === ITEM_ID && createdRow?.technical_sheet_version_id === VERSION_ID, actual: createdRow ? `${createdRow.catalog_item_id} / ${createdRow.technical_sheet_version_id}` : null, expected: `${ITEM_ID} / ${VERSION_ID}` },
  { label: 'banco gravou status draft sem archived_at', ok: createdRow?.status === 'draft' && createdRow?.archived_at === null, actual: createdRow ? `${createdRow.status} / ${createdRow.archived_at}` : null, expected: 'draft / null' },
  { label: 'total de configurações subiu exatamente 1', ok: afterCreate.configurations_total === baseline.configurations_total + 1, actual: `${baseline.configurations_total} → ${afterCreate.configurations_total}`, expected: baseline.configurations_total + 1 },
  { label: 'nenhuma escolha foi inventada (choices_total estável)', ok: afterCreate.choices_total === baseline.choices_total, actual: `${baseline.choices_total} → ${afterCreate.choices_total}`, expected: baseline.choices_total },
])

// --- V5: prévia real do motor (T-HM-05) -----------------------------------

const idlePreview = await evaluate(`(() => ({
  quantityLabel: (document.querySelector('#configuration-cost-preview label[for="preview-quantity"]')?.textContent || '').replace(/\\s+/g, ' ').trim() || null,
  quantityValue: document.querySelector('#preview-quantity')?.value ?? null,
  submitLabel: (document.querySelector('#preview-submit')?.textContent || '').replace(/\\s+/g, ' ').trim() || null,
  hasReady: !!document.querySelector('#preview-ready'),
  hasForbidden: !!document.querySelector('#preview-forbidden'),
}))()`)

await waitHydrated('#preview-submit')

const previewCallsBefore = apiCalls.length

await click('#preview-submit')

const previewSettled = await waitUntil(
  '!!document.querySelector("#preview-ready") || !!document.querySelector("#preview-error")',
  { timeout: 60000, interval: 300 },
)

await sleep(800)

const previewCall = apiCalls
  .slice(previewCallsBefore)
  .filter((call) => call.method === 'POST' && call.path.endsWith('/preview'))[0] ?? null

for (let attempt = 0; attempt < 30 && previewCall && previewCall.status === null; attempt += 1) {
  await sleep(200)
}

/** Corpo **real** da resposta capturada da rede (nenhuma chamada extra). */
async function responseBodyOf(requestId) {
  try {
    const result = await send('Network.getResponseBody', { requestId }, sessionId)
    const raw = result.base64Encoded ? Buffer.from(result.body, 'base64').toString('utf8') : result.body
    return JSON.parse(raw)
  } catch (error) {
    return { __error: String(error.message) }
  }
}

const previewPayload = previewCall ? await responseBodyOf(previewCall.requestId) : { __error: 'sem chamada de prévia' }
const envelope = previewPayload?.data ?? null
const engineResult = envelope?.result ?? null
const engineTotals = engineResult?.totals ?? null
const appliedRules = envelope?.composition?.applied_rules ?? []

const previewDom = await evaluate(`(() => {
  const text = (selector) => ((document.querySelector(selector)?.textContent) || '').replace(/\\s+/g, ' ').trim() || null;
  const total = (selector) => ((document.querySelector(selector + ' strong')?.textContent) || '').replace(/\\s+/g, ' ').trim() || null;
  return {
    hasReady: !!document.querySelector('#preview-ready'),
    hasError: !!document.querySelector('#preview-error'),
    errorCode: text('#preview-error-code'),
    errorText: text('#preview-error'),
    quantityLabel: text('#configuration-cost-preview label[for="preview-quantity"]'),
    versionLabel: text('#preview-ready > .form-grid > .form-group:nth-of-type(1) > div'),
    versionIds: text('#preview-version-ids'),
    resultQuantity: text('#preview-result-quantity'),
    totals: {
      materials: total('#preview-total-materials'),
      time: total('#preview-total-time'),
      setup: total('#preview-total-setup'),
      outsourced: total('#preview-total-outsourced'),
      total: total('#preview-total-total'),
      unitCost: total('#preview-total-unit_cost'),
    },
    stageRows: document.querySelectorAll('#preview-stages tbody tr').length,
    measures: text('#preview-measures'),
    appliedRules: document.querySelectorAll('#preview-applied-rules li').length,
    substitutions: document.querySelectorAll('#preview-substitutions li').length,
    calculatedAt: text('#preview-calculated-at'),
    noPriceNote: text('#preview-no-price-note'),
    hasClear: !!document.querySelector('#preview-clear'),
  };
})()`)

await shot('04-previa-calculada.png')

const previewChecks = [
  { label: 'Painel oferecido ao usuário (sem “acesso restrito”)', ok: idlePreview.hasForbidden === false, actual: idlePreview.hasForbidden, expected: false },
  { label: 'Antes de calcular, quantidade parte do lote base', ok: idlePreview.quantityValue === String(Number(oracleSheet?.base_quantity ?? 'NaN')), actual: idlePreview.quantityValue, expected: String(Number(oracleSheet?.base_quantity ?? 'NaN')) },
  { label: 'Antes de calcular, nenhum resultado na tela', ok: idlePreview.hasReady === false, actual: idlePreview.hasReady, expected: false },
  { label: 'Exatamente 1 POST .../preview', ok: apiCalls.slice(previewCallsBefore).filter((call) => call.path.endsWith('/preview')).length === 1, actual: apiCalls.slice(previewCallsBefore).filter((call) => call.path.endsWith('/preview')).length, expected: 1 },
  { label: 'POST .../preview respondeu 200', ok: previewCall?.status === 200, actual: previewCall?.status ?? null, expected: 200 },
  { label: 'Resposta traz envelope do motor (ready=true)', ok: envelope?.ready === true && engineResult !== null, actual: envelope ? `ready=${envelope.ready} status=${envelope.status}` : previewPayload, expected: 'ready=true' },
  { label: 'Tela exibiu o resultado sem erro', ok: previewSettled === true && previewDom.hasReady === true && previewDom.hasError === false, actual: `${previewSettled} / ready=${previewDom.hasReady} / erro=${previewDom.errorCode ?? previewDom.hasError}`, expected: 'ready, sem erro' },
  { label: `Versão calculada é a pinada (${SHEET_ID}/${VERSION_ID})`, ok: previewDom.versionIds === `Ficha ${SHEET_ID} · versão ${VERSION_ID}`, actual: previewDom.versionIds, expected: `Ficha ${SHEET_ID} · versão ${VERSION_ID}` },
  { label: 'Rótulo da versão na tela = envelope', ok: previewDom.versionLabel === `v${engineResult?.version} · ${engineResult?.status_label ?? engineResult?.status}`, actual: previewDom.versionLabel, expected: `v${engineResult?.version} · ${engineResult?.status_label ?? engineResult?.status}` },
  { label: 'Unidade base do servidor no rótulo da quantidade', ok: (previewDom.quantityLabel || '').includes(engineResult?.base_unit_label ?? '§'), actual: previewDom.quantityLabel, expected: engineResult?.base_unit_label ?? null },
  { label: 'Quantidade exibida = quantidade do envelope', ok: previewDom.resultQuantity === `${quantity(engineResult?.quantity)} ${engineResult?.base_unit_label}`, actual: previewDom.resultQuantity, expected: `${quantity(engineResult?.quantity)} ${engineResult?.base_unit_label}` },
  { label: 'Materiais (tela = API)', ok: previewDom.totals.materials === money(engineTotals?.materials), actual: previewDom.totals.materials, expected: money(engineTotals?.materials) },
  { label: 'Tempo (tela = API)', ok: previewDom.totals.time === money(engineTotals?.time), actual: previewDom.totals.time, expected: money(engineTotals?.time) },
  { label: 'Preparação (tela = API)', ok: previewDom.totals.setup === money(engineTotals?.setup), actual: previewDom.totals.setup, expected: money(engineTotals?.setup) },
  { label: 'Terceirizado (tela = API)', ok: previewDom.totals.outsourced === money(engineTotals?.outsourced), actual: previewDom.totals.outsourced, expected: money(engineTotals?.outsourced) },
  { label: 'Total (tela = API)', ok: previewDom.totals.total === money(engineTotals?.total), actual: previewDom.totals.total, expected: money(engineTotals?.total) },
  { label: 'Custo unitário (tela = API)', ok: previewDom.totals.unitCost === money(engineTotals?.unit_cost), actual: previewDom.totals.unitCost, expected: money(engineTotals?.unit_cost) },
  { label: 'Total não é zero (material real foi cobrado)', ok: Number(engineTotals?.total) > 0, actual: engineTotals?.total ?? null, expected: '> 0' },
  { label: 'Etapas na tela = etapas do envelope', ok: previewDom.stageRows === (engineResult?.stages ?? []).length, actual: previewDom.stageRows, expected: (engineResult?.stages ?? []).length },
  { label: 'Regras aplicadas na tela = envelope', ok: previewDom.appliedRules === appliedRules.length, actual: previewDom.appliedRules, expected: appliedRules.length },
  { label: 'Medidas usadas pelo motor exibidas', ok: Boolean(previewDom.measures), actual: previewDom.measures, expected: 'texto de medidas' },
  { label: 'Tela declara que a prévia não grava nada', ok: (previewDom.calculatedAt || '').includes('Nenhum valor desta prévia foi gravado'), actual: previewDom.calculatedAt, expected: 'Nenhum valor desta prévia foi gravado…' },
  { label: 'Nota de que a prévia não forma preço', ok: Boolean(previewDom.noPriceNote), actual: previewDom.noPriceNote, expected: 'nota de preço' },
  { label: 'Ação de limpar resultado disponível', ok: previewDom.hasClear === true, actual: previewDom.hasClear, expected: true },
]

record('V5', 'Prévia real do motor conferida contra a resposta da própria API (T-HM-05)', previewChecks)

// --- V6: a prévia não persistiu nada --------------------------------------

const afterPreview = probeDb()

const configAfterPreview = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/configurations/${createdId}', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
  });
  return await response.json();
})()`)

const previewDelta = {
  configurations: afterPreview.configurations_total - afterCreate.configurations_total,
  choices: afterPreview.choices_total - afterCreate.choices_total,
  audit: afterPreview.audit_total - afterCreate.audit_total,
}

record('V6', 'O cálculo da prévia não deixou rastro no banco nem na configuração', [
  { label: 'nenhuma configuração a mais depois da prévia', ok: previewDelta.configurations === 0, actual: previewDelta.configurations, expected: 0 },
  { label: 'nenhuma escolha a mais depois da prévia', ok: previewDelta.choices === 0, actual: previewDelta.choices, expected: 0 },
  { label: 'nenhum registro de auditoria a mais depois da prévia', ok: previewDelta.audit === 0, actual: previewDelta.audit, expected: 0 },
  { label: 'linha da configuração intocada (updated_at inclusive)', ok: JSON.stringify((afterPreview.configurations ?? []).find((row) => row.id === createdId) ?? null) === JSON.stringify(createdRow), actual: (afterPreview.configurations ?? []).find((row) => row.id === createdId) ?? null, expected: createdRow },
  { label: 'GET de detalhe devolve exatamente o mesmo payload', ok: JSON.stringify(configAfterPreview?.data ?? null) === configReadBeforePreview, actual: configAfterPreview?.data ? 'payload diferente' : null, expected: 'payload idêntico ao do pós-criação' },
  { label: 'status continua draft (prévia não promove nada)', ok: configAfterPreview?.data?.status === 'draft', actual: configAfterPreview?.data?.status ?? null, expected: 'draft' },
])

// --- V7: escritas, erros e higiene da execução ----------------------------

const unexpectedWrites = nonSafeRequests.filter(
  (entry) => !ALLOWED_WRITES.some((pattern) => pattern.test(entry)),
)

const apiErrors = apiCalls
  .filter((call) => typeof call.status === 'number' && call.status >= 400)
  .map((call) => `${call.status} ${call.method} ${call.path}`)

record('V7', 'Só as escritas autorizadas aconteceram, e nenhum erro ficou escondido', [
  { label: 'nenhuma escrita fora do escopo (login, criação, prévia)', ok: unexpectedWrites.length === 0, actual: unexpectedWrites, expected: [] },
  { label: 'exatamente 3 requisições não seguras na sessão', ok: nonSafeRequests.length === 3, actual: nonSafeRequests, expected: ['POST /api/v1/auth/login', 'POST /api/v1/commercial/configurations', 'POST /api/v1/commercial/configurations/{id}/preview'] },
  { label: 'nenhuma resposta de API com erro (≥ 400)', ok: apiErrors.length === 0, actual: apiErrors, expected: [] },
  { label: 'nenhum erro de console', ok: consoleErrors.length === 0, actual: consoleErrors, expected: [] },
  { label: 'rascunho criado registrado com id', ok: Number.isInteger(createdId) && createdId > 0, actual: createdId, expected: '> 0' },
])

const allPassed = Object.values(checks).every((check) => check.passed)

// --- Encerramento: resumo em JSON + saída do processo ---------------------

const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  target: {
    itemId: ITEM_ID,
    sheetId: SHEET_ID,
    versionId: VERSION_ID,
    oracleItemCode: oracleItem?.code ?? null,
    oracleItemName: oracleItem?.name ?? null,
    oracleVersionLabel: oracleSheet?.version_label ?? null,
    oracleVersionStatus: oracleSheet?.version_status ?? null,
  },
  login: { email, ...login },
  createdConfigurationId: createdId,
  measures: MEASURES,
  preview: {
    path: previewCall?.path ?? null,
    status: previewCall?.status ?? null,
    ready: envelope?.ready ?? null,
    statusLabel: envelope?.status ?? null,
    version: engineResult?.version ?? null,
    baseUnitLabel: engineResult?.base_unit_label ?? null,
    quantity: engineResult?.quantity ?? null,
    stages: (engineResult?.stages ?? []).length,
    appliedRules: appliedRules.length,
    totals: engineTotals,
  },
  db: {
    baseline: {
      configurations: baseline.configurations_total,
      choices: baseline.choices_total,
      audit: baseline.audit_total,
    },
    afterCreate: {
      configurations: afterCreate.configurations_total,
      choices: afterCreate.choices_total,
      audit: afterCreate.audit_total,
    },
    afterPreview: {
      configurations: afterPreview.configurations_total,
      choices: afterPreview.choices_total,
      audit: afterPreview.audit_total,
    },
    previewDelta,
    createdRow,
  },
  nonSafeRequests,
  unexpectedWrites,
  apiErrors,
  consoleErrors,
  apiCalls,
  assertionsPassed: assertionCount,
  assertionsTotal: Object.values(checks).reduce(
    (total, check) => total + check.assertions.length,
    0,
  ),
  passed: allPassed,
  checks,
  screenshots,
}

writeFileSync(join(OUT_DIR, 'hom-b1-fluxo.json'), `${JSON.stringify(summary, null, 2)}\n`)

for (const [key, check] of Object.entries(checks)) {
  const failed = check.assertions.filter((item) => !item.ok)

  console.log(
    `${failed.length === 0 ? 'OK  ' : 'FAIL'} ${key} — ${check.title}`
      + (failed.length === 0 ? '' : ` | falhas: ${failed.map((item) => item.label).join('; ')}`),
  )
}

console.log('')
console.log(`Asserções: ${summary.assertionsPassed}/${summary.assertionsTotal}`)
console.log(`Rascunho criado: id ${createdId} (preservado no DEV — sem rotina autorizada de remoção)`)
console.log(`Prévia: total ${money(engineTotals?.total)} · unitário ${money(engineTotals?.unit_cost)}`)
console.log(`Requisições não seguras: ${JSON.stringify(nonSafeRequests)}`)
console.log(`Falhas de escopo: ${JSON.stringify(unexpectedWrites)} · erros de API: ${JSON.stringify(apiErrors)}`)
console.log(allPassed ? 'VEREDITO: todas as verificações passaram' : 'VEREDITO: houve falha')

try {
  socket.close()
} catch {
  /* já fechado */
}

process.exit(allPassed ? 0 : 1)

