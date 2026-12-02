/**
 * Pacote 1B (commit 3) — disparo da simulação: debounce, abort e ticket.
 *
 * O defeito que este arquivo trava é **corrida de resposta**: com uma chamada
 * por tecla, a resposta da terceira tecla pode chegar depois da quarta e pintar
 * na tela um número que não corresponde ao formulário. O relógio é falso
 * (`createClock`), então a ordem é determinística — nada aqui espera 400 ms.
 *
 * Node puro (`node --test`), como os demais testes de `lib/`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  QUOTE_PREVIEW_DEBOUNCE_MS,
  createQuotePreviewScheduler,
  isQuotePreviewAbort,
} from '../lib/quotePreviewScheduler.ts'

/* -------------------------------------------------------------------------
 * Apoio — relógio falso e promessas controladas
 * ---------------------------------------------------------------------- */

const createClock = () => {
  let nextId = 1
  const timers = new Map()

  return {
    schedule: (callback, delayMs) => {
      const id = nextId++
      timers.set(id, { callback, delayMs })
      return id
    },
    unschedule: (id) => {
      timers.delete(id)
    },
    pending: () => timers.size,
    /** Dispara, na ordem de criação, o que venceria em `ms`. */
    advance: (ms) => {
      const due = [...timers.entries()]
        .filter(([, timer]) => timer.delayMs <= ms)
        .map(([id]) => id)

      due.forEach((id) => {
        const timer = timers.get(id)
        timers.delete(id)
        timer.callback()
      })

      return due.length
    },
  }
}

const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

const payload = (quantity, extra = {}) => ({
  quote_item_configuration_id: 12,
  catalog_item_id: 7,
  quantity,
  pricing_policy_version_id: 3,
  ...extra,
})

const preview = (quantity) => ({ quantity, cost: { ready: true }, price: null })

/** Scheduler com tudo observado: chamadas, resultados, erros e estados. */
const createHarness = (overrides = {}) => {
  const clock = createClock()
  const runs = []
  const results = []
  const errors = []
  const busy = []

  const scheduler = createQuotePreviewScheduler({
    run: (sent, signal) => {
      const pending = deferred()
      runs.push({ payload: sent, signal, ...pending })
      return pending.promise
    },
    schedule: clock.schedule,
    unschedule: clock.unschedule,
    onBusy: (value) => busy.push(value),
    onResult: (result, sent) => results.push({ result, payload: sent }),
    onError: (error, sent) => errors.push({ error, payload: sent }),
    ...overrides,
  })

  return { scheduler, clock, runs, results, errors, busy }
}

/* -------------------------------------------------------------------------
 * Debounce — a rajada do teclado vira uma chamada
 * ---------------------------------------------------------------------- */

test('debounce: três alterações seguidas geram uma chamada, com o último payload', async () => {
  assert.equal(QUOTE_PREVIEW_DEBOUNCE_MS, 400)

  const harness = createHarness()

  harness.scheduler.submit(payload('1'))
  harness.scheduler.submit(payload('10'))
  harness.scheduler.submit(payload('100'))

  // Nada saiu: a janela ainda está aberta e só existe um timer.
  assert.equal(harness.runs.length, 0)
  assert.equal(harness.clock.pending(), 1)

  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  assert.equal(harness.runs.length, 1)
  assert.equal(harness.runs[0].payload.quantity, '100')
})

test('debounce: atraso explícito 0 simula na hora (clique no botão)', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('5'), 0)
  harness.clock.advance(0)
  await flush()

  assert.equal(harness.runs.length, 1)
})

test('busy: abre no primeiro agendamento e fecha uma única vez na resposta', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('1'))
  harness.scheduler.submit(payload('2'))
  harness.scheduler.submit(payload('3'))

  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.runs[0].resolve(preview('3'))
  await flush()

  assert.deepEqual(harness.busy, [true, false])
  assert.equal(harness.scheduler.isBusy(), false)
})

/* -------------------------------------------------------------------------
 * Corrida — só a resposta da última submissão pinta a tela
 * ---------------------------------------------------------------------- */

