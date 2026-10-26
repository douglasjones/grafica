/**
 * GRAF-UX-03 F2 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa no navegador real, na ordem em que o usuário usa:
 *  - DP-02: a ficha com rascunho abre direto na aba "Versão";
 *  - `?tab=` explícito (deep link/refresh da F1) vence o padrão;
 *  - `?tab=versao&version=<id>` abre exatamente a versão pedida;
 *  - pendências de cálculo viram checklist navegável (Visão geral e Versão);
 *  - versão ativa (somente leitura) mostra faixa, resumo do lote e "Nova versão";
 *  - alteração não salva continua protegida ao trocar de aba.
 *
 * Uso: node .../gpros-ux03-f2-qa.mjs
 *
 * Nada aqui grava dados no produto: o driver lê a API, cria no máximo um
 * rascunho de homologação (quando nenhuma ficha tem rascunho) e o descarta no
 * fim. As interações na tela não salvam nada.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9336
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-ux03-f2-'))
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
    // Falha explícita: sem isso o passo seguinte manipularia elemento inexistente
    // e o erro apareceria longe da causa real.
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
 * Tecla real pelo CDP: `Tab` só move o foco quando vem do navegador.
 * `Enter`/`Space` só disparam a ação padrão do botão quando o evento carrega
 * `text` (o Chrome precisa do `char` para gerar o clique).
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

/** Descrição curta do elemento com foco, para a caminhada de teclado. */
const FOCUS_DESCRIPTION = `(() => {
  const el = document.activeElement;
  if (!el) return null;
  return {
    id: el.id || null,
    tag: el.tagName,
    role: el.getAttribute('role') || null,
    text: ((el.getAttribute('aria-label') || el.textContent) || '').trim().slice(0, 80) || null,
  };
})()`

/** Leitura da aba ativa: o mesmo seletor já usado na evidência do F1. */
const ACTIVE_TAB = `((document.querySelector('[role="tab"][aria-selected="true"]')?.textContent) || '').trim()`

/** As abas só existem depois que o detalhe carrega (Tabs usa role="tab", não classe). */
const HAS_TABS = `document.querySelectorAll('[role="tab"]').length > 0`

/** Estado do detalhe, comum a todas as verificações. */
const DETAIL_STATE = `(() => ({
  tab: ${ACTIVE_TAB},
  pathname: location.pathname,
  search: location.search,
  versionSelectorValue: document.querySelector('#version-selector')?.value ?? null,
  readOnlyBanner: ((document.querySelector('.alert.alert-info')?.innerText) || '').trim() || null,
  hasNewVersionButton: [...document.querySelectorAll('button')]
    .some((b) => /nova versão/i.test(b.textContent || '')),
  /**
   * P-2.3: o resumo é lido do cabeçalho do cartão do lote, que existe mesmo com a
   * faixa recolhida (o bloco de campos só aparece expandido ou em leitura).
   */
  lotSummary: (() => {
    const header = [...document.querySelectorAll('.form-card-header')]
      .find((el) => /lote base e vigência/i.test(el.innerText || ''));
    return ((header?.innerText || '').replace(/\\s+/g, ' ').trim()) || null;
  })(),
  lotFieldsVisible: !!document.querySelector('#version-base-unit'),
  baseUnitDisabled: document.querySelector('#version-base-unit')?.disabled ?? null,
  blockersSectionText: ((document.querySelector('#version-blockers')?.innerText) || '').trim() || null,
  blockerButtons: [...document.querySelectorAll('#version-blockers button')]
    .filter((b) => /ir para o campo/i.test(b.textContent || ''))
    .map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim()),
  stagesCards: [...document.querySelectorAll('[id^="stage-card-"]')].map((el) => el.id),
  activeElementId: document.activeElement?.id ?? null,
  activeElementTag: document.activeElement?.tagName ?? null,
  /** D-06/P-2.1: título = nome da ficha; unidade por extenso no subtítulo. */
  headerHeading: ((document.querySelector('.page-header h1')?.textContent) || '').trim() || null,
  headerSubtitle: ((document.querySelector('.page-header p')?.textContent) || '').replace(/\\s+/g, ' ').trim() || null,
  hasShowBlockersButton: !!document.querySelector('#version-show-blockers'),
}))()`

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
  cleanup: null,
}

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
}
await sleep(2500)

