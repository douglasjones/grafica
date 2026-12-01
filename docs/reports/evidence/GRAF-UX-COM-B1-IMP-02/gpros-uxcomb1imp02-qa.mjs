/**
 * SPEC GRAF-UX-COM-B1-IMP-02 (W2) — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa a **reorganização do detalhe** `/configuracoes-comerciais/<id>` em um
 * workspace de **duas colunas**: à esquerda o que se edita (identificação +
 * medidas e características), à direita a **leitura de custo** (`CB1-E07`), que
 * acompanha a rolagem (`P-W1-03`) em vez de ficar abaixo da grade.
 *
 * O que é provado, e como a expectativa é obtida:
 *  - **duas colunas** — o `grid` calculado tem dois tracks, o `aside` fica à
 *    direita da coluna de edição e a prévia mora **dentro** dele;
 *  - **identificação derivada** — Empresa/Item/Ficha/Versão conferidos contra o
 *    registro real (`GET /commercial/configurations/{id}`), com as mesmas regras
 *    de rótulo da tela (`configurationSheetIdentityLabel`), inclusive o caso
 *    `code` nulo (`P-W1-01`), em que o nome da ficha assume o lugar do código;
 *  - **estado do preenchimento** — o selo `#configuration-save-state` sai de
 *    `saved` para `dirty` ao digitar e volta a `saved` ao desfazer, **sem**
 *    nenhuma requisição (`§2.3`: digitar não grava nem recalcula);
 *  - **consulta explícita** — abrir a tela e digitar **não** chamam o motor:
 *    `POST .../preview` só sai no clique de **Consultar custo**, uma vez por
 *    clique;
 *  - **resultado anterior** — depois de consultar, mudar um dado marca o
 *    resultado como anterior (`#preview-stale`) e **não** dispara nova consulta;
 *    consultar de novo limpa a marca;
 *  - **atalho de regras** — o link do cabeçalho ancora na seção **existente**
 *    (`#configuration-cost-rules`), que continua abaixo das duas colunas;
 *  - **coluna única** — preenchimento novo (sem registro) não tem o que
 *    consultar: a grade vira coluna única e a prévia não aparece.
 *
 * Uso: node .../gpros-uxcomb1imp02-qa.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9382
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-uxcomb1imp02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Cópias aprovadas — as mesmas constantes de `lib/itemConfiguration*.ts`. */
const SAVE_STATE = {
  saved: 'Dados salvos',
  dirty: 'Alterações não salvas',
  empty: 'Nada preenchido ainda',
}
const SAVE_ONLY_DATA_NOTE =
  'Salvar grava apenas os dados de entrada: o custo não é recalculado por isso — '
  + 'consulte o custo quando quiser o valor atual.'
const PREVIEW_ACTION_LABEL = 'Consultar custo'
const PREVIEW_ACTION_HINT =
  'A consulta é uma ação explícita: a tela não recalcula o custo sozinha quando os dados mudam.'
const PREVIEW_STALE_LABEL = 'Resultado anterior'
const IDENTITY_CARD_TITLE = 'Identificação'
/** Ordem fechada dos campos derivados do registro (`ItemConfigurationWorkspace`). */
const IDENTITY_LABELS = [
  'Empresa',
  'Item do catálogo',
  'Ficha técnica',
  'Versão da ficha técnica',
  'Medidas informadas',
  'Área calculada pelo servidor',
]
const COST_RULES_ANCHOR_LABEL = 'Regras de custo'
/** Rótulo da aba do preenchimento novo (W1, `NEW_CONFIGURATION_TAB_LABEL`). */
const NEW_TAB_LABEL = 'Preencher nova'
/** Rótulo da aba padrão da entrada contextual (`SAVED_CONFIGURATIONS_TAB_LABEL`). */
const SAVED_TAB_LABEL = 'Configurações salvas'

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
const requestIndex = new Map()
let currentStep = null

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const entry = {
      step: currentStep,
      method: String(request.method || 'GET').toUpperCase(),
      url: request.url,
      status: null,
    }
    responses.push(entry)
    requestIndex.set(requestId, entry)
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (entry) entry.status = message.params.response.status
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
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

async function waitUntil(predicateExpression, { timeout = 30000, interval = 150 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

const checks = []
const record = (id, ok, detail) => {
  checks.push({ id, ok: Boolean(ok), detail })
  return Boolean(ok)
}

const screenshots = []
async function capture(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
}

const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  user: email,
  steps: {},
  checks,
  screenshots,
  consoleErrors,
  notes: [],
}

// --- Login real -----------------------------------------------------------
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

const submitLogin = () =>
  evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

let loginFields = null
let loginAttempts = 0

for (let attempt = 1; attempt <= 6; attempt += 1) {
  loginAttempts = attempt
  loginFields = await fillLoginForm()
  if (loginFields.email === email && loginFields.passwordLength === password.length) break
}

result.steps.loginPreenchimento = { ...loginFields, tentativas: loginAttempts }

await submitLogin()

const tokenAfterFirstSubmit = await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })

