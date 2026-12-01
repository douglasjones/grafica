'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeftIcon, ArrowPathIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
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
  PRICING_POLICY_CREATE_BACK_LABEL,
  PRICING_POLICY_CREATE_BREADCRUMB,
  PRICING_POLICY_CREATE_CANCEL,
  PRICING_POLICY_CREATE_CATALOG_ERROR,
  PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT,
  PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE,
  PRICING_POLICY_CREATE_DEFAULT_MARKUP_HINT,
  PRICING_POLICY_CREATE_DEFAULT_MARKUP_LABEL,
  PRICING_POLICY_CREATE_DISCARD_CANCEL,
  PRICING_POLICY_CREATE_DISCARD_CONFIRM,
  PRICING_POLICY_CREATE_DISCARD_TEXT,
  PRICING_POLICY_CREATE_DISCARD_TITLE,
  PRICING_POLICY_CREATE_ERROR,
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
  PRICING_POLICY_CREATE_ITEMS_TITLE,
  PRICING_POLICY_CREATE_ITEMS_TRUNCATED,
  PRICING_POLICY_CREATE_LIST_PATH,
  PRICING_POLICY_CREATE_NAME_DUPLICATE,
  PRICING_POLICY_CREATE_NAME_DUPLICATE_HINT,
  PRICING_POLICY_CREATE_NAME_HINT,
  PRICING_POLICY_CREATE_NAME_LABEL,
  PRICING_POLICY_CREATE_NETWORK_NOTE,
  PRICING_POLICY_CREATE_NO_MARKUP_NOTE,
  PRICING_POLICY_CREATE_PERMANENCE_NOTE,
  PRICING_POLICY_CREATE_POLICY_SECTION,
  PRICING_POLICY_CREATE_PRICING_NOTE,
  PRICING_POLICY_CREATE_REMOVE_ITEM,
  PRICING_POLICY_CREATE_REVIEW_NOTE,
  PRICING_POLICY_CREATE_RESTRICTED_HELP,
  PRICING_POLICY_CREATE_RESTRICTED_TEXT,
  PRICING_POLICY_CREATE_RESTRICTED_TITLE,
  PRICING_POLICY_CREATE_SUBMIT,
  PRICING_POLICY_CREATE_SUBMIT_BUSY,
  PRICING_POLICY_CREATE_SUBTITLE,
  PRICING_POLICY_CREATE_SUCCESS,
  PRICING_POLICY_CREATE_TITLE,
  PRICING_POLICY_CREATE_UNCONFIRMED_NOTE,
  PRICING_POLICY_CREATE_VERSION_NOTE,
  PRICING_POLICY_CREATE_VERSION_SECTION,
  PRICING_POLICY_CREATE_ZERO_MARKUP_NOTE,
  buildPricingPolicyPayload,
  catalogItemsToOptions,
  describePricingPolicyCreateFailure,
  emptyPricingPolicyCreateForm,
  hasPricingPolicyCreateContent,
  itemOptionsForRow,
  mapServerFieldErrorsToRows,
  newPricingPolicyItemRow,
  pricingPolicyCreateHasNoMarkup,
  pricingPolicyDetailHref,
  pricingPolicyNameAlreadyUsed,
  withoutPricingPolicyFieldError,
  type PricingPolicyCatalogItemLike,
  type PricingPolicyCreateFailure,
  type PricingPolicyCreateFieldErrors,
  type PricingPolicyCreateForm,
  type PricingPolicyCreateItemRow,
  type PricingPolicyItemOption,
} from '@/lib/pricingPolicyCreate'
import { catalogItemService } from '@/services/catalogService'
import pricingPolicyService from '@/services/pricingPolicyService'

/** Teto de leitura do catálogo: `per_page` máximo aceito pelo backend é 100. */
const CATALOG_PAGE_SIZE = 100
/** Guarda contra muitas páginas: acima disto a tela avisa que a lista é parcial. */
const CATALOG_MAX_PAGES = 20

const NAME_INPUT_ID = 'pricing_policy_name'
const DEFAULT_MARKUP_INPUT_ID = 'pricing_policy_default_markup'

const itemSelectId = (key: string): string => `pricing_policy_item_${key}_catalog_item`
const itemMarkupId = (key: string): string => `pricing_policy_item_${key}_markup`
const itemRemoveId = (key: string): string => `pricing_policy_item_${key}_remove`

