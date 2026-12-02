'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowPathIcon,
  DocumentPlusIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar'
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid'
import PageSkeleton from '@/components/ui/PageSkeleton'
import SearchableSelect, { type SearchableSelectOption } from '@/components/ui/SearchableSelect'
import {
  QUOTE_BACK_LABEL,
  QUOTE_BREADCRUMB,
  QUOTE_COLUMNS,
  QUOTE_COST_LOADING,
  QUOTE_COST_NOTE,
  QUOTE_COST_UNAVAILABLE,
  QUOTE_CREATED_LABEL,
  QUOTE_CURRENCY_LABEL,
  QUOTE_CURRENCY_NOTE,
  QUOTE_CUSTOMER_BOUND_LABEL,
  QUOTE_CUSTOMER_HINT,
  QUOTE_CUSTOMER_LABEL,
  QUOTE_CUSTOMER_LOADING,
  QUOTE_CUSTOMER_NONE,
  QUOTE_CUSTOMER_NONE_BOUND,
  QUOTE_CUSTOMER_UNAVAILABLE,
  QUOTE_DISMISS_LABEL,
  QUOTE_DRAFT_NOTE,
  QUOTE_INTERNAL_ID_LABEL,
  QUOTE_INTERNAL_ID_NOTE,
  QUOTE_ITEM_ADD_TITLE,
  QUOTE_ITEM_ADD_TEXT,
  QUOTE_ITEM_ADDED_NOTE,
  QUOTE_ITEM_COUNT_LABEL,
  QUOTE_ITEM_CONFIGURATION_CATALOG_MISSING,
  QUOTE_ITEM_CONFIGURATION_EMPTY,
  QUOTE_ITEM_CONFIGURATION_LABEL,
  QUOTE_ITEM_CONFIGURATION_LOADING,
  QUOTE_ITEM_CONFIGURATION_PLACEHOLDER,
  QUOTE_ITEM_CONFIGURATION_REQUIRED,
  QUOTE_ITEM_CONFIGURATION_UNAVAILABLE,
  QUOTE_ITEM_ERROR,
  QUOTE_ITEM_HEIGHT_LABEL,
  QUOTE_ITEM_HEIGHT_PLACEHOLDER,
  QUOTE_ITEM_LABEL_PREFIX,
  QUOTE_ITEM_MEASURE_CLEAR,
  QUOTE_ITEM_MEASURE_HINT,
  QUOTE_ITEM_MEASURE_LEGEND,
  QUOTE_ITEM_MEASURE_PRECEDENCE,
  QUOTE_ITEM_POLICY_EMPTY,
  QUOTE_ITEM_POLICY_LABEL,
  QUOTE_ITEM_POLICY_LOADING,
  QUOTE_ITEM_POLICY_NOTE,
  QUOTE_ITEM_POLICY_PLACEHOLDER,
  QUOTE_ITEM_POLICY_REQUIRED,
  QUOTE_ITEM_POLICY_UNAVAILABLE,
  QUOTE_ITEM_POLICY_VERSION_INVALID,
  QUOTE_ITEM_POLICY_VERSION_LABEL,
  QUOTE_ITEM_POLICY_VERSION_MISSING,
  QUOTE_ITEM_POLICY_VERSION_PLACEHOLDER,
  QUOTE_ITEM_POLICY_VERSION_REQUIRED,
  QUOTE_ITEM_QUANTITY_HINT,
  QUOTE_ITEM_QUANTITY_LABEL,
  QUOTE_ITEM_QUANTITY_PLACEHOLDER,
  QUOTE_ITEM_SUBMIT,
  QUOTE_ITEM_SUBMITTING,
  QUOTE_ITEM_WIDTH_LABEL,
  QUOTE_ITEM_WIDTH_PLACEHOLDER,
  QUOTE_ITEMS_EMPTY,
  QUOTE_ITEMS_EMPTY_HINT,
  QUOTE_ITEMS_TITLE,
  QUOTE_LOAD_ERROR,
  QUOTE_LOADING_DESCRIPTION,
  QUOTE_LOOKUP_ERROR,
  QUOTE_LOOKUP_LABEL,
  QUOTE_LOOKUP_PLACEHOLDER,
  QUOTE_LOOKUP_SUBMIT,
  QUOTE_LOOKUP_TEXT,
  QUOTE_LOOKUP_TITLE,
  QUOTE_LOOKING_UP,
  QUOTE_MEASURE_CELL_NOTE,
  QUOTE_NEW_DRAFT_LABEL,
  QUOTE_NOT_FOUND,
  QUOTE_OPEN_ERROR,
  QUOTE_OPEN_SUBMIT,
  QUOTE_OPEN_TEXT,
  QUOTE_OPEN_TITLE,
  QUOTE_OPENING,
  QUOTE_PAGE_SUBTITLE,
  QUOTE_PAGE_TITLE,
  QUOTE_RELOAD_LABEL,
  QUOTE_RESTRICTED_HELP,
  QUOTE_RESTRICTED_OWNER,
  QUOTE_RESTRICTED_TEXT,
  QUOTE_RESTRICTED_TITLE,
  QUOTE_RETRY_LABEL,
  QUOTE_SEARCH_PLACEHOLDER,
  QUOTE_STATUS_LABEL,
  QUOTE_SUBTOTAL_LABEL,
  QUOTE_TOTAL_LABEL,
  QUOTE_TOTALS_NOTE,
  QUOTE_UPDATED_LABEL,
  QUOTE_CONFIGURATION_CREATE_LABEL,
  QUOTE_CONFIGURATION_CREATE_PATH,
  QUOTE_COST_DATE_PREFIX,
  QUOTE_DISCARDED_NOTE,
  QUOTE_DISCARD_CANCEL_LABEL,
  QUOTE_DISCARD_CONFIRM_LABEL,
  QUOTE_DISCARD_ERROR,
  QUOTE_DISCARD_LABEL,
  QUOTE_DISCARD_TEXT,
  QUOTE_ITEM_BLOCKED_ADD,
  QUOTE_ITEM_CONFIGURATION_TRUNCATED,
  QUOTE_ITEM_KEPT_DRAFT,
  QUOTE_ITEM_POLICY_MISSING_CTA,
  QUOTE_ITEM_RETRY,
  QUOTE_ITEM_REMOVE_ERROR,
  QUOTE_ITEM_REMOVE_LABEL,
  QUOTE_ITEM_REMOVED_NOTE,
  QUOTE_LIST_COLUMNS,
  QUOTE_LIST_CONTINUE,
  QUOTE_LIST_EMPTY,
  QUOTE_LIST_LOADING,
  QUOTE_LIST_STATUS_ALL,
  QUOTE_LIST_STATUS_DISCARDED,
  QUOTE_LIST_STATUS_DRAFT,
  QUOTE_LIST_STATUS_LABEL,
  QUOTE_LIST_TEXT,
  QUOTE_LIST_TITLE,
  QUOTE_LIST_UNAVAILABLE,
  QUOTE_POLICY_CREATE_LABEL,
  QUOTE_POLICY_CREATE_PATH,
  QUOTE_PREVIEW_BLOCKED_TITLE,
  QUOTE_PREVIEW_CLEAR,
  QUOTE_PREVIEW_COST_DATE,
  QUOTE_PREVIEW_COST_TOTAL,
  QUOTE_PREVIEW_COST_UNIT,
  QUOTE_PREVIEW_AUTO_NOTE,
  QUOTE_PREVIEW_ERROR,
  QUOTE_PREVIEW_MARKUP,
  QUOTE_PREVIEW_NOT_PERSISTED,
  QUOTE_PREVIEW_POLICY,
  QUOTE_PREVIEW_PRICE_TOTAL,
  QUOTE_PREVIEW_PRICE_UNIT,
  QUOTE_PREVIEW_QUANTITY,
  QUOTE_PREVIEW_RUNNING,
  QUOTE_PREVIEW_STALE_NOTE,
  QUOTE_PREVIEW_SUBMIT,
  QUOTE_PREVIEW_TEXT,
  QUOTE_PREVIEW_TITLE,
  QUOTE_STATUS_DISCARDED,
  QUOTE_STATUS_DRAFT,
  buildQuoteItemPayload,
  defaultQuotePolicyId,
  describeQuoteError,
  formatQuoteDate,
  formatQuoteInstant,
  formatQuoteMarkup,
  formatQuoteMoney,
  formatQuoteQuantity,
  formatQuoteUnitPrice,
  markupSourceLabel,
  parseQuoteIdInput,
  quoteBlockersSummary,
  quoteConfigurationMeasureReference,
  quoteItemFailureAction,
  quoteListCountNote,
  quoteMeasureAreaLabel,
  quoteMeasureFromInput,
  quoteMeasureLabel,
  quoteMeasureProvenanceNote,
  quoteMeasureSourceLabel,
  quotePolicyVersionLabel,
  quoteQuantityFromInput,
  quoteStatusLabel,
  readQuoteMeasureProvenance,
  type CommercialQuote,
  type CommercialQuoteCost,
  type CommercialQuoteItem,
  type CommercialQuotePreview,
  type CommercialQuoteSummary,
  type QuoteErrorInfo,
} from '@/lib/commercialQuote'
import { configurationStatusLabel, type ItemConfiguration } from '@/lib/itemConfiguration'
import { createQuotePreviewScheduler } from '@/lib/quotePreviewScheduler'
import type { PricingPolicySummary } from '@/lib/pricingPolicy'
import customerService, { type Customer } from '@/services/customerService'
import itemConfigurationService from '@/services/itemConfigurationService'
import pricingPolicyService from '@/services/pricingPolicyService'
import quoteService from '@/services/quoteService'

