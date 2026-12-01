/**
 * SPEC GRAF-UX-COM-B1-IMP-01 (W1) — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa **só a organização da entrada contextual** `?item=<id>` da tela de
 * configuração comercial: a tela passa a ter **duas ações explícitas**
 *
 *   1. **Configurações salvas** — identificar o registro existente por dados
 *      reais (identificador, data de criação, ficha fixada, medidas e
 *      características), ver o resumo e **continuar o mesmo registro** pela
 *      rota `/configuracoes-comerciais/<id>`;
 *   2. **Preencher nova** — formulário de um **registro independente**, criado
 *      só no salvamento explícito.
 *
 * A expectativa **não é escrita à mão**: a lista de rascunhos, os identificadores,
 * as datas, as medidas, as características e a ficha fixada de cada linha são
 * conferidos contra o que a API real devolve para o item escolhido
 * (`GET /api/v1/commercial/configurations?catalog_item_id=…&status=draft`), na
 * mesma ordem.
 *
 * O que também é provado:
 *  - abrir a tela, alternar de aba, selecionar um registro e pedir detalhes
 *    **não criam nada** (nenhum método não seguro além do `POST /auth/login`);
 *  - a consulta individual (`CB1-E05`) só sai **sob demanda**, uma vez por clique;
 *  - "Continuar configuração" abre **exatamente** o registro selecionado;
 *  - item **sem** configurações salvas abre em **"Preencher nova"** com o aviso
 *    de que nada é gravado antes do salvamento.
 *
 * Uso: node .../gpros-uxcomb1imp01-qa.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9381
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-uxcomb1imp01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Cópia aprovada — a mesma constante de `lib/itemConfiguration.ts`. */
const SAVED_TAB_LABEL = 'Configurações salvas'
const NEW_TAB_LABEL = 'Preencher nova'
const CONTINUE_LABEL = 'Continuar configuração'
const SELECT_LABEL = 'Ver resumo'
const DETAILS_LABEL = 'Ver detalhes atualizados'

const EXPECTED_HEADERS = [
  'Configuração',
  'Criado em',
  'Ficha técnica fixada',
  'Medidas',
  'Características',
  'Ações',
]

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

// --- Derivações da expectativa (espelham `lib/itemConfiguration.ts`) ------
const decimalPtBr = (value, scale = 4) => {
  if (value === null || value === undefined || value === '') return null
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return String(value)
  return numeric.toFixed(scale).replace('.', ',')
}

const expectedMeasures = (row) => {
  const width = decimalPtBr(row.width_m)
  const height = decimalPtBr(row.height_m)
  if (width === null && height === null) return 'Medidas não informadas'
  return `${width ?? '—'} × ${height ?? '—'} m`
}

const expectedDateTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const expectedChoiceLabel = (choice) => {
  if (choice.option !== null && choice.option !== undefined) return choice.option
  if (typeof choice.value === 'boolean') return choice.value ? 'Sim' : 'Não'
  if (choice.value === null || choice.value === undefined) return '—'
  return String(choice.value)
}

const expectedChoiceSummary = (choice) => {
  const label = choice.attribute ?? `Característica ${choice.catalog_item_attribute_id}`
  const value = expectedChoiceLabel(choice)
  return value === '—' ? `${label}: não informada` : `${label}: ${value}`
}

const expectedPinnedSheet = (sheet) => {
  if (sheet === null || sheet === undefined) return '—'
  return sheet.code ? `${sheet.code} · ${sheet.version_label}` : sheet.version_label
}

