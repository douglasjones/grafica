/**
 * GRAF-COM-B1-UX-ACEITE-01 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa somente a **identificação e a compreensão** da seção
 * **"Rascunhos deste item"** da tela de configuração comercial:
 *  - a descrição da seção é exatamente a frase aprovada na SPEC;
 *  - a grade abre com a coluna **Configuração** (`#1`, `#12`…) e mantém
 *    Criado em · Ficha técnica fixada · Medidas · Características;
 *  - os identificadores exibidos são **derivados da API real**
 *    (`GET /api/v1/commercial/configurations?catalog_item_id=…&status=draft`),
 *    não escritos à mão: a asserção compara a coluna com os `id` que o servidor
 *    devolveu, na mesma ordem;
 *  - a ação é um botão **textual Abrir** (não mais ícone isolado), com o
 *    identificador no `aria-label`;
 *  - clicar em **Abrir** leva à rota `/configuracoes-comerciais/<id>` daquela
 *    linha (**duas** linhas diferentes são abertas, para não confundir "abrir o
 *    rascunho certo" com "abrir o primeiro da lista") e o detalhe continua
 *    exibindo o título **Configuração #ID**;
 *  - **"Copiada de #ID" não aparece**: o contrato não expõe a configuração de
 *    origem (`QuoteItemConfigurationPresenter::toArray`), e criar o campo seria
 *    alterar o backend (fora do escopo).
 *
 * Uso: node .../gpros-uxaceite01-qa.mjs
 *
 * Nada aqui grava no produto: só há navegação, um clique em "Abrir" (que é
 * navegação de rota) e leituras `GET`. O item é escolhido pelos dados que já
 * existem no ambiente — nenhuma configuração é criada, copiada ou salva
 * (verificação final: nenhum método não seguro além do `POST /auth/login`).
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9377
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-uxaceite01-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Frase exata do item 3 do escopo autorizado. */
const EXPECTED_DESCRIPTION =
  'Configurações salvas deste produto. Abra uma configuração para consultar ou continuar seu preenchimento.'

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

// --- Login real -----------------------------------------------------------
currentStep = 'login'
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

/*
 * O HTML de `/login` chega pelo SSR **antes** da hidratação. Preencher nesse
 * intervalo não adianta: o React reidrata e devolve os inputs ao estado vazio,
 * o `POST /auth/login` sai sem credenciais e o servidor responde `422`
 * (observado em 18/11, 13:41, com a página compilada a frio). Por isso o
 * preenchimento é **conferido por leitura do DOM** e repetido até o valor
 * permanecer; só então o formulário é enviado.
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

/*
 * O token é gravado **antes** de o `AuthContext` empurrar a rota de pouso
 * (`/meu-trabalho`), e essa rota compila sob demanda no `next dev` (medido em
 * 10,5 s no log do container após o restart). Esperar a URL sair de `/login`
 * mediria o tempo de compilação, não a sessão — e a tentativa anterior estourou
 * o limite de 60 s justamente por isso. A sessão é provada pela chamada
 * autenticada logo abaixo (`permissions`, 200), que é o que interessa aqui.
 */
const loggedIn = await evaluate('({ pathname: location.pathname, hasToken: !!localStorage.getItem("gpros_token") })')

// --- Expectativa derivada da API real -------------------------------------
currentStep = 'api-expectativa'

const apiRetries = []

/**
 * `fetch` dentro da página, com o token real da sessão. Repete em `401`/`5xx`
 * transitório: uma única falha de leitura não pode mudar silenciosamente o
 * conjunto de dados da homologação (a varredura escolhe o item com mais
 * rascunhos), e o número de repetições fica registrado em `steps.apiRetries`.
 */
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

/** Escolhe o item com mais rascunhos (empate: o primeiro lido), sem escrever nada. */
let chosen = null
const scan = []

for (const item of items) {
  const listed = await api(
    `/api/v1/commercial/configurations?catalog_item_id=${item.id}&status=draft&per_page=100`,
  )
  const rows = listed.body?.data ?? []

  scan.push({ itemId: item.id, status: listed.status, drafts: rows.length })

  if (rows.length === 0) continue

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
  'V0.expectativa-da-api',
  chosen !== null && chosen.rows.length >= 2 && scanErrors.length === 0,
  chosen === null
    ? 'Nenhum item com rascunho disponível para leitura'
    : {
        itemId: chosen.itemId,
        itemLabel: chosen.itemLabel,
        drafts: chosen.rows.map((row) => row.id),
        total: chosen.total,
        itensVarridos: scan.length,
        // Uma varredura com erro de leitura degradaria a amostra em silêncio.
        errosDeVarredura: scanErrors,
        retentativas: apiRetries,
      },
)

if (chosen === null) {
  result.summary = { checks: checks.length, passed: checks.length - 1, failed: ['V0.expectativa-da-api'] }
  writeFileSync(join(OUT_DIR, 'uxaceite01-qa.json'), JSON.stringify(result, null, 2))
  console.error('Sem rascunho para homologar — abortado sem escrever dado.')
  chrome.kill('SIGTERM')
  process.exit(1)
}

