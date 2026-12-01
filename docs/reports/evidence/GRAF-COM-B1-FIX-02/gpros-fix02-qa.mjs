/**
 * SPEC GRAF-COM-B1-FIX-02 — driver CDP próprio (Node 22 + Chrome headless).
 *
 * Homologa, em navegador real, a **orientação e o caminho de volta** entre a
 * configuração comercial de um item e as telas de ficha técnica. É o fluxo que
 * trava o item #511: a configuração não pode ser criada porque falta ficha com
 * uma única versão ativa, e o usuário precisa sair da configuração, resolver a
 * ficha e voltar ao mesmo ponto. Nada aqui cria, ativa ou altera dado.
 *
 * O que é provado, e como a expectativa é obtida:
 *  - **lista filtrada com retorno** — `/fichas-tecnicas?catalog_item_id=511&retorno=comercial`
 *    abre com o filtro do item de origem, o aviso de retorno e a volta ao
 *    comercial; a requisição de listagem leva `catalog_item_id=511`;
 *  - **"Nova ficha" herda o item e o retorno** — o botão da lista leva para
 *    `/fichas-tecnicas/nova?item=511&retorno=comercial` e o formulário já vem
 *    com o produto e a unidade do item (derivados de `GET /technical-sheets/options`);
 *  - **deep link direto** — o mesmo destino, aberto por URL, produz o mesmo
 *    formulário pré-selecionado (sem depender de estado da lista);
 *  - **item indisponível não quebra** — `?item=999999` mostra a cópia de
 *    indisponibilidade e **não** pré-seleciona um produto inexistente;
 *  - **detalhe da ficha com retorno** — `/fichas-tecnicas/<id>?item=<item>&retorno=comercial`
 *    nomeia o item de origem; "Voltar" leva à lista **filtrada** do item, e a
 *    volta ao comercial leva a `/configuracoes-comerciais/nova?item=<item>`;
 *  - **diagnóstico classificado** — a tela comercial do item de origem nomeia a
 *    condição medida (`data-eligibility-reason`) e oferece só as saídas que o
 *    perfil pode executar. A classificação esperada é **reimplementada** aqui a
 *    partir dos fatos da API (`/commercial/configurations/options`,
 *    `/catalog/items/{id}`, `/technical-sheets?catalog_item_id=`), sem importar
 *    o módulo do produto — do contrário a verificação seria tautológica;
 *  - **sem o parâmetro nada muda** — lista, criação e detalhe sem `item`/`retorno`
 *    (e com `item` inválido) ficam exatamente como antes;
 *  - **higiene** — só `POST /auth/login` fora de métodos seguros, nenhuma
 *    escrita de negócio e nenhum erro de console inesperado.
 *
 * Uso: node .../gpros-fix02-qa.mjs
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9384
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fix02-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Item do fluxo travado (`ADES-FACH-001`), medido pela API antes de navegar. */
const ORIGIN_ITEM_ID = 511
/** Item que **não** existe no catálogo da empresa: prova a cópia de indisponibilidade. */
const MISSING_ITEM_ID = 999999

/**
 * Cópias aprovadas — as mesmas frases dos componentes das telas, repetidas aqui
 * de propósito: a expectativa do roteiro não importa o código do produto.
 */
const LIST_RETURN_COPY = 'Fichas do item de origem. A configuração comercial do item é liberada '
  + 'quando existir uma única versão ativa — crie a ficha, componha a versão e ative-a.'
const NOVA_RETURN_AVAILABLE = 'Esta ficha pertence ao item que você quer configurar. Depois de '
  + 'compor a versão e ativá-la, volte para concluir a configuração comercial do item.'
const NOVA_RETURN_UNAVAILABLE = 'O item de origem não está disponível como produto de ficha '
  + '(item inativo ou fora do seu acesso). Escolha o produto abaixo.'
const BACK_TO_COMMERCIAL_LABEL = 'Voltar à configuração comercial'
const CREATE_SHEET_ACTION_LABEL = 'Criar ficha técnica deste item'
const OPEN_SHEETS_ACTION_LABEL = 'Ver fichas deste item'
const UNIQUE_VERSION_RULE = 'A configuração comercial do item é liberada quando existir '
  + 'uma única versão ativa.'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

/**
 * FIX-02-C — nenhum artefato pode carregar credencial.
 *
 * Toda escrita em disco passa por `writeArtifact`: cabeçalho `Authorization`,
 * campos `token`/`password` e qualquer cadeia no formato de token do Sanctum
 * (`id|hash`) ou de JWT são mascarados antes de serializar. O token da sessão
 * nunca sai do navegador — as sondagens devolvem apenas `status`.
 */
const REDACTED = '[REDACTED]'
const SECRET_PATTERNS = [
  /\b\d+\|[A-Za-z0-9]{40,}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
  /\bBearer\s+[A-Za-z0-9._|~-]+/gi,
]
const SECRET_KEYS = /^(authorization|token|access_token|refresh_token|plain_text_token|plaintexttoken|password|senha)$/i

const redactText = (value) => SECRET_PATTERNS.reduce(
  (text, pattern) => text.replace(pattern, REDACTED),
  String(value ?? ''),
)

const redactDeep = (value, key = '') => {
  if (SECRET_KEYS.test(key)) return REDACTED

  if (Array.isArray(value)) return value.map((item) => redactDeep(item))

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, redactDeep(item, name)]),
    )
  }

  return typeof value === 'string' ? redactText(value) : value
}

/** Porta única de escrita de texto: JSON e log saem já redigidos. */
const writeArtifact = (name, contents) => {
  writeFileSync(join(OUT_DIR, name), redactDeep(contents))
}

/**
 * O perfil do Chrome guarda a sessão (`localStorage` e cookies). Sem removê-lo,
 * cada rodada deixa uma cópia do token em disco — é justamente o resíduo que a
 * FIX-02 existe para eliminar. Só o perfil criado por esta execução é apagado, e
 * só depois de o processo sair.
 *
 * Duas correções vieram da rodada 2, que terminou com o perfil **vivo** em disco:
 *  - `rmSync` colide com arquivo que o Chrome ainda está gravando (`ENOTEMPTY`/
 *    `EBUSY`) e estourava como *unhandled rejection* — a remoção agora é uma
 *    função separada com `maxRetries` e novas tentativas assíncronas;
 *  - a falha era silenciosa: `flush()` já não agia (`finished` era `true`), então
 *    o processo saía 1 sem dizer nada. Agora `closeBrowser()` devolve o resultado
 *    e a rodada o registra no log, no JSON e no código de saída.
 */
