/**
 * GRAF-COM-B2-ORC-HOM-01 — homologação em **navegador real** (Chrome headless +
 * CDP) do fluxo completo de **orçamento comercial** entregue por
 * `GRAF-COM-B2-ORC-FINAL-01`, com as correções de `FIX-01`/`FIX-02` no código.
 *
 * Regras da rodada (SPEC):
 *  - nada de matemática comercial no roteiro: a expectativa de cada número vem da
 *    **resposta da API** (corpo capturado do próprio navegador) ou de `SELECT` no
 *    banco DEV — nunca de uma conta feita aqui;
 *  - nenhuma escrita fora do produto: as únicas chamadas não seguras são login,
 *    abertura de rascunho, simulação (`preview`, que não grava), inclusão,
 *    remoção, descarte e a sonda de configuração arquivada;
 *  - a única intervenção externa é o **instrumento** de arquivamento da
 *    configuração #18 (`UPDATE` explícito e revertido), porque o produto publica
 *    `archive()` no serviço mas **não** publica rota HTTP para ele; a restauração
 *    é provada coluna a coluna (§O11);
 *  - nenhum dado é criado por SQL: o orçamento do fluxo nasce pelo `POST` real da
 *    tela e termina **descartado** pelo `PATCH` real da tela.
 *
 * Ordem de execução: **O1 … O12b na ordem numérica**. A remoção de item (O10)
 * roda enquanto o rascunho está aberto, porque o descarte (O12) encerra o
 * orçamento e a partir dele o formulário de item desaparece; O11 (sonda de
 * configuração arquivada) e O12b (listagem/consulta do descartado) dependem do
 * mesmo rascunho e vêm depois da remoção de propósito.
 *
 * Uso: `node gpros-orc-hom01-qa.mjs` → `orc-hom01-qa.json` + capturas.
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
const PORT = 9361
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-orc-hom01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/* Insumos fixos do fluxo — escolhidos por `SELECT`, não inventados. */
const CONFIG_ID = 1
const CATALOG_ITEM_ID = 3
const POLICY_ID = 2
const POLICY_VERSION_ID = 3
const QUANTITY = '1000'
const ARCHIVE_PROBE_CONFIG_ID = 18
const ARCHIVE_PROBE_CATALOG_ITEM_ID = 5

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password


/* ------------------------------------------------------------------------- */
/* Banco DEV — leitura por `SELECT` e um único `UPDATE` autorizado (§O11)     */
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

/** Linhas de uma leitura, já separadas por TAB. */
function rows(sql) {
  const output = db(sql)

  return output === '' ? [] : output.split('\n').map((line) => line.split('\t'))
}

const ARCHIVE_SQL = `UPDATE quote_item_configurations SET status = 'archived', archived_at = NOW() WHERE id = ${ARCHIVE_PROBE_CONFIG_ID} AND company_id = 2;`
const RESTORE_SQL = `UPDATE quote_item_configurations SET status = 'draft', archived_at = NULL WHERE id = ${ARCHIVE_PROBE_CONFIG_ID} AND company_id = 2;`

/**
 * Escrita de **instrumento**: exatamente as duas instruções acima, nada além.
 * O produto não publica rota de arquivamento (o `archive()` do serviço existe,
 * mas nenhuma rota o alcança), então a recusa só pode ser exercitada sobre uma
 * linha real arquivada.
 */
function dbInstrument(sql) {
  if (![ARCHIVE_SQL, RESTORE_SQL].includes(sql)) throw new Error(`Escrita não autorizada: ${sql}`)

  return runMysql(sql)
}

/* ------------------------------------------------------------------------- */
/* Expectativas externas (banco) — lidas antes de abrir o navegador          */
/* ------------------------------------------------------------------------- */

const catalogItemName = rows(`SELECT name FROM catalog_items WHERE id = ${CATALOG_ITEM_ID};`)[0][0]
const catalogItemCode = rows(`SELECT code FROM catalog_items WHERE id = ${CATALOG_ITEM_ID};`)[0][0]
const probeCatalogItemName = rows(`SELECT name FROM catalog_items WHERE id = ${ARCHIVE_PROBE_CATALOG_ITEM_ID};`)[0][0]
const probeCatalogItemCode = rows(`SELECT code FROM catalog_items WHERE id = ${ARCHIVE_PROBE_CATALOG_ITEM_ID};`)[0][0]
const customerName = rows('SELECT name FROM customers WHERE id = 1;')[0][0]
const policyName = rows(`SELECT name FROM pricing_policies WHERE id = ${POLICY_ID};`)[0][0]
const policyVersionNumber = rows(`SELECT version FROM pricing_policy_versions WHERE id = ${POLICY_VERSION_ID};`)[0][0]
const policyMarkup = rows(`SELECT default_markup_percent FROM pricing_policy_versions WHERE id = ${POLICY_VERSION_ID};`)[0][0]

const baseline = {
  quote1: rows('SELECT id, total, status FROM quotes WHERE id = 1;')[0],
  quotes: Number(rows('SELECT COUNT(*) FROM quotes;')[0][0]),
  maxQuoteId: Number(rows('SELECT COALESCE(MAX(id), 0) FROM quotes;')[0][0]),
  quoteItems: Number(rows('SELECT COUNT(*) FROM quote_items;')[0][0]),
  costSnapshots: Number(rows('SELECT COUNT(*) FROM quote_item_cost_snapshots;')[0][0]),
  priceSnapshots: Number(rows('SELECT COUNT(*) FROM quote_item_price_snapshots;')[0][0]),
  configurations: Number(rows('SELECT COUNT(*) FROM quote_item_configurations;')[0][0]),
  configurationsArchived: Number(
    rows("SELECT COUNT(*) FROM quote_item_configurations WHERE status = 'archived';")[0][0],
  ),
  probeConfig: rows(
    `SELECT id, status, COALESCE(archived_at, 'NULL'), linked_to_quote_item, updated_at, catalog_item_id`
      + ` FROM quote_item_configurations WHERE id = ${ARCHIVE_PROBE_CONFIG_ID};`,
  )[0],
}

/**
 * Expectativa **externa** mais forte disponível: o item mais **antigo** da base
 * nasceu do mesmo insumo (configuração #1, quantidade 1000, versão de política
 * #3), com o custo e o preço **congelados** no snapshot — e é anterior a
 * qualquer rodada de homologação (não é resíduo de teste). Se o motor de hoje
 * repetir a conta, prévia e inclusão têm de devolver os mesmos números.
 *
 * `ORDER BY qi.id ASC` de propósito: a referência não pode ser o último item
 * criado, senão o teste compara o motor com ele mesmo rodada após rodada.
 */
const referenceItem = rows(
  `SELECT qi.id, cs.quantity, JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')),`
    + ` JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.unit_cost')),`
    + ` ps.total_price, ps.unit_price, ps.markup_percent, ps.pricing_policy_version_id`
    + ` FROM quote_items qi`
    + ` JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id`
    + ` JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id`
    + " WHERE qi.quote_item_configuration_id = 1 AND cs.quantity = 1000.0000 ORDER BY qi.id ASC LIMIT 1;",
)[0] ?? null