if (!tokenAfterFirstSubmit) {
  loginFields = await fillLoginForm()
  await submitLogin()
  await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })
}

const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')

// --- Expectativa derivada da API real -------------------------------------
currentStep = 'api-expectativa'

const apiRetries = []

async function api(path, attempt = 1) {
  const response = await evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const response = await fetch(${JSON.stringify(path)}, {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    return { status: response.status, body: await response.json().catch(() => null) };
  })()`)

  if ((response.status === 401 || response.status >= 500) && attempt < 4) {
    apiRetries.push({ path, status: response.status, attempt })
    await sleep(300 * attempt)
    return api(path, attempt + 1)
  }

  return response
}

const permissions = await api('/api/v1/commercial/configurations/permissions')
result.steps.permissions = permissions.body?.data ?? permissions.body ?? {}

record('V0.login-e-permissoes', loggedIn.hasToken && permissions.status === 200, {
  pathnameAposLogin: loggedIn.pathname,
  hasToken: loggedIn.hasToken,
  permissionsStatus: permissions.status,
  camposDoLogin: { emailConfere: loginFields?.email === email, tentativasDePreenchimento: loginAttempts },
})

const optionsResponse = await api('/api/v1/commercial/configurations/options')
const items = optionsResponse.body?.data?.items ?? []
result.steps.options = { status: optionsResponse.status, items: items.length }

/** Varre os itens configuráveis até achar um com rascunho gravado. */
let sample = null
let emptyItem = null
const scan = []

for (const item of items) {
  const listed = await api(
    `/api/v1/commercial/configurations?catalog_item_id=${item.id}&status=draft&per_page=100`,
  )
  const rows = listed.body?.data ?? []

  scan.push({
    itemId: item.id,
    versoesAtivas: item.active_versions_count ?? null,
    status: listed.status,
    drafts: rows.length,
  })

  if (listed.status !== 200) continue

  if (rows.length === 0) {
    if (emptyItem === null) emptyItem = { itemId: item.id, label: `${item.code} · ${item.name}` }
    continue
  }

  if (sample === null) {
    sample = { itemId: item.id, label: `${item.code} · ${item.name}`, configurationId: rows[0].id }
  }
}

const scanErrors = scan.filter((entry) => entry.status !== 200)
result.steps.scan = scan

/*
 * Item apto a **criar**: exatamente uma versão ativa de ficha técnica
 * (`configurationCreationBlockReason`). Nos demais o formulário novo abre em
 * somente leitura, o que não provaria o estado "nada preenchido ainda".
 */
const createCandidate = items.find((entry) => entry.active_versions_count === 1) ?? null
result.steps.apiRetries = apiRetries

record(
  'V1.amostra-pelo-dado-real',
  sample !== null && scanErrors.length === 0,
  sample === null
    ? 'Nenhuma configuração gravada disponível para abrir o detalhe'
    : { itemComRascunho: sample, itensVarridos: scan.length, errosDeVarredura: scanErrors },
)

if (sample === null) {
  result.summary = { checks: checks.length, passed: checks.length - 1, failed: ['V1.amostra-pelo-dado-real'] }
  writeFileSync(join(OUT_DIR, 'w2-qa.json'), JSON.stringify(result, null, 2))
  console.error('Sem configuração gravada para homologar o workspace — abortado sem escrever dado.')
  chrome.kill('SIGTERM')
  process.exit(1)
}

const detailBefore = await api(`/api/v1/commercial/configurations/${sample.configurationId}`)
const configurationBefore = detailBefore.body?.data ?? null
result.steps.registroAntes = {
  status: detailBefore.status,
  id: configurationBefore?.id ?? null,
  statusDoRegistro: configurationBefore?.status ?? null,
  updatedAt: configurationBefore?.updated_at ?? null,
  ficha: configurationBefore?.technical_sheet ?? null,
  item: configurationBefore?.catalog_item ?? null,
}
/**
 * `configurationSheetIdentityLabel` — código, senão nome, senão `Ficha #id`.
 * Reimplementação independente: a expectativa vem do registro da API.
 */
const expectedSheetLabel = (sheet) => {
  if (sheet === null || sheet === undefined) return '—'
  const code = (sheet.code ?? '').trim()
  if (code !== '') return code
  const name = (sheet.name ?? '').trim()
  return name !== '' ? name : `Ficha #${sheet.id}`
}

const expectedItemCell = (configuration) => {
  const item = configuration.catalog_item
  return `${item?.code ?? '—'} · ${item?.unit_label ?? '—'}`
}


// --- Duas colunas ---------------------------------------------------------
currentStep = 'duas-colunas'
await send(
  'Page.navigate',
  { url: `${BASE_URL}/configuracoes-comerciais/${sample.configurationId}` },
  sessionId,
)
await waitUntil('!!document.querySelector("#configuration-identity")', { timeout: 60000 })
await waitUntil('!!document.querySelector("#configuration-save-state")', { timeout: 30000 })
await sleep(700)

/** Layout do workspace + posição relativa das duas colunas. */
const LAYOUT = `(() => {
  const workspace = document.querySelector('.config-workspace');
  const main = document.querySelector('.config-workspace-main');
  const aside = document.querySelector('aside.config-workspace-aside');
  if (!workspace || !main || !aside) {
    return { workspace: !!workspace, main: !!main, aside: !!aside };
  }

  const workspaceStyle = getComputedStyle(workspace);
  const asideStyle = getComputedStyle(aside);
  const mainRect = main.getBoundingClientRect();
  const asideRect = aside.getBoundingClientRect();
  const identityRect = document.querySelector('#configuration-identity').getBoundingClientRect();

  return {
    workspace: true,
    main: true,
    aside: true,
    classes: workspace.className,
    gridTemplateColumns: workspaceStyle.gridTemplateColumns,
    display: workspaceStyle.display,
    tracks: workspaceStyle.gridTemplateColumns.split(' ').filter((token) => token.trim() !== '').length,
    positionDoAside: asideStyle.position,
    topDoAside: asideStyle.top,
    mainRect: { left: Math.round(mainRect.left), right: Math.round(mainRect.right), width: Math.round(mainRect.width) },
    asideRect: { left: Math.round(asideRect.left), right: Math.round(asideRect.right), width: Math.round(asideRect.width) },
    identidadeRect: { left: Math.round(identityRect.left), width: Math.round(identityRect.width) },
    // A prévia mora **dentro** da coluna da direita.
    previaNoAside: !!aside.querySelector('#configuration-cost-preview'),
    previaNoMain: !!main.querySelector('#configuration-cost-preview'),
    // A coluna de edição ocupa a esquerda e é mais larga que a da direita.
    edicaoAEsquerda: mainRect.right <= asideRect.left + 1,
    edicaoMaisLarga: mainRect.width > asideRect.width,
    // O formulário de medidas está na coluna da esquerda (é o que se edita).
    formularioNoMain: !!main.querySelector('#configuration-width'),
    // O atalho de regras fica no cabeçalho da página.
    atalhoNoCabecalho: !!document.querySelector('.page-header #configuration-cost-rules-link'),
  };
})()`

const layout = await evaluate(LAYOUT)
result.steps.layout = layout

record(
  'V2.duas-colunas',
  layout.workspace
    && layout.main
    && layout.aside
    && layout.display === 'grid'
    && layout.tracks === 2
    && layout.positionDoAside === 'sticky'
    && layout.previaNoAside
    && !layout.previaNoMain
    && layout.formularioNoMain
    && layout.edicaoAEsquerda
    && layout.edicaoMaisLarga
    && !String(layout.classes).includes('is-single-column'),
  layout,
)

await capture('01-duas-colunas.png')

// --- Identificação derivada do registro -----------------------------------
currentStep = 'identificacao'

const IDENTITY = `(() => {
  const card = document.querySelector('#configuration-identity');
  if (!card) return null;

  const groups = Array.from(card.querySelectorAll('.form-group')).map((group) => ({
    label: (group.querySelector('.form-label')?.textContent ?? '').trim(),
    value: (group.querySelector('div')?.textContent ?? '').trim(),
    hint: (group.querySelector('.form-hint')?.textContent ?? '').trim() || null,
  }));

  const byLabel = (label) => groups.find((group) => group.label === label) ?? null;

  return {
    titulo: (card.querySelector('h3')?.textContent ?? '').trim(),
    labels: groups.map((group) => group.label),
    empresa: byLabel('Empresa'),
    item: byLabel('Item do catálogo'),
    ficha: byLabel('Ficha técnica'),
    versao: byLabel('Versão da ficha técnica'),
    // A identificação não é digitada: nenhum input neste cartão.
    inputs: card.querySelectorAll('input, select, textarea').length,
  };
})()`

const identity = await evaluate(IDENTITY)
const expectedFicha = expectedSheetLabel(configurationBefore?.technical_sheet ?? null)
result.steps.identidade = {
  obtido: identity,
  esperado: {
    titulo: IDENTITY_CARD_TITLE,
    labels: IDENTITY_LABELS,
    item: expectedItemCell(configurationBefore ?? {}),
    ficha: expectedFicha,
    versao: configurationBefore?.technical_sheet?.version_label ?? '—',
    codigoNulo: (configurationBefore?.technical_sheet?.code ?? '').trim() === '',
  },
}

record(
  'V3.identificacao-derivada',
  identity !== null
    && identity.titulo === IDENTITY_CARD_TITLE
    && identity.inputs === 0
    && JSON.stringify(identity.labels) === JSON.stringify(IDENTITY_LABELS)
    && identity.empresa !== null
    && identity.empresa.value.length > 0
    && !identity.empresa.value.includes('indefinida')
    && identity.item !== null
    && identity.item.value === expectedItemCell(configurationBefore ?? {})
    && identity.ficha !== null
    && identity.ficha.value === expectedFicha
    && identity.versao !== null
    && identity.versao.value === (configurationBefore?.technical_sheet?.version_label ?? '—'),
  {
    titulo: identity?.titulo ?? null,
    semCamposDeEntrada: identity?.inputs ?? null,
    empresa: identity?.empresa ?? null,
    item: identity?.item ?? null,
    ficha: identity?.ficha ?? null,
    versao: identity?.versao ?? null,
    esperado: result.steps.identidade.esperado,
  },
)



// --- Estado do preenchimento (selo + dica) --------------------------------
currentStep = 'estado-do-preenchimento'

/** Requisições de prévia (`POST .../preview`) contadas pela rede do navegador. */
const previewRequests = () => responses.filter(
  (entry) => entry.method === 'POST' && /\/commercial\/configurations\/\d+\/preview$/.test(entry.url),
)

const writeRequests = () => responses.filter(
  (entry) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(entry.method)
    && !/\/api\/v1\/auth\/login$/.test(entry.url)
    && !/\/commercial\/configurations\/\d+\/preview$/.test(entry.url),
)

/** Espera a rede fechar: toda consulta de prévia com status atribuído. */
const waitForSettledPreviews = async (timeout = 10000) => {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (previewRequests().every((entry) => entry.status !== null)) return true
    await sleep(150)
  }
  return false
}

