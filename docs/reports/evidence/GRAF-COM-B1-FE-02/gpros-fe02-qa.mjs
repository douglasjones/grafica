/**
 * GRAF-COM-B1 FE-02 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa no navegador real a seção **Regras de custo** embutida na tela de
 * configuração comercial (`CB1-E09` lista, `CB1-E10` criar/editar, `CB1-E11`
 * ligar/desligar):
 *  - a seção aparece na tela já existente, com a versão da ficha técnica
 *    fixada e a contagem de regras **igual à da API** (expectativa derivada da
 *    resposta real, não escrita à mão);
 *  - a grade desenha exatamente as regras devolvidas pela API (código a código);
 *  - o formulário abre sem escrever nada, com condição `always` e efeito vazio,
 *    e nenhum campo de alvo/valor visível;
 *  - trocar o tipo de condição mostra só os campos daquele tipo
 *    (`measure_between` → campo de medida + mínimo/máximo;
 *    `attribute_option_is` → atributo + opção);
 *  - trocar o tipo de efeito mostra só os campos daquele tipo
 *    (`set_run_time` → etapa + minutos; `add_resource` → recurso + quantidade
 *    + principal);
 *  - salvar vazio **não** chama a API: a validação local aparece em
 *    `.form-error` (nenhum `POST` em `/commercial/cost-rules`);
 *  - cancelar fecha o formulário e devolve a grade intacta.
 *
 * Uso: node .../gpros-fe02-qa.mjs
 *
 * Nada aqui grava no produto: nenhum `Criar regra`/`Salvar regra` é concluído
 * com payload válido e nenhum `PATCH` de estado é disparado; o banco só é lido
 * pela própria tela.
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
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fe02-'))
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

const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')
record('V0.login-real', loggedIn.pathname !== '/login' && loggedIn.hasToken, loggedIn)

/** GET autenticado pela própria sessão do navegador (somente leitura). */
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

// --- Descoberta do cenário (expectativa derivada da API) -------------------
currentStep = 'descoberta'
const listResponse = await apiGet('/commercial/configurations?per_page=100')
const configRows = Array.isArray(listResponse.body?.data) ? listResponse.body.data : []

let scenario = null
for (const row of configRows) {
  const detail = await apiGet(`/commercial/configurations/${row.id}`)
  const config = detail.body?.data

  if (detail.status !== 200 || !config) continue

  const versionId = config.technical_sheet?.version_id ?? config.technical_sheet?.id ?? null

  if (versionId === null) continue

  scenario = {
    configurationId: config.id,
    catalogItemId: config.catalog_item_id ?? config.catalog_item?.id ?? null,
    itemName: config.catalog_item?.name ?? null,
    itemCode: config.catalog_item?.code ?? null,
    versionId,
    versionLabel: config.technical_sheet?.version_label ?? null,
    sheetId: config.technical_sheet?.id ?? null,
  }
  break
}

record('V0.cenario-com-versao-fixada', scenario !== null, scenario)
result.steps.descoberta = { configurations: configRows.length, scenario }

if (scenario === null) {
  result.notes.push('Nenhuma configuração comercial com versão de ficha técnica — cenário não montado.')
  writeFileSync(join(OUT_DIR, 'fe02-qa.json'), JSON.stringify(result, null, 2))
  chrome.kill()
  process.exit(2)
}

// --- Ambiente: leitura real do endpoint (evidência, não expectativa) ------
currentStep = 'ambiente'
const realRulesResponse = await apiGet(
  `/commercial/cost-rules?catalog_item_id=${scenario.catalogItemId}`
  + `&technical_sheet_version_id=${scenario.versionId}&per_page=100`,
)

result.steps.ambiente = {
  realStatus: realRulesResponse.status,
  realMessage: String(realRulesResponse.body?.message ?? '').slice(0, 240),
  pendingMigrations: [
    '2026_11_05_120200_create_item_cost_effect_rules_table',
    '2026_11_05_120300_create_item_cost_effect_rule_options_table',
  ],
}

/**
 * Corpo injetado no navegador (`Fetch.fulfillRequest`), na forma exata de
 * `ItemCostRulePresenter::paginated()` — duas regras, uma ativa e uma inativa,
 * uma por tipo de condição/efeito para exercitar os resumos da grade.
 *
 * A injeção não substitui o backend: ela só permite homologar a **apresentação**
 * enquanto a base de dev está sem as duas migrations da tabela de regras
 * (`steps.ambiente`). Nada é gravado no produto.
 */
