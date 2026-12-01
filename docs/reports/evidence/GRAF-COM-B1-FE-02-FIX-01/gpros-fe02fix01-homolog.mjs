/**
 * GRAF-COM-B1 FE-02 — FIX-01: homologação funcional no ambiente DEV real.
 *
 * Diferente do driver `gpros-fe02-qa.mjs` (que provou a *apresentação* da seção
 * sem escrever nada, com respostas injetadas via CDP), este driver **usa o
 * produto**: aplica as duas migrations que faltavam (`2026_11_05_120200` e
 * `120300`) — feito antes, por `artisan` — e exercita os quatro caminhos HTTP
 * contra o backend real, com banco real:
 *
 *  - `GET`  (`CB1-E09`) lista por item/versão;
 *  - `POST` (`CB1-E10`) cria regra pela tela, com `201` de verdade;
 *  - `PUT`  (`CB1-E10`) edita a regra pela tela, com `200` de verdade;
 *  - `PATCH /status` (`CB1-E11`) liga/desliga a regra pela tela.
 *
 * **Nada é interceptado**: não há `Fetch.fulfillRequest` neste roteiro. A
 * expectativa de cada passo é derivada da resposta real da API (`apiGet`), e a
 * persistência é reconferida por `GET` depois de cada escrita.
 *
 * Uso: node gpros-fe02fix01-homolog.mjs
 *
 * Os dados criados (códigos `FIX01-*`) são removidos depois, por SQL, fora deste
 * roteiro — ver `fix01-verificacao-banco.md`.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9377
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fe02fix01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Cenário fixado pelos dados do DEV: configuração 1 → item 3 / versão 35 / etapa 28. */
const CONFIGURATION_ID = 1
const RULE_A = 'FIX01-A'
const RULE_B = 'FIX01-B'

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
      postData: request.postData ?? null,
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
  console.log(`${ok ? 'OK  ' : 'FALHA'} ${id}`)
  return Boolean(ok)
}

/** Progresso no log: o relatório JSON só é escrito no fim. */
const step = (name) => console.log(`--- ${name}`)

const since = (marker, needle) => responses
  .slice(marker)
  .filter((entry) => entry.url.includes(needle))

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
  interception: false,
  steps: {},
  checks,
  screenshots,
  consoleErrors,
  notes: [],
}

// --- Login real -----------------------------------------------------------
currentStep = 'login'
step('login')
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })
await sleep(800)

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
await sleep(300)
await evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')
await waitUntil('location.pathname !== "/login" && !!localStorage.getItem("gpros_token")', { timeout: 60000 })
await sleep(1200)

/**
 * O guard do app pode devolver para `/login` por um instante enquanto valida a
 * sessão (flash de autenticação). A verificação só vale com a rota **estável**
 * fora de `/login`, não com uma leitura instantânea.
 */
const settlePathname = async (timeout = 45000) => {
  const deadline = Date.now() + timeout
  let previous = null
  while (Date.now() < deadline) {
    const current = await evaluate('location.pathname')
    if (current !== '/login' && current === previous) return current
    previous = current
    await sleep(700)
  }
  return null
}

const settledPathname = await settlePathname()
const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')
record('V0.login-real-na-tela', settledPathname !== null && settledPathname !== '/login' && loggedIn.hasToken, {
  settledPathname,
  pathname: loggedIn.pathname,
  hasToken: loggedIn.hasToken,
})