/** Valor pt-BR exibido na tela ("24,1741") como número — só para conferência. */
const parseBrAmount = (text) => {
  if (typeof text !== 'string' || text.trim() === '') return null
  const normalized = text.replace(/R\$|\s/g, '').replace(/\./g, '').replace(',', '.')
  const value = Number(normalized)
  return Number.isFinite(value) ? value : null
}

/** Digita no campo como o usuário digitaria (setter nativo + evento `input`). */
const setFieldValue = (selector, value) => `(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) return 'campo-nao-encontrado';
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return el.value;
})()`

const READ_SAVE_STATE = `(() => {
  const badge = document.querySelector('#configuration-save-state');
  const hint = document.querySelector('#configuration-save-state-hint');
  return {
    key: badge ? badge.getAttribute('data-save-state') : null,
    label: (badge?.textContent ?? '').trim() || null,
    classes: badge ? badge.className : null,
    title: badge ? badge.getAttribute('title') : null,
    ariaLive: badge ? badge.getAttribute('aria-live') : null,
    hint: (hint?.textContent ?? '').trim() || null,
  };
})()`

const initialWidth = await evaluate('document.querySelector("#configuration-width")?.value ?? null')
const stateOnLoad = await evaluate(READ_SAVE_STATE)
const previewsOnLoad = previewRequests().length
const writesOnLoad = writeRequests().length

