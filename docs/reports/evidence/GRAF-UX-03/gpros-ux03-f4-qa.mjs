/**
 * GRAF-UX-03 F4 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa no navegador real o cadastro contextual dentro da ficha técnica
 * (P-4 / CA-UX-16 / CA-UX-17) e o rótulo do DP-08:
 *  - gatilho de criação no ponto de uso (operação, recurso, material) sem sair
 *    da ficha;
 *  - o modal abre **sobre** o rascunho: rótulo digitado, ordem das etapas e
 *    estado "alterações não salvas" continuam intactos;
 *  - pilha de dois níveis (operação → processo; material → categoria) com `Esc`
 *    fechando apenas o topo e devolvendo o foco ao gatilho;
 *  - F4.R1/F4.R2: sair com dados digitados pede confirmação ("Continuar
 *    editando" / "Descartar alterações"); fechar sem digitar nada continua
 *    imediato; o foco volta ao gatilho certo de operação, recurso e material;
 *    a pilha operação → processo sobrevive ao aviso;
 *  - o item criado volta já vinculado à etapa que pediu a criação;
 *  - permissão negada vira orientação no lugar do botão (nunca 403);
 *  - versão ativa em leitura não desenha gatilho de criação;
 *  - DP-08: menu, `h1` e breadcrumb dizem "Operações e acabamentos";
 *  - F4.R3: depois de criar operação, recurso e material pelo modal contextual,
 *    `document.activeElement.id` é o campo da etapa que recebeu o item
 *    (`focusOnCreatedField`, acrescentado às verificações 4, 5 e 7).
 *
 * Uso: node .../gpros-ux03-f4-qa.mjs
 *
 * Nada aqui grava no produto:
 *  - o POST de operação é **interceptado no pedido** e respondido no navegador
 *    (`Fetch` do CDP), então nenhum registro nasce na base;
 *  - a negação de permissão é **injetada na resposta** de `/permissions`;
 *  - as digitações na ficha (rótulo da etapa, nome do material) nunca são
 *    salvas — `Salvar rascunho` não é clicado em nenhum momento;
 *  - o material usado no teste do terceiro nível é descartado com `Esc`.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9339
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-ux03-f4-'))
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
    if (message.error) entry.reject(new Error(`${message.error.message} (${JSON.stringify(message.error.data ?? {})})`))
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
const apiErrors = []
const writes = []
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

  if (message.method === 'Network.responseReceived') {
    const { response, type } = message.params
    if (response.status >= 400) {
      apiErrors.push({ step: currentStep, status: response.status, url: response.url, type })
    }
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request } = message.params
    const method = String(request.method || 'GET').toUpperCase()

    if (method !== 'GET' && method !== 'OPTIONS' && !/\/auth\/(login|logout)/.test(request.url)) {
      writes.push({ step: currentStep, method, url: request.url })
    }
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
/** Sem cache: a resposta de `/permissions` precisa passar pela interceptação. */
await send('Network.setCacheDisabled', { cacheDisabled: true }, sessionId)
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
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text} :: ${expression.slice(0, 120)}`)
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

async function navigate(path, readyExpression, { settle = 1800, attempts = 2 } = {}) {
  let ready = true

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
    ready = readyExpression ? await waitUntil(readyExpression, { timeout: 30000 }) : true

    if (ready) break

    // Recompilação sob demanda do `next dev` pode estourar a primeira janela:
    // recarrega uma vez antes de falhar. Nada é escrito no servidor.
    if (attempt < attempts) await sleep(1500)
  }

  if (!ready) {
    const diagnostics = await evaluate(
      "(() => ({ href: location.href, title: document.title, bodyLength: (document.body.innerText || '').length }))()",
    ).catch(() => null)

    throw new Error(
      `Tela não ficou pronta em ${path} (aguardando ${readyExpression}) [passo: ${currentStep}] `
      + JSON.stringify(diagnostics),
    )
  }

  await sleep(settle)
  return ready
}

/**
 * F4.R2 — capturas desligadas por padrão (a evidência visual da F4 já está
 * registrada em `32-…` a `39-…`). `QA_CAPTURE=1` refaz o conjunto completo
 * quando for necessário reemitir imagem.
 */
const CAPTURE = process.env.QA_CAPTURE === '1'
const captures = []

async function capture(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  captures.push(name)
  return name
}

async function screenshot(name) {
  return CAPTURE ? capture(name) : name
}

/**
 * Tecla real pelo CDP: `Tab` só move o foco quando vem do navegador e
 * `Enter`/`Space` só disparam a ação padrão do botão com `text` no evento.
 */
async function pressKey(key, code, virtualKeyCode, modifiers = 0, text = undefined) {
  const payload = {
    key,
    code,
    modifiers,
    windowsVirtualKeyCode: virtualKeyCode,
    nativeVirtualKeyCode: virtualKeyCode,
    ...(text === undefined ? {} : { text, unmodifiedText: text }),
  }

  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...payload }, sessionId)
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...payload, text: undefined, unmodifiedText: undefined }, sessionId)
  await sleep(180)
}

const pressTab = () => pressKey('Tab', 'Tab', 9)
const pressEnter = () => pressKey('Enter', 'Enter', 13, 0, '\r')
const pressSpace = () => pressKey(' ', 'Space', 32, 0, ' ')
const pressArrowDown = () => pressKey('ArrowDown', 'ArrowDown', 40)
const pressEscape = () => pressKey('Escape', 'Escape', 27)

/** Chamada autenticada dentro do navegador (usa o token do próprio login da tela). */
async function apiCall(path, { method = 'GET', body = null } = {}) {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const response = await fetch(${JSON.stringify(path)}, {
      method: ${JSON.stringify(method)},
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + token,
      },
      ${body === null ? '' : `body: JSON.stringify(${JSON.stringify(body)}),`}
    });
    const json = await response.json().catch(() => null);
    return { status: response.status, json };
  })()`)
}

const screenshots = []
const result = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  login: null,
  discovery: null,
  checks: {},
  screenshots,
  consoleErrors,
  apiErrors,
  /**
   * Escritas que **chegaram ao servidor**. Preenchido no fim do roteiro por
   * `serverWrites()`, que descarta as rotas de criação respondidas no
   * navegador (`Fetch.fulfillRequest`).
   */
  unexpectedWrites: [],
  /** POSTs respondidos no navegador (não chegam ao servidor). */
  injectedRequests: [],
  /** Negação de permissão injetada na resposta de `/permissions`. */
  injectedPermissionDenial: null,
  notes: [],
}


/**
 * Estado do cartão da etapa. `stage-complements-<key>` é o container e
 * `stage-complements-toggle-<key>` é o botão — por isso os seletores não usam
 * apenas o prefixo comum.
 */
