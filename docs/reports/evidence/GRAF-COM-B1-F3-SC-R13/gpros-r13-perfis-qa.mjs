/**
 * GRAF-COM-B1-F3-SC-R13 — homologação da tela de Perfis (etapa B):
 *
 *  - B1: metadados + matriz gravados em **uma** requisição (`PUT /groups/{id}/profile`);
 *  - B2: perfil **inativo** continua abrindo (matriz preservada) e pode ser reativado;
 *  - lista de perfis mostra o inativo (`GET /groups?include_inactive=1`) e explica
 *    como reativá-lo.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, sessão de verdade, viewport 1600x1000;
 *  - **nenhuma escrita no produto**: todo `GET`/`PUT` de `/api/v1/groups` é
 *    respondido por `Fetch.fulfillRequest` com payload do contrato real, e todo
 *    método não seguro é registrado (o backend de dev nunca recebe a escrita);
 *  - a expectativa de cada asserção sai do próprio payload injetado, nunca de
 *    texto redigitado à mão;
 *  - o perfil do roteiro é sintético (id 901): não existe no banco de dev.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9349
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-r13perfis-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Perfil sintético usado em todo o roteiro (não existe no banco). */
const GROUP_ID = 901
const GROUP_NAME = 'Perfil de QA R13 (inativo)'
const ACTIVE_GROUP_ID = 902
const ACTIVE_GROUP_NAME = 'Perfil de QA R13 (ativo)'
const ADMIN_GROUP_ID = 903
const ADMIN_GROUP_NAME = 'Administrador'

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
const consoleErrors = []
const apiErrors = []
const groupRequests = []
const insecureMethods = []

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

// ---------------------------------------------------------------------------
// Payloads do contrato (mesma forma que o backend devolve)
// ---------------------------------------------------------------------------

const flags = (overrides = {}) => ({
  can_view: false,
  can_create: false,
  can_update: false,
  can_delete: false,
  ...overrides,
})

const moduleRow = ({ id, name, slug, level, parentId = null, permissions }) => ({
  id,
  name,
  slug,
  parent_id: parentId,
  level,
  is_permissionable: true,
  permissions,
  is_overridden: true,
})

const MODULES = [
  moduleRow({ id: 101, name: 'Operacional', slug: 'operacional', level: 2, permissions: flags({ can_view: true }) }),
  moduleRow({ id: 102, name: 'Ordens de produção', slug: 'operacional.ordens', level: 3, parentId: 101, permissions: flags({ can_view: true, can_create: true }) }),
  moduleRow({ id: 103, name: 'Administração', slug: 'administracao', level: 2, permissions: flags({ can_view: true }) }),
  moduleRow({ id: 104, name: 'Perfis de acesso', slug: 'users.perfis', level: 3, parentId: 103, permissions: flags({ can_view: true }) }),
]

/** Linhas da matriz que o editor realmente desenha (nível 2 + filhos de nível 3). */
const MATRIX_ROWS = MODULES.length

const groupRow = ({ id, name, isActive, description = null, template = null }) => ({
  id,
  company_id: 1,
  group_template_id: template ? template.id : null,
  name,
  description,
  is_active: isActive,
  users_count: 0,
  template,
})

const INACTIVE_GROUP = groupRow({
  id: GROUP_ID,
  name: GROUP_NAME,
  isActive: false,
  description: 'Desativado no QA do R13',
})
const ACTIVE_GROUP = groupRow({ id: ACTIVE_GROUP_ID, name: ACTIVE_GROUP_NAME, isActive: true })
const ADMIN_GROUP = groupRow({
  id: ADMIN_GROUP_ID,
  name: ADMIN_GROUP_NAME,
  isActive: true,
  template: { id: 1, name: 'Administrador', slug: 'admin' },
})

const matrixFor = (group) => ({ data: { group, modules: MODULES } })

// ---------------------------------------------------------------------------
// Instrumentação: rede, console e injeção das respostas de `/api/v1/groups`
// ---------------------------------------------------------------------------