const removeProfile = async () => {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      rmSync(PROFILE, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    } catch {
      // arquivo ainda aberto pelo navegador: nova tentativa abaixo
    }

    if (!existsSync(PROFILE)) return true

    await new Promise((resolve) => setTimeout(resolve, 300))
  }

  return !existsSync(PROFILE)
}

const closeBrowser = async () => {
  try {
    chrome.kill()
  } catch {
    // navegador já encerrado
  }

  await new Promise((resolve) => {
    if (chrome.exitCode !== null || chrome.signalCode !== null) {
      resolve(true)
      return
    }

    chrome.once('exit', () => resolve(true))
    setTimeout(() => resolve(false), 5000)
  })

  return removeProfile()
}

/**
 * Porta de depuração: se a preferida estiver ocupada (Chrome de rodada anterior
 * que não encerrou — o aborto encerra o processo pela metade), usa a próxima
 * livre. Sem isso a rodada nova conversaria com o navegador antigo, que tem
 * outro perfil e outra sessão — medindo um estado que não é o desta execução.
 */
const isPortFree = (candidate) => new Promise((resolve) => {
  const probe = createServer()
  probe.once('error', () => resolve(false))
  probe.once('listening', () => probe.close(() => resolve(true)))
  probe.listen(candidate, '127.0.0.1')
})

let DEBUG_PORT = PORT
while (!(await isPortFree(DEBUG_PORT))) DEBUG_PORT += 1

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  `--remote-debugging-port=${DEBUG_PORT}`,
  `--user-data-dir=${PROFILE}`,
  '--window-size=1600,1000',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] })

chrome.stderr.on('data', () => {})

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForDevtools() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`)
      if (response.ok) return (await response.json()).webSocketDebuggerUrl
    } catch {
      // Chrome ainda subindo.
    }
    await sleep(250)
  }
  throw new Error('DevTools não respondeu')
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
      text: (message.params.args || [])
        .map((arg) => arg.value ?? arg.description ?? arg.type)
        .join(' '),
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

/**
 * Navegação por URL completa (`Page.navigate`): cada verificação abre a tela do
 * zero, que é justamente o que o deep link precisa provar. A espera é pelo
 * seletor que identifica a tela, não por tempo fixo.
 */
async function goto(path, readySelector, { timeout = 60000 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = await waitUntil(
    `document.readyState === 'complete' && !!document.querySelector(${JSON.stringify(readySelector)})`,
    { timeout },
  )

  if (!ready) throw new Error(`tela não abriu: ${path} (esperava ${readySelector})`)
  await sleep(250)
}

/** Espera a rota do App Router depois de um clique (navegação do cliente). */
async function waitForPath(fragment, { timeout = 30000 } = {}) {
  return waitUntil(
    `(location.pathname + location.search).includes(${JSON.stringify(fragment)})`,
    { timeout },
  )
}

const currentLocation = () => evaluate('location.pathname + location.search')

const click = async (selector) => {
  const clicked = await evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    element.click();
    return true;
  })()`)

  if (!clicked) throw new Error(`elemento ausente para o clique: ${selector}`)
}

const checks = []

const check = (id, title) => {
  const entry = { id, title, assertions: [], passed: false }
  checks.push(entry)
  return entry
}

const same = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected)

/**
 * Normaliza texto para comparação: o JSX quebra linha no meio das frases, então
 * a expectativa e o DOM passam pela mesma redução (sem regex, para não sofrer
 * com escape dentro de template literal).
 */
const norm = (value) => {
  let text = String(value ?? '').split('\n').join(' ').trim()
  let previous = null

  while (previous !== text) {
    previous = text
    text = text.replaceAll('  ', ' ')
  }

  return text
}

function expect(entry, label, actual, expected) {
  const ok = same(actual, expected)
  entry.assertions.push({ label, actual, expected, ok })
  return actual
}

function expectText(entry, label, actual, expected) {
  const ok = norm(actual).includes(norm(expected))
  entry.assertions.push({ label, actual: norm(actual), expected: norm(expected), ok })
  return actual
}

const screenshots = []

async function capture(name, selector = null) {
  if (selector) {
    const scrolled = await evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return false;
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      window.scrollBy(0, -90);
      return true;
    })()`)

    if (!scrolled) throw new Error(`captura ${name}: alvo ${selector} ausente`)
    await sleep(400)
  }

  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  }, sessionId)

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

/*
 * Se o roteiro abortar (elemento ausente, `evaluate` com exceção), o que já foi
 * medido precisa sobreviver — sem isso o defeito some e sobra só o stack trace.
 */
let finished = false
const flush = (reason) => {
  if (finished) return
  finished = true

  const failed = checks.filter((entry) => entry.assertions.some((item) => !item.ok))
  const payload = {
    ...result,
    aborted: {
      step: currentStep,
      reason: norm(reason && reason.message ? reason.message : reason),
    },
    summary: {
      checks: checks.length,
      passed: checks.length - failed.length,
      failed: failed.map((entry) => entry.id),
      veredito: 'REPROVADO',
      aborted: true,
    },
  }

  writeArtifact('fix02-qa.json', `${JSON.stringify(payload, null, 2)}\n`)
  const lines = [
    'SPEC GRAF-COM-B1-FIX-02 — driver CDP (execução abortada)',
    `etapa: ${currentStep}`,
    `motivo: ${payload.aborted.reason}`,
    '',
    ...checks.map((entry) => `${entry.assertions.every((item) => item.ok) ? 'OK   ' : 'FALHA'} ${entry.id}`),
  ]

  writeArtifact('fix02-qa-run.log', `${lines.join('\n')}\n`)
  console.error(redactText(lines.join('\n')))

  /**
   * O aborto não pode deixar o Chrome vivo segurando a porta de depuração nem o
   * perfil com a sessão em disco: a rodada seguinte herdaria a sessão desta
   * execução (FIX-02-C).
   */
  try {
    chrome.kill()
  } catch {
    // navegador já encerrado
  }

  try {
    rmSync(PROFILE, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  } catch {
    // o Chrome ainda pode estar gravando; a próxima rodada usa perfil novo
  }
}

process.on('uncaughtException', (error) => {
  flush(error)
  process.exit(1)
})
process.on('unhandledRejection', (error) => {
  flush(error)
  process.exit(1)
})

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

/**
 * FIX-02-C — a senha não é serializada em nenhuma expressão avaliada no
 * navegador. O texto vai por `Input.insertText`, que digita no campo focado,
 * como digitação real: o valor existe só na memória do processo e no DOM.
 */
async function typeInto(selector, value) {
  const focused = await evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    element.focus();
    return document.activeElement === element;
  })()`)

  if (!focused) throw new Error(`campo não focou: ${selector}`)

  await send('Input.insertText', { text: value }, sessionId)
}

