/**
 * TAREFA 14 — rodada real de orçamento em **m²** (Chrome headless + CDP).
 *
 * O que esta rodada prova, e como:
 *  - o item de catálogo **4** (`HML04B-ACM`) passou a apontar para a versão
 *    **1300** (v2, `base_quantity = 100 m²`) — a versão **36** (v1, `1 m²`) está
 *    inativa;
 *  - a configuração **570** está fixada em **1300** e aparece assim na tela de
 *    configurações comerciais;
 *  - três linhas de orçamento são **gravadas pelo produto** (sem injeção de
 *    resposta e sem SQL de escrita): item 4 com `Q = 1,08 m²`, item 4 com
 *    `Q = 8,40 m²` e item 5 (configuração **18**, versão **37**) com medida
 *    declarada na linha `1,5000 × 0,5000 m`;
 *  - validação **tripla** por linha: prévia do formulário × resposta da API ×
 *    `SELECT` no banco (`quote_item_cost_snapshots.result`, `quote_items`,
 *    `quote_item_price_snapshots`);
 *  - o rascunho termina **descartado** pelo botão real da tela.
 *
 * Regras da rodada:
 *  - nenhum número comercial é calculado aqui: as âncoras externas são os
 *    valores **publicados e medidos** na TAREFA 12 (§5.3/§5.4) e na TAREFA 11
 *    (`456,5600` do letreiro), e todo o resto vem da resposta da API ou do banco;
 *  - escrita no banco só pelo produto: as únicas chamadas não seguras são login,
 *    abertura de rascunho, simulação (que **não** grava), inclusão e descarte;
 *  - nenhuma credencial é impressa: o token fica em `localStorage` do navegador.
 *
 * Uso: `node gpros-t14-qa.mjs` → `t14-qa.json` + capturas neste diretório.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CONTAINER = 'gpros_grafica_dev_mysql'
const DATABASE = 'gpros_grafica_dev'
const PORT = 9399
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-t14-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/* Insumos fixos desta rodada — todos conferidos por `SELECT` antes do navegador. */
const ITEM4_ID = 4
const ITEM5_ID = 5
const SHEET4_ID = 31
const VERSION4_NEW = 1300
const VERSION4_OLD = 36
const CONFIG4_ID = 570
const CONFIG5_ID = 18
const VERSION5_ID = 37
const CUSTOMER_ID = 1

const QUANTITY_1 = '1.08'
const QUANTITY_2 = '8.4'
const QUANTITY_3 = '1'
const WIDTH_3 = '1,5'
const HEIGHT_3 = '0,5'

/**
 * Âncoras **externas** (publicadas antes desta rodada, não derivadas do que a
 * tela devolve): TAREFA 12 §5.3 mediu, com `BQ = 100 m²`, `319,9547` /
 * `296,254366` em `Q = 1,08` e `1891,4145` / `225,168387` em `Q = 8,4`;
 * TAREFA 11 registrou `456,5600` para o letreiro (ficha 32 v37, `Q = 1`, sem
 * regra de área). Se a versão ativa de hoje não reproduzir isso, a rodada para.
 */
const ANCHOR = {
  item4Q108: { total: '319.9547', unitCost: '296.254366' },
  item4Q84: { total: '1891.4145', unitCost: '225.168387' },
  item5Q1: { total: '456.5600' },
}

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password


/* ------------------------------------------------------------------------- */
/* Banco DEV — somente leitura                                               */
/* ------------------------------------------------------------------------- */

function runMysql(sql) {
  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) throw new Error(`Falha no MySQL: ${result.stderr || 'sem detalhe'}`)

  return result.stdout.trim()
}

/** Leitura: só `SELECT` (a guarda aborta qualquer outra coisa). */
function db(sql) {
  if (!/^\s*SELECT/i.test(sql)) throw new Error(`Consulta não permitida: ${sql}`)

  return runMysql(sql)
}

function rows(sql) {
  const output = db(sql)

  return output === '' ? [] : output.split('\n').map((line) => line.split('\t'))
}

const scalar = (sql) => rows(sql)[0]?.[0] ?? null

/* ------------------------------------------------------------------------- */
/* Estado do banco antes do navegador                                        */
/* ------------------------------------------------------------------------- */

const item4 = {
  code: scalar(`SELECT code FROM catalog_items WHERE id = ${ITEM4_ID};`),
  name: scalar(`SELECT name FROM catalog_items WHERE id = ${ITEM4_ID};`),
}
const item5 = {
  code: scalar(`SELECT code FROM catalog_items WHERE id = ${ITEM5_ID};`),
  name: scalar(`SELECT name FROM catalog_items WHERE id = ${ITEM5_ID};`),
}
const sheet4 = {
  code: scalar(`SELECT code FROM technical_sheets WHERE id = ${SHEET4_ID};`),
  name: scalar(`SELECT name FROM technical_sheets WHERE id = ${SHEET4_ID};`),
}
const customerName = scalar(`SELECT name FROM customers WHERE id = ${CUSTOMER_ID};`)

const versionRows = rows(
  `SELECT id, version, status, base_quantity, base_unit, COALESCE(inactivated_at, 'NULL'), updated_at`
    + ` FROM technical_sheet_versions WHERE technical_sheet_id = ${SHEET4_ID} ORDER BY version;`,
)
const activeVersionsItem4 = rows(
  `SELECT tsv.id, tsv.version, tsv.base_quantity FROM technical_sheet_versions tsv`
    + ` JOIN technical_sheets ts ON ts.id = tsv.technical_sheet_id`
    + ` WHERE ts.catalog_item_id = ${ITEM4_ID} AND tsv.status = 'active';`,
)

const config4 = rows(
  `SELECT id, company_id, catalog_item_id, technical_sheet_version_id, status,`
    + ` COALESCE(width_m, 'NULL'), COALESCE(height_m, 'NULL'), linked_to_quote_item, created_at`
    + ` FROM quote_item_configurations WHERE id = ${CONFIG4_ID};`,
)[0] ?? null
const config5 = rows(
  `SELECT id, company_id, catalog_item_id, technical_sheet_version_id, status, width_m, height_m`
    + ` FROM quote_item_configurations WHERE id = ${CONFIG5_ID};`,
)[0] ?? null

/**
 * Política pré-selecionada pela tela: `defaultQuotePolicyId` devolve a **primeira**
 * política da lista (`PricingPolicyService` ordena por `name`, `id`) que tenha
 * versão publicada, e a inclusão usa a **última** versão dela
 * (`resolvePolicyVersionId` → `latest_version`). A expectativa sai daqui, do
 * banco, não do que a tela mostrou.
 */
