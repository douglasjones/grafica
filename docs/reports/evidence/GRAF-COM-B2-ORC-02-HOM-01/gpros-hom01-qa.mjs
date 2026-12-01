/**
 * GRAF-COM-B2-ORC-02-HOM-01 — homologação do fluxo de orçamento em rascunho
 * (tela `/orcamentos` → API → banco DEV → releitura pela tela).
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela, com as credenciais de provisionamento;
 *  - a **expectativa** de cada valor exibido é derivada do banco DEV por SELECT
 *    (`mysql -N -B` dentro do container), nunca escrita à mão;
 *  - o roteiro executa exatamente as três operações de `GRAF-COM-B2-ORC-01`:
 *    abrir **um** rascunho, incluir **um** item e reabrir o orçamento pelo
 *    identificador interno — nenhuma outra escrita é feita;
 *  - qualquer requisição não-GET fora dessas duas escritas é contabilizada como
 *    violação (`unexpectedWrites`).
 *
 * Uso:
 *  - `node gpros-hom01-qa.mjs` ................ fluxo completo (abre rascunho + item + releitura)
 *  - `HOM01_ONLY=entry node ...` .............. só a entrada (somente leitura, 1 escrita: login)
 *  - `HOM01_ONLY=reopen node ...` ............. reabre o rascunho já existente por ID
 *                                               (`HOM01_QUOTE_ID`, padrão = último) e concilia
 *                                               com o banco, sem nenhuma escrita de negócio
 * Saída: `hom01-qa.json` / `hom01-entry.json` / `hom01-reopen.json` + capturas numeradas.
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
const PORT = 9347
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-hom01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Quantidade digitada na tela — única decisão de entrada do roteiro. */
const QUANTITY = '1000'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/* ---------------------------------------------------------------------------
 * Banco DEV — leitura apenas
 * ------------------------------------------------------------------------ */

function db(sql) {
  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) {
    throw new Error(`Falha na consulta: ${result.stderr || 'sem detalhe'}`)
  }

  return result.stdout
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => line.split('\t'))
}

/**
 * Candidato real: configuração de item **utilizável** — item de catálogo ativo,
 * versão da ficha **ativa** e material com custo de referência > 0 (sem isso o
 * motor devolve `material.zero_cost` e não há preço a homologar).
 */
const pickConfiguration = () =>
  db(`
    SELECT c.id, ci.name, ci.code, tsv.id, SUM(m.reference_cost)
    FROM quote_item_configurations c
    JOIN catalog_items ci ON ci.id = c.catalog_item_id
    JOIN technical_sheet_versions tsv ON tsv.id = c.technical_sheet_version_id
    JOIN technical_sheet_stages s ON s.technical_sheet_version_id = tsv.id
    JOIN technical_sheet_stage_materials sm ON sm.technical_sheet_stage_id = s.id
    JOIN materials m ON m.id = sm.material_id
    WHERE ci.status = 'active' AND tsv.status = 'active'
    GROUP BY c.id, ci.name, ci.code, tsv.id
    HAVING SUM(m.reference_cost) > 0
    ORDER BY c.id
    LIMIT 1
  `)[0]

/** Política com a **última** versão publicada (a tela usa exatamente essa). */
const pickPolicy = () =>
  db(`
    SELECT pp.id, pp.name, ppv.id, ppv.version, ppv.default_markup_percent
    FROM pricing_policies pp
    JOIN pricing_policy_versions ppv ON ppv.pricing_policy_id = pp.id
    ORDER BY ppv.id DESC
    LIMIT 1
  `)[0]

const pickCustomer = () =>
  db(`
    SELECT id, name FROM customers WHERE status = 'active' ORDER BY id LIMIT 1
  `)[0]

const configurationRow = pickConfiguration()
const policyRow = pickPolicy()
const customerRow = pickCustomer()

const CONFIGURATION_ID = Number(configurationRow[0])
const CATALOG_ITEM_NAME = configurationRow[1]
const CATALOG_ITEM_CODE = configurationRow[2]
const SHEET_VERSION_ID = Number(configurationRow[3])
const POLICY_ID = Number(policyRow[0])
const POLICY_VERSION_ID = Number(policyRow[2])
const POLICY_VERSION = Number(policyRow[3])
const POLICY_MARKUP = policyRow[4]
const CUSTOMER_ID = Number(customerRow[0])
const CUSTOMER_NAME = customerRow[1]

/* ---------------------------------------------------------------------------
 * Formatação pt-BR — espelho de `frontend/lib/commercialQuote.ts`
 * ------------------------------------------------------------------------ */

const formatDecimal = (value, min, max) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max }).format(
    Number(value),
  )

const money = (value) => `R$ ${formatDecimal(value, 2, 2)}`
const quantityLabel = (value) => formatDecimal(value, 0, 4)
const unitPriceLabel = (value) => `R$ ${formatDecimal(value, 2, 6)}`
const markupLabel = (value) => `${formatDecimal(value, 0, 4)}%`

/* Aritmética decimal exata (BigInt) — confere o mecanismo de precificação. */
const scaled = (text) => {
  const [int, frac = ''] = String(text).split('.')

  return { digits: BigInt(`${int}${frac}`), scale: frac.length }
}

const divHalfUp = (numerator, denominator) => {
  const negative = numerator < 0n
  const n = negative ? -numerator : numerator
  const quotient = n / denominator
  const remainder = n % denominator
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient

  return negative ? -rounded : rounded
}