/**
 * SPEC GRAF-COM-B2-ORC-02 — tela do **orçamento comercial em rascunho**.
 *
 * ## O que a tela faz
 *
 * As operações de `GRAF-COM-B2-ORC-01` e as do `GRAF-COM-B2-ORC-FINAL-01`:
 *
 * 1. **listar** os orçamentos da empresa (`GET /commercial/quotes`) e retomar um
 *    rascunho pelo botão "Continuar" (`D-AUD-04`);
 * 2. **abrir** o rascunho (`POST /commercial/quotes`), com cliente opcional;
 * 3. **consultar** um rascunho existente pela identificação interna
 *    (`GET /commercial/quotes/{id}`), também por link `?quote=<id>`;
 * 4. **simular** custo e preço antes de gravar (`POST .../preview`) — a prévia
 *    não persiste nada (`D-AUD-07`/`D-AUD-08`);
 * 5. **incluir item** (`POST .../items`) escolhendo configuração, versão de
 *    política e quantidade;
 * 6. **remover item** (`DELETE .../items/{item}`), adotando os totais
 *    recalculados pelo servidor (`D-AUD-05`);
 * 7. **descartar** o rascunho (`PATCH .../discard`), em dois passos de
 *    confirmação, com descarte lógico (`D-AUD-06`).
 *
 * O que aparece na tabela de itens é o que o servidor publicou: `total_price`,
 * `unit_price`, `markup_percent`, a **origem do markup**, a versão da política e
 * a data do congelamento vêm da linha; o **custo** vem do snapshot apontado por
 * `quote_item_cost_snapshot_id` (`GET /commercial/cost-snapshots/{id}`), porque
 * a linha publica `cost_hash`, não o valor. Nenhuma fórmula, arredondamento ou
 * soma acontece aqui — a tela formata pt-BR e mostra `—` quando o dado não foi
 * publicado.
 *
 * ## Por que a rota aparece no menu Comercial
 *
 * O escopo `commercial.quotes` nasceu com `route = NULL` (ORC-01), e
 * `MenuService::getUserMenu` só publica nível 3 com rota própria — naquela fase
 * a tela era alcançável apenas pelo atalho contextual do Catálogo ou por URL
 * direta, com uma entrada sintética composta no frontend.
 *
 * A **ORC-FIX-02** publica a entrada pela **API**: a migration incremental
 * `2026_11_25_120200` define `route = /orcamentos` no escopo, sem tocar
 * permissões, hierarquia ou qualquer outro módulo. A composição sintética
 * (`lib/quoteNavigationEntry.ts`) foi removida; o item vem em
 * `GET /api/v1/me/modules` e a autoridade continua no servidor
 * (`module.permission:commercial.quotes` → card restrito em `403`). O atalho
 * contextual do Catálogo permanece. Por isso a página também não usa `?from=`.
 *
 * ## Portões
 *
 * O ORC-01 **não publica** rota de capacidades (`/permissions`): a permissão é
 * conhecida pela própria resposta. Logo:
 *
 * - `403` em qualquer das três operações troca o conteúdo pelo card restrito e
 *   **descarta** o orçamento em tela — não se mantém dado de uma capacidade que
 *   não existe;
 * - `404` na consulta é "não encontrado nesta empresa", não erro de rede;
 * - as dependências de formulário (clientes, configurações, políticas) são
 *   **leitura** e falham de forma isolada: sem configurações não há item a
 *   incluir, e isso é dito no próprio formulário em vez de derrubar a tela.
 *
 * ## O que a tela não faz
 *
 * - nenhuma mudança além do descarte: não há numeração, vigência, desconto,
 *   condição de pagamento, envio, aprovação nem proposta (`P-AUD-05`/`P-AUD-06`
 *   seguem em aberto no contrato) — e o descarte não apaga registro;
 * - nenhuma chamada por item na abertura: o custo de cada linha é lido uma vez
 *   por snapshot e memorizado (`requestedCosts`);
 * - nenhum valor digitado além de quantidade e escolha de política: preço,
 *   markup e totais são do servidor, inclusive na simulação.
 */
type DependencyState = 'loading' | 'ready' | 'unavailable'

type QuoteBusy = 'open' | 'lookup' | 'reload' | null

interface ItemFormErrors {
  configuration?: string
  policy?: string
  quantity?: string
  /** Uma mensagem para o **par** largura/altura: a medida vale para o item inteiro. */
  measure?: string
}

const emptyItemFormErrors = (): ItemFormErrors => ({})