/** GET autenticado pela sessão do navegador (lê o banco de verdade). */
async function apiGet(path) {
  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const res = await fetch('/api/v1${path}', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
    });
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  })()`)
}

/** Escrita direta pela API (usada só em sondas negativas: nada deve persistir). */
async function apiSend(method, path, body) {
  const payload = body === undefined ? 'undefined' : JSON.stringify(JSON.stringify(body))

  return evaluate(`(async () => {
    const token = localStorage.getItem('gpros_token');
    const res = await fetch('/api/v1${path}', {
      method: ${JSON.stringify(method)},
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: ${payload},
    });
    const text = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(text); } catch { parsed = text.slice(0, 300); }
    return { status: res.status, body: parsed };
  })()`)
}

const listPath = (itemId, versionId) =>
  `/commercial/cost-rules?catalog_item_id=${itemId}&technical_sheet_version_id=${versionId}&per_page=100`

// --- V1: cenário derivado da API real -------------------------------------
currentStep = 'cenario'
step('cenario')
const configurationResponse = await apiGet(`/commercial/configurations/${CONFIGURATION_ID}`)
const configuration = configurationResponse.body?.data ?? null
const itemId = configuration?.catalog_item?.id ?? configuration?.catalog_item_id ?? null
/**
 * O payload real da configuração expõe a ficha fixada em `technical_sheet`
 * (com `version_id`); `technical_sheet_version` vem nulo. `technical_sheet_version_id`
 * no topo **não existe** — derivar dele daria `null` e derrubaria toda a suíte.
 */
const versionId = configuration?.technical_sheet?.version_id
  ?? configuration?.technical_sheet_version?.id
  ?? null
const sheetId = configuration?.technical_sheet?.id ?? null

const baselineList = await apiGet(listPath(itemId, versionId))
const baselineRules = Array.isArray(baselineList.body?.data) ? baselineList.body.data : []

record('V1.configuracao-real-carregada', configurationResponse.status === 200
  && itemId !== null && versionId !== null, {
  status: configurationResponse.status,
  itemId,
  versionId,
  itemCode: configuration?.catalog_item?.code,
})

record('V1.linha-de-base-sem-regras', baselineList.status === 200 && baselineRules.length === 0, {
  status: baselineList.status,
  total: baselineRules.length,
})

result.steps.cenario = { configurationId: CONFIGURATION_ID, itemId, versionId, baselineTotal: baselineRules.length }

/** Leitura da seção na tela real (grade, escopo, avisos). */
const readSection = () => evaluate(`(() => {
  const section = document.querySelector('#cost-rules-section');
  if (!section) return null;
  const rows = [...section.querySelectorAll('table tbody tr')]
    .map((tr) => tr.innerText.replace(/\\s+/g, ' ').trim());
  const text = (selector) => ((document.querySelector(selector) || {}).innerText || '').replace(/\\s+/g, ' ').trim();
  return {
    heading: ((section.querySelector('h3') || {}).innerText || '').trim(),
    scope: text('#cost-rules-scope'),
    rows,
    rowCount: rows.length,
    hasCreateButton: [...section.querySelectorAll('button')]
      .some((button) => (button.innerText || '').includes('Nova regra')),
    accessDenied: !!document.querySelector('#cost-rules-access-denied'),
    writeDenied: !!document.querySelector('#cost-rules-write-denied'),
    contextError: text('#cost-rules-context-error'),
    listError: text('#cost-rules-section .alert-danger'),
  };
})()`)

// --- V2: seção real, vazia, pronta para escrever --------------------------
currentStep = 'secao'
step('secao')
await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais/${CONFIGURATION_ID}` }, sessionId)
const sectionSeen = await waitUntil('!!document.querySelector("#cost-rules-section")', { timeout: 60000 })
await waitUntil('!document.querySelector("#cost-rules-section")?.innerText.includes("Carregando regras de custo")', {
  timeout: 40000,
})
/**
 * `canWrite` exige o contexto da ficha carregado (`contextReady`), então o
 * botão de criação só aparece depois de `/technical-sheets/{id}/versions/{v}` e
 * `/technical-sheets/options`. Ler a seção antes disso dá falso negativo.
 */
const createButtonSeen = await waitUntil(`[...document.querySelectorAll('#cost-rules-section button')]
  .some((button) => (button.innerText || '').includes('Nova regra'))`, { timeout: 30000 })
await sleep(600)

const emptySection = await readSection()
await capture('01-secao-vazia-antes-da-criacao.png')

record('V2.secao-renderizada', sectionSeen && emptySection !== null
  && emptySection.heading === 'Regras de custo', { heading: emptySection?.heading })
record('V2.escopo-fixa-a-versao-da-configuracao', emptySection !== null
  && emptySection.scope.includes(`#${versionId}`)
  && emptySection.scope.includes('nenhuma regra cadastrada'), { scope: emptySection?.scope })