const STAGE_STATE = `(() => {
  const cards = [...document.querySelectorAll('[id^="stage-card-"]')];
  const toggles = [...document.querySelectorAll('[id^="stage-complements-toggle-"]')];
  const byIds = (prefix) => [...document.querySelectorAll('[id^="' + prefix + '"]')];

  return {
    cards: cards.map((card) => ({
      id: card.id,
      title: ((card.querySelector('.stage-card-title') || {}).innerText || '').replace(/\\s+/g, ' ').trim(),
      summary: ((card.querySelector('.stage-card-summary') || {}).innerText || '').replace(/\\s+/g, ' ').trim(),
    })),
    /** Texto do gatilho da operação: nome + código da opção escolhida. */
    operationTriggerText: (() => {
      const trigger = document.querySelector('[id^="stage-operation-"]');
      return trigger ? trigger.innerText.replace(/\\s+/g, ' ').trim() : null;
    })(),
    toggles: toggles.map((toggle) => ({
      id: toggle.id,
      tag: toggle.tagName,
      expanded: toggle.getAttribute('aria-expanded'),
      controls: toggle.getAttribute('aria-controls') || null,
      controlsExists: !!document.getElementById(toggle.getAttribute('aria-controls') || ''),
      text: (toggle.innerText || '').replace(/\\s+/g, ' ').trim(),
      active: document.activeElement === toggle,
    })),
    readonlyHeading: ((document.querySelector('.stage-complements-static') || {}).innerText || '').trim() || null,
    layer1: {
      operation: byIds('stage-operation-').filter((el) => el.tagName === 'BUTTON').length,
      label: byIds('stage-label-').length,
      setupTime: byIds('stage-setup-time-').length,
      setupCost: byIds('stage-setup-cost-').length,
      runTime: byIds('stage-run-time-').length,
      primaryResource: byIds('stage-resource-resource-').length,
      primaryQuantity: byIds('stage-resource-qty-').length,
      primaryResourceDisabled: (byIds('stage-resource-resource-')[0] || {}).disabled ?? null,
      layerTitle: [...document.querySelectorAll('.stage-layer-title')].map((el) => el.innerText.replace(/\\s+/g, ' ').trim()),
    },
    layer2: {
      containers: byIds('stage-complements-stage').length,
      containerIds: byIds('stage-complements-stage').map((el) => el.id),
      materialSelect: byIds('stage-material-material-').length,
      materialMode: byIds('stage-material-mode-').length,
      materialQuantity: byIds('stage-material-qty-').length,
      materialWaste: byIds('stage-material-waste-').length,
      addMaterial: byIds('stage-add-material-').length,
      addResource: byIds('stage-add-resource-').length,
      notes: byIds('stage-notes-').length,
      parallel: byIds('stage-parallel-').length,
      blocks: [...document.querySelectorAll('.stage-block-title')].map((el) => el.innerText.replace(/\\s+/g, ' ').trim()),
      conversions: [...document.querySelectorAll('.stage-conversions legend')].map((el) => el.innerText.trim()),
      conversionFields: byIds('stage-material-factor-').length + byIds('stage-material-base-factor-').length,
      primaryDisabled: (byIds('stage-material-material-')[0] || {}).disabled ?? null,
    },
    blockerPanel: ((document.querySelector('.stage-blockers') || {}).innerText || '').replace(/\\s+/g, ' ').trim() || null,
    activeElement: {
      id: (document.activeElement || {}).id || null,
      tag: (document.activeElement || {}).tagName || null,
    },
    saveDisabled: (() => {
      const button = [...document.querySelectorAll('button')]
        .find((item) => /salvar rascunho/i.test(item.textContent || ''));
      return button ? button.disabled : null;
    })(),
    blockerButtons: [...document.querySelectorAll('#version-blockers button')]
      .filter((button) => /ir para o campo/i.test(button.textContent || ''))
      .map((button) => (button.getAttribute('aria-label') || button.textContent || '').trim()),
  };
})()`


/** Estado da lista aberta do seletor de operação (DP-05). */
const OPERATION_MENU_STATE = `(() => {
  const trigger = document.querySelector('[id^="stage-operation-"]');
  const list = document.querySelector('[role="listbox"]');
  const search = document.querySelector('[role="combobox"]');

  if (!list) {
    return {
      open: false,
      triggerExpanded: trigger ? trigger.getAttribute('aria-expanded') : null,
    };
  }

  const groups = [...list.querySelectorAll('[role="group"]')];

  return {
    open: true,
    triggerExpanded: trigger ? trigger.getAttribute('aria-expanded') : null,
    triggerControls: trigger ? trigger.getAttribute('aria-controls') : null,
    listboxId: list.id,
    listboxLabelled: list.getAttribute('aria-label'),
    optionCount: list.querySelectorAll('[role="option"]').length,
    options: [...list.querySelectorAll('[role="option"]')]
      .map((option) => option.innerText.replace(/\\s+/g, ' ').trim()),
    groups: groups.map((group) => group.getAttribute('aria-label')),
    groupOptionCounts: groups.map((group) => group.querySelectorAll('[role="option"]').length),
    headerTexts: [...list.querySelectorAll('[aria-hidden="true"]')]
      .map((el) => el.innerText.trim())
      .filter(Boolean),
    searchPlaceholder: search ? search.getAttribute('placeholder') : null,
    searchValue: search ? search.value : null,
    activeDescendant: search ? search.getAttribute('aria-activedescendant') : null,
    highlightedText: (() => {
      if (!search) return null;
      const id = search.getAttribute('aria-activedescendant');
      const el = id ? document.getElementById(id) : null;
      return el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
    })(),
    emptyMessage: ((list.querySelector('[class*="empty"]') || {}).innerText || '').trim() || null,
    triggerText: trigger ? trigger.innerText.replace(/\\s+/g, ' ').trim() : null,
  };
})()`

/** Escreve em um input controlado pelo React (setter nativo + evento `input`). */
const setInputValue = (selector, value) => evaluate(`(() => {
  const input = document.querySelector(${JSON.stringify(selector)});
  if (!input) return null;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, ${JSON.stringify(value)});
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return input.value;
})()`)

/** Mesma normalização usada na busca do seletor (sem acento, sem caixa). */
const normalize = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .toLowerCase()


// --- Login real pela tela -------------------------------------------------
currentStep = 'login'
await navigate('/login', '!!document.querySelector("#email")', { settle: 1500 })

/**
 * Preenche credenciais e **confirma que sobreviveram** a uma volta de render.
 *
 * O primeiro `input` pode chegar antes da hidratação do React: o valor entra
 * no DOM, o estado controlado continua vazio e a primeira renderização apaga
 * o campo — o formulário então submete sem login e a API responde 422. O laço
 * só devolve quando o mesmo valor é lido duas vezes seguidas.
 */
async function fillLogin() {
  const payload = JSON.stringify({ email, password })

  return evaluate(`(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const setValue = (selector, value) => {
      const el = document.querySelector(selector);
      if (!el) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const { email, password } = ${payload};

    for (let attempt = 1; attempt <= 8; attempt += 1) {
      const emailInput = document.querySelector('#email');
      const passwordInput = document.querySelector('#password');

      // A tela pode já ter saído da rota /login: nada a preencher.
      if (!emailInput || !passwordInput) {
        return { attempt, email: null, passwordLength: null, leftLoginForm: true };
      }

      setValue('#email', email);
      setValue('#password', password);

      await sleep(350);

      const filled = emailInput.value === email && passwordInput.value === password;

      if (filled) {
        await sleep(350);

        const stable = emailInput.value === email && passwordInput.value === password;

        if (stable) {
          return {
            attempt,
            email: emailInput.value,
            passwordLength: passwordInput.value.length,
          };
        }
      }
    }

    return {
      attempt: 8,
      email: document.querySelector('#email')?.value ?? null,
      passwordLength: document.querySelector('#password')?.value.length ?? null,
    };
  })()`)
}

/** Submete o formulário de login já preenchido. */
async function submitLogin() {
  return evaluate(`(() => {
    const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]');
    if (!submit) return false;
    submit.click();
    return true;
  })()`)
}

let loginFields
try {
  loginFields = await fillLogin()
} catch (error) {
  // Um erro de avaliação não deve derrubar o roteiro inteiro: fica registrado.
  loginFields = { error: String((error && error.message) || error) }
}

await submitLogin()

/**
 * Espera o token antes do redirecionamento: no servidor de desenvolvimento a
 * primeira compilação da área logada pode levar mais tempo do que a própria
 * autenticação, e o token é o sinal de que o login foi aceito.
 */
let loggedIn = await waitUntil(`!!localStorage.getItem('gpros_token')`, { timeout: 60000 })

if (!loggedIn) {
  await sleep(1500)
  result.loginRetry = { fields: await fillLogin(), submitted: await submitLogin() }
  loggedIn = await waitUntil(`!!localStorage.getItem('gpros_token')`, { timeout: 60000 })
}

/** O redirecionamento em si é observado à parte (o token já garante acesso). */
await waitUntil('location.pathname !== "/login"', { timeout: 60000 })

result.login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate(`!!localStorage.getItem('gpros_token')`),
  fieldsBeforeSubmit: loginFields,
}
await sleep(2500)

/**
 * Deixa a aplicação numa rota estável antes da descoberta: uma navegação em
 * andamento destrói o contexto JS e as chamadas seguintes falhariam.
 */
