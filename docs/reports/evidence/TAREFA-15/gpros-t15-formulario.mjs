/**
 * TAREFA 15 — prova de **layout** do formulário de item (Chrome headless + CDP,
 * login real, 1600 × 913, somente leitura).
 *
 * O que esta rodada prova:
 *  1. o bloco **Medidas (opcional)** (`#quote-item-measure`) está no próprio
 *     formulário, visível e habilitado **sem nenhum clique**, logo abaixo de
 *     Produto e acima da ação "Ver detalhes";
 *  2. o painel "Ver detalhes", quando aberto, tem **só a tabela de preço** —
 *     largura e altura não estão mais lá dentro;
 *  3. a captura `18-seletor-produto-aberto.png` (1600 × 913) mostra o seletor de
 *     Produto **aberto**, com o bloco de medidas visível na mesma tela;
 *  4. os textos das opções do seletor são **lidos da tela** e gravados no JSON —
 *     é a evidência do achado T15-P07 (opções com nome idêntico): o letreiro tem
 *     8 configurações com rótulo **e** metadado iguais, o cartão tem 6, e a
 *     placa tem 1.
 *
 * Regras da rodada:
 *  - **nenhuma escrita de negócio**: o único `POST` é o login; abrir o seletor e
 *    digitar na busca não chama a API;
 *  - os contadores do banco são lidos antes e depois (SELECT puro, via docker);
 *  - nenhuma credencial é impressa.
 *
 * Uso: `node gpros-t15-formulario.mjs` → `t15-formulario.json` + capturas
 * (`17-formulario-medidas-no-item.png`, `18-seletor-produto-aberto.png`,
 * `19-seletor-produto-placa.png`, `20-seletor-produto-cartao.png`,
 * `21-formulario-com-detalhes.png`).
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
const PORT = 9411
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-t15-form-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEWPORT = { width: 1600, height: 913 }
const MEASURE_ID = 'quote-item-measure'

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
  ).map((el) => ({
    id: el.id,
    label: (el.querySelector('span')?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
    description: (el.querySelectorAll('span')[1]?.textContent ?? '').replace(/\\s+/g, ' ').trim(),
  })))()`)
}

async function closeSelect(triggerId) {
  await evaluate(`(() => { document.body.click(); return true; })()`)
  await waitUntil(`document.getElementById(${q(triggerId)})?.getAttribute('aria-expanded') !== 'true'`, { timeout: 8000 })
  await sleep(300)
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
/* F2 — o formulário abre com as medidas visíveis, sem nenhum clique         */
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
const measureGeometry = await evaluate(`(() => {
  const box = document.getElementById(${q(MEASURE_ID)});
  if (box === null) return null;
  const rect = box.getBoundingClientRect();
  const product = document.getElementById('quote-item-product')?.getBoundingClientRect().top ?? null;
  const toggle = document.getElementById('quote-item-details-toggle')?.getBoundingClientRect().top ?? null;
  return {
    top: Math.round(rect.top),
    height: Math.round(rect.height),
    productTop: product === null ? null : Math.round(product),
    toggleTop: toggle === null ? null : Math.round(toggle),
  };
})()`)
const widthField = await evaluate(`(() => {
  const el = document.getElementById('quote-item-width');
  if (el === null) return null;
  const rect = el.getBoundingClientRect();
  return { visible: rect.width > 0 && rect.height > 0, disabled: el.disabled, type: el.type };
})()`)
const heightField = await evaluate(`(() => {
  const el = document.getElementById('quote-item-height');
  if (el === null) return null;
  const rect = el.getBoundingClientRect();
  return { visible: rect.width > 0 && rect.height > 0, disabled: el.disabled, type: el.type };
})()`)
const detailsClosed = await exists('#quote-item-details')
const measureHints = await evaluate(`(() => Array.from(
  document.querySelectorAll('#${MEASURE_ID} .form-hint')
).map((el) => el.textContent.replace(/\\s+/g, ' ').trim()))()`)

await screenshot('17-formulario-medidas-no-item.png')

record('F2', 'medidas no formulário, sem abrir "Ver detalhes"', [
  okTrue('o formulário do item abriu', formReady),
  okTrue('o bloco de medidas pertence ao formulário', measureInForm),
  ok('o bloco se chama "Medidas (opcional)"', measureLegend, 'Medidas (opcional)'),
  okTrue('largura visível e habilitada', widthField !== null && widthField.visible && !widthField.disabled),
  okTrue('altura visível e habilitada', heightField !== null && heightField.visible && !heightField.disabled),
  ok('largura é campo de texto (aceita vírgula pt-BR)', widthField?.type, 'text'),
  ok('altura é campo de texto', heightField?.type, 'text'),
  ok('os detalhes continuam fechados por padrão', detailsClosed, false),
  okTrue('o bloco de medidas fica abaixo de Produto', measureGeometry !== null && measureGeometry.top > measureGeometry.productTop),
  okTrue('o bloco de medidas fica acima de "Ver detalhes"', measureGeometry !== null && measureGeometry.top < measureGeometry.toggleTop),
  ok('o bloco mostra as duas dicas do contrato', measureHints.length >= 2, true),
  ok(
    'a dica da medida própria vem antes da precedência',
    (measureHints[0] ?? '').includes('Em branco, o item usa a medida do produto')
      && (measureHints[1] ?? '').includes('vale mais que a medida do produto'),
    true,
  ),
  ok(
    'sem produto a única linha extra é a orientação "Escolha o produto"',
    measureHints.length === 2 || (measureHints[2] ?? '').startsWith('Escolha o produto'),
    true,
  ),
])


