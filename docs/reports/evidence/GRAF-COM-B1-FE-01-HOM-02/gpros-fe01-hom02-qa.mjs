/**
 * GRAF-COM-B1-FE-01-HOM-02 — roteiro CDP de homologação funcional integrada do
 * workspace de configuração comercial do item 3.
 *
 * Driver próprio (Node 22 + Chrome headless), sem dependência do projeto:
 *  - login real pela tela e backend de desenvolvimento real (`gpros-grafica-dev`,
 *    entrada única `http://127.0.0.1:8090`);
 *  - **nenhuma interceptação de resposta** (`Fetch.fulfillRequest` não é usado):
 *    todo status/corpo observado vem do Laravel; as chamadas negativas de
 *    `HOM-05`/`HOM-06` são HTTP direto pela `fetch` da própria página, com o
 *    token da sessão;
 *  - cada verificação carrega valor esperado e valor observado; o roteiro nunca
 *    afirma comportamento que não observou;
 *  - os ids de item, atributos e opções são **derivados de `CB1-E02`**, nunca
 *    escritos à mão, para que a expectativa não dependa do roteiro.
 *
 * Escritas funcionais produzidas (todas de configuração, nenhuma destrutiva):
 *  1 `POST /commercial/configurations` (criação, HOM-01)
 *  1 `PUT  /commercial/configurations/{id}` (HOM-03)
 *  1 `PUT  /commercial/configurations/{id}` (HOM-04)
 *  + 2 `PUT` e 1 `POST` negativos (422 esperados, HOM-05/HOM-06)
 *  + 2 sondas de método não suportado (405 esperados, HOM-06)
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9412
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fe01hom02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Item de homologação do ambiente de desenvolvimento (04.B digital). */
const TARGET_ITEM_ID = 3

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
  for (let attempt = 0; attempt < 160; attempt += 1) {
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
const checks = []
const screenshots = []
const consoleErrors = []
const requests = new Map()
const apiCalls = []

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

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const entry = {
      step: currentStep,
      method: request.method,
      path: request.url.replace(BASE_URL, ''),
      requestBody: request.postData ?? null,
      status: null,
      mime: null,
      rawBody: null,
      json: null,
    }
    requests.set(requestId, entry)

    if (/\/api\/v1\//.test(request.url)) apiCalls.push(entry)
    return
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response } = message.params
    const entry = requests.get(requestId)
    if (entry) {
      entry.status = response.status
      entry.mime = response.mimeType
    }
    return
  }

  if (message.method === 'Network.loadingFinished') {
    const { requestId } = message.params
    const entry = requests.get(requestId)
    if (!entry || entry.rawBody !== null) return

    // O corpo chega de forma assíncrona; o resumo final espera por ele.
    void send('Network.getResponseBody', { requestId }, sessionId)
      .then((body) => {
        const text = body.base64Encoded
          ? Buffer.from(body.body, 'base64').toString('utf8')
          : body.body
        entry.rawBody = text.slice(0, 6000)
        try {
          entry.json = JSON.parse(text)
        } catch {
          entry.json = null
        }
      })
      .catch(() => {
        entry.rawBody = ''
      })
    return
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      source: 'console.error',
      text: (message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 300),
    })
    return
  }

  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params.exceptionDetails ?? {}
    consoleErrors.push({
      step: currentStep,
      source: 'exception',
      text: (details.exception?.description ?? details.text ?? '').slice(0, 300),
    })
  }
})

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