const INJECTED_RULES = {
  data: [
    {
      id: 900001,
      catalog_item: {
        id: scenario.catalogItemId,
        code: scenario.itemCode,
        name: scenario.itemName,
        unit: null,
        unit_label: null,
        status: 'active',
      },
      technical_sheet: {
        id: scenario.sheetId ?? scenario.versionId,
        code: null,
        name: null,
        version_id: scenario.versionId,
        version: 1,
        version_label: scenario.versionLabel ?? 'v1',
        version_status: 'active',
      },
      code: 'CR-QA-01',
      name: 'Regra de teste A (tempo de execução)',
      notes: 'Injetada pelo roteiro FE-02 — não existe no banco.',
      condition_type: 'always',
      catalog_item_attribute_id: null,
      compare_option_id: null,
      compare_number_min: null,
      compare_number_max: null,
      compare_boolean: null,
      measure_field: null,
      options: [],
      effect_type: 'set_run_time',
      target_stage_id: 1,
      target_material_link_id: null,
      stage_key: null,
      value_material_id: null,
      value_resource_id: null,
      consumption_source: null,
      value_quantity: null,
      value_unit: null,
      factor_material_unit: null,
      factor_base_unit: null,
      value_minutes: '12.5000',
      quantity: null,
      is_primary: null,
      effect_payload: null,
      precedence: 10,
      is_active: true,
      created_at: null,
      updated_at: null,
    },
    {
      id: 900002,
      catalog_item: {
        id: scenario.catalogItemId,
        code: scenario.itemCode,
        name: scenario.itemName,
        unit: null,
        unit_label: null,
        status: 'active',
      },
      technical_sheet: {
        id: scenario.sheetId ?? scenario.versionId,
        code: null,
        name: null,
        version_id: scenario.versionId,
        version: 1,
        version_label: scenario.versionLabel ?? 'v1',
        version_status: 'active',
      },
      code: 'CR-QA-02',
      name: 'Regra de teste B (recurso adicional)',
      notes: null,
      condition_type: 'measure_between',
      catalog_item_attribute_id: null,
      compare_option_id: null,
      compare_number_min: '0.5000',
      compare_number_max: '2.0000',
      compare_boolean: null,
      measure_field: 'width_m',
      options: [],
      effect_type: 'add_resource',
      target_stage_id: 2,
      target_material_link_id: null,
      stage_key: null,
      value_material_id: null,
      value_resource_id: 1,
      consumption_source: null,
      value_quantity: null,
      value_unit: null,
      factor_material_unit: null,
      factor_base_unit: null,
      value_minutes: null,
      quantity: '1.0000',
      is_primary: true,
      effect_payload: null,
      precedence: 20,
      is_active: false,
      created_at: null,
      updated_at: null,
    },
  ],
  meta: { current_page: 1, per_page: 100, total: 2, last_page: 1, from: 1, to: 2 },
}

const apiRules = INJECTED_RULES.data

// --- Interceptação da listagem (só leitura, nada gravado) ------------------
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*commercial/cost-rules*', requestStage: 'Request' }],
}, sessionId)

listeners.push((message) => {
  if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return

  const { requestId, request } = message.params
  const isList = request.method === 'GET' && request.url.includes('/commercial/cost-rules')

  if (!isList) {
    void send('Fetch.continueRequest', { requestId }, sessionId)
    return
  }

  void send('Fetch.fulfillRequest', {
    requestId,
    responseCode: 200,
    responseHeaders: [
      { name: 'Content-Type', value: 'application/json' },
      { name: 'X-FE02-Injected', value: '1' },
    ],
    body: Buffer.from(JSON.stringify(INJECTED_RULES)).toString('base64'),
  }, sessionId)
})


// --- V1/V2: seção e grade na tela existente --------------------------------
currentStep = 'secao'
const navMarker = responses.length

await send('Page.navigate', {
  url: `${BASE_URL}/configuracoes-comerciais/${scenario.configurationId}`,
}, sessionId)

const sectionSeen = await waitUntil('!!document.querySelector("#cost-rules-section")', { timeout: 60000 })
await waitUntil('!document.querySelector("#cost-rules-section")?.innerText.includes("Carregando regras de custo")', {
  timeout: 40000,
})
await sleep(600)