async function fillLoginForm() {
  await evaluate(`(() => {
    const reset = (selector) => {
      const element = document.querySelector(selector);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(element, '');
      element.dispatchEvent(new Event('input', { bubbles: true }));
    };
    reset('#email');
    reset('#password');
    return true;
  })()`)

  await typeInto('#email', email)
  await typeInto('#password', password)

  await sleep(900)

  return evaluate(LOGIN_FIELDS)
}

const submitLogin = () =>
  evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')

/**
 * FIX-02-C — **uma** submissão por carregamento de página.
 *
 * `AuthService::createToken` revoga todos os tokens do usuário a cada login
 * (`$user->tokens()->delete()`): duas submissões seguidas deixam a SPA com o
 * token da primeira e o banco com o da segunda, e toda chamada seguinte vira
 * `401`. Era exatamente o que abortava a rodada anterior na V1.
 *
 * A sessão só é aceita depois que `GET /auth/me` responde `200` com o token
 * guardado — assim o roteiro nunca mede uma sessão morta.
 */
const sessionProbe = () => evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  if (!token) return { hasToken: false, status: null, pathname: location.pathname };
  const response = await fetch('/api/v1/auth/me', {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
  });
  return { hasToken: true, status: response.status, pathname: location.pathname };
})()`)

const loginOnce = async (attempt) => {
  currentStep = `login-${attempt}`

  await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
  await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })

  let loginFields = null
  let loginFills = 0

  for (let fill = 1; fill <= 6; fill += 1) {
    loginFills = fill
    loginFields = await fillLoginForm()
    if (loginFields.email === email && loginFields.passwordLength === password.length) break
  }

  result.steps.loginPreenchimento = {
    ...loginFields,
    tentativas: loginFills,
    tentativaLogin: attempt,
  }

  await submitLogin()
  await waitUntil('!!localStorage.getItem("gpros_token")', { timeout: 45000 })

  return sessionProbe()
}

let session = null

for (let attempt = 1; attempt <= 2; attempt += 1) {
  session = await loginOnce(attempt)
  if (session.hasToken && session.status === 200) break
  await sleep(500)
}

/**
 * Sem sessão válida não existe medição: as chamadas de expectativa sairiam
 * `401` e o roteiro culparia as telas por um problema de sessão. O erro nomeia
 * a causa — e nunca o token.
 */
result.steps.login = session

if (!session.hasToken || session.status !== 200) {
  throw new Error(
    `login não autenticou: pathname=${session.pathname}, status=${session.status}`,
  )
}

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

/**
 * Classificação **independente** do diagnóstico da tela (FIX-02-A/C): só os
 * fatos medidos e a regra de `CB1-E02` (item com **uma** versão ativa). É a
 * reimplementação que o roteiro usa como expectativa — não a função do produto.
 */
const expectedEligibilityReason = ({ option, catalogStatus, sheetsTotal, sheetsActive }) => {
  if (option !== null) {
    return option.active_versions_count > 1 ? 'item_multiple_active_versions' : null
  }

  if (catalogStatus === null) return 'item_not_found'
  if (catalogStatus !== 'active') return 'item_inactive'
  if (sheetsTotal === 0) return 'item_without_technical_sheet'
  if (sheetsActive === 0) return 'item_without_active_version'
  /**
   * `CB1-E02` lista só item com **uma** versão ativa: duas ou mais fichas com
   * versão ativa é a outra causa real de ausência na lista, e a tela não elege
   * uma delas (§8.2 linha 16, R4).
   */
  if (sheetsActive > 1) return 'item_multiple_active_versions'

  return 'eligibility_undetermined'
}

/**
 * Instrução do bloqueio por 2+ versões ativas — **os dois ramos do produto**.
 *
 * `itemConfiguration.ts` tem duas frases para o mesmo motivo:
 *  - item **listado** por `CB1-E02` → “Há {active_versions_count} versões ativas
 *    de ficha técnica para este item.” (`:990`);
 *  - item **fora** da lista → “Há {sheets.active} fichas deste item com versão
 *    ativa.” (`:1070`).
 *
 * A primeira rodada fixou só a segunda frase e reprovou um comportamento
 * correto. A expectativa passa a escolher o ramo pelo mesmo fato que a tela usa
 * (presença em `CB1-E02`), mantendo a contagem vinda da API.
 */
const expectedMultipleVersionsGuidance = ({ option, sheetsActive }) => {
  if (option !== null) {
    if (!(option.active_versions_count > 1)) return null

    return `Há ${option.active_versions_count} versões ativas de ficha técnica para este item. `
      + 'Abra as fichas deste item e inative as versões excedentes, deixando uma única ativa.'
  }

  if (sheetsActive > 1) {
    return `Há ${sheetsActive} fichas deste item com versão ativa. `
      + 'Abra as fichas deste item e inative as versões excedentes, deixando uma única ativa.'
  }

  return null
}

/** Fatos do item: presença em `CB1-E02`, situação no catálogo e fichas. */
async function measureItem(itemId) {
  const [configurations, catalogItem, sheets, activeSheets] = await Promise.all([
    api('/api/v1/commercial/configurations/options'),
    api(`/api/v1/catalog/items/${itemId}`),
    api(`/api/v1/technical-sheets?catalog_item_id=${itemId}&per_page=100`),
    api(`/api/v1/technical-sheets?catalog_item_id=${itemId}&status=active&per_page=100`),
  ])

  const option = (configurations.body?.data?.items ?? [])
    .find((candidate) => candidate.id === itemId) ?? null
  const rows = sheets.body?.data ?? []
  /** `active` = fichas com **alguma** versão ativa (filtro `whereHas activeVersion`). */
  const sheetsActive = Number(
    activeSheets.body?.meta?.total
      ?? rows.filter((sheet) => sheet.status === 'active').length,
  )
  const sheetsTotal = Number(sheets.body?.meta?.total ?? rows.length)
  const catalogStatus = catalogItem.status === 200
    ? (catalogItem.body?.data?.status ?? null)
    : null

  return {
    itemId,
    configurable: option !== null,
    activeVersionsCount: option?.active_versions_count ?? null,
    catalogStatus,
    catalogCode: catalogItem.body?.data?.code ?? null,
    catalogName: catalogItem.body?.data?.name ?? null,
    catalogUnit: catalogItem.body?.data?.unit ?? null,
    sheetsTotal,
    sheetsActive,
    sheets: rows.map((sheet) => ({
      id: sheet.id,
      code: sheet.code,
      status: sheet.status,
      version: sheet.current_version?.status ?? null,
    })),
    expectedReason: expectedEligibilityReason({
      option,
      catalogStatus,
      sheetsTotal,
      sheetsActive,
    }),
    expectedGuidance: expectedMultipleVersionsGuidance({ option, sheetsActive }),
    statuses: {
      options: configurations.status,
      catalogItem: catalogItem.status,
      sheets: sheets.status,
      activeSheets: activeSheets.status,
    },
  }
}

// --- Helpers de leitura do DOM --------------------------------------------

/** Fatos medidos para os dois itens do roteiro (nada é criado ou alterado). */
currentStep = 'api-expectativa-itens'

const originItem = await measureItem(ORIGIN_ITEM_ID)
const missingItem = await measureItem(MISSING_ITEM_ID)

result.steps.apiExpectativa = {
  itemOrigem: originItem,
  itemAusente: missingItem,
  tentativas: apiRetries,
}

/** Estado de um `<select>`: valor e rótulo da opção escolhida. */
const selectState = (selector) => evaluate(`(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  if (!element) return null;
  const option = element.selectedIndex >= 0 ? element.options[element.selectedIndex] : null;
  return { value: element.value, text: option ? option.textContent.trim() : null };
})()`)

const textOf = (selector) => evaluate(`(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  return element ? element.textContent : null;
})()`)

const idsOf = (selector) => evaluate(
  `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).map((element) => element.id)`,
)

const attrOf = (selector, name) => evaluate(`(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  return element ? element.getAttribute(${JSON.stringify(name)}) : null;
})()`)

const has = (selector) => evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)

const rowCount = () => evaluate('document.querySelectorAll("tbody tr").length')

/**
 * Espera a **resposta** de uma chamada já concluída (`responseEnd > 0`). O
 * `goto` espera o seletor da tela, que existe antes dos dados chegarem; sem
 * isso a contagem de linhas poderia medir o estado de carregamento.
 */
const waitForResource = (fragment, { timeout = 45000 } = {}) => waitUntil(
  `performance.getEntriesByType('resource')`
  + `.some((entry) => entry.name.includes(${JSON.stringify(fragment)}) && entry.responseEnd > 0)`,
  { timeout },
)

/** Espera a grade chegar ao número de linhas esperado (guarda de tempo, não veredito). */
const waitForRows = (expected, { timeout = 45000 } = {}) => waitUntil(
  `document.querySelectorAll('tbody tr').length >= ${Number(expected)}`,
  { timeout },
)

/** Requisições vistas pelo `Network.*` na etapa corrente (ou na etapa dada). */
const callsIn = (step) => responses.filter((entry) => entry.step === step)

async function waitFor(selector, { timeout = 45000 } = {}) {
  const ready = await waitUntil(`!!document.querySelector(${JSON.stringify(selector)})`, { timeout })
  if (!ready) throw new Error(`elemento não apareceu: ${selector}`)
}

/** Estado observável do formulário de criação de ficha (sem gravar nada). */
const novaFormState = () => evaluate(`(() => {
  const read = (selector) => {
    const element = document.querySelector(selector);
    if (!element) return null;
    const option = element.selectedIndex >= 0 ? element.options[element.selectedIndex] : null;
    return { value: element.value, text: option ? option.textContent.trim() : null };
  };
  const notice = document.querySelector('#sheet-commercial-return');
  return {
    item: read('#sheet_item'),
    baseUnit: read('#sheet_base_unit'),
    code: document.querySelector('#sheet_code') ? document.querySelector('#sheet_code').value : null,
    name: document.querySelector('#sheet_name') ? document.querySelector('#sheet_name').value : null,
    notice: notice ? notice.textContent.trim() : null,
    hasReturnLink: !!document.querySelector('#sheet-commercial-return-link'),
  };
})()`)

/**
 * O bloqueio da criação é **efetivo**, não só anunciado?
 *
 * Com `canSave = false` (item com 2+ versões ativas) a tela ainda desenha o
 * cartão de identificação e o formulário — por decisão da W1/P-W1-02, para o
 * usuário ver o item e o motivo no mesmo lugar — mas todos os campos ficam
 * `disabled` e o envio também. Medir a **presença** de `#configuration-identity`
 * provava apenas o layout; o que precisa valer é não haver caminho de gravação.
 */