// --- Descoberta de alvos reais na base de desenvolvimento ------------------
currentStep = 'discovery'

const listResponse = await apiCall('/api/v1/technical-sheets?per_page=100')
const sheets = (listResponse.json?.data ?? []).slice(0, 15)

let draftTarget = null      // ficha com rascunho **e pendências** (checklist + DP-02)
let draftFallback = null    // ficha com rascunho pronto para cálculo (só DP-02)
let readOnlyTarget = null   // ficha sem rascunho (versão ativa em leitura)
let createdDraft = null     // rascunho criado só para homologar (descartado no fim)

/** Fichas sem rascunho: a 1ª vira alvo de leitura, a 2ª hospeda o rascunho de teste. */
const readOnlyCandidates = []

for (const sheet of sheets) {
  if ((draftTarget || draftFallback) && readOnlyCandidates.length >= 2) break

  const detail = await apiCall(`/api/v1/technical-sheets/${sheet.id}`)
  const versions = detail.json?.data?.versions ?? []

  if (sheet.draft_version && !(draftTarget && draftFallback)) {
    const draft = await apiCall(`/api/v1/technical-sheets/${sheet.id}/versions/${sheet.draft_version.id}`)
    const candidate = {
      sheetId: sheet.id,
      code: sheet.code,
      name: sheet.name,
      draftId: sheet.draft_version.id,
      blockerCount: draft.json?.data?.calculation_blockers?.length ?? 0,
      blockers: draft.json?.data?.calculation_blockers ?? [],
      otherVersionIds: versions.filter((item) => item.id !== sheet.draft_version.id).map((item) => item.id),
    }

    // Prioriza rascunho com pendências: é o único estado em que o checklist
    // navegável pode ser exercitado (o CTA precisa existir na tela).
    if (candidate.blockerCount > 0 && !draftTarget) draftTarget = candidate
    else if (!draftFallback) draftFallback = candidate
  }

  if (!sheet.draft_version && versions.length > 0) {
    const activeVersion = versions.find((item) => item.status === 'active') ?? versions[0]
    const versionDetail = await apiCall(`/api/v1/technical-sheets/${sheet.id}/versions/${activeVersion.id}`)

    readOnlyCandidates.push({
      sheetId: sheet.id,
      code: sheet.code,
      name: sheet.name,
      versionId: activeVersion.id,
      versionNumber: activeVersion.version,
      status: activeVersion.status,
      isEditable: versionDetail.json?.data?.is_editable ?? null,
      blockerCount: versionDetail.json?.data?.calculation_blockers?.length ?? 0,
      baseQuantity: versionDetail.json?.data?.base_quantity ?? null,
      baseUnit: versionDetail.json?.data?.base_unit ?? null,
    })
  }
}

readOnlyTarget = readOnlyCandidates[0] ?? null
const draftHost = readOnlyCandidates[1] ?? null

/**
 * Nenhum rascunho com pendência na base: cria um rascunho de homologação em uma
 * ficha **sem** rascunho e esvazia o roteiro (`stages: []`), o que produz a
 * pendência determinística `version.no_stages` sem tocar em regra de negócio.
 * O rascunho é descartado no fim (mesmo procedimento do F1).
 */
if (!draftTarget && draftHost) {
  const created = await apiCall(`/api/v1/technical-sheets/${draftHost.sheetId}/versions`, {
    method: 'POST',
    body: {},
  })
  const draftId = created.json?.data?.id ?? null

  if (!draftId) {
    throw new Error(`Falha ao criar rascunho de homologação (HTTP ${created.status})`)
  }

  createdDraft = { sheetId: draftHost.sheetId, versionId: draftId, httpStatus: created.status }

  const emptied = await apiCall(`/api/v1/technical-sheets/${draftHost.sheetId}/versions/${draftId}`, {
    method: 'PUT',
    body: {
      base_quantity: draftHost.baseQuantity ?? 1,
      base_unit: draftHost.baseUnit ?? 'unit',
      stages: [],
    },
  })

  createdDraft.emptiedStatus = emptied.status
  createdDraft.emptiedErrors = emptied.status >= 400 ? emptied.json : null

  const draft = await apiCall(`/api/v1/technical-sheets/${draftHost.sheetId}/versions/${draftId}`)

  draftTarget = {
    sheetId: draftHost.sheetId,
    code: draftHost.code,
    name: draftHost.name,
    draftId,
    blockerCount: draft.json?.data?.calculation_blockers?.length ?? 0,
    blockers: draft.json?.data?.calculation_blockers ?? [],
    otherVersionIds: [draftHost.versionId],
  }
}

