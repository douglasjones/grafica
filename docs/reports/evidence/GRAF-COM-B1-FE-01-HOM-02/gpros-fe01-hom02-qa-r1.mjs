/**
 * GRAF-COM-B1-FE-01-HOM-02 — **R1: reexecução corretiva** do roteiro de
 * homologação funcional integrada do workspace de configuração comercial do
 * item 3.
 *
 * Motivo da reexecução: a rodada R0 (`hom02-qa.json`) executou os 6 cenários,
 * mas **3 asserções falharam por defeito do próprio instrumento**, não do
 * produto:
 *  - `H1-05` comparava o **rótulo** de cada `<option>` (`190|Fosco`) com o nome
 *    puro (`Fosco`) → passou a comparar o **valor** das opções;
 *  - `H4-02`/`H4-03` liam a primeira `PUT` já registrada (a do `HOM-03`) porque
 *    `waitForExchange` devolvia a troca **anterior** ainda válida → passou a
 *    usar `waitForNext`, que só aceita trocas ocorridas **depois** do clique.
 * O produto, na R0, terminou no estado certo (versão 35, uma única escolha
 * `Brilhante`): as asserções `H4-06…H4-08` já o provavam.
 *
 * Esta rodada **não cria** configuração: opera a configuração já criada pela R0
 * e reaproveita o item de homologação, para não duplicar dado de homologação.
 * Toda escrita continua sendo escrita de configuração (nenhuma destrutiva).
 *
 * **R2** (sufixo de artefato por `HOM02_ROUND`): corrige os **3 defeitos de
 * instrumento** que a R1 ainda carregava, todos provados do lado do produto:
 *  - `H2-01R` esperava o título do modo **criação** (`Configurar: <item>`) numa
 *    tela de **edição**, cujo `h1` é `Configuração #<id>`
 *    (`ItemConfigurationWorkspace.tsx:438`); a asserção passou a exigir o
 *    título correto **e** o item vinculado vindo do payload;
 *  - `H6-02R` comparava `json.code === null` com a chave **ausente**
 *    (`undefined`) numa recusa de `FormRequest` (422 sem `code`);
 *  - `ISO-04` supunha 5 itens em `/options`, mas `catalog_items` tem 5 linhas e
 *    o item 1 é `inactive` — `ItemConfigurationOptionsService:53` filtra
 *    `status = active`. A expectativa passou a ser derivada de
 *    `GET /api/v1/catalog/items` (oráculo independente), não escrita à mão.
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
 * Escritas funcionais produzidas nesta rodada:
 *  - `HOM-03-R` (preparação da reexecução): 1 `PUT` com Fosco + Soft Touch;
 *  - `HOM-04-R` (edição substitutiva): 1 `PUT` com Brilhante e sem Laminação;
 *  - `HOM-05-R`/`HOM-06-R`: 5 `POST`/`PUT` negativos (422/404 esperados) e
 *    2 sondas de método não suportado (405 esperados).
 * Estado final idêntico ao que a R0 deixou persistido.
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

/**
 * Rodada desta execução. Os artefatos levam o sufixo (`HOM02_ROUND=r2` →
 * `hom02-qa-r2.json`, `…-r2.png`), de modo que cada rodada fica preservada
 * como evidência e nenhuma sobrescreve a anterior.
 */
const ROUND = process.env.HOM02_ROUND ?? 'r1'
const ROUND_LABEL = process.env.HOM02_ROUND_LABEL
  ?? 'R1 (reexecução corretiva dos 3 defeitos de instrumento da R0)'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

// Um Chrome de execução anterior pode continuar escutando a porta de
// depuração (no macOS o processo real é destacado do `chrome.kill`). Ele
// contaminaria esta sessão: a primeira tentativa da R1 conectou no navegador
// antigo e nunca chegou a autenticar. Antes de subir o nosso, fechamos o
// resíduo pelo próprio CDP (`Browser.close`).
async function closeStaleChrome() {
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
    if (!response.ok) return false

    const { webSocketDebuggerUrl } = await response.json()
    const stale = new WebSocket(webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      stale.addEventListener('open', resolve, { once: true })
      stale.addEventListener('error', reject, { once: true })
    })
    stale.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
    await pause(1500)
    try {
      stale.close()
    } catch {
      /* já fechado */
    }

    return true
  } catch {
    return false
  }
}

const staleChromeClosed = await closeStaleChrome()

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

// Falha de roteiro também precisa fechar o navegador: sem isto o Chrome fica
// escutando a porta e a próxima execução se conecta no navegador errado.
async function shutdownBrowser() {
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
}