const dirtyWidth = `${(Number(initialWidth || 0) + 1).toFixed(4)}`
const typedWidth = await evaluate(setFieldValue('#configuration-width', dirtyWidth))
const dirtyConfirmed = await waitUntil('document.querySelector("#configuration-save-state")?.getAttribute("data-save-state") === "dirty"', { timeout: 10000 })
const stateWhenDirty = await evaluate(READ_SAVE_STATE)
const previewsWhenDirty = previewRequests().length
const writesWhenDirty = writeRequests().length

await capture('02-estado-alteracoes-nao-salvas.png')

const revertedWidth = await evaluate(setFieldValue('#configuration-width', initialWidth ?? ''))
const revertedConfirmed = await waitUntil('document.querySelector("#configuration-save-state")?.getAttribute("data-save-state") === "saved"', { timeout: 10000 })
const stateAfterRevert = await evaluate(READ_SAVE_STATE)

result.steps.estadoDoPreenchimento = {
  larguraInicial: initialWidth,
  larguraDigitada: typedWidth,
  larguraRevertida: revertedWidth,
  aoAbrir: stateOnLoad,
  aoDigitar: stateWhenDirty,
  aoDesfazer: stateAfterRevert,
  previasAoAbrir: previewsOnLoad,
  previasAoDigitar: previewsWhenDirty,
  gravacoesAoAbrir: writesOnLoad,
  gravacoesAoDigitar: writesWhenDirty,
  dicaObrigatoria: SAVE_ONLY_DATA_NOTE,
}

record(
  'V4.estado-do-preenchimento',
  stateOnLoad.key === 'saved'
    && stateOnLoad.label === SAVE_STATE.saved
    && String(stateOnLoad.classes).startsWith('badge ')
    && stateOnLoad.ariaLive === 'polite'
    && String(stateOnLoad.hint).includes(SAVE_ONLY_DATA_NOTE)
    && typedWidth === dirtyWidth
    && dirtyConfirmed
    && stateWhenDirty.key === 'dirty'
    && stateWhenDirty.label === SAVE_STATE.dirty
    && revertedWidth === (initialWidth ?? '')
    && revertedConfirmed
    && stateAfterRevert.key === 'saved'
    // Digitar não chama o motor e não grava (§2.3).
    && previewsWhenDirty === previewsOnLoad
    && writesWhenDirty === writesOnLoad,
  {
    aoAbrir: stateOnLoad,
    aoDigitar: stateWhenDirty,
    aoDesfazer: stateAfterRevert,
    confirmacaoDeAlteracao: dirtyConfirmed,
    confirmacaoDeRetorno: revertedConfirmed,
    previasAntes: previewsOnLoad,
    previasDepoisDeDigitar: previewsWhenDirty,
    gravacoes: { antes: writesOnLoad, depois: writesWhenDirty },
  },
)



