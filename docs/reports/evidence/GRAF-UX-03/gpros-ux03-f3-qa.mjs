/**
 * GRAF-UX-03 F3 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa no navegador real a reorganização do cartão da etapa:
 *  - camada 1 (operação, rótulo, tempos, recurso principal) sempre visível;
 *  - camada 2 (comportamento, terceirização, recursos adicionais, materiais,
 *    observações) recolhida por padrão, aberta por botão acessível;
 *  - operações agrupadas pelo processo produtivo (DP-05) sem perder a busca
 *    por nome/código nem a seleção por teclado;
 *  - etapa nova e etapa com pendência abrem expandidas;
 *  - pendência da camada 2 abre os complementos e recebe o foco;
 *  - dados não salvos sobrevivem a recolher/expandir;
 *  - versão ativa (leitura) mostra tudo sem botão de alternância.
 *
 * Uso: node .../gpros-ux03-f3-qa.mjs
 *
 * Nada aqui grava no produto: as leituras vêm da API e da tela, e as interações
 * (selecionar operação, digitar quantidade, recolher seções) nunca são salvas.
 * A pendência usada no teste de foco é **injetada na resposta** do GET da versão
 * por `Fetch` do CDP — nenhum registro do banco é alterado.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9337
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-ux03-f3-'))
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

async function navigate(path, readyExpression, { settle = 1800 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 30000 }) : true

  if (!ready) {
    throw new Error(`Tela não ficou pronta em ${path} (aguardando ${readyExpression}) [passo: ${currentStep}]`)
  }

  await sleep(settle)
  return ready
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  return name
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
  unexpectedWrites: writes,
  injection: null,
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
await navigate('/login', '!!document.querySelector("#email")', { settle: 800 })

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

/** Confere que o estado controlado recebeu os valores antes de submeter (evita 422 de corrida). */
await sleep(400)
const loginFields = await evaluate(`(() => ({
  email: document.querySelector('#email').value,
  passwordLength: document.querySelector('#password').value.length,
}))()`)

await evaluate(`(() => {
  const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]');
  submit.click();
  return true;
})()`)

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 30000 })
result.login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate(`!!localStorage.getItem('gpros_token')`),
  fieldsBeforeSubmit: loginFields,
}
await sleep(2500)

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


// --- Verificação 1: camada 1 sempre visível, camada 2 recolhida ------------
currentStep = 'camada-1'
await navigate(draftUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2600 })

const initialState = await evaluate(STAGE_STATE)

result.checks.camadaUmSempreVisivel = {
  ...initialState.layer1,
  cards: initialState.cards,
  toggles: initialState.toggles,
  /** Nenhum clique necessário: os campos essenciais já estão no DOM. */
  visibleWithoutExpanding:
    initialState.layer1.operation === 1
    && initialState.layer1.label === 1
    && initialState.layer1.setupTime === 1
    && initialState.layer1.setupCost === 1
    && initialState.layer1.runTime === 1
    && initialState.layer1.primaryResource === 1
    && initialState.layer1.primaryQuantity === 1,
  /** Só aparece o recurso principal: os adicionais ficam nos complementos. */
  onlyPrimaryResourceInLayer1: initialState.layer1.primaryResource === 1,
  layerTitlePresent: initialState.layer1.layerTitle.some((title) =>
    /o que esta etapa faz/i.test(title)
  ),
}

result.checks.camadaDoisRecolhida = {
  toggles: initialState.toggles,
  layer2: initialState.layer2,
  collapsedByDefault:
    initialState.toggles.length === 1
    && initialState.toggles[0].expanded === 'false'
    && initialState.toggles[0].tag === 'BUTTON'
    && initialState.layer2.containers === 0
    && initialState.layer2.materialSelect === 0
    && initialState.layer2.notes === 0,
  /** `aria-controls` precisa apontar para o container quando ele existe. */
  controlsResolvable: initialState.toggles[0]
    ? initialState.toggles[0].controlsExists === (initialState.toggles[0].expanded === 'true')
    : false,
  summary: initialState.cards[0]?.summary ?? null,
  summaryShowsCounters: /prepara/i.test(initialState.cards[0]?.summary ?? '')
    && /recurso/i.test(initialState.cards[0]?.summary ?? '')
    && /materia/i.test(initialState.cards[0]?.summary ?? ''),
}

screenshots.push(await screenshot('22-f3-camada-1-visivel-camada-2-recolhida.png'))

// --- Verificação 2: alternância por teclado (Enter/Espaço) ----------------
currentStep = 'teclado-alternancia'
await evaluate(`(() => {
  const toggle = document.querySelector('[id^="stage-complements-toggle-"]');
  toggle.focus();
  return toggle.id;
})()`)