process.on('unhandledRejection', async (error) => {
  console.error(error)
  await shutdownBrowser()
  process.exit(1)
})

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
  // Nome sempre com o sufixo da rodada (o mesmo arquivo pode ser gerado por
  // R0/R1/R2 sem que uma rodada sobrescreva a evidência da outra).
  const finalName = name.replace(/-r\d+\.png$/, '.png').replace(/\.png$/, `-${ROUND}.png`)
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, finalName), Buffer.from(shot.data, 'base64'))
  screenshots.push(finalName)
  return finalName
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
async function apiRequest(method, path, body, extraHeaders) {
  const payload = body === undefined ? 'null' : JSON.stringify(JSON.stringify(body))
  const headers = JSON.stringify(extraHeaders ?? {})

  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const init = {
      method: ${JSON.stringify(method)},
      headers: Object.assign(
        { Authorization: 'Bearer ' + token, Accept: 'application/json', 'Content-Type': 'application/json' },
        ${headers},
      ),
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

await navigate('/login', '!!document.querySelector("#email") && document.readyState === "complete"', { settle: 1500 })

// Preenchimento com **leitura de volta**. O formulário é controlado pelo React
// e, se o evento de `input` chegar antes da hidratação terminar, o estado do
// componente continua vazio e a tela volta a limpar o campo. Foi exatamente o
// que ocorreu na primeira tentativa da R1: `POST /api/v1/auth/login` com
// `email: ""` → `422 "Credenciais inválidas"` e o roteiro abortava por não sair
// de `/login`. O laço abaixo só segue adiante quando os dois campos
// **persistem** preenchidos depois de um intervalo de render.
const fillLogin = () => evaluate(`(() => {
  const setValue = (selector, value) => {
    const el = document.querySelector(selector);
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  const emailOk = setValue('#email', ${JSON.stringify(email)});
  const passwordOk = setValue('#password', ${JSON.stringify(password)});
  return {
    emailOk,
    passwordOk,
    email: document.querySelector('#email') ? document.querySelector('#email').value : null,
    passwordLength: document.querySelector('#password') ? document.querySelector('#password').value.length : -1,
  };
})()`)

let fillState = null
for (let attempt = 1; attempt <= 25; attempt += 1) {
  fillState = await fillLogin()
  await sleep(220)
  const after = await evaluate(`({
    email: document.querySelector('#email') ? document.querySelector('#email').value : null,
    passwordLength: document.querySelector('#password') ? document.querySelector('#password').value.length : -1,
  })`)
  fillState = { ...fillState, persisted: after, attempts: attempt }

  if (after.email === email && after.passwordLength === password.length) break
}

await evaluate(`(() => {
  const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]');
  if (submit) submit.click();
  return true;
})()`)

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
await sleep(3000)

const redactPassword = (body) => (typeof body === 'string'
  ? body.replace(/("password"\s*:\s*")[^"]*(")/g, '$1***$2')
  : body)

const loginState = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  tokenPresent: await evaluate('!!localStorage.getItem("gpros_token")'),
  companyId: await evaluate('localStorage.getItem("gpros_company_id")'),
  fill: fillState,
  loginRequests: apiCalls
    .filter((call) => call.path.includes('/auth/login'))
    .map((call) => ({ method: call.method, status: call.status, requestBody: redactPassword(call.requestBody) })),
}

if (!loggedIn) {
  // Diagnóstico obrigatório: sem isto a falha de login seria relatada sem
  // valor observado (o roteiro não pode afirmar o que não viu).
  const diag = await evaluate(`(() => ({
    pathname: location.pathname,
    text: (document.body.innerText || '').replace(/\\s+/g, ' ').slice(0, 600),
    alerts: Array.from(document.querySelectorAll('.alert-danger, .alert-warning, .alert-error, [role="alert"]'))
      .map((el) => (el.innerText || '').replace(/\\s+/g, ' ').trim()),
    emailValue: document.querySelector('#email') ? document.querySelector('#email').value : null,
    passwordLength: document.querySelector('#password') ? document.querySelector('#password').value.length : 0,
    tokenPresent: !!localStorage.getItem('gpros_token'),
    overlayText: Array.from(document.querySelectorAll('.loading-overlay, [class*="transition"]'))
      .map((el) => (el.innerText || '').replace(/\\s+/g, ' ').trim()).filter(Boolean).slice(0, 3),
  }))()`)
  const loginCalls = apiCalls
    .filter((call) => /\/auth\/(login|me)|\/me\/modules/.test(call.path))
    .map((call) => ({ method: call.method, path: call.path, status: call.status }))

  try {
    await screenshot('00-login-falha-r1.png')
  } catch {
    /* captura é diagnóstico, não bloqueia */
  }

  throw new Error(`login não concluiu: roteiro abortado ${JSON.stringify({ diag, loginCalls })}`)
}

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

// R1 não cria configuração: adota a que a R0 criou (item 3), para não duplicar
// dado de homologação. A contagem é **registrada** como linha de base e o
// roteiro exige que exista exatamente uma configuração viva do item 3.
const baselineRows = initial.listBeforeIds ?? []
const configurationId = baselineRows[0]?.id ?? null

check('E-06', 'Linha de base da R1: exatamente uma configuração viva do item 3 (criada na R0)',
  initial.listBeforeTotal === 1
    && baselineRows.length === 1
    && baselineRows[0].item === TARGET_ITEM_ID
    && baselineRows[0].status === 'draft',
  { total: 1, item: TARGET_ITEM_ID, status: 'draft' },
  { status: listBefore.status, total: initial.listBeforeTotal, ids: baselineRows })

check('E-07', 'A configuração adotada é legível por id (sem 404)',
  configurationId !== null,
  'configurationId resolvido da listagem', { configurationId })

if (configurationId === null) {
  throw new Error('nenhuma configuração de item 3 para reexecutar: roteiro abortado')
}

// ---------------------------------------------------------------------------
// Normalização de escolhas (mesma forma usada pela API: atributo → opção)
// ---------------------------------------------------------------------------
const normalizeChoices = (list) => (list ?? [])
  .map((entry) => ({
    attribute: Number(entry.catalog_item_attribute_id ?? entry.attribute_id ?? 0),
    option: Number(entry.option_id ?? 0),
  }))
  .sort((a, b) => a.attribute - b.attribute)

const requestChoices = (call) => {
  if (!call?.requestBody) return []
  try {
    return normalizeChoices(JSON.parse(call.requestBody).choices)
  } catch {
    return []
  }
}

// ---------------------------------------------------------------------------
// H1-05R — seletores do modo criação oferecem exatamente as opções de CB1-E02
// (verificação somente de leitura: a tela é aberta e abandonada sem salvar)
// ---------------------------------------------------------------------------
currentStep = 'hom-01-releitura-seletores'
const writesBeforeReadingCreate = configurationWrites().length

await navigate(
  `/configuracoes-comerciais/nova?item=${TARGET_ITEM_ID}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1500 },
)

const createScreenR1 = await readWorkspace()
const optionValues = (select) => (select?.options ?? []).map((entry) => entry.split('|')[0])

check('H1-05R', 'Seletores oferecem exatamente as opções publicadas por CB1-E02 (comparação por valor)',
  JSON.stringify(optionValues(createScreenR1.finishing))
    === JSON.stringify(['', String(fosco?.id ?? ''), String(brilhante?.id ?? '')])
    && JSON.stringify(optionValues(createScreenR1.lamination))
      === JSON.stringify(['', String(softTouch?.id ?? '')]),
  {
    acabamento: ['', String(fosco?.id ?? ''), String(brilhante?.id ?? '')],
    laminacao: ['', String(softTouch?.id ?? '')],
  },
  { acabamento: optionValues(createScreenR1.finishing), laminacao: optionValues(createScreenR1.lamination) })

check('H1-06R', 'Abrir o modo criação sem enviar não escreve nada',
  configurationWrites().length === writesBeforeReadingCreate,
  writesBeforeReadingCreate,
  configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('14-hom01-releitura-seletores.png')

// ---------------------------------------------------------------------------
// HOM-02R — retomada da configuração existente pelo detalhe
// ---------------------------------------------------------------------------
currentStep = 'hom-02-retomada'
await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1600 },
)

const detailR1 = await readWorkspace()
const detailPayload = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)
const detailItemName = detailPayload.json?.data?.catalog_item?.name ?? null

// `ItemConfigurationWorkspace.tsx:438` — no modo **edição** o `h1` é
// `Configuração #<id>`; o nome do item aparece no corpo do formulário e no
// payload, não no título. A expectativa anterior (`Configurar: <item>`) era a
// do modo **criação** e por isso falhava por defeito do instrumento.
check('H2-01R', 'O detalhe abre a configuração existente com o título da edição, o selo de rascunho e o item vinculado',
  detailR1.pathname === `/configuracoes-comerciais/${configurationId}`
    && detailR1.title === `Configuração #${configurationId}`
    && detailR1.badge === 'Rascunho'
    && detailItemName === (targetItem?.name ?? null),
  {
    pathname: `/configuracoes-comerciais/${configurationId}`,
    title: `Configuração #${configurationId}`,
    badge: 'Rascunho',
    item: targetItem?.name ?? null,
  },
  {
    pathname: detailR1.pathname,
    title: detailR1.title,
    badge: detailR1.badge,
    item: detailItemName,
  })

check('H2-02R', 'Versão da ficha continua pinada em v1 (versão 35) e em somente leitura',
  detailR1.readonly.some((line) => line.includes('Versão da ficha técnica = v1'))
    && Number(detailPayload.json?.data?.technical_sheet?.version_id) === 35,
  { texto: 'Versão da ficha técnica = v1', version_id: 35 },
  { readonly: detailR1.readonly, version_id: detailPayload.json?.data?.technical_sheet?.version_id ?? null })

check('H2-03R', 'Os seletores refletem o estado persistido pela R0 (Brilhante, sem Laminação)',
  detailR1.finishing?.value === String(brilhante?.id ?? '') && detailR1.lamination?.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: detailR1.finishing?.value ?? null, laminacao: detailR1.lamination?.value ?? null })

check('H2-04R', 'O detalhe não oferece exclusão, arquivamento nem transição de situação',
  detailR1.destructiveActions.length === 0, 'nenhuma ação destrutiva', detailR1.destructiveActions)

await screenshot('15-hom02-retomada-r1.png')


// ---------------------------------------------------------------------------
// HOM-03R — gravação substitutiva das duas escolhas (prepara a reexecução)
// ---------------------------------------------------------------------------
currentStep = 'hom-03-gravacao-substitutiva'
const selectFoscoR1 = await setSelect(FINISHING_CONTROL, String(fosco?.id ?? ''))
const selectSoftR1 = await setSelect(LAMINATION_CONTROL, String(softTouch?.id ?? ''))

check('H3-01R', 'Os dois seletores aceitam Fosco e Soft Touch',
  selectFoscoR1.ok === true && selectSoftR1.ok === true,
  { acabamento: String(fosco?.id ?? ''), laminacao: String(softTouch?.id ?? '') },
  { acabamento: selectFoscoR1.value, laminacao: selectSoftR1.value })

const expectedTwo = normalizeChoices([
  { catalog_item_attribute_id: finishing?.id, option_id: fosco?.id },
  { catalog_item_attribute_id: lamination?.id, option_id: softTouch?.id },
])

const writesBefore3R = configurationWrites().length
const mark3R = apiCalls.length
await clickSubmit()
const saved3R = await waitForNext(
  (call) => call.method === 'PUT' && call.path.endsWith(`/commercial/configurations/${configurationId}`),
  mark3R,
)
const saveBody3R = saved3R?.json?.data ?? null
await waitUntil('Array.from(document.querySelectorAll(".alert-success")).length > 0', { timeout: 15000 })
await sleep(700)

check('H3-02R', 'PUT responde 200 e devolve exatamente as duas escolhas persistidas',
  saved3R?.status === 200
    && JSON.stringify(normalizeChoices(saveBody3R?.choices)) === JSON.stringify(expectedTwo),
  { status: 200, choices: expectedTwo },
  { status: saved3R?.status ?? null, choices: normalizeChoices(saveBody3R?.choices) })

check('H3-03R', 'O corpo enviado pela tela contém apenas as duas escolhas (sem resíduo)',
  JSON.stringify(requestChoices(saved3R)) === JSON.stringify(expectedTwo),
  expectedTwo, requestChoices(saved3R))

check('H3-04R', 'A gravação gerou exatamente uma escrita',
  configurationWrites().length === writesBefore3R + 1,
  writesBefore3R + 1,
  configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('16-hom03-salvo-r1.png')


// ---------------------------------------------------------------------------
// HOM-04R — edição substitutiva: Fosco → Brilhante e remoção de Laminação
// ---------------------------------------------------------------------------
currentStep = 'hom-04-edicao-substitutiva'
const selectBrilhanteR1 = await setSelect(FINISHING_CONTROL, String(brilhante?.id ?? ''))
const clearLaminationR1 = await setSelect(LAMINATION_CONTROL, '')

check('H4-01R', 'A tela aceita trocar Acabamento para Brilhante e limpar Laminação',
  selectBrilhanteR1.ok === true && clearLaminationR1.ok === true && clearLaminationR1.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: selectBrilhanteR1.value, laminacao: clearLaminationR1.value })

const expectedOne = normalizeChoices([{ catalog_item_attribute_id: finishing?.id, option_id: brilhante?.id }])

const writesBefore4R = configurationWrites().length
const mark4R = apiCalls.length
await clickSubmit()
const saved4R = await waitForNext(
  (call) => call.method === 'PUT' && call.path.endsWith(`/commercial/configurations/${configurationId}`),
  mark4R,
)
const saveBody4R = saved4R?.json?.data ?? null
await waitUntil('Array.from(document.querySelectorAll(".alert-success")).length > 0', { timeout: 15000 })
await sleep(700)

check('H4-02R', 'PUT substitutivo responde 200 e devolve só Acabamento = Brilhante',
  saved4R?.status === 200
    && JSON.stringify(normalizeChoices(saveBody4R?.choices)) === JSON.stringify(expectedOne),
  { status: 200, choices: expectedOne },
  { status: saved4R?.status ?? null, choices: normalizeChoices(saveBody4R?.choices) })

check('H4-03R', 'A escolha removida (Laminação) desaparece do corpo enviado',
  JSON.stringify(requestChoices(saved4R)) === JSON.stringify(expectedOne),
  expectedOne, requestChoices(saved4R))

check('H4-04R', 'Versão 35 permanece pinada e o rascunho não é arquivado pela edição',
  Number(saveBody4R?.technical_sheet?.version_id) === 35
    && saveBody4R?.status === 'draft'
    && saveBody4R?.archived_at === null,
  { version_id: 35, status: 'draft', archived_at: null },
  {
    version_id: saveBody4R?.technical_sheet?.version_id ?? null,
    status: saveBody4R?.status ?? null,
    archived_at: saveBody4R?.archived_at ?? null,
  })

check('H4-05R', 'A edição gerou exatamente uma escrita',
  configurationWrites().length === writesBefore4R + 1,
  writesBefore4R + 1,
  configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('17-hom04-salvo-r1.png')


await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1600 },
)
const reloaded4R = await readWorkspace()
const detailAfter4R = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)
const listAfter4R = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')

check('H4-06R', 'Após recarregar, Acabamento = Brilhante e Laminação vazia',
  reloaded4R.finishing?.value === String(brilhante?.id ?? '') && reloaded4R.lamination?.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: reloaded4R.finishing?.value ?? null, laminacao: reloaded4R.lamination?.value ?? null })