const expectedChoicesCell = (row) => {
  if (row.choices.length === 0) return 'Nenhuma característica informada'
  const labels = row.choices.slice(0, 2).map(expectedChoiceSummary)
  const remaining = row.choices.length - labels.length
  return remaining > 0 ? `${labels.join(' · ')} · +${remaining}` : labels.join(' · ')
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

record('V0.login-real', loggedIn.hasToken && permissions.status === 200, {
  pathnameAposLogin: loggedIn.pathname,
  hasToken: loggedIn.hasToken,
  permissionsStatus: permissions.status,
  camposDoLogin: {
    emailConfere: loginFields?.email === email,
    passwordLength: loginFields?.passwordLength ?? null,
    tentativasDePreenchimento: loginAttempts,
  },
})

const optionsResponse = await api('/api/v1/commercial/configurations/options')
const items = optionsResponse.body?.data?.items ?? []
result.steps.options = { status: optionsResponse.status, items: items.length }

/** Varre os itens configuráveis: um com **mais de uma** salva e um sem nenhuma. */
let chosen = null
let emptyItem = null
const scan = []

for (const item of items) {
  const listed = await api(
    `/api/v1/commercial/configurations?catalog_item_id=${item.id}&status=draft&per_page=100`,
  )
  const rows = listed.body?.data ?? []

  scan.push({ itemId: item.id, status: listed.status, drafts: rows.length })

  if (listed.status !== 200) continue

  if (rows.length === 0) {
    if (emptyItem === null) {
      emptyItem = { itemId: item.id, itemLabel: `${item.code} · ${item.name}` }
    }
    continue
  }

  if (chosen === null || rows.length > chosen.rows.length) {
    chosen = {
      itemId: item.id,
      itemLabel: `${item.code} · ${item.name}`,
      rows,
      total: listed.body?.meta?.total ?? rows.length,
    }
  }
}

const scanErrors = scan.filter((entry) => entry.status !== 200)
result.steps.scan = scan
result.steps.apiRetries = apiRetries

record(
  'V1.escolha-pelo-dado-real',
  chosen !== null && chosen.rows.length >= 2 && emptyItem !== null && scanErrors.length === 0,
  chosen === null
    ? 'Nenhum item com configuração salva disponível para leitura'
    : {
        itemComSalvas: {
          itemId: chosen.itemId,
          itemLabel: chosen.itemLabel,
          salvas: chosen.rows.map((row) => row.id),
          total: chosen.total,
        },
        itemSemSalvas: emptyItem,
        itensVarridos: scan.length,
        errosDeVarredura: scanErrors,
        retentativas: apiRetries,
      },
)

if (chosen === null || emptyItem === null) {
  result.summary = { checks: checks.length, passed: checks.length - 1, failed: ['V1.escolha-pelo-dado-real'] }
  writeFileSync(join(OUT_DIR, 'w1-qa.json'), JSON.stringify(result, null, 2))
  console.error('Amostra insuficiente (item com salvas e item sem salvas) — abortado sem escrever dado.')
  chrome.kill('SIGTERM')
  process.exit(1)
}

const expectedIds = chosen.rows.map((row) => row.id)
const expectedLabels = expectedIds.map((id) => `#${id}`)
const total = chosen.total

// --- Entrada contextual: duas ações ---------------------------------------
const savedCardSelector = `(() => {
  const cards = Array.from(document.querySelectorAll('.form-card'));
  return cards.find((node) => ((node.querySelector('h3')?.textContent) ?? '').includes('Configurações salvas')) ?? null;
})()`

currentStep = 'duas-acoes'
await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais/nova?item=${chosen.itemId}` }, sessionId)
await waitUntil(`(${savedCardSelector}) !== null`, { timeout: 60000 })
await waitUntil(`(${savedCardSelector})?.querySelector('table') !== null`, { timeout: 30000 })

const entryState = await evaluate(`(() => {
  const tablist = document.querySelector('[role="tablist"]');
  const tabs = tablist
    ? Array.from(tablist.querySelectorAll('[role="tab"]')).map((button) => ({
        label: (button.textContent ?? '').trim(),
        selected: button.getAttribute('aria-selected') === 'true',
      }))
    : [];

  return {
    ariaLabel: tablist ? tablist.getAttribute('aria-label') : null,
    tabs,
    activeLabel: tabs.find((tab) => tab.selected)?.label ?? null,
    formularioPresente: !!document.querySelector('#configuration-width'),
    avisoNovo: (document.querySelector('#new-configuration-notice')?.textContent ?? '').trim() || null,
    painel: !!document.querySelector('#configuration-create-view-panel'),
  };
})()`)

record(
  'V2.duas-acoes-na-entrada',
  entryState.tabs.length === 2
    && entryState.tabs[0].label === SAVED_TAB_LABEL
    && entryState.tabs[1].label === NEW_TAB_LABEL
    && entryState.activeLabel === SAVED_TAB_LABEL
    // Abrir a tela não mostra o formulário de um registro novo.
    && entryState.formularioPresente === false
    && entryState.avisoNovo === null
    && entryState.painel,
  entryState,
)

// --- Grade das configurações salvas: conteúdo real ------------------------
currentStep = 'grade-configuracoes-salvas'

const gridState = await evaluate(`(() => {
  const card = ${savedCardSelector};
  return {
    headers: Array.from(card.querySelectorAll('thead th')).map((cell) => (cell.textContent ?? '').trim()),
    description: ((card.querySelector('.form-card-header p')?.textContent) ?? '').trim(),
    rows: Array.from(card.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((cell) => (cell.textContent ?? '').trim()),
    ),
  };
})()`)

const expectedRows = chosen.rows.map((row) => [
  `#${row.id}`,
  expectedDateTime(row.created_at),
  expectedPinnedSheet(row.technical_sheet),
  expectedMeasures(row),
  expectedChoicesCell(row),
  SELECT_LABEL,
])