record('V2.sem-erro-de-acesso-ou-contexto', emptySection !== null
  && !emptySection.accessDenied && !emptySection.writeDenied && emptySection.contextError === ''
  && emptySection.listError === '', {
  accessDenied: emptySection?.accessDenied,
  writeDenied: emptySection?.writeDenied,
  contextError: emptySection?.contextError,
  listError: emptySection?.listError,
})
record('V2.botao-de-criacao-disponivel', createButtonSeen && emptySection !== null
  && emptySection.hasCreateButton, { createButtonSeen, hasCreateButton: emptySection?.hasCreateButton })

result.steps.secao = emptySection

/** Preenche um campo controlado do formulário (`input`/`select`) e espera o React. */
async function setField(formId, key, value) {
  const applied = await evaluate(`(() => {
    const el = document.querySelector('#${formId}-${key}');
    if (!el) return null;
    const proto = el.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(String(value))});
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    return el.value;
  })()`)
  await sleep(300)

  return applied
}

const readForm = (formId) => evaluate(`(() => {
  const form = document.querySelector('#${formId}');
  if (!form) return null;
  const value = (key) => {
    const el = document.querySelector('#${formId}-' + key);
    return el === null ? null : el.value;
  };
  return {
    code: value('code'),
    name: value('name'),
    notes: value('notes'),
    precedence: value('precedence'),
    conditionType: value('condition_type'),
    effectType: value('effect_type'),
    targetStage: value('target_stage_id'),
    valueMinutes: value('value_minutes'),
    measureField: value('measure_field'),
    compareMin: value('compare_number_min'),
    compareMax: value('compare_number_max'),
    submitLabel: ((form.querySelector('button[type="submit"]') || {}).innerText || '').trim(),
    formErrors: [...form.querySelectorAll('.form-error')].map((node) => (node.innerText || '').trim()),
    alert: ((form.querySelector('.alert-danger') || {}).innerText || '').replace(/\\s+/g, ' ').trim(),
  };
})()`)

/**
 * Opções do seletor de etapa alvo. O `placeholder` (`Selecione...`, value "")
 * é descartado: escolhê-lo reprova a validação local da tela.
 */
const stageOptions = (formId) => evaluate(`(() => {
  const select = document.querySelector('#${formId}-target_stage_id');
  if (select === null) return [];
  return [...select.options]
    .map((option) => ({ value: option.value, label: option.innerText.trim() }))
    .filter((option) => option.value !== '');
})()`)

/** Submete o formulário pelo botão real. `false` quando o botão não existe. */
const submitForm = (formId) => evaluate(`(() => {
  const button = document.querySelector('#${formId} button[type="submit"]');
  if (!button) return false;
  button.click();
  return true;
})()`)

/** Traz o formulário para o centro da viewport antes da captura. */
const revealForm = (formId) => evaluate(`(() => {
  const form = document.querySelector('#${formId}');
  if (form === null) return false;
  form.scrollIntoView({ block: 'center' });
  return true;
})()`)

const clickButton = (label) => evaluate(`(() => {
  const button = [...document.querySelectorAll('#cost-rules-section button')]
    .find((candidate) => (candidate.innerText || '').includes(${JSON.stringify(label)}));
  if (!button) return false;
  button.click();
  return true;
})()`)

const clickActionByAria = (ariaLabel) => evaluate(`(() => {
  const button = document.querySelector('#cost-rules-section button[aria-label=' + JSON.stringify(${JSON.stringify(ariaLabel)}) + ']');
  if (!button) return false;
  button.click();
  return true;
})()`)

// --- V3: criar regra pela tela (POST real) --------------------------------
currentStep = 'criar'
step('criar')
const createClicked = await clickButton('Nova regra')
const createFormSeen = createClicked
  && await waitUntil('!!document.querySelector("#cost-rule-create")', { timeout: 15000 })
await sleep(400)

const pristineForm = await readForm('cost-rule-create')
record('V3.formulario-de-criacao-aberto', createFormSeen && pristineForm !== null
  && pristineForm.conditionType === 'always' && pristineForm.effectType === ''
  && pristineForm.submitLabel === 'Criar regra', pristineForm)

