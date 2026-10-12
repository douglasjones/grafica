'use client'

type StatusValue =
  | 'prospeccao'
  | 'em_negociacao'
  | 'fechado'
  | 'em_implantacao'
  | 'implantado'
  | 'sem_interesse'
  | 'cancelado'
  | 'em_analise'
  | 'fechada'
  | 'ativa'
  | 'cancelada'
  | 'ativo'
  | 'inativo'

const classMap: Record<StatusValue, string> = {
  prospeccao: 'badge-info',
  em_negociacao: 'badge-suspended',
  fechado: 'badge-active',
  em_implantacao: 'badge-warning',
  implantado: 'badge-active',
  sem_interesse: 'badge-inactive',
  cancelado: 'badge-danger',
  em_analise: 'badge-suspended',
  fechada: 'badge-active',
  ativa: 'badge-active',
  cancelada: 'badge-danger',
  ativo: 'badge-active',
  inativo: 'badge-inactive',
}

const labelMap: Record<StatusValue, string> = {
  prospeccao: 'Prospecção',
  em_negociacao: 'Em Negociação',
  fechado: 'Fechado',
  em_implantacao: 'Em Implantação',
  implantado: 'Implantado',
  sem_interesse: 'Sem Interesse',
  cancelado: 'Cancelado',
  em_analise: 'Em Negociação',
  fechada: 'Fechada',
  ativa: 'Ativa',
  cancelada: 'Cancelada',
  ativo: 'Ativo',
  inativo: 'Inativo',
}

export default function StatusBadge({ status }: { status: StatusValue | string }) {
  const normalizedStatus = status?.toLowerCase() as StatusValue
  const badgeClass = classMap[normalizedStatus] || 'badge-inactive'
  const label = labelMap[normalizedStatus] || status

  return (
    <span className={`badge ${badgeClass}`}>
      {label}
    </span>
  )
}