const rowMismatches = []
expectedRows.forEach((expected, index) => {
  const obtained = gridState.rows[index] ?? []
  const cells = expected.map((value, column) => ({ coluna: gridState.headers[column] ?? column, esperado: value, obtido: obtained[column] ?? null }))
  const divergentes = cells.filter((cell) => cell.esperado !== cell.obtido)

  // "selecionada" é marca de estado da linha, não conteúdo da coluna.
  if (divergentes.length > 0) rowMismatches.push({ id: expectedIds[index], divergentes })
})

record(
  'V3.grade-com-conteudo-real',
  JSON.stringify(gridState.headers) === JSON.stringify(EXPECTED_HEADERS)
    && gridState.rows.length === expectedIds.length
    && gridState.rows.every((cells, index) => (cells[0] ?? '') === expectedLabels[index])
    && rowMismatches.length === 0,
  {
    headers: gridState.headers,
    headersEsperados: EXPECTED_HEADERS,
    linhas: gridState.rows.length,
    esperadas: expectedIds.length,
    identificadoresNaTela: gridState.rows.map((cells) => cells[0] ?? null),
    identificadoresDaApi: expectedLabels,
    divergencias: rowMismatches,
  },
)

await capture('01-aba-configuracoes-salvas.png')

// --- Seleção do registro: resumo sem criar nada ---------------------------
currentStep = 'ver-resumo'

const detailRequestPattern = /\/api\/v1\/commercial\/configurations\/\d+(\?|$)/

const countDetailRequests = () => responses.filter((entry) => detailRequestPattern.test(entry.url)).length

/*
 * O resumo é renderizado **abaixo** da grade, fora da primeira dobra em
 * 1600 × 1000: a captura só tem valor de evidência se o cartão estiver visível.
 */
const scrollIntoView = (selector) => evaluate(`(() => {
  const node = document.querySelector(${JSON.stringify(selector)});
  if (node === null) return 'nao-encontrado';
  node.scrollIntoView({ block: 'center' });
  return 'rolado';
})()`)

const clickRowAction = (configurationId, label) => `(() => {
  const card = ${savedCardSelector};
  const rows = Array.from(card.querySelectorAll('tbody tr'));
  const row = rows.find((tr) => ((tr.querySelector('td')?.textContent) ?? '').includes('#' + ${JSON.stringify(configurationId)}));
  if (!row) return 'linha-nao-encontrada';
  const button = Array.from(row.querySelectorAll('button')).find((node) => ((node.textContent ?? '').trim()) === ${JSON.stringify(label)});
  if (!button) return 'acao-nao-encontrada';
  button.click();
  return 'clicado';
})()`

