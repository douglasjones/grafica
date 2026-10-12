'use client'

import { useEffect, useState } from 'react'
import { PlusIcon, QueueListIcon } from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'
import ServiceAddForm from './ServiceAddForm'
import ServiceCard from './ServiceCard'
import ServiceSummaryBar from './ServiceSummaryBar'
import styles from './ServiceCardBuilder.module.css'
import type { ProposalBuilderItem } from './types'

type LocalCardItem = ProposalBuilderItem & {
  isEditing: boolean
}

interface ServiceCardBuilderProps {
  items: ProposalBuilderItem[]
  services: Array<{ id: number; name: string }>
  onChange: (items: ProposalBuilderItem[]) => void
}

const stripUiState = (item: LocalCardItem): ProposalBuilderItem => ({
  tempKey: item.tempKey,
  id: item.id,
  service_id: item.service_id,
  service_name: item.service_name,
  quantity: item.quantity,
  unit_value: item.unit_value,
  total_value: item.total_value,
  notes: item.notes,
  manual_total_override: item.manual_total_override,
})

export default function ServiceCardBuilder({
  items,
  services,
  onChange,
}: ServiceCardBuilderProps) {
  const [cards, setCards] = useState<LocalCardItem[]>([])
  const [showAddForm, setShowAddForm] = useState(false)

  useEffect(() => {
    setCards((current) =>
      items.map((item) => ({
        ...item,
        isEditing: current.find((currentItem) => currentItem.tempKey === item.tempKey)?.isEditing ?? false,
      })),
    )
  }, [items])

  const activeServicesCountLabel = `${cards.length} ${cards.length === 1 ? 'servico' : 'servicos'}`

  const commit = (nextCards: LocalCardItem[]) => {
    setCards(nextCards)
    onChange(nextCards.map(stripUiState))
  }

  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitle}>
          <QueueListIcon />
          <span>Servicos incluidos</span>
        </div>
        <span className={styles.countBadge}>{activeServicesCountLabel}</span>
      </div>
      <div className={styles.cards}>
        {cards.map((card) => (
          <ServiceCard
            key={card.tempKey}
            item={stripUiState(card)}
            isEditing={card.isEditing}
            services={services}
            onEdit={() =>
              commit(cards.map((item) => (item.tempKey === card.tempKey ? { ...item, isEditing: true } : item)))
            }
            onCancelEdit={() =>
              commit(cards.map((item) => (item.tempKey === card.tempKey ? { ...item, isEditing: false } : item)))
            }
            onSave={(nextItem) =>
              commit(cards.map((item) => (
                item.tempKey === card.tempKey
                  ? { ...nextItem, isEditing: false }
                  : item
              )))
            }
            onDuplicate={() => {
              const duplicate: LocalCardItem = {
                ...stripUiState(card),
                id: undefined,
                tempKey: `draft-${Math.random().toString(36).slice(2, 10)}`,
                isEditing: true,
              }
              commit([...cards, duplicate])
            }}
            onRemove={() => commit(cards.filter((item) => item.tempKey !== card.tempKey))}
          />
        ))}
      </div>

      {showAddForm ? (
        <ServiceAddForm
          services={services}
          onCancel={() => setShowAddForm(false)}
          onAdd={(item) => {
            commit([...cards, { ...item, isEditing: false }])
            setShowAddForm(false)
          }}
        />
      ) : (
        <Button type="button" className={styles.addButton} onClick={() => setShowAddForm(true)}>
          <PlusIcon />
          <span>Adicionar servico</span>
        </Button>
      )}

      <ServiceSummaryBar items={cards.map(stripUiState)} />
    </div>
  )
}