await setField('cost-rule-create', 'code', RULE_A)
await setField('cost-rule-create', 'name', 'Regra FIX-01 — preparação')
await setField('cost-rule-create', 'precedence', 10)
await setField('cost-rule-create', 'effect_type', 'set_run_time')
const stageSelectSeen = await waitUntil('!!document.querySelector("#cost-rule-create-target_stage_id")', { timeout: 5000 })
const stages = await stageOptions('cost-rule-create')
const stageId = stages.length > 0 ? stages[0].value : null

record('V3.etapas-da-versao-disponiveis', stageSelectSeen && stages.length > 0, { stages })

await setField('cost-rule-create', 'target_stage_id', stageId ?? '')
await setField('cost-rule-create', 'value_minutes', '12.5')
await revealForm('cost-rule-create')
await capture('02-formulario-preenchido.png')

const filledForm = await readForm('cost-rule-create')
record('V3.campos-preenchidos-no-formulario', filledForm !== null
  && filledForm.code === RULE_A && filledForm.precedence === '10'
  && filledForm.effectType === 'set_run_time' && String(filledForm.targetStage) === String(stageId)
  && filledForm.valueMinutes === '12.5', { filledForm, stages })

const postMarker = responses.length
const createSubmitted = await submitForm('cost-rule-create')
const createClosed = createSubmitted
  && await waitUntil('!document.querySelector("#cost-rule-create")', { timeout: 45000 })

await sleep(1200)

const createWrites = since(postMarker, '/commercial/cost-rules')
  .filter((entry) => entry.method !== 'GET')
const createStatus = createWrites.length === 1 ? createWrites[0].status : null

const afterCreateSection = await readSection()
const createdRow = (afterCreateSection?.rows ?? []).find((row) => row.includes(RULE_A)) ?? null
const afterCreateList = await apiGet(listPath(itemId, versionId))
const createdRules = Array.isArray(afterCreateList.body?.data) ? afterCreateList.body.data : []
const createdRule = createdRules.find((rule) => rule.code === RULE_A) ?? null

record('V3.post-real-201', createStatus === 201, { createWrites })
record('V3.formulario-fechou-apos-salvar', createClosed)
record('V4.regra-na-grade-da-tela', createdRow !== null && (afterCreateSection?.rowCount ?? 0) === 1,
  { row: createdRow, rows: afterCreateSection?.rows })
record('V4.persistida-na-api', createdRule !== null && createdRule.is_active === true
  && String(createdRule.value_minutes) === '12.5000'
  && Number(createdRule.target_stage_id) === Number(stageId), createdRule)
record('V4.escopo-atualizado-na-tela', (afterCreateSection?.scope ?? '').includes('1 regra(s), 1 ativa(s)'),
  { scope: afterCreateSection?.scope })

await capture('03-regra-criada-na-grade.png')

result.steps.criar = {
  createWrites,
  createdRule,
  stageId,
  rows: afterCreateSection?.rows,
  total: createdRules.length,
}

// --- V5: editar regra pela tela (PUT real) --------------------------------
currentStep = 'editar'
step('editar')
const editFormId = `cost-rule-edit-${createdRule?.id ?? 0}`
const editClicked = await clickActionByAria(`Editar a regra ${RULE_A}`)
const editFormSeen = editClicked
  && await waitUntil(`!!document.querySelector("#${editFormId}")`, { timeout: 15000 })
await sleep(400)

const hydratedForm = await readForm(editFormId)
record('V5.formulario-de-edicao-hidratado', editFormSeen && hydratedForm !== null
  && hydratedForm.code === RULE_A && hydratedForm.precedence === '10'
  && hydratedForm.effectType === 'set_run_time'
  && String(hydratedForm.targetStage) === String(stageId)
  && String(hydratedForm.valueMinutes) === '12.5000'
  && hydratedForm.submitLabel === 'Salvar regra', hydratedForm)

const NEW_NAME = 'Regra FIX-01 — preparação (revisada)'
const NEW_NOTES = 'Revisada na homologação FIX-01'
await setField(editFormId, 'name', NEW_NAME)
await setField(editFormId, 'notes', NEW_NOTES)
await setField(editFormId, 'value_minutes', '18.75')
await revealForm(editFormId)
await capture('04-edicao-preenchida.png')

const putMarker = responses.length
const editSubmitted = await submitForm(editFormId)
const editClosed = editSubmitted
  && await waitUntil(`!document.querySelector("#${editFormId}")`, { timeout: 45000 })