const creationBlockState = () => evaluate(`(() => {
  const form = document.querySelector('form.form-card');
  if (!form) return { hasForm: false, submitDisabled: null, enabledControls: 0 };
  const submit = form.querySelector('button[type="submit"]');
  const controls = Array.from(form.querySelectorAll('input, select, textarea'))
    .filter((element) => element.type !== 'hidden');
  return {
    hasForm: true,
    submitDisabled: submit ? submit.disabled === true : null,
    enabledControls: controls.filter((element) => !element.disabled).length,
  };
})()`)

// --- V1: lista de fichas filtrada pelo item de origem + retorno ------------
currentStep = 'V1-lista-retorno-511'

const v1 = check('V1', 'Lista abre filtrada pelo item de origem, com aviso e volta ao comercial')

await goto(
  `/fichas-tecnicas?catalog_item_id=${ORIGIN_ITEM_ID}&retorno=comercial`,
  '#fichas-tecnicas-commercial-return',
)
await waitForResource(`catalog_item_id=${ORIGIN_ITEM_ID}`, { timeout: 20000 })
await waitForRows(1)

const v1Filter = await selectState('select[aria-label="Filtrar por produto"]')
const v1Notice = await textOf('#fichas-tecnicas-commercial-return')
const v1Rows = await rowCount()
const v1BackLabel = await textOf('#fichas-tecnicas-back-to-commercial')
const v1ListCalls = await evaluate('performance.getEntriesByType("resource")'
  + '.filter((entry) => entry.name.includes("/technical-sheets?")).length')