check('H4-07R', 'O servidor guarda uma única escolha — a removida não sobrevive',
  JSON.stringify(normalizeChoices(detailAfter4R.json?.data?.choices)) === JSON.stringify(expectedOne),
  expectedOne, normalizeChoices(detailAfter4R.json?.data?.choices))

check('H4-08R', 'A edição não duplicou a configuração nem criou outra',
  listAfter4R.json?.meta?.total === 1
    && (listAfter4R.json?.data ?? []).length === 1
    && listAfter4R.json.data[0].id === configurationId,
  { total: 1, id: configurationId },
  { total: listAfter4R.json?.meta?.total ?? null, ids: (listAfter4R.json?.data ?? []).map((row) => row.id) })

await screenshot('18-hom04-apos-recarga-r1.png')

// ---------------------------------------------------------------------------
// HOM-05R — escolha inválida: proteção da UI × validação do backend
// ---------------------------------------------------------------------------
currentStep = 'hom-05-protecao-ui'
const clearRequiredR1 = await setSelect(FINISHING_CONTROL, '')
const writesBefore5R = configurationWrites().length
await clickSubmit()
const uiBlockedR1 = await waitUntil(
  'Array.from(document.querySelectorAll(".form-error, .alert-danger")).some((el) => /Selecione uma opção para Acabamento/.test(el.textContent))',
  { timeout: 10000 },
)
await sleep(700)

