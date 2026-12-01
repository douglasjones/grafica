/**
 * SPEC GRAF-COM-B1-E08 — homologação em navegador real do **“Copiar para
 * rascunho”** (`POST /commercial/configurations/{id}/copy`).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependência do projeto.
 * Regras do roteiro:
 *  - login real pela tela, com as credenciais do provisionamento de DEV;
 *  - **V3 é HTTP real**: o clique em “Copiar para rascunho” cria o rascunho no
 *    backend e a tela navega para ele — é o único efeito colateral, medido e
 *    informado no resumo (`copiedConfigurationId`);
 *  - V2/V4/V5/V6 usam `Fetch.fulfillRequest` **só para exibir contratos que o
 *    DEV não produz sem escrever dado** (diálogo, `409 version.not_active`,
 *    `422 cost.blocked`, `create = false`): o objetivo é provar a interpretação
 *    da tela, não o motor;
 *  - nenhuma outra escrita: toda requisição não segura é contabilizada e
 *    comparada com a lista permitida (`POST /auth/login` e o `copy` da origem).
 *
 * As leituras de conferência (configuração de origem e contagem do item) são
 * feitas por `GET` a partir do Node, com o token do próprio navegador, para não
 * poluírem o log de rede da página.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const API_URL = `${BASE_URL}/api/v1`
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9357
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-e08-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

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
      entry.reject(new Error(`${entry.method}: ${message.error.message}`))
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
    pending.set(id, { resolve, reject, method })
    socket.send(JSON.stringify(payload))
  })
}

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attached.sessionId

// --- Observação de rede / console ------------------------------------------

const consoleErrors = []
const apiRequests = []
const nonSafeRequests = []
const copyCalls = []

/**
 * `off` = tráfego real. Os demais modos respondem o `copy` sem tocar no
 * backend; `permissionsDenied` faz o mesmo com o `GET .../permissions`.
 */
let copyMock = 'off'
let permissionsDenied = false
/** Quantas tentativas respondidas por injeção (não chegam ao backend). */
let mockedCopyCalls = 0

const COPY_MOCKS = {
  notActive: {
    status: 409,
    body: {
      message: 'Somente versões ativas podem ser usadas no cálculo de custo.',
      code: 'version.not_active',
      errors: { status: ['Somente versões ativas podem ser usadas no cálculo de custo.'] },
    },
  },
  costBlocked: {
    status: 422,
    body: {
      message: 'A versão da ficha técnica não está pronta para o cálculo de custo.',
      code: 'cost.blocked',
      errors: {
        calculation_blockers: [
          {
            code: 'material.zero_cost',
            message: 'Etapa 1: o material "Lona 440g" está com custo unitário zero.',
            path: 'stages.0.materials.0.material_id',
          },
          {
            code: 'stage.resource_zero_cost',
            message: 'Etapa 2: o recurso "Impressora" não tem custo de hora.',
            path: 'stages.1.resources.0.productive_resource_id',
          },
        ],
      },
    },
  },
}

listeners.push(async (message) => {
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request } = message.params
    const url = new URL(request.url)

    if (url.pathname.startsWith('/api/')) {
      apiRequests.push({ method: request.method, path: url.pathname, search: url.search })
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
        nonSafeRequests.push(`${request.method} ${url.pathname}`)
      }
      if (url.pathname.endsWith('/copy')) {
        copyCalls.push({ method: request.method, path: url.pathname })
      }
    }
  }

  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params
    const pathname = new URL(request.url).pathname

    if (pathname.endsWith('/permissions') && permissionsDenied) {
      await send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
        body: Buffer.from(
          JSON.stringify({ data: { view: true, create: false, update: false } }),
          'utf8',
        ).toString('base64'),
      }, sessionId)
      return
    }

    if (pathname.endsWith('/copy') && copyMock !== 'off') {
      mockedCopyCalls += 1
      const mock = COPY_MOCKS[copyMock]
      await send('Fetch.fulfillRequest', {
        requestId,
        responseCode: mock.status,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
        body: Buffer.from(JSON.stringify(mock.body), 'utf8').toString('base64'),
      }, sessionId)
      return
    }

    await send('Fetch.continueRequest', { requestId }, sessionId)
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)
await send('Fetch.enable', {
  patterns: [
    { urlPattern: '*/commercial/configurations/*/copy', requestStage: 'Request' },
    { urlPattern: '*/commercial/configurations/permissions', requestStage: 'Request' },
  ],
}, sessionId)