async function waitUntil(expression, { timeout = 25000, interval = 200 } = {}) {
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

async function navigate(path, readyExpression, { settle = 900 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)

  const ready = await waitUntil(readyExpression)

  if (!ready) throw new Error(`tela não ficou pronta em ${path} [passo: ${currentStep}]`)

  await sleep(settle)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  screenshots.push(name)
  return name
}

function check(id, label, ok, expected, observed) {
  checks.push({ id, step: currentStep, label, ok: ok === true, expected, observed })
  return ok === true
}

/** Chamadas HTTP observadas para a superfície `commercial/configurations`. */
function configurationCalls() {
  return apiCalls.filter((call) => /commercial\/configurations/.test(call.path))
}

/** Escritas (método não seguro) na superfície de configurações. */
function configurationWrites() {
  return configurationCalls().filter((call) => call.method !== 'GET' && call.method !== 'HEAD')
}

/** Aguarda o corpo da resposta chegar ao driver (a leitura é assíncrona). */
async function waitForExchange(predicate, { timeout = 15000 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    const found = apiCalls.filter(predicate).filter((call) => call.status !== null && call.rawBody !== null)
    if (found.length > 0) return found[found.length - 1]
    await sleep(150)
  }

  return null
}

/** Aguarda uma **nova** troca (a partir de `fromIndex`) com corpo já lido. */
async function waitForNext(predicate, fromIndex, { timeout = 20000 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    const found = apiCalls.slice(fromIndex).filter(predicate)
      .filter((call) => call.status !== null && call.rawBody !== null)
    if (found.length > 0) return found[found.length - 1]
    await sleep(150)
  }

  return null
}

/** `fetch` autenticada na própria página (mesmo token da sessão do navegador). */
async function apiRequest(method, path, body) {
  const payload = body === undefined ? 'null' : JSON.stringify(JSON.stringify(body))

  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const init = {
      method: ${JSON.stringify(method)},
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json', 'Content-Type': 'application/json' },
    };
    const body = ${payload};
    if (body !== null) init.body = body;
    const res = await fetch(${JSON.stringify(BASE_URL)} + ${JSON.stringify(path)}, init);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { json = null; }
    return { status: res.status, json, text: text.slice(0, 1500) };
  })()`)
}

/** Troca o valor de um `<select>` controlado pelo React e devolve o valor lido. */
async function setSelect(controlId, value) {
  return evaluate(`(async () => {
    const el = document.querySelector('#${controlId}');
    if (!el) return { ok: false, reason: 'controle ausente', value: null, options: [] };
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 150));
    const target = document.querySelector('#${controlId}');
    return {
      ok: target.value === ${JSON.stringify(value)},
      value: target.value,
      options: Array.from(target.options).map((option) => option.value + '|' + option.textContent.trim()),
    };
  })()`)
}

async function clickSubmit() {
  return evaluate(`(async () => {
    const button = document.querySelector('form button[type="submit"]');
    if (!button) return { ok: false, reason: 'botão de envio ausente', label: null, disabled: null };
    const label = button.innerText.trim();
    const disabled = button.disabled;
    button.click();
    return { ok: true, label, disabled };
  })()`)
}



/** Estado observável do workspace (título, selo, campos, avisos, ações). */
async function readWorkspace() {
  return evaluate(`(() => {
    const clean = (value) => (value || '').replace(/\\s+/g, ' ').trim();
    const select = (id) => {
      const el = document.querySelector('#' + id);
      if (!el) return null;
      return {
        value: el.value,
        disabled: el.disabled,
        options: Array.from(el.options).map((o) => o.value + '|' + clean(o.textContent)),
      };
    };
    const readonly = Array.from(document.querySelectorAll('.form-group')).map((group) => {
      const label = group.querySelector('.form-label');
      const body = group.querySelector(':scope > div');
      if (!label || !body || group.querySelector('.form-select')) return null;
      return clean(label.textContent) + ' = ' + clean(body.textContent);
    }).filter(Boolean);
    const submit = document.querySelector('form button[type="submit"]');
    const h1 = document.querySelector('h1');
    const badge = document.querySelector('.form-card-header .badge');
    return {
      pathname: location.pathname,
      search: location.search,
      title: h1 ? clean(h1.innerText) : null,
      badge: badge ? clean(badge.innerText) : null,
      readonly,
      finishing: select(${JSON.stringify(FINISHING_CONTROL)}),
      lamination: select(${JSON.stringify(LAMINATION_CONTROL)}),
      width: document.querySelector('#configuration-width') ? document.querySelector('#configuration-width').value : null,
      height: document.querySelector('#configuration-height') ? document.querySelector('#configuration-height').value : null,
      submitLabel: submit ? clean(submit.innerText) : null,
      submitDisabled: submit ? submit.disabled : null,
      errors: Array.from(document.querySelectorAll('.form-error, .alert-danger')).map((el) => clean(el.textContent)),
      success: Array.from(document.querySelectorAll('.alert-success')).map((el) => clean(el.textContent)),
      warnings: Array.from(document.querySelectorAll('.alert-warning, .alert-info')).map((el) => clean(el.textContent)),
      destructiveActions: Array.from(document.querySelectorAll('button, a'))
        .map((el) => clean(el.innerText || el.getAttribute('aria-label')))
        .filter((label) => /excluir|arquivar|desativar|remover|apagar/i.test(label)),
      draftRows: document.querySelectorAll('table tbody tr').length,
      continueButtons: Array.from(document.querySelectorAll('[aria-label^="Continuar rascunho de configura"]'))
        .map((el) => el.getAttribute('aria-label')),
      text: clean(document.body.innerText).slice(0, 1500),
    };
  })()`)
}

// ---------------------------------------------------------------------------
// Login real pela tela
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

await navigate('/login', '!!document.querySelector("#email")', { settle: 1200 })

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

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
await sleep(3000)

const loginState = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  tokenPresent: await evaluate('!!localStorage.getItem("gpros_token")'),
  companyId: await evaluate('localStorage.getItem("gpros_company_id")'),
}

if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')

await screenshot('01-login-sessao.png')

// ---------------------------------------------------------------------------
// Estado inicial — item 3, atributos/opções (CB1-E02), versão fixada, permissões
// ---------------------------------------------------------------------------
currentStep = 'estado-inicial'
const optionsResponse = await apiRequest('GET', '/api/v1/commercial/configurations/options')
const permissionsResponse = await apiRequest('GET', '/api/v1/commercial/configurations/permissions')
const listBefore = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')

const optionsData = optionsResponse.json?.data ?? {}
const items = optionsData.items ?? []
const targetItem = items.find((entry) => Number(entry.id) === TARGET_ITEM_ID) ?? null
const targetAttributes = targetItem?.attributes ?? []

// O presenter de `CB1-E02` publica `attributes[].name` e `options[].value`
// (não há `code`): a expectativa é ancorada no nome/rótulo que a tela exibe.
const finishing = targetAttributes.find((entry) => entry.name === 'Acabamento') ?? null
const lamination = targetAttributes.find((entry) => entry.is_required === false) ?? null

const optionOf = (attr, value) => (attr?.options ?? []).find((entry) => entry.value === value) ?? null
const fosco = optionOf(finishing, 'Fosco')
const brilhante = optionOf(finishing, 'Brilhante')
const softTouch = optionOf(lamination, 'Soft Touch')

// Controles da tela são nomeados pelo id do atributo (§5.2 do FE-01).
const FINISHING_CONTROL = `configuration-choice-${finishing?.id ?? 0}`
const LAMINATION_CONTROL = `configuration-choice-${lamination?.id ?? 0}`

const initial = {
  optionsStatus: optionsResponse.status,
  permissionsStatus: permissionsResponse.status,
  permissions: permissionsResponse.json?.data ?? null,
  itemCount: items.length,
  item: targetItem ? {
    id: targetItem.id,
    code: targetItem.code,
    name: targetItem.name,
    unit_label: targetItem.unit_label,
    technical_sheet: targetItem.technical_sheet ?? null,
    attributes: (targetItem.attributes ?? []).map((entry) => ({
      id: entry.id,
      name: entry.name,
      is_required: entry.is_required,
      value_type: entry.value_type,
      position: entry.position,
      options: (entry.options ?? []).map((option) => ({ id: option.id, value: option.value, position: option.position })),
    })),
  } : null,
  listBeforeStatus: listBefore.status,
  listBeforeTotal: listBefore.json?.meta?.total ?? null,
  listBeforeIds: (listBefore.json?.data ?? []).map((row) => ({ id: row.id, item: row.catalog_item?.id ?? null, status: row.status })),
}

check('E-01', 'CB1-E02 responde 200 e traz o item 3 entre os itens configuráveis',
  optionsResponse.status === 200 && targetItem !== null,
  'status 200 e item 3 presente', { status: optionsResponse.status, itens: items.length, itemIds: items.map((entry) => entry.id) })

check('E-02', 'Atributo obrigatório Acabamento e atributo opcional Laminação existem no item 3',
  finishing !== null && lamination !== null && finishing.is_required === true && lamination.is_required === false,
  'Acabamento is_required=true, Laminação is_required=false',
  { acabamento: finishing && { id: finishing.id, is_required: finishing.is_required }, laminacao: lamination && { id: lamination.id, is_required: lamination.is_required } })

check('E-03', 'Opções de referência existem com os nomes esperados',
  fosco !== null && brilhante !== null && softTouch !== null,
  'Fosco, Brilhante e Soft Touch presentes',
  { fosco: fosco?.id ?? null, brilhante: brilhante?.id ?? null, softTouch: softTouch?.id ?? null })

const pinnedVersionId = targetItem?.technical_sheet?.version_id ?? null
const pinnedVersionLabel = targetItem?.technical_sheet?.version_label ?? null

check('E-04', 'Item 3 tem uma única versão ativa fixável (versão 35, v1)',
  Number(pinnedVersionId) === 35 && pinnedVersionLabel === 'v1',
  'version_id=35 e version_label=v1', { version_id: pinnedVersionId, version_label: pinnedVersionLabel, sheet: targetItem?.technical_sheet?.code ?? null })

const permissionKeys = Object.keys(initial.permissions ?? {}).sort()
check('E-05', 'Permissões do workspace são exatamente view/create/update (CB1-E01)',
  JSON.stringify(permissionKeys) === JSON.stringify(['create', 'update', 'view'])
    && initial.permissions.view === true && initial.permissions.create === true && initial.permissions.update === true,
  '["create","update","view"] todas true', initial.permissions)

check('E-06', 'Contagem inicial de configurações da empresa é zero',
  initial.listBeforeTotal === 0, 'meta.total = 0', { status: listBefore.status, total: initial.listBeforeTotal, ids: initial.listBeforeIds })


// ---------------------------------------------------------------------------
// HOM-01 — Configurar (catálogo) → rascunho persistido na empresa 2
// ---------------------------------------------------------------------------
currentStep = 'hom-01-catalogo'
await navigate('/catalogo', 'document.querySelectorAll("table tbody tr").length > 0', { settle: 1500 })

const catalogButtonLabel = `Configurar item ${targetItem?.name ?? ''}`
const catalogView = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('table tbody tr'));
  return {
    rows: rows.length,
    firstRowText: rows.length > 0 ? rows[0].innerText.replace(/\\s+/g, ' ').trim().slice(0, 160) : null,
    configurarButtons: Array.from(document.querySelectorAll('button'))
      .map((el) => el.getAttribute('aria-label'))
      .filter((label) => label && label.startsWith('Configurar item')),
  };
})()`)