if (!draftTarget && draftFallback) {
  draftTarget = draftFallback
}

result.discovery = {
  listStatus: listResponse.status,
  sheetsScanned: sheets.length,
  draftTarget,
  draftFallback,
  readOnlyCandidates,
  readOnlyTarget,
  draftHost,
  createdDraft,
}

if (!draftTarget) {
  throw new Error('Nenhuma ficha com rascunho disponível para homologar o DP-02.')
}

const draftUrl = `/fichas-tecnicas/${draftTarget.sheetId}`
const otherVersionId = draftTarget.otherVersionIds[0] ?? null

/** Deep link exercitado contra uma versão que **não** é o rascunho atual. */
const deepLinkTarget = otherVersionId
  ? { url: draftUrl, versionId: otherVersionId }
  : readOnlyTarget
    ? {
        url: `/fichas-tecnicas/${readOnlyTarget.sheetId}`,
        versionId: readOnlyTarget.versionId,
      }
    : null

// --- DP-02: ficha com rascunho abre na aba da versão ----------------------
currentStep = 'dp02-padrao'
const dp02Ready = await navigate(draftUrl, '!!document.querySelector("#version-selector")', { settle: 2600 })
await sleep(1200) // dá tempo do padrão ser aplicado e de qualquer efeito tardio

const dp02State = await evaluate(DETAIL_STATE)
/** P-2.3: confere o resumo do lote contra o que a versão declara na API. */
const draftVersionDetail = (await apiCall(
  `/api/v1/technical-sheets/${draftTarget.sheetId}/versions/${draftTarget.draftId}`,
)).json?.data ?? null
const draftBaseUnitLabel = draftVersionDetail?.base_unit_label ?? null

result.checks.dp02DefaultTab = {
  ...dp02State,
  ready: dp02Ready,
  draftId: draftTarget.draftId,
  draftBanner: ((await evaluate(`((document.body.innerText.match(/rascunho em edição[^\\n]*/i) || [''])[0])`)) || '').trim() || null,
  /** P-2.3 — o resumo do lote mostra quantidade **e** unidade com a faixa fechada. */
  declaredBaseUnitLabel: draftBaseUnitLabel,
  lotSummaryShowsUnit:
    draftBaseUnitLabel !== null &&
    (dp02State.lotSummary || '').toLowerCase().includes(draftBaseUnitLabel.toLowerCase()),
  lotSummaryIsNotPlaceholder: !/lote não definido/i.test(dp02State.lotSummary || ''),
}
screenshots.push(await screenshot('11-f2-detalhe-abre-na-versao-rascunho.png'))

// --- `?tab=` explícito vence o padrão (deep link/refresh da F1) -----------
currentStep = 'tab-explicito'
// Histórico não renderiza o seletor de versão: espera as abas e o painel ativo.
await navigate(
  `${draftUrl}?tab=historico`,
  `document.querySelectorAll('[role="tab"]').length > 0 && ${ACTIVE_TAB}.toLowerCase().includes('hist')`,
  { settle: 2400 },
)
await sleep(1500) // confirma que o DP-02 não rouba a aba depois do primeiro render

result.checks.explicitTabWins = await evaluate(DETAIL_STATE)

await navigate(
  `${draftUrl}?tab=visao-geral`,
  `${HAS_TABS} && ${ACTIVE_TAB}.toLowerCase().includes('vis')`,
  { settle: 1600 },
)
await sleep(800)
result.checks.explicitOverviewTab = await evaluate(DETAIL_STATE)

// --- Deep link `?tab=versao&version=<id>` respeita a versão pedida --------
currentStep = 'deep-link-versao'
if (deepLinkTarget) {
  const requestedVersionId = deepLinkTarget.versionId

  await navigate(
    `${deepLinkTarget.url}?tab=versao&version=${requestedVersionId}`,
    '!!document.querySelector("#version-selector")',
    { settle: 2400 },
  )

  const deepLinkState = await evaluate(DETAIL_STATE)

  result.checks.deepLinkVersion = {
    ...deepLinkState,
    requestedVersionId,
    url: `${deepLinkTarget.url}?tab=versao&version=${requestedVersionId}`,
    matchesRequestedVersion: String(deepLinkState.versionSelectorValue) === String(requestedVersionId),
  }
  screenshots.push(await screenshot('12-f2-deep-link-versao-existente.png'))
}

