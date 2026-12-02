/**
 * Pacote 1B (commit 3) — disparo da **simulação** (`POST /quotes/preview`).
 *
 * A prévia é a única leitura da tela que o operador provoca enquanto digita, e
 * ela custa um cálculo completo no servidor. Três problemas aparecem juntos se
 * cada alteração disparar uma chamada:
 *
 * 1. **rajada** — digitar `1000` gera quatro `POST`s para o mesmo formulário;
 * 2. **corrida** — a resposta da terceira tecla chega depois da quarta e pinta
 *    na tela um número que não corresponde ao que está escrito;
 * 3. **vazamento** — a resposta de um rascunho já trocado cai na tela do novo.
 *
 * Este módulo resolve os três com três peças pequenas e independentes de React:
 *
 * - **debounce** (`delayMs`, 400 ms): só a última submissão da janela sai;
 * - **abort** (`AbortController`): a requisição superada é cancelada no fio, não
 *   apenas ignorada na volta;
 * - **ticket**: cada submissão recebe um número; resposta (ou erro) de ticket
 *   antigo é descartada mesmo que o `abort` não tenha surtido efeito.
 *
 * O relógio é injetável (`schedule`/`unschedule`) porque o teste de corrida
 * precisa de ordem determinística — esperar 400 ms reais em teste é convite a
 * falha intermitente.
 */
import type { CommercialQuoteItemPayload, CommercialQuotePreview } from './commercialQuote'

/** Janela de silêncio do teclado antes de simular (0,4 s). */
export const QUOTE_PREVIEW_DEBOUNCE_MS = 400

export type QuotePreviewRunner = (
  payload: CommercialQuoteItemPayload,
  signal: AbortSignal,
) => Promise<CommercialQuotePreview>

export interface QuotePreviewSchedulerHandlers {
  /** `true` do primeiro agendamento até a resposta (ou o cancelamento). */
  onBusy?: (busy: boolean) => void
  onResult?: (preview: CommercialQuotePreview, payload: CommercialQuoteItemPayload) => void
  onError?: (error: unknown, payload: CommercialQuoteItemPayload) => void
}

export interface QuotePreviewSchedulerOptions extends QuotePreviewSchedulerHandlers {
  run: QuotePreviewRunner
  delayMs?: number
  /** Timers injetáveis: o teste controla o relógio. */
  schedule?: (callback: () => void, delayMs: number) => unknown
  unschedule?: (handle: unknown) => void
  createAbortController?: () => AbortController
}

export interface QuotePreviewScheduler {
  /** Agenda a simulação do `payload`; supera qualquer uma pendente ou em voo. */
  submit: (payload: CommercialQuoteItemPayload, delayMs?: number) => void
  /** Cancela o que estiver pendente **e** em voo, sem publicar resultado. */
  cancel: () => void
  isBusy: () => boolean
}

/**
 * Cancelamento do `fetch`/`axios` — não é falha da simulação e não pode virar
 * alerta vermelho na tela. Os três nomes cobrem `AbortController` nativo,
 * `CanceledError` do axios e o `AbortError` de implementações antigas.
 */
export const isQuotePreviewAbort = (error: unknown): boolean => {
  if (error === null || typeof error !== 'object') return false

  const candidate = error as { name?: unknown; code?: unknown }

  return (
    candidate.name === 'AbortError' ||
    candidate.name === 'CanceledError' ||
    candidate.code === 'ERR_CANCELED'
  )
}

const defaultSchedule = (callback: () => void, delayMs: number): unknown =>
  setTimeout(callback, delayMs)

const defaultUnschedule = (handle: unknown): void => {
  clearTimeout(handle as ReturnType<typeof setTimeout>)
}

export const createQuotePreviewScheduler = (
  options: QuotePreviewSchedulerOptions,
): QuotePreviewScheduler => {
  const delayMs = options.delayMs ?? QUOTE_PREVIEW_DEBOUNCE_MS
  const schedule = options.schedule ?? defaultSchedule
  const unschedule = options.unschedule ?? defaultUnschedule
  const createAbortController = options.createAbortController ?? (() => new AbortController())

  let timer: unknown = null
  let inFlight: AbortController | null = null
  let ticket = 0
  let busy = false

  const setBusy = (next: boolean): void => {
    if (busy === next) return

    busy = next
    options.onBusy?.(next)
  }

  const clearTimer = (): void => {
    if (timer === null) return

    unschedule(timer)
    timer = null
  }

  const abortInFlight = (): void => {
    if (inFlight === null) return

    inFlight.abort()
    inFlight = null
  }

  const submit = (payload: CommercialQuoteItemPayload, overrideDelayMs?: number): void => {
    // Superar antes de agendar: a pendente não chega ao fio e a em voo não
    // volta para a tela (ticket novo + sinal abortado).
    clearTimer()
    abortInFlight()

    const mine = ++ticket

    setBusy(true)

    timer = schedule(() => {
      timer = null

      if (mine !== ticket) return

      const controller = createAbortController()

      inFlight = controller

      Promise.resolve()
        .then(() => options.run(payload, controller.signal))
        .then((preview) => {
          if (mine !== ticket || controller.signal.aborted) return

          inFlight = null
          setBusy(false)
          options.onResult?.(preview, payload)
        })
        .catch((error: unknown) => {
          // Cancelamento não é falha: a simulação anterior não tem o que
          // reportar. Se o ticket ainda é o atual, o estado ocupado fecha.
          if (isQuotePreviewAbort(error)) {
            if (mine === ticket) {
              inFlight = null
              setBusy(false)
            }

            return
          }

          if (mine !== ticket || controller.signal.aborted) return

          inFlight = null
          setBusy(false)
          options.onError?.(error, payload)
        })
    }, overrideDelayMs ?? delayMs)
  }

  const cancel = (): void => {
    // `+1` invalida a resposta em voo: ela pode até chegar, mas já não é desta
    // tela. Sem isso, trocar de orçamento ainda pintaria a simulação do outro.
    ticket += 1
    clearTimer()
    abortInFlight()
    setBusy(false)
  }

  return { submit, cancel, isBusy: () => busy }
}