/** Lista devolvida por `GET /groups` (com o parâmetro pedido pela tela). */
let mockList = [INACTIVE_GROUP, ACTIVE_GROUP, ADMIN_GROUP]
/** Matriz devolvida por `GET /groups/{id}/permissions`. */
let mockMatrix = matrixFor(INACTIVE_GROUP)
/** Resposta do `PUT /groups/{id}/profile` (200 com envelope ou erro do cenário). */
let profileSave = { status: 200, message: null }

const listRequests = []
const matrixReads = []
const matrixWrites = []
const profileSaveBodies = []

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']
const LIST_URL = /\/api\/v1\/groups(\?|$)/
const MATRIX_URL = /\/api\/v1\/groups\/\d+\/permissions$/
const PROFILE_URL = /\/api\/v1\/groups\/\d+\/profile$/

const toBase64 = (body) => Buffer.from(JSON.stringify(body)).toString('base64')

async function fulfill(requestId, status, body) {
  await send('Fetch.fulfillRequest', {
    requestId,
    responseCode: status,
    responseHeaders: [
      { name: 'content-type', value: 'application/json' },
      { name: 'access-control-allow-origin', value: '*' },
    ],
    body: toBase64(body),
  }, sessionId)
}

/** Envelope canônico devolvido pelo PUT: espelha o que o servidor recebeu. */
const savedEnvelope = (payload) => ({
  data: {
    group: {
      ...INACTIVE_GROUP,
      name: payload.name,
      description: payload.description ?? null,
      is_active: payload.is_active,
    },
    modules: MODULES,
  },
})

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

    if (LIST_URL.test(request.url)) {
      listRequests.push({ step: currentStep, method, url: request.url })
    }

    if (request.url.includes('/api/') && !SAFE_METHODS.includes(method)) {
      insecureMethods.push({ step: currentStep, method, url: request.url })
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { response } = message.params

    if (response.status >= 400 && response.url.includes('/api/')) {
      apiErrors.push({ step: currentStep, status: response.status, url: response.url })
    }
  }

  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params
    const method = request.method.toUpperCase()

    if (method === 'GET' && LIST_URL.test(request.url)) {
      await fulfill(requestId, 200, { data: mockList })
      return
    }

    if (method === 'GET' && MATRIX_URL.test(request.url)) {
      matrixReads.push({ step: currentStep, url: request.url })
      await fulfill(requestId, 200, mockMatrix)
      return
    }

    if (PROFILE_URL.test(request.url)) {
      const raw = request.postData ?? ''
      let parsed = null

      try {
        parsed = raw === '' ? null : JSON.parse(raw)
      } catch {
        parsed = null
      }

      profileSaveBodies.push({ step: currentStep, method, url: request.url, body: parsed })

      if (profileSave.status === 200) {
        await fulfill(requestId, 200, savedEnvelope(parsed ?? {}))
      } else {
        await fulfill(requestId, profileSave.status, { message: profileSave.message })
      }

      return
    }

    if (method !== 'GET' && MATRIX_URL.test(request.url)) {
      matrixWrites.push({ step: currentStep, method, url: request.url })
      await fulfill(requestId, 200, { data: [] })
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

async function scrollTo(selector) {
  return evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el) el.scrollIntoView({ block: 'center' });
    return !!el;
  })()`)
}

const norm = (value) => {
  if (typeof value !== 'string') return null
  const collapsed = value.split(/\s+/).filter(Boolean).join(' ').trim()
  return collapsed === '' ? null : collapsed
}

const read = async (expression) => {
  const raw = await evaluate(expression)
  return JSON.parse(JSON.stringify(raw ?? null), (_key, value) => (
    typeof value === 'string' ? norm(value) : value
  ))
}

// --- Registro das verificações --------------------------------------------

const checks = {}
let assertionCount = 0
const screenshots = []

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

const shot = async (name) => {
  screenshots.push(await screenshot(name))
  return name
}

/** Coluna de ações da lista: 0 editar, 1 duplicar, 2 excluir. */
const EDIT = 0
const DUPLICATE = 1
const DELETE = 2

const READ_LIST = `(() => {
  const textOf = (node) => (node && typeof node.innerText === 'string' ? node.innerText : '');
  const rows = Array.from(document.querySelectorAll('.table-card table tbody tr')).map((row) => {
    const cells = Array.from(row.children);
    return {
      name: textOf(cells[0]),
      status: textOf(cells[3]),
      actions: Array.from(row.querySelectorAll('button')).map((button) => ({
        title: button.getAttribute('title'),
        disabled: button.disabled === true,
      })),
    };
  });

  return {
    header: Array.from(document.querySelectorAll('.table-card table thead th')).map(textOf),
    rows,
    hint: textOf(document.querySelector('#perfis-inactive-hint')),
  };
})()`

const READ_DETAIL = `(() => {
  const textOf = (node) => (node && typeof node.innerText === 'string' ? node.innerText : '');
  const inputs = Array.from(document.querySelectorAll('.form-card input.form-input'));

  return {
    name: inputs[0] ? inputs[0].value : null,
    description: inputs[1] ? inputs[1].value : null,
    status: (document.querySelector('.form-card select.form-select') || {}).value ?? null,
    notice: textOf(document.querySelector('#profile-inactive-notice')),
    adminAlert: textOf(document.querySelector('.alert-warning:not(#profile-inactive-notice)')),
    error: textOf(document.querySelector('.alert-danger')),
    matrixRows: Array.from(document.querySelectorAll('.table-wrap table tbody tr')).map((row) => textOf(row.children[0])),
    checkboxes: Array.from(document.querySelectorAll('.table-wrap table tbody input[type="checkbox"]')).map((input) => input.disabled),
  };
})()`

const READ_MATRIX_STATE = `(() => Array.from(document.querySelectorAll('.table-wrap table tbody input[type="checkbox"]')).map((input) => input.checked))()`

/** Estado marcado esperado, derivado do próprio payload injetado. */
const EXPECTED_MATRIX_STATE = MODULES.flatMap((module) => [
  module.permissions.can_view,
  module.permissions.can_create,
  module.permissions.can_update,
  module.permissions.can_delete,
])

// ---------------------------------------------------------------------------
// Sessão: login real pela tela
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

await navigate('/login', '!!document.querySelector("#email")', { settle: 5000 })

/**
 * Preenche e envia o formulário. O `input` só sobrevive se o React já hidratou:
 * se o valor não persistir, o preenchimento é repetido (o `next dev` compila a
 * rota na primeira visita e a hidratação pode chegar depois do primeiro HTML).
 */
async function attemptLogin(attempt) {
  const persisted = await evaluate(`(() => {
    const setValue = (selector, value) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return el.value;
    };
    const email = setValue('#email', ${JSON.stringify(email)});
    const password = setValue('#password', ${JSON.stringify(password)});
    return { email, passwordFilled: typeof password === 'string' && password.length > 0 };
  })()`)

  await sleep(400)

  const observed = await evaluate(`(() => {
    const email = document.querySelector('#email');
    const password = document.querySelector('#password');
    return { email: email ? email.value : null, passwordFilled: !!(password && password.value) };
  })()`)

  if (!persisted?.email || !observed?.email || observed.email !== email || !observed.passwordFilled) {
    return { attempt, hydrated: false, redirected: false }
  }

  await evaluate(`(() => {
    const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]');
    if (submit) submit.click();
    return !!submit;
  })()`)

  const redirected = await waitUntil('location.pathname !== "/login"', { timeout: 12000 })

  return { attempt, hydrated: true, redirected }
}

let loginAttempts = []
let loggedIn = false

for (let attempt = 1; attempt <= 5 && !loggedIn; attempt += 1) {
  loginAttempts.push(await attemptLogin(attempt))
  loggedIn = loginAttempts[loginAttempts.length - 1].redirected

  if (!loggedIn) {
    await navigate('/login', '!!document.querySelector("#email")', { settle: 3000 })
  }
}

await sleep(2500)

const login = {
  email,
  loggedIn,
  attempts: loginAttempts,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
}

if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')


/**
 * Interceptação cirúrgica: só `/api/v1/groups*` pausa. Toda leitura da tela é
 * respondida pelo roteiro e toda escrita é capturada e também respondida aqui —
 * o backend de dev nunca recebe estas requisições.
 */
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*api/v1/groups*', requestStage: 'Request' }],
}, sessionId)

// ---------------------------------------------------------------------------
// V1 — lista de perfis: o inativo continua listado e explicado
// ---------------------------------------------------------------------------
currentStep = 'v1-list'
await navigate('/perfis', 'document.querySelectorAll(".table-card table tbody tr").length >= 3')

const listRequestsStep = listRequests.filter((item) => item.step === 'v1-list')
const distinctListUrls = [...new Set(listRequestsStep.map((item) => item.url))]
const list = await read(READ_LIST)
const inactiveRow = list.rows.find((row) => row.name === GROUP_NAME) ?? null
const activeRow = list.rows.find((row) => row.name === ACTIVE_GROUP_NAME) ?? null
const adminRow = list.rows.find((row) => row.name === ADMIN_GROUP_NAME) ?? null

record('v1', 'V1 — lista de perfis inclui o inativo e explica a reativação', [
  {
    label: 'a tela pede `GET /groups?include_inactive=1` (o padrão ativo-apenas deixou de esconder o inativo)',
    ok: distinctListUrls.length === 1
      && distinctListUrls[0].includes('include_inactive=1')
      && listRequestsStep.every((item) => item.method === 'GET'),
    actual: { total: listRequestsStep.length, urlsDistintas: distinctListUrls },
    expected: '1 URL distinta: /api/v1/groups?include_inactive=1 (repetição = duplo render do next dev)',
  },
  {
    label: 'as 3 linhas injetadas são renderizadas (2 ativas + 1 inativa)',
    ok: list.rows.length === 3
      && [GROUP_NAME, ACTIVE_GROUP_NAME, ADMIN_GROUP_NAME].every((name) => list.rows.some((row) => row.name === name)),
    actual: list.rows.map((row) => row.name),
    expected: [GROUP_NAME, ACTIVE_GROUP_NAME, ADMIN_GROUP_NAME],
  },
  {
    label: 'coluna Situação distingue ativo de inativo',
    ok: inactiveRow?.status === 'Inativo' && activeRow?.status === 'Ativo',
    actual: { inativo: inactiveRow?.status, ativo: activeRow?.status },
    expected: { inativo: 'Inativo', ativo: 'Ativo' },
  },
  {
    label: 'aviso da lista orienta a reativar o único perfil inativo',
    ok: list.hint === '1 perfil inativo: abra o perfil e mude o status para Ativo para reativá-lo.',
    actual: list.hint,
    expected: '1 perfil inativo: abra o perfil e mude o status para Ativo para reativá-lo.',
  },
  {
    label: 'no inativo: editar liberado, duplicar bloqueado (não se duplica inativo) e excluir liberado',
    ok: inactiveRow?.actions[EDIT]?.disabled === false
      && inactiveRow?.actions[DUPLICATE]?.disabled === true
      && inactiveRow?.actions[DELETE]?.disabled === false,
    actual: inactiveRow?.actions,
    expected: 'editar/excluir habilitados, duplicar desabilitado',
  },
  {
    label: 'perfil Administrador segue protegido (editar e excluir bloqueados)',
    ok: adminRow?.actions[EDIT]?.disabled === true && adminRow?.actions[DELETE]?.disabled === true,
    actual: adminRow?.actions,
    expected: 'editar/excluir desabilitados',
  },
])

await shot('01-lista-perfis-inativo.png')

// ---------------------------------------------------------------------------
// V2 — detalhe do perfil inativo: abre com a matriz preservada
// ---------------------------------------------------------------------------
currentStep = 'v2-detail'
await navigate(`/perfis/${GROUP_ID}`, 'document.querySelectorAll(".table-wrap table tbody tr").length >= 4')

const detail = await read(READ_DETAIL)
const matrixState = await read(READ_MATRIX_STATE)
const matrixReadsStep = matrixReads.filter((item) => item.step === 'v2-detail')
const distinctMatrixUrls = [...new Set(matrixReadsStep.map((item) => item.url))]

record('v2', 'V2 — perfil inativo abre com metadados e matriz intactos', [
  {
    label: 'o detalhe consulta a matriz do perfil inativo (200, não 404)',
    ok: distinctMatrixUrls.length === 1 && distinctMatrixUrls[0].endsWith(`/groups/${GROUP_ID}/permissions`),
    actual: { total: matrixReadsStep.length, urlsDistintas: distinctMatrixUrls },
    expected: `1 URL distinta: /api/v1/groups/${GROUP_ID}/permissions (repetição = duplo render do next dev)`,
  },
  {
    label: 'nome e status vêm do envelope do perfil inativo',
    ok: detail.name === GROUP_NAME && detail.status === '0',
    actual: { name: detail.name, status: detail.status },
    expected: { name: GROUP_NAME, status: '0' },
  },
  {
    label: 'faixa `#profile-inactive-notice` explica o efeito e a reativação',
    ok: (detail.notice ?? '').includes('inativo')
      && (detail.notice ?? '').includes('reativá-lo')
      && (detail.notice ?? '').includes('Salvar'),
    actual: detail.notice,
    expected: 'faixa com "inativo", "Salvar" e "reativá-lo"',
  },
  {
    label: 'sem falso alerta de perfil Administrador (inativo comum não é bloqueado)',
    ok: detail.adminAlert === null,
    actual: detail.adminAlert,
    expected: null,
  },
  {
    label: 'a matriz renderiza os 4 módulos do payload, na ordem do contrato',
    ok: JSON.stringify(detail.matrixRows) === JSON.stringify(MODULES.map((module) => module.name)),
    actual: detail.matrixRows,
    expected: MODULES.map((module) => module.name),
  },
  {
    label: 'as marcações da matriz são as do payload (não zeradas por o perfil estar inativo)',
    ok: JSON.stringify(matrixState) === JSON.stringify(EXPECTED_MATRIX_STATE),
    actual: matrixState,
    expected: EXPECTED_MATRIX_STATE,
  },
  {
    label: 'os 16 checkboxes estão habilitados para edição',
    ok: detail.checkboxes.length === MATRIX_ROWS * 4 && detail.checkboxes.every((disabled) => disabled === false),
    actual: { total: detail.checkboxes.length, desabilitados: detail.checkboxes.filter(Boolean).length },
    expected: { total: MATRIX_ROWS * 4, desabilitados: 0 },
  },
])

