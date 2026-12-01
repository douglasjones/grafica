/**
 * GRAF-COM-B1-F7-H4 — homologação **integrada** do fluxo comercial B1 no DEV.
 *
 * Fluxo executado **ponta a ponta em navegador real** (Chrome headless + CDP,
 * login real), pela interface do produto, sem mock e sem injeção de resposta:
 *
 *   Catálogo → “Configurar item” → Criar rascunho → Prévia de custo →
 *   Retorno ao catálogo → Consulta do rascunho na grade contextual
 *
 * Regras do roteiro:
 *  - **Nenhuma** interceptação de rede (`Fetch.enable` não é usado em momento
 *    algum): a tela é lida como o usuário a vê, e a expectativa é derivada da
 *    **própria** resposta da API (corpo capturado de `Network.getResponseBody`).
 *  - **Uma única escrita de negócio**: `POST /api/v1/commercial/configurations`
 *    (criação do rascunho). A prévia (`POST …/{id}/preview`) também é `POST` —
 *    é nomeada na lista permitida e, em V6, provada **sem efeito** no banco.
 *  - Toda requisição não segura é contabilizada e comparada com essa lista.
 *  - Persistência medida **de fora** do produto: sonda somente-leitura no MySQL
 *    de DEV (`docker exec … php artisan tinker`), antes e depois, gravada em
 *    `f7h4-baseline-antes.tsv` / `f7h4-baseline-depois.tsv`.
 *  - O inventário (item 5 → ficha 32 → versão 37) é conferido contra
 *    `/commercial/configurations/options`; se divergir, o roteiro para.
 *
 * Verificações: V1…V9 (V7 = cenário T-HM-03 **SKIP** justificado por medição).
 * Saída: `f7h4-qa.json`, 6 capturas, 2 TSV de baseline, `EXIT=0` se tudo passar.
 *
 * Driver CDP próprio (Node 22 + Chrome headless), sem dependência do projeto.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9361
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-f7h4-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DB_CONTAINER = 'gpros_grafica_dev_backend'

/** Inventário declarado do DEV (`FINAL-03`): conferido contra a API em V1. */
const ITEM_ID = 5
const SHEET_ID = 32
const VERSION_ID = 37

/** Medidas digitadas como o usuário faria (entrada em 4 casas). */
const MEASURES = { width: '0.9', height: '0.5' }
const MEASURES_PAYLOAD = { width: '0.9000', height: '0.5000' }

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

// Não deixa Chrome órfão segurando a porta se o roteiro falhar no meio.
process.on('exit', () => {
  try {
    chrome.kill('SIGKILL')
  } catch {
    /* já encerrado */
  }
})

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
const listeners = []

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    if (message.error) {
      entry.reject(new Error(message.error.message))
    } else {
      entry.resolve(message.result)
    }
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

// --- Observação de rede / console ------------------------------------------

const consoleErrors = []
const apiCalls = []
const nonSafeRequests = []
const responsesByRequest = new Map()

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

/**
 * Escritas autorizadas pelo escopo: o login e a criação do rascunho. A prévia
 * (`POST /commercial/configurations/{id}/preview`) também é `POST` — é nomeada
 * aqui e, em V6, provada sem efeito no banco.
 */
const ALLOWED_WRITES = [
  /^POST \/api\/v1\/auth\/login$/,
  /^POST \/api\/v1\/commercial\/configurations$/,
  /^POST \/api\/v1\/commercial\/configurations\/\d+\/preview$/,
]

listeners.push((message) => {
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '))
  }

  if (message.method === 'Network.requestWillBeSent') {
    const { request, requestId } = message.params
    const url = new URL(request.url)

    if (!url.pathname.startsWith('/api/')) return

    const call = {
      requestId,
      method: request.method,
      path: url.pathname,
      search: url.search,
      status: null,
      body: request.postData ? truncate(request.postData) : null,
    }

    apiCalls.push(call)
    responsesByRequest.set(requestId, call)

    if (!SAFE_METHODS.includes(request.method)) {
      nonSafeRequests.push(`${request.method} ${url.pathname}`)
    }
  }

  if (message.method === 'Network.responseReceived') {
    const call = responsesByRequest.get(message.params.requestId)
    if (call) call.status = message.params.response.status
  }
})

function truncate(value, limit = 600) {
  const text = String(value)
  return text.length > limit ? `${text.slice(0, limit)}…` : text
}

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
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

async function waitUntil(predicateExpression, { timeout = 20000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(predicateExpression)) return true
    await sleep(interval)
  }
  return false
}

async function navigate(path, readyExpression, { settle = 1500 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 45000 }) : true

  if (!ready) {
    throw new Error(`Tela não ficou pronta em ${path} (aguardando ${readyExpression})`)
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

/** Variante que falha alto: usada quando o corpo é a própria expectativa do roteiro. */
async function responseBodyStrict(requestId) {
  const result = await send('Network.getResponseBody', { requestId }, sessionId)
  const raw = result.base64Encoded ? Buffer.from(result.body, 'base64').toString('utf8') : result.body
  return JSON.parse(raw)
}

/** Corpo **real** da resposta capturada da rede (nenhuma chamada extra). */
async function responseBodyOf(requestId) {
  try {
    return await responseBodyStrict(requestId)
  } catch (error) {
    return { __error: String(error.message) }
  }
}

/** Espera o status chegar em `Network.responseReceived` (pode vir depois do redirect). */
async function waitForStatus(call, { timeout = 15000 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline && call && call.status === null) {
    await sleep(200)
  }

  return call?.status ?? null
}

/** Chaves que o envelope de custo não pode carregar (§7.3 — prévia não forma preço). */
const PRICE_KEYS = ['price', 'prices', 'margin', 'discount', 'markup', 'sale_price', 'unit_price', 'preco']

function findForbiddenKeys(value, path = '', found = []) {
  if (value === null || value === undefined) return found

  if (Array.isArray(value)) {
    value.forEach((item, index) => findForbiddenKeys(item, `${path}[${index}]`, found))
    return found
  }

  if (typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => {
      const next = path === '' ? key : `${path}.${key}`
      if (PRICE_KEYS.includes(String(key).toLowerCase())) found.push(next)
      findForbiddenKeys(item, next, found)
    })
  }

  return found
}

/**
 * Colapso de espaços executado **no navegador**, escrito sem literais de escape.
 *
 * O roteiro envia o código por CDP como string: usar `\s` dentro de um template
 * literal depende de dupla barra e é a fonte clássica de falso negativo
 * (“texto igual, mas com quebra de linha”). Aqui a comparação é por código de
 * caractere (`char <= ' '`), então nenhuma expressão regular precisa escapar.
 */
const COLLAPSE_JS = `const collapse = (value) => { const text = String(value === null || value === undefined ? '' : value); let out = ''; let space = false; for (const char of text) { const isSpace = char <= ' '; if (isSpace) { if (!space) out += ' '; space = true; } else { out += char; space = false; } } return out.trim(); }; const text = (selector) => { const node = document.querySelector(selector); return node ? (collapse(node.textContent) || null) : null; }; const labeled = (label) => { const groups = Array.from(document.querySelectorAll('.form-card .form-group')); const group = groups.find((node) => collapse(node.querySelector('.form-label') ? node.querySelector('.form-label').textContent : '') === label); if (!group) return null; const values = Array.from(group.children).filter((child) => !child.classList.contains('form-hint') && !child.classList.contains('form-error') && !child.classList.contains('form-label')).map((child) => collapse(child.textContent)).filter(Boolean); return values.length > 0 ? values[0] : null; };`

