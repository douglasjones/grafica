/**
 * GRAF-COM-B2-ORC-FIX-02 — verificação pontual de que o item **Orçamentos** do
 * menu Comercial vem da API (`GET /api/v1/me/modules`) e de que o orçamento #1
 * continua abrindo na tela.
 *
 * Escopo mínimo (SPEC: leitura pontual, sem auditoria):
 *  - login real pela tela;
 *  - o menu lateral publica **um único** link para `/orcamentos`, dentro da
 *    subárvore de **Comercial** (prova de que não há injeção local duplicando);
 *  - a consulta do orçamento #1 pela tela devolve o **total do banco DEV**,
 *    lido por `SELECT` (a expectativa não é escrita à mão);
 *  - nenhuma escrita de negócio: só `POST /auth/login` e `GET`s.
 *
 * Uso: `node gpros-orcfix02-qa.mjs` → `orcfix02-qa.json` + capturas.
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
const PORT = 9351
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-orcfix02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/** Leitura do banco DEV (somente SELECT; a guarda aborta qualquer outra coisa). */
function db(sql) {
  if (!/^\s*SELECT/i.test(sql)) throw new Error(`Consulta não permitida: ${sql}`)

  const result = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, 'sh', '-lc', `mysql -uroot -p"$MYSQL_ROOT_PASSWORD" ${DATABASE} -N -B`],
    { input: sql, encoding: 'utf8' },
  )

  if (result.status !== 0) throw new Error(`Falha na consulta: ${result.stderr || 'sem detalhe'}`)

  return result.stdout.trim()
}

/* Total oficial do orçamento #1 — expectativa externa da tela. */
const [quoteTotal, quoteStatus] = db('SELECT total, status FROM quotes WHERE id = 1;').split('\t')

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

const socket = new WebSocket(await waitForDevtools())
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})

let messageId = 0
const pending = new Map()
let currentStep = 'boot'
const consoleErrors = []
const unexpectedWrites = []
const httpErrors = []
const requestMap = new Map()

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    message.error
      ? entry.reject(new Error(message.error.message))
      : entry.resolve(message.result)
    return
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request } = message.params
    const safe = ['GET', 'OPTIONS', 'HEAD'].includes(request.method)

    requestMap.set(requestId, { step: currentStep, method: request.method, url: request.url })

    if (!safe && !request.url.includes('/auth/login')) {
      unexpectedWrites.push({ step: currentStep, method: request.method, url: request.url })
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response } = message.params
    const record = requestMap.get(requestId)

    if (response.status >= 400) {
      httpErrors.push({
        step: record?.step ?? currentStep,
        method: record?.method ?? 'unknown',
        url: response.url,
        status: response.status,
      })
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

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)

  if (result.exceptionDetails) {
    throw new Error(`Falha ao avaliar: ${result.exceptionDetails.text} :: ${expression.slice(0, 140)}`)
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
  if (ready && !(await waitUntil(ready))) throw new Error(`Tela não ficou pronta em ${path}`)
  await sleep(settle)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
}

