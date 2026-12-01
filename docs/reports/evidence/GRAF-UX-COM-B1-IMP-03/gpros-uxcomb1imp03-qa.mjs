/**
 * SPEC GRAF-UX-COM-B1-IMP-03 (W3) — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa no detalhe `/configuracoes-comerciais/<id>` que a **manutenção das
 * regras de custo** virou área secundária, sem mexer no motor, no contrato nem na
 * prévia de custo da W2.
 *
 * O que é provado, e como a expectativa é obtida:
 *  - **recolhida por padrão** — ao abrir o detalhe, `#cost-rules-panel` está
 *    `hidden`, o botão diz "Abrir manutenção" e **nenhuma** requisição de regras
 *    ou de ficha técnica sai (a área só carrega quando aberta);
 *  - **abrir é ação explícita** — o clique carrega listagem e contexto **uma**
 *    vez, sem escrita nenhuma;
 *  - **ordem funcional das colunas** — cabeçalhos e células conferidos contra a
 *    regra real (`GET /commercial/cost-rules`): nome + `código … · precedência …`,
 *    a condição ("Sempre") e o efeito (`Tempo de preparação de <etapa>: N min`,
 *    com o rótulo da etapa reimplementado a partir da versão da ficha);
 *  - **cadastro em três grupos** — `Identificação` / `Quando aplicar` / `O que
 *    alterar`, com **todos** os grupos de campo dentro de uma das três seções e
 *    nenhum campo sem grupo;
 *  - **vazio real** — configuração cuja versão não tem regra mostra o resumo
 *    "Nenhuma regra cadastrada nesta versão." e a grade vazia;
 *  - **higiene** — só `POST /auth/login` fora de métodos seguros, nenhuma
 *    consulta de custo (`/cost`) disparada pela área e console limpo.
 *
 * Uso: node .../gpros-uxcomb1imp03-qa.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9383
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-uxcomb1imp03-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/**
 * Cópias aprovadas — as mesmas constantes de `lib/itemCostRule.ts` e do
 * `ItemCostRulesSection`. Repetidas aqui de propósito: a expectativa do roteiro
 * não importa o módulo do produto (senão a verificação seria tautológica).
 */
const COST_RULE_SECTION_TITLE = 'Regras de custo'
const COST_RULE_OPEN_LABEL = 'Abrir manutenção'
const COST_RULE_CLOSE_LABEL = 'Recolher manutenção'
const COST_RULE_PANEL_CLOSED_HINT =
  'A prévia de custo usa as regras ativas desta versão. Abra a manutenção apenas para criar, '
  + 'alterar, ativar ou desativar uma regra.'
const COST_RULE_LIST_HEADERS = ['Regra', 'Quando se aplica', 'O que altera', 'Situação', 'Ações']
const COST_RULE_FORM_STEPS = ['identification', 'application', 'effect']
const COST_RULE_FORM_STEP_TITLES = ['Identificação', 'Quando aplicar', 'O que alterar']
const COST_RULE_EMPTY_SUMMARY = 'Nenhuma regra cadastrada nesta versão.'
const COST_RULES_ANCHOR_LABEL = 'Regras de custo'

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
      // Chrome ainda subindo.
    }
    await sleep(250)
  }
  throw new Error('DevTools não respondeu')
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
/*
 * A área de manutenção fica bem abaixo do topo da configuração: sem rolar até
 * ela, todas as capturas sairiam idênticas (só o cabeçalho da tela). O alvo é
 * rolado para o topo e o deslocamento do cabeçalho fixo é descontado.
 */