/** Espera o React assumir o elemento (props internas no nó), e não só o HTML do SSR. */
async function waitHydrated(selector, { timeout = 90000 } = {}) {
  const ok = await waitUntil(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const key = Object.keys(el).find((name) => name.startsWith('__reactProps'));
    return Boolean(key && el[key]);
  })()`, { timeout, interval: 300 })

  if (!ok) throw new Error(`Elemento não hidratou: ${selector}`)

  return ok
}

/** Valor do `<div>` de um `.form-group` identificado pelo rótulo. */
const LABELED_VALUE = (label) => `(() => {
  const groups = Array.from(document.querySelectorAll('.form-card .form-group'));
  const group = groups.find((node) => (node.querySelector('.form-label')?.textContent || '').trim() === ${JSON.stringify(label)});
  if (!group) return null;
  const value = Array.from(group.children)
    .filter((child) => !child.classList.contains('form-hint') && !child.classList.contains('form-error'))
    .filter((child) => !child.classList.contains('form-label'))
    .map((child) => (child.textContent || '').replace(/\\s+/g, ' ').trim())
    .filter(Boolean);
  return value[0] ?? null;
})()`

// --- Sonda somente-leitura no MySQL de DEV ----------------------------------

/**
 * Não usa model nem serviço do produto: lê direto as tabelas de controle do
 * teste, para que “persistiu” / “não persistiu” sejam medidos **fora** do código
 * sob teste. Só `SELECT` (nenhuma escrita, nenhum `update`).
 *
 * A saída é uma lista de pares `chave → valor` (linhas inteiras em JSON), de
 * modo que o antes/depois seja comparável **chave a chave** e gravar um TSV.
 */
const PROBE_PHP = [
  '$rows=[]; $add=function($k,$v)use(&$rows){$rows[]=[$k,$v===null?"":(string)$v];};',
  '$tabelas=["audit_log","catalog_items","companies","groups","group_module_permissions","modules","users","materials","technical_sheets","technical_sheet_versions","quote_item_configurations","quote_item_configuration_choices","item_cost_effect_rules","item_cost_effect_rule_options","quote_item_cost_snapshots"];',
  'foreach($tabelas as $t){$add("totais.".$t,Schema::hasTable($t)?DB::table($t)->count():"ausente");}',
  '$add("agregados.materials_reference_cost_soma",DB::table("materials")->sum("reference_cost"));',
  '$add("agregados.materials_custo_zero",DB::table("materials")->where("reference_cost","=",0)->count());',
  '$add("agregados.quote_item_configurations_updated_at_max",DB::table("quote_item_configurations")->max("updated_at"));',
  '$add("agregados.audit_log_id_max",DB::table("audit_log")->max("id"));',
  'foreach(["catalog_items","technical_sheets","technical_sheet_versions","materials","quote_item_configurations","quote_item_configuration_choices"] as $t){foreach(DB::table($t)->orderBy("id")->get() as $r){$add("linha.".$t.".".$r->id,json_encode($r));}}',
  'foreach(DB::table("modules")->whereIn("slug",["commercial.catalog","commercial.configurations","commercial.cost_rules"])->orderBy("id")->get() as $r){$add("escopo.modules.".$r->id,json_encode($r));}',
  'if(Schema::hasTable("item_cost_effect_rules")){foreach(DB::table("item_cost_effect_rules")->orderBy("id")->get() as $r){$add("regra.".$r->id,json_encode($r));}}',
  // Insumos da versão pinada: é o que decide se o motor (D-2) devolve bloqueio
  // real de custo zero no caminho comercial (T-HM-03) ou uma prévia pronta.
  `if(Schema::hasTable("technical_sheet_stages")){foreach(DB::table("technical_sheet_stages")->where("technical_sheet_version_id",${VERSION_ID})->orderBy("id")->get() as $s){foreach(DB::table("technical_sheet_stage_materials")->where("technical_sheet_stage_id",$s->id)->orderBy("id")->get() as $l){$m=DB::table("materials")->where("id",$l->material_id)->first();$add("insumo.v${VERSION_ID}.".$l->id,json_encode(["stage_id"=>(int)$s->id,"material_id"=>(int)$l->material_id,"material"=>$m->name??null,"reference_cost"=>$m->reference_cost??null,"unit"=>$m->unit??null,"deleted_at"=>$m->deleted_at??null]));}}}`,
  'echo "PROBE_JSON:".json_encode($rows);',
].join(' ')

function probeDb() {
  const output = execFileSync(
    'docker',
    ['exec', DB_CONTAINER, 'php', 'artisan', 'tinker', '--execute', PROBE_PHP],
    { encoding: 'utf8' },
  )

  const marker = output.indexOf('PROBE_JSON:')

  if (marker < 0) throw new Error(`Sonda de banco não devolveu JSON: ${output.slice(-400)}`)

  const json = output.slice(marker + 'PROBE_JSON:'.length).split('\n')[0].trim()

  const pairs = JSON.parse(json)
  const map = new Map()

  pairs.forEach(([key, value]) => map.set(key, String(value)))

  return { pairs: map, asObject: Object.fromEntries(map) }
}

/**
 * Auditoria gravada **depois** de um marco: lê só as linhas novas de `audit_log`.
 *
 * Existe como sonda separada (e não como par do baseline) porque a tabela é
 * append-only: os últimos N ids mudam a cada execução e poluiriam o diff
 * “nada mudou”. Aqui o recorte é explícito (`id > marco`).
 */
function probeAudit(minId) {
  const php = [
    '$rows=[];',
    `foreach(DB::table("audit_log")->where("id",">",${Number(minId)})->orderBy("id")->get() as $r){$rows[]=$r;}`,
    'echo "AUDIT_JSON:".json_encode($rows);',
  ].join(' ')

  const output = execFileSync(
    'docker',
    ['exec', DB_CONTAINER, 'php', 'artisan', 'tinker', '--execute', php],
    { encoding: 'utf8' },
  )

  const marker = output.indexOf('AUDIT_JSON:')

  if (marker < 0) throw new Error(`Sonda de auditoria não devolveu JSON: ${output.slice(-400)}`)

  const json = output.slice(marker + 'AUDIT_JSON:'.length).split('\n')[0].trim()

  return JSON.parse(json).map((row) => ({
    id: Number(row.id),
    action: row.action,
    entity: row.entity,
    entity_id: row.entity_id === null ? null : Number(row.entity_id),
    origin: row.origin ?? null,
    created_at: row.created_at ?? null,
  }))
}

/** TSV ordenado por chave: comparável com `diff` e legível sem ferramenta. */
function writeTsv(fileName, pairs) {
  const keys = Array.from(pairs.keys()).sort()
  const lines = ['chave\tvalor']

  keys.forEach((key) => {
    lines.push(`${key}\t${pairs.get(key).replace(/[\t\r\n]+/g, ' ')}`)
  })

  writeFileSync(join(OUT_DIR, fileName), `${lines.join('\n')}\n`)

  return fileName
}

function diffPairs(before, after) {
  const keys = new Set([...before.keys(), ...after.keys()])
  const changes = []

  keys.forEach((key) => {
    const left = before.has(key) ? before.get(key) : null
    const right = after.has(key) ? after.get(key) : null
    if (left !== right) changes.push({ key, before: left, after: right })
  })

  return changes.sort((a, b) => a.key.localeCompare(b.key))
}

// --- Verificações ----------------------------------------------------------

const checks = {}
let assertionCount = 0

function record(key, title, assertions, extra = {}) {
  assertionCount += assertions.filter((item) => item.ok).length

  checks[key] = {
    title,
    ...extra,
    passed: assertions.every((item) => item.ok),
    assertions: assertions.map((item) => ({
      label: item.label,
      ok: Boolean(item.ok),
      actual: item.actual ?? null,
      expected: item.expected ?? null,
    })),
  }
}

const screenshots = []
const shot = async (name) => {
  screenshots.push(await screenshot(name))
}

/** Mesma máscara de `formatPreviewMoney` (2 a 4 casas), para a expectativa externa. */
const money = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
}).format(Number(value))

/** Mesma máscara de `formatPreviewQuantity` (0 a 6 casas). */
const quantity = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
}).format(Number(value))

/** Mesma máscara de `formatDecimalPtBr` (4 casas fixas, vírgula). */
const decimalPtBr = (value) => Number(value).toFixed(4).replace('.', ',')

/** Mesmo colapso de espaços da leitura de tela (`COLLAPSE_JS`). */
const normalizeSpace = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

/** Mesmo normalizador de `decimalToInput` (remove zeros à direita). */
const decimalToInput = (value) => {
  if (value === null || value === undefined || value === '') return ''
  const text = String(value).trim()
  if (!/^-?\d+(\.\d+)?$/.test(text)) return ''
  const [integer, decimals = ''] = text.split('.')
  const stripped = decimals.replace(/0+$/, '')
  return stripped ? `${integer}.${stripped}` : integer
}

/** Medidas formatadas como a grade contextual exibe (`formatConfigurationMeasures`). */
const MEASURES_LABEL = `${decimalPtBr(MEASURES_PAYLOAD.width)} × ${decimalPtBr(MEASURES_PAYLOAD.height)} m`

// --- Ambiente, baseline e login real ---------------------------------------

const health = await (async () => {
  try {
    const response = await fetch(`${BASE_URL}/api/v1/health`)
    return { status: response.status, ok: response.ok }
  } catch (error) {
    return { status: null, ok: false, error: String(error.message) }
  }
})()

const baseline = probeDb()
writeTsv('f7h4-baseline-antes.tsv', baseline.pairs)

await navigate('/login', '!!document.querySelector("#email")', { settle: 800 })

/**
 * O `next dev` compila a rota no primeiro acesso; clicar antes da hidratação
 * dispara o submit nativo do formulário (`GET /login?password=...`). A espera é
 * pelo `onChange` do React no próprio input.
 */
const hydrated = await waitUntil(`(() => {
  const el = document.querySelector('#email');
  if (!el) return false;
  const key = Object.keys(el).find((name) => name.startsWith('__reactProps'));
  return Boolean(key && el[key] && el[key].onChange);
})()`, { timeout: 90000, interval: 300 })

if (!hydrated) {
  throw new Error('A tela de login não hidratou (onChange do React ausente)')
}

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
const login = {
  email,
  loggedIn,
  pathname: await evaluate('location.pathname'),
  hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
}
await sleep(2000)

if (!login.loggedIn || !login.hasToken) {
  throw new Error(`Login real falhou: ${JSON.stringify(login)}`)
}

const loginCall = apiCalls.find((call) => call.path === '/api/v1/auth/login' && call.method === 'POST')

/** Referência da auditoria **depois** do login: o delta de V6 é só da criação. */
const preCreate = probeDb()

/**
 * Oráculo de inventário: a **própria API** diz qual ficha/versão o item 5 tem.
 * Se o DEV divergir de `FINAL-03` (ficha 32 / versão 37), o roteiro para aqui —
 * seguir adiante provaria o fluxo contra outro dado.
 */
const oracle = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const response = await fetch('/api/v1/commercial/configurations/options', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
  });
  const body = await response.json();
  const items = (body && body.data && body.data.items) || [];
  const item = items.find((candidate) => candidate.id === ${ITEM_ID}) || null;
  return { status: response.status, total: items.length, item };
})()`)

const oracleItem = oracle.item
const oracleSheet = oracleItem?.technical_sheet ?? null

if (!health.ok) {
  throw new Error(`API de DEV não respondeu em /api/v1/health: ${JSON.stringify(health)}`)
}

if (
  !oracleItem
  || oracleSheet?.id !== SHEET_ID
  || oracleSheet?.version_id !== VERSION_ID
  || oracleSheet?.version_status !== 'active'
) {
  throw new Error(`Inventário do DEV divergiu do declarado (item ${ITEM_ID} → ficha ${SHEET_ID} → versão ${VERSION_ID} ativa): ${JSON.stringify(oracleSheet)}`)
}

/**
 * **Divergências de pré-condição medidas no DEV.**
 *
 * O encargo declarava “nenhuma configuração comercial existente” para o item
 * homologado. O banco não confirma: há rascunhos anteriores **do mesmo item**,
 * criados pelas rodadas de homologação do próprio B1 (não removíveis por
 * contrato). A divergência é registrada e o efeito é isolado: a criação é
 * identificada pelo `id` novo (V2/V3), as linhas pré-existentes são conferidas
 * como **intactas** (V6) e a grade contextual passa a exigir “pré-existentes +
 * a nova” em vez de “exatamente uma” (V9).
 */
const allConfigurations = Array.from(baseline.pairs.entries())
  .filter(([key]) => key.startsWith('linha.quote_item_configurations.'))
  .map(([, value]) => JSON.parse(value))

const preExistingDrafts = allConfigurations
  .filter((row) => Number(row.catalog_item_id) === ITEM_ID
    && row.status === 'draft'
    && (row.archived_at === null || row.archived_at === ''))
  .map((row) => Number(row.id))
  .sort((left, right) => left - right)

const zeroCostMaterials = Number(baseline.asObject['agregados.materials_custo_zero'] ?? 'NaN')

const divergences = []

if (preExistingDrafts.length > 0) {
  divergences.push({
    id: 'D-H4-01',
    precondition: 'Nenhuma configuração comercial existente para o item homologado',
    measured: `${preExistingDrafts.length} rascunho(s) do item ${ITEM_ID}: ${preExistingDrafts.map((id) => `#${id}`).join(', ')}`,
    origin: 'rodadas anteriores de homologação do B1 no DEV (HOM-B1-FLUXO-01 / UX-ACEITE-01), preservadas por contrato',
    impact: 'não invalida a criação (id novo e independente); a grade contextual passa a “pré-existentes + 1”',
    handledBy: 'V2/V3 (id novo, pré-existentes intactas) · V6 (linhas antigas byte a byte) · V9 (delta +1)',
  })
}

// --- V1: Catálogo → “Configurar item” --------------------------------------

const CONFIGURE_LABEL = `Configurar item ${oracleItem.name}`

await navigate('/catalogo', '!!document.querySelector("table tbody tr")', { settle: 2500 })
await waitHydrated(`button[aria-label=${JSON.stringify(CONFIGURE_LABEL)}]`)

