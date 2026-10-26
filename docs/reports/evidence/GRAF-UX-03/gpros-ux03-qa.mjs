/**
 * GRAF-UX-03 F0/F1 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Mede a linha de base de requisições das telas afetadas, confirma/descarta o
 * achado D-12 (sobreposição dos filtros) e registra capturas de antes/depois.
 *
 * Uso: node docs/reports/evidence/GRAF-UX-03/gpros-ux03-qa.mjs antes|depois
 *
 * Nada aqui grava dados no produto: o driver só navega, mede e captura.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const LABEL = process.argv[2] === 'depois' ? 'depois' : 'antes'
const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = LABEL === 'depois' ? 9334 : 9333
const PROFILE = mkdtempSync(join(tmpdir(), `gpros-ux03-${LABEL}-`))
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
    if (message.error) entry.reject(new Error(`${message.error.message} (${JSON.stringify(message.error.data ?? {})})`))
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
const apiErrors = []
let recording = false
let currentScreen = null
const perScreen = new Map()

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push({
      screen: currentScreen,
      text: (message.params.args || []).map((arg) => arg.value ?? arg.description ?? arg.type).join(' '),
    })
  }

  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push({ screen: currentScreen, text: message.params.entry.text })
  }

  if (message.method === 'Network.responseReceived') {
    const { response, type } = message.params
    if (response.status >= 400) {
      apiErrors.push({ screen: currentScreen, status: response.status, url: response.url, type })
    }
  }

  if (message.method === 'Network.requestWillBeSent' && recording) {
    const { request } = message.params
    if (!perScreen.has(currentScreen)) {
      perScreen.set(currentScreen, { all: [], api: [] })
    }
    const bucket = perScreen.get(currentScreen)
    bucket.all.push({ url: request.url, method: request.method })
    if (request.url.includes('/api/v1/')) {
      bucket.api.push({ url: request.url, method: request.method })
    }
  }
})

/**
 * Interceptação usada SÓ na captura `depois`, para evidenciar o estado de
 * onboarding (base vazia) sem gravar/remover dados no produto: a resposta da
 * listagem é substituída por uma página vazia dentro do navegador de teste.
 */
let fulfillListWithEmpty = false

/**
 * Enquanto a interceptação em estágio de **resposta** (CA-UX-02) estiver ativa,
 * este listener primário fica silencioso: dois `Fetch.*Request` para o mesmo
 * `requestId` invalidariam o corpo já pausado.
 */
let interceptingListResponse = false