async function capture(name, selector = null) {
  if (selector) {
    const scrolled = await evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return false;
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      window.scrollBy(0, -90);
      return true;
    })()`)
    if (!scrolled) throw new Error(`captura ${name}: alvo ${selector} ausente`)
    await sleep(400)
  }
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

/*
 * Se o roteiro abortar (elemento esperado ausente, `evaluate` com exceção), o
 * resultado parcial precisa sobreviver: sem isso o defeito some e sobra só o
 * stack trace. O `flush` grava o que já foi medido e marca o veredito REPROVADO.
 */
let finished = false
const flush = (reason) => {
  if (finished) return
  finished = true
  const failed = checks.filter((check) => !check.ok).map((check) => check.id)
  const payload = {
    ...result,
    aborted: { step: currentStep, reason: String(reason && reason.message ? reason.message : reason) },
    summary: {
      checks: checks.length,
      passed: checks.length - failed.length,
      failed,
      veredito: 'REPROVADO',
      requests: responses.length,
      aborted: true,
    },
  }
  writeFileSync(join(OUT_DIR, 'w3-qa.json'), JSON.stringify(payload, null, 2))
  const lines = [
    'SPEC GRAF-UX-COM-B1-IMP-03 (W3) — driver CDP (execucao abortada)',
    `etapa: ${currentStep}`,
    `motivo: ${payload.aborted.reason}`,
    '',
    ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id}`),
    '',
    `veredito: REPROVADO — abortado em "${currentStep}" com `
      + `${checks.length - failed.length}/${checks.length} verificacoes aprovadas`,
  ]
  writeFileSync(join(OUT_DIR, 'w3-qa-run.log'), `${lines.join('\n')}\n`)
  console.error(lines.join('\n'))
}
process.on('uncaughtException', (error) => {
  flush(error)
  process.exit(1)
})
process.on('unhandledRejection', (error) => {
  flush(error)
  process.exit(1)
})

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
const costRulePermissions = permissions.body?.data?.cost_rules ?? null
result.steps.permissions = { status: permissions.status, costRules: costRulePermissions }

record('V0.login-e-permissoes', loggedIn.hasToken && permissions.status === 200, {
  pathnameAposLogin: loggedIn.pathname,
  hasToken: loggedIn.hasToken,
  permissionsStatus: permissions.status,
  camposDoLogin: { emailConfere: loginFields?.email === email, tentativasDePreenchimento: loginAttempts },
})

const optionsResponse = await api('/api/v1/commercial/configurations/options')
const items = optionsResponse.body?.data?.items ?? []
result.steps.options = { status: optionsResponse.status, items: items.length }

/**
 * Varre as configurações gravadas até achar **duas** amostras reais: uma cuja
 * versão fixada tem regra de custo (para a listagem) e outra sem regra (para o
 * estado vazio). Nada é criado: só leitura.
 */
let withRules = null
let withoutRules = null
const scan = []

for (const item of items) {
  const listed = await api(`/api/v1/commercial/configurations?catalog_item_id=${item.id}&per_page=100`)
  const rows = listed.body?.data ?? []

  for (const row of rows) {
    const detail = await api(`/api/v1/commercial/configurations/${row.id}`)
    const sheet = detail.body?.data?.technical_sheet ?? null

    if (detail.status !== 200 || sheet?.version_id == null) continue

    const rules = await api(
      `/api/v1/commercial/cost-rules?catalog_item_id=${item.id}`
      + `&technical_sheet_version_id=${sheet.version_id}&per_page=100`,
    )
    const count = (rules.body?.data ?? []).length

    scan.push({
      configurationId: row.id,
      itemId: item.id,
      versionId: sheet.version_id,
      status: rules.status,
      rules: count,
    })

    const sample = {
      configurationId: row.id,
      itemId: item.id,
      itemLabel: `${item.code} · ${item.name}`,
      versionId: sheet.version_id,
      versionLabel: sheet.version_label,
      sheetId: sheet.id,
      rules,
    }

    if (rules.status === 200 && count > 0 && withRules === null) withRules = sample
    if (rules.status === 200 && count === 0 && withoutRules === null) withoutRules = sample
  }
}

result.steps.scan = scan
result.steps.apiRetries = apiRetries

record(
  'V1.amostras-pelo-dado-real',
  withRules !== null && withoutRules !== null,
  {
    comRegra: withRules === null ? null : {
      configurationId: withRules.configurationId,
      itemLabel: withRules.itemLabel,
      versionId: withRules.versionId,
    },
    semRegra: withoutRules === null ? null : {
      configurationId: withoutRules.configurationId,
      itemLabel: withoutRules.itemLabel,
      versionId: withoutRules.versionId,
    },
    varridas: scan.length,
  },
)

if (withRules === null || withoutRules === null) {
  result.summary = {
    checks: checks.length,
    passed: checks.length - 1,
    failed: ['V1.amostras-pelo-dado-real'],
    veredito: 'REPROVADO',
  }
  writeFileSync(join(OUT_DIR, 'w3-qa.json'), JSON.stringify(result, null, 2))
  console.error('Sem amostra com e sem regra nas configurações gravadas — abortado sem escrever dado.')
  chrome.kill('SIGTERM')
  process.exit(1)
}

