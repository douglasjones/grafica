'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowPathIcon, PlusIcon } from '@heroicons/react/24/outline'
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar'
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid'
import PageSkeleton from '@/components/ui/PageSkeleton'
import {
  PRICING_POLICY_BACK_LABEL,
  PRICING_POLICY_BREADCRUMB,
  PRICING_POLICY_COLUMNS,
  PRICING_POLICY_EMPTY_OWNER_HINT,
  PRICING_POLICY_EMPTY_TEXT,
  PRICING_POLICY_EMPTY_TITLE,
  PRICING_POLICY_EMPTY_VALUE,
  PRICING_POLICY_FORMULA_NOTE,
  PRICING_POLICY_IDENTIFIER_NOTE,
  PRICING_POLICY_LIST_ERROR,
  PRICING_POLICY_LOADING_DESCRIPTION,
  PRICING_POLICY_NOT_MARGIN_NOTE,
  PRICING_POLICY_OPEN_LABEL,
  PRICING_POLICY_PAGE_SUBTITLE,
  PRICING_POLICY_PAGE_TITLE,
  PRICING_POLICY_PERMISSION_CHECK_ERROR,
  PRICING_POLICY_RESTRICTED_HELP,
  PRICING_POLICY_RESTRICTED_OWNER,
  PRICING_POLICY_RESTRICTED_TEXT,
  PRICING_POLICY_RESTRICTED_TITLE,
  PRICING_POLICY_RETRY_LABEL,
  PRICING_POLICY_SEARCH_PLACEHOLDER,
  describePricingPolicyError,
  emptyPricingPolicyPermissions,
  formatPricingPolicyDateTime,
  formatPricingPolicyMarkup,
  formatPricingPolicyPublishedAt,
  formatPricingPolicyVersion,
  pricingPolicyCompleteness,
  sortPricingPolicies,
  type PricingPolicyErrorInfo,
  type PricingPolicyPermissions,
  type PricingPolicySummary,
} from '@/lib/pricingPolicy'
import {
  PRICING_POLICY_CREATE_FIRST_LABEL,
  PRICING_POLICY_CREATE_NEW_LABEL,
  PRICING_POLICY_CREATE_PATH,
} from '@/lib/pricingPolicyCreate'
import pricingPolicyService from '@/services/pricingPolicyService'

/**
 * `CB1-E12` + `CB1-E13` — porta de entrada e listagem da **Precificação**
 * (SPEC GRAF-COM-B2-DEV-01, `GRAF-COM-B2-UX-01` §8.1–§8.3).
 *
 * ## Por que a rota não tem item de menu
 *
 * O escopo `commercial.pricing_policies` nasce com `route = NULL`: a
 * Precificação é **configuração** do comercial e entra por atalho contextual
 * (cabeçalho do Catálogo / trilha "Comercial / Precificação"), não por item de
 * menu próprio. Por isso a página também não usa `?from=`: ela não está em
 * `CONTEXTUAL_ORIGIN_TARGETS`.
 *
 * ## Dois portões, nesta ordem
 *
 * 1. **E12 (acesso)** — `GET /permissions`. A rota já está sob
 *    `module.permission:commercial.pricing_policies,view`, então quem não tem o
 *    escopo recebe **`403`**, e o `403` **é** o estado restrito (§8.2): a tela
 *    troca o conteúdo por um card explicativo e **não** faz a chamada da lista.
 *    `200` com `view: false` (escopo liberado pelo módulo, permissão explícita
 *    ausente) cai no mesmo card, em vez de provocar um `403` previsível.
 *    Falha de rede/`5xx` é **falha fechada**: nada de lista, mensagem
 *    `PRICING_POLICY_PERMISSION_CHECK_ERROR` e ação de tentar novamente.
 * 2. **E13 (lista)** — `GET /`. `403` aqui (permissão revogada no meio da
 *    sessão) volta para o estado restrito e **descarta** o que estava em tela,
 *    para não manter dado de uma capacidade que deixou de existir.
 *
 * ## O que a tela não faz
 *
 * - nenhum cálculo: markup, versão e data vêm prontos do envelope (`I-1`);
 * - nenhuma chamada por linha: a listagem já traz `latest_version`, então a
 *   situação é derivada do próprio dado (`L-UX-01`);
 * - nenhuma escrita: `CB1-E15` (criação) e `CB1-E16` (nova versão) são etapa
 *   seguinte; o cabeçalho não oferece "Nova política" — um botão para uma tela
 *   inexistente seria promessa indevida (`P-B1-23`, `CA-UX-12`);
 * - a única navegação é o **nome** da política, que abre o detalhe `CB1-E14`
 *   (histórico de versões) entregue em `GRAF-COM-B2-DEV-02`. A tabela continua
 *   com cinco colunas: o link mora na coluna de identificação.
 */