/* ------------------------------------------------------------------------- */
/* F3 — seletor de Produto ABERTO (captura 1600 × 913) + textos das opções   */
/* ------------------------------------------------------------------------- */

currentStep = 'F3'

const letreiroOptions = await searchOptions('quote-item-product', 'Letreiro')
await sleep(350)
await screenshot('18-seletor-produto-aberto.png')

const menuGeometry = await evaluate(`(() => {
  const box = document.getElementById('quote-item-product-listbox');
  const measure = document.getElementById(${q(MEASURE_ID)});
  if (box === null || measure === null) return null;
  const boxRect = box.getBoundingClientRect();
  const measureRect = measure.getBoundingClientRect();
  return {
    open: boxRect.width > 0 && boxRect.height > 0,
    boxTop: Math.round(boxRect.top),
    boxBottom: Math.round(boxRect.bottom),
    measureTop: Math.round(measureRect.top),
    viewportHeight: window.innerHeight,
    options: box.querySelectorAll('[role="option"]').length,
  };
})()`)

const uniqueOf = (list, key) => new Set(list.map((option) => option[key])).size
/* Contrato do T16: cada opção se identifica por `medida · #id`, logo o metadado
 * deixa de ser constante dentro do grupo e passa a ser único por configuração.
 * O `id` lido aqui é o do elemento (`…listbox-option-<valor>`), então o valor da
 * configuração sai do sufixo numérico do próprio id. */
const optionValueOf = (option) => {
  const match = /option-(\d+)$/.exec(String(option.id ?? ''))
  return match === null ? null : Number(match[1])
}
const everyDescriptionHasOwnId = (list) =>
  list.length > 0
  && list.every((option) => {
    const value = optionValueOf(option)
    return value !== null && (option.description ?? '').endsWith(`· #${value}`)
  })

record('F3', 'seletor de Produto aberto com as 8 configurações do letreiro', [
  okTrue('o menu do seletor está aberto', menuGeometry !== null && menuGeometry.open),
  ok('a busca "Letreiro" devolveu 8 configurações', letreiroOptions.length, 8),
  ok('o menu renderiza 8 opções', menuGeometry?.options, 8),
  ok('as 8 opções têm o mesmo rótulo na tela', uniqueOf(letreiroOptions, 'label'), 1),
  ok('cada opção traz a própria medida + #id (T16)', everyDescriptionHasOwnId(letreiroOptions), true),
  ok('as 8 descrições são distintas entre si', uniqueOf(letreiroOptions, 'description'), 8),
  ok('as opções são distinguíveis pelo valor do seletor', uniqueOf(letreiroOptions, 'id'), 8),
  okTrue(
    'o bloco de medidas segue dentro da tela com o menu aberto',
    menuGeometry !== null && menuGeometry.measureTop > 0 && menuGeometry.measureTop < menuGeometry.viewportHeight,
  ),
])

/* ------------------------------------------------------------------------- */
/* F4 — placa (1) e cartão (6): o mesmo rótulo repetido                      */
/* ------------------------------------------------------------------------- */

currentStep = 'F4'

await closeSelect('quote-item-product')
const placaOptions = await searchOptions('quote-item-product', 'Placa')
await sleep(250)
await screenshot('19-seletor-produto-placa.png')
await closeSelect('quote-item-product')

const cartaoOptions = await searchOptions('quote-item-product', 'Cartao')
await sleep(250)
await screenshot('20-seletor-produto-cartao.png')
await closeSelect('quote-item-product')

const duplicateGroups = [
  {
    term: 'Letreiro',
    label: letreiroOptions[0]?.label ?? null,
    description: letreiroOptions[0]?.description ?? null,
    count: letreiroOptions.length,
    uniqueLabels: uniqueOf(letreiroOptions, 'label'),
    uniqueDescriptions: uniqueOf(letreiroOptions, 'description'),
    ids: letreiroOptions.map((option) => option.id),
  },
  {
    term: 'Cartao',
    label: cartaoOptions[0]?.label ?? null,
    description: cartaoOptions[0]?.description ?? null,
    count: cartaoOptions.length,
    uniqueLabels: uniqueOf(cartaoOptions, 'label'),
    uniqueDescriptions: uniqueOf(cartaoOptions, 'description'),
    ids: cartaoOptions.map((option) => option.id),
  },
  {
    term: 'Placa',
    label: placaOptions[0]?.label ?? null,
    description: placaOptions[0]?.description ?? null,
    count: placaOptions.length,
    uniqueLabels: uniqueOf(placaOptions, 'label'),
    uniqueDescriptions: uniqueOf(placaOptions, 'description'),
    ids: placaOptions.map((option) => option.id),
  },
]