// --- Utilidades de página ---------------------------------------------------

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
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 60000 }) : true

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

/** Texto normalizado (o colapso de espaços acontece aqui, não no navegador). */
const norm = (value) => (value ?? '').replace(/\s+/g, ' ').trim()
const textOf = async (selector) => {
  const raw = await evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`)

  return raw === null ? null : norm(raw)
}
const attrOf = async (selector, attribute) => evaluate(
  `document.querySelector(${JSON.stringify(selector)})?.getAttribute(${JSON.stringify(attribute)}) ?? null`,
)

/** Espera o React assumir o elemento (props internas no nó), e não só o SSR. */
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

// --- Login real ------------------------------------------------------------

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

// --- Leitura de conferência (Node → API, com o token do navegador) ----------

const token = await evaluate('localStorage.getItem("gpros_token")')

async function apiGet(path) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })

  return { status: response.status, body: await response.json().catch(() => null) }
}

/** Escolhe uma origem real: rascunho com escolhas registradas quando existir. */
const draftsResponse = await apiGet('/commercial/configurations?status=draft&per_page=100')
const drafts = Array.isArray(draftsResponse.body?.data) ? draftsResponse.body.data : []

if (drafts.length === 0) {
  throw new Error('Nenhum rascunho de configuração no DEV: não há origem para copiar')
}

/**
 * Origem determinística: o rascunho **mais antigo** com escolhas registradas.
 * Ordenar por `id` impede que uma execução anterior (que cria rascunhos) mude a
 * origem da execução seguinte — a homologação fica reprodutível.
 */
const orderedDrafts = [...drafts].sort((left, right) => Number(left.id) - Number(right.id))

const origin =
  orderedDrafts.find((item) => item.catalog_item !== null && (item.choices ?? []).length > 0) ??
  orderedDrafts.find((item) => item.catalog_item !== null) ??
  orderedDrafts[0]

const originId = origin.id
const originPath = `/configuracoes-comerciais/${originId}`
const catalogItemId = origin.catalog_item?.id ?? null

const countBeforeResponse = catalogItemId
  ? await apiGet(`/commercial/configurations?catalog_item_id=${catalogItemId}&per_page=100`)
  : { body: null }
const countBefore = Array.isArray(countBeforeResponse.body?.data)
  ? Number(countBeforeResponse.body?.meta?.total ?? countBeforeResponse.body.data.length)
  : null

const originBefore = (await apiGet(`/commercial/configurations/${originId}`)).body?.data ?? null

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

const COPY_BUTTON = '#configuration-copy'
const DIALOG = '.app-alert-dialog'
const DIALOG_BODY = '.app-alert-dialog .modal-body p'
const DIALOG_CONFIRM = '.app-alert-dialog-footer .btn-primary'
const DIALOG_CANCEL = '.app-alert-dialog-footer .btn-secondary'
const SUCCESS_ALERT = '.alert-success span'
const ERROR_ALERT = '.alert-danger span'

const hasCopyButton = `!!document.querySelector(${JSON.stringify(COPY_BUTTON)})`
const hasDialog = `!!document.querySelector(${JSON.stringify(DIALOG)})`

// --- V1: origem real, com a ação disponível --------------------------------

await navigate(originPath, `!!(document.querySelector('#configuration-copy') || document.querySelector('.alert-danger'))`, { settle: 1200 })
await waitHydrated(COPY_BUTTON).catch(() => {})

const v1 = {
  pathname: await evaluate('location.pathname'),
  buttonText: await textOf(COPY_BUTTON),
  buttonDisabled: await evaluate(`document.querySelector(${JSON.stringify(COPY_BUTTON)})?.disabled ?? null`),
  hasDialog: await evaluate(hasDialog),
  copyCalls: copyCalls.length,
}

record('V1', 'Origem abre com “Copiar para rascunho” disponível', [
  {
    label: 'a tela abriu na configuração de origem',
    ok: v1.pathname === originPath,
    actual: v1.pathname,
    expected: originPath,
  },
  {
    label: 'o botão da ação existe e traz o rótulo do contrato',
    ok: v1.buttonText === 'Copiar para rascunho',
    actual: v1.buttonText,
    expected: 'Copiar para rascunho',
  },
  {
    label: 'o botão está habilitado',
    ok: v1.buttonDisabled === false,
    actual: v1.buttonDisabled,
    expected: false,
  },
  {
    label: 'nenhum diálogo aberto sem clique',
    ok: v1.hasDialog === false,
    actual: v1.hasDialog,
    expected: false,
  },
  {
    label: 'nenhum POST de cópia antes do clique',
    ok: v1.copyCalls === 0,
    actual: v1.copyCalls,
    expected: 0,
  },
])

await shot('01-e08-origem.png')

// --- V2: confirmação promete só o que o contrato garante -------------------

await click(COPY_BUTTON)
await waitUntil(hasDialog, { timeout: 5000 })

const v2 = {
  hasDialog: await evaluate(hasDialog),
  title: await textOf('.app-alert-dialog h3'),
  message: await textOf(DIALOG_BODY),
  confirmLabel: await textOf(DIALOG_CONFIRM),
  cancelLabel: await textOf(DIALOG_CANCEL),
  copyCalls: copyCalls.length,
}

await shot('02-e08-dialogo.png')

await click(DIALOG_CANCEL)
await sleep(400)
const v2AfterCancel = {
  hasDialog: await evaluate(hasDialog),
  pathname: await evaluate('location.pathname'),
  copyCalls: copyCalls.length,
}

record('V2', 'Confirmação descreve a cópia e cancelar não chama o servidor', [
  {
    label: 'o diálogo de confirmação abriu',
    ok: v2.hasDialog === true,
    actual: v2.hasDialog,
    expected: true,
  },
  {
    label: 'o título é o rótulo da ação',
    ok: v2.title === 'Copiar para rascunho',
    actual: v2.title,
    expected: 'Copiar para rascunho',
  },
  {
    label: 'a mensagem cita a origem',
    ok: v2.message.includes(`#${originId}`),
    actual: v2.message,
    expected: `contém #${originId}`,
  },
  {
    label: 'a mensagem avisa que a origem não é alterada',
    ok: /original não é alterada/i.test(v2.message),
    actual: v2.message,
    expected: 'contém "A configuração original não é alterada."',
  },
  {
    label: 'a mensagem avisa que as regras de custo não são copiadas',
    ok: /regras de custo do item não são copiadas/i.test(v2.message),
    actual: v2.message,
    expected: 'contém "As regras de custo do item não são copiadas por esta ação."',
  },
  {
    label: 'o diálogo oferece cancelar e confirmar',
    ok: v2.cancelLabel === 'Cancelar' && v2.confirmLabel === 'Copiar para rascunho',
    actual: `${v2.cancelLabel} / ${v2.confirmLabel}`,
    expected: 'Cancelar / Copiar para rascunho',
  },
  {
    label: 'abrir o diálogo não chama o servidor',
    ok: v2.copyCalls === 0,
    actual: v2.copyCalls,
    expected: 0,
  },
  {
    label: 'cancelar fecha o diálogo sem requisição e sem navegar',
    ok:
      v2AfterCancel.hasDialog === false &&
      v2AfterCancel.copyCalls === 0 &&
      v2AfterCancel.pathname === originPath,
    actual: v2AfterCancel,
    expected: { hasDialog: false, copyCalls: 0, pathname: originPath },
  },
])