await sleep(1200)

const editWrites = since(putMarker, '/commercial/cost-rules').filter((entry) => entry.method !== 'GET')
const editStatus = editWrites.length === 1 ? editWrites[0].status : null

const afterEditSection = await readSection()
const afterEditList = await apiGet(listPath(itemId, versionId))
const editedRule = (afterEditList.body?.data ?? []).find((rule) => rule.code === RULE_A) ?? null
const editedRow = (afterEditSection?.rows ?? []).find((row) => row.includes(RULE_A)) ?? null

record('V5.put-real-200', editStatus === 200, { editWrites })
record('V5.formulario-fechou-apos-salvar', editClosed)
record('V5.alteracao-persistida-na-api', editedRule !== null
  && editedRule.name === NEW_NAME && String(editedRule.value_minutes) === '18.7500'
  && editedRule.notes === NEW_NOTES
  && String(editedRule.precedence) === '10'
  && editedRule.condition_type === 'always', editedRule)
record('V5.alteracao-visivel-na-grade', editedRow !== null
  && editedRow.includes('revisada') && editedRow.includes(NEW_NOTES), { row: editedRow })
record('V5.sem-duplicacao-de-linha', (afterEditSection?.rowCount ?? 0) === 1,
  { rowCount: afterEditSection?.rowCount })

await capture('05-regra-editada-na-grade.png')

result.steps.editar = { editWrites, editedRule, rows: afterEditSection?.rows, hydratedForm }

// --- V6: ligar/desligar pela tela (PATCH real) ----------------------------
currentStep = 'status'
step('status')
const ruleId = editedRule?.id ?? createdRule?.id ?? null

const deactivateClicked = await clickActionByAria(`Inativar a regra ${RULE_A}`)
const inactiveSeen = await waitUntil(`(() => {
  const row = [...document.querySelectorAll('#cost-rules-section table tbody tr')]
    .find((tr) => tr.innerText.includes(${JSON.stringify(RULE_A)}));
  return row !== undefined && row.innerText.includes('Inativa');
})()`, { timeout: 30000 })
await sleep(800)

const deactivateWrites = since(postMarker, '/commercial/cost-rules')
  .filter((entry) => entry.method === 'PATCH')
const afterDeactivate = await apiGet(listPath(itemId, versionId))
const inactiveRule = (afterDeactivate.body?.data ?? []).find((rule) => rule.id === ruleId) ?? null
const afterDeactivateSection = await readSection()

record('V6.inativar-pela-tela', deactivateClicked && inactiveSeen, { rows: afterDeactivateSection?.rows })
record('V6.patch-real-200', deactivateWrites.length === 1 && deactivateWrites[0].status === 200,
  { deactivateWrites })
record('V6.estado-persistido-inativa', inactiveRule !== null && inactiveRule.is_active === false, inactiveRule)
record('V6.escopo-conta-a-inativa', (afterDeactivateSection?.scope ?? '').includes('1 regra(s), 0 ativa(s)'),
  { scope: afterDeactivateSection?.scope })

await capture('06-regra-inativa.png')

const reactivateClicked = await clickActionByAria(`Ativar a regra ${RULE_A}`)
const activeSeen = await waitUntil(`(() => {
  const row = [...document.querySelectorAll('#cost-rules-section table tbody tr')]
    .find((tr) => tr.innerText.includes(${JSON.stringify(RULE_A)}));
  return row !== undefined && row.innerText.includes('Ativa');
})()`, { timeout: 30000 })
await sleep(800)

const afterReactivate = await apiGet(listPath(itemId, versionId))
const activeRule = (afterReactivate.body?.data ?? []).find((rule) => rule.id === ruleId) ?? null
const afterReactivateSection = await readSection()

record('V6.reativar-pela-tela', reactivateClicked && activeSeen,
  { rows: afterReactivateSection?.rows })
record('V6.estado-persistido-ativa', activeRule !== null && activeRule.is_active === true, activeRule)

const statusWrites = since(postMarker, '/commercial/cost-rules').filter((entry) => entry.method === 'PATCH')
record('V6.patch-de-status-e-idempotente-no-uso', statusWrites.length === 2
  && statusWrites.every((entry) => entry.status === 200), { statusWrites })