/**
 * Rótulos reimplementados de forma independente:
 *  - `stageChoiceLabel` (`ItemCostRulesSection`): `<sequência>. <rótulo> (<operação>)`;
 *  - `costRuleDecimalLabel` (`lib/itemCostRule.ts`): decimal sem zeros à direita.
 */
const stageChoiceLabel = (stage) => {
  const activation = stage.operation_name ?? stage.operation_code ?? 'operação'

  return stage.label !== null && stage.label !== undefined && stage.label !== ''
    ? `${stage.sequence}. ${stage.label} (${activation})`
    : `${stage.sequence}. ${activation}`
}

const decimalLabel = (value) => {
  if (value === null || value === undefined) return '—'
  const text = String(value).trim()
  if (text === '') return '—'
  if (!text.includes('.')) return text

  return text.replace(/0+$/, '').replace(/\.$/, '')
}

const ruleList = withRules.rules.body?.data ?? []
const rule = ruleList[0] ?? null
const activeCount = ruleList.filter((entry) => entry.is_active).length
const inactiveCount = ruleList.length - activeCount
const rulesPlural = ruleList.length === 1 ? 'regra' : 'regras'

const versionResponse = await api(`/api/v1/technical-sheets/${withRules.sheetId}/versions/${withRules.versionId}`)
const versionBody = versionResponse.body?.data ?? null
const versionStages = versionBody?.stages ?? []
const targetStage = rule === null
  ? null
  : versionStages.find((stage) => stage.id === rule.target_stage_id) ?? null

const expected = {
  ruleId: rule?.id ?? null,
  name: rule?.name ?? null,
  technical: rule === null ? null : `código ${rule.code} · precedência ${rule.precedence}`,
  condition: rule?.condition_type === 'always' ? 'Sempre' : null,
  effect: rule?.effect_type === 'set_setup_time' && targetStage !== null
    ? `Tempo de preparação de ${stageChoiceLabel(targetStage)}: ${decimalLabel(rule.value_minutes)} min`
    : null,
  status: rule?.is_active ? 'Ativa' : 'Inativa',
  summary: inactiveCount === 0
    ? `${ruleList.length} ${rulesPlural} · ${activeCount} ativa(s)`
    : `${ruleList.length} ${rulesPlural} · ${activeCount} ativa(s) · ${inactiveCount} inativa(s)`,
  rules: ruleList.length,
  ativas: activeCount,
}

result.steps.expectativa = {
  versao: { status: versionResponse.status, etapas: versionStages.length },
  regra: rule,
  esperado: expected,
}

// --- Leitura do DOM -------------------------------------------------------
const SECTION_STATE = `(() => {
  const section = document.querySelector('#cost-rules-section');
  const toggle = document.querySelector('#cost-rules-toggle');
  const panel = document.querySelector('#cost-rules-panel');
  const hint = document.querySelector('#cost-rules-maintenance-hint');
  const summary = document.querySelector('#cost-rules-summary');
  if (!section || !toggle || !panel) {
    return { presente: false, section: !!section, toggle: !!toggle, panel: !!panel };
  }
  const clean = (value) => (value ?? '').replace(/\\s+/g, ' ').trim();
  return {
    presente: true,
    titulo: clean(section.querySelector('.form-card-header h3')?.textContent),
    proposito: clean(section.querySelector('.form-card-header p:not(.form-hint)')?.textContent),
    toggleTexto: clean(toggle.textContent),
    ariaExpanded: toggle.getAttribute('aria-expanded'),
    ariaControls: toggle.getAttribute('aria-controls'),
    panelId: panel.id,
    panelHidden: panel.hasAttribute('hidden'),
    panelDisplay: getComputedStyle(panel).display,
    panelAltura: Math.round(panel.getBoundingClientRect().height),
    panelTextLength: (panel.textContent ?? '').length,
    hintTexto: clean(hint?.textContent),
    resumo: summary === null ? null : clean(summary.textContent),
    temCriar: !!document.querySelector('#cost-rules-create'),
    temAtualizar: !!document.querySelector('#cost-rules-refresh'),
    temFormulario: !!document.querySelector('#cost-rule-create'),
  };
})()`