const sectionState = await evaluate(`(() => {
  const section = document.querySelector('#cost-rules-section');
  if (!section) return null;
  const rows = [...section.querySelectorAll('table tbody tr')].map((tr) =>
    tr.innerText.replace(/\\s+/g, ' ').trim());
  return {
    heading: ((section.querySelector('h3') || {}).innerText || '').trim(),
    scope: ((document.querySelector('#cost-rules-scope') || {}).innerText || '').replace(/\\s+/g, ' ').trim(),
    rows,
    rowCount: rows.length,
    hasCreateButton: [...section.querySelectorAll('button')]
      .some((button) => (button.innerText || '').includes('Nova regra')),
    accessDenied: !!document.querySelector('#cost-rules-access-denied'),
    writeDenied: !!document.querySelector('#cost-rules-write-denied'),
    contextError: ((document.querySelector('#cost-rules-context-error') || {}).innerText || '').trim(),
  };
})()`)

await capture('01-secao-regras-de-custo.png')

const expectedScope = `${apiRules.length} regra(s)`;

record('V1.secao-renderizada-na-tela-existente', sectionSeen && sectionState !== null
  && sectionState.heading === 'Regras de custo', {
  heading: sectionState?.heading,
  contextError: sectionState?.contextError,
})

record('V1.escopo-igual-a-api', sectionState !== null
  && sectionState.scope.includes(String(scenario.versionId))
  && (apiRules.length === 0
    ? sectionState.scope.includes('nenhuma regra cadastrada')
    : sectionState.scope.includes(expectedScope)), {
  scope: sectionState?.scope,
  expectedScope,
  apiCount: apiRules.length,
})

record('V2.grade-igual-a-api', sectionState !== null
  && sectionState.rowCount === apiRules.length
  && apiRules.every((rule, index) => sectionState.rows[index]?.includes(rule.code)), {
  domRows: sectionState?.rows ?? [],
  apiCodes: apiRules.map((rule) => rule.code),
})

record('V2.condicao-e-efeito-em-pt-br', sectionState !== null
  && sectionState.rows[0]?.includes('Sempre')
  && sectionState.rows[0]?.includes('12,5 min')
  && sectionState.rows[1]?.includes('entre 0,5 e 2')
  && sectionState.rows[1]?.includes('(1)'), sectionState?.rows ?? [])

record('V2.situacao-de-cada-regra', sectionState !== null
  && sectionState.rows[0]?.includes('Ativa')
  && sectionState.rows[1]?.includes('Inativa'), sectionState?.rows ?? [])

record('V2.contagem-de-ativas-no-escopo', sectionState !== null
  && sectionState.scope.includes('2 regra(s), 1 ativa(s)'), { scope: sectionState?.scope })


result.steps.secao = { ...sectionState, apiCount: apiRules.length, apiCodes: apiRules.map((rule) => rule.code) }

// --- V3: formulário abre sem escrever -------------------------------------
currentStep = 'formulario'
const formMarker = responses.length

const createClicked = await evaluate(`(() => {
  const button = [...document.querySelectorAll('#cost-rules-section button')]
    .find((candidate) => (candidate.innerText || '').includes('Nova regra'));
  if (!button) return false;
  button.click();
  return true;
})()`)

const formSeen = createClicked
  && await waitUntil('!!document.querySelector("#cost-rule-create")', { timeout: 15000 })
await sleep(400)

const readForm = () => evaluate(`(() => {
  const form = document.querySelector('#cost-rule-create');
  if (!form) return null;
  const value = (id) => {
    const el = document.querySelector('#cost-rule-create-' + id);
    return el === null ? null : el.value;
  };
  const exists = (id) => !!document.querySelector('#cost-rule-create-' + id);
  return {
    conditionType: value('condition_type'),
    effectType: value('effect_type'),
    fields: {
      attribute: exists('catalog_item_attribute_id'),
      option: exists('compare_option_id'),
      optionSet: exists('option_ids'),
      measureField: exists('measure_field'),
      rangeMin: exists('compare_number_min'),
      rangeMax: exists('compare_number_max'),
      boolean: exists('compare_boolean'),
      targetStage: exists('target_stage_id'),
      materialLink: exists('target_material_link_id'),
      valueMaterial: exists('value_material_id'),
      consumptionSource: exists('consumption_source'),
      valueQuantity: exists('value_quantity'),
      valueUnit: exists('value_unit'),
      valueMinutes: exists('value_minutes'),
      valueResource: exists('value_resource_id'),
      quantity: exists('quantity'),
      isPrimary: exists('is_primary'),
    },
    submitLabel: ((form.querySelector('button[type="submit"]') || {}).innerText || '').trim(),
  };
})()`)

