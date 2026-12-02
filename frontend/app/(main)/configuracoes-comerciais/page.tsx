'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowPathIcon } from '@heroicons/react/24/outline'
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar'
import DataGrid, { type DataGridColumn, type DataGridFilter } from '@/components/ui/DataGrid'
import PageSkeleton from '@/components/ui/PageSkeleton'
import {
  ALL_CONFIGURATION_COLUMNS,
  ALL_CONFIGURATION_STATUS_FILTERS,
  ALL_CONFIGURATIONS_BACK_LABEL,
  ALL_CONFIGURATIONS_BREADCRUMB,
  ALL_CONFIGURATIONS_CARD_DESCRIPTION,
  ALL_CONFIGURATIONS_CARD_TITLE,
  ALL_CONFIGURATIONS_CHECK_CLOSED_NOTE,
  ALL_CONFIGURATIONS_CHECK_ERROR,
  ALL_CONFIGURATIONS_CHECK_ERROR_TITLE,
  ALL_CONFIGURATIONS_EMPTY,
  ALL_CONFIGURATIONS_EMPTY_ACTION_LABEL,
  ALL_CONFIGURATIONS_EMPTY_OWNER_HINT,
  ALL_CONFIGURATIONS_EMPTY_SEARCH,
  ALL_CONFIGURATIONS_ERROR_CODE_LABEL,
  ALL_CONFIGURATIONS_LIST_ERROR,
  ALL_CONFIGURATIONS_LOADING,
  ALL_CONFIGURATIONS_OPEN_ACTION,
  ALL_CONFIGURATIONS_RELOAD_LABEL,
  ALL_CONFIGURATIONS_RESTRICTED_CODE_NOTE,
  ALL_CONFIGURATIONS_RESTRICTED_HELP,
  ALL_CONFIGURATIONS_RESTRICTED_SCOPE_NOTE,
  ALL_CONFIGURATIONS_RESTRICTED_TEXT,
  ALL_CONFIGURATIONS_RESTRICTED_TITLE,
  ALL_CONFIGURATIONS_RETRY_LABEL,
  ALL_CONFIGURATIONS_SEARCH_PLACEHOLDER,
  ALL_CONFIGURATIONS_STATUS_FILTER_ALL,
  ALL_CONFIGURATIONS_SUBTITLE,
  ALL_CONFIGURATIONS_TITLE,
  allConfigurationsCountLabel,
  allConfigurationsTruncatedLabel,
  configurationCatalogItemLabel,
  configurationPinnedSheetLabel,
  configurationStatusBadgeClass,
  configurationStatusLabel,
  describeConfigurationError,
  emptyConfigurationPermissions,
  formatConfigurationArea,
  formatConfigurationDateTime,
  formatConfigurationIdentifier,
  formatConfigurationMeasures,
  type ConfigurationErrorInfo,
  type ConfigurationPermissions,
  type ItemConfiguration,
} from '@/lib/itemConfiguration'
import itemConfigurationService from '@/services/itemConfigurationService'