// --- Consulta explícita: só o clique chama o motor -------------------------
currentStep = 'consulta-explicita'

const previewUiBefore = await evaluate(`(() => {
  const button = document.querySelector('#preview-submit');
  return {
    rotulo: (button?.textContent ?? '').trim() || null,
    dica: (document.querySelector('#preview-action-hint')?.textContent ?? '').trim() || null,
    quantidade: document.querySelector('#preview-quantity')?.value ?? null,
    temResultado: !!document.querySelector('#preview-ready'),
    temBloqueio: !!document.querySelector('#preview-blockers'),
    temErro: !!document.querySelector('#preview-error'),
    temMarcaDeAnterior: !!document.querySelector('#preview-stale'),
    previaNoAside: !!document.querySelector('aside.config-workspace-aside #configuration-cost-preview'),
  };
})()`)

const previewsBeforeClick = previewRequests().length
const submitClick = await evaluate(`(() => {
  const button = document.querySelector('#preview-submit');
  if (!button) return 'acao-nao-encontrada';
  button.click();
  return 'clicado';
})()`)

const previewAnswered = await waitUntil(`(() => {
  if (!document.querySelector('#configuration-cost-preview')) return false;
  if (document.querySelector('#preview-ready') || document.querySelector('#preview-error')) return true;
  return document.querySelector('#preview-blockers') !== null
    && !document.querySelector('#preview-submit')?.disabled;
})()`, { timeout: 45000 })

const previewsAfterClick = previewRequests()
await waitForSettledPreviews()
const previewUiAfter = await evaluate(`(() => {
  const ready = document.querySelector('#preview-ready');
  const error = document.querySelector('#preview-error');
  const blockers = Array.from(document.querySelectorAll('#preview-blockers [id^="preview-blocker-"]'))
    .map((node) => (node.textContent ?? '').trim());

  return {
    temResultado: !!ready,
    temErro: !!error,
    codigoDoErro: (document.querySelector('#preview-error-code')?.textContent ?? '').trim() || null,
    mensagemDeErro: (error?.querySelector('strong')?.textContent ?? '').trim() || null,
    bloqueios: blockers,
    temMarcaDeAnterior: !!document.querySelector('#preview-stale'),
    destaques: Array.from(document.querySelectorAll('#preview-highlights .config-highlight-card')).map((card) => ({
      rotulo: (card.querySelector('.config-highlight-label')?.textContent ?? '').trim(),
      valor: (card.querySelector('.config-highlight-value')?.textContent ?? '').trim(),
    })),
    total: (document.querySelector('#preview-highlight-total')?.textContent ?? '').trim() || null,
    custoUnitario: (document.querySelector('#preview-highlight-unit-cost')?.textContent ?? '').trim() || null,
    fronteiraDePreco: (document.querySelector('#preview-not-sale-price')?.textContent ?? '').trim() || null,
    previaNoAside: !!document.querySelector('aside.config-workspace-aside #configuration-cost-preview'),
    // Depois da resposta o aside continua na coluna da direita.
    asideAindaSticky: getComputedStyle(document.querySelector('aside.config-workspace-aside')).position === 'sticky',
  };
})()`)

/*
 * Conferência independente dos destaques: a soma das parcelas **exibidas** tem
 * de fechar com o total **exibido**. Nada é recalculado a partir do banco —
 * é a coerência do que a resposta trouxe.
 */
const parcelsSum = previewUiAfter.destaques
  .map((entry) => parseBrAmount(entry.valor))
  .filter((value) => value !== null)
  .reduce((sum, value) => sum + value, 0)
const displayedTotal = parseBrAmount(previewUiAfter.total)
const parcelsMatchTotal = previewUiAfter.temResultado
  && previewUiAfter.destaques.length === 4
  && displayedTotal !== null
  && Math.abs(parcelsSum - displayedTotal) < 0.0001

result.steps.consultaExplicita = {
  antesDoClique: previewUiBefore,
  clique: submitClick,
  respostaChegou: previewAnswered,
  requisicoes: previewsAfterClick.map((entry) => ({ step: entry.step, method: entry.method, status: entry.status })),
  depoisDoClique: previewUiAfter,
  somaDasParcelas: Number(parcelsSum.toFixed(4)),
  totalExibido: displayedTotal,
  parcelasFechamComTotal: parcelsMatchTotal,
}