const GRID_STATE = `(() => {
  const panel = document.querySelector('#cost-rules-panel');
  const table = panel ? panel.querySelector('table') : null;
  if (!table) return { tabela: false };
  const clean = (value) => (value ?? '').replace(/\\s+/g, ' ').trim();
  return {
    tabela: true,
    headers: Array.from(table.querySelectorAll('thead th')).map((th) => clean(th.textContent)),
    rows: Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => clean(td.textContent))),
    nomes: Array.from(table.querySelectorAll('.cost-rule-technical')).map((el) => clean(el.textContent)),
    textos: Array.from(table.querySelectorAll('.cost-rule-statement')).map((el) => clean(el.textContent)),
    vazio: clean(table.querySelector('tbody')?.textContent),
  };
})()`

const FORM_STATE = `(() => {
  const form = document.querySelector('#cost-rule-create');
  if (!form) return { form: false };
  const clean = (value) => (value ?? '').replace(/\\s+/g, ' ').trim();
  const sections = Array.from(form.querySelectorAll('section[data-step]')).map((section) => ({
    step: section.getAttribute('data-step'),
    label: section.getAttribute('aria-labelledby'),
    titulo: clean(section.querySelector('.cost-rule-step-head h4')?.textContent),
    indice: clean(section.querySelector('.cost-rule-step-index')?.textContent),
    descricao: clean(section.querySelector('.cost-rule-step-head .form-hint')?.textContent),
    campos: Array.from(section.querySelectorAll('.form-group')).map((group) => clean(group.querySelector('label')?.textContent)),
    ids: Array.from(section.querySelectorAll('input[id], select[id], textarea[id]')).map((el) => el.id),
  }));
  const groups = Array.from(form.querySelectorAll('.form-group')).map((group) => ({
    rotulo: clean(group.querySelector('label')?.textContent),
    step: group.getAttribute('data-step'),
    secao: group.closest('section[data-step]')?.getAttribute('data-step') ?? null,
  }));
  const allIds = Array.from(form.querySelectorAll('[id]')).map((el) => el.id);
  return {
    form: true,
    titulo: clean(form.querySelector('.form-card-header h3')?.textContent),
    sections,
    grupos: groups.length,
    semStep: groups.filter((group) => group.step === null).length,
    foraDaSecao: groups.filter((group) => group.step !== group.secao).map((group) => group.rotulo),
    porStep: {
      identification: groups.filter((group) => group.step === 'identification').length,
      application: groups.filter((group) => group.step === 'application').length,
      effect: groups.filter((group) => group.step === 'effect').length,
    },
    gruposDuplicados: allIds.filter((id, index) => allIds.indexOf(id) !== index),
    rotulos: groups.map((group) => group.rotulo),
  };
})()`

const countSince = (index, matcher) => responses.slice(index).filter(matcher).length
const isCostRuleList = (entry) => entry.method === 'GET' && /\/commercial\/cost-rules(\?|$)/.test(entry.url)
const isVersionDetail = (entry) => entry.method === 'GET' && /\/technical-sheets\/\d+\/versions\/\d+(\?|$)/.test(entry.url)
const isPreviewCall = (entry) => /\/commercial\/configurations\/\d+\/preview$/.test(entry.url)
const isUnsafe = (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method)
const DETAIL_URL = `${BASE_URL}/configuracoes-comerciais/${withRules.configurationId}`

/** Abre a configuração com regra e espera a seção de regras montar. */
async function openDetail(url, stepName) {
  currentStep = stepName
  const index = responses.length
  await send('Page.navigate', { url }, sessionId)
  const ready = await waitUntil('!!document.querySelector("#cost-rules-section")', { timeout: 60000 })
  await sleep(2500)
  return { index, ready }
}

// --- V2: recolhida por padrão, sem requisição em segundo plano -----------
const v2 = await openDetail(DETAIL_URL, 'V2-recolhida')
const collapsed = await evaluate(SECTION_STATE)
await capture('01-w3-area-recolhida.png', '#cost-rules-section')

const v2ListCalls = countSince(v2.index, isCostRuleList)
const v2VersionCalls = countSince(v2.index, isVersionDetail)