const v1Clear = await evaluate('Array.from(document.querySelectorAll("button"))'
  + '.some((element) => element.textContent.includes("Limpar filtros"))')

expectText(v1, 'aviso de retorno ao fluxo comercial', v1Notice, LIST_RETURN_COPY)
expect(v1, 'filtro começa no item de origem', v1Filter?.value, String(ORIGIN_ITEM_ID))
expect(v1, 'botão de volta ao comercial', norm(v1BackLabel), BACK_TO_COMMERCIAL_LABEL)
expect(v1, 'filtros ativos oferecem limpeza', v1Clear, true)
/** DataGrid: zero linhas virá com uma única `<tr>` de mensagem de vazio. */
expect(
  v1,
  'grid mostra as fichas medidas na API',
  v1Rows,
  originItem.sheetsTotal === 0 ? 1 : originItem.sheetsTotal,
)
expect(v1, 'lista consultou a API', v1ListCalls > 0, true)
expect(
  v1,
  'requisição da listagem levou catalog_item_id=511',
  callsIn(currentStep).filter((entry) => entry.url.includes('catalog_item_id=511')
    && entry.method === 'GET'
    && entry.status === 200).length > 0,
  true,
)

await capture('01-lista-retorno-511.png', '#fichas-tecnicas-commercial-return')

// --- V2: "Nova ficha" herda o item de origem e o retorno ------------------
currentStep = 'V2-nova-herda-item'

const v2 = check('V2', '"Nova ficha" leva o item e o retorno ao formulário já preenchido')

await click('#fichas-tecnicas-new-sheet')
const v2Path = await waitForPath(`/fichas-tecnicas/nova?item=${ORIGIN_ITEM_ID}`)
await waitFor('#sheet_item')

const v2Preset = await waitUntil(
  `document.querySelector('#sheet_item').value === ${JSON.stringify(String(ORIGIN_ITEM_ID))}`,
  { timeout: 30000 },
)
const v2State = await novaFormState()

expect(v2, 'navegou para a criação com item e retorno', v2Path, true)
expect(v2, 'produto do item de origem já escolhido', v2Preset, true)
expect(v2, 'valor do seletor de produto', v2State.item?.value, String(ORIGIN_ITEM_ID))
expect(
  v2,
  'rótulo do produto é o nome medido na API',
  String(v2State.item?.text ?? '').startsWith(String(originItem.catalogName ?? '')),
  true,
)
expect(v2, 'unidade base herda a do item', v2State.baseUnit?.value, originItem.catalogUnit)
expect(v2, 'código novo em branco', v2State.code, '')
/**
 * O aviso é um `<span>` de texto + um `<button>` de navegação: no `textContent`
 * os dois se colam, sem espaço. Compara-se por conteúdo, não pela concatenação
 * exata — o que se prova é a presença de cada frase aprovada.
 */
expectText(v2, 'aviso de disponibilidade do item de origem', v2State.notice, NOVA_RETURN_AVAILABLE)
expectText(v2, 'aviso traz a volta ao comercial', v2State.notice, BACK_TO_COMMERCIAL_LABEL)
expect(v2, 'formulário oferece a volta ao comercial', v2State.hasReturnLink, true)
expect(v2, 'nenhuma escrita durante a criação', callsIn(currentStep)
  .filter((entry) => entry.method !== 'GET').length, 0)

await capture('02-nova-herda-item.png', '#sheet-commercial-return')

// --- V3: deep link direto produz o mesmo formulário -----------------------
currentStep = 'V3-deep-link'

const v3 = check('V3', 'Deep link direto reproduz o formulário herdado, sem depender da lista')

await goto(
  `/fichas-tecnicas/nova?item=${ORIGIN_ITEM_ID}&retorno=comercial`,
  '#sheet_item',
)
const v3Preset = await waitUntil(
  `document.querySelector('#sheet_item').value === ${JSON.stringify(String(ORIGIN_ITEM_ID))}`,
  { timeout: 30000 },
)
const v3State = await novaFormState()

expect(v3, 'produto pré-selecionado por URL', v3Preset, true)
expect(
  v3,
  'estado idêntico ao alcançado pela lista',
  {
    item: v3State.item,
    baseUnit: v3State.baseUnit,
    code: v3State.code,
    notice: norm(v3State.notice),
  },
  {
    item: v2State.item,
    baseUnit: v2State.baseUnit,
    code: v2State.code,
    notice: norm(v2State.notice),
  },
)
expect(v3, 'nenhuma escrita no deep link', callsIn(currentStep)
  .filter((entry) => entry.method !== 'GET').length, 0)

await capture('03-deep-link-igual.png', '#sheet-commercial-return')

// --- V4: item inexistente não quebra e diz o que houve --------------------
currentStep = 'V4-item-indisponivel'

const v4 = check('V4', 'Item fora do catálogo mostra a cópia de indisponibilidade e permite voltar')

await goto(
  `/fichas-tecnicas/nova?item=${MISSING_ITEM_ID}&retorno=comercial`,
  '#sheet-commercial-return',
)
const v4State = await novaFormState()
const v4Options = await evaluate(
  'Array.from(document.querySelectorAll("#sheet_item option")).map((element) => element.value)',
)

