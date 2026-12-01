/**
 * GRAF-BASE-04.R13-F4.2 — Etapa B: driver CDP compartilhado pelos passos B1..B5.
 *
 * Regras do roteiro:
 *  - Chrome headless próprio, viewport 1600x1000, sem dependências do projeto;
 *  - login **real** pela tela (`/login`), sessão de verdade, nenhum token forjado;
 *  - nenhuma interceptação de resposta: a API é a real e os valores gravados são
 *    os que o próprio backend devolve (é a homologação integrada do R13-F4.2);
 *  - toda chamada de escrita (`POST`/`PUT`/`PATCH`/`DELETE`) é registrada com
 *    passo, método, rota, payload e status — a Etapa B é a única rodada do R13
 *    autorizada a escrever, e só nos registros de cadastro aprovados;
 *  - `consoleErrors` e `apiErrors` (status >= 400) são coletados para o relatório.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const BASE_URL = 'http://localhost:8090'
export const OUT_DIR = dirname(fileURLToPath(import.meta.url))
export const CREDENTIALS = `${process.env.HOME}/.config/gpros-grafica-core/core-credentials.json`
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Texto normalizado no Node: nenhuma barra invertida viaja para o navegador. */
export const norm = (value) => {
  if (typeof value !== 'string') return null
  const collapsed = value.split(/\s+/).filter(Boolean).join(' ').trim()
  return collapsed === '' ? null : collapsed
}

/** Comparação de dinheiro como decimal normalizado (nunca como `float`). */
export const dec = (value) => {
  if (value === null || value === undefined) return null

  // Remove símbolos de moeda e separadores de frase (“R$ 302,78 · 1 lote”).
  const raw = String(value).trim().replace(/[^\d.,-]/g, '')

  if (raw === '' || raw === '-') return null

  // A tela em pt-BR sempre traz a vírgula decimal (`formatMaterialCost`,
  // `formatMoney`); logo, vírgula ⇒ formato brasileiro (ponto é milhar).
  // Sem vírgula, o ponto é o separador decimal da API ("2.3470").
  const normalized = raw.includes(',')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) return null

  return parsed.toFixed(4)
}

/** Diferença absoluta entre dois decimais de 4 casas (inteiro, sem `float`). */
export const decDelta = (left, right) => {
  const toCents = (value) => Math.round(Number(value) * 10000)
  return Math.abs(toCents(left) - toCents(right)) / 10000
}

export const decEqual = (left, right, tolerance = 0.0001) => {
  const a = dec(left)
  const b = dec(right)
  if (a === null || b === null) return false
  return decDelta(a, b) <= tolerance
}

/**
 * Sobe o Chrome, abre a aba de trabalho e devolve o driver.
 * Nada aqui toca o produto: só habilita os domínios de leitura de página/rede.
 */