record(
  'V2.area-recolhida-por-padrao-sem-requisicao',
  v2.ready
    && collapsed.presente
    && collapsed.titulo === COST_RULE_SECTION_TITLE
    && collapsed.ariaExpanded === 'false'
    && collapsed.ariaControls === 'cost-rules-panel'
    && collapsed.panelId === 'cost-rules-panel'
    && collapsed.panelHidden === true
    && collapsed.panelDisplay === 'none'
    && collapsed.panelAltura === 0
    && collapsed.toggleTexto === COST_RULE_OPEN_LABEL
    && collapsed.hintTexto === COST_RULE_PANEL_CLOSED_HINT
    && collapsed.temCriar === false
    && collapsed.temAtualizar === false
    && v2ListCalls === 0
    && v2VersionCalls === 0,
  {
    secao: collapsed,
    chamadasDeRegrasNaAbertura: v2ListCalls,
    chamadasDeVersaoNaAbertura: v2VersionCalls,
    url: DETAIL_URL,
  },
)

// --- V3: abrir é ação explícita (carrega uma vez, não escreve) -----------
currentStep = 'V3-abrir'
const beforeOpen = responses.length
await evaluate('document.querySelector("#cost-rules-toggle").click()')
const opened = await waitUntil(
  `(() => {
    const panel = document.querySelector('#cost-rules-panel');
    if (!panel || panel.hasAttribute('hidden')) return false;
    const summary = document.querySelector('#cost-rules-summary');
    return summary !== null && !!panel.querySelector('table');
  })()`,
  { timeout: 30000 },
)
await sleep(1200)

const openState = await evaluate(SECTION_STATE)
await capture('02-w3-area-aberta.png', '#cost-rules-section')

const v3ListCalls = countSince(beforeOpen, isCostRuleList)
const v3VersionCalls = countSince(beforeOpen, isVersionDetail)
const v3Unsafe = responses.slice(beforeOpen).filter(isUnsafe)

record(
  'V3.abrir-carrega-uma-vez-sem-escrever',
  opened
    && openState.ariaExpanded === 'true'
    && openState.toggleTexto === COST_RULE_CLOSE_LABEL
    && openState.panelHidden === false
    && openState.panelAltura > 0
    && openState.temCriar === true
    && openState.temAtualizar === true
    && openState.resumo !== null
    && openState.resumo.startsWith(expected.summary)
    && v3ListCalls === 1
    && v3VersionCalls === 1
    && v3Unsafe.length === 0,
  {
    aberta: openState,
    chamadasDeRegras: v3ListCalls,
    chamadasDeVersao: v3VersionCalls,
    escritas: v3Unsafe.map((entry) => `${entry.method} ${entry.url}`),
    resumoEsperado: expected.summary,
  },
)

// --- V4: colunas na ordem funcional, com a regra real --------------------
currentStep = 'V4-listagem'
const grid = await evaluate(GRID_STATE)
await capture('03-w3-listagem-colunas.png', '#cost-rules-panel table')

const firstRow = grid.tabela ? (grid.rows[0] ?? []) : []

record(
  'V4.colunas-funcionais-com-dado-real',
  grid.tabela === true
    && JSON.stringify(grid.headers) === JSON.stringify(COST_RULE_LIST_HEADERS)
    && grid.rows.length === expected.rules
    && grid.nomes[0] === expected.technical
    && firstRow[0] !== undefined
    && firstRow[0].includes(expected.name)
    && firstRow[0].includes(expected.technical)
    && firstRow[1] === expected.condition
    && firstRow[2] === expected.effect
    && firstRow[3] === expected.status
    && !grid.headers.some((header) => ['Código', 'Precedência'].includes(header)),
  {
    headers: grid.headers,
    esperados: COST_RULE_LIST_HEADERS,
    linhas: grid.rows.length,
    regrasEsperadas: expected.rules,
    primeiraLinha: firstRow,
    nomeTecnico: grid.nomes[0] ?? null,
    tecnicoEsperado: expected.technical,
    condicaoEsperada: expected.condition,
    efeitoEsperado: expected.effect,
  },
)

// --- V5: recolher sem requisição e reabrir pelo atalho do cabeçalho -------
currentStep = 'V5-recolher'
const beforeClose = responses.length
await evaluate('document.querySelector("#cost-rules-toggle").click()')
const closedAgain = await waitUntil(
  "document.querySelector('#cost-rules-panel')?.hasAttribute('hidden') === true",
  { timeout: 15000 },
)
await sleep(1000)

const closedState = await evaluate(SECTION_STATE)
await capture('04-w3-area-recolhida-de-novo.png', '#cost-rules-section')

const v5CloseUnsafe = responses.slice(beforeClose).filter(isUnsafe)
const v5CloseListCalls = countSince(beforeClose, isCostRuleList)