check('H1-01', 'Catálogo exibe a ação "Configurar item" para o item 3',
  catalogView.configurarButtons.includes(catalogButtonLabel),
  catalogButtonLabel, catalogView)

await screenshot('02-catalogo-item3.png')

const clickedCatalog = await evaluate(`(() => {
  const label = ${JSON.stringify(catalogButtonLabel)};
  const button = Array.from(document.querySelectorAll('button'))
    .find((el) => el.getAttribute('aria-label') === label);
  if (!button) return false;
  button.click();
  return true;
})()`)

const createReady = await waitUntil(
  `location.pathname === '/configuracoes-comerciais/nova' && !!document.querySelector('#${FINISHING_CONTROL}')`,
  { timeout: 25000 },
)
await sleep(1200)

const createScreen = await readWorkspace()
const createQuery = new URLSearchParams(createScreen.search).get('item')

check('H1-02', 'Ação do catálogo abre o workspace em modo criação com o item 3 vinculado',
  clickedCatalog === true && createReady === true && createQuery === String(TARGET_ITEM_ID),
  `pathname=/configuracoes-comerciais/nova?item=${TARGET_ITEM_ID}`,
  { clicked: clickedCatalog, ready: createReady, pathname: createScreen.pathname, search: createScreen.search })

check('H1-03', 'Modo criação anuncia o item e o selo "Novo rascunho"',
  createScreen.title === `Configurar: ${targetItem?.name}` && createScreen.badge === 'Novo rascunho',
  { title: `Configurar: ${targetItem?.name}`, badge: 'Novo rascunho' },
  { title: createScreen.title, badge: createScreen.badge })