// --- Checklist de pendências: editor da versão ---------------------------
currentStep = 'checklist-editor'
await navigate(`${draftUrl}?tab=versao&version=${draftTarget.draftId}`, '!!document.querySelector("#version-blockers")', { settle: 2400 })

const editorChecklist = await evaluate(DETAIL_STATE)
const backendBlockers = draftTarget.blockers.map((blocker) => ({ code: blocker.code, path: blocker.path, message: blocker.message }))

const clickedInEditor = await evaluate(`(() => {
  const button = [...document.querySelectorAll('#version-blockers button')]
    .find((b) => /ir para o campo/i.test(b.textContent || ''));
  if (!button) return false;
  button.click();
  return true;
})()`)

await sleep(1500)

/** Foco logo após o clique (antes de qualquer caminhada de teclado). */
const focusedAfterClick = {
  id: await evaluate('document.activeElement?.id ?? null'),
  tag: await evaluate('document.activeElement?.tagName ?? null'),
}

/**
 * Caminhada só de teclado (DoD §5.9-6): foco sai da pendência, `Tab` percorre a
 * lista e `Enter` executa a mesma ação do clique, sem mouse.
 */
const keyboardFocusedBlocker = await evaluate(`(() => {
  const button = [...document.querySelectorAll('#version-blockers button')]
    .find((b) => /ir para o campo/i.test(b.textContent || ''));
  if (!button) return false;
  button.focus();
  return document.activeElement === button;
})()`)

const keyboardWalk = []
if (keyboardFocusedBlocker) {
  keyboardWalk.push({ step: 'foco na pendência', ...(await evaluate(FOCUS_DESCRIPTION)) })
  await pressTab()
  keyboardWalk.push({ step: 'Tab', ...(await evaluate(FOCUS_DESCRIPTION)) })
  await pressKey('Tab', 'Tab', 9, 8) // Shift+Tab: volta para a pendência
  keyboardWalk.push({ step: 'Shift+Tab', ...(await evaluate(FOCUS_DESCRIPTION)) })
  await pressKey('Enter', 'Enter', 13, 0, '\r')
  await sleep(1400)
  keyboardWalk.push({ step: 'Enter', ...(await evaluate(FOCUS_DESCRIPTION)) })
}

const enterStep = keyboardWalk.find((step) => step.step === 'Enter') ?? null

result.checks.checklistEditor = {
  backendBlockerCount: backendBlockers.length,
  backendBlockers,
  renderedButtons: editorChecklist.blockerButtons,
  renderedButtonCount: editorChecklist.blockerButtons.length,
  sectionText: editorChecklist.blockersSectionText,
  clickedFirst: clickedInEditor,
  focusedAfterClick,
  keyboardFocusedBlocker,
  keyboardWalk,
  /** Enter no item da lista executa o salto para o campo (CA-UX-08 por teclado). */
  enterActivatesField: enterStep !== null && enterStep.id === 'stage-add-stage',
  stagesCards: editorChecklist.stagesCards,
}
screenshots.push(await screenshot('13-f2-pendencias-checklist-editor-versao.png'))

// --- R-05 (§3.11 / DA-07): fator comercial só na mesma dimensão ------------
currentStep = 'r05-fator-comercial'
await navigate(
  `${draftUrl}?tab=versao&version=${draftTarget.draftId}`,
  '!!document.querySelector("#version-selector")',
  { settle: 2200 },
)

/** O lote abre recolhido (P-2.1): o seletor de unidade só existe depois de expandir. */
const lotOpened = await evaluate(`(() => {
  if (document.querySelector('#version-base-unit')) return true;
  const button = [...document.querySelectorAll('button')].find((b) => /editar lote/i.test(b.textContent || ''));
  if (!button) return false;
  button.click();
  return true;
})()`)

const lotReady = lotOpened && await waitUntil('!!document.querySelector("#version-base-unit")', { timeout: 10000 })

if (!lotReady) {
  throw new Error('A faixa do lote não abriu: "#version-base-unit" não existe [passo: r05-fator-comercial]')
}