/** `total_price = HALF_UP(cost_total × (1 + markup/100), 2)` — §6.5 / `PricingMechanism`. */
const priceFromCost = (costTotal, markupPercent) => {
  const cost = scaled(costTotal)
  const markup = scaled(markupPercent)
  const costScaled = cost.digits * 10n ** BigInt(8 - cost.scale)

  /* `markup` é percentual (`decimal(9,4)`): (1 + m/100) na escala 10^6 vale
     10^6 + m × 10^4 = 10^6 + dígitos × 10^(4 - casas). */
  const factorScaled = 10n ** 6n + markup.digits * 10n ** BigInt(4 - markup.scale)

  /* custo (8 casas) × (1 + markup) (6 casas) = 14 casas; /10^12 → centavos. */
  const cents = divHalfUp(costScaled * factorScaled, 10n ** 12n)

  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`
}

/** `unit_price = HALF_UP(total_price / quantity, 6)`. */
const unitPriceFromTotal = (totalPrice, quantity) => {
  const total = scaled(totalPrice)
  const qty = scaled(quantity)
  const totalCents = total.digits * 10n ** BigInt(2 - total.scale)
  const qtyScaled = qty.digits * 10n ** BigInt(4 - qty.scale)
  const micro = divHalfUp(totalCents * 10n ** 8n, qtyScaled)
  const int = micro / 10n ** 6n
  const frac = String(micro % 10n ** 6n).padStart(6, '0')

  return `${int}.${frac}`
}

/* ---------------------------------------------------------------------------
 * Chrome + CDP
 * ------------------------------------------------------------------------ */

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
const apiCalls = []
const responses = []
const responseBodies = []
const unexpectedWrites = []
const requestMap = new Map()
let sessionId = null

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

/** Escritas **esperadas** deste roteiro: o rascunho e o item. */
const isExpectedWrite = (request) => {
  const url = request.url

  if (url.includes('/auth/login')) return true

  return (
    (request.method === 'POST' && /\/api\/v1\/commercial\/quotes$/.test(url))
    || (request.method === 'POST' && /\/api\/v1\/commercial\/quotes\/\d+\/items$/.test(url))
  )
}

listeners.push((message) => {
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const record = { step: currentStep, method: request.method, url: request.url }

    requestMap.set(requestId, record)
    apiCalls.push(record)

    if (!['GET', 'OPTIONS', 'HEAD'].includes(request.method)
      && request.url.includes('/api/')
      && !isExpectedWrite(record)) {
      unexpectedWrites.push(record)
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response } = message.params
    const record = requestMap.get(requestId)

    responses.push({
      step: currentStep,
      method: record?.method ?? 'unknown',
      url: response.url,
      status: response.status,
    })

    if (response.status >= 400) {
      apiCalls.push({ step: currentStep, method: 'HTTP_ERROR', url: response.url, status: response.status })
    }
  }

  if (message.method === 'Network.loadingFinished') {
    const { requestId } = message.params
    const record = requestMap.get(requestId)

    if (!record || record.method === 'GET') return

    void send('Network.getResponseBody', { requestId }, sessionId)
      .then((body) => {
        responseBodies.push({
          step: record.step,
          method: record.method,
          url: record.url,
          body: body.base64Encoded
            ? Buffer.from(body.body, 'base64').toString('utf8')
            : body.body,
        })
      })
      .catch(() => {})
  }
})

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
sessionId = attached.sessionId

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text} :: ${expression.slice(0, 160)}`)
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

async function navigate(path, readyExpression, { settle = 1200 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 40000 }) : true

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