await capture('07-regra-reativada.png')

result.steps.status = { statusWrites, inactiveRule, activeRule }

// --- V7: segunda regra com condição de medida (POST real) -----------------
currentStep = 'criar-b'
step('criar-b')
await clickButton('Nova regra')
await waitUntil('!!document.querySelector("#cost-rule-create")', { timeout: 15000 })
await sleep(400)

await setField('cost-rule-create', 'code', RULE_B)
await setField('cost-rule-create', 'name', 'Regra FIX-01 — área pequena')
await setField('cost-rule-create', 'precedence', 20)
await setField('cost-rule-create', 'condition_type', 'measure_between')
const measureFieldsSeen = await waitUntil('!!document.querySelector("#cost-rule-create-measure_field")', { timeout: 5000 })
await setField('cost-rule-create', 'measure_field', 'area_m2')
await setField('cost-rule-create', 'compare_number_min', '0.5')
await setField('cost-rule-create', 'compare_number_max', '2')
await setField('cost-rule-create', 'effect_type', 'set_setup_time')
await waitUntil('!!document.querySelector("#cost-rule-create-target_stage_id")', { timeout: 5000 })
await setField('cost-rule-create', 'target_stage_id', stageId ?? '')
await setField('cost-rule-create', 'value_minutes', '8')
await revealForm('cost-rule-create')
await capture('08-segunda-regra-preenchida.png')

const secondForm = await readForm('cost-rule-create')
record('V7.campos-de-medida-disponiveis', measureFieldsSeen && secondForm !== null
  && secondForm.conditionType === 'measure_between' && secondForm.measureField === 'area_m2'
  && secondForm.compareMin === '0.5' && secondForm.compareMax === '2', secondForm)

const markerB = responses.length
const secondSubmitted = await submitForm('cost-rule-create')
const secondClosed = secondSubmitted
  && await waitUntil('!document.querySelector("#cost-rule-create")', { timeout: 45000 })

await sleep(1200)

const secondWrites = since(markerB, '/commercial/cost-rules').filter((entry) => entry.method !== 'GET')
const afterSecondList = await apiGet(listPath(itemId, versionId))
const secondRules = Array.isArray(afterSecondList.body?.data) ? afterSecondList.body.data : []
const ruleB = secondRules.find((rule) => rule.code === RULE_B) ?? null
const afterSecondSection = await readSection()

record('V7.post-real-201-da-segunda-regra', secondWrites.length === 1 && secondWrites[0].status === 201,
  { secondWrites })
record('V7.condicao-de-medida-persistida', secondClosed && ruleB !== null
  && ruleB.condition_type === 'measure_between' && ruleB.measure_field === 'area_m2'
  && String(ruleB.compare_number_min) === '0.5000' && String(ruleB.compare_number_max) === '2.0000'
  && ruleB.effect_type === 'set_setup_time' && String(ruleB.value_minutes) === '8.0000', ruleB)
record('V7.grade-com-duas-regras-em-precedencia', (afterSecondSection?.rowCount ?? 0) === 2
  && afterSecondSection.rows[0].includes(RULE_A) && afterSecondSection.rows[1].includes(RULE_B),
{ rows: afterSecondSection?.rows })
record('V7.escopo-com-duas-ativas', (afterSecondSection?.scope ?? '').includes('2 regra(s), 2 ativa(s)'),
  { scope: afterSecondSection?.scope })

await capture('09-duas-regras-na-grade.png')

result.steps.criarSegunda = { secondWrites, ruleB, rows: afterSecondSection?.rows }

// --- V8: sondas negativas reais (nada deve persistir) ---------------------
currentStep = 'sondas'
step('sondas')
const RULE_KEYS = [
  'code', 'name', 'notes', 'condition_type', 'catalog_item_attribute_id', 'compare_option_id',
  'compare_number_min', 'compare_number_max', 'compare_boolean', 'measure_field', 'effect_type',
  'target_stage_id', 'target_material_link_id', 'stage_key', 'value_material_id', 'value_resource_id',
  'consumption_source', 'value_quantity', 'value_unit', 'factor_material_unit', 'factor_base_unit',
  'value_minutes', 'quantity', 'is_primary', 'effect_payload', 'precedence',
]

