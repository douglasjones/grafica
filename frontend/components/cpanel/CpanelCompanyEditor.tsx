'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import CompanyForm from '@/components/cpanel/CompanyForm'
import CompanyDocumentsTab from '@/components/cpanel/CompanyDocumentsTab'
import AlertDialog from '@/components/ui/AlertDialog'
import Tabs, { type TabsItem } from '@/components/ui/Tabs'

type TabKey = 'dados' | 'cnpjs'

type CpanelCompanyEditorProps = {
  companyId: number
}

const tabs: Array<TabsItem<TabKey>> = [
  { key: 'dados', label: 'Dados da Empresa' },
  { key: 'cnpjs', label: 'CNPJs Vinculados' },
]

export default function CpanelCompanyEditor({ companyId }: CpanelCompanyEditorProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const requestedTab = searchParams.get('aba')
  const created = searchParams.get('criada') === '1'
  const [activeTab, setActiveTab] = useState<TabKey>(requestedTab === 'cnpjs' ? 'cnpjs' : 'dados')
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [pendingTab, setPendingTab] = useState<TabKey | null>(null)

  const subtitle = useMemo(
    () =>
      activeTab === 'cnpjs'
        ? 'Gerencie os CNPJs operacionais vinculados a esta empresa.'
        : 'Atualize os dados cadastrais, contato, plano e administrador da empresa.',
    [activeTab],
  )

  const changeTab = (nextTab: TabKey) => {
    if (nextTab === activeTab) {
      return
    }

    if (hasUnsavedChanges) {
      setPendingTab(nextTab)
      return
    }

    applyTabChange(nextTab)
  }

  const applyTabChange = (nextTab: TabKey) => {
    setActiveTab(nextTab)
    const params = new URLSearchParams(searchParams.toString())
    params.set('aba', nextTab)
    if (nextTab !== 'cnpjs') {
      params.delete('criada')
    }
    router.replace(`/cpanel/empresas/${companyId}?${params.toString()}`)
  }

  return (
    <div>
      <div className="breadcrumb">Cpainel / Empresas / Editar Empresa</div>

      <div className="page-header">
        <div>
          <h1>Editar Empresa</h1>
          <p>{subtitle}</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push('/cpanel/empresas')}>
            <ArrowLeftIcon className="bi" />
            Voltar
          </button>
        </div>
      </div>

      <Tabs items={tabs} activeKey={activeTab} onChange={changeTab} ariaLabel="Abas do editor da empresa" />

      {activeTab === 'dados' ? (
        <CompanyForm
          mode="edit"
          companyId={companyId}
          embedded
          showDocumentsSection={false}
          onDirtyChange={setHasUnsavedChanges}
        />
      ) : (
        <CompanyDocumentsTab companyId={companyId} createdMessage={created} onDirtyChange={setHasUnsavedChanges} />
      )}

      {pendingTab ? (
        <AlertDialog
          type="warning"
          title="Alterações não salvas"
          message="Existem alterações não salvas. Deseja trocar de aba mesmo assim?"
          confirmText="Trocar aba"
          onClose={() => setPendingTab(null)}
          onConfirm={() => {
            const nextTab = pendingTab
            setPendingTab(null)
            if (nextTab) {
              applyTabChange(nextTab)
            }
          }}
        />
      ) : null}
    </div>
  )
}
