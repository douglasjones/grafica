/**
 * GRAF-COM-B2-ORC-FIX-01 — verificação do 404 relatado e da entrada
 * **Orçamentos** no agrupador **Comercial**.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependências do projeto.
 * Regras do roteiro:
 *  - login real pela tela (única escrita: `POST /auth/login`);
 *  - a expectativa do orçamento consultado vem do banco DEV por SELECT
 *    (`mysql -N -B` dentro do container), nunca escrita à mão;
 *  - a verificação do menu é feita no DOM do shell autenticado, lendo o próprio
 *    `<a href="/orcamentos">` dentro do submenu de **Comercial**;
 *  - nada é criado, alterado ou descartado: qualquer requisição não-GET fora do
 *    login é contabilizada como violação (`unexpectedWrites`).
 *
 * Uso: `node gpros-fix01-qa.mjs`
 * Saída: `fix01-qa.json` + capturas numeradas nesta pasta.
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
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fix01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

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

/** Orçamento já existente no DEV — o roteiro não cria nenhum. */
const pickExistingQuote = () =>
  db(`
    SELECT q.id, q.status, cu.name, COUNT(qi.id)
    FROM quotes q
    LEFT JOIN customers cu ON cu.id = q.customer_id
    LEFT JOIN quote_items qi ON qi.quote_id = q.id
    GROUP BY q.id, q.status, cu.name
    ORDER BY q.id
    LIMIT 1
  `)[0]

/** Escopo e rota vigentes do orçamento (prova de que `route` segue NULL). */
const scopeRow = () =>
  db(`
    SELECT m.id, m.slug, IFNULL(m.route, '<NULL>'), m.level, parent.slug
    FROM modules m
    LEFT JOIN modules parent ON parent.id = m.parent_id
    WHERE m.slug = 'commercial.quotes'
    LIMIT 1
  `)[0]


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
const requests = []
const responses = []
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

listeners.push((message) => {
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ step: currentStep, text: message.params.entry.text })
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { requestId, request, type } = message.params
    const record = { step: currentStep, method: request.method, url: request.url, type }
    requestMap.set(requestId, record)
    requests.push(record)

    if (
      !['GET', 'OPTIONS', 'HEAD'].includes(request.method)
      && request.url.includes('/api/')
      && !request.url.includes('/auth/login')
    ) {
      unexpectedWrites.push(record)
    }
  }

  if (message.method === 'Network.responseReceived') {
    const { requestId, response, type } = message.params
    const record = requestMap.get(requestId)
    responses.push({
      step: currentStep,
      method: record?.method ?? 'unknown',
      url: response.url,
      status: response.status,
      type: type ?? record?.type ?? 'unknown',
    })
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
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))

  return name
}

const findings = []

function record(step, title, assertions) {
  findings.push({ step, title, assertions })
  const failed = assertions.filter((assertion) => !assertion.ok)

  console.log(`\n[${step}] ${title} — ${assertions.length - failed.length}/${assertions.length} OK`)

  failed.forEach((assertion) => {
    console.log(`  FALHOU: ${assertion.label} | atual=${JSON.stringify(assertion.actual)} esperado=${JSON.stringify(assertion.expected)}`)
  })
}

/* ---------------------------------------------------------------------------
 * F1 — o 404 relatado: URL malformada × URL real
 * ------------------------------------------------------------------------ */

const existingQuote = pickExistingQuote()
const scope = scopeRow()

currentStep = 'f1-404'

const fetchStatus = async (path) => {
  const response = await fetch(`${BASE_URL}${path}`, { redirect: 'manual', headers: { Accept: 'text/html' } })
  return response.status
}

/** URL exatamente como aparece no log do container (`**` literal no caminho). */
const malformed = '/orcamentos**?utm_source=chatgpt.com'
const malformedStatus = await fetchStatus(malformed)
const realStatus = await fetchStatus('/orcamentos?utm_source=chatgpt.com')
const plainStatus = await fetchStatus('/orcamentos')

record('F1', 'Causa do 404 — caminho com `**` versus rota real', [
  { label: 'URL malformada responde 404', ok: malformedStatus === 404, actual: malformedStatus, expected: 404 },
  { label: 'rota real com query responde 200', ok: realStatus === 200, actual: realStatus, expected: 200 },
  { label: 'rota real limpa responde 200', ok: plainStatus === 200, actual: plainStatus, expected: 200 },
  { label: 'escopo segue com route NULL (sem mudança de banco)', ok: scope[2] === '<NULL>', actual: scope[2], expected: '<NULL>' },
])

