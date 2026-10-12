'use client'

import { useEffect, useRef, useState } from 'react'
import cnpjService from '@/services/cnpjService'
import Button from '@/components/ui/Button'

type LookupResult = {
  razao_social: string
  nome_fantasia: string
  email?: string
  telefone_1?: string
  endereco?: {
    cep?: string
    logradouro?: string
    numero?: string
    complemento?: string
    bairro?: string
    cidade?: string
    uf?: string
  }
}

export default function ClientCnpjLookupField({
  value,
  onChange,
  onLookup,
  error,
  onValidationError,
  disabled = false,
}: {
  value: string
  onChange: (value: string) => void
  onLookup?: (data: LookupResult) => void
  error?: string
  onValidationError?: (message: string) => void
  disabled?: boolean
}) {
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const lastValidatedDigitsRef = useRef('')
  const validationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearLookupFields = () => {
    onLookup?.({
      razao_social: '',
      nome_fantasia: '',
      email: '',
      telefone_1: '',
      endereco: {
        cep: '',
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: '',
        uf: '',
      },
    })
  }

  const validateCurrentCnpj = async (mode: 'typing' | 'lookup' = 'typing') => {
    const digits = cnpjService.clean(value)

    if (digits.length !== 14) {
      return false
    }

    try {
      const result = await cnpjService.validate(value)

      if (!result.valid) {
        clearLookupFields()
        setMessage('CNPJ em formato inválido.')
        onValidationError?.('CNPJ em formato inválido.')
        return false
      }

      if (!result.unique) {
        clearLookupFields()
        setMessage('CNPJ já cadastrado no sistema.')
        onValidationError?.('CNPJ já cadastrado no sistema.')
        return false
      }

      if (mode === 'typing') {
        setMessage('')
      }

      return true
    } catch (err: any) {
      const apiMessage = err?.response?.data?.errors?.cnpj?.[0] || err?.response?.data?.message || 'Falha ao validar o CNPJ.'
      setMessage(apiMessage)
      onValidationError?.(apiMessage)
      return false
    }
  }

  const handleLookup = async () => {
    try {
      setLoading(true)
      setMessage('')
      const isValidForLookup = await validateCurrentCnpj('lookup')

      if (!isValidForLookup) {
        return
      }

      const data = await cnpjService.lookup(value)
      onLookup?.(data)
      setMessage('Dados do CNPJ carregados com sucesso.')
    } catch (err: any) {
      setMessage(err?.response?.data?.errors?.cnpj?.[0] || err?.response?.data?.message || 'Falha ao consultar o CNPJ.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const digits = cnpjService.clean(value)

    if (validationTimeoutRef.current) {
      clearTimeout(validationTimeoutRef.current)
    }

    if (digits.length !== 14 || digits === lastValidatedDigitsRef.current) {
      return
    }

    validationTimeoutRef.current = setTimeout(() => {
      lastValidatedDigitsRef.current = digits
      void validateCurrentCnpj('typing')
    }, 450)

    return () => {
      if (validationTimeoutRef.current) {
        clearTimeout(validationTimeoutRef.current)
      }
    }
  }, [value])

  return (
    <div className={`form-group${error ? ' has-error' : ''}`}>
      <label className="form-label">CNPJ</label>
      <div className="cnpj-lookup-row client-cnpj-lookup-row">
        <div className="client-cnpj-lookup-input">
          <input
            className="form-input"
            value={value}
            disabled={disabled}
            inputMode="numeric"
            placeholder="00.000.000/0000-00"
            onChange={(event) => {
              setMessage('')
              onChange(cnpjService.format(event.target.value))
            }}
            onBlur={() => {
              const digits = cnpjService.clean(value)
              if (digits.length === 14) {
                lastValidatedDigitsRef.current = digits
                void validateCurrentCnpj('typing')
              }
            }}
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => void handleLookup()}
          disabled={loading || disabled}
        >
          {loading ? 'Consultando...' : 'Consultar CNPJ'}
        </Button>
      </div>
      {error ? <span className="form-inline-message error">{error}</span> : null}
      {!error && message ? <span className="form-inline-message info">{message}</span> : null}
    </div>
  )
}
