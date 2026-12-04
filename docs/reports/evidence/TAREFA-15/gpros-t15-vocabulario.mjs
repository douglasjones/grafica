/**
 * TAREFA 15 — varredura de vocabulário proibido.
 *
 * Duas frentes:
 *  1. **tela** — `innerText` do `<main>` em `/orcamentos` nos estados que a
 *     tarefa pede: lista, lista vazia (busca sem resultado), orçamento com
 *     itens, orçamento descartado e erro de carregamento. O bloco "Ver
 *     detalhes" é capturado **à parte**: `markup` e `política` só podem
 *     aparecer lá dentro;
 *  2. **arquivo** — as cópias de tela (`lib/commercialQuote.ts`,
 *     `app/(main)/orcamentos/page.tsx`, `services/quoteService.ts` e
 *     `lib/quotePreviewScheduler.ts` — os quatro arquivos da tela), linha a
 *     linha, marcando se a ocorrência está em comentário ou é identificador.

 *
 * Termos: `rascunho`, `identificação interna`, `congelad`, `configuração`,
 * `snapshot`, `markup`, `política`, `BRL`.
 *
 * Uso: `node gpros-t15-vocabulario.mjs` → `vocabulario.json`.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const ROOT = dirname(fileURLToPath(import.meta.url))
const FRONTEND = join(ROOT, '../../../../frontend')
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9441
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-voc-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Termos proibidos — `needle` já em minúsculas e sem acento. */
const TERMS = [
  { key: 'rascunho', needle: 'rascunho' },
  { key: 'identificação interna', needle: 'identificacao interna' },
  { key: 'congelad', needle: 'congelad' },
  { key: 'configuração', needle: 'configuracao' },
  { key: 'snapshot', needle: 'snapshot' },
  { key: 'markup', needle: 'markup' },
  { key: 'política', needle: 'politica' },
  { key: 'BRL', needle: 'brl' },
]

/** `markup` e `política` são tolerados **apenas** dentro de "Ver detalhes". */
const ONLY_INSIDE_DETAILS = new Set(['markup', 'política'])

const strip = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Coleta as ocorrências de cada termo, com o entorno que as explica. */
function sweep(text) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  const normalized = strip(flat)
  const hits = []

  for (const term of TERMS) {
    let from = 0

    for (;;) {
      const index = normalized.indexOf(term.needle, from)
      if (index === -1) break

      hits.push({
        term: term.key,
        context: flat.slice(Math.max(0, index - 60), index + term.needle.length + 60),
      })
      from = index + term.needle.length
    }
  }

  return hits
}


const chrome = spawn(
  CHROME,
  ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--window-size=1600,913', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
chrome.stderr.on('data', () => {})
process.on('exit', () => { try { chrome.kill('SIGTERM') } catch { /* já encerrado */ } })

let ws
for (let attempt = 0; attempt < 160; attempt += 1) {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
    if (response.ok) { ws = (await response.json()).webSocketDebuggerUrl; break }
  } catch { /* ainda subindo */ }
  await sleep(250)
}

const socket = new WebSocket(ws)
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }))

let messageId = 0
const pending = new Map()
const consoleErrors = []

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)
  if (message.id === undefined) {
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      consoleErrors.push(message.params.entry.text)
    }
    return
  }
  const entry = pending.get(message.id)
  if (!entry) return
  pending.delete(message.id)
  message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result)
})

function send(method, params = {}, sessionId) {
  messageId += 1
  const payload = { id: messageId, method, params }
  if (sessionId) payload.sessionId = sessionId
  return new Promise((resolve, reject) => {
    pending.set(messageId, { resolve, reject })
    socket.send(JSON.stringify(payload))
  })
}

const target = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send(
  'Emulation.setDeviceMetricsOverride',
  { width: 1600, height: 913, deviceScaleFactor: 1, mobile: false },
  sessionId,
)

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)

  if (result.exceptionDetails) {
    const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text
    throw new Error(`Falha ao avaliar: ${detail}`)
  }

  return result.result.value
}

const evaluateFunction = (fn, ...args) =>
  evaluate(`(${fn.toString()})(${args.map((arg) => JSON.stringify(arg)).join(', ')})`)