if ((await evaluate('location.pathname')) === '/login') {
  await navigate(
    '/fichas-tecnicas',
    'document.readyState === "complete" && document.body.innerText.includes("Fichas técnicas")',
    { settle: 2500 },
  )
}

// --- Descoberta de alvos reais na base de desenvolvimento ------------------
currentStep = 'discovery'

const optionsResponse = await apiCall('/api/v1/technical-sheets/options')
const operations = optionsResponse.json?.data?.operations ?? []
const processGroups = []

operations.forEach((operation) => {
  const group = operation.process_name ?? 'Sem processo definido'
  const entry = processGroups.find((item) => item.name === group)

  if (entry) entry.options.push(operation.name)
  else processGroups.push({ name: group, options: [operation.name] })
})

const listResponse = await apiCall('/api/v1/technical-sheets?per_page=100')
const sheets = listResponse.json?.data ?? []

/** Rascunho completo (1 recurso principal + materiais) e rascunho sem etapas. */
let draftTarget = null
let emptyDraftTarget = null
let readOnlyTarget = null

for (const sheet of sheets) {
  const detail = await apiCall(`/api/v1/technical-sheets/${sheet.id}`)
  const versions = detail.json?.data?.versions ?? []

  if (sheet.draft_version) {
    const draft = await apiCall(`/api/v1/technical-sheets/${sheet.id}/versions/${sheet.draft_version.id}`)
    const version = draft.json?.data ?? {}
    const candidate = {
      sheetId: sheet.id,
      code: sheet.code,
      draftId: sheet.draft_version.id,
      stages: (version.stages ?? []).length,
      blockers: (version.calculation_blockers ?? []).map((item) => item.path),
      materials: (version.stages ?? []).reduce((total, stage) => total + stage.materials.length, 0),
      primaryResources: (version.stages ?? []).reduce(
        (total, stage) => total + stage.resources.filter((row) => row.is_primary).length,
        0,
      ),
    }

    if (candidate.stages > 0 && candidate.materials > 0 && !draftTarget) draftTarget = candidate
    else if (candidate.stages === 0 && !emptyDraftTarget) emptyDraftTarget = candidate
  } else if (!readOnlyTarget) {
    const active = versions.find((item) => item.status === 'active') ?? versions[0]

    if (active) {
      const versionDetail = await apiCall(`/api/v1/technical-sheets/${sheet.id}/versions/${active.id}`)
      const version = versionDetail.json?.data ?? {}

      readOnlyTarget = {
        sheetId: sheet.id,
        code: sheet.code,
        versionId: active.id,
        status: active.status,
        isEditable: version.is_editable ?? null,
        stages: (version.stages ?? []).length,
        materials: (version.stages ?? []).reduce((total, stage) => total + stage.materials.length, 0),
      }
    }
  }
}

if (!draftTarget) {
  writeFileSync(
    join(OUT_DIR, 'f4-discovery-debug.json'),
    JSON.stringify({ login: result.login, ...result.discovery, sheetsRaw: listResponse.json }, null, 2),
    'utf8',
  )
  throw new Error('Nenhum rascunho com etapa, recurso e material para homologar o F3.')
}

result.discovery = {
  optionsStatus: optionsResponse.status,
  operations: operations.length,
  processGroups,
  sheetsScanned: sheets.length,
  draftTarget,
  emptyDraftTarget,
  readOnlyTarget,
}

const draftUrl = `/fichas-tecnicas/${draftTarget.sheetId}?tab=versao&version=${draftTarget.draftId}`
const emptyDraftUrl = emptyDraftTarget
  ? `/fichas-tecnicas/${emptyDraftTarget.sheetId}?tab=versao&version=${emptyDraftTarget.draftId}`
  : null
const readOnlyUrl = readOnlyTarget
  ? `/fichas-tecnicas/${readOnlyTarget.sheetId}?tab=versao&version=${readOnlyTarget.versionId}`
  : null

// ---------------------------------------------------------------------------
// Interceptação de rede: nada é gravado na base.
//
// 1. POST `/productive-operations` é respondido no pedido (`Fetch.fulfillRequest`)
//    com uma operação fictícia — o servidor nunca a recebe;
// 2. `/productive-operations/permissions` é reescrito na resposta com
//    `create = false` para provar a orientação do CA-UX-16.
// ---------------------------------------------------------------------------
const INJECTED_OPERATION = {
  id: 987654,
  company_id: 1,
  productive_process_id: 987654,
  process_id: 987654,
  process_name: 'Processo QA F4 (injetado)',
  code: 'QA-F4-INJ',
  name: 'Operação QA F4 (injetada)',
  description: null,
  sequence: 1,
  setup_time_minutes: '0.00',
  run_time_minutes: '0.00',
  status: 'active',
  notes: null,
  resources: [],
  materials: [],
}

let permissionDenialActive = false

/**
 * Criações do cadastro contextual: o POST é respondido aqui (`fulfillRequest`)
 * e a entidade fictícia é anexada à resposta de `/technical-sheets/options`,
 * para que a etapa consiga exibir como selecionado o item recém-criado — sem
 * que nada seja gravado no banco.
 */
const createInjection = {
  active: false,
  options: { operations: [], resources: [], materials: [] },
}

const INJECTED_RESOURCE = {
  id: 987655,
  code: 'QA-F4-REC',
  name: 'Recurso QA F4 (injetado)',
  type: 'machine',
  status: 'active',
  unit: null,
}

const INJECTED_MATERIAL = {
  id: 987656,
  code: 'QA-F4-MAT',
  name: 'Material QA F4 (injetado)',
  unit: 'sheet',
  status: 'active',
}

const INJECTED_CATEGORY = {
  id: 987657,
  code: 'QA-F4-CAT',
  name: 'Categoria QA F4 (injetada)',
  description: null,
  status: 'active',
}

listeners.push(async (message) => {
  if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return

  const params = message.params
  const url = params.request.url
  const method = String(params.request.method || 'GET').toUpperCase()

  try {
    const path = url.split('?')[0]

    /**
     * Criações do cadastro contextual: respondidas aqui, sem tocar no servidor.
     * A entidade fictícia também entra em `createInjection.options` para
     * reaparecer no `/options` que o editor recarrega depois de criar.
     */
    const createRoute = [
      { test: /\/productive-operations$/, key: 'operations', entity: INJECTED_OPERATION },
      { test: /\/productive-resources$/, key: 'resources', entity: INJECTED_RESOURCE },
      { test: /\/material-categories$/, key: null, entity: INJECTED_CATEGORY },
      { test: /\/materials$/, key: 'materials', entity: INJECTED_MATERIAL },
    ].find((entry) => entry.test.test(path) && method === 'POST')

    if (createRoute) {
      if (!createInjection.active) {
        await send('Fetch.continueRequest', { requestId: params.requestId }, sessionId)
        return
      }

      if (createRoute.key) {
        createInjection.options[createRoute.key].push(createRoute.entity)
      }

      result.injectedRequests.push({
        step: currentStep,
        route: createRoute.key ?? 'material-categories',
        method,
        url,
        payload: JSON.parse(params.request.postData || '{}'),
        response: createRoute.entity,
      })

      await send('Fetch.fulfillRequest', {
        requestId: params.requestId,
        responseCode: 201,
        responseHeaders: [
          { name: 'content-type', value: 'application/json' },
          { name: 'cache-control', value: 'no-store' },
        ],
        body: Buffer.from(
          JSON.stringify({ data: createRoute.entity }),
          'utf8',
        ).toString('base64'),
      }, sessionId)
      return
    }

    /**
     * `/options` recarregado depois de criar: devolve a lista real + a
     * injetada, para a etapa exibir o item novo como selecionado.
     */
    if (
      /\/technical-sheets\/options/.test(path)
      && params.responseStatusCode
      && createInjection.active
    ) {
      const body = await send('Fetch.getResponseBody', { requestId: params.requestId }, sessionId)
      const json = JSON.parse(
        body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body,
      )
      const data = json?.data ?? json

      for (const key of ['operations', 'resources', 'materials']) {
        data[key] = [...(data[key] ?? []), ...createInjection.options[key]]
      }

      json.data = data

      await send('Fetch.fulfillRequest', {
        requestId: params.requestId,
        responseCode: params.responseStatusCode,
        responseHeaders: (params.responseHeaders ?? []).filter(
          (header) => !/^(content-length|content-encoding)$/i.test(header.name),
        ),
        body: Buffer.from(JSON.stringify(json), 'utf8').toString('base64'),
      }, sessionId)
      return
    }

    /** Resposta das permissões: opcionalmente nega a criação de operação. */
    if (/\/productive-operations\/permissions/.test(url) && params.responseStatusCode) {
      const body = await send('Fetch.getResponseBody', { requestId: params.requestId }, sessionId)
      let text = body.base64Encoded
        ? Buffer.from(body.body, 'base64').toString('utf8')
        : body.body

      if (permissionDenialActive) {
        const json = JSON.parse(text)

        if (json?.data) {
          json.data.create = false
          text = JSON.stringify(json)
          result.injectedPermissionDenial = { step: currentStep, url, create: false }
        }
      }

      await send('Fetch.fulfillRequest', {
        requestId: params.requestId,
        responseCode: params.responseStatusCode ?? 200,
        responseHeaders: (params.responseHeaders ?? [])
          .filter((header) => !/^(content-length|content-encoding)$/i.test(header.name)),
        body: Buffer.from(text, 'utf8').toString('base64'),
      }, sessionId)
      return
    }

    await send('Fetch.continueRequest', { requestId: params.requestId }, sessionId).catch(() => {})
  } catch {
    await send('Fetch.continueRequest', { requestId: params.requestId }, sessionId).catch(() => {})
  }
})