/**
 * Listagem **consolidada** das configurações de item da empresa
 * (`/configuracoes-comerciais`, `CB1-E03`).
 *
 * ## O vazio que esta rota fecha
 *
 * Até aqui a configuração de item só existia **escopada a um item**:
 * `/configuracoes-comerciais/nova?item=<id>` para preencher e
 * `/configuracoes-comerciais/{id}` para consultar. Quem tinha 14 rascunhos
 * salvos não tinha onde vê-los juntos, e a única forma de retomar um registro
 * era lembrar o item de origem. Esta página é a porta de entrada que faltava, e
 * o destino é a **mesma** tela individual — não há segunda tela de detalhe.
 *
 * ## Dois portões, nesta ordem
 *
 * 1. **acesso** — `GET /commercial/configurations/permissions`. A rota já está
 *    sob `module.permission:commercial.configurations,view`, então quem não tem
 *    o escopo recebe **`403`**, e o `403` **é** o estado restrito: a tela troca
 *    o conteúdo por um card explicativo e **não** chama a lista. `200` com
 *    `view: false` cai no mesmo card, em vez de provocar um `403` previsível.
 *    Falha de rede/`5xx` é **falha fechada**: nada de lista, mensagem própria e
 *    ação de tentar novamente.
 * 2. **lista** — `GET /commercial/configurations`. `403` aqui (permissão
 *    revogada no meio da sessão) volta ao estado restrito e **descarta** o que
 *    estava em tela, para não manter dado de uma capacidade que deixou de
 *    existir.
 *
 * ## O que a tela não faz
 *
 * - **não** calcula nada: medidas, área e ficha fixada vêm prontas do envelope
 *   (`area_m2` é derivada no servidor, `DA-03`);
 * - **não** filtra arquivada no cliente: pede o conjunto vivo com
 *   `exclude_archived` (`D-AUD-01`), então lista e contagem são as do conjunto;
 * - **não** cria, edita, arquiva nem exclui: a criação continua sendo a ação
 *   "Configurar" do **catálogo**, a única que sabe qual item está sendo
 *   configurado. Um botão "Nova configuração" aqui prometeria uma tela sem item
 *   (`CA-UX-12`, `P-B1-23`);
 * - **não** faz chamada por linha: nenhuma coluna pede detalhe individual e o
 *   destaque da versão pinada já vem na própria listagem.
 */
type GateState = 'loading' | 'ready' | 'restricted' | 'error'
type ListState = 'idle' | 'loading' | 'ready' | 'error'

/**
 * A listagem já pagina no servidor; o `DataGrid` daqui não pagina de novo. 100 é
 * o teto aceito pela camada 1 e cobre o conjunto do ambiente sem esconder
 * registro: se a empresa passar disso, `meta.total` continua sendo o número
 * verdadeiro e a nota ao pé da tabela avisa.
 */
const PAGE_SIZE = 100

