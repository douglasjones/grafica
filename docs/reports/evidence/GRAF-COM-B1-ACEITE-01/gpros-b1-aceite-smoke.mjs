/**
 * SPEC GRAF-COM-B1-ACEITE-01 — smoke **somente leitura** do percurso B1 no DEV.
 *
 * Não repete as homologações de F5/F7 (já concluídas). Verifica apenas que o
 * percurso que o Gerente vai executar está **disponível** hoje:
 *
 *   V1  Login real pela tela (sessão de verdade, token emitido).
 *   V2a Catálogo → ação "Configurar item" do item HML04B-DIG (id 3) presente na
 *       linha do item ativo.
 *   V2b `/configuracoes-comerciais/nova?item=3` mostra o item, a ficha/versão
 *       pinada e as características (Acabamento obrigatório, Laminação opcional).
 *   V3  A tela de criação lista as **configurações salvas** do item na grade
 *       (6 rascunhos reais, `C-HOM-01b`).
 *   V4  Retomada: linha → "Ver resumo" → "Continuar preenchimento" abre `/{id}`
 *       com os valores gravados e a ação de **copiar** disponível (não é
 *       acionada — copiar grava).
 *   V5  Prévia de custo: `POST /{id}/preview` pela tela devolve `ready` com
 *       total e a regra `TESTE-CUSTO-01` aplicada (o detalhamento técnico é
 *       aberto para ler a regra: dentro de `<details>` fechado o `innerText`
 *       é vazio).
 *   V6  Regras de custo: a seção lista a regra existente do item/versão.
 *   V8  `/configuracoes-comerciais/precificacao` carrega a lista de políticas e
 *       oferece "Nova política" (não é clicada).
 *   V7  Contenção: nenhuma escrita de negócio (o único POST fora do login é a
 *       prévia, que é cálculo), zero erros de console.
 *
 * Nenhum "Salvar rascunho", "Criar regra" nem "Nova política" é acionado: os
 * três gravam e a SPEC proíbe criar dados comerciais no DEV sem autorização.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9361
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-b1-aceite-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Item ativo com ficha/versão ativa pinada, características e rascunhos. */
const ITEM_ID = 3
const ITEM_CODE = 'HML04B-DIG'
const RULE_CODE = 'TESTE-CUSTO-01'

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
const requests = []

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

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      text: (message.params.args ?? []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 300),
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const request = message.params.request
    requests.push({ step: currentStep, method: request.method, url: request.url.replace(BASE_URL, '') })
  }
})

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? 'erro de avaliação')
  }

  return result.result.value
}