record('F4', 'placa (1) e cartão (6): quantas opções se repetem na tela', [
  ok('a busca "Placa" devolveu 1 configuração', placaOptions.length, 1),
  ok('a busca "Cartao" devolveu 6 configurações', cartaoOptions.length, 6),
  ok('o cartão tem 6 opções com o mesmo rótulo', uniqueOf(cartaoOptions, 'label'), 1),
  ok('as 6 opções do cartão trazem a própria identificação (T16)', everyDescriptionHasOwnId(cartaoOptions), true),
  ok('as 6 descrições do cartão são distintas entre si', uniqueOf(cartaoOptions, 'description'), 6),
  ok(
    'o cartão não tem medida cadastrada e diz isso na opção',
    cartaoOptions.every((option) => (option.description ?? '').startsWith('sem medida cadastrada')),
    true,
  ),
  ok('a placa tem 1 configuração (sem repetição)', uniqueOf(placaOptions, 'label'), 1),
  ok('a placa traz a própria identificação (T16)', everyDescriptionHasOwnId(placaOptions), true),
])

/* ------------------------------------------------------------------------- */
/* F5 — "Ver detalhes" ficou só com a tabela de preço                        */
/* ------------------------------------------------------------------------- */

currentStep = 'F5'

await click('#quote-item-details-toggle')
const detailsReady = await waitUntil(`document.getElementById('quote-item-details') !== null`, { timeout: 15000 })
await sleep(400)

const detailsText = (await textOf('#quote-item-details')) ?? ''
const detailsHasWidth = await exists('#quote-item-details #quote-item-width')
const detailsHasHeight = await exists('#quote-item-details #quote-item-height')
const detailsTitle = await textOf('#quote-item-details .quote-form-section-title')
const measureStillVisible = await evaluate(`(() => {
  const el = document.getElementById(${q(MEASURE_ID)});
  if (el === null) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && document.getElementById('quote-item-form')?.contains(el) === true;
})()`)

await evaluate(`document.getElementById('quote-item-form')?.scrollIntoView({ block: 'start' }); true`)
await sleep(400)
await screenshot('21-formulario-com-detalhes.png')

const oldClassLeft = await countOf('.form-section-title')
const newClassCount = await countOf('.quote-form-section-title')

record('F5', '"Ver detalhes" tem só a tabela de preço; a medida segue no formulário', [
  okTrue('os detalhes abriram', detailsReady),
  ok('o título do painel é "Tabela de preço"', detailsTitle, 'Tabela de preço'),
  ok('o painel não tem mais o campo de largura', detailsHasWidth, false),
  ok('o painel não tem mais o campo de altura', detailsHasHeight, false),
  ok('o texto do painel não fala em medida', /medida/i.test(detailsText), false),
  okTrue('a medida continua visível com os detalhes abertos', measureStillVisible),
  // A classe do título foi renomeada na TAREFA 15 para `quote-form-section-title`.
  ok('nenhum nó usa a classe antiga `.form-section-title`', oldClassLeft, 0),
  okTrue('a tela usa a classe nova `.quote-form-section-title`', newClassCount > 0),
])

/* ------------------------------------------------------------------------- */
/* F6 — higiene: nenhuma escrita, nenhum erro de console                     */
/* ------------------------------------------------------------------------- */

currentStep = 'F6'

await sleep(600)

const after = counters()
const allowedConsole = [/favicon/i, /React DevTools/i, /Warning:/i, /Download the React DevTools/i]
const realConsoleErrors = consoleErrors.filter((entry) => !allowedConsole.some((rule) => rule.test(entry.text ?? '')))

record('F6', 'higiene da rodada de layout', [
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

const payload = {
  task: 'TAREFA-15',
  run: 'formulario',
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: VIEWPORT,
  measure: {
    id: MEASURE_ID,
    legend: measureLegend,
    geometry: measureGeometry,
    hints: measureHints,
    fields: { width: widthField, height: heightField },
  },
  menu: menuGeometry,
  optionTexts: { letreiro: letreiroOptions, placa: placaOptions, cartao: cartaoOptions },
  duplicateGroups,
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
}

writeFileSync(join(OUT_DIR, 't15-formulario.json'), `${JSON.stringify(payload, null, 2)}\n`)

console.log('\n=========== TAREFA 15 — medidas no formulário + seletor de produto ===========')
for (const step of findings) {
  const stepPassed = step.assertions.filter((assertion) => assertion.ok).length
  console.log(`${step.step} ${stepPassed}/${step.assertions.length} — ${step.title}`)
}
console.log(`cliques: ${clickCount} | chamadas de API: ${apiCalls.length} | escritas inesperadas: ${unexpectedWrites.length}`)
console.log(`TOTAL ${passed}/${totalAssertions} asserções — allOk=${failures.length === 0}`)
console.log(`evidência: ${join(OUT_DIR, 't15-formulario.json')}`)
console.log('=============================================================================')

// O WebSocket do DevTools mantém o laço de eventos vivo: encerra explicitamente.
try {
  socket.close()
} catch {
  /* já fechado */
}

process.exit(failures.length === 0 ? 0 : 1)

