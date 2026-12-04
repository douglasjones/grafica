/**
 * TAREFA 16 — prova em tela do seletor de **Produto** legível e do campo de
 * quantidade ciente da unidade (Chrome headless + CDP, login real,
 * 1600 × 913, somente leitura).
 *
 * O que esta rodada prova:
 *  1. cada opção do seletor de Produto tem o **nome do produto** no rótulo e a
 *     **medida cadastrada + `#id`** no metadado (`0,85 × 0,45 m · #16`), sem
 *     código interno e sem situação do cadastro — a expectativa é **derivada da
 *     API** (`GET /api/v1/commercial/configurations`), não escrita à mão;
 *  2. as opções continuam distinguíveis: duas configurações do mesmo produto
 *     diferem pelo metadado, e a ordem é por nome (sem caixa/acento) e, no
 *     empate, pelo id;
 *  3. o campo de quantidade passa a nomear a **unidade do produto**
 *     (`Área total (m²)`, `Comprimento (m)`, `Quantidade (milheiros)`) e a dica
 *     mostra o que se digita, com exemplo — a unidade vem da API;
 *  4. regressão da TAREFA 15: o bloco **Medidas (opcional)** segue dentro do
 *     formulário e "Ver detalhes" segue só com a tabela de preço;
 *  5. as três capturas pedidas (1600 × 913) mostram a etiqueta da quantidade
 *     visível: Placa ACM, Letreiro com o seletor aberto e Cartão de visita.
 *
 * Regras da rodada:
 *  - **nenhuma escrita de negócio**: o único `POST` é o login; abrir o seletor,
 *    digitar na busca e escolher produto não chama a API;
 *  - os contadores do banco são lidos antes e depois (SELECT puro, via docker);
 *  - nenhuma credencial é impressa; e-mail e CPF são mascarados na evidência.
 *
 * Uso: `node gpros-t16-formulario.mjs` → `t16-formulario.json` + capturas
 * (`t16-01-letreiro-seletor-aberto.png`, `t16-02-placa-acm.png`,
 * `t16-03-cartao-visita.png`).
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
const PORT = 9611
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-t16-form-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEWPORT = { width: 1600, height: 913 }

const MEASURE_ID = 'quote-item-measure'
const PRODUCT_TRIGGER_ID = 'quote-item-product'
const QUANTITY_FIELD_ID = 'quote-item-quantity'
/** A dica da quantidade é o `.form-hint` do mesmo `.form-group` da etiqueta. */
const QUANTITY_HINT_SELECTOR = 'label[for="quote-item-quantity"] + input + .form-hint'

/** Cópias da tela — o valor que o operador vê antes de escolher produto. */
const QUANTITY_LABEL_GENERIC = 'Quantidade'
const QUANTITY_HINT_GENERIC = 'Na unidade do produto, com até 4 casas decimais.'

/** Separador do metadado da opção (`medida · #id`). */
const OPTION_SEPARATOR = ' · '
const MEASURE_ABSENT = 'sem medida cadastrada'
/** Código interno e situação do cadastro não podem aparecer na opção. */
const FORBIDDEN_IN_OPTION = [/HML/i, /rascunho/i, /arquivad/i, /snapshot/i, /configuraç/i]

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/* ------------------------------------------------------------------------- */
/* Máscaras — nada de CPF/e-mail na evidência                                */
/* ------------------------------------------------------------------------- */

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const CPF_PATTERN = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g

function maskSensitive(value) {
  if (typeof value === 'string') {
    return value.replace(EMAIL_PATTERN, '***@***').replace(CPF_PATTERN, '***.***.***-**')
  }

  if (Array.isArray(value)) return value.map(maskSensitive)

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, maskSensitive(item)]))
  }

  return value
}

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

function db(sql) {
  if (!/^\s*SELECT/i.test(sql)) throw new Error(`Consulta não permitida: ${sql}`)

  return runMysql(sql)
}

function rows(sql) {
  const output = db(sql)

  return output === '' ? [] : output.split('\n').map((line) => line.split('\t'))
}

const COUNTER_SQL = 'SELECT (SELECT COUNT(*) FROM quotes), (SELECT COUNT(*) FROM quote_items),'
  + ' (SELECT COUNT(*) FROM quote_item_cost_snapshots), (SELECT COUNT(*) FROM quote_item_price_snapshots),'
  + ' (SELECT COUNT(*) FROM quote_item_configurations);'