await scrollTo('#profile-inactive-notice')
await shot('02-perfil-inativo-matriz-preservada.png')

// ---------------------------------------------------------------------------
// V3 — gravação única: metadados + matriz no mesmo `PUT /groups/{id}/profile`
// ---------------------------------------------------------------------------
currentStep = 'v3-save'
const SAVED_NAME = 'Perfil de QA R13 (reativado)'

await evaluate(`(() => {
  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue(document.querySelectorAll('.form-card input.form-input')[0], ${JSON.stringify(SAVED_NAME)});
  return true;
})()`)
await sleep(200)

await evaluate(`(() => {
  const select = document.querySelector('.form-card select.form-select');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(select, '1');
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return select.value;
})()`)
await sleep(200)

/** Liga "Editar" na linha da funcionalidade 102 (filho de nível 3). */
const toggledRow = await evaluate(`(() => {
  const row = Array.from(document.querySelectorAll('.table-wrap table tbody tr'))
    .find((item) => (item.children[0].innerText || '').trim() === 'Ordens de produção');
  if (!row) return null;
  const checkbox = row.children[3].querySelector('input[type="checkbox"]');
  checkbox.click();
  return { checked: checkbox.checked };
})()`)
await sleep(200)

const beforeSave = await read(READ_DETAIL)