/** Escreve no input pelo setter nativo, para o React ver o evento `input`. */
async function fill(selector, value) {
  const written = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('campo ausente: ' + ${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
  await sleep(150)

  return written
}

const text = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
})()`)

/** Estado lido do DOM: cabeçalho, totais e a linha publicada pelo servidor. */
const readQuotePanel = () => evaluate(`(() => {
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
  };
  const rows = Array.from(document.querySelectorAll('#quote-items table tbody tr')).map((row) =>
    Array.from(row.querySelectorAll('td')).map((cell) => cell.textContent.replace(/\\s+/g, ' ').trim()),
  );

  return {
    panelTitle: text('#quote-panel-title'),
    status: text('#quote-status'),
    factStatus: text('#quote-fact-status'),
    factCustomer: text('#quote-fact-customer'),
    factCurrency: text('#quote-fact-currency'),
    count: text('#quote-item-count'),
    internalId: text('#quote-internal-id'),
    subtotal: text('#quote-subtotal'),
    total: text('#quote-total'),
    emptyState: !!document.querySelector('#quote-items-empty'),
    itemError: text('#quote-item-error'),
    lookupError: text('#quote-lookup-error'),
    quoteError: text('#quote-error'),
    restricted: !!document.querySelector('#quote-restricted'),
    headers: Array.from(document.querySelectorAll('#quote-items table thead th')).map((cell) => cell.textContent.replace(/\\s+/g, ' ').trim()),
    rows,
  };
})()`)

/* Resultado acumulado: cada passo registra asserções nomeadas. */
const findings = []

function record(step, title, assertions) {
  findings.push({ step, title, assertions })
  const failed = assertions.filter((assertion) => !assertion.ok)

  console.log(`\n[${step}] ${title} — ${assertions.length - failed.length}/${assertions.length} OK`)

  failed.forEach((assertion) => {
    console.log(`  FALHOU: ${assertion.label} | atual=${JSON.stringify(assertion.actual)} esperado=${JSON.stringify(assertion.expected)}`)
  })
}

const bodyOf = (step, method, suffix) => {
  const entry = responseBodies.find(
    (item) => item.step === step && item.method === method && item.url.endsWith(suffix),
  )

  if (!entry) return null

  try {
    return JSON.parse(entry.body)
  } catch {
    return null
  }
}

const statusOf = (step, method, suffix) =>
  responses.find(
    (item) => item.step === step && item.method === method && item.url.endsWith(suffix),
  )?.status ?? null

// --- Login real pela tela -------------------------------------------------
currentStep = 'login'
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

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

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
const login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
}
await sleep(1500)

if (!login.loggedIn || !login.hasToken) {
  throw new Error(`Login real falhou: ${JSON.stringify(login)}`)
}

// --- V1: a tela abre com as três dependências prontas ---------------------
currentStep = 'v1-tela'
await navigate('/orcamentos', '!!document.querySelector("#quote-open-submit")', { settle: 1500 })

const screen = await evaluate(`(() => {
  const state = (selector) => {
    const el = document.querySelector(selector);
    if (el === null) return 'ausente';
    return el.disabled ? 'desabilitado' : 'habilitado';
  };
  return {
    title: document.querySelector('.page-header h1')?.textContent.trim() ?? null,
    openButton: state('#quote-open-submit'),
    customerSelect: state('#quote-customer'),
    openCard: !!document.querySelector('#quote-open'),
    lookupCard: !!document.querySelector('#quote-lookup'),
    lookupInput: !!document.querySelector('#quote-lookup-input'),
    lookupSubmit: state('#quote-lookup-submit'),
    hasQuotePanel: !!document.querySelector('#quote-panel'),
    /* O formulário de item nasce com o rascunho: sem orçamento não há configuração a escolher. */
    hasItemForm: !!document.querySelector('#quote-item-form'),
  };
})()`)

await screenshot('01-entrada.png')

record('v1', 'V1 — entrada do orçamento carrega com as dependências de formulário', [
  { label: 'título da página', ok: screen.title === 'Orçamentos', actual: screen.title, expected: 'Orçamentos' },
  { label: 'cartão de abertura do rascunho presente', ok: screen.openCard, actual: screen.openCard },
  { label: 'botão de abertura habilitado', ok: screen.openButton === 'habilitado', actual: screen.openButton },
  { label: 'seletor de cliente habilitado (clientes carregados)', ok: screen.customerSelect === 'habilitado', actual: screen.customerSelect },
  { label: 'cartão de consulta presente, com campo e botão habilitados', ok: screen.lookupCard && screen.lookupInput && screen.lookupSubmit === 'habilitado', actual: { card: screen.lookupCard, input: screen.lookupInput, submit: screen.lookupSubmit } },
  { label: 'nenhum orçamento em foco ainda', ok: !screen.hasQuotePanel, actual: screen.hasQuotePanel },
  { label: 'formulário de item ausente sem rascunho aberto', ok: !screen.hasItemForm, actual: screen.hasItemForm },
])

/* Passagem somente-leitura da entrada: prova a correção do roteiro sem abrir
 * rascunho novo (`HOM01_ONLY=entry node gpros-hom01-qa.mjs`). */
if (process.env.HOM01_ONLY === 'entry') {
  const entryAssertions = findings.flatMap((finding) => finding.assertions)
  const failed = entryAssertions.filter((assertion) => !assertion.ok)
  const writesOnly = apiCalls.filter(
    (call) => !['GET', 'OPTIONS', 'HEAD'].includes(call.method) && call.url.includes('/api/'),
  )

  writeFileSync(join(OUT_DIR, 'hom01-entry.json'), `${JSON.stringify({
    spec: 'GRAF-COM-B2-ORC-02-HOM-01',
    mode: 'entry-only (somente leitura)',
    generatedAt: new Date().toISOString(),
    ui: screen,
    findings,
    hygiene: {
      writes: writesOnly.map((call) => `${call.method} ${call.url}`),
      unexpectedWrites,
      consoleErrors,
    },
    totals: {
      assertions: entryAssertions.length,
      passed: entryAssertions.length - failed.length,
      failed: failed.length,
      failedAssertions: failed,
    },
  }, null, 2)}\n`)

  console.log(`\nmodo entry-only: ${entryAssertions.length - failed.length}/${entryAssertions.length} OK · escritas: ${writesOnly.length}`)

  socket.close()
  chrome.kill('SIGKILL')
  process.exit(failed.length === 0 && writesOnly.length === 1 ? 0 : 1)
}

/* Passagem de releitura (somente leitura): reabre o rascunho já existente pelo
 * identificador interno e concilia a tela com o banco, sem nenhuma escrita de
 * negócio (`HOM01_ONLY=reopen node gpros-hom01-qa.mjs`). */
if (process.env.HOM01_ONLY === 'reopen') {
  const quoteId = Number(
    process.env.HOM01_QUOTE_ID
      ?? db('SELECT id FROM quotes ORDER BY id DESC LIMIT 1;')[0]?.[0],
  )

  currentStep = 'r1-reabrir'
  await navigate('/orcamentos', '!!document.querySelector("#quote-lookup-submit")', { settle: 1500 })

  const beforeReopen = await evaluate(`({
    hasPanel: !!document.querySelector('#quote-internal-id'),
    lookupEnabled: (() => {
      const el = document.querySelector('#quote-lookup-submit');
      return el !== null && !el.disabled;
    })(),
  })`)

  const lookupWritten = await fill('#quote-lookup-input', String(quoteId))
  await click('#quote-lookup-submit')

  const reopened = await waitUntil(
    `(() => {
      const el = document.querySelector('#quote-internal-id');
      return el !== null && el.textContent.replace(/\\s+/g, ' ').trim() === '${quoteId}';
    })()`,
    { timeout: 40000 },
  )

  await sleep(1200)

  const panel = await readQuotePanel()
  const row = panel.rows[0] ?? []
  const getStatus = statusOf('r1-reabrir', 'GET', `/api/v1/commercial/quotes/${quoteId}`)

  await screenshot('05-releitura.png')

  const [quoteDb] = db(`SELECT id, customer_id, status, currency, subtotal, total FROM quotes WHERE id = ${quoteId};`)
  const [itemCount] = db(`SELECT COUNT(*) FROM quote_items WHERE quote_id = ${quoteId};`)
  const [itemTotals] = db(`
    SELECT COUNT(*), COALESCE(SUM(ps.total_price), 0)
    FROM quote_items qi JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    WHERE qi.quote_id = ${quoteId};`)
  const [priceRow] = db(`
    SELECT ps.markup_percent, ps.total_price, ps.unit_price, cs.quantity,
           cs.result->>'$.totals.total'
    FROM quote_items qi
    JOIN quote_item_price_snapshots ps ON ps.id = qi.quote_item_price_snapshot_id
    JOIN quote_item_cost_snapshots cs ON cs.id = qi.quote_item_cost_snapshot_id
    WHERE qi.quote_id = ${quoteId} ORDER BY qi.id LIMIT 1;`)

  const [markupDb, totalDb, unitDb, quantityDb, costTotalDb] = priceRow

  const reopenAssertions = [
    { label: 'consulta habilitada na entrada', ok: beforeReopen.lookupEnabled, actual: beforeReopen.lookupEnabled },
    { label: 'nenhum orçamento em foco antes da consulta', ok: !beforeReopen.hasPanel, actual: beforeReopen.hasPanel },
    { label: 'identificador digitado', ok: lookupWritten === String(quoteId), actual: lookupWritten, expected: String(quoteId) },
    { label: 'orçamento reaberto na tela', ok: reopened, actual: reopened },
    { label: 'HTTP do GET de releitura', ok: getStatus === 200, actual: getStatus, expected: 200 },
    { label: 'identificador interno na tela = banco', ok: panel.internalId === quoteDb[0], actual: panel.internalId, expected: quoteDb[0] },
    { label: 'situação na tela = status do banco', ok: panel.factStatus === 'Rascunho' && quoteDb[2] === 'draft', actual: { tela: panel.factStatus, banco: quoteDb[2] } },
    { label: 'moeda do orçamento', ok: quoteDb[3] === 'BRL' && panel.factCurrency === 'BRL', actual: { tela: panel.factCurrency, banco: quoteDb[3] } },
    { label: 'contagem de itens na tela = banco', ok: panel.count === itemCount[0], actual: panel.count, expected: itemCount[0] },
    { label: 'subtotal na tela = subtotal do banco', ok: panel.subtotal === money(quoteDb[4]), actual: panel.subtotal, expected: money(quoteDb[4]) },
    { label: 'total na tela = total do banco', ok: panel.total === money(quoteDb[5]), actual: panel.total, expected: money(quoteDb[5]) },
    { label: 'subtotal do banco = soma dos totais congelados', ok: quoteDb[4] === itemTotals[1], actual: { subtotal: quoteDb[4], somaItens: itemTotals[1] } },
    { label: 'quantidade na tela = quantidade congelada', ok: row[1] === quantityLabel(quantityDb), actual: row[1], expected: quantityLabel(quantityDb) },
    { label: 'custo na tela = result.totals.total congelado', ok: row[2] === money(costTotalDb), actual: row[2], expected: money(costTotalDb) },
    { label: 'markup na tela = markup congelado', ok: row[3] === markupLabel(markupDb), actual: row[3], expected: markupLabel(markupDb) },
    { label: 'unitário na tela = preço congelado', ok: row[4] === unitPriceLabel(unitDb), actual: row[4], expected: unitPriceLabel(unitDb) },
    { label: 'total da linha na tela = preço congelado', ok: row[5] === money(totalDb), actual: row[5], expected: money(totalDb) },
    { label: 'sem erro na tela', ok: panel.itemError === null && panel.quoteError === null && panel.lookupError === null, actual: panel.itemError ?? panel.quoteError ?? panel.lookupError },
  ]

  record('r1', 'R1 — releitura do rascunho pelo identificador interno (somente leitura)', reopenAssertions)

  const reopenFailed = reopenAssertions.filter((assertion) => !assertion.ok)
  const reopenWrites = apiCalls.filter(
    (call) => !['GET', 'OPTIONS', 'HEAD'].includes(call.method) && call.url.includes('/api/'),
  )

  writeFileSync(join(OUT_DIR, 'hom01-reopen.json'), `${JSON.stringify({
    spec: 'GRAF-COM-B2-ORC-02-HOM-01',
    mode: 'reopen-only (somente leitura)',
    generatedAt: new Date().toISOString(),
    quoteId,
    panel,
    banco: { quote: quoteDb, itemCount: itemCount[0], somaTotaisItens: itemTotals[1], priceRow },
    findings,
    hygiene: {
      writes: reopenWrites.map((call) => `${call.method} ${call.url}`),
      unexpectedWrites,
      consoleErrors,
    },
    totals: {
      assertions: reopenAssertions.length,
      passed: reopenAssertions.length - reopenFailed.length,
      failed: reopenFailed.length,
      failedAssertions: reopenFailed,
    },
  }, null, 2)}\n`)

  console.log(`\nmodo reopen-only (orçamento ${quoteId}): ${reopenAssertions.length - reopenFailed.length}/${reopenAssertions.length} OK · escritas: ${reopenWrites.length}`)

  socket.close()
  chrome.kill('SIGKILL')
  process.exit(reopenFailed.length === 0 && reopenWrites.length === 1 ? 0 : 1)
}

// --- V2: abrir UM rascunho, com o cliente opcional informado --------------
currentStep = 'v2-abrir'

await click('#quote-customer')
const customerOption = `#quote-customer-listbox-option-${CUSTOMER_ID}`
const customerOptionReady = await waitUntil(
  `!!document.querySelector('${customerOption}')`,
  { timeout: 15000 },
)