const toggleId = await evaluate(`document.activeElement.id`)
await pressEnter()
const afterEnter = await evaluate(STAGE_STATE)

await pressSpace()
const afterSpace = await evaluate(STAGE_STATE)

await pressEnter()
const afterEnterAgain = await evaluate(STAGE_STATE)

result.checks.tecladoAlterna = {
  toggleId,
  afterEnter: {
    expanded: afterEnter.toggles[0]?.expanded ?? null,
    controlsExists: afterEnter.toggles[0]?.controlsExists ?? null,
    materialSelects: afterEnter.layer2.materialSelect,
    notes: afterEnter.layer2.notes,
    blocks: afterEnter.layer2.blocks,
    conversions: afterEnter.layer2.conversions,
    activeElementId: afterEnter.activeElement.id,
  },
  afterSpace: {
    expanded: afterSpace.toggles[0]?.expanded ?? null,
    materialSelects: afterSpace.layer2.materialSelect,
    activeElementId: afterSpace.activeElement.id,
  },
  afterEnterAgain: {
    expanded: afterEnterAgain.toggles[0]?.expanded ?? null,
    materialSelects: afterEnterAgain.layer2.materialSelect,
  },
  usingKeyboardOnly:
    afterEnter.toggles[0]?.expanded === 'true'
    && afterEnter.layer2.materialSelect > 0
    && afterSpace.toggles[0]?.expanded === 'false'
    && afterSpace.layer2.materialSelect === 0
    && afterEnterAgain.toggles[0]?.expanded === 'true',
  focusKeptOnToggle: afterEnter.activeElement.id === toggleId,
  containerId: afterEnter.layer2.containerIds[0] ?? null,
  ariaControlsPointsToContainer:
    afterEnter.toggles[0]?.controls !== null
    && afterEnter.toggles[0]?.controls === afterEnter.layer2.containerIds[0],
}

screenshots.push(await screenshot('23-f3-complementos-abertos-por-teclado.png'))


// --- Verificação 3: DP-05 — operações agrupadas por processo --------------
currentStep = 'dp05-agrupamento'

const nameTerm = operations[0].name.split(' ').slice(-1)[0]
const nameExpected = operations.filter((operation) => normalize(operation.name).includes(normalize(nameTerm))).length
const codeTerm = operations[0].code.split('-').pop()
const codeExpected = operations.filter((operation) => normalize(operation.code).includes(normalize(codeTerm))).length

await evaluate(`document.querySelector('[id^="stage-operation-"]').click()`)
await sleep(400)
const menuOpenState = await evaluate(OPERATION_MENU_STATE)

result.checks.dp05Agrupamento = {
  ...menuOpenState,
  expectedGroups: processGroups.map((group) => group.name),
  expectedGroupCounts: processGroups.map((group) => group.options.length),
  expectedOptions: operations.length,
  groupedByProcess:
    menuOpenState.optionCount === operations.length
    && menuOpenState.groups.length === processGroups.length
    && JSON.stringify(menuOpenState.groups) === JSON.stringify(processGroups.map((group) => group.name))
    && JSON.stringify(menuOpenState.groupOptionCounts)
      === JSON.stringify(processGroups.map((group) => group.options.length)),
  headersAreNotSelectable:
    menuOpenState.optionCount
    === menuOpenState.groupOptionCounts.reduce((total, count) => total + count, 0),
  searchInputPresent: menuOpenState.searchPlaceholder !== null,
  optionShowsCodeAsMetadata: menuOpenState.options.every((option) =>
    /[A-Z0-9]{3,}-/.test(option)
  ),
}

screenshots.push(await screenshot('24-f3-operacoes-agrupadas-por-processo.png'))

// --- Verificação 4: busca preservada (nome, código e vazio) --------------
currentStep = 'dp05-busca'

await setInputValue('[role="combobox"]', nameTerm)
await sleep(350)
const byNameState = await evaluate(OPERATION_MENU_STATE)

await setInputValue('[role="combobox"]', codeTerm)
await sleep(350)
const byCodeState = await evaluate(OPERATION_MENU_STATE)

await setInputValue('[role="combobox"]', 'zzzz-inexistente')
await sleep(350)
const emptyState = await evaluate(OPERATION_MENU_STATE)

await setInputValue('[role="combobox"]', '')
await sleep(350)
const clearedState = await evaluate(OPERATION_MENU_STATE)

