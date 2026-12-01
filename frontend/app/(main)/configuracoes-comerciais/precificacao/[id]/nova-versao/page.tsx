'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar'
import AlertDialog from '@/components/ui/AlertDialog'
import PageSkeleton from '@/components/ui/PageSkeleton'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { setFlashMessage } from '@/lib/flashMessage'
import {
  PRICING_POLICY_PERMISSION_CHECK_ERROR,
  PRICING_POLICY_RETRY_LABEL,
  describePricingPolicyError,
  emptyPricingPolicyPermissions,
  type PricingPolicyErrorInfo,
  type PricingPolicyPermissions,
} from '@/lib/pricingPolicy'
import {
  PRICING_POLICY_CREATE_ADD_ITEM,
  PRICING_POLICY_CREATE_CATALOG_ERROR,
  PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT,
  PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE,
  PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT,
  PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL,
  PRICING_POLICY_CREATE_FORMULA_NOTE,
  PRICING_POLICY_CREATE_ITEM_EMPTY,
  PRICING_POLICY_CREATE_ITEM_LABEL,
  PRICING_POLICY_CREATE_ITEM_LOADING,
  PRICING_POLICY_CREATE_ITEM_MARKUP_LABEL,
  PRICING_POLICY_CREATE_ITEM_PLACEHOLDER,
  PRICING_POLICY_CREATE_ITEM_SEARCH_PLACEHOLDER,
  PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE,
  PRICING_POLICY_CREATE_ITEMS_EMPTY_NOTE,
  PRICING_POLICY_CREATE_ITEMS_OPTIONAL,
  PRICING_POLICY_CREATE_ITEMS_TRUNCATED,
  PRICING_POLICY_CREATE_PRICING_NOTE,
  PRICING_POLICY_CREATE_REMOVE_ITEM,
  PRICING_POLICY_CREATE_REVIEW_NOTE,
  PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE,
  catalogItemsToOptions,
  itemOptionsForRow,
  pricingPolicyDetailHref,
  withoutPricingPolicyFieldError,
  type PricingPolicyCatalogItemLike,
  type PricingPolicyCreateFieldErrors,
  type PricingPolicyItemOption,
} from '@/lib/pricingPolicyCreate'
import {
  PRICING_POLICY_VERSION_BACK_LABEL,
  PRICING_POLICY_VERSION_BREADCRUMB,
  PRICING_POLICY_VERSION_CANCEL,
  PRICING_POLICY_VERSION_CONFIRM,
  PRICING_POLICY_VERSION_CONFIRM_CANCEL,
  PRICING_POLICY_VERSION_CONFIRM_TEXT,
  PRICING_POLICY_VERSION_CONFIRM_TITLE,
  PRICING_POLICY_VERSION_DISCARD_CANCEL,
  PRICING_POLICY_VERSION_DISCARD_CONFIRM,
  PRICING_POLICY_VERSION_DISCARD_TEXT,
  PRICING_POLICY_VERSION_DISCARD_TITLE,
  PRICING_POLICY_VERSION_GATE_ERROR_TEXT,
  PRICING_POLICY_VERSION_GATE_ERROR_TITLE,
  PRICING_POLICY_VERSION_IDENTICAL_NOTE,
  PRICING_POLICY_VERSION_LIST_PATH,
  PRICING_POLICY_VERSION_NEXT_NOTE,
  PRICING_POLICY_VERSION_NEXT_SECTION,
  PRICING_POLICY_VERSION_NO_MARKUP_NOTE,
  PRICING_POLICY_VERSION_NOT_FOUND_TEXT,
  PRICING_POLICY_VERSION_NOT_FOUND_TITLE,
  PRICING_POLICY_VERSION_PERMANENCE_NOTE,
  PRICING_POLICY_VERSION_REMOVED_ITEM_NOTE,
  PRICING_POLICY_VERSION_RESTRICTED_HELP,
  PRICING_POLICY_VERSION_RESTRICTED_TEXT,
  PRICING_POLICY_VERSION_RESTRICTED_TITLE,
  PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT,
  PRICING_POLICY_VERSION_SOURCE_ERROR_TITLE,
  PRICING_POLICY_VERSION_START_BLANK_DESC,
  PRICING_POLICY_VERSION_START_BLANK_LABEL,
  PRICING_POLICY_VERSION_START_COPY_DESC,
  PRICING_POLICY_VERSION_START_COPY_LABEL,
  PRICING_POLICY_VERSION_START_COPY_NOTE,
  PRICING_POLICY_VERSION_START_NO_SOURCE,
  PRICING_POLICY_VERSION_START_NOTE,
  PRICING_POLICY_VERSION_START_SECTION,
  PRICING_POLICY_VERSION_START_SWITCH_NOTE,
  PRICING_POLICY_VERSION_SUBMIT,
  PRICING_POLICY_VERSION_SUBMIT_BUSY,
  PRICING_POLICY_VERSION_SUBTITLE,
  PRICING_POLICY_VERSION_SUCCESS,
  PRICING_POLICY_VERSION_TITLE,
  PRICING_POLICY_VERSION_UNCONFIRMED_NOTE,
  buildPricingPolicyVersionPayload,
  countPricingPolicyVersionItems,
  describePricingPolicyVersionFailure,
  describePricingPolicyVersionHeader,
  describePricingPolicyVersionSource,
  formatPricingPolicyVersionItemsTitle,
  newPricingPolicyVersionItemRow,
  pricingPolicyVersionBlankForm,
  pricingPolicyVersionCopyForm,
  pricingPolicyVersionFailureText,
  pricingPolicyVersionHasContent,
  pricingPolicyVersionHasNoMarkup,
  pricingPolicyVersionInitialForm,
  pricingPolicyVersionMatchesSource,
  pricingPolicyVersionPublishedHref,
  readPricingPolicyVersionSource,
  versionFieldErrorsFromFailure,
  type PricingPolicyVersionFailure,
  type PricingPolicyVersionForm,
  type PricingPolicyVersionItemRow,
  type PricingPolicyVersionSource,
  type PricingPolicyVersionStart,
} from '@/lib/pricingPolicyVersion'
import { catalogItemService } from '@/services/catalogService'
import pricingPolicyService from '@/services/pricingPolicyService'