export default function QuotesPage() {
  const router = useRouter()

  /* Dependências de formulário — sempre leitura, cada uma com o seu estado. */
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customersState, setCustomersState] = useState<DependencyState>('loading')
  const [configurations, setConfigurations] = useState<ItemConfiguration[]>([])
  const [configurationsState, setConfigurationsState] = useState<DependencyState>('loading')
  const [policies, setPolicies] = useState<PricingPolicySummary[]>([])
  const [policiesState, setPoliciesState] = useState<DependencyState>('loading')

  /* Orçamento em foco. */
  const [quote, setQuote] = useState<CommercialQuote | null>(null)
  const [quoteError, setQuoteError] = useState<QuoteErrorInfo | null>(null)
  const [quoteBusy, setQuoteBusy] = useState<QuoteBusy>(null)
  const [restricted, setRestricted] = useState(false)
  const [notFound, setNotFound] = useState(false)

  /* Lista de orçamentos (`GET /quotes`, `D-AUD-04`) e seus filtros. */
  const [quoteList, setQuoteList] = useState<CommercialQuoteSummary[]>([])
  const [quoteListState, setQuoteListState] = useState<DependencyState>('loading')
  const [quoteListStatus, setQuoteListStatus] = useState('')
  const [quoteListTotal, setQuoteListTotal] = useState(0)
  const [quoteListToken, setQuoteListToken] = useState(0)

  /* Ciclo do rascunho: remover linha, descartar e simular (`D-AUD-05…08`). */
  const [removingItemId, setRemovingItemId] = useState<number | null>(null)
  const [itemNote, setItemNote] = useState<string | null>(null)
  const [discardBusy, setDiscardBusy] = useState(false)
  const [discardConfirming, setDiscardConfirming] = useState(false)
  const [preview, setPreview] = useState<CommercialQuotePreview | null>(null)
  const [previewFailure, setPreviewFailure] = useState<QuoteErrorInfo | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  /**
   * Corpo que **produziu** a simulação exibida (JSON do payload, ordem de chaves
   * fixa pelo `buildQuoteItemPayload`). Comparado com o corpo atual, é o que
   * distingue "simulação desta seleção" de "simulação anterior ainda na tela" —
   * sem isso, apagar a quantidade deixaria números de outro formulário visíveis.
   */
  const [previewSource, setPreviewSource] = useState<string | null>(null)

  const [configurationTotal, setConfigurationTotal] = useState(0)

  /* Custos congelados, por id de linha. `undefined` = ainda não lido. */
  const [costs, setCosts] = useState<Record<number, CommercialQuoteCost | null>>({})
  const [costLoading, setCostLoading] = useState(false)
  const [costDenied, setCostDenied] = useState(false)
  const requestedCosts = useRef<Set<number>>(new Set())

  /* Formulário de inclusão. */
  const [configurationId, setConfigurationId] = useState<number | null>(null)
  const [policyId, setPolicyId] = useState<number | null>(null)
  const [policyVersionInput, setPolicyVersionInput] = useState('')
  const [quantity, setQuantity] = useState('')
  /* Medida **declarada na linha** — em branco, a linha herda a configuração. */
  const [itemWidth, setItemWidth] = useState('')
  const [itemHeight, setItemHeight] = useState('')
  const [itemErrors, setItemErrors] = useState<ItemFormErrors>(() => emptyItemFormErrors())
  const [itemFailure, setItemFailure] = useState<QuoteErrorInfo | null>(null)
  const [itemSubmitting, setItemSubmitting] = useState(false)

  /* Abertura e consulta. */
  const [customerId, setCustomerId] = useState<number | null>(null)
  const [lookupInput, setLookupInput] = useState('')
  const [lookupError, setLookupError] = useState<string | null>(null)

  // Três leituras independentes. Cada uma cai sozinha: a tela não fica refém da
  // dependência mais restrita, e o motivo aparece no campo que ela alimenta.
  useEffect(() => {
    let active = true

    customerService
      .list({ status: 'active', per_page: 100 })
      .then((result) => {
        if (!active) return

        setCustomers(result.data)
        setCustomersState('ready')
      })
      .catch(() => {
        if (active) setCustomersState('unavailable')
      })

    // `D-AUD-01`: configuração arquivada não é oferecida — a recusa real está na
    // escrita, e esta exclusão poupa o operador de escolher insumo encerrado.
    itemConfigurationService
      .list({ per_page: 100, exclude_archived: true })
      .then((result) => {
        if (!active) return

        setConfigurations(result.data)
        setConfigurationTotal(result.meta.total)
        setConfigurationsState('ready')
      })
      .catch(() => {
        if (active) setConfigurationsState('unavailable')
      })

    pricingPolicyService
      .list()
      .then((result) => {
        if (!active) return

        setPolicies(result)
        // Pré-seleção: a primeira política **com versão publicada** (na prática
        // a v2 da política 2). O operador não deve escolher de novo a cada item,
        // e a escolha dele, se houver, vence o padrão.
        setPolicyId((current) => current ?? defaultQuotePolicyId(result))
        setPoliciesState('ready')
      })
      .catch(() => {
        if (active) setPoliciesState('unavailable')
      })

    return () => {
      active = false
    }
  }, [])

  /**
   * Lista de orçamentos (`GET /quotes`, `D-AUD-04`).
   *
   * Recarrega quando o filtro de situação muda e depois de qualquer ato que
   * altere o agregado (`quoteListToken`). `403` derruba a tela inteira: sem
   * `commercial.quotes,view` não há lista, não há orçamento e não há item.
   */
  useEffect(() => {
    let active = true

    setQuoteListState('loading')

    quoteService
      .list({
        status: quoteListStatus === '' ? undefined : quoteListStatus,
        perPage: 50,
      })
      .then((result) => {
        if (!active) return

        setQuoteList(result.data)
        setQuoteListTotal(result.meta.total)
        setQuoteListState('ready')
      })
      .catch((error) => {
        if (!active) return

        if (describeQuoteError(error, QUOTE_LIST_UNAVAILABLE).isForbidden) {
          setRestricted(true)
        }

        setQuoteList([])
        setQuoteListState('unavailable')
      })

    return () => {
      active = false
    }
  }, [quoteListStatus, quoteListToken])

  /**
   * Lê a falha preservando a mensagem do servidor.
   *
   * `describeQuoteError` cai no texto de fallback quando a resposta não traz
   * `message`; mas o `quoteService` também lança `Error` **local** quando o
   * envelope de sucesso não é legível. Nesse caso não há `status`, e engolir a
   * mensagem do erro esconderia o defeito de contrato — então ela é promovida.
   */
  const readFailure = useCallback((error: unknown, fallback: string): QuoteErrorInfo => {
    const info = describeQuoteError(error, fallback)

    if (info.status === null && error instanceof Error && error.message.trim() !== '') {
      return { ...info, message: error.message }
    }

    return info
  }, [])

  const forgetQuote = useCallback(() => {
    setQuote(null)
    setCosts({})
    setCostDenied(false)
    setCostLoading(false)
    requestedCosts.current.clear()
  }, [])

  const applyQuote = useCallback((next: CommercialQuote) => {
    setQuote(next)
    setQuoteError(null)
    setNotFound(false)
    setLookupError(null)
    setItemFailure(null)
    setItemErrors(emptyItemFormErrors())
    setItemNote(null)
    setPreview(null)
    setPreviewFailure(null)
    setDiscardConfirming(false)
    // Trocar de orçamento não pode levar junto a medida digitada no anterior:
    // a linha é deste rascunho, não da tela.
    setItemWidth('')
    setItemHeight('')
  }, [])

  /** Recarrega a lista de orçamentos depois de um ato que muda o agregado. */
  const refreshQuoteList = useCallback(() => {
    setQuoteListToken((token) => token + 1)
  }, [])

  /**
   * `403` derruba o conteúdo: manter linhas de um orçamento que o perfil não
   * pode ler seria exibir dado sem capacidade. O card restrito substitui a tela.
   */
  const handleFailure = useCallback(
    (info: QuoteErrorInfo): boolean => {
      if (info.isForbidden) {
        setRestricted(true)
        forgetQuote()
        return true
      }

      return false
    },
    [forgetQuote],
  )

  /**
   * Simulação automática (`POST /quotes/preview`) — **debounce + abort + ticket**.
   *
   * Simular a cada tecla mandaria quatro cálculos completos por quantidade e
   * deixaria a resposta mais lenta pintar o número da tecla anterior. O
   * agendador (ver `lib/quotePreviewScheduler.ts`) resolve os três defeitos:
   * 400 ms de silêncio, `AbortController` na chamada superada e número de
   * submissão descartando resposta (ou erro) atrasada.
   *
   * O resultado **não** mexe em nada do orçamento: `200` devolve custo e preço
   * com `persisted = false`, nenhum snapshot nasce.
   */
  const previewScheduler = useMemo(
    () =>
      createQuotePreviewScheduler({
        run: (payload, signal) => quoteService.preview(payload, signal),
        onBusy: (busy) => {
          setPreviewBusy(busy)

          // Simulação nova apaga o erro da anterior: o alerta é do corpo que
          // já não está mais no formulário.
          if (busy) setPreviewFailure(null)
        },
        onResult: (result, payload) => {
          setPreview(result)
          setPreviewSource(JSON.stringify(payload))
        },
        onError: (error) => {
          const info = readFailure(error, QUOTE_PREVIEW_ERROR)

          if (!handleFailure(info)) setPreviewFailure(info)
        },
      }),
    [handleFailure, readFailure],
  )

  const previewQuoteId = quote === null ? null : quote.id

  /**
   * Trocar de rascunho invalida a simulação em voo **e** a que está na tela: o
   * número é de outra seleção, de outro orçamento. Sem isso, abrir um orçamento
   * novo logo depois de simular mostraria o custo do anterior.
   */
  useEffect(() => {
    previewScheduler.cancel()
    setPreview(null)
    setPreviewSource(null)
  }, [previewQuoteId, previewScheduler])

  const loadQuote = useCallback(
    async (quoteId: number, mode: 'lookup' | 'reload'): Promise<boolean> => {
      setQuoteBusy(mode)
      setQuoteError(null)
      setNotFound(false)

      try {
        const loaded = await quoteService.get(quoteId)

        applyQuote(loaded)
        return true
      } catch (error) {
        const info = readFailure(error, mode === 'lookup' ? QUOTE_LOOKUP_ERROR : QUOTE_LOAD_ERROR)

        if (handleFailure(info)) return false

        // `404` na consulta é "não existe nesta empresa", não falha de rede.
        if (info.isNotFound) {
          forgetQuote()
          setNotFound(true)
          return false
        }

        setQuoteError(info)
        return false
      } finally {
        setQuoteBusy(null)
      }
    },
    [applyQuote, forgetQuote, handleFailure, readFailure],
  )

  const handleOpenDraft = useCallback(async () => {
    setQuoteBusy('open')
    setQuoteError(null)
    setNotFound(false)
    setLookupError(null)

    try {
      const created = await quoteService.openDraft(customerId)

      applyQuote(created)
      setQuantity('')
      refreshQuoteList()
    } catch (error) {
      const info = readFailure(error, QUOTE_OPEN_ERROR)

      if (!handleFailure(info)) setQuoteError(info)
    } finally {
      setQuoteBusy(null)
    }
  }, [applyQuote, customerId, handleFailure, readFailure])

  const handleLookup = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      const parsed = parseQuoteIdInput(lookupInput)

      if (parsed.value === null) {
        setLookupError(parsed.error)
        return
      }

      setLookupError(null)
      await loadQuote(parsed.value, 'lookup')
    },
    [loadQuote, lookupInput],
  )

  // Link `?quote=<id>`: o orçamento abre pelo identificador interno, sem
  // depender de item de menu. Roda uma única vez, na montagem.
  const deepLinkHandled = useRef(false)

  useEffect(() => {
    if (deepLinkHandled.current) return

    deepLinkHandled.current = true

    const params = new URLSearchParams(window.location.search)
    const raw = params.get('quote')

    if (raw === null || raw.trim() === '') return

    setLookupInput(raw.trim())

    const parsed = parseQuoteIdInput(raw)

    if (parsed.value === null) {
      setLookupError(parsed.error)
      return
    }

    void loadQuote(parsed.value, 'lookup')
  }, [loadQuote])

  /**
   * Custo de cada linha: **uma** leitura por snapshot, memorizada em
   * `requestedCosts` para não repetir a chamada a cada render.
   *
   * Falha por linha não invalida a tabela: a coluna mostra `—` e o `title`
   * explica. `403` no snapshot (perfil sem `commercial.cost_snapshots`) apenas
   * marca o aviso — o orçamento continua legível.
   */
  useEffect(() => {
    if (quote === null) return

    const pending = quote.items.filter((item) => !requestedCosts.current.has(item.id))

    if (pending.length === 0) return

    pending.forEach((item) => requestedCosts.current.add(item.id))
    setCostLoading(true)

    let active = true

    void Promise.all(
      pending.map(async (item) => {
        try {
          const cost = await quoteService.getCost(item.quote_item_cost_snapshot_id)

          return { id: item.id, cost, forbidden: false }
        } catch (error) {
          return {
            id: item.id,
            cost: null,
            forbidden: describeQuoteError(error, QUOTE_COST_UNAVAILABLE).isForbidden,
          }
        }
      }),
    ).then((results) => {
      if (!active) return

      setCosts((previous) => {
        const next: Record<number, CommercialQuoteCost | null> = { ...previous }

        results.forEach((result) => {
          next[result.id] = result.cost
        })

        return next
      })

      if (results.some((result) => result.forbidden)) setCostDenied(true)

      setCostLoading(false)
    })

    return () => {
      active = false
    }
  }, [quote])

  /**
   * Versão da política: escolhida na lista usa a **última versão publicada**;
   * a identificação interna é a alternativa quando a lista não está disponível
   * para o perfil (§5.7: o item exige `pricing_policy_version_id`).
   */
  const resolvePolicyVersionId = useCallback((): { value: number | null; error: string | null } => {
    const selected = policies.find((policy) => policy.id === policyId) ?? null

    if (selected !== null) {
      if (selected.latest_version === null) {
        return { value: null, error: QUOTE_ITEM_POLICY_VERSION_MISSING }
      }

      return { value: selected.latest_version.id, error: null }
    }

    const manual = policyVersionInput.trim()

    if (manual === '') return { value: null, error: QUOTE_ITEM_POLICY_REQUIRED }

    if (!/^\d{1,10}$/.test(manual) || Number(manual) <= 0) {
      return { value: null, error: QUOTE_ITEM_POLICY_VERSION_INVALID }
    }

    return { value: Number(manual), error: null }
  }, [policies, policyId, policyVersionInput])

  /**
   * Validação do formulário de item, **uma** para simular e para incluir.
   *
   * Simular com uma seleção que a inclusão recusaria ensinaria o operador a ver
   * um número que ele não consegue gravar; por isso as duas ações passam por
   * este portão, que espelha o `Request` (configuração presente, versão
   * presente, quantidade `^\d{1,10}(\.\d{1,4})?$` e `> 0`, medida da linha em
   * par ou ausente). A quantidade sai como a string normalizada, sem conversão
   * para `number` — arredondar no navegador mudaria o que o servidor congela.
   */
  const readItemForm = useCallback(() => {
    const selected =
      configurations.find((configuration) => configuration.id === configurationId) ?? null
    const quantityResult = quoteQuantityFromInput(quantity)
    const versionResult = resolvePolicyVersionId()
    // A medida é **opcional**, mas o par é indivisível: largura sem altura é
    // recusada pelo `Request` (`required_with`), e a tela recusa antes.
    const measureResult = quoteMeasureFromInput(itemWidth, itemHeight)
    const errors: ItemFormErrors = {}

    if (selected === null) {
      errors.configuration = QUOTE_ITEM_CONFIGURATION_REQUIRED
    } else if (selected.catalog_item === null) {
      errors.configuration = QUOTE_ITEM_CONFIGURATION_CATALOG_MISSING
    }

    if (versionResult.error !== null) errors.policy = versionResult.error
    if (quantityResult.error !== null) errors.quantity = quantityResult.error
    if (measureResult.error !== null) errors.measure = measureResult.error

    return {
      selected,
      quantity: quantityResult.value,
      policyVersionId: versionResult.value,
      measures:
        measureResult.error === null && measureResult.width !== null && measureResult.height !== null
          ? { width: measureResult.width, height: measureResult.height }
          : null,
      errors,
    }
  }, [configurationId, configurations, itemHeight, itemWidth, quantity, resolvePolicyVersionId])

  /**
   * Valida **antes** da requisição: as mesmas três regras do `Request`
   * (configuração presente, versão presente, quantidade `^\d{1,10}(\.\d{1,4})?$`
   * e `> 0`). A quantidade entra como a string normalizada, sem conversão para
   * `number` — arredondar no navegador mudaria o que o servidor congela.
   */
  const handleSubmitItem = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (quote === null) return

      setItemFailure(null)
      setItemNote(null)

      const form = readItemForm()

      setItemErrors(form.errors)

      if (form.selected === null || form.selected.catalog_item === null) return
      if (form.policyVersionId === null || form.quantity === null) return

      setItemSubmitting(true)

      try {
        const written = await quoteService.addItem(
          quote.id,
          buildQuoteItemPayload({
            configurationId: form.selected.id,
            catalogItemId: form.selected.catalog_item.id,
            quantity: form.quantity,
            pricingPolicyVersionId: form.policyVersionId,
            measures: form.measures,
          }),
        )

        // O `201` devolve o cabeçalho já somado pelo servidor: a tela adota o
        // que veio em vez de recalcular subtotal/total por conta própria.
        applyQuote(written.quote)
        setQuantity('')
        setItemWidth('')
        setItemHeight('')
        setPreview(null)
        refreshQuoteList()
      } catch (error) {
        const info = readFailure(error, QUOTE_ITEM_ERROR)

        // A inclusão é o **segundo passo** (o rascunho já existe): falhar aqui
        // não descarta o rascunho nem limpa a seleção — só `403` tira a tela,
        // porque aí a capacidade de ler o orçamento também saiu.
        if (quoteItemFailureAction(info) === 'leave-quote') {
          handleFailure(info)

          return
        }

        setItemFailure(info)
      } finally {
        setItemSubmitting(false)
      }
    },
    [applyQuote, handleFailure, quote, readFailure, readItemForm, refreshQuoteList],
  )

  /**
   * `POST /quotes/preview` (`D-AUD-07`/`D-AUD-08`) — simula **sem gravar**.
   *
   * Nenhum snapshot, nenhuma linha e nenhuma auditoria nascem aqui: o servidor
   * roda o mesmo motor da inclusão e devolve custo, preço e a origem do markup.
   * Custo bloqueado volta como **dado** (`cost.blockers`, `price = null`) para o
   * operador corrigir a seleção; `422 pricing.*` sobe como erro e a tela mostra o
   * CTA da política a partir do `code`.
   *
   * O corpo é o **mesmo** da inclusão (`buildQuoteItemPayload`), e é `null`
   * enquanto a seleção não passa no portão de `readItemForm`: simular um corpo
   * que a inclusão recusaria ensinaria o operador a ver um número que ele não
   * consegue gravar.
   */
  const previewPayload = useMemo(() => {
    const form = readItemForm()

    if (Object.keys(form.errors).length > 0) return null
    if (form.selected === null || form.selected.catalog_item === null) return null
    if (form.policyVersionId === null || form.quantity === null) return null

    return buildQuoteItemPayload({
      configurationId: form.selected.id,
      catalogItemId: form.selected.catalog_item.id,
      quantity: form.quantity,
      pricingPolicyVersionId: form.policyVersionId,
      measures: form.measures,
    })
  }, [readItemForm])

  const previewPayloadKey = previewPayload === null ? null : JSON.stringify(previewPayload)

  /**
   * Simulação automática: 400 ms depois da última alteração. Só em rascunho —
   * orçamento descartado não recebe item, logo não tem o que simular.
   */
  useEffect(() => {
    if (previewQuoteId === null) return
    if (quote?.status !== QUOTE_STATUS_DRAFT) return
    if (previewPayload === null) return

    previewScheduler.submit(previewPayload)
  }, [previewPayload, previewQuoteId, previewScheduler, quote?.status])

  /**
   * Clique em **Simular** — mesma simulação, sem esperar a janela. Com a seleção
   * incompleta o clique não chama o servidor: mostra o que falta no formulário
   * (o automático não faz isso para não piscar erro enquanto se digita).
   */
  const handlePreview = useCallback(() => {
    if (quote === null) return

    setItemFailure(null)
    setItemNote(null)

    if (previewPayload === null) {
      setItemErrors(readItemForm().errors)
      return
    }

    previewScheduler.submit(previewPayload, 0)
  }, [previewPayload, previewScheduler, quote, readItemForm])

  /**
   * Simulação de uma seleção que já não está no formulário — número correto,
   * mas de outro corpo: a tela avisa em vez de deixar parecer atual.
   */
  const previewStale = preview !== null && previewSource !== previewPayloadKey

  /**
   * Bloqueio de custo **da seleção atual**.
   *
   * Só vale para a simulação que corresponde ao corpo que está no formulário
   * agora (`previewSource === previewPayloadKey`): número velho não bloqueia
   * nada. Com o custo bloqueado a inclusão fica desabilitada e o motivo do motor
   * aparece no formulário, em vez de o operador descobrir num `422` depois do
   * clique.
   */
  const previewBlocked = preview !== null && !previewStale && !preview.cost.ready

  const blockedReasons =
    previewBlocked && preview !== null ? quoteBlockersSummary(preview.cost.blockers) : ''

  /** "Limpar simulação": esquece o resultado **e** a origem dele. */
  const clearPreview = useCallback(() => {
    setPreview(null)
    setPreviewSource(null)
  }, [])

  /**
   * `DELETE /quotes/{id}/items/{item}` (`D-AUD-05`).
   *
   * O cabeçalho devolvido é o **recalculado pelo servidor**; a tela adota os
   * totais e descarta o custo memorizado da linha removida.
   */
  const handleRemoveItem = useCallback(
    async (item: CommercialQuoteItem) => {
      if (quote === null) return

      setItemFailure(null)
      setItemNote(null)
      setRemovingItemId(item.id)

      try {
        const removed = await quoteService.removeItem(quote.id, item.id)

        applyQuote(removed.quote)
        setCosts((previous) => {
          const next: Record<number, CommercialQuoteCost | null> = { ...previous }

          delete next[item.id]

          return next
        })
        requestedCosts.current.delete(item.id)
        setItemNote(QUOTE_ITEM_REMOVED_NOTE)
        refreshQuoteList()
      } catch (error) {
        const info = readFailure(error, QUOTE_ITEM_REMOVE_ERROR)

        if (!handleFailure(info)) setItemFailure(info)
      } finally {
        setRemovingItemId(null)
      }
    },
    [applyQuote, handleFailure, quote, readFailure, refreshQuoteList],
  )

  /**
   * `PATCH /quotes/{id}/discard` (`D-AUD-06`) — descarte **lógico**.
   *
   * A confirmação é em dois passos na própria tela: descartar encerra o
   * rascunho (não há reabertura), então o ato não pode sair de um clique
   * solto. O recurso volta com `status = discarded` e a tela passa a exibir o
   * aviso de somente leitura.
   */
  const handleDiscard = useCallback(async () => {
    if (quote === null) return

    setQuoteError(null)
    setDiscardBusy(true)

    try {
      const discarded = await quoteService.discard(quote.id)

      applyQuote(discarded)
      setDiscardConfirming(false)
      setPreview(null)
      refreshQuoteList()
    } catch (error) {
      const info = readFailure(error, QUOTE_DISCARD_ERROR)

      if (!handleFailure(info)) setQuoteError(info)
    } finally {
      setDiscardBusy(false)
    }
  }, [applyQuote, handleFailure, quote, readFailure, refreshQuoteList])

  /* ---------------- Valores derivados ------------------------------------ */

  const customerById = useMemo(() => {
    const map = new Map<number, Customer>()

    customers.forEach((customer) => {
      map.set(customer.id, customer)
    })

    return map
  }, [customers])

  const configurationById = useMemo(() => {
    const map = new Map<number, ItemConfiguration>()

    configurations.forEach((configuration) => {
      map.set(configuration.id, configuration)
    })

    return map
  }, [configurations])

  const customerOptions = useMemo<SearchableSelectOption[]>(
    () =>
      customers.map((customer) => ({
        value: customer.id,
        label: customer.name,
        description: customer.document_formatted !== '' ? customer.document_formatted : customer.document,
      })),
    [customers],
  )

  // Rótulo = item do catálogo (o que o usuário reconhece); o código e a
  // situação da configuração entram como metadado e participam da busca.
  const configurationOptions = useMemo<SearchableSelectOption[]>(
    () =>
      configurations.map((configuration) => {
        const catalogItem = configuration.catalog_item
        const status = configurationStatusLabel(configuration.status)

        return {
          value: configuration.id,
          label: catalogItem === null ? `${QUOTE_ITEM_LABEL_PREFIX} #${configuration.id}` : catalogItem.name,
          description:
            catalogItem === null ? status : `${catalogItem.code} · ${status}`,
        }
      }),
    [configurations],
  )

  const policyOptions = useMemo<SearchableSelectOption[]>(
    () =>
      policies.map((policy) => ({
        value: policy.id,
        label: policy.name,
        description:
          policy.latest_version === null ? 'sem versão publicada' : `v${policy.latest_version.version}`,
      })),
    [policies],
  )

  // O que a configuração escolhida traz de medida. Derivado da lista já
  // carregada — a tela não guarda cópia em estado nem consulta de novo.
  const measureReference = useMemo(
    () =>
      quoteConfigurationMeasureReference(
        configurationId === null ? null : (configurationById.get(configurationId) ?? null),
      ),
    [configurationById, configurationId],
  )

  const itemLabel = useCallback(
    (item: CommercialQuoteItem): string => {
      const configuration = configurationById.get(item.quote_item_configuration_id) ?? null
      const catalogItem = configuration?.catalog_item ?? null

      if (catalogItem === null) return `${QUOTE_ITEM_LABEL_PREFIX} #${item.catalog_item_id}`

      return `${catalogItem.code} · ${catalogItem.name}`
    },
    [configurationById],
  )

  const columns = useMemo<DataGridColumn<CommercialQuoteItem>[]>(
    () => [
      {
        key: 'item',
        header: QUOTE_COLUMNS.item,
        accessor: (row) => itemLabel(row),
        render: (row) => (
          <div className="quote-item-cell">
            <strong>{itemLabel(row)}</strong>
            <span className="quote-item-meta">
              {`Configuração #${row.quote_item_configuration_id} · custo congelado #${row.quote_item_cost_snapshot_id}`}
            </span>
          </div>
        ),
      },
      {
        key: 'quantity',
        header: QUOTE_COLUMNS.quantity,
        align: 'right',
        accessor: (row) => row.quantity ?? '',
        render: (row) => formatQuoteQuantity(row.quantity),
      },
      {
        key: 'measure',
        header: QUOTE_COLUMNS.measure,
        accessor: (row) => row.area_m2 ?? '',
        render: (row) => (
          <div className="quote-item-cell" data-measure-source={row.measure_source ?? ''}>
            {/* Medida **efetiva** do snapshot: a tela mostra o que o servidor
                congelou e de onde veio, sem recalcular área. */}
            <span title={QUOTE_MEASURE_CELL_NOTE}>{quoteMeasureLabel(row)}</span>
            <span className="quote-item-meta">{quoteMeasureAreaLabel(row.area_m2)}</span>
            <span className="quote-item-meta">{quoteMeasureSourceLabel(row.measure_source)}</span>
          </div>
        ),
      },
      {
        key: 'cost',
        header: QUOTE_COLUMNS.cost,
        align: 'right',
        render: (row) => {
          const entry = costs[row.id]
          const frozenAt = `${QUOTE_COST_DATE_PREFIX} ${formatQuoteDate(row.cost_created_at)}`

          if (entry === undefined) {
            return <span className="quote-item-meta">{QUOTE_COST_LOADING}</span>
          }

          return (
            <div className="quote-item-cell">
              <span
                title={entry === null ? QUOTE_COST_UNAVAILABLE : QUOTE_COST_NOTE}
                className={entry === null ? 'quote-item-meta' : undefined}
              >
                {formatQuoteMoney(entry?.total ?? null)}
              </span>
              {/* `D-AUD-11`: a data do congelamento impede que um custo velho
                  pareça um cálculo de hoje. */}
              <span className="quote-item-meta">{frozenAt}</span>
            </div>
          )
        },
      },
      {
        key: 'markup',
        header: QUOTE_COLUMNS.markup,
        align: 'right',
        accessor: (row) => row.markup_percent ?? '',
        render: (row) => (
          <div className="quote-item-cell">
            <span>{formatQuoteMarkup(row.markup_percent)}</span>
            {/* `D-AUD-12`: origem e versão vêm do envelope, não de inferência. */}
            <span className="quote-item-meta">{markupSourceLabel(row.markup_source)}</span>
            <span className="quote-item-meta">
              {quotePolicyVersionLabel(row.pricing_policy_version_id, null)}
            </span>
          </div>
        ),
      },
      {
        key: 'unitPrice',
        header: QUOTE_COLUMNS.unitPrice,
        align: 'right',
        accessor: (row) => row.unit_price ?? '',
        render: (row) => formatQuoteUnitPrice(row.unit_price),
      },
      {
        key: 'totalPrice',
        header: QUOTE_COLUMNS.totalPrice,
        align: 'right',
        accessor: (row) => row.total_price ?? '',
        render: (row) => formatQuoteMoney(row.total_price),
      },
      {
        key: 'actions',
        header: QUOTE_COLUMNS.actions,
        align: 'right',
        render: (row) =>
          quote !== null && quote.status === QUOTE_STATUS_DRAFT ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              id={`quote-item-remove-${row.id}`}
              onClick={() => void handleRemoveItem(row)}
              disabled={removingItemId !== null || itemSubmitting || quoteBusy !== null}
            >
              {removingItemId === row.id ? `${QUOTE_ITEM_REMOVE_LABEL}...` : QUOTE_ITEM_REMOVE_LABEL}
            </button>
          ) : (
            <span className="quote-item-meta">{QUOTE_DISCARDED_NOTE}</span>
          ),
      },
    ],
    [costs, handleRemoveItem, itemLabel, itemSubmitting, quote, quoteBusy, removingItemId],
  )

  /**
   * Resumo da procedência da medida do orçamento (`Task 5`).
   *
   * O mesmo orçamento pode ter linha com medida própria e linha herdada da
   * configuração — a grade mostra origem por linha, e este resumo impede a
   * leitura errada de que duas linhas do mesmo orçamento medem igual. Lido só
   * dos campos do snapshot (`measure_source`), sem deduzir geometria.
   */
  const measureProvenance = useMemo(
    () => readQuoteMeasureProvenance(quote?.items ?? []),
    [quote?.items],
  )

  const measureProvenanceNote = quoteMeasureProvenanceNote(measureProvenance)

  /**
   * Colunas da lista (`GET /quotes`). "Continuar" carrega o rascunho pelo id
   * publicado — o mesmo caminho da consulta por identificação interna, sem
   * inventar URL nem estado.
   */
  const quoteListColumns = useMemo<DataGridColumn<CommercialQuoteSummary>[]>(
    () => [
      {
        key: 'id',
        header: QUOTE_LIST_COLUMNS.id,
        accessor: (row) => row.id,
        render: (row) => (
          <div className="quote-item-cell">
            <strong>{`#${row.id}`}</strong>
            <span className="quote-item-meta">{formatQuoteInstant(row.created_at)}</span>
          </div>
        ),
      },
      {
        key: 'customer',
        header: QUOTE_LIST_COLUMNS.customer,
        accessor: (row) => row.customer_name ?? '',
        render: (row) => row.customer_name ?? QUOTE_CUSTOMER_NONE_BOUND,
      },
      {
        key: 'status',
        header: QUOTE_LIST_COLUMNS.status,
        accessor: (row) => row.status,
        render: (row) => quoteStatusLabel(row.status),
      },
      {
        key: 'items',
        header: QUOTE_LIST_COLUMNS.items,
        align: 'right',
        accessor: (row) => row.item_count,
        render: (row) => String(row.item_count),
      },
      {
        key: 'total',
        header: QUOTE_LIST_COLUMNS.total,
        align: 'right',
        accessor: (row) => row.total,
        render: (row) => (
          <div className="quote-item-cell">
            <span>{formatQuoteMoney(row.total)}</span>
            <span className="quote-item-meta">
              {`${QUOTE_LIST_COLUMNS.updatedAt} ${formatQuoteInstant(row.updated_at)}`}
            </span>
          </div>
        ),
      },
      {
        key: 'actions',
        header: QUOTE_LIST_COLUMNS.actions,
        align: 'right',
        render: (row) => (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id={`quote-list-continue-${row.id}`}
            onClick={() => void loadQuote(row.id, 'lookup')}
            disabled={quoteBusy !== null}
          >
            {QUOTE_LIST_CONTINUE}
          </button>
        ),
      },
    ],
    [loadQuote, quoteBusy],
  )

  /* ---------------- Lista de orçamentos (`D-AUD-04`) ---------------------- */

  const quoteListCard = (
    <section className="form-card" id="quote-list" aria-labelledby="quote-list-title">
      <div className="form-card-header">
        <div>
          <h3 id="quote-list-title">{QUOTE_LIST_TITLE}</h3>
          <p>{QUOTE_LIST_TEXT}</p>
        </div>

        <div className="header-actions">
          <label className="form-label" htmlFor="quote-list-status">
            {QUOTE_LIST_STATUS_LABEL}
          </label>

          <select
            id="quote-list-status"
            className="form-select"
            value={quoteListStatus}
            disabled={quoteBusy !== null}
            onChange={(event) => {
              setQuoteListStatus(event.target.value)
              setQuoteListState('loading')
            }}
          >
            <option value="">{QUOTE_LIST_STATUS_ALL}</option>
            <option value={QUOTE_STATUS_DRAFT}>{QUOTE_LIST_STATUS_DRAFT}</option>
            <option value={QUOTE_STATUS_DISCARDED}>{QUOTE_LIST_STATUS_DISCARDED}</option>
          </select>
        </div>
      </div>

      <div className="form-card-body" aria-live="polite">
        {quoteListState === 'loading' ? (
          <p className="form-hint" id="quote-list-loading" role="status">
            {QUOTE_LIST_LOADING}
          </p>
        ) : null}

        {quoteListState === 'unavailable' ? (
          <p className="form-hint" id="quote-list-unavailable">
            {QUOTE_LIST_UNAVAILABLE}
          </p>
        ) : null}

        {quoteListState === 'ready' && quoteListTotal > quoteList.length ? (
          <p className="form-hint" id="quote-list-truncated">
            {quoteListCountNote(quoteListTotal, quoteList.length)}
          </p>
        ) : null}

        {quoteListState === 'ready' ? (
          <DataGrid
            data={quoteList}
            columns={quoteListColumns}
            rowKey={(row) => String(row.id)}
            searchable
            searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
            searchBy={[(row) => row.customer_name ?? '', (row) => row.id]}
            emptyMessage={QUOTE_LIST_EMPTY}
            initialPageSize={25}
          />
        ) : null}
      </div>
    </section>
  )

  /* ---------------- Cabeçalho e estados de bloqueio ----------------------- */

  const pageHeader = (
    <div className="page-header">
      <div>
        <h1>{QUOTE_PAGE_TITLE}</h1>
        <p>{QUOTE_PAGE_SUBTITLE}</p>
      </div>

      <div className="header-actions">
        {quote !== null && !restricted ? (
          <button
            type="button"
            className="btn btn-secondary"
            id="quote-new-draft"
            onClick={() => void handleOpenDraft()}
            disabled={quoteBusy !== null}
          >
            <DocumentPlusIcon className="bi" aria-hidden="true" /> {QUOTE_NEW_DRAFT_LABEL}
          </button>
        ) : null}

        {quote !== null && !restricted ? (
          <button
            type="button"
            className="btn btn-secondary"
            id="quote-page-reload"
            onClick={() => void loadQuote(quote.id, 'reload')}
            disabled={quoteBusy !== null}
          >
            <ArrowPathIcon className="bi" aria-hidden="true" /> {QUOTE_RELOAD_LABEL}
          </button>
        ) : null}

        {/* `D-AUD-06`: descartar encerra o rascunho (não há reabertura), então o
            ato é confirmado na própria tela, em dois passos. */}
        {quote !== null && !restricted && quote.status === QUOTE_STATUS_DRAFT ? (
          discardConfirming ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                id="quote-discard-confirm"
                onClick={() => void handleDiscard()}
                disabled={discardBusy}
              >
                {discardBusy ? `${QUOTE_DISCARD_CONFIRM_LABEL}...` : QUOTE_DISCARD_CONFIRM_LABEL}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                id="quote-discard-cancel"
                onClick={() => setDiscardConfirming(false)}
                disabled={discardBusy}
              >
                {QUOTE_DISCARD_CANCEL_LABEL}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              id="quote-discard"
              onClick={() => setDiscardConfirming(true)}
              disabled={quoteBusy !== null || discardBusy}
            >
              {QUOTE_DISCARD_LABEL}
            </button>
          )
        ) : null}

        <button
          type="button"
          className="btn btn-secondary"
          id="quote-page-back"
          onClick={() => router.push('/catalogo')}
        >
          {QUOTE_BACK_LABEL}
        </button>
      </div>
    </div>
  )

  if (restricted) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={QUOTE_BREADCRUMB} />
        {pageHeader}

        <section className="form-card" id="quote-restricted" aria-labelledby="quote-restricted-title">
          <div className="form-card-header">
            <div>
              <h3 id="quote-restricted-title">{QUOTE_RESTRICTED_TITLE}</h3>
              <p>{QUOTE_RESTRICTED_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p>{QUOTE_RESTRICTED_OWNER}</p>
            <p className="form-hint">{QUOTE_RESTRICTED_HELP}</p>
          </div>
        </section>
      </>
    )
  }

  /* ---------------- Porta de entrada -------------------------------------- */

  const quoteEntry = (
    <div className="quote-entry-grid">
      <section className="form-card" id="quote-open" aria-labelledby="quote-open-title">
        <div className="form-card-header">
          <div>
            <h3 id="quote-open-title">{QUOTE_OPEN_TITLE}</h3>
            <p>{QUOTE_OPEN_TEXT}</p>
          </div>
        </div>

        <div className="form-card-body">
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="quote-customer">
                {QUOTE_CUSTOMER_LABEL}
              </label>

              <SearchableSelect
                id="quote-customer"
                value={customerId}
                options={customerOptions}
                placeholder={QUOTE_CUSTOMER_NONE}
                searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
                emptyMessage={QUOTE_CUSTOMER_NONE}
                disabled={customersState !== 'ready' || quoteBusy !== null}
                onChange={setCustomerId}
              />

              {customersState === 'loading' ? (
                <p className="form-hint">{QUOTE_CUSTOMER_LOADING}</p>
              ) : null}

              {customersState === 'unavailable' ? (
                <p className="form-hint" id="quote-customer-unavailable">
                  {QUOTE_CUSTOMER_UNAVAILABLE}
                </p>
              ) : null}

              {customersState === 'ready' ? <p className="form-hint">{QUOTE_CUSTOMER_HINT}</p> : null}
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-primary"
              id="quote-open-submit"
              onClick={() => void handleOpenDraft()}
              disabled={quoteBusy !== null}
            >
              <DocumentPlusIcon className="bi" aria-hidden="true" />{' '}
              {quoteBusy === 'open' ? QUOTE_OPENING : QUOTE_OPEN_SUBMIT}
            </button>
          </div>
        </div>
      </section>

      <section className="form-card" id="quote-lookup" aria-labelledby="quote-lookup-title">
        <div className="form-card-header">
          <div>
            <h3 id="quote-lookup-title">{QUOTE_LOOKUP_TITLE}</h3>
            <p>{QUOTE_LOOKUP_TEXT}</p>
          </div>
        </div>

        <form className="form-card-body" id="quote-lookup-form" onSubmit={handleLookup} noValidate>
          <div className="form-grid">
            <div className={`form-group${lookupError !== null ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="quote-lookup-input">
                {QUOTE_LOOKUP_LABEL}
              </label>

              <input
                id="quote-lookup-input"
                className="form-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={lookupInput}
                placeholder={QUOTE_LOOKUP_PLACEHOLDER}
                disabled={quoteBusy !== null}
                aria-invalid={lookupError !== null ? true : undefined}
                aria-describedby={lookupError !== null ? 'quote-lookup-error' : 'quote-lookup-hint'}
                onChange={(event) => {
                  setLookupInput(event.target.value)
                  setLookupError(null)
                }}
              />

              {lookupError !== null ? (
                <div className="form-error" id="quote-lookup-error" role="alert">
                  {lookupError}
                </div>
              ) : (
                <p className="form-hint" id="quote-lookup-hint">
                  {QUOTE_INTERNAL_ID_NOTE}
                </p>
              )}
            </div>
          </div>

          <div className="header-actions">
            <button
              type="submit"
              className="btn btn-secondary"
              id="quote-lookup-submit"
              disabled={quoteBusy !== null}
            >
              <MagnifyingGlassIcon className="bi" aria-hidden="true" />{' '}
              {quoteBusy === 'lookup' ? QUOTE_LOOKING_UP : QUOTE_LOOKUP_SUBMIT}
            </button>
          </div>
        </form>
      </section>
    </div>
  )

  /* ---------------- Orçamento em foco ------------------------------------- */

  const customerLabel =
    quote === null
      ? QUOTE_CUSTOMER_NONE_BOUND
      : quote.customer_id === null
        ? QUOTE_CUSTOMER_NONE_BOUND
        : (customerById.get(quote.customer_id)?.name ?? `#${quote.customer_id}`)

  const quotePanel =
    quote === null ? null : (
      <>
        <section className="form-card" id="quote-panel" aria-labelledby="quote-panel-title">
          <div className="form-card-header">
            <div>
              <h3 id="quote-panel-title">{`Orçamento #${quote.id}`}</h3>
              <p>
                {quote.status === QUOTE_STATUS_DISCARDED ? QUOTE_DISCARDED_NOTE : QUOTE_DRAFT_NOTE}
              </p>
            </div>

            <span className="badge badge-suspended" id="quote-status">
              {quoteStatusLabel(quote.status)}
            </span>
          </div>

          <div className="form-card-body">
            <dl className="quote-facts">
              <div>
                <dt className="quote-fact-label">{QUOTE_STATUS_LABEL}</dt>
                <dd className="quote-fact-value" id="quote-fact-status">
                  {quoteStatusLabel(quote.status)}
                </dd>
              </div>

              <div>
                <dt className="quote-fact-label">{QUOTE_CUSTOMER_BOUND_LABEL}</dt>
                <dd className="quote-fact-value" id="quote-fact-customer">
                  {customerLabel}
                </dd>
              </div>

              <div>
                <dt className="quote-fact-label">{QUOTE_CURRENCY_LABEL}</dt>
                <dd className="quote-fact-value" id="quote-fact-currency">
                  {quote.currency}
                </dd>
              </div>

              <div>
                <dt className="quote-fact-label">{QUOTE_CREATED_LABEL}</dt>
                <dd className="quote-fact-value" id="quote-fact-created">
                  {formatQuoteInstant(quote.created_at)}
                </dd>
              </div>

              <div>
                <dt className="quote-fact-label">{QUOTE_UPDATED_LABEL}</dt>
                <dd className="quote-fact-value" id="quote-fact-updated">
                  {formatQuoteInstant(quote.updated_at)}
                </dd>
              </div>
            </dl>

            <p className="form-hint">{QUOTE_CURRENCY_NOTE}</p>

            {/* `D-AUD-06`: a confirmação do descarte acontece no cabeçalho e o
                texto que explica a consequência aparece junto do registro. */}
            {discardConfirming ? (
              <p className="form-hint" id="quote-discard-hint" role="status">
                {QUOTE_DISCARD_TEXT}
              </p>
            ) : null}
          </div>
        </section>

        <section className="form-card" id="quote-items" aria-labelledby="quote-items-title">
          <div className="form-card-header">
            <div>
              <h3 id="quote-items-title">{QUOTE_ITEMS_TITLE}</h3>
              <p>{QUOTE_COST_NOTE}</p>
            </div>
          </div>

          <div className="form-card-body" aria-live="polite">
            {costDenied ? (
              <p className="form-hint" id="quote-cost-denied">
                {QUOTE_COST_UNAVAILABLE}
              </p>
            ) : null}

            {itemNote !== null ? (
              <p className="form-hint" id="quote-item-note" role="status">
                {itemNote}
              </p>
            ) : null}

            {costLoading ? (
              <p className="form-hint" id="quote-cost-loading" role="status">
                {QUOTE_COST_LOADING}
              </p>
            ) : null}

            {quote.items.length === 0 ? (
              <div id="quote-items-empty">
                <p>{QUOTE_ITEMS_EMPTY}</p>
                <p className="form-hint">{QUOTE_ITEMS_EMPTY_HINT}</p>
              </div>
            ) : (
              <>
                {measureProvenanceNote !== '' ? (
                  <p
                    className="form-hint"
                    id="quote-measure-provenance"
                    title={QUOTE_MEASURE_CELL_NOTE}
                  >
                    {measureProvenanceNote}
                  </p>
                ) : null}

                <DataGrid
                  data={quote.items}
                  columns={columns}
                  rowKey={(row) => String(row.id)}
                  searchable
                  searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
                  searchBy={[(row) => itemLabel(row)]}
                  emptyMessage={QUOTE_ITEMS_EMPTY}
                  initialPageSize={25}
                />
              </>
            )}
          </div>
        </section>
      </>
    )

  const quoteItemForm =
    quote === null ? null : (
      <section className="form-card" id="quote-item-form" aria-labelledby="quote-item-form-title">
        <div className="form-card-header">
          <div>
            <h3 id="quote-item-form-title">{QUOTE_ITEM_ADD_TITLE}</h3>
            <p>{QUOTE_ITEM_ADD_TEXT}</p>
          </div>
        </div>

        <form className="form-card-body" id="quote-item-form-body" onSubmit={handleSubmitItem} noValidate>
          {itemFailure !== null ? (
            <div className="alert alert-danger" id="quote-item-error" role="alert">
              <strong>{itemFailure.message}</strong>
              {itemFailure.code !== null ? (
                <span className="quote-item-meta">{itemFailure.code}</span>
              ) : null}
            </div>
          ) : null}

          <div className="form-grid-3">
            <div className={`form-group${itemErrors.configuration ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="quote-item-configuration">
                {QUOTE_ITEM_CONFIGURATION_LABEL} <span className="req">*</span>
              </label>

              <SearchableSelect
                id="quote-item-configuration"
                value={configurationId}
                options={configurationOptions}
                placeholder={QUOTE_ITEM_CONFIGURATION_PLACEHOLDER}
                searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
                emptyMessage={QUOTE_ITEM_CONFIGURATION_EMPTY}
                error={itemErrors.configuration !== undefined}
                disabled={configurationsState !== 'ready' || itemSubmitting}
                onChange={(next) => {
                  setConfigurationId(next)
                  setItemErrors((previous) => ({ ...previous, configuration: undefined }))
                }}
              />

              {itemErrors.configuration !== undefined ? (
                <div className="form-error" id="quote-item-configuration-error" role="alert">
                  {itemErrors.configuration}
                </div>
              ) : null}

              {configurationsState === 'loading' ? (
                <p className="form-hint">{QUOTE_ITEM_CONFIGURATION_LOADING}</p>
              ) : null}

              {configurationsState === 'unavailable' ? (
                <div>
                  <p className="form-hint" id="quote-item-configuration-unavailable">
                    {QUOTE_ITEM_CONFIGURATION_UNAVAILABLE}
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="quote-configuration-create"
                    onClick={() => router.push(QUOTE_CONFIGURATION_CREATE_PATH)}
                  >
                    {QUOTE_CONFIGURATION_CREATE_LABEL}
                  </button>
                </div>
              ) : null}

              {configurationsState === 'ready' && configurations.length === 0 ? (
                <div>
                  <p className="form-hint">{QUOTE_ITEM_CONFIGURATION_EMPTY}</p>
                  {/* `D-AUD-02`: pré-requisito ausente com o próximo passo à mão. */}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="quote-configuration-create"
                    onClick={() => router.push(QUOTE_CONFIGURATION_CREATE_PATH)}
                  >
                    {QUOTE_CONFIGURATION_CREATE_LABEL}
                  </button>
                </div>
              ) : null}

              {/* `D-AUD-03`: a lista do seletor é limitada; quando o servidor tem
                  mais do que veio, a tela avisa em vez de esconder em silêncio. */}
              {configurationsState === 'ready' && configurationTotal > configurations.length ? (
                <p className="form-hint" id="quote-item-configuration-truncated">
                  {QUOTE_ITEM_CONFIGURATION_TRUNCATED}
                </p>
              ) : null}
            </div>

            <div className={`form-group${itemErrors.policy ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="quote-item-policy">
                {QUOTE_ITEM_POLICY_LABEL} <span className="req">*</span>
              </label>

              {policiesState === 'ready' ? (
                <SearchableSelect
                  id="quote-item-policy"
                  value={policyId}
                  options={policyOptions}
                  placeholder={QUOTE_ITEM_POLICY_PLACEHOLDER}
                  searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
                  emptyMessage={QUOTE_ITEM_POLICY_EMPTY}
                  error={itemErrors.policy !== undefined}
                  disabled={itemSubmitting}
                  onChange={(next) => {
                    setPolicyId(next)
                    setItemErrors((previous) => ({ ...previous, policy: undefined }))
                  }}
                />
              ) : (
                <input
                  id="quote-item-policy"
                  className="form-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={policyVersionInput}
                  placeholder={QUOTE_ITEM_POLICY_VERSION_PLACEHOLDER}
                  disabled={itemSubmitting}
                  aria-invalid={itemErrors.policy !== undefined ? true : undefined}
                  onChange={(event) => {
                    setPolicyVersionInput(event.target.value)
                    setItemErrors((previous) => ({ ...previous, policy: undefined }))
                  }}
                />
              )}

              {itemErrors.policy !== undefined ? (
                <div className="form-error" id="quote-item-policy-error" role="alert">
                  {itemErrors.policy}
                </div>
              ) : null}

              {policiesState === 'loading' ? (
                <p className="form-hint">{QUOTE_ITEM_POLICY_LOADING}</p>
              ) : null}

              {/* Lista indisponível: o item continua possível pela versão
                  interna, que §5.7 exige de qualquer forma. */}
              {policiesState === 'unavailable' ? (
                <p className="form-hint" id="quote-item-policy-fallback">
                  {QUOTE_ITEM_POLICY_UNAVAILABLE} {QUOTE_ITEM_POLICY_VERSION_LABEL}.
                </p>
              ) : null}

              {policiesState === 'ready' && policies.length === 0 ? (
                <div>
                  <p className="form-hint" id="quote-item-policy-empty">
                    {QUOTE_ITEM_POLICY_EMPTY} {QUOTE_ITEM_POLICY_UNAVAILABLE}
                  </p>
                  <p className="form-hint">{QUOTE_ITEM_POLICY_MISSING_CTA}</p>
                  {/* `D-AUD-02`: a política não tem nó de menu; o CTA é o caminho. */}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="quote-policy-create"
                    onClick={() => router.push(QUOTE_POLICY_CREATE_PATH)}
                  >
                    {QUOTE_POLICY_CREATE_LABEL}
                  </button>
                </div>
              ) : null}
            </div>

            <div className={`form-group${itemErrors.quantity ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="quote-item-quantity">
                {QUOTE_ITEM_QUANTITY_LABEL} <span className="req">*</span>
              </label>

              <input
                id="quote-item-quantity"
                className="form-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={quantity}
                placeholder={QUOTE_ITEM_QUANTITY_PLACEHOLDER}
                disabled={itemSubmitting}
                aria-invalid={itemErrors.quantity !== undefined ? true : undefined}
                aria-describedby={
                  itemErrors.quantity !== undefined
                    ? 'quote-item-quantity-error'
                    : 'quote-item-quantity-hint'
                }
                onChange={(event) => {
                  setQuantity(event.target.value)
                  setItemErrors((previous) => ({ ...previous, quantity: undefined }))
                }}
              />

              {itemErrors.quantity !== undefined ? (
                <div className="form-error" id="quote-item-quantity-error" role="alert">
                  {itemErrors.quantity}
                </div>
              ) : (
                <p className="form-hint" id="quote-item-quantity-hint">
                  {QUOTE_ITEM_QUANTITY_HINT}
                </p>
              )}
            </div>
          </div>

          {/* Medida **declarada na linha** (`StoreQuoteItemRequest::width_m`/
              `height_m`). Em branco, a linha herda a medida da configuração — e o
              texto de referência diz o que ela traz, inclusive quando não traz
              nada (`configuration.measure_missing`). */}
          <div className="form-grid-3" id="quote-item-measure">
            <div className={`form-group${itemErrors.measure ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="quote-item-width">
                {QUOTE_ITEM_WIDTH_LABEL}
              </label>

              <input
                id="quote-item-width"
                className="form-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={itemWidth}
                placeholder={QUOTE_ITEM_WIDTH_PLACEHOLDER}
                disabled={itemSubmitting}
                aria-invalid={itemErrors.measure !== undefined ? true : undefined}
                aria-describedby={
                  itemErrors.measure !== undefined
                    ? 'quote-item-measure-error'
                    : 'quote-item-measure-hint'
                }
                onChange={(event) => {
                  setItemWidth(event.target.value)
                  setItemErrors((previous) => ({ ...previous, measure: undefined }))
                }}
              />
            </div>

            <div className={`form-group${itemErrors.measure ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="quote-item-height">
                {QUOTE_ITEM_HEIGHT_LABEL}
              </label>

              <input
                id="quote-item-height"
                className="form-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={itemHeight}
                placeholder={QUOTE_ITEM_HEIGHT_PLACEHOLDER}
                disabled={itemSubmitting}
                aria-invalid={itemErrors.measure !== undefined ? true : undefined}
                aria-describedby={
                  itemErrors.measure !== undefined
                    ? 'quote-item-measure-error'
                    : 'quote-item-measure-hint'
                }
                onChange={(event) => {
                  setItemHeight(event.target.value)
                  setItemErrors((previous) => ({ ...previous, measure: undefined }))
                }}
              />
            </div>

            <div className="form-group">
              <span className="form-label" id="quote-item-measure-legend">
                {QUOTE_ITEM_MEASURE_LEGEND}
              </span>

              <p className="form-hint" id="quote-item-measure-reference">
                {measureReference}
              </p>

              {itemWidth !== '' || itemHeight !== '' ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  id="quote-item-measure-clear"
                  disabled={itemSubmitting}
                  onClick={() => {
                    setItemWidth('')
                    setItemHeight('')
                    setItemErrors((previous) => ({ ...previous, measure: undefined }))
                  }}
                >
                  {QUOTE_ITEM_MEASURE_CLEAR}
                </button>
              ) : null}
            </div>
          </div>

          {itemErrors.measure !== undefined ? (
            <div className="form-error" id="quote-item-measure-error" role="alert">
              {itemErrors.measure}
            </div>
          ) : (
            <p className="form-hint" id="quote-item-measure-hint">
              {QUOTE_ITEM_MEASURE_HINT}
            </p>
          )}

          <p className="form-hint" id="quote-item-measure-precedence">
            {QUOTE_ITEM_MEASURE_PRECEDENCE}
          </p>

          <p className="form-hint">{QUOTE_ITEM_POLICY_NOTE}</p>

          <div className="header-actions">
            {/* `D-AUD-07`: simular **antes** de gravar — mesmo corpo, mesmo motor,
                nenhuma escrita. O clique força a hora (`delayMs = 0`); enquanto a
                simulação automática roda, ele a substitui em vez de esperar. */}
            <button
              type="button"
              className="btn btn-secondary"
              id="quote-preview-submit"
              onClick={handlePreview}
              disabled={itemSubmitting || quoteBusy !== null}
            >
              {previewBusy ? QUOTE_PREVIEW_RUNNING : QUOTE_PREVIEW_SUBMIT}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              id="quote-item-submit"
              disabled={itemSubmitting || quoteBusy !== null || previewBlocked}
              title={previewBlocked ? QUOTE_ITEM_BLOCKED_ADD : undefined}
            >
              <PlusIcon className="bi" aria-hidden="true" />{' '}
              {itemSubmitting
                ? QUOTE_ITEM_SUBMITTING
                : itemFailure !== null
                  ? QUOTE_ITEM_RETRY
                  : QUOTE_ITEM_SUBMIT}
            </button>
          </div>

          {previewBlocked ? (
            <div className="alert alert-warning" id="quote-item-blocked" role="status">
              <strong>{QUOTE_ITEM_BLOCKED_ADD}</strong>
              <p className="form-hint" id="quote-item-blocked-reasons">
                {blockedReasons}
              </p>
            </div>
          ) : null}

          {itemFailure !== null ? (
            <p className="form-hint" id="quote-item-kept-draft">
              {QUOTE_ITEM_KEPT_DRAFT}
            </p>
          ) : null}

          <p className="form-hint">{QUOTE_PREVIEW_TEXT}</p>

          <p className="form-hint" id="quote-preview-auto-note">
            {QUOTE_PREVIEW_AUTO_NOTE}
          </p>

          {previewFailure !== null ? (
            <div className="alert alert-danger" id="quote-preview-error" role="alert">
              <div>
                <strong>{previewFailure.message}</strong>
                {previewFailure.code !== null ? (
                  <span className="quote-item-meta">{previewFailure.code}</span>
                ) : null}
              </div>

              {previewFailure.code === 'pricing.policy_missing' ||
              previewFailure.code === 'pricing.policy_incomplete' ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  id="quote-preview-policy-create"
                  onClick={() => router.push(QUOTE_POLICY_CREATE_PATH)}
                >
                  {QUOTE_POLICY_CREATE_LABEL}
                </button>
              ) : null}
            </div>
          ) : null}

          {preview !== null ? (
            <div id="quote-preview" aria-live="polite">
              <h4 id="quote-preview-title">{QUOTE_PREVIEW_TITLE}</h4>
              <p className="form-hint" id="quote-preview-note">
                {QUOTE_PREVIEW_NOT_PERSISTED}
              </p>

              {previewStale ? (
                <p className="alert alert-warning" id="quote-preview-stale" role="status">
                  {QUOTE_PREVIEW_STALE_NOTE}
                </p>
              ) : null}

              <dl className="quote-facts">
                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_QUANTITY}</dt>
                  <dd className="quote-fact-value" id="quote-preview-quantity">
                    {formatQuoteQuantity(preview.quantity)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_COST_TOTAL}</dt>
                  <dd className="quote-fact-value" id="quote-preview-cost-total">
                    {formatQuoteMoney(preview.cost.total)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_COST_UNIT}</dt>
                  <dd className="quote-fact-value" id="quote-preview-cost-unit">
                    {formatQuoteUnitPrice(preview.cost.unit_cost)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_COST_DATE}</dt>
                  <dd className="quote-fact-value" id="quote-preview-cost-date">
                    {formatQuoteDate(preview.cost.calculated_at)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_PRICE_TOTAL}</dt>
                  <dd className="quote-fact-value" id="quote-preview-price-total">
                    {formatQuoteMoney(preview.price?.total_price ?? null)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_PRICE_UNIT}</dt>
                  <dd className="quote-fact-value" id="quote-preview-price-unit">
                    {formatQuoteUnitPrice(preview.price?.unit_price ?? null)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_MARKUP}</dt>
                  <dd className="quote-fact-value" id="quote-preview-markup">
                    {formatQuoteMarkup(preview.price?.markup_percent ?? null)}
                    {preview.price === null ? null : (
                      <span className="quote-item-meta">
                        {markupSourceLabel(preview.price.markup_source)}
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_POLICY}</dt>
                  <dd className="quote-fact-value" id="quote-preview-policy">
                    {quotePolicyVersionLabel(
                      preview.price?.pricing_policy_version_id ?? null,
                      preview.price?.pricing_policy_version ?? null,
                    )}
                  </dd>
                </div>
              </dl>

              {preview.cost.ready ? null : (
                <div className="alert alert-danger" id="quote-preview-blocked" role="status">
                  <div>
                    <strong>{QUOTE_PREVIEW_BLOCKED_TITLE}</strong>
                    <ul id="quote-preview-blockers">
                      {preview.cost.blockers.map((blocker) => (
                        <li key={`${blocker.code}-${blocker.path}`}>
                          {blocker.message} <span className="quote-item-meta">{blocker.code}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                id="quote-preview-clear"
                onClick={clearPreview}
              >
                {QUOTE_PREVIEW_CLEAR}
              </button>
            </div>
          ) : null}

          <p className="form-hint" id="quote-item-added-note">
            {QUOTE_ITEM_ADDED_NOTE}
          </p>
        </form>
      </section>
    )

  const quoteTotals =
    quote === null ? null : (
      <section className="form-card" id="quote-totals" aria-labelledby="quote-totals-title">
        <div className="form-card-header">
          <div>
            <h3 id="quote-totals-title">{QUOTE_TOTAL_LABEL}</h3>
            <p>{QUOTE_TOTALS_NOTE}</p>
          </div>
        </div>

        <div className="form-card-body">
          <dl className="quote-facts">
            <div>
              <dt className="quote-fact-label">{QUOTE_ITEM_COUNT_LABEL}</dt>
              <dd className="quote-fact-value" id="quote-item-count">
                {quote.items.length}
              </dd>
            </div>

            <div>
              <dt className="quote-fact-label">{QUOTE_INTERNAL_ID_LABEL}</dt>
              <dd className="quote-fact-value" id="quote-internal-id">
                {quote.id}
              </dd>
            </div>

            <div>
              <dt className="quote-fact-label">{QUOTE_SUBTOTAL_LABEL}</dt>
              <dd className="quote-fact-value" id="quote-subtotal">
                {formatQuoteMoney(quote.subtotal)}
              </dd>
            </div>

            <div>
              <dt className="quote-fact-label">{QUOTE_TOTAL_LABEL}</dt>
              <dd className="quote-fact-value" id="quote-total">
                {formatQuoteMoney(quote.total)}
              </dd>
            </div>
          </dl>

          <p className="form-hint">{QUOTE_TOTALS_NOTE}</p>
        </div>
      </section>
    )

  /* ---------------- Render ----------------------------------------------- */

  // Enquanto as leituras de apoio não terminam, o esqueleto padrão segura a
  // tela: sem elas o formulário de item não tem o que oferecer.
  const dependenciesLoading =
    customersState === 'loading' || configurationsState === 'loading' || policiesState === 'loading'

  if (dependenciesLoading) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={QUOTE_BREADCRUMB} />
        <PageSkeleton title={QUOTE_PAGE_TITLE} description={QUOTE_LOADING_DESCRIPTION} />
      </>
    )
  }

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={QUOTE_BREADCRUMB} />
      {pageHeader}

      {quoteError !== null ? (
        <div className="alert alert-danger" id="quote-error" role="alert">
          <div>
            <strong>{quoteError.message}</strong>
            {quoteError.code !== null ? (
              <span className="quote-item-meta">{quoteError.code}</span>
            ) : null}
          </div>

          <div className="header-actions">
            {quote !== null ? (
              <button
                type="button"
                className="btn btn-secondary"
                id="quote-error-retry"
                onClick={() => void loadQuote(quote.id, 'reload')}
                disabled={quoteBusy !== null}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {QUOTE_RETRY_LABEL}
              </button>
            ) : null}

            <button
              type="button"
              className="btn btn-secondary"
              id="quote-error-dismiss"
              onClick={() => setQuoteError(null)}
            >
              {QUOTE_DISMISS_LABEL}
            </button>
          </div>
        </div>
      ) : null}

      {notFound ? (
        <section className="form-card" id="quote-not-found">
          <div className="form-card-header">
            <div>
              <h3>{QUOTE_NOT_FOUND}</h3>
              <p>{QUOTE_INTERNAL_ID_NOTE}</p>
            </div>
          </div>
        </section>
      ) : null}

      {quoteBusy === 'lookup' || quoteBusy === 'reload' ? (
        <p className="form-hint" id="quote-loading" role="status">
          {QUOTE_LOADING_DESCRIPTION}
        </p>
      ) : null}

      {quote === null ? quoteEntry : quotePanel}
      {quote === null ? quoteListCard : null}
      {quote !== null && quote.status === QUOTE_STATUS_DRAFT ? quoteItemForm : null}
      {quoteTotals}
    </>
  )
}