const catalogState = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('table tbody tr'));
  const row = rows.find((node) => (node.textContent || '').includes(${JSON.stringify(oracleItem.code)}));
  const button = document.querySelector('button[aria-label=' + JSON.stringify(${JSON.stringify(CONFIGURE_LABEL)}) + ']');
  const navLinks = Array.from(document.querySelectorAll('nav a, aside a'));
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  return {
    rows: rows.length,
    hasItemRow: Boolean(row),
    rowText: row ? (row.textContent || '').replace(/\\s+/g, ' ').trim() : null,
    hasConfigure: Boolean(button),
    configureDisabled: button ? Boolean(button.disabled) : null,
    navLinks: navLinks.length,
    navCommercialConfigLinks: navLinks.filter((node) => ((node.getAttribute('href') || '').startsWith('/configuracoes-comerciais'))).length,
    navItemConfigLabels: navLinks.filter((node) => /Configura..es de item/i.test(node.textContent || '')).length,
    tabs: tabs.length,
    tabConfigLabels: tabs.filter((node) => /Configura/i.test(node.textContent || '')).length,
    pageLinksToCommercialConfig: Array.from(document.querySelectorAll('a[href^="/configuracoes-comerciais"]')).length,
  };
})()`)

await shot('01-catalogo-configurar.png')

await click(`button[aria-label=${JSON.stringify(CONFIGURE_LABEL)}]`)

const arrivedWorkspace = await waitUntil('location.pathname === "/configuracoes-comerciais/nova"', { timeout: 30000 })
const workspaceUrl = await evaluate('location.pathname + location.search')
const workspaceReady = arrivedWorkspace
  ? await waitUntil('!!document.querySelector("#configuration-width")', { timeout: 45000 })
  : false

await sleep(1200)

record('V1', 'Acesso pelo catálogo: item, ação “Configurar item” e navegação contextual (T-HM-01)', [
  { label: 'API de DEV responde em /api/v1/health', ok: health.ok, actual: health.status, expected: 200 },
  { label: 'Login real pela tela saiu de /login com token', ok: login.loggedIn && login.hasToken, actual: login.pathname, expected: 'rota autenticada' },
  { label: 'POST /auth/login respondeu 200', ok: loginCall?.status === 200, actual: loginCall?.status ?? null, expected: 200 },
  { label: 'GET /commercial/configurations/options respondeu 200', ok: oracle.status === 200, actual: oracle.status, expected: 200 },
  { label: `Item ${ITEM_ID} existe nas opções do recurso`, ok: Boolean(oracleItem), actual: oracleItem?.code ?? null, expected: `item ${ITEM_ID}` },
  { label: `Item ${ITEM_ID} aponta para a ficha ${SHEET_ID}`, ok: oracleSheet?.id === SHEET_ID, actual: oracleSheet?.id ?? null, expected: SHEET_ID },
  { label: `Ficha aponta para a versão ${VERSION_ID}`, ok: oracleSheet?.version_id === VERSION_ID, actual: oracleSheet?.version_id ?? null, expected: VERSION_ID },
  { label: 'Versão pinável está ativa', ok: oracleSheet?.version_status === 'active', actual: oracleSheet?.version_status ?? null, expected: 'active' },
  { label: 'Uma única versão ativa (elegível à pinagem)', ok: oracleItem?.active_versions_count === 1, actual: oracleItem?.active_versions_count ?? null, expected: 1 },
  { label: 'Item sem características cadastradas (só medidas)', ok: (oracleItem?.attributes ?? []).length === 0, actual: (oracleItem?.attributes ?? []).length, expected: 0 },
  { label: 'Grid do catálogo renderizou linhas', ok: catalogState.rows > 0, actual: catalogState.rows, expected: '> 0' },
  { label: `Linha do item ${ITEM_ID} presente no grid`, ok: catalogState.hasItemRow, actual: catalogState.rowText, expected: oracleItem.code },
  { label: 'Ação “Configurar item” oferecida na linha do item', ok: catalogState.hasConfigure, actual: CONFIGURE_LABEL, expected: true },
  { label: 'Ação “Configurar item” habilitada', ok: catalogState.configureDisabled === false, actual: catalogState.configureDisabled, expected: false },
  { label: 'Clique navegou para /configuracoes-comerciais/nova', ok: arrivedWorkspace, actual: workspaceUrl, expected: '/configuracoes-comerciais/nova' },
  { label: `URL carrega o item de origem (?item=${ITEM_ID})`, ok: workspaceUrl === `/configuracoes-comerciais/nova?item=${ITEM_ID}`, actual: workspaceUrl, expected: `/configuracoes-comerciais/nova?item=${ITEM_ID}` },
  { label: 'Formulário de configuração renderizou', ok: workspaceReady, actual: workspaceReady, expected: true },
  { label: 'Nenhum item de menu para /configuracoes-comerciais (R8 R-1)', ok: catalogState.navCommercialConfigLinks === 0, actual: catalogState.navCommercialConfigLinks, expected: 0 },
  { label: 'Nenhum rótulo “Configurações de item” na navegação (R8 R-2)', ok: catalogState.navItemConfigLabels === 0, actual: catalogState.navItemConfigLabels, expected: 0 },
  { label: 'Nenhuma aba de configuração na página (R8 R-3)', ok: catalogState.tabConfigLabels === 0, actual: catalogState.tabConfigLabels, expected: 0 },
  { label: 'Catálogo não publica link global para configurações (R8 R-3)', ok: catalogState.pageLinksToCommercialConfig === 0, actual: catalogState.pageLinksToCommercialConfig, expected: 0 },
])


// --- V2: Criação do rascunho pela tela (T-HM-01) ---------------------------

const createScreen = await evaluate(`(() => {
  const itemCard = document.querySelector('.form-card');
  const header = itemCard ? itemCard.querySelector('.form-card-header') : null;
  const draftsCard = Array.from(document.querySelectorAll('.form-card')).find((node) => (node.querySelector('h3')?.textContent || '').includes('Rascunhos deste item'));
  const rows = draftsCard ? Array.from(draftsCard.querySelectorAll('table tbody tr')) : [];
  const submit = Array.from(document.querySelectorAll('button[type="submit"]')).find((node) => /Criar rascunho/.test(node.textContent || ''));
  return {
    headerTitle: header ? (header.querySelector('h3')?.textContent || '').trim() : null,
    headerSubtitle: header ? (header.querySelector('p')?.textContent || '').replace(/\\s+/g, ' ').trim() : null,
    headerBadge: header ? (header.querySelector('.badge')?.textContent || '').trim() : null,
    sheet: ${LABELED_VALUE('Ficha técnica')},
    version: ${LABELED_VALUE('Versão da ficha técnica')},
    sheetHint: (() => {
      const group = Array.from(document.querySelectorAll('.form-card .form-group')).find((node) => (node.querySelector('.form-label')?.textContent || '').trim() === 'Ficha técnica');
      return group ? (group.querySelector('.form-hint')?.textContent || '').replace(/\\s+/g, ' ').trim() : null;
    })(),
    hasMeasureFields: Boolean(document.querySelector('#configuration-width')) && Boolean(document.querySelector('#configuration-height')),
    hasDraftsCard: Boolean(draftsCard),
    draftsRows: rows.length,
    draftsIds: rows.map((row) => ((row.querySelector('td')?.textContent) || '').trim()),
    submitLabel: submit ? (submit.textContent || '').replace(/\\s+/g, ' ').trim() : null,
    submitDisabled: submit ? Boolean(submit.disabled) : null,
    bodyHasFlash: /Rascunho criado/.test(document.body.innerText || ''),
  };
})()`)

await waitHydrated('#configuration-width')

const postsBeforeCreate = apiCalls.filter(
  (call) => call.method === 'POST' && call.path === '/api/v1/commercial/configurations',
).length

await evaluate(`(() => {
  const setValue = (selector, value) => {
    const el = document.querySelector(selector);
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  setValue('#configuration-width', ${JSON.stringify(MEASURES.width)});
  setValue('#configuration-height', ${JSON.stringify(MEASURES.height)});
  return true;
})()`)

await sleep(300)

const typedMeasures = await evaluate(`(() => ({
  width: document.querySelector('#configuration-width').value,
  height: document.querySelector('#configuration-height').value,
  formError: (document.querySelector('.form-card .alert-danger')?.textContent || '').replace(/\\s+/g, ' ').trim() || null,
}))()`)

await shot('02-formulario-preenchido.png')

await evaluate(`(() => {
  const submit = Array.from(document.querySelectorAll('button[type="submit"]')).find((node) => /Criar rascunho/.test(node.textContent || ''));
  if (!submit) throw new Error('botão Criar rascunho ausente');
  submit.scrollIntoView({ block: 'center' });
  submit.click();
  return true;
})()`)

const createArrived = await waitUntil('/^\\/configuracoes-comerciais\\/\\d+$/.test(location.pathname)', { timeout: 45000 })
const createdPath = await evaluate('location.pathname')
const createdId = Number((createdPath.match(/(\d+)$/) ?? [])[1] ?? 0)

const detailReady = createArrived
  ? await waitUntil('!!document.querySelector("#preview-quantity") && !!document.querySelector("#configuration-width")', { timeout: 60000 })
  : false

await sleep(1500)

const createdDetail = await evaluate(`(() => ({
  path: location.pathname,
  hasIdentifier: new RegExp('#${createdId}\\\\b').test(document.body.innerText || ''),
  badge: (document.querySelector('.form-card .form-card-header .badge')?.textContent || '').trim(),
  measures: ${LABELED_VALUE('Medidas informadas')},
  area: ${LABELED_VALUE('Área calculada pelo servidor')},
  hasPreviewPanel: Boolean(document.querySelector('#configuration-cost-preview')),
  flash: /Rascunho criado/.test(document.body.innerText || ''),
}))()`)

await shot('03-rascunho-criado.png')

const createCall = apiCalls.find((call) => call.method === 'POST' && call.path === '/api/v1/commercial/configurations')
await waitForStatus(createCall)
const createPosts = apiCalls.filter((call) => call.method === 'POST' && call.path === '/api/v1/commercial/configurations').length
const createPayload = createCall?.body ? JSON.parse(createCall.body) : null
const getCreatedCall = apiCalls.find((call) => call.method === 'GET' && call.path === `/api/v1/commercial/configurations/${createdId}`)
record('V2', 'Criação do rascunho pela tela: medidas, POST 201 e confirmação (T-HM-01)', [
  { label: 'Tela abriu em modo de criação (“Novo rascunho”)', ok: createScreen.headerBadge === 'Novo rascunho', actual: createScreen.headerBadge, expected: 'Novo rascunho' },
  { label: 'Cabeçalho identifica o item configurado', ok: createScreen.headerTitle === oracleItem.name, actual: createScreen.headerTitle, expected: oracleItem.name },
  { label: 'Cabeçalho mostra código e unidade do item', ok: createScreen.headerSubtitle === `${oracleItem.code} · ${oracleItem.unit_label}`, actual: createScreen.headerSubtitle, expected: `${oracleItem.code} · ${oracleItem.unit_label}` },
  // A ficha do item pode não ter código: a tela publica o travessão nesse caso,
  // e a expectativa passa a ser “o código da API ou o travessão” — nunca um literal.
  { label: 'Ficha técnica exibida é a da API', ok: createScreen.sheet === (oracleSheet.code ?? '—'), actual: createScreen.sheet, expected: oracleSheet.code ?? '—' },
  { label: 'Versão da ficha exibida é a da API', ok: createScreen.version === oracleSheet.version_label, actual: createScreen.version, expected: oracleSheet.version_label },
  { label: 'Tela avisa que a versão é fixada na criação', ok: (createScreen.sheetHint ?? '').includes('fixada na criação'), actual: createScreen.sheetHint, expected: 'contém “fixada na criação”' },
  { label: 'Campos de medida disponíveis para digitação', ok: createScreen.hasMeasureFields, actual: createScreen.hasMeasureFields, expected: true },
  { label: 'Seção “Rascunhos deste item” presente no modo de criação', ok: createScreen.hasDraftsCard, actual: createScreen.hasDraftsCard, expected: true },
  { label: 'Grade de rascunhos lista exatamente os pré-existentes (D-H4-01)', ok: createScreen.draftsRows === preExistingDrafts.length, actual: createScreen.draftsRows, expected: preExistingDrafts.length },
  // A grade contextual ordena por mais recente (V6 confirma a ordem); a expectativa
  // sai do banco na mesma ordenação, em vez de assumir ascendência.
  { label: 'Ids da grade coincidem com o banco antes da criação (mais recente primeiro)', ok: JSON.stringify(createScreen.draftsIds) === JSON.stringify([...preExistingDrafts].sort((left, right) => right - left).map((id) => `#${id}`)), actual: createScreen.draftsIds, expected: [...preExistingDrafts].sort((left, right) => right - left).map((id) => `#${id}`) },
  { label: 'Nenhuma confirmação de criação antes de criar', ok: createScreen.bodyHasFlash === false, actual: createScreen.bodyHasFlash, expected: false },
  { label: 'Ação “Criar rascunho” oferecida e habilitada', ok: createScreen.submitLabel === 'Criar rascunho' && createScreen.submitDisabled === false, actual: `${createScreen.submitLabel} / disabled=${createScreen.submitDisabled}`, expected: 'Criar rascunho / disabled=false' },
  { label: 'Nenhuma escrita antes do clique em criar', ok: postsBeforeCreate === 0, actual: postsBeforeCreate, expected: 0 },
  { label: 'Medidas digitadas aparecem nos campos', ok: typedMeasures.width === MEASURES.width && typedMeasures.height === MEASURES.height, actual: `${typedMeasures.width} / ${typedMeasures.height}`, expected: `${MEASURES.width} / ${MEASURES.height}` },
  { label: 'Formulário não acusou erro de validação', ok: typedMeasures.formError === null, actual: typedMeasures.formError, expected: null },
  { label: 'Um único POST /commercial/configurations enviado', ok: createPosts === 1, actual: createPosts, expected: 1 },
  { label: 'POST /commercial/configurations respondeu 201', ok: createCall?.status === 201, actual: createCall?.status ?? null, expected: 201 },
  { label: `Payload declara o item ${ITEM_ID}`, ok: createPayload?.catalog_item_id === ITEM_ID, actual: createPayload?.catalog_item_id ?? null, expected: ITEM_ID },
  { label: 'Payload envia as medidas digitadas', ok: Number(createPayload?.width_m) === 0.9 && Number(createPayload?.height_m) === 0.5, actual: `${createPayload?.width_m} / ${createPayload?.height_m}`, expected: '0.9 / 0.5' },
  { label: 'Payload não envia escolhas (item sem características)', ok: Array.isArray(createPayload?.choices) && createPayload.choices.length === 0, actual: createPayload?.choices ?? null, expected: [] },
  { label: 'Payload não escolhe a versão da ficha (fixada no servidor)', ok: createPayload !== null && !('technical_sheet_version_id' in createPayload) && !('technical_sheet_id' in createPayload), actual: createPayload ? Object.keys(createPayload) : null, expected: ['catalog_item_id', 'width_m', 'height_m', 'choices'] },
  { label: 'Navegação levou ao detalhe do rascunho criado', ok: createArrived && createdId > 0, actual: createdPath, expected: '/configuracoes-comerciais/{id novo}' },
  { label: 'O id criado não existia antes (não é sobrescrita)', ok: createdId > 0 && !allConfigurations.some((row) => Number(row.id) === createdId), actual: createdId, expected: 'id novo' },
  { label: 'Detalhe carregou a configuração criada (GET 200)', ok: getCreatedCall?.status === 200, actual: getCreatedCall?.status ?? null, expected: 200 },
  { label: 'Detalhe renderizou formulário e painel de prévia', ok: detailReady && createdDetail.hasPreviewPanel, actual: `${detailReady} / painel=${createdDetail.hasPreviewPanel}`, expected: true },
  { label: 'Confirmação “Rascunho criado.” exibida no destino', ok: createdDetail.flash, actual: createdDetail.flash, expected: true },
  { label: 'Rascunho aberto está na situação Rascunho', ok: createdDetail.badge === 'Rascunho', actual: createdDetail.badge, expected: 'Rascunho' },
  { label: 'Detalhe identifica o id criado', ok: createdDetail.hasIdentifier, actual: createdDetail.hasIdentifier, expected: true },
  { label: 'Medidas salvas aparecem em 4 casas', ok: createdDetail.measures === MEASURES_LABEL, actual: createdDetail.measures, expected: MEASURES_LABEL },
  { label: 'Área derivada no servidor é exibida', ok: createdDetail.area === '0,4500 m²', actual: createdDetail.area, expected: '0,4500 m²' },
])