await click('.form-footer-actions button.btn-primary')
const redirected = await waitUntil('location.pathname === "/perfis"', { timeout: 20000 })
await sleep(900)

const savedWrites = profileSaveBodies.filter((item) => item.step === 'v3-save')
const savedBody = savedWrites[0]?.body ?? null
const savedPermission = (moduleId) => (savedBody?.permissions ?? []).find((item) => Number(item.module_id) === moduleId) ?? null
const savedPathname = await evaluate('location.pathname')

record('v3', 'V3 — salvar perfil inativo faz UMA requisição com metadados + matriz', [
  {
    label: 'o formulário entra em modo reativação (status Ativo selecionado antes de salvar)',
    ok: beforeSave.status === '1' && beforeSave.name === SAVED_NAME && toggledRow?.checked === true,
    actual: { status: beforeSave.status, name: beforeSave.name, editarMarcado: toggledRow?.checked },
    expected: { status: '1', name: SAVED_NAME, editarMarcado: true },
  },
  {
    label: 'exatamente 1 escrita: `PUT /groups/901/profile`',
    ok: savedWrites.length === 1
      && savedWrites[0].method === 'PUT'
      && savedWrites[0].url.endsWith(`/groups/${GROUP_ID}/profile`),
    actual: savedWrites.map((item) => `${item.method} ${item.url}`),
    expected: [`PUT .../groups/${GROUP_ID}/profile`],
  },
  {
    label: 'a matriz NÃO é enviada por um segundo PUT (o legado `/permissions` não é chamado)',
    ok: matrixWrites.length === 0,
    actual: matrixWrites,
    expected: [],
  },
  {
    label: 'o corpo leva metadados e a matriz inteira (4 módulos, um item por módulo)',
    ok: savedBody?.name === SAVED_NAME
      && savedBody?.is_active === true
      && savedBody?.description === INACTIVE_GROUP.description
      && Array.isArray(savedBody?.permissions)
      && savedBody.permissions.length === MATRIX_ROWS
      && JSON.stringify(savedBody.permissions.map((item) => Number(item.module_id))) === JSON.stringify(MODULES.map((module) => module.id)),
    actual: savedBody
      ? {
        name: savedBody.name,
        is_active: savedBody.is_active,
        description: savedBody.description,
        moduleIds: savedBody.permissions?.map((item) => Number(item.module_id)),
      }
      : null,
    expected: {
      name: SAVED_NAME,
      is_active: true,
      description: INACTIVE_GROUP.description,
      moduleIds: MODULES.map((module) => module.id),
    },
  },
  {
    label: 'a marcação alterada na tela viaja no corpo (módulo 102 com Editar ligado)',
    ok: savedPermission(102)?.can_update === true
      && savedPermission(102)?.can_view === true
      && savedPermission(102)?.can_create === true,
    actual: savedPermission(102),
    expected: { can_view: true, can_create: true, can_update: true, can_delete: false },
  },
  {
    label: 'as demais marcações do perfil inativo são preservadas (módulo 104 continua com Visualizar)',
    ok: savedPermission(104)?.can_view === true && savedPermission(101)?.can_view === true,
    actual: { '101': savedPermission(101), '104': savedPermission(104) },
    expected: 'can_view = true nos módulos 101 e 104',
  },
  {
    label: 'sucesso devolve o usuário à lista de perfis',
    ok: redirected && savedPathname === '/perfis',
    actual: { redirected, pathname: savedPathname },
    expected: { redirected: true, pathname: '/perfis' },
  },
])

