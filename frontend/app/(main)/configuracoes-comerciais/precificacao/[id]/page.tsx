'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ClipboardDocumentIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'
import { consumeFlashMessage } from '@/lib/flashMessage'
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar'
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid'
import PageSkeleton from '@/components/ui/PageSkeleton'
import {
  PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE,
  PRICING_POLICY_DETAIL_BACK_LABEL,
  PRICING_POLICY_DETAIL_BREADCRUMB,
  PRICING_POLICY_DETAIL_CONTENT_TITLE,
  PRICING_POLICY_DETAIL_COPY_FAILED,
  PRICING_POLICY_DETAIL_COPY_HASH_LABEL,
  PRICING_POLICY_DETAIL_COPY_OK,
  PRICING_POLICY_DETAIL_CURRENT_MARKER,
  PRICING_POLICY_DETAIL_DEFAULT_MARKUP_LABEL,
  PRICING_POLICY_DETAIL_ERROR,
  PRICING_POLICY_DETAIL_FALLBACK_TITLE,
  PRICING_POLICY_DETAIL_HASH_LABEL,
  PRICING_POLICY_DETAIL_HASH_NOTE,
  PRICING_POLICY_DETAIL_IDENTIFICATION_TITLE,
  PRICING_POLICY_DETAIL_IMMUTABILITY_NOTE,
  PRICING_POLICY_DETAIL_INTERNAL_ID_LABEL,
  PRICING_POLICY_DETAIL_INTERNAL_ID_NOTE,
  PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS,
  PRICING_POLICY_DETAIL_ITEMS_WITH_MARKUP_LABEL,
  PRICING_POLICY_DETAIL_LATEST_MARKER,
  PRICING_POLICY_DETAIL_LATEST_VERSION_LABEL,
  PRICING_POLICY_DETAIL_LOADING_DESCRIPTION,
  PRICING_POLICY_DETAIL_NAME_LABEL,
  PRICING_POLICY_DETAIL_NO_VERSIONS,
  PRICING_POLICY_DETAIL_OPEN_LATEST_LABEL,
  PRICING_POLICY_DETAIL_POLICY_CREATED_LABEL,
  PRICING_POLICY_DETAIL_PUBLISHED_AT_LABEL,
  PRICING_POLICY_DETAIL_PUBLISHED_TITLE,
  PRICING_POLICY_DETAIL_REFRESH_LABEL,
  PRICING_POLICY_DETAIL_REMOVED_ITEM,
  PRICING_POLICY_DETAIL_RETRY_LABEL,
  PRICING_POLICY_DETAIL_SELECTION_NOTE,
  PRICING_POLICY_DETAIL_UNAVAILABLE_DESCRIPTION,
  PRICING_POLICY_DETAIL_UPDATING,
  PRICING_POLICY_DETAIL_VERSIONS_COUNT_LABEL,
  PRICING_POLICY_DETAIL_VERSIONS_NOTE,
  PRICING_POLICY_DETAIL_VERSIONS_TITLE,
  PRICING_POLICY_DETAIL_ZERO_MARKUP_NOTE,
  blocksWholePage,
  describePricingPolicyDetailError,
  formatPricingPolicyHashShort,
  formatPricingPolicyItemMarkupsTitle,
  formatPricingPolicyItemMarkup,
  formatPricingPolicyRemovedItem,
  formatPricingPolicyVersionOption,
  formatPricingPolicyVersionsCount,
  keepsVersionHistoryVisible,
  pricingPolicyCoverage,
  pricingPolicyDetailFailureCopy,
  pricingPolicyMarkupIsZero,
  pricingPolicyVersionCompleteness,
  pricingPolicyVersionStatusNote,
  sortPricingPolicyVersionsDescending,
  type PricingPolicyDetail,
  type PricingPolicyDetailFailure,
  type PricingPolicyItemMarkup,
} from '@/lib/pricingPolicyDetail'
import {
  PRICING_POLICY_EMPTY_VALUE,
  formatPricingPolicyDate,
  formatPricingPolicyDateTime,
  formatPricingPolicyMarkup,
  formatPricingPolicyVersion,
  type PricingPolicyErrorInfo,
} from '@/lib/pricingPolicy'
import {
  PRICING_POLICY_VERSION_NEW_LABEL,
  PRICING_POLICY_VERSION_PANEL_NOTE,
  PRICING_POLICY_VERSION_READONLY_NOTE,
  pricingPolicyVersionHref,
} from '@/lib/pricingPolicyVersion'
import pricingPolicyService from '@/services/pricingPolicyService'

