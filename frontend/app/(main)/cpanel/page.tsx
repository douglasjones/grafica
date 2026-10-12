'use client'

import { useEffect, useState } from 'react'
import LoadingOverlay from '@/components/ui/LoadingOverlay'
import { cpanelCompanyService, CpanelDashboardResponse } from '@/services/cpanelCompanyService'

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  }).format(value)

const formatInteger = (value: number): string =>
  new Intl.NumberFormat('pt-BR').format(value)

export default function CpanelDashboardPage() {
  const [dashboardData, setDashboardData] = useState<CpanelDashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    const loadDashboard = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await cpanelCompanyService.getDashboard()

        if (!active) {
          return
        }

        setDashboardData(response)
      } catch (err: any) {
        if (!active) {
          return
        }

        setError(err?.response?.data?.message || err?.message || 'Falha ao carregar dashboard.')
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadDashboard()

    return () => {
      active = false
    }
  }, [])

  if (loading && !dashboardData) {
    return <LoadingOverlay />
  }

  return (
    <div>
      <div className="breadcrumb">Cpainel</div>

      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Visão geral do SaaS</p>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <div className="stats-row">
        <div className="stat-card">
          <span>Total Empresas</span>
          <h3>{formatInteger(dashboardData?.totals.companies ?? 0)}</h3>
        </div>

        <div className="stat-card">
          <span>Ativas</span>
          <h3>{formatInteger(dashboardData?.totals.active ?? 0)}</h3>
        </div>

        <div className="stat-card">
          <span>Usuários</span>
          <h3>{formatInteger(dashboardData?.totals.users ?? 0)}</h3>
        </div>

        <div className="stat-card">
          <span>MRR</span>
          <h3>{formatCurrency(dashboardData?.mrr.total ?? 0)}</h3>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <span>Suspensas</span>
          <h3>{formatInteger(dashboardData?.totals.suspended ?? 0)}</h3>
        </div>

        <div className="stat-card">
          <span>Canceladas</span>
          <h3>{formatInteger(dashboardData?.totals.canceled ?? 0)}</h3>
        </div>
      </div>

      <div className="table-card">
        <div className="form-card-header">
          <div>
            <h3>MRR por Plano</h3>
            <p>Receita mensal recorrente das empresas ativas por plano.</p>
          </div>
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>Plano</th>
              <th>Empresas</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {(dashboardData?.mrr.by_plan ?? []).map((item) => (
              <tr key={item.plan}>
                <td>{item.plan}</td>
                <td>{formatInteger(item.count)}</td>
                <td>{formatCurrency(item.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