await shot('03-lista-apos-salvar.png')

// ---------------------------------------------------------------------------
// V4 — falha atômica: erro do PUT mantém a tela e não dispara segunda escrita
// ---------------------------------------------------------------------------
currentStep = 'v4-error'
const SAVE_ERROR_MESSAGE = 'Falha simulada no QA do R13: nada foi gravado.'
profileSave = { status: 422, message: SAVE_ERROR_MESSAGE }

await navigate(`/perfis/${GROUP_ID}`, 'document.querySelectorAll(".table-wrap table tbody tr").length >= 4')
await click('.form-footer-actions button.btn-primary')
await sleep(1500)

const errorView = await read(READ_DETAIL)
const errorWrites = profileSaveBodies.filter((item) => item.step === 'v4-error')
const errorApiErrors = apiErrors.filter((item) => item.step === 'v4-error')
const errorPathname = await evaluate('location.pathname')

record('v4', 'V4 — erro na gravação única mostra a mensagem do servidor e não grava pela metade', [
  {
    label: 'a mensagem devolvida pelo servidor aparece na tela',
    ok: errorView.error === SAVE_ERROR_MESSAGE,
    actual: errorView.error,
    expected: SAVE_ERROR_MESSAGE,
  },
  {
    label: 'o usuário permanece no formulário (nada de redirect em caso de erro)',
    ok: errorPathname === `/perfis/${GROUP_ID}`,
    actual: errorPathname,
    expected: `/perfis/${GROUP_ID}`,
  },
  {
    label: 'nenhuma requisição extra: a tentativa é 1 e ÚNICA (sem segundo PUT de matriz)',
    ok: errorWrites.length === 1 && matrixWrites.length === 0,
    actual: { writes: errorWrites.length, matriz: matrixWrites.length },
    expected: { writes: 1, matriz: 0 },
  },
  {
    label: 'o único erro de API do passo é o 422 do próprio PUT (nada mais falhou)',
    ok: errorApiErrors.length === 1
      && errorApiErrors[0].status === 422
      && errorApiErrors[0].url.endsWith(`/groups/${GROUP_ID}/profile`),
    actual: errorApiErrors,
    expected: [{ status: 422, url: `.../groups/${GROUP_ID}/profile` }],
  },
])