const optionsResponse = await apiCall('/api/v1/technical-sheets/options')
const unitOptions = optionsResponse.json?.data?.units ?? []
const itemUnit = (await apiCall(`/api/v1/technical-sheets/${draftTarget.sheetId}`)).json?.data?.catalog_item_unit ?? null
const dimensionOf = (code) => unitOptions.find((unit) => unit.code === code)?.dimension ?? null

const lotSelectState = await evaluate(`(() => {
  const select = document.querySelector('#version-base-unit');
  return {
    baseUnit: select.value,
    options: [...select.options].map((option) => option.value).filter(Boolean),
    factorFieldPresent: !!document.querySelector('#version-commercial-factor'),
  };
})()`)

/** Troca a unidade pelo mesmo caminho do usuário: `change` no `<select>` do lote. */
const selectBaseUnit = async (code) => evaluate(`(() => {
  const select = document.querySelector('#version-base-unit');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(select, ${JSON.stringify(code)});
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return select.value;
})()`)

const alternateUnit = lotSelectState.options
  .find((code) => code !== lotSelectState.baseUnit && dimensionOf(code) === dimensionOf(itemUnit)) ?? null
const foreignDimensionUnit = unitOptions
  .map((unit) => unit.code)
  .find((code) => dimensionOf(code) !== dimensionOf(itemUnit)) ?? null

await selectBaseUnit(alternateUnit ?? '')
await sleep(700)

const factorWhenUnitsDiffer = await evaluate(`(() => {
  const input = document.querySelector('#version-commercial-factor');
  if (!input) return null;
  return {
    value: input.value,
    hint: ((input.parentElement?.querySelector('.form-hint')?.textContent) || '').trim(),
  };
})()`)

screenshots.push(await screenshot('14-f2-r05-fator-comercial-mesma-dimensao.png'))

// Volta à unidade original (sem salvar): unidades iguais → campo não existe.
await selectBaseUnit(lotSelectState.baseUnit)
await sleep(700)

const factorWhenSameUnit = await evaluate(`(() => ({
  baseUnit: document.querySelector('#version-base-unit')?.value ?? null,
  factorFieldPresent: !!document.querySelector('#version-commercial-factor'),
  lotSummary: ((document.querySelector('#version-lot-fields')?.previousElementSibling?.innerText) || '').trim() || null,
}))()`)

screenshots.push(await screenshot('15-f2-r05-fator-oculto-unidades-iguais.png'))

result.checks.r05CommercialFactor = {
  itemUnit,
  itemUnitDimension: dimensionOf(itemUnit),
  baseUnitAtLoad: lotSelectState.baseUnit,
  factorFieldPresentAtLoad: lotSelectState.factorFieldPresent,
  offeredBaseUnits: lotSelectState.options,
  offeredUnitsDimensions: Object.fromEntries(
    lotSelectState.options.map((code) => [code, dimensionOf(code)]),
  ),
  sameDimensionOnly: lotSelectState.options.every((code) => dimensionOf(code) === dimensionOf(itemUnit)),
  foreignDimensionUnit,
  foreignDimensionOffered:
    foreignDimensionUnit !== null && lotSelectState.options.includes(foreignDimensionUnit),
  alternateUnit,
  factorWhenUnitsDiffer,
  factorWhenSameUnit,
}

// --- Pendências na Visão geral levam ao campo (troca de aba) --------------
currentStep = 'checklist-visao-geral'
await navigate(
  `${draftUrl}?tab=visao-geral`,
  `${HAS_TABS} && ${ACTIVE_TAB}.toLowerCase().includes('vis')`,
  { settle: 1800 },
)

const overviewBlockers = await evaluate(`(() => {
  const buttons = [...document.querySelectorAll('main button, .main-content button')]
    .filter((b) => /ir para o campo/i.test(b.textContent || ''));
  return {
    count: buttons.length,
    labels: buttons.map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim()),
    readyText: /pronto para c[áa]lculo/i.test(document.body.innerText),
  };
})()`)

/**
 * D-06/P-2.1 e P-2.4: título com o nome da ficha, unidade comercial por extenso
 * e resumo do roteiro derivado do que já está carregado.
 */