await send('Fetch.enable', {
  patterns: [
    { urlPattern: '*api/v1/productive-operations', requestStage: 'Request' },
    { urlPattern: '*api/v1/productive-resources', requestStage: 'Request' },
    { urlPattern: '*api/v1/material-categories', requestStage: 'Request' },
    { urlPattern: '*api/v1/materials', requestStage: 'Request' },
    { urlPattern: '*api/v1/productive-operations/permissions*', requestStage: 'Response' },
    { urlPattern: '*api/v1/technical-sheets/options*', requestStage: 'Response' },
  ],
}, sessionId)

/**
 * Estado da ficha no que o F4 toca: gatilhos de criação, modais abertos,
 * foco e o rascunho digitado (rótulo da etapa + ação de salvar habilitada).
 */
const SHEET_STATE = `(() => {
  const card = document.querySelector('[id^="stage-card-"]');
  const key = card ? card.id.replace('stage-card-', '') : null;
  const byId = (id) => document.getElementById(id);
  const isButton = (id) => {
    const el = byId(id);
    return !!el && el.tagName === 'BUTTON';
  };
  const text = (el) => (el ? (el.innerText || '').replace(/\\s+/g, ' ').trim() : null);

  return {
    key,
    stageCount: document.querySelectorAll('[id^="stage-card-"]').length,
    createTriggerCount: document.querySelectorAll('[id^="stage-create-"]').length,
    saveDisabled: (() => {
      const button = [...document.querySelectorAll('button')]
        .find((item) => /salvar rascunho/i.test(item.textContent || ''));
      return button ? button.disabled : null;
    })(),
    labelValue: key ? (byId('stage-label-' + key) || {}).value ?? null : null,
    primaryResource: (() => {
      const el = document.querySelector('[id^="stage-resource-resource-"]');
      if (!el) return null;
      const option = el.selectedOptions && el.selectedOptions[0];
      return { id: el.id, value: el.value, text: option ? text(option) : null };
    })(),
    materialRows: [...document.querySelectorAll('[id^="stage-material-material-"]')]
      .map((el) => ({ id: el.id, value: el.tagName === 'SELECT' ? el.value : text(el), text: text(el) })),
    resourceRows: [...document.querySelectorAll('[id^="stage-resource-resource-"]')]
      .map((el) => ({ id: el.id, value: el.tagName === 'SELECT' ? el.value : text(el), text: text(el) })),
    materialUnits: [...document.querySelectorAll('[id^="stage-material-unit-"]')]
      .map((el) => el.value),
    operationText: text(document.querySelector('[id^="stage-operation-"]')),
    stageCreateTriggers: {
      operation: key ? isButton('stage-create-operation-' + key) : false,
      operationHint: key ? !!byId('stage-create-operation-' + key + '-hint') : false,
      resourcePrimary: key ? isButton('stage-create-primary-resource-' + key) : false,
      resource: key ? isButton('stage-create-resource-' + key) : false,
      material: key ? isButton('stage-create-material-' + key) : false,
      hints: [...document.querySelectorAll('.contextual-create-hint')]
        .map((el) => ({ id: el.id, text: text(el) })),
    },
    complementsExpanded: key
      ? (byId('stage-complements-toggle-' + key) || {}).getAttribute?.('aria-expanded') ?? null
      : null,
    modals: {
      count: document.querySelectorAll('.modal-backdrop.show').length,
      /** F4.R1: o aviso de descarte também é um .modal-backdrop.show. */
      dialogCount: document.querySelectorAll('.app-alert-dialog').length,
      titles: [...document.querySelectorAll('.modal-backdrop.show .modal-title, .modal-backdrop.show h3')]
        .map((el) => text(el)),
      operation: !!byId('operation-form-title'),
      process: !!byId('process-form-title'),
      resource: !!byId('resource-embedded-form-title'),
      material: !!byId('material-embedded-form-title'),
      materialCategory: !!byId('material-category-embedded-title'),
    },
    /** F4.R1: aviso "Descartar preenchimento" (P-4.2-4). */
    discardDialog: (() => {
      const dialog = document.querySelector('.app-alert-dialog');
      if (!dialog) return { open: false };

      const buttons = [...dialog.querySelectorAll('.app-alert-dialog-footer button')];

      return {
        open: true,
        title: text(dialog.querySelector('h3')),
        message: text(dialog.querySelector('.app-alert-dialog-body')),
        buttons: buttons.map((button) => text(button)),
        cancelText: buttons.length > 1 ? text(buttons[0]) : null,
        confirmText: buttons.length > 1 ? text(buttons[buttons.length - 1]) : null,
      };
    })(),
    focus: {
      id: (document.activeElement || {}).id || null,
      text: text(document.activeElement),
      insideModal: !!document.activeElement?.closest('.modal'),
    },
    formMessage: text(document.querySelector('.alert-success')),
    formError: text(document.querySelector('.alert-danger')),
    materialForm: {
      name: (byId('name') || {}).value ?? null,
      code: (byId('code') || {}).value ?? null,
      categoryCreateButton: !!byId('material-create-category'),
      categoryNotice: text(document.querySelector('.modal-backdrop.show [role="status"]')),
    },
  };
})()`;

/** Clica de verdade: foca (para o `Esc` devolver o foco ao gatilho) e clica. */
const clickById = (id) => evaluate(`(() => {
  const el = document.getElementById(${JSON.stringify(id)});
  if (!el) return null;
  el.focus();
  el.click();
  return el.id;
})()`);

/** Abre a lista do seletor de operação da etapa (DP-05) e espera o listbox. */
const openOperationMenu = async () => {
  await clickById(`stage-operation-${stageKey}`)
  await waitUntil('!!document.querySelector(\'[role="listbox"]\')', { timeout: 10000 })
}

/** Preenche um campo pelo `id` com `InputEvent` (React controlado). */
const typeById = (id, value) => evaluate(`(() => {
  const el = document.getElementById(${JSON.stringify(id)});
  if (!el) return null;
  const setter = Object.getOwnPropertyDescriptor(
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
    'value',
  ).set;
  setter.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return el.value;
})()`);

/**
 * F4.R1: "o foco fica no campo digitado" é o que "Continuar editando" devolve.
 * `typeById` escreve pelo setter nativo e não move o foco, então o foco é
 * colocado aqui de forma explícita antes do `Esc`.
 */
const focusById = (id) => evaluate(`(() => {
  const el = document.getElementById(${JSON.stringify(id)});
  if (!el) return null;
  el.focus();
  return document.activeElement === el ? el.id : (document.activeElement || {}).id || null;
})()`);