// --- V3: cópia real — rascunho novo, origem intacta ------------------------

const copyCallsBeforeReal = copyCalls.length

await click(COPY_BUTTON)
await waitUntil(hasDialog, { timeout: 5000 })
await click(DIALOG_CONFIRM)

const navigated = await waitUntil(
  `location.pathname !== ${JSON.stringify(originPath)}`,
  { timeout: 30000 },
)
await waitUntil(`!!document.querySelector('.alert-success span')`, { timeout: 20000 })
await sleep(1200)

const copiedPath = await evaluate('location.pathname')
const copiedId = Number(String(copiedPath).split('/').filter(Boolean).pop())
const flash = await textOf(SUCCESS_ALERT)
const copiedPage = {
  heading: await textOf('.page-header h1'),
  copyButton: await textOf(COPY_BUTTON),
  error: await textOf(ERROR_ALERT),
}

const copiedAfter = (await apiGet(`/commercial/configurations/${copiedId}`)).body?.data ?? null
const originAfter = (await apiGet(`/commercial/configurations/${originId}`)).body?.data ?? null
const countAfterResponse = catalogItemId
  ? await apiGet(`/commercial/configurations?catalog_item_id=${catalogItemId}&per_page=100`)
  : { body: null }
const countAfter = Array.isArray(countAfterResponse.body?.data)
  ? Number(countAfterResponse.body?.meta?.total ?? countAfterResponse.body.data.length)
  : null