const policies = rows(
  `SELECT pp.id, pp.name, ppv.id, ppv.version, ppv.default_markup_percent`
    + ` FROM pricing_policies pp`
    + ` JOIN pricing_policy_versions ppv ON ppv.pricing_policy_id = pp.id`
    + ` WHERE pp.company_id = ${config4?.[1] ?? 2}`
    + ` ORDER BY pp.name, pp.id, ppv.version DESC;`,
)
const defaultPolicy = policies[0] ?? null

const baseline = {
  quotes: Number(scalar('SELECT COUNT(*) FROM quotes;')),
  maxQuoteId: Number(scalar('SELECT COALESCE(MAX(id), 0) FROM quotes;')),
  quoteItems: Number(scalar('SELECT COUNT(*) FROM quote_items;')),
  configurations: Number(scalar('SELECT COUNT(*) FROM quote_item_configurations;')),
  costSnapshots: Number(scalar('SELECT COUNT(*) FROM quote_item_cost_snapshots;')),
  priceSnapshots: Number(scalar('SELECT COUNT(*) FROM quote_item_price_snapshots;')),
  versions: Number(scalar('SELECT COUNT(*) FROM technical_sheet_versions;')),
  costRules: Number(scalar('SELECT COUNT(*) FROM item_cost_effect_rules;')),
}

writeFileSync(
  join(OUT_DIR, 't14-baseline.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      item4,
      item5,
      sheet4,
      customer: { id: CUSTOMER_ID, name: customerName },
      versionRows,
      activeVersionsItem4,
      config4,
      config5,
      policies,
      defaultPolicy,
      anchor: ANCHOR,
      baseline,
    },
    null,
    2,
  ),
)


/* ------------------------------------------------------------------------- */
/* Chrome + CDP                                                              */
/* ------------------------------------------------------------------------- */

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--window-size=1600,1000',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
chrome.stderr.on('data', () => {})

const killChrome = () => {
  try {
    chrome.kill('SIGTERM')
  } catch {
    /* já encerrado */
  }
}
process.on('exit', killChrome)
process.on('SIGINT', () => {
  killChrome()
  process.exit(130)
})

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

const socket = new WebSocket(await waitForDevtools())
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let messageId = 0
const pending = new Map()
let currentStep = 'boot'
const consoleErrors = []
const apiCalls = []
const unexpectedWrites = []
let apiSeq = 0
let clickCount = 0

const EXPECTED_WRITE_RULES = [
  { method: 'POST', pattern: /\/api\/v1\/auth\/login$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes\/\d+\/items$/ },
  { method: 'PATCH', pattern: /\/api\/v1\/commercial\/quotes\/\d+\/discard$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes\/preview$/ },
]

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result)
    return
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({
      step: currentStep,
      origin: 'log',
      text: message.params.entry.text,
      url: message.params.entry.url ?? null,
    })
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      origin: 'console',
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 400),
      url: null,
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const safe = ['GET', 'OPTIONS', 'HEAD'].includes(request.method)
    const isApi = request.url.includes('/api/v1/')

    if (isApi) {
      apiSeq += 1
      apiCalls.push({
        seq: apiSeq,
        step: currentStep,
        requestId,
        method: request.method,
        url: request.url,
        status: null,
        body: null,
      })
    }

    if (!safe && isApi) {
      const allowed = EXPECTED_WRITE_RULES.some((rule) => rule.method === request.method && rule.pattern.test(request.url))

      if (!allowed) unexpectedWrites.push({ step: currentStep, method: request.method, url: request.url })
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response } = message.params
    const entry = apiCalls.find((call) => call.requestId === requestId)

    if (entry) {
      entry.status = response.status
      entry.responseUrl = response.url
    }
  }
})

function send(method, params = {}, targetSessionId) {
  messageId += 1
  const id = messageId
  const payload = { id, method, params }
  if (targetSessionId) payload.sessionId = targetSessionId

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
await send('Log.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId)


/* ------------------------------------------------------------------------- */
/* Utilitários de tela                                                       */
/* ------------------------------------------------------------------------- */

const q = (value) => JSON.stringify(value)

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)

  if (result.exceptionDetails) {
    const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text
    throw new Error(`Falha ao avaliar: ${detail} :: ${String(expression).slice(0, 160)}`)
  }

  return result.result.value
}

async function waitUntil(expression, { timeout = 30000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true
    await sleep(interval)
  }

  return false
}

async function navigate(path, ready, { settle = 1500 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  if (ready && !(await waitUntil(ready))) throw new Error(`tela não ficou pronta em ${path}`)
  await sleep(settle)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
}

async function textOf(selector) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
  })()`)
}

async function countOf(selector) {
  return evaluate(`document.querySelectorAll(${q(selector)}).length`)
}

async function click(selector) {
  clickCount += 1

  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('elemento ausente: ' + ${q(selector)});
    el.click();
    return true;
  })()`)
}