record(
  'V5.recolher-sem-requisicao',
  closedAgain
    && closedState.panelHidden === true
    && closedState.panelDisplay === 'none'
    && closedState.ariaExpanded === 'false'
    && closedState.toggleTexto === COST_RULE_OPEN_LABEL
    && closedState.hintTexto === COST_RULE_PANEL_CLOSED_HINT
    && closedState.temCriar === false
    && v5CloseListCalls === 0
    && v5CloseUnsafe.length === 0,
  {
    recolhida: closedState,
    chamadasDeRegrasAoRecolher: v5CloseListCalls,
    escritas: v5CloseUnsafe.map((entry) => `${entry.method} ${entry.url}`),
  },
)

currentStep = 'V5-atalho'
const beforeShortcut = responses.length
const shortcutPresent = await evaluate('!!document.querySelector("#configuration-cost-rules-link")')
await evaluate('document.querySelector("#configuration-cost-rules-link").click()')
const openedByShortcut = await waitUntil(
  `(() => {
    const panel = document.querySelector('#cost-rules-panel');
    return !!panel && !panel.hasAttribute('hidden') && !!panel.querySelector('table');
  })()`,
  { timeout: 30000 },
)
await sleep(1200)

const shortcutState = await evaluate(`(() => ({
  hash: location.hash,
  ariaExpanded: document.querySelector('#cost-rules-toggle')?.getAttribute('aria-expanded') ?? null,
  resumo: (document.querySelector('#cost-rules-summary')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
  rotuloDoLink: (document.querySelector('#configuration-cost-rules-link')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
}))()`)
await capture('05-w3-atalho-do-cabecalho.png', '#configuration-cost-rules')

const v5ShortcutListCalls = countSince(beforeShortcut, isCostRuleList)

record(
  'V5.atalho-do-cabecalho-abre-a-area',
  shortcutPresent
    && openedByShortcut
    && shortcutState.hash === '#configuration-cost-rules'
    && shortcutState.ariaExpanded === 'true'
    && shortcutState.resumo.startsWith(expected.summary)
    && shortcutState.rotuloDoLink === COST_RULES_ANCHOR_LABEL
    && v5ShortcutListCalls === 1,
  {
    atalho: shortcutState,
    chamadasDeRegrasPeloAtalho: v5ShortcutListCalls,
  },
)

const afterShortcutUnsafe = responses.slice(beforeShortcut).filter(isUnsafe)

record(
  'V5.atalho-nao-escreve',
  afterShortcutUnsafe.length === 0,
  { escritas: afterShortcutUnsafe.map((entry) => `${entry.method} ${entry.url}`) },
)

// --- V6: versão sem regra mostra o vazio real ----------------------------
const EMPTY_DETAIL_URL = `${BASE_URL}/configuracoes-comerciais/${withoutRules.configurationId}`
const v6 = await openDetail(EMPTY_DETAIL_URL, 'V6-vazio')

const emptyCollapsed = await evaluate(SECTION_STATE)
await evaluate('document.querySelector("#cost-rules-toggle")?.click()')
const emptyOpened = await waitUntil(
  "document.querySelector('#cost-rules-panel')?.hasAttribute('hidden') === false",
  { timeout: 30000 },
)
const emptyLoaded = await waitUntil(
  `(() => {
    const summary = document.querySelector('#cost-rules-summary');
    return summary !== null && summary.textContent.includes('Nenhuma regra cadastrada');
  })()`,
  { timeout: 30000 },
)
await sleep(800)

const emptyState = await evaluate(SECTION_STATE)
const emptyGrid = await evaluate(GRID_STATE)
await capture('06-w3-versao-sem-regra.png', '#cost-rules-section')

const v6Unsafe = responses.slice(v6.index).filter(isUnsafe)

record(
  'V6.versao-sem-regra-mostra-vazio',
  v6.ready
    && emptyCollapsed.panelHidden === true
    && emptyOpened
    && emptyLoaded
    && emptyState.resumo.startsWith(COST_RULE_EMPTY_SUMMARY)
    && emptyGrid.tabela === true
    && emptyGrid.rows.every((row) => row.length <= 1)
    && emptyGrid.vazio.includes('Nenhuma regra de custo cadastrada para esta versão.')
    && v6Unsafe.length === 0,
  {
    url: EMPTY_DETAIL_URL,
    recolhidaAntesDeAbrir: emptyCollapsed.panelHidden,
    resumo: emptyState.resumo,
    vazioDaGrade: emptyGrid.vazio,
    linhas: emptyGrid.rows.length,
    escritas: v6Unsafe.map((entry) => `${entry.method} ${entry.url}`),
  },
)