await shot('03-e08-rascunho-criado.png')

record('V3', 'Cópia real cria rascunho novo e preserva a origem', [
  {
    label: 'a tela navegou da origem para a configuração criada',
    ok: navigated && Number.isInteger(copiedId) && copiedId > 0 && copiedId !== originId,
    actual: { navigated, copiedId, originId },
    expected: 'id novo, diferente da origem',
  },
  {
    label: 'a confirmação nomeia origem e destino',
    ok:
      flash ===
      `Rascunho #${copiedId} criado a partir da configuração #${originId}. A configuração original segue inalterada.`,
    actual: flash,
    expected: `Rascunho #${copiedId} criado a partir da configuração #${originId}. A configuração original segue inalterada.`,
  },
  {
    label: 'a tela aberta é o editor da configuração copiada',
    ok: copiedPage.heading === `Configuração #${copiedId}` && copiedPage.error === null,
    actual: copiedPage,
    expected: { heading: `Configuração #${copiedId}`, error: null },
  },
  {
    label: 'a cópia nasceu em rascunho',
    ok: copiedAfter?.status === 'draft',
    actual: copiedAfter?.status,
    expected: 'draft',
  },
  {
    label: 'as escolhas da origem vieram na cópia',
    ok:
      (copiedAfter?.choices ?? []).length === (originBefore?.choices ?? []).length &&
      (copiedAfter?.choices ?? []).length > 0,
    actual: (copiedAfter?.choices ?? []).length,
    expected: (originBefore?.choices ?? []).length,
  },
  {
    label: 'as medidas da origem vieram na cópia',
    ok:
      copiedAfter?.width_m === originBefore?.width_m &&
      copiedAfter?.height_m === originBefore?.height_m &&
      copiedAfter?.area_m2 === originBefore?.area_m2,
    actual: [copiedAfter?.width_m, copiedAfter?.height_m, copiedAfter?.area_m2],
    expected: [originBefore?.width_m, originBefore?.height_m, originBefore?.area_m2],
  },
  {
    label: 'a cópia nasce sem vínculo com orçamento',
    ok: copiedAfter?.linked_to_quote_item === false,
    actual: copiedAfter?.linked_to_quote_item,
    expected: false,
  },
  {
    label: 'a origem continua com o mesmo estado, medidas e escolhas',
    ok:
      originAfter?.status === originBefore?.status &&
      originAfter?.width_m === originBefore?.width_m &&
      originAfter?.height_m === originBefore?.height_m &&
      (originAfter?.choices ?? []).length === (originBefore?.choices ?? []).length,
    actual: {
      status: originAfter?.status,
      width_m: originAfter?.width_m,
      height_m: originAfter?.height_m,
      choices: (originAfter?.choices ?? []).length,
    },
    expected: {
      status: originBefore?.status,
      width_m: originBefore?.width_m,
      height_m: originBefore?.height_m,
      choices: (originBefore?.choices ?? []).length,
    },
  },
  {
    label: 'a origem não foi tocada (updated_at idêntico)',
    ok: originAfter?.updated_at === originBefore?.updated_at,
    actual: originAfter?.updated_at,
    expected: originBefore?.updated_at,
  },
  {
    label: 'o item ganhou exatamente uma configuração',
    ok: countBefore !== null && countAfter === countBefore + 1,
    actual: { before: countBefore, after: countAfter },
    expected: 'after = before + 1',
  },
  {
    label: 'um único POST de cópia para a origem',
    ok:
      copyCalls.filter((call) => call.path.endsWith(`/${originId}/copy`)).length ===
      copyCallsBeforeReal + 1,
    actual: copyCalls.length,
    expected: copyCallsBeforeReal + 1,
  },
  {
    label: 'o rascunho novo também oferece a ação',
    ok: copiedPage.copyButton === 'Copiar para rascunho',
    actual: copiedPage.copyButton,
    expected: 'Copiar para rascunho',
  },
])

// --- V4/V5: desfechos de erro (resposta injetada, sem tocar no banco) ------

