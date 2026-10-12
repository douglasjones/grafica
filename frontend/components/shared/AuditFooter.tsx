'use client'

import type { ReactNode } from 'react'

const formatDateTime = (value?: string | null) => {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

export default function AuditFooter({
  createdByName,
  createdAt,
  updatedByName,
  updatedAt,
  actions,
}: {
  createdByName?: string | null
  createdAt?: string | null
  updatedByName?: string | null
  updatedAt?: string | null
  actions?: ReactNode
}) {
  return (
    <div className="form-footer">
      <div className="form-footer-hint">
        {`Cadastrado por ${createdByName || '-'} em ${formatDateTime(createdAt)}`}
        <br />
        {`Última alteração por ${updatedByName || '-'} em ${formatDateTime(updatedAt)}`}
      </div>
      {actions ? <div className="form-footer-actions">{actions}</div> : null}
    </div>
  )
}