async function waitUntil(fn, { timeout = 40000, interval = 200 } = {}) {
  const deadline = Date.now() + timeout

  while (Date.now() < deadline) {
    if (await evaluateFunction(fn)) return true
    await sleep(interval)
  }

  return false
}

const navigate = (path) => send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)

const mainText = () => evaluateFunction(() => (document.querySelector('main') ?? document.body).innerText)

const exists = (selector) => evaluateFunction((sel) => document.querySelector(sel) !== null, selector)

const textOf = (selector) =>
  evaluateFunction((sel) => {
    const el = document.querySelector(sel)

    return el === null ? null : el.innerText
  }, selector)

const click = (selector) =>
  evaluateFunction((sel) => {
    const el = document.querySelector(sel)
    if (el === null) throw new Error(`elemento ausente: ${sel}`)
    el.click()

    return true
  }, selector)

const typeInto = (selector, value) =>
  evaluateFunction(
    (sel, val) => {
      const el = document.querySelector(sel)
      if (el === null) throw new Error(`campo ausente: ${sel}`)
      const proto = el instanceof window.HTMLTextAreaElement ? window.HTMLTextAreaElement : window.HTMLInputElement
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, val)
      el.dispatchEvent(new Event('input', { bubbles: true }))

      return el.value
    },
    selector,
    value,
  )

const selectValue = (selector, value) =>
  evaluateFunction(
    (sel, val) => {
      const el = document.querySelector(sel)
      if (el === null) throw new Error(`select ausente: ${sel}`)
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(el, val)
      el.dispatchEvent(new Event('change', { bubbles: true }))

      return el.value
    },
    selector,
    value,
  )

/* ------------------------------------------------------------------------- */
/* Sessão                                                                    */
/* ------------------------------------------------------------------------- */

async function attemptLogin() {
  await navigate('/login')
  const ready = await waitUntil(() => document.getElementById('email') !== null)
  if (!ready) return false

  await sleep(2500)
  await typeInto('#email', credentials.user.email)
  await typeInto('#password', credentials.password)
  await click('form button[type="submit"]')

  const ok = await waitUntil(() => window.localStorage.getItem('gpros_token') !== null, { timeout: 45000 })
  await sleep(2500)

  return ok
}

if (!(await attemptLogin()) && !(await attemptLogin())) {
  throw new Error('login não concluiu — sem sessão não há tela para varrer')
}

/* ------------------------------------------------------------------------- */
/* Estados da tela de orçamentos                                             */
/* ------------------------------------------------------------------------- */

const states = []

async function record(name, { text, scoped } = {}) {
  const body = text ?? (await mainText())
  const hits = sweep(body)

  states.push({
    name,
    captured: body !== null,
    chars: body === null ? 0 : body.replace(/\s+/g, ' ').trim().length,
    scoped,
    text: body === null ? null : body.replace(/\n{3,}/g, '\n\n').trim(),
    hits,
  })

  console.log(
    `[${name}] ${hits.length === 0 ? 'sem termo proibido' : `${hits.length} ocorrência(s): ${hits.map((hit) => hit.term).join(', ')}`}`,
  )
}

/* 1. Lista (estado de repouso). */
await navigate('/orcamentos')
await waitUntil(() => document.querySelector('#quote-list') !== null && document.querySelector('#quote-list-loading') === null)
await sleep(1500)
await record('lista')

/* 2. Lista vazia — busca do grid sem resultado (nada é gravado). */
await typeInto('#quote-list input[type="search"]', 'zzz-sem-resultado')
await sleep(900)
await record('lista-vazia')

/* 3. Editores — abre cada orçamento da lista pelo clique na linha. */
await typeInto('#quote-list input[type="search"]', '')
await sleep(600)

/** Abre a linha `index` da lista (opcionalmente sob um filtro) e devolve a URL. */
async function openRow(index, statusFilter) {
  await navigate('/orcamentos')
  await waitUntil(
    () => document.querySelector('#quote-list') !== null && document.querySelector('#quote-list-loading') === null,
  )
  await sleep(900)

  if (statusFilter !== undefined) {
    await selectValue('#quote-list-status', statusFilter)
    await sleep(2200)
  }

  const clicked = await evaluateFunction((idx) => {
    const rows = document.querySelectorAll('#quote-list table tbody tr')
    if (rows.length <= idx) return false
    rows[idx].click()

    return true
  }, index)

  if (!clicked) return null

  await waitUntil(() => document.querySelector('#quote-editor') !== null, { timeout: 30000 })
  await sleep(1600)

  return evaluate('location.pathname + location.search')
}