record(
  'V5.consulta-sob-demanda',
  previewUiBefore.rotulo === PREVIEW_ACTION_LABEL
    && previewUiBefore.dica === PREVIEW_ACTION_HINT
    && previewUiBefore.previaNoAside
    // Abrir a tela e digitar não consultam: a contagem chega zerada aqui.
    && previewsBeforeClick === 0
    && !previewUiBefore.temResultado
    && !previewUiBefore.temErro
    && submitClick === 'clicado'
    && previewAnswered
    // Exatamente **uma** consulta por clique.
    && previewsAfterClick.length === 1
    && previewsAfterClick[0].method === 'POST'
    && [200, 409, 422].includes(previewsAfterClick[0].status)
    && (previewUiAfter.temResultado || previewUiAfter.temErro || previewUiAfter.bloqueios.length > 0)
    // Resultado real: os quatro componentes fecham com o total exibido.
    && (previewUiAfter.temResultado
      ? parcelsMatchTotal
      : previewUiAfter.destaques.length === 0)
    // Logo depois da resposta o resultado **não** é anterior.
    && !previewUiAfter.temMarcaDeAnterior
    && previewUiAfter.previaNoAside
    && previewUiAfter.asideAindaSticky,
  {
    rotuloEsperado: PREVIEW_ACTION_LABEL,
    dicaEsperada: PREVIEW_ACTION_HINT,
    requisicoesDePreviaAntesDoClique: previewsBeforeClick,
    ...result.steps.consultaExplicita,
  },
)

await capture('03-consulta-explicita.png')


// --- Resultado anterior: dado mudou depois da consulta --------------------
currentStep = 'resultado-anterior'

const staleWidth = `${(Number(dirtyWidth || 0) + 1).toFixed(4)}`
const staleTyped = await evaluate(setFieldValue('#configuration-width', staleWidth))
const staleAppeared = await waitUntil('!!document.querySelector("#preview-stale")', { timeout: 10000 })
const staleState = await evaluate(`(() => {
  const banner = document.querySelector('#preview-stale');
  return {
    rotulo: (banner?.querySelector('strong')?.textContent ?? '').trim() || null,
    nota: (banner?.querySelector('.form-hint')?.textContent ?? '').trim() || null,
    role: banner ? banner.getAttribute('role') : null,
    classes: banner ? banner.className : null,
    seloDoPreenchimento: document.querySelector('#configuration-save-state')?.getAttribute('data-save-state') ?? null,
    // O resultado consultado continua na tela — só marcado como anterior.
    resultadoContinuaNaTela: !!document.querySelector('#preview-ready') || !!document.querySelector('#preview-error')
      || !!document.querySelector('#preview-blockers'),
  };
})()`)
const previewsWhenStale = previewRequests().length

await capture('04-resultado-anterior.png')

const staleClick = await evaluate(`(() => {
  const button = document.querySelector('#preview-submit');
  if (!button) return 'acao-nao-encontrada';
  button.click();
  return 'clicado';
})()`)
const staleCleared = await waitUntil('!document.querySelector("#preview-stale")', { timeout: 45000 })
await waitForSettledPreviews()
const previewsAfterRefresh = previewRequests()
const previewUiAfterRefresh = await evaluate(`(() => ({
  temMarcaDeAnterior: !!document.querySelector('#preview-stale'),
  seloDoPreenchimento: document.querySelector('#configuration-save-state')?.getAttribute('data-save-state') ?? null,
  temResultado: !!document.querySelector('#preview-ready'),
  temErro: !!document.querySelector('#preview-error'),
  codigoDoErro: (document.querySelector('#preview-error-code')?.textContent ?? '').trim() || null,
  destaques: document.querySelectorAll('#preview-highlights .config-highlight-card').length,
}))()`)

result.steps.resultadoAnterior = {
  larguraQueInvalida: staleTyped,
  marcaApareceu: staleAppeared,
  marca: staleState,
  requisicoesComMarcaNaTela: previewsWhenStale,
  cliqueDeReconsulta: staleClick,
  marcaSaiu: staleCleared,
  requisicoesTotais: previewsAfterRefresh.map((entry) => ({ step: entry.step, method: entry.method, status: entry.status })),
  depoisDaReconsulta: previewUiAfterRefresh,
}

record(
  'V6.resultado-anterior',
  staleTyped === staleWidth
    && staleAppeared
    && staleState.rotulo === PREVIEW_STALE_LABEL
    && staleState.role === 'status'
    && String(staleState.classes).includes('alert-warning')
    && staleState.seloDoPreenchimento === 'dirty'
    && staleState.resultadoContinuaNaTela
    // Mudar o dado **não** dispara consulta: continua uma só.
    && previewsWhenStale === 1
    && staleClick === 'clicado'
    && staleCleared
    && previewsAfterRefresh.length === 2
    && !previewUiAfterRefresh.temMarcaDeAnterior,
  {
    rotuloEsperado: PREVIEW_STALE_LABEL,
    ...result.steps.resultadoAnterior,
  },
)