check('H1-04', 'Versão da ficha é fixada no servidor e exibida como v1',
  createScreen.readonly.some((line) => line.includes('Versão da ficha técnica = v1')),
  'Versão da ficha técnica = v1', createScreen.readonly)

const createOptionValues = (select) => (select?.options ?? []).map((entry) => entry.split('|')[0])

check('H1-05', 'Seletores de característica oferecem exatamente as opções publicadas por CB1-E02',
  JSON.stringify(createOptionValues(createScreen.finishing))
    === JSON.stringify(['', String(fosco?.id ?? ''), String(brilhante?.id ?? '')])
    && JSON.stringify(createOptionValues(createScreen.lamination))
      === JSON.stringify(['', String(softTouch?.id ?? '')]),
  {
    acabamento: ['', String(fosco?.id ?? ''), String(brilhante?.id ?? '')],
    laminacao: ['', String(softTouch?.id ?? '')],
  },
  { acabamento: createOptionValues(createScreen.finishing), laminacao: createOptionValues(createScreen.lamination) })

check('H1-06', 'Rascunho novo não oferece exclusão, arquivamento nem transição de situação',
  createScreen.destructiveActions.length === 0,
  'nenhuma ação destrutiva', createScreen.destructiveActions)

await screenshot('03-workspace-criacao.png')


const selectFosco = await setSelect(FINISHING_CONTROL, String(fosco?.id ?? ''))
check('H1-07', 'Seleção de Acabamento = Fosco reflete no controle',
  selectFosco.ok === true, String(fosco?.id ?? ''), selectFosco)

const writesBeforeCreate = configurationWrites().length
const submitCreate = await clickSubmit()

const created = await waitForExchange((call) => call.method === 'POST' && /commercial\/configurations$/.test(call.path))
const createBody = created?.json?.data ?? null
const configurationId = createBody?.id ?? null

const routedToDetail = await waitUntil(
  `location.pathname === '/configuracoes-comerciais/${configurationId ?? 0}' && !!document.querySelector('h1')`,
  { timeout: 25000 },
)
await sleep(1500)

const detailScreen = await readWorkspace()

check('H1-08', 'POST /commercial/configurations responde 201 e cria rascunho',
  created?.status === 201 && createBody?.status === 'draft',
  'status 201, data.status = draft',
  { status: created?.status ?? null, submitLabel: submitCreate.label, request: created?.requestBody ?? null })

check('H1-09', 'Criação pina a versão ativa 35 do item 3',
  Number(createBody?.technical_sheet?.version_id) === 35 && createBody?.catalog_item?.id === TARGET_ITEM_ID,
  'technical_sheet.version_id = 35 e catalog_item.id = 3',
  { technical_sheet: createBody?.technical_sheet ?? null, catalog_item: createBody?.catalog_item ?? null })

check('H1-10', 'Criação persiste exatamente uma escolha: Acabamento = Fosco',
  Array.isArray(createBody?.choices) && createBody.choices.length === 1
    && createBody.choices[0].catalog_item_attribute_id === finishing?.id
    && createBody.choices[0].option_id === fosco?.id,
  { quantidade: 1, atributo: finishing?.id, opcao: fosco?.id }, createBody?.choices ?? null)

check('H1-11', 'A tela passa para o detalhe da configuração criada',
  routedToDetail === true && detailScreen.pathname === `/configuracoes-comerciais/${configurationId}`
    && detailScreen.title === `Configuração #${configurationId}`,
  `pathname=/configuracoes-comerciais/${configurationId} e título "Configuração #${configurationId}"`,
  { routed: routedToDetail, pathname: detailScreen.pathname, title: detailScreen.title })

check('H1-12', 'A única escrita observada na criação foi o POST',
  configurationWrites().length === writesBeforeCreate + 1,
  writesBeforeCreate + 1,
  configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('04-hom01-rascunho-criado.png')


// ---------------------------------------------------------------------------
// HOM-02 — retomada por rota individual e lista de rascunhos (sem duplicata)
// ---------------------------------------------------------------------------
currentStep = 'hom-02-retomada'
await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1500 },
)

const resumed = await readWorkspace()
const detailExchange = await waitForExchange(
  (call) => call.method === 'GET' && call.path.endsWith(`/commercial/configurations/${configurationId}`),
)
const detailBody = detailExchange?.json?.data ?? null

check('H2-01', 'Rota individual /{id} recarrega a configuração criada (GET 200)',
  detailExchange?.status === 200 && detailBody?.id === configurationId,
  { status: 200, id: configurationId }, { status: detailExchange?.status ?? null, id: detailBody?.id ?? null })

check('H2-02', 'Retomada mostra a configuração em rascunho com a versão 35 pinada',
  resumed.badge === 'Rascunho'
    && Number(detailBody?.technical_sheet?.version_id) === 35
    && resumed.readonly.some((line) => line.includes('Versão da ficha técnica = v1')),
  { badge: 'Rascunho', version_id: 35 },
  { badge: resumed.badge, version_id: detailBody?.technical_sheet?.version_id ?? null, readonly: resumed.readonly })

check('H2-03', 'Retomada hidrata a escolha gravada (Acabamento = Fosco) sem escrever nada',
  resumed.finishing?.value === String(fosco?.id) && resumed.lamination?.value === '',
  { acabamento: String(fosco?.id ?? ''), laminacao: '' },
  { acabamento: resumed.finishing?.value ?? null, laminacao: resumed.lamination?.value ?? null })

