'use client'

import { AtSymbolIcon, InformationCircleIcon, KeyIcon } from '@heroicons/react/24/outline'

type TemporaryCredentialsModalProps = {
  credentials: {
    email: string
    password: string
  }
  title?: string
  description?: string
  confirmLabel?: string
  onClose: () => void
}

export default function TemporaryCredentialsModal({
  credentials,
  title = 'Credenciais de Primeiro Acesso',
  description = 'Envie ao usuário criado as credenciais abaixo. O usuário será obrigado a trocar a senha no primeiro acesso.',
  confirmLabel = 'Continuar',
  onClose,
}: TemporaryCredentialsModalProps) {
  const handleCopy = async () => {
    await navigator.clipboard.writeText(`Email: ${credentials.email}\nSenha temporária: ${credentials.password}`)
  }

  return (
    <div className="modal-backdrop show">
      <div className="modal">
        <div className="modal-header">
          <h3>{title}</h3>
        </div>
        <div className="modal-body">
          <div className="alert alert-info" style={{ marginBottom: 20 }}>
            <InformationCircleIcon />
            <div>{description}</div>
          </div>
          <div className="form-grid">
            <div className="form-group full-width">
              <label className="form-label">
                <AtSymbolIcon style={{ width: 16, height: 16 }} />
                E-mail
              </label>
              <input className="form-input" value={credentials.email} readOnly />
            </div>
            <div className="form-group full-width">
              <label className="form-label">
                <KeyIcon style={{ width: 16, height: 16 }} />
                Senha temporária
              </label>
              <input className="form-input" value={credentials.password} readOnly />
              <div className="form-hint">Esta senha deve ser informada ao usuário e será exibida apenas uma vez.</div>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={() => void handleCopy()}>
            Copiar credenciais
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