/** F4.R1: clica em um botão do aviso de descarte pelo rótulo exato. */
const clickDialogButton = (label) => evaluate(`(() => {
  const dialog = document.querySelector('.app-alert-dialog');
  if (!dialog) return null;

  const wanted = ${JSON.stringify(String(label).toLowerCase())};
  const button = [...dialog.querySelectorAll('button')]
    .find((item) => (item.innerText || '').trim().toLowerCase() === wanted);

  if (!button) return null;

  button.focus();
  button.click();
  return (button.innerText || '').trim();
})()`);

// ---------------------------------------------------------------------------
// Preparação: rascunho real com uma alteração não salva (rótulo da etapa).
// ---------------------------------------------------------------------------
currentStep = 'rascunho-com-alteracao'
await navigate(draftUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2400 })

const initial = await evaluate(SHEET_STATE)
const stageKey = initial.key

if (!stageKey) {
  throw new Error('Nenhum cartão de etapa encontrado no rascunho escolhido.')
}

const qaLabel = 'Etapa QA F4 (não salva)'
await typeById(`stage-label-${stageKey}`, qaLabel)
await sleep(350)

const dirty = await evaluate(SHEET_STATE)

// --- Verificação 1: gatilho de criação no ponto de uso (CA-UX-16) ----------
currentStep = 'f4-gatilhos'

await clickById(`stage-complements-toggle-${stageKey}`)
await sleep(450)

const withComplements = await evaluate(SHEET_STATE)

result.checks.gatilhosNoPontoDeUso = {
  triggers: withComplements.stageCreateTriggers,
  complementsExpanded: withComplements.complementsExpanded,
  operationLabel: withComplements.operationText,
  primaryResource: withComplements.primaryResource,
  labelBefore: dirty.labelValue,
  labelAfter: withComplements.labelValue,
  operationTriggerDrawn: withComplements.stageCreateTriggers.operation === true,
  /** O gatilho do principal só existe quando a etapa ainda não tem um. */
  primaryResourceTriggerConsistent: withComplements.primaryResource
    ? withComplements.stageCreateTriggers.resourcePrimary === false
    : withComplements.stageCreateTriggers.resourcePrimary === true,
  extraResourceTriggerDrawn: withComplements.stageCreateTriggers.resource === true,
  materialTriggerDrawn: withComplements.stageCreateTriggers.material === true,
  noPermissionHint: withComplements.stageCreateTriggers.hints.length === 0,
  complementsOpened: withComplements.complementsExpanded === 'true',
  draftSurvivesToggle: withComplements.labelValue === qaLabel,
  saveAvailable: withComplements.saveDisabled === false,
}

screenshots.push(await screenshot('30-f4-gatilhos-no-ponto-de-uso.png'))

// --- Verificação 2: modal abre sobre o rascunho, sem desmontar a ficha -----
currentStep = 'f4-modal-operacao'

await clickById(`stage-create-operation-${stageKey}`)
await sleep(1000)

const operationModal = await evaluate(SHEET_STATE)

result.checks.modalOperacaoSobreRascunho = {
  modals: operationModal.modals,
  focus: operationModal.focus,
  label: operationModal.labelValue,
  saveStateBeforeModal: operationModal.saveDisabled ? 'desabilitado' : 'habilitado',
  stageCount: operationModal.stageCount,
  stageCountBefore: initial.stageCount,
  modalOpened: operationModal.modals.operation === true,
  focusMovedIntoModal: operationModal.focus.insideModal === true,
  draftPreserved: operationModal.labelValue === qaLabel,
  stillSavable: operationModal.saveDisabled === false,
  stagesUntouched: operationModal.stageCount === initial.stageCount,
}

screenshots.push(await screenshot('31-f4-modal-operacao-sobre-rascunho.png'))

// --- Verificação 3: pilha de dois níveis, `Esc` fecha só o topo ------------
currentStep = 'f4-pilha'

const processButton = await clickById('operation-create-process')
await sleep(1200)

const stacked = await evaluate(SHEET_STATE)

await pressEscape()
await sleep(600)

const afterEscape = await evaluate(SHEET_STATE)

result.checks.pilhaDeDoisNiveis = {
  processButton,
  titlesWhileStacked: stacked.modals.titles,
  focusWhileStacked: stacked.focus,
  titlesAfterEscape: afterEscape.modals.titles,
  focusAfterEscape: afterEscape.focus,
  nestedProcessOpened: processButton === 'operation-create-process' && stacked.modals.process === true,
  twoLevelsOpen: stacked.modals.count >= 2,
  operationStillOpen: stacked.modals.operation === true,
  escClosedOnlyTop: afterEscape.modals.process === false && afterEscape.modals.operation === true,
  focusReturnedToTrigger: afterEscape.focus.id === 'operation-create-process',
}

screenshots.push(await screenshot('32-f4-pilha-operacao-processo.png'))

// --- Verificação 3b (F4.R1): a pilha sobrevive ao aviso de descarte ---------
currentStep = 'f4-pilha-com-aviso'

await clickById('operation-create-process')
const processFormReady = await waitUntil('!!document.getElementById("process-form-title")', { timeout: 15000 })
await sleep(600)

const processNameFocused = await focusById('process_name')
await typeById('process_name', 'Processo QA F4 (não salvo)')
await sleep(300)
await focusById('process_name')

await pressEscape()
await sleep(700)

const stackedDirty = await evaluate(SHEET_STATE)

/** `Esc` com o aviso aberto = "Continuar editando" (nada é descartado). */
await pressEscape()
await sleep(700)

const stackedEscContinue = await evaluate(SHEET_STATE)

/** O processo segue sujo: novo `Esc` reabre o aviso. */
await pressEscape()
await sleep(700)

const stackedReopened = await evaluate(SHEET_STATE)

const stackedContinuedClicked = await clickDialogButton('Continuar editando')
await sleep(700)

const stackedButtonContinue = await evaluate(SHEET_STATE)

/** Só um clique explícito em "Descartar alterações" encerra o processo. */
await pressEscape()
await sleep(700)

const stackedDiscardReady = await evaluate(SHEET_STATE)

const stackedDiscardClicked = await clickDialogButton('Descartar alterações')
await sleep(900)

const afterStackedDiscard = await evaluate(SHEET_STATE)

result.checks.pilhaComAvisoDeDescarte = {
  processFormReady,
  processNameFocused,
  dialogWhileStacked: stackedDirty.discardDialog,
  modalsWhileStacked: stackedDirty.modals,
  focusAfterEscContinue: stackedEscContinue.focus,
  modalsAfterEscContinue: stackedEscContinue.modals,
  continuedClicked: stackedContinuedClicked,
  focusAfterButtonContinue: stackedButtonContinue.focus,
  modalsAfterButtonContinue: stackedButtonContinue.modals,
  reopenedBeforeDiscard: stackedDiscardReady.discardDialog.open === true,
  modalsAfterDiscard: afterStackedDiscard.modals,
  focusAfterDiscard: afterStackedDiscard.focus,
  clicked: stackedDiscardClicked,
  processNameKept: stackedDirty.modals.process === true && processNameFocused === 'process_name',
  dialogOnTop: stackedDirty.discardDialog.open === true
    && stackedDirty.modals.dialogCount === 1,
  dialogIsSpecific: /deste processo/i.test(stackedDirty.discardDialog.message || ''),
  bothModalsStillOpen: stackedDirty.modals.operation === true && stackedDirty.modals.process === true,
  escWithDialogContinuesEditing: stackedEscContinue.discardDialog.open === false
    && stackedEscContinue.modals.process === true
    && stackedEscContinue.modals.operation === true,
  focusBackToProcessFieldOnEsc: stackedEscContinue.focus.id === 'process_name',
  dialogReopensWhileDirty: stackedReopened.discardDialog.open === true,
  buttonContinueKeepsBothModals: stackedButtonContinue.discardDialog.open === false
    && stackedButtonContinue.modals.process === true
    && stackedButtonContinue.modals.operation === true,
  focusBackToProcessFieldOnButton: stackedButtonContinue.focus.id === 'process_name',
  discardRequiresExplicitClick: stackedDiscardReady.discardDialog.open === true,
  discardClosedOnlyProcess: afterStackedDiscard.modals.process === false
    && afterStackedDiscard.modals.operation === true,
  focusBackToProcessTrigger: afterStackedDiscard.focus.id === 'operation-create-process',
  sheetDraftPreserved: afterStackedDiscard.labelValue === qaLabel,
  nothingCreated: result.injectedRequests.length === 0,
}