expect(v4, 'API confirma que o item não existe', missingItem.catalogStatus, null)
expectText(v4, 'aviso de item de origem indisponível', v4State.notice, NOVA_RETURN_UNAVAILABLE)
expectText(v4, 'aviso traz a volta ao comercial', v4State.notice, BACK_TO_COMMERCIAL_LABEL)
expect(v4, 'produto não é inventado', v4State.item?.value, '')
expect(v4, 'item inexistente não entra nas opções', v4Options.includes(String(MISSING_ITEM_ID)), false)
expect(v4, 'nada foi gravado ao abrir o item ausente', callsIn(currentStep)
  .filter((entry) => entry.method !== 'GET').length, 0)

await capture('04-nova-item-indisponivel.png', '#sheet-commercial-return')

await click('#sheet-commercial-return-link')
const v4Back = await waitForPath(`/configuracoes-comerciais/nova?item=${MISSING_ITEM_ID}`)
await waitFor('#configuration-eligibility-notice')
const v4Reason = await attrOf('#configuration-eligibility-notice', 'data-eligibility-reason')
const v4Title = await textOf('#configuration-eligibility-title')
const v4Actions = await idsOf('#configuration-eligibility-actions button')

expect(v4, 'volta leva à configuração do item pedido', v4Back, true)
expect(v4, 'condição medida na tela comercial', v4Reason, missingItem.expectedReason)
expect(v4, 'título da condição', norm(v4Title), 'Item não encontrado')
expect(v4, 'sem ação de criar ficha para item ausente', v4Actions.includes(
  'configuration-eligibility-action-create-sheet',
), false)
expect(v4, 'tela bloqueada, sem formulário', await has('#configuration-identity'), false)

// --- V5: detalhe da ficha com retorno ao fluxo comercial ------------------
currentStep = 'api-expectativa-multiplas-versoes'

/**
 * Segundo cenário, **derivado dos dados**: item com mais de uma ficha de versão
 * ativa — condição que `CB1-E02` recusa (§8.2 linha 16) e que a tela passou a
 * nomear. Como `CB1-E02` só lista item com **uma** versão ativa, esse item é
 * justamente o que aparece no diagnóstico e não no formulário.
 */
const sheetRows = (await api('/api/v1/technical-sheets?per_page=100')).body?.data ?? []
/** Fichas com versão ativa por item — `CB1-E02` só lista item com **uma**. */
const activeByItem = new Map()
for (const row of sheetRows) {
  if (row.status !== 'active') continue
  activeByItem.set(row.catalog_item_id, (activeByItem.get(row.catalog_item_id) ?? 0) + 1)
}
const multiItemId = [...activeByItem.entries()]
  .filter(([, count]) => count > 1)
  .map(([id]) => id)[0] ?? null
const multiItem = multiItemId === null ? null : await measureItem(multiItemId)
const multiSheet = sheetRows
  .find((row) => row.catalog_item_id === multiItemId && row.status === 'active') ?? null

result.steps.cenarioMultiplasVersoes = {
  itemId: multiItemId,
  medida: multiItem,
  ficha: multiSheet === null ? null : { id: multiSheet.id, code: multiSheet.code },
}

currentStep = 'V5-detalhe-retorno'

if (multiItem === null || multiSheet === null) {
  throw new Error('dados sem item com 2+ fichas de versão ativa: cenário V5 indisponível')
}

const v5 = check('V5', 'Detalhe da ficha nomeia o item de origem e volta pela lista filtrada')

await goto(
  `/fichas-tecnicas/${multiSheet.id}?item=${multiItemId}&retorno=comercial`,
  '#sheet-detail-commercial-return',
)
const v5Notice = await textOf('#sheet-detail-commercial-return')
const v5BackLabel = await textOf('#fichas-tecnicas-detail-back')
const v5LinkLabel = await textOf('#sheet-detail-commercial-return-link')
/** O detalhe nomeia o item como a tela o conhece: código, depois nome, depois `#id`. */
const v5Sheet = await api(`/api/v1/technical-sheets/${multiSheet.id}`)
const v5Detail = v5Sheet.body?.data ?? {}
const v5ItemLabel = v5Detail.catalog_item_code || v5Detail.catalog_item_name
  || `#${v5Detail.catalog_item_id}`

expectText(v5, 'aviso nomeia o item de origem', v5Notice, `item ${v5ItemLabel}`)
expectText(v5, 'aviso repete a regra da versão única', v5Notice, UNIQUE_VERSION_RULE)
expect(v5, 'botão Voltar do detalhe', norm(v5BackLabel), 'Voltar')
expect(v5, 'ação de voltar ao comercial no detalhe', norm(v5LinkLabel), BACK_TO_COMMERCIAL_LABEL)

await capture('05-detalhe-retorno.png', '#sheet-detail-commercial-return')

await click('#fichas-tecnicas-detail-back')
const v5ToList = await waitForPath(`/fichas-tecnicas?catalog_item_id=${multiItemId}`)
await waitFor('#fichas-tecnicas-commercial-return')
await waitForResource(`catalog_item_id=${multiItemId}`, { timeout: 20000 })
const v5ExpectedRows = Math.min(multiItem.sheetsTotal, 10)
await waitForRows(v5ExpectedRows)
const v5Filter = await selectState('select[aria-label="Filtrar por produto"]')
const v5Rows = await rowCount()

expect(v5, 'Voltar leva à lista filtrada do item', v5ToList, true)
expect(v5, 'filtro da lista herdado do item', v5Filter?.value, String(multiItemId))
expect(v5, 'lista mostra as fichas medidas na API', v5Rows, v5ExpectedRows)

await click('#fichas-tecnicas-back-to-commercial')
const v5ToCommercial = await waitForPath(`/configuracoes-comerciais/nova?item=${multiItemId}`)
await waitFor('#configuration-eligibility-notice')
const v5Reason = await attrOf('#configuration-eligibility-notice', 'data-eligibility-reason')
const v5Guidance = await textOf('#configuration-eligibility-guidance')
const v5Title = await textOf('#configuration-eligibility-title')
const v5Actions = await idsOf('#configuration-eligibility-actions button')

expect(v5, 'volta leva à configuração do item de origem', v5ToCommercial, true)
expect(v5, 'condição medida é a de 2+ fichas com versão ativa', v5Reason,
  multiItem.expectedReason)