const counters = () => {
  const [quotes, items, costSnapshots, priceSnapshots, configurations] = rows(COUNTER_SQL)[0].map(Number)

  return { quotes, items, costSnapshots, priceSnapshots, configurations }
}

const baseline = counters()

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
    `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
chrome.stderr.on('data', () => {})

process.on('exit', () => {
  try {
    chrome.kill('SIGTERM')
  } catch {
    /* já encerrado */
  }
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
let clickCount = 0

const SAFE = ['GET', 'OPTIONS', 'HEAD']
const EXPECTED_WRITE_RULES = [{ method: 'POST', pattern: /\/api\/v1\/auth\/login$/ }]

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
    consoleErrors.push({ step: currentStep, origin: 'log', text: message.params.entry.text })
  }

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      step: currentStep,
      origin: 'console',
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 400),
    })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request } = message.params
    const isApi = request.url.includes('/api/v1/')

    if (isApi) apiCalls.push({ step: currentStep, method: request.method, url: request.url })

    if (!SAFE.includes(request.method) && isApi) {
      const allowed = EXPECTED_WRITE_RULES.some(
        (rule) => rule.method === request.method && rule.pattern.test(request.url),
      )

      if (!allowed) unexpectedWrites.push({ step: currentStep, method: request.method, url: request.url })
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
await send(
  'Emulation.setDeviceMetricsOverride',
  { width: VIEWPORT.width, height: VIEWPORT.height, deviceScaleFactor: 1, mobile: false },
  sessionId,
)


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

async function navigate(path, ready, { settle = 1200 } = {}) {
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

async function exists(selector) {
  return evaluate(`document.querySelector(${q(selector)}) !== null`)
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
  return evaluate(`(() => {
    const el = document.querySelector(${q(selector)});
    if (el === null) throw new Error('campo ausente: ' + ${q(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${q(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}


/** Abre o `SearchableSelect`, digita o termo real e devolve as opções na tela. */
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

  await sleep(450)

  return evaluate(`(() => Array.from(
    document.querySelectorAll('#${triggerId}-listbox [role="option"]')
  ).map((el, index) => ({
    order: index,
    id: el.id,
    value: Number(el.id.replace(/^.*-option-/, '')),
    label: (el.querySelector('span')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    description: (el.querySelectorAll('span')[1]?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
  })))()`)
}

async function closeSelect(triggerId) {
  await evaluate(`(() => { document.body.click(); return true; })()`)
  await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') !== 'true'`, { timeout: 8000 })
  await sleep(300)
}

/** Escolhe a opção pelo elemento real da lista (não pelo texto). */
async function chooseOption(optionId) {
  await click(`#${optionId}`)
  const closed = await waitUntil(
    `document.getElementById(${q(PRODUCT_TRIGGER_ID)})?.getAttribute('aria-expanded') !== 'true'`,
    { timeout: 8000 },
  )

  if (!closed) throw new Error(`seletor não fechou ao escolher ${optionId}`)
  await sleep(500)
}


/** Etiqueta e dica do campo de quantidade, como estão na tela. */
async function quantityFieldState() {
  return evaluate(`(() => {
    const label = document.querySelector('label[for="quote-item-quantity"]');
    const hint = document.querySelector(${q(QUANTITY_HINT_SELECTOR)});
    const input = document.getElementById(${q(QUANTITY_FIELD_ID)});
    if (label === null || input === null) return null;
    const labelRect = label.getBoundingClientRect();
    const inputRect = input.getBoundingClientRect();
    const hintRect = hint === null ? null : hint.getBoundingClientRect();
    const point = document.elementFromPoint(inputRect.left + inputRect.width / 2, inputRect.top + inputRect.height / 2);
    return {
      label: label.textContent.replace(/\\s+/g, ' ').trim(),
      hint: hint === null ? null : hint.textContent.replace(/\\s+/g, ' ').trim(),
      labelVisible: labelRect.width > 0 && labelRect.height > 0,
      hintVisible: hintRect !== null && hintRect.width > 0 && hintRect.height > 0,
      labelInViewport: labelRect.top >= 0 && labelRect.bottom <= window.innerHeight,
      hintInViewport: hintRect !== null && hintRect.top >= 0 && hintRect.bottom <= window.innerHeight,
      inputUncovered: point !== null && (point === input || input.contains(point)),
      viewportHeight: window.innerHeight,
    };
  })()`)
}

/* ------------------------------------------------------------------------- */
/* Expectativa independente — derivada da API, nunca do que a tela mostra     */
/* ------------------------------------------------------------------------- */

/** `0.9000` → `0,9` (escala 4 do contrato, sem zero à direita). */
function formatMeasure(raw) {
  const value = Number(raw)

  if (!Number.isFinite(value) || value <= 0) return null

  return value
    .toFixed(4)
    .replace(/0+$/, '')
    .replace(/\.$/, '')
    .replace('.', ',')
}

/** Metadado esperado da opção: `0,85 × 0,45 m · #16` ou `sem medida cadastrada · #570`. */
function expectedDescription(configuration) {
  const width = formatMeasure(configuration.width_m)
  const height = formatMeasure(configuration.height_m)
  const measure = width === null || height === null ? MEASURE_ABSENT : `${width} × ${height} m`

  return `${measure}${OPTION_SEPARATOR}#${configuration.id}`
}

/** Rótulo esperado: o nome do produto no catálogo. */
const expectedLabel = (configuration) => configuration.catalog_item?.name?.trim() ?? null

/** Reimplementação independente de `quoteQuantityFieldLabel`. */
function expectedQuantityLabel(unit) {
  if (unit === 'square_meter') return 'Área total (m²)'
  if (unit === 'linear_meter') return 'Comprimento (m)'
  if (unit === 'thousand') return 'Quantidade (milheiros)'

  return QUANTITY_LABEL_GENERIC
}

/** Palavra que a dica precisa nomear para cada unidade publicada pela API. */
const HINT_UNIT_WORD = {
  square_meter: 'm²',
  linear_meter: 'metros',
  thousand: 'milheiros',
  unit: 'unidades',
  service: 'serviços',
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

/* ------------------------------------------------------------------------- */
/* F1 — login real                                                           */
/* ------------------------------------------------------------------------- */

currentStep = 'F1'

await navigate('/login', `document.getElementById('email') !== null`)
await fill('#email', email)
await fill('#password', password)
await click('form button[type="submit"]')

const loginLeft = await waitUntil(`window.location.pathname !== '/login'`, { timeout: 45000 })
await sleep(2200)

record('F1', 'login real na aplicação', [
  okTrue('saiu de /login após autenticar', loginLeft),
  okTrue('sessão guardada no navegador', (await evaluate(`Boolean(window.localStorage.getItem('gpros_token'))`)) === true),
])

/* ------------------------------------------------------------------------- */
/* F2 — formulário aberto, medida no lugar (TAREFA 15) e quantidade genérica  */
/* ------------------------------------------------------------------------- */

currentStep = 'F2'

await navigate('/orcamentos', `document.getElementById('quote-new') !== null`)
await waitUntil(`document.getElementById('quote-list') !== null`, { timeout: 45000 })
await waitUntil(`document.querySelector('#quote-list table tbody tr') !== null`, { timeout: 45000 })
await sleep(600)
await click('#quote-new')

const formReady = await waitUntil(`document.getElementById('quote-item-form') !== null`, { timeout: 30000 })
await evaluate(`document.getElementById('quote-item-form')?.scrollIntoView({ block: 'start' }); true`)
await sleep(700)

const measureInForm = await evaluate(
  `document.getElementById('quote-item-form')?.contains(document.getElementById(${q(MEASURE_ID)})) === true`,
)
const measureLegend = await textOf(`#${MEASURE_ID} legend`)
const detailsClosed = await exists('#quote-item-details')
const emptyState = await quantityFieldState()

record('F2', 'formulário do item: medida no lugar e quantidade sem produto', [
  okTrue('o formulário do item abriu', formReady),
  okTrue('o bloco de medidas segue dentro do formulário (TAREFA 15)', measureInForm),
  ok('o bloco se chama "Medidas (opcional)"', measureLegend, 'Medidas (opcional)'),
  ok('os detalhes continuam fechados por padrão', detailsClosed, false),
  okTrue('a etiqueta da quantidade está na tela', emptyState !== null && emptyState.labelVisible),
  ok('sem produto a etiqueta é a genérica', emptyState?.label, QUANTITY_LABEL_GENERIC),
  ok('sem produto a dica é a genérica', emptyState?.hint, QUANTITY_HINT_GENERIC),
])

/* ------------------------------------------------------------------------- */
/* F2b — as configurações que a API publica são a régua da rodada            */
/* ------------------------------------------------------------------------- */

currentStep = 'F2b'

const apiEnvelope = await evaluate(`(async () => {
  const token = window.localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/configurations?per_page=100&exclude_archived=1', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
  const body = await response.json();
  return {
    status: response.status,
    message: body?.message ?? null,
    data: Array.isArray(body?.data) ? body.data : [],
    total: body?.meta?.total ?? null,
  };
})()`)

const apiConfigurations = apiEnvelope.data
const apiWithCatalog = apiConfigurations.filter(
  (configuration) =>
    typeof configuration?.catalog_item?.name === 'string' && configuration.catalog_item.name.trim() !== '',
)

const expectedOptions = apiWithCatalog
  .map((configuration) => ({
    value: configuration.id,
    label: expectedLabel(configuration),
    description: expectedDescription(configuration),
    unit: configuration.catalog_item?.unit ?? null,
  }))
  .sort((left, right) => {
    const byName = left.label.localeCompare(right.label, 'pt-BR', { sensitivity: 'base' })

    return byName !== 0 ? byName : left.value - right.value
  })

const unitsByName = new Map(expectedOptions.map((option) => [option.label, option.unit]))

record('F2b', 'régua da rodada lida da API', [
  ok('a API respondeu 200', apiEnvelope.status, 200),
  okTrue('a API publicou configurações', apiConfigurations.length > 0),
  ok('toda configuração publicada tem produto no catálogo', apiWithCatalog.length, apiConfigurations.length),
  ok('a página cobre o total publicado (nada truncado)', apiConfigurations.length, apiEnvelope.total),
  okTrue(
    'alguma configuração publica medida (largura × altura)',
    expectedOptions.some((option) => !option.description.startsWith(MEASURE_ABSENT)),
  ),
  okTrue(
    'alguma configuração não publica medida',
    expectedOptions.some((option) => option.description.startsWith(MEASURE_ABSENT)),
  ),
  ok(
    'as unidades publicadas cabem no vocabulário da etiqueta',
    expectedOptions.every((option) => option.unit === null || Object.keys(HINT_UNIT_WORD).includes(option.unit)),
    true,
  ),
])


/* ------------------------------------------------------------------------- */
/* F3 — inventário do seletor: cada opção comparada com a API                */
/* ------------------------------------------------------------------------- */

currentStep = 'F3'

const allOptions = await searchOptions(PRODUCT_TRIGGER_ID, '')
const quantityWithMenu = await quantityFieldState()

const textOfOption = (option) => `${option.label}${OPTION_SEPARATOR}${option.description}`

const forbiddenHits = allOptions
  .filter((option) => FORBIDDEN_IN_OPTION.some((rule) => rule.test(textOfOption(option))))
  .map((option) => textOfOption(option))

record('F3', 'seletor de Produto: opção = produto + medida + #id', [
  ok('a lista traz uma opção por configuração publicada', allOptions.length, expectedOptions.length),
  ok(
    'os rótulos são os nomes do catálogo, na ordem da tela',
    JSON.stringify(allOptions.map((option) => option.label)),
    JSON.stringify(expectedOptions.map((option) => option.label)),
  ),
  ok(
    'os metadados são medida + #id, na ordem da tela',
    JSON.stringify(allOptions.map((option) => option.description)),
    JSON.stringify(expectedOptions.map((option) => option.description)),
  ),
  ok(
    'os valores são os ids das configurações',
    JSON.stringify(allOptions.map((option) => option.value)),
    JSON.stringify(expectedOptions.map((option) => option.value)),
  ),
  ok('nenhum rótulo/metadado carrega código interno ou situação', forbiddenHits.length, 0),
  ok('nenhuma opção depende da data de criação para se distinguir', allOptions.filter((option) => option.description.includes('criado em')).length, 0),
  ok(
    'toda descrição é única (duas configurações do mesmo produto se distinguem)',
    new Set(allOptions.map((option) => option.description)).size,
    allOptions.length,
  ),
  okTrue(
    'com o menu aberto a quantidade segue legível e descoberta',
    quantityWithMenu !== null && quantityWithMenu.labelVisible && quantityWithMenu.inputUncovered,
  ),
])


/* ------------------------------------------------------------------------- */
/* F4 — Letreiro: produto escolhido e seletor aberto com as opções legíveis   */
/* ------------------------------------------------------------------------- */

currentStep = 'F4'

const groupByLabel = new Map()

expectedOptions.forEach((option) => {
  const list = groupByLabel.get(option.label) ?? []
  list.push(option)
  groupByLabel.set(option.label, list)
})

/** Grupo (produto) do seletor que casa com o padrão; o maior vence. */
function groupMatching(pattern) {
  const labels = Array.from(groupByLabel.keys()).filter((label) => pattern.test(label))

  if (labels.length === 0) throw new Error(`nenhum produto publicado casou com ${pattern}`)

  return labels.sort(
    (left, right) =>
      groupByLabel.get(right).length - groupByLabel.get(left).length
      || left.localeCompare(right, 'pt-BR', { sensitivity: 'base' }),
  )[0]
}

async function triggerState() {
  return evaluate(`(() => {
    const trigger = document.getElementById(${q(PRODUCT_TRIGGER_ID)});
    if (trigger === null) return null;
    // Estrutura do SearchableSelect: <span do valor><span>rótulo</span><span>metadado</span></span><span>▾</span>
    const value = trigger.querySelector(':scope > span');
    const parts = value === null
      ? []
      : Array.from(value.children).map((el) => el.textContent.replace(/\\s+/g, ' ').trim());
    return {
      label: parts[0] ?? '',
      description: parts[1] ?? '',
      text: trigger.textContent.replace(/\\s+/g, ' ').trim(),
    };
  })()`)
}

const letreiroLabel = groupMatching(/letreiro/i)
const letreiroExpected = groupByLabel.get(letreiroLabel)
const letreiroOption = letreiroExpected[0]

await chooseOption(`${PRODUCT_TRIGGER_ID}-listbox-option-${letreiroOption.value}`)

const letreiroTrigger = await triggerState()
const letreiroQuantity = await quantityFieldState()
const letreiroUnitWord = HINT_UNIT_WORD[letreiroOption.unit] ?? null

record('F4', `Letreiro escolhido — ${letreiroExpected.length} configuração(ões) no produto`, [
  ok('o gatilho mostra o nome do produto', letreiroTrigger?.label, letreiroOption.label),
  ok('o gatilho mostra a medida + #id da configuração', letreiroTrigger?.description, letreiroOption.description),
  ok(
    'a etiqueta da quantidade nomeia a unidade do letreiro',
    letreiroQuantity?.label,
    expectedQuantityLabel(letreiroOption.unit),
  ),
  okTrue('a dica da quantidade segue na tela', letreiroQuantity !== null && letreiroQuantity.hintVisible),
  okTrue(
    'a dica nomeia a unidade publicada pela API',
    letreiroUnitWord === null
      ? letreiroQuantity?.hint === QUANTITY_HINT_GENERIC
      : (letreiroQuantity?.hint ?? '').includes(letreiroUnitWord)
        && (letreiroQuantity?.hint ?? '') !== QUANTITY_HINT_GENERIC,
  ),
  okTrue(
    'a dica começa por "Digite" e declara a escala de 4 casas',
    (letreiroQuantity?.hint ?? '').startsWith('Digite')
      && (letreiroQuantity?.hint ?? '').includes('até 4 casas decimais'),
  ),
])


/* ------------------------------------------------------------------------- */
/* F5 — captura 1 (1600 × 913): Letreiro com o seletor ABERTO               */
/* ------------------------------------------------------------------------- */

currentStep = 'F5'

const letreiroSearch = await searchOptions(PRODUCT_TRIGGER_ID, letreiroLabel)
const menuGeometry = await evaluate(`(() => {
  const box = document.getElementById(${q(`${PRODUCT_TRIGGER_ID}-listbox`)});
  const measure = document.getElementById(${q(MEASURE_ID)});
  const label = document.querySelector('label[for="quote-item-quantity"]');
  if (box === null || measure === null || label === null) return null;
  const boxRect = box.getBoundingClientRect();
  const measureRect = measure.getBoundingClientRect();
  const labelRect = label.getBoundingClientRect();
  return {
    open: boxRect.width > 0 && boxRect.height > 0,
    options: box.querySelectorAll('[role="option"]').length,
    measureTop: Math.round(measureRect.top),
    quantityLabelTop: Math.round(labelRect.top),
    quantityLabelLeft: Math.round(labelRect.left),
    viewportHeight: window.innerHeight,
  };
})()`)
const letreiroWithMenu = await quantityFieldState()

await sleep(350)
await screenshot('t16-01-letreiro-seletor-aberto.png')

record('F5', 'captura 1 — Letreiro com o seletor aberto e a quantidade à vista', [
  okTrue('o menu do seletor está aberto', menuGeometry !== null && menuGeometry.open),
  ok('a busca pelo produto devolve só as configurações dele', letreiroSearch.length, letreiroExpected.length),
  ok('o menu renderiza as mesmas opções', menuGeometry?.options, letreiroExpected.length),
  ok(
    'cada opção do menu traz medida + #id (nenhuma repetida)',
    JSON.stringify(letreiroSearch.map((option) => option.description)),
    JSON.stringify(letreiroExpected.map((option) => option.description)),
  ),
  ok(
    'nenhuma opção do menu mostra código interno ou situação',
    letreiroSearch.filter((option) => FORBIDDEN_IN_OPTION.some((rule) => rule.test(textOfOption(option)))).length,
    0,
  ),
  okTrue(
    'a etiqueta da quantidade está na tela com o menu aberto',
    letreiroWithMenu !== null && letreiroWithMenu.labelVisible && letreiroWithMenu.labelInViewport,
  ),
  okTrue('o menu aberto não cobre o campo de quantidade', letreiroWithMenu !== null && letreiroWithMenu.inputUncovered),
  ok(
    'o bloco de medidas segue dentro da tela com o menu aberto',
    menuGeometry !== null && menuGeometry.measureTop > 0 && menuGeometry.measureTop < menuGeometry.viewportHeight,
    true,
  ),
])

await closeSelect(PRODUCT_TRIGGER_ID)


/**
 * Escolhe um produto do seletor e devolve o estado da tela depois da escolha.
 * A ordem é a do operador: abre a busca, escolhe a opção, lê etiqueta e dica.
 */
async function pickGroupProduct(pattern) {
  const label = groupMatching(pattern)
  const group = groupByLabel.get(label)
  const option = group[0]

  await searchOptions(PRODUCT_TRIGGER_ID, label)
  await chooseOption(`${PRODUCT_TRIGGER_ID}-listbox-option-${option.value}`)
  await evaluate(`document.getElementById('quote-item-form')?.scrollIntoView({ block: 'start' }); true`)
  await sleep(600)

  return {
    label,
    group,
    option,
    trigger: await triggerState(),
    quantity: await quantityFieldState(),
  }
}

/** Asserções comuns às capturas 2 e 3 (produto escolhido, quantidade nomeada). */
function productPickedAssertions(picked) {
  const unitWord = HINT_UNIT_WORD[picked.option.unit] ?? null

  return [
    ok('o gatilho mostra o nome do produto', picked.trigger?.label, picked.option.label),
    ok('o gatilho mostra a medida + #id da configuração', picked.trigger?.description, picked.option.description),
    ok(
      `a etiqueta da quantidade nomeia a unidade ("${expectedQuantityLabel(picked.option.unit)}")`,
      picked.quantity?.label,
      expectedQuantityLabel(picked.option.unit),
    ),
    okTrue('a dica da quantidade está visível', picked.quantity !== null && picked.quantity.hintVisible),
    okTrue(
      'a dica nomeia a unidade publicada pela API',
      unitWord === null
        ? picked.quantity?.hint === QUANTITY_HINT_GENERIC
        : (picked.quantity?.hint ?? '').includes(unitWord) && (picked.quantity?.hint ?? '') !== QUANTITY_HINT_GENERIC,
    ),
    okTrue(
      'a etiqueta e a dica cabem na captura',
      picked.quantity !== null && picked.quantity.labelInViewport && picked.quantity.hintInViewport,
    ),
    okTrue('o campo de quantidade está descoberto', picked.quantity !== null && picked.quantity.inputUncovered),
    ok(
      'as configurações deste produto se distinguem pelo metadado',
      new Set(picked.group.map((option) => option.description)).size,
      picked.group.length,
    ),
  ]
}

/* ------------------------------------------------------------------------- */
/* F6 — captura 2 (1600 × 913): Placa ACM                                   */
/* ------------------------------------------------------------------------- */

currentStep = 'F6'

const placa = await pickGroupProduct(/placa|acm/i)
await screenshot('t16-02-placa-acm.png')

record('F6', `captura 2 — ${placa.label} (${placa.group.length} configuração(ões))`, productPickedAssertions(placa))

/* ------------------------------------------------------------------------- */
/* F7 — captura 3 (1600 × 913): Cartão de visita                            */
/* ------------------------------------------------------------------------- */

currentStep = 'F7'

const cartao = await pickGroupProduct(/cart[aã]o/i)
await screenshot('t16-03-cartao-visita.png')

record('F7', `captura 3 — ${cartao.label} (${cartao.group.length} configuração(ões))`, productPickedAssertions(cartao))


/* ------------------------------------------------------------------------- */
/* F8 — higiene: nenhuma escrita, nenhum erro de console                     */
/* ------------------------------------------------------------------------- */

currentStep = 'F8'

await sleep(600)

const after = counters()
const allowedConsole = [/favicon/i, /React DevTools/i, /Warning:/i, /Download the React DevTools/i]
const realConsoleErrors = consoleErrors.filter((entry) => !allowedConsole.some((rule) => rule.test(entry.text ?? '')))

record('F8', 'higiene da rodada de leitura', [
  ok('nenhuma escrita de negócio (só o login)', unexpectedWrites.length, 0),
  ok('nenhum erro de console inesperado', realConsoleErrors.length, 0),
  ok('contadores do banco inalterados', JSON.stringify(after), JSON.stringify(baseline)),
  ok('nenhum orçamento foi criado', after.quotes - baseline.quotes, 0),
])

/* ------------------------------------------------------------------------- */
/* Saída                                                                     */
/* ------------------------------------------------------------------------- */

const totalAssertions = findings.reduce((sum, step) => sum + step.assertions.length, 0)
const failures = findings.flatMap((step) =>
  step.assertions.filter((assertion) => !assertion.ok).map((assertion) => ({ step: step.step, ...assertion })),
)
const passed = totalAssertions - failures.length

const payload = maskSensitive({
  task: 'TAREFA-16',
  run: 'formulario',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: VIEWPORT,
  api: {
    endpoint: '/api/v1/commercial/configurations?per_page=100&exclude_archived=1',
    status: apiEnvelope.status,
    message: apiEnvelope.message,
    total: apiEnvelope.total,
    configurations: apiConfigurations.length,
    withCatalogItem: apiWithCatalog.length,
  },
  selector: {
    expectedOptions,
    renderedOptions: allOptions,
    renderedOrder: allOptions.map((option) => option.value),
    forbiddenHits,
  },
  quantity: {
    emptyState,
    letreiro: letreiroQuantity,
    placa: placa.quantity,
    cartao: cartao.quantity,
  },
  prints: [
    { file: 't16-01-letreiro-seletor-aberto.png', moment: 'seletor aberto com as opções do letreiro', quantity: letreiroWithMenu },
    { file: 't16-02-placa-acm.png', moment: placa.label, quantity: placa.quantity },
    { file: 't16-03-cartao-visita.png', moment: cartao.label, quantity: cartao.quantity },
  ],
  menus: { letreiro: menuGeometry },
  counters: { baseline, after },
  interactions: { clicks: clickCount },
  apiCalls: apiCalls.map((call) => ({ step: call.step, method: call.method, url: call.url.replace(BASE_URL, '') })),
  consoleErrors: realConsoleErrors,
  unexpectedWrites,
  findings,
  totals: {
    steps: findings.length,
    assertions: totalAssertions,
    passed,
    failed: failures.length,
    allOk: failures.length === 0,
  },
})

writeFileSync(join(OUT_DIR, 't16-formulario.json'), `${JSON.stringify(payload, null, 2)}\n`)

console.log('\n=========== TAREFA 16 — seletor de produto legível + quantidade por unidade ===========')
for (const step of findings) {
  const stepPassed = step.assertions.filter((assertion) => assertion.ok).length
  console.log(`${step.step} ${stepPassed}/${step.assertions.length} — ${step.title}`)
}
console.log(
  `cliques: ${clickCount} | chamadas de API: ${apiCalls.length} | escritas inesperadas: ${unexpectedWrites.length}`,
)
console.log(`TOTAL ${passed}/${totalAssertions} asserções — allOk=${failures.length === 0}`)
console.log(`evidência: ${join(OUT_DIR, 't16-formulario.json')}`)
console.log('=======================================================================================')

// O WebSocket do DevTools mantém o laço de eventos vivo: encerra explicitamente.
try {
  socket.close()
} catch {
  /* já fechado */
}

process.exit(failures.length === 0 ? 0 : 1)