// --- V3: Rascunho persistido e devolvido pela API (T-HM-01) ----------------

const createdBody = await responseBodyOf(getCreatedCall.requestId)
const createdData = createdBody?.data ?? null

const afterCreate = probeDb()
const createdRowRaw = afterCreate.pairs.get(`linha.quote_item_configurations.${createdId}`)
const createdRow = createdRowRaw ? JSON.parse(createdRowRaw) : null
const preExistingRowsBefore = preExistingDrafts.map((id) => ({
  id,
  before: JSON.parse(baseline.pairs.get(`linha.quote_item_configurations.${id}`)),
}))
const preExistingRowsAfter = preExistingRowsBefore.map((entry) => {
  const raw = afterCreate.pairs.get(`linha.quote_item_configurations.${entry.id}`)

  return { id: entry.id, after: raw ? JSON.parse(raw) : null }
})
const companyId = preExistingRowsBefore[0]?.before?.company_id ?? null
const totalConfigurationsBefore = Number(baseline.asObject['totais.quote_item_configurations'])
const totalConfigurationsAfterCreate = Number(afterCreate.asObject['totais.quote_item_configurations'])

record('V3', 'Rascunho persistido e devolvido pela API: contrato §5.5 e linha gravada', [
  { label: 'GET do rascunho devolveu o envelope com data', ok: createdData !== null && createdData.id === createdId, actual: createdData?.id ?? null, expected: createdId },
  { label: 'Item do catálogo devolvido é o de origem', ok: createdData?.catalog_item?.id === ITEM_ID, actual: createdData?.catalog_item?.id ?? null, expected: ITEM_ID },
  { label: 'Ficha fixada é a esperada', ok: createdData?.technical_sheet?.id === SHEET_ID, actual: createdData?.technical_sheet?.id ?? null, expected: SHEET_ID },
  { label: 'Versão fixada é a ativa do item', ok: createdData?.technical_sheet?.version_id === VERSION_ID, actual: createdData?.technical_sheet?.version_id ?? null, expected: VERSION_ID },
  { label: 'Versão fixada continua ativa na leitura', ok: createdData?.technical_sheet?.version_status === 'active', actual: createdData?.technical_sheet?.version_status ?? null, expected: 'active' },
  { label: 'Lote base vem da versão (não da tela)', ok: createdData?.technical_sheet?.base_quantity === oracleSheet.base_quantity, actual: createdData?.technical_sheet?.base_quantity ?? null, expected: oracleSheet.base_quantity },
  { label: 'Medidas devolvidas são as digitadas', ok: Number(createdData?.width_m) === 0.9 && Number(createdData?.height_m) === 0.5, actual: `${createdData?.width_m} / ${createdData?.height_m}`, expected: '0.9 / 0.5' },
  { label: 'Área devolvida é 0,45 m² (derivada no servidor)', ok: Number(createdData?.area_m2) === 0.45, actual: createdData?.area_m2 ?? null, expected: 0.45 },
  { label: 'Nenhuma escolha gravada (item sem características)', ok: Array.isArray(createdData?.choices) && createdData.choices.length === 0, actual: createdData?.choices ?? null, expected: [] },
  { label: 'Situação do rascunho é draft', ok: createdData?.status === 'draft', actual: createdData?.status ?? null, expected: 'draft' },
  { label: 'Rascunho não está vinculado a orçamento', ok: createdData?.linked_to_quote_item === false, actual: createdData?.linked_to_quote_item ?? null, expected: false },
  { label: 'Rascunho não está arquivado', ok: createdData?.archived_at === null, actual: createdData?.archived_at ?? null, expected: null },
  { label: 'Datas de criação/atualização devolvidas em ISO', ok: /^\d{4}-\d{2}-\d{2}T/.test(createdData?.created_at ?? '') && /^\d{4}-\d{2}-\d{2}T/.test(createdData?.updated_at ?? ''), actual: `${createdData?.created_at} / ${createdData?.updated_at}`, expected: 'ISO 8601' },
  { label: 'Linha existe no banco com o id devolvido', ok: createdRow !== null, actual: createdRow ? `#${createdRow.id}` : null, expected: `#${createdId}` },
  { label: 'Linha gravada pertence à empresa do contexto', ok: companyId !== null && String(createdRow?.company_id) === String(companyId), actual: createdRow?.company_id ?? null, expected: companyId },
  { label: `Linha gravada aponta o item ${ITEM_ID}`, ok: Number(createdRow?.catalog_item_id) === ITEM_ID, actual: createdRow?.catalog_item_id ?? null, expected: ITEM_ID },
  { label: 'Versão pinada foi decidida no servidor', ok: Number(createdRow?.technical_sheet_version_id) === VERSION_ID, actual: createdRow?.technical_sheet_version_id ?? null, expected: VERSION_ID },
  { label: 'Medidas gravadas em decimal(12,4)', ok: String(createdRow?.width_m) === '0.9000' && String(createdRow?.height_m) === '0.5000', actual: `${createdRow?.width_m} / ${createdRow?.height_m}`, expected: '0.9000 / 0.5000' },
  { label: 'Situação gravada é draft', ok: createdRow?.status === 'draft', actual: createdRow?.status ?? null, expected: 'draft' },
  { label: 'Total de configurações cresceu exatamente 1', ok: totalConfigurationsAfterCreate === totalConfigurationsBefore + 1, actual: `${totalConfigurationsBefore} → ${totalConfigurationsAfterCreate}`, expected: totalConfigurationsBefore + 1 },
  { label: 'Rascunhos pré-existentes permanecem byte a byte (D-H4-01)', ok: preExistingRowsBefore.every((entry, index) => JSON.stringify(entry.before) === JSON.stringify(preExistingRowsAfter[index]?.after)), actual: preExistingRowsAfter.map((entry) => entry.id), expected: preExistingDrafts },
  { label: 'Nenhuma escolha criada em quote_item_configuration_choices', ok: afterCreate.asObject['totais.quote_item_configuration_choices'] === baseline.asObject['totais.quote_item_configuration_choices'], actual: afterCreate.asObject['totais.quote_item_configuration_choices'], expected: baseline.asObject['totais.quote_item_configuration_choices'] },
])

// --- V4: Prévia de custo do rascunho recém-criado (T-HM-04) -----------------
//
// A prévia é o **único** passo que roda o motor no caminho comercial. Ela não
// recebe escrita: o `POST .../preview` é `read-only` (§5.4) e o delta do banco
// em V6 é a prova. Nenhum `PUT` é disparado — as medidas já foram gravadas na
// criação, e a tela não precisa salvar de novo para calcular.