if (!customerOptionReady) {
  throw new Error(`Cliente #${CUSTOMER_ID} não apareceu na lista de clientes`)
}

await click(customerOption)
const customerTriggerLabel = await text('#quote-customer')

await click('#quote-open-submit')
const quotePanelReady = await waitUntil('!!document.querySelector("#quote-internal-id")', { timeout: 40000 })

if (!quotePanelReady) {
  throw new Error(`Rascunho não abriu: ${JSON.stringify(await readQuotePanel())}`)
}

await sleep(900)

const created = await readQuotePanel()
const createdId = Number(created.internalId)
const createBody = bodyOf('v2-abrir', 'POST', '/api/v1/commercial/quotes')
const createStatus = statusOf('v2-abrir', 'POST', '/api/v1/commercial/quotes')

await screenshot('02-rascunho-aberto.png')

record('v2', 'V2 — POST /commercial/quotes abre o rascunho (cliente opcional informado)', [
  { label: 'cliente escolhido no seletor', ok: customerTriggerLabel.includes(CUSTOMER_NAME), actual: customerTriggerLabel, expected: CUSTOMER_NAME },
  { label: 'HTTP do POST', ok: createStatus === 201, actual: createStatus, expected: 201 },
  { label: 'envelope de criação traz o orçamento', ok: createBody !== null && typeof createBody?.data?.id === 'number', actual: createBody === null ? null : Object.keys(createBody), expected: 'data.id' },
  { label: 'identificação interna publicada na tela', ok: Number.isInteger(createdId) && createdId > 0, actual: created.internalId },
  { label: 'id da API igual ao id da tela', ok: Number(createBody?.data?.id) === createdId, actual: createBody?.data?.id, expected: createdId },
  { label: 'situação do rascunho na tela', ok: created.factStatus === 'Rascunho', actual: created.factStatus, expected: 'Rascunho' },
  { label: 'situação publicada pela API', ok: createBody?.data?.status === 'draft', actual: createBody?.data?.status, expected: 'draft' },
  { label: 'cliente vinculado na tela', ok: created.factCustomer === CUSTOMER_NAME, actual: created.factCustomer, expected: CUSTOMER_NAME },
  { label: 'cliente vinculado na API', ok: Number(createBody?.data?.customer_id) === CUSTOMER_ID, actual: createBody?.data?.customer_id, expected: CUSTOMER_ID },
  { label: 'moeda do orçamento', ok: created.factCurrency === 'BRL', actual: created.factCurrency, expected: 'BRL' },
  { label: 'sem itens', ok: created.count === '0' && created.emptyState, actual: { count: created.count, empty: created.emptyState }, expected: { count: '0', empty: true } },
  { label: 'subtotal zero', ok: created.subtotal === money('0.00'), actual: created.subtotal, expected: money('0.00') },
])