// --- Verificação 4: operação criada volta vinculada à etapa ----------------
currentStep = 'f4-criar-operacao'

/** `defaultProcessId` pode já vir preenchido; garante um processo válido. */
await waitUntil(`(() => {
  const select = document.getElementById('operation_process');
  return !!select && [...select.options].some((option) => option.value);
})()`, { timeout: 15000 })

const processId = await evaluate(`(() => {
  const select = document.getElementById('operation_process');
  if (!select || select.value) return select ? select.value || null : null;
  const option = [...select.options].find((item) => item.value);
  if (!option) return null;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(select, option.value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return select.value;
})()`)

await typeById('operation_code', 'QA-F4-INJ')
await typeById('operation_name', 'Operação QA F4 (injetada)')
await sleep(300)

createInjection.active = true

await evaluate(`(() => {
  const form = document.getElementById('operation-form-title')?.closest('.modal')?.querySelector('form');
  if (!form) return null;
  form.querySelector('button[type="submit"]')?.click();
  return true;
})()`)

await sleep(1600)

createInjection.active = false

const afterOperationCreate = await evaluate(SHEET_STATE)

/** F4.R3: campo da etapa que recebeu a operação criada. */
const operationFocusTarget = `stage-operation-${stageKey}`

result.checks.operacaoCriadaVinculaEtapa = {
  processUsed: processId,
  operationTrigger: afterOperationCreate.operationText,
  message: afterOperationCreate.formMessage,
  modals: afterOperationCreate.modals,
  label: afterOperationCreate.labelValue,
  stageCount: afterOperationCreate.stageCount,
  injected: result.injectedRequests.filter((item) => item.route === 'operations'),
  focus: afterOperationCreate.focus,
  focusTarget: operationFocusTarget,
  formClosed: afterOperationCreate.modals.operation === false,
  operationSelected:
    /QA F4/i.test(afterOperationCreate.operationText || ''),
  confirmationShown: /criada e já selecionada nesta etapa/i.test(afterOperationCreate.formMessage || ''),
  draftPreserved: afterOperationCreate.labelValue === qaLabel,
  stagesUntouched: afterOperationCreate.stageCount === initial.stageCount,
  noServerWrite: serverWrites().length === 0,
  /** F4.R3: `document.activeElement.id` = campo que recebeu o item criado. */
  focusOnCreatedField: afterOperationCreate.focus.id === operationFocusTarget,
}

screenshots.push(await screenshot('33-f4-operacao-criada-na-etapa.png'))

/**
 * Escritas que chegaram ao servidor. Declarada como função para ser içada:
 * as verificações rodam antes desta linha, no mesmo módulo.
 */
function serverWrites() {
  return writes.filter(
    (item) => !/\/api\/v1\/(productive-operations|productive-resources|materials|material-categories)$/
      .test(item.url.split('?')[0]),
  )
}

// --- Verificação 5: recurso criado entra na etapa --------------------------
currentStep = 'f4-criar-recurso'

const resourceRowsBefore = afterOperationCreate.resourceRows.length
const complementsOpen = afterOperationCreate.complementsExpanded === 'true'

if (!complementsOpen) {
  await clickById(`stage-complements-toggle-${stageKey}`)
  await sleep(400)
}

await clickById(`stage-create-resource-${stageKey}`)
await waitUntil('!!document.getElementById("resource-embedded-form-title")', { timeout: 15000 })
await sleep(400)

await typeById('code', 'QA-F4-REC')
await typeById('name', 'Recurso QA F4 (injetado)')
await typeById('hourly_cost', '10')
await sleep(250)

createInjection.active = true

await evaluate(`(() => {
  const modal = document.getElementById('resource-embedded-form-title')?.closest('.modal');
  modal?.querySelector('form button[type="submit"]')?.click();
  return true;
})()`)

await sleep(1600)

createInjection.active = false

const afterResourceCreate = await evaluate(SHEET_STATE)

/** F4.R3: linha da etapa que recebeu o recurso criado (principal vazia ou nova). */
const createdResourceRow = afterResourceCreate.resourceRows
  .find((row) => /Recurso QA F4/i.test(row.text || '')) ?? null

result.checks.recursoCriadoVinculaEtapa = {
  rowsBefore: resourceRowsBefore,
  rowsAfter: afterResourceCreate.resourceRows,
  message: afterResourceCreate.formMessage,
  label: afterResourceCreate.labelValue,
  injected: result.injectedRequests.filter((item) => item.route === 'resources'),
  focus: afterResourceCreate.focus,
  createdFieldId: createdResourceRow ? createdResourceRow.id : null,
  modalClosed: afterResourceCreate.modals.resource === false,
  linkedToStage: afterResourceCreate.resourceRows.some((row) => /Recurso QA F4/i.test(row.text || '')),
  rowAdded: afterResourceCreate.resourceRows.length === resourceRowsBefore + 1,
  confirmationShown: /criado e já vinculado a esta etapa/i.test(afterResourceCreate.formMessage || ''),
  draftPreserved: afterResourceCreate.labelValue === qaLabel,
  noServerWrite: serverWrites().length === 0,
  /** F4.R3: `document.activeElement.id` = campo que recebeu o item criado. */
  focusOnCreatedField: !!createdResourceRow
    && afterResourceCreate.focus.id === createdResourceRow.id,
}

screenshots.push(await screenshot('34-f4-recurso-criado-na-etapa.png'))

// --- Verificação 6: material + categoria (terceiro nível de pilha) ---------
currentStep = 'f4-categoria-de-material'

await clickById(`stage-create-material-${stageKey}`)
await waitUntil('!!document.getElementById("material-embedded-form-title")', { timeout: 15000 })
await sleep(600)

await typeById('name', 'Material QA F4 (não salvo)')
await sleep(200)

const materialFormBefore = await evaluate(SHEET_STATE)

await clickById('material-create-category')
await sleep(600)

const categoryModal = await evaluate(SHEET_STATE)

await typeById('embedded_category_name', 'Categoria QA F4 (injetada)')
await sleep(200)

createInjection.active = true

await evaluate(`(() => {
  const modal = document.getElementById('material-category-embedded-title')?.closest('.modal');
  modal?.querySelector('form button[type="submit"]')?.click();
  return true;
})()`)

await sleep(1400)

createInjection.active = false

const afterCategory = await evaluate(SHEET_STATE)
const categorySelected = await evaluate(
  '(() => { const el = document.getElementById("material_category_id"); return el ? el.value : null; })()',
)

result.checks.materialComCategoria = {
  materialTriggerId: `stage-create-material-${stageKey}`,
  categoryButton: materialFormBefore.materialForm.categoryCreateButton,
  titlesWhileStacked: categoryModal.modals.titles,
  nameBeforeCategory: materialFormBefore.materialForm.name,
  nameAfterCategory: afterCategory.materialForm.name,
  categoryNotice: afterCategory.materialForm.categoryNotice,
  categorySelected,
  injected: result.injectedRequests.filter((item) => item.route === 'material-categories'),
  categoryButtonDrawn: materialFormBefore.materialForm.categoryCreateButton === true,
  thirdLevelOpened: categoryModal.modals.materialCategory === true
    && categoryModal.modals.material === true
    && categoryModal.modals.count >= 2,
  categoryModalClosed: afterCategory.modals.materialCategory === false,
  materialFormKept: afterCategory.materialForm.name === 'Material QA F4 (não salvo)',
  categoryAutoSelected: categorySelected === '987657',
  noticeShown: /criada e já selecionada neste material/i.test(afterCategory.materialForm.categoryNotice || ''),
  materialModalStillOpen: afterCategory.modals.material === true,
  noServerWrite: serverWrites().length === 0,
}