/* ---------------------------------------------------------------------------
 * Login real + F2/F3/F4 — menu, clique e destaque
 * ------------------------------------------------------------------------ */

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
  const submit = document.querySelector('form button[type="submit"]');
  submit.click();
  return true;
})()`)

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
const hasToken = await evaluate('!!localStorage.getItem("gpros_token")')

if (!loggedIn || !hasToken) {
  throw new Error(`Login real falhou (loggedIn=${loggedIn} hasToken=${hasToken})`)
}

await sleep(2000)

/* F2 — leitura do menu Comercial no DOM do shell. */
currentStep = 'f2-menu'

/**
 * O submenu só existe no DOM com o agrupador expandido (`Sidebar`: `isOpen`),
 * então a leitura começa pelo próprio agrupador — o mesmo caminho do usuário.
 */
const groupToggle = await evaluate(`(() => {
  const buttons = Array.from(document.querySelectorAll('#app-sidebar button'));
  const button = buttons.find(
    (candidate) => candidate.textContent.replace(/\\s+/g, ' ').trim() === 'Comercial',
  );

  if (!button) return { found: false };

  const before = button.getAttribute('aria-expanded');
  button.scrollIntoView({ block: 'center' });
  if (before !== 'true') button.click();

  return { found: true, expandedBeforeClick: before };
})()`)

await sleep(500)

const menuRead = await evaluate(`(() => {
  const sidebar = document.querySelector('#app-sidebar');
  if (!sidebar) return { sidebar: false };

  const links = Array.from(sidebar.querySelectorAll('a[href]')).map((anchor) => ({
    name: anchor.textContent.replace(/\\s+/g, ' ').trim(),
    href: anchor.getAttribute('href'),
    current: anchor.getAttribute('aria-current'),
  }));

  const quotesLink = sidebar.querySelector('a[href="/orcamentos"]');
  const submenu = quotesLink ? quotesLink.closest('ul') : null;
  const groupLi = submenu ? submenu.closest('li') : null;
  const groupButton = groupLi ? groupLi.querySelector('button') : null;

  return {
    sidebar: true,
    links,
    hasQuotesLink: quotesLink !== null,
    quotesLabel: quotesLink ? quotesLink.textContent.replace(/\\s+/g, ' ').trim() : null,
    groupName: groupButton ? groupButton.textContent.replace(/\\s+/g, ' ').trim() : null,
    groupExpanded: groupButton ? groupButton.getAttribute('aria-expanded') : null,
    submenuItems: submenu
      ? Array.from(submenu.children).map((li) => li.textContent.replace(/\\s+/g, ' ').trim())
      : [],
  };
})()`)

menuRead.toggle = groupToggle

const menuScreenshot = await screenshot('01-menu-comercial.png')

record('F2', 'Orçamentos no submenu de Comercial', [
  { label: 'agrupador Comercial encontrado', ok: groupToggle.found === true, actual: groupToggle.found, expected: true },
  { label: 'submenu aberto para leitura', ok: menuRead.groupExpanded === 'true', actual: { antes: groupToggle.expandedBeforeClick, depois: menuRead.groupExpanded }, expected: 'true' },
  { label: 'barra lateral presente', ok: menuRead.sidebar === true, actual: menuRead.sidebar, expected: true },
  { label: 'link /orcamentos existe no menu', ok: menuRead.hasQuotesLink === true, actual: menuRead.hasQuotesLink, expected: true },
  { label: 'rótulo "Orçamentos"', ok: menuRead.quotesLabel === 'Orçamentos', actual: menuRead.quotesLabel, expected: 'Orçamentos' },
  { label: 'hospedado em Comercial', ok: menuRead.groupName === 'Comercial', actual: menuRead.groupName, expected: 'Comercial' },
  { label: 'entrada única (sem duplicidade)', ok: menuRead.links.filter((link) => link.href === '/orcamentos').length === 1, actual: menuRead.links.filter((link) => link.href === '/orcamentos').length, expected: 1 },
  { label: 'demais itens preservados', ok: menuRead.submenuItems.some((item) => item.includes('Clientes')) && menuRead.submenuItems.some((item) => item.includes('Catálogo')), actual: menuRead.submenuItems, expected: 'Clientes + Catálogo + Orçamentos' },
])

/* F3 — clique real no item de menu (navegação SPA). */
currentStep = 'f3-clique'

await evaluate(`(() => { window.__qaWitness = 'fix01'; return true; })()`)
await evaluate(`(() => {
  const link = document.querySelector('#app-sidebar a[href="/orcamentos"]');
  if (!link) throw new Error('link de menu ausente');
  link.scrollIntoView({ block: 'center' });
  link.click();
  return true;
})()`)

const navigatedByMenu = await waitUntil('location.pathname === "/orcamentos"', { timeout: 30000 })
const pageReady = await waitUntil('!!document.querySelector("#quote-open-submit")', { timeout: 30000 })
await sleep(1200)

const clickState = await evaluate(`(() => {
  const quoteLink = document.querySelector('#app-sidebar a[href="/orcamentos"]');
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
  };

  return {
    pathname: location.pathname,
    sameDocument: window.__qaWitness === 'fix01',
    notFound: document.body.innerText.includes('This page could not be found'),
    heading: text('h1'),
    breadcrumb: text('#quote-breadcrumb') || text('[class*="breadcrumb"]'),
    lookupInput: !!document.querySelector('#quote-lookup-input'),
    openButton: !!document.querySelector('#quote-open-submit'),
    currentLink: quoteLink ? quoteLink.getAttribute('aria-current') : null,
  };
})()`)

clickState.navigatedByMenu = navigatedByMenu
clickState.pageReady = pageReady

const menuScreenshot2 = await screenshot('02-orcamentos-pelo-menu.png')

record('F3', 'Clique no menu abre a tela (navegação de cliente)', [
  { label: 'pathname /orcamentos', ok: clickState.pathname === '/orcamentos', actual: clickState.pathname, expected: '/orcamentos' },
  { label: 'sem recarga completa (estado preservado)', ok: clickState.sameDocument === true, actual: clickState.sameDocument, expected: true },
  { label: 'nenhum not-found renderizado', ok: clickState.notFound === false, actual: clickState.notFound, expected: false },
  { label: 'formulário de entrada visível', ok: clickState.openButton === true, actual: clickState.openButton, expected: true },
  { label: 'consulta de orçamento disponível', ok: clickState.lookupInput === true, actual: clickState.lookupInput, expected: true },
  { label: 'item destacado (aria-current=page)', ok: clickState.currentLink === 'page', actual: clickState.currentLink, expected: 'page' },
  { label: 'trilha "Comercial / Orçamentos"', ok: String(clickState.breadcrumb || '').includes('Orçamentos'), actual: clickState.breadcrumb, expected: 'Comercial / Orçamentos' },
])

/* F4 — URL direta na mesma sessão autenticada. */
currentStep = 'f4-url-direta'

await navigate('/orcamentos', '!!document.querySelector("#quote-open-submit")', { settle: 1200 })

const directState = await evaluate(`(() => {
  const heading = document.querySelector('h1');
  return {
    pathname: location.pathname,
    openButton: !!document.querySelector('#quote-open-submit'),
    heading: heading ? heading.textContent.replace(/\\s+/g, ' ').trim() : null,
  };
})()`)

const directDocument = responses
  .filter((entry) => entry.type === 'Document' && entry.url.includes('/orcamentos'))
  .slice(-1)[0]
const directStatus = directDocument?.status ?? null

const directScreenshot = await screenshot('03-url-direta.png')

record('F4', 'Acesso pela URL direta', [
  { label: 'documento /orcamentos responde 200', ok: directStatus === 200, actual: directStatus, expected: 200 },
  { label: 'formulário de entrada visível', ok: directState.openButton === true, actual: directState.openButton, expected: true },
  { label: 'título da página', ok: directState.heading === 'Orçamentos', actual: directState.heading, expected: 'Orçamentos' },
])

/* F5 — consulta do orçamento existente (somente GET). */
currentStep = 'f5-consulta'

const quoteId = existingQuote[0]

await evaluate(`(() => {
  const input = document.querySelector('#quote-lookup-input');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  setter.call(input, ${JSON.stringify(quoteId)});
  input.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('#quote-lookup-submit').click();
  return true;
})()`)

const panelReady = await waitUntil('!!document.querySelector("#quote-panel-title")', { timeout: 30000 })
await sleep(1000)

const panel = await evaluate(`(() => {
  const text = (selector) => {
    const el = document.querySelector(selector);
    return el === null ? null : el.textContent.replace(/\\s+/g, ' ').trim();
  };

  return {
    panelTitle: text('#quote-panel-title'),
    internalId: text('#quote-internal-id'),
    status: text('#quote-status'),
    customer: text('#quote-fact-customer'),
    total: text('#quote-total'),
    count: text('#quote-item-count'),
    error: text('#quote-error') || text('#quote-lookup-error'),
  };
})()`)

const quoteGetStatus = responses
  .filter((entry) => entry.method === 'GET' && /\/api\/v1\/commercial\/quotes\/\d+$/.test(entry.url))
  .slice(-1)[0]?.status ?? null

const panelScreenshot = await screenshot('04-orcamento-consultado.png')

record('F5', `Consulta do orçamento existente #${quoteId}`, [
  { label: 'painel do orçamento aberto', ok: panelReady === true, actual: panelReady, expected: true },
  { label: 'GET do orçamento responde 200', ok: quoteGetStatus === 200, actual: quoteGetStatus, expected: 200 },
  { label: 'identificador exibido = esperado', ok: panel.internalId === String(quoteId), actual: panel.internalId, expected: String(quoteId) },
  { label: 'cliente exibido = banco', ok: panel.customer === existingQuote[2], actual: panel.customer, expected: existingQuote[2] },
  { label: 'sem erro na tela', ok: panel.error === null, actual: panel.error, expected: null },
])