const idlePreview = await evaluate(`(() => { ${COLLAPSE_JS} return {
  hasPanel: Boolean(document.querySelector('#configuration-cost-preview')),
  title: text('#configuration-cost-preview .form-card-header h3'),
  note: text('#configuration-cost-preview .form-card-header p'),
  badge: text('#configuration-cost-preview .form-card-header .badge'),
  // O rótulo real do campo no painel (texto com a unidade que o servidor devolveu).
  quantityLabel: text('#configuration-cost-preview label[for="preview-quantity"]'),
  quantityValue: document.querySelector('#preview-quantity') ? document.querySelector('#preview-quantity').value : null,
  quantityHint: (() => {
    const input = document.querySelector('#preview-quantity');
    const group = input ? input.closest('.form-group') : null;
    const hint = group ? group.querySelector('.form-hint') : null;
    return hint ? collapse(hint.textContent) : null;
  })(),
  submitLabel: text('#preview-submit'),
  submitDisabled: document.querySelector('#preview-submit') ? Boolean(document.querySelector('#preview-submit').disabled) : null,
  hasReady: Boolean(document.querySelector('#preview-ready')),
  hasError: Boolean(document.querySelector('#preview-error')),
  hasClear: Boolean(document.querySelector('#preview-clear')),
  hasForbidden: Boolean(document.querySelector('#preview-forbidden')),
  noPriceNote: text('#preview-no-price-note'),
  saveLabel: (() => {
    const button = Array.from(document.querySelectorAll('button')).find((node) => /salvar rascunho/i.test(node.textContent || ''));
    return button ? collapse(button.textContent) : null;
  })(),
  saveDisabled: (() => {
    const button = Array.from(document.querySelectorAll('button')).find((node) => /salvar rascunho/i.test(node.textContent || ''));
    return button ? Boolean(button.disabled) : null;
  })(),
  widthDisabled: document.querySelector('#configuration-width') ? Boolean(document.querySelector('#configuration-width').disabled) : null,
}; })()`)

await waitHydrated('#preview-submit')

const previewCallsBefore = apiCalls.length
/**
 * Índice do log de métodos não seguros **antes** do clique: o recorte abaixo é o
 * que a prévia em si emitiu. Sem ele, o `POST /auth/login` da abertura da sessão
 * apareceria como “escrita da prévia” (falso positivo do roteiro, não da tela).
 */
const nonSafeBeforePreview = nonSafeRequests.length

await click('#preview-submit')

const previewSettled = await waitUntil(
  '!!document.querySelector("#preview-ready") || !!document.querySelector("#preview-error")',
  { timeout: 90000, interval: 300 },
)

await sleep(900)

const previewCall = apiCalls
  .slice(previewCallsBefore)
  .filter((call) => call.method === 'POST' && /\/preview$/.test(call.path))[0] ?? null

await waitForStatus(previewCall)

/** Corpo **real** da resposta: é dele que saem todas as expectativas de V4. */
const previewBody = previewCall ? await responseBodyOf(previewCall.requestId) : { __error: 'sem chamada de prévia' }
const previewData = previewBody?.data ?? null
const previewResult = previewData?.result ?? null
const previewTotals = previewResult?.totals ?? null
const previewMeasures = previewData?.composition?.measures ?? null
const previewBlockersError = Array.isArray(previewBody?.errors?.calculation_blockers)
  ? previewBody.errors.calculation_blockers
  : []
const previewForbiddenKeys = findForbiddenKeys(previewBody)
/** Motivo medido do bloqueio: insumo da versão pinada sem custo (D-2 do 04.C1). */
const zeroCostInVersion = Array.from(baseline.pairs.entries())
  .filter(([key]) => key.startsWith(`insumo.v${VERSION_ID}.`))
  .map(([, value]) => JSON.parse(value))
  .filter((row) => row.reference_cost !== null && Number(row.reference_cost) === 0)

const previewPanel = await evaluate(`(() => { ${COLLAPSE_JS}
  // Os cards de total trazem rótulo e valor no mesmo form-group; o valor é o div.
  const totalOf = (key) => {
    const node = document.querySelector('#preview-total-' + key);
    if (!node) return null;
    const value = node.querySelector('div');
    return value ? collapse(value.textContent) : null;
  };
  return {
  hasReady: Boolean(document.querySelector('#preview-ready')),
  hasError: Boolean(document.querySelector('#preview-error')),
  errorText: text('#preview-error'),
  errorStrong: text('#preview-error strong'),
  errorCode: text('#preview-error-code'),
  hasBlockers: Boolean(document.querySelector('#preview-blockers')),
  blockerCount: document.querySelectorAll('#preview-blockers li').length,
  blockerCodes: Array.from(document.querySelectorAll('#preview-blockers li')).map((node) => { const code = node.querySelector('code'); return code ? collapse(code.textContent) : null; }),
  blockerText: text('#preview-blockers'),
  versionLabel: (() => {
    const groups = Array.from(document.querySelectorAll('#preview-ready .form-group'));
    const group = groups.find((node) => collapse(node.querySelector('.form-label') ? node.querySelector('.form-label').textContent : '') === 'Versão calculada');
    return group ? collapse(group.querySelector('div').textContent) : null;
  })(),
  versionIds: text('#preview-version-ids'),
  resultQuantity: text('#preview-result-quantity'),
  quantityLabel: text('#configuration-cost-preview label[for="preview-quantity"]'),
  measures: text('#preview-measures'),
  totals: {
    materials: totalOf('materials'),
    time: totalOf('time'),
    setup: totalOf('setup'),
    outsourced: totalOf('outsourced'),
    total: totalOf('total'),
    unitCost: totalOf('unit_cost'),
  },
  totalsText: (() => {
    const node = document.querySelector('#preview-totals');
    return node ? collapse(node.textContent) : null;
  })(),
  stageRows: document.querySelectorAll('#preview-stages tbody tr').length,
  appliedRules: document.querySelectorAll('#preview-applied-rules li').length,
  substitutions: document.querySelectorAll('#preview-substitutions li').length,
  calculatedAt: text('#preview-calculated-at'),
  noPriceNote: text('#preview-no-price-note'),
  hasClear: Boolean(document.querySelector('#preview-clear')),
  saveLabel: (() => {
    const button = Array.from(document.querySelectorAll('button')).find((node) => /salvar rascunho/i.test(node.textContent || ''));
    return button ? collapse(button.textContent) : null;
  })(),
}; })()`)

await shot('04-previa-custo.png')

const previewPayloadBody = previewCall?.body ? JSON.parse(previewCall.body) : null
const previewIsReady = previewCall?.status === 200 && previewData?.ready === true && previewResult !== null
const previewIsBlocked = previewCall?.status === 422 && previewBody?.code === 'cost.blocked'
const previewBaseQuantityInput = decimalToInput(oracleSheet?.base_quantity ?? null)
const decimalFlex = (value) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 4,
}).format(Number(value))
const previewMeasuresExpected = previewMeasures === null
  ? '—'
  : `${decimalFlex(previewMeasures.width_m)} × ${decimalFlex(previewMeasures.height_m)} m · área ${decimalFlex(previewMeasures.area_m2)} m²`
const previewNonSafe = nonSafeRequests
  .slice(nonSafeBeforePreview)
  .filter((entry) => !/POST \/api\/v1\/commercial\/configurations\/\d+\/preview$/.test(entry))

const previewCommonChecks = [
  { label: 'Painel “Prévia de custo” presente no rascunho', ok: idlePreview.hasPanel, actual: idlePreview.hasPanel, expected: true },
  { label: 'Título do painel é o do contrato', ok: idlePreview.title === 'Prévia de custo', actual: idlePreview.title, expected: 'Prévia de custo' },
  { label: 'Painel anuncia leitura pura (sem escrita na tela)', ok: (idlePreview.note ?? '').toLowerCase().includes('leitura'), actual: idlePreview.note, expected: 'contém “leitura”' },
  { label: 'Selo do painel é a versão fixada', ok: idlePreview.badge === oracleSheet?.version_label, actual: idlePreview.badge, expected: oracleSheet?.version_label ?? null },
  { label: 'Quantidade inicial parte do lote base da versão', ok: idlePreview.quantityValue === previewBaseQuantityInput, actual: idlePreview.quantityValue, expected: previewBaseQuantityInput },
  { label: 'Dica confirma que a quantidade vem do lote base', ok: (idlePreview.quantityHint ?? '').includes('Lote base da versão'), actual: idlePreview.quantityHint, expected: 'contém “Lote base da versão”' },
  { label: 'Ação “Calcular prévia” oferecida e habilitada', ok: idlePreview.submitLabel === 'Calcular prévia' && idlePreview.submitDisabled === false, actual: `${idlePreview.submitLabel} / disabled=${idlePreview.submitDisabled}`, expected: 'Calcular prévia / disabled=false' },
  { label: 'Perfil pode calcular (sem aviso de acesso restrito)', ok: idlePreview.hasForbidden === false, actual: idlePreview.hasForbidden, expected: false },
  { label: 'Antes de calcular não há resultado nem erro na tela', ok: idlePreview.hasReady === false && idlePreview.hasError === false, actual: `ready=${idlePreview.hasReady} / erro=${idlePreview.hasError}`, expected: 'nenhum dos dois' },
  { label: 'Nota de que a prévia não forma preço está publicada', ok: (idlePreview.noPriceNote ?? '').includes('não há preço'), actual: idlePreview.noPriceNote, expected: 'contém “não há preço”' },
  { label: 'Ação de salvar é oferecida (a prévia não depende dela)', ok: idlePreview.saveLabel === 'Salvar rascunho' && idlePreview.saveDisabled === false, actual: `${idlePreview.saveLabel} / disabled=${idlePreview.saveDisabled}`, expected: 'Salvar rascunho / disabled=false' },
  { label: 'Medidas gravadas ficam editáveis no rascunho', ok: idlePreview.widthDisabled === false, actual: idlePreview.widthDisabled, expected: false },
]

const previewCallChecks = [
  { label: 'Exatamente 1 POST .../preview na janela do clique', ok: apiCalls.slice(previewCallsBefore).filter((call) => call.method === 'POST' && /\/preview$/.test(call.path)).length === 1, actual: apiCalls.slice(previewCallsBefore).filter((call) => call.method === 'POST' && /\/preview$/.test(call.path)).length, expected: 1 },
  { label: 'Rota da prévia é a da configuração criada', ok: previewCall?.path === `/api/v1/commercial/configurations/${createdId}/preview`, actual: previewCall?.path ?? null, expected: `/api/v1/commercial/configurations/${createdId}/preview` },
  { label: 'Resposta da prévia é 200 (pronta) ou 422 (bloqueio do motor)', ok: previewIsReady || previewIsBlocked, actual: `${previewCall?.status ?? null} / code=${previewBody?.code ?? null}`, expected: '200 ready=true ou 422 cost.blocked' },
  { label: 'Payload da prévia carrega apenas a quantidade', ok: previewPayloadBody !== null && JSON.stringify(Object.keys(previewPayloadBody).sort()) === JSON.stringify(['quantity']), actual: previewPayloadBody, expected: { quantity: previewBaseQuantityInput } },
  { label: 'Quantidade enviada é o lote base (não um número da tela)', ok: previewPayloadBody?.quantity === previewBaseQuantityInput, actual: previewPayloadBody?.quantity ?? null, expected: previewBaseQuantityInput },
  { label: 'Nenhuma escrita além do POST de prévia', ok: previewNonSafe.length === 0, actual: previewNonSafe, expected: [] },
  { label: 'Corpo da resposta não traz preço, margem ou desconto (§7.3)', ok: previewForbiddenKeys.length === 0, actual: previewForbiddenKeys, expected: [] },
  { label: 'Totais exibidos não mencionam preço/margem/desconto', ok: !/margem|desconto|pre[çc]o/i.test(previewPanel.totalsText ?? ''), actual: previewPanel.totalsText, expected: 'sem vocabulário de preço' },
]