test('corrida: resposta fora de ordem não sobrepõe a simulação atual', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('1'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.scheduler.submit(payload('2'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  assert.equal(harness.runs.length, 2)

  // A primeira requisição foi abortada no fio...
  assert.equal(harness.runs[0].signal.aborted, true)
  assert.equal(harness.runs[1].signal.aborted, false)

  // ...e, mesmo que o servidor responda depois, o resultado é descartado.
  harness.runs[1].resolve(preview('2'))
  await flush()
  harness.runs[0].resolve(preview('1'))
  await flush()

  assert.equal(harness.results.length, 1)
  assert.equal(harness.results[0].result.quantity, '2')
  assert.equal(harness.results[0].payload.quantity, '2')
})

test('ticket: sem abort efetivo, o número da submissão ainda barra o atrasado', async () => {
  // `AbortController` que nunca aborta: isola o ticket do abort.
  const inert = () => ({ abort: () => {}, signal: { aborted: false } })
  const harness = createHarness({ createAbortController: inert })

  harness.scheduler.submit(payload('1'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.scheduler.submit(payload('2'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  assert.equal(harness.runs[0].signal.aborted, false)

  harness.runs[1].resolve(preview('2'))
  await flush()
  harness.runs[0].resolve(preview('1'))
  await flush()

  assert.equal(harness.results.length, 1)
  assert.equal(harness.results[0].result.quantity, '2')
})

test('cancel: resposta em voo não volta para a tela depois de cancelada', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('9'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.scheduler.cancel()

  assert.equal(harness.runs[0].signal.aborted, true)
  assert.equal(harness.scheduler.isBusy(), false)

  harness.runs[0].resolve(preview('9'))
  await flush()

  assert.equal(harness.results.length, 0)
})

test('cancel: timer pendente não chega ao fio', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('9'))
  harness.scheduler.cancel()

  assert.equal(harness.clock.pending(), 0)

  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  assert.equal(harness.runs.length, 0)
})

/* -------------------------------------------------------------------------
 * Falha — erro da simulação atual aparece; cancelamento e erro velho, não
 * ---------------------------------------------------------------------- */

test('erro: falha da submissão atual é publicada', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('4'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.runs[0].reject(new Error('422 pricing.policy_missing'))
  await flush()

  assert.equal(harness.errors.length, 1)
  assert.match(harness.errors[0].error.message, /policy_missing/)
  assert.equal(harness.scheduler.isBusy(), false)
})

test('erro: erro de submissão superada não vira alerta na tela', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('1'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.scheduler.submit(payload('2'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  harness.runs[1].resolve(preview('2'))
  await flush()
  harness.runs[0].reject(new Error('timeout da primeira'))
  await flush()

  assert.equal(harness.errors.length, 0)
  assert.equal(harness.results.length, 1)
})

test('cancelamento não é falha: CanceledError não publica erro e libera o busy', async () => {
  const harness = createHarness()

  harness.scheduler.submit(payload('1'))
  harness.clock.advance(QUOTE_PREVIEW_DEBOUNCE_MS)
  await flush()

  const canceled = Object.assign(new Error('canceled'), {
    name: 'CanceledError',
    code: 'ERR_CANCELED',
  })

  harness.runs[0].reject(canceled)
  await flush()

  assert.equal(harness.errors.length, 0)
  assert.equal(harness.scheduler.isBusy(), false)
})

test('isQuotePreviewAbort: reconhece os três nomes e recusa o resto', () => {
  assert.equal(isQuotePreviewAbort({ name: 'AbortError' }), true)
  assert.equal(isQuotePreviewAbort({ name: 'CanceledError' }), true)
  assert.equal(isQuotePreviewAbort({ code: 'ERR_CANCELED' }), true)
  assert.equal(isQuotePreviewAbort(new Error('boom')), false)
  assert.equal(isQuotePreviewAbort(null), false)
  assert.equal(isQuotePreviewAbort('ERR_CANCELED'), false)
})