await scrollTo('.alert-danger')
await shot('04-erro-preserva-tela.png')

// ---------------------------------------------------------------------------
// V5 — higiene: nenhuma escrita real no backend e nenhum erro inesperado
// ---------------------------------------------------------------------------
currentStep = 'v5-hygiene'
const realWrites = insecureMethods.filter((item) => item.step !== 'login' && !item.url.includes('/api/v1/groups'))
const unexpectedConsole = consoleErrors.filter((item) => item.step !== 'v4-error')
const unexpectedApiErrors = apiErrors.filter((item) => item.step !== 'v4-error')

record('v5', 'V5 — higiene da rodada', [
  {
    label: 'só o POST de /auth/login saiu do navegador para fora de /groups',
    ok: realWrites.length === 0,
    actual: realWrites,
    expected: [],
  },
  {
    label: 'as 2 escritas de perfil foram respondidas pelo roteiro (uma por cenário) e nenhuma foi de matriz',
    ok: profileSaveBodies.length === 2 && matrixWrites.length === 0,
    actual: { profileSaves: profileSaveBodies.map((item) => item.step), matriz: matrixWrites },
    expected: { profileSaves: ['v3-save', 'v4-error'], matriz: [] },
  },
  {
    label: 'nenhum 4xx/5xx inesperado (o 422 é o do cenário V4)',
    ok: unexpectedApiErrors.length === 0,
    actual: unexpectedApiErrors,
    expected: [],
  },
  {
    label: 'nenhum erro de console inesperado',
    ok: unexpectedConsole.length === 0,
    actual: unexpectedConsole,
    expected: [],
  },
])