const payloadOf = (rule, overrides = {}) => {
  const source = rule ?? {}
  const payload = { catalog_item_id: itemId, technical_sheet_version_id: versionId, option_ids: [] }

  RULE_KEYS.forEach((key) => {
    if (source[key] !== null && source[key] !== undefined) payload[key] = source[key]
  })

  return { ...payload, ...overrides }
}

const describe = (response) => ({
  status: response.status,
  code: response.body?.code ?? null,
  message: response.body?.message ?? null,
  errorKeys: response.body?.errors ? Object.keys(response.body.errors) : [],
})

const duplicateCode = await apiSend('POST', '/commercial/cost-rules',
  payloadOf(editedRule, { code: RULE_A, precedence: 30 }))
const duplicatePrecedence = await apiSend('POST', '/commercial/cost-rules',
  payloadOf(editedRule, { code: 'FIX01-C', precedence: 10 }))
const foreignCompany = await apiSend('POST', '/commercial/cost-rules',
  payloadOf(editedRule, { code: 'FIX01-D', precedence: 40, company_id: 1 }))
const stateInPayload = await apiSend('POST', '/commercial/cost-rules',
  payloadOf(editedRule, { code: 'FIX01-E', precedence: 50, is_active: true }))
const unknownKey = await apiSend('POST', '/commercial/cost-rules',
  payloadOf(editedRule, { code: 'FIX01-F', precedence: 60, status: 'active' }))
const missingRule = await apiSend('PUT', '/commercial/cost-rules/999999', payloadOf(editedRule))
const missingStatus = await apiSend('PATCH', '/commercial/cost-rules/999999/status', { is_active: false })
const perPageOverLimit = await apiGet('/commercial/cost-rules?per_page=9999')
const companyIgnored = await apiGet(`${listPath(itemId, versionId)}&company_id=987654`)

record('V8.codigo-duplicado-422', duplicateCode.status === 422
  && duplicateCode.body?.code === 'configuration.rule_code_duplicated'
  && duplicateCode.body?.errors?.code !== undefined, describe(duplicateCode))
record('V8.precedencia-duplicada-422', duplicatePrecedence.status === 422
  && duplicatePrecedence.body?.code === 'configuration.rule_precedence_duplicated'
  && duplicatePrecedence.body?.errors?.precedence !== undefined, describe(duplicatePrecedence))
record('V8.company-id-no-corpo-422', foreignCompany.status === 422
  && Array.isArray(foreignCompany.body?.errors?.company_id), describe(foreignCompany))
record('V8.is-active-no-corpo-422', stateInPayload.status === 422
  && Array.isArray(stateInPayload.body?.errors?.is_active), describe(stateInPayload))
record('V8.chave-desconhecida-422', unknownKey.status === 422
  && Array.isArray(unknownKey.body?.errors?.status), describe(unknownKey))
record('V8.put-de-regra-inexistente-404', missingRule.status === 404
  && missingRule.body?.code === 'configuration.rule_not_found', describe(missingRule))
record('V8.patch-de-regra-inexistente-404', missingStatus.status === 404
  && missingStatus.body?.code === 'configuration.rule_not_found', describe(missingStatus))
record('V8.per-page-acima-do-teto-422', perPageOverLimit.status === 422
  && Array.isArray(perPageOverLimit.body?.errors?.per_page), describe(perPageOverLimit))
record('V8.company-id-na-query-ignorado', companyIgnored.status === 200
  && (companyIgnored.body?.data ?? []).length === 2, {
  status: companyIgnored.status,
  total: (companyIgnored.body?.data ?? []).length,
})

const afterProbesList = await apiGet(listPath(itemId, versionId))
const afterProbesRules = afterProbesList.body?.data ?? []
record('V8.sondas-nao-persistiram', afterProbesRules.length === 2
  && !afterProbesRules.some((rule) => ['FIX01-C', 'FIX01-D', 'FIX01-E', 'FIX01-F'].includes(rule.code)),
{ codes: afterProbesRules.map((rule) => rule.code) })