const draftRows = await evaluateFunction(() => document.querySelectorAll('#quote-list table tbody tr').length)
console.log(`orçamentos em elaboração na lista: ${draftRows}`)

for (let index = 0; index < draftRows; index += 1) {
  const url = await openRow(index)
  await record(`editor-com-itens ${index + 1}/${draftRows} (${url})`)
}

/* 4. "Ver detalhes" — o único lugar onde `markup`/`política` são tolerados. */
let detailsText = null

if (await exists('#quote-item-details-toggle')) {
  await click('#quote-item-details-toggle')
  await sleep(700)
  detailsText = await textOf('#quote-item-details')
}

await record('editor-ver-detalhes', { text: detailsText, scoped: '#quote-item-details' })


/* 5. Orçamentos descartados — filtro `discarded`; cada um é aberto e varrido. */
await navigate('/orcamentos')
await waitUntil(
  () => document.querySelector('#quote-list') !== null && document.querySelector('#quote-list-loading') === null,
)
await sleep(1000)
await selectValue('#quote-list-status', 'discarded')
await sleep(2400)

const discardedRows = await evaluateFunction(() => document.querySelectorAll('#quote-list table tbody tr').length)
console.log(`orçamentos descartados na lista: ${discardedRows}`)

if (discardedRows === 0) {
  await record('descartado', { text: '(nenhum orçamento descartado nesta empresa)' })
}

for (let index = 0; index < discardedRows; index += 1) {
  const url = await openRow(index, 'discarded')
  const note = await exists('#quote-discarded-note')

  await record(`descartado ${index + 1}/${discardedRows} (${url}) nota=${note}`)
}


/* 6. Erro de carregamento — a lista é bloqueada no navegador (`Network`). */
await send('Network.setBlockedURLs', { urls: ['*/api/v1/commercial/quotes*'] }, sessionId)
await navigate('/orcamentos')
await waitUntil(() => document.querySelector('#quote-list-error') !== null, { timeout: 30000 })
await sleep(800)
await record('lista-erro')
await send('Network.setBlockedURLs', { urls: [] }, sessionId)

/* ------------------------------------------------------------------------- */
/* Varredura nos arquivos de tela                                            */
/* ------------------------------------------------------------------------- */

const SOURCES = [
  'lib/commercialQuote.ts',
  'app/(main)/orcamentos/page.tsx',
  'services/quoteService.ts',
  'lib/quotePreviewScheduler.ts',
]

const fileHits = []

for (const relative of SOURCES) {
  const lines = readFileSync(join(FRONTEND, relative), 'utf8').split('\n')

  lines.forEach((line, index) => {
    const normalized = strip(line)
    const trimmed = line.trim()
    const isComment = trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')
      || trimmed.startsWith('{/*') || trimmed.startsWith('*/')

    for (const term of TERMS) {
      const at = normalized.indexOf(term.needle)
      if (at === -1) continue

      /*
       * Identificador de código (contrato da API) não é texto de tela: o token
       * com `_` ou o camelCase (`costSnapshotId`) são nomes de campo, não cópia
       * lida pelo operador.
       */
      let left = at
      while (left > 0 && /[a-z0-9_]/.test(normalized[left - 1])) left -= 1

      let right = at + term.needle.length
      while (right < normalized.length && /[a-z0-9_]/.test(normalized[right])) right += 1

      const token = normalized.slice(left, right)
      /*
       * Identificador de código (contrato da API) não é texto de tela: token com
       * `_` (`quote_item_cost_snapshot_id`), camelCase (`costSnapshotId`) ou nome
       * declarado em linha de código (`export const markupSourceLabel`).
       */
      const isDeclaration = /^(import|export|const|let|var|function|type|interface|async|private|public|protected|static)\b/.test(trimmed)

      const isIdentifier = token.includes('_') || at > left || (isDeclaration && token !== term.needle)

      fileHits.push({
        file: relative,
        line: index + 1,
        term: term.key,
        isComment,
        isIdentifier,
        excerpt: trimmed.slice(0, 160),
      })
    }
  })

}