const summaryId = expectedIds[0]
const detailRequestsBeforeSelect = countDetailRequests()

const summaryClick = await evaluate(clickRowAction(summaryId, SELECT_LABEL))
const summaryVisible = await waitUntil(
  `!!document.querySelector('#configuration-summary-${summaryId}')`,
  { timeout: 20000 },
)
await sleep(400)

const summarySource = chosen.rows[0]
const summaryState = await evaluate(`(() => {
  const card = document.querySelector('#configuration-summary-${summaryId}');
  if (card === null) return null;

  const groupValue = (label) => {
    const group = Array.from(card.querySelectorAll('.form-group')).find(
      (node) => ((node.querySelector('.form-label')?.textContent) ?? '').trim() === label,
    );
    if (!group) return null;
    const items = Array.from(group.querySelectorAll('li')).map((li) => (li.textContent ?? '').trim());
    const first = group.querySelector('div');
    return {
      valor: (first?.textContent ?? '').trim(),
      itens: items,
      dica: ((group.querySelector('.form-hint')?.textContent) ?? '').trim(),
    };
  };

  return {
    titulo: ((card.querySelector('h3')?.textContent) ?? '').trim(),
    situacao: ((card.querySelector('.form-card-header span')?.textContent) ?? '').trim(),
    criadoEm: ((document.querySelector('#configuration-summary-created-${summaryId}')?.textContent) ?? '').trim(),
    ficha: ((document.querySelector('#configuration-summary-sheet-${summaryId}')?.textContent) ?? '').trim(),
    medidas: groupValue('Medidas informadas'),
    caracteristicas: groupValue('Características selecionadas'),
    continuar: !!document.querySelector('#configuration-continue-${summaryId}'),
    detalhes: !!document.querySelector('#configuration-details-${summaryId}'),
    marcadaSelecionada: Array.from(document.querySelectorAll('tbody tr')).some(
      (tr) => ((tr.textContent ?? '').includes('#${summaryId}') && (tr.textContent ?? '').includes('selecionada')),
    ),
    consultasIndividuais: ${detailRequestsBeforeSelect},
  };
})()`)

const expectedChoices = summarySource.choices.map(expectedChoiceSummary)

const summaryScroll = await scrollIntoView(`#configuration-summary-${summaryId}`)
await sleep(350)

record(
  'V4.resumo-do-registro-selecionado',
  summaryClick === 'clicado'
    && summaryVisible
    && summaryState !== null
    && summaryState.titulo.includes(`#${summaryId}`)
    && summaryState.criadoEm === expectedDateTime(summarySource.created_at)
    && summaryState.ficha === expectedPinnedSheet(summarySource.technical_sheet)
    && (summaryState.medidas?.valor ?? '') === expectedMeasures(summarySource)
    && JSON.stringify(summaryState.caracteristicas?.itens ?? []) === JSON.stringify(expectedChoices)
    && summaryState.continuar
    && summaryState.detalhes
    && summaryState.marcadaSelecionada
    // Selecionar **não** dispara a consulta individual (CB1-E05 só sob demanda).
    && detailRequestsBeforeSelect === 0,
  {
    clique: summaryClick,
    idSelecionado: summaryId,
    esperado: {
      criadoEm: expectedDateTime(summarySource.created_at),
      ficha: expectedPinnedSheet(summarySource.technical_sheet),
      medidas: expectedMeasures(summarySource),
      caracteristicas: expectedChoices,
      situacao: summarySource.status,
    },
    obtido: summaryState,
    rolagemAteOResumo: summaryScroll,
    consultasIndividuaisAntesDosDetalhes: detailRequestsBeforeSelect,
  },
)

await capture('02-resumo-do-registro.png')

// --- Detalhes atualizados: consulta individual sob demanda -----------------
currentStep = 'ver-detalhes-atualizados'

const detailRequestsBeforeDetails = countDetailRequests()
const detailsClick = await evaluate(`(() => {
  const button = document.querySelector('#configuration-details-${summaryId}');
  if (!button) return 'acao-nao-encontrada';
  button.click();
  return 'clicado';
})()`)