// --- V3: incluir UM item real (configuração + versão da política + qtd) ---
currentStep = 'v3-item'

await click('#quote-item-configuration')
const configurationOption = `#quote-item-configuration-listbox-option-${CONFIGURATION_ID}`

if (!(await waitUntil(`!!document.querySelector('${configurationOption}')`, { timeout: 15000 }))) {
  throw new Error(`Configuração #${CONFIGURATION_ID} não apareceu na lista`)
}

await click(configurationOption)
const configurationTriggerLabel = await text('#quote-item-configuration')

await click('#quote-item-policy')
const policyOption = `#quote-item-policy-listbox-option-${POLICY_ID}`

if (!(await waitUntil(`!!document.querySelector('${policyOption}')`, { timeout: 15000 }))) {
  throw new Error(`Política #${POLICY_ID} não apareceu na lista`)
}

await click(policyOption)
const policyTriggerLabel = await text('#quote-item-policy')

const quantityWritten = await fill('#quote-item-quantity', QUANTITY)

await click('#quote-item-submit')
const itemApplied = await waitUntil(`(() => {
  const count = document.querySelector('#quote-item-count');
  return count !== null && count.textContent.trim() === '1';
})()`, { timeout: 60000 })

await sleep(1200)

const afterItem = await readQuotePanel()
const itemBody = bodyOf('v3-item', 'POST', `/items`)
const itemStatus = statusOf('v3-item', 'POST', `/items`)
const writtenItem = itemBody?.data?.item ?? null
const writtenQuote = itemBody?.data?.quote ?? null
const row = afterItem.rows[0] ?? []

await screenshot('03-item-incluido.png')