result.steps.sondas = {
  duplicateCode: describe(duplicateCode),
  duplicatePrecedence: describe(duplicatePrecedence),
  foreignCompany: describe(foreignCompany),
  stateInPayload: describe(stateInPayload),
  unknownKey: describe(unknownKey),
  missingRule: describe(missingRule),
  missingStatus: describe(missingStatus),
  perPageOverLimit: describe(perPageOverLimit),
  codesAfterProbes: afterProbesRules.map((rule) => rule.code),
}

// --- V9: estado final da tela e persistência ------------------------------
currentStep = 'final'
step('final')
await evaluate('document.querySelector("#cost-rules-section button.btn-secondary.btn-sm")?.click()')
await sleep(1500)

const finalSection = await readSection()
const finalList = await apiGet(listPath(itemId, versionId))
const finalRules = finalList.body?.data ?? []

record('V9.estado-final-com-duas-regras', finalRules.length === 2
  && finalRules.every((rule) => rule.is_active === true)
  && (finalSection?.rowCount ?? 0) === 2, {
  codes: finalRules.map((rule) => rule.code),
  rows: finalSection?.rows,
})

await capture('10-estado-final.png')

const nonGetRequests = responses.filter((entry) => entry.method !== 'GET')
  .filter((entry) => entry.url.includes('/api/v1/'))
  .map((entry) => ({ method: entry.method, url: entry.url.replace(BASE_URL, ''), status: entry.status, step: entry.step }))

const unexpectedConsoleErrors = consoleErrors.filter((entry) =>
  !(entry.text || '').includes('422') && !(entry.text || '').includes('404'))

record('V9.sem-erro-de-console-inesperado', unexpectedConsoleErrors.length === 0,
  { unexpectedConsoleErrors, total: consoleErrors.length })

result.steps.final = {
  codes: finalRules.map((rule) => rule.code),
  rows: finalSection?.rows,
  scope: finalSection?.scope,
  ids: finalRules.map((rule) => rule.id),
  createdInThisRun: [ruleId, ruleB?.id ?? null].filter((id) => id !== null),
}
result.nonGetRequests = nonGetRequests
result.finishedAt = new Date().toISOString()
result.totalChecks = checks.length
result.passed = checks.filter((check) => check.ok).length
result.failed = checks.filter((check) => !check.ok).map((check) => check.id)

writeFileSync(join(OUT_DIR, 'fix01-homolog.json'), `${JSON.stringify(result, null, 2)}\n`)

/** Grava o relatório parcial e encerra — evita perder evidência em exceção. */
const abort = (error) => {
  result.abortedAt = currentStep
  result.abortError = String(error && error.stack ? error.stack : error).slice(0, 2000)
  result.finishedAt = new Date().toISOString()
  result.totalChecks = checks.length
  result.passed = checks.filter((check) => check.ok).length
  result.failed = checks.filter((check) => !check.ok).map((check) => check.id)
  writeFileSync(join(OUT_DIR, 'fix01-homolog.json'), `${JSON.stringify(result, null, 2)}\n`)
  console.error(`ABORTADO em "${currentStep}": ${result.abortError}`)
  try { chrome.kill() } catch { /* já saiu */ }
  process.exit(2)
}

process.on('uncaughtException', abort)
process.on('unhandledRejection', abort)

console.log(`\nGRAF-COM-B1 FE-02 FIX-01 — homologação funcional (sem interceptação)`)
console.log(`cenário: configuração ${CONFIGURATION_ID} · item ${itemId} · versão ${versionId} · etapa ${stageId}`)
checks.forEach((check) => {
  console.log(`${check.ok ? 'OK  ' : 'FALHA'} ${check.id}`)
  if (!check.ok && check.detail !== undefined) {
    console.log(`      ${JSON.stringify(check.detail).slice(0, 400)}`)
  }
})
console.log(`\nverificações: ${result.passed}/${result.totalChecks}`)
console.log(`escritas reais: ${nonGetRequests.length}`)
console.log(`capturas: ${screenshots.length} (${screenshots.join(', ')})`)
console.log(`ids criados nesta execução: ${JSON.stringify(result.steps.final.createdInThisRun)}`)
console.log(`resultado: ${result.failed.length === 0 ? 'APROVADO' : 'FALHOU'} → fix01-homolog.json\n`)

socket.close()
chrome.kill()
process.exit(result.failed.length === 0 ? 0 : 1)