result.checks.buscaPreservada = {
  nameTerm,
  nameExpected,
  nameResult: { count: byNameState.optionCount, groups: byNameState.groups },
  codeTerm,
  codeExpected,
  codeResult: { count: byCodeState.optionCount, options: byCodeState.options },
  emptyResult: { count: emptyState.optionCount, message: emptyState.emptyMessage },
  clearedCount: clearedState.optionCount,
  findsByName: byNameState.optionCount === nameExpected && nameExpected > 0,
  findsByCode: byCodeState.optionCount === codeExpected && codeExpected > 0,
  showsEmptyMessage: emptyState.optionCount === 0 && !!emptyState.emptyMessage,
  restoresFullListWhenCleared: clearedState.optionCount === operations.length,
  /** O grupo é recalculado para o subconjunto: nunca sobra cabeçalho vazio. */
  groupsMatchFilteredResults: byNameState.groups.length
    === new Set(
      operations
        .filter((operation) => normalize(operation.name).includes(normalize(nameTerm)))
        .map((operation) => operation.process_name ?? 'Sem processo definido'),
    ).size,
}


// --- Verificação 5: seleção por teclado no seletor agrupado ---------------
currentStep = 'dp05-teclado'

const beforeArrow = await evaluate(OPERATION_MENU_STATE)
await pressArrowDown()
const afterArrow = await evaluate(OPERATION_MENU_STATE)
await pressEnter()
await sleep(400)
const afterSelection = await evaluate(STAGE_STATE)
const afterSelectionMenu = await evaluate(OPERATION_MENU_STATE)
/** Com o menu fechado o texto vem do cartão (o menu só expõe o gatilho aberto). */
const triggerText = afterSelection.operationTriggerText

/** Escape fecha sem trocar o valor (foco volta ao gatilho). */
await evaluate(`document.querySelector('[id^="stage-operation-"]').click()`)
await sleep(350)
await pressEscape()
await sleep(250)
const afterEscape = await evaluate(OPERATION_MENU_STATE)

result.checks.selecaoPorTeclado = {
  initialHighlight: beforeArrow.highlightedText,
  initialActiveDescendant: beforeArrow.activeDescendant,
  afterArrowHighlight: afterArrow.highlightedText,
  afterArrowActiveDescendant: afterArrow.activeDescendant,
  highlightedMoved: !!afterArrow.highlightedText && afterArrow.highlightedText !== beforeArrow.highlightedText,
  activeDescendantTracksHighlight:
    !!afterArrow.activeDescendant
    && afterArrow.activeDescendant !== beforeArrow.activeDescendant,
  menuClosedAfterEnter: afterSelectionMenu.open === false,
  triggerText,
  /** O gatilho mostra nome + código da opção escolhida. */
  triggerShowsSelectedOption: (() => {
    const parts = String(afterArrow.highlightedText ?? '').split(' ').filter(Boolean)
    const selectedCode = parts[parts.length - 1] ?? ''

    return !!afterSelection.operationTriggerText
      && selectedCode !== ''
      && normalize(afterSelection.operationTriggerText).includes(normalize(selectedCode))
  })(),
  saveEnabledAfterSelection: afterSelection.saveDisabled === false,
  escapeClosesWithoutSelecting: afterEscape.open === false,
}

// --- Verificação 6: alteração não salva sobrevive a recolher/expandir ------
currentStep = 'dados-preservados'
await navigate(draftUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2400 })

await evaluate(`document.querySelector('[id^="stage-complements-toggle-"]').click()`)
await sleep(350)
const typedQuantity = await setInputValue('[id^="stage-material-qty-"]', '7,5')
await sleep(250)
const dirtyState = await evaluate(STAGE_STATE)

/** Recolhe e expande de novo: o input é desmontado e remontado. */
await evaluate(`document.querySelector('[id^="stage-complements-toggle-"]').click()`)
await sleep(350)
const collapsedAfterTyping = await evaluate(STAGE_STATE)
await evaluate(`document.querySelector('[id^="stage-complements-toggle-"]').click()`)
await sleep(350)
const preservedState = await evaluate(STAGE_STATE)
const preservedQuantity = await evaluate(`(() => {
  const input = document.querySelector('[id^="stage-material-qty-"]');
  return input ? input.value : null;
})()`)

result.checks.dadosPreservados = {
  typedQuantity,
  preservedQuantity,
  collapsedInputs: collapsedAfterTyping.layer2.materialQuantity,
  expandedInputs: preservedState.layer2.materialQuantity,
  saveEnabledWhileDirty: dirtyState.saveDisabled === false,
  valueSurvivesCollapse:
    typedQuantity === '7,5'
    && collapsedAfterTyping.layer2.materialQuantity === 0
    && preservedQuantity === '7,5',
  dirtyFlagKept: preservedState.saveDisabled === false,
}

