'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  CheckIcon,
  DocumentDuplicateIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import Button from '@/components/ui/Button'
import SearchableSelect, { type SearchableSelectOption } from '@/components/ui/SearchableSelect'
import styles from './ServiceCardBuilder.module.css'
import type { ProposalBuilderItem } from './types'
import {
  computeTotalValueMask,
  describeCollaborators,
  formatCurrencyMask,
  parseCurrencyMask,
} from './utils'

interface ServiceCardProps {
  item: ProposalBuilderItem
  isEditing: boolean
  services: Array<{ id: number; name: string }>
  onEdit: () => void
  onCancelEdit: () => void
  onSave: (item: ProposalBuilderItem) => void
  onDuplicate: () => void
  onRemove: () => void
}

export default function ServiceCard({
  item,
  isEditing,
  services,
  onEdit,
  onCancelEdit,
  onSave,
  onDuplicate,
  onRemove,
}: ServiceCardProps) {
  const [draft, setDraft] = useState(item)
  const [quantityInput, setQuantityInput] = useState(String(item.quantity || ''))
  const [error, setError] = useState<string | null>(null)
  const [confirmingRemove, setConfirmingRemove] = useState(false)

  const serviceOptions = useMemo<SearchableSelectOption[]>(
    () => services.map((service) => ({ value: service.id, label: service.name })),
    [services],
  )

  useEffect(() => {
    setDraft(item)
    setQuantityInput(String(item.quantity || ''))
  }, [item])

  useEffect(() => {
    if (!confirmingRemove) return undefined

    const timeout = window.setTimeout(() => setConfirmingRemove(false), 3000)
    return () => window.clearTimeout(timeout)
  }, [confirmingRemove])

  const updateDraft = (field: keyof ProposalBuilderItem, value: string | number | boolean | null | undefined) => {
    setDraft((current) => {
      const next = { ...current, [field]: value }

      if ((field === 'quantity' || field === 'unit_value') && !current.manual_total_override) {
        next.total_value = computeTotalValueMask(Number(next.quantity || 0), String(next.unit_value || ''))
      }

      return next
    })
  }

  const handleSave = () => {
    if (!draft.service_id || draft.quantity < 1) {
      setError('Servico e quantidade sao obrigatorios.')
      return
    }

    onSave(draft)
    setError(null)
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.cardIdentity}>
          <span className={styles.serviceDot} />
          <strong className={styles.serviceName}>{draft.service_name || 'Servico sem nome'}</strong>
        </div>

        <div className={styles.cardHeaderActions}>
          <span className={styles.qtyBadge}>{describeCollaborators(draft.quantity || 0)}</span>
          <Button type="button" variant="secondary" size="icon" className={styles.iconButton} onClick={onEdit} aria-label="Editar servico">
            <PencilSquareIcon />
          </Button>
          <Button type="button" variant="secondary" size="icon" className={styles.iconButton} onClick={onDuplicate} aria-label="Duplicar servico">
            <DocumentDuplicateIcon />
          </Button>
          {confirmingRemove ? (
            <Button type="button" danger className={styles.confirmRemoveButton} onClick={onRemove}>
              Confirmar remocao?
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              danger
              className={`${styles.iconButton} ${styles.iconButtonDanger}`}
              onClick={() => setConfirmingRemove(true)}
              aria-label="Remover servico"
            >
              <TrashIcon />
            </Button>
          )}
        </div>
      </div>

      <div className={styles.cardBody}>
        {isEditing ? (
          <>
            <div className={styles.editGrid}>
              <div className={`${styles.fullWidth} form-group`}>
                <label className="form-label">Servico</label>
                <SearchableSelect
                  value={draft.service_id}
                  options={serviceOptions}
                  placeholder="Selecione um servico"
                  onChange={(value) => {
                    const selectedService = services.find((service) => service.id === value) || null
                    setDraft((current) => ({
                      ...current,
                      service_id: value,
                      service_name: selectedService?.name || '',
                    }))
                  }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Quantidade</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="form-input"
                  value={quantityInput}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '')
                    setQuantityInput(digits)
                    updateDraft('quantity', Number(digits || 0))
                  }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Valor unitario</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="form-input"
                  placeholder="R$ 0,00"
                  value={draft.unit_value}
                  onChange={(event) => updateDraft('unit_value', formatCurrencyMask(event.target.value))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Vl Mensal colaborador</label>
                <input
                  type="text"
                  inputMode="numeric"
                  className="form-input"
                  placeholder="R$ 0,00"
                  value={draft.total_value}
                  onChange={(event) => {
                    const maskedValue = formatCurrencyMask(event.target.value)
                    setDraft((current) => ({
                      ...current,
                      total_value: maskedValue,
                      manual_total_override: parseCurrencyMask(maskedValue) > 0,
                    }))
                  }}
                />
              </div>
            </div>

            {error ? <div className="alert alert-danger" style={{ marginTop: 16 }}>{error}</div> : null}

            <div className={styles.formActions}>
              <Button type="button" variant="ghost" onClick={() => {
                setDraft(item)
                setQuantityInput(String(item.quantity || ''))
                setError(null)
                onCancelEdit()
              }}>
                Cancelar
              </Button>
              <Button type="button" variant="secondary" onClick={handleSave}>
                Salvar alteracao
              </Button>
            </div>
          </>
        ) : (
          <div className={styles.detailsGrid}>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>Valor unit.</span>
              <strong className={`${styles.detailValue} ${styles.moneyValue}`}>{item.unit_value || 'R$ 0,00'}</strong>
            </div>
            <div className={styles.detailItem}>
              <span className={styles.detailLabel}>Valor total</span>
              <strong className={`${styles.detailValue} ${styles.moneyValue}`}>{item.total_value || 'R$ 0,00'}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
