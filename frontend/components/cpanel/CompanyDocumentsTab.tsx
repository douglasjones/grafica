'use client'

import { useEffect, useMemo, useState } from 'react'
import { NoSymbolIcon, PencilSquareIcon, StarIcon } from '@heroicons/react/24/outline'
import CompanyDocumentModal from '@/components/cpanel/CompanyDocumentModal'
import IconActionButton from '@/components/ui/IconActionButton'
import {
  cpanelCompanyService,
  CpanelCompanyLinkedDocumentItem,
  CpanelSecondaryCompanyDocumentPayload,
} from '@/services/cpanelCompanyService'
import { formatCnpj } from '@/lib/cnpj'

type CompanyDocumentsTabProps = {
  companyId: number
  createdMessage?: boolean
  onDirtyChange?: (isDirty: boolean) => void
}

type ConfirmAction =
  | { type: 'remove'; document: CpanelCompanyLinkedDocumentItem }
  | { type: 'set-main'; document: CpanelCompanyLinkedDocumentItem }
  | null

const formatLocation = (document: CpanelCompanyLinkedDocumentItem): string => {
  const city = document.address.cidade?.trim()
  const uf = document.address.uf?.trim()

  if (city && uf) return `${city}/${uf}`
  if (city) return city
  if (uf) return uf
  return '-'
}

const getStatusLabel = (status: string): string => (status === 'inativo' ? 'Inativo' : 'Ativo')

export default function CompanyDocumentsTab({ companyId, createdMessage = false, onDirtyChange }: CompanyDocumentsTabProps) {
  const [documents, setDocuments] = useState<CpanelCompanyLinkedDocumentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(
    createdMessage ? 'Empresa criada com sucesso. Adicione os CNPJs secundários se necessário.' : null,
  )
  const [modalOpen, setModalOpen] = useState(false)
  const [editingDocument, setEditingDocument] = useState<CpanelCompanyLinkedDocumentItem | null>(null)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)

  const hasPendingChanges = modalOpen || saving

  useEffect(() => {
    onDirtyChange?.(hasPendingChanges)
  }, [hasPendingChanges, onDirtyChange])

  const loadDocuments = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await cpanelCompanyService.listDocuments(companyId)
      setDocuments(response)
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao carregar os CNPJs vinculados.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDocuments()
  }, [companyId])

  const documentsCountLabel = useMemo(() => `${documents.length} CNPJ${documents.length === 1 ? '' : 's'} vinculado${documents.length === 1 ? '' : 's'}`, [documents.length])

  const handleCreate = () => {
    setEditingDocument(null)
    setModalOpen(true)
    setSuccessMessage(null)
  }

  const handleEdit = (document: CpanelCompanyLinkedDocumentItem) => {
    setEditingDocument(document)
    setModalOpen(true)
    setSuccessMessage(null)
  }

  const handleSubmit = async (payload: CpanelSecondaryCompanyDocumentPayload, documentId?: number) => {
    setSaving(true)

    try {
      if (documentId) {
        await cpanelCompanyService.updateDocument(companyId, documentId, payload)
        setSuccessMessage('CNPJ vinculado atualizado com sucesso.')
      } else {
        await cpanelCompanyService.createDocument(companyId, payload)
        setSuccessMessage('CNPJ vinculado cadastrado com sucesso.')
      }

      setModalOpen(false)
      setEditingDocument(null)
      await loadDocuments()
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async () => {
    if (!confirmAction || confirmAction.type !== 'remove') {
      return
    }

    try {
      setSaving(true)
      await cpanelCompanyService.removeDocument(companyId, confirmAction.document.id)
      setSuccessMessage('CNPJ vinculado removido com sucesso.')
      setConfirmAction(null)
      await loadDocuments()
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao remover o CNPJ vinculado.')
    } finally {
      setSaving(false)
    }
  }

  const handleSetMain = async () => {
    if (!confirmAction || confirmAction.type !== 'set-main') {
      return
    }

    try {
      setSaving(true)
      await cpanelCompanyService.setMainDocument(companyId, confirmAction.document.id)
      setSuccessMessage('CNPJ principal atualizado com sucesso.')
      setConfirmAction(null)
      await loadDocuments()
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Falha ao definir o CNPJ principal.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="form-card">
      <div className="form-card-header">
        <div>
          <h3>CNPJs Vinculados</h3>
          <p>Gerencie os CNPJs operacionais vinculados a esta empresa em uma lista centralizada.</p>
        </div>

        <button type="button" className="btn btn-primary" onClick={handleCreate} disabled={saving}>
          Novo CNPJ
        </button>
      </div>

      <div className="form-card-body">
        {error ? <div className="alert alert-danger">{error}</div> : null}
        {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

        <div className="table-meta">
          <span>{documentsCountLabel}</span>
        </div>

        {loading ? (
          <div className="table-empty">Carregando CNPJs vinculados...</div>
        ) : documents.length === 0 ? (
          <div className="table-empty">Nenhum CNPJ vinculado encontrado além do principal.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>CNPJ</th>
                  <th>Razão social</th>
                  <th>Cidade/UF</th>
                  <th>Status</th>
                  <th>Principal</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id}>
                    <td>{formatCnpj(document.cnpj)}</td>
                    <td>{document.razao_social}</td>
                    <td>{formatLocation(document)}</td>
                    <td><span className={`badge ${document.status === 'inativo' ? 'badge-suspended' : 'badge-active'}`}>{getStatusLabel(document.status)}</span></td>
                    <td>{document.is_main ? <span className="badge badge-info">Principal</span> : '-'}</td>
                    <td>
                      <div className="table-actions">
                        <IconActionButton
                          tooltip="Editar CNPJ"
                          onClick={() => handleEdit(document)}
                          disabled={saving}
                        >
                          <PencilSquareIcon className="bi" />
                        </IconActionButton>
                        <IconActionButton
                          tooltip={document.is_main ? 'Este CNPJ já é o principal.' : 'Definir este CNPJ como principal.'}
                          onClick={() => setConfirmAction({ type: 'set-main', document })}
                          disabled={saving || document.is_main}
                        >
                          <StarIcon className="bi" />
                        </IconActionButton>
                        <IconActionButton
                          tooltip={document.is_main ? 'O CNPJ principal não pode ser removido.' : 'Remover CNPJ vinculado.'}
                          className={document.is_main ? 'is-disabled' : 'btn-danger-outline'}
                          onClick={() => setConfirmAction({ type: 'remove', document })}
                          disabled={saving || document.is_main}
                        >
                          <NoSymbolIcon className="bi" />
                        </IconActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CompanyDocumentModal
        companyId={companyId}
        documents={documents}
        initialDocument={editingDocument}
        isOpen={modalOpen}
        isSaving={saving}
        onClose={() => {
          setModalOpen(false)
          setEditingDocument(null)
        }}
        onSubmit={handleSubmit}
      />

      {confirmAction ? (
        <div className="modal-backdrop show">
          <div className="modal">
            <div className="modal-header">
              <h3>{confirmAction.type === 'remove' ? 'Remover CNPJ Vinculado' : 'Definir CNPJ Principal'}</h3>
            </div>
            <div className="modal-body">
              <p>
                {confirmAction.type === 'remove'
                  ? `Deseja remover o CNPJ ${formatCnpj(confirmAction.document.cnpj)} da empresa?`
                  : `Deseja definir o CNPJ ${formatCnpj(confirmAction.document.cnpj)} como principal desta empresa?`}
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmAction(null)} disabled={saving}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmAction.type === 'remove' ? handleRemove : handleSetMain}
                disabled={saving}
              >
                {saving ? 'Processando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