async function runMockedCopy(mockName) {
  copyMock = mockName
  await navigate(originPath, hasCopyButton, { settle: 1200 })
  await waitHydrated(COPY_BUTTON)

  const countBeforeTrip = copyCalls.length
  await click(COPY_BUTTON)
  await waitUntil(hasDialog, { timeout: 5000 })
  await click(DIALOG_CONFIRM)
  await waitUntil(`!!document.querySelector('.alert-danger span')`, { timeout: 20000 })
  await sleep(600)

  const state = {
    message: await textOf(ERROR_ALERT),
    pathname: await evaluate('location.pathname'),
    hasDialog: await evaluate(hasDialog),
    copyCalls: copyCalls.length - countBeforeTrip,
    buttonLabel: await textOf(COPY_BUTTON),
    buttonDisabled: await evaluate(`document.querySelector(${JSON.stringify(COPY_BUTTON)})?.disabled ?? null`),
  }

  copyMock = 'off'

  return { state }
}

const v4 = await runMockedCopy('notActive')
await shot('04-e08-erro-409.png')

const countAfterFailures = catalogItemId
  ? await apiGet(`/commercial/configurations?catalog_item_id=${catalogItemId}&per_page=100`)
  : { body: null }
const countAfterV4 = Array.isArray(countAfterFailures.body?.data)
  ? Number(countAfterFailures.body?.meta?.total ?? countAfterFailures.body.data.length)
  : null

record('V4', '409 version.not_active explica a corrida e não cria nada', [
  {
    label: 'a mensagem diz que a versão ativa mudou e que a operação foi desfeita',
    ok:
      /versão ativa da ficha técnica mudou durante a cópia/i.test(v4.state.message) &&
      /operação foi desfeita/i.test(v4.state.message),
    actual: v4.state.message,
    expected: 'contém a explicação da corrida de versão',
  },
  {
    label: 'a mensagem afirma que nenhum rascunho foi criado',
    ok: v4.state.message.includes('Nenhum rascunho foi criado.'),
    actual: v4.state.message,
    expected: 'contém "Nenhum rascunho foi criado."',
  },
  {
    label: 'a tela permanece na origem',
    ok: v4.state.pathname === originPath,
    actual: v4.state.pathname,
    expected: originPath,
  },
  {
    label: 'o diálogo fechou e o botão voltou ao normal',
    ok:
      v4.state.hasDialog === false &&
      v4.state.buttonLabel === 'Copiar para rascunho' &&
      v4.state.buttonDisabled === false,
    actual: v4.state,
    expected: { hasDialog: false, buttonLabel: 'Copiar para rascunho', buttonDisabled: false },
  },
  {
    label: 'uma única tentativa de cópia',
    ok: v4.state.copyCalls === 1,
    actual: v4.state.copyCalls,
    expected: 1,
  },
  {
    label: 'a contagem do item não mudou',
    ok: countAfterV4 === countAfter,
    actual: countAfterV4,
    expected: countAfter,
  },
])

const v5 = await runMockedCopy('costBlocked')
await shot('05-e08-erro-422.png')

const countAfterV5Response = catalogItemId
  ? await apiGet(`/commercial/configurations?catalog_item_id=${catalogItemId}&per_page=100`)
  : { body: null }
const countAfterV5 = Array.isArray(countAfterV5Response.body?.data)
  ? Number(countAfterV5Response.body?.meta?.total ?? countAfterV5Response.body.data.length)
  : null

record('V5', '422 cost.blocked publica as pendências do motor', [
  {
    label: 'a mensagem traz a causa do motor',
    ok: /não está pronta para o cálculo de custo/i.test(v5.state.message),
    actual: v5.state.message,
    expected: 'contém a mensagem do envelope',
  },
  {
    label: 'as duas pendências aparecem no texto',
    ok:
      v5.state.message.includes('Lona 440g') &&
      v5.state.message.includes('Impressora'),
    actual: v5.state.message,
    expected: 'contém as mensagens de calculation_blockers',
  },
  {
    label: 'a mensagem evita prometer sucesso e afirma o rollback',
    ok:
      v5.state.message.includes('Nenhum rascunho foi criado.') &&
      !/rascunho #\d+ criado/i.test(v5.state.message),
    actual: v5.state.message,
    expected: 'contém "Nenhum rascunho foi criado."',
  },
  {
    label: 'a tela permanece na origem',
    ok: v5.state.pathname === originPath,
    actual: v5.state.pathname,
    expected: originPath,
  },
  {
    label: 'uma única tentativa de cópia',
    ok: v5.state.copyCalls === 1,
    actual: v5.state.copyCalls,
    expected: 1,
  },
  {
    label: 'a contagem do item não mudou',
    ok: countAfterV5 === countAfter,
    actual: countAfterV5,
    expected: countAfter,
  },
])