const expectedIds = chosen.rows.map((row) => row.id)
const expectedLabels = expectedIds.map((id) => `#${id}`)
const clickId = expectedIds[expectedIds.length - 1]
const clickLabel = `#${clickId}`

// --- Lista de rascunhos ---------------------------------------------------
currentStep = 'lista-rascunhos'
await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais/nova?item=${chosen.itemId}` }, sessionId)

const cardSelector = `(() => {
  const cards = Array.from(document.querySelectorAll('.form-card'));
  return cards.find((node) => ((node.querySelector('h3')?.textContent) ?? '').includes('Rascunhos deste item')) ?? null;
})()`

await waitUntil(`(${cardSelector}) !== null`, { timeout: 60000 })
await waitUntil(`(${cardSelector})?.querySelector('table') !== null`, { timeout: 30000 })

const table = await evaluate(`(() => {
  const card = ${cardSelector};
  const grid = card.querySelector('table');
  const description = ((card.querySelector('.form-card-header p')?.textContent) ?? '')
    .trim().replace(/\\s+/g, ' ');
  const headers = Array.from(grid.querySelectorAll('thead th')).map((th) => (th.textContent ?? '').trim());
  const rows = Array.from(grid.querySelectorAll('tbody tr')).map((tr) => {
    const cells = Array.from(tr.querySelectorAll('td'));
    const buttons = Array.from(tr.querySelectorAll('button'));
    return {
      cells: cells.map((td) => (td.textContent ?? '').trim()),
      actions: buttons.map((button) => ({
        text: (button.textContent ?? '').trim(),
        ariaLabel: button.getAttribute('aria-label'),
        hasIcon: button.querySelector('svg') !== null,
        className: button.className,
      })),
    };
  });
  const iconOnlyButtons = grid.querySelectorAll('button[aria-label]:not([class*="btn"])').length;
  return { description, headers, rows, iconOnlyButtons };
})()`)

result.steps.tabela = table
result.notes.push(`Item usado na homologação: ${chosen.itemId} (${chosen.itemLabel}).`)

record(
  'V1.descricao-da-secao',
  table.description === EXPECTED_DESCRIPTION,
  { obtido: table.description, esperado: EXPECTED_DESCRIPTION },
)

record(
  'V2.colunas-preservadas',
  JSON.stringify(table.headers) === JSON.stringify(EXPECTED_HEADERS),
  { obtido: table.headers, esperado: EXPECTED_HEADERS },
)

const columnIds = table.rows.map((row) => row.cells[0])
const distinct = new Set(columnIds).size === columnIds.length

record(
  'V3.ids-distintos',
  columnIds.length === expectedLabels.length
    && JSON.stringify(columnIds) === JSON.stringify(expectedLabels)
    && distinct,
  {
    obtido: columnIds,
    esperado: expectedLabels,
    distintos: distinct,
    linhas: table.rows.length,
    // Colunas preservadas nas linhas: data, ficha, medidas e características.
    exemplos: table.rows.slice(0, 2).map((row) => ({
      configuracao: row.cells[0],
      criadoEm: row.cells[1],
      ficha: row.cells[2],
      medidas: row.cells[3],
      caracteristicas: row.cells[4],
    })),
  },
)

const actionsOk = table.rows.every((row, index) => {
  const action = row.actions[0]

  return row.actions.length === 1
    && action?.text === 'Abrir'
    && action?.ariaLabel === `Abrir configuração #${expectedIds[index]}`
    && action?.hasIcon === false
})

record('V4.acao-textual-abrir', actionsOk && table.iconOnlyButtons === 0, {
  acoes: table.rows.map((row) => row.actions[0] ?? null),
  iconOnlyButtons: table.iconOnlyButtons,
})

await evaluate(`(() => { (${cardSelector}).scrollIntoView({ block: 'center' }); return true; })()`)
await sleep(400)
await capture('01-lista-rascunhos-configuracao.png')

// --- Abrir a configuração da linha ---------------------------------------
currentStep = 'abrir-configuracao'

const clicked = await evaluate(`(() => {
  const card = ${cardSelector};
  const row = Array.from(card.querySelectorAll('tbody tr'))
    .find((tr) => ((tr.querySelector('td')?.textContent) ?? '').trim() === ${JSON.stringify(clickLabel)});

  if (!row) return false;
  row.querySelector('button').click();
  return true;
})()`)

const navigated = clicked && await waitUntil(
  `location.pathname === '/configuracoes-comerciais/${clickId}'`,
  { timeout: 30000 },
)

record('V5.abrir-leva-ao-id-correto', navigated, {
  linhaClicada: clickLabel,
  esperado: `/configuracoes-comerciais/${clickId}`,
  obtido: await evaluate('location.pathname'),
})

const titleOk = await waitUntil(
  `(document.querySelector('.page-header h1')?.textContent ?? '').trim() === 'Configuração ${clickLabel}'`,
  { timeout: 40000 },
)