// --- V7: cadastro em três grupos, sem perder nem duplicar campo ----------
const v7 = await openDetail(DETAIL_URL, 'V7-cadastro')
await evaluate('document.querySelector("#cost-rules-toggle")?.click()')
await waitUntil(
  "document.querySelector('#cost-rules-panel')?.hasAttribute('hidden') === false",
  { timeout: 30000 },
)
await waitUntil('!!document.querySelector("#cost-rules-create")', { timeout: 30000 })

currentStep = 'V7-abrir-formulario'
const beforeForm = responses.length
await evaluate('document.querySelector("#cost-rules-create").click()')
const formOpened = await waitUntil('!!document.querySelector("#cost-rule-create")', { timeout: 20000 })
await sleep(600)

const formInitial = await evaluate(FORM_STATE)
await capture('07-w3-cadastro-tres-grupos.png', '#cost-rule-create-step-identification')

/*
 * Trocar a condição e o efeito faz aparecer os campos condicionais: eles têm de
 * nascer **dentro** do grupo certo, sem grupo sem `data-step`.
 */
await evaluate(`(() => {
  const el = document.querySelector('#cost-rule-create-condition_type');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(el, 'attribute_option_is');
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`)
await sleep(700)

const formAfterCondition = await evaluate(FORM_STATE)
await capture('08-w3-cadastro-condicao-campos.png', '#cost-rule-create-step-application')

await evaluate(`(() => {
  const el = document.querySelector('#cost-rule-create-effect_type');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(el, 'set_material_consumption');
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()`)
await sleep(700)

const formAfterEffect = await evaluate(FORM_STATE)
await capture('09-w3-cadastro-efeito-campos.png', '#cost-rule-create-step-effect')

const stepTitles = formInitial.form
  ? formInitial.sections.map((section) => section.titulo)
  : []
const stepIds = formInitial.form ? formInitial.sections.map((section) => section.step) : []
const stepIndexes = formInitial.form ? formInitial.sections.map((section) => section.indice) : []
const applicationLabels = formAfterCondition.form
  ? formAfterCondition.sections.find((section) => section.step === 'application')?.campos ?? []
  : []
const effectLabels = formAfterEffect.form
  ? formAfterEffect.sections.find((section) => section.step === 'effect')?.campos ?? []
  : []

const v7Unsafe = responses.slice(beforeForm).filter(isUnsafe)

record(
  'V7.cadastro-em-tres-grupos',
  v7.ready
    && formOpened
    && formInitial.form === true
    && JSON.stringify(stepIds) === JSON.stringify(COST_RULE_FORM_STEPS)
    && JSON.stringify(stepTitles) === JSON.stringify(COST_RULE_FORM_STEP_TITLES)
    && JSON.stringify(stepIndexes) === JSON.stringify(['1', '2', '3'])
    && formInitial.sections.every((section) => (section.label ?? '').endsWith(`-step-${section.step}`))
    && formInitial.sections.every((section) => (section.descricao ?? '').length > 0)
    && formInitial.porStep.identification === 3
    && formInitial.semStep === 0
    && formInitial.foraDaSecao.length === 0
    && formInitial.gruposDuplicados.length === 0
    && formAfterCondition.foraDaSecao.length === 0
    && formAfterCondition.semStep === 0
    && formAfterCondition.porStep.application > formInitial.porStep.application
    && ['Característica', 'Opção comparada'].every((label) => applicationLabels.includes(label))
    && formAfterEffect.foraDaSecao.length === 0
    && formAfterEffect.semStep === 0
    && formAfterEffect.porStep.effect > formInitial.porStep.effect
    && ['Material alvo', 'Origem da quantidade', 'Quantidade consumida']
      .every((label) => effectLabels.includes(label))
    && v7Unsafe.length === 0,
  {
    formulario: formInitial,
    aposCondicao: { porStep: formAfterCondition.porStep, campos: applicationLabels },
    aposEfeito: { porStep: formAfterEffect.porStep, campos: effectLabels },
    escritas: v7Unsafe.map((entry) => `${entry.method} ${entry.url}`),
  },
)