screenshots.push(await screenshot('25-f3-dados-preservados-apos-recolher.png'))


// --- Verificação 7: etapa recém-adicionada abre expandida -----------------
currentStep = 'nova-etapa'

if (emptyDraftUrl) {
  await navigate(emptyDraftUrl, '!!document.querySelector("#stage-add-stage")', { settle: 2200 })
  await evaluate(`document.querySelector('#stage-add-stage').click()`)
  await sleep(500)
  const newStageState = await evaluate(STAGE_STATE)

  result.checks.novaEtapaExpandida = {
    cards: newStageState.cards,
    toggles: newStageState.toggles,
    materialSelects: newStageState.layer2.materialSelect,
    addMaterialButton: newStageState.layer2.addMaterial,
    blocks: newStageState.layer2.blocks,
    openedByDefault:
      newStageState.toggles.length === 1
      && newStageState.toggles[0].expanded === 'true'
      && newStageState.layer2.materialSelect === 0
      && newStageState.layer2.addMaterial === 1,
    layer1Present:
      newStageState.layer1.operation === 1
      && newStageState.layer1.setupTime === 1
      && newStageState.layer1.primaryQuantity === 0,
    /** Sem recurso principal: a camada 1 oferece o caminho para criá-lo. */
    offersPrimaryResourceCta: newStageState.layer1.primaryResource === 0
      && (await evaluate(`!!document.querySelector('[id^="stage-add-primary-resource-"]')`)),
  }

  screenshots.push(await screenshot('26-f3-etapa-nova-abre-expandida.png'))
} else {
  result.checks.novaEtapaExpandida = { skipped: 'Nenhum rascunho sem etapas na base.' }
}

// --- Verificação 8: pendência da camada 2 abre os complementos ------------
currentStep = 'pendencia-injeta-resposta'

const injectedBlocker = {
  code: 'qa.f3.injected_material',
  message: 'Pendência injetada na resposta (homologação F3): confirme o material consumido.',
  path: 'stages.0.materials.1.material_id',
}

let injectionActive = false

listeners.push(async (message) => {
  if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return

  const params = message.params

  try {
    const body = await send('Fetch.getResponseBody', { requestId: params.requestId }, sessionId)
    let text = body.base64Encoded
      ? Buffer.from(body.body, 'base64').toString('utf8')
      : body.body

    if (injectionActive && (params.responseStatusCode ?? 0) === 200) {
      const json = JSON.parse(text)
      const existing = json?.data?.calculation_blockers ?? []

      if (json?.data && !existing.some((item) => item.path === injectedBlocker.path)) {
        json.data.calculation_blockers = [...existing, injectedBlocker]
        json.data.calculation_ready = false
        text = JSON.stringify(json)
      }
    }

    await send('Fetch.fulfillRequest', {
      requestId: params.requestId,
      responseCode: params.responseStatusCode ?? 200,
      responseHeaders: (params.responseHeaders ?? [])
        .filter((header) => !/^content-length$/i.test(header.name)),
      body: Buffer.from(text, 'utf8').toString('base64'),
    }, sessionId)
  } catch (error) {
    await send('Fetch.continueRequest', { requestId: params.requestId }, sessionId).catch(() => {})
  }
})

await send('Fetch.enable', {
  patterns: [{
    urlPattern: `*technical-sheets/${draftTarget.sheetId}/versions/${draftTarget.draftId}*`,
    requestStage: 'Response',
  }],
}, sessionId)
injectionActive = true

await navigate(draftUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2600 })
const blockedState = await evaluate(STAGE_STATE)

/** Enquadra o cartão (o checklist fica acima) para a captura mostrar os dois. */
await evaluate(`document.querySelector('[id^="stage-card-"]')?.scrollIntoView({ block: 'start' })`)
await sleep(500)

result.injection = {
  ...injectedBlocker,
  note: 'Somente leitura: o corpo do GET da versão foi alterado no navegador; nenhum registro foi gravado.',
}

result.checks.pendenciaAbreComplementos = {
  blockerPanel: blockedState.blockerPanel,
  toggles: blockedState.toggles,
  materialSelects: blockedState.layer2.materialSelect,
  blockerButtons: blockedState.blockerButtons,
  openedBecauseOfBlocker:
    blockedState.toggles.length === 1
    && blockedState.toggles[0].expanded === 'true'
    && blockedState.layer2.materialSelect > 0,
  panelListsWhatIsMissing:
    !!blockedState.blockerPanel
    && /o que falta/i.test(blockedState.blockerPanel)
    && blockedState.blockerPanel.includes(injectedBlocker.message),
  checklistHasResolveButton: blockedState.blockerButtons.some((label) =>
    /material consumido/i.test(label)
  ),
}