/** Caminho-base da listagem: destino do retorno e da troca de versão. */
const PRICING_POLICY_LIST_PATH = '/configuracoes-comerciais/precificacao'

type DetailState = 'loading' | 'ready' | 'error'

function PricingPolicyDetailContent() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()

  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id

  /**
   * `id` inválido na rota não vira requisição: não existe política com id não
   * numérico, e perguntar ao servidor só produziria `404` de rota. A tela mostra
   * o mesmo "não encontrada" de §8.6 — sem revelar existência (o texto e o
   * comportamento são idênticos aos de um id bem formado que não existe).
   */
  const policyId = useMemo(() => {
    const parsed = Number(rawId)

    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }, [rawId])

  const versionParam = searchParams?.get('version') ?? null

  const [detail, setDetail] = useState<PricingPolicyDetail | null>(null)
  /*
   * Política cuja versão já está em tela. Serve para decidir a **segunda
   * leitura** de um deep link com versão inexistente: se a política já foi
   * carregada, o histórico está em tela e nada mais precisa ser buscado.
   */
  const loadedPolicyIdRef = useRef<number | null>(null)
  const [state, setState] = useState<DetailState>('loading')
  const [failure, setFailure] = useState<PricingPolicyDetailFailure | null>(null)
  const [errorInfo, setErrorInfo] = useState<PricingPolicyErrorInfo | null>(null)
  const [attempt, setAttempt] = useState(0)
  /**
   * Permissão de escrita (`commercial.pricing_policies,update`) lida no detalhe:
   * a ação "Nova versão" (`CB1-E16`) só aparece para quem pode concluí-la, e a
   * recusa vira **nota de leitura** em vez de um botão que morre na tela vizinha.
   * Falha de leitura também não oferece a ação: nada aqui decide escrita — a tela
   * de criação repete o portão —, mas um link que sempre recusa seria promessa
   * vazia (`CA-UX-12`).
   */
  const [versionAccess, setVersionAccess] = useState<'unknown' | 'allowed' | 'denied'>('unknown')
  const [switching, setSwitching] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'failed'>('idle')
  /*
   * Aviso de retorno de outra tela. A criação (`CB1-E15`) grava a confirmação e
   * navega para cá: sem este consumo, o texto ficaria em `sessionStorage` e
   * apareceria numa tela futura qualquer. Consumo único, tolerante ao
   * `StrictMode` (a segunda leitura devolve `null`).
   */
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    const message = consumeFlashMessage()

    if (message) setSuccessMessage((previous) => previous ?? message)
  }, [])

  /*
   * Leitura própria da permissão de escrita. Falha aqui não derruba a tela: o
   * detalhe é `view`, e o pior caso é **não** oferecer a ação (§8.6).
   */
  useEffect(() => {
    let active = true

    pricingPolicyService
      .permissions()
      .then((result) => {
        if (!active) return

        setVersionAccess(result.update ? 'allowed' : 'denied')
      })
      .catch(() => {
        if (!active) return

        setVersionAccess('denied')
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (policyId === null) {
      setDetail(null)
      setFailure('policy-not-found')
      setErrorInfo(null)
      setState('error')
      setSwitching(false)

      return undefined
    }

    let active = true

    // Primeira carga: esqueleto da página. Recarga e troca de versão partem de
    // conteúdo já em tela e não devolvem a tela ao esqueleto (`L-UX-02`).
    setState((previous) => (previous === 'ready' ? previous : 'loading'))

    pricingPolicyService
      .detail(policyId, versionParam)
      .then((payload) => {
        if (!active) return

        if (payload === null) {
          // `200` sem política identificável é falha de leitura, nunca política
          // vazia: não existe política "em branco" no contrato (§5.7).
          setFailure('other')
          setErrorInfo({
            status: null,
            code: null,
            message: PRICING_POLICY_DETAIL_ERROR,
            isForbidden: false,
            isNotFound: false,
            errorFields: [],
          })
          setState('error')

          return
        }

        setDetail(payload)
        loadedPolicyIdRef.current = payload.policy.id
        setFailure(null)
        setErrorInfo(null)
        setState('ready')
      })
      .catch(async (error: unknown) => {
        if (!active) return

        const described = describePricingPolicyDetailError(error)

        /*
         * Deep link para uma versão inexistente (`?version=9`) responde `404`
         * **de versão**, mas a política e o histórico existem. Sem uma segunda
         * leitura, a tela cheia diria “a política não existe” — falso, e pior
         * que o defeito (§8.4: o histórico não é aproximado, mas também não
         * desaparece). A requisição sem `version` traz política + histórico; o
         * aviso de versão continua sendo o que manda, e `versionFailure` mantém
         * o conteúdo da versão fora de tela.
         */
        if (
          keepsVersionHistoryVisible(described.failure)
          && loadedPolicyIdRef.current !== policyId
        ) {
          const fallback = await pricingPolicyService
            .detail(policyId, null)
            .catch(() => null)

          if (!active) return

          if (fallback !== null) {
            loadedPolicyIdRef.current = fallback.policy.id
            setDetail(fallback)
          }
        }

        if (!active) return

        setFailure(described.failure)
        setErrorInfo(described.info)
        setState('error')
      })
      .finally(() => {
        if (active) setSwitching(false)
      })

    return () => {
      active = false
    }
  }, [policyId, versionParam, attempt])

  const reload = useCallback(() => {
    setCopyState('idle')
    setAttempt((current) => current + 1)
  }, [])

  /**
   * Seleção de versão: **só** `?version=N` (§8.4.1).
   *
   * O número sequencial vai para a URL — recarregar mantém a versão e o link é
   * compartilhável — e a URL é a única fonte da chamada: um `GET` por troca.
   * Clicar na versão já exibida não dispara nada.
   */
  const selectVersion = useCallback(
    (versionNumber: number) => {
      if (versionParam !== null && versionParam === String(versionNumber)) return

      setSwitching(true)
      setFailure(null)
      setErrorInfo(null)
      setCopyState('idle')
      router.replace(
        `${PRICING_POLICY_LIST_PATH}/${policyId}?version=${versionNumber}`,
        { scroll: false },
      )
    },
    [policyId, router, versionParam],
  )

  /** Saída do estado de versão inexistente/inválida sem perder a política. */
  const openLatest = useCallback(() => {
    if (policyId === null) return

    setSwitching(true)
    setFailure(null)
    setErrorInfo(null)
    setCopyState('idle')
    router.replace(`${PRICING_POLICY_LIST_PATH}/${policyId}`, { scroll: false })
  }, [policyId, router])

  const copyHash = useCallback(async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash)
      setCopyState('ok')
    } catch {
      setCopyState('failed')
    }
  }, [])

  // -------------------------------------------------------------------------
  // Derivados — leitura do envelope, nenhum recálculo de markup
  // -------------------------------------------------------------------------

  /** Histórico do mais novo para o mais antigo; a API entrega crescente. */
  const versions = useMemo(
    () => sortPricingPolicyVersionsDescending(detail?.versions ?? []),
    [detail],
  )

  const shownVersion = detail?.version ?? null
  const latestVersion = versions.length > 0 ? versions[0] : null
  const latestVersionId = versions.length > 0 ? versions[0].id : null
  const coverage = pricingPolicyCoverage(shownVersion)
  const versionStatus = pricingPolicyVersionCompleteness(shownVersion)

  /**
   * Falha **da versão**, não da política: o histórico continua em tela e o
   * usuário escolhe outra versão dali (§8.4).
   *
   * Toda falha que não bloqueia a página inteira é falha da leitura da versão
   * — inclusive rede/`500` —, logo o bloco de conteúdo fica fora: exibir a
   * versão anterior sob um aviso de erro seria rotular dado antigo como atual.
   */
  const versionFailure = failure !== null && !blocksWholePage(failure)

  const failureCopy =
    failure === null ? null : pricingPolicyDetailFailureCopy(failure, errorInfo)
  const historyVisible = failure === null || keepsVersionHistoryVisible(failure)

  const itemMarkupColumns = useMemo<Array<DataGridColumn<PricingPolicyItemMarkup>>>(
    () => [
      {
        key: 'item',
        header: PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS.item,
        sortable: true,
        accessor: (row) => row.catalog_item?.name ?? '',
        render: (row) =>
          row.catalog_item === null ? (
            <span title={PRICING_POLICY_DETAIL_REMOVED_ITEM}>
              {formatPricingPolicyRemovedItem(row.catalog_item_id)}
            </span>
          ) : (
            <strong>{row.catalog_item.name}</strong>
          ),
      },
      {
        key: 'code',
        header: PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS.code,
        sortable: true,
        accessor: (row) => row.catalog_item?.code ?? '',
        render: (row) => <span>{row.catalog_item?.code ?? PRICING_POLICY_EMPTY_VALUE}</span>,
      },
      {
        key: 'markup',
        header: PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS.markup,
        align: 'right',
        sortable: true,
        accessor: (row) => row.markup_percent ?? null,
        render: (row) => (
          <span
            title={
              pricingPolicyMarkupIsZero(row.markup_percent)
                ? PRICING_POLICY_DETAIL_ZERO_MARKUP_NOTE
                : undefined
            }
          >
            {formatPricingPolicyItemMarkup(row.markup_percent)}
          </span>
        ),
      },
    ],
    [],
  )


  // -------------------------------------------------------------------------
  // Estados que ocupam a página inteira
  // -------------------------------------------------------------------------

  const backLink = (
    <Link
      href={PRICING_POLICY_LIST_PATH}
      className="btn btn-secondary"
      id="pricing-detail-back"
    >
      <ArrowLeftIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_DETAIL_BACK_LABEL}
    </Link>
  )

  /*
   * Confirmação vinda de outra tela (`CB1-E15`): o aviso pertence à **ação**
   * (política criada), não à leitura desta página, por isso acompanha tanto o
   * estado de erro quanto o de conteúdo pronto. Renderizado uma única vez.
   */
  const flashBanner =
    successMessage !== null ? (
      <div className="alert alert-success" id="pricing-detail-flash" role="status">
        {successMessage}
      </div>
    ) : null

  if (state === 'loading' && detail === null) {
    return (
      <PageSkeleton
        breadcrumb={PRICING_POLICY_DETAIL_BREADCRUMB}
        title={PRICING_POLICY_DETAIL_FALLBACK_TITLE}
        description={PRICING_POLICY_DETAIL_LOADING_DESCRIPTION}
        blocks={4}
      />
    )
  }

  // §8.6 — `404` e `403` têm **a mesma** resposta na tela: a política não
  // existe, ou não é desta empresa, ou o usuário não a alcança. Dizer qual dos
  // três é revelaria existência de dado de outra empresa (`CA-SEG-04`).
  // `detail === null` cobre a primeira carga que falhou (rede, `5xx`): sem
  // política carregada não há histórico nem identificação para exibir.
  if (failure !== null && (blocksWholePage(failure) || detail === null)) {
    const copy = pricingPolicyDetailFailureCopy(failure, errorInfo)

    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_DETAIL_BREADCRUMB} />

        <div className="page-header">
          <div>
            <h1>{PRICING_POLICY_DETAIL_FALLBACK_TITLE}</h1>
            <p>{PRICING_POLICY_DETAIL_UNAVAILABLE_DESCRIPTION}</p>
          </div>
        </div>

        {flashBanner}

        <section className="form-card" id="pricing-detail-not-found" role="alert">
          <div className="form-card-header">
            <div>
              <h3>{copy.title}</h3>
              <p>{copy.text}</p>
            </div>
          </div>

          <div className="form-card-body">
            {errorInfo?.code ? (
              <p className="form-hint">
                Código: <code>{errorInfo.code}</code>
              </p>
            ) : null}

            <div className="header-actions">{backLink}</div>
          </div>
        </section>
      </>
    )
  }


  // -------------------------------------------------------------------------
  // Coluna do histórico — nunca escondida por falha de versão (§8.4)
  // -------------------------------------------------------------------------

  // Falha de versão: nada é marcado como “exibida”, porque nada da versão está
  // em tela — só o aviso e o histórico.
  const displayedVersionId = versionFailure ? null : shownVersion?.id ?? null

  const versionsPanel = (
    <aside
      className="form-card"
      id="pricing-detail-versions"
      aria-labelledby="pricing-detail-versions-title"
    >
      <div className="form-card-header">
        <div>
          <h3 id="pricing-detail-versions-title">{PRICING_POLICY_DETAIL_VERSIONS_TITLE}</h3>
          <p>{PRICING_POLICY_DETAIL_VERSIONS_NOTE}</p>
        </div>
      </div>

      <div className="form-card-body">
        {versions.length === 0 ? (
          <p id="pricing-detail-no-versions">{PRICING_POLICY_DETAIL_NO_VERSIONS}</p>
        ) : (
          <ul className="pricing-version-list" aria-busy={switching}>
            {versions.map((version) => {
              const isShown = version.id === displayedVersionId
              const markers = [
                version.id === latestVersionId ? PRICING_POLICY_DETAIL_LATEST_MARKER : null,
                isShown ? PRICING_POLICY_DETAIL_CURRENT_MARKER : null,
              ].filter((marker): marker is string => marker !== null)

              return (
                <li key={version.id}>
                  <button
                    type="button"
                    className="pricing-version-item"
                    id={`pricing-version-${version.version}`}
                    aria-current={isShown ? 'true' : undefined}
                    title={formatPricingPolicyDateTime(version.created_at)}
                    onClick={() => selectVersion(version.version)}
                  >
                    <span className="pricing-version-item-number">
                      {formatPricingPolicyVersionOption(version)}
                    </span>
                    <span className="pricing-version-item-meta">
                      {formatPricingPolicyMarkup(version.default_markup_percent)}
                    </span>
                    {markers.length > 0 ? (
                      <span className="pricing-version-item-marker">{markers.join(' · ')}</span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <p className="form-hint">{PRICING_POLICY_DETAIL_SELECTION_NOTE}</p>

        {/* `CB1-E16` existe: a nota deixa de ser "não disponível" e passa a
            dizer quem pode publicar a próxima versão. */}
        <p className="form-hint" id="pricing-detail-version-access-note">
          {versionAccess === 'denied'
            ? PRICING_POLICY_VERSION_READONLY_NOTE
            : PRICING_POLICY_VERSION_PANEL_NOTE}
        </p>
      </div>
    </aside>
  )


  // -------------------------------------------------------------------------
  // Coluna do conteúdo — uma versão por vez, sem cálculo
  // -------------------------------------------------------------------------

  const failureBanner =
    failure !== null && historyVisible && failureCopy !== null ? (
      <div
        id="pricing-detail-version-error"
        className={failure === 'other' ? 'alert alert-danger' : 'alert alert-warning'}
        role="alert"
      >
        <ExclamationTriangleIcon aria-hidden="true" />

        <div>
          <strong>{failureCopy.title}</strong>
          <p>{failureCopy.text}</p>

          <div className="header-actions">
            {versionFailure ? (
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-detail-open-latest"
                onClick={openLatest}
              >
                {PRICING_POLICY_DETAIL_OPEN_LATEST_LABEL}
              </button>
            ) : null}

            <button
              type="button"
              className="btn btn-secondary"
              id="pricing-detail-version-retry"
              onClick={reload}
            >
              <ArrowPathIcon className="bi" aria-hidden="true" />
              {PRICING_POLICY_DETAIL_RETRY_LABEL}
            </button>
          </div>
        </div>
      </div>
    ) : null

  const updatingBlock = switching ? (
    <div id="pricing-detail-updating" role="status" aria-busy="true">
      <span className="skeleton skeleton-text short" />
      <div className="skeleton skeleton-box" />
      <div className="skeleton skeleton-box" />
      <p className="form-hint">{PRICING_POLICY_DETAIL_UPDATING}</p>
    </div>
  ) : null

  const noVersionBlock =
    !switching && !versionFailure && shownVersion === null ? (
      <p id="pricing-detail-no-version">{PRICING_POLICY_DETAIL_NO_VERSIONS}</p>
    ) : null


  // Falha de versão **não** deixa o conteúdo da versão anterior em tela: o que
  // aparece é o aviso + o histórico, nunca um conteúdo rotulado com outro número
  // (§8.4 — “o histórico não é aproximado”).
  const versionBlock =
    !switching && !versionFailure && shownVersion !== null ? (
      <>
        <div className="pricing-detail-toolbar">
          <h4 id="pricing-detail-version-title">
            {formatPricingPolicyVersionOption(shownVersion)}
          </h4>

          <span className={versionStatus.badgeClass} title={versionStatus.note}>
            {versionStatus.label}
          </span>
        </div>

        <p className="form-hint" id="pricing-detail-version-note">
          {pricingPolicyVersionStatusNote(shownVersion)}
        </p>

        <div className="pricing-detail-facts">
          <div>
            <span className="pricing-detail-fact-label">
              {PRICING_POLICY_DETAIL_DEFAULT_MARKUP_LABEL}
            </span>
            <span className="pricing-detail-fact-value" id="pricing-detail-default-markup">
              {formatPricingPolicyMarkup(shownVersion.default_markup_percent)}
            </span>
            {pricingPolicyMarkupIsZero(shownVersion.default_markup_percent) ? (
              <span className="form-hint">{PRICING_POLICY_DETAIL_ZERO_MARKUP_NOTE}</span>
            ) : null}
          </div>

          <div>
            <span className="pricing-detail-fact-label">
              {PRICING_POLICY_DETAIL_ITEMS_WITH_MARKUP_LABEL}
            </span>
            <span className="pricing-detail-fact-value" id="pricing-detail-items-with-markup">
              {shownVersion.item_markups.length}
            </span>
          </div>
        </div>

        <hr className="pricing-detail-divider" />

        <h4 id="pricing-detail-item-markups-title">
          {formatPricingPolicyItemMarkupsTitle(shownVersion.item_markups.length)}
        </h4>

        {/* Sem itens, o próprio grid diz o padrão: a versão inteira usa o
            markup padrão. Nenhuma linha inventada, nenhum item "zero". */}
        <div id="pricing-detail-item-markups">
          <DataGrid<PricingPolicyItemMarkup>
            data={shownVersion.item_markups}
            columns={itemMarkupColumns}
            rowKey={(row) => String(row.catalog_item_id)}
            showToolbar={false}
            paginate={false}
            emptyMessage={PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE}
          />
        </div>

        {/* Consequência da cobertura: nomear o efeito, nunca completar a versão. */}
        <p className="form-hint" id="pricing-detail-coverage">
          {coverage.note}
        </p>

        <hr className="pricing-detail-divider" />

        <h4 id="pricing-detail-published-title">{PRICING_POLICY_DETAIL_PUBLISHED_TITLE}</h4>

        <div className="pricing-detail-facts">
          <div>
            <span className="pricing-detail-fact-label">
              {PRICING_POLICY_DETAIL_PUBLISHED_AT_LABEL}
            </span>
            <span className="pricing-detail-fact-value" id="pricing-detail-published-at">
              {formatPricingPolicyDateTime(shownVersion.created_at)}
            </span>
          </div>

          <div>
            <span className="pricing-detail-fact-label">{PRICING_POLICY_DETAIL_HASH_LABEL}</span>
            <span
              className="pricing-detail-hash"
              id="pricing-detail-hash"
              title={shownVersion.policy_hash}
            >
              {formatPricingPolicyHashShort(shownVersion.policy_hash)}
            </span>

            <span className="pricing-detail-copy-row">
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                id="pricing-detail-copy-hash"
                onClick={() => copyHash(shownVersion.policy_hash)}
              >
                <ClipboardDocumentIcon className="bi" aria-hidden="true" />{' '}
                {PRICING_POLICY_DETAIL_COPY_HASH_LABEL}
              </button>

              {copyState === 'ok' ? (
                <span className="form-hint" role="status">
                  {PRICING_POLICY_DETAIL_COPY_OK}
                </span>
              ) : null}

              {copyState === 'failed' ? (
                <span className="form-hint" role="alert">
                  {PRICING_POLICY_DETAIL_COPY_FAILED}
                </span>
              ) : null}
            </span>

            <span className="form-hint">{PRICING_POLICY_DETAIL_HASH_NOTE}</span>
          </div>
        </div>

        <p className="form-hint">{PRICING_POLICY_DETAIL_IMMUTABILITY_NOTE}</p>
      </>
    ) : null




  const contentPanel = (
    <div
      className="form-card pricing-detail-content"
      id="pricing-detail-content"
      aria-labelledby="pricing-detail-content-title"
      aria-busy={switching}
    >
      <div className="form-card-header">
        <div>
          <h3 id="pricing-detail-content-title">{PRICING_POLICY_DETAIL_CONTENT_TITLE}</h3>
        </div>
      </div>

      <div className="form-card-body" aria-live="polite">
        {failureBanner}
        {updatingBlock}
        {versionBlock}
        {noVersionBlock}
      </div>
    </div>
  )

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_DETAIL_BREADCRUMB} />

      <div className="page-header">
        <div>
          <h1 id="pricing-detail-title">{detail.policy.name}</h1>
          <p>
            {PRICING_POLICY_DETAIL_POLICY_CREATED_LABEL}{' '}
            {formatPricingPolicyDate(detail.policy.created_at)}
          </p>
        </div>

        <div className="header-actions">
          {/* Ação de escrita só para quem tem `update` (`CB1-E16`). */}
          {versionAccess === 'allowed' ? (
            <Link
              className="btn btn-primary"
              id="pricing-detail-new-version"
              href={pricingPolicyVersionHref(detail.policy.id)}
            >
              {PRICING_POLICY_VERSION_NEW_LABEL}
            </Link>
          ) : null}

          <button
            type="button"
            className="btn btn-secondary"
            id="pricing-detail-reload"
            onClick={reload}
            disabled={switching}
          >
            <ArrowPathIcon className="bi" aria-hidden="true" />{' '}
            {PRICING_POLICY_DETAIL_REFRESH_LABEL}
          </button>
        </div>
      </div>

      {flashBanner}

      <div
        className="form-card pricing-detail-identification"
        id="pricing-detail-identification"
        aria-labelledby="pricing-detail-identification-title"
      >
        <div className="form-card-header">
          <div>
            <h3 id="pricing-detail-identification-title">
              {PRICING_POLICY_DETAIL_IDENTIFICATION_TITLE}
            </h3>
          </div>
        </div>

        <div className="form-card-body">
          <dl className="pricing-detail-facts">
            <div className="pricing-detail-fact">
              <dt className="pricing-detail-fact-label">{PRICING_POLICY_DETAIL_NAME_LABEL}</dt>
              <dd
                className="pricing-detail-fact-value"
                id="pricing-detail-identification-name"
              >
                {detail.policy.name}
              </dd>
            </div>
            <div className="pricing-detail-fact">
              <dt className="pricing-detail-fact-label">
                {PRICING_POLICY_DETAIL_VERSIONS_COUNT_LABEL}
              </dt>
              <dd
                className="pricing-detail-fact-value"
                id="pricing-detail-identification-versions"
              >
                {formatPricingPolicyVersionsCount(versions.length)}
              </dd>
            </div>
            <div className="pricing-detail-fact">
              <dt className="pricing-detail-fact-label">
                {PRICING_POLICY_DETAIL_LATEST_VERSION_LABEL}
              </dt>
              <dd
                className="pricing-detail-fact-value"
                id="pricing-detail-identification-latest"
              >
                {latestVersion === null
                  ? PRICING_POLICY_DETAIL_NO_VERSIONS
                  : formatPricingPolicyVersionOption(latestVersion)}
              </dd>
            </div>
            <div className="pricing-detail-fact">
              <dt className="pricing-detail-fact-label">
                {PRICING_POLICY_DETAIL_INTERNAL_ID_LABEL}
              </dt>
              <dd
                className="pricing-detail-fact-value"
                id="pricing-detail-identification-id"
                title={PRICING_POLICY_DETAIL_INTERNAL_ID_NOTE}
              >
                #{detail.policy.id}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="pricing-detail-layout" id="pricing-detail">
        {/* `keepsVersionHistoryVisible`: falha de versão não esconde o
            histórico. Só a política inexistente ocupa a página inteira. */}
        {historyVisible ? versionsPanel : null}
        {contentPanel}
      </div>
    </>
  )
}

/**
 * Página irmã de `CB1-E13`: o detalhe da política com o histórico de versões.
 *
 * O `<Suspense>` existe por `useSearchParams()` — a versão exibida vem de
 * `?version=`, e a página precisa de uma fronteira para não virar dinâmica por
 * acidente (`L-UX-02`: o esqueleto aparece uma vez, na primeira leitura).
 */
export default function PricingPolicyDetailPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb={PRICING_POLICY_DETAIL_BREADCRUMB}
          title={PRICING_POLICY_DETAIL_FALLBACK_TITLE}
          description={PRICING_POLICY_DETAIL_LOADING_DESCRIPTION}
          blocks={4}
        />
      }
    >
      <PricingPolicyDetailContent />
    </Suspense>
  )
}