await capture('05-reconsulta-limpa-a-marca.png')

// --- Atalho de regras: ancora na seção existente --------------------------
currentStep = 'atalho-de-regras'

const rulesLink = await evaluate(`(() => {
  const link = document.querySelector('#configuration-cost-rules-link');
  if (!link) return null;
  const target = document.querySelector('#configuration-cost-rules');
  const linkRect = link.getBoundingClientRect();
  const targetRect = target ? target.getBoundingClientRect() : null;
  const asideRect = document.querySelector('aside.config-workspace-aside')?.getBoundingClientRect() ?? null;

  return {
    rotulo: (link.textContent ?? '').trim(),
    href: link.getAttribute('href'),
    destinoExiste: !!target,
    destinosComEsseId: document.querySelectorAll('#configuration-cost-rules').length,
    // A seção continua **abaixo** das duas colunas, não virou terceira coluna.
    destinoAbaixoDoWorkspace: targetRect !== null && asideRect !== null
      ? targetRect.top >= asideRect.bottom - 1
      : null,
    noCabecalho: !!document.querySelector('.page-header #configuration-cost-rules-link'),
    avisoDuplicadoNaTela: document.querySelectorAll('#new-configuration-notice').length,
    regrasPresentes: !!target?.querySelector('form, .form-card'),
    posicaoDoLink: { left: Math.round(linkRect.left), top: Math.round(linkRect.top) },
  };
})()`)

const anchorClick = await evaluate(`(() => {
  const link = document.querySelector('#configuration-cost-rules-link');
  if (!link) return 'link-nao-encontrado';
  link.click();
  return 'clicado';
})()`)
await sleep(600)
const anchorHash = await evaluate('location.hash')

result.steps.atalhoDeRegras = { ...rulesLink, clique: anchorClick, hash: anchorHash }

record(
  'V7.atalho-de-regras',
  rulesLink !== null
    && rulesLink.rotulo === COST_RULES_ANCHOR_LABEL
    && rulesLink.href === '#configuration-cost-rules'
    && rulesLink.destinoExiste
    && rulesLink.destinosComEsseId === 1
    && rulesLink.destinoAbaixoDoWorkspace === true
    && rulesLink.noCabecalho
    // P-W1-02: em edição não há aviso de "novo preenchimento" repetido.
    && rulesLink.avisoDuplicadoNaTela === 0
    && rulesLink.regrasPresentes
    && anchorClick === 'clicado'
    && anchorHash === '#configuration-cost-rules',
  result.steps.atalhoDeRegras,
)


// --- Preenchimento novo: coluna única, sem prévia -------------------------
currentStep = 'preenchimento-novo'

const newItemId = createCandidate?.id ?? sample.itemId
const creationBlocked = createCandidate === null
await send(
  'Page.navigate',
  { url: `${BASE_URL}/configuracoes-comerciais/nova?item=${newItemId}` },
  sessionId,
)
await waitUntil('!!document.querySelector("#configuration-create-view-panel")', { timeout: 60000 })
await sleep(500)

/*
 * A tela abre na aba **"Configurações salvas"** quando o item tem rascunho
 * (W1). O preenchimento novo é a **outra** aba: é ela que precisa abrir em
 * coluna única, sem prévia.
 */
const defaultTab = await evaluate(`(() => {
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  const active = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
  return { rotulos: tabs.map((tab) => (tab.textContent ?? '').trim()), ativa: (active?.textContent ?? '').trim() || null };
})()`)

const newTabClick = await evaluate(`(() => {
  const tab = Array.from(document.querySelectorAll('[role="tab"]'))
    .find((node) => (node.textContent ?? '').trim() === ${JSON.stringify(NEW_TAB_LABEL)});
  if (!tab) return 'aba-nao-encontrada';
  tab.click();
  return 'clicado';
})()`)

await waitUntil('!!document.querySelector("#configuration-width")', { timeout: 30000 })
await sleep(700)

const singleColumn = await evaluate(`(() => {
  const workspace = document.querySelector('.config-workspace');
  if (!workspace) return { workspace: false };
  const style = getComputedStyle(workspace);

  return {
    workspace: true,
    classes: workspace.className,
    display: style.display,
    gridTemplateColumns: style.gridTemplateColumns,
    tracks: style.gridTemplateColumns.split(' ').filter((token) => token.trim() !== '').length,
    aside: !!document.querySelector('aside.config-workspace-aside'),
    previa: !!document.querySelector('#configuration-cost-preview'),
    formulario: !!document.querySelector('#configuration-width'),
    selo: document.querySelector('#configuration-save-state')?.getAttribute('data-save-state') ?? null,
    seloLabel: (document.querySelector('#configuration-save-state')?.textContent ?? '').trim() || null,
    atalhoDeRegras: !!document.querySelector('#configuration-cost-rules-link'),
    secaoDeRegras: !!document.querySelector('#configuration-cost-rules'),
    // P-W1-02: o aviso de "novo preenchimento" aparece **uma** vez, e só aqui.
    avisosDeNovo: document.querySelectorAll('#new-configuration-notice').length,
  };
})()`)