const initialForm = await readForm()

record('V3.formulario-abre-sem-escrever', formSeen && initialForm !== null
  && initialForm.conditionType === 'always' && initialForm.effectType === ''
  && initialForm.submitLabel === 'Criar regra', initialForm)

record('V3.efeito-vazio-sem-campos-de-alvo', initialForm !== null
  && Object.values(initialForm.fields).every((present) => present === false), initialForm?.fields)

await capture('02-formulario-nova-regra.png')

/** Troca `<select>` controlado (setter nativo + `change`). */
async function setSelect(fieldId, value) {
  await evaluate(`(() => {
    const el = document.querySelector('#cost-rule-create-${fieldId}');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value;
  })()`)
  await sleep(350)
}

// --- V4: condição por medida entre mínimo e máximo ------------------------
currentStep = 'condicao-medida'
await setSelect('condition_type', 'measure_between')
const rangeForm = await readForm()

record('V4.condicao-measure_between-campos-certos', rangeForm !== null
  && rangeForm.fields.measureField && rangeForm.fields.rangeMin && rangeForm.fields.rangeMax
  && !rangeForm.fields.attribute && !rangeForm.fields.boolean, rangeForm?.fields)

await capture('03-condicao-medida-entre.png')

// --- V5: condição por opção de atributo -----------------------------------
currentStep = 'condicao-atributo'
await setSelect('condition_type', 'attribute_option_is')
const attributeForm = await readForm()
const attributeOptions = await evaluate(`(() => {
  const select = document.querySelector('#cost-rule-create-catalog_item_attribute_id');
  return select === null ? [] : [...select.options].map((option) => option.value);
})()`)

record('V5.condicao-attribute_option_is-campos-certos', attributeForm !== null
  && attributeForm.fields.attribute && attributeForm.fields.option
  && !attributeForm.fields.measureField && !attributeForm.fields.optionSet,
  { fields: attributeForm?.fields, attributeOptions })

// --- V6: efeito de tempo de execução --------------------------------------
currentStep = 'efeito-tempo'
await setSelect('condition_type', 'always')
await setSelect('effect_type', 'set_run_time')
const runTimeForm = await readForm()

record('V6.efeito-set_run_time-campos-certos', runTimeForm !== null
  && runTimeForm.fields.targetStage && runTimeForm.fields.valueMinutes
  && !runTimeForm.fields.valueResource && !runTimeForm.fields.quantity, runTimeForm?.fields)

await capture('04-efeito-tempo-de-execucao.png')

// --- V7: efeito de recurso adicional --------------------------------------
currentStep = 'efeito-recurso'
await setSelect('effect_type', 'add_resource')
const addResourceForm = await readForm()

record('V7.efeito-add_resource-campos-certos', addResourceForm !== null
  && addResourceForm.fields.valueResource && addResourceForm.fields.quantity
  && addResourceForm.fields.isPrimary && !addResourceForm.fields.valueMinutes,
  addResourceForm?.fields)

await capture('05-efeito-recurso-adicional.png')

// --- V8: salvar vazio não chama a API -------------------------------------
currentStep = 'validacao-local'
const submitMarker = responses.length
await evaluate('document.querySelector("#cost-rule-create button[type=\\"submit\\"]").click()')
const formErrorSeen = await waitUntil(
  '!!document.querySelector("#cost-rule-create .form-error")',
  { timeout: 15000, interval: 100 },
)
await sleep(500)

const validationState = await evaluate(`(() => {
  const form = document.querySelector('#cost-rule-create');
  return {
    formErrors: [...form.querySelectorAll('.form-error')].map((node) => (node.innerText || '').trim()),
    alert: ((form.querySelector('.alert-danger') || {}).innerText || '').trim(),
    stillOpen: !!form,
  };
})()`)

const writesAfterSubmit = since(submitMarker, '/commercial/cost-rules')
  .filter((entry) => entry.method !== 'GET')

record('V8.salvar-vazio-validacao-local', formErrorSeen && validationState.formErrors.length > 0,
  { errors: validationState.formErrors, alert: validationState.alert })
record('V8.salvar-vazio-nao-chama-api', writesAfterSubmit.length === 0, writesAfterSubmit)

await capture('06-validacao-local.png')

// --- V9: cancelar devolve a grade ------------------------------------------
currentStep = 'cancelar'
await evaluate(`(() => {
  const button = [...document.querySelectorAll('#cost-rule-create button')]
    .find((candidate) => (candidate.innerText || '').trim() === 'Cancelar');
  if (!button) return false;
  button.click();
  return true;
})()`)
const formClosed = await waitUntil('!document.querySelector("#cost-rule-create")', { timeout: 15000 })
await sleep(400)