// ---------------------------------------------------------------------------
// Consolidação
// ---------------------------------------------------------------------------
const failed = Object.entries(checks)
  .filter(([, check]) => !check.passed)
  .map(([key]) => key)

const totalAssertions = Object.values(checks)
  .reduce((acc, check) => acc + check.assertions.length, 0)

const report = {
  spec: 'GRAF-COM-B1-F3-SC-R13',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  syntheticProfile: { id: GROUP_ID, name: GROUP_NAME, activeAfterSave: SAVED_NAME },
  login,
  checks,
  totals: {
    checks: Object.keys(checks).length,
    passed: Object.keys(checks).length - failed.length,
    assertions: totalAssertions,
    approvedAssertions: assertionCount,
    failed,
  },
  hygiene: {
    insecureMethods,
    matrixWrites,
    profileSaveBodies,
    apiErrors,
    consoleErrors,
  },
  screenshots,
}

writeFileSync(join(OUT_DIR, 'r13-perfis-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

for (const [key, check] of Object.entries(checks)) {
  console.log(`${check.passed ? 'OK  ' : 'FAIL'} ${key} — ${check.title}`)
  for (const item of check.assertions) {
    if (!item.ok) {
      console.log(`     x ${item.label}`)
      console.log(`       atual:    ${JSON.stringify(item.actual)}`)
      console.log(`       esperado: ${JSON.stringify(item.expected)}`)
    }
  }
}

console.log(
  `\n${report.totals.passed}/${report.totals.checks} verificações · `
  + `${report.totals.approvedAssertions}/${report.totals.assertions} asserções aprovadas`,
)
console.log(`falhas: ${failed.length === 0 ? 'nenhuma' : failed.join(', ')}`)

socket.close()
chrome.kill('SIGTERM')
await sleep(400)
process.exit(failed.length === 0 ? 0 : 1)