/** Teto de leitura do catálogo: `per_page` máximo aceito pelo backend é 100. */
const CATALOG_PAGE_SIZE = 100
/** Guarda contra muitas páginas: acima disto a tela avisa que a lista é parcial. */
const CATALOG_MAX_PAGES = 20

const DEFAULT_MARKUP_INPUT_ID = 'pricing_version_default_markup'
const START_RADIO_NAME = 'pricing_version_start'

const itemSelectId = (key: string): string => `pricing_version_item_${key}_catalog_item`
const itemMarkupId = (key: string): string => `pricing_version_item_${key}_markup`
const itemRemoveId = (key: string): string => `pricing_version_item_${key}_remove`

const ITEM_FIELD_ANCHOR = /^item_markups\.(\d+)\.(catalog_item_id|markup_percent)$/

type GateState = 'loading' | 'ready' | 'restricted' | 'error'
type SourceState = 'idle' | 'loading' | 'ready' | 'not-found' | 'error'
type CatalogState = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error'

/**
 * Lê do catálogo **todas as páginas** até o teto — o mesmo leitor do `CB1-E15`.
 *
 * Item inativo entra: o contrato aceita qualquer item da empresa
 * (`assertItemsBelongToCompany` só exige pertença). O que **não** entra é item
 * apagado (soft delete), e é exatamente por isso que a cópia de uma versão
 * antiga pode citar item que o seletor não lista: a linha aparece marcada.
 */
const readCatalogItems = async (): Promise<{
  items: PricingPolicyCatalogItemLike[]
  truncated: boolean
}> => {
  const first = await catalogItemService.list({ page: 1, per_page: CATALOG_PAGE_SIZE })
  const items: PricingPolicyCatalogItemLike[] = [...first.data]
  const lastPage = Math.max(1, first.meta.last_page || 1)
  const reachable = Math.min(lastPage, CATALOG_MAX_PAGES)

  for (let page = 2; page <= reachable; page += 1) {
    const next = await catalogItemService.list({ page, per_page: CATALOG_PAGE_SIZE })
    items.push(...next.data)
  }

  return { items, truncated: lastPage > reachable }
}

/**
 * Chave de erro → campo da tela. As âncoras `item_markups.{n}` chegam do
 * servidor **já reancoradas** para o índice da linha (`versionFieldErrorsFromFailure`);
 * aqui só resta traduzir índice em `id` de DOM.
 */
const domIdForFieldKey = (
  key: string,
  rows: ReadonlyArray<PricingPolicyVersionItemRow>,
): string | null => {
  if (key === 'default_markup_percent') return DEFAULT_MARKUP_INPUT_ID

  const match = ITEM_FIELD_ANCHOR.exec(key)
  if (match === null) return null

  const row = rows[Number(match[1])]
  if (row === undefined) return null

  return match[2] === 'catalog_item_id' ? itemSelectId(row.key) : itemMarkupId(row.key)
}

/** Primeiro campo inválido na ordem em que o gestor lê o formulário. */
const firstInvalidFieldKey = (errors: PricingPolicyCreateFieldErrors): string | null => {
  const keys = Object.keys(errors)
  if (keys.length === 0) return null

  if (keys.includes('default_markup_percent')) return 'default_markup_percent'

  const rowKeys = keys
    .filter((key) => ITEM_FIELD_ANCHOR.test(key))
    .sort((left, right) => {
      const leftIndex = Number(ITEM_FIELD_ANCHOR.exec(left)?.[1] ?? 0)
      const rightIndex = Number(ITEM_FIELD_ANCHOR.exec(right)?.[1] ?? 0)

      return leftIndex - rightIndex
    })

  return rowKeys[0] ?? keys[0] ?? null
}

/**
 * Erros de linha são **indexados**: ao remover uma linha os índices das
 * seguintes mudam, então todos são descartados em vez de apontar o campo errado.
 */
const withoutItemRowErrors = (
  errors: PricingPolicyCreateFieldErrors,
): PricingPolicyCreateFieldErrors => {
  const next: PricingPolicyCreateFieldErrors = {}

  for (const [key, message] of Object.entries(errors)) {
    if (ITEM_FIELD_ANCHOR.test(key)) continue
    next[key] = message
  }

  return next
}

