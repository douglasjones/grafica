/**
 * GRAF-COM-B1 FE-02 FIX-01 — diagnóstico do `POST` real pela tela.
 *
 * Reproduz apenas o passo de criação e **reporta** o que aconteceu: valores
 * efetivamente lidos dos campos controlados, a requisição enviada, a resposta
 * (status + corpo) e os erros que a tela exibiu. Separa “a tela não preencheu”
 * de “o backend recusou”.
 *
 * Uso: node fix01-diag-criar.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_URL = 'http://localhost:8090'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const PORT = 9378
const PROFILE = mkdtempSync(join(tmpdir(), 'gpros-diag-'))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const CONFIGURATION_ID = 1

const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))
const email = credentials.user.email
const password = credentials.password

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--window-size=1600,1000', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] })
chrome.stderr.on('data', () => {})

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForDevtools() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      if (response.ok) return (await response.json()).webSocketDebuggerUrl
    } catch { /* subindo */ }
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
    if (message.error) entry.reject(new Error(message.error.message))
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
const sessionId = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId

const writes = []
const requestIndex = new Map()
const responses = []

listeners.push((message) => {
  if (message.sessionId !== sessionId) return

  if (message.method === 'Network.requestWillBeSent') {
    const request = message.params.request
    const entry = {
      method: String(request.method || 'GET').toUpperCase(),
      url: request.url,
      postData: request.postData ?? null,
      status: null,
    }
    responses.push(entry)
    requestIndex.set(message.params.requestId, entry)
    if (entry.method !== 'GET') writes.push(entry)
  }

  if (message.method === 'Network.responseReceived') {
    const entry = requestIndex.get(message.params.requestId)
    if (entry) entry.status = message.params.response.status
  }
})

await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Network.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false,
}, sessionId)

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)
  if (result.exceptionDetails) {
    throw new Error(`avaliar: ${result.exceptionDetails.text} :: ${expression.slice(0, 200)}`)
  }
  return result.result.value
}

async function waitUntil(expression, { timeout = 30000, interval = 150 } = {}) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true
    await sleep(interval)
  }
  return false
}

async function capture(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
  writeFileSync(join(OUT_DIR, name), Buffer.from(shot.data, 'base64'))
}

const fill = async (key, value, formId = 'cost-rule-create') => {
  const applied = await evaluate(`(() => {
    const el = document.querySelector('#${formId}-' + ${JSON.stringify(key)});
    if (!el) return null;
    const proto = el.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(String(value))});
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    return el.value;
  })()`)
  await sleep(350)
  return applied
}

const readForm = async (formId) => evaluate(`(() => {
  const form = document.querySelector('#${formId}');
  if (!form) return null;
  const read = (key) => {
    const el = document.querySelector('#${formId}-' + key);
    return el === null ? null : el.value;
  };
  return {
    code: read('code'),
    name: read('name'),
    precedence: read('precedence'),
    effectType: read('effect_type'),
    targetStage: read('target_stage_id'),
    valueMinutes: read('value_minutes'),
    errors: [...form.querySelectorAll('.form-error')].map((node) => (node.innerText || '').trim()),
    alert: ((form.querySelector('.alert-danger') || {}).innerText || '').trim(),
  };
})()`)
// Login real
await send('Page.navigate', { url: `${BASE_URL}/login` }, sessionId)
await waitUntil('!!document.querySelector("#email")', { timeout: 60000 })
await sleep(800)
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
await sleep(300)
await evaluate('document.querySelector("form button[type=\\"submit\\"]").click()')
await waitUntil('location.pathname !== "/login" && !!localStorage.getItem("gpros_token")', { timeout: 60000 })
await sleep(1200)

// Abre a tela e a seção
await send('Page.navigate', { url: `${BASE_URL}/configuracoes-comerciais/${CONFIGURATION_ID}` }, sessionId)
await waitUntil('!!document.querySelector("#cost-rules-section")', { timeout: 60000 })
await sleep(2500)

const report = { writes, sectionBefore: null, fill: {}, form: null, afterSubmit: null }

report.sectionBefore = await evaluate(`(() => {
  const section = document.querySelector('#cost-rules-section');
  return {
    buttons: [...section.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim()),
    text: (section.innerText || '').replace(/\\s+/g, ' ').slice(0, 700),
  };
})()`)

const opened = await evaluate(`(() => {
  const button = [...document.querySelectorAll('#cost-rules-section button')]
    .find((candidate) => (candidate.innerText || '').includes('Nova regra'));
  if (button) button.click();
  return !!button;
})()`)
report.opened = opened
await waitUntil('!!document.querySelector("#cost-rule-create")', { timeout: 15000 })
await sleep(600)

report.fill.code = await fill('code', 'FIX01-A')
report.fill.name = await fill('name', 'Regra FIX-01 — preparação')
report.fill.precedence = await fill('precedence', '10')
report.fill.effectType = await fill('effect_type', 'set_run_time')
await waitUntil('!!document.querySelector("#cost-rule-create-target_stage_id")', { timeout: 8000 })
const stageValue = await evaluate(`(() => {
  const select = document.querySelector('#cost-rule-create-target_stage_id');
  if (select === null) return null;
  return select.options.length > 0 ? select.options[0].value : null;
})()`)
report.stageValue = stageValue
report.fill.targetStage = await fill('target_stage_id', stageValue ?? '')
report.fill.valueMinutes = await fill('value_minutes', '12.5')
report.form = await readForm('cost-rule-create')

await evaluate('document.querySelector("#cost-rule-create").scrollIntoView({ block: "center" })')
await sleep(400)
await capture('01-diag-formulario.png')

const writeMarker = writes.length
report.clicked = await evaluate(`(() => {
  const button = document.querySelector('#cost-rule-create button[type="submit"]');
  if (!button) return false;
  button.click();
  return true;
})()`)
await sleep(6000)

report.afterSubmit = await readForm('cost-rule-create')
report.afterSubmitSectionText = await evaluate(`(document.querySelector('#cost-rules-section').innerText || '').replace(/\\s+/g, ' ').slice(0, 900)`)
report.writes = writes.slice(writeMarker)
await capture('02-diag-apos-submit.png')

const list = await evaluate(`(async () => {
  const token = localStorage.getItem('gpros_token');
  const res = await fetch('/api/v1/commercial/cost-rules?catalog_item_id=3&technical_sheet_version_id=35&per_page=100', {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
  });
  return { status: res.status, body: await res.json().catch(() => null) };
})()`)
report.list = {
  status: list.status,
  total: (list.body?.data ?? []).length,
  codes: (list.body?.data ?? []).map((rule) => rule.code),
  meta: list.body?.meta ?? null,
}

writeFileSync(join(OUT_DIR, 'fix01-diag-criar.json'), `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))

socket.close()
chrome.kill()


