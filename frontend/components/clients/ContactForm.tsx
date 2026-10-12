'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import type { ClientContact, ClientContactPayload } from '@/services/clientContactService'

const emptyPayload: ClientContactPayload = {
  name: '',
  role: 'comercial',
  email: null,
  phone: null,
  mobile: null,
  is_whatsapp: false,
  is_main: false,
  notes: null,
}

export default function ContactForm({
  formId,
  initialData,
  onSubmit,
  onCancel,
  showActions = true,
}: {
  formId?: string
  initialData?: ClientContact | null
  onSubmit: (payload: ClientContactPayload) => Promise<void>
  onCancel?: () => void
  showActions?: boolean
}) {
  const [form, setForm] = useState<ClientContactPayload>(initialData ?? emptyPayload)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    try {
      setSaving(true)
      setError('')
      await onSubmit(form)
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Não foi possível salvar o contato.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form id={formId} onSubmit={handleSubmit}>
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Nome</label>
          <input className="form-input" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
        </div>
        <div className="form-group">
          <label className="form-label">Área</label>
          <select className="form-select" value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as ClientContactPayload['role'] }))}>
            <option value="comercial">Comercial</option>
            <option value="financeiro">Financeiro</option>
            <option value="administrativo">Administrativo</option>
            <option value="operacional">Operacional</option>
            <option value="diretoria">Diretoria</option>
            <option value="outro">Outro</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">E-mail</label>
          <input className="form-input" value={form.email || ''} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value || null }))} />
        </div>
        <div className="form-group">
          <label className="form-label">Telefone</label>
          <input className="form-input" value={form.phone || ''} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value || null }))} />
        </div>
        <div className="form-group">
          <label className="form-label">Celular</label>
          <input className="form-input" value={form.mobile || ''} onChange={(event) => setForm((current) => ({ ...current, mobile: event.target.value || null }))} />
        </div>
        <div className="form-group full-width">
          <label className="form-label">Observações</label>
          <textarea className="form-textarea" value={form.notes || ''} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value || null }))} />
        </div>
        <label className="switchRow">
          <input className="switchInput" type="checkbox" checked={form.is_whatsapp} onChange={(event) => setForm((current) => ({ ...current, is_whatsapp: event.target.checked }))} />
          <span className="switchControl"><span className="switchThumb" /></span>
          <span className="switchText">Aceita WhatsApp</span>
        </label>
        <label className="switchRow">
          <input className="switchInput" type="checkbox" checked={form.is_main} onChange={(event) => setForm((current) => ({ ...current, is_main: event.target.checked }))} />
          <span className="switchControl"><span className="switchThumb" /></span>
          <span className="switchText">Definir como principal</span>
        </label>
      </div>
      {error ? <div className="alert alert-danger">{error}</div> : null}
      {showActions && onCancel ? (
        <div className="form-footer">
          <div />
          <div className="form-footer-actions">
            <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Salvando...' : 'Salvar contato'}</Button>
          </div>
        </div>
      ) : null}
    </form>
  )
}
