'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  MagnifyingGlassIcon,
  PencilSquareIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  XCircleIcon,
  ArrowRightCircleIcon,
} from '@heroicons/react/24/outline'
import IconActionButton from '@/components/ui/IconActionButton'
import LoadingOverlay from '@/components/ui/LoadingOverlay'
import { cpanelCompanyService, CpanelCompanyItem } from '@/services/cpanelCompanyService'
import { DEFAULT_AUTHENTICATED_ROUTE } from '@/lib/authRedirect'

const PAGE_SIZE = 20
const IMPERSONATION_ORIGIN_TOKEN_KEY = 'gpros_impersonation_origin_token'
const IMPERSONATION_ACTIVE_KEY = 'gpros_impersonation_active'

type ConfirmActionState = {
  type: 'suspend' | 'reactivate' | 'cancel'
  company: CpanelCompanyItem
} | null

const formatCnpj = (value: string | null): string => {
  const digits = (value || '').replace(/\D/g, '').slice(0, 14)
  if (!digits) return '-'

  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

const formatDate = (value: string | null): string => {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('pt-BR').format(date)
}

const formatDateTime = (value: string | null): string => {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

const getStatusLabel = (status: string): string => {
  switch (status) {
    case 'active':
      return 'Ativa'
    case 'suspended':
      return 'Suspensa'
    case 'canceled':
      return 'Cancelada'
    default:
      return status
  }
}

const getStatusBadgeClass = (status: string): string => {
  switch (status) {
    case 'active':
      return 'badge-active'
    case 'suspended':
      return 'badge-suspended'
    case 'canceled':
      return 'badge-inactive'
    default:
      return 'badge-inactive'
  }
}

const STATUS_FILTERS = [
  { value: '', label: 'Todos os status' },
  { value: 'active', label: 'Ativas' },
  { value: 'suspended', label: 'Suspensas' },
  { value: 'canceled', label: 'Canceladas' },
] as const

const PLAN_FILTERS = [
  { value: '', label: 'Todos os planos' },
  { value: 'essencial', label: 'Essencial' },
  { value: 'enterprise', label: 'Enterprise' },
] as const

const confirmTitle = (action: ConfirmActionState) => {
  if (!action) return ''

  switch (action.type) {
    case 'suspend':
      return 'Suspender empresa'
    case 'reactivate':
      return 'Reativar empresa'
    case 'cancel':
      return 'Cancelar empresa'
  }
}

const confirmDescription = (action: ConfirmActionState) => {
  if (!action) return ''

  switch (action.type) {
    case 'suspend':
      return `Confirma a suspensão da empresa ${action.company.name}? Os tokens ativos serão revogados.`
    case 'reactivate':
      return `Confirma a reativação da empresa ${action.company.name}? O login voltará a ser permitido.`
    case 'cancel':
      return `Confirma o cancelamento da empresa ${action.company.name}? Os tokens ativos serão revogados e a empresa não voltará automaticamente.`
  }
}

export default function CpanelEmpresasPage() {
  const router = useRouter()
  const [companies, setCompanies] = useState<CpanelCompanyItem[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [plan, setPlan] = useState('')
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null)

  const loadCompanies = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await cpanelCompanyService.list({
        page,
        per_page: PAGE_SIZE,
        search: search.trim() || undefined,
        status: status || undefined,
        plan: plan || undefined,
      })

      setCompanies(response.data)
      setTotal(response.meta.total)
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao carregar empresas.')
    } finally {
      setLoading(false)
    }
  }, [page, plan, search, status])

  useEffect(() => {
    void loadCompanies()
  }, [loadCompanies])

  // SPEC GRAF-ESTAB-01 §5 — a confirmação permanece visível até ser fechada
  // pelo usuário (WCAG 2.2.1: nada desaparece sozinho antes de ser lido).

  const handleConfirmAction = async () => {
    if (!confirmAction) return

    try {
      setActionLoading(true)
      setError(null)

      if (confirmAction.type === 'suspend') {
        await cpanelCompanyService.suspend(confirmAction.company.id)
        setToastMessage(`Empresa ${confirmAction.company.name} suspensa com sucesso.`)
      } else if (confirmAction.type === 'reactivate') {
        await cpanelCompanyService.reactivate(confirmAction.company.id)
        setToastMessage(`Empresa ${confirmAction.company.name} reativada com sucesso.`)
      } else {
        await cpanelCompanyService.cancel(confirmAction.company.id)
        setToastMessage(`Empresa ${confirmAction.company.name} cancelada com sucesso.`)
      }

      setConfirmAction(null)
      await loadCompanies()
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao executar a ação.')
    } finally {
      setActionLoading(false)
    }
  }

  const handleImpersonate = async (company: CpanelCompanyItem) => {
    try {
      setError(null)
      setActionLoading(true)

      const currentToken = localStorage.getItem('gpros_token')
      if (!currentToken) {
        throw new Error('Sessão do Cpainel não encontrada.')
      }

      localStorage.setItem(IMPERSONATION_ORIGIN_TOKEN_KEY, currentToken)
      localStorage.setItem(IMPERSONATION_ACTIVE_KEY, String(company.id))

      const response = await cpanelCompanyService.impersonate(company.id)

      localStorage.setItem('gpros_token', response.token)
      window.location.href = DEFAULT_AUTHENTICATED_ROUTE
    } catch (err: any) {
      localStorage.removeItem(IMPERSONATION_ORIGIN_TOKEN_KEY)
      localStorage.removeItem(IMPERSONATION_ACTIVE_KEY)
      setError(err?.response?.data?.message || err?.message || 'Falha ao acessar a empresa.')
    } finally {
      setActionLoading(false)
    }
  }

  const startItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endItem = total === 0 ? 0 : Math.min(page * PAGE_SIZE, total)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  if (loading && companies.length === 0) {
    return <LoadingOverlay />
  }

  return (
    <div>
      <div className="breadcrumb">
        Cpainel / Empresas
      </div>

      <div className="page-header">
        <div>
          <h1>Empresas</h1>
          <p>Gerencie todas as empresas do SaaS</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => router.push('/cpanel/empresas/novo')}>
            + Nova Empresa
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <div className="table-card">
        <div className="table-toolbar">
          <div className="search-box">
            <MagnifyingGlassIcon />
            <input
              placeholder="Buscar por nome ou CNPJ"
              value={search}
              onChange={(event) => {
                setPage(1)
                setSearch(event.target.value)
              }}
            />
          </div>

          <div className="filter-group">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value || 'all-status'}
                type="button"
                className={`filter-chip ${status === filter.value ? 'active' : ''}`}
                onClick={() => {
                  setPage(1)
                  setStatus(filter.value)
                }}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="filter-group">
            {PLAN_FILTERS.map((filter) => (
              <button
                key={filter.value || 'all-plan'}
                type="button"
                className={`filter-chip ${plan === filter.value ? 'active' : ''}`}
                onClick={() => {
                  setPage(1)
                  setPlan(filter.value)
                }}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {companies.length === 0 ? (
          <div className="empty-state">
            <p>Nenhuma empresa encontrada</p>
            <button type="button" className="btn btn-primary" onClick={() => router.push('/cpanel/empresas/novo')}>
              + Nova Empresa
            </button>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th className="center">
                  <input type="checkbox" aria-label="Selecionar empresas" />
                </th>
                <th>Empresa</th>
                <th>CNPJ</th>
                <th>Plano</th>
                <th>Status</th>
                <th>Usuários</th>
                <th>Criação</th>
                <th>Último acesso</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id}>
                  <td className="center">
                    <input type="checkbox" aria-label={`Selecionar ${company.name}`} />
                  </td>
                  <td>{company.name}</td>
                  <td>{formatCnpj(company.cnpj)}</td>
                  <td>{company.plan || '-'}</td>
                  <td>
                    <span className={`badge ${getStatusBadgeClass(company.status)}`}>
                      {getStatusLabel(company.status)}
                    </span>
                  </td>
                  <td>{company.users_count}</td>
                  <td>{formatDate(company.created_at)}</td>
                  <td>{formatDateTime(company.last_access)}</td>
                  <td>
                    <div className="actions-cell">
                      <IconActionButton
                        tooltip="Editar empresa"
                        onClick={() => router.push(`/cpanel/empresas/${company.id}`)}
                      >
                        <PencilSquareIcon className="bi" />
                      </IconActionButton>

                      <IconActionButton
                        tooltip={company.status === 'active' ? 'Suspender empresa' : 'Reativar empresa'}
                        className={company.status === 'canceled' || actionLoading ? 'is-disabled' : ''}
                        disabled={company.status === 'canceled' || actionLoading}
                        onClick={() =>
                          setConfirmAction({
                            type: company.status === 'active' ? 'suspend' : 'reactivate',
                            company,
                          })
                        }
                      >
                        {company.status === 'active' ? <PauseCircleIcon className="bi" /> : <PlayCircleIcon className="bi" />}
                      </IconActionButton>

                      <IconActionButton
                        tooltip="Cancelar empresa"
                        className={company.status === 'canceled' || actionLoading ? 'btn-danger-outline is-disabled' : 'btn-danger-outline'}
                        disabled={company.status === 'canceled' || actionLoading}
                        onClick={() => setConfirmAction({ type: 'cancel', company })}
                      >
                        <XCircleIcon className="bi" />
                      </IconActionButton>

                      <IconActionButton
                        tooltip="Acessar como admin"
                        className={company.status !== 'active' || actionLoading ? 'is-disabled' : ''}
                        disabled={company.status !== 'active' || actionLoading}
                        onClick={() => handleImpersonate(company)}
                      >
                        <ArrowRightCircleIcon className="bi" />
                      </IconActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="table-footer">
          <span>{`${startItem}–${endItem} de ${total}`}</span>

          <div className="pagination">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              {'<'}
            </button>
            <button type="button" className="btn btn-primary">
              {page}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              {'>'}
            </button>
          </div>
        </div>
      </div>

      {confirmAction ? (
        <div className="modal-backdrop show">
          <div className="modal">
            <div className="modal-header">
              <h3>{confirmTitle(confirmAction)}</h3>
              <button type="button" className="modal-close" onClick={() => setConfirmAction(null)} disabled={actionLoading}>
                x
              </button>
            </div>

            <div className="modal-body">
              <p>{confirmDescription(confirmAction)}</p>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmAction(null)} disabled={actionLoading}>
                Voltar
              </button>
              <button type="button" className="btn btn-primary" onClick={handleConfirmAction} disabled={actionLoading}>
                {actionLoading ? 'Processando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toastMessage ? (
        <div className="toast-container">
          <div className="toast toast-success" role="status" aria-live="polite">
            <div>{toastMessage}</div>
            <button
              type="button"
              className="toast-close"
              aria-label="Fechar notificação"
              onClick={() => setToastMessage(null)}
            >
              x
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