export default function ItemConfigurationsPage() {
  const router = useRouter()
  const [permissions, setPermissions] = useState<ConfigurationPermissions>(() =>
    emptyConfigurationPermissions(),
  )
  const [gate, setGate] = useState<GateState>('loading')
  const [gateError, setGateError] = useState<ConfigurationErrorInfo | null>(null)
  const [configurations, setConfigurations] = useState<ItemConfiguration[]>([])
  const [listTotal, setListTotal] = useState(0)
  const [listState, setListState] = useState<ListState>('idle')
  const [listError, setListError] = useState<ConfigurationErrorInfo | null>(null)
  const [gateAttempt, setGateAttempt] = useState(0)
  const [listAttempt, setListAttempt] = useState(0)


  // Portão 1 — capacidades do usuário no escopo. Nenhuma suposição de `view`.
  useEffect(() => {
    let active = true

    setGate('loading')
    setGateError(null)

    itemConfigurationService
      .permissions()
      .then((abilities) => {
        if (!active) return

        setPermissions(abilities)
        setGate(abilities.view ? 'ready' : 'restricted')
      })
      .catch((error: unknown) => {
        if (!active) return

        const info = describeConfigurationError(error, ALL_CONFIGURATIONS_CHECK_ERROR)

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

  // Portão 2 — lista da empresa, só depois que o portão liberou `view`.
  useEffect(() => {
    if (gate !== 'ready') return undefined

    let active = true

    setListState('loading')
    setListError(null)

    itemConfigurationService
      .list({ exclude_archived: true, per_page: PAGE_SIZE })
      .then((result) => {
        if (!active) return

        setConfigurations(result.data)
        setListTotal(typeof result.meta?.total === 'number' ? result.meta.total : result.data.length)
        setListState('ready')
      })
      .catch((error: unknown) => {
        if (!active) return

        const info = describeConfigurationError(error, ALL_CONFIGURATIONS_LIST_ERROR)

        if (info.isForbidden) {
          setConfigurations([])
          setListTotal(0)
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
  const retryList = useCallback(() => setListAttempt((current) => current + 1), [])

  /**
   * Colunas — identificação à esquerda, dado do servidor no meio, ação à
   * direita. Nenhuma delas calcula: `formatConfigurationMeasures` e
   * `formatConfigurationArea` só leem o que veio.
   */
  const columns = useMemo<Array<DataGridColumn<ItemConfiguration>>>(
    () => [
      {
        key: 'item',
        header: ALL_CONFIGURATION_COLUMNS.item,
        width: '24%',
        sortable: true,
        accessor: (row) => row.catalog_item?.name ?? row.catalog_item?.code ?? '',
        // Código em destaque e nome abaixo, como no catálogo;
        // `configurationCatalogItemLabel` resolve quando só um dos dois vem.
        render: (row) => {
          const code = row.catalog_item?.code?.trim() ?? ''
          const label = configurationCatalogItemLabel(row.catalog_item, row.id)
          const name = row.catalog_item?.name?.trim() ?? ''

          if (code === '') return <span title={label}>{label}</span>

          return (
            <span title={label}>
              <strong>{code}</strong>
              <div className="form-hint">{name === '' ? label : name}</div>
            </span>
          )
        },
      },
      {
        key: 'identifier',
        header: ALL_CONFIGURATION_COLUMNS.identifier,
        width: '12%',
        sortable: true,
        accessor: (row) => row.id,
        // O identificador é o link: é o que distingue dois rascunhos do mesmo
        // item e é o que a tela individual sabe abrir (`CB1-E05`).
        render: (row) => (
          <Link
            href={`/configuracoes-comerciais/${row.id}`}
            className="pricing-policy-link"
            title={ALL_CONFIGURATIONS_OPEN_ACTION}
          >
            {formatConfigurationIdentifier(row.id)}
          </Link>
        ),
      },
      {
        key: 'status',
        header: ALL_CONFIGURATION_COLUMNS.status,
        width: '10%',
        sortable: true,
        accessor: (row) => row.status,
        render: (row) => (
          <span className={configurationStatusBadgeClass(row.status)}>
            {configurationStatusLabel(row.status)}
          </span>
        ),
      },
      {
        key: 'measures',
        header: ALL_CONFIGURATION_COLUMNS.measures,
        width: '14%',
        render: (row) => <span>{formatConfigurationMeasures(row)}</span>,
      },
      {
        key: 'area',
        header: ALL_CONFIGURATION_COLUMNS.area,
        width: '10%',
        align: 'right',
        sortable: true,
        accessor: (row) => row.area_m2 ?? null,
        render: (row) => <span>{formatConfigurationArea(row.area_m2)}</span>,
      },
      {
        key: 'sheet',
        header: ALL_CONFIGURATION_COLUMNS.sheet,
        width: '14%',
        render: (row) => {
          const label = configurationPinnedSheetLabel(row.technical_sheet)

          return <span title={label}>{label}</span>
        },
      },
      {
        key: 'created-at',
        header: ALL_CONFIGURATION_COLUMNS.createdAt,
        width: '10%',
        sortable: true,
        accessor: (row) => row.created_at ?? '',
        render: (row) => (
          <span title={formatConfigurationDateTime(row.created_at)}>
            {formatConfigurationDateTime(row.created_at)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: ALL_CONFIGURATION_COLUMNS.actions,
        width: '8%',
        align: 'right',
        render: (row) => (
          <div className="table-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              id={`configuration-open-${row.id}`}
              aria-label={`${ALL_CONFIGURATIONS_OPEN_ACTION} a configuração ${formatConfigurationIdentifier(row.id)}`}
              onClick={() => router.push(`/configuracoes-comerciais/${row.id}`)}
            >
              {ALL_CONFIGURATIONS_OPEN_ACTION}
            </button>
          </div>
        ),
      },
    ],
    [router],
  )

  /**
   * Filtro de situação com a lista fechada (`draft`/`ready`): arquivada não é
   * oferecida porque o conjunto pedido ao servidor já a exclui.
   *
   * A opção `all` é acrescentada aqui porque `DataGrid` **não** a cria: sem ela
   * o `<select>` abriria em branco e não haveria como voltar ao conjunto
   * completo depois de filtrar (`ALL_CONFIGURATIONS_STATUS_FILTER_ALL`).
   */
  const filters = useMemo<Array<DataGridFilter<ItemConfiguration>>>(
    () => [
      {
        key: 'status',
        label: ALL_CONFIGURATION_COLUMNS.status,
        options: [
          { value: 'all', label: ALL_CONFIGURATIONS_STATUS_FILTER_ALL },
          ...ALL_CONFIGURATION_STATUS_FILTERS.map((option) => ({
            value: option.value,
            label: option.label,
          })),
        ],
        getValue: (row) => row.status,
      },
    ],
    [],
  )

  if (gate === 'loading') {
    return (
      <PageSkeleton
        breadcrumb={ALL_CONFIGURATIONS_BREADCRUMB}
        title={ALL_CONFIGURATIONS_TITLE}
        description={ALL_CONFIGURATIONS_LOADING}
        blocks={3}
      />
    )
  }

  const pageHeader = (
    <div className="page-header">
      <div>
        <h1>{ALL_CONFIGURATIONS_TITLE}</h1>
        <p>{ALL_CONFIGURATIONS_SUBTITLE}</p>
      </div>

      {gate === 'ready' ? (
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            id="all-configurations-reload"
            onClick={retryList}
          >
            <ArrowPathIcon className="bi" aria-hidden="true" /> {ALL_CONFIGURATIONS_RELOAD_LABEL}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            id="all-configurations-catalog"
            onClick={() => router.push('/catalogo')}
          >
            {ALL_CONFIGURATIONS_BACK_LABEL}
          </button>
        </div>
      ) : null}
    </div>
  )

  // `403` não é erro: é o estado. Nenhuma configuração aparece aqui, porque a
  // lista nem foi chamada quando o portão fechou.
  if (gate === 'restricted') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={ALL_CONFIGURATIONS_BREADCRUMB} />
        {pageHeader}

        <section
          className="form-card"
          id="all-configurations-restricted"
          aria-labelledby="all-configurations-restricted-title"
        >
          <div className="form-card-header">
            <div>
              <h3 id="all-configurations-restricted-title">
                {ALL_CONFIGURATIONS_RESTRICTED_TITLE}
              </h3>
              <p>{ALL_CONFIGURATIONS_RESTRICTED_TEXT}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p>{ALL_CONFIGURATIONS_RESTRICTED_SCOPE_NOTE}</p>
            <p className="form-hint">{ALL_CONFIGURATIONS_RESTRICTED_HELP}</p>
            <p className="form-hint">{ALL_CONFIGURATIONS_RESTRICTED_CODE_NOTE}</p>

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="all-configurations-restricted-back"
                onClick={() => router.push('/catalogo')}
              >
                {ALL_CONFIGURATIONS_BACK_LABEL}
              </button>
            </div>
          </div>
        </section>
      </>
    )
  }

  // Falha de leitura das capacidades: a tela fica fechada. Não é "acesso
  // restrito" porque não sabemos a resposta — mas em nenhum caso libera.
  if (gate === 'error') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb={ALL_CONFIGURATIONS_BREADCRUMB} />
        {pageHeader}

        <section className="form-card" id="all-configurations-gate-error" role="alert">
          <div className="form-card-header">
            <div>
              <h3>{ALL_CONFIGURATIONS_CHECK_ERROR_TITLE}</h3>
              <p>{gateError?.message ?? ALL_CONFIGURATIONS_CHECK_ERROR}</p>
            </div>
          </div>

          <div className="form-card-body">
            <p className="form-hint">{ALL_CONFIGURATIONS_CHECK_CLOSED_NOTE}</p>

            {gateError?.code ? (
              <p className="form-hint">
                {ALL_CONFIGURATIONS_ERROR_CODE_LABEL}: <code>{gateError.code}</code>
              </p>
            ) : null}

            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                id="all-configurations-gate-retry"
                onClick={retryGate}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {ALL_CONFIGURATIONS_RETRY_LABEL}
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
      <ContextualBreadcrumbBar breadcrumb={ALL_CONFIGURATIONS_BREADCRUMB} />
      {pageHeader}

      <section
        className="form-card"
        id="all-configurations-list"
        aria-labelledby="all-configurations-list-title"
      >
        <div className="form-card-header">
          <div>
            <h3 id="all-configurations-list-title">{ALL_CONFIGURATIONS_CARD_TITLE}</h3>
            <p>{ALL_CONFIGURATIONS_CARD_DESCRIPTION}</p>
          </div>

          {listState === 'ready' ? (
            <span className="badge badge-info" id="all-configurations-count">
              {allConfigurationsCountLabel(listTotal)}
            </span>
          ) : null}
        </div>

        <div className="form-card-body" aria-live="polite">
          {isLoadingList ? (
            <div id="all-configurations-loading" role="status" aria-busy="true">
              <p className="form-hint">{ALL_CONFIGURATIONS_LOADING}</p>
              <span className="skeleton skeleton-text short" />
              <div className="skeleton skeleton-box" />
              <div className="skeleton skeleton-box" />
            </div>
          ) : null}

          {listState === 'error' ? (
            <div id="all-configurations-error" className="alert alert-danger" role="alert">
              <p>{listError?.message ?? ALL_CONFIGURATIONS_LIST_ERROR}</p>

              {listError?.code ? (
                <p className="form-hint">
                  {ALL_CONFIGURATIONS_ERROR_CODE_LABEL}: <code>{listError.code}</code>
                </p>
              ) : null}

              <button
                type="button"
                className="btn btn-secondary"
                id="all-configurations-retry"
                onClick={retryList}
              >
                <ArrowPathIcon className="bi" aria-hidden="true" /> {ALL_CONFIGURATIONS_RETRY_LABEL}
              </button>
            </div>
          ) : null}

          {listState === 'ready' && configurations.length === 0 ? (
            <div id="all-configurations-empty">
              <p>{ALL_CONFIGURATIONS_EMPTY}</p>

              {/* A configuração nasce do item: o CTA leva ao catálogo, não a um
                  formulário que não saberia qual item configurar. Quem não
                  pode criar recebe o motivo, não um botão morto. */}
              {permissions.create ? (
                <div className="form-group-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    id="all-configurations-empty-catalog"
                    onClick={() => router.push('/catalogo')}
                  >
                    {ALL_CONFIGURATIONS_EMPTY_ACTION_LABEL}
                  </button>
                </div>
              ) : (
                <p className="form-hint">{ALL_CONFIGURATIONS_EMPTY_OWNER_HINT}</p>
              )}
            </div>
          ) : null}

          {listState === 'ready' && configurations.length > 0 ? (
            // O invólucro existe para o âncora `#all-configurations-search`: o
            // `DataGrid` não expõe `id` no campo de busca, e a busca é dele.
            <div id="all-configurations-search">
              <DataGrid<ItemConfiguration>
                data={configurations}
                columns={columns}
                rowKey={(row) => String(row.id)}
                searchable
                searchPlaceholder={ALL_CONFIGURATIONS_SEARCH_PLACEHOLDER}
                searchBy={[
                  (row) => row.catalog_item?.code ?? '',
                  (row) => row.catalog_item?.name ?? '',
                  (row) => String(row.id),
                ]}
                filters={filters}
                paginate={false}
                emptyMessage={ALL_CONFIGURATIONS_EMPTY_SEARCH}
              />

              {listTotal > configurations.length ? (
                <p className="form-hint" id="all-configurations-truncated">
                  {allConfigurationsTruncatedLabel(configurations.length, listTotal)}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    </>
  )
}