const overviewState = await evaluate(`(() => {
  const unitGroup = [...document.querySelectorAll('.form-group')].find((group) =>
    /unidade comercial/i.test(group.querySelector('.form-label')?.textContent || ''),
  );
  const summary = document.querySelector('#roteiro-summary');
  return {
    heading: (document.querySelector('.page-header h1')?.textContent || '').trim(),
    subtitle: ((document.querySelector('.page-header p')?.textContent) || '').replace(/\\s+/g, ' ').trim(),
    identificationUnitLabel: (unitGroup?.querySelector('strong')?.textContent || '').trim() || null,
    roteiroSummary: summary
      ? {
          rows: summary.querySelectorAll('ul li').length,
          texts: [...summary.querySelectorAll('ul li')].map((li) => (li.innerText || '').replace(/\\s+/g, ' ').trim()),
        }
      : null,
  };
})()`)

/**
 * D-06: o código aparece como metadado no subtítulo. A comparação é feita no
 * Node — dentro do template literal as barras invertidas seriam reinterpretadas.
 */
overviewState.codeVisibleAsMetadata = /C.digo:\s*\S+/.test(overviewState.subtitle || '')
overviewState.unitLabelTranslated =
  typeof overviewState.identificationUnitLabel === 'string' &&
  overviewState.identificationUnitLabel.length > 0 &&
  !/^(thousand|unit|kilogram|sheet|ream)$/i.test(overviewState.identificationUnitLabel)

screenshots.push(await screenshot('16-f2-pendencia-visao-geral-checklist.png'))

