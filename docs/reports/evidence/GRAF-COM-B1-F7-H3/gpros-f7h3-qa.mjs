/**
 * SPEC GRAF-COM-B1-F7-H3 — homologação em navegador real do **CB1-E07**
 * (prévia de custo do item comercial).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependência do projeto.
 * Regras do roteiro:
 *  - login real pela tela, com as credenciais do provisionamento de DEV;
 *  - **V2 é HTTP real**: o clique em “Calcular prévia” fala com o backend e o
 *    painel é lido do DOM, sem interceptação;
 *  - V4/V5/V6 usam `Fetch.fulfillRequest` **só para exibir contratos que o DEV
 *    não tem como produzir sem escrever dado** (`422 cost.blocked`,
 *    `409 version.not_active`, `403`): o objetivo é provar a interpretação da
 *    tela, não o motor;
 *  - nada é escrito: toda requisição não segura é contabilizada e comparada com
 *    a lista permitida (`POST /auth/login` e `POST .../preview`).
 */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CONFIG_PATH = '/configuracoes-comerciais/1'
const PORT = 9351
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-f7h3-'))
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
const apiRequests = []
const nonSafeRequests = []
const previewCalls = []

/** `off` = tráfego real; os demais modos respondem a prévia sem tocar no backend. */
let previewMock = 'off'