result.steps.preenchimentoNovo = {
  itemId: newItemId,
  itemAptoACriar: !creationBlocked,
  abaPadrao: defaultTab,
  cliqueNaAba: newTabClick,
  ...singleColumn,
}

record(
  'V8.coluna-unica-sem-previa',
  creationBlocked === false
    && JSON.stringify(defaultTab.rotulos) === JSON.stringify([SAVED_TAB_LABEL, NEW_TAB_LABEL])
    && defaultTab.ativa === SAVED_TAB_LABEL
    && newTabClick === 'clicado'
    && singleColumn.workspace === true
    && String(singleColumn.classes).includes('is-single-column')
    && singleColumn.display === 'grid'
    && singleColumn.tracks === 1
    && singleColumn.aside === false
    && singleColumn.previa === false
    && singleColumn.formulario === true
    // Nada preenchido: o selo não pode prometer dado salvo nem prévia.
    && singleColumn.selo === 'empty'
    && singleColumn.seloLabel === SAVE_STATE.empty
    && singleColumn.atalhoDeRegras === false
    && singleColumn.secaoDeRegras === false
    // P-W1-02: o aviso de "novo preenchimento" existe uma vez só.
    && singleColumn.avisosDeNovo === 1,
  singleColumn,
)

await capture('06-coluna-unica-preenchimento-novo.png')

// --- Não escreveu nada e o registro continua o mesmo ----------------------
currentStep = 'nao-escreve'

const unsafeRequests = responses.filter(
  (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method),
)
const previewsTotal = previewRequests().length
const writesTotal = writeRequests()

const detailAfter = await api(`/api/v1/commercial/configurations/${sample.configurationId}`)
const configurationAfter = detailAfter.body?.data ?? null
const listAfter = await api(
  `/api/v1/commercial/configurations?catalog_item_id=${sample.itemId}&status=draft&per_page=100`,
)
const idsAfter = (listAfter.body?.data ?? []).map((row) => row.id)

result.steps.depois = {
  registro: {
    status: detailAfter.status,
    updatedAt: configurationAfter?.updated_at ?? null,
    statusDoRegistro: configurationAfter?.status ?? null,
  },
  lista: { status: listAfter.status, ids: idsAfter },
  consultasDePrevia: previewsTotal,
  gravacoesForaDoLoginEPrevia: writesTotal.map((entry) => ({
    step: entry.step, method: entry.method, status: entry.status, url: entry.url.replace(BASE_URL, ''),
  })),
}

/*
 * O que se espera na rede: `POST /auth/login` (1) + as duas consultas
 * explícitas de prévia (`V5`/`V6`). Nenhum `PUT`/`POST`/`DELETE` de negócio.
 */
record(
  'R1.nao-escreve-e-registro-preservado',
  writesTotal.length === 0
    && previewsTotal === 2
    && detailAfter.status === 200
    && configurationAfter?.updated_at === configurationBefore?.updated_at
    && configurationAfter?.status === configurationBefore?.status
    && listAfter.status === 200
    && idsAfter.includes(sample.configurationId),
  result.steps.depois,
)

const relevantConsoleErrors = consoleErrors.filter((entry) => !/favicon|Autofill/i.test(entry.text ?? ''))
result.steps.consoleErrors = relevantConsoleErrors

record('R2.console-limpo', relevantConsoleErrors.length === 0, {
  erros: relevantConsoleErrors.length,
  amostra: relevantConsoleErrors.slice(0, 5),
})

// --- Fechamento -----------------------------------------------------------
const failed = checks.filter((check) => check.ok === false)

result.summary = {
  checks: checks.length,
  passed: checks.length - failed.length,
  failed: failed.map((check) => check.id),
  veredito: failed.length === 0 ? 'APROVADO' : 'REPROVADO',
}

result.network = {
  total: responses.length,
  unsafe: unsafeRequests.length,
  sample: responses
    .filter((entry) => /\/api\/v1\/commercial\//.test(entry.url))
    .map((entry) => ({
      step: entry.step,
      method: entry.method,
      status: entry.status,
      url: entry.url.replace(BASE_URL, ''),
    })),
}

writeFileSync(join(OUT_DIR, 'w2-qa.json'), JSON.stringify(result, null, 2))

console.log('W2 (GRAF-UX-COM-B1-IMP-02) — homologação do workspace de configuração')
checks.forEach((check) => {
  console.log(`${check.ok ? 'OK  ' : 'FALHA'} ${check.id}`)
})
console.log(`\n${result.summary.passed}/${result.summary.checks} verificações · veredito ${result.summary.veredito}`)
console.log(`capturas: ${screenshots.join(', ')}`)
if (failed.length > 0) {
  console.log('\nfalhas:', failed.map((check) => check.id).join(', '))
}

chrome.kill('SIGTERM')
process.exit(failed.length === 0 ? 0 : 1)