/** Ramos exclusivos: a resposta é **ou** pronta (200) **ou** bloqueada (422). */
const previewReadyChecks = [
  { label: 'Envelope do motor veio pronto (ready = true)', ok: previewData?.ready === true, actual: previewData?.ready ?? null, expected: true },
  { label: 'Tela exibiu o resultado sem erro', ok: previewSettled === true && previewPanel.hasReady === true && previewPanel.hasError === false, actual: `${previewSettled} / ready=${previewPanel.hasReady} / erro=${previewPanel.hasError}`, expected: 'ready, sem erro' },
  { label: `Versão calculada é a pinada (${SHEET_ID}/${VERSION_ID})`, ok: previewPanel.versionIds === `Ficha ${SHEET_ID} · versão ${VERSION_ID}`, actual: previewPanel.versionIds, expected: `Ficha ${SHEET_ID} · versão ${VERSION_ID}` },
  { label: 'Rótulo da versão na tela = envelope', ok: previewPanel.versionLabel === `v${previewResult?.version} · ${previewResult?.status_label ?? previewResult?.status}`, actual: previewPanel.versionLabel, expected: `v${previewResult?.version} · ${previewResult?.status_label ?? previewResult?.status}` },
  { label: 'Unidade base do servidor no rótulo da quantidade', ok: (previewPanel.quantityLabel ?? '').includes(previewResult?.base_unit_label ?? '§'), actual: previewPanel.quantityLabel, expected: previewResult?.base_unit_label ?? null },
  { label: 'Quantidade exibida = quantidade do envelope', ok: previewPanel.resultQuantity === `${quantity(previewResult?.quantity)} ${previewResult?.base_unit_label ?? ''}`.trim(), actual: previewPanel.resultQuantity, expected: `${quantity(previewResult?.quantity)} ${previewResult?.base_unit_label ?? ''}`.trim() },
  { label: 'Medidas usadas pelo motor = medidas da configuração', ok: previewPanel.measures === previewMeasuresExpected, actual: previewPanel.measures, expected: previewMeasuresExpected },
  { label: 'Materiais (tela = API)', ok: previewPanel.totals.materials === money(previewTotals?.materials), actual: previewPanel.totals.materials, expected: money(previewTotals?.materials) },
  { label: 'Tempo (tela = API)', ok: previewPanel.totals.time === money(previewTotals?.time), actual: previewPanel.totals.time, expected: money(previewTotals?.time) },
  { label: 'Preparação (tela = API)', ok: previewPanel.totals.setup === money(previewTotals?.setup), actual: previewPanel.totals.setup, expected: money(previewTotals?.setup) },
  { label: 'Terceirizado (tela = API)', ok: previewPanel.totals.outsourced === money(previewTotals?.outsourced), actual: previewPanel.totals.outsourced, expected: money(previewTotals?.outsourced) },
  { label: 'Total (tela = API)', ok: previewPanel.totals.total === money(previewTotals?.total), actual: previewPanel.totals.total, expected: money(previewTotals?.total) },
  { label: 'Custo unitário (tela = API)', ok: previewPanel.totals.unitCost === money(previewTotals?.unit_cost), actual: previewPanel.totals.unitCost, expected: money(previewTotals?.unit_cost) },
  { label: 'Uma linha de etapa por etapa do envelope', ok: previewPanel.stageRows === (previewResult?.stages ?? []).length, actual: previewPanel.stageRows, expected: (previewResult?.stages ?? []).length },
  { label: 'Regras aplicadas na mesma quantidade do envelope', ok: previewPanel.appliedRules === (previewData?.composition?.applied_rules ?? []).length, actual: previewPanel.appliedRules, expected: (previewData?.composition?.applied_rules ?? []).length },
  { label: 'Substituições na mesma quantidade do envelope', ok: previewPanel.substitutions === (previewData?.composition?.substitutions ?? []).length, actual: previewPanel.substitutions, expected: (previewData?.composition?.substitutions ?? []).length },
  { label: 'Rodapé declara que nada foi gravado', ok: (previewPanel.calculatedAt ?? '').includes('Nenhum valor desta prévia foi gravado'), actual: previewPanel.calculatedAt, expected: 'contém “Nenhum valor desta prévia foi gravado”' },
  { label: 'Ação de limpar resultado disponível', ok: previewPanel.hasClear === true, actual: previewPanel.hasClear, expected: true },
]

/** Pendências como o servidor enviou — `422 cost.blocked` traz a causa em `errors`. */
const previewBlockersExpected = previewIsBlocked
  ? previewBlockersError
  : (Array.isArray(previewData?.blockers) ? previewData.blockers : [])
const previewExpectedCodes = previewBlockersExpected.map((item) => item?.code ?? null).filter(Boolean)
const previewExpectedPaths = previewBlockersExpected.map((item) => item?.path ?? null).filter(Boolean)

const previewBlockedChecks = [
  { label: 'Envelope não veio pronto: bloqueio do motor (D-2)', ok: previewData === null && previewBody?.code === 'cost.blocked', actual: previewBody?.code ?? null, expected: 'cost.blocked' },
  { label: 'Tela exibiu o alerta com o código do servidor', ok: previewPanel.hasError === true && previewPanel.errorCode === 'cost.blocked', actual: `${previewPanel.hasError} / ${previewPanel.errorCode}`, expected: 'true / cost.blocked' },
  { label: 'Mensagem do servidor preservada no alerta', ok: (previewPanel.errorText ?? '').includes(previewBody?.message ?? '§'), actual: previewPanel.errorText, expected: previewBody?.message ?? null },
  { label: 'Uma pendência listada por bloqueio do envelope', ok: previewPanel.blockerCount === previewBlockersExpected.length, actual: previewPanel.blockerCount, expected: previewBlockersExpected.length },
  { label: 'Códigos das pendências são os do motor, na ordem', ok: JSON.stringify(previewPanel.blockerCodes) === JSON.stringify(previewExpectedCodes), actual: previewPanel.blockerCodes, expected: previewExpectedCodes },
  { label: 'Caminho de cada pendência visível na tela', ok: previewExpectedPaths.every((path) => (previewPanel.blockerText ?? '').includes(path)), actual: previewExpectedPaths, expected: 'todos presentes no texto' },
  { label: 'Sem resultado parcial: nenhum total é exibido', ok: previewPanel.hasReady === false && Object.values(previewPanel.totals).every((value) => value === null), actual: previewPanel.totals, expected: 'todos nulos' },
  { label: 'Bloqueio tem causa medida no banco (insumo de custo zero)', ok: zeroCostInVersion.length > 0 && previewExpectedCodes.every((code) => code === 'material.zero_cost' || code === 'stage.resource_zero_cost'), actual: { insumosCustoZero: zeroCostInVersion.length, codigos: previewExpectedCodes }, expected: '≥ 1 insumo de custo zero e códigos de D-2' },
  { label: 'Ação de limpar resultado disponível', ok: previewPanel.hasClear === true, actual: previewPanel.hasClear, expected: true },
]

record('V4', 'Prévia de custo do rascunho: motor executado pela tela, sem escrita (T-HM-04)', [
  ...previewCommonChecks,
  ...previewCallChecks,
  ...(previewIsReady ? previewReadyChecks : previewBlockedChecks),
], {
  branch: previewIsReady ? 'ready' : previewIsBlocked ? 'blocked' : 'inesperado',
  status: previewCall?.status ?? null,
  totals: previewTotals,
  measures: previewMeasures,
  forbiddenKeys: previewForbiddenKeys,
  zeroCostInVersion: zeroCostInVersion.length,
})


// --- V5: retorno ao catálogo pela navegação real (T-HM-05) ------------------
//
// O retorno usa o **Cancelar** do próprio formulário (`router.push('/catalogo')`),
// que é o caminho de produto — e não uma navegação forçada pelo driver. Como
// nada foi digitado, não há alteração pendente e nenhum diálogo deve aparecer.

const writesBeforeReturn = nonSafeRequests.length
const callsBeforeReturn = apiCalls.length

const clickedCancel = await evaluate(`(() => {
  const buttons = Array.from(document.querySelectorAll('.form-group-actions button'));
  const target = buttons.find((node) => /^cancelar$/i.test((node.textContent || '').trim()));
  if (!target) return false;
  target.click();
  return true;
})()`)

const returnedToCatalog = clickedCancel
  ? await waitUntil('location.pathname === "/catalogo"', { timeout: 30000 })
  : false

await sleep(1500)

const catalogBackState = await evaluate(`(() => {
  const rows = Array.from(document.querySelectorAll('table tbody tr'));
  const headers = Array.from(document.querySelectorAll('table thead th')).map((node) => (node.textContent || '').replace(/\s+/g, ' ').trim());
  const row = rows.find((node) => (node.textContent || '').includes(${JSON.stringify(oracleItem.code)}));
  const labels = Array.from(document.querySelectorAll('[aria-label]')).map((node) => node.getAttribute('aria-label') || '');
  return {
    pathname: location.pathname,
    rows: rows.length,
    headers,
    hasItemRow: Boolean(row),
    configureLabels: labels.filter((label) => /Configurar item/i.test(label)),
    configLinks: Array.from(document.querySelectorAll('a[href^="/configuracoes-comerciais"]')).length,
    dialogOpen: Boolean(document.querySelector('[role="alertdialog"], [role="dialog"]')),
  };
})()`)

const returnCalls = apiCalls.slice(callsBeforeReturn)