if (!itemApplied || afterItem.itemError !== null) {
  console.log(`\n[IMPedimento] inclusão do item: ${afterItem.itemError ?? 'sem mensagem na tela'}`)
  record('v3', 'V3 — POST /commercial/quotes/{id}/items inclui o item', [
    { label: 'item aplicado na tela', ok: false, actual: afterItem, expected: 'count=1' },
  ])
} else {
  record('v3', 'V3 — POST /commercial/quotes/{id}/items inclui o item', [
    { label: 'configuração escolhida', ok: configurationTriggerLabel.includes(CATALOG_ITEM_NAME), actual: configurationTriggerLabel, expected: CATALOG_ITEM_NAME },
    { label: 'política escolhida com a versão mais recente', ok: policyTriggerLabel.includes(`v${POLICY_VERSION}`), actual: policyTriggerLabel, expected: `v${POLICY_VERSION}` },
    { label: 'quantidade digitada', ok: quantityWritten === QUANTITY, actual: quantityWritten, expected: QUANTITY },
    { label: 'HTTP do POST de item', ok: itemStatus === 201, actual: itemStatus, expected: 201 },
    { label: 'envelope devolve orçamento e item', ok: writtenItem !== null && writtenQuote !== null, actual: { item: writtenItem !== null, quote: writtenQuote !== null }, expected: { item: true, quote: true } },
    { label: 'quantidade congelada na escala do contrato', ok: writtenItem?.quantity === '1000.0000', actual: writtenItem?.quantity, expected: '1000.0000' },
    { label: 'markup congelado igual ao da política (banco)', ok: String(writtenItem?.markup_percent) === String(POLICY_MARKUP), actual: writtenItem?.markup_percent, expected: POLICY_MARKUP },
    { label: 'preço unitário coerente com o total congelado', ok: writtenItem !== null && String(writtenItem.unit_price) === unitPriceFromTotal(writtenItem.total_price, writtenItem.quantity), actual: writtenItem?.unit_price, expected: writtenItem === null ? null : unitPriceFromTotal(writtenItem.total_price, writtenItem.quantity) },
    { label: 'contagem de itens na tela', ok: afterItem.count === '1', actual: afterItem.count, expected: '1' },
    { label: 'subtotal da tela igual ao da API', ok: afterItem.subtotal === money(writtenQuote?.subtotal), actual: afterItem.subtotal, expected: money(writtenQuote?.subtotal) },
    { label: 'total da tela igual ao da API', ok: afterItem.total === money(writtenQuote?.total), actual: afterItem.total, expected: money(writtenQuote?.total) },
    { label: 'colunas publicadas pelo grid', ok: afterItem.headers.join(' | ') === 'Item | Quantidade | Custo | Markup | Preço unitário | Total', actual: afterItem.headers.join(' | ') },
    { label: 'linha do item no grid', ok: row.length === 6, actual: row.length, expected: 6 },
    { label: 'item identificado pelo código e nome do catálogo', ok: String(row[0]).includes(CATALOG_ITEM_CODE) && String(row[0]).includes(CATALOG_ITEM_NAME), actual: row[0], expected: `${CATALOG_ITEM_CODE} · ${CATALOG_ITEM_NAME}` },
    { label: 'configuração e snapshot de custo na linha', ok: String(row[0]).includes(`Configuração #${CONFIGURATION_ID}`), actual: row[0], expected: `Configuração #${CONFIGURATION_ID}` },
    { label: 'quantidade na tela', ok: row[1] === quantityLabel(writtenItem?.quantity), actual: row[1], expected: quantityLabel(writtenItem?.quantity) },
    { label: 'custo congelado publicado pela tela', ok: row[2] !== null && row[2] !== '' && row[2] !== '—', actual: row[2] },
    { label: 'markup na tela', ok: row[3] === markupLabel(writtenItem?.markup_percent), actual: row[3], expected: markupLabel(writtenItem?.markup_percent) },
    { label: 'preço unitário na tela', ok: row[4] === unitPriceLabel(writtenItem?.unit_price), actual: row[4], expected: unitPriceLabel(writtenItem?.unit_price) },
    { label: 'total da linha na tela', ok: row[5] === money(writtenItem?.total_price), actual: row[5], expected: money(writtenItem?.total_price) },
  ])
}


// --- V4: reabrir o orçamento pelo identificador interno -------------------
currentStep = 'v4-reabrir'
await navigate('/orcamentos', '!!document.querySelector("#quote-lookup-submit")', { settle: 1500 })

const beforeReopen = await evaluate(`({
  hasPanel: !!document.querySelector('#quote-internal-id'),
  lookupEnabled: (() => {
    const el = document.querySelector('#quote-lookup-submit');
    return el !== null && !el.disabled;
  })(),
})`)

const lookupWritten = await fill('#quote-lookup-input', String(createdId))
await click('#quote-lookup-submit')

const reopened = await waitUntil(
  `(() => {
    const el = document.querySelector('#quote-internal-id');
    return el !== null && el.textContent.replace(/\\s+/g, ' ').trim() === '${createdId}';
  })()`,
  { timeout: 40000 },
)

await sleep(1200)

const reopenedPanel = await readQuotePanel()
const reopenedRow = reopenedPanel.rows[0] ?? []
const reopenedStatus = statusOf('v4-reabrir', 'GET', `/api/v1/commercial/quotes/${createdId}`)

await screenshot('04-reaberto.png')

record('v4', 'V4 — releitura pelo identificador interno devolve o mesmo orçamento', [
  { label: 'consulta habilitada na entrada', ok: beforeReopen.lookupEnabled, actual: beforeReopen.lookupEnabled },
  { label: 'nenhum orçamento em foco antes da consulta', ok: !beforeReopen.hasPanel, actual: beforeReopen.hasPanel },
  { label: 'identificador digitado', ok: lookupWritten === String(createdId), actual: lookupWritten, expected: String(createdId) },
  { label: 'orçamento reaberto na tela', ok: reopened, actual: reopened },
  { label: 'HTTP do GET de releitura', ok: reopenedStatus === 200, actual: reopenedStatus, expected: 200 },
  { label: 'mesmo identificador interno', ok: reopenedPanel.internalId === String(createdId), actual: reopenedPanel.internalId, expected: String(createdId) },
  { label: 'situação preservada', ok: reopenedPanel.factStatus === 'Rascunho', actual: reopenedPanel.factStatus, expected: 'Rascunho' },
  { label: 'cliente preservado', ok: reopenedPanel.factCustomer === CUSTOMER_NAME, actual: reopenedPanel.factCustomer, expected: CUSTOMER_NAME },
  { label: 'contagem de itens preservada', ok: reopenedPanel.count === '1', actual: reopenedPanel.count, expected: '1' },
  { label: 'subtotal preservado', ok: reopenedPanel.subtotal === afterItem.subtotal, actual: reopenedPanel.subtotal, expected: afterItem.subtotal },
  { label: 'total preservado', ok: reopenedPanel.total === afterItem.total, actual: reopenedPanel.total, expected: afterItem.total },
  { label: 'linha do item preservada', ok: reopenedRow.join(' | ') === (afterItem.rows[0] ?? []).join(' | '), actual: reopenedRow, expected: afterItem.rows[0] ?? [] },
  { label: 'sem erro de item na releitura', ok: reopenedPanel.itemError === null && reopenedPanel.quoteError === null, actual: reopenedPanel.itemError ?? reopenedPanel.quoteError },
])