check('H5-01R', 'UI bloqueia o envio sem a escolha obrigatória e explica o campo',
  clearRequiredR1.ok === true && uiBlockedR1 === true,
  'mensagem "Selecione uma opção para Acabamento."',
  { cleared: clearRequiredR1.value, blocked: uiBlockedR1 })

check('H5-02R', 'Bloqueio da UI não chega ao servidor: nenhuma requisição de escrita',
  configurationWrites().length === writesBefore5R,
  writesBefore5R,
  configurationWrites().map((call) => `${call.method} ${call.path} → ${call.status}`))

await screenshot('19-hom05-protecao-ui-r1.png')


// A validação do backend é exercitada por HTTP direto, sem passar pela tela.
currentStep = 'hom-05-validacao-backend'
const foreignOptionPutR1 = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: softTouch?.id }],
})

check('H5-03R', 'Backend recusa opção de outro atributo com 422 choice_foreign_option',
  foreignOptionPutR1.status === 422 && foreignOptionPutR1.json?.code === 'configuration.choice_foreign_option',
  { status: 422, code: 'configuration.choice_foreign_option' },
  { status: foreignOptionPutR1.status, code: foreignOptionPutR1.json?.code ?? null, message: foreignOptionPutR1.json?.message ?? null })

const orphanOptionPutR1 = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: 999999 }],
})