export async function startDriver({ port, tag, captureBodies = [] }) {
  const profile = mkdtempSync(join(tmpdir(), `gpros-${tag}-`))
  const credentials = JSON.parse(readFileSync(CREDENTIALS, 'utf8'))

  mkdirSync(OUT_DIR, { recursive: true })

  const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--window-size=1600,1000',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] })

  chrome.stderr.on('data', () => {})

  const waitForDevtools = async () => {
    for (let attempt = 0; attempt < 120; attempt += 1) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/json/version`)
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
        entry.reject(new Error(`${message.error.message} (${JSON.stringify(message.error.data ?? {})})`))
      } else {
        entry.resolve(message.result)
      }
      return
    }

    listeners.forEach((listener) => listener(message))
  })

  const send = (method, params = {}, sessionId) => {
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

  // --- Estado observado -----------------------------------------------------
  const state = {
    step: 'boot',
    writes: [],
    requests: [],
    apiErrors: [],
    consoleErrors: [],
    screenshots: [],
    screenshotIndex: 0,
    /** Corpos de resposta reais (B2): só das rotas pedidas em `captureBodies`. */
    apiBodies: [],
    checks: {},
    assertions: 0,
    assertionsFailed: 0,
  }

  const requestIndex = new Map()
  /** requestId → true quando o corpo da resposta deve ser lido (sem alterar a resposta). */
  const bodyWanted = new Map()

  listeners.push((message) => {
    if (message.sessionId && message.sessionId !== sessionId) return

    if (message.method === 'Network.requestWillBeSent') {
      const { requestId, request } = message.params
      const method = String(request.method || '').toUpperCase()
      const url = request.url || ''
      const isApi = url.includes('/api/v1/')
      const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(method)

      requestIndex.set(requestId, { method, url, isApi, unsafe, step: state.step })
      state.requests.push({ step: state.step, method, url, isApi, unsafe })

      // Leitura passiva: nenhum handler de `Fetch`, a resposta segue intacta.
      if (captureBodies.some((fragment) => url.includes(fragment))) {
        bodyWanted.set(requestId, true)
      }

      if (unsafe) {
        state.writes.push({
          step: state.step,
          method,
          url,
          payload: request.postData ?? null,
          status: null,
        })
      }

      return
    }

    if (message.method === 'Network.responseReceived') {
      const { requestId, response } = message.params
      const known = requestIndex.get(requestId)
      const status = Number(response.status || 0)

      if (known && known.unsafe) {
        const entry = [...state.writes].reverse().find((item) => (
          item.step === known.step && item.method === known.method && item.status === null
        ))
        if (entry) entry.status = status
      }

      if (known && known.isApi && status >= 400) {
        state.apiErrors.push({
          step: state.step,
          method: known.method,
          url: known.url,
          status,
        })
      }

      if (bodyWanted.get(requestId) && known) {
        bodyWanted.delete(requestId)

        // `Network.getResponseBody` lê o corpo já entregue ao navegador; não
        // substitui, não pausa e não altera a resposta.
        void send('Network.getResponseBody', { requestId }, sessionId)
          .then((body) => {
            let parsed = body?.body ?? null

            try {
              parsed = JSON.parse(parsed)
            } catch {
              /* corpo não-JSON fica como texto */
            }

            state.apiBodies.push({
              step: state.step,
              method: known.method,
              url: known.url,
              status,
              body: parsed,
            })
          })
          .catch(() => {
            state.apiBodies.push({ step: state.step, method: known.method, url: known.url, status, body: null })
          })
      }

      return
    }

    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      state.consoleErrors.push({
        step: state.step,
        text: (message.params.args || [])
          .map((arg) => arg.value ?? arg.description ?? arg.type)
          .join(' ')
          .slice(0, 400),
      })

      return
    }

    if (message.method === 'Runtime.exceptionThrown') {
      state.consoleErrors.push({
        step: state.step,
        text: String(message.params.exceptionDetails?.exception?.description ?? 'exception').slice(0, 400),
      })
    }
  })

  // --- Primitivas -----------------------------------------------------------
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    }, sessionId)

    if (result.exceptionDetails) {
      throw new Error(
        `evaluate falhou [${state.step}]: ${result.exceptionDetails.exception?.description
          ?? result.exceptionDetails.text}`,
      )
    }

    return result.result?.value
  }

  const read = async (expression) => {
    const raw = await evaluate(expression)
    return JSON.parse(JSON.stringify(raw ?? null), (_key, value) => (
      typeof value === 'string' ? norm(value) : value
    ))
  }

  const waitUntil = async (expression, { timeout = 25000, interval = 180 } = {}) => {
    const deadline = Date.now() + timeout

    while (Date.now() < deadline) {
      try {
        if (await evaluate(expression)) return true
      } catch {
        /* navegação em curso */
      }
      await sleep(interval)
    }

    return false
  }

  const navigate = async (path, readyExpression, { settle = 900 } = {}) => {
    await send('Page.navigate', { url: `${BASE_URL}${path}` }, sessionId)

    const ready = await waitUntil(readyExpression)
    if (!ready) throw new Error(`tela não ficou pronta em ${path} [passo: ${state.step}]`)

    await sleep(settle)
  }

  const screenshot = async (name) => {
    const shotResult = await send('Page.captureScreenshot', { format: 'png' }, sessionId)
    writeFileSync(join(OUT_DIR, name), Buffer.from(shotResult.data, 'base64'))
    state.screenshots.push(name)
    return name
  }

  /** Captura numerada e autoexplicativa (“01-b1-material-2-antes.png”). */
  const shot = async (label) => {
    state.screenshotIndex += 1
    const index = String(state.screenshotIndex).padStart(2, '0')
    return screenshot(`${index}-${label}.png`)
  }

  const click = async (selector) => {
    await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('elemento ausente: ' + ${JSON.stringify(selector)});
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    })()`)
    await sleep(320)
  }

  /** Clica no `n`-ésimo elemento cujo `id` começa com o prefixo (linhas dinâmicas). */
  const clickFirstByPrefix = async (prefix, { exclude = [], index = 0 } = {}) => {
    const clicked = await evaluate(`(() => {
      const exclude = ${JSON.stringify(exclude)};
      const nodes = Array.from(document.querySelectorAll('[id^="' + ${JSON.stringify(prefix)} + '"]'))
        .filter((node) => !exclude.some((part) => node.id.includes(part)));
      const el = nodes[${index}];
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      el.click();
      return el.id;
    })()`)

    if (!clicked) throw new Error(`elemento com prefixo ${prefix} ausente [passo: ${state.step}]`)

    await sleep(320)
    return clicked
  }

  /** Primeiro `id` da página que começa com o prefixo (fora da lista de exclusão). */
  const firstIdByPrefix = (prefix, { exclude = [] } = {}) => evaluate(`(() => {
    const exclude = ${JSON.stringify(exclude)};
    const el = Array.from(document.querySelectorAll('[id^="' + ${JSON.stringify(prefix)} + '"]'))
      .find((node) => !exclude.some((part) => node.id.includes(part)));
    return el ? el.id : null;
  })()`)

  /** Clique por texto exato dentro de um seletor (botões sem `id`). */
  const clickByText = async (selector, text, { index = 0 } = {}) => {
    const clicked = await evaluate(`(() => {
      const wanted = ${JSON.stringify(text)};
      const nodes = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
      const matches = nodes.filter((node) => (node.innerText || '').trim() === wanted);
      const el = matches[${index}];
      if (!el) return false;
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    })()`)

    if (!clicked) {
      throw new Error(`botão "${text}" ausente em ${selector} [passo: ${state.step}]`)
    }

    await sleep(320)
    return true
  }

  /**
   * Escreve em `<input>` controlado pelo React: setter nativo + `input` + `change`
   * (sem isso o `onChange` do React não é disparado e o estado não muda).
   */
  const setInput = async (selector, value) => {
    const ok = await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(String(value))});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`)

    if (!ok) throw new Error(`campo ausente: ${selector} [passo: ${state.step}]`)

    await sleep(140)
    return true
  }

  /** Seleciona em `<select>` nativo pelo `value` (dispara o `change` do React). */
  const selectOption = async (selector, value) => {
    const ok = await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(el, ${JSON.stringify(String(value))});
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return el.value === ${JSON.stringify(String(value))};
    })()`)

    if (!ok) throw new Error(`opção ${value} indisponível em ${selector} [passo: ${state.step}]`)

    await sleep(180)
    return true
  }

  /** Valor atual de um `<input>`/`<select>` (string crua, sem normalização). */
  const valueOf = (selector) => evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    return el ? el.value : null;
  })()`)

  const countOf = (selector) => evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`)

  const textOf = (selector) => read(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    return el ? el.innerText : null;
  })()`)

  /** Espera o seletor existir antes de escrever (render assíncrono). */
  const waitForSelector = async (selector, { timeout = 15000 } = {}) => {
    const ok = await waitUntil(`!!document.querySelector(${JSON.stringify(selector)})`, { timeout })
    if (!ok) throw new Error(`seletor ${selector} não apareceu [passo: ${state.step}]`)
    return true
  }

  // --- Verificações ---------------------------------------------------------
  const record = (key, title, assertions) => {
    state.assertions += assertions.filter((item) => item.ok).length
    state.assertionsFailed += assertions.filter((item) => !item.ok).length
    state.checks[key] = {
      title,
      passed: assertions.every((item) => item.ok),
      assertions: assertions.map((item) => ({
        label: item.label,
        ok: Boolean(item.ok),
        actual: item.actual ?? null,
        expected: item.expected ?? null,
      })),
    }
  }

  const finish = (fileName, extra = {}) => {
    const payload = {
      generatedAt: new Date().toISOString(),
      baseUrl: BASE_URL,
      viewport: '1600x1000',
      ...extra,
      checks: state.checks,
      summary: {
        checks: Object.keys(state.checks).length,
        checksPassed: Object.values(state.checks).filter((item) => item.passed).length,
        assertions: state.assertions,
        assertionsFailed: state.assertionsFailed,
      },
      writes: state.writes,
      apiErrors: state.apiErrors,
      consoleErrors: state.consoleErrors,
      screenshots: state.screenshots,
    }

    writeFileSync(join(OUT_DIR, fileName), `${JSON.stringify(payload, null, 2)}\n`)
    console.log(JSON.stringify({
      file: fileName,
      summary: payload.summary,
      writes: state.writes.map((item) => `${item.step} ${item.method} ${item.url} -> ${item.status}`),
      apiErrors: state.apiErrors,
      consoleErrors: state.consoleErrors.length,
    }, null, 2))

    return payload
  }

  // --- Boot comum -----------------------------------------------------------
  await send('Page.enable', {}, sessionId)
  await send('Runtime.enable', {}, sessionId)
  await send('Network.enable', {}, sessionId)
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1600,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  }, sessionId)

  const login = async () => {
    state.step = 'login'
    await navigate('/login', '!!document.querySelector("#email")', { settle: 900 })

    await evaluate(`(() => {
      const setValue = (selector, value) => {
        const el = document.querySelector(selector);
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      setValue('#email', ${JSON.stringify(credentials.user.email)});
      setValue('#password', ${JSON.stringify(credentials.password)});
      (document.querySelector('form button[type="submit"]') || document.querySelector('button[type="submit"]')).click();
      return true;
    })()`)

    const loggedIn = await waitUntil('location.pathname !== "/login"', { timeout: 30000 })
    await sleep(2500)

    const result = {
      email: credentials.user.email,
      loggedIn,
      pathname: await evaluate('location.pathname'),
      hasToken: await evaluate('!!localStorage.getItem("gpros_token")'),
    }

    if (!loggedIn) throw new Error('login não concluiu: roteiro abortado')

    return result
  }

  const close = async () => {
    try {
      await send('Target.closeTarget', { targetId: target.targetId })
    } catch {
      /* aba já fechada */
    }
    socket.close()
    chrome.kill('SIGTERM')
  }

  return {
    state,
    send,
    evaluate,
    read,
    waitUntil,
    waitForSelector,
    navigate,
    screenshot,
    shot,
    click,
    clickByText,
    clickFirstByPrefix,
    firstIdByPrefix,
    setInput,
    selectOption,
    valueOf,
    countOf,
    textOf,
    record,
    finish,
    login,
    close,
    setStep: (step) => {
      state.step = step
    },
  }
}