const ITEM_FIELD_ANCHOR = /^item_markups\.(\d+)\.(catalog_item_id|markup_percent)$/

type GateState = 'loading' | 'ready' | 'restricted' | 'error'
type CatalogState = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error'

/**
 * Lê do catálogo **todas as páginas** até o teto. Item inativo entra: o contrato
 * aceita qualquer item da empresa (`assertItemsBelongToCompany` só exige
 * pertença) e esconder o inativo inventaria uma restrição que não existe.
 *
 * `truncated` existe para a tela não fingir cobertura completa quando o teto é
 * atingido — melhor dizer que a lista é parcial do que deixar o gestor concluir
 * que um item não existe.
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
 * servidor **já reancoradas** para o índice da linha (`mapServerFieldErrorsToRows`);
 * aqui só resta traduzir índice em `id` de DOM.
 */
const domIdForFieldKey = (
  key: string,
  rows: ReadonlyArray<PricingPolicyCreateItemRow>,
): string | null => {
  if (key === 'name') return NAME_INPUT_ID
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

  if (keys.includes('name')) return 'name'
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
 * `CB1-E15` — criação da **política de precificação com a versão 1**
 * (SPEC GRAF-COM-B2-DEV-03, `GRAF-COM-B2-UX-01` §8.5).
 *
 * ## Um ato, três chaves
 *
 * `StorePricingPolicyRequest` herda a versão: criar a política **é** criar a
 * versão 1, na mesma transação (§6.3.1). O corpo tem exatamente `name`,
 * `default_markup_percent` e `item_markups` — nada de `company_id`
 * (`company.context`), `pricing_policy_id` (rota), `version`/`policy_hash`
 * (servidor) nem `created_by` (§11.2). Não existe "salvar rascunho": ou nascem
 * as duas, ou nada é gravado (`L-UX-03`).
 *
 * ## Portões, nesta ordem
 *
 * 1. **Acesso** (`E12`) — `GET /permissions`. `403` **é** o estado restrito
 *    (§8.2); `200` com `view: false` cai no mesmo card em vez de provocar um
 *    `403` previsível; falha de rede/`5xx` é **falha fechada**, porque oferecer
 *    o formulário seria oferecer uma escrita que pode ser recusada.
 * 2. **Capacidade** — `create` falso não é erro, é o estado: o formulário não
 *    aparece e o card diz qual permissão falta. Um `403` **no `POST`**
 *    (revogação no meio da sessão) leva ao mesmo card.
 * 3. **Catálogo** (`commercial.catalog,view`) — o seletor de item **consome** o
 *    catálogo (`L-UX-07`); sem acesso, o bloco de overrides fica indisponível e
 *    a política ainda é criável com markup padrão.
 *
 * ## O que a tela não faz
 *
 * - **não** calcula preço nem mostra prévia monetária (`I-1`, `P-B1-18`);
 * - **não** arredonda markup: a 5ª casa é recusada no campo, como no servidor;
 * - **não** trata `0` como ausência: vazio é `null`, `0` é vender pelo custo;
 * - **não** redireciona sem identificação: `201` sem `policy.id`/`version.version`
 *   é falha, nunca sucesso otimista.
 *
 * O sucesso deixa a confirmação em `flashMessage` e navega para o detalhe
 * (`E14`) com `?version=<número>` — o padrão de `usuarios`/`ESTAB-01`, sem
 * `setTimeout`.
 */
export default function NewPricingPolicyPage() {
  const router = useRouter()

  const [gate, setGate] = useState<GateState>('loading')
  const [permissions, setPermissions] = useState<PricingPolicyPermissions>(
    emptyPricingPolicyPermissions,
  )
  const [gateError, setGateError] = useState<PricingPolicyErrorInfo | null>(null)
  /** `403` no `POST`: permissão revogada depois do portão — o estado é o card. */
  const [createDenied, setCreateDenied] = useState(false)

  const [catalogState, setCatalogState] = useState<CatalogState>('idle')
  const [catalogItems, setCatalogItems] = useState<PricingPolicyCatalogItemLike[]>([])
  const [catalogTruncated, setCatalogTruncated] = useState(false)
  const [catalogError, setCatalogError] = useState<PricingPolicyErrorInfo | null>(null)
  const [existingNames, setExistingNames] = useState<string[]>([])

  const [form, setForm] = useState<PricingPolicyCreateForm>(emptyPricingPolicyCreateForm)
  const [fieldErrors, setFieldErrors] = useState<PricingPolicyCreateFieldErrors>({})
  const [itemsBlockError, setItemsBlockError] = useState<string | null>(null)
  const [failure, setFailure] = useState<PricingPolicyCreateFailure | null>(null)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)

  /**
   * Guarda de duplo envio em `ref`: o `state` só vale no próximo render e dois
   * cliques no mesmo quadro criariam **duas** políticas (a criação não é
   * idempotente). No sucesso a trava **não** é liberada: a tela está saindo.
   */
  const savingRef = useRef(false)
  const pendingFocusRef = useRef<string | null>(null)

  const loadPermissions = useCallback(async () => {
    setGate('loading')
    setGateError(null)

    try {
      const result = await pricingPolicyService.permissions()

      setPermissions(result)
      setGate(result.view ? 'ready' : 'restricted')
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
        // Sem `commercial.catalog,view` não há seletor — e a política continua
        // criável com markup padrão (o catálogo não é requisito da escrita).
        setCatalogItems([])
        setCatalogState('unavailable')
        return
      }

      setCatalogError(info)
      setCatalogState('error')
    }
  }, [])

  /**
   * Nome repetido é **aviso**, não bloqueio (`name` não tem `unique`): a falha
   * desta leitura custa só o aviso, então ela é silenciosa e não derruba a tela.
   */
  const loadExistingNames = useCallback(async () => {
    try {
      const policies = await pricingPolicyService.list()

      setExistingNames(policies.map((policy) => policy.name))
    } catch {
      setExistingNames([])
    }
  }, [])

  useEffect(() => {
    void loadPermissions()
  }, [loadPermissions])

  useEffect(() => {
    if (gate !== 'ready') return

    void loadCatalog()
    void loadExistingNames()
  }, [gate, loadCatalog, loadExistingNames])

  /** Contador de pedidos de foco: reexecuta o efeito mesmo sem erro novo. */
  const [focusTick, setFocusTick] = useState(0)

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

  const catalogOptions = useMemo<PricingPolicyItemOption[]>(
    () => catalogItemsToOptions(catalogItems),
    [catalogItems],
  )

  const canCreate = gate === 'ready' && permissions.create && !createDenied
  const nameDuplicate = pricingPolicyNameAlreadyUsed(form.name, existingNames)
  const hasNoMarkup = pricingPolicyCreateHasNoMarkup(form)
  const hasFieldErrors = Object.keys(fieldErrors).length > 0
  const itemsUnavailable = catalogState === 'unavailable'

  /**
   * Move o foco para o primeiro campo inválido. O incremento de `focusTick` é o
   * gatilho do efeito acima — necessário mesmo quando o texto do erro não mudou
   * entre dois envios.
   */
  const focusField = useCallback(
    (key: string | null, rows: ReadonlyArray<PricingPolicyCreateItemRow>) => {
      if (key === null) return

      const id = domIdForFieldKey(key, rows)
      if (id === null) return

      pendingFocusRef.current = id
      setFocusTick((previous) => previous + 1)
    },
    [],
  )

  const updateName = useCallback((value: string) => {
    setForm((previous) => ({ ...previous, name: value }))
    setFieldErrors((previous) => withoutPricingPolicyFieldError(previous, 'name'))
  }, [])

  const updateDefaultMarkup = useCallback((value: string) => {
    setForm((previous) => ({ ...previous, defaultMarkup: value }))
    setFieldErrors((previous) => withoutPricingPolicyFieldError(previous, 'default_markup_percent'))
  }, [])

  const addItemRow = useCallback(() => {
    const row = newPricingPolicyItemRow()

    setForm((previous) => ({ ...previous, items: [...previous.items, row] }))
    // O seletor da linha nova recebe o foco: a próxima tecla já é a escolha.
    pendingFocusRef.current = itemSelectId(row.key)
    setFocusTick((previous) => previous + 1)
  }, [])

  const removeItemRow = useCallback((key: string) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((row) => row.key !== key),
    }))
    setFieldErrors((previous) => withoutItemRowErrors(previous))
  }, [])

  /**
   * O `SearchableSelect` devolve só o `value`: rótulo e resumo são recuperados
   * da lista **daquela** linha, que já inclui o item escolhido mesmo quando ele
   * sai da busca atual (`itemOptionsForRow`).
   */
  const updateItemSelection = useCallback(
    (key: string, value: number | null) => {
      const row = form.items.find((candidate) => candidate.key === key)
      if (row === undefined) return

      const option =
        value === null
          ? null
          : itemOptionsForRow(catalogOptions, row, form.items).find(
              (candidate) => candidate.value === value,
            ) ?? null

      setForm((previous) => ({
        ...previous,
        items: previous.items.map((candidate) =>
          candidate.key === key
            ? {
                ...candidate,
                catalogItemId: option?.value ?? null,
                label: option?.label ?? null,
                description: option?.description ?? null,
              }
            : candidate,
        ),
      }))

      const index = form.items.findIndex((candidate) => candidate.key === key)
      if (index >= 0) {
        setFieldErrors((previous) =>
          withoutPricingPolicyFieldError(previous, `item_markups.${index}.catalog_item_id`),
        )
      }
    },
    [catalogOptions, form.items],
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

  /** Saída com conteúdo preenchido pede confirmação — o ato não tem rascunho. */
  const requestExit = useCallback(() => {
    if (isSaving) return

    if (hasPricingPolicyCreateContent(form)) {
      setDiscardOpen(true)
      return
    }

    router.push(PRICING_POLICY_CREATE_LIST_PATH)
  }, [form, isSaving, router])

  const confirmDiscard = useCallback(() => {
    setDiscardOpen(false)
    router.push(PRICING_POLICY_CREATE_LIST_PATH)
  }, [router])

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (savingRef.current) return
      savingRef.current = true

      setSubmitted(true)
      setItemsBlockError(null)
      setUnconfirmed(false)

      const build = buildPricingPolicyPayload(form)

      if (build.ok === false) {
        // Nada é enviado: o erro de campo aparece antes do `422` do servidor.
        setFieldErrors(build.errors)
        setFailure(null)
        savingRef.current = false
        focusField(firstInvalidFieldKey(build.errors), form.items)
        return
      }

      setFieldErrors({})
      setFailure(null)
      setIsSaving(true)

      try {
        const created = await pricingPolicyService.create(build.payload)

        if (created === null) {
          // Sem identificação não há destino: falha explícita, nunca redirect.
          setUnconfirmed(true)
          setIsSaving(false)
          savingRef.current = false
          return
        }

        setFlashMessage(created.message ?? PRICING_POLICY_CREATE_SUCCESS)
        // `savingRef` continua travado: a tela está saindo e um segundo clique
        // criaria outra política (a criação não é idempotente).
        router.push(pricingPolicyDetailHref(created.policyId, created.versionNumber))
      } catch (error) {
        const info = describePricingPolicyCreateFailure(error)
        const mapped = mapServerFieldErrorsToRows(info.anchors.fields, build.rowIndexes)

        if (info.isForbidden) setCreateDenied(true)

        setFailure(info)
        setFieldErrors(mapped)
        setItemsBlockError(info.anchors.itemsBlock)
        setIsSaving(false)
        savingRef.current = false
        focusField(firstInvalidFieldKey(mapped), form.items)
      }
    },
    [focusField, form, router],
  )

  if (gate === 'loading') {
    return (
      <PageSkeleton
        breadcrumb={PRICING_POLICY_CREATE_BREADCRUMB}
        title={PRICING_POLICY_CREATE_TITLE}
        description={PRICING_POLICY_CREATE_SUBTITLE}
        blocks={3}
      />
    )
  }

  const pageHeader = (
    <div className="page-header">
      <div>
        <h1>{PRICING_POLICY_CREATE_TITLE}</h1>
        <p>{PRICING_POLICY_CREATE_SUBTITLE}</p>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="btn btn-secondary"
          id="pricing-create-back"
          onClick={requestExit}
          disabled={isSaving}
        >
          <ArrowLeftIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_CREATE_BACK_LABEL}
        </button>
      </div>
    </div>
  )

  // Falha de leitura das capacidades: a tela fica fechada. Não é "acesso
  // restrito" porque não sabemos a resposta — mas em nenhum caso libera escrita.
  if (gate === 'error') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_CREATE_BREADCRUMB} />
        {pageHeader}

        <section className="form-card" id="pricing-create-gate-error" role="alert">
          <div className="form-card-header">
            <div>
              <h3>Permissões não verificadas</h3>
              <p>{gateError?.message ?? PRICING_POLICY_PERMISSION_CHECK_ERROR}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">
              A tela não assume acesso liberado: enquanto as permissões não puderem ser
              lidas, o formulário não é exibido e nada é gravado.
            </p>

            {gateError?.code ? (
              <p className="form-hint">
                Código: <code>{gateError.code}</code>
              </p>
            ) : null}

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-create-gate-retry"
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
   * Um único card cobre os três modos de recusa: `403` no portão, `view` sem
   * `create` e `403` no próprio `POST` (revogação no meio da sessão). Em todos
   * eles o formulário não existe — não é erro de preenchimento.
   */
  if (!canCreate) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_CREATE_BREADCRUMB} />
        {pageHeader}

        <section
          className="form-card"
          id="pricing-create-restricted"
          aria-labelledby="pricing-create-restricted-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-create-restricted-title">
                {PRICING_POLICY_CREATE_RESTRICTED_TITLE}
              </h3>
              <p>{PRICING_POLICY_CREATE_RESTRICTED_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">{PRICING_POLICY_CREATE_RESTRICTED_HELP}</p>

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-create-restricted-back"
                onClick={() => router.push(PRICING_POLICY_CREATE_LIST_PATH)}
              >
                {PRICING_POLICY_CREATE_BACK_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  const nameError = fieldErrors.name ?? null
  const defaultMarkupError = fieldErrors.default_markup_percent ?? null
  const nameFieldId = NAME_INPUT_ID
  const defaultMarkupFieldId = DEFAULT_MARKUP_INPUT_ID

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_CREATE_BREADCRUMB} />
      {pageHeader}

      <form id="pricing-create-form" onSubmit={handleSubmit} noValidate>
        {failure !== null ? (
          <div className="alert alert-danger" id="pricing-create-failure" role="alert">
            <div>
              <p>{failure.message}</p>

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

              {failure.isNetworkError ? (
                <p className="form-hint">{PRICING_POLICY_CREATE_NETWORK_NOTE}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {unconfirmed ? (
          <div className="alert alert-warning" id="pricing-create-unconfirmed" role="alert">
            {PRICING_POLICY_CREATE_UNCONFIRMED_NOTE}
          </div>
        ) : null}

        {submitted && hasFieldErrors ? (
          <div className="alert alert-warning" id="pricing-create-review" role="alert">
            {PRICING_POLICY_CREATE_REVIEW_NOTE}
          </div>
        ) : null}

        <section
          className="form-card"
          id="pricing-create-policy"
          aria-labelledby="pricing-create-policy-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-create-policy-title">{PRICING_POLICY_CREATE_POLICY_SECTION}</h3>
              <p>{PRICING_POLICY_CREATE_NAME_HINT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${nameError !== null ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor={nameFieldId}>
                  {PRICING_POLICY_CREATE_NAME_LABEL} <span className="req">*</span>
                </label>

                <input
                  id={nameFieldId}
                  className="form-input"
                  type="text"
                  value={form.name}
                  maxLength={120}
                  placeholder="Ex.: Tabela 2026 — linha gráfica"
                  autoComplete="off"
                  disabled={isSaving}
                  aria-invalid={nameError !== null ? true : undefined}
                  aria-describedby={
                    nameError !== null
                      ? `${nameFieldId}_error`
                      : nameDuplicate
                        ? `${nameFieldId}_duplicate`
                        : undefined
                  }
                  onChange={(event) => updateName(event.target.value)}
                />

                {nameError !== null ? (
                  <div className="form-error" id={`${nameFieldId}_error`}>
                    {nameError}
                  </div>
                ) : null}

                {/* Nome repetido é aviso: `name` não tem `unique` no schema. */}
                {nameDuplicate && nameError === null ? (
                  <p className="form-hint" id={`${nameFieldId}_duplicate`}>
                    {PRICING_POLICY_CREATE_NAME_DUPLICATE} {PRICING_POLICY_CREATE_NAME_DUPLICATE_HINT}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section
          className="form-card"
          id="pricing-create-version"
          aria-labelledby="pricing-create-version-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-create-version-title">{PRICING_POLICY_CREATE_VERSION_SECTION}</h3>
              <p>{PRICING_POLICY_CREATE_VERSION_NOTE}</p>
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
              <div className="alert alert-warning" id="pricing-create-no-markup" role="alert">
                {PRICING_POLICY_CREATE_NO_MARKUP_NOTE}
              </div>
            ) : null}
          </div>
        </section>

        <section
          className="form-card"
          id="pricing-create-items"
          aria-labelledby="pricing-create-items-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-create-items-title">
                {PRICING_POLICY_CREATE_ITEMS_TITLE}{' '}
                <span className="form-hint">{PRICING_POLICY_CREATE_ITEMS_OPTIONAL}</span>
              </h3>
              <p>{PRICING_POLICY_CREATE_ITEMS_COVERAGE_NOTE}</p>
            </div>
          </div>

          <div className="form-card-body">
            {/* §11.4 — âncora do bloco (`item_markups`/`item_markups.{n}`). */}
            {itemsBlockError !== null ? (
              <div className="alert alert-warning" id="pricing-create-items-error" role="alert">
                {itemsBlockError}
              </div>
            ) : null}

            {catalogState === 'unavailable' ? (
              <div className="alert alert-warning" id="pricing-create-catalog-unavailable">
                <div>
                  <p>
                    <strong>{PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TITLE}</strong>
                  </p>
                  <p className="form-hint">{PRICING_POLICY_CREATE_CATALOG_UNAVAILABLE_TEXT}</p>
                </div>
              </div>
            ) : null}

            {catalogState === 'error' ? (
              <div className="alert alert-danger" id="pricing-create-catalog-error" role="alert">
                <div>
                  <p>{catalogError?.message ?? PRICING_POLICY_CREATE_CATALOG_ERROR}</p>
                  <div className="form-group-actions compact">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      id="pricing-create-catalog-retry"
                      onClick={() => void loadCatalog()}
                    >
                      <ArrowPathIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_RETRY_LABEL}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {catalogState === 'loading' || catalogState === 'idle' ? (
              <p className="form-hint" id="pricing-create-catalog-loading">
                {PRICING_POLICY_CREATE_ITEM_LOADING}
              </p>
            ) : null}

            {catalogState === 'ready' ? (
              <>
                {catalogTruncated ? (
                  <p className="form-hint" id="pricing-create-catalog-truncated">
                    {PRICING_POLICY_CREATE_ITEMS_TRUNCATED}
                  </p>
                ) : null}

                {form.items.length === 0 ? (
                  <p className="form-hint" id="pricing-create-items-empty">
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
                      id={`pricing-create-item-${row.key}`}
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

                        {itemError !== null ? (
                          <div className="form-error">{itemError}</div>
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
                    id="pricing-create-add-item"
                    onClick={addItemRow}
                    disabled={isSaving}
                  >
                    <PlusIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_CREATE_ADD_ITEM}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </section>

        {/* Rodapé: `form-footer` com o aviso de permanência e as ações. */}
        <div className="form-footer">
          <p className="form-footer-hint">{PRICING_POLICY_CREATE_PERMANENCE_NOTE}</p>

          <div className="form-footer-actions">
            <button
              type="button"
              className="btn btn-secondary"
              id="pricing-create-cancel"
              onClick={requestExit}
              disabled={isSaving}
            >
              {PRICING_POLICY_CREATE_CANCEL}
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              id="pricing-create-submit"
              disabled={isSaving}
              aria-busy={isSaving}
            >
              {isSaving ? PRICING_POLICY_CREATE_SUBMIT_BUSY : PRICING_POLICY_CREATE_SUBMIT}
            </button>
          </div>
        </div>
      </form>

      <p className="form-hint" id="pricing-create-pricing-note">
        {PRICING_POLICY_CREATE_PRICING_NOTE}
      </p>

      {discardOpen ? (
        <AlertDialog
          type="warning"
          title={PRICING_POLICY_CREATE_DISCARD_TITLE}
          message={PRICING_POLICY_CREATE_DISCARD_TEXT}
          confirmText={PRICING_POLICY_CREATE_DISCARD_CONFIRM}
          cancelText={PRICING_POLICY_CREATE_DISCARD_CANCEL}
          onConfirm={confirmDiscard}
          onClose={() => setDiscardOpen(false)}
        />
      ) : null}
    </>
  )
}
