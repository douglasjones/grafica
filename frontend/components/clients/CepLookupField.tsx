'use client'

import { useState } from 'react'
import { lookupCep } from '@/services/cepService'

export default function CepLookupField({
  value,
  onChange,
  onLookup,
  error,
  disabled = false,
}: {
  value: string
  onChange: (value: string) => void
  onLookup?: (data: { cep: string; logradouro: string; complemento: string; bairro: string; localidade: string; uf: string } | null) => void
  error?: string
  disabled?: boolean
}) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const formatCep = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8)
    return digits.replace(/^(\d{5})(\d)/, '$1-$2')
  }

  const handleLookup = async () => {
    try {
      setLoading(true)
      setMessage('')
      const data = await lookupCep(value)
      onLookup?.(data)
      setMessage(data ? 'Endereço carregado pelo CEP.' : 'CEP não encontrado. Preencha manualmente.')
    } catch (err: any) {
      setMessage(err?.message || 'Falha ao consultar o CEP.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`form-group${error ? ' has-error' : ''}`}>
      <label className="form-label">CEP <span className="req">*</span></label>
      <div className="cnpj-lookup-row client-cnpj-lookup-row">
        <div className="client-cnpj-lookup-input">
          <input
            className="form-input"
            value={value}
            disabled={disabled}
            inputMode="numeric"
            placeholder="00000-000"
            onChange={(event) => onChange(formatCep(event.target.value))}
          />
        </div>
        <button type="button" className="btn btn-sm cnpj-lookup-button cnpj-lookup-button-accent" onClick={() => void handleLookup()} disabled={loading || disabled}>
          {loading ? 'Consultando...' : 'Buscar CEP'}
        </button>
      </div>
      {error ? <span className="form-inline-message error">{error}</span> : null}
      {!error && message ? <span className="form-inline-message info">{message}</span> : null}
    </div>
  )
}
