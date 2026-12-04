'use client'

/**
 * Orçamentos — TAREFA 15.
 *
 * Fluxo único: lista (o que existe) → editor (novo orçamento ou orçamento
 * aberto). Não há mais duas portas de entrada (abrir por ID × consultar por ID)
 * nem seleção de cliente fora do orçamento.
 *
 * Regra de negócio preservada: **nada é gravado ao entrar na tela**. O
 * orçamento nasce no servidor junto com o primeiro produto
 * (`POST /quotes` + `POST /quotes/{id}/items`), então o operador nunca fica com
 * um orçamento vazio por ter aberto a tela e desistido.
 *
 * Nenhum valor é recalculado aqui: custo, preço, margem e escala chegam
 * prontos do envelope de prévia (`POST /quotes/{id}/items/preview`) e das
 * linhas gravadas (`QuotePresenter`). A tela só formata.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeftIcon, ArrowPathIcon, PlusIcon } from '@heroicons/react/24/outline'

import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar'
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid'
import PageSkeleton from '@/components/ui/PageSkeleton'
import SearchableSelect, { type SearchableSelectOption } from '@/components/ui/SearchableSelect'
import {
  QUOTE_BREADCRUMB,
  QUOTE_COLUMNS,
  QUOTE_CUSTOMER_BOUND_LABEL,
  QUOTE_CUSTOMER_HINT,
  QUOTE_CUSTOMER_LOADING,
  QUOTE_CUSTOMER_NONE,
  QUOTE_CUSTOMER_NONE_BOUND,
  QUOTE_CUSTOMER_OPTIONAL_LABEL,
  QUOTE_CUSTOMER_UNAVAILABLE,
  QUOTE_DISCARDED_NOTE,
  QUOTE_DISCARD_CANCEL_LABEL,
  QUOTE_DISCARD_CONFIRM_LABEL,
  QUOTE_DISCARD_ERROR,
  QUOTE_DISCARD_LABEL,
  QUOTE_DISCARD_TEXT,
  QUOTE_DISMISS_LABEL,
  QUOTE_DRAFT_NOTE,
  QUOTE_EDITOR_BACK_LABEL,
  QUOTE_EMPTY_VALUE,
  QUOTE_ITEM_ADD_TEXT,
  QUOTE_ITEM_ADD_TITLE,
  QUOTE_ITEM_BLOCKED_ADD,
  QUOTE_ITEM_DETAILS_HIDE,
  QUOTE_ITEM_DETAILS_SHOW,
  QUOTE_ITEM_ERROR,
  QUOTE_ITEM_HEIGHT_LABEL,
  QUOTE_ITEM_HEIGHT_PLACEHOLDER,
  QUOTE_ITEM_KEPT_DRAFT,
  QUOTE_ITEM_MEASURE_CLEAR,
  QUOTE_ITEM_MEASURE_HINT,
  QUOTE_ITEM_MEASURE_LEGEND,
  QUOTE_ITEM_MEASURE_PRECEDENCE,
  QUOTE_ITEM_POLICY_EMPTY,
  QUOTE_ITEM_POLICY_LABEL,
  QUOTE_ITEM_POLICY_LOADING,
  QUOTE_ITEM_POLICY_MISSING_CTA,
  QUOTE_ITEM_POLICY_PLACEHOLDER,
  QUOTE_ITEM_POLICY_REQUIRED,
  QUOTE_ITEM_POLICY_UNAVAILABLE,
  QUOTE_ITEM_POLICY_VERSION_INVALID,
  QUOTE_ITEM_POLICY_VERSION_FIELD_LABEL,
  QUOTE_ITEM_POLICY_VERSION_MISSING,
  QUOTE_ITEM_QUANTITY_HINT,
  QUOTE_ITEM_QUANTITY_PLACEHOLDER,
  QUOTE_ITEM_REMOVE_ERROR,
  QUOTE_ITEM_REMOVE_LABEL,
  QUOTE_ITEM_REMOVED_NOTE,
  QUOTE_ITEM_REMOVING,
  QUOTE_ITEM_RETRY,
  QUOTE_ITEM_SUBMIT,
  QUOTE_ITEM_SUBMITTING,
  QUOTE_ITEM_VALUE_HINT,
  QUOTE_ITEM_VALUE_LABEL,
  QUOTE_ITEM_VALUE_LOADING,
  QUOTE_ITEM_WIDTH_LABEL,
  QUOTE_ITEM_WIDTH_PLACEHOLDER,
  QUOTE_ITEMS_EMPTY,
  QUOTE_ITEMS_TITLE,
  QUOTE_LIST_COLUMNS,
  QUOTE_LIST_EMPTY,
  QUOTE_LIST_HIDE_EMPTY,
  QUOTE_LIST_LOADING,
  QUOTE_LIST_OPEN,
  QUOTE_LIST_SEARCH_PLACEHOLDER,
  QUOTE_LIST_SHOW_EMPTY,
  QUOTE_LIST_STATUS_ALL,
  QUOTE_LIST_STATUS_DISCARDED,
  QUOTE_LIST_STATUS_DRAFT,
  QUOTE_LIST_STATUS_LABEL,
  QUOTE_LIST_TEXT,
  QUOTE_LIST_TITLE,
  QUOTE_LIST_UNAVAILABLE,
  QUOTE_LOADING_DESCRIPTION,
  QUOTE_LOAD_ERROR,
  QUOTE_MEASURE_CELL_NOTE,
  QUOTE_NEW_LABEL,
  QUOTE_NOT_FOUND,
  QUOTE_PAGE_SUBTITLE,
  QUOTE_PAGE_TITLE,
  QUOTE_POLICY_CREATE_LABEL,
  QUOTE_POLICY_CREATE_PATH,
  QUOTE_PREVIEW_AUTO_NOTE,
  QUOTE_PREVIEW_COST_DATE,
  QUOTE_PREVIEW_COST_TOTAL,
  QUOTE_PREVIEW_COST_UNIT,
  QUOTE_PREVIEW_ERROR,
  QUOTE_PREVIEW_MARKUP,
  QUOTE_PREVIEW_NOT_PERSISTED,
  QUOTE_PREVIEW_POLICY,
  QUOTE_PREVIEW_PRICE_TOTAL,
  QUOTE_PREVIEW_PRICE_UNIT,
  QUOTE_PREVIEW_QUANTITY,
  QUOTE_PREVIEW_RUNNING,
  QUOTE_PREVIEW_STALE_NOTE,
  QUOTE_PREVIEW_TITLE,
  QUOTE_PRODUCT_CATALOG_MISSING,
  QUOTE_PRODUCT_CREATE_LABEL,
  QUOTE_PRODUCT_CREATE_PATH,
  QUOTE_PRODUCT_EMPTY,
  QUOTE_PRODUCT_LABEL,
  QUOTE_PRODUCT_LOADING,
  QUOTE_PRODUCT_PLACEHOLDER,
  QUOTE_PRODUCT_REQUIRED,
  QUOTE_PRODUCT_TRUNCATED,
  QUOTE_PRODUCT_UNAVAILABLE,
  QUOTE_RELOAD_LABEL,
  QUOTE_RESTRICTED_HELP,
  QUOTE_RESTRICTED_OWNER,
  QUOTE_RESTRICTED_TEXT,
  QUOTE_RESTRICTED_TITLE,
  QUOTE_RETRY_LABEL,
  QUOTE_SEARCH_PLACEHOLDER,
  QUOTE_STATUS_DISCARDED,
  QUOTE_STATUS_DRAFT,
  QUOTE_TOTAL_LABEL,
  QUOTE_TOTALS_NOTE,
  buildQuoteItemPayload,
  defaultQuotePolicyId,
  describeQuoteError,
  formatQuoteInstant,
  formatQuoteMarkup,
  formatQuoteMoney,
  formatQuoteQuantity,
  formatQuoteUnitPrice,
  markupSourceLabel,
  parseQuoteIdInput,
  quoteBlockersSummary,
  quoteConfigurationMeasureReference,
  quoteItemCountNote,
  quoteItemFailureAction,
  quoteListCountNote,
  quoteListHiddenNote,
  quoteMeasureAreaLabel,
  quoteMeasureFromInput,
  quoteMeasureLabel,
  quoteMeasureSourceLabel,
  quotePolicyNeedsChoice,
  quotePolicyVersionLabel,
  quoteQuantityFieldLabel,
  quoteQuantityFromInput,
  quoteStatusLabel,
  type CommercialQuote,
  type CommercialQuoteItem,
  type CommercialQuotePreview,
  type CommercialQuoteSummary,
  type QuoteErrorInfo,
} from '@/lib/commercialQuote'
import { configurationStatusLabel, type ItemConfiguration } from '@/lib/itemConfiguration'
import type { PricingPolicySummary } from '@/lib/pricingPolicy'
import { createQuotePreviewScheduler } from '@/lib/quotePreviewScheduler'
import customerService, { type Customer } from '@/services/customerService'
import itemConfigurationService from '@/services/itemConfigurationService'
import pricingPolicyService from '@/services/pricingPolicyService'
import quoteService from '@/services/quoteService'

/* ---------------------------------------------------------------------------
 * Apoio local
 * ------------------------------------------------------------------------ */