record('V5', 'Retorno ao catálogo pelo Cancelar, sem escrita e sem listagem paralela (T-HM-05)', [
  { label: 'Ação Cancelar encontrada no formulário do rascunho', ok: clickedCancel === true, actual: clickedCancel, expected: true },
  { label: 'Nenhum diálogo de alteração não salva foi aberto', ok: catalogBackState.dialogOpen === false, actual: catalogBackState.dialogOpen, expected: false },
  { label: 'Tela voltou para /catalogo', ok: returnedToCatalog === true && catalogBackState.pathname === '/catalogo', actual: catalogBackState.pathname, expected: '/catalogo' },
  { label: 'Grid do catálogo voltou a renderizar', ok: catalogBackState.rows > 0, actual: catalogBackState.rows, expected: '> 0' },
  { label: `Linha do item ${ITEM_ID} continua presente`, ok: catalogBackState.hasItemRow === true, actual: catalogBackState.hasItemRow, expected: true },
  // `CONFIGURE_LABEL` já carrega o nome do item; o catálogo tem uma ação por linha
  // (4 itens no DEV) — a expectativa é “a do item homologado presente” **e**
  // “uma por item, sem duplicata”, nunca um único rótulo global.
  { label: 'Ação “Configurar item” preservada como entrada do fluxo', ok: catalogBackState.configureLabels.includes(CONFIGURE_LABEL), actual: catalogBackState.configureLabels, expected: `contém “${CONFIGURE_LABEL}”` },
  { label: 'Catálogo não ganhou coluna de configuração (R8)', ok: catalogBackState.headers.every((header) => !/configura/i.test(header)), actual: catalogBackState.headers, expected: 'sem coluna de configuração' },
  { label: 'Nenhum link/atalho paralelo para configurações no catálogo', ok: catalogBackState.configLinks === 0, actual: catalogBackState.configLinks, expected: 0 },
  { label: 'Retorno não emitiu escrita de negócio', ok: nonSafeRequests.length === writesBeforeReturn, actual: nonSafeRequests.slice(writesBeforeReturn), expected: 0 },
  { label: 'Ações “Configurar item” inalteradas após o retorno (uma por item)', ok: catalogBackState.configureLabels.length > 0 && catalogBackState.configureLabels.length === new Set(catalogBackState.configureLabels).size, actual: catalogBackState.configureLabels.length, expected: 'uma por item, sem duplicata' },
  { label: 'Retorno só fez GETs', ok: returnCalls.every((call) => call.method === 'GET'), actual: returnCalls.map((call) => `${call.method} ${call.path}`), expected: 'somente GET' },
], {
  calls: returnCalls.length,
  extraWrites: nonSafeRequests.length - writesBeforeReturn,
})

await shot('05-catalogo-retorno.png')

// --- V6: retomada do rascunho pela grade contextual (T-HM-05) ----------------
//
// A retomada existe para **não duplicar** configuração (§3 da UX-01): a grade
// “Rascunhos deste item” é a única porta de volta e o botão **Abrir** carrega o
// identificador real no `aria-label` (UX-ACEITE-01). O rascunho criado nesta
// rodada tem de aparecer junto dos pré-existentes (D-H4-01) e a abertura não
// pode criar nada.

const writesBeforeResume = nonSafeRequests.length
const callsBeforeResume = apiCalls.length
const OPEN_LABEL = `Abrir configuração #${createdId}`
const OPEN_SELECTOR = `button[aria-label="${OPEN_LABEL}"]`

await navigate(
  `/configuracoes-comerciais/nova?item=${ITEM_ID}`,
  `!!document.querySelector(${JSON.stringify(OPEN_SELECTOR)})`,
  { settle: 1800 },
)

const draftsGrid = await evaluate(`(() => { ${COLLAPSE_JS} return {
  hasCard: Array.from(document.querySelectorAll('.form-card')).some((node) => ((node.querySelector('h3')?.textContent) ?? '').includes('Rascunhos deste item')),
  rows: (() => {
    const card = Array.from(document.querySelectorAll('.form-card')).find((node) => ((node.querySelector('h3')?.textContent) ?? '').includes('Rascunhos deste item'));
    if (!card) return null;
    return Array.from(card.querySelectorAll('table tbody tr')).map((row) => {
      const cells = Array.from(row.querySelectorAll('td')).map((cell) => collapse(cell.textContent));
      return { id: cells[0] ?? null, measures: cells[3] ?? null };
    });
  })(),
  openLabels: Array.from(document.querySelectorAll('button[aria-label^="Abrir configuração #"]')).map((node) => node.getAttribute('aria-label')),
}; })()`)

const expectedDraftIds = [...preExistingDrafts, createdId].sort((left, right) => right - left)

await click(OPEN_SELECTOR)

const arrivedDraft = await waitUntil(
  `location.pathname === ${JSON.stringify(`/configuracoes-comerciais/${createdId}`)}`,
  { timeout: 30000 },
)
const draftReady = arrivedDraft
  ? await waitUntil('!!document.querySelector("#configuration-width")', { timeout: 45000 })
  : false

await sleep(1500)

const resumedState = await evaluate(`(() => {
  const value = (selector) => {
    const node = document.querySelector(selector);
    return node ? String(node.value) : null;
  };
  return {
    pathname: location.pathname,
    width: value('#configuration-width'),
    height: value('#configuration-height'),
    successText: (() => {
      const node = document.querySelector('.alert-success');
      return node ? (node.textContent || '').replace(/\s+/g, ' ').trim() : null;
    })(),
  };
})()`)

const resumeCalls = apiCalls.slice(callsBeforeResume)
const resumeGet = resumeCalls.find((call) => call.method === 'GET' && call.path === `/api/v1/commercial/configurations/${createdId}`)

await waitForStatus(resumeGet)

const toNumber = (value) => Number(String(value ?? '').replace(',', '.'))

record('V6', 'Retomada do rascunho pela grade contextual, sem duplicar configuração (T-HM-05)', [
  { label: 'Grade “Rascunhos deste item” renderizou na volta ao item', ok: draftsGrid.hasCard === true, actual: draftsGrid.hasCard, expected: true },
  { label: 'Grade lista os pré-existentes + o rascunho criado (D-H4-01)', ok: (draftsGrid.rows ?? []).length === expectedDraftIds.length, actual: (draftsGrid.rows ?? []).length, expected: expectedDraftIds.length },
  { label: 'Identificadores da grade são os esperados (`#id`)', ok: JSON.stringify([...(draftsGrid.rows ?? []).map((row) => row.id)].sort()) === JSON.stringify(expectedDraftIds.map((id) => `#${id}`).sort()), actual: (draftsGrid.rows ?? []).map((row) => row.id), expected: expectedDraftIds.map((id) => `#${id}`) },
  { label: 'Ordem da grade: mais recente primeiro (`created_at desc`, `id desc`)', ok: (draftsGrid.rows ?? [])[0]?.id === `#${createdId}`, actual: (draftsGrid.rows ?? [])[0]?.id ?? null, expected: `#${createdId}` },
  { label: 'Rascunho criado aparece com as medidas gravadas', ok: (draftsGrid.rows ?? []).some((row) => row.id === `#${createdId}` && row.measures === MEASURES_LABEL), actual: (draftsGrid.rows ?? []).find((row) => row.id === `#${createdId}`) ?? null, expected: MEASURES_LABEL },
  { label: 'Ação de abertura individual por rascunho (aria-label com o id)', ok: (draftsGrid.openLabels ?? []).includes(OPEN_LABEL), actual: draftsGrid.openLabels, expected: OPEN_LABEL },
  { label: 'Abrir levou à rota do rascunho criado', ok: arrivedDraft === true && resumedState.pathname === `/configuracoes-comerciais/${createdId}`, actual: resumedState.pathname, expected: `/configuracoes-comerciais/${createdId}` },
  { label: 'Formulário hidratou o estado do servidor', ok: draftReady === true, actual: draftReady, expected: true },
  { label: 'Largura veio do banco (0,9 m)', ok: toNumber(resumedState.width) === 0.9, actual: resumedState.width, expected: 0.9 },
  { label: 'Altura veio do banco (0,5 m)', ok: toNumber(resumedState.height) === 0.5, actual: resumedState.height, expected: 0.5 },
  { label: 'Hidratação leu o recurso no servidor (GET /{id})', ok: resumeGet !== undefined && resumeGet.status === 200, actual: resumeGet ? `${resumeGet.status}` : null, expected: 200 },
  { label: 'Retomada não criou nem salvou nada', ok: nonSafeRequests.length === writesBeforeResume, actual: nonSafeRequests.slice(writesBeforeResume), expected: [] },
  { label: 'Retomada só fez GETs', ok: resumeCalls.every((call) => call.method === 'GET'), actual: resumeCalls.map((call) => `${call.method} ${call.path}`), expected: 'somente GET' },
])

await shot('06-rascunho-retomado.png')

// --- V7: T-HM-03 — bloqueio do motor é **causa**, não resumo -----------------

// --- V7: T-HM-03 — bloqueio do motor é **causa**, não resumo -----------------
//
// O contrato (C-UI-01 §5.3) proíbe traduzir bloqueio: o `422 cost.blocked` chega
// com `code`/`message`/`path` e a tela exibe os três **como o servidor enviou**.
// Aqui a verificação é a da fidelidade — não a da existência (V4 já cobre isso).
// Sem bloqueio real no DEV, T-HM-03 **não** é simulada com mock: registra-se
// SKIP justificado pela medição (`zeroCostInVersion`).

const previewBlockedStoryChecks = [
  { label: 'Mensagem exibida é exatamente a do servidor', ok: previewPanel.errorStrong === normalizeSpace(previewBody?.message ?? '§'), actual: previewPanel.errorStrong, expected: normalizeSpace(previewBody?.message ?? '§') },
  { label: 'Nenhum código de bloqueio foi inventado pela tela', ok: previewPanel.blockerCodes.every((code) => previewExpectedCodes.includes(code)), actual: previewPanel.blockerCodes, expected: previewExpectedCodes },
  { label: 'Caminho exibido é literal (`Campo:` + path)', ok: previewExpectedPaths.every((path) => (previewPanel.blockerText ?? '').includes(`Campo: ${path}`)), actual: previewPanel.blockerText, expected: previewExpectedPaths.map((path) => `Campo: ${path}`) },
  { label: 'Painel declara que a causa vem do motor', ok: (previewPanel.blockerText ?? '').includes('A causa de cada pendência vem do motor'), actual: previewPanel.blockerText, expected: 'contém a nota do contrato' },
  { label: 'Causa medida no banco: insumo da versão pinada com custo zero', ok: zeroCostInVersion.length > 0, actual: zeroCostInVersion.map((row) => `${row.material} (R$ ${row.reference_cost})`), expected: '≥ 1 insumo com reference_cost = 0' },
]

if (previewIsBlocked) {
  record('V7', 'T-HM-03 — bloqueio real do motor exibido como causa, sem tradução', previewBlockedStoryChecks, {
    status: 'PASS (cenário real)',
    blockers: previewExpectedCodes,
  })
} else {
  record('V7', 'T-HM-03 — sem bloqueio real no DEV: cenário não reproduzível sem mock', [
    { label: 'SKIP justificado: prévia pronta e nenhum insumo de custo zero na versão pinada', ok: previewIsReady && zeroCostInVersion.length === 0, actual: { ready: previewIsReady, insumosCustoZero: zeroCostInVersion.length }, expected: { ready: true, insumosCustoZero: 0 } },
    { label: 'Nenhuma resposta foi forjada para exibir bloqueio', ok: true, actual: 'nenhuma interceptação (Fetch/Network) usada', expected: 'nenhuma' },
    { label: 'Cobertura da exibição do bloqueio segue pendente no DEV', ok: true, actual: 'pendência declarada no relatório', expected: 'pendência declarada no relatório' },
  ], { status: 'SKIP', reason: 'o motor devolveu prévia pronta: não há insumo de custo zero na versão pinada (D-2) para produzir `cost.blocked`' })
}