// --- V5: conciliação tela × banco DEV ------------------------------------
currentStep = 'v5-banco'

const configurationDb = db(`
  SELECT catalog_item_id, technical_sheet_version_id
  FROM quote_item_configurations WHERE id = ${CONFIGURATION_ID}
`)[0] ?? []

const quoteDb = db(`
  SELECT id, customer_id, status, currency, subtotal, total
  FROM quotes WHERE id = ${createdId}
`)[0] ?? []

const itemDbRows = db(`
  SELECT id, catalog_item_id, quote_item_configuration_id,
         quote_item_cost_snapshot_id, quote_item_price_snapshot_id
  FROM quote_items WHERE quote_id = ${createdId} ORDER BY id
`)

const itemDb = itemDbRows[0] ?? []
const costDb = itemDb[3] ? (db(`
  SELECT id, quantity, technical_sheet_version_id,
         JSON_LENGTH(blockers),
         result->>'$.totals.total',
         CHAR_LENGTH(cost_hash)
  FROM quote_item_cost_snapshots WHERE id = ${itemDb[3]}
`)[0] ?? []) : []

const priceDb = itemDb[4] ? (db(`
  SELECT id, pricing_policy_version_id, markup_percent, markup_source,
         total_price, unit_price, commercial_unit_price,
         CHAR_LENGTH(policy_hash), CHAR_LENGTH(price_hash)
  FROM quote_item_price_snapshots WHERE id = ${itemDb[4]}
`)[0] ?? []) : []

const costTotal = costDb[4] ?? null
const recomputedTotal = costTotal === null ? null : priceFromCost(costTotal, POLICY_MARKUP)
const recomputedUnit = priceDb[4] === undefined ? null : unitPriceFromTotal(priceDb[4], costDb[1] ?? '1000.0000')

const dbSnapshot = {
  quote: quoteDb,
  item: itemDb,
  costSnapshot: costDb,
  priceSnapshot: priceDb,
  recomputed: { fromCost: recomputedTotal, unitFromTotal: recomputedUnit },
}

record('v5', 'V5 — banco DEV concorda com a tela e com o mecanismo de precificação', [
  { label: 'orçamento gravado como rascunho em BRL', ok: quoteDb[2] === 'draft' && quoteDb[3] === 'BRL', actual: { status: quoteDb[2], currency: quoteDb[3] }, expected: { status: 'draft', currency: 'BRL' } },
  { label: 'cliente gravado', ok: Number(quoteDb[1]) === CUSTOMER_ID, actual: quoteDb[1], expected: CUSTOMER_ID },
  { label: 'exatamente um item no orçamento', ok: itemDbRows.length === 1, actual: itemDbRows.length, expected: 1 },
  { label: 'item aponta a configuração escolhida', ok: Number(itemDb[2]) === CONFIGURATION_ID, actual: itemDb[2], expected: CONFIGURATION_ID },
  { label: 'item aponta o item de catálogo da configuração', ok: Number(itemDb[1]) === Number(configurationDb[0]), actual: itemDb[1], expected: configurationDb[0] },
  { label: 'item referencia os dois snapshots', ok: Number(itemDb[3]) > 0 && Number(itemDb[4]) > 0, actual: { cost: itemDb[3], price: itemDb[4] } },
  { label: 'snapshot de custo na versão da configuração', ok: Number(costDb[2]) === Number(configurationDb[1]) && Number(costDb[2]) === SHEET_VERSION_ID, actual: costDb[2], expected: SHEET_VERSION_ID },
  { label: 'quantidade congelada no snapshot de custo', ok: costDb[1] === '1000.0000', actual: costDb[1], expected: '1000.0000' },
  { label: 'snapshot de custo sem bloqueio do motor', ok: costDb[3] === '0' && costTotal !== null, actual: { blockers: costDb[3], total: costTotal } },
  { label: 'custo congelado tem hash de 64 caracteres', ok: costDb[5] === '64', actual: costDb[5], expected: '64' },
  { label: 'preço congelado na versão da política mais recente', ok: Number(priceDb[1]) === POLICY_VERSION_ID, actual: priceDb[1], expected: POLICY_VERSION_ID },
  { label: 'markup congelado igual ao da política', ok: priceDb[2] === POLICY_MARKUP || Number(priceDb[2]) === Number(POLICY_MARKUP), actual: priceDb[2], expected: POLICY_MARKUP },
  { label: 'origem do markup declarada', ok: ['policy_default', 'policy_override', 'manual'].includes(priceDb[3]), actual: priceDb[3] },
  { label: 'total = HALF_UP(custo × (1 + markup/100), 2)', ok: recomputedTotal !== null && priceDb[4] === recomputedTotal, actual: { db: priceDb[4], recalculado: recomputedTotal, custo: costTotal, markup: POLICY_MARKUP } },
  { label: 'unitário = HALF_UP(total / quantidade, 6)', ok: recomputedUnit !== null && priceDb[5] === recomputedUnit, actual: { db: priceDb[5], recalculado: recomputedUnit } },
  { label: 'hashes de política e de preço com 64 caracteres', ok: priceDb[7] === '64' && priceDb[8] === '64', actual: { policy: priceDb[7], price: priceDb[8] } },
  { label: 'subtotal do orçamento = total do item', ok: quoteDb[4] === priceDb[4], actual: { subtotal: quoteDb[4], item: priceDb[4] } },
  { label: 'total do orçamento = total do item', ok: quoteDb[5] === priceDb[4], actual: { total: quoteDb[5], item: priceDb[4] } },
  { label: 'subtotal da tela = subtotal do banco', ok: reopenedPanel.subtotal === money(quoteDb[4]), actual: reopenedPanel.subtotal, expected: money(quoteDb[4]) },
  { label: 'total da tela = total do banco', ok: reopenedPanel.total === money(quoteDb[5]), actual: reopenedPanel.total, expected: money(quoteDb[5]) },
  { label: 'total da linha na tela = preço congelado', ok: reopenedRow[5] === money(priceDb[4]), actual: reopenedRow[5], expected: money(priceDb[4]) },
  { label: 'unitário na tela = preço congelado', ok: reopenedRow[4] === unitPriceLabel(priceDb[5]), actual: reopenedRow[4], expected: unitPriceLabel(priceDb[5]) },
  { label: 'markup na tela = markup congelado', ok: reopenedRow[3] === markupLabel(priceDb[2]), actual: reopenedRow[3], expected: markupLabel(priceDb[2]) },
  { label: 'quantidade na tela = quantidade congelada', ok: reopenedRow[1] === quantityLabel(costDb[1]), actual: reopenedRow[1], expected: quantityLabel(costDb[1]) },
])