const clickedInOverview = await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')]
    .filter((b) => /ir para o campo/i.test(b.textContent || ''))
    .find((b) => !!b.closest('.form-card'));
  if (!button) return false;
  button.click();
  return true;
})()`)

await sleep(2000)

result.checks.checklistOverview = {
  overviewBlockers,
  overviewState,
  clickedFirst: clickedInOverview,
  tabAfterClick: await evaluate(ACTIVE_TAB),
  focusedAfterClick: {
    id: await evaluate('document.activeElement?.id ?? null'),
    tag: await evaluate('document.activeElement?.tagName ?? null'),
  },
}
screenshots.push(await screenshot('17-f2-pendencia-visao-geral-leva-ao-campo.png'))

// --- Versão ativa em somente leitura --------------------------------------
currentStep = 'versao-ativa-leitura'
if (readOnlyTarget) {
  await navigate(
    `/fichas-tecnicas/${readOnlyTarget.sheetId}?tab=versao&version=${readOnlyTarget.versionId}`,
    '!!document.querySelector("#version-selector")',
    { settle: 2600 },
  )

  result.checks.readOnlyActiveVersion = {
    ...(await evaluate(DETAIL_STATE)),
    target: readOnlyTarget,
    lotToggleHidden: await evaluate(`![...document.querySelectorAll('button')].some((b) => /editar lote|recolher lote/i.test(b.textContent || ''))`),
    disabledInputs: await evaluate(`(() => {
      const ids = ['version-base-quantity', 'version-base-unit', 'version-notes'];
      return Object.fromEntries(ids.map((id) => [id, document.querySelector('#' + id)?.disabled ?? null]));
    })()`),
    disabledStageInputs: await evaluate(`(() => {
      const inputs = [...document.querySelectorAll('#stages-section input, #stages-section select, #stages-section textarea')];
      return { total: inputs.length, disabled: inputs.filter((el) => el.disabled).length };
    })()`),
    /** P-2.3: o resumo do lote repete a unidade declarada, não só o número. */
    lotSummaryText: await evaluate(`(() => {
      const header = document.querySelector('#version-lot-fields')?.parentElement?.querySelector('.form-card-header');
      return (header?.innerText || '').replace(/\\s+/g, ' ').trim() || null;
    })()`),
    saveActionsHidden: await evaluate(`![...document.querySelectorAll('button')].some((b) => /salvar|salvar rascunho|publicar versão/i.test(b.textContent || ''))`),
  }

  screenshots.push(await screenshot('18-f2-versao-ativa-somente-leitura.png'))

}

// --- Alteração não salva preservada ao tentar trocar de aba --------------
currentStep = 'alteracoes-nao-salvas'
await navigate(`${draftUrl}?tab=versao&version=${draftTarget.draftId}`, '!!document.querySelector("#version-selector")', { settle: 2400 })

/**
 * GRAF-UX-03-F2: o lote completo abre recolhido, então "Observações da versão"
 * só existe no DOM depois de expandir a faixa (mesmo caminho do usuário).
 */
const lotExpanded = await evaluate(`(() => {
  if (document.querySelector('#version-notes')) return true;
  const button = [...document.querySelectorAll('button')]
    .find((b) => /editar lote/i.test(b.textContent || ''));
  if (!button) return false;
  button.click();
  return true;
})()`)

const notesReady = lotExpanded && await waitUntil('!!document.querySelector("#version-notes")', { timeout: 10000 })

if (!notesReady) {
  throw new Error('A faixa do lote não abriu: "#version-notes" não existe no DOM [passo: alteracoes-nao-salvas]')
}

const typedValue = 'ajuste de homologação GRAF-UX-03-F2 (não salvar)'

await evaluate(`(() => {
  const el = document.querySelector('#version-notes');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  setter.call(el, ${JSON.stringify(typedValue)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return el.value;
})()`)

await sleep(500)

const overviewTabClicked = await evaluate(`(() => {
  const button = [...document.querySelectorAll('[role="tab"]')]
    .find((el) => /vis[aã]o geral/i.test(el.textContent || ''));
  if (!button) return false;
  button.click();
  return true;
})()`)

await sleep(1200)

const guardState = await evaluate(`(() => {
  const modal = document.querySelector('.modal-backdrop.show');
  return {
    dialogOpen: !!modal,
    dialogText: ((modal?.innerText) || '').trim() || null,
    notesValueWhileOpen: document.querySelector('#version-notes')?.value ?? null,
    activeTabWhileOpen: ${ACTIVE_TAB},
  };
})()`)

screenshots.push(await screenshot('19-f2-alteracoes-nao-salvas-preservadas.png'))

const cancelClicked = await evaluate(`(() => {
  const scope = document.querySelector('.modal-backdrop.show');
  if (!scope) return false;
  const button = [...scope.querySelectorAll('button')]
    .find((b) => /cancelar|fechar|voltar/i.test(b.textContent || ''));
  if (!button) return false;
  button.click();
  return true;
})()`)

await sleep(1200)

result.checks.unsavedChanges = {
  typedValue,
  lotExpanded,
  overviewTabClicked,
  ...guardState,
  cancelClicked,
  afterCancel: {
    dialogOpen: await evaluate(`!!document.querySelector('.modal-backdrop.show')`),
    activeTab: await evaluate(ACTIVE_TAB),
    notesValue: await evaluate(`document.querySelector('#version-notes')?.value ?? null`),
  },
}

if (readOnlyTarget) {
  // --- Visão geral da versão vigente: resumo do roteiro (P-2.4) -----------
  currentStep = 'resumo-roteiro'
  await navigate(
    `/fichas-tecnicas/${readOnlyTarget.sheetId}?tab=visao-geral&version=${readOnlyTarget.versionId}`,
    `${HAS_TABS} && !!document.querySelector('#roteiro-summary')`,
    { settle: 2400 },
  )

  result.checks.roteiroSummary = {
    ...(await evaluate(DETAIL_STATE)),
    target: readOnlyTarget,
    summary: await evaluate(`(() => {
      const card = document.querySelector('#roteiro-summary');
      if (!card) return null;
      return {
        rows: card.querySelectorAll('ul li').length,
        texts: [...card.querySelectorAll('ul li')].map((li) => (li.innerText || '').replace(/\\s+/g, ' ').trim()),
        header: (card.querySelector('.form-card-header')?.innerText || '').replace(/\\s+/g, ' ').trim(),
      };
    })()`),
    unitLabelTranslated: await evaluate(`(() => {
      const group = [...document.querySelectorAll('.form-group')].find((el) =>
        /unidade comercial/i.test(el.querySelector('.form-label')?.textContent || ''),
      );
      const text = (group?.querySelector('strong')?.textContent || '').trim();
      return text.length > 0 && !/^(thousand|unit|kilogram|sheet|ream)$/i.test(text);
    })()`),
  }
  screenshots.push(await screenshot('20-f2-visao-geral-resumo-roteiro.png'))
}

// --- Faixa do lote por teclado (CA-UX-06) e "Ver pendências" (CA-UX-09) ---
currentStep = 'lote-teclado'
await navigate(`${draftUrl}?tab=versao&version=${draftTarget.draftId}`, '!!document.querySelector("#version-selector")', { settle: 2400 })

/** O toggle é um `<button>` nativo com `aria-expanded`: Enter abre e fecha. */
const lotToggleBefore = await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')]
    .find((b) => /editar lote|recolher lote/i.test(b.textContent || ''));
  if (!button) return null;
  button.focus();
  return {
    focused: document.activeElement === button,
    expanded: button.getAttribute('aria-expanded'),
    label: (button.textContent || '').trim(),
  };
})()`)

await pressKey('Enter', 'Enter', 13, 0, '\r')
await sleep(900)

const lotToggleAfterOpen = await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')]
    .find((b) => /editar lote|recolher lote/i.test(b.textContent || ''));
  return {
    expanded: button?.getAttribute('aria-expanded') ?? null,
    label: (button?.textContent || '').trim() || null,
    lotFieldVisible: !!document.querySelector('#version-base-unit'),
    focusStillOnToggle: document.activeElement === button,
  };
})()`)

await pressKey('Enter', 'Enter', 13, 0, '\r')
await sleep(900)

const lotToggleAfterClose = await evaluate(`(() => {
  const button = [...document.querySelectorAll('button')]
    .find((b) => /editar lote|recolher lote/i.test(b.textContent || ''));
  return {
    expanded: button?.getAttribute('aria-expanded') ?? null,
    label: (button?.textContent || '').trim() || null,
    lotFieldVisible: !!document.querySelector('#version-base-unit'),
  };
})()`)

result.checks.lotKeyboardToggle = {
  before: lotToggleBefore,
  afterOpen: lotToggleAfterOpen,
  afterClose: lotToggleAfterClose,
  opensAndClosesViaKeyboard:
    lotToggleBefore?.expanded === 'false' &&
    lotToggleAfterOpen.expanded === 'true' &&
    lotToggleAfterOpen.lotFieldVisible === true &&
    lotToggleAfterClose.expanded === 'false' &&
    lotToggleAfterClose.lotFieldVisible === false,
}

currentStep = 'ver-pendencias'
const showBlockersClicked = await evaluate(`(() => {
  const button = document.querySelector('#version-show-blockers');
  if (!button) return false;
  button.click();
  return true;
})()`)

await sleep(1400)

result.checks.showBlockersAction = {
  clicked: showBlockersClicked,
  activeTab: await evaluate(ACTIVE_TAB),
  focus: await evaluate(`(() => {
    const el = document.activeElement;
    return {
      tag: el?.tagName ?? null,
      ariaLabel: el?.getAttribute('aria-label') ?? null,
      text: ((el?.textContent) || '').trim() || null,
      insideBlockers: !!el?.closest('#version-blockers'),
      blockersVisible: !!document.querySelector('#version-blockers'),
    };
  })()`),
  /** CA-UX-09: o foco cai no primeiro item do checklist, não no container. */
  focusesFirstBlockerItem: await evaluate(`(() => {
    const first = document.querySelector('#version-blockers button');
    return !!first && document.activeElement === first;
  })()`),
}
screenshots.push(await screenshot('21-f2-ver-pendencias-foco-primeiro-item.png'))


currentStep = 'cleanup'
if (createdDraft?.versionId) {
  const discarded = await apiCall(
    `/api/v1/technical-sheets/${createdDraft.sheetId}/versions/${createdDraft.versionId}`,
    { method: 'DELETE' },
  )

  result.cleanup = { ...createdDraft, discardStatus: discarded.status, message: discarded.json?.message ?? null }
} else {
  result.cleanup = { created: false, note: 'Rascunho já existente na base: nada foi criado nem descartado.' }
}

// --- Relatório ------------------------------------------------------------
writeFileSync(join(OUT_DIR, 'f2-qa.json'), JSON.stringify(result, null, 2))

console.log(JSON.stringify({
  login: result.login,
  discovery: {
    draftTarget: draftTarget && { sheetId: draftTarget.sheetId, draftId: draftTarget.draftId, blockers: draftTarget.blockerCount },
    readOnlyTarget: readOnlyTarget && { sheetId: readOnlyTarget.sheetId, versionId: readOnlyTarget.versionId, status: readOnlyTarget.status },
    createdDraft,
  },
  checks: result.checks,
  cleanup: result.cleanup,
  consoleErrors: consoleErrors.length,
  apiErrors: apiErrors.length,
  screenshots,
}, null, 2))

socket.close()
chrome.kill('SIGKILL')
process.exit(0)