const detail = await evaluate(`(() => {
  const text = ((document.body.innerText) ?? '').replace(/\\s+/g, ' ');
  return {
    pathname: location.pathname,
    heading: ((document.querySelector('.page-header h1')?.textContent) ?? '').trim(),
    hasSheet: text.includes('Ficha técnica'),
    hasMeasures: text.includes('Medidas informadas'),
    hasArea: text.includes('Área calculada pelo servidor'),
    hasCopiedFrom: text.includes('Copiada de'),
  };
})()`)

result.steps.detalhe = detail

record('V6.detalhe-titulo-configuracao', titleOk && detail.heading === `Configuração ${clickLabel}`, {
  heading: detail.heading,
  esperado: `Configuração ${clickLabel}`,
  fichaTecnica: detail.hasSheet,
  medidas: detail.hasMeasures,
  area: detail.hasArea,
})

record(
  'V7.sem-copiada-de',
  detail.hasCopiedFrom === false,
  { nota: 'Item 6 da SPEC: contrato sem identificador da configuração de origem — informação omitida.' },
)

await capture('02-detalhe-titulo-configuracao.png')

// --- Segunda linha, outro identificador -----------------------------------
/*
 * Prova que o número de **cada** linha é o da rota, e não só o da última: a
 * linha escolhida antes é a última da API (id mais alto); agora é aberta a
 * **primeira** (`#12`), que é justamente o identificador em destaque na SPEC.
 * Sem duas navegações não se distingue "abrir o rascunho certo" de "abrir o
 * primeiro da lista".
 */
currentStep = 'abrir-outra-configuracao'
const secondLabel = expectedLabels[0]
const secondId = expectedIds[0]

await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais/nova?item=${chosen.itemId}` }, sessionId)
await waitUntil(`(${cardSelector}) !== null`, { timeout: 60000 })
await waitUntil(`(${cardSelector})?.querySelector('table') !== null`, { timeout: 30000 })

const secondClicked = await evaluate(`(() => {
  const card = ${cardSelector};
  const row = Array.from(card.querySelectorAll('tbody tr'))
    .find((tr) => ((tr.querySelector('td')?.textContent) ?? '').trim() === ${JSON.stringify(secondLabel)});

  if (!row) return false;
  row.querySelector('button').click();
  return true;
})()`)

const secondNavigated = secondClicked && await waitUntil(
  `location.pathname === '/configuracoes-comerciais/${secondId}'`,
  { timeout: 30000 },
)

const secondHeadingOk = secondNavigated && await waitUntil(
  `(document.querySelector('.page-header h1')?.textContent ?? '').trim() === 'Configuração ${secondLabel}'`,
  { timeout: 40000 },
)

record(
  'V8.duas-linhas-duas-rotas',
  secondNavigated && secondHeadingOk && secondId !== clickId,
  {
    primeiraAbertura: { linha: clickLabel, rota: `/configuracoes-comerciais/${clickId}` },
    segundaAbertura: { linha: secondLabel, rota: `/configuracoes-comerciais/${secondId}` },
    obtido: await evaluate('location.pathname'),
  },
)

await capture('03-detalhe-outra-configuracao.png')

// --- Não escrita e dados preservados -------------------------------------
currentStep = 'nao-escreve'

const unsafe = responses.filter(
  (entry) => !['GET', 'HEAD', 'OPTIONS'].includes(entry.method)
    && !entry.url.includes('/api/v1/auth/login'),
)

const afterList = await api(
  `/api/v1/commercial/configurations?catalog_item_id=${chosen.itemId}&status=draft&per_page=100`,
)
const afterIds = (afterList.body?.data ?? []).map((row) => row.id)

record(
  'R1.nao-escreve-e-dados-preservados',
  unsafe.length === 0
    && JSON.stringify(afterIds) === JSON.stringify(expectedIds)
    && (afterList.body?.meta?.total ?? afterIds.length) === chosen.total,
  {
    escritas: unsafe.map((entry) => `${entry.method} ${entry.url}`),
    antes: expectedIds,
    depois: afterIds,
    totalAntes: chosen.total,
    totalDepois: afterList.body?.meta?.total ?? null,
  },
)

result.steps.requisicoes = responses.map((entry) => `${entry.method} ${entry.status ?? '-'} ${entry.url}`)
result.steps.apiErrors = responses
  .filter((entry) => entry.status !== null && entry.status >= 400)
  .map((entry) => `${entry.method} ${entry.status} ${entry.url}`)

const failed = checks.filter((check) => !check.ok)
result.summary = {
  checks: checks.length,
  passed: checks.length - failed.length,
  failed: failed.map((check) => check.id),
}

writeFileSync(join(OUT_DIR, 'uxaceite01-qa.json'), JSON.stringify(result, null, 2))

console.log(JSON.stringify({
  checks: checks.map((check) => `${check.ok ? 'OK' : 'FALHA'} ${check.id}`),
  summary: result.summary,
  apiErrors: result.steps.apiErrors,
  consoleErrors,
}, null, 2))

chrome.kill('SIGTERM')
process.exit(failed.length === 0 ? 0 : 1)
