'use client'

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import CnpjLookupField from '@/components/forms/CnpjLookupField'
import AlertDialog from '@/components/ui/AlertDialog'
import {
  CpanelCompanyLinkedDocumentItem,
  CpanelSecondaryCompanyDocumentPayload,
} from '@/services/cpanelCompanyService'
import { CnpjLookupData } from '@/services/cnpjLookupService'
import { formatCnpj } from '@/lib/cnpj'

type CompanyDocumentModalProps = {
  companyId: number
  documents: CpanelCompanyLinkedDocumentItem[]
  initialDocument?: CpanelCompanyLinkedDocumentItem | null
  isOpen: boolean
  isSaving: boolean
  onClose: () => void
  onSubmit: (payload: CpanelSecondaryCompanyDocumentPayload, documentId?: number) => Promise<void>
}

type FormErrors = Record<string, string>

type DocumentFormState = {
  cnpj: string
  razao_social: string
  nome_fantasia: string
  inscricao_estadual: string
  inscricao_municipal: string
  email: string
  telefone: string
  status: 'ativo' | 'inativo'
  address: {
    cep: string
    rua: string
    numero: string
    complemento: string
    bairro: string
    cidade: string
    uf: string
  }
}

const emptyFormState: DocumentFormState = {
  cnpj: '',
  razao_social: '',
  nome_fantasia: '',
  inscricao_estadual: '',
  inscricao_municipal: '',
  email: '',
  telefone: '',
  status: 'ativo',
  address: {
    cep: '',
    rua: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
  },
}

const onlyDigits = (value: string): string => value.replace(/\D/g, '')

const formatPhone = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 11)

  if (digits.length <= 2) return digits
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

const formatCep = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 8)
  return digits.replace(/^(\d{5})(\d)/, '$1-$2')
}

const mapDocumentToFormState = (document: CpanelCompanyLinkedDocumentItem | null | undefined): DocumentFormState => {
  if (!document) {
    return emptyFormState
  }

  return {
    cnpj: formatCnpj(document.cnpj),
    razao_social: document.razao_social ?? '',
    nome_fantasia: document.nome_fantasia ?? '',
    inscricao_estadual: document.inscricao_estadual ?? '',
    inscricao_municipal: document.inscricao_municipal ?? '',
    email: document.email ?? '',
    telefone: formatPhone(document.telefone ?? ''),
    status: document.status ?? 'ativo',
    address: {
      cep: formatCep(document.address.cep ?? ''),
      rua: document.address.rua ?? '',
      numero: document.address.numero ?? '',
      complemento: document.address.complemento ?? '',
      bairro: document.address.bairro ?? '',
      cidade: document.address.cidade ?? '',
      uf: document.address.uf ?? '',
    },
  }
}