check('H5-04R', 'Backend recusa opção inexistente com 422 choice_foreign_option',
  orphanOptionPutR1.status === 422 && orphanOptionPutR1.json?.code === 'configuration.choice_foreign_option',
  { status: 422, code: 'configuration.choice_foreign_option' },
  { status: orphanOptionPutR1.status, code: orphanOptionPutR1.json?.code ?? null })

const emptyChoicesPutR1 = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [],
})

check('H5-05R', 'Backend recusa remover a escolha obrigatória com 422 required_choice_missing',
  emptyChoicesPutR1.status === 422 && emptyChoicesPutR1.json?.code === 'configuration.required_choice_missing',
  { status: 422, code: 'configuration.required_choice_missing' },
  { status: emptyChoicesPutR1.status, code: emptyChoicesPutR1.json?.code ?? null, message: emptyChoicesPutR1.json?.message ?? null })

const foreignAttributePutR1 = await apiRequest('PUT', `/api/v1/commercial/configurations/${configurationId}`, {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: 999999, option_id: fosco?.id }],
})

check('H5-06R', 'Backend recusa atributo que não pertence ao item com 422 choice_foreign_attribute',
  foreignAttributePutR1.status === 422 && foreignAttributePutR1.json?.code === 'configuration.choice_foreign_attribute',
  { status: 422, code: 'configuration.choice_foreign_attribute' },
  { status: foreignAttributePutR1.status, code: foreignAttributePutR1.json?.code ?? null })

const stateAfter5R = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)
const listAfter5R = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')

check('H5-07R', 'As quatro recusas não alteraram a configuração persistida',
  stateAfter5R.status === 200
    && JSON.stringify(normalizeChoices(stateAfter5R.json?.data?.choices)) === JSON.stringify(expectedOne)
    && stateAfter5R.json?.data?.status === 'draft'
    && Number(stateAfter5R.json?.data?.technical_sheet?.version_id) === 35,
  { choices: expectedOne, status: 'draft', version_id: 35 },
  {
    status: stateAfter5R.status,
    choices: normalizeChoices(stateAfter5R.json?.data?.choices),
    situacao: stateAfter5R.json?.data?.status ?? null,
    version_id: stateAfter5R.json?.data?.technical_sheet?.version_id ?? null,
  })

