'use client'

import { useMemo, useState } from 'react'
import Button from '@/components/ui/Button'
import SearchableSelect, { type SearchableSelectOption } from '@/components/ui/SearchableSelect'
import styles from './ServiceCardBuilder.module.css'
import type { ProposalBuilderItem } from './types'
import { computeTotalValueMask, formatCurrencyMask } from './utils'

interface ServiceAddFormProps {
  services: Array<{ id: number; name: string }>
  onAdd: (item: ProposalBuilderItem) => void
  onCancel: () => void
}

export default function ServiceAddForm({
  services,
  onAdd,
  onCancel,
}: ServiceAddFormProps) {
  const [serviceId, setServiceId] = useState<number | null>(null)
  const [quantityInput, setQuantityInput] = useState('1')
  const [unitValue, setUnitValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const serviceOptions = useMemo<SearchableSelectOption[]>(
    () => services.map((service) => ({ value: service.id, label: service.name })),
    [services],
  )

  const handleAdd = () => {
    const quantity = Number(quantityInput)
    if (!serviceId || quantity < 1) {
      setError('Selecione um servico e informe a quantidade.')
      return
    }

    const selectedService = services.find((service) => service.id === serviceId)
    if (!selectedService) {
      setError('Servico selecionado invalido.')
      return
    }

    onAdd({
      tempKey: `draft-${Math.random().toString(36).slice(2, 10)}`,
      service_id: serviceId,
      service_name: selectedService.name,
      quantity,
      unit_value: unitValue,
      total_value: computeTotalValueMask(quantity, unitValue),
      notes: '',
      manual_total_override: false,
    })
  }

  return (
    <div className={styles.addForm}>
      <div className="form-grid">
        <div className="form-group full-width">
          <label className="form-label">Servico <span className="req">*</span></label>
          <SearchableSelect
            value={serviceId}
            options={serviceOptions}
            placeholder="Selecione um servico..."
            onChange={(value) => {
              setServiceId(value)
              setError(null)
            }}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Quantidade <span className="req">*</span></label>
          <input
            type="text"
            inputMode="numeric"
            className="form-input"
            value={quantityInput}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '')
              setQuantityInput(digits)
              setError(null)
            }}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Vl Mensal colaborador</label>
          <input
            type="text"
            inputMode="numeric"
            className="form-input"
            placeholder="R$ 0,00"
            value={unitValue}
            onChange={(event) => setUnitValue(formatCurrencyMask(event.target.value))}
          />
        </div>
      </div>

      {error ? <div className="alert alert-danger" style={{ marginTop: 16 }}>{error}</div> : null}

      <div className={styles.formActions}>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="button" variant="secondary" onClick={handleAdd}>
          + Incluir servico
        </Button>
      </div>
    </div>
  )
}