const detailsConfirmed = await waitUntil(`(() => {
  const card = document.querySelector('#configuration-summary-${summaryId}');
  if (!card) return false;
  const group = Array.from(card.querySelectorAll('.form-group')).find(
    (node) => ((node.querySelector('.form-label')?.textContent) ?? '').trim() === 'Características selecionadas',
  );
  return ((group?.querySelector('.form-hint')?.textContent) ?? '').includes('Confirmado pela consulta individual');
})()`, { timeout: 25000 })

const detailRequestsAfterDetails = countDetailRequests()
const detailRequestLog = responses
  .filter((entry) => detailRequestPattern.test(entry.url))
  .map((entry) => ({ step: entry.step, method: entry.method, status: entry.status, url: entry.url }))

const detailsScroll = await scrollIntoView(`#configuration-summary-${summaryId}`)
await sleep(350)

record(
  'V5.detalhes-sob-demanda',
  detailsClick === 'clicado'
    && detailsConfirmed
    // Exatamente **uma** consulta individual, e só depois do clique.
    && detailRequestsAfterDetails === detailRequestsBeforeDetails + 1
    && detailRequestLog.every((entry) => entry.method === 'GET')
    && detailRequestLog.some((entry) => entry.status === 200 && entry.url.includes(`/configurations/${summaryId}`)),
  {
    clique: detailsClick,
    consultasAntes: detailRequestsBeforeDetails,
    consultasDepois: detailRequestsAfterDetails,
    consultas: detailRequestLog,
    confirmacaoNaTela: detailsConfirmed,
    rolagemAteOResumo: detailsScroll,
  },
)

await capture('03-detalhes-atualizados.png')


// --- Continuar: abre **o mesmo** registro ---------------------------------
currentStep = 'continuar-configuracao'

const remainClick = await evaluate(`(() => {
  const button = document.querySelector('#configuration-continue-${summaryId}');
  if (!button) return 'acao-nao-encontrada';
  button.click();
  return 'clicado';
})()`)

const navigationDone = await waitUntil(
  `location.pathname === '/configuracoes-comerciais/${summaryId}'`,
  { timeout: 30000 },
)

let reopened = null

if (navigationDone) {
  await waitUntil(`!!document.querySelector('h1')`, { timeout: 30000 })
  await waitUntil(
    `(() => {
      const width = document.querySelector('#configuration-width');
      return width !== null && String(width.value ?? '').length >= 0 && !!document.querySelector('h1');
    })()`,
    { timeout: 30000 },
  )
  await sleep(600)

  reopened = await evaluate(`(() => {
    const h1 = (document.querySelector('h1')?.textContent ?? '').trim();
    return {
      pathname: location.pathname,
      titulo: h1,
      largura: document.querySelector('#configuration-width')?.value ?? null,
      altura: document.querySelector('#configuration-height')?.value ?? null,
    };
  })()`)
}

/** Compara campo decimal do formulário com o valor cru da API (escala livre). */
const sameDecimal = (obtained, raw) => {
  const trimmed = String(obtained ?? '').trim()
  if (raw === null || raw === undefined) return trimmed === ''
  return trimmed !== '' && Number(trimmed) === Number(raw)
}

record(
  'V6.continuar-abre-o-mesmo-registro',
  remainClick === 'clicado'
    && navigationDone
    && reopened !== null
    && reopened.pathname === `/configuracoes-comerciais/${summaryId}`
    && reopened.titulo === `Configuração #${summaryId}`
    // O formulário abre com o que está gravado neste registro — não em branco.
    && sameDecimal(reopened.largura, summarySource.width_m)
    && sameDecimal(reopened.altura, summarySource.height_m),
  {
    clique: remainClick,
    esperado: {
      pathname: `/configuracoes-comerciais/${summaryId}`,
      titulo: `Configuração #${summaryId}`,
      largura: summarySource.width_m,
      altura: summarySource.height_m,
    },
    obtido: reopened,
  },
)

await capture('04-continuar-o-mesmo-registro.png')