check('H5-08R', 'As recusas não criaram configuração adicional',
  listAfter5R.json?.meta?.total === 1, 1, listAfter5R.json?.meta?.total ?? null)

await navigate(
  `/configuracoes-comerciais/${configurationId}`,
  `!!document.querySelector('#${FINISHING_CONTROL}')`,
  { settle: 1600 },
)
const restored5R = await readWorkspace()

check('H5-09R', 'A tela volta ao estado gravado depois das recusas',
  restored5R.finishing?.value === String(brilhante?.id ?? '') && restored5R.lamination?.value === '',
  { acabamento: String(brilhante?.id ?? ''), laminacao: '' },
  { acabamento: restored5R.finishing?.value ?? null, laminacao: restored5R.lamination?.value ?? null })

await screenshot('20-hom05-estado-preservado-r1.png')


// ---------------------------------------------------------------------------
// HOM-06R — controles negativos de contrato e higiene da sessão
// ---------------------------------------------------------------------------
currentStep = 'hom-06-controles-negativos'
const detailScreenR1 = await readWorkspace()
const listFinalR1 = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100')
const finalRowsR1 = listFinalR1.json?.data ?? []

check('H6-01R', 'Contrato de permissões não expõe exclusão (só view/create/update)',
  permissionsResponse.status === 200
    && Object.keys(permissionsResponse.json?.data ?? {}).sort().join(',') === 'create,update,view',
  'create,update,view', permissionsResponse.json?.data ?? null)

const postWithoutItemR1 = await apiRequest('POST', '/api/v1/commercial/configurations', {
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: fosco?.id }],
})

// A API responde 422 com `message` e **sem** chave `code` (validação de
// `FormRequest`, não erro de contrato). Comparar com `=== null` sobre uma chave
// inexistente (`undefined`) falhava por defeito do instrumento.
check('H6-02R', 'Não existe configuração sem item: POST sem catalog_item_id é recusado',
  postWithoutItemR1.status === 422 && (postWithoutItemR1.json?.code ?? null) === null
    && /Informe o item de catálogo/.test(postWithoutItemR1.json?.message ?? ''),
  { status: 422, code: null, message: 'Informe o item de catálogo que será configurado.' },
  {
    status: postWithoutItemR1.status,
    code: postWithoutItemR1.json?.code ?? null,
    message: postWithoutItemR1.json?.message ?? null,
  })

const postForeignItemR1 = await apiRequest('POST', '/api/v1/commercial/configurations', {
  catalog_item_id: 999999,
  width_m: null,
  height_m: null,
  choices: [{ catalog_item_attribute_id: finishing?.id, option_id: fosco?.id }],
})

check('H6-03R', 'Item inexistente/estrangeiro é recusado sem criar registro',
  postForeignItemR1.status === 404 && postForeignItemR1.json?.code === 'configuration.item_not_found',
  { status: 404, code: 'configuration.item_not_found' },
  { status: postForeignItemR1.status, code: postForeignItemR1.json?.code ?? null })

const patchProbeR1 = await apiRequest('PATCH', `/api/v1/commercial/configurations/${configurationId}`, { status: 'ready' })
check('H6-04R', 'Não há rota de transição de situação (PATCH → 405)',
  patchProbeR1.status === 405, 405, { status: patchProbeR1.status, body: patchProbeR1.text.slice(0, 160) })

const deleteProbeR1 = await apiRequest('DELETE', `/api/v1/commercial/configurations/${configurationId}`)
check('H6-05R', 'Não há rota de exclusão (DELETE → 405)',
  deleteProbeR1.status === 405, 405, { status: deleteProbeR1.status, body: deleteProbeR1.text.slice(0, 160) })

const showProbeR1 = await apiRequest('GET', '/api/v1/commercial/configurations/999999')
check('H6-06R', 'Configuração inexistente/estrangeira responde 404 configuration.not_found',
  showProbeR1.status === 404 && showProbeR1.json?.code === 'configuration.not_found',
  { status: 404, code: 'configuration.not_found' },
  { status: showProbeR1.status, code: showProbeR1.json?.code ?? null })

check('H6-07R', 'Nenhuma configuração global/desvinculada: todas as linhas apontam o item 3',
  finalRowsR1.length === 1 && finalRowsR1.every((row) => row.catalog_item?.id === TARGET_ITEM_ID),
  '1 linha com catalog_item.id = 3',
  finalRowsR1.map((row) => ({ id: row.id, item: row.catalog_item?.id ?? null })))

check('H6-08R', 'A tela de detalhe não oferece exclusão/arquivamento',
  detailScreenR1.destructiveActions.length === 0, 'nenhuma ação destrutiva', detailScreenR1.destructiveActions)

check('H6-09R', 'Sessão não registrou erro de console nem exceção',
  consoleErrors.length === 0, 'consoleErrors = 0', consoleErrors)