expect(v5, 'título nomeia a condição', norm(v5Title), 'O item tem mais de uma versão ativa')
expectText(
  v5,
  'instrução usa a contagem de versões ativas medida na API',
  v5Guidance,
  multiItem.expectedGuidance,
)
/**
 * Bloqueio efetivo: ou não há formulário, ou ele está inteiro em somente leitura
 * (nenhum campo habilitado e envio desabilitado) — ver `creationBlockState`.
 */
const v5Block = await creationBlockState()

expect(
  v5,
  'criação bloqueada: nenhum caminho de gravação',
  v5Block.hasForm === false
    || (v5Block.submitDisabled === true && v5Block.enabledControls === 0),
  true,
)
expect(v5, 'bloqueio não deixa campo editável', v5Block.enabledControls, 0)

result.steps.bloqueioMultiplasVersoes = v5Block
expect(v5, 'sem ação de criar ficha quando já existem fichas', v5Actions.includes(
  'configuration-eligibility-action-create-sheet',
), false)
expect(v5, 'ação de abrir as fichas do item', v5Actions.includes(
  'configuration-eligibility-action-open-sheets',
), true)

await capture('06-comercial-multiplas-versoes.png', '#configuration-eligibility-notice')

// --- V6: configuração comercial do item #511 (o fluxo que estava travado) --
currentStep = 'V6-comercial-511'

const v6 = check('V6', 'Item sem ficha: diagnóstico nomeado, ações permitidas e ida à criação com retorno')

await goto(
  `/configuracoes-comerciais/nova?item=${ORIGIN_ITEM_ID}`,
  '#configuration-eligibility-notice',
)
const v6Reason = await attrOf('#configuration-eligibility-notice', 'data-eligibility-reason')
const v6Title = await textOf('#configuration-eligibility-title')
const v6Message = await textOf('#configuration-eligibility-message')
const v6Guidance = await textOf('#configuration-eligibility-guidance')
const v6Actions = await idsOf('#configuration-eligibility-actions button')
const v6ActionLabels = await evaluate(
  'Array.from(document.querySelectorAll("#configuration-eligibility-actions button"))'
  + '.map((element) => element.textContent.trim())',
)

expect(v6, 'condição medida é a ausência de ficha', v6Reason, originItem.expectedReason)
expect(v6, 'API confirma 0 fichas para o item', originItem.sheetsTotal, 0)
expect(v6, 'título nomeia a condição', norm(v6Title), 'Falta a ficha técnica do item')
expect(
  v6,
  'mensagem repete a regra contratual',
  norm(v6Message),
  'O item não possui ficha técnica com versão ativa.',
)
expectText(v6, 'instrução diz o que fazer', v6Guidance, 'Este item ainda não tem ficha técnica.')
expect(
  v6,
  'ações oferecidas: criar ficha, ver fichas e catálogo',
  v6Actions,
  [
    'configuration-eligibility-action-create-sheet',
    'configuration-eligibility-action-open-sheets',
    'configuration-eligibility-action-open-catalog',
  ],
)
expect(v6, 'rótulos das ações', v6ActionLabels, [
  CREATE_SHEET_ACTION_LABEL,
  OPEN_SHEETS_ACTION_LABEL,
  'Voltar ao catálogo',
])
expect(v6, 'tela bloqueada, sem formulário', await has('#configuration-identity'), false)
expect(v6, 'sem escrita na tela de diagnóstico', callsIn(currentStep)
  .filter((entry) => entry.method !== 'GET').length, 0)

await capture('07-comercial-bloqueado-511.png', '#configuration-eligibility-notice')

await click('#configuration-eligibility-action-create-sheet')
const v6ToCreate = await waitForPath(`/fichas-tecnicas/nova?item=${ORIGIN_ITEM_ID}&retorno=comercial`)
await waitFor('#sheet_item')
const v6Preset = await waitUntil(
  `document.querySelector('#sheet_item').value === ${JSON.stringify(String(ORIGIN_ITEM_ID))}`,
  { timeout: 30000 },
)
const v6State = await novaFormState()

expect(v6, 'ação leva à criação da ficha do item, com retorno', v6ToCreate, true)
expect(v6, 'item do diagnóstico já escolhido no formulário', v6Preset, true)
expectText(v6, 'aviso de retorno presente na criação', v6State.notice, NOVA_RETURN_AVAILABLE)
expectText(v6, 'aviso da criação traz a volta ao comercial', v6State.notice,
  BACK_TO_COMMERCIAL_LABEL)

await click('#sheet-commercial-return-link')
const v6Back = await waitForPath(`/configuracoes-comerciais/nova?item=${ORIGIN_ITEM_ID}`)
await waitFor('#configuration-eligibility-notice')

expect(v6, 'volta fecha o ciclo no mesmo item', v6Back, true)
expect(
  v6,
  'diagnóstico reaparece igual ao início do ciclo',
  await attrOf('#configuration-eligibility-notice', 'data-eligibility-reason'),
  originItem.expectedReason,
)

// --- V7: sem os parâmetros, nada muda -------------------------------------
currentStep = 'V7-sem-parametros'

const v7 = check('V7', 'Sem item/retorno (ou com parâmetro incompleto) as telas ficam como antes')

const baselineSheets = await api('/api/v1/technical-sheets?per_page=10')
const baselineTotal = Number(baselineSheets.body?.meta?.total ?? 0)

await goto('/fichas-tecnicas', 'select[aria-label="Filtrar por produto"]')
await waitForResource('/technical-sheets?', { timeout: 20000 })
await waitForRows(Math.min(baselineTotal, 10))
const v7ListFilter = await selectState('select[aria-label="Filtrar por produto"]')
const v7ListRows = await rowCount()

expect(v7, 'lista sem aviso de retorno', await has('#fichas-tecnicas-commercial-return'), false)
expect(v7, 'filtro de produto começa vazio', v7ListFilter?.value, '')
expect(v7, 'lista sem filtro mostra as fichas da empresa', v7ListRows, Math.min(baselineTotal, 10))
expect(v7, 'ação de nova ficha segue disponível', await has('#fichas-tecnicas-new-sheet'), true)

await capture('08-lista-sem-parametros.png', 'select[aria-label="Filtrar por produto"]')

