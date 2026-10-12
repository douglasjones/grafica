'use client'

import { ForwardedRef, forwardRef, useState } from 'react'
import { BuildingOffice2Icon } from '@heroicons/react/24/outline'
import { cnpjLookupService, CnpjLookupData, DuplicateCnpjResult } from '@/services/cnpjLookupService'
import { formatCnpj, isValidCnpj } from '@/lib/cnpj'

type CnpjLookupFieldProps = {
  value: string
  inputId?: string
  disabled?: boolean
  required?: boolean
  error?: string
  compact?: boolean
  scope?: 'cpanel' | 'company'
  ignoreCompanyId?: number
  ignoreDocumentId?: number
  onValueChange: (value: string) => void
  onLookupSuccess: (data: CnpjLookupData) => void
  onDuplicateFound?: (duplicate: DuplicateCnpjResult) => void
  onClearAutofill?: () => void
}

function CnpjLookupField(
  {
    value,
    inputId,
    disabled,
    required,
    error,
    compact = false,
    scope = 'cpanel',
    ignoreCompanyId,
    ignoreDocumentId,
    onValueChange,
    onLookupSuccess,
    onDuplicateFound,
    onClearAutofill,
  }: CnpjLookupFieldProps,
  ref: ForwardedRef<HTMLInputElement>,
) {
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [messageType, setMessageType] = useState<'error' | 'success' | 'info' | null>(null)

  const handleLookup = async () => {
    setMessage(null)
    setMessageType(null)

    if (!isValidCnpj(value)) {
      onClearAutofill?.()
      setMessage('CNPJ em formato inválido.')
      setMessageType('error')
      return
    }

    try {
      setIsLoading(true)

      const duplicate = await cnpjLookupService.checkDuplicate(value, {
        scope,
        ignoreCompanyId,
        ignoreDocumentId,
      })
      if (duplicate.exists) {
        onDuplicateFound?.(duplicate)
        onClearAutofill?.()
        setMessage(`Já existe uma empresa com esse CNPJ${duplicate.company ? `: ${duplicate.company.name}` : ''}.`)
        setMessageType('error')
        return
      }

      const data = await cnpjLookupService.lookup(value, scope)
      onLookupSuccess(data)
      setMessage('Dados do CNPJ carregados com sucesso.')
      setMessageType('success')
    } catch (error: any) {
      setMessage(error?.response?.data?.errors?.cnpj?.[0] || error?.response?.data?.message || error?.message || 'Falha ao consultar o CNPJ.')
      setMessageType('error')
    } finally {
      setIsLoading(false)
    }
  }

  const helperMessage = error || message
  const helperClass = error ? 'error' : (messageType ?? 'info')

  return (
    <div className={`form-group${error ? ' has-error' : ''}`}>
      <label className="form-label" htmlFor={inputId}>
        CNPJ {required ? <span className="req">*</span> : null}
      </label>

      <div className={compact ? 'cnpj-lookup-row' : ''}>
        <div className="input-wrap">
          <BuildingOffice2Icon className="icon-l" />
          <input
            ref={ref}
            id={inputId}
            className="form-input has-icon"
            value={value}
            disabled={disabled}
            inputMode="numeric"
            placeholder="00.000.000/0000-00"
            onChange={(event) => {
              setMessage(null)
              setMessageType(null)
              onValueChange(formatCnpj(event.target.value))
            }}
          />
        </div>

        {compact ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm cnpj-lookup-button"
            disabled={disabled || isLoading}
            onClick={() => void handleLookup()}
          >
            {isLoading ? 'Consultando...' : 'Consultar CNPJ'}
          </button>
        ) : null}
      </div>

      <div className={compact ? 'form-group-actions compact' : 'form-group-actions'}>
        {!compact ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={disabled || isLoading}
            onClick={() => void handleLookup()}
          >
            {isLoading ? 'Consultando...' : 'Consultar CNPJ'}
          </button>
        ) : null}

        {helperMessage ? <span className={`form-inline-message ${helperClass}`}>{helperMessage}</span> : null}
      </div>
    </div>
  )
}

export default forwardRef(CnpjLookupField)