// --- V6: sem `create` a ação não é oferecida -------------------------------

permissionsDenied = true
await navigate(originPath, `!!document.querySelector('.page-header h1')`, { settle: 1500 })

const v6 = {
  hasButton: await evaluate(hasCopyButton),
  heading: await textOf('.page-header h1'),
  error: await textOf(ERROR_ALERT),
}

permissionsDenied = false
await shot('06-e08-sem-permissao.png')

record('V6', 'Sem permissão de criação a cópia não é oferecida', [
  {
    label: 'o botão não é renderizado',
    ok: v6.hasButton === false,
    actual: v6.hasButton,
    expected: false,
  },
  {
    label: 'a tela continua mostrando a configuração (não é 403 de leitura)',
    ok: v6.heading === `Configuração #${originId}` && v6.error === null,
    actual: { heading: v6.heading, error: v6.error },
    expected: { heading: `Configuração #${originId}`, error: null },
  },
])

// --- V7: nenhuma escrita além da cópia pedida ------------------------------

const ALLOWED_WRITES = ['POST /api/v1/auth/login', `POST /api/v1/commercial/configurations/${originId}/copy`]
const unexpectedWrites = nonSafeRequests.filter((entry) => !ALLOWED_WRITES.includes(entry))

record('R1', 'O roteiro não escreve nada além da cópia solicitada', [
  {
    label: 'as únicas requisições não seguras são o login e as cópias',
    ok: unexpectedWrites.length === 0,
    actual: unexpectedWrites,
    expected: [],
  },
  {
    label: 'duas tentativas de cópia respondidas por injeção (sem tocar no banco)',
    ok: mockedCopyCalls === 2,
    actual: mockedCopyCalls,
    expected: 2,
  },
  {
    label: 'nenhum erro de console do produto',
    ok: consoleErrors.length === 0,
    actual: consoleErrors,
    expected: [],
  },
])

// --- Resumo ----------------------------------------------------------------

const checkEntries = Object.entries(checks)
const passedChecks = checkEntries.filter(([, check]) => check.passed).length
const passedAssertions = checkEntries.reduce(
  (total, [, check]) => total + check.assertions.filter((item) => item.ok).length,
  0,
)
const totalAssertions = checkEntries.reduce((total, [, check]) => total + check.assertions.length, 0)

const summary = {
  spec: 'GRAF-COM-B1-E08',
  scenario: 'Copiar para rascunho',
  baseUrl: BASE_URL,
  generatedAt: new Date().toISOString(),
  login,
  origin: {
    id: originId,
    catalog_item_id: catalogItemId,
    code: originBefore?.code ?? null,
    status: originBefore?.status ?? null,
    choices: (originBefore?.choices ?? []).length,
  },
  copiedConfigurationId: Number.isInteger(copiedId) ? copiedId : null,
  totals: {
    checks: checkEntries.length,
    checksPassed: passedChecks,
    assertions: totalAssertions,
    assertionsPassed: passedAssertions,
  },
  checks,
  copyCalls,
  nonSafeRequests,
  unexpectedWrites,
  apiRequests: apiRequests.length,
  consoleErrors,
  screenshots,
}

writeFileSync(join(OUT_DIR, 'e08-qa.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8')

for (const [key, check] of checkEntries) {
  const mark = check.passed ? 'OK  ' : 'FALHA'
  const counts = check.assertions.filter((item) => item.ok).length
  console.log(`${mark} ${key} — ${check.title} (${counts}/${check.assertions.length})`)

  for (const item of check.assertions.filter((entry) => !entry.ok)) {
    console.log(`      · ${item.label}`)
    console.log(`        obtido:   ${JSON.stringify(item.actual)}`)
    console.log(`        esperado: ${JSON.stringify(item.expected)}`)
  }
}

console.log(
  `\nE08: ${passedChecks}/${checkEntries.length} verificações · ` +
  `${passedAssertions}/${totalAssertions} asserções · rascunho #${summary.copiedConfigurationId} · ` +
  `escritas inesperadas: ${unexpectedWrites.length}`,
)

/**
 * Encerramento explícito: o `WebSocket` do DevTools e o processo do Chrome
 * mantêm o *event loop* vivo, então sem `process.exit` o driver fica pendurado
 * depois do resumo (o código de saída nunca chegaria ao CI).
 */
const exitCode = passedChecks === checkEntries.length ? 0 : 1

socket.close()
chrome.kill('SIGKILL')
process.exit(exitCode)






