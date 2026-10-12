'use client'

import styles from './ServiceCardBuilder.module.css'
import type { ProposalBuilderItem } from './types'
import { parseCurrencyMask } from './utils'

interface ServiceSummaryBarProps {
  items: ProposalBuilderItem[]
}

export default function ServiceSummaryBar({ items }: ServiceSummaryBarProps) {
  const totalServices = items.length
  const totalCollaborators = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  const totalValue = items.reduce((sum, item) => sum + parseCurrencyMask(item.total_value), 0)

  return (
    <div className={styles.summaryBar}>
      <div className={styles.summaryMetric}>
        <span className={styles.summaryMetricLabel}>Servicos</span>
        <strong className={styles.summaryMetricValue}>{totalServices}</strong>
      </div>
      <div className={styles.summaryMetric}>
        <span className={styles.summaryMetricLabel}>Total Colaboradores</span>
        <strong className={styles.summaryMetricValue}>{totalCollaborators}</strong>
      </div>
      <div className={styles.summaryMetric}>
        <span className={styles.summaryMetricLabel}>Valor Mensal</span>
        <strong className={`${styles.summaryMetricValue} ${styles.summaryMoney}`}>
          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalValue)}
        </strong>
      </div>
    </div>
  )
}