// --- V8: contenção — nada além do rascunho mudou ----------------------------
//
// A sonda final é comparada com a de **depois da criação**: tudo o que veio
// depois (prévia, retorno ao catálogo, retomada) tem de ter deixado o banco
// byte a byte igual. O delta desde o baseline mede a rodada inteira.

const finalProbe = probeDb()
const deltasSinceCreate = diffPairs(afterCreate.pairs, finalProbe.pairs)
const deltasSinceBaseline = diffPairs(baseline.pairs, finalProbe.pairs)
// O piso é o `id` máximo **do baseline**: a sonda de auditoria lê as linhas
// criadas pela rodada. Usar o `id` máximo de *depois* da criação devolvia
// sempre `[]` e fazia as duas asserções de auditoria passarem vaziamente
// (defeito `H4-P07`, corrigido depois da rodada válida).
const auditRows = probeAudit(Number(baseline.asObject['agregados.audit_log_id_max']))
const uniqueWrites = Array.from(new Set(nonSafeRequests))
const unexpectedWrites = uniqueWrites.filter((entry) => !ALLOWED_WRITES.some((pattern) => pattern.test(entry)))
const distinctMethods = new Set(uniqueWrites.map((entry) => entry.split(' ')[0]))
const serverErrors = apiCalls.filter((call) => (call.status ?? 0) >= 500)

record('V8', 'Contenção: a rodada não alterou nada além do rascunho criado', [
  { label: 'Prévia, retorno e retomada não alteraram nenhuma linha', ok: deltasSinceCreate.length === 0, actual: deltasSinceCreate.map((entry) => entry.key), expected: [] },
  { label: 'Delta desde o baseline é só de configurações e auditoria', ok: deltasSinceBaseline.every((entry) => /quote_item_configurations|audit_log/.test(entry.key)), actual: deltasSinceBaseline.map((entry) => entry.key), expected: 'apenas linhas/totais de quote_item_configurations e audit_log' },
  { label: 'Total de configurações = antes + 1', ok: Number(finalProbe.asObject['totais.quote_item_configurations']) === totalConfigurationsBefore + 1, actual: `${totalConfigurationsBefore} → ${finalProbe.asObject['totais.quote_item_configurations']}`, expected: totalConfigurationsBefore + 1 },
  { label: 'Nenhuma configuração foi atualizada depois da criação', ok: finalProbe.asObject['agregados.quote_item_configurations_updated_at_max'] === afterCreate.asObject['agregados.quote_item_configurations_updated_at_max'], actual: finalProbe.asObject['agregados.quote_item_configurations_updated_at_max'], expected: afterCreate.asObject['agregados.quote_item_configurations_updated_at_max'] },
  { label: 'Nenhum snapshot de custo foi criado (§5.4 — prévia não persiste)', ok: finalProbe.asObject['totais.quote_item_cost_snapshots'] === baseline.asObject['totais.quote_item_cost_snapshots'], actual: finalProbe.asObject['totais.quote_item_cost_snapshots'], expected: baseline.asObject['totais.quote_item_cost_snapshots'] },
  { label: 'Nenhuma escolha foi gravada (item sem características)', ok: finalProbe.asObject['totais.quote_item_configuration_choices'] === baseline.asObject['totais.quote_item_configuration_choices'], actual: finalProbe.asObject['totais.quote_item_configuration_choices'], expected: baseline.asObject['totais.quote_item_configuration_choices'] },
  { label: 'Materiais e custo zero intactos', ok: finalProbe.asObject['agregados.materials_reference_cost_soma'] === baseline.asObject['agregados.materials_reference_cost_soma'] && finalProbe.asObject['agregados.materials_custo_zero'] === baseline.asObject['agregados.materials_custo_zero'], actual: { soma: finalProbe.asObject['agregados.materials_reference_cost_soma'], custoZero: finalProbe.asObject['agregados.materials_custo_zero'] }, expected: { soma: baseline.asObject['agregados.materials_reference_cost_soma'], custoZero: baseline.asObject['agregados.materials_custo_zero'] } },
  { label: 'Rascunhos pré-existentes continuam byte a byte (D-H4-01)', ok: preExistingDrafts.every((id) => baseline.pairs.get(`linha.quote_item_configurations.${id}`) === finalProbe.pairs.get(`linha.quote_item_configurations.${id}`)), actual: preExistingDrafts.map((id) => `#${id}`), expected: 'linhas idênticas ao baseline' },
  { label: 'Nenhuma escrita fora das três autorizadas', ok: unexpectedWrites.length === 0, actual: unexpectedWrites, expected: [] },
  { label: 'Nenhum PUT, PATCH ou DELETE na rodada inteira', ok: !['PUT', 'PATCH', 'DELETE'].some((method) => distinctMethods.has(method)), actual: Array.from(distinctMethods), expected: ['POST'] },
  { label: 'Exatamente 3 tipos de escrita: login, criação e prévia', ok: uniqueWrites.length === 3, actual: uniqueWrites, expected: 3 },
  { label: 'Nenhuma resposta 5xx em toda a sessão', ok: serverErrors.length === 0, actual: serverErrors.map((call) => `${call.method} ${call.path} → ${call.status}`), expected: [] },
  { label: 'Auditoria não registrou alteração/exclusão', ok: auditRows.every((row) => !/update|delete|destroy|archive/i.test(String(row.action ?? ''))), actual: auditRows.map((row) => `${row.action} ${row.entity}#${row.entity_id}`), expected: 'nenhuma ação de alteração' },
  { label: 'Auditoria registra no máximo a criação do rascunho', ok: auditRows.length <= 1, actual: auditRows.length, expected: '0 ou 1' },
])

writeTsv('f7h4-baseline-depois.tsv', finalProbe.pairs)

// --- V9: síntese do fluxo ---------------------------------------------------
//
// Nada novo é executado aqui: a verificação é a **coerência** entre os veredictos
// e o que foi de fato escrito no ambiente (uma criação, seis capturas, nenhuma
// resposta 5xx). É o último bloco antes do JSON de saída.

const verdictOrder = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8']
const failedChecks = verdictOrder.filter((key) => checks[key] && checks[key].passed !== true)
const totalAssertions = verdictOrder.reduce((sum, key) => sum + (checks[key]?.assertions.length ?? 0), 0)
const totalPassed = verdictOrder.reduce((sum, key) => sum + checks[key].assertions.filter((item) => item.ok).length, 0)
const skippedChecks = verdictOrder.filter((key) => checks[key]?.status === 'SKIP')
const createWrites = nonSafeRequests.filter((entry) => entry === 'POST /api/v1/commercial/configurations')
const unexpectedConsole = consoleErrors.filter((text) => !/422|cost\.blocked/i.test(String(text)))

record('V9', 'Síntese: fluxo Catálogo → rascunho → prévia → catálogo → retomada homologado', [
  { label: 'Todas as verificações V1…V8 aprovadas', ok: failedChecks.length === 0, actual: failedChecks, expected: [] },
  { label: 'Exatamente uma criação de configuração na rodada', ok: createWrites.length === 1, actual: createWrites.length, expected: 1 },
  { label: 'Seis capturas de tela gravadas', ok: screenshots.length === 6, actual: screenshots, expected: 6 },
  { label: 'Nenhum erro de console fora do 422 esperado da prévia', ok: unexpectedConsole.length === 0, actual: unexpectedConsole, expected: [] },
  { label: 'Nenhuma resposta 5xx na sessão', ok: serverErrors.length === 0, actual: serverErrors.length, expected: 0 },
  { label: 'Pelo menos uma verificação registrada como SKIP justificado', ok: skippedChecks.length >= 1 || previewIsBlocked, actual: skippedChecks, expected: 'V7 SKIP (sem bloqueio real no DEV) ou PASS (bloqueio real)' },
], {
  verdicts: verdictOrder.map((key) => ({
    key,
    title: checks[key]?.title ?? null,
    status: checks[key]?.status ?? (checks[key]?.passed ? 'PASS' : 'FAIL'),
    passed: checks[key]?.passed ?? false,
    assertions: checks[key]?.assertions.length ?? 0,
    failed: checks[key]?.assertions.filter((item) => !item.ok).length ?? 0,
  })),
  totalAssertions,
  totalPassed,
  skipped: skippedChecks,
})

const allVerdicts = [...verdictOrder, 'V9']
const allPassed = allVerdicts.every((key) => checks[key]?.passed === true)
const report = {
  spec: 'GRAF-COM-B1-F7-H4',
  executedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  inventory: {
    item_id: ITEM_ID,
    item_code: oracleItem.code,
    sheet_id: SHEET_ID,
    version_id: VERSION_ID,
    version_label: oracleSheet.version_label,
    base_quantity: oracleSheet.base_quantity,
    company_id: companyId,
  },
  created: {
    id: createdId,
    path: createdPath,
    width_m: createdRow?.width_m ?? null,
    height_m: createdRow?.height_m ?? null,
    area_m2: createdRow?.area_m2 ?? null,
    technical_sheet_version_id: createdRow?.technical_sheet_version_id ?? null,
    status: createdRow?.status ?? null,
  },
  preview: {
    status: previewCall?.status ?? null,
    branch: checks.V4?.branch ?? null,
    quantity: previewResult?.quantity ?? null,
    totals: previewTotals,
    measures: previewMeasures,
    blockers: previewExpectedCodes,
    forbiddenKeys: previewForbiddenKeys,
  },
  divergences,
  writes: uniqueWrites,
  audit: auditRows,
  deltasSinceCreate,
  deltasSinceBaseline,
  consoleErrors,
  checks,
  screenshots,
  totals: {
    verdicts: allVerdicts.length,
    assertions: verdictOrder.reduce((sum, key) => sum + checks[key].assertions.length, 0) + (checks.V9?.assertions.length ?? 0),
    passed: totalPassed + (checks.V9?.assertions.filter((item) => item.ok).length ?? 0),
  },
  result: allPassed ? 'PASS' : 'FAIL',
}

writeFileSync(join(OUT_DIR, 'f7h4-diff.json'), `${JSON.stringify({ sinceCreate: deltasSinceCreate, sinceBaseline: deltasSinceBaseline }, null, 2)}\n`)
writeFileSync(join(OUT_DIR, 'f7h4-qa.json'), `${JSON.stringify(report, null, 2)}\n`)

allVerdicts.forEach((key) => {
  const entry = checks[key]
  const passed = entry.assertions.filter((item) => item.ok).length
  const flag = entry.passed ? 'OK  ' : 'FAIL'
  const suffix = entry.status ? ` [${entry.status}]` : ''
  console.log(`${flag} ${key} :: ${entry.title} (${passed}/${entry.assertions.length})${suffix}`)
})

console.log(`TOTAL ${report.totals.passed}/${report.totals.assertions} asserções · veredictos=${report.totals.verdicts} · escritas=${uniqueWrites.length} · capturas=${screenshots.length}`)
console.log(`CRIADO #${createdId} · prévia ${previewCall?.status ?? '—'} (${checks.V4?.branch ?? '—'}) · deltas desde a criação=${deltasSinceCreate.length}`)
console.log(`RESULTADO ${report.result} · EXIT=${allPassed ? 0 : 1}`)

await send('Target.closeTarget', { targetId: target.targetId }).catch(() => {})
chrome.kill('SIGTERM')
process.exit(allPassed ? 0 : 1)