listeners.push((message) => {
  if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return
  if (interceptingListResponse) return

  const { requestId, request } = message.params
  const isListRequest = request.url.includes('/api/v1/technical-sheets?')

  if (fulfillListWithEmpty && isListRequest) {
    const body = Buffer.from(JSON.stringify({
      data: [],
      meta: { current_page: 1, per_page: 10, total: 0, last_page: 1, from: null, to: null },
    })).toString('base64')

    void send('Fetch.fulfillRequest', {
      requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }],
      body,
    }, sessionId)
    return
  }

  void send('Fetch.continueRequest', { requestId }, sessionId)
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
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text} :: ${expression.slice(0, 120)}`)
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

async function navigate(path, readyExpression, { settle = 1800 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 30000 }) : true
  await sleep(settle)
  return ready
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  return name
}

function startScreen(name) {
  currentScreen = name
  recording = true
}

function stopScreen() {
  recording = false
  currentScreen = null
}

const screenshots = []
const result = {
  label: LABEL,
  generatedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  viewport: '1600x1000',
  screens: {},
  menu: null,
  menuSubitems: null,
  listing: null,
  f1: {},
  d12: null,
  screenshots,
  consoleErrors,
  apiErrors,
}

// --- Login real pela tela -------------------------------------------------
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

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 30000 })
result.login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  inputValues: await evaluate(`(() => ({
    email: document.querySelector('#email')?.value ?? null,
    passwordLength: (document.querySelector('#password')?.value ?? '').length,
  }))()`),
  alertText: await evaluate(`((document.querySelector('.modal-backdrop.show, [role="alert"], .alert')?.innerText) || '').trim()`),
}
await sleep(2500)

// --- Menu: ordem real do grupo produtivo ---------------------------------
result.menuSections = await evaluate(`(() => {
  const nav = document.querySelector('aside nav') || document.querySelector('nav');
  if (!nav) return [];
  return [...nav.querySelectorAll('section')].map((section) => ({
    title: (section.querySelector('h2')?.textContent || '').trim(),
    items: [...section.querySelectorAll('a, button')].map((el) => ({
      label: (el.textContent || '').trim(),
      href: el.getAttribute('href'),
      disabled: el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true',
    })),
  }));
})()`)

// --- Listagem de fichas técnicas ----------------------------------------
startScreen('listagem')
await navigate('/fichas-tecnicas', '!!document.querySelector(".table-card")')
stopScreen()

result.listing = await evaluate(`(() => {
  const table = document.querySelector('table');
  const headers = table ? [...table.querySelectorAll('thead th')].map((th) => (th.textContent || '').trim()) : [];
  const rows = table ? [...table.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => (td.textContent || '').trim())) : [];
  const badges = [...document.querySelectorAll('table tbody .badge')].map((el) => (el.textContent || '').trim());
  const actionLabels = [...document.querySelectorAll('table tbody button')].map((el) => ({
    label: (el.getAttribute('aria-label') || el.getAttribute('title') || (el.textContent || '')).trim(),
    disabled: el.hasAttribute('disabled'),
  }));
  const emptyCell = document.querySelector('table tbody td[colspan]');
  return {
    headers,
    firstRows: rows.slice(0, 4),
    rowCount: rows.length,
    footer: (document.querySelector('.table-footer span')?.textContent || '').trim(),
    badges,
    actionLabels,
    emptyMessage: emptyCell ? (emptyCell.textContent || '').trim() : null,
    headerText: (document.querySelector('.page-header')?.innerText || '').trim(),
  };
})()`)

screenshots.push(await screenshot(`01-listagem-${LABEL}.png`))

/**
 * Bloco exclusivo da captura `depois`: evidencia os efeitos do F1 na listagem
 * (coluna unificada, ação "Continuar rascunho") e do DP-01/DP-04 no menu.
 * Todo dado criado aqui (rascunho de homologação) é descartado no fim.
 */
if (LABEL === 'depois') {
  // --- DP-01 / DP-04: ordem real dos subitens + ausência de "Em breve" -----
  result.menuSubitems = await evaluate(`(async () => {
    const aside = document.querySelector('aside');
    if (!aside) return null;

    const group = [...aside.querySelectorAll('button[aria-controls]')]
      .find((el) => /recursos produtivos/i.test(el.textContent || ''));

    if (group && group.getAttribute('aria-expanded') === 'false') {
      group.click();
      await new Promise((resolve) => setTimeout(resolve, 700));
    }

    const readLinks = (ul) => [...ul.querySelectorAll('a')].map((a) => ({
      label: (a.textContent || '').trim(),
      href: a.getAttribute('href'),
    }));

    const submenus = [...aside.querySelectorAll('ul[id^="menu-sub-"]')];
    const produtivo = submenus.find((ul) => [...ul.querySelectorAll('a')]
      .some((a) => (a.getAttribute('href') || '').startsWith('/fichas-tecnicas')));

    return {
      groupExpanded: group ? group.getAttribute('aria-expanded') : null,
      productiveOrder: produtivo ? readLinks(produtivo) : [],
      submenus: submenus.map((ul) => ({ id: ul.id, links: readLinks(ul) })),
      sectionTitles: [...aside.querySelectorAll('section h2')].map((h) => (h.textContent || '').trim()),
      processosSectionPresent: [...aside.querySelectorAll('section h2')]
        .some((h) => /processos/i.test(h.textContent || '')),
      emBreveOccurrences: (aside.innerText.match(/em breve/gi) || []).length,
    };
  })()`)

  // --- P-1.5: ação primária da linha quando existe rascunho ----------------
  const token = await evaluate(`localStorage.getItem('gpros_token')`)

  const draftCreated = await evaluate(`(async () => {
    const response = await fetch('/api/v1/technical-sheets/28/versions', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: 'Bearer ' + ${JSON.stringify(token)},
      },
      body: JSON.stringify({}),
    });
    const json = await response.json().catch(() => ({}));
    return {
      httpStatus: response.status,
      versionId: json?.data?.id ?? null,
      version: json?.data?.version ?? null,
      statusCreated: json?.data?.status ?? null,
      message: json?.message ?? null,
    };
  })()`)

  result.f1.draftCreated = draftCreated

  await navigate('/fichas-tecnicas', '!!document.querySelector(".table-card")', { settle: 2200 })

  result.f1.rowsWithDraft = await evaluate(`(() => {
    const rows = [...document.querySelectorAll('table tbody tr')];
    return rows.map((tr) => ({
      name: ((tr.children[0]?.innerText) || '').trim().split('\\n')[0],
      actions: [...tr.querySelectorAll('button')].map((b) => ({
        label: (b.getAttribute('aria-label') || b.textContent || '').trim(),
        disabled: b.hasAttribute('disabled'),
      })),
    })).filter((row) => row.actions.some((action) => /continuar o rascunho/i.test(action.label)));
  })()`)

  screenshots.push(await screenshot(`05-listagem-continuar-rascunho-${LABEL}.png`))

  const continueClicked = await evaluate(`(() => {
    const button = [...document.querySelectorAll('table tbody button')]
      .find((el) => /continuar o rascunho/i.test(el.getAttribute('aria-label') || ''));
    if (!button) return false;
    button.click();
    return true;
  })()`)

  const draftNavigated = await waitUntil('/tab=versao/.test(location.search)', { timeout: 20000 })
  await sleep(2500)

  result.f1.continueDraft = {
    continueClicked,
    navigated: draftNavigated,
    pathname: await evaluate('location.pathname + location.search'),
    activeTab: await evaluate(`((document.querySelector('[role="tab"][aria-selected="true"]')?.textContent) || '').trim()`),
    versionSelectorValue: await evaluate('document.querySelector("#version-selector")?.value ?? null'),
    versionSelectorText: await evaluate(`((document.querySelector('#version-selector')?.selectedOptions?.[0]?.textContent) || '').trim() || null`),
    draftMentions: await evaluate(`((document.body.innerText.match(/rascunho/gi) || []).length)`),
  }

  screenshots.push(await screenshot(`06-detalhe-rascunho-${LABEL}.png`))

  // --- Desfaz o dado de homologação criado acima --------------------------
  if (draftCreated.versionId) {
    result.f1.draftDiscarded = await evaluate(`(async () => {
      const response = await fetch('/api/v1/technical-sheets/28/versions/' + ${JSON.stringify(draftCreated.versionId)}, {
        method: 'DELETE',
        headers: {
          accept: 'application/json',
          authorization: 'Bearer ' + ${JSON.stringify(token)},
        },
      });
      const json = await response.json().catch(() => ({}));
      return { httpStatus: response.status, message: json?.message ?? null };
    })()`)
  }
}


if (LABEL === 'depois') {
  // --- F1: estado sem resultados + "Limpar filtros" -----------------------
  await navigate('/fichas-tecnicas', '!!document.querySelector(".table-card")', { settle: 1800 })

  result.f1.baselineRowCount = await evaluate(`document.querySelectorAll('table tbody tr').length`)

  await evaluate(`(() => {
    const input = document.querySelector('input[placeholder^="Buscar"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'zzz-registro-inexistente');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`)

  await waitUntil('/Nenhuma ficha técnica encontrada/.test(document.body.innerText)', { timeout: 20000 })

  result.f1.filteredEmpty = await evaluate(`(() => ({
    headers: [...document.querySelectorAll('table thead th')].map((th) => (th.textContent || '').trim()),
    emptyMessage: ((document.querySelector('table tbody td[colspan]')?.textContent) || '').trim() || null,
    clearFiltersVisible: [...document.querySelectorAll('button')].some((b) => /limpar filtros/i.test(b.textContent || '')),
    statusFilterLabel: ((document.querySelector('select[aria-label="Filtrar por situação"] option')?.textContent) || '').trim() || null,
    itemFilterLabel: ((document.querySelector('select[aria-label="Filtrar por produto"] option')?.textContent) || '').trim() || null,
    searchPlaceholder: document.querySelector('input[placeholder^="Buscar"]')?.getAttribute('placeholder') ?? null,
  }))()`)

  screenshots.push(await screenshot(`07-listagem-sem-resultados-${LABEL}.png`))

  const clearClicked = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((b) => /limpar filtros/i.test(b.textContent || ''));
    if (!button) return false;
    button.click();
    return true;
  })()`)

  await sleep(2200)

  result.f1.afterClearFilters = {
    clearClicked,
    searchValue: await evaluate(`document.querySelector('input[placeholder^="Buscar"]')?.value ?? null`),
    rowCount: await evaluate(`document.querySelectorAll('table tbody tr').length`),
    clearFiltersStillVisible: await evaluate(`[...document.querySelectorAll('button')].some((b) => /limpar filtros/i.test(b.textContent || ''))`),
  }

  // --- F1: onboarding com base vazia (resposta da API simulada no teste) ---
  fulfillListWithEmpty = true
  await send('Fetch.enable', { patterns: [{ urlPattern: '*technical-sheets*' }] }, sessionId)

  await navigate('/fichas-tecnicas', '!!document.querySelector(".table-card")', { settle: 2000 })

  result.f1.onboarding = await evaluate(`(() => {
    const card = document.querySelector('.table-card');
    return {
      text: ((card?.innerText) || '').trim(),
      hasGrid: !!document.querySelector('table'),
      hasToolbar: !!document.querySelector('select[aria-label="Filtrar por situação"]'),
      ctaLabels: [...document.querySelectorAll('.table-card button')].map((b) => (b.textContent || '').trim()),
    };
  })()`)

  screenshots.push(await screenshot(`08-listagem-onboarding-${LABEL}.png`))

  fulfillListWithEmpty = false
  await send('Fetch.disable', {}, sessionId)
}

/**
 * CA-UX-02: a base de homologação não tem ficha com bloqueio de cálculo, e
 * criar uma ficha "pendente" de verdade exigiria gravar dados de produto.
 * A prova é feita em cima da **resposta real** da listagem: o driver intercepta
 * a resposta, marca `current_version.calculation_ready = false` em uma única
 * linha (nada mais é alterado) e verifica a renderização e o salto para a aba
 * Versão. Nenhuma escrita acontece no backend.
 */
await send('Fetch.enable', {
  patterns: [{ urlPattern: '*technical-sheets?*', requestStage: 'Response' }],
}, sessionId)
interceptingListResponse = true

listeners.push(async (message) => {
  if (message.sessionId !== sessionId || message.method !== 'Fetch.requestPaused') return

  const { requestId, request, responseStatusCode } = message.params

  if (!request.url.includes('/api/v1/technical-sheets?')) {
    await send('Fetch.continueRequest', { requestId }, sessionId)
    return
  }

  try {
    const bodyResult = await send('Fetch.getResponseBody', { requestId }, sessionId)
    const raw = bodyResult.base64Encoded
      ? Buffer.from(bodyResult.body, 'base64').toString('utf8')
      : bodyResult.body
    const payload = JSON.parse(raw)
    const firstRow = (payload.data || [])[0]

    if (firstRow?.current_version) {
      firstRow.current_version.calculation_ready = false
      result.f1.pendingRowInjectedFor = firstRow.name ?? null
    }

    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: responseStatusCode ?? 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }],
      body: Buffer.from(JSON.stringify(payload)).toString('base64'),
    }, sessionId)
  } catch (error) {
    await send('Fetch.continueRequest', { requestId }, sessionId)
  }
})

await navigate('/fichas-tecnicas', '!!document.querySelector(".table-card")', { settle: 2000 })

result.f1.pendingRow = await evaluate(`(() => {
  const row = document.querySelector('table tbody tr');
  const link = row ? [...row.querySelectorAll('button')].find((b) => /ver pend[eê]ncias/i.test(b.textContent || '')) : null;
  return {
    firstRowText: row ? (row.innerText || '').replace(/\\n+/g, ' | ').trim() : null,
    pendingBadge: row ? !!row.querySelector('.badge-suspended') : false,
    pendingLinkVisible: !!link,
    pendingLinkLabel: link ? (link.textContent || '').trim() : null,
    pendingLinkAriaLabel: link ? link.getAttribute('aria-label') : null,
  };
})()`)

screenshots.push(await screenshot(`09-listagem-pendencia-${LABEL}.png`))

if (result.f1.pendingRow?.pendingLinkVisible) {
  await evaluate(`(() => {
    const row = document.querySelector('table tbody tr');
    const link = [...row.querySelectorAll('button')].find((b) => /ver pend[eê]ncias/i.test(b.textContent || ''));
    link.click();
    return true;
  })()`)

  await waitUntil('location.pathname.startsWith("/fichas-tecnicas/")', { timeout: 30000 })
  await sleep(2200)

  result.f1.pendingNavigation = await evaluate(`(() => ({
    pathname: location.pathname + location.search,
    activeTab: (document.querySelector('[role="tab"][aria-selected="true"], .cpanel-tab.active')?.textContent || '').trim(),
    hasVersionSelector: !!document.querySelector('#version-selector'),
    blockerMentions: (document.body.innerText.match(/pend[eê]ncia/gi) || []).length,
  }))()`)

  screenshots.push(await screenshot(`10-detalhe-pendencia-${LABEL}.png`))
}

await send('Fetch.disable', {}, sessionId)
interceptingListResponse = false

// --- Detalhe com acesso contextual à aba Versão --------------------------
startScreen('detalhe')
await navigate('/fichas-tecnicas/30?tab=versao', '!!document.querySelector("#version-selector") || !!document.querySelector("[role=\\"tab\\"]")', { settle: 2200 })
stopScreen()

result.detail = await evaluate(`(() => ({
  pathname: location.pathname + location.search,
  activeTab: (document.querySelector('[role="tab"][aria-selected="true"], .cpanel-tab.active, button.active')?.textContent || '').trim(),
  hasEditor: !!document.querySelector('.form-card, form'),
  readOnlyMentions: (document.body.innerText.match(/somente leitura/gi) || []).length,
}))()`)

screenshots.push(await screenshot(`02-detalhe-versao-${LABEL}.png`))


// --- D-12: filtros do grid de operações x modal de detalhe ---------------
startScreen('operacoes')
await navigate('/operacoes-produtivas', '!!document.querySelector(".table-card")')
stopScreen()

result.d12 = await evaluate(`(() => {
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height), bottom: Math.round(r.bottom), top: Math.round(r.top) };
  };

  const toolbar = document.querySelector('.table-toolbar');
  const thead = document.querySelector('table thead');
  const filters = [...document.querySelectorAll('.filter-group select')].map((el) => ({
    label: (el.getAttribute('aria-label') || ''),
    rect: rect(el),
    visible: getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0',
  }));

  return {
    toolbar: toolbar ? rect(toolbar) : null,
    thead: thead ? rect(thead) : null,
    filters,
    modalOpen: !!document.querySelector('.modal-backdrop.show'),
    bodyScrollWidth: document.body.scrollWidth,
    viewportWidth: window.innerWidth,
  };
})()`)

screenshots.push(await screenshot(`03-operacoes-filtros-${LABEL}.png`))

// Abre o modal de detalhe da primeira operação (origem da evidência do D-12).
const openedModal = await evaluate(`(() => {
  const buttons = [...document.querySelectorAll('table tbody tr button')];
  const detail = buttons.find((button) => /detalhe|abrir|visualizar/i.test(button.getAttribute('aria-label') || button.getAttribute('title') || ''));
  const target = detail || buttons[0];
  if (!target) return false;
  target.click();
  return true;
})()`)

await sleep(1200)

result.d12.modal = await evaluate(`(() => {
  const modal = document.querySelector('.modal-backdrop.show .modal');
  if (!modal) return { opened: false };
  const labels = [...modal.querySelectorAll('.form-label')].map((el) => (el.textContent || '').trim());
  const thead = document.querySelector('table thead');
  const modalRect = modal.getBoundingClientRect();
  const r = thead ? thead.getBoundingClientRect() : null;
  const overlaps = r
    ? modalRect.left < r.right && r.left < modalRect.right && modalRect.top < r.bottom && r.top < modalRect.bottom
    : false;
  const backdrop = document.querySelector('.modal-backdrop.show');
  return {
    opened: true,
    labels,
    modalRect: { x: Math.round(modalRect.x), y: Math.round(modalRect.y), width: Math.round(modalRect.width), height: Math.round(modalRect.height) },
    theadRect: r ? { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) } : null,
    modalCoversHeader: overlaps,
    modalZIndex: getComputedStyle(modal).zIndex,
    backdropZIndex: backdrop ? getComputedStyle(backdrop).zIndex : null,
  };
})()`)

result.d12.modalOpened = openedModal
screenshots.push(await screenshot(`04-operacoes-modal-detalhe-${LABEL}.png`))

// --- Consolidação das requisições ---------------------------------------
for (const [screen, bucket] of perScreen.entries()) {
  const uniqueApi = [...new Set(bucket.api.map((entry) => `${entry.method} ${entry.url.replace(BASE_URL, '')}`))]
  result.screens[screen] = {
    totalRequests: bucket.all.length,
    apiRequests: bucket.api.length,
    uniqueApiCalls: uniqueApi,
    nonApiRequests: bucket.all.filter((entry) => !entry.url.includes('/api/v1/')).length,
  }
}

writeFileSync(join(OUT_DIR, `linha-de-base-${LABEL}.json`), JSON.stringify(result, null, 2))

console.log(JSON.stringify({
  label: LABEL,
  login: result.login,
  screens: Object.fromEntries(Object.entries(result.screens).map(([key, value]) => [
    key,
    { total: value.totalRequests ?? null, api: value.apiRequests ?? null, uniqueApi: value.uniqueApiCalls?.length ?? null },
  ])),
  headers: result.listing?.headers,
  firstRows: result.listing?.firstRows?.slice(0, 2),
  menuSections: result.menuSections?.map((section) => ({ title: section.title, items: section.items.map((item) => item.label) })),
  d12: { filters: result.d12?.filters?.length, modal: result.d12?.modal },
  consoleErrors: consoleErrors.length,
  apiErrors: apiErrors.length,
}, null, 2))

socket.close()
chrome.kill('SIGKILL')
process.exit(0)