async function fill(selector, value) {
  return evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error('campo ausente: ' + ${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value;
  })()`)
}

const findings = []

function record(step, title, assertions) {
  const failed = assertions.filter((assertion) => !assertion.ok)
  findings.push({ step, title, assertions })
  console.log(`\n[${step}] ${title} — ${assertions.length - failed.length}/${assertions.length} OK`)
  failed.forEach((item) => console.log(`  FALHOU: ${item.label} | atual=${JSON.stringify(item.actual)} esperado=${JSON.stringify(item.expected)}`))
}

try {
  await send('Page.enable', {}, sessionId)
  await send('Runtime.enable', {}, sessionId)
  await send('Network.enable', {}, sessionId)
  await send('Log.enable', {}, sessionId)
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId)

  /* --- V1: login real e menu publicado pela API ------------------------ */
  currentStep = 'v1-menu'
  await navigate('/login', '!!document.querySelector("#email")', { settle: 800 })
  await fill('#email', email)
  await fill('#password', password)
  await evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')
  const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
  if (!loggedIn) throw new Error('Login real falhou')
  await sleep(2500)

  /* O submenu só existe no DOM quando o grupo está aberto. */
  const hasGroup = await evaluate(`(() => {
    const button = Array.from(document.querySelectorAll('nav button')).find(
      (item) => (item.textContent || '').replace(/\\s+/g, ' ').trim() === 'Comercial',
    );
    if (!button) return false;
    if (button.getAttribute('aria-expanded') !== 'true') button.click();
    return true;
  })()`)
  await sleep(700)
  const expanded = await evaluate(`(() => {
    const button = Array.from(document.querySelectorAll('nav button')).find(
      (item) => (item.textContent || '').replace(/\\s+/g, ' ').trim() === 'Comercial',
    );
    return button ? button.getAttribute('aria-expanded') : null;
  })()`)

  const menu = await evaluate(`(() => {
    const links = Array.from(document.querySelectorAll('nav a[href]'));
    const quotes = links.filter((link) => link.getAttribute('href') === '/orcamentos');
    const byText = links.filter((link) => (link.textContent || '').trim() === 'Orçamentos');
    const link = quotes[0] ?? null;
    const submenu = link ? link.closest('ul[id^="menu-sub-"]') : null;
    const group = submenu ? submenu.parentElement.querySelector('button span[class*="name"]') : null;

    return {
      quotesLinks: quotes.length,
      byTextLinks: byText.length,
      text: link ? link.textContent.replace(/\\s+/g, ' ').trim() : null,
      inSubmenu: submenu !== null,
      groupName: group ? group.textContent.replace(/\\s+/g, ' ').trim() : null,
    };
  })()`)

  record('v1', 'menu Comercial publica Orçamentos (sem injeção local)', [
    { label: 'grupo Comercial presente', ok: hasGroup === true, actual: hasGroup, expected: true },
    { label: 'grupo Comercial expandido', ok: expanded === 'true', actual: expanded, expected: 'true' },
    { label: 'um único link /orcamentos', ok: menu.quotesLinks === 1, actual: menu.quotesLinks, expected: 1 },
    { label: 'um único rótulo Orçamentos', ok: menu.byTextLinks === 1, actual: menu.byTextLinks, expected: 1 },
    { label: 'rótulo do item', ok: menu.text === 'Orçamentos', actual: menu.text, expected: 'Orçamentos' },
    { label: 'item dentro de submenu', ok: menu.inSubmenu === true, actual: menu.inSubmenu, expected: true },
    { label: 'grupo Comercial', ok: menu.groupName === 'Comercial', actual: menu.groupName, expected: 'Comercial' },
  ])
  await screenshot('01-menu-comercial.png')

  /* --- V2: orçamento #1 aberto pela tela ------------------------------- */
  currentStep = 'v2-quote'
  await navigate('/orcamentos', '!!document.querySelector("#quote-lookup-input")', { settle: 1200 })
  await fill('#quote-lookup-input', '1')
  await evaluate('document.querySelector("#quote-lookup-form").requestSubmit()')
  const opened = await waitUntil('!!document.querySelector("#quote-panel")', { timeout: 30000 })
  await sleep(1000)

  const panel = await evaluate(`(() => {
    const text = (selector) => {
      const el = document.querySelector(selector);
      return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
    };

    return {
      title: text('#quote-panel-title'),
      status: text('#quote-status'),
      total: text('#quote-total'),
      lookupError: text('#quote-lookup-error'),
    };
  })()`)

  const totalDigits = (value) => (value ?? '').replace(/[^0-9,.-]/g, '').replace(/\./g, '').replace(',', '.')

  record('v2', 'orçamento #1 abre na tela com o total do banco', [
    { label: 'painel aberto', ok: opened === true, actual: opened, expected: true },
    { label: 'título do orçamento', ok: panel.title === 'Orçamento #1', actual: panel.title, expected: 'Orçamento #1' },
    { label: 'sem erro de consulta', ok: panel.lookupError === null, actual: panel.lookupError, expected: null },
    { label: 'situação', ok: (panel.status ?? '').includes('Rascunho'), actual: panel.status, expected: 'contém Rascunho' },
    { label: 'total igual ao banco', ok: Number(totalDigits(panel.total)) === Number(quoteTotal), actual: totalDigits(panel.total), expected: Number(quoteTotal) },
  ])
  await screenshot('02-orcamento-1.png')

  /* --- V3: nenhuma escrita de negócio ---------------------------------- */
  currentStep = 'v3-higiene'
  record('v3', 'somente leitura', [
    { label: 'nenhuma escrita inesperada', ok: unexpectedWrites.length === 0, actual: unexpectedWrites, expected: [] },
    { label: 'sem resposta HTTP de erro', ok: httpErrors.length === 0, actual: httpErrors, expected: [] },
    { label: 'sem erro de console', ok: consoleErrors.length === 0, actual: consoleErrors, expected: [] },
  ])
} finally {
  const failed = findings.flatMap((item) => item.assertions.filter((assertion) => !assertion.ok))
  const payload = {
    spec: 'GRAF-COM-B2-ORC-FIX-02',
    generatedAt: new Date().toISOString(),
    expectation: { quoteId: 1, total: quoteTotal, status: quoteStatus },
    findings,
    unexpectedWrites,
    httpErrors,
    consoleErrors,
    totals: {
      checks: findings.length,
      assertions: findings.reduce((sum, item) => sum + item.assertions.length, 0),
      failures: failed.length,
    },
  }

  writeFileSync(join(OUT_DIR, 'orcfix02-qa.json'), JSON.stringify(payload, null, 2))
  console.log(`\nRESUMO: ${payload.totals.checks} verificações · ${payload.totals.assertions} asserções · ${payload.totals.failures} falhas`)

  socket.close()
  chrome.kill('SIGKILL')
  process.exit(failed.length === 0 ? 0 : 1)
}