screenshots.push(await screenshot('35-f4-categoria-criada-dentro-do-material.png'))

// --- Verificação 7: material criado entra na etapa -------------------------
currentStep = 'f4-criar-material'

const materialRowsBefore = afterCategory.materialRows.length

await typeById('code', 'QA-F4-MAT')
await typeById('reference_cost', '1')
await sleep(250)

createInjection.active = true

await evaluate(`(() => {
  const modal = document.getElementById('material-embedded-form-title')?.closest('.modal');
  modal?.querySelector('form button[type="submit"]')?.click();
  return true;
})()`)

await sleep(1800)

createInjection.active = false

const afterMaterialCreate = await evaluate(SHEET_STATE)

/** F4.R3: linha da etapa que recebeu o material criado (linha vazia ou nova). */
const createdMaterialRow = afterMaterialCreate.materialRows
  .find((row) => /Material QA F4/i.test(row.text || '')) ?? null

result.checks.materialCriadoVinculaEtapa = {
  rowsBefore: materialRowsBefore,
  rowsAfter: afterMaterialCreate.materialRows,
  message: afterMaterialCreate.formMessage,
  injected: result.injectedRequests.filter((item) => item.route === 'materials'),
  focus: afterMaterialCreate.focus,
  createdFieldId: createdMaterialRow ? createdMaterialRow.id : null,
  modalClosed: afterMaterialCreate.modals.material === false,
  linkedToStage: afterMaterialCreate.materialRows.some((row) => /Material QA F4/i.test(row.text || '')),
  rowAdded: afterMaterialCreate.materialRows.length === materialRowsBefore + 1,
  confirmationShown: /criado e já vinculado a esta etapa/i.test(afterMaterialCreate.formMessage || ''),
  unitInherited: afterMaterialCreate.materialUnits.includes('sheet'),
  draftPreserved: afterMaterialCreate.labelValue === qaLabel,
  noServerWrite: serverWrites().length === 0,
  /** F4.R3: `document.activeElement.id` = campo que recebeu o item criado. */
  focusOnCreatedField: !!createdMaterialRow
    && afterMaterialCreate.focus.id === createdMaterialRow.id,
}

screenshots.push(await screenshot('36-f4-material-criado-na-etapa.png'))

// ---------------------------------------------------------------------------
// Verificação 8 (F4.R1): sair com dados digitados pede confirmação
// ---------------------------------------------------------------------------
currentStep = 'f4-esc-com-alteracao'

await clickById(`stage-create-material-${stageKey}`)
await waitUntil('!!document.getElementById("material-embedded-form-title")', { timeout: 15000 })
await sleep(500)

const materialRowsBeforeCancel = afterMaterialCreate.materialRows.length
const injectedBeforeCancel = result.injectedRequests.length

await typeById('name', 'Material descartado (Esc)')
await sleep(250)

/** Foco explícito no campo digitado: é ele que "Continuar editando" devolve. */
const nameFocused = await focusById('name')

await pressEscape()
await sleep(700)

const afterEsc = await evaluate(SHEET_STATE)

result.checks.escComAlteracaoPedeConfirmacao = {
  focusBeforeEscape: nameFocused,
  dialog: afterEsc.discardDialog,
  modals: afterEsc.modals,
  name: afterEsc.materialForm.name,
  label: afterEsc.labelValue,
  dialogOpened: afterEsc.discardDialog.open === true,
  dialogTitleMatches: /descartar preenchimento/i.test(afterEsc.discardDialog.title || ''),
  dialogIsSpecific: /deste material/i.test(afterEsc.discardDialog.message || ''),
  bothActionsOffered: afterEsc.discardDialog.cancelText === 'Continuar editando'
    && afterEsc.discardDialog.confirmText === 'Descartar alterações',
  formNotClosed: afterEsc.modals.material === true,
  singleDialog: afterEsc.modals.dialogCount === 1,
  typedDataKept: afterEsc.materialForm.name === 'Material descartado (Esc)',
  draftPreserved: afterEsc.labelValue === qaLabel,
  nothingCreated: result.injectedRequests.length === injectedBeforeCancel,
}

// --- Verificação 8b (F4.R1): "Continuar editando" preserva os dados ---------
currentStep = 'f4-continuar-editando'

const continuedClicked = await clickDialogButton('Continuar editando')
await sleep(700)

const afterContinue = await evaluate(SHEET_STATE)

result.checks.continuarEditandoPreserva = {
  clicked: continuedClicked,
  dialog: afterContinue.discardDialog,
  modals: afterContinue.modals,
  focus: afterContinue.focus,
  name: afterContinue.materialForm.name,
  dialogClosed: afterContinue.discardDialog.open === false,
  modalStillOpen: afterContinue.modals.material === true,
  typedDataKept: afterContinue.materialForm.name === 'Material descartado (Esc)',
  focusBackToField: afterContinue.focus.id === 'name',
  draftPreserved: afterContinue.labelValue === qaLabel,
  nothingCreated: result.injectedRequests.length === injectedBeforeCancel,
}
// --- Verificação 8c (F4.R1): "Descartar alterações" fecha sem gravar --------
currentStep = 'f4-descartar-alteracoes'

/** `Esc` de novo reabre o aviso (o formulário continua sujo). */
await pressEscape()
await sleep(700)

const reopened = await evaluate(SHEET_STATE)

const discardedClicked = await clickDialogButton('Descartar alterações')
await sleep(900)

const afterDiscard = await evaluate(SHEET_STATE)

result.checks.descartarAlteracoesFecha = {
  dialogReopenedOnSecondEsc: reopened.discardDialog.open === true,
  clicked: discardedClicked,
  modals: afterDiscard.modals,
  focus: afterDiscard.focus,
  materialRows: afterDiscard.materialRows.length,
  materialRowsBefore: materialRowsBeforeCancel,
  dialogClosed: afterDiscard.discardDialog.open === false,
  materialFormClosed: afterDiscard.modals.material === false,
  noModalLeft: afterDiscard.modals.count === 0,
  focusBackToTrigger: afterDiscard.focus.id === `stage-create-material-${stageKey}`,
  rowNotAdded: afterDiscard.materialRows.length === materialRowsBeforeCancel,
  draftPreserved: afterDiscard.labelValue === qaLabel,
  nothingCreated: result.injectedRequests.length === injectedBeforeCancel,
}

// ---------------------------------------------------------------------------
// Verificação 8d (F4.R1): sem digitação, `Esc` fecha na hora (3 gatilhos)
// ---------------------------------------------------------------------------
currentStep = 'f4-fechamento-imediato'

const immediateClose = []

for (const kind of [
  { name: 'operation', trigger: `stage-create-operation-${stageKey}`, modal: 'operation-form-title' },
  { name: 'resource', trigger: `stage-create-resource-${stageKey}`, modal: 'resource-embedded-form-title' },
  { name: 'material', trigger: `stage-create-material-${stageKey}`, modal: 'material-embedded-form-title' },
]) {
  /** Recurso e material vivem na camada 2: garante o bloco aberto antes. */
  if (kind.name !== 'operation') {
    const expanded = await evaluate(`(() => {
      const toggle = document.getElementById(${JSON.stringify(`stage-complements-toggle-${stageKey}`)});
      return toggle ? toggle.getAttribute('aria-expanded') : null;
    })()`)

    if (expanded !== 'true') {
      await clickById(`stage-complements-toggle-${stageKey}`)
      await sleep(450)
    }
  }

  const opened = await clickById(kind.trigger)
  const modalReady = await waitUntil(
    `!!document.getElementById(${JSON.stringify(kind.modal)})`,
    { timeout: 15000 },
  )

  await sleep(600)
  await pressEscape()
  await sleep(800)

  const after = await evaluate(SHEET_STATE)

  immediateClose.push({
    kind: kind.name,
    trigger: opened,
    modalReady,
    dialogOpen: after.discardDialog.open,
    modalOpen: after.modals[kind.name],
    focus: after.focus,
    label: after.labelValue,
    stageCount: after.stageCount,
  })
}