const expectedWritesR1 = [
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

const observedWritesR1 = configurationWrites().map((call) => ({
  method: call.method,
  suffix: call.path.replace('/api/v1/commercial/configurations', ''),
  status: call.status,
}))

const unexpectedWritesR1 = observedWritesR1.filter((call, index) => {
  const expected = expectedWritesR1[index]
  return !expected
    || expected.method !== call.method
    || expected.suffix !== call.suffix
    || expected.status !== call.status
})

check('H6-10R', 'Toda escrita observada é a esperada pelo roteiro (nada de escrita indevida)',
  unexpectedWritesR1.length === 0 && observedWritesR1.length === expectedWritesR1.length,
  expectedWritesR1, { observed: observedWritesR1, unexpected: unexpectedWritesR1 })

const stateFinalR1 = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)

await screenshot('21-hom06-estado-final-r1.png')

// ---------------------------------------------------------------------------
// HOM-ISO — Isolamento multiempresa
//
// A empresa NUNCA vem do cliente: `CompanyContext` deriva a empresa do token
// (`currentAccessToken()->company_id`) e ignora header/query. As provas
// possíveis neste ambiente são as de **autoridade do cliente** e de
// **indistinguibilidade de id estrangeiro**. A prova com dois tenants reais
// (leitura e escrita de configuração de outra empresa) exige ambiente com
// duas empresas: o banco de dev tem uma única empresa, logo ela é registrada
// como dependência de homologação (`multiTenantExecuted = false`), não como
// aprovação.
// ---------------------------------------------------------------------------
currentStep = 'hom-iso'
const isoOracleOptions = await apiRequest('GET', '/api/v1/commercial/configurations/options')

const isoListQuery = await apiRequest('GET', '/api/v1/commercial/configurations?company_id=1&per_page=100')
const isoListHeader = await apiRequest('GET', '/api/v1/commercial/configurations?per_page=100', undefined, {
  'X-Company-Id': '1',
  'X-Company': '1',
})
const isoShowHeader = await apiRequest(
  'GET',
  `/api/v1/commercial/configurations/${configurationId}?company_id=1`,
  undefined,
  { 'X-Company-Id': '1' },
)
const writesBeforeIso = configurationWrites().length

const isoListQueryIds = (isoListQuery.json?.data ?? []).map((row) => row.id)
const isoListHeaderIds = (isoListHeader.json?.data ?? []).map((row) => row.id)
const isoOptionsItems = isoOracleOptions.json?.data?.items ?? []
const isoState = await apiRequest('GET', `/api/v1/commercial/configurations/${configurationId}`)

// Oráculo independente para `ISO-04`: a listagem do catálogo
// (`GET /api/v1/catalog/items`) traz o `status` de **todos** os itens da empresa
// do token. `ItemConfigurationOptionsService:53` filtra
// `status = active`, então a expectativa correta é o conjunto dos itens
// **ativos** — não o total de linhas de `catalog_items` (o item 1 é `inactive`).
const catalogList = await apiRequest('GET', '/api/v1/catalog/items?per_page=100')
const catalogRows = catalogList.json?.data ?? []
const catalogActiveIds = catalogRows
  .filter((row) => row.status === 'active')
  .map((row) => Number(row.id))
  .sort((a, b) => a - b)
const optionsIds = isoOptionsItems.map((item) => Number(item.id)).sort((a, b) => a - b)

check('ISO-01', '`?company_id=1` do cliente é ignorado: a listagem continua a da empresa do token',
  isoListQuery.status === 200
    && isoListQueryIds.length === 1
    && isoListQueryIds[0] === configurationId
    && (isoListQuery.json?.data ?? []).every((row) => row.catalog_item?.id === TARGET_ITEM_ID),
  '200 com 1 linha (id da configuração da empresa do token)',
  { status: isoListQuery.status, ids: isoListQueryIds, total: isoListQuery.json?.meta?.total ?? null })

check('ISO-02', '`X-Company-Id: 1` do cliente é ignorado: a listagem é idêntica à do token',
  isoListHeader.status === 200 && JSON.stringify(isoListHeaderIds) === JSON.stringify(isoListQueryIds),
  { status: 200, ids: isoListQueryIds }, { status: isoListHeader.status, ids: isoListHeaderIds })

check('ISO-03', 'Detalhe com `X-Company-Id` estrangeiro e `?company_id=1` devolve o registro do token (não vaza, não troca de empresa)',
  isoShowHeader.status === 200
    && isoShowHeader.json?.data?.id === configurationId
    && isoShowHeader.json?.data?.technical_sheet?.version_id === 35,
  { status: 200, id: configurationId, version_id: 35 },
  {
    status: isoShowHeader.status,
    id: isoShowHeader.json?.data?.id ?? null,
    version_id: isoShowHeader.json?.data?.technical_sheet?.version_id ?? null,
  })