/* ---------------------------------------------------------------------------
 * F6 — contenção: nenhuma escrita de negócio, nenhum erro inesperado
 * ------------------------------------------------------------------------ */

const apiResponses = responses.filter((entry) => entry.url.includes('/api/'))
const notFoundApi = apiResponses.filter((entry) => entry.status === 404)

record('F6', 'Contenção da rodada (somente leitura)', [
  { label: 'nenhuma escrita de negócio', ok: unexpectedWrites.length === 0, actual: unexpectedWrites, expected: [] },
  { label: 'nenhum 404 em API', ok: notFoundApi.length === 0, actual: notFoundApi.map((entry) => entry.url), expected: 'sem 404 de API' },
  { label: 'nenhum erro de console', ok: consoleErrors.length === 0, actual: consoleErrors, expected: [] },
])

/* ---------------------------------------------------------------------------
 * Resultado
 * ------------------------------------------------------------------------ */

const allAssertions = findings.flatMap((finding) => finding.assertions)
const failed = allAssertions.filter((assertion) => !assertion.ok)

const summary = {
  spec: 'GRAF-COM-B2-ORC-FIX-01',
  baseUrl: BASE_URL,
  generatedAt: new Date().toISOString(),
  cause404: {
    malformedUrl: malformed,
    malformedStatus,
    realUrlWithQueryStatus: realStatus,
    plainUrlStatus: plainStatus,
  },
  scope: { id: scope[0], slug: scope[1], route: scope[2], level: scope[3], parent: scope[4] },
  menu: menuRead,
  click: clickState,
  direct: { ...directState, documentStatus: directStatus },
  quote: {
    id: quoteId,
    expectedCustomer: existingQuote[2],
    expectedStatus: existingQuote[1],
    expectedItems: Number(existingQuote[3]),
    getStatus: quoteGetStatus,
    panel,
  },
  consoleErrors,
  unexpectedWrites,
  apiResponses,
  findings,
  totals: { assertions: allAssertions.length, failed: failed.length },
  screenshots: [menuScreenshot, menuScreenshot2, directScreenshot, panelScreenshot],
}

writeFileSync(join(OUT_DIR, 'fix01-qa.json'), `${JSON.stringify(summary, null, 2)}\n`)

console.log('\n--- Resumo ---')
console.log(JSON.stringify({
  malformedStatus,
  realStatus,
  plainStatus,
  quotesMenu: menuRead.quotesLabel,
  group: menuRead.groupName,
  submenu: menuRead.submenuItems,
  clickPath: clickState.pathname,
  sameDocument: clickState.sameDocument,
  directStatus,
  quote: { id: quoteId, getStatus: quoteGetStatus, customer: panel.customer },
  unexpectedWrites: unexpectedWrites.length,
  consoleErrors: consoleErrors.length,
  assertions: allAssertions.length,
  failed: failed.length,
}, null, 2))

socket.close()
chrome.kill()

process.exit(failed.length === 0 ? 0 : 1)