// --- V8: cancelar não grava e a higiene fecha ----------------------------
currentStep = 'V8-cancelar'
const beforeCancel = responses.length
const cancelClicked = await evaluate(`(() => {
  const form = document.querySelector('#cost-rule-create');
  if (!form) return false;
  const button = Array.from(form.querySelectorAll('button[type="button"]'))
    .find((candidate) => (candidate.textContent ?? '').trim() === 'Cancelar');
  if (!button) return false;
  button.click();
  return true;
})()`)
const formClosed = await waitUntil('!document.querySelector("#cost-rule-create")', { timeout: 15000 })
await sleep(600)

const afterCancel = await evaluate(SECTION_STATE)
const v8CancelUnsafe = responses.slice(beforeCancel).filter(isUnsafe)

record(
  'V8.cancelar-fecha-sem-gravar',
  cancelClicked
    && formClosed
    && afterCancel.temFormulario === false
    && afterCancel.temCriar === true
    && afterCancel.resumo !== null
    && v8CancelUnsafe.length === 0,
  {
    cancelou: cancelClicked,
    secaoDepois: afterCancel,
    escritas: v8CancelUnsafe.map((entry) => `${entry.method} ${entry.url}`),
  },
)

// --- V9: higiene geral ----------------------------------------------------
currentStep = 'V9-higiene'
const unsafeRequests = responses.filter(isUnsafe)
const unexpectedWrites = unsafeRequests.filter(
  (entry) => !(entry.method === 'POST' && /\/auth\/login$/.test(entry.url)),
)
const previewCalls = responses.filter(isPreviewCall)
const apiErrors = responses.filter(
  (entry) => entry.status !== null && entry.status >= 400 && !/\/auth\/login$/.test(entry.url),
)
const consoleErrorsUnexpected = consoleErrors.filter(
  (entry) => !/responded with a status of (401|422)/.test(entry.text),
)

record(
  'V9.higiene-da-execucao',
  unexpectedWrites.length === 0 && previewCalls.length === 0 && consoleErrorsUnexpected.length === 0,
  {
    escritasInesperadas: unexpectedWrites.map((entry) => `${entry.method} ${entry.url}`),
    chamadasDePreviaDeCusto: previewCalls.map((entry) => `${entry.method} ${entry.url}`),
    errosDeConsole: consoleErrorsUnexpected,
    respostasComErro: apiErrors.map((entry) => `${entry.status} ${entry.url}`),
    requisicoes: responses.length,
  },
)

// --- Resumo ---------------------------------------------------------------
currentStep = 'resumo'
finished = true
const failed = checks.filter((check) => !check.ok).map((check) => check.id)

result.summary = {
  checks: checks.length,
  passed: checks.length - failed.length,
  failed,
  veredito: failed.length === 0 ? 'APROVADO' : 'REPROVADO',
  requests: responses.length,
  unsafeRequests: unsafeRequests.map((entry) => `${entry.step} ${entry.method} ${entry.url}`),
  apiErrors: apiErrors.map((entry) => `${entry.status} ${entry.url}`),
  consoleErrors,
}

writeFileSync(join(OUT_DIR, 'w3-qa.json'), JSON.stringify(result, null, 2))

const logLines = [
  'SPEC GRAF-UX-COM-B1-IMP-03 (W3) — driver CDP',
  `data: ${result.generatedAt}`,
  `url base: ${BASE_URL}`,
  `usuario: ${email}`,
  `amostras: configuracao ${withRules.configurationId} (${expected.rules} regra(s)) e `
    + `${withoutRules.configurationId} (0 regra(s))`,
  '',
  ...checks.map((check) => `${check.ok ? 'OK   ' : 'FALHA'} ${check.id}`),
  '',
  `veredito: ${result.summary.veredito} - ${result.summary.passed}/${result.summary.checks} verificacoes`,
  `requisicoes observadas: ${responses.length}`,
  `escritas fora do login: ${unexpectedWrites.length}`,
  `consultas de previa de custo: ${previewCalls.length}`,
  `erros de console: ${consoleErrorsUnexpected.length}`,
  `capturas: ${screenshots.join(', ')}`,
]

writeFileSync(join(OUT_DIR, 'w3-qa-run.log'), `${logLines.join('\n')}\n`)
console.log(logLines.join('\n'))

socket.close()
chrome.kill('SIGTERM')

process.exit(failed.length === 0 ? 0 : 1)