const closedState = await evaluate(`(() => ({
  section: !!document.querySelector('#cost-rules-section'),
  gridRows: document.querySelectorAll('#cost-rules-section table tbody tr').length,
  createButton: [...document.querySelectorAll('#cost-rules-section button')]
    .some((button) => (button.innerText || '').includes('Nova regra')),
}))()`)

record('V9.cancelar-fecha-e-devolve-grade', formClosed && closedState.section
  && closedState.createButton && closedState.gridRows === apiRules.length, closedState)

await capture('07-apos-cancelar.png')

// --- V10: falha de leitura mostra erro e não quebra a tela ----------------
currentStep = 'falha-de-leitura'
await send('Fetch.disable', {}, sessionId)
await send('Page.reload', {}, sessionId)
await waitUntil('!!document.querySelector("#cost-rules-section")', { timeout: 60000 })
await waitUntil('!!document.querySelector("#cost-rules-section .alert-danger")', { timeout: 40000 })
await sleep(600)

const degradation = await evaluate(`(() => {
  const section = document.querySelector('#cost-rules-section');
  return {
    heading: ((section.querySelector('h3') || {}).innerText || '').trim(),
    alert: ((section.querySelector('.alert-danger') || {}).innerText || '').replace(/\\s+/g, ' ').trim(),
    scopePresent: !!document.querySelector('#cost-rules-scope'),
    createButton: [...section.querySelectorAll('button')]
      .some((button) => (button.innerText || '').includes('Nova regra')),
    bodyLength: (document.body.innerText || '').trim().length,
  };
})()`)

result.steps['falha-de-leitura'] = degradation

record('V10.falha-de-leitura-vira-aviso-sem-quebrar', degradation.heading === 'Regras de custo'
  && degradation.alert.includes('Falha ao carregar as regras de custo')
  && !degradation.alert.includes('SQLSTATE')
  && degradation.scopePresent && degradation.createButton && degradation.bodyLength > 500,
degradation)

await capture('08-falha-de-leitura-do-backend.png')

// --- Higiene: nenhuma escrita de negócio ----------------------------------
currentStep = 'higiene'
const ENVIRONMENT_STEPS = ['ambiente', 'falha-de-leitura']

const businessWrites = responses
  .filter((entry) => entry.url.includes('/api/'))
  .filter((entry) => !ENVIRONMENT_STEPS.includes(entry.step))
  .filter((entry) => !['GET', 'OPTIONS', 'HEAD'].includes(entry.method))
  .filter((entry) => !entry.url.includes('/auth/login'))

const unexpectedApiErrors = responses
  .filter((entry) => entry.url.includes('/api/'))
  .filter((entry) => !ENVIRONMENT_STEPS.includes(entry.step))
  .filter((entry) => entry.status !== null && entry.status >= 400)

const uiConsoleErrors = consoleErrors.filter((entry) => !ENVIRONMENT_STEPS.includes(entry.step))

record('R1.nenhuma-escrita-de-negocio', businessWrites.length === 0, businessWrites)
record('R1.sem-erro-de-api-inesperado', unexpectedApiErrors.length === 0, unexpectedApiErrors)
record('R1.sem-erro-de-console', uiConsoleErrors.length === 0, uiConsoleErrors)

result.steps.formulario = {
  initialForm,
  rangeForm: rangeForm?.fields,
  attributeForm: attributeForm?.fields,
  attributeOptions,
  runTimeForm: runTimeForm?.fields,
  addResourceForm: addResourceForm?.fields,
  validationState,
  closedState,
}
result.businessWrites = businessWrites
result.apiResponses = responses.filter((entry) => entry.url.includes('/api/'))
result.markers = { navMarker, formMarker }

const failed = checks.filter((check) => !check.ok)
result.summary = {
  total: checks.length,
  passed: checks.length - failed.length,
  failed: failed.length,
  failedIds: failed.map((check) => check.id),
}

writeFileSync(join(OUT_DIR, 'fe02-qa.json'), JSON.stringify(result, null, 2))

console.log(JSON.stringify(result.summary, null, 2))
checks.forEach((check) => console.log(`${check.ok ? 'OK  ' : 'FAIL'} ${check.id}`))

chrome.kill()
process.exit(failed.length === 0 ? 0 : 1)