async function fill(selector, value) {
  clickCount += 1

  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('campo ausente: ' + ${q(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${q(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}


/** Texto do gatilho de um `SearchableSelect`: [rótulo, metadado]. */
async function triggerText(triggerId) {
  return evaluate(`(() => {
    const el = document.getElementById(${q(triggerId)});
    if (el === null) return null;
    return Array.from(el.querySelectorAll('span > span'))
      .map((part) => part.textContent.replace(/\\s+/g, ' ').trim());
  })()`)
}

/** Abre o `SearchableSelect`, digita o termo real e devolve as opções. */
async function searchOptions(triggerId, term) {
  const opened = await evaluate(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') === 'true'`)

  if (!opened) await click(`#${triggerId}`)

  const open = await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') === 'true'`)

  if (!open) throw new Error(`seletor não abriu: ${triggerId}`)

  await evaluate(`(() => {
    const trigger = document.getElementById(${q(triggerId)});
    const input = trigger.parentElement.querySelector('input[type="text"]');
    if (input === null) throw new Error('busca ausente em ${triggerId}');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${q(term)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return input.value;
  })()`)

  await sleep(400)

  return evaluate(`(() => Array.from(
    document.querySelectorAll('#${triggerId}-listbox [role="option"]')
  ).map((el) => ({
    id: el.id,
    label: (el.querySelector('span')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    description: (el.querySelectorAll('span')[1]?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    selected: el.getAttribute('aria-selected') === 'true',
  })))()`)
}

async function chooseOption(triggerId, optionId) {
  await click(`#${optionId}`)

  const closed = await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') !== 'true'`)
  if (!closed) throw new Error(`menu não fechou: ${triggerId}`)

  await sleep(250)
}

/**
 * Número a partir de **texto pt-BR** ("R$ 1.238,10" → 1238.10) e também de
 * valor cru de API/banco ("296.254366" → 296.254366).
 */
const asNumber = (value) => {
  if (typeof value === 'number') return value

  const text = String(value ?? '').trim().replace(/[^0-9,.-]/g, '')

  if (text === '') return Number.NaN
  if (text.includes(',')) return Number(text.replace(/\./g, '').replace(',', '.'))
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ''))

  return Number(text)
}

const moneyEqual = (displayed, expected) => Math.abs(asNumber(displayed) - Number(expected)) < 0.005
const unitEqual = (displayed, expected) => Math.abs(asNumber(displayed) - Number(expected)) < 0.0000005


/** Puxa o corpo de cada chamada de API concluída (JSON quando possível). */
async function pullBodies() {
  for (const call of apiCalls) {
    if (call.body !== null || call.status === null) continue

    try {
      const body = await send('Network.getResponseBody', { requestId: call.requestId }, sessionId)
      const raw = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body

      try {
        call.body = JSON.parse(raw)
      } catch {
        call.body = raw.slice(0, 2000)
      }
    } catch {
      call.body = { unavailable: true }
    }
  }
}

function lastCall(method, urlPattern) {
  const matches = apiCalls.filter((call) => call.method === method && urlPattern.test(call.url))

  return matches.length === 0 ? null : matches[matches.length - 1]
}

const findings = []

function record(step, title, assertions) {
  const failed = assertions.filter((assertion) => !assertion.ok)
  findings.push({ step, title, assertions })
  console.log(`\n[${step}] ${title} — ${assertions.length - failed.length}/${assertions.length} OK`)
  failed.forEach((item) =>
    console.log(
      `  FALHOU: ${item.label} | atual=${JSON.stringify(item.actual)} esperado=${JSON.stringify(item.expected)}`,
    ),
  )
}

const ok = (label, actual, expected) => ({ label, ok: Object.is(actual, expected), actual, expected })
const okTrue = (label, actual) => ({ label, ok: actual === true, actual, expected: true })
const okMoney = (label, actual, expected) => ({ label, ok: moneyEqual(actual, expected), actual, expected })
const okUnit = (label, actual, expected) => ({ label, ok: unitEqual(actual, expected), actual, expected })



/** Preenche o primeiro campo de texto/busca dentro de um contêiner. */
async function fillFirstInput(containerSelector, value) {
  clickCount += 1

  return evaluate(`(() => {
    const container = document.querySelector(${q(containerSelector)});
    if (container === null) throw new Error('contêiner ausente: ' + ${q(containerSelector)});
    const input = container.querySelector('input[type="search"], input[type="text"], input:not([type])');
    if (input === null) throw new Error('campo ausente em ' + ${q(containerSelector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${q(value)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return input.value;
  })()`)
}

/** Linhas visíveis de um `DataGrid` como objetos `cabeçalho → texto`. */
async function readGrid(containerSelector) {
  return evaluate(`(() => {
    const container = document.querySelector(${q(containerSelector)});
    if (container === null) return null;
    const table = container.querySelector('table');
    if (table === null) return null;
    const headers = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent.replace(/\\s+/g, ' ').trim());
    /* Cabeçalho ordenável do DataGrid traz "▲/▼/↕" no próprio texto do th
       ("Situação ↕"); a chave do objeto tem de ser o rótulo limpo. */
    const headerLabels = headers.map((th) => th.replace(/[\u25B2\u25BC\u2195]/g, '').trim());

    const body = Array.from(table.querySelectorAll('tbody tr')).map((tr) => {
      const cells = Array.from(tr.children).map((td) => td.textContent.replace(/\\s+/g, ' ').trim());
      const spans = Array.from(tr.children).map((td) =>
        Array.from(td.querySelectorAll('span'))
          .map((span) => span.textContent.replace(/\\s+/g, ' ').trim())
          .filter((text) => text !== ''),
      );
      const row = {};
      const first = {};
      headerLabels.forEach((header, index) => {
        row[header] = cells[index] ?? null;
        first[header] = spans[index]?.[0] ?? cells[index] ?? null;
      });
      row.__link = tr.querySelector('a[href]')?.getAttribute('href') ?? null;
      row.__first = first;
      row.__spans = spans;
      return row;
    });
    return { headers: headerLabels, body };
  })()`)
}

/* ------------------------------------------------------------------------- */
/* S1 — o pino no banco (a tela é conferida depois do login, em S3)          */
/* ------------------------------------------------------------------------- */

const version1300 = versionRows.find((row) => row[0] === String(VERSION4_NEW)) ?? null
const pinnedLabel = version1300 === null ? '\u0000' : `${sheet4.code} · v${version1300[1]}`

record('S1', 'o item 4 está pinado na versão 1300 (banco)', [
  ok('versão 1300 existe na ficha 31', version1300 !== null, true),
  ok('versão 1300 está ativa', version1300?.[2], 'active'),
  ok('versão 1300 é a v2', version1300?.[1], '2'),
  ok('versão 1300 opera em 100 m²', version1300?.[3], '100.0000'),
  ok('versão 36 está inativa', versionRows.find((row) => row[0] === String(VERSION4_OLD))?.[2], 'inactive'),
  ok('versão 36 tem data de inativação', versionRows.find((row) => row[0] === String(VERSION4_OLD))?.[5] !== 'NULL', true),
  ok('existe uma única versão ativa', activeVersionsItem4.length, 1),
  ok('a versão ativa é a 1300', activeVersionsItem4[0]?.[0], String(VERSION4_NEW)),
  ok('configuração 570 está fixada na 1300', config4?.[3], String(VERSION4_NEW)),
  ok('configuração 570 é do item 4', config4?.[2], String(ITEM4_ID)),
  ok('configuração 570 está em rascunho', config4?.[4], 'draft'),
  ok('configuração 570 não declara medida', `${config4?.[5]}/${config4?.[6]}`, 'NULL/NULL'),
  ok('configuração 570 não nasceu de linha de orçamento (permanece editável)', config4?.[7], '0'),
])

console.log('\nBanco:', JSON.stringify({ item4, sheet4, activeVersionsItem4, config4, config5, policies: defaultPolicy }))



/* ------------------------------------------------------------------------- */
/* S2 — login real                                                           */
/* ------------------------------------------------------------------------- */

currentStep = 'S2'

await navigate('/login', `document.getElementById('email') !== null`)
await fill('#email', email)
await fill('#password', password)
await click('form button[type="submit"]')

const loginLeft = await waitUntil(`window.location.pathname !== '/login'`, { timeout: 45000 })
await sleep(2500)

record('S2', 'Login real na aplicação', [
  okTrue('saiu de /login após autenticar', loginLeft),
  okTrue('sessão guardada no navegador', (await evaluate(`Boolean(window.localStorage.getItem('gpros_token'))`)) === true),
])

/* ------------------------------------------------------------------------- */
/* S3 — a tela de configurações mostra o pino da versão 1300                  */
/* ------------------------------------------------------------------------- */

currentStep = 'S3'

await navigate(
  '/configuracoes-comerciais',
  `document.querySelector('#all-configurations-list') !== null`,
)
await waitUntil(`document.querySelector('#all-configurations-list table tbody tr') !== null`, { timeout: 45000 })

await fillFirstInput('#all-configurations-search', String(CONFIG4_ID))
await sleep(900)
await screenshot('01-configuracoes-pino.png')

const configGrid = await readGrid('#all-configurations-list')
const configRow = configGrid === null
  ? null
  : (configGrid.body.find((entry) => (entry.__link ?? '').includes(`/${CONFIG4_ID}`)) ?? null)

record('S3', `a linha ${CONFIG4_ID} mostra o pino "${pinnedLabel}"`, [
  okTrue('listagem de configurações carregou', configGrid !== null && configGrid.body.length > 0),
  okTrue('a linha da configuração 570 apareceu', configRow !== null),
  ok(
    'coluna "Ficha fixada" mostra código da ficha + versão',
    configRow?.__first?.['Ficha fixada'] ?? null,
    pinnedLabel,
  ),
  ok('coluna "Situação" mostra rascunho', configRow?.__first?.['Situação'] ?? null, 'Rascunho'),
  ok(
    'coluna "Medidas" não declara medida (configuração sem geometria)',
    configRow?.__first?.['Medidas'] ?? null,
    'Medidas não informadas',
  ),
])

/* ------------------------------------------------------------------------- */
/* S4 — abrir o rascunho                                                     */
/* ------------------------------------------------------------------------- */

currentStep = 'S4'

await navigate('/orcamentos', `document.getElementById('quote-open') !== null`)
const openReady = await waitUntil(`document.getElementById('quote-customer') !== null`, { timeout: 30000 })

const customerOptions = await searchOptions('quote-customer', customerName ?? '')
const customerOption = customerOptions.find((option) => option.label.includes(customerName ?? '\u0000')) ?? null
if (customerOption === null) throw new Error(`cliente "${customerName}" não oferecido na abertura`)
await chooseOption('quote-customer', customerOption.id)

const quotesBeforeRun = Number(scalar('SELECT COUNT(*) FROM quotes;'))
await click('#quote-open-submit')

const quoteOpened = await waitUntil(`document.getElementById('quote-panel') !== null`, { timeout: 45000 })
await sleep(1200)
await pullBodies()

const openCall = lastCall('POST', /\/api\/v1\/commercial\/quotes$/)
const quoteId = Number(openCall?.body?.data?.id ?? 0)

record('S4', 'Abrir o rascunho pela tela', [
  okTrue('cartão de abertura disponível', openReady),
  okTrue('cliente selecionado no seletor', customerOption !== null),
  ok('POST /quotes respondeu 201', openCall?.status ?? null, 201),
  okTrue(`rascunho #${quoteId} montado na tela`, quoteOpened && quoteId > 0),
  ok('rascunho começa vazio', await textOf('#quote-item-count'), '0'),
  ok('banco criou exatamente 1 orçamento', Number(scalar('SELECT COUNT(*) FROM quotes;')), quotesBeforeRun + 1),
])

await screenshot('02-rascunho-aberto.png')

/* ------------------------------------------------------------------------- */
/* Linha de orçamento — simular, gravar, ler de volta                        */
/* ------------------------------------------------------------------------- */

const okNum = (label, actual, expected) => ({
  label,
  ok: Math.abs(Number(actual) - Number(expected)) < 1e-6,
  actual,
  expected,
})

const persistedItemQuery = (itemId) => `
  SELECT qi.id, qi.quote_item_configuration_id, qi.catalog_item_id,
         cs.quantity,
         JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')),
         JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.unit_cost')),
         ps.total_price, ps.unit_price, ps.markup_percent, ps.pricing_policy_version_id,
         COALESCE(qi.width_m, 'NULL'), COALESCE(qi.height_m, 'NULL'),
         JSON_UNQUOTE(JSON_EXTRACT(cs.measures, '$.source')),
         CASE WHEN JSON_TYPE(JSON_EXTRACT(cs.measures, '$.area_m2')) = 'NULL'
              THEN 'NULL'
              ELSE JSON_UNQUOTE(JSON_EXTRACT(cs.measures, '$.area_m2')) END,
         cs.technical_sheet_version_id
    FROM quote_items qi
    JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
    JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
   WHERE qi.id = ${itemId};`

async function addLine({ configurationId, itemCode, quantity, width = null, height = null, expectedRows, shot }) {
  const startedAt = Date.now()

  /* 1. configuração na lista real do formulário */
  const options = await searchOptions('quote-item-configuration', itemCode)
  const optionId = `quote-item-configuration-listbox-option-${configurationId}`
  const option = options.find((entry) => entry.id === optionId) ?? null

  if (option === null) {
    throw new Error(`configuração ${configurationId} não oferecida para "${itemCode}" (${options.length} opções)`)
  }

  await chooseOption('quote-item-configuration', optionId)

  const configTrigger = await triggerText('quote-item-configuration')
  const measureReference = await textOf('#quote-item-measure-reference')
  const policyTrigger = await triggerText('quote-item-policy')

  /* 2. quantidade e medida declarada na linha */
  await fill('#quote-item-quantity', quantity)
  if (width !== null) await fill('#quote-item-width', width)
  if (height !== null) await fill('#quote-item-height', height)
  await sleep(400)

  /* 3. simulação (D-AUD-07): mesmo motor, nenhuma escrita */
  const snapshotsBeforePreview = {
    cost: Number(scalar('SELECT COUNT(*) FROM quote_item_cost_snapshots;')),
    price: Number(scalar('SELECT COUNT(*) FROM quote_item_price_snapshots;')),
    items: Number(scalar(`SELECT COUNT(*) FROM quote_items WHERE quote_id = ${quoteId};`)),
  }

  await click('#quote-preview-submit')

  const previewShown = await waitUntil(
    `(document.getElementById('quote-preview-cost-total')?.textContent ?? '').trim() !== ''
      && (document.getElementById('quote-preview-quantity')?.textContent ?? '').trim() !== ''`,
    { timeout: 40000 },
  )
  await sleep(800)
  await pullBodies()

  const previewCall = lastCall('POST', /\/api\/v1\/commercial\/quotes\/preview$/)
  const preview = previewCall?.body?.data ?? null
  const previewUi = {
    quantity: await textOf('#quote-preview-quantity'),
    costTotal: await textOf('#quote-preview-cost-total'),
    costUnit: await textOf('#quote-preview-cost-unit'),
    priceTotal: await textOf('#quote-preview-price-total'),
    priceUnit: await textOf('#quote-preview-price-unit'),
    markup: await evaluate(
      `document.getElementById('quote-preview-markup')?.firstChild?.textContent?.trim() ?? null`,
    ),
    policy: await textOf('#quote-preview-policy'),
    blocked: await evaluate(`document.getElementById('quote-item-blocked') !== null`),
    addDisabled: await evaluate(`document.getElementById('quote-item-submit')?.disabled ?? null`),
  }

  const snapshotsAfterPreview = {
    cost: Number(scalar('SELECT COUNT(*) FROM quote_item_cost_snapshots;')),
    price: Number(scalar('SELECT COUNT(*) FROM quote_item_price_snapshots;')),
    items: Number(scalar(`SELECT COUNT(*) FROM quote_items WHERE quote_id = ${quoteId};`)),
  }

  /* 4. gravação pelo botão real */
  await click('#quote-item-submit')

  const rowShown = await waitUntil(
    `document.querySelectorAll('#quote-items tbody tr').length === ${expectedRows}`,
    { timeout: 45000 },
  )
  await sleep(1000)
  await pullBodies()

  const writeCall = lastCall('POST', new RegExp(`/api/v1/commercial/quotes/${quoteId}/items$`))
  const writtenItem = writeCall?.body?.data?.item ?? null
  const writtenQuote = writeCall?.body?.data?.quote ?? null
  const itemId = Number(writtenItem?.id ?? 0)
  const persisted = itemId === 0 ? null : (rows(persistedItemQuery(itemId))[0] ?? null)
  const grid = await readGrid('#quote-items')
  const quoteTotals = rows(`SELECT subtotal, total, status FROM quotes WHERE id = ${quoteId};`)[0] ?? null

  if (shot) {
    writeFileSync(
      join(OUT_DIR, shot),
      Buffer.from((await send('Page.captureScreenshot', { format: 'png' }, sessionId)).data, 'base64'),
    )
  }

  return {
    elapsedMs: Date.now() - startedAt,
    allowedConfigurations: options.length,
    configLabel: option.label,
    configDescription: option.description,
    configTrigger,
    measureReference,
    policyTrigger,
    previewShown,
    previewCall,
    preview,
    previewUi,
    snapshotsBeforePreview,
    snapshotsAfterPreview,
    writeCall,
    writtenItem,
    writtenQuote,
    persisted,
    grid,
    quoteTotals,
    expectedRows,
  }
}


/* ------------------------------------------------------------------------- */
/* S5 — linha 1: item 4 (v2, 100 m²) com Q = 1,08 m²                        */
/* ------------------------------------------------------------------------- */

currentStep = 'S5'

const line1 = await addLine({
  configurationId: CONFIG4_ID,
  itemCode: item4.code,
  quantity: QUANTITY_1,
  expectedRows: 1,
  shot: '03-linha-1-item4-q108.png',
})

const p1 = line1.preview ?? {}
const i1 = line1.persisted ?? []
const g1 = line1.grid?.body?.[0] ?? {}

record('S5', `Linha 1 — item 4 pinado na v2, Q = ${QUANTITY_1} m²`, [
  ok('configuração 570 oferecida', line1.configLabel, item4.name),
  okTrue('descrição traz o código do item', String(line1.configDescription).includes(item4.code)),
  ok('gatilho mostra o nome do item', line1.configTrigger?.[0], item4.name),
  okTrue('gatilho mostra o código do item', String(line1.configTrigger?.[1]).includes(item4.code)),
  okTrue('política pré-selecionada na tela', String(line1.policyTrigger?.[0] ?? '') !== ''),
  okTrue('gatilho da política mostra a versão', /^v\d+$/.test(String(line1.policyTrigger?.[1] ?? ''))),
  ok('POST /quotes/preview respondeu 200', line1.previewCall?.status ?? null, 200),
  ok('prévia não persiste', p1.persisted, false),
  ok('prévia calculou o custo', p1.cost?.ready, true),
  okTrue('prévia renderizada na tela', line1.previewShown),
  okNum('quantidade da prévia', p1.quantity, Number(QUANTITY_1)),
  okMoney('custo total da prévia = âncora da TAREFA 12', p1.cost?.total, ANCHOR.item4Q108.total),
  okUnit('custo unitário da prévia = âncora da TAREFA 12', p1.cost?.unit_cost, ANCHOR.item4Q108.unitCost),
  okMoney('custo total na tela = API', line1.previewUi.costTotal, p1.cost?.total),
  okUnit('custo unitário na tela = API', line1.previewUi.costUnit, p1.cost?.unit_cost),
  okMoney('preço total na tela = API', line1.previewUi.priceTotal, p1.price?.total_price),
  okUnit('preço unitário na tela = API', line1.previewUi.priceUnit, p1.price?.unit_price),
  ok('markup da prévia = markup da versão de política', Number(p1.price?.markup_percent), Number(
    scalar(`SELECT default_markup_percent FROM pricing_policy_versions WHERE id = ${Number(p1.price?.pricing_policy_version_id ?? 0)};`),
  )),
  ok('markup na tela = API', asNumber(line1.previewUi.markup), Number(p1.price?.markup_percent)),
  okTrue(
    'preço total = custo total × (1 + markup)',
    Math.abs(Number(p1.price?.total_price) - Number(p1.cost?.total) * (1 + Number(p1.price?.markup_percent) / 100)) < 0.05,
  ),
  ok('prévia não criou snapshot de custo', line1.snapshotsAfterPreview.cost, line1.snapshotsBeforePreview.cost),
  ok('prévia não criou snapshot de preço', line1.snapshotsAfterPreview.price, line1.snapshotsBeforePreview.price),
  ok('prévia não criou linha', line1.snapshotsAfterPreview.items, line1.snapshotsBeforePreview.items),
  ok('adicionar liberado (sem bloqueio de D-2)', line1.previewUi.blocked, false),
  ok('botão de adicionar habilitado', line1.previewUi.addDisabled, false),
  ok('POST /quotes/{id}/items respondeu 201', line1.writeCall?.status ?? null, 201),
  okTrue('linha apareceu na grade', line1.grid?.body?.length === 1),
  ok('item gravado usa a configuração 570', Number(line1.writtenItem?.quote_item_configuration_id), CONFIG4_ID),
  ok('item gravado usa o item 4', Number(line1.writtenItem?.catalog_item_id), ITEM4_ID),
  okNum('quantidade gravada', line1.writtenItem?.quantity, Number(QUANTITY_1)),
  okNum('quantidade no snapshot de custo', i1[3], Number(QUANTITY_1)),
  ok('snapshot congelado da versão 1300', i1[14], String(VERSION4_NEW)),
  okMoney('custo congelado = prévia', i1[4], p1.cost?.total),
  okUnit('custo unitário congelado = prévia', i1[5], p1.cost?.unit_cost),
  okMoney('preço congelado = prévia', i1[6], p1.price?.total_price),
  okUnit('preço unitário congelado = prévia', i1[7], p1.price?.unit_price),
  okMoney('markup congelado = prévia', i1[8], p1.price?.markup_percent),
  ok('versão de política congelada = prévia', i1[9], String(p1.price?.pricing_policy_version_id ?? '')),
  ok('linha sem medida declarada', `${i1[10]}/${i1[11]}`, 'NULL/NULL'),
  ok('procedência da medida = none', i1[12], 'none'),
  ok('área do snapshot nula', i1[13], 'NULL'),
  okNum('quantidade na grade', asNumber(g1.Quantidade), Number(QUANTITY_1)),
  ok('medida na grade = "Sem medida"', g1.__first?.Medida, 'Sem medida'),
  okMoney('custo na grade = snapshot', g1.__first?.Custo, i1[4]),
  okMoney('preço total na grade = banco', g1.__first?.Total, i1[6]),
  okUnit('preço unitário na grade = banco', g1.__first?.['Preço unitário'], i1[7]),
  ok('contador de itens = 1', await textOf('#quote-item-count'), '1'),
  okMoney('total do orçamento = preço da linha', line1.quoteTotals?.[1], i1[6]),
  okMoney('total exibido = banco', await textOf('#quote-total'), line1.quoteTotals?.[1]),
  ok('orçamento segue em rascunho', line1.quoteTotals?.[2], 'draft'),
])


/* ------------------------------------------------------------------------- */
/* S6 — linha 2: o mesmo item 4 com Q = 8,40 m²                             */
/* ------------------------------------------------------------------------- */

currentStep = 'S6'

const line2 = await addLine({
  configurationId: CONFIG4_ID,
  itemCode: item4.code,
  quantity: QUANTITY_2,
  expectedRows: 2,
  shot: '04-linha-2-item4-q840.png',
})

const p2 = line2.preview ?? {}
const i2 = line2.persisted ?? []
const g2 = line2.grid?.body?.[1] ?? {}

record('S6', `Linha 2 — mesmo item 4, Q = ${QUANTITY_2} m²`, [
  ok('POST /quotes/preview respondeu 200', line2.previewCall?.status ?? null, 200),
  okTrue('prévia renderizada na tela', line2.previewShown),
  okNum('quantidade da prévia', p2.quantity, Number(QUANTITY_2)),
  okMoney('custo total da prévia = âncora da TAREFA 12', p2.cost?.total, ANCHOR.item4Q84.total),
  okUnit('custo unitário da prévia = âncora da TAREFA 12', p2.cost?.unit_cost, ANCHOR.item4Q84.unitCost),
  okMoney('custo total na tela = API', line2.previewUi.costTotal, p2.cost?.total),
  okUnit('custo unitário na tela = API', line2.previewUi.costUnit, p2.cost?.unit_cost),
  okMoney('preço total na tela = API', line2.previewUi.priceTotal, p2.price?.total_price),
  okUnit('preço unitário na tela = API', line2.previewUi.priceUnit, p2.price?.unit_price),
  okTrue(
    'a prévia reaproveitou a configuração da linha 1 (gatilho)',
    String(line2.configTrigger?.[0]).includes(item4.name),
  ),
  ok('prévia não criou snapshot de custo', line2.snapshotsAfterPreview.cost, line2.snapshotsBeforePreview.cost),
  ok('prévia não criou linha', line2.snapshotsAfterPreview.items, line2.snapshotsBeforePreview.items),
  ok('POST /quotes/{id}/items respondeu 201', line2.writeCall?.status ?? null, 201),
  ok('grade passou a ter 2 linhas', line2.grid?.body?.length, 2),
  ok('item gravado usa a configuração 570', Number(line2.writtenItem?.quote_item_configuration_id), CONFIG4_ID),
  okNum('quantidade gravada', line2.writtenItem?.quantity, Number(QUANTITY_2)),
  ok('snapshot congelado da versão 1300', i2[14], String(VERSION4_NEW)),
  okMoney('custo congelado = prévia', i2[4], p2.cost?.total),
  okUnit('custo unitário congelado = prévia', i2[5], p2.cost?.unit_cost),
  okMoney('preço congelado = prévia', i2[6], p2.price?.total_price),
  okUnit('preço unitário congelado = prévia', i2[7], p2.price?.unit_price),
  ok('procedência da medida = none', i2[12], 'none'),
  okNum('quantidade na grade', asNumber(g2.Quantidade), Number(QUANTITY_2)),
  okMoney('custo na grade = snapshot', g2.__first?.Custo, i2[4]),
  okUnit('preço unitário na grade = banco', g2.__first?.['Preço unitário'], i2[7]),
  ok('contador de itens = 2', await textOf('#quote-item-count'), '2'),
  okMoney(
    'total do orçamento = soma das duas linhas',
    line2.quoteTotals?.[1],
    Number(i1[6]) + Number(i2[6]),
  ),
  okMoney('total exibido = banco', await textOf('#quote-total'), line2.quoteTotals?.[1]),
])


/* ------------------------------------------------------------------------- */
/* S7 — linha 3: item 5 (configuração 18, v37) com medida 1,5 × 0,5 m       */
/* ------------------------------------------------------------------------- */

currentStep = 'S7'

const line3 = await addLine({
  configurationId: CONFIG5_ID,
  itemCode: item5.code,
  quantity: QUANTITY_3,
  width: WIDTH_3,
  height: HEIGHT_3,
  expectedRows: 3,
  shot: '05-linha-3-item5-medida.png',
})

const p3 = line3.preview ?? {}
const i3 = line3.persisted ?? []
const g3 = line3.grid?.body?.[2] ?? {}

record('S7', `Linha 3 — item 5 (config 18), 1,5 × 0,5 m, Q = ${QUANTITY_3}`, [
  ok('configuração 18 oferecida', line3.configLabel, item5.name),
  okTrue('descrição traz o código do item 5', String(line3.configDescription).includes(item5.code)),
  okTrue(
    'referência de medida da configuração = 0,3825 m²',
    String(line3.measureReference).includes('0,3825'),
  ),
  ok('POST /quotes/preview respondeu 200', line3.previewCall?.status ?? null, 200),
  okTrue('prévia renderizada na tela', line3.previewShown),
  okNum('quantidade da prévia', p3.quantity, Number(QUANTITY_3)),
  okMoney('custo total da prévia = âncora da TAREFA 11', p3.cost?.total, ANCHOR.item5Q1.total),
  okMoney('custo total na tela = API', line3.previewUi.costTotal, p3.cost?.total),
  okMoney('preço total na tela = API', line3.previewUi.priceTotal, p3.price?.total_price),
  ok('prévia não criou snapshot de custo', line3.snapshotsAfterPreview.cost, line3.snapshotsBeforePreview.cost),
  ok('POST /quotes/{id}/items respondeu 201', line3.writeCall?.status ?? null, 201),
  ok('grade passou a ter 3 linhas', line3.grid?.body?.length, 3),
  ok('item gravado usa a configuração 18', Number(line3.writtenItem?.quote_item_configuration_id), CONFIG5_ID),
  ok('item gravado usa o item 5', Number(line3.writtenItem?.catalog_item_id), ITEM5_ID),
  okNum('quantidade gravada', line3.writtenItem?.quantity, Number(QUANTITY_3)),
  okNum('largura congelada na linha', i3[10], Number(WIDTH_3.replace(',', '.'))),
  okNum('altura congelada na linha', i3[11], Number(HEIGHT_3.replace(',', '.'))),
  ok('procedência da medida = linha', i3[12], 'line'),
  okNum('área congelada no snapshot = 0,7500 m²', i3[13], 0.75),
  ok('snapshot congelado da versão 37', i3[14], String(VERSION5_ID)),
  okMoney('custo congelado = prévia', i3[4], p3.cost?.total),
  okMoney('preço congelado = prévia', i3[6], p3.price?.total_price),
  ok('medida na grade', g3.__first?.Medida, '1,5 × 0,5 m'),
  ok('área na grade = "0,75 m²"', g3.__spans?.[2]?.[1], '0,75 m²'),
  ok('procedência na grade = "medida da linha"', g3.__spans?.[2]?.[2], 'medida da linha'),
  okMoney('custo na grade = snapshot', g3.__first?.Custo, i3[4]),
  ok('contador de itens = 3', await textOf('#quote-item-count'), '3'),
  okMoney(
    'total do orçamento = soma das três linhas',
    line3.quoteTotals?.[1],
    Number(i1[6]) + Number(i2[6]) + Number(i3[6]),
  ),
  okMoney('total exibido = banco', await textOf('#quote-total'), line3.quoteTotals?.[1]),
  ok('orçamento segue em rascunho', line3.quoteTotals?.[2], 'draft'),
])

/* As três linhas do rascunho estão gravadas e congeladas. */

currentStep = 'S8'

const frozenLines = rows(
  `SELECT qi.id, qi.catalog_item_id, qi.quote_item_configuration_id,
          cs.technical_sheet_version_id, cs.quantity,
          JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')),
          JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.unit_cost')),
          ps.total_price, ps.unit_price, ps.markup_percent,
          JSON_UNQUOTE(JSON_EXTRACT(cs.measures, '$.source'))
     FROM quote_items qi
     JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
     JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${quoteId} ORDER BY qi.id;`,
)

record('S8', 'As três linhas no banco (validação tripla fechada)', [
  ok('exatamente 3 linhas no rascunho', frozenLines.length, 3),
  ok('linha 1 = item 4 na versão 1300', `${frozenLines[0]?.[1]}/${frozenLines[0]?.[3]}`, `${ITEM4_ID}/${VERSION4_NEW}`),
  ok('linha 2 = item 4 na versão 1300', `${frozenLines[1]?.[1]}/${frozenLines[1]?.[3]}`, `${ITEM4_ID}/${VERSION4_NEW}`),
  ok('linha 3 = item 5 na versão 37', `${frozenLines[2]?.[1]}/${frozenLines[2]?.[3]}`, `${ITEM5_ID}/${VERSION5_ID}`),
  okMoney('custo da linha 1 = âncora', frozenLines[0]?.[5], ANCHOR.item4Q108.total),
  okMoney('custo da linha 2 = âncora', frozenLines[1]?.[5], ANCHOR.item4Q84.total),
  okMoney('custo da linha 3 = âncora', frozenLines[2]?.[5], ANCHOR.item5Q1.total),
  ok('nenhuma linha herdou medida da configuração', frozenLines[0]?.[10], 'none'),
  ok('a linha 3 declara a própria medida', `${frozenLines[2]?.[10]}/${frozenLines[2]?.[4]}`, 'line/1.0000'),
  ok('mesmo markup nas três linhas', new Set(frozenLines.map((line) => line[9])).size, 1),
])


/* ------------------------------------------------------------------------- */
/* S9 — descartar o rascunho pelo botão real                                 */
/* ------------------------------------------------------------------------- */

currentStep = 'S9'

const itemsBeforeDiscard = Number(
  scalar(`SELECT COUNT(*) FROM quote_items WHERE quote_id = ${quoteId};`),
)
const costBeforeDiscard = Number(
  scalar(
    `SELECT COUNT(*) FROM quote_item_cost_snapshots cs JOIN quote_items qi ON qi.quote_item_cost_snapshot_id = cs.id`
      + ` WHERE qi.quote_id = ${quoteId};`,
  ),
)
const priceBeforeDiscard = Number(
  scalar(
    `SELECT COUNT(*) FROM quote_item_price_snapshots ps JOIN quote_items qi ON qi.quote_item_price_snapshot_id = ps.id`
      + ` WHERE qi.quote_id = ${quoteId};`,
  ),
)

await click('#quote-discard')
const confirmShown = await waitUntil(`document.getElementById('quote-discard-confirm') !== null`)
await click('#quote-discard-confirm')

const discarded = await waitUntil(
  `(document.getElementById('quote-fact-status')?.textContent ?? '').trim() !== ''`,
  { timeout: 45000 },
)
await sleep(1200)
await pullBodies()

const discardCall = lastCall('PATCH', new RegExp(`/api/v1/commercial/quotes/${quoteId}/discard$`))
const statusAfter = scalar(`SELECT status FROM quotes WHERE id = ${quoteId};`)

/* O descarte muda **estado**, não apaga histórico: as três linhas e os seis
 * snapshots continuam no banco, agora sob um orçamento descartado. */
const itemsAfterDiscard = Number(
  scalar(`SELECT COUNT(*) FROM quote_items WHERE quote_id = ${quoteId};`),
)
const costAfterDiscard = Number(
  scalar(
    `SELECT COUNT(*) FROM quote_item_cost_snapshots cs JOIN quote_items qi ON qi.quote_item_cost_snapshot_id = cs.id`
      + ` WHERE qi.quote_id = ${quoteId};`,
  ),
)
const priceAfterDiscard = Number(
  scalar(
    `SELECT COUNT(*) FROM quote_item_price_snapshots ps JOIN quote_items qi ON qi.quote_item_price_snapshot_id = ps.id`
      + ` WHERE qi.quote_id = ${quoteId};`,
  ),
)

record('S9', 'Descartar o rascunho', [
  okTrue('diálogo de confirmação apareceu', confirmShown),
  ok('PATCH /quotes/{id}/discard respondeu 200', discardCall?.status ?? null, 200),
  okTrue('tela refletiu o descarte', discarded),
  ok('status no banco = discarded', statusAfter, 'discarded'),
  ok('status na tela = Descartado', await textOf('#quote-fact-status'), 'Descartado'),
  ok('as 3 linhas continuam no banco após o descarte', itemsAfterDiscard, itemsBeforeDiscard),
  ok('os 3 snapshots de custo continuam no banco', costAfterDiscard, costBeforeDiscard),
  ok('os 3 snapshots de preço continuam no banco', priceAfterDiscard, priceBeforeDiscard),
  ok('o rascunho tinha 3 linhas antes do descarte', itemsBeforeDiscard, 3),
])

await screenshot('06-rascunho-descartado.png')

/* ------------------------------------------------------------------------- */
/* S10 — higiene da rodada                                                   */
/* ------------------------------------------------------------------------- */

currentStep = 'S10'

const after = {
  quotes: Number(scalar('SELECT COUNT(*) FROM quotes;')),
  quoteItems: Number(scalar('SELECT COUNT(*) FROM quote_items;')),
  configurations: Number(scalar('SELECT COUNT(*) FROM quote_item_configurations;')),
  costSnapshots: Number(scalar('SELECT COUNT(*) FROM quote_item_cost_snapshots;')),
  priceSnapshots: Number(scalar('SELECT COUNT(*) FROM quote_item_price_snapshots;')),
  versions: Number(scalar('SELECT COUNT(*) FROM technical_sheet_versions;')),
  costRules: Number(scalar('SELECT COUNT(*) FROM item_cost_effect_rules;')),
  activeVersion36: scalar(
    `SELECT COUNT(*) FROM technical_sheet_versions WHERE id = ${VERSION4_OLD} AND status = 'active';`,
  ),
}

const apiErrors = apiCalls.filter((call) => call.status !== null && call.status >= 400)
const itemWrites = apiCalls.filter(
  (call) => call.method === 'POST' && new RegExp(`/api/v1/commercial/quotes/${quoteId}/items$`).test(call.url),
)
const previewWrites = apiCalls.filter(
  (call) => call.method === 'POST' && /\/api\/v1\/commercial\/quotes\/preview$/.test(call.url),
)

record('S10', 'Higiene: nada fora do produto, nada além das três linhas', [
  ok('nenhuma escrita inesperada', unexpectedWrites.length, 0),
  ok('nenhuma chamada de API com erro', apiErrors.length, 0),
  ok('nenhum erro de console', consoleErrors.length, 0),
  ok('exatamente 3 inclusões de linha', itemWrites.length, 3),
  okTrue('prévia executada em todas as linhas', previewWrites.length >= 3),
  ok('1 orçamento criado na rodada', after.quotes, baseline.quotes + 1),
  ok('3 snapshots de custo criados', after.costSnapshots, baseline.costSnapshots + 3),
  ok('3 snapshots de preço criados', after.priceSnapshots, baseline.priceSnapshots + 3),
  ok('3 linhas de item criadas', after.quoteItems, baseline.quoteItems + 3),
  ok('nenhuma configuração criada ou alterada', after.configurations, baseline.configurations),
  ok('nenhuma versão criada', after.versions, baseline.versions),
  ok('nenhuma regra de custo criada', after.costRules, baseline.costRules),
  ok('a versão 36 continua inativa', after.activeVersion36, '0'),
])


/* ------------------------------------------------------------------------- */
/* Saída                                                                     */
/* ------------------------------------------------------------------------- */

const flat = findings.flatMap((finding) =>
  finding.assertions.map((assertion) => ({ ...assertion, step: finding.step })),
)
const failed = flat.filter((assertion) => !assertion.ok)

const payload = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  quoteId,
  baseline,
  after,
  input: {
    item4,
    item5,
    sheet4,
    customer: { id: CUSTOMER_ID, name: customerName },
    configuration4: config4,
    configuration5: config5,
    versions: versionRows,
    activeVersionsItem4,
    defaultPolicy,
    anchor: ANCHOR,
  },
  interaction: {
    clicksAndFills: clickCount,
    elapsedMs: { line1: line1.elapsedMs, line2: line2.elapsedMs, line3: line3.elapsedMs },
    allowedConfigurations: {
      line1: line1.allowedConfigurations,
      line2: line2.allowedConfigurations,
      line3: line3.allowedConfigurations,
    },
    labels: {
      line1: { configuration: line1.configTrigger, policy: line1.policyTrigger, reference: line1.measureReference },
      line2: { configuration: line2.configTrigger, policy: line2.policyTrigger, reference: line2.measureReference },
      line3: { configuration: line3.configTrigger, policy: line3.policyTrigger, reference: line3.measureReference },
    },
    previews: [line1.preview, line2.preview, line3.preview],
    previewUi: [line1.previewUi, line2.previewUi, line3.previewUi],
    writtenItems: [line1.writtenItem, line2.writtenItem, line3.writtenItem],
    grid: [line1.grid, line2.grid, line3.grid],
  },
  frozenLines,
  apiCalls,
  unexpectedWrites,
  consoleErrors,
  findings,
  totals: {
    steps: findings.length,
    assertions: flat.length,
    passed: flat.length - failed.length,
    failed: failed.length,
  },
}

writeFileSync(join(OUT_DIR, 't14-qa.json'), JSON.stringify(payload, null, 2))

console.log('\n=== TAREFA 14 — resultado ===')
findings.forEach((finding) => {
  const passed = finding.assertions.filter((assertion) => assertion.ok).length
  console.log(`${finding.step} ${finding.title}: ${passed}/${finding.assertions.length}`)
})
console.log(`\nTotal: ${flat.length - failed.length}/${flat.length} asserções em ${findings.length} verificações`)
console.log(`Interações: ${clickCount} cliques/preenchimentos · orçamento #${quoteId} descartado`)
console.log(`API: ${apiCalls.length} chamadas · erros ${apiErrors.length} · escritas inesperadas ${unexpectedWrites.length}`)
console.log(`Console: ${consoleErrors.length} erros · tempo por linha ${JSON.stringify(payload.interaction.elapsedMs)}`)

socket.close()
killChrome()

if (failed.length > 0) {
  console.log('\nFALHAS:')
  failed.forEach((assertion) =>
    console.log(
      `  [${assertion.step}] ${assertion.label}: ${JSON.stringify(assertion.actual)} ≠ ${JSON.stringify(assertion.expected)}`,
    ),
  )
}

await sleep(300)
process.exit(failed.length > 0 ? 1 : 0)