async function waitUntil(predicateExpression, { timeout = 30000, interval = 200 } = {}) {
  for (let elapsed = 0; elapsed < timeout; elapsed += interval) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

async function navigate(path, readyExpression, { settle = 1200 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression) : true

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

const checks = {}
let assertionCount = 0

function record(key, title, assertions) {
  assertions.forEach((item) => {
    if (item.ok) assertionCount += 1
  })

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

// --- V1: login real --------------------------------------------------------

currentStep = 'login'
await navigate('/login', '!!document.querySelector("#email")', { settle: 600 })
await evaluate(`(() => {
  const setValue = (selector, value) => {
    const el = document.querySelector(selector);
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  setValue('#email', ${JSON.stringify(email)});
  setValue('#password', ${JSON.stringify(password)});
  const submit = document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]');
  submit.click();
  return true;
})()`)

const loggedIn = await waitUntil('location.pathname !== "/login"')
await sleep(1500)
const tokenPresent = await evaluate(`Boolean(localStorage.getItem('gpros_token'))`)
const landedPath = await evaluate('location.pathname')

record('V1', 'Login real pela tela', [
  { label: 'saiu de /login', ok: loggedIn, actual: loggedIn },
  { label: 'token persistido na sessão', ok: tokenPresent, actual: tokenPresent },
  { label: 'destino autenticado', ok: landedPath !== '/login', actual: landedPath },
])

// --- V2: Catálogo → Configurar ---------------------------------------------

currentStep = 'catalogo'
const CATALOG_READY = '[...document.querySelectorAll("tbody tr")].some((tr) => tr.innerText.trim() !== "")'
await navigate('/catalogo', CATALOG_READY, { settle: 1500 })
await screenshot('01-catalogo.png')

const catalogState = await evaluate(`(() => {
  const configure = [...document.querySelectorAll('[aria-label^="Configurar item "]')].map((el) => el.getAttribute('aria-label'));
  const rows = [...document.querySelectorAll('tbody tr')].map((tr) => tr.innerText.replace(/\\s+/g, ' ').trim());
  const itemRow = [...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(ITEM_CODE)})) || null;
  const rowAction = itemRow ? itemRow.querySelector('button[aria-label^="Configurar item "]') : null;
  return { configure, rows: rows.slice(0, 8), rowAction: rowAction ? rowAction.getAttribute('aria-label') : null };
})()`)

const configureLabel = catalogState.rowAction ?? null
const rowForItem = catalogState.rows.find((row) => row.includes(ITEM_CODE)) ?? null

record('V2a', 'Catálogo oferece "Configurar" ao item ativo', [
  { label: 'ação Configurar do item presente', ok: Boolean(configureLabel), actual: configureLabel },
  { label: 'linha do item listada', ok: Boolean(rowForItem), actual: rowForItem ? rowForItem.slice(0, 140) : null },
])

const clicked = await evaluate(`(() => {
  const itemRow = [...document.querySelectorAll('tbody tr')].find((tr) => tr.innerText.includes(${JSON.stringify(ITEM_CODE)}));
  const el = itemRow ? itemRow.querySelector('button[aria-label^="Configurar item "]') : null;
  if (!el) return false;
  el.scrollIntoView({ block: 'center' });
  el.click();
  return true;
})()`)

const createReady = clicked && await waitUntil('location.pathname === "/configuracoes-comerciais/nova" && !!document.querySelector("#configuration-identity")')
await sleep(1500)
await screenshot('02-nova.png')

const createState = await evaluate(`(() => {
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
  };
  return {
    path: location.pathname + location.search,
    identity: text('#configuration-identity'),
    drafts: [...document.querySelectorAll('[id^="configuration-continue-"]')].map((el) => el.id),
    rulesLink: Boolean(document.querySelector('#configuration-cost-rules-link')),
    body: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 4000),
  };
})()`)

const draftsPanel = await evaluate(`(() => {
  const rows = [...document.querySelectorAll('#configuration-create-view-panel tbody tr')];
  return { rows: rows.length, first: rows[0] ? rows[0].innerText.split(String.fromCharCode(10)).join(' ').slice(0, 160) : null };
})()`)

record('V2b', 'Tela de configuração carrega o item e a ficha pinada', [
  { label: 'rota de criação com o item', ok: createState.path === `/configuracoes-comerciais/nova?item=${ITEM_ID}`, actual: createState.path },
  { label: 'identidade mostra o item', ok: Boolean(createState.identity && createState.identity.includes(ITEM_CODE)), actual: createState.identity ? createState.identity.slice(0, 180) : null },
  { label: 'características do item listadas', ok: /Acabamento/.test(createState.body), actual: (createState.body.match(/Acabamento[^\u00b7]{0,40}/) || [null])[0] },
])

record('V3', 'Rascunhos existentes do item oferecidos na criação', [
  { label: 'lista de configurações salvas do item', ok: draftsPanel.rows > 0, actual: draftsPanel },
  { label: 'tela de criação pronta', ok: createReady, actual: createReady },
])

// --- V4: retomada de rascunho ----------------------------------------------

currentStep = 'retomada'
let retomada = { ok: false, id: null }
let editState = null

if (draftsPanel.rows > 0) {
  await evaluate(`(() => {
    const button = document.querySelector('#configuration-create-view-panel tbody tr button[aria-label^="Ver resumo da configura"]');
    if (!button) throw new Error('acao de resumo ausente');
    button.scrollIntoView({ block: 'center' });
    button.click();
    return true;
  })()`)
  const summaryReady = await waitUntil('!!document.querySelector("[id^=configuration-continue-]")', { timeout: 15000 })
  const continueId = summaryReady
    ? await evaluate(`(() => { const el = document.querySelector('[id^="configuration-continue-"]'); return el ? el.id : null; })()`)
    : null
  const draftId = continueId ? Number(continueId.replace('configuration-continue-', '')) : null
  if (continueId) await click(`#${continueId}`)
  const opened = draftId !== null && await waitUntil(`location.pathname === "/configuracoes-comerciais/${draftId}" && !!document.querySelector("#configuration-identity")`)
  await sleep(1500)
  await screenshot('03-rascunho-retomado.png')

  editState = await evaluate(`(() => {
    const text = (selector) => {
      const el = document.querySelector(selector);
      return el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
    };
    return {
      path: location.pathname,
      status: text('#configuration-status'),
      copy: Boolean(document.querySelector('#configuration-copy')),
      rulesSection: Boolean(document.querySelector('#cost-rules-section')),
      width: document.querySelector('#configuration-width') ? document.querySelector('#configuration-width').value : null,
      height: document.querySelector('#configuration-height') ? document.querySelector('#configuration-height').value : null,
      body: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 5000),
    };
  })()`)

  retomada = { ok: opened, id: draftId }
}

record('V4', 'Retomada do rascunho abre a edição com valores gravados', [
  { label: 'navegou para o rascunho', ok: retomada.ok, actual: { id: retomada.id, path: editState ? editState.path : null } },
  { label: 'situação do rascunho exibida', ok: Boolean(editState && /Rascunho/i.test(editState.status ?? '')), actual: editState ? editState.status : null },
  { label: 'ação de copiar disponível (não acionada)', ok: Boolean(editState && editState.copy), actual: editState ? editState.copy : null },
  { label: 'seção de regras de custo renderizada', ok: Boolean(editState && editState.rulesSection), actual: editState ? editState.rulesSection : null },
])

// --- V5: prévia de custo ---------------------------------------------------

currentStep = 'previa'
let previewState = null

if (editState) {
  const hasPreview = await waitUntil('!!document.querySelector("#preview-quantity")')
  if (hasPreview) {
    await evaluate(`(() => {
      const el = document.querySelector('#preview-quantity');
      el.scrollIntoView({ block: 'center' });
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, '1000');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`)
    await click('#preview-submit')
    const answered = await waitUntil(
      '!!document.querySelector("#preview-ready") || !!document.querySelector("#preview-error") || !!document.querySelector("#preview-blockers")',
      { timeout: 30000 },
    )
    await sleep(900)
    await screenshot('04-previa.png')

    const detailsOpened = await evaluate(`(() => {
      const details = document.querySelector('#preview-technical-details');
      if (!details) return false;
      details.open = true;
      const summary = details.querySelector('summary');
      if (summary) summary.scrollIntoView({ block: 'center' });
      return details.open;
    })()`)
    await sleep(400)
    await screenshot('04b-previa-detalhes.png')

    previewState = await evaluate(`(() => {
      const text = (selector) => {
        const el = document.querySelector(selector);
        return el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
      };
      const raw = document.querySelector('#preview-applied-rules');
      return {
        ready: Boolean(document.querySelector('#preview-ready')),
        error: text('#preview-error'),
        errorCode: text('#preview-error-code'),
        blockers: text('#preview-blockers'),
        total: text('#preview-highlight-total'),
        unitCost: text('#preview-highlight-unit-cost'),
        appliedRules: raw ? raw.textContent.replace(/\\s+/g, ' ').trim() : null,
        resultQuantity: text('#preview-result-quantity'),
      };
    })()`)
    previewState.detailsOpened = detailsOpened

    previewState.answered = answered
  }
}

record('V5', 'Prévia de custo responde pela tela', [
  { label: 'painel respondeu', ok: Boolean(previewState && previewState.answered), actual: previewState ? previewState.answered : null },
  { label: 'prévia pronta (sem bloqueio)', ok: Boolean(previewState && previewState.ready && !previewState.error), actual: previewState ? { ready: previewState.ready, error: previewState.error, code: previewState.errorCode, blockers: previewState.blockers } : null },
  { label: 'total calculado exibido', ok: Boolean(previewState && previewState.total), actual: previewState ? previewState.total : null },
  { label: 'regra de custo aplicada listada', ok: Boolean(previewState && previewState.appliedRules && previewState.appliedRules.includes(RULE_CODE)), actual: previewState ? previewState.appliedRules : null },
  { label: 'detalhamento técnico abre na prévia', ok: Boolean(previewState && previewState.detailsOpened), actual: previewState ? previewState.detailsOpened : null },
])

// --- V6: regras de custo listadas ------------------------------------------

currentStep = 'regras'
let ruleState = null

if (editState) {
  const hasSection = await evaluate('Boolean(document.querySelector("#cost-rules-section"))')
  if (hasSection) {
    await evaluate(`(() => {
      const el = document.querySelector('#cost-rules-section');
      el.scrollIntoView({ block: 'start' });
      return true;
    })()`)
    const expanded = await evaluate('document.querySelector("#cost-rules-toggle") ? document.querySelector("#cost-rules-toggle").getAttribute("aria-expanded") === "true" : false')
    if (!expanded) await click('#cost-rules-toggle')
    const panel = await waitUntil('!!document.querySelector("#cost-rules-panel")', { timeout: 15000 })
    await sleep(900)
    await screenshot('05-regras.png')

    ruleState = await evaluate(`(() => {
      const section = document.querySelector('#cost-rules-section');
      return {
        panel: ${JSON.stringify(panel)},
        text: section ? section.innerText.replace(/\\s+/g, ' ').slice(0, 1400) : null,
        create: Boolean(document.querySelector('#cost-rules-create')),
        denied: Boolean(document.querySelector('#cost-rules-access-denied')),
      };
    })()`)
  }
}

record('V6', 'Seção de regras de custo lista a regra do item/versão', [
  { label: 'seção presente', ok: Boolean(ruleState), actual: Boolean(ruleState) },
  { label: 'painel de regras abre', ok: Boolean(ruleState && ruleState.panel), actual: ruleState ? ruleState.panel : null },
  { label: 'regra existente listada', ok: Boolean(ruleState && ruleState.text && ruleState.text.includes(RULE_CODE)), actual: ruleState ? ruleState.text : null },
  { label: 'administração oferecida (sem negação)', ok: Boolean(ruleState && ruleState.create && !ruleState.denied), actual: ruleState ? { create: ruleState.create, denied: ruleState.denied } : null },
])

// --- V8: tela de políticas de precificação (somente leitura) ----------------

currentStep = 'politicas'
let pricingState = null

await navigate(
  '/configuracoes-comerciais/precificacao',
  '!!document.querySelector("#pricing-list") && (!!document.querySelector("#pricing-list-error") || !!document.querySelector("#pricing-list-empty") || !!document.querySelector("#pricing-list-search") || !!document.querySelector("#pricing-restricted"))',
  { settle: 1800 },
)
const pricingReady = true
await screenshot('06-politicas.png')

if (pricingReady) {
  pricingState = await evaluate(`(() => {
    const list = document.querySelector('#pricing-list');
    return {
      restricted: Boolean(document.querySelector('#pricing-restricted')),
      error: (() => { const el = document.querySelector('#pricing-list-error'); return el ? el.innerText.replace(/\\s+/g, ' ').trim().slice(0, 200) : null; })(),
      empty: Boolean(document.querySelector('#pricing-list-empty')),
      rows: document.querySelectorAll('#pricing-list-search tbody tr').length,
      newAction: Boolean(document.querySelector('#pricing-list-new')),
      text: list ? list.innerText.replace(/\\s+/g, ' ').slice(0, 400) : null,
    };
  })()`)
}

record('V8', 'Tela de políticas de precificação disponível', [
  { label: 'tela carregou a listagem', ok: Boolean(pricingState), actual: pricingState ? pricingState.text : null },
  { label: 'sem erro nem negação de acesso', ok: Boolean(pricingState && !pricingState.error && !pricingState.restricted), actual: pricingState ? { error: pricingState.error, restricted: pricingState.restricted } : null },
  { label: 'estado vazio ou políticas listadas', ok: Boolean(pricingState && (pricingState.empty || pricingState.rows > 0)), actual: pricingState ? { empty: pricingState.empty, rows: pricingState.rows } : null },
  { label: 'ação de nova política oferecida', ok: Boolean(pricingState && pricingState.newAction), actual: pricingState ? pricingState.newAction : null },
])

// --- V7: contenção ---------------------------------------------------------

currentStep = 'contencao'
const writes = requests.filter((item) => item.step !== 'login' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(item.method))
const previewCalls = writes.filter((item) => /\/preview$/.test(item.url))
const unexpectedWrites = writes.filter((item) => !/\/preview$/.test(item.url))

record('V7', 'Execução sem escrita de negócio', [
  { label: 'nenhuma escrita fora da prévia', ok: unexpectedWrites.length === 0, actual: unexpectedWrites },
  { label: 'prévia executada pela rota do contrato', ok: previewCalls.length === 1, actual: previewCalls },
  { label: 'zero erros de console', ok: consoleErrors.length === 0, actual: consoleErrors.slice(0, 5) },
])

const checksList = Object.values(checks)
const failed = checksList.filter((check) => !check.passed)

const report = {
  spec: 'GRAF-COM-B1-ACEITE-01',
  generated_at: new Date().toISOString(),
  base_url: BASE_URL,
  item: { id: ITEM_ID, code: ITEM_CODE },
  checks,
  summary: {
    checks: checksList.length,
    passed: checksList.length - failed.length,
    failed: failed.map((check) => check.title),
    assertions: assertionCount,
    unexpectedWrites: unexpectedWrites.length,
    consoleErrors: consoleErrors.length,
  },
  observability: {
    draftOpened: retomada.id,
    nonGet: requests.filter((item) => item.method !== 'GET'),
    consoleErrors,
  },
}

writeFileSync(join(OUT_DIR, 'b1-aceite-smoke.json'), JSON.stringify(report, null, 2))

console.log(JSON.stringify(report.summary, null, 2))

socket.close()
chrome.kill('SIGKILL')
process.exit(failed.length > 0 ? 1 : 0)