writeFileSync(
  join(OUT_DIR, 'orc-hom01-baseline.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      catalogItem: { id: CATALOG_ITEM_ID, name: catalogItemName, code: catalogItemCode },
      probeCatalogItem: { id: ARCHIVE_PROBE_CATALOG_ITEM_ID, name: probeCatalogItemName },
      customer: { id: 1, name: customerName },
      policy: {
        id: POLICY_ID,
        name: policyName,
        versionId: POLICY_VERSION_ID,
        version: policyVersionNumber,
        markup: policyMarkup,
      },
      quantity: QUANTITY,
      baseline,
      referenceItem,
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

// Higiene: o navegador não sobrevive a uma falha do roteiro. Sem isso, um erro
// no meio do fluxo deixa um Chrome órfão segurando a porta de depuração.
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
let callTag = null
const consoleErrors = []
const apiCalls = []
const unexpectedWrites = []
let apiSeq = 0

const EXPECTED_WRITE_RULES = [
  { method: 'POST', pattern: /\/api\/v1\/auth\/login$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes$/ },
  { method: 'POST', pattern: /\/api\/v1\/commercial\/quotes\/\d+\/items$/ },
  { method: 'DELETE', pattern: /\/api\/v1\/commercial\/quotes\/\d+\/items\/\d+$/ },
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
        tag: callTag,
        requestId,
        method: request.method,
        url: request.url,
        status: null,
        body: null,
      })
    }

    callTag = null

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
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('elemento ausente: ' + ${q(selector)});
    el.click();
    return true;
  })()`)
}

async function fill(selector, value) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('campo ausente: ' + ${q(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${q(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}

async function selectValue(selector, value) {
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('select ausente: ' + ${q(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(el, ${q(value)});
    el.dispatchEvent(new Event('change', { bubbles: true }));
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

/**
 * Abre o `SearchableSelect`, digita o termo na busca real e devolve as opções
 * que sobraram (id, rótulo, descrição, selecionada).
 */
async function searchOptions(triggerId, term) {
  // Idempotente: se o menu já estiver aberto (chamadas em sequência), não
  // clica de novo — o clique no gatilho alternaria e fecharia.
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

  await sleep(350)

  return evaluate(`(() => Array.from(
    document.querySelectorAll('#${triggerId}-listbox [role="option"]')
  ).map((el) => ({
    id: el.id,
    label: (el.querySelector('span')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    description: (el.querySelectorAll('span')[1]?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    selected: el.getAttribute('aria-selected') === 'true',
  })))()`)
}

/** Escolhe a opção e espera o menu fechar. */
async function chooseOption(triggerId, optionId) {
  await click(`#${optionId}`)

  const closed = await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') !== 'true'`)
  if (!closed) throw new Error(`menu não fechou: ${triggerId}`)

  await sleep(250)
}

/**
 * Número a partir de **texto pt-BR** ("R$ 1.238,10" → 1238.10) e também de
 * valor cru de API/banco ("91401.1000" → 91401.1, "1.000" → 1000).
 */
const asNumber = (value) => {
  if (typeof value === 'number') return value

  const text = String(value ?? '').trim().replace(/[^0-9,.-]/g, '')

  if (text === '') return Number.NaN
  if (text.includes(',')) return Number(text.replace(/\./g, '').replace(',', '.'))
  // "1.000" / "1.234.567" são separador de milhar, não decimal.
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


/* ------------------------------------------------------------------------- */
/* O1 — acessar o fluxo de orçamento pelo menu real                          */
/* ------------------------------------------------------------------------- */

currentStep = 'O1'

await navigate('/login', `document.getElementById('email') !== null`)
await fill('#email', email)
await fill('#password', password)
await click('form button[type="submit"]')

const loginLeft = await waitUntil(`window.location.pathname !== '/login'`, { timeout: 45000 })
await sleep(2500)

const menuAttempt = await evaluate(`(() => {
  const link = document.querySelector('a[href="/orcamentos"]');
  if (link !== null) { link.click(); return 'link'; }
  const group = Array.from(document.querySelectorAll('button')).find(
    (button) => /Comercial/i.test(button.textContent || '') && button.getAttribute('aria-expanded') === 'false',
  );
  if (group !== undefined) { group.click(); return 'group'; }
  return 'none';
})()`)

if (menuAttempt === 'group') {
  await sleep(900)
  await click('a[href="/orcamentos"]')
}

const landed = await waitUntil(
  `window.location.pathname === '/orcamentos' && document.getElementById('quote-list') !== null`,
  { timeout: 45000 },
)
await sleep(2000)

record('O1', 'Acessar o fluxo de orçamento (login real + menu)', [
  okTrue('login saiu de /login', loginLeft),
  ok('entrada pelo menu lateral', menuAttempt === 'link' || menuAttempt === 'group', true),
  okTrue('rota /orcamentos montada com a lista', landed),
  okTrue('cartão de abertura de orçamento presente', await evaluate(`document.getElementById('quote-open') !== null`)),
  okTrue('cartão de consulta por código presente', await evaluate(`document.getElementById('quote-lookup') !== null`)),
  ok('sem faixa de acesso restrito', await evaluate(`document.getElementById('quote-restricted') === null`), true),
  ok('sem alerta de erro de tela', await evaluate(`document.getElementById('quote-error') === null`), true),
  okTrue('sessão gravada no navegador', (await evaluate(`localStorage.getItem('gpros_token') !== null`)) === true),
])
await screenshot('01-orcamentos-aberto.png')
await pullBodies()


/* ------------------------------------------------------------------------- */
/* O2 — localizar orçamento existente na listagem                            */
/* ------------------------------------------------------------------------- */

currentStep = 'O2'

await waitUntil(`document.querySelectorAll('#quote-list tbody tr').length > 0`)
await sleep(600)

// Linhas de **dados** do grid: a do estado vazio (`#quote-list tbody tr` sem
// botão de continuar) não conta como resultado.
const dataRows = () => evaluate(`(() => Array.from(document.querySelectorAll('#quote-list tbody tr'))
  .filter((row) => row.querySelector('button[id^="quote-list-continue-"]') !== null)
  .map((row) => ({
    id: row.querySelector('button[id^="quote-list-continue-"]').id.replace('quote-list-continue-', ''),
    total: (row.children[4]?.querySelector('span')?.textContent ?? '').trim(),
    cells: Array.from(row.children).map((cell) => cell.textContent.replace(/\\s+/g, ' ').trim()),
  })))()`)

const listRows = await dataRows()
const listTotalNote = await textOf('#quote-list-truncated')
const quote1Row = listRows.find((row) => row.id === String(baseline.quote1[0]))

await fill('#quote-list input[type="search"]', customerName)
await sleep(700)

const filteredRows = await dataRows()

await fill('#quote-list input[type="search"]', 'zzzz-inexistente')
await sleep(700)
const emptiedRows = (await dataRows()).length
const emptyStateVisible = await evaluate(
  `document.querySelectorAll('#quote-list tbody button[id^="quote-list-continue-"]').length`,
)

await fill('#quote-list input[type="search"]', '')
await sleep(700)
const restoredRows = (await dataRows()).length

record('O2', 'Localizar orçamento existente na listagem (filtro e busca)', [
  okTrue('lista renderizou linhas', listRows.length > 0),
  ok('linha do orçamento #1 exibida', Boolean(quote1Row), true),
  okMoney(
    'total da linha #1 igual ao banco',
    quote1Row ? asNumber(quote1Row.total) : Number.NaN,
    baseline.quote1[1],
  ),
  ok(
    'busca por cliente filtra',
    filteredRows.length > 0 && filteredRows.every((row) => row.cells.join(' ').includes(customerName)),
    true,
  ),
  ok('busca sem resultado zera a grade', emptiedRows, 0),
  ok('busca sem resultado não deixa linha de dados', emptyStateVisible, 0),
  ok('limpar a busca devolve a grade', restoredRows, listRows.length),
  okTrue(
    'botão Continuar da linha #1 presente',
    await evaluate(`document.getElementById('quote-list-continue-1') !== null`),
  ),
  ok('sem nota de truncamento com poucos orçamentos', listTotalNote, null),
])
await screenshot('02-listagem-filtrada.png')
await pullBodies()

/* ------------------------------------------------------------------------- */
/* O3 — criar orçamento com cliente                                          */
/* ------------------------------------------------------------------------- */

currentStep = 'O3'

const customerOptions = await searchOptions('quote-customer', customerName)
await chooseOption('quote-customer', customerOptions[0].id)

const customerTrigger = await triggerText('quote-customer')
const quotesBefore = Number(rows('SELECT COUNT(*) FROM quotes;')[0][0])

await click('#quote-open-submit')
const panelOpen = await waitUntil(`document.getElementById('quote-panel') !== null`, { timeout: 30000 })
await sleep(1200)
await pullBodies()

const createCall = lastCall('POST', /\/api\/v1\/commercial\/quotes$/)
const createdQuote = createCall?.body?.data ?? null
const newQuoteId = typeof createdQuote?.id === 'number' ? createdQuote.id : null
const panelTitle = await textOf('#quote-panel-title')
const panelCustomer = await textOf('#quote-fact-customer')
const panelStatus = await textOf('#quote-status')
const dbCreated = newQuoteId === null
  ? null
  : rows(`SELECT id, customer_id, status, total FROM quotes WHERE id = ${newQuoteId};`)[0] ?? null

record('O3', 'Criar orçamento com cliente', [
  ok('seletor de cliente ofereceu o cliente real', customerOptions.length > 0, true),
  ok('gatilho do cliente mostra o nome', customerTrigger?.[0] ?? null, customerName),
  okTrue('painel do orçamento abriu', panelOpen),
  ok('POST /quotes respondeu 201', createCall?.status ?? null, 201),
  okTrue('id do orçamento devolvido', newQuoteId !== null),
  ok('título do painel usa o id real', panelTitle, `Orçamento #${newQuoteId}`),
  ok('cliente exibido no fato do painel', panelCustomer, customerName),
  ok('situação recém-criada', panelStatus, 'Rascunho'),
  ok('orçamento novo persistido no banco', dbCreated?.[0] ?? null, String(newQuoteId)),
  ok('cliente persistido igual ao escolhido', dbCreated?.[1] ?? null, '1'),
  ok('situação persistida', dbCreated?.[2] ?? null, 'draft'),
  ok('total inicial zerado no banco', dbCreated?.[3] ?? null, '0.00'),
  ok('um orçamento a mais na base', Number(rows('SELECT COUNT(*) FROM quotes;')[0][0]), quotesBefore + 1),
])
await screenshot('03-orcamento-criado.png')


/* ------------------------------------------------------------------------- */
/* O4 — incluir produto do catálogo (o seletor é a configuração do item)     */
/* ------------------------------------------------------------------------- */

currentStep = 'O4'

const allConfigOptions = await searchOptions('quote-item-configuration', '')
await screenshot('04-produto-lista-completa.png')

const configOptions = await searchOptions('quote-item-configuration', catalogItemCode)
await screenshot('04b-produto-busca.png')

const configOptionId = `quote-item-configuration-listbox-option-${CONFIG_ID}`
const targetConfig = configOptions.find((option) => option.id === configOptionId) ?? null
const internalIdLabels = allConfigOptions.filter((option) => /^Configuração #/.test(option.label))

await chooseOption('quote-item-configuration', configOptionId)
const configTrigger = await triggerText('quote-item-configuration')

record('O4', 'Incluir produto do catálogo (nome + código, sem id interno)', [
  okTrue('lista completa do seletor carregada', allConfigOptions.length > 0),
  ok(
    'lista completa igual ao total de configurações do banco',
    allConfigOptions.length === baseline.configurations
      || allConfigOptions.length === baseline.configurations - baseline.configurationsArchived,
    true,
  ),
  ok('nenhum rótulo com fallback de id interno', internalIdLabels.length, 0),
  ok('busca pelo código do produto encontra a configuração', targetConfig !== null, true),
  ok('rótulo da opção é o nome do produto', targetConfig?.label ?? null, catalogItemName),
  ok(
    'descrição traz código e situação',
    targetConfig?.description ?? null,
    `${catalogItemCode} · Rascunho`,
  ),
  ok('gatilho mostra o produto escolhido', configTrigger?.[0] ?? null, catalogItemName),
  ok('gatilho repete código e situação', configTrigger?.[1] ?? null, `${catalogItemCode} · Rascunho`),
  ok(
    'gatilho não expõe id interno',
    (configTrigger ?? []).some((part) => /^\d+$/.test(part) || part.includes(`#${CONFIG_ID}`)),
    false,
  ),
  okTrue('sem erro local no campo de configuração', await evaluate(`document.getElementById('quote-item-configuration-error') === null`)),
])
await screenshot('04c-produto-selecionado.png')
await pullBodies()

/* ------------------------------------------------------------------------- */
/* O5 — selecionar configuração e política sem ids internos                  */
/* ------------------------------------------------------------------------- */

currentStep = 'O5'

const policyControl = await evaluate(`document.getElementById('quote-item-policy')?.tagName ?? null`)
let policyTarget = null
let policyTrigger = null
let policyOptions = []

if (policyControl === 'BUTTON') {
  policyOptions = await searchOptions('quote-item-policy', 'HOMOLOG')
  policyTarget = policyOptions.find((option) => option.id.endsWith(`-option-${POLICY_ID}`)) ?? null
  await chooseOption('quote-item-policy', `quote-item-policy-listbox-option-${POLICY_ID}`)
  policyTrigger = await triggerText('quote-item-policy')
} else {
  // Caminho alternativo documentado (§5.7): a lista não veio, o operador
  // informa a identificação da versão.
  await fill('#quote-item-policy', String(POLICY_VERSION_ID))
}

const quantityHint = await textOf('#quote-item-quantity-hint')

record('O5', 'Configuração e política sem identificadores internos', [
  ok('lista de políticas disponível na tela', policyControl, 'BUTTON'),
  ok('busca pela política encontra a opção', (policyTarget !== null) === (policyControl === 'BUTTON'), true),
  ok('rótulo da opção é o nome da política', policyTarget?.label ?? null, policyName),
  ok('descrição mostra a versão publicada', policyTarget?.description ?? null, `v${policyVersionNumber}`),
  ok('gatilho mostra o nome da política', policyTrigger?.[0] ?? null, policyName),
  ok('gatilho mostra a versão', policyTrigger?.[1] ?? null, `v${policyVersionNumber}`),
  ok(
    'gatilho não expõe id interno',
    policyControl !== 'BUTTON'
      || (policyTrigger ?? []).some((part) => /^\d+$/.test(part) || part.includes(`#${POLICY_ID}`)),
    false,
  ),
  ok('dica de quantidade presente', typeof quantityHint === 'string' && quantityHint.length > 0, true),
])
await screenshot('05-configuracao-e-politica.png')
await pullBodies()


/* ------------------------------------------------------------------------- */
/* O6 — simular (custo e preço sem gravar)                                   */
/* ------------------------------------------------------------------------- */

currentStep = 'O6'

await fill('#quote-item-quantity', QUANTITY)

const itemsBeforePreview = Number(rows(`SELECT COUNT(*) FROM quote_items;`)[0][0])
const quoteBeforePreview = rows(`SELECT total, subtotal, status FROM quotes WHERE id = ${newQuoteId};`)[0]
const costSnapshotsBefore = Number(rows('SELECT COUNT(*) FROM quote_item_cost_snapshots;')[0][0])
const priceSnapshotsBefore = Number(rows('SELECT COUNT(*) FROM quote_item_price_snapshots;')[0][0])

await click('#quote-preview-submit')
const previewShown = await waitUntil(
  `document.getElementById('quote-preview-cost-total') !== null
    && document.getElementById('quote-preview-cost-total').textContent.trim() !== ''`,
  { timeout: 30000 },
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
  policy: await textOf('#quote-preview-policy'),
  markup: await evaluate(`document.getElementById('quote-preview-markup')?.firstChild?.textContent?.trim() ?? null`),
  note: await textOf('#quote-preview-note'),
  blocked: await evaluate(`document.getElementById('quote-preview-blocked') !== null`),
}

const itemsAfterPreview = Number(rows(`SELECT COUNT(*) FROM quote_items;`)[0][0])
const quoteAfterPreview = rows(`SELECT total, subtotal, status FROM quotes WHERE id = ${newQuoteId};`)[0]

record('O6', 'Simular custo e preço sem gravar', [
  okTrue('prévia renderizada na tela', previewShown),
  ok('POST /quotes/preview respondeu 200', previewCall?.status ?? null, 200),
  ok('resposta marca persisted = false', preview?.persisted ?? null, false),
  ok('custo calculado (ready)', preview?.cost?.ready ?? null, true),
  okTrue('preço presente na resposta', preview?.price !== null && preview?.price !== undefined),
  ok('sem faixa de bloqueio de custo', previewUi.blocked, false),
  ok('nota da prévia presente', typeof previewUi.note === 'string' && previewUi.note.length > 0, true),
  ok('quantidade da prévia = informada', asNumber(previewUi.quantity), 1000),
  okMoney('custo total na tela = API', previewUi.costTotal, preview?.cost?.total),
  okUnit('custo unitário na tela = API', previewUi.costUnit, preview?.cost?.unit_cost),
  okMoney('preço total na tela = API', previewUi.priceTotal, preview?.price?.total_price),
  okUnit('preço unitário na tela = API', previewUi.priceUnit, preview?.price?.unit_price),
  ok('markup na tela = API', asNumber(previewUi.markup), Number(preview?.price?.markup_percent)),
  ok('rótulo da política na tela', previewUi.policy, `Política v${policyVersionNumber}`),
  ok('rótulo da política sem id interno', String(previewUi.policy).includes(`#${POLICY_VERSION_ID}`), false),
  ok(
    `custo da prévia = custo congelado do item #${referenceItem?.[0]} (anterior à rodada)`,
    asNumber(preview?.cost?.total),
    Number(referenceItem?.[2]),
  ),
  ok(
    `preço da prévia = preço congelado do item #${referenceItem?.[0]} (anterior à rodada)`,
    asNumber(preview?.price?.total_price),
    Number(referenceItem?.[4]),
  ),
  ok('prévia não criou linha de item', itemsAfterPreview, itemsBeforePreview),
  ok('prévia não criou snapshot de custo', Number(rows('SELECT COUNT(*) FROM quote_item_cost_snapshots;')[0][0]), costSnapshotsBefore),
  ok('prévia não criou snapshot de preço', Number(rows('SELECT COUNT(*) FROM quote_item_price_snapshots;')[0][0]), priceSnapshotsBefore),
  ok('total do orçamento intacto após simular', quoteAfterPreview.join('|'), quoteBeforePreview.join('|')),
])
await screenshot('06-previa-sem-gravar.png')


/* ------------------------------------------------------------------------- */
/* O7 — incluir item no orçamento (gravação real)                            */
/* ------------------------------------------------------------------------- */

currentStep = 'O7'

const itemsBefore = Number(rows(`SELECT COUNT(*) FROM quote_items;`)[0][0])

await click('#quote-item-submit')
const itemRowShown = await waitUntil(
  `document.querySelectorAll('#quote-items tbody tr').length > 0
    && document.querySelector('#quote-items tbody tr').children[2] !== undefined
    && document.querySelector('#quote-items tbody tr').children[2].textContent.includes('R$')`,
  { timeout: 40000 },
)
await sleep(900)
await pullBodies()

const itemWrite = lastCall('POST', new RegExp(`/api/v1/commercial/quotes/${newQuoteId}/items$`))
const itemBody = itemWrite?.body?.data ?? null
const writtenItem = itemBody?.item ?? null
const writtenQuote = itemBody?.quote ?? null

const itemsAfter = Number(rows(`SELECT COUNT(*) FROM quote_items;`)[0][0])
const persisted = rows(
  `SELECT qi.id, qi.quote_item_configuration_id, qi.catalog_item_id, cs.quantity,
          JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')),
          JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.unit_cost')),
          ps.total_price, ps.unit_price, ps.markup_percent, ps.pricing_policy_version_id
     FROM quote_items qi
     JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
     JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${newQuoteId} ORDER BY qi.id DESC LIMIT 1;`,
)[0] ?? null
const quoteRow = rows(`SELECT subtotal, total, status FROM quotes WHERE id = ${newQuoteId};`)[0]

const rowCells = await evaluate(`(() => {
  const row = document.querySelector('#quote-items tbody tr')
  if (row === null) return null
  return Array.from(row.children).map((cell) => cell.textContent.replace(/\\s+/g, ' ').trim())
})()`)
const rowCostMoney = await evaluate(`(() => {
  const cell = document.querySelector('#quote-items tbody tr')?.children[2]
  return cell ? (cell.querySelector('span')?.textContent ?? '').trim() : null
})()`)

const savedItemId = Number(persisted?.[0] ?? 0)

record('O7', 'Incluir item no orçamento', [
  okTrue('linha do item apareceu na grade com custo', itemRowShown),
  ok('POST /quotes/{id}/items respondeu 201', itemWrite?.status ?? null, 201),
  okTrue('resposta trouxe item e cabeçalho', writtenItem !== null && writtenQuote !== null),
  ok('item gravado usa a configuração escolhida', Number(writtenItem?.quote_item_configuration_id), CONFIG_ID),
  ok('item gravado usa o item de catálogo da configuração', Number(writtenItem?.catalog_item_id), CATALOG_ITEM_ID),
  ok('quantidade gravada na escala do snapshot', Number(writtenItem?.quantity), Number(QUANTITY)),
  ok('markup gravado = markup da política', asNumber(writtenItem?.markup_percent), Number(policyMarkup)),
  ok('versão de política gravada', Number(writtenItem?.pricing_policy_version_id), POLICY_VERSION_ID),
  okMoney('preço total do item = prévia', writtenItem?.total_price, preview?.price?.total_price),
  okUnit('preço unitário do item = prévia', writtenItem?.unit_price, preview?.price?.unit_price),
  okMoney('total do orçamento = preço do único item', writtenQuote?.total, writtenItem?.total_price),
  ok('subtotal do orçamento = preço do item', quoteRow?.[0], persisted?.[6]),
  ok('total do orçamento no banco = preço do item', quoteRow?.[1], persisted?.[6]),
  ok('orçamento segue em rascunho', quoteRow?.[2], 'draft'),
  ok('gravação criou exatamente 1 item', itemsAfter, itemsBefore + 1),
  ok('item persistido é o da configuração escolhida', Number(persisted?.[1]), CONFIG_ID),
  ok('quantidade persistida no snapshot de custo', Number(persisted?.[3]), Number(QUANTITY)),
  ok('custo congelado = prévia', Number(persisted?.[4]), asNumber(preview?.cost?.total)),
  ok('custo unitário congelado = prévia', Number(persisted?.[5]), asNumber(preview?.cost?.unit_cost)),
  ok('snapshot de preço gravado com a versão da política', Number(persisted?.[9]), POLICY_VERSION_ID),
  okMoney('total do orçamento na tela = banco', await textOf('#quote-total'), quoteRow?.[1]),
  okMoney('custo do item na grade = snapshot congelado', rowCostMoney, persisted?.[4]),
  okMoney('preço total do item na grade = banco', rowCells?.[5], persisted?.[6]),
  okUnit('preço unitário do item na grade = snapshot de preço', rowCells?.[4], persisted?.[7]),
  ok('quantidade do item na grade', asNumber(rowCells?.[1]), Number(QUANTITY)),
  ok('contador de itens da tela', await textOf('#quote-item-count'), '1'),
  ok(`botão de remover do item #${savedItemId} presente`, await countOf(`#quote-item-remove-${savedItemId}`), 1),
  okTrue(
    'grade publica configuração e snapshot do item (observação de auditoria)',
    typeof rowCells?.[0] === 'string' && rowCells[0].includes(`#${CONFIG_ID}`),
  ),
])
await screenshot('07-item-incluido.png')


/* ------------------------------------------------------------------------- */
/* O8 — nova quantidade: simular de novo e incluir a segunda linha           */
/* ------------------------------------------------------------------------- */

currentStep = 'O8'

const SECOND_QUANTITY = '2000'
const item1Before = rows(
  `SELECT qi.id, qi.quote_item_cost_snapshot_id, qi.quote_item_price_snapshot_id,
          JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')), ps.total_price
     FROM quote_items qi
     JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
     JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${newQuoteId} ORDER BY qi.id ASC LIMIT 1;`,
)[0] ?? null

await fill('#quote-item-quantity', SECOND_QUANTITY)
await click('#quote-preview-submit')
const preview2Shown = await waitUntil(
  `(document.getElementById('quote-preview-quantity')?.textContent ?? '').includes('2')`,
  { timeout: 30000 },
)
await sleep(800)
await pullBodies()

const previewCalls = apiCalls.filter((call) => call.method === 'POST' && /\/quotes\/preview$/.test(call.url))
const preview2Call = previewCalls[previewCalls.length - 1] ?? null
const preview2 = preview2Call?.body?.data ?? null
const preview2Ui = {
  quantity: await textOf('#quote-preview-quantity'),
  costTotal: await textOf('#quote-preview-cost-total'),
  priceTotal: await textOf('#quote-preview-price-total'),
  blocked: await evaluate(`document.getElementById('quote-preview-blocked') !== null`),
}

const item1AfterPreview = rows(
  `SELECT qi.id, qi.quote_item_cost_snapshot_id, qi.quote_item_price_snapshot_id,
          JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')), ps.total_price
     FROM quote_items qi
     JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
     JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${newQuoteId} ORDER BY qi.id ASC LIMIT 1;`,
)[0] ?? null

await click('#quote-item-submit')
const secondRowShown = await waitUntil(
  `document.querySelectorAll('#quote-items tbody tr').length === 2`,
  { timeout: 40000 },
)
await sleep(900)
await pullBodies()

const itemWrites = apiCalls.filter(
  (call) => call.method === 'POST' && new RegExp(`/quotes/${newQuoteId}/items$`).test(call.url),
)
const item2Write = itemWrites[itemWrites.length - 1] ?? null
const item2 = item2Write?.body?.data?.item ?? null
const quoteWithTwo = item2Write?.body?.data?.quote ?? null

const persistedItems = rows(
  `SELECT qi.id, cs.quantity, JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')), ps.total_price
     FROM quote_items qi
     JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
     JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${newQuoteId} ORDER BY qi.id ASC;`,
)
const quoteTwoRow = rows(`SELECT subtotal, total, status FROM quotes WHERE id = ${newQuoteId};`)[0]

record('O8', 'Alterar a quantidade, simular de novo e incluir a segunda linha', [
  okTrue('prévia recalculada para a nova quantidade', preview2Shown),
  ok('segunda prévia respondeu 200', preview2Call?.status ?? null, 200),
  ok('quantidade da segunda prévia na tela', asNumber(preview2Ui.quantity), Number(SECOND_QUANTITY)),
  ok('quantidade da segunda prévia na resposta', Number(preview2?.quantity), Number(SECOND_QUANTITY)),
  ok('custo recalculado difere do lote de 1.000', asNumber(preview2?.cost?.total) === asNumber(preview?.cost?.total), false),
  okMoney('custo total da segunda prévia na tela = API', preview2Ui.costTotal, preview2?.cost?.total),
  okMoney('preço total da segunda prévia na tela = API', preview2Ui.priceTotal, preview2?.price?.total_price),
  ok('sem bloqueio de custo na segunda prévia', preview2Ui.blocked, false),
  ok('re-simular não alterou a primeira linha', (item1AfterPreview ?? []).join('|'), (item1Before ?? []).join('|')),
  okTrue('duas linhas na grade de itens', secondRowShown),
  ok('segunda inclusão respondeu 201', item2Write?.status ?? null, 201),
  ok('quantidade da segunda linha gravada', Number(item2?.quantity), Number(SECOND_QUANTITY)),
  okMoney('preço da segunda linha = segunda prévia', item2?.total_price, preview2?.price?.total_price),
  ok('duas linhas persistidas no orçamento', persistedItems.length, 2),
  ok('linhas persistidas têm quantidades distintas', persistedItems.map((row) => Number(row[1])).join(','), '1000,2000'),
  ok(
    'primeira linha intacta após a segunda inclusão',
    (persistedItems[0] ?? []).join('|'),
    [item1Before?.[0], '1000.0000', item1Before?.[3], item1Before?.[4]].join('|'),
  ),
  okMoney(
    'total do cabeçalho = soma dos dois itens publicados',
    quoteTwoRow?.[1],
    (Number(persistedItems[0]?.[3]) + Number(persistedItems[1]?.[3])).toFixed(2),
  ),
  okMoney('total devolvido pelo 201 = total no banco', quoteWithTwo?.total, quoteTwoRow?.[1]),
  ok('situação segue rascunho após duas inclusões', quoteTwoRow?.[2], 'draft'),
  ok('contador da tela mostra dois itens', await textOf('#quote-item-count'), '2'),
  ok('grade mostra duas linhas', await countOf('#quote-items tbody tr'), 2),
])
await screenshot('08-segunda-linha.png')


/* ------------------------------------------------------------------------- */
/* O9 — totais do orçamento (painel × banco × listagem)                      */
/* ------------------------------------------------------------------------- */

currentStep = 'O9'

await sleep(600)

const totalsUi = {
  count: await textOf('#quote-item-count'),
  subtotal: await textOf('#quote-subtotal'),
  total: await textOf('#quote-total'),
  status: await textOf('#quote-fact-status'),
  internalId: await textOf('#quote-internal-id'),
}
const quoteTotalsRow = rows(`SELECT subtotal, total, status FROM quotes WHERE id = ${newQuoteId};`)[0]
const sumItems = persistedItems.reduce((acc, row) => acc + Number(row[3]), 0)

// A listagem só é renderizada quando **nenhum** orçamento está aberto
// (`quote === null ? quoteListCard : null`), então a tela é recarregada: além da
// linha publicada, isso prova a retomada do rascunho pelo botão "Continuar".
await screenshot('09-totais.png')
await navigate(
  '/orcamentos',
  `document.getElementById('quote-list-continue-${newQuoteId}') !== null`,
  { settle: 2000 },
)

const listCells = await evaluate(`(() => {
  const row = document.getElementById('quote-list-continue-${newQuoteId}')?.closest('tr');
  if (!row) return null;
  return Array.from(row.children).map((cell) => cell.textContent.replace(/\\s+/g, ' ').trim());
})()`)
const listTotalMoney = await evaluate(`(() => {
  const row = document.getElementById('quote-list-continue-${newQuoteId}')?.closest('tr');
  const cell = row?.children[4];
  return cell ? (cell.querySelector('span')?.textContent ?? '').trim() : null;
})()`)
await screenshot('09b-listagem-com-orcamento.png')

await click(`#quote-list-continue-${newQuoteId}`)
const reopenedFromList = await waitUntil(
  `document.getElementById('quote-item-count')?.textContent.trim() === '2'`,
  { timeout: 45000 },
)
await sleep(900)

record('O9', 'Conferir totais e contagem do orçamento', [
  ok('contador do painel = linhas da grade', Number(totalsUi.count), 2),
  okMoney('subtotal do painel = subtotal do banco', totalsUi.subtotal, quoteTotalsRow?.[0]),
  okMoney('total do painel = total do banco', totalsUi.total, quoteTotalsRow?.[1]),
  okMoney('subtotal do banco = soma dos itens publicados', quoteTotalsRow?.[0], sumItems.toFixed(2)),
  okMoney('total do banco = soma dos itens publicados', quoteTotalsRow?.[1], sumItems.toFixed(2)),
  ok('situação no painel', totalsUi.status, 'Rascunho'),
  ok('situação no banco', quoteTotalsRow?.[2], 'draft'),
  ok('identificação interna do painel = id do orçamento', Number(totalsUi.internalId), newQuoteId),
  okTrue('orçamento novo aparece na listagem', listCells !== null),
  ok('contagem de itens na listagem', Number(listCells?.[3]), 2),
  ok('situação na listagem', listCells?.[2] ?? null, 'Rascunho'),
  okMoney('total da listagem = total do banco', listTotalMoney, quoteTotalsRow?.[1]),
  okTrue('retomada do rascunho pela listagem devolve os dois itens', reopenedFromList),
  okMoney('total do painel após retomar = total do banco', await textOf('#quote-total'), quoteTotalsRow?.[1]),
  ok('situação após retomar', await textOf('#quote-fact-status'), 'Rascunho'),
])

/* ------------------------------------------------------------------------- */
/* O10 — remover a segunda linha                                             */
/* ------------------------------------------------------------------------- */

currentStep = 'O10'

const secondItemId = Number(persistedItems[1]?.[0] ?? 0)
const costSnapshotsBeforeRemoval = Number(rows('SELECT COUNT(*) FROM quote_item_cost_snapshots;')[0][0])

await click(`#quote-item-remove-${secondItemId}`)
const removedShown = await waitUntil(
  `document.querySelectorAll('#quote-items tbody tr').length === 1`,
  { timeout: 40000 },
)
await sleep(900)
await pullBodies()

const removalCall = lastCall('DELETE', new RegExp(`/api/v1/commercial/quotes/${newQuoteId}/items/${secondItemId}$`))
const removalBody = removalCall?.body?.data ?? null
const itemsAfterRemoval = rows(
  `SELECT qi.id, JSON_UNQUOTE(JSON_EXTRACT(cs.result, '$.totals.total')), ps.total_price
     FROM quote_items qi
     JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
     JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${newQuoteId} ORDER BY qi.id ASC;`,
)
const quoteAfterRemoval = rows(`SELECT subtotal, total, status FROM quotes WHERE id = ${newQuoteId};`)[0]

record('O10', 'Remover item do orçamento', [
  okTrue('grade voltou a uma linha', removedShown),
  ok('DELETE do item respondeu 200', removalCall?.status ?? null, 200),
  ok('resposta identifica o item removido', Number(removalBody?.removed_item_id), secondItemId),
  ok('uma linha restante na base', itemsAfterRemoval.length, 1),
  ok('a linha que sobrou é a primeira', Number(itemsAfterRemoval[0]?.[0]), Number(persistedItems[0]?.[0])),
  okMoney(
    'total do banco voltou ao total da primeira linha',
    quoteAfterRemoval?.[1],
    persistedItems[0]?.[3],
  ),
  okMoney('total devolvido pelo DELETE = total no banco', removalBody?.quote?.total, quoteAfterRemoval?.[1]),
  okMoney('total do painel após remover', await textOf('#quote-total'), quoteAfterRemoval?.[1]),
  ok('contador do painel após remover', await textOf('#quote-item-count'), '1'),
  ok('situação segue rascunho após remover', quoteAfterRemoval?.[2], 'draft'),
  ok(
    'snapshots de custo preservados (histórico não é apagado)',
    Number(rows('SELECT COUNT(*) FROM quote_item_cost_snapshots;')[0][0]),
    costSnapshotsBeforeRemoval,
  ),
  ok(
    'snapshot de custo do item removido continua na base',
    Number(
      rows(
        `SELECT COUNT(*) FROM quote_item_cost_snapshots WHERE id = ${Number(item2?.quote_item_cost_snapshot_id ?? 0)};`,
      )[0][0],
    ),
    1,
  ),
])
await screenshot('10-item-removido.png')



/* ------------------------------------------------------------------------- */
/* O11 — configuração arquivada não é oferecida (instrumento + restauração)  */
/* ------------------------------------------------------------------------- */

currentStep = 'O11'

const PROBE_COLUMNS =
  'id, company_id, catalog_item_id, technical_sheet_version_id, status, width_m, height_m, '
  + 'linked_to_quote_item, created_by, updated_by, archived_at, created_at, updated_at'
const probeRow = () =>
  rows(`SELECT ${PROBE_COLUMNS} FROM quote_item_configurations WHERE id = ${ARCHIVE_PROBE_CONFIG_ID};`)[0]

const probeBefore = probeRow()
const archivedCountBefore = Number(
  rows('SELECT COUNT(*) FROM quote_item_configurations WHERE status = \'archived\';')[0][0],
)
const configsAtStart = await searchOptions('quote-item-configuration', '')
const probeOfferedAtStart = configsAtStart.some((option) => option.id.endsWith(`-option-${ARCHIVE_PROBE_CONFIG_ID}`))
const probeCodeOfferedAtStart = (await searchOptions('quote-item-configuration', probeCatalogItemCode))
  .some((option) => option.id.endsWith(`-option-${ARCHIVE_PROBE_CONFIG_ID}`))

// Instrumento: o serviço publica `archive()`, o HTTP não (nenhuma rota alcança
// o método). Arquivar pela API seria impossível, então a sonda usa o `UPDATE`
// explícito e reverte na mesma etapa, provando a restauração coluna a coluna.
dbInstrument(ARCHIVE_SQL)

// A restauração vive no `finally`: uma falha no meio da observação (seletor
// ausente, tela que não abre) não pode deixar a configuração arquivada na base.
let probeArchived = probeRow()

try {
  const reopened = await (async () => {
    await navigate(
      '/orcamentos',
      `document.getElementById('quote-list-continue-${newQuoteId}') !== null`,
      { settle: 2200 },
    )
    await click(`#quote-list-continue-${newQuoteId}`)
    const ready = await waitUntil(`document.getElementById('quote-item-configuration') !== null`, {
      timeout: 45000,
    })
    await sleep(1200)
    await pullBodies()

    return ready
  })()

  const configsAfterArchive = await searchOptions('quote-item-configuration', '')
  const probeByCodeAfterArchive = await searchOptions('quote-item-configuration', probeCatalogItemCode)
  const configsCall = lastCall('GET', /\/api\/v1\/commercial\/configurations\?/)
  const configsBody = configsCall?.body?.data ?? null
  const offeredIds = Array.isArray(configsBody) ? configsBody.map((row) => Number(row.id)) : []

  record('O11', 'Configuração arquivada não é oferecida ao orçamento', [
    ok('sonda nasce em rascunho', probeBefore?.[4] ?? null, 'draft'),
    ok('instrumento arquivou a sonda', probeArchived?.[4] ?? null, 'archived'),
    okTrue('instrumento gravou a data de arquivamento', (probeArchived?.[10] ?? 'NULL') !== 'NULL'),
    okTrue('orçamento reaberto após recarregar a tela', reopened),
    ok('sonda oferecida antes do arquivamento', probeOfferedAtStart, true),
    ok('sonda encontrável pelo código antes do arquivamento', probeCodeOfferedAtStart, true),
    ok(
      'seletor perdeu exatamente a configuração arquivada',
      configsAfterArchive.length,
      configsAtStart.length - 1,
    ),
    ok(
      'busca pelo código da sonda não devolve nada',
      probeByCodeAfterArchive.filter((option) => option.id.endsWith(`-option-${ARCHIVE_PROBE_CONFIG_ID}`)).length,
      0,
    ),
    ok('servidor não devolve a arquivada (exclude_archived)', offeredIds.includes(ARCHIVE_PROBE_CONFIG_ID), false),
    ok('servidor devolve uma linha a menos', offeredIds.length, Number(configsCall?.body?.meta?.total ?? -1)),
    ok('configuração do fluxo continua oferecida', offeredIds.includes(CONFIG_ID), true),
    ok(
      'total de arquivadas subiu uma unidade com o instrumento',
      Number(rows("SELECT COUNT(*) FROM quote_item_configurations WHERE status = 'archived';")[0][0]),
      archivedCountBefore + 1,
    ),
    ok('grade do orçamento intacta após recarregar', await countOf('#quote-items tbody tr'), 1),
  ])
  await screenshot('11-configuracao-arquivada.png')
} finally {
  dbInstrument(RESTORE_SQL)
}

// Restauração: mesma linha, coluna a coluna.
const probeRestored = probeRow()

await navigate(
  '/orcamentos',
  `document.getElementById('quote-list-continue-${newQuoteId}') !== null`,
  { settle: 2200 },
)
await click(`#quote-list-continue-${newQuoteId}`)
const reopenedAgain = await waitUntil(`document.getElementById('quote-item-configuration') !== null`, { timeout: 45000 })
await sleep(1200)

const configsAfterRestore = await searchOptions('quote-item-configuration', '')
const probeByCodeAfterRestore = await searchOptions('quote-item-configuration', probeCatalogItemCode)

record('O11b', 'Restauração da configuração sonda (coluna a coluna)', [
  okTrue('tela reaberta após a restauração', reopenedAgain),
  ok('linha restaurada idêntica à original (13 colunas)', probeRestored?.join('|') ?? null, probeBefore?.join('|') ?? null),
  ok('situação restaurada', probeRestored?.[4] ?? null, 'draft'),
  ok(
    'arquivadas voltaram ao total inicial',
    Number(rows('SELECT COUNT(*) FROM quote_item_configurations WHERE status = \'archived\';')[0][0]),
    archivedCountBefore,
  ),
  ok('seletor voltou ao total inicial', configsAfterRestore.length, configsAtStart.length),
  ok(
    'sonda voltou a ser oferecida',
    configsAfterRestore.some((option) => option.id.endsWith(`-option-${ARCHIVE_PROBE_CONFIG_ID}`)),
    true,
  ),
  ok(
    'busca pelo código volta a encontrar a sonda',
    probeByCodeAfterRestore.filter((option) => option.id.endsWith(`-option-${ARCHIVE_PROBE_CONFIG_ID}`)).length,
    1,
  ),
  ok('rótulo da sonda é o nome do produto', probeByCodeAfterRestore[0]?.label ?? null, probeCatalogItemName),
])
await screenshot('11b-configuracao-restaurada.png')


/* ------------------------------------------------------------------------- */
/* O12 — descartar o rascunho (dois passos, sem reabertura)                  */
/* ------------------------------------------------------------------------- */

currentStep = 'O12'

// Fecha o menu do seletor (o componente trata `Escape`) para a captura sair limpa.
await evaluate(`(() => {
  const trigger = document.getElementById('quote-item-configuration');
  const input = trigger?.parentElement.querySelector('input[type="text"]');
  if (input) input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return trigger?.getAttribute('aria-expanded') ?? null;
})()`)
await sleep(400)

const discardLabel = await textOf('#quote-discard')
const draftNote = await evaluate(`(() => {
  const el = document.querySelector('#quote-panel .form-card-header p');
  return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
})()`)

await click('#quote-discard')
const askedToConfirm = await waitUntil(`document.getElementById('quote-discard-confirm') !== null`)
const discardHint = await textOf('#quote-discard-hint')
await screenshot('12-descarte-confirmacao.png')

// Primeiro passo **cancelado**: nada é gravado e o rascunho segue íntegro.
await click('#quote-discard-cancel')
const cancelRestored = await waitUntil(`document.getElementById('quote-discard') !== null`)
const discardCallsWhileCancelled = apiCalls.filter(
  (call) => call.method === 'PATCH' && /\/discard$/.test(call.url),
).length

// Segundo passo **confirmado**.
await click('#quote-discard')
await waitUntil(`document.getElementById('quote-discard-confirm') !== null`)
await click('#quote-discard-confirm')
const discardedShown = await waitUntil(
  `document.getElementById('quote-status')?.textContent.trim() === 'Descartado'`,
  { timeout: 45000 },
)
await sleep(1200)
await pullBodies()

const discardCall = lastCall('PATCH', new RegExp(`/api/v1/commercial/quotes/${newQuoteId}/discard$`))
const discardBody = discardCall?.body?.data ?? null
const quoteAfterDiscard = rows(
  `SELECT status, subtotal, total, customer_id FROM quotes WHERE id = ${newQuoteId};`,
)[0]
const itemsAfterDiscard = Number(
  rows(`SELECT COUNT(*) FROM quote_items WHERE quote_id = ${newQuoteId};`)[0][0],
)
const discardCallsTotal = apiCalls.filter(
  (call) => call.method === 'PATCH' && /\/discard$/.test(call.url),
).length

record('O12', 'Descartar o rascunho (dois passos, alteração bloqueada)', [
  ok('rótulo do botão de descarte', discardLabel, 'Descartar rascunho'),
  okTrue('painel explicava o estado de rascunho', typeof draftNote === 'string' && draftNote.length > 0),
  okTrue('primeiro passo pede confirmação explícita', askedToConfirm),
  ok(
    'texto do segundo passo explica a consequência',
    discardHint,
    'O orçamento sai da lista e não aceita mais itens; o registro continua consultável pela identificação interna.',
  ),
  okTrue('cancelar devolve o botão de descarte', cancelRestored),
  ok('cancelar não grava nada', discardCallsWhileCancelled, 0),
  okTrue('situação virou Descartado na tela', discardedShown),
  ok('PATCH /discard respondeu 200', discardCall?.status ?? null, 200),
  ok('situação devolvida pela API', discardBody?.status ?? null, 'discarded'),
  ok('situação persistida', quoteAfterDiscard?.[0] ?? null, 'discarded'),
  ok('situação no cabeçalho', await textOf('#quote-status'), 'Descartado'),
  ok('situação nos fatos do painel', await textOf('#quote-fact-status'), 'Descartado'),
  ok(
    'nota de descarte exibida',
    await evaluate(`(() => {
      const el = document.querySelector('#quote-panel .form-card-header p');
      return el === null ? null : el.textContent.replace(/\\s+/g, '').trim();
    })()`),
    'Orçamentodescartado:consultapermitida,alteraçãobloqueada.',
  ),
  ok('formulário de item removido (alteração bloqueada)', await countOf('#quote-item-form'), 0),
  ok('botão de descarte não é oferecido de novo', await countOf('#quote-discard'), 0),
  ok('itens continuam consultáveis na grade', await countOf('#quote-items tbody tr'), 1),
  okMoney('total preservado no painel', await textOf('#quote-total'), quoteAfterDiscard?.[2]),
  okMoney('total preservado no banco', quoteAfterDiscard?.[2], persistedItems[0]?.[3]),
  ok('itens do orçamento preservados na base', itemsAfterDiscard, 1),
  ok('exatamente um PATCH de descarte na sessão', discardCallsTotal, 1),
])
await screenshot('12-descartado.png')



/* ------------------------------------------------------------------------- */
/* O12b — listagem e consulta depois do descarte                             */
/* ------------------------------------------------------------------------- */

currentStep = 'O12b'

await navigate('/orcamentos', `document.getElementById('quote-list') !== null`, { settle: 2200 })

// O filtro padrão é “Rascunhos e anteriores”: `QuoteService::paginate` exclui
// `discarded` quando não há `status`, então o descartado só aparece no filtro
// “Somente descartados”. O registro segue consultável (`find` e `?status=`).
const listedByDefault = await evaluate(
  `document.getElementById('quote-list-continue-${newQuoteId}') !== null`,
)
await sleep(400)
const allRows = await dataRows()
const quote1InDefaultList = allRows.some((row) => row.id === String(baseline.quote1[0]))
await screenshot('12b-listagem-padrao-sem-descartado.png')

await selectValue('#quote-list-status', 'draft')
await sleep(1600)
const hiddenInDraftFilter = (await dataRows()).some((row) => row.id === String(newQuoteId))

await selectValue('#quote-list-status', 'discarded')
const listedAsDiscarded = await waitUntil(
  `document.getElementById('quote-list-continue-${newQuoteId}') !== null`,
  { timeout: 30000 },
)
await sleep(900)
const discardedRow = (await dataRows()).find((row) => row.id === String(newQuoteId))
await screenshot('12c-listagem-descartados.png')
await pullBodies()

const listCalls = apiCalls.filter(
  (call) => call.method === 'GET' && /\/api\/v1\/commercial\/quotes(\?|$)/.test(call.url),
)
const defaultListUrl = listCalls[0]?.url ?? null

// Consulta pela identificação interna (o cartão de busca do topo da tela).
await fill('#quote-lookup-input', String(newQuoteId))
await click('#quote-lookup-submit')
const lookupFound = await waitUntil(
  `document.getElementById('quote-status')?.textContent.trim() === 'Descartado'`,
  { timeout: 45000 },
)
await sleep(900)
await pullBodies()

const lookupCall = lastCall('GET', new RegExp(`/api/v1/commercial/quotes/${newQuoteId}$`))

record('O12b', 'Listagem e consulta após o descarte', [
  ok('listagem padrão não traz o descartado', listedByDefault, false),
  okTrue('listagem padrão continua trazendo os rascunhos', quote1InDefaultList),
  ok('filtro “Somente rascunhos” não traz o descartado', hiddenInDraftFilter, false),
  okTrue('filtro “Somente descartados” encontra o orçamento', listedAsDiscarded),
  ok('situação na listagem filtrada', discardedRow?.cells[2] ?? null, 'Descartado'),
  ok('contagem de itens na listagem filtrada', Number(discardedRow?.cells[3]), 1),
  okMoney('total da listagem filtrada = banco', discardedRow?.total ?? null, quoteAfterDiscard?.[2]),
  ok(
    'listagem padrão não envia filtro de situação',
    /status=(draft|discarded)/.test(String(defaultListUrl)),
    false,
  ),
  okTrue('consulta pela identificação interna encontrou o orçamento', lookupFound),
  ok('consulta devolveu 200', lookupCall?.status ?? null, 200),
  ok('consulta devolve situação descartada', lookupCall?.body?.data?.status ?? null, 'discarded'),
  ok('consulta mantém o formulário de item bloqueado', await countOf('#quote-item-form'), 0),
  ok('consulta não oferece descarte de novo', await countOf('#quote-discard'), 0),
  okMoney('consulta exibe o mesmo total', await textOf('#quote-total'), quoteAfterDiscard?.[2]),
])
await screenshot('12d-consulta-descartado.png')



/* ------------------------------------------------------------------------- */
/* R1 — contenção: escritas fora do contrato e dados preservados             */
/* ------------------------------------------------------------------------- */

currentStep = 'R1'

const finalCounts = {
  quotes: Number(rows('SELECT COUNT(*) FROM quotes;')[0][0]),
  quoteItems: Number(rows('SELECT COUNT(*) FROM quote_items;')[0][0]),
  costSnapshots: Number(rows('SELECT COUNT(*) FROM quote_item_cost_snapshots;')[0][0]),
  priceSnapshots: Number(rows('SELECT COUNT(*) FROM quote_item_price_snapshots;')[0][0]),
  configurations: Number(rows('SELECT COUNT(*) FROM quote_item_configurations;')[0][0]),
  configurationsArchived: Number(
    rows("SELECT COUNT(*) FROM quote_item_configurations WHERE status = 'archived';")[0][0],
  ),
  probeConfig: rows(
    `SELECT id, status, COALESCE(archived_at, 'NULL'), linked_to_quote_item, updated_at, catalog_item_id`
      + ` FROM quote_item_configurations WHERE id = ${ARCHIVE_PROBE_CONFIG_ID};`,
  )[0],
  quote1: rows('SELECT id, total, status FROM quotes WHERE id = 1;')[0],
}

record('R1', 'Contenção: nenhuma escrita fora do contrato e dados preservados', [
  ok('um orçamento a mais (o do fluxo)', finalCounts.quotes, baseline.quotes + 1),
  ok('um item a mais (dois incluídos, um removido)', finalCounts.quoteItems, baseline.quoteItems + 1),
  ok('snapshots de custo preservados no histórico', finalCounts.costSnapshots, baseline.costSnapshots + 2),
  ok('snapshots de preço preservados no histórico', finalCounts.priceSnapshots, baseline.priceSnapshots + 2),
  ok('configurações de volta ao total inicial', finalCounts.configurations, baseline.configurations),
  ok(
    'nenhuma configuração arquivada ao final',
    finalCounts.configurationsArchived,
    baseline.configurationsArchived,
  ),
  ok(
    'sonda idêntica ao snapshot inicial (6 colunas)',
    finalCounts.probeConfig?.join('|') ?? null,
    baseline.probeConfig?.join('|') ?? null,
  ),
  ok('orçamento #1 intocado', finalCounts.quote1?.join('|') ?? null, baseline.quote1?.join('|') ?? null),
  ok('escritas fora do contrato', unexpectedWrites.length, 0),
  ok('erros de console', consoleErrors.length, 0),
])


/* ------------------------------------------------------------------------- */
/* Relatório da rodada                                                       */
/* ------------------------------------------------------------------------- */

const assertions = findings.flatMap((finding) =>
  finding.assertions.map((item) => ({ step: finding.step, ...item })),
)
const failed = assertions.filter((item) => !item.ok)
const stepSummary = findings.map((finding) => ({
  step: finding.step,
  title: finding.title,
  total: finding.assertions.length,
  passed: finding.assertions.filter((item) => item.ok).length,
  status: finding.assertions.every((item) => item.ok) ? 'PASSOU' : 'FALHOU',
}))

const report = {
  spec: 'GRAF-COM-B2-ORC-HOM-01',
  generatedAt: new Date().toISOString(),
  browser: { engine: 'Chrome headless + CDP', viewport: '1600x1000', baseUrl: BASE_URL },
  fixtures: {
    configurationId: CONFIG_ID,
    catalogItem: `${catalogItemCode} · ${catalogItemName}`,
    policy: `${policyName} v${policyVersionNumber} (#${POLICY_VERSION_ID})`,
    markup: policyMarkup,
    customer: customerName,
    quantity: QUANTITY,
    archiveProbeConfigurationId: ARCHIVE_PROBE_CONFIG_ID,
    archiveProbeCatalogItem: probeCatalogItemName,
  },
  quote: { id: newQuoteId, finalStatus: quoteAfterDiscard?.[0] ?? null },
  referenceItem,
  summary: {
    steps: findings.length,
    assertions: assertions.length,
    passed: assertions.length - failed.length,
    failed: failed.length,
    status: failed.length === 0 ? 'PASSOU' : 'FALHOU',
    consoleErrors: consoleErrors.length,
    unexpectedWrites: unexpectedWrites.length,
    defaultListUrl,
    apiWrites: apiCalls
      .filter((call) => !['GET', 'OPTIONS', 'HEAD'].includes(call.method))
      .map((call) => ({ step: call.step, method: call.method, url: call.url, status: call.status })),
    apiErrors: apiCalls
      .filter((call) => call.status !== null && call.status >= 400)
      .map((call) => ({ step: call.step, method: call.method, url: call.url, status: call.status })),
  },
  steps: stepSummary,
  assertions,
  findings: { consoleErrors, unexpectedWrites, baseline, finalCounts },
}

writeFileSync(join(OUT_DIR, 'orc-hom01-qa.json'), JSON.stringify(report, null, 2))

console.log('\n================= RESUMO POR OPERAÇÃO =================')
for (const step of stepSummary) {
  console.log(`${step.step.padEnd(6)} ${step.status.padEnd(7)} ${step.passed}/${step.total}  ${step.title}`)
}
console.log('=======================================================')
console.log(`asserções: ${report.summary.passed}/${report.summary.assertions} · falhas: ${failed.length}`)
console.log(`erros de console: ${consoleErrors.length} · escritas fora do contrato: ${unexpectedWrites.length}`)
console.log(`API com status >= 400: ${report.summary.apiErrors.length}`)
console.log(`relatório: ${join(OUT_DIR, 'orc-hom01-qa.json')}`)

if (failed.length > 0) {
  console.log('\n--- FALHAS ---')
  failed.forEach((item) =>
    console.log(
      `  ${item.step}: ${item.label} | atual=${JSON.stringify(item.actual)} esperado=${JSON.stringify(item.expected)}`,
    ),
  )
  process.exitCode = 1
}

socket.close()
killChrome()
