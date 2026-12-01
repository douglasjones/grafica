/**
 * GRAF-COM-B2-ORC-FIX-01 — **controle negativo** da entrada de menu.
 *
 * Prova que a entrada **Orçamentos** não é incondicional: ela depende de o
 * backend publicar o agrupador `commercial` no menu do perfil. O roteiro
 * intercepta **somente a resposta** de `/api/v1/me/modules` e remove o nó
 * `commercial`; com ele fora, o menu não deve ganhar nenhum item de orçamento.
 * Ao final desliga a interceptação e confirma que a entrada volta — o payload
 * original nunca é alterado no servidor.
 *
 * Uso: `node gpros-fix01-negativo.mjs`
 * Saída: `fix01-negativo.json` + captura `05-negativo-sem-comercial.png`.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://127.0.0.1:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9352
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-fix01-neg-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

mkdirSync(OUT_DIR, { recursive: true })

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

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
const listeners = []
let sessionId = null

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)

  if (message.id !== undefined) {
    const entry = pending.get(message.id)
    if (!entry) return
    pending.delete(message.id)
    if (message.error) entry.reject(new Error(message.error.message))
    else entry.resolve(message.result)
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

const target = await send('Target.createTarget', { url: 'about:blank' })
const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
sessionId = attached.sessionId

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
  if (result.exceptionDetails) {
    throw new Error(`Falha ao avaliar no navegador: ${result.exceptionDetails.text}`)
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

async function navigate(path, readyExpression, { settle = 1200 } = {}) {
  await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)
  const ready = readyExpression ? await waitUntil(readyExpression, { timeout: 40000 }) : true
  if (!ready) {
    const diagnostic = await evaluate('({ href: location.href, title: document.title, text: (document.body ? document.body.innerText : "").slice(0, 300) })')
    throw new Error(`Tela não ficou pronta em ${path} :: ${JSON.stringify(diagnostic)}`)
  }
  await sleep(settle)
}

async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
  return name
}

/* ---------------------------------------------------------------------------
 * Interceptação da resposta do menu — remove o nó `commercial`
 * ------------------------------------------------------------------------ */

const intercepted = []

const stripCommercial = (payload) => {
  const withoutCommercial = (item) =>
    item && typeof item === 'object' && Array.isArray(item.children)
      ? { ...item, children: item.children.filter((child) => child.slug !== 'commercial').map(withoutCommercial) }
      : item

  if (Array.isArray(payload)) return payload.filter((item) => item.slug !== 'commercial').map(withoutCommercial)

  if (payload && Array.isArray(payload.data)) {
    return {
      ...payload,
      data: payload.data.filter((item) => item.slug !== 'commercial').map(withoutCommercial),
    }
  }

  return payload
}

listeners.push((message) => {
  if (message.method !== 'Fetch.requestPaused') return

  const { requestId, responseStatusCode, responseHeaders } = message.params

  void (async () => {
    try {
      const body = await send('Fetch.getResponseBody', { requestId }, sessionId)
      const raw = body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body
      const payload = JSON.parse(raw)
      const stripped = stripCommercial(payload)

      intercepted.push({
        url: message.params.request.url,
        topLevel: Array.isArray(payload) ? payload.map((item) => item.slug) : Object.keys(payload),
        slugs: Array.isArray(payload)
          ? payload.map((item) => item.slug)
          : Array.isArray(payload?.data)
            ? payload.data.map((item) => item.slug)
            : [],
      })

      await send('Fetch.fulfillRequest', {
        requestId,
        responseCode: responseStatusCode ?? 200,
        responseHeaders: (responseHeaders ?? []).filter(
          (header) => !['content-length', 'content-encoding'].includes(header.name.toLowerCase()),
        ),
        body: Buffer.from(JSON.stringify(stripped), 'utf8').toString('base64'),
      }, sessionId)
    } catch (error) {
      console.log(`  (interceptação falhou: ${error.message})`)
      await send('Fetch.continueRequest', { requestId }, sessionId).catch(() => {})
    }
  })()
})