type GateState = 'loading' | 'ready' | 'restricted' | 'error'
type ListState = 'idle' | 'loading' | 'ready' | 'error'

export default function PricingPoliciesPage() {
  const router = useRouter()
  const [permissions, setPermissions] = useState<PricingPolicyPermissions>(() =>
    emptyPricingPolicyPermissions(),
  )
  const [gate, setGate] = useState<GateState>('loading')
  const [gateError, setGateError] = useState<PricingPolicyErrorInfo | null>(null)
  const [policies, setPolicies] = useState<PricingPolicySummary[]>([])
  const [listState, setListState] = useState<ListState>('idle')
  const [listError, setListError] = useState<PricingPolicyErrorInfo | null>(null)
  const [gateAttempt, setGateAttempt] = useState(0)
  const [listAttempt, setListAttempt] = useState(0)

  // E12 — capacidades do usuário no escopo. Nenhuma suposição de `view`.
  useEffect(() => {
    let active = true

    setGate('loading')
    setGateError(null)

    pricingPolicyService
      .permissions()
      .then((abilities) => {
        if (!active) return

        setPermissions(abilities)
        setGate(abilities.view ? 'ready' : 'restricted')
      })
      .catch((error: unknown) => {
        if (!active) return

        const info = describePricingPolicyError(error, PRICING_POLICY_PERMISSION_CHECK_ERROR)

        if (info.isForbidden) {
          setGate('restricted')
          return
        }

        setGateError(info)
        setGate('error')
      })

    return () => {
      active = false
    }
  }, [gateAttempt])

  // E13 — lista da empresa. Só roda depois que o portão liberou `view`.
  useEffect(() => {
    if (gate !== 'ready') return undefined

    let active = true

    setListState('loading')
    setListError(null)

    pricingPolicyService
      .list()
      .then((rows) => {
        if (!active) return

        setPolicies(sortPricingPolicies(rows))
        setListState('ready')
      })
      .catch((error: unknown) => {
        if (!active) return

        const info = describePricingPolicyError(error, PRICING_POLICY_LIST_ERROR)

        if (info.isForbidden) {
          setPolicies([])
          setGate('restricted')
          return
        }

        setListError(info)
        setListState('error')
      })

    return () => {
      active = false
    }
  }, [gate, listAttempt])

  const retryGate = () => setGateAttempt((current) => current + 1)
  const retryList = () => setListAttempt((current) => current + 1)

  /**
   * Colunas do §8.3 — exatamente cinco, e nenhuma delas calcula preço.
   *
   * "Publicada" é a data da **última versão** (não a da política) e
   * "Markup padrão" mostra `—` quando a versão não define markup padrão; `0` é
   * valor legítimo e não vira travessão (`P-B1-25`).
   */
  const columns = useMemo<Array<DataGridColumn<PricingPolicySummary>>>(
    () => [
      {
        key: 'policy',
        header: PRICING_POLICY_COLUMNS.policy,
        sortable: true,
        accessor: (row) => row.name,
        // `CB1-E14`: o nome abre o detalhe. Nenhuma coluna nova e nenhuma
        // chamada por linha — o link não pede nada ao servidor para existir.
        render: (row) => (
          <Link
            href={`/configuracoes-comerciais/precificacao/${row.id}`}
            className="pricing-policy-link"
            title={PRICING_POLICY_OPEN_LABEL}
          >
            {row.name}
          </Link>
        ),
      },
      {
        key: 'latest-version',
        header: PRICING_POLICY_COLUMNS.latestVersion,
        sortable: true,
        accessor: (row) => row.latest_version?.version ?? -1,
        render: (row) => formatPricingPolicyVersion(row.latest_version),
      },
      {
        key: 'default-markup',
        header: PRICING_POLICY_COLUMNS.defaultMarkup,
        align: 'right',
        sortable: true,
        accessor: (row) => row.latest_version?.default_markup_percent ?? null,
        render: (row) => (
          <span>{formatPricingPolicyMarkup(row.latest_version?.default_markup_percent ?? null)}</span>
        ),
      },
      {
        key: 'completeness',
        header: PRICING_POLICY_COLUMNS.completeness,
        sortable: true,
        accessor: (row) => pricingPolicyCompleteness(row).key,
        render: (row) => {
          const state = pricingPolicyCompleteness(row)

          if (state.key === 'unknown') {
            return <span title={state.note}>{PRICING_POLICY_EMPTY_VALUE}</span>
          }

          return (
            <span className={state.badgeClass} title={state.note}>
              {state.label}
            </span>
          )
        },
      },
      {
        key: 'published-at',
        header: PRICING_POLICY_COLUMNS.publishedAt,
        sortable: true,
        accessor: (row) => row.latest_version?.created_at ?? '',
        render: (row) => (
          <span title={formatPricingPolicyDateTime(row.latest_version?.created_at ?? null)}>
            {formatPricingPolicyPublishedAt(row)}
          </span>
        ),
      },
    ],
    [],
  )

  if (gate === 'loading') {
    return (
      <PageSkeleton
        breadcrumb={PRICING_POLICY_BREADCRUMB}
        title={PRICING_POLICY_PAGE_TITLE}
        description={PRICING_POLICY_LOADING_DESCRIPTION}
        blocks={3}
      />
    )
  }

  const pageHeader = (
    <div className="page-header">
      <div>
        <h1>{PRICING_POLICY_PAGE_TITLE}</h1>
        <p>{PRICING_POLICY_PAGE_SUBTITLE}</p>
      </div>

      {gate === 'ready' ? (
        <div className="header-actions">
          {/* `create` falso não esconde a tela: some só o CTA (`E15` §8.2). */}
          {permissions.create ? (
            <button
              type="button"
              className="btn btn-primary"
              id="pricing-list-new"
              onClick={() => router.push(PRICING_POLICY_CREATE_PATH)}
            >
              <PlusIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_CREATE_NEW_LABEL}
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-secondary"
            id="pricing-list-reload"
            onClick={retryList}
          >
            <ArrowPathIcon className="bi" aria-hidden="true" /> Atualizar
          </button>
        </div>
      ) : null}
    </div>
  )

  // §8.2 — `403` não é erro: é o estado. Nenhum nome de política aparece aqui,
  // porque a lista nem foi chamada quando o portão fechou.
  if (gate === 'restricted') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_BREADCRUMB} />
        {pageHeader}

        <section
          className="form-card"
          id="pricing-restricted"
          aria-labelledby="pricing-restricted-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="pricing-restricted-title">{PRICING_POLICY_RESTRICTED_TITLE}</h3>
              <p>{PRICING_POLICY_RESTRICTED_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p>{PRICING_POLICY_RESTRICTED_OWNER}</p>
            <p className="form-hint">{PRICING_POLICY_RESTRICTED_HELP}</p>

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-restricted-back"
                onClick={() => router.push('/catalogo')}
              >
                {PRICING_POLICY_BACK_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  // Falha de leitura das capacidades: a tela fica fechada (§8.2). Não é
  // "acesso restrito" porque não sabemos a resposta — mas em nenhum caso libera.
  if (gate === 'error') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_BREADCRUMB} />
        {pageHeader}

        <section className="form-card" id="pricing-gate-error" role="alert">
          <div className="form-card-header">
            <div>
              <h3>Permissões não verificadas</h3>
              <p>{gateError?.message ?? PRICING_POLICY_PERMISSION_CHECK_ERROR}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">
              A tela não assume acesso liberado: enquanto as permissões não puderem ser
              lidas, nenhuma política é exibida.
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
                id="pricing-gate-retry"
                onClick={retryGate}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_RETRY_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  const isLoadingList = listState === 'idle' || listState === 'loading'

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb={PRICING_POLICY_BREADCRUMB} />
      {pageHeader}

      <section className="form-card" id="pricing-list" aria-labelledby="pricing-list-title">
        <div className="form-card-header">
          <div>
            <h3 id="pricing-list-title">Políticas de precificação</h3>
            <p>{PRICING_POLICY_FORMULA_NOTE}</p>
          </div>
        </div>

        <div className="form-card-body" aria-live="polite">
          <p className="form-hint">{PRICING_POLICY_IDENTIFIER_NOTE}</p>

          {isLoadingList ? (
            <div id="pricing-list-loading" role="status" aria-busy="true">
              <span className="skeleton skeleton-text short" />
              <div className="skeleton skeleton-box" />
              <div className="skeleton skeleton-box" />
            </div>
          ) : null}

          {listState === 'error' ? (
            <div id="pricing-list-error" className="alert alert-danger" role="alert">
              <p>{listError?.message ?? PRICING_POLICY_LIST_ERROR}</p>

              {listError?.code ? (
                <p className="form-hint">
                  Código: <code>{listError.code}</code>
                </p>
              ) : null}

              <button
                type="button"
                className="btn btn-secondary"
                id="pricing-list-retry"
                onClick={retryList}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {PRICING_POLICY_RETRY_LABEL}
              </button>
            </div>
          ) : null}

          {listState === 'ready' && policies.length === 0 ? (
            <div id="pricing-list-empty">
              <strong>{PRICING_POLICY_EMPTY_TITLE}</strong>
              <p>{PRICING_POLICY_EMPTY_TEXT}</p>

              {/* Quem pode criar recebe a ação; quem não pode, o motivo (§8.2). */}
              {permissions.create ? (
                <div className="form-group-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    id="pricing-list-empty-create"
                    onClick={() => router.push(PRICING_POLICY_CREATE_PATH)}
                  >
                    <PlusIcon className="bi" aria-hidden="true" />{' '}
                    {PRICING_POLICY_CREATE_FIRST_LABEL}
                  </button>
                </div>
              ) : (
                <p className="form-hint">{PRICING_POLICY_EMPTY_OWNER_HINT}</p>
              )}
            </div>
          ) : null}

          {listState === 'ready' && policies.length > 0 ? (
            // O invólucro existe para o âncora `#pricing-list-search`: o `DataGrid`
            // não expõe `id` no campo de busca, e a busca é dele (local, sem acento).
            <div id="pricing-list-search">
              <DataGrid<PricingPolicySummary>
                data={policies}
                columns={columns}
                rowKey={(row) => String(row.id)}
                searchable
                searchPlaceholder={PRICING_POLICY_SEARCH_PLACEHOLDER}
                searchBy={[(row) => row.name]}
                paginate={false}
                emptyMessage="Nenhuma política corresponde à busca."
              />
            </div>
          ) : null}
        </div>
      </section>

      <p className="form-hint">{PRICING_POLICY_NOT_MARGIN_NOTE}</p>
    </>
  )
}