const triage = (hit) => {
  if (hit.isComment) return 'comment'
  if (hit.isIdentifier) return 'identifier'

  return 'text'
}

/* ------------------------------------------------------------------------- */
/* Relatório                                                                 */
/* ------------------------------------------------------------------------- */

const screenViolations = []

for (const state of states) {
  for (const hit of state.hits) {
    const tolerated = ONLY_INSIDE_DETAILS.has(hit.term) && state.scoped === '#quote-item-details'
    if (!tolerated) screenViolations.push({ state: state.name, ...hit })
  }
}

const fileViolations = fileHits.filter(
  (hit) => triage(hit) === 'text' && !ONLY_INSIDE_DETAILS.has(hit.term),
)



const perFile = SOURCES.map((file) => ({
  file,
  total: fileHits.filter((hit) => hit.file === file).length,
  comment: fileHits.filter((hit) => hit.file === file && triage(hit) === 'comment').length,
  identifier: fileHits.filter((hit) => hit.file === file && triage(hit) === 'identifier').length,
  text: fileHits.filter((hit) => hit.file === file && triage(hit) === 'text').length,
}))

const report = {
  task: 'TAREFA-15',
  capturedAt: new Date().toISOString(),
  terms: TERMS.map((term) => term.key),
  toleratedOnlyInside: [...ONLY_INSIDE_DETAILS],
  scope: 'innerText de <main> em /orcamentos (o menu lateral fica fora) + arquivos de tela',
  sources: SOURCES,
  consoleErrors,
  states: states.map(({ text, ...rest }) => ({
    ...rest,
    preview: text === null ? null : String(text).slice(0, 600),
  })),
  screenViolations,
  triage: {
    total: fileHits.length,
    comment: fileHits.filter((hit) => triage(hit) === 'comment').length,
    identifier: fileHits.filter((hit) => triage(hit) === 'identifier').length,
    text: fileHits.filter((hit) => triage(hit) === 'text').length,
    perFile,
  },
  fileHits,
  fileViolations,
  ok: screenViolations.length === 0 && fileViolations.length === 0,
}

writeFileSync(join(ROOT, 'vocabulario.json'), `${JSON.stringify(report, null, 2)}\n`)

/** Texto integral dos estados, para auditoria humana. */
writeFileSync(
  join(ROOT, 'vocabulario-textos.txt'),
  states
    .map((state) => `===== ${state.name} (${state.chars} chars) =====\n${state.text ?? '(não capturado)'}\n`)
    .join('\n'),
)

console.log('\n--- ocorrências na tela ---')
if (screenViolations.length === 0) console.log('nenhuma')
else screenViolations.forEach((hit) => console.log(`  ${hit.state} · ${hit.term} · …${hit.context}…`))

console.log('\n--- ocorrências nos arquivos (fora de comentário e fora de "Ver detalhes") ---')
if (fileViolations.length === 0) console.log('nenhuma')
else fileViolations.forEach((hit) => console.log(`  ${hit.file}:${hit.line} · ${hit.term} · ${hit.excerpt}`))

const inComment = fileHits.filter((hit) => triage(hit) === 'comment').length
const inIdentifier = fileHits.filter((hit) => triage(hit) === 'identifier').length
const inText = fileHits.filter((hit) => triage(hit) === 'text')
const inDetailsCopy = inText.filter((hit) => ONLY_INSIDE_DETAILS.has(hit.term)).length

console.log(
  `\ntriagem: ${fileHits.length} ocorrência(s) em ${SOURCES.length} arquivo(s) —`
    + ` ${inComment} em comentário, ${inIdentifier} em identificador de código,`
    + ` ${inText.length} fora disso (${inDetailsCopy} de \`markup\`/\`política\`,`
    + ' tolerados porque "Ver detalhes" os declara)',
)

console.log(`\nresultado: ${report.ok ? 'VOCABULÁRIO LIMPO' : 'HÁ OCORRÊNCIAS A CLASSIFICAR'}`)

try {
  chrome.kill('SIGTERM')
} catch { /* já encerrado */ }

process.exit(0)