type DependencyState = 'loading' | 'ready' | 'unavailable'

/** Erros de campo do formulário do produto (nunca substituem o do servidor). */
interface ItemFormErrors {
  product?: string
  policy?: string
  quantity?: string
  measure?: string
}

const emptyItemFormErrors = (): ItemFormErrors => ({})

/** Link da tela: `?orcamento=<id>`. `?quote=` é o nome antigo e continua aceito. */
const QUOTE_QUERY_PARAM = 'orcamento'
const LEGACY_QUOTE_QUERY_PARAM = 'quote'

const quoteQueryUrl = (quoteId: number): string => `/orcamentos?${QUOTE_QUERY_PARAM}=${quoteId}`


export default function QuotesPage() {
  const router = useRouter()

  /** `?from=` — devolve o caminho para "Meu Trabalho" quando veio de um atalho. */
  const contextualOrigin = useSearchParams().get('from')

  /** Foco devolvido ao Produto depois de adicionar: o operador encadeia itens. */
  const productSelectRef = useRef<HTMLButtonElement | null>(null)

  /* Dependências de formulário — sempre leitura, cada uma com o seu estado. */
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customersState, setCustomersState] = useState<DependencyState>('loading')
  const [configurations, setConfigurations] = useState<ItemConfiguration[]>([])
  const [configurationsState, setConfigurationsState] = useState<DependencyState>('loading')
  const [configurationTotal, setConfigurationTotal] = useState(0)
  const [policies, setPolicies] = useState<PricingPolicySummary[]>([])
  const [policiesState, setPoliciesState] = useState<DependencyState>('loading')

  /* Orçamento em foco. */
  const [quote, setQuote] = useState<CommercialQuote | null>(null)
  /** `true` = editor aberto **sem** orçamento no servidor (nada gravado ainda). */
  const [creating, setCreating] = useState(false)
  const [quoteBusy, setQuoteBusy] = useState<'reload' | null>(null)
  const [quoteError, setQuoteError] = useState<QuoteErrorInfo | null>(null)
  const [restricted, setRestricted] = useState(false)
  const [notFound, setNotFound] = useState(false)

  /* Lista (`GET /commercial/quotes`, `D-AUD-04`). */
  const [quoteList, setQuoteList] = useState<CommercialQuoteSummary[]>([])
  const [quoteListState, setQuoteListState] = useState<DependencyState>('loading')
  const [quoteListStatus, setQuoteListStatus] = useState('')
  const [quoteListTotal, setQuoteListTotal] = useState(0)
  const [quoteListToken, setQuoteListToken] = useState(0)
  /** Orçamentos sem produto são ruído: ficam ocultos até o operador pedir. */
  const [showEmptyQuotes, setShowEmptyQuotes] = useState(false)

  /* Formulário do produto. */
  const [customerId, setCustomerId] = useState<number | null>(null)
  const [configurationId, setConfigurationId] = useState<number | null>(null)
  const [policyId, setPolicyId] = useState<number | null>(null)
  const [policyVersionInput, setPolicyVersionInput] = useState('')
  const [quantity, setQuantity] = useState('')
  const [itemWidth, setItemWidth] = useState('')
  const [itemHeight, setItemHeight] = useState('')
  const [itemErrors, setItemErrors] = useState<ItemFormErrors>(() => emptyItemFormErrors())
  const [itemFailure, setItemFailure] = useState<QuoteErrorInfo | null>(null)
  const [itemNote, setItemNote] = useState<string | null>(null)
  const [itemSubmitting, setItemSubmitting] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)

  /* Ciclo do orçamento: remover linha, descartar e simular. */
  const [removingItemId, setRemovingItemId] = useState<number | null>(null)
  const [discardBusy, setDiscardBusy] = useState(false)
  const [discardConfirming, setDiscardConfirming] = useState(false)
  const [preview, setPreview] = useState<CommercialQuotePreview | null>(null)
  const [previewFailure, setPreviewFailure] = useState<QuoteErrorInfo | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  /**
   * Corpo que **produziu** a prévia exibida (JSON do payload, ordem de chaves
   * fixa pelo `buildQuoteItemPayload`). Comparado com o corpo atual, distingue
   * "valor desta seleção" de "valor anterior ainda na tela": sem isso, apagar a
   * quantidade deixaria o número de outro produto em destaque.
   */
  const [previewSource, setPreviewSource] = useState<string | null>(null)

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
        // Pré-seleção: a primeira tabela **com versão publicada**. O operador
        // não deve escolher de novo a cada item, e a escolha dele vence o padrão.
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
  }, [])

  const applyQuote = useCallback((next: CommercialQuote) => {
    setQuote(next)
    setQuoteError(null)
    setNotFound(false)
    setItemFailure(null)
    setItemErrors(emptyItemFormErrors())
    setItemNote(null)
    setPreview(null)
    setPreviewSource(null)
    setPreviewFailure(null)
    setDiscardConfirming(false)
    // Trocar de orçamento não pode levar junto a seleção do anterior: a linha é
    // deste orçamento, não da tela.
    setItemWidth('')
    setItemHeight('')
  }, [])

  /** Recarrega a lista depois de um ato que muda o agregado. */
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
   * Prévia automática (`POST /quotes/preview`) — **debounce + abort + ticket**.
   *
   * Simular a cada tecla mandaria quatro cálculos completos por quantidade e
   * deixaria a resposta mais lenta pintar o número da tecla anterior. O
   * agendador (ver `lib/quotePreviewScheduler.ts`) resolve os três defeitos:
   * 400 ms de silêncio, `AbortController` na chamada superada e número de
   * submissão descartando resposta (ou erro) atrasada.
   *
   * O resultado **não** mexe em nada do orçamento: `200` devolve custo e preço
   * com `persisted = false`, nenhum snapshot nasce. E a rota é `/quotes/preview`,
   * sem id: o valor pode ser conferido **antes** de o orçamento existir.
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

  /**
   * Escopo da prévia: `new` antes de o orçamento existir, `quote-<id>` depois.
   *
   * Trocar de escopo invalida a simulação em voo **e** a que está na tela: o
   * número é de outra seleção, possivelmente de outro orçamento.
   */
  const previewScopeKey = creating ? 'new' : quote === null ? null : `quote-${quote.id}`

  useEffect(() => {
    previewScheduler.cancel()
    setPreview(null)
    setPreviewSource(null)
  }, [previewScopeKey, previewScheduler])

  const loadQuote = useCallback(
    async (quoteId: number): Promise<boolean> => {
      setQuoteBusy('reload')
      setQuoteError(null)
      setNotFound(false)

      try {
        const loaded = await quoteService.get(quoteId)

        setCreating(false)
        applyQuote(loaded)
        return true
      } catch (error) {
        const info = readFailure(error, QUOTE_LOAD_ERROR)

        if (handleFailure(info)) return false

        // `404` na consulta é "não existe nesta empresa", não falha de rede.
        if (info.isNotFound) {
          forgetQuote()
          setCreating(false)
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

  // Link `?orcamento=<id>` (`?quote=` continua aceito): o orçamento abre pelo
  // identificador, sem depender de item de menu. Roda uma única vez, na montagem.
  const deepLinkHandled = useRef(false)

  useEffect(() => {
    if (deepLinkHandled.current) return

    deepLinkHandled.current = true

    const params = new URLSearchParams(window.location.search)
    const raw = params.get(QUOTE_QUERY_PARAM) ?? params.get(LEGACY_QUOTE_QUERY_PARAM)

    if (raw === null || raw.trim() === '') return

    const parsed = parseQuoteIdInput(raw)

    if (parsed.value === null) return

    void loadQuote(parsed.value)
  }, [loadQuote])

  /**
   * Versão da tabela de preço: escolhida na lista usa a **última versão
   * publicada**; o número digitado é a alternativa quando a lista não está
   * disponível para o perfil (§5.7: o item exige `pricing_policy_version_id`).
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

  const selectedConfiguration = useMemo(
    () => configurations.find((configuration) => configuration.id === configurationId) ?? null,
    [configurationId, configurations],
  )

  const selectedUnit = selectedConfiguration?.catalog_item?.unit ?? null

  /** Rótulo da quantidade na unidade do produto (`m²`, metro linear, milheiro). */
  const quantityLabel = quoteQuantityFieldLabel(selectedUnit)

  const measureReference = useMemo(
    () => quoteConfigurationMeasureReference(selectedConfiguration),
    [selectedConfiguration],
  )

  /**
   * Validação do formulário do produto, **uma** para a prévia e para a inclusão.
   *
   * Simular uma seleção que a inclusão recusaria ensinaria o operador a ver um
   * número que ele não consegue gravar; por isso as duas ações passam por este
   * portão, que espelha o `Request` (produto presente, versão presente,
   * quantidade `^\d{1,10}(\.\d{1,4})?$` e `> 0`, medida em par ou ausente). A
   * quantidade sai como a string normalizada, sem conversão para `number` —
   * arredondar no navegador mudaria o que o servidor congela.
   */
  const readItemForm = useCallback(() => {
    const quantityResult = quoteQuantityFromInput(quantity)
    const versionResult = resolvePolicyVersionId()
    const measureResult = quoteMeasureFromInput(itemWidth, itemHeight)
    const errors: ItemFormErrors = {}

    if (selectedConfiguration === null) {
      errors.product = QUOTE_PRODUCT_REQUIRED
    } else if (selectedConfiguration.catalog_item === null) {
      errors.product = QUOTE_PRODUCT_CATALOG_MISSING
    }

    if (versionResult.error !== null) errors.policy = versionResult.error
    if (quantityResult.error !== null) errors.quantity = quantityResult.error
    if (measureResult.error !== null) errors.measure = measureResult.error

    return {
      selected: selectedConfiguration,
      quantity: quantityResult.value,
      policyVersionId: versionResult.value,
      measures:
        measureResult.error === null && measureResult.width !== null && measureResult.height !== null
          ? { width: measureResult.width, height: measureResult.height }
          : null,
      errors,
    }
  }, [itemHeight, itemWidth, quantity, resolvePolicyVersionId, selectedConfiguration])

  /**
   * Corpo da prévia — `null` enquanto a seleção não passa no portão acima.
   *
   * É o **mesmo** corpo da inclusão (`buildQuoteItemPayload`): é a igualdade de
   * entrada que permite comparar o número conferido com o número gravado.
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
   * Prévia automática: 400 ms depois da última alteração. Só em orçamento **em
   * elaboração** — orçamento descartado não recebe produto, logo não há o que
   * conferir.
   */
  useEffect(() => {
    if (!creating && quote?.status !== QUOTE_STATUS_DRAFT) return
    if (previewPayload === null) return

    previewScheduler.submit(previewPayload)
  }, [creating, previewPayload, previewScheduler, quote?.status])

  /**
   * Prévia **deste** corpo. Número de outra seleção não vale: nem para exibir o
   * valor, nem para liberar a inclusão.
   */
  const previewCurrent = preview !== null && previewSource === previewPayloadKey ? preview : null

  const previewStale = preview !== null && previewSource !== previewPayloadKey

  const previewBlocked = previewCurrent !== null && !previewCurrent.cost.ready

  const blockedReasons =
    previewBlocked && previewCurrent !== null
      ? quoteBlockersSummary(previewCurrent.cost.blockers)
      : ''

  /** Valor em destaque: o total do lote que o servidor calculou para esta seleção. */
  const itemValue = previewCurrent?.price?.total_price ?? null

  /** Escolha de tabela de preço só quando há mais de uma publicada. */
  const policyChoiceVisible = policiesState === 'ready' && quotePolicyNeedsChoice(policies)

  /** Sem lista de tabelas, o número da versão é a única porta (§5.7). */
  const policyManualVisible =
    policiesState === 'unavailable'
    || (policiesState === 'ready' && policies.filter((policy) => policy.latest_version !== null).length === 0)

  /* ---------------- Situação do editor ---------------------------------- */

  /** Lista × editor: abrir, carregar ou já ter um orçamento em foco. */
  const editorOpen = creating || quote !== null || quoteBusy !== null

  /** Orçamento descartado é somente leitura: não recebe produto nem descarte. */
  const editorReadOnly = quote !== null && quote.status !== QUOTE_STATUS_DRAFT

  /** Depois de adicionar, o formulário volta ao começo e o foco vai ao Produto. */
  const resetItemForm = useCallback(() => {
    setConfigurationId(null)
    setQuantity('')
    setItemWidth('')
    setItemHeight('')
    setItemErrors(emptyItemFormErrors())
    setDetailsOpen(false)

    requestAnimationFrame(() => productSelectRef.current?.focus())
  }, [])

  /**
   * **Adicionar ao orçamento** — o único botão que grava.
   *
   * TAREFA 15: nada é gravado ao abrir a tela. O orçamento nasce **aqui**, junto
   * com o primeiro produto (`POST /quotes` e, em seguida, `POST .../items`), de
   * modo que abrir e desistir não deixa registro e o operador nunca encontra um
   * orçamento vazio para limpar depois.
   */
  const handleSubmitItem = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (editorReadOnly) return

      setItemFailure(null)
      setItemNote(null)

      const form = readItemForm()

      setItemErrors(form.errors)

      if (form.selected === null || form.selected.catalog_item === null) return
      if (form.policyVersionId === null || form.quantity === null) return

      setItemSubmitting(true)

      try {
        let target = quote

        if (target === null) {
          target = await quoteService.openDraft(customerId)

          setQuote(target)
          setCreating(false)
          setQuoteError(null)
          setNotFound(false)
          router.replace(quoteQueryUrl(target.id))
          refreshQuoteList()
        }

        const written = await quoteService.addItem(
          target.id,
          buildQuoteItemPayload({
            configurationId: form.selected.id,
            catalogItemId: form.selected.catalog_item.id,
            quantity: form.quantity,
            pricingPolicyVersionId: form.policyVersionId,
            measures: form.measures,
          }),
        )

        // O `201` devolve o cabeçalho já somado pelo servidor: a tela adota o que
        // veio em vez de recalcular total por conta própria.
        applyQuote(written.quote)
        resetItemForm()
        refreshQuoteList()
      } catch (error) {
        const info = readFailure(error, QUOTE_ITEM_ERROR)

        // Falhar aqui não descarta o orçamento nem limpa a seleção: o operador
        // corrige e adiciona de novo. Só `403` tira a tela, porque aí a
        // capacidade de ler o orçamento também saiu.
        if (quoteItemFailureAction(info) === 'leave-quote') {
          handleFailure(info)

          return
        }

        setItemFailure(info)
      } finally {
        setItemSubmitting(false)
      }
    },
    [
      applyQuote,
      customerId,
      editorReadOnly,
      handleFailure,
      quote,
      readFailure,
      readItemForm,
      refreshQuoteList,
      resetItemForm,
      router,
    ],
  )

  /**
   * "Tentar novamente" da falha de item: reenvia o próprio formulário, de modo
   * que a segunda tentativa use exatamente o que está na tela agora.
   */
  const handleRetryItem = useCallback(() => {
    const form = document.getElementById('quote-item-form')

    if (form instanceof HTMLFormElement) form.requestSubmit()
  }, [])

  /**
   * `DELETE /quotes/{id}/items/{item}` (`D-AUD-05`).
   *
   * O cabeçalho devolvido é o **recalculado pelo servidor**; a tela adota os
   * totais em vez de subtrair por conta própria.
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
   * Confirmação em dois passos na própria tela: descartar encerra o orçamento
   * (não há reabertura), então o ato não pode sair de um clique solto. O recurso
   * volta com `status = discarded` e a tela passa a exibir o aviso de leitura.
   */
  const handleDiscard = useCallback(async () => {
    if (quote === null) return

    setQuoteError(null)
    setDiscardBusy(true)

    try {
      const discarded = await quoteService.discard(quote.id)

      applyQuote(discarded)
      refreshQuoteList()
    } catch (error) {
      const info = readFailure(error, QUOTE_DISCARD_ERROR)

      if (!handleFailure(info)) setQuoteError(info)
    } finally {
      setDiscardBusy(false)
    }
  }, [applyQuote, handleFailure, quote, readFailure, refreshQuoteList])

  /* ---------------- Navegação entre lista e editor ----------------------- */

  /** "Novo orçamento": abre o formulário **sem** gravar nada no servidor. */
  const handleStartNew = useCallback(() => {
    previewScheduler.cancel()
    setCreating(true)
    setQuote(null)
    setQuoteError(null)
    setNotFound(false)
    setItemFailure(null)
    setItemNote(null)
    setItemErrors(emptyItemFormErrors())
    setCustomerId(null)
    setConfigurationId(null)
    setQuantity('')
    setItemWidth('')
    setItemHeight('')
    setDetailsOpen(false)
    setPreview(null)
    setPreviewSource(null)
    setDiscardConfirming(false)

    if (window.location.search !== '') router.replace('/orcamentos')

    requestAnimationFrame(() => productSelectRef.current?.focus())
  }, [previewScheduler, router])

  /** "Voltar para a lista": o que ficou digitado é descartado, nada a gravar. */
  const handleBackToList = useCallback(() => {
    previewScheduler.cancel()
    setCreating(false)
    setQuote(null)
    setQuoteError(null)
    setNotFound(false)
    setItemFailure(null)
    setItemNote(null)
    setItemErrors(emptyItemFormErrors())
    setPreview(null)
    setPreviewSource(null)
    setDiscardConfirming(false)
    refreshQuoteList()

    router.replace('/orcamentos')
  }, [previewScheduler, refreshQuoteList, router])

  /** Abrir um orçamento da lista: mesma leitura do link direto. */
  const handleOpenQuote = useCallback(
    async (summary: CommercialQuoteSummary) => {
      setCreating(false)

      const loaded = await loadQuote(summary.id)

      if (loaded) router.replace(quoteQueryUrl(summary.id))
    },
    [loadQuote, router],
  )

  /* ---------------- Lista: colunas, filtro de vazios e notas ------------- */

  /** Configuração por id: a linha do orçamento guarda o id, não o nome. */
  const configurationById = useMemo(
    () => new Map(configurations.map((configuration) => [configuration.id, configuration])),
    [configurations],
  )

  /** Nome do produto da linha, lido da configuração; sem ela, o id do catálogo. */
  const itemProductLabel = useCallback(
    (item: CommercialQuoteItem): string =>
      configurationById.get(item.quote_item_configuration_id)?.catalog_item?.name
      ?? `${QUOTE_PRODUCT_LABEL} #${item.catalog_item_id}`,
    [configurationById],
  )

  const itemProductUnit = useCallback(
    (item: CommercialQuoteItem): string | null =>
      configurationById.get(item.quote_item_configuration_id)?.catalog_item?.unit ?? null,
    [configurationById],
  )

  const customerOptions: SearchableSelectOption[] = useMemo(
    () => customers.map((customer) => ({ value: customer.id, label: customer.name })),
    [customers],
  )

  const configurationOptions: SearchableSelectOption[] = useMemo(
    () =>
      configurations.flatMap((configuration) => {
        const catalogItem = configuration.catalog_item

        if (catalogItem === null) return []

        // O rótulo é o **nome**; código e situação vão como metadado (D-04) e
        // continuam participando da busca.
        return [
          {
            value: configuration.id,
            label: catalogItem.name,
            description:
              configuration.status === 'ready'
                ? catalogItem.code
                : `${catalogItem.code} · ${configurationStatusLabel(configuration.status)}`,
          },
        ]
      }),
    [configurations],
  )

  const policyOptions: SearchableSelectOption[] = useMemo(
    () =>
      policies.flatMap((policy) =>
        policy.latest_version === null
          ? []
          : [
              {
                value: policy.id,
                label: policy.name,
                description: quotePolicyVersionLabel(
                  policy.latest_version.id,
                  policy.latest_version.version,
                ),
              },
            ],
      ),
    [policies],
  )

  /** Sem produto o orçamento não é trabalho em andamento: fica oculto. */
  const hiddenQuoteCount = useMemo(
    () => (showEmptyQuotes ? 0 : quoteList.filter((summary) => summary.item_count === 0).length),
    [quoteList, showEmptyQuotes],
  )

  const visibleQuotes = useMemo(
    () => (showEmptyQuotes ? quoteList : quoteList.filter((summary) => summary.item_count > 0)),
    [quoteList, showEmptyQuotes],
  )

  const quoteListColumns: DataGridColumn<CommercialQuoteSummary>[] = [
    {
      key: 'id',
      header: QUOTE_LIST_COLUMNS.id,
      width: '96px',
      sortable: true,
      accessor: (row) => row.id,
      render: (row) => <span className="quote-item-meta">#{row.id}</span>,
    },
    {
      key: 'customer',
      header: QUOTE_LIST_COLUMNS.customer,
      sortable: true,
      accessor: (row) => row.customer_name ?? '',
      render: (row) => row.customer_name ?? QUOTE_CUSTOMER_NONE,
    },
    {
      key: 'items',
      header: QUOTE_LIST_COLUMNS.items,
      width: '88px',
      align: 'center',
      sortable: true,
      accessor: (row) => row.item_count,
      render: (row) => String(row.item_count),
    },
    {
      key: 'total',
      header: QUOTE_LIST_COLUMNS.total,
      width: '140px',
      align: 'right',
      sortable: true,
      accessor: (row) => row.total,
      render: (row) => formatQuoteMoney(row.total),
    },
    {
      key: 'status',
      header: QUOTE_LIST_COLUMNS.status,
      width: '140px',
      render: (row) => (
        <span
          className={`badge ${
            row.status === QUOTE_STATUS_DRAFT ? 'badge-manager' : 'badge-inactive'
          }`}
        >
          {quoteStatusLabel(row.status)}
        </span>
      ),
    },
    {
      key: 'updated_at',
      header: 'Atualizado',
      width: '150px',
      sortable: true,
      accessor: (row) => row.updated_at ?? '',
      render: (row) => formatQuoteInstant(row.updated_at),
    },
    {
      key: 'actions',
      header: QUOTE_LIST_COLUMNS.actions,
      width: '104px',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => void handleOpenQuote(row)}
        >
          {QUOTE_LIST_OPEN}
        </button>
      ),
    },
  ]

  /* ---------------- Lista ------------------------------------------------- */

  const listView = (
    <>
      {notFound ? (
        <div className="alert alert-warning" role="alert" id="quote-not-found">
          <span>{QUOTE_NOT_FOUND}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setNotFound(false)
              router.replace('/orcamentos')
            }}
          >
            {QUOTE_DISMISS_LABEL}
          </button>
        </div>
      ) : null}

      <section className="form-card" id="quote-list">
        <div className="form-card-header">
          <div>
            <h2>{QUOTE_LIST_TITLE}</h2>
            <p className="form-hint">{QUOTE_LIST_TEXT}</p>
          </div>

          <div className="header-actions">
            {/* O filtro vai ao servidor: sem `status` a resposta já **exclui**
                os descartados (`QuoteController::index`). */}
            <select
              id="quote-list-status"
              className="form-select"
              aria-label={QUOTE_LIST_STATUS_LABEL}
              value={quoteListStatus}
              onChange={(event) => setQuoteListStatus(event.target.value)}
            >
              <option value="">{QUOTE_LIST_STATUS_ALL}</option>
              <option value={QUOTE_STATUS_DRAFT}>{QUOTE_LIST_STATUS_DRAFT}</option>
              <option value={QUOTE_STATUS_DISCARDED}>{QUOTE_LIST_STATUS_DISCARDED}</option>
            </select>
          </div>
        </div>

        <div className="form-card-body">
          {quoteListState === 'loading' ? (
            <p className="form-hint" id="quote-list-loading">
              {QUOTE_LIST_LOADING}
            </p>
          ) : null}

          {quoteListState === 'unavailable' ? (
            <div className="alert alert-danger" role="alert" id="quote-list-error">
              <span>{QUOTE_LIST_UNAVAILABLE}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={refreshQuoteList}>
                <ArrowPathIcon className="bi" /> {QUOTE_RETRY_LABEL}
              </button>
            </div>
          ) : null}

          {quoteListState === 'ready' ? (
            <>
              <DataGrid
                data={visibleQuotes}
                columns={quoteListColumns}
                rowKey={(row) => String(row.id)}
                searchable
                searchPlaceholder={QUOTE_LIST_SEARCH_PLACEHOLDER}
                searchBy={[
                  (row) => row.id,
                  (row) => row.customer_name ?? '',
                  (row) => quoteStatusLabel(row.status),
                ]}
                paginate={false}
                emptyMessage={
                  quoteList.length > 0 && visibleQuotes.length === 0
                    ? quoteListHiddenNote(hiddenQuoteCount)
                    : QUOTE_LIST_EMPTY
                }
                onRowClick={(row) => void handleOpenQuote(row)}
              />

              <div className="quote-list-footer">
                <span className="form-hint">
                  {quoteListCountNote(quoteListTotal, quoteList.length)}
                </span>

                {hiddenQuoteCount > 0 ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="quote-list-show-empty"
                    onClick={() => setShowEmptyQuotes(true)}
                  >
                    {`${QUOTE_LIST_SHOW_EMPTY} (${hiddenQuoteCount})`}
                  </button>
                ) : null}

                {showEmptyQuotes ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="quote-list-toggle-empty"
                    aria-pressed={showEmptyQuotes}
                    onClick={() => setShowEmptyQuotes(false)}
                  >
                    {QUOTE_LIST_HIDE_EMPTY}
                  </button>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </section>
    </>
  )

  /* ---------------- Editor ----------------------------------------------- */

  const editorCustomerBlock =
    quote === null ? (
      <div className="form-group">
        <label className="form-label" htmlFor="quote-customer">
          {QUOTE_CUSTOMER_OPTIONAL_LABEL}
        </label>

        <SearchableSelect
          id="quote-customer"
          value={customerId}
          options={customerOptions}
          placeholder={QUOTE_CUSTOMER_NONE}
          searchPlaceholder="Buscar cliente"
          emptyMessage={QUOTE_LIST_EMPTY}
          disabled={customersState !== 'ready'}
          onChange={setCustomerId}
        />

        <p className="form-hint">
          {customersState === 'loading'
            ? QUOTE_CUSTOMER_LOADING
            : customersState === 'unavailable'
              ? QUOTE_CUSTOMER_UNAVAILABLE
              : QUOTE_CUSTOMER_HINT}
        </p>
      </div>
    ) : (
      <div className="form-group">
        <span className="form-label">{QUOTE_CUSTOMER_BOUND_LABEL}</span>
        <p className="form-hint" id="quote-customer-bound">
          {quote.customer_id === null
            ? QUOTE_CUSTOMER_NONE_BOUND
            : (customers.find((customer) => customer.id === quote.customer_id)?.name
              ?? `Cliente #${quote.customer_id}`)}
        </p>
        <p className="form-hint">{QUOTE_CUSTOMER_HINT}</p>
      </div>
    )

  const editorHeader = (
    <section className="form-card" id="quote-editor">
      <div className="form-card-header">
        <div>
          <h2>{quote === null ? QUOTE_NEW_LABEL : `Orçamento #${quote.id}`}</h2>
          <p className="form-hint">
            {quote === null ? QUOTE_PAGE_SUBTITLE : QUOTE_DRAFT_NOTE}
          </p>
        </div>

        <div className="header-actions">
          {quote !== null ? (
            <span
              className={`badge ${
                quote.status === QUOTE_STATUS_DRAFT ? 'badge-manager' : 'badge-inactive'
              }`}
            >
              {quoteStatusLabel(quote.status)}
            </span>
          ) : null}

          {quote !== null ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadQuote(quote.id)}
              disabled={quoteBusy !== null}
            >
              <ArrowPathIcon className="bi" /> {QUOTE_RELOAD_LABEL}
            </button>
          ) : null}
        </div>
      </div>

      <div className="form-card-body">
        {quoteError !== null ? (
          <div className="alert alert-danger" role="alert" id="quote-editor-error">
            <span>{quoteError.message}</span>

            {quote?.id !== undefined ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void loadQuote(quote.id)}
              >
                {QUOTE_RETRY_LABEL}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* `D-5`/`§6.5`: orçamento descartado é somente leitura — não recebe
            produto e o descarte não se repete. */}
        {editorReadOnly ? (
          <div className="alert alert-warning" role="status" id="quote-discarded-note">
            {QUOTE_DISCARDED_NOTE}
          </div>
        ) : null}

        {quoteBusy === 'reload' && quote === null ? (
          <PageSkeleton description={QUOTE_LOADING_DESCRIPTION} />
        ) : null}

        {editorCustomerBlock}

        {/* Formulário do produto: some no orçamento descartado (somente leitura). */}
        {editorReadOnly ? null : (
          <>
            <h3 className="quote-form-section-title">{QUOTE_ITEM_ADD_TITLE}</h3>
            <p className="form-hint">{QUOTE_ITEM_ADD_TEXT}</p>

            <form id="quote-item-form" onSubmit={handleSubmitItem} noValidate>
              <div className="quote-form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="quote-item-product">
                    {QUOTE_PRODUCT_LABEL}
                  </label>

                  <SearchableSelect
                    id="quote-item-product"
                    ref={productSelectRef}
                    value={configurationId}
                    options={configurationOptions}
                    placeholder={QUOTE_PRODUCT_PLACEHOLDER}
                    searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
                    emptyMessage={QUOTE_PRODUCT_EMPTY}
                    error={Boolean(itemErrors.product)}
                    disabled={configurationsState !== 'ready'}
                    onChange={(value) => {
                      setConfigurationId(value)
                      setItemErrors((current) => ({ ...current, product: undefined }))
                    }}
                  />

                  {itemErrors.product !== undefined ? (
                    <p className="form-error" role="alert">
                      {itemErrors.product}
                    </p>
                  ) : (
                    <p className="form-hint">
                      {configurationsState === 'loading'
                        ? QUOTE_PRODUCT_LOADING
                        : configurationsState === 'unavailable'
                          ? QUOTE_PRODUCT_UNAVAILABLE
                          : configurationTotal > configurations.length
                            ? QUOTE_PRODUCT_TRUNCATED
                            : null}
                    </p>
                  )}

                  {/* Nada cadastrado não é erro do operador: é falta de dado, e a
                      saída é cadastrar o produto — daí o atalho (D-04). */}
                  {configurationsState === 'ready' && configurations.length === 0 ? (
                    <p className="form-hint" id="quote-product-create">
                      <Link href={QUOTE_PRODUCT_CREATE_PATH}>{QUOTE_PRODUCT_CREATE_LABEL}</Link>
                    </p>
                  ) : null}
                </div>

                <div className="form-group">
                  {/* O rótulo nomeia a **unidade do produto** (`m²`, metro
                      linear, milheiro): quantidade de 3 em produto vendido por
                      m² não é a mesma coisa que 3 unidades. */}
                  <label className="form-label" htmlFor="quote-item-quantity">
                    {quantityLabel}
                  </label>

                  <input
                    id="quote-item-quantity"
                    className="form-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder={QUOTE_ITEM_QUANTITY_PLACEHOLDER}
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(event.target.value)
                      setItemErrors((current) => ({ ...current, quantity: undefined }))
                    }}
                  />

                  {itemErrors.quantity !== undefined ? (
                    <p className="form-error" role="alert">
                      {itemErrors.quantity}
                    </p>
                  ) : (
                    <p className="form-hint">{QUOTE_ITEM_QUANTITY_HINT}</p>
                  )}
                </div>

                <div className="quote-value-box" id="quote-item-value" aria-live="polite">
                  <span className="quote-value-label">{QUOTE_ITEM_VALUE_LABEL}</span>
                  <strong className="quote-value-amount">
                    {itemValue !== null
                      ? formatQuoteMoney(itemValue)
                      : previewBusy
                        ? QUOTE_ITEM_VALUE_LOADING
                        : QUOTE_EMPTY_VALUE}
                  </strong>
                  <span className="form-hint">{QUOTE_ITEM_VALUE_HINT}</span>
                </div>
              </div>

              {/* TAREFA 15 — a medida é **do item** e fica no formulário, logo
                  abaixo de Produto: o operador não deveria abrir "Ver detalhes"
                  para declarar largura e altura. Os detalhes ficaram só com a
                  tabela de preço (custo e percentual são **resultado** da
                  prévia, não campo de entrada). */}
              <fieldset className="quote-measure-fieldset" id="quote-item-measure">
                <legend className="form-label">{QUOTE_ITEM_MEASURE_LEGEND}</legend>

                <div className="quote-measure-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="quote-item-width">
                      {QUOTE_ITEM_WIDTH_LABEL}
                    </label>
                    <input
                      id="quote-item-width"
                      className="form-input"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={QUOTE_ITEM_WIDTH_PLACEHOLDER}
                      value={itemWidth}
                      onChange={(event) => {
                        setItemWidth(event.target.value)
                        setItemErrors((current) => ({ ...current, measure: undefined }))
                      }}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="quote-item-height">
                      {QUOTE_ITEM_HEIGHT_LABEL}
                    </label>
                    <input
                      id="quote-item-height"
                      className="form-input"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={QUOTE_ITEM_HEIGHT_PLACEHOLDER}
                      value={itemHeight}
                      onChange={(event) => {
                        setItemHeight(event.target.value)
                        setItemErrors((current) => ({ ...current, measure: undefined }))
                      }}
                    />
                  </div>

                  <div className="form-group quote-measure-clear">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      id="quote-item-measure-clear"
                      disabled={itemWidth.trim() === '' && itemHeight.trim() === ''}
                      onClick={() => {
                        setItemWidth('')
                        setItemHeight('')
                        setItemErrors((current) => ({ ...current, measure: undefined }))
                      }}
                    >
                      {QUOTE_ITEM_MEASURE_CLEAR}
                    </button>
                  </div>
                </div>

                {itemErrors.measure !== undefined ? (
                  <p className="form-error" role="alert">
                    {itemErrors.measure}
                  </p>
                ) : null}

                <p className="form-hint">{QUOTE_ITEM_MEASURE_HINT}</p>
                <p className="form-hint">{QUOTE_ITEM_MEASURE_PRECEDENCE}</p>

                {measureReference !== '' ? (
                  <p className="form-hint" id="quote-item-measure-reference">
                    {measureReference}
                  </p>
                ) : null}
              </fieldset>

              <div className="quote-form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  id="quote-item-details-toggle"
                  aria-expanded={detailsOpen}
                  aria-controls="quote-item-details"
                  onClick={() => setDetailsOpen((current) => !current)}
                >
                  {detailsOpen ? QUOTE_ITEM_DETAILS_HIDE : QUOTE_ITEM_DETAILS_SHOW}
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  id="quote-item-submit"
                  disabled={itemSubmitting || previewBlocked}
                >
                  <PlusIcon className="bi" />{' '}
                  {itemSubmitting ? QUOTE_ITEM_SUBMITTING : QUOTE_ITEM_SUBMIT}
                </button>
              </div>

              {/* Detalhes fechados por padrão: só a **tabela de preço**, que é
                  exceção (D-04). A medida saiu daqui na TAREFA 15. */}
              {detailsOpen ? (
                <div className="quote-details" id="quote-item-details">
                  <h4 className="quote-form-section-title">{QUOTE_ITEM_POLICY_LABEL}</h4>

                  {policyChoiceVisible ? (
                    <div className="form-group">
                      <label className="form-label" htmlFor="quote-item-policy">
                        {QUOTE_ITEM_POLICY_LABEL}
                      </label>

                      <SearchableSelect
                        id="quote-item-policy"
                        value={policyId}
                        options={policyOptions}
                        placeholder={QUOTE_ITEM_POLICY_PLACEHOLDER}
                        searchPlaceholder={QUOTE_SEARCH_PLACEHOLDER}
                        emptyMessage={QUOTE_ITEM_POLICY_EMPTY}
                        onChange={(value) => {
                          setPolicyId(value)
                          setItemErrors((current) => ({ ...current, policy: undefined }))
                        }}
                      />
                    </div>
                  ) : null}

                  {policiesState === 'loading' ? (
                    <p className="form-hint">{QUOTE_ITEM_POLICY_LOADING}</p>
                  ) : null}

                  {!policyChoiceVisible && !policyManualVisible && policiesState === 'ready' ? (
                    <p className="form-hint" id="quote-item-policy-single">
                      {`${QUOTE_ITEM_POLICY_LABEL}: ${
                        policies.find((policy) => policy.id === policyId)?.name ?? QUOTE_EMPTY_VALUE
                      }`}
                    </p>
                  ) : null}

                  {policyManualVisible ? (
                    <div className="form-group">
                      <label className="form-label" htmlFor="quote-item-policy-version">
                        {QUOTE_ITEM_POLICY_VERSION_FIELD_LABEL}
                      </label>

                      <input
                        id="quote-item-policy-version"
                        className="form-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="Ex.: 3"
                        value={policyVersionInput}
                        onChange={(event) => {
                          setPolicyVersionInput(event.target.value)
                          setItemErrors((current) => ({ ...current, policy: undefined }))
                        }}
                      />

                      <p className="form-hint">
                        {policiesState === 'unavailable'
                          ? QUOTE_ITEM_POLICY_UNAVAILABLE
                          : QUOTE_ITEM_POLICY_EMPTY}
                      </p>

                      <p className="form-hint">
                        {`${QUOTE_ITEM_POLICY_MISSING_CTA} `}
                        <Link href={QUOTE_POLICY_CREATE_PATH} id="quote-policy-create">
                          {QUOTE_POLICY_CREATE_LABEL}
                        </Link>
                      </p>
                    </div>
                  ) : null}

                  {itemErrors.policy !== undefined ? (
                    <p className="form-error" role="alert">
                      {itemErrors.policy}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </form>

            {itemFailure !== null ? (
              <div className="alert alert-danger" role="alert" id="quote-item-failure">
                <span>{itemFailure.message}</span>

                {/* `keep-draft`: a falha não descartou nada — diz isso em texto,
                    para o operador não reabrir o orçamento por precaução. */}
                <p className="form-hint" id="quote-item-kept-draft">
                  {QUOTE_ITEM_KEPT_DRAFT}
                </p>

                <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetryItem}>
                  {QUOTE_ITEM_RETRY}
                </button>
              </div>
            ) : null}

            {itemNote !== null ? (
              <div className="alert alert-success" role="status" id="quote-item-note">
                {itemNote}
              </div>
            ) : null}
          </>
        )}

        {/* Prévia: o número que o operador confere antes de gravar. Vem do
            servidor (`POST /quotes/preview`) — nada é calculado aqui. */}
        {editorReadOnly ? null : (
          <section className="quote-preview" id="quote-item-preview">
            <div className="quote-preview-header">
              <h4 className="quote-form-section-title">{QUOTE_PREVIEW_TITLE}</h4>
              <span className="form-hint">{QUOTE_PREVIEW_NOT_PERSISTED}</span>
            </div>

            {previewFailure !== null ? (
              <div className="alert alert-danger" role="alert" id="quote-item-preview-error">
                <span>{previewFailure.message}</span>
              </div>
            ) : null}

            {previewBlocked ? (
              <div className="alert alert-warning" role="status" id="quote-item-preview-blocked">
                <strong>{QUOTE_ITEM_BLOCKED_ADD}</strong>
                {blockedReasons !== '' ? <p className="form-hint">{blockedReasons}</p> : null}
              </div>
            ) : null}

            {previewCurrent === null ? (
              <p className="form-hint" id="quote-item-preview-idle">
                {previewFailure !== null
                  ? QUOTE_PREVIEW_ERROR
                  : previewBusy
                    ? QUOTE_PREVIEW_RUNNING
                    : QUOTE_PREVIEW_AUTO_NOTE}
              </p>
            ) : (
              <dl className="quote-facts">
                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_QUANTITY}</dt>
                  <dd className="quote-fact-value">
                    {formatQuoteQuantity(previewCurrent.quantity)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_COST_TOTAL}</dt>
                  <dd className="quote-fact-value">{formatQuoteMoney(previewCurrent.cost.total)}</dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_COST_UNIT}</dt>
                  <dd className="quote-fact-value">
                    {formatQuoteUnitPrice(previewCurrent.cost.unit_cost)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_PRICE_TOTAL}</dt>
                  <dd className="quote-fact-value">
                    {formatQuoteMoney(previewCurrent.price?.total_price)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_PRICE_UNIT}</dt>
                  <dd className="quote-fact-value">
                    {formatQuoteUnitPrice(previewCurrent.price?.unit_price)}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_MARKUP}</dt>
                  <dd className="quote-fact-value">
                    {`${formatQuoteMarkup(previewCurrent.price?.markup_percent)} · ${markupSourceLabel(
                      previewCurrent.price?.markup_source,
                    )}`}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_POLICY}</dt>
                  <dd className="quote-fact-value">
                    {quotePolicyVersionLabel(
                      previewCurrent.price?.pricing_policy_version_id ?? null,
                      previewCurrent.price?.pricing_policy_version ?? null,
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="quote-fact-label">{QUOTE_PREVIEW_COST_DATE}</dt>
                  <dd className="quote-fact-value">
                    {formatQuoteInstant(previewCurrent.cost.calculated_at)}
                  </dd>
                </div>
              </dl>
            )}

            {previewStale ? (
              <p className="form-hint" id="quote-item-preview-stale">
                {QUOTE_PREVIEW_STALE_NOTE}
              </p>
            ) : null}
          </section>
        )}
      </div>
    </section>
  )

  /* ---------------- Itens do orçamento ----------------------------------- */

  const quoteItemColumns: DataGridColumn<CommercialQuoteItem>[] = [
    {
      key: 'item',
      header: QUOTE_COLUMNS.item,
      sortable: true,
      accessor: (row) => itemProductLabel(row),
      render: (row) => (
        <div className="quote-item-cell">
          <span>{itemProductLabel(row)}</span>
          <span className="quote-item-meta">{`#${row.catalog_item_id}`}</span>
        </div>
      ),
    },
    {
      key: 'measure',
      header: QUOTE_COLUMNS.measure,
      width: '190px',
      render: (row) => (
        <div className="quote-item-cell" title={QUOTE_MEASURE_CELL_NOTE}>
          <span>{quoteMeasureLabel(row)}</span>
          <span className="quote-item-meta">
            {quoteMeasureSourceLabel(row.measure_source)}
            {row.area_m2 === null ? '' : ` · ${quoteMeasureAreaLabel(row.area_m2)}`}
          </span>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: QUOTE_COLUMNS.quantity,
      width: '130px',
      align: 'right',
      sortable: true,
      accessor: (row) => row.quantity ?? '',
      render: (row) => (
        <div className="quote-item-cell quote-item-cell-end">
          <span>{formatQuoteQuantity(row.quantity)}</span>
          {itemProductUnit(row) === null ? null : (
            <span className="quote-item-meta">{itemProductUnit(row)}</span>
          )}
        </div>
      ),
    },
    {
      key: 'unitPrice',
      header: QUOTE_COLUMNS.unitPrice,
      width: '140px',
      align: 'right',
      sortable: true,
      accessor: (row) => row.unit_price ?? '',
      render: (row) => formatQuoteUnitPrice(row.unit_price),
    },
    {
      key: 'totalPrice',
      header: QUOTE_COLUMNS.totalPrice,
      width: '150px',
      align: 'right',
      sortable: true,
      accessor: (row) => row.total_price ?? '',
      render: (row) => <strong>{formatQuoteMoney(row.total_price)}</strong>,
    },
    {
      key: 'actions',
      header: QUOTE_COLUMNS.actions,
      width: '112px',
      align: 'right',
      render: (row) =>
        editorReadOnly ? (
          <span className="quote-item-meta">{QUOTE_EMPTY_VALUE}</span>
        ) : (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            id={`quote-item-remove-${row.id}`}
            disabled={removingItemId !== null}
            onClick={() => void handleRemoveItem(row)}
          >
            {removingItemId === row.id ? QUOTE_ITEM_REMOVING : QUOTE_ITEM_REMOVE_LABEL}
          </button>
        ),
    },
  ]

  const quoteItemsCard =
    quote === null ? null : (
      <section className="form-card" id="quote-items">
        <div className="form-card-header">
          <div>
            <h2>{QUOTE_ITEMS_TITLE}</h2>
            <p className="form-hint">{quoteItemCountNote(quote.items.length)}</p>
          </div>

          {editorReadOnly ? null : (
            <div className="header-actions">
              {discardConfirming ? (
                <>
                  <span className="form-hint" id="quote-discard-text">
                    {QUOTE_DISCARD_TEXT}
                  </span>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="quote-discard-cancel"
                    disabled={discardBusy}
                    onClick={() => setDiscardConfirming(false)}
                  >
                    {QUOTE_DISCARD_CANCEL_LABEL}
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    id="quote-discard-confirm"
                    disabled={discardBusy}
                    onClick={() => void handleDiscard()}
                  >
                    {QUOTE_DISCARD_CONFIRM_LABEL}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  id="quote-discard"
                  onClick={() => setDiscardConfirming(true)}
                >
                  {QUOTE_DISCARD_LABEL}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="form-card-body">
          <DataGrid
            data={quote.items}
            columns={quoteItemColumns}
            rowKey={(row) => String(row.id)}
            paginate={false}
            emptyMessage={QUOTE_ITEMS_EMPTY}
          />

          <div className="quote-total" id="quote-total-block">
            <div className="quote-total-row">
              <span className="quote-total-label">{QUOTE_TOTAL_LABEL}</span>
              <strong className="quote-total-amount" id="quote-total">
                {formatQuoteMoney(quote.total)}
              </strong>
            </div>

            <p className="form-hint">{QUOTE_TOTALS_NOTE}</p>
          </div>
        </div>
      </section>
    )

  /* ---------------- Render ------------------------------------------------ */

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={QUOTE_BREADCRUMB} origin={contextualOrigin} />

      <div className="page-header">
        <div>
          <h1>{QUOTE_PAGE_TITLE}</h1>
          <p>{QUOTE_PAGE_SUBTITLE}</p>
        </div>

        {restricted ? null : (
          <div className="header-actions">
            {editorOpen ? (
              <button
                type="button"
                className="btn btn-secondary"
                id="quote-back-to-list"
                onClick={handleBackToList}
              >
                <ArrowLeftIcon className="bi" /> {QUOTE_EDITOR_BACK_LABEL}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                id="quote-new"
                onClick={handleStartNew}
              >
                <PlusIcon className="bi" /> {QUOTE_NEW_LABEL}
              </button>
            )}
          </div>
        )}
      </div>

      {restricted ? (
        <section className="form-card" id="quote-restricted">
          <div className="form-card-body">
            <h2>{QUOTE_RESTRICTED_TITLE}</h2>
            <p>{QUOTE_RESTRICTED_TEXT}</p>
            <p className="form-hint">{QUOTE_RESTRICTED_OWNER}</p>
            <p className="form-hint">{QUOTE_RESTRICTED_HELP}</p>
          </div>
        </section>
      ) : editorOpen ? (
        <>
          {editorHeader}
          {quoteItemsCard}
        </>
      ) : (
        listView
      )}
    </>
  )
}