/**
 * `CB1-E16` — **nova versão da política de precificação**
 * (SPEC GRAF-COM-B2-DEV-04, `GRAF-COM-B2-UX-01` §8.6).
 *
 * ## O único caminho de alteração
 *
 * `POST /api/v1/commercial/pricing-policies/{id}/versions` com exatamente duas
 * chaves (`default_markup_percent`, `item_markups`). Não existe `PUT`/`PATCH`/
 * `DELETE` de versão nem rota de ativação (§5.7): alterar as regras **é** criar a
 * próxima, e a tela diz isso antes de qualquer clique (§8.6.1).
 *
 * ## Portões, nesta ordem
 *
 * 1. **Acesso** (`E12`) — `GET /permissions`. `403` **é** o estado restrito;
 *    `200` sem `update` cai no mesmo card em vez de provocar um `403`
 *    previsível; falha de rede/`5xx` é **falha fechada**, porque oferecer o
 *    formulário seria oferecer uma escrita que pode ser recusada.
 * 2. **Origem** (`E14`) — a política e a **última** versão, lidas como ponto de
 *    partida. `404`/`403` têm a **mesma** resposta na tela (não revelar
 *    existência, §8.6); falha de rede tem card próprio com nova tentativa.
 * 3. **Catálogo** (`commercial.catalog,view`) — o seletor de item **consome** o
 *    catálogo (`L-UX-07`); sem acesso, o bloco de overrides fica indisponível —
 *    mas a cópia continua publicável se não citar item.
 *
 * ## O que a tela não faz
 *
 * - **não** envia `version`, `policy_hash`, `pricing_policy_id`, `company_id`,
 *   `created_by` nem `name`: todos são do servidor, e a whitelist do `Request`
 *   recusa cada um (§11.2);
 * - **não** exibe `v{n}` antes da resposta: o número é atribuído ao publicar;
 * - **não** calcula preço nem mostra prévia monetária (`I-1`, `P-B1-18`);
 * - **não** arredonda markup: a 5ª casa decimal é recusada no campo;
 * - **não** trata `0` como ausência: vazio é `null`, `0` é vender pelo custo
 *   (`P-UX-5`);
 * - **não** bloqueia a republicação das mesmas regras: avisa e deixa publicar
 *   (`D-UX-04`).
 *
 * O sucesso deixa a confirmação em `flashMessage` e navega para o detalhe
 * (`E14`) com `?version={número}` — o padrão de `usuarios`/`ESTAB-01`, sem
 * `setTimeout`.
 */
export default function NewPricingPolicyVersionPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()

  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id

  /**
   * `id` inválido na rota não vira requisição: não existe política com id não
   * numérico, e perguntar ao servidor só produziria `404` de rota. A tela mostra
   * o mesmo "não encontrada" de §8.6 — sem revelar existência.
   */
  const policyId = useMemo(() => {
    const parsed = Number(rawId)

    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }, [rawId])

  const [gate, setGate] = useState<GateState>('loading')
  const [permissions, setPermissions] = useState<PricingPolicyPermissions>(
    emptyPricingPolicyPermissions,
  )
  const [gateError, setGateError] = useState<PricingPolicyErrorInfo | null>(null)
  /** `403` no `POST`: permissão revogada depois do portão — o estado é o card. */
  const [publishDenied, setPublishDenied] = useState(false)

  const [sourceState, setSourceState] = useState<SourceState>('idle')
  const [source, setSource] = useState<PricingPolicyVersionSource | null>(null)
  const [sourceFailure, setSourceFailure] = useState<PricingPolicyErrorInfo | null>(null)
  /** Nome da política mesmo quando ela **não** tem versão publicada (origem `null`). */
  const [loadedPolicyName, setLoadedPolicyName] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  /**
   * O formulário só existe depois de a origem ser lida: sem isto, "sair com
   * conteúdo" compararia o estado inicial vazio com a versão copiada e pediria
   * confirmação de descarte sem o gestor ter digitado nada.
   */
  const [started, setStarted] = useState(false)

  const [catalogState, setCatalogState] = useState<CatalogState>('idle')
  const [catalogItems, setCatalogItems] = useState<PricingPolicyCatalogItemLike[]>([])
  const [catalogTruncated, setCatalogTruncated] = useState(false)
  const [catalogError, setCatalogError] = useState<PricingPolicyErrorInfo | null>(null)

  const [form, setForm] = useState<PricingPolicyVersionForm>(pricingPolicyVersionBlankForm)
  const [fieldErrors, setFieldErrors] = useState<PricingPolicyCreateFieldErrors>({})
  const [itemsBlockError, setItemsBlockError] = useState<string | null>(null)
  const [failure, setFailure] = useState<PricingPolicyVersionFailure | null>(null)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [focusTick, setFocusTick] = useState(0)

  /**
   * Guarda de duplo envio em `ref`: o `state` só vale no próximo render e dois
   * cliques no mesmo quadro criariam **duas** versões. No sucesso a trava **não**
   * é liberada: a tela está saindo.
   */
  const savingRef = useRef(false)
  const pendingFocusRef = useRef<string | null>(null)


  // -------------------------------------------------------------------------
  // Portão 1 — acesso (`E12`)
  // -------------------------------------------------------------------------

  const loadPermissions = useCallback(async () => {
    setGate('loading')
    setGateError(null)

    try {
      const result = await pricingPolicyService.permissions()

      setPermissions(result)
      /**
       * `update`, e não `view`: esta tela **escreve**. O `view` é do detalhe
       * (`E14`); exigir `update` aqui impede exibir o formulário a quem só pode
       * consultar — e o `403` do `POST` seria o único aviso, depois do trabalho.
       */
      setGate(result.update ? 'ready' : 'restricted')
    } catch (error) {
      const info = describePricingPolicyError(error, PRICING_POLICY_PERMISSION_CHECK_ERROR)

      if (info.isForbidden) {
        setGate('restricted')
        return
      }

      setGateError(info)
      setGate('error')
    }
  }, [])

  // -------------------------------------------------------------------------
  // Portão 2 — origem (`E14`, última versão)
  // -------------------------------------------------------------------------

  const loadSource = useCallback(async () => {
    if (policyId === null) {
      setSource(null)
      setSourceState('not-found')
      return
    }

    setSourceState('loading')
    setSourceFailure(null)

    try {
      const detail = await pricingPolicyService.detail(policyId)

      if (detail === null) {
        // `200` sem política não é "não encontrada" (o servidor não disse isso)
        // nem base para formulário: é falha de leitura.
        setSource(null)
        setSourceState('error')
        return
      }

      const read = readPricingPolicyVersionSource(detail)

      setSource(read)
      setLoadedPolicyName(detail.policy.name)
      /**
       * O formulário nasce **com a cópia da versão atual**: é o ponto de partida
       * que preserva as regras vigentes (§8.6). `started` acompanha para que
       * "sair sem gravar" só peça confirmação depois disto.
       */
      setForm(pricingPolicyVersionInitialForm(read))
      setStarted(true)
      setSourceState('ready')
    } catch (error) {
      const info = describePricingPolicyError(error, PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT)

      setSourceFailure(info)
      /**
       * `404` e `403` com a **mesma** tela: um card diferente para "sem
       * permissão de leitura" contaria que a política existe (§8.6).
       */
      setSourceState(info.isNotFound || info.isForbidden ? 'not-found' : 'error')
    }
  }, [policyId])

  // -------------------------------------------------------------------------
  // Portão 3 — catálogo (opcional para a escrita)
  // -------------------------------------------------------------------------

  const loadCatalog = useCallback(async () => {
    setCatalogState('loading')
    setCatalogError(null)

    try {
      const { items, truncated } = await readCatalogItems()

      setCatalogItems(items)
      setCatalogTruncated(truncated)
      setCatalogState('ready')
    } catch (error) {
      const info = describePricingPolicyError(error, PRICING_POLICY_CREATE_CATALOG_ERROR)

      if (info.isForbidden) {
        // Sem `commercial.catalog,view` não há seletor — e a versão continua
        // publicável se a cópia não citar item (o catálogo não é requisito da
        // escrita; só o seletor precisa dele).
        setCatalogItems([])
        setCatalogState('unavailable')
        return
      }

      setCatalogError(info)
      setCatalogState('error')
    }
  }, [])

  useEffect(() => {
    void loadPermissions()
  }, [loadPermissions])

  useEffect(() => {
    if (gate !== 'ready') return

    void loadSource()
    void loadCatalog()
  }, [gate, loadSource, loadCatalog, attempt])

  /** Foco adiado para depois do render que pinta a mensagem de erro. */
  useEffect(() => {
    const id = pendingFocusRef.current
    if (id === null) return

    pendingFocusRef.current = null

    const handle = requestAnimationFrame(() => {
      const element = document.getElementById(id)

      if (element instanceof HTMLElement) element.focus()
    })

    return () => cancelAnimationFrame(handle)
  }, [focusTick])

  const focusField = useCallback(
    (key: string | null, rows: ReadonlyArray<PricingPolicyVersionItemRow>) => {
      if (key === null) return

      const id = domIdForFieldKey(key, rows)
      if (id === null) return

      pendingFocusRef.current = id
      setFocusTick((previous) => previous + 1)
    },
    [],
  )


  const catalogOptions = useMemo<PricingPolicyItemOption[]>(
    () => catalogItemsToOptions(catalogItems),
    [catalogItems],
  )

  const canPublish = gate === 'ready' && permissions.update && !publishDenied
  const hasSourceVersion = source !== null
  const sourceVersion = source === null ? null : source.versionNumber
  const identical = useMemo(
    () => pricingPolicyVersionMatchesSource(form, source),
    [form, source],
  )
  const hasNoMarkup = pricingPolicyVersionHasNoMarkup(form)
  const hasFieldErrors = Object.keys(fieldErrors).length > 0
  const itemsUnavailable = catalogState === 'unavailable'
  const itemsCount = countPricingPolicyVersionItems(form)
  const policyName = source?.policyName ?? loadedPolicyName

  const updateDefaultMarkup = useCallback((value: string) => {
    setForm((previous) => ({ ...previous, defaultMarkup: value }))
    setFieldErrors((previous) => withoutPricingPolicyFieldError(previous, 'default_markup_percent'))
  }, [])

  const updateItemSelection = useCallback(
    (key: string, value: number | null) => {
      setForm((previous) => ({
        ...previous,
        items: previous.items.map((row) => {
          if (row.key !== key) return row

          if (value === null) {
            return {
              ...row,
              catalogItemId: null,
              label: null,
              description: null,
              removedFromCatalog: false,
            }
          }

          const option = catalogOptions.find((candidate) => candidate.value === value) ?? null

          return {
            ...row,
            catalogItemId: value,
            label: option?.label ?? row.label,
            description: option?.description ?? row.description,
            /**
             * O item escolhido só "não está no catálogo" quando ele **não** veio
             * da lista lida: é o caso do item apagado, que só existe na opção
             * de retorno da própria linha (`itemOptionsForRow`) e continua
             * bloqueando a publicação até ser trocado.
             */
            removedFromCatalog: option === null,
          }
        }),
      }))

      setItemsBlockError(null)
      // Erros de linha são indexados: qualquer mudança de item invalida os índices.
      setFieldErrors((previous) => withoutItemRowErrors(previous))
    },
    [catalogOptions],
  )

  const updateItemMarkup = useCallback(
    (key: string, value: string) => {
      setForm((previous) => ({
        ...previous,
        items: previous.items.map((row) => (row.key === key ? { ...row, markup: value } : row)),
      }))

      const index = form.items.findIndex((candidate) => candidate.key === key)
      if (index >= 0) {
        setFieldErrors((previous) =>
          withoutPricingPolicyFieldError(previous, `item_markups.${index}.markup_percent`),
        )
      }
    },
    [form.items],
  )

  const addItemRow = useCallback(() => {
    setForm((previous) => ({
      ...previous,
      items: [...previous.items, newPricingPolicyVersionItemRow()],
    }))
  }, [])

  const removeItemRow = useCallback((key: string) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((row) => row.key !== key),
    }))
    setItemsBlockError(null)
    setFieldErrors((previous) => withoutItemRowErrors(previous))
  }, [])

  /**
   * Troca do ponto de partida **recarrega** os campos e apaga os erros: manter
   * o que foi digitado produziria uma versão que não é a cópia nem o branco.
   */
  const chooseStart = useCallback(
    (next: PricingPolicyVersionStart) => {
      setForm((current) => {
        if (current.start === next) return current

        // "Copiar" sem versão de origem não é oferecido na tela; a guarda existe
        // para que nenhum caminho produza uma cópia de nada.
        if (next === 'copy' && source === null) return current

        return next === 'copy' && source !== null
          ? pricingPolicyVersionCopyForm(source)
          : pricingPolicyVersionBlankForm()
      })
      setFieldErrors({})
      setItemsBlockError(null)
      setFailure(null)
      setUnconfirmed(false)
    },
    [source],
  )

  /** Saída com conteúdo digitado pede confirmação — publicar não tem rascunho. */
  const requestExit = useCallback(() => {
    if (savingRef.current) return

    /**
     * A base de comparação é o **ponto de partida escolhido**, não a versão de
     * origem: quem trocou para "em branco" e não digitou nada não tem o que
     * perder, e pedir confirmação aí seria ruído.
     */
    const baseline = form.start === 'blank' ? null : source

    if (started && pricingPolicyVersionHasContent(form, baseline)) {
      setDiscardOpen(true)
      return
    }

    router.push(policyId === null ? PRICING_POLICY_VERSION_LIST_PATH : pricingPolicyDetailHref(policyId))
  }, [form, policyId, router, source, started])

  const confirmDiscard = useCallback(() => {
    setDiscardOpen(false)
    router.push(policyId === null ? PRICING_POLICY_VERSION_LIST_PATH : pricingPolicyDetailHref(policyId))
  }, [policyId, router])

  /**
   * Envio. A confirmação vem **antes** do `POST` porque criar versão é
   * irreversível (não há `DELETE`) e o número é atribuído pelo servidor.
   */
  const publish = useCallback(async () => {
    setConfirmOpen(false)

    if (savingRef.current) return
    savingRef.current = true

    const build = buildPricingPolicyVersionPayload(form)

    if (build.ok === false || policyId === null) {
      // Defesa: o diálogo só abre com o formulário já validado.
      setFieldErrors(build.ok === false ? build.errors : {})
      savingRef.current = false
      return
    }

    setSubmitted(true)
    setItemsBlockError(null)
    setUnconfirmed(false)
    setFailure(null)
    setFieldErrors({})
    setIsSaving(true)

    try {
      const created = await pricingPolicyService.createVersion(policyId, build.payload)

      if (created === null) {
        // Sem identificação não há destino: falha explícita, nunca redirect.
        setUnconfirmed(true)
        setIsSaving(false)
        savingRef.current = false
        return
      }

      setFlashMessage(created.message ?? PRICING_POLICY_VERSION_SUCCESS)
      // A trava fica fechada: a tela está saindo com a versão criada.
      router.push(pricingPolicyVersionPublishedHref(created.policyId, created.versionNumber))
    } catch (error) {
      const info = describePricingPolicyVersionFailure(error)
      const mapped = versionFieldErrorsFromFailure(info, build.rowIndexes)

      /**
       * `403` no `POST` = permissão revogada no meio da sessão. O card de acesso
       * restrito substitui o formulário; o texto digitado permanece no estado
       * (a tela não some com o trabalho do gestor).
       */
      if (info.isForbidden) setPublishDenied(true)

      setFailure(info)
      setFieldErrors(mapped)
      setItemsBlockError(info.anchors.itemsBlock)
      setIsSaving(false)
      savingRef.current = false
      focusField(firstInvalidFieldKey(mapped), form.items)
    }
  }, [focusField, form, policyId, router])

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (savingRef.current) return

      setSubmitted(true)

      const build = buildPricingPolicyVersionPayload(form)

      if (build.ok === false) {
        // Nada é enviado: o erro de campo aparece antes do `422` do servidor.
        setFieldErrors(build.errors)
        setItemsBlockError(null)
        setFailure(null)
        setUnconfirmed(false)
        focusField(firstInvalidFieldKey(build.errors), form.items)
        return
      }

      setFieldErrors({})
      setConfirmOpen(true)
    },
    [focusField, form],
  )


  if (
    gate === 'loading' ||
    (gate === 'ready' && (sourceState === 'idle' || sourceState === 'loading'))
  ) {
    return (
      <PageSkeleton
        breadcrumb={PRICING_POLICY_VERSION_BREADCRUMB}
        title={PRICING_POLICY_VERSION_TITLE}
        description={PRICING_POLICY_VERSION_SUBTITLE}
        blocks={3}
      />
    )
  }

  const pageHeader = (
    <div className="page-header">
      <div>
        <h1>{PRICING_POLICY_VERSION_TITLE}</h1>
        <p>{PRICING_POLICY_VERSION_SUBTITLE}</p>

        {policyName === null ? null : (
          <p className="form-hint" id="pricing-version-policy">
            {describePricingPolicyVersionHeader(policyName, sourceVersion)}
          </p>
        )}
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="btn btn-secondary"
          id="pricing-version-back"
          onClick={requestExit}
          disabled={isSaving}
        >
          <ArrowLeftIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_VERSION_BACK_LABEL}
        </button>
      </div>
    </div>
  )

  /**
   * Política inexistente, `id` inválido na rota e `403` de leitura têm a **mesma**
   * resposta: o card de "não encontrada" não confirma que a política existe
   * (§8.6). `id` inválido nem chega a virar requisição.
   */
  if (policyId === null || sourceState === 'not-found') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_VERSION_BREADCRUMB} />
        {pageHeader}

        <section
          className="form-card"
          id="pricing-version-not-found"
          aria-labelledby="pricing-version-not-found-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-version-not-found-title">
                {PRICING_POLICY_VERSION_NOT_FOUND_TITLE}
              </h3>
              <p>{PRICING_POLICY_VERSION_NOT_FOUND_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-version-not-found-back"
                onClick={() => router.push(PRICING_POLICY_VERSION_LIST_PATH)}
              >
                <ArrowLeftIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_VERSION_BACK_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  // Falha de leitura das capacidades: a tela fica fechada. Não é "acesso
  // restrito" porque não sabemos a resposta — mas em nenhum caso libera escrita.
  if (gate === 'error') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_VERSION_BREADCRUMB} />
        {pageHeader}

        <section className="form-card" id="pricing-version-gate-error" role="alert">
          <div className="form-card-header">
            <div>
              <h3>{PRICING_POLICY_VERSION_GATE_ERROR_TITLE}</h3>
              <p>{gateError?.message ?? PRICING_POLICY_PERMISSION_CHECK_ERROR}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">{PRICING_POLICY_VERSION_GATE_ERROR_TEXT}</p>

            {gateError?.code ? (
              <p className="form-hint">
                Código: <code>{gateError.code}</code>
              </p>
            ) : null}

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-version-gate-retry"
                onClick={() => void loadPermissions()}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_RETRY_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }


  /**
   * Um único card cobre as três recusas: `403` no portão, `200` sem `update` e
   * `403` no próprio `POST` (revogação no meio da sessão). Em todas o formulário
   * não existe — não é erro de preenchimento.
   */
  if (!canPublish) {
    const restrictedHref =
      policyId === null ? PRICING_POLICY_VERSION_LIST_PATH : pricingPolicyDetailHref(policyId)

    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_VERSION_BREADCRUMB} />
        {pageHeader}

        <section
          className="form-card"
          id="pricing-version-restricted"
          aria-labelledby="pricing-version-restricted-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-version-restricted-title">
                {PRICING_POLICY_VERSION_RESTRICTED_TITLE}
              </h3>
              <p>{PRICING_POLICY_VERSION_RESTRICTED_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">{PRICING_POLICY_VERSION_RESTRICTED_HELP}</p>

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-version-restricted-back"
                onClick={() => router.push(restrictedHref)}
              >
                <ArrowLeftIcon className="bi" aria-hidden="true" />{' '}
                {PRICING_POLICY_VERSION_BACK_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  /**
   * Falha de **leitura** da origem (rede/`5xx`/envelope sem política). Não é
   * "não encontrada" — o servidor não disse isso — e não há como montar a cópia.
   */
  if (sourceState === 'error') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_VERSION_BREADCRUMB} />
        {pageHeader}

        <section className="form-card" id="pricing-version-source-error" role="alert">
          <div className="form-card-header">
            <div>
              <h3>{PRICING_POLICY_VERSION_SOURCE_ERROR_TITLE}</h3>
              <p>{sourceFailure?.message ?? PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">{PRICING_POLICY_VERSION_SOURCE_ERROR_TEXT}</p>

            {sourceFailure?.code ? (
              <p className="form-hint">
                Código: <code>{sourceFailure.code}</code>
              </p>
            ) : null}

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-version-source-retry"
                onClick={() => setAttempt((previous) => previous + 1)}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_RETRY_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  const itemsBlockFieldError =
    fieldErrors['item_markups'] ?? itemsBlockError ?? null


  const defaultMarkupError = fieldErrors.default_markup_percent ?? null
  const defaultMarkupFieldId = DEFAULT_MARKUP_INPUT_ID

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_VERSION_BREADCRUMB} />
      {pageHeader}

      <form id="pricing-version-form" onSubmit={handleSubmit} noValidate>
        {failure !== null ? (
          <div className="alert alert-danger" id="pricing-version-failure" role="alert">
            <div>
              <p>{pricingPolicyVersionFailureText(failure)}</p>

              {failure.code !== null ? (
                <p className="form-hint">
                  Código: <code>{failure.code}</code>
                </p>
              ) : null}

              {/* Chave que a tela não sabe ancorar: aparece, não desaparece. */}
              {failure.anchors.unmapped.length > 0 ? (
                <ul className="form-hint">
                  {failure.anchors.unmapped.map((item) => (
                    <li key={item.key}>
                      <code>{item.key}</code> — {item.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}

        {unconfirmed ? (
          <div className="alert alert-warning" id="pricing-version-unconfirmed" role="alert">
            {PRICING_POLICY_VERSION_UNCONFIRMED_NOTE}
          </div>
        ) : null}

        {submitted && hasFieldErrors ? (
          <div className="alert alert-warning" id="pricing-version-review" role="alert">
            {PRICING_POLICY_CREATE_REVIEW_NOTE}
          </div>
        ) : null}

        {/* §8.6.1 — a alteração é a próxima versão: dito antes de qualquer clique. */}
        <section
          className="form-card"
          id="pricing-version-next"
          aria-labelledby="pricing-version-next-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-version-next-title">{PRICING_POLICY_VERSION_NEXT_SECTION}</h3>
              <p>{PRICING_POLICY_VERSION_NEXT_NOTE}</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${defaultMarkupError !== null ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor={defaultMarkupFieldId}>
                  {PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL} (%)
                </label>

                {/* `type="text"` de propósito: `type="number"` recusaria a vírgula
                    decimal que o backend aceita (`parseMarkupInput` converte). */}
                <input
                  id={defaultMarkupFieldId}
                  className="form-input"
                  type="text"
                  inputMode="decimal"
                  value={form.defaultMarkup}
                  placeholder="Ex.: 35,5"
                  autoComplete="off"
                  disabled={isSaving}
                  aria-invalid={defaultMarkupError !== null ? true : undefined}
                  aria-describedby={`${defaultMarkupFieldId}_hint`}
                  onChange={(event) => updateDefaultMarkup(event.target.value)}
                />

                <span className="form-hint" id={`${defaultMarkupFieldId}_hint`}>
                  {PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT}
                </span>

                {/* `0` não é ausência: a frase é a mesma do detalhe (`P-UX-5`). */}
                <p className="form-hint">{PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE}</p>

                {defaultMarkupError !== null ? (
                  <div className="form-error" id={`${defaultMarkupFieldId}_error`}>
                    {defaultMarkupError}
                  </div>
                ) : null}
              </div>
            </div>

            <p className="form-hint">{PRICING_POLICY_CREATE_FORMULA_NOTE}</p>

            {/* Válida de gravar, incapaz de precificar: avisa **antes** do envio. */}
            {hasNoMarkup ? (
              <div className="alert alert-warning" id="pricing-version-no-markup" role="alert">
                {PRICING_POLICY_VERSION_NO_MARKUP_NOTE}
              </div>
            ) : null}

            {/* Publicar as mesmas regras é permitido: o aviso não bloqueia (`D-UX-04`). */}
            {identical && sourceVersion !== null ? (
              <div className="alert alert-warning" id="pricing-version-identical" role="status">
                {PRICING_POLICY_VERSION_IDENTICAL_NOTE(sourceVersion)}
              </div>
            ) : null}
          </div>
        </section>

        <section
          className="form-card"
          id="pricing-version-start"
          aria-labelledby="pricing-version-start-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-version-start-title">{PRICING_POLICY_VERSION_START_SECTION}</h3>
              <p>{PRICING_POLICY_VERSION_START_NOTE}</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              {source !== null && sourceVersion !== null ? (
                <div className="form-group">
                  <label className="form-check" htmlFor="pricing-version-start-copy">
                    <input
                      id="pricing-version-start-copy"
                      type="radio"
                      name={START_RADIO_NAME}
                      value="copy"
                      checked={form.start === 'copy'}
                      disabled={isSaving}
                      onChange={() => chooseStart('copy')}
                    />

                    <span>
                      <span className="form-check-label">
                        {PRICING_POLICY_VERSION_START_COPY_LABEL(sourceVersion)}
                      </span>
                      <span className="form-check-desc">
                        {PRICING_POLICY_VERSION_START_COPY_DESC(sourceVersion)}
                      </span>
                    </span>
                  </label>

                  <p className="form-hint" id="pricing-version-start-copy-note">
                    {describePricingPolicyVersionSource(source)} —{' '}
                    {PRICING_POLICY_VERSION_START_COPY_NOTE(sourceVersion)}
                  </p>
                </div>
              ) : (
                <div className="form-group">
                  <p className="form-hint" id="pricing-version-start-no-source">
                    {PRICING_POLICY_VERSION_START_NO_SOURCE}
                  </p>
                </div>
              )}

              <div className="form-group">
                <label className="form-check" htmlFor="pricing-version-start-blank">
                  <input
                    id="pricing-version-start-blank"
                    type="radio"
                    name={START_RADIO_NAME}
                    value="blank"
                    checked={form.start === 'blank'}
                    disabled={isSaving}
                    onChange={() => chooseStart('blank')}
                  />

                  <span>
                    <span className="form-check-label">
                      {PRICING_POLICY_VERSION_START_BLANK_LABEL}
                    </span>
                    <span className="form-check-desc">
                      {PRICING_POLICY_VERSION_START_BLANK_DESC}
                    </span>
                  </span>
                </label>

                {source !== null ? (
                  <p className="form-hint" id="pricing-version-start-switch-note">
                    {PRICING_POLICY_VERSION_START_SWITCH_NOTE}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>


        <section
          className="form-card"
          id="pricing-version-items"
          aria-labelledby="pricing-version-items-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-version-items-title">
                {formatPricingPolicyVersionItemsTitle(itemsCount)}{' '}
                <span className="form-hint">{PRICING_POLICY_CREATE_ITEMS_OPTIONAL}</span>
              </h3>
              <p>{PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE}</p>
            </div>
          </div>

          <div className="form-card-body">
            {/* §11.4 — âncora do bloco (`item_markups`/`item_markups.{n}`). */}
            {itemsBlockFieldError !== null ? (
              <div className="alert alert-warning" id="pricing-version-items-error" role="alert">
                {itemsBlockFieldError}
              </div>
            ) : null}

            {itemsUnavailable ? (
              <div className="alert alert-warning" id="pricing-version-catalog-unavailable">
                <div>
                  <p>
                    <strong>{PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE}</strong>
                  </p>
                  <p className="form-hint">{PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT}</p>
                </div>
              </div>
            ) : null}

            {catalogState === 'error' ? (
              <div className="alert alert-danger" id="pricing-version-catalog-error" role="alert">
                <div>
                  <p>{catalogError?.message ?? PRICING_POLICY_CREATE_CATALOG_ERROR}</p>
                  <div className="form-group-actions compact">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      id="pricing-version-catalog-retry"
                      onClick={() => void loadCatalog()}
                    >
                      <ArrowPathIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_RETRY_LABEL}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {catalogState === 'loading' || catalogState === 'idle' ? (
              <p className="form-hint" id="pricing-version-catalog-loading">
                {PRICING_POLICY_CREATE_ITEM_LOADING}
              </p>
            ) : null}

            {catalogState === 'ready' ? (
              <>
                {catalogTruncated ? (
                  <p className="form-hint" id="pricing-version-catalog-truncated">
                    {PRICING_POLICY_CREATE_ITEMS_TRUNCATED}
                  </p>
                ) : null}

                {form.items.length === 0 ? (
                  <p className="form-hint" id="pricing-version-items-empty">
                    {PRICING_POLICY_CREATE_ITEMS_EMPTY_NOTE}
                  </p>
                ) : null}


                {form.items.map((row, index) => {
                  const itemError = fieldErrors[`item_markups.${index}.catalog_item_id`] ?? null
                  const markupError = fieldErrors[`item_markups.${index}.markup_percent`] ?? null
                  const options = itemOptionsForRow(catalogOptions, row, form.items)

                  return (
                    <div
                      className="form-grid"
                      key={row.key}
                      id={`pricing-version-item-${row.key}`}
                      data-row-index={index}
                    >
                      <div className={`form-group${itemError !== null ? ' has-error' : ''}`}>
                        <label className="form-label" htmlFor={itemSelectId(row.key)}>
                          {PRICING_POLICY_CREATE_ITEM_LABEL} <span className="req">*</span>
                        </label>

                        <SearchableSelect
                          id={itemSelectId(row.key)}
                          value={row.catalogItemId}
                          options={options}
                          placeholder={PRICING_POLICY_CREATE_ITEM_PLACEHOLDER}
                          searchPlaceholder={PRICING_POLICY_CREATE_ITEM_SEARCH_PLACEHOLDER}
                          emptyMessage={PRICING_POLICY_CREATE_ITEM_EMPTY}
                          error={itemError !== null}
                          disabled={isSaving}
                          onChange={(value) => updateItemSelection(row.key, value)}
                        />

                        {itemError !== null ? <div className="form-error">{itemError}</div> : null}

                        {/* Item apagado do catálogo: a linha fica visível e explica o bloqueio. */}
                        {row.removedFromCatalog ? (
                          <p className="form-hint" id={`${itemSelectId(row.key)}_removed`}>
                            {PRICING_POLICY_VERSION_REMOVED_ITEM_NOTE}
                          </p>
                        ) : null}
                      </div>

                      <div className={`form-group${markupError !== null ? ' has-error' : ''}`}>
                        <label className="form-label" htmlFor={itemMarkupId(row.key)}>
                          {PRICING_POLICY_CREATE_ITEM_MARKUP_LABEL} (%)
                        </label>

                        <input
                          id={itemMarkupId(row.key)}
                          className="form-input"
                          type="text"
                          inputMode="decimal"
                          value={row.markup}
                          placeholder="Ex.: 35,5"
                          autoComplete="off"
                          disabled={isSaving}
                          aria-invalid={markupError !== null ? true : undefined}
                          onChange={(event) => updateItemMarkup(row.key, event.target.value)}
                        />

                        {markupError !== null ? (
                          <div className="form-error">{markupError}</div>
                        ) : null}

                        <div className="form-group-actions compact">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            id={itemRemoveId(row.key)}
                            onClick={() => removeItemRow(row.key)}
                            disabled={isSaving}
                          >
                            <TrashIcon className="bi" aria-hidden="true" />{' '}
                            {PRICING_POLICY_CREATE_REMOVE_ITEM}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}

                <div className="form-group-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    id="pricing-version-add-item"
                    onClick={addItemRow}
                    disabled={isSaving || itemsUnavailable}
                  >
                    <PlusIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_CREATE_ADD_ITEM}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </section>


        {/* Rodapé: a permanência fica junto das ações, onde a decisão acontece. */}
        <div className="form-footer">
          <p className="form-footer-hint">{PRICING_POLICY_VERSION_PERMANENCE_NOTE}</p>

          <div className="form-footer-actions">
            <button
              type="button"
              className="btn btn-secondary"
              id="pricing-version-cancel"
              onClick={requestExit}
              disabled={isSaving}
            >
              {PRICING_POLICY_VERSION_CANCEL}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              id="pricing-version-submit"
              disabled={isSaving}
              aria-busy={isSaving}
            >
              {isSaving
                ? PRICING_POLICY_VERSION_SUBMIT_BUSY
                : PRICING_POLICY_VERSION_SUBMIT}
            </button>
          </div>
        </div>
      </form>

      <p className="form-hint" id="pricing-version-pricing-note">
        {PRICING_POLICY_CREATE_PRICING_NOTE}
      </p>

      {confirmOpen ? (
        <AlertDialog
          type="warning"
          title={PRICING_POLICY_VERSION_CONFIRM_TITLE}
          message={PRICING_POLICY_VERSION_CONFIRM_TEXT}
          confirmText={PRICING_POLICY_VERSION_CONFIRM}
          cancelText={PRICING_POLICY_VERSION_CONFIRM_CANCEL}
          onConfirm={() => void publish()}
          onClose={() => setConfirmOpen(false)}
        />
      ) : null}

      {discardOpen ? (
        <AlertDialog
          type="warning"
          title={PRICING_POLICY_VERSION_DISCARD_TITLE}
          message={PRICING_POLICY_VERSION_DISCARD_TEXT}
          confirmText={PRICING_POLICY_VERSION_DISCARD_CONFIRM}
          cancelText={PRICING_POLICY_VERSION_DISCARD_CANCEL}
          onConfirm={confirmDiscard}
          onClose={() => setDiscardOpen(false)}
        />
      ) : null}
    </>
  )
}