const writesAfterResume = configurationWrites().length
check('H2-04', 'Abrir a configuração existente não produz escrita',
  writesAfterResume === 1 && configurationWrites()[0]?.method === 'POST',
  'somente o POST da criação', configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('05-hom02-retomada.png')

// A lista de rascunhos do item é o segundo caminho de retomada do FE-01.
await navigate(
  '/configuracoes-comerciais/nova?item=' + TARGET_ITEM_ID,
  `!!document.querySelector('[aria-label="Continuar rascunho de configuração ${configurationId}"]')`,
  { settle: 1200 },
)

const draftList = await readWorkspace()
const listAfterCreate = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')

check('H2-05', 'Lista de rascunhos do item 3 mostra exatamente uma configuração — a criada',
  draftList.continueButtons.includes(`Continuar rascunho de configuração ${configurationId}`)
    && draftList.continueButtons.length === 1,
  [`Continuar rascunho de configuração ${configurationId}`], draftList.continueButtons)

check('H2-06', 'Nenhuma configuração duplicada foi criada pela retomada',
  listAfterCreate.json?.meta?.total === 1
    && (listAfterCreate.json?.data ?? []).length === 1
    && listAfterCreate.json.data[0].id === configurationId,
  { total: 1, id: configurationId },
  { status: listAfterCreate.status, total: listAfterCreate.json?.meta?.total ?? null, ids: (listAfterCreate.json?.data ?? []).map((row) => row.id) })

await screenshot('06-hom02-lista-rascunhos.png')

const clickedContinue = await evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(`[aria-label="Continuar rascunho de configuração ${configurationId}"]`)});
  if (!el) return false;
  el.click();
  return true;
})()`)

const continued = await waitUntil(
  `location.pathname === '/configuracoes-comerciais/${configurationId}' && !!document.querySelector('#${FINISHING_CONTROL}')`,
  { timeout: 20000 },
)
await sleep(1200)

check('H2-07', '"Continuar rascunho" reabre a mesma configuração, sem criar outra',
  clickedContinue === true && continued === true
    && configurationWrites().length === 1,
  `pathname=/configuracoes-comerciais/${configurationId} e 1 escrita no total`,
  { clicked: clickedContinue, continued, pathname: await evaluate('location.pathname'), writes: configurationWrites().length })


/** Normaliza escolhas de payload/resposta para comparação estável por atributo. */
const normalizeChoices = (choices) => (Array.isArray(choices) ? choices : [])
  .map((choice) => ({
    attribute: Number(choice.catalog_item_attribute_id),
    option: choice.option_id === undefined || choice.option_id === null ? null : Number(choice.option_id),
  }))
  .sort((left, right) => left.attribute - right.attribute)

/** Extrai `choices` do corpo da requisição observada (JSON textual). */
const requestChoices = (call) => {
  if (!call?.requestBody) return null
  try {
    return normalizeChoices(JSON.parse(call.requestBody).choices)
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// HOM-03 — duas escolhas (Fosco + Soft Touch) → salvar → recarregar
// ---------------------------------------------------------------------------
currentStep = 'hom-03-duas-escolhas'
await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1400 },
)

const selectBefore3 = await setSelect(FINISHING_CONTROL, String(fosco?.id ?? ''))
const selectSoft = await setSelect(LAMINATION_CONTROL, String(softTouch?.id ?? ''))

check('H3-01', 'Os dois seletores aceitam Fosco e Soft Touch',
  selectBefore3.ok === true && selectSoft.ok === true,
  { acabamento: String(fosco?.id ?? ''), laminacao: String(softTouch?.id ?? '') },
  { acabamento: selectBefore3.value, laminacao: selectSoft.value })

const mark3 = apiCalls.length
const submit3 = await clickSubmit()
const saved3 = await waitForNext(
  (call) => call.method === 'PUT' && call.path.endsWith(`/commercial/configurations/${configurationId}`),
  mark3,
)
const saveBody3 = saved3?.json?.data ?? null
const savedAlert3 = await waitUntil('Array.from(document.querySelectorAll(".alert-success")).length > 0', { timeout: 12000 })
await sleep(600)

const expectedTwo = normalizeChoices([
  { catalog_item_attribute_id: finishing?.id, option_id: fosco?.id },
  { catalog_item_attribute_id: lamination?.id, option_id: softTouch?.id },
])

check('H3-02', 'PUT substitutivo responde 200 e devolve as duas escolhas',
  saved3?.status === 200 && JSON.stringify(normalizeChoices(saveBody3?.choices)) === JSON.stringify(expectedTwo),
  { status: 200, choices: expectedTwo },
  { status: saved3?.status ?? null, submit: submit3.label, choices: normalizeChoices(saveBody3?.choices) })

check('H3-03', 'O corpo enviado pela tela é substitutivo e contém apenas as duas escolhas',
  JSON.stringify(requestChoices(saved3)) === JSON.stringify(expectedTwo),
  expectedTwo, requestChoices(saved3))

check('H3-04', 'A tela confirma a gravação ao usuário',
  savedAlert3 === true, 'alerta de sucesso visível',
  { visible: savedAlert3, text: (await readWorkspace()).success })

check('H3-05', 'Salvar não altera a versão pinada nem a situação do rascunho',
  Number(saveBody3?.technical_sheet?.version_id) === 35 && saveBody3?.status === 'draft',
  { version_id: 35, status: 'draft' },
  { version_id: saveBody3?.technical_sheet?.version_id ?? null, status: saveBody3?.status ?? null })

await screenshot('07-hom03-salvo.png')

// Recarga completa (F5) — a persistência tem de vir do servidor, não do estado React.
await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1500 },
)
const reloaded3 = await readWorkspace()
const detailAfter3 = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)
const detailAfter3Choices = normalizeChoices(detailAfter3.json?.data?.choices)

check('H3-06', 'Após recarregar, os dois seletores voltam com as escolhas gravadas',
  reloaded3.finishing?.value === String(fosco?.id) && reloaded3.lamination?.value === String(softTouch?.id),
  { acabamento: String(fosco?.id ?? ''), laminacao: String(softTouch?.id ?? '') },
  { acabamento: reloaded3.finishing?.value ?? null, laminacao: reloaded3.lamination?.value ?? null })

check('H3-07', 'A API confirma exatamente duas escolhas persistidas (sem resíduo)',
  detailAfter3.status === 200 && JSON.stringify(detailAfter3Choices) === JSON.stringify(expectedTwo),
  expectedTwo, { status: detailAfter3.status, choices: detailAfter3Choices })

await screenshot('08-hom03-apos-recarga.png')


// ---------------------------------------------------------------------------
// HOM-04 — edição substitutiva: Fosco → Brilhante e remoção de Laminação
// ---------------------------------------------------------------------------
currentStep = 'hom-04-edicao-substitutiva'
const selectBrilhante = await setSelect(FINISHING_CONTROL, String(brilhante?.id ?? ''))
const clearLamination = await setSelect(LAMINATION_CONTROL, '')

check('H4-01', 'A tela aceita trocar Acabamento para Brilhante e limpar Laminação',
  selectBrilhante.ok === true && clearLamination.ok === true && clearLamination.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: selectBrilhante.value, laminacao: clearLamination.value })

const writesBefore4 = configurationWrites().length
const mark4 = apiCalls.length
await clickSubmit()
const saved4 = await waitForNext(
  (call) => call.method === 'PUT' && call.path.endsWith(`/commercial/configurations/${configurationId}`),
  mark4,
)
const saveBody4 = saved4?.json?.data ?? null
await waitUntil('Array.from(document.querySelectorAll(".alert-success")).length > 0', { timeout: 12000 })
await sleep(600)

const expectedOne = normalizeChoices([{ catalog_item_attribute_id: finishing?.id, option_id: brilhante?.id }])

check('H4-02', 'PUT substitutivo responde 200 e devolve só Acabamento = Brilhante',
  saved4?.status === 200 && JSON.stringify(normalizeChoices(saveBody4?.choices)) === JSON.stringify(expectedOne),
  { status: 200, choices: expectedOne },
  { status: saved4?.status ?? null, choices: normalizeChoices(saveBody4?.choices) })

check('H4-03', 'A escolha removida (Laminação) desaparece do corpo enviado',
  JSON.stringify(requestChoices(saved4)) === JSON.stringify(expectedOne),
  expectedOne, requestChoices(saved4))

check('H4-04', 'Versão 35 permanece pinada e o rascunho não é arquivado pela edição',
  Number(saveBody4?.technical_sheet?.version_id) === 35
    && saveBody4?.status === 'draft'
    && saveBody4?.archived_at === null,
  { version_id: 35, status: 'draft', archived_at: null },
  { version_id: saveBody4?.technical_sheet?.version_id ?? null, status: saveBody4?.status ?? null, archived_at: saveBody4?.archived_at ?? null })

check('H4-05', 'A edição gerou exatamente uma escrita (um PUT)',
  configurationWrites().length === writesBefore4 + 1,
  writesBefore4 + 1,
  configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('09-hom04-salvo.png')

await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1500 },
)
const reloaded4 = await readWorkspace()
const detailAfter4 = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)
const listAfter4 = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')
const choicesAfter4 = normalizeChoices(detailAfter4.json?.data?.choices)

check('H4-06', 'Após recarregar, Acabamento = Brilhante e Laminação vazia',
  reloaded4.finishing?.value === String(brilhante?.id) && reloaded4.lamination?.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: reloaded4.finishing?.value ?? null, laminacao: reloaded4.lamination?.value ?? null })

check('H4-07', 'O servidor guarda uma única escolha — a removida não sobrevive',
  JSON.stringify(choicesAfter4) === JSON.stringify(expectedOne),
  expectedOne, choicesAfter4)

check('H4-08', 'A edição não duplicou a configuração nem criou outra',
  listAfter4.json?.meta?.total === 1 && (listAfter4.json?.data ?? []).length === 1
    && listAfter4.json.data[0].id === configurationId,
  { total: 1, id: configurationId },
  { total: listAfter4.json?.meta?.total ?? null, ids: (listAfter4.json?.data ?? []).map((row) => row.id) })

await screenshot('10-hom04-apos-recarga.png')


// ---------------------------------------------------------------------------
// HOM-05 — escolha inválida: proteção da UI × validação do backend
// ---------------------------------------------------------------------------
currentStep = 'hom-05-ui-sem-escolha-obrigatoria'
const clearRequired = await setSelect(FINISHING_CONTROL, '')
const writesBefore5 = configurationWrites().length
await clickSubmit()
const uiBlocked = await waitUntil(
  'Array.from(document.querySelectorAll(".form-error, .alert-danger")).some((el) => /Selecione uma opção para Acabamento/.test(el.textContent))',
  { timeout: 8000 },
)
await sleep(600)
const uiMessages = await readWorkspace()

check('H5-01', 'UI bloqueia o envio sem a escolha obrigatória e explica o campo',
  clearRequired.ok === true && uiBlocked === true,
  'mensagem "Selecione uma opção para Acabamento."',
  { cleared: clearRequired.value, blocked: uiBlocked, errors: uiMessages.errors })

check('H5-02', 'Bloqueio da UI não chega ao servidor: nenhuma requisição de escrita',
  configurationWrites().length === writesBefore5,
  writesBefore5, configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('11-hom05-protecao-ui.png')

// A validação do backend é exercitada por HTTP direto, sem passar pela tela.
currentStep = 'hom-05-backend'
const foreignOptionPut = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: softTouch?.id }],
})

check('H5-03', 'Backend recusa opção de outro atributo com 422 choice_foreign_option',
  foreignOptionPut.status === 422 && foreignOptionPut.json?.code === 'configuration.choice_foreign_option',
  { status: 422, code: 'configuration.choice_foreign_option' },
  { status: foreignOptionPut.status, code: foreignOptionPut.json?.code ?? null, body: foreignOptionPut.json ?? foreignOptionPut.text })

const orphanOptionPut = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: 999999 }],
})

check('H5-04', 'Backend recusa opção inexistente com 422 choice_foreign_option',
  orphanOptionPut.status === 422 && orphanOptionPut.json?.code === 'configuration.choice_foreign_option',
  { status: 422, code: 'configuration.choice_foreign_option' },
  { status: orphanOptionPut.status, code: orphanOptionPut.json?.code ?? null })

const emptyChoicesPut = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [],
})

check('H5-05', 'Backend recusa remover a escolha obrigatória com 422 required_choice_missing',
  emptyChoicesPut.status === 422 && emptyChoicesPut.json?.code === 'configuration.required_choice_missing',
  { status: 422, code: 'configuration.required_choice_missing' },
  { status: emptyChoicesPut.status, code: emptyChoicesPut.json?.code ?? null, body: emptyChoicesPut.json ?? emptyChoicesPut.text })

const foreignAttributePut = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: 999999, option_id: fosco?.id }],
})

check('H5-06', 'Backend recusa atributo que não pertence ao item com 422 choice_foreign_attribute',
  foreignAttributePut.status === 422 && foreignAttributePut.json?.code === 'configuration.choice_foreign_attribute',
  { status: 422, code: 'configuration.choice_foreign_attribute' },
  { status: foreignAttributePut.status, code: foreignAttributePut.json?.code ?? null })

const stateAfter5 = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)
const listAfter5 = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')

check('H5-07', 'As quatro recusas não alteraram a configuração persistida',
  stateAfter5.status === 200
    && JSON.stringify(normalizeChoices(stateAfter5.json?.data?.choices)) === JSON.stringify(expectedOne)
    && stateAfter5.json?.data?.status === 'draft'
    && Number(stateAfter5.json?.data?.technical_sheet?.version_id) === 35,
  { choices: expectedOne, status: 'draft', version_id: 35 },
  { status: stateAfter5.status, choices: normalizeChoices(stateAfter5.json?.data?.choices), situacao: stateAfter5.json?.data?.status ?? null })

check('H5-08', 'As recusas não criaram configuração adicional',
  listAfter5.json?.meta?.total === 1, 1, listAfter5.json?.meta?.total ?? null)

await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1400 },
)
const restored5 = await readWorkspace()
check('H5-09', 'A tela volta ao estado gravado depois das recusas',
  restored5.finishing?.value === String(brilhante?.id) && restored5.lamination?.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: restored5.finishing?.value ?? null, laminacao: restored5.lamination?.value ?? null })

await screenshot('12-hom05-estado-preservado.png')


// ---------------------------------------------------------------------------
// HOM-06 — controles negativos de contrato e higiene da sessão
// ---------------------------------------------------------------------------
currentStep = 'hom-06-controles-negativos'
const detailScreen6 = await readWorkspace()
const listFinal = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')
const finalRows = listFinal.json?.data ?? []

check('H6-01', 'Contrato de permissões não expõe exclusão (só view/create/update)',
  permissionsResponse.status === 200
    && Object.keys(permissionsResponse.json?.data ?? {}).sort().join(',') === 'create,update,view',
  'create,update,view', permissionsResponse.json?.data ?? null)

const postWithoutItem = await apiRequest('POST', '/api/v1/commercial/configurations', {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: fosco?.id }],
})

check('H6-02', 'Não existe configuração sem item: POST sem catalog_item_id é recusado',
  postWithoutItem.status === 422 || postWithoutItem.status === 404,
  '422/404 com erro de item não informado',
  { status: postWithoutItem.status, code: postWithoutItem.json?.code ?? null, message: postWithoutItem.json?.message ?? null })

const postForeignItem = await apiRequest('POST', '/api/v1/commercial/configurations', {
  catalog_item_id: 999999,
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: fosco?.id }],
})

check('H6-03', 'Item inexistente/estrangeiro é recusado sem criar registro',
  postForeignItem.status === 404 && postForeignItem.json?.code === 'configuration.item_not_found',
  { status: 404, code: 'configuration.item_not_found' },
  { status: postForeignItem.status, code: postForeignItem.json?.code ?? null })

const patchProbe = await apiRequest('PATCH', `/api/v1/commercial/configurations/${configurationId}`, { status: 'ready' })
check('H6-04', 'Não há rota de transição de situação (PATCH → 405)',
  patchProbe.status === 405, 405, { status: patchProbe.status, body: patchProbe.text.slice(0, 200) })

const deleteProbe = await apiRequest('DELETE', `/api/v1/commercial/configurations/${configurationId}`)
check('H6-05', 'Não há rota de exclusão (DELETE → 405)',
  deleteProbe.status === 405, 405, { status: deleteProbe.status, body: deleteProbe.text.slice(0, 200) })

const showProbe = await apiRequest('GET', '/api/v1/commercial/configurations/999999')
check('H6-06', 'Configuração inexistente/estrangeira responde 404 configuration.not_found',
  showProbe.status === 404 && showProbe.json?.code === 'configuration.not_found',
  { status: 404, code: 'configuration.not_found' },
  { status: showProbe.status, code: showProbe.json?.code ?? null })

check('H6-07', 'Nenhuma configuração global/desvinculada: todas as linhas apontam o item 3',
  finalRows.length === 1 && finalRows.every((row) => row.catalog_item?.id === TARGET_ITEM_ID),
  '1 linha com catalog_item.id = 3',
  finalRows.map((row) => ({ id: row.id, item: row.catalog_item?.id ?? null })))

check('H6-08', 'A tela de detalhe não oferece exclusão/arquivamento',
  detailScreen6.destructiveActions.length === 0, 'nenhuma ação destrutiva', detailScreen6.destructiveActions)

check('H6-09', 'Sessão não registrou erro de console nem exceção',
  consoleErrors.length === 0, 'consoleErrors = 0', consoleErrors)

const expectedWrites = [
  { method: 'POST', suffix: '', status: 201 },
  { method: 'PUT', suffix: `/${configurationId}`, status: 200 },
  { method: 'PUT', suffix: `/${configurationId}`, status: 200 },
  { method: 'PUT', suffix: `/${configurationId}`, status: 422 },
  { method: 'PUT', suffix: `/${configurationId}`, status: 422 },
  { method: 'PUT', suffix: `/${configurationId}`, status: 422 },
  { method: 'PUT', suffix: `/${configurationId}`, status: 422 },
  { method: 'POST', suffix: '', status: 422 },
  { method: 'POST', suffix: '', status: 404 },
  { method: 'PATCH', suffix: `/${configurationId}`, status: 405 },
  { method: 'DELETE', suffix: `/${configurationId}`, status: 405 },
]

const observedWrites = configurationWrites().map((call) => ({
  method: call.method,
  suffix: call.path.replace('/api/v1/commercial/configurations', ''),
  status: call.status,
}))

const unexpectedWrites = observedWrites.filter((call, index) => {
  const expected = expectedWrites[index]
  return !expected || expected.method !== call.method || expected.suffix !== call.suffix || expected.status !== call.status
})

check('H6-10', 'Toda escrita observada é a esperada pelo roteiro (nada de escrita indevida)',
  unexpectedWrites.length === 0 && observedWrites.length === expectedWrites.length,
  expectedWrites, { observed: observedWrites, unexpected: unexpectedWrites })

const stateFinal = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)

await screenshot('13-hom06-estado-final.png')


// ---------------------------------------------------------------------------
// Resumo e evidência
// ---------------------------------------------------------------------------
const failures = checks.filter((entry) => entry.ok === false)
const summary = {
  spec: 'GRAF-COM-B1-FE-01-HOM-02',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  environment: {
    composeProject: 'gpros-grafica-dev',
    backendContainer: 'gpros_grafica_dev_backend',
    frontendContainer: 'gpros_grafica_dev_frontend',
    mysqlContainer: 'gpros_grafica_dev_mysql',
  },
  viewport: { width: 1600, height: 1000 },
  login: loginState,
  initialState: initial,
  configurationId,
  finalState: {
    status: stateFinal.json?.data?.status ?? null,
    versionId: stateFinal.json?.data?.technical_sheet?.version_id ?? null,
    choices: normalizeChoices(stateFinal.json?.data?.choices),
    archivedAt: stateFinal.json?.data?.archived_at ?? null,
    listTotal: listAfter5.json?.meta?.total ?? null,
  },
  totals: {
    checks: checks.length,
    passed: checks.length - failures.length,
    failed: failures.length,
    apiCalls: apiCalls.length,
    configurationCalls: configurationCalls().length,
    writes: configurationWrites().length,
    consoleErrors: consoleErrors.length,
  },
  checks,
  failures,
  screenshots,
  consoleErrors,
  apiCalls: apiCalls.map((call) => ({
    step: call.step,
    method: call.method,
    path: call.path,
    status: call.status,
    // Higiene de evidência: o corpo do `POST /auth/login` carrega a senha em
    // texto puro; ela nunca vai para o JSON versionado.
    requestBody: String(call.requestBody ?? '').replace(/("password"\s*:\s*")[^"]*(")/g, '$1***$2'),
    response: call.rawBody ? call.rawBody.slice(0, 1200) : null,
  })),
}

writeFileSync(join(OUT_DIR, 'hom02-qa.json'), JSON.stringify(summary, null, 2) + '\n')

console.log(JSON.stringify({
  checks: summary.totals,
  failures: failures.map((entry) => ({ id: entry.id, label: entry.label, expected: entry.expected, observed: entry.observed })),
  configurationId,
  finalState: summary.finalState,
}, null, 2))

// Encerra o navegador pelo CDP (`Browser.close`) antes do kill do processo
// pai: no macOS o Chrome destaca o processo real e continuaria escutando a
// porta de depuração, contaminando a próxima execução. Ajuste de instrumento
// aplicado após a execução da R0 (não altera nenhum cenário; a R0 foi
// substituída pela reexecução corretiva `gpros-fe01-hom02-qa-r1.mjs`).
try {
  await Promise.race([send('Browser.close'), sleep(1000)])
} catch {
  /* navegador já fechando */
}

try {
  socket.close()
} catch {
  /* já fechado */
}

chrome.kill('SIGTERM')
await sleep(500)

process.exit(failures.length === 0 ? 0 : 1)