/* ---------------------------------------------------------------------------
 * Login real
 * ------------------------------------------------------------------------ */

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
  document.querySelector('form button[type="submit"]').click();
  return true;
})()`)

const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 40000 })
if (!loggedIn) throw new Error('Login real falhou')

await sleep(1500)

/* ---------------------------------------------------------------------------
 * NC-1 — sem o agrupador `commercial` no menu, a entrada não aparece
 * ------------------------------------------------------------------------ */

const assertions = []

const readSidebar = () => evaluate(`(() => {
  const sidebar = document.querySelector('#app-sidebar');
  if (!sidebar) return { sidebar: false };

  const buttons = Array.from(sidebar.querySelectorAll('button'));
  const groupButton = buttons.find(
    (candidate) => candidate.textContent.replace(/\\s+/g, ' ').trim() === 'Comercial',
  );
  const quotesLink = sidebar.querySelector('a[href="/orcamentos"]');

  return {
    sidebar: true,
    hasCommercialGroup: Boolean(groupButton),
    hasQuotesLink: Boolean(quotesLink),
    labels: Array.from(sidebar.querySelectorAll('a[href], button')).map((el) =>
      el.textContent.replace(/\\s+/g, ' ').trim(),
    ).filter((label) => label !== ''),
  };
})()`)

await send('Fetch.enable', {
  patterns: [{ urlPattern: '*/api/v1/me/modules*', requestStage: 'Response' }],
}, sessionId)

await navigate('/clientes', "document.querySelectorAll('#app-sidebar a[href]').length > 0", { settle: 2000 })

const withoutCommercial = await readSidebar()
const negativeShot = await screenshot('05-negativo-sem-comercial.png')

assertions.push(
  { step: 'NC-1', label: 'resposta do menu interceptada', ok: intercepted.length > 0, actual: intercepted.length, expected: '> 0' },
  { step: 'NC-1', label: 'payload original trazia o nó commercial', ok: intercepted.some((entry) => entry.slugs.includes('commercial')), actual: intercepted.map((entry) => entry.slugs), expected: 'contém commercial' },
  { step: 'NC-1', label: 'sem `commercial` o agrupador Comercial não é exibido', ok: withoutCommercial.hasCommercialGroup === false, actual: withoutCommercial.hasCommercialGroup, expected: false },
  { step: 'NC-1', label: 'sem `commercial` não há item de orçamento', ok: withoutCommercial.hasQuotesLink === false, actual: withoutCommercial.hasQuotesLink, expected: false },
  { step: 'NC-1', label: 'demais áreas seguem visíveis', ok: withoutCommercial.labels.length > 0, actual: withoutCommercial.labels.slice(0, 6), expected: 'menu não vazio' },
)

/* ---------------------------------------------------------------------------
 * NC-2 — desligada a interceptação, a entrada volta (restauração)
 * ------------------------------------------------------------------------ */

await send('Fetch.disable', {}, sessionId)

/* Recarrega a **mesma** rota já compilada e sem interceptação (restauração). */
await send('Page.reload', {}, sessionId)

const reloaded = await waitUntil("document.querySelectorAll('#app-sidebar a[href]').length > 0", { timeout: 60000 })
if (!reloaded) {
  const diagnostic = await evaluate('({ href: location.href, title: document.title })')
  throw new Error(`Recarga não ficou pronta :: ${JSON.stringify(diagnostic)}`)
}

await sleep(2000)

await evaluate(`(() => {
  const buttons = Array.from(document.querySelectorAll('#app-sidebar button'));
  const button = buttons.find((candidate) => candidate.textContent.replace(/\\s+/g, ' ').trim() === 'Comercial');
  if (button && button.getAttribute('aria-expanded') !== 'true') button.click();
  return true;
})()`)

await sleep(500)

const restored = await readSidebar()
const restoredShot = await screenshot('06-restaurado-com-comercial.png')

assertions.push(
  { step: 'NC-2', label: 'agrupador Comercial de volta', ok: restored.hasCommercialGroup === true, actual: restored.hasCommercialGroup, expected: true },
  { step: 'NC-2', label: 'item Orçamentos de volta', ok: restored.hasQuotesLink === true, actual: restored.hasQuotesLink, expected: true },
)

const failed = assertions.filter((assertion) => !assertion.ok)

assertions.forEach((assertion) => {
  console.log(`[${assertion.step}] ${assertion.ok ? 'OK  ' : 'FALHOU'} ${assertion.label} | atual=${JSON.stringify(assertion.actual)}`)
})

writeFileSync(join(OUT_DIR, 'fix01-negativo.json'), `${JSON.stringify({
  spec: 'GRAF-COM-B2-ORC-FIX-01',
  purpose: 'controle negativo — a entrada de menu depende do nó `commercial` publicado pelo backend',
  generatedAt: new Date().toISOString(),
  intercepted,
  withoutCommercial,
  restored,
  assertions,
  totals: { assertions: assertions.length, failed: failed.length },
  screenshots: [negativeShot, restoredShot],
}, null, 2)}\n`)

socket.close()
chrome.kill()

process.exit(failed.length === 0 ? 0 : 1)