export default function CompanyDocumentModal({
  companyId,
  documents,
  initialDocument,
  isOpen,
  isSaving,
  onClose,
  onSubmit,
}: CompanyDocumentModalProps) {
  const cnpjRef = useRef<HTMLInputElement | null>(null)
  const [formData, setFormData] = useState<DocumentFormState>(emptyFormState)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [showDiscardDialog, setShowDiscardDialog] = useState(false)

  const editingDocumentId = initialDocument?.id
  const currentSnapshot = useMemo(() => JSON.stringify(formData), [formData])
  const initialSnapshot = useMemo(() => JSON.stringify(mapDocumentToFormState(initialDocument)), [initialDocument])
  const isDirty = currentSnapshot !== initialSnapshot
  const visibleFieldErrors = useMemo(
    () => new Set(['cnpj', 'razao_social', 'email', 'address.cep', 'address.rua', 'address.numero', 'address.bairro', 'address.cidade', 'address.uf']),
    [],
  )
  const generalErrors = useMemo(
    () => Object.entries(errors)
      .filter(([field, message]) => Boolean(message) && !visibleFieldErrors.has(field))
      .map(([, message]) => message),
    [errors, visibleFieldErrors],
  )

  useEffect(() => {
    if (!isOpen) {
      return
    }

    setFormData(mapDocumentToFormState(initialDocument))
    setErrors({})
    setSubmitError(null)
    setShowDiscardDialog(false)
  }, [initialDocument, isOpen])

  if (!isOpen) {
    return null
  }

  const updateField = (field: keyof Omit<DocumentFormState, 'address'>, value: string) => {
    setSubmitError(null)
    setErrors((current) => ({ ...current, [field]: '' }))
    setFormData((current) => ({ ...current, [field]: value }))
  }

  const updateAddressField = (field: keyof DocumentFormState['address'], value: string) => {
    setSubmitError(null)
    setErrors((current) => ({ ...current, [`address.${field}`]: '' }))
    setFormData((current) => ({
      ...current,
      address: {
        ...current.address,
        [field]: value,
      },
    }))
  }

  const clearLookupAutofill = () => {
    setFormData((current) => ({
      ...current,
      razao_social: '',
      nome_fantasia: '',
      email: '',
      telefone: '',
      address: {
        ...current.address,
        cep: '',
        rua: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: '',
        uf: '',
      },
    }))
  }

  const applyLookup = (data: CnpjLookupData) => {
    setSubmitError(null)
    setFormData((current) => ({
      ...current,
      razao_social: data.razao_social,
      nome_fantasia: data.nome_fantasia,
      email: data.email || current.email,
      telefone: formatPhone(data.telefone_1 || current.telefone),
      address: {
        ...current.address,
        cep: formatCep(data.endereco.cep),
        rua: data.endereco.logradouro,
        numero: data.endereco.numero,
        complemento: data.endereco.complemento,
        bairro: data.endereco.bairro,
        cidade: data.endereco.cidade,
        uf: data.endereco.uf,
      },
    }))
  }

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {}
    const duplicateCnpj = documents.find((document) => document.id !== editingDocumentId && document.cnpj === onlyDigits(formData.cnpj))

    if (!formData.cnpj.trim()) nextErrors.cnpj = 'Informe o CNPJ.'
    if (duplicateCnpj) nextErrors.cnpj = 'Este CNPJ já está vinculado a esta empresa.'
    if (!formData.razao_social.trim()) nextErrors.razao_social = 'Informe a razão social.'
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) nextErrors.email = 'Informe um e-mail válido.'
    if (!formData.address.cep.trim()) nextErrors['address.cep'] = 'Informe o CEP.'
    if (!formData.address.rua.trim()) nextErrors['address.rua'] = 'Informe a rua.'
    if (!formData.address.numero.trim()) nextErrors['address.numero'] = 'Informe o número.'
    if (!formData.address.bairro.trim()) nextErrors['address.bairro'] = 'Informe o bairro.'
    if (!formData.address.cidade.trim()) nextErrors['address.cidade'] = 'Informe a cidade.'
    if (formData.address.uf.trim().length !== 2) nextErrors['address.uf'] = 'Informe a UF com 2 letras.'

    return nextErrors
  }

  const handleClose = () => {
    if (isSaving) {
      return
    }

    if (isDirty) {
      setShowDiscardDialog(true)
      return
    }

    onClose()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validate()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.cnpj) {
        cnpjRef.current?.focus()
      }
      return
    }

    setErrors({})
    setSubmitError(null)

    try {
      await onSubmit({
        cnpj: formData.cnpj,
        razao_social: formData.razao_social.trim(),
        nome_fantasia: formData.nome_fantasia.trim(),
        inscricao_estadual: formData.inscricao_estadual.trim(),
        inscricao_municipal: formData.inscricao_municipal.trim(),
        email: formData.email.trim(),
        telefone: formData.telefone,
        status: formData.status,
        address: {
          cep: formData.address.cep,
          rua: formData.address.rua.trim(),
          numero: formData.address.numero.trim(),
          complemento: formData.address.complemento.trim(),
          bairro: formData.address.bairro.trim(),
          cidade: formData.address.cidade.trim(),
          uf: formData.address.uf.trim().toUpperCase(),
        },
      }, editingDocumentId)
    } catch (error: any) {
      const apiErrors = error?.response?.data?.errors
      if (apiErrors && typeof apiErrors === 'object') {
        const nextErrors = Object.entries(apiErrors).reduce<FormErrors>((acc, [field, messages]) => {
          if (Array.isArray(messages) && typeof messages[0] === 'string') {
            acc[field] = messages[0]
          }

          return acc
        }, {})

        setErrors(nextErrors)
      } else {
        setSubmitError(error?.response?.data?.message || error?.message || 'Falha ao salvar o CNPJ vinculado.')
      }
    }
  }

  return (
    <div className="modal-backdrop show">
      <div className="modal modal-lg">
        <div className="modal-header">
          <h3>{editingDocumentId ? 'Editar CNPJ Vinculado' : 'Novo CNPJ Vinculado'}</h3>
          <button type="button" className="modal-close" onClick={handleClose} disabled={isSaving}>
            <XMarkIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            {submitError ? <div className="alert alert-danger">{submitError}</div> : null}
            {generalErrors.length > 0 ? <div className="alert alert-danger">{generalErrors[0]}</div> : null}

            <div className="form-grid">
              <CnpjLookupField
                ref={cnpjRef}
                inputId={`linked_document_cnpj_${editingDocumentId ?? 'new'}`}
                value={formData.cnpj}
                required
                compact
                error={errors.cnpj}
                ignoreCompanyId={companyId}
                ignoreDocumentId={editingDocumentId}
                onValueChange={(value) => updateField('cnpj', value)}
                onLookupSuccess={applyLookup}
                onClearAutofill={clearLookupAutofill}
                onDuplicateFound={(duplicate) => {
                  const message = duplicate.company?.id === companyId
                    ? 'Este CNPJ já está vinculado a esta empresa.'
                    : `Já existe uma empresa cadastrada com esse CNPJ: ${duplicate.company?.name ?? ''}`.trim()

                  setErrors((current) => ({
                    ...current,
                    cnpj: message,
                  }))
                }}
              />

              <div className={`form-group${errors.razao_social ? ' has-error' : ''}`}>
                <label className="form-label">Razão social <span className="req">*</span></label>
                <input className="form-input" value={formData.razao_social} onChange={(event) => updateField('razao_social', event.target.value)} />
                {errors.razao_social ? <div className="form-error">{errors.razao_social}</div> : null}
              </div>

              <div className="form-group">
                <label className="form-label">Nome fantasia</label>
                <input className="form-input" value={formData.nome_fantasia} onChange={(event) => updateField('nome_fantasia', event.target.value)} />
              </div>

              <div className="form-group">
                <label className="form-label">Inscrição estadual</label>
                <input className="form-input" value={formData.inscricao_estadual} onChange={(event) => updateField('inscricao_estadual', event.target.value)} />
              </div>

              <div className="form-group">
                <label className="form-label">Inscrição municipal</label>
                <input className="form-input" value={formData.inscricao_municipal} onChange={(event) => updateField('inscricao_municipal', event.target.value)} />
              </div>

              <div className={`form-group${errors['address.cep'] ? ' has-error' : ''}`}>
                <label className="form-label">CEP <span className="req">*</span></label>
                <input className="form-input" value={formData.address.cep} onChange={(event) => updateAddressField('cep', formatCep(event.target.value))} />
                {errors['address.cep'] ? <div className="form-error">{errors['address.cep']}</div> : null}
              </div>

              <div className={`form-group full-width${errors['address.rua'] ? ' has-error' : ''}`}>
                <label className="form-label">Rua <span className="req">*</span></label>
                <input className="form-input" value={formData.address.rua} onChange={(event) => updateAddressField('rua', event.target.value)} />
                {errors['address.rua'] ? <div className="form-error">{errors['address.rua']}</div> : null}
              </div>

              <div className={`form-group${errors['address.numero'] ? ' has-error' : ''}`}>
                <label className="form-label">Número <span className="req">*</span></label>
                <input className="form-input" value={formData.address.numero} onChange={(event) => updateAddressField('numero', event.target.value)} />
                {errors['address.numero'] ? <div className="form-error">{errors['address.numero']}</div> : null}
              </div>

              <div className="form-group">
                <label className="form-label">Complemento</label>
                <input className="form-input" value={formData.address.complemento} onChange={(event) => updateAddressField('complemento', event.target.value)} />
              </div>

              <div className={`form-group${errors['address.bairro'] ? ' has-error' : ''}`}>
                <label className="form-label">Bairro <span className="req">*</span></label>
                <input className="form-input" value={formData.address.bairro} onChange={(event) => updateAddressField('bairro', event.target.value)} />
                {errors['address.bairro'] ? <div className="form-error">{errors['address.bairro']}</div> : null}
              </div>

              <div className={`form-group${errors['address.cidade'] ? ' has-error' : ''}`}>
                <label className="form-label">Cidade <span className="req">*</span></label>
                <input className="form-input" value={formData.address.cidade} onChange={(event) => updateAddressField('cidade', event.target.value)} />
                {errors['address.cidade'] ? <div className="form-error">{errors['address.cidade']}</div> : null}
              </div>

              <div className={`form-group${errors['address.uf'] ? ' has-error' : ''}`}>
                <label className="form-label">UF <span className="req">*</span></label>
                <input className="form-input" value={formData.address.uf} onChange={(event) => updateAddressField('uf', event.target.value.toUpperCase().slice(0, 2))} />
                {errors['address.uf'] ? <div className="form-error">{errors['address.uf']}</div> : null}
              </div>

              <div className={`form-group${errors.email ? ' has-error' : ''}`}>
                <label className="form-label">Email</label>
                <input type="email" className="form-input" value={formData.email} onChange={(event) => updateField('email', event.target.value)} />
                {errors.email ? <div className="form-error">{errors.email}</div> : null}
              </div>

              <div className="form-group">
                <label className="form-label">Telefone</label>
                <input className="form-input" value={formData.telefone} onChange={(event) => updateField('telefone', formatPhone(event.target.value))} />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={formData.status} onChange={(event) => updateField('status', event.target.value as 'ativo' | 'inativo')}>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={handleClose} disabled={isSaving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Salvando...' : 'Salvar CNPJ'}
            </button>
          </div>
        </form>
      </div>

      {showDiscardDialog ? (
        <AlertDialog
          type="warning"
          title="Descartar alterações"
          message="Existem alterações não salvas neste CNPJ. Deseja fechar mesmo assim?"
          confirmText="Descartar"
          onClose={() => setShowDiscardDialog(false)}
          onConfirm={() => {
            setShowDiscardDialog(false)
            onClose()
          }}
        />
      ) : null}
    </div>
  )
}