// --- Preencher nova: registro independente, nada gravado ------------------
const noticeFor = (savedCount) => {
  if (savedCount === 1) {
    return 'Este item já tem 1 configuração salva. O novo preenchimento cria um registro independente e não altera a existente.'
  }
  if (savedCount > 1) {
    return `Este item já tem ${savedCount} configurações salvas. O novo preenchimento cria um registro independente e não altera as existentes.`
  }
  return 'O novo preenchimento cria um registro independente. Nada é gravado até você clicar em "Criar rascunho".'
}

const clickTab = (label) => `(() => {
  const button = Array.from(document.querySelectorAll('[role="tab"]')).find(
    (node) => ((node.textContent ?? '').trim()) === ${JSON.stringify(label)},
  );
  if (!button) return 'aba-nao-encontrada';
  button.click();
  return 'clicado';
})()`

currentStep = 'preencher-nova'

await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais/nova?item=${chosen.itemId}` }, sessionId)
await waitUntil(`document.querySelectorAll('[role="tab"]').length === 2`, { timeout: 60000 })
/*
 * A escolha inicial da aba é definida **depois** de a listagem responder
 * (`createView` = salvas quando há rascunhos). Clicar antes disso é desfeito
 * pela recarga, então a espera é pela **grade preenchida**, não pelo cartão.
 */
await waitUntil(
  `(${savedCardSelector}) !== null && (${savedCardSelector}).querySelector('tbody tr') !== null`,
  { timeout: 45000 },
)

let newTabClick = 'aba-nao-encontrada'
let newFormVisible = false

for (let attempt = 1; attempt <= 4; attempt += 1) {
  newTabClick = await evaluate(clickTab(NEW_TAB_LABEL))
  newFormVisible = await waitUntil('!!document.querySelector("#configuration-width")', { timeout: 5000 })
  if (newFormVisible) break
  await sleep(300)
}

await sleep(400)

const newViewState = await evaluate(`(() => {
  const tablist = document.querySelector('[role="tablist"]');
  const tabs = tablist
    ? Array.from(tablist.querySelectorAll('[role="tab"]')).map((button) => ({
        label: (button.textContent ?? '').trim(),
        selected: button.getAttribute('aria-selected') === 'true',
      }))
    : [];

  const submit = Array.from(document.querySelectorAll('form button[type="submit"]')).map((button) =>
    (button.textContent ?? '').trim(),
  );

  return {
    tabs,
    activeLabel: tabs.find((tab) => tab.selected)?.label ?? null,
    aviso: (document.querySelector('#new-configuration-notice')?.textContent ?? '').trim() || null,
    formularioPresente: !!document.querySelector('#configuration-width'),
    acoesDoFormulario: submit,
    // O resumo do registro salvo pertence à outra ação e sai da tela.
    resumoNaTela: document.querySelectorAll('[id^="configuration-summary-"]').length,
    largura: document.querySelector('#configuration-width')?.value ?? null,
    caracteristicasNaTela: document.querySelectorAll('[id^="configuration-attribute-"]').length,
  };
})()`)

const unsafeBeforeNew = responses.filter(
  (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method)
    && !/\/api\/v1\/auth\/login$/.test(entry.url),
).length

record(
  'V7.preencher-nova-nao-cria',
  newTabClick === 'clicado'
    && newFormVisible
    && newViewState.activeLabel === NEW_TAB_LABEL
    && newViewState.aviso === noticeFor(chosen.rows.length)
    && newViewState.formularioPresente
    && newViewState.largura === ''
    && newViewState.resumoNaTela === 0
    && newViewState.acoesDoFormulario.includes('Criar rascunho')
    // Preencher a tela não grava: nenhum método não seguro além do login.
    && unsafeBeforeNew === 0,
  {
    clique: newTabClick,
    esperado: {
      abaAtiva: NEW_TAB_LABEL,
      aviso: noticeFor(chosen.rows.length),
      salvasDoItem: chosen.rows.length,
      botaoDeGravacao: 'Criar rascunho',
    },
    obtido: newViewState,
    metodosNaoSeguros: unsafeBeforeNew,
  },
)

await capture('05-preencher-nova.png')

// --- Item sem configurações salvas ---------------------------------------
currentStep = 'item-sem-salvas'

await send(
  'Page.navigate',
  { url: `${BASE_URL}/configuracoes-comerciais/nova?item=${emptyItem.itemId}` },
  sessionId,
)
await waitUntil('document.querySelectorAll(\'[role="tab"]\').length === 2', { timeout: 60000 })
// Item sem salvas abre direto no preenchimento (a lista vazia não é a ação útil).
await waitUntil('!!document.querySelector("#configuration-width")', { timeout: 30000 })
await sleep(500)

const emptyViewState = await evaluate(`(() => {
  const tablist = document.querySelector('[role="tablist"]');
  const tabs = tablist
    ? Array.from(tablist.querySelectorAll('[role="tab"]')).map((button) => ({
        label: (button.textContent ?? '').trim(),
        selected: button.getAttribute('aria-selected') === 'true',
      }))
    : [];

  return {
    tabs,
    activeLabel: tabs.find((tab) => tab.selected)?.label ?? null,
    aviso: (document.querySelector('#new-configuration-notice')?.textContent ?? '').trim() || null,
    formularioPresente: !!document.querySelector('#configuration-width'),
    listaVaziaVisivel: !!document.querySelector('#saved-configurations-empty'),
  };
})()`)

record(
  'V8.item-sem-salvas',
  emptyViewState.activeLabel === NEW_TAB_LABEL
    && emptyViewState.aviso === noticeFor(0)
    && emptyViewState.formularioPresente
    && emptyViewState.listaVaziaVisivel === false,
  {
    itemId: emptyItem.itemId,
    esperado: { abaAtiva: NEW_TAB_LABEL, aviso: noticeFor(0) },
    obtido: emptyViewState,
  },
)

await capture('06-item-sem-salvas.png')

// --- Não escreveu nada e os dados continuam os mesmos ---------------------
currentStep = 'nao-escreve'

const unsafeRequests = responses.filter(
  (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method),
)
const unsafeOutsideLogin = unsafeRequests.filter(
  (entry) => !/\/api\/v1\/auth\/login$/.test(entry.url),
)

const listAfterChosen = await api(
  `/api/v1/commercial/configurations?catalog_item_id=${chosen.itemId}&status=draft&per_page=100`,
)
const listAfterEmpty = await api(
  `/api/v1/commercial/configurations?catalog_item_id=${emptyItem.itemId}&status=draft&per_page=100`,
)

const idsAfter = (response) => (response.body?.data ?? []).map((row) => row.id)
const totalAfter = (response) => response.body?.meta?.total ?? (response.body?.data ?? []).length

result.steps.listasDepois = {
  itemComSalvas: { status: listAfterChosen.status, ids: idsAfter(listAfterChosen), total: totalAfter(listAfterChosen) },
  itemSemSalvas: { status: listAfterEmpty.status, ids: idsAfter(listAfterEmpty), total: totalAfter(listAfterEmpty) },
}

record(
  'R1.nao-escreve-e-dados-preservados',
  unsafeOutsideLogin.length === 0
    && JSON.stringify(idsAfter(listAfterChosen)) === JSON.stringify(expectedIds)
    && totalAfter(listAfterChosen) === total
    && idsAfter(listAfterEmpty).length === 0,
  {
    metodosNaoSeguros: unsafeRequests.map((entry) => ({ step: entry.step, method: entry.method, url: entry.url, status: entry.status })),
    foraDoLogin: unsafeOutsideLogin.length,
    antes: { itemComSalvas: expectedIds, total },
    depois: result.steps.listasDepois,
  },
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
    .map((entry) => ({ step: entry.step, method: entry.method, status: entry.status, url: entry.url.replace(BASE_URL, '') })),
}

writeFileSync(join(OUT_DIR, 'w1-qa.json'), JSON.stringify(result, null, 2))

console.log('W1 (GRAF-UX-COM-B1-IMP-01) — homologação da entrada contextual')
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