// --- V5b: coluna Custo da tela = `result.totals.total` congelado -----------
currentStep = 'v5b-custo'

record('v5b', 'V5b — coluna Custo exibe o total do snapshot congelado (sem recálculo na tela)', [
  { label: 'custo da linha na tela = result.totals.total do banco', ok: reopenedRow[2] === money(costTotal), actual: reopenedRow[2], expected: money(costTotal) },
  { label: 'custo do lote publicado pelo motor', ok: costTotal !== null && Number(costTotal) > 0, actual: costTotal },
])

// --- V6: higiene de escrita e de requisições ------------------------------
currentStep = 'v6-higiene'

const apiErrors = apiCalls.filter((call) => call.method === 'HTTP_ERROR')
const writes = apiCalls.filter(
  (call) => !['GET', 'OPTIONS', 'HEAD'].includes(call.method) && call.url.includes('/api/'),
)
const quotePosts = writes.filter(
  (call) => call.method === 'POST' && call.url.endsWith('/api/v1/commercial/quotes'),
)
const itemPosts = writes.filter(
  (call) => call.method === 'POST' && /\/quotes\/\d+\/items$/.test(call.url),
)
const reopenGets = responses.filter(
  (item) => item.method === 'GET' && item.url.endsWith(`/api/v1/commercial/quotes/${createdId}`),
)

record('v6', 'V6 — nenhuma escrita fora do rascunho e do item, nenhuma falha de API', [
  { label: 'escritas não previstas', ok: unexpectedWrites.length === 0, actual: unexpectedWrites, expected: [] },
  { label: 'exatamente três escritas (login + rascunho + item)', ok: writes.length === 3, actual: writes.map((call) => `${call.method} ${call.url.replace(BASE_URL, '')}`), expected: 3 },
  { label: 'um único POST de rascunho', ok: quotePosts.length === 1, actual: quotePosts.length, expected: 1 },
  { label: 'um único POST de item', ok: itemPosts.length === 1, actual: itemPosts.length, expected: 1 },
  { label: 'releitura do orçamento pelo GET com 200', ok: reopenGets.length >= 1 && reopenGets.every((item) => item.status === 200), actual: reopenGets.map((item) => item.status) },
  { label: 'nenhuma resposta de API com erro', ok: apiErrors.length === 0, actual: apiErrors.map((call) => `${call.status} ${call.url}`) },
  { label: 'nenhum erro de console', ok: consoleErrors.length === 0, actual: consoleErrors },
])

// --- Saída ----------------------------------------------------------------
const allAssertions = findings.flatMap((finding) => finding.assertions)
const failedAssertions = allAssertions.filter((assertion) => !assertion.ok)
const report = {
  spec: 'GRAF-COM-B2-ORC-02-HOM-01',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  database: DATABASE,
  login: { email, ...login },
  derivedFromDatabase: {
    configuration: {
      id: CONFIGURATION_ID,
      catalogItem: { code: CATALOG_ITEM_CODE, name: CATALOG_ITEM_NAME },
      sheetVersionId: SHEET_VERSION_ID,
    },
    pricingPolicy: {
      id: POLICY_ID,
      versionId: POLICY_VERSION_ID,
      version: POLICY_VERSION,
      defaultMarkupPercent: POLICY_MARKUP,
    },
    customer: { id: CUSTOMER_ID, name: CUSTOMER_NAME },
    quantity: QUANTITY,
  },
  quoteId: createdId,
  ui: { created, afterItem, reopened: reopenedPanel },
  api: {
    createStatus,
    itemStatus,
    createBody: createBody?.data ?? null,
    itemBody: itemBody?.data ?? null,
    responseBodies,
  },
  database: dbSnapshot,
  findings,
  totals: {
    steps: findings.length,
    assertions: allAssertions.length,
    passed: allAssertions.length - failedAssertions.length,
    failed: failedAssertions.length,
    failedAssertions,
  },
  hygiene: {
    unexpectedWrites,
    apiErrors,
    consoleErrors,
    writes: writes.map((call) => `${call.method} ${call.url}`),
  },
}

writeFileSync(join(OUT_DIR, 'hom01-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

console.log('\n==================== RESUMO ====================')
console.log(`orçamento: ${createdId} · item: ${itemDb[0] ?? '—'} · custo congelado: ${itemDb[3] ?? '—'}`)
console.log(`passos: ${findings.length} · asserções: ${allAssertions.length} · falhas: ${failedAssertions.length}`)
console.log(`escritas: ${writes.length} (esperadas 3) · não previstas: ${unexpectedWrites.length} · erros de console: ${consoleErrors.length}`)
console.log(`saída: ${join(OUT_DIR, 'hom01-qa.json')}`)

socket.close()
chrome.kill('SIGKILL')
process.exit(failedAssertions.length === 0 ? 0 : 1)