await goto('/fichas-tecnicas?retorno=comercial', 'select[aria-label="Filtrar por produto"]')
expect(v7, 'retorno sem item não inventa aviso', await has('#fichas-tecnicas-commercial-return'), false)

await goto('/fichas-tecnicas/nova', '#sheet_item')
const v7Nova = await novaFormState()

expect(v7, 'criação sem aviso de retorno', v7Nova.notice, null)
expect(v7, 'criação sem produto pré-escolhido', v7Nova.item?.value, '')

await goto(`/fichas-tecnicas/nova?item=${ORIGIN_ITEM_ID}`, '#sheet_item')
const v7NovaItemOnly = await waitUntil(
  `document.querySelector('#sheet_item').value === ${JSON.stringify(String(ORIGIN_ITEM_ID))}`,
  { timeout: 30000 },
)
const v7NovaItemOnlyState = await novaFormState()

expect(v7, 'item sozinho ainda pré-seleciona o produto', v7NovaItemOnly, true)
expect(v7, 'sem retorno, nenhum aviso comercial', v7NovaItemOnlyState.notice, null)

await goto(`/fichas-tecnicas/${multiSheet.id}`, '#fichas-tecnicas-detail-back')
expect(v7, 'detalhe sem aviso de retorno', await has('#sheet-detail-commercial-return'), false)

await goto('/configuracoes-comerciais/nova', 'body')
const v7CommercialMessage = await waitUntil(
  'document.body.innerText.includes("Item de catálogo não informado")',
  { timeout: 30000 },
)

expect(v7, 'configuração sem item pede a origem', v7CommercialMessage, true)

await capture('09-configuracao-sem-item.png')

// --- V8: higiene da rodada ------------------------------------------------
currentStep = 'V8-higiene'

const v8 = check('V8', 'Rodada sem escrita de negócio e sem erro inesperado')

const unsafe = responses.filter(
  (entry) => entry.method !== 'GET' && !entry.url.includes('/auth/login'),
)
const expectedConsole = [
  /** 404 do item 999999 e o 422/404 de rotas de apoio são o próprio cenário. */
  'Failed to load resource: the server responded with a status of 404',
  'Failed to load resource: the server responded with a status of 400',
]
const unexpectedConsole = consoleErrors.filter(
  (entry) => !expectedConsole.some((fragment) => entry.text.includes(fragment)),
)

result.steps.higiene = {
  requisicoes: responses.length,
  metodosNaoSeguros: unsafe.map((entry) => ({
    step: entry.step, method: entry.method, url: entry.url, status: entry.status,
  })),
  consoleErrors,
  unexpectedConsole,
}

expect(v8, 'nenhuma escrita de negócio', unsafe.length, 0)
expect(v8, 'nenhum erro de console inesperado', unexpectedConsole, [])
expect(v8, 'login respondeu 200 no navegador', responses.filter(
  (entry) => entry.url.includes('/auth/login') && entry.status === 200,
).length >= 1, true)
expect(v8, 'itens do roteiro medidos pela API', {
  origem: originItem.statuses,
  ausente: missingItem.catalogStatus,
}, {
  origem: { options: 200, catalogItem: 200, sheets: 200, activeSheets: 200 },
  ausente: null,
})

// --- Encerramento ---------------------------------------------------------
currentStep = 'encerramento'

checks.forEach((entry) => {
  entry.passed = entry.assertions.every((item) => item.ok)
})

const failedChecks = checks.filter((entry) => !entry.passed)
const totalAssertions = checks.reduce((sum, entry) => sum + entry.assertions.length, 0)
const passedAssertions = checks.reduce(
  (sum, entry) => sum + entry.assertions.filter((item) => item.ok).length,
  0,
)
const payload = { ...result }

finished = true

/**
 * Fechamento do navegador **antes** de gravar os artefatos: o resultado da
 * remoção do perfil faz parte da prova de contenção (a rodada 2 saía verde e
 * deixava o perfil em disco) e precisa aparecer no log, no JSON e no exit code.
 */
const profileRemoved = await closeBrowser()
socket.close()

payload.containment = {
  profileRemoved,
  profilePathRemovedAfterRun: !existsSync(PROFILE),
}

const summary = {
  checks: checks.length,
  checksPassed: checks.length - failedChecks.length,
  assertions: totalAssertions,
  assertionsPassed: passedAssertions,
  failed: failedChecks.map((entry) => entry.id),
  profileRemoved,
  veredito: failedChecks.length === 0 && profileRemoved ? 'APROVADO' : 'REPROVADO',
}

payload.finishedAt = new Date().toISOString()
payload.checks = checks
payload.screenshots = screenshots
payload.summary = summary

writeArtifact('fix02-qa.json', `${JSON.stringify(payload, null, 2)}\n`)

const lines = [
  'SPEC GRAF-COM-B1-FIX-02 — driver CDP (execução completa)',
  `executado em ${payload.generatedAt} · ${BASE_URL} · ${payload.viewport}`,
  '',
  ...checks.map((entry) => `${entry.passed ? 'OK   ' : 'FALHA'} ${entry.id} — ${entry.title}`
    + ` (${entry.assertions.filter((item) => item.ok).length}/${entry.assertions.length})`),
  '',
  `checks ${checks.length - failedChecks.length}/${checks.length}`
    + ` · asserções ${passedAssertions}/${totalAssertions}`
    + ` · capturas ${screenshots.length}`,
  `contenção: perfil do Chrome removido = ${profileRemoved} (${PROFILE})`,
  `veredito ${summary.veredito}`,
]

if (failedChecks.length > 0) {
  lines.push('', 'asserções que falharam:')

  for (const entry of failedChecks) {
    for (const item of entry.assertions.filter((candidate) => !candidate.ok)) {
      lines.push(`- ${entry.id} · ${item.label}: esperado ${JSON.stringify(item.expected)}`
        + ` / medido ${JSON.stringify(item.actual)}`)
    }
  }
}

writeArtifact('fix02-qa-run.log', `${lines.join('\n')}\n`)
console.log(redactText(lines.join('\n')))

await closeBrowser()
socket.close()

process.exit(failedChecks.length === 0 && profileRemoved ? 0 : 1)

// __APPEND__