const MOCKS = {
  blocked: {
    status: 422,
    body: {
      message: 'O custo do item não pode ser calculado: há pendências na ficha técnica.',
      code: 'cost.blocked',
      errors: {
        calculation_blockers: [
          {
            code: 'material.zero_cost',
            message: 'Etapa 1: o material "Papel couche 300g" está com custo unitário zero. Atualize o custo do material para calcular.',
            path: 'stages.0.materials.0.material_id',
          },
        ],
      },
    },
  },
  notActive: {
    status: 409,
    body: {
      message: 'A versão pinada da configuração não está ativa.',
      code: 'version.not_active',
      errors: { status: ['A versão pinada da configuração não está ativa.'] },
    },
  },
  forbidden: {
    status: 403,
    body: {
      message: 'Você não tem permissão para executar esta ação.',
      code: 'authorization.forbidden',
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
      if (url.pathname.endsWith('/preview')) {
        previewCalls.push({ method: request.method, path: url.pathname, search: url.search })
      }
    }
  }

  if (message.method === 'Fetch.requestPaused') {
    const { requestId } = message.params

    if (previewMock === 'off') {
      await send('Fetch.continueRequest', { requestId }, sessionId)
      return
    }

    const mock = MOCKS[previewMock]
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: mock.status,
      responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
      body: Buffer.from(JSON.stringify(mock.body), 'utf8').toString('base64'),
    }, sessionId)
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*/commercial/configurations/*/preview', requestStage: 'Request' }],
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
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 30000 }) : true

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

/** Escreve no input pelo setter nativo, para o React ver o evento `input`. */
async function fillQuantity(value) {
  const written = await evaluate(`(() => {
    const el = document.querySelector('#preview-quantity');
    if (!el) throw new Error('campo de quantidade ausente');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
  await sleep(150)
  return written
}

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

/** Estado do painel em um único round-trip (barras invertidas duplicadas de propósito). */
const PANEL_STATE = `(() => {
  const text = (selector) => ((document.querySelector(selector)?.textContent) || '').replace(/\\s+/g, ' ').trim() || null;
  const rows = document.querySelectorAll('#preview-stages tbody tr').length;

  return {
    hasPanel: !!document.querySelector('#configuration-cost-preview'),
    title: text('#configuration-cost-preview h3'),
    badge: text('#configuration-cost-preview .badge'),
    readOnlyNote: text('#configuration-cost-preview .form-card-header p'),
    quantityLabel: text('#configuration-cost-preview label[for="preview-quantity"]'),
    quantityValue: document.querySelector('#preview-quantity')?.value ?? null,
    submitLabel: text('#preview-submit'),
    hasClear: !!document.querySelector('#preview-clear'),
    validation: text('#preview-quantity-error'),
    hasError: !!document.querySelector('#preview-error'),
    errorCode: text('#preview-error-code'),
    errorText: text('#preview-error'),
    blockerCount: document.querySelectorAll('#preview-blockers li').length,
    blockerCodes: Array.from(document.querySelectorAll('#preview-blockers li code')).map((el) => el.textContent.trim()),
    blockersText: text('#preview-blockers'),
    hasReady: !!document.querySelector('#preview-ready'),
    version: text('#preview-ready .form-group:nth-of-type(1) > div'),
    versionIds: text('#preview-version-ids'),
    resultQuantity: text('#preview-result-quantity'),
    totals: {
      materials: text('#preview-total-materials'),
      time: text('#preview-total-time'),
      setup: text('#preview-total-setup'),
      outsourced: text('#preview-total-outsourced'),
      total: text('#preview-total-total'),
      unitCost: text('#preview-total-unit_cost'),
    },
    measures: text('#preview-measures'),
    stageRows: rows,
    appliedRules: document.querySelectorAll('#preview-applied-rules li').length,
    substitutions: document.querySelectorAll('#preview-substitutions li').length,
    calculatedAt: text('#preview-calculated-at'),
    noPriceNote: text('#preview-no-price-note'),
    hasForbidden: !!document.querySelector('#preview-forbidden'),
  };
})()`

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

// --- V1: painel na configuração real, antes de calcular --------------------

await navigate(CONFIG_PATH, '!!document.querySelector("#configuration-cost-preview")')
await waitHydrated('#preview-submit')
const idle = await evaluate(PANEL_STATE)
await shot('01-f7h3-idle.png')

record('V1', 'painel da prévia montado na configuração, sem chamar o motor', [
  { label: 'painel presente', ok: idle.hasPanel, actual: idle.hasPanel, expected: true },
  { label: 'título', ok: idle.title === 'Prévia de custo', actual: idle.title, expected: 'Prévia de custo' },
  { label: 'nota de somente leitura', ok: /Somente leitura/.test(idle.readOnlyNote ?? ''), actual: idle.readOnlyNote },
  { label: 'selo da versão pinada', ok: (idle.badge ?? '').startsWith('v'), actual: idle.badge },
  {
    label: 'rótulo do campo não vaza código de unidade',
    ok: !/\(thousand\)/.test(idle.quantityLabel ?? ''),
    actual: idle.quantityLabel,
    expected: 'sem código cru de unidade',
  },
  { label: 'quantidade inicial = lote base', ok: idle.quantityValue === '1', actual: idle.quantityValue, expected: '1' },
  { label: 'rótulo usa unidade base antes do motor responder', ok: idle.quantityLabel === 'Quantidade a produzir (unidade base)', actual: idle.quantityLabel, expected: 'Quantidade a produzir (unidade base)' },
  { label: 'botão de cálculo', ok: idle.submitLabel === 'Calcular prévia', actual: idle.submitLabel },
  { label: 'sem resultado antes do clique', ok: idle.hasReady === false, actual: idle.hasReady, expected: false },
  { label: 'sem erro antes do clique', ok: idle.hasError === false, actual: idle.hasError, expected: false },
  { label: 'sem botão Limpar ocioso', ok: idle.hasClear === false, actual: idle.hasClear, expected: false },
  { label: 'nota de ausência de preço', ok: /não há preço, margem ou desconto/.test(idle.noPriceNote ?? ''), actual: idle.noPriceNote },
])


// --- Expectativa externa: o mesmo envelope, lido da API real --------------

const token = await evaluate('localStorage.getItem("gpros_token")')
const apiResponse = await fetch(`${BASE_URL}/api/v1/commercial/configurations/1/preview`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({ quantity: idle.quantityValue }),
})
const apiEnvelope = (await apiResponse.json()).data
const apiTotals = apiEnvelope.result.totals
const apiStageCount = Array.isArray(apiEnvelope.result.stages) ? apiEnvelope.result.stages.length : 0

// --- V2: clique real, HTTP real, painel lido do DOM ----------------------

const callsBefore = previewCalls.length
await click('#preview-submit')
const answered = await waitUntil(
  '!!document.querySelector("#preview-ready") || !!document.querySelector("#preview-error")',
  { timeout: 30000 },
)
await sleep(600)

const calculated = await evaluate(PANEL_STATE)
await shot('02-f7h3-ready.png')

record('V2', 'clique em Calcular prévia executa o motor real e exibe o envelope', [
  { label: 'resposta chegou', ok: answered, actual: answered, expected: true },
  { label: 'uma única chamada à prévia', ok: previewCalls.length - callsBefore === 1, actual: previewCalls.length - callsBefore, expected: 1 },
  { label: 'seção pronta visível', ok: calculated.hasReady, actual: calculated.hasReady, expected: true },
  { label: 'sem alerta de erro', ok: calculated.hasError === false, actual: calculated.hasError, expected: false },
  {
    label: 'versão calculada = servidor',
    ok: calculated.version === `v${apiEnvelope.result.version} · ${apiEnvelope.result.status_label}`,
    actual: calculated.version,
    expected: `v${apiEnvelope.result.version} · ${apiEnvelope.result.status_label}`,
  },
  {
    label: 'ficha e versão do servidor',
    ok: (calculated.versionIds ?? '').includes(`Ficha ${apiEnvelope.result.technical_sheet_id}`)
      && (calculated.versionIds ?? '').includes(`versão ${apiEnvelope.result.technical_sheet_version_id}`),
    actual: calculated.versionIds,
  },
  {
    label: 'quantidade devolvida com unidade base',
    ok: calculated.resultQuantity === `${quantity(apiEnvelope.result.quantity)} ${apiEnvelope.result.base_unit_label}`,
    actual: calculated.resultQuantity,
    expected: `${quantity(apiEnvelope.result.quantity)} ${apiEnvelope.result.base_unit_label}`,
  },
  {
    label: 'total igual ao do servidor',
    ok: (calculated.totals.total ?? '').endsWith(money(apiTotals.total)),
    actual: calculated.totals.total,
    expected: money(apiTotals.total),
  },
  {
    label: 'custo unitário igual ao do servidor',
    ok: (calculated.totals.unitCost ?? '').endsWith(money(apiTotals.unit_cost)),
    actual: calculated.totals.unitCost,
    expected: money(apiTotals.unit_cost),
  },
  {
    label: 'materiais iguais ao do servidor',
    ok: (calculated.totals.materials ?? '').endsWith(money(apiTotals.materials)),
    actual: calculated.totals.materials,
    expected: money(apiTotals.materials),
  },
  {
    label: 'preparação igual à do servidor',
    ok: (calculated.totals.setup ?? '').endsWith(money(apiTotals.setup)),
    actual: calculated.totals.setup,
    expected: money(apiTotals.setup),
  },
  {
    label: 'uma linha por etapa do servidor',
    ok: calculated.stageRows === apiStageCount,
    actual: calculated.stageRows,
    expected: apiStageCount,
  },
  {
    label: 'medidas do motor no formato da tela',
    ok: /× .* m · área .* m²/.test(calculated.measures ?? ''),
    actual: calculated.measures,
  },
  {
    label: 'nota de cálculo no servidor',
    ok: /Calculado pelo servidor em .* Nenhum valor desta prévia foi gravado na configuração\./.test(calculated.calculatedAt ?? ''),
    actual: calculated.calculatedAt,
  },
  { label: 'botão Limpar disponível', ok: calculated.hasClear, actual: calculated.hasClear, expected: true },
  {
    label: 'rótulo do campo passa a usar a unidade do motor',
    ok: calculated.quantityLabel === `Quantidade a produzir (${apiEnvelope.result.base_unit_label})`,
    actual: calculated.quantityLabel,
    expected: `Quantidade a produzir (${apiEnvelope.result.base_unit_label})`,
  },
  {
    label: 'nota de ausência de preço mantida',
    ok: /não há preço, margem ou desconto/.test(calculated.noPriceNote ?? ''),
    actual: calculated.noPriceNote,
  },
])


// --- V3: validação local, sem requisição --------------------------------

await fillQuantity('')
const callsBeforeInvalid = previewCalls.length
await click('#preview-submit')
await sleep(400)
const invalid = await evaluate(PANEL_STATE)
await shot('03-f7h3-validacao.png')

record('V3', 'quantidade inválida é recusada na tela, sem chamar o servidor', [
  { label: 'mensagem de campo', ok: invalid.validation === 'Informe a quantidade a produzir.', actual: invalid.validation },
  { label: 'nenhuma requisição', ok: previewCalls.length === callsBeforeInvalid, actual: previewCalls.length - callsBeforeInvalid, expected: 0 },
  { label: 'resultado anterior descartado', ok: invalid.hasReady === false, actual: invalid.hasReady, expected: false },
])

// --- V4: 422 `cost.blocked` com as pendências do motor -------------------

previewMock = 'blocked'
await fillQuantity('500')
await click('#preview-submit')
await waitUntil('!!document.querySelector("#preview-blockers")', { timeout: 20000 })
const blocked = await evaluate(PANEL_STATE)
await shot('04-f7h3-bloqueado.png')
previewMock = 'off'

record('V4', '422 cost.blocked lista as pendências do motor com código e caminho', [
  { label: 'alerta de erro', ok: blocked.hasError, actual: blocked.hasError, expected: true },
  { label: 'código do servidor exibido', ok: blocked.errorCode === 'cost.blocked', actual: blocked.errorCode, expected: 'cost.blocked' },
  { label: 'HTTP 422 no alerta', ok: /HTTP 422/.test(blocked.errorText ?? ''), actual: blocked.errorText },
  { label: 'uma pendência', ok: blocked.blockerCount === 1, actual: blocked.blockerCount, expected: 1 },
  { label: 'código da pendência', ok: blocked.blockerCodes.includes('material.zero_cost'), actual: blocked.blockerCodes },
  { label: 'mensagem do motor preservada', ok: /custo unitário zero/.test(blocked.blockersText ?? ''), actual: blocked.blockersText },
  { label: 'caminho do campo exibido', ok: /stages\.0\.materials\.0\.material_id/.test(blocked.blockersText ?? ''), actual: blocked.blockersText },
  { label: 'sem seção de totais', ok: blocked.hasReady === false, actual: blocked.hasReady, expected: false },
])

// --- V5: 409 `version.not_active` ---------------------------------------

previewMock = 'notActive'
await click('#preview-submit')
await waitUntil('document.querySelector("#preview-error-code")?.textContent === "version.not_active"', { timeout: 20000 })
await sleep(300)
const notActive = await evaluate(PANEL_STATE)
await shot('05-f7h3-versao-inativa.png')
previewMock = 'off'

record('V5', '409 version.not_active explica a versão pinada sem prometer correção', [
  { label: 'código do servidor', ok: notActive.errorCode === 'version.not_active', actual: notActive.errorCode, expected: 'version.not_active' },
  { label: 'HTTP 409 no alerta', ok: /HTTP 409/.test(notActive.errorText ?? ''), actual: notActive.errorText },
  { label: 'orientação ao usuário', ok: /não está mais ativa/.test(notActive.errorText ?? ''), actual: notActive.errorText },
  { label: 'sem pendências do motor', ok: notActive.blockerCount === 0, actual: notActive.blockerCount, expected: 0 },
  { label: 'sem totais', ok: notActive.hasReady === false, actual: notActive.hasReady, expected: false },
])

// --- V6: 403 sem a habilidade de alteração ------------------------------

previewMock = 'forbidden'
await click('#preview-submit')
await waitUntil('document.querySelector("#preview-error-code")?.textContent === "authorization.forbidden"', { timeout: 20000 })
await sleep(300)
const forbidden = await evaluate(PANEL_STATE)
await shot('06-f7h3-sem-permissao.png')
previewMock = 'off'

record('V6', '403 explicita a habilidade exigida, sem esconder o código do servidor', [
  { label: 'código do servidor', ok: forbidden.errorCode === 'authorization.forbidden', actual: forbidden.errorCode },
  { label: 'HTTP 403 no alerta', ok: /HTTP 403/.test(forbidden.errorText ?? ''), actual: forbidden.errorText },
  { label: 'habilidade citada', ok: /commercial\.configurations/.test(forbidden.errorText ?? ''), actual: forbidden.errorText },
  { label: 'sem totais', ok: forbidden.hasReady === false, actual: forbidden.hasReady, expected: false },
])

// --- Higiene: nada escrito, nada inesperado -----------------------------

const allowed = new Set(['POST /api/v1/auth/login', 'POST /api/v1/commercial/configurations/1/preview'])
const unexpectedWrites = nonSafeRequests.filter((entry) => !allowed.has(entry))
const unexpectedApiErrors = apiRequests.filter((entry) => entry.search.includes('erro'))

record('V7', 'nenhuma escrita e nenhuma chamada inesperada durante o roteiro', [
  {
    label: 'requisições não seguras apenas login + prévia',
    ok: unexpectedWrites.length === 0,
    actual: nonSafeRequests,
    expected: [...allowed],
  },
  {
    label: 'todas as chamadas de prévia são POST no endpoint do contrato',
    ok: previewCalls.every((call) => call.method === 'POST' && call.path === '/api/v1/commercial/configurations/1/preview'),
    actual: previewCalls,
  },
  {
    label: 'sem erro de console não relacionado a 4xx',
    ok: consoleErrors.filter((entry) => !/Failed to load resource/.test(entry)).length === 0,
    actual: consoleErrors,
  },
  { label: 'sem API 4xx inesperada', ok: unexpectedApiErrors.length === 0, actual: unexpectedApiErrors },
])

// --- Resumo -------------------------------------------------------------

const summary = {
  spec: 'GRAF-COM-B1-F7-H3',
  criterion: 'CB1-E07 — prévia de custo do item comercial',
  baseUrl: BASE_URL,
  configPath: CONFIG_PATH,
  login,
  envelopeFromApi: {
    technical_sheet_id: apiEnvelope.result.technical_sheet_id,
    technical_sheet_version_id: apiEnvelope.result.technical_sheet_version_id,
    version: apiEnvelope.result.version,
    status: apiEnvelope.result.status,
    quantity: apiEnvelope.result.quantity,
    totals: apiTotals,
    stages: apiStageCount,
  },
  checks,
  totals: {
    checks: Object.keys(checks).length,
    passedChecks: Object.values(checks).filter((item) => item.passed).length,
    assertions: assertionCount,
  },
  previewCalls: previewCalls.length,
  nonSafeRequests,
  unexpectedWrites,
  consoleErrors,
  screenshots,
  finishedAt: new Date().toISOString(),
}

writeFileSync(join(OUT_DIR, 'f7h3-qa.json'), `${JSON.stringify(summary, null, 2)}\n`)

await send('Browser.close', {}).catch(() => {})

const failed = Object.entries(checks).filter(([, item]) => !item.passed)
console.log(`verificações: ${summary.totals.passedChecks}/${summary.totals.checks} · asserções: ${assertionCount}`)

if (failed.length > 0) {
  console.log(JSON.stringify(failed, null, 2))
  process.exitCode = 1
}

chrome.kill()