check('ISO-04', '`/options` publica exatamente os itens configuráveis da empresa do token (item 1 é `inactive`)',
  isoOracleOptions.status === 200
    && catalogList.status === 200
    && JSON.stringify(optionsIds) === JSON.stringify(catalogActiveIds)
    && optionsIds.includes(TARGET_ITEM_ID),
  { status: 200, itens: catalogActiveIds },
  { status: isoOracleOptions.status, itens: optionsIds, statusCatalogo: catalogList.status })

check('ISO-05', 'Id inexistente/estrangeiro é indistinguível: 404 `configuration.not_found`, sem revelar existência',
  showProbeR1.status === 404 && showProbeR1.json?.code === 'configuration.not_found' && !('data' in (showProbeR1.json ?? {})),
  { status: 404, code: 'configuration.not_found', semData: true },
  { status: showProbeR1.status, code: showProbeR1.json?.code ?? null, semData: !('data' in (showProbeR1.json ?? {})) })

check('ISO-06', 'As sondagens de isolamento não alteraram o estado persistido',
  isoState.status === 200
    && JSON.stringify(normalizeChoices(isoState.json?.data?.choices)) === JSON.stringify(normalizeChoices(stateFinalR1.json?.data?.choices))
    && isoState.json?.data?.technical_sheet?.version_id === 35
    && configurationWrites().length === writesBeforeIso,
  { choices: normalizeChoices(stateFinalR1.json?.data?.choices), version_id: 35, escritasNovas: 0 },
  {
    choices: normalizeChoices(isoState.json?.data?.choices),
    version_id: isoState.json?.data?.technical_sheet?.version_id ?? null,
    escritasNovas: configurationWrites().length - writesBeforeIso,
  })

const isolation = {
  multiTenantExecuted: false,
  reason: 'O banco de dev possui uma única empresa (`companies` = 1 linha; `catalog_items` de outra empresa = 0), '
    + 'portanto a leitura/escrita de configuração de outro tenant não é reproduzível nesta sessão sem criar empresa e itens, '
    + 'o que está fora do escopo desta homologação (sem infraestrutura nova e sem dado inventado).',
  companyIdDerivation: 'CompanyContext (backend/app/Modules/Auth/Middleware/CompanyContext.php:21-52) deriva a empresa '
    + 'exclusivamente de `currentAccessToken()->company_id` e ignora header/query do cliente.',
  checks: checks.filter((entry) => entry.id.startsWith('ISO-')),
  observerCounts: {
    companyRows: 1,
    itemsOwnCompany: isoOptionsItems.length,
    itemsForeignCompany: 0,
  },
}


// ---------------------------------------------------------------------------
// Resumo e evidência da reexecução corretiva
// ---------------------------------------------------------------------------
const failuresR1 = checks.filter((entry) => entry.ok === false)
const summaryR1 = {
  spec: 'GRAF-COM-B1-FE-01-HOM-02',
  round: ROUND_LABEL,
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  environment: {
    composeProject: 'gpros-grafica-dev',
    backendContainer: 'gpros_grafica_dev_backend',
    frontendContainer: 'gpros_grafica_dev_frontend',
    mysqlContainer: 'gpros_grafica_dev_mysql',
    staleChromeClosed,
  },
  viewport: { width: 1600, height: 1000 },
  login: loginState,
  initialState: initial,
  configurationId,
  finalState: {
    status: stateFinalR1.json?.data?.status ?? null,
    versionId: stateFinalR1.json?.data?.technical_sheet?.version_id ?? null,
    choices: normalizeChoices(stateFinalR1.json?.data?.choices),
    archivedAt: stateFinalR1.json?.data?.archived_at ?? null,
    listTotal: listAfter5R.json?.meta?.total ?? null,
  },
  isolation,
  totals: {
    checks: checks.length,
    passed: checks.length - failuresR1.length,
    failed: failuresR1.length,
    apiCalls: apiCalls.length,
    configurationCalls: configurationCalls().length,
    writes: configurationWrites().length,
    consoleErrors: consoleErrors.length,
  },
  checks,
  failures: failuresR1,
  screenshots,
  consoleErrors,
  apiCalls: apiCalls.map((call) => ({
    step: call.step,
    method: call.method,
    path: call.path,
    status: call.status,
    // Higiene de evidência: o corpo do `POST /auth/login` carrega a senha em
    // texto puro; ela nunca vai para o JSON versionado.
    requestBody: redactPassword(call.requestBody ?? null),
    response: call.rawBody ? call.rawBody.slice(0, 1200) : null,
  })),
}

writeFileSync(join(OUT_DIR, `hom02-qa-${ROUND}.json`), JSON.stringify(summaryR1, null, 2) + '\n')

console.log(JSON.stringify({
  checks: summaryR1.totals,
  failures: failuresR1.map((entry) => ({ id: entry.id, label: entry.label, expected: entry.expected, observed: entry.observed })),
  configurationId,
  finalState: summaryR1.finalState,
}, null, 2))

// Encerra o navegador pelo CDP (`Browser.close`) antes do kill do processo
// pai: no macOS o Chrome destaca o processo real e continuaria escutando a
// porta de depuração, contaminando a próxima execução (aconteceu entre R0 e R1).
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

process.exit(failuresR1.length === 0 ? 0 : 1)