const closedImmediately = (kind) => immediateClose.some(
  (item) => item.kind === kind && item.modalReady === true
    && item.modalOpen === false && item.dialogOpen === false,
)
const focusReturned = (kind) => immediateClose.some(
  (item) => item.kind === kind && item.focus.id === `stage-create-${kind}-${stageKey}`,
)

result.checks.fechamentoSemAlteracaoImediato = {
  results: immediateClose,
  operationClosedImmediately: closedImmediately('operation'),
  resourceClosedImmediately: closedImmediately('resource'),
  materialClosedImmediately: closedImmediately('material'),
  focusReturnedToOperation: focusReturned('operation'),
  focusReturnedToResource: focusReturned('resource'),
  focusReturnedToMaterial: focusReturned('material'),
  noDialogOnAnyKind: immediateClose.every((item) => item.dialogOpen === false),
  draftPreserved: immediateClose.every((item) => item.label === qaLabel),
  stageCountPreserved: immediateClose.every((item) => item.stageCount === initial.stageCount),
}



// --- Verificação 9: permissão negada vira orientação (CA-UX-16) ------------
currentStep = 'f4-permissao-negada'

permissionDenialActive = true

await navigate(draftUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2600 })
await clickById(`stage-complements-toggle-${stageKey}`)
await sleep(500)

const denied = await evaluate(SHEET_STATE)

permissionDenialActive = false

result.checks.permissaoNegadaViraOrientacao = {
  triggers: denied.stageCreateTriggers,
  injected: result.injectedPermissionDenial,
  operationTriggerHidden: denied.stageCreateTriggers.operation === false,
  guidanceDrawn: denied.stageCreateTriggers.operationHint === true,
  guidanceIsSpecific: (denied.stageCreateTriggers.hints || [])
    .some((hint) => /permiss/i.test(hint.text || '')),
  otherKindsUnchanged:
    denied.stageCreateTriggers.resource === true
    && denied.stageCreateTriggers.material === true,
  noForbiddenRequest: !apiErrors.some((item) => item.status === 403 && /permissions/.test(item.url)),
}

screenshots.push(await screenshot('37-f4-permissao-negada-orienta.png'))

// --- Verificação 10: versão ativa em leitura não oferece criação -----------
currentStep = 'f4-leitura-sem-criacao'

if (readOnlyUrl) {
  await navigate(readOnlyUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2600 })

  const readOnly = await evaluate(SHEET_STATE)

  /** A camada 2 da leitura não tem alternância: enquadra o conteúdo estático. */
  await evaluate(`document.querySelector('.stage-complements-static')?.scrollIntoView({ block: 'center' })`)
  await sleep(500)

  result.checks.leituraSemCriacao = {
    triggerCount: readOnly.createTriggerCount,
    modals: readOnly.modals,
    stageCount: readOnly.stageCount,
    noCreationTrigger: readOnly.createTriggerCount === 0,
    noModal: readOnly.modals.count === 0,
    stagesRendered: readOnly.stageCount > 0,
  }

  screenshots.push(await screenshot('38-f4-leitura-sem-gatilhos.png'))
} else {
  result.checks.leituraSemCriacao = { skipped: 'Nenhuma versão ativa sem rascunho na base.' }
}

// --- Verificação 11: DP-08 — "Operações e acabamentos" ---------------------
currentStep = 'f4-dp08'

await navigate('/operacoes-produtivas', '!!document.querySelector("h1")', { settle: 2000 })

const dp08 = await evaluate(`(() => {
  const norm = (el) => (el ? (el.innerText || '').replace(/\\s+/g, ' ').trim() : null);
  const breadcrumb = document.querySelector('[class*="breadcrumb"]');

  return {
    h1: norm(document.querySelector('h1')),
    breadcrumb: breadcrumb ? norm(breadcrumb) : null,
    title: document.title,
    navLabels: [...document.querySelectorAll('nav a')]
      .map((anchor) => norm(anchor))
      .filter(Boolean),
    pageTitle: norm(document.querySelector('.page-header p')),
  };
})()`)

result.checks.dp08RotuloAtualizado = {
  h1: dp08.h1,
  breadcrumb: dp08.breadcrumb,
  navLabels: dp08.navLabels,
  title: dp08.title,
  headingRenamed: dp08.h1 === 'Operações e acabamentos',
  menuRenamed: dp08.navLabels.includes('Operações e acabamentos'),
  oldLabelGone: !dp08.navLabels.includes('Operações produtivas'),
  breadcrumbUpdated: dp08.breadcrumb === null
    || /Operações e acabamentos/.test(dp08.breadcrumb || ''),
}

screenshots.push(await screenshot('39-f4-dp08-operacoes-e-acabamentos.png'))

// --- Verificação 12: regressão do seletor agrupado (F3/DP-05) --------------
currentStep = 'f4-regressao-seletor'

await navigate(draftUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2400 })

await openOperationMenu()
await sleep(600)

const menu = await evaluate(OPERATION_MENU_STATE)

await pressEscape()
await sleep(300)

result.checks.regressaoSeletorAgrupado = {
  groups: menu.groups,
  optionCount: menu.optionCount,
  discoveryOptions: operations.length,
  searchPlaceholder: menu.searchPlaceholder,
  menuOpened: menu.open === true,
  groupsPreserved:
    (processGroups.length < 2) || (menu.groups || []).length === processGroups.length,
  optionsPreserved: menu.optionCount === operations.length,
  searchAvailable: /buscar/i.test(menu.searchPlaceholder || ''),
}

// --- Relatório ------------------------------------------------------------
const checksSummary = Object.entries(result.checks).map(([name, data]) => {
  /** Campos descritivos: entram no JSON como leitura, não como veredito. */
  const informational = new Set(['skipped'])

  const verdicts = Object.entries(data)
    .filter(([key, value]) => typeof value === 'boolean' && !informational.has(key))

  return {
    check: name,
    assertions: verdicts.length,
    failed: verdicts.filter(([, value]) => value === false).map(([key]) => key),
  }
})

result.summary = {
  checks: checksSummary.length,
  approved: checksSummary.filter((item) => item.failed.length === 0).length,
  assertions: checksSummary.reduce((total, item) => total + item.assertions, 0),
  failedChecks: checksSummary.filter((item) => item.failed.length > 0),
  consoleErrors: consoleErrors.length,
  apiErrors: apiErrors.length,
  injectedRequests: result.injectedRequests.length,
  unexpectedWrites: serverWrites().length,
}

result.notes = [
  'Nenhuma criação foi gravada: os POSTs de operação, recurso, material e categoria foram respondidos no navegador por Fetch.fulfillRequest.',
  'A negação de permissão de operação foi injetada na resposta de /productive-operations/permissions (nenhum 403 foi provocado).',
  'O rótulo da etapa foi digitado apenas para provar que o rascunho sobrevive ao modal; "Salvar rascunho" nunca foi clicado.',
  'F4.R1/F4.R2: o foco é colocado no campo digitado antes do Esc (focusById) porque typeById escreve pelo setter nativo e não move o foco.',
  'F4.R2: capturas desligadas por padrão; QA_CAPTURE=1 refaz o conjunto visual.',
  'F4.R3: `focusOnCreatedField` compara `document.activeElement.id` com o campo da etapa que recebeu o item criado (operação, recurso e material); saída em f4-r3-qa.json.',
]

result.unexpectedWrites = serverWrites()
result.screenshots = captures
result.captureMode = CAPTURE ? 'completo' : 'desligado'

writeFileSync(join(OUT_DIR, 'f4-r3-qa.json'), JSON.stringify(result, null, 2))

console.log(JSON.stringify({
  login: result.login,
  discovery: {
    operations: operations.length,
    groups: processGroups.map((group) => group.name),
    draftTarget,
    readOnlyTarget,
  },
  checks: checksSummary,
  summary: result.summary,
  injectedRequests: result.injectedRequests.map((item) => ({
    step: item.step,
    route: item.route,
    code: item.payload?.code ?? null,
  })),
  injectedPermissionDenial: result.injectedPermissionDenial,
  serverWrites: serverWrites(),
  consoleErrors,
  apiErrors,
  screenshots,
}, null, 2))

socket.close()
chrome.kill('SIGKILL')
process.exit(0)