screenshots.push(await screenshot('27-f3-pendencia-abre-complementos.png'))


// --- Verificação 9: resolver pendência abre a camada 2 e foca o campo -----
currentStep = 'resolver-pendencia-foco'

await evaluate(`document.querySelector('[id^="stage-complements-toggle-"]').click()`)
await sleep(300)
const collapsedBeforeResolve = await evaluate(STAGE_STATE)

await evaluate(`(() => {
  const button = [...document.querySelectorAll('#version-blockers button')]
    .find((item) => /ir para o campo/i.test(item.textContent || '')
      && /material consumido/i.test(item.getAttribute('aria-label') || ''));
  if (!button) return null;
  button.click();
  return button.getAttribute('aria-label');
})()`)
await sleep(900)

const afterResolve = await evaluate(STAGE_STATE)

result.checks.resolverPendenciaFocaCampo = {
  collapsedBefore: collapsedBeforeResolve.toggles[0]?.expanded ?? null,
  collapsedMaterialSelects: collapsedBeforeResolve.layer2.materialSelect,
  expandedAfter: afterResolve.toggles[0]?.expanded ?? null,
  materialSelectsAfter: afterResolve.layer2.materialSelect,
  activeElement: afterResolve.activeElement,
  expandedOnlyWhenNeeded:
    collapsedBeforeResolve.toggles[0]?.expanded === 'false'
    && collapsedBeforeResolve.layer2.materialSelect === 0,
  reopenedAndFocused:
    afterResolve.toggles[0]?.expanded === 'true'
    && afterResolve.layer2.materialSelect > 0
    && /^stage-material-material-/.test(afterResolve.activeElement.id || ''),
}

screenshots.push(await screenshot('28-f3-pendencia-foca-campo-na-camada-2.png'))

// --- Verificação 10: versão ativa em leitura não recolhe nada -------------
injectionActive = false
await send('Fetch.disable', {}, sessionId)

currentStep = 'leitura-sem-recolher'

if (readOnlyUrl) {
  await navigate(readOnlyUrl, '!!document.querySelector("[id^=\\"stage-card-\\"]")', { settle: 2400 })
  const readOnlyState = await evaluate(STAGE_STATE)

  /** A camada 2 da leitura começa abaixo do lote: enquadra antes da captura. */
  await evaluate(`document.querySelector('.stage-complements-static')?.scrollIntoView({ block: 'center' })`)
  await sleep(500)

  result.checks.leituraSemRecolher = {
    toggles: readOnlyState.toggles,
    readonlyHeading: readOnlyState.readonlyHeading,
    layer2: readOnlyState.layer2,
    cards: readOnlyState.cards,
    noToggle: readOnlyState.toggles.length === 0,
    staticHeading: /complementos desta etapa/i.test(readOnlyState.readonlyHeading || ''),
    dataVisible: readOnlyState.layer2.materialSelect > 0 && readOnlyState.layer2.notes === 1,
    fieldsDisabled:
      readOnlyState.layer1.primaryResourceDisabled === true
      && readOnlyState.layer2.primaryDisabled === true,
    noSaveAction: readOnlyState.saveDisabled === null,
  }

  screenshots.push(await screenshot('29-f3-versao-ativa-leitura-complementos-visiveis.png'))
} else {
  result.checks.leituraSemRecolher = { skipped: 'Nenhuma versão ativa sem rascunho na base.' }
}

// --- Relatório ------------------------------------------------------------
const checksSummary = Object.entries(result.checks).map(([name, data]) => {
  /** Campos descritivos: entram no JSON como leitura, não como veredito. */
  const informational = new Set([
    'open',
    'active',
    'controlsExists',
    'primaryResourceDisabled',
    'primaryDisabled',
  ])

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
  failedChecks: checksSummary.filter((item) => item.failed.length > 0),
  consoleErrors: consoleErrors.length,
  apiErrors: apiErrors.length,
  unexpectedWrites: writes.length,
}

writeFileSync(join(OUT_DIR, 'f3-qa.json'), JSON.stringify(result, null, 2))

console.log(JSON.stringify({
  login: result.login,
  discovery: {
    operations: operations.length,
    groups: processGroups.map((group) => group.name),
    draftTarget,
    emptyDraftTarget,
    readOnlyTarget,
  },
  summary: result.summary,
  failedChecks: result.summary.failedChecks,
  consoleErrors,
  apiErrors,
  writes,
  screenshots,
}, null, 2))

socket.close()
chrome.kill('SIGKILL')
process.exit(0)

