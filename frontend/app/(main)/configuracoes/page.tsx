'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircleIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  StarIcon,
} from '@heroicons/react/24/outline';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import AlertDialog from '@/components/ui/AlertDialog';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import { companyProfileService, CompanyProfileData, UpdateCompanyProfilePayload } from '@/services/companyProfileService';
import {
  companyDocumentService,
  CompanyDocumentData,
} from '@/services/companyDocumentService';
import { CNPJService } from '@/services/cnpj.service';
import { settingsPermissionService, SettingsPermissionFlags } from '@/services/settingsPermissionService';
import { companyService, CompanyServiceItem } from '@/services/companyService';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import DataGrid, { type DataGridColumn, type DataGridFilter } from '@/components/ui/DataGrid';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import { useAuth } from '@/hooks/useAuth';
import type { MenuItem } from '@/types/menu';

type ConfirmState = {
  open: boolean
  title: string
  message: string
  onConfirm: (() => Promise<void>) | null
}

type SettingsTab = 'perfil' | 'cnpjs' | 'modulos'
type ProfileFormState = UpdateCompanyProfilePayload
type ProfileFormErrors = Record<string, string>
const emptyAddress = {
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
}

const emptyProfileForm: ProfileFormState = {
  name: '',
  razao_social: '',
  nome_fantasia: '',
  email: '',
  telefone: '',
  corporate_email: '',
  timezone: '',
  endereco: emptyAddress,
}

const hasSettingsModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'settings'
      || item.route === '/configuracoes'
      || item.route === '/settings'

    return matchesCurrentItem || hasSettingsModuleAccess(item.children || [])
  })

const formatCnpj = (value: string | null | undefined): string => {
  const digits = (value || '').replace(/\D/g, '').slice(0, 14)
  if (!digits) return '-'
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

const digitsOnly = (value: string): string => value.replace(/\D/g, '')

const formatCepInput = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 8)
  return digits.replace(/^(\d{5})(\d)/, '$1-$2')
}

const formatPhoneInput = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 11)

  if (digits.length <= 2) return digits
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

const firstValidationError = (err: any): string | null => {
  const errors = err?.response?.data?.errors
  if (!errors || typeof errors !== 'object') {
    return null
  }

  const first = Object.values(errors).flat()[0]
  return typeof first === 'string' ? first : null
}

const companyStatusLabel = (status: string | null | undefined): string => {
  const normalized = (status || '').trim().toLowerCase()

  if (!normalized) return '-'
  if (normalized === 'active' || normalized === 'ativo') return 'Ativa'
  if (normalized === 'inactive' || normalized === 'inativo') return 'Inativa'
  if (normalized === 'suspended' || normalized === 'suspenso') return 'Suspensa'

  return status || '-'
}

const formatAddress = (address: CompanyProfileData['endereco'] | undefined | null): string => {
  if (!address) return '-'

  const base = [address.rua, address.numero].filter(Boolean).join(', ')
  const extras = [address.complemento, address.bairro].filter(Boolean).join(' - ')
  const city = [address.cidade, address.uf].filter(Boolean).join('/')
  const cep = address.cep ? `CEP ${address.cep}` : ''

  return [base, extras, city, cep].filter(Boolean).join(', ') || '-'
}

const normalizeProfileForm = (profile: CompanyProfileData): ProfileFormState => ({
  name: profile.name || '',
  razao_social: profile.razao_social || '',
  nome_fantasia: profile.nome_fantasia || '',
  email: profile.email || '',
  telefone: formatPhoneInput(profile.telefone || ''),
  corporate_email: profile.corporate_email || '',
  timezone: profile.timezone || '',
  endereco: {
    cep: formatCepInput(profile.endereco?.cep || ''),
    rua: profile.endereco?.rua || '',
    numero: profile.endereco?.numero || '',
    complemento: profile.endereco?.complemento || '',
    bairro: profile.endereco?.bairro || '',
    cidade: profile.endereco?.cidade || '',
    uf: profile.endereco?.uf || '',
  },
})

import { Suspense } from 'react'

export default function SettingsPageWrapper() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <SettingsPage />
    </Suspense>
  )
}

function SettingsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const contextualOrigin = searchParams.get('from')
  const { user, menu, company } = useAuth()
  const razaoSocialRef = useRef<HTMLInputElement | null>(null)
  const [profile, setProfile] = useState<CompanyProfileData | null>(null)
  const [profileForm, setProfileForm] = useState<ProfileFormState>(emptyProfileForm)
  const [profileErrors, setProfileErrors] = useState<ProfileFormErrors>({})
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [documents, setDocuments] = useState<CompanyDocumentData[]>([])
  const [permissions, setPermissions] = useState<SettingsPermissionFlags>({
    canView: false,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [busyDocumentId, setBusyDocumentId] = useState<number | null>(null)
  const [documentError, setDocumentError] = useState<string | null>(null)
  const [pageError, setPageError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [principalFilter, setPrincipalFilter] = useState('')
  const [activeTab, setActiveTab] = useState<SettingsTab>('perfil')
  const [modules, setModules] = useState<CompanyServiceItem[]>([])
  const [modulesError, setModulesError] = useState<string | null>(null)
  const [modulesSuccessMessage, setModulesSuccessMessage] = useState<string | null>(null)
  const [busyModuleId, setBusyModuleId] = useState<number | null>(null)
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    onConfirm: null,
  })

  const canManageProfile = permissions.canUpdate
  const canCreateDocument = permissions.canCreate
  const canUpdateDocument = permissions.canUpdate
  const canDeleteDocument = permissions.canDelete
  const tabs: Array<TabsItem<SettingsTab>> = [
    { key: 'perfil', label: 'Perfil da Empresa' },
    { key: 'cnpjs', label: 'CNPJs' },
    { key: 'modulos', label: 'Módulos' },
  ]

  const filteredDocuments = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()

    return documents.filter((document) => {
      const matchesSearch =
        !query ||
        formatCnpj(document.cnpj).toLowerCase().includes(query) ||
        (document.razao_social || '').toLowerCase().includes(query)

      const matchesStatus = !statusFilter || document.status === statusFilter
      const matchesPrincipal =
        !principalFilter ||
        (principalFilter === 'sim' ? document.is_main : !document.is_main)

      return matchesSearch && matchesStatus && matchesPrincipal
    })
  }, [documents, principalFilter, searchTerm, statusFilter])

  const loadPage = async () => {
    try {
      setIsLoading(true)
      setPageError(null)

      const menuGrantsSettingsAccess = hasSettingsModuleAccess(menu)
      let nextPermissions: SettingsPermissionFlags

      try {
        nextPermissions = await settingsPermissionService.get(user?.group_id)
      } catch {
        nextPermissions = menuGrantsSettingsAccess
          ? {
              canView: true,
              canCreate: true,
              canUpdate: true,
              canDelete: true,
            }
          : {
              canView: false,
              canCreate: false,
              canUpdate: false,
              canDelete: false,
            }
      }

      if (!nextPermissions.canView && menuGrantsSettingsAccess) {
        nextPermissions = {
          canView: true,
          canCreate: true,
          canUpdate: true,
          canDelete: true,
        }
      }

      setPermissions(nextPermissions)

      if (!nextPermissions.canView) {
        setProfile(null)
        setDocuments([])
        return
      }

      const [nextProfile, nextDocuments, nextModules] = await Promise.all([
        companyProfileService.get(),
        companyDocumentService.list(),
        companyService.list(),
      ])

      setProfile(nextProfile)
      setProfileForm(normalizeProfileForm(nextProfile))
      setDocuments(nextDocuments)
      setModules(nextModules)
    } catch (err: any) {
      setPageError(err?.response?.data?.message || err?.message || 'Falha ao carregar configurações da empresa.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadPage()
  }, [company?.company_id, menu, user?.group_id])

  useEffect(() => {
    const tab = searchParams.get('tab')
    if (tab === 'perfil' || tab === 'cnpjs' || tab === 'modulos') {
      setActiveTab(tab)
      return
    }
    setActiveTab('perfil')
  }, [searchParams])

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab)
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', tab)
    router.replace(`/configuracoes?${params.toString()}`)
  }

  const reloadDocumentsAndProfile = async () => {
    const [nextProfile, nextDocuments, nextModules] = await Promise.all([
      companyProfileService.get(),
      companyDocumentService.list(),
      companyService.list(),
    ])

    setProfile(nextProfile)
    setProfileForm(normalizeProfileForm(nextProfile))
    setDocuments(nextDocuments)
    setModules(nextModules)
  }

  const reloadModules = async () => {
    const nextModules = await companyService.list()
    setModules(nextModules)
  }

  const handleToggleModule = async (module: CompanyServiceItem) => {
    try {
      setBusyModuleId(module.id)
      setModulesError(null)
      setModulesSuccessMessage(null)

      await companyService.update(module.id, !module.is_enabled)

      setModulesSuccessMessage(
        module.is_enabled
          ? `Módulo "${module.name}" desativado para esta empresa.`
          : `Módulo "${module.name}" ativado para esta empresa.`
      )

      await reloadModules()
    } catch (err: any) {
      setModulesError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao atualizar o módulo.')
    } finally {
      setBusyModuleId(null)
    }
  }

  const handleProfileFieldChange = (field: keyof ProfileFormState, value: string) => {
    setProfileErrors((prev) => ({ ...prev, [field]: '' }))
    setPageError(null)
    setSuccessMessage(null)
    setProfileForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleProfileAddressFieldChange = (field: keyof ProfileFormState['endereco'], value: string) => {
    setProfileErrors((prev) => ({ ...prev, [`endereco.${field}`]: '' }))
    setPageError(null)
    setSuccessMessage(null)
    setProfileForm((prev) => ({
      ...prev,
      endereco: {
        ...prev.endereco,
        [field]: value,
      },
    }))
  }

  const validateProfileForm = (): ProfileFormErrors => {
    const nextErrors: ProfileFormErrors = {}

    if (!profileForm.name.trim()) nextErrors.name = 'Informe o nome da conta.'
    if (!profileForm.razao_social.trim()) nextErrors.razao_social = 'Informe a razão social.'
    if (!profileForm.email?.trim()) {
      nextErrors.email = 'Informe o e-mail.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileForm.email.trim())) {
      nextErrors.email = 'Informe um e-mail válido.'
    }
    if (profileForm.corporate_email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileForm.corporate_email.trim())) {
      nextErrors.corporate_email = 'Informe um e-mail corporativo válido.'
    }
    if (digitsOnly(profileForm.endereco.cep).length !== 8) nextErrors['endereco.cep'] = 'Informe um CEP com 8 dígitos.'
    if (!profileForm.endereco.rua.trim()) nextErrors['endereco.rua'] = 'Informe a rua.'
    if (!profileForm.endereco.numero.trim()) nextErrors['endereco.numero'] = 'Informe o número.'
    if (!profileForm.endereco.bairro.trim()) nextErrors['endereco.bairro'] = 'Informe o bairro.'
    if (!profileForm.endereco.cidade.trim()) nextErrors['endereco.cidade'] = 'Informe a cidade.'
    if (profileForm.endereco.uf.trim().length !== 2) nextErrors['endereco.uf'] = 'Informe a UF com 2 letras.'

    return nextErrors
  }

  const buildProfilePayload = (): UpdateCompanyProfilePayload => ({
    name: profileForm.name.trim(),
    razao_social: profileForm.razao_social.trim(),
    nome_fantasia: profileForm.nome_fantasia?.trim() || null,
    email: profileForm.email?.trim() || null,
    telefone: digitsOnly(profileForm.telefone || '') || null,
    corporate_email: profileForm.corporate_email?.trim() || null,
    timezone: profileForm.timezone?.trim() || null,
    endereco: {
      cep: digitsOnly(profileForm.endereco.cep),
      rua: profileForm.endereco.rua.trim(),
      numero: profileForm.endereco.numero.trim(),
      complemento: profileForm.endereco.complemento?.trim() || '',
      bairro: profileForm.endereco.bairro.trim(),
      cidade: profileForm.endereco.cidade.trim(),
      uf: profileForm.endereco.uf.trim().toUpperCase(),
    },
  })

  const handleStartEditProfile = () => {
    if (!profile) return
    setProfileForm(normalizeProfileForm(profile))
    setProfileErrors({})
    setPageError(null)
    setSuccessMessage(null)
    setIsEditingProfile(true)
  }

  const handleCancelEditProfile = () => {
    if (profile) {
      setProfileForm(normalizeProfileForm(profile))
    }
    setProfileErrors({})
    setIsEditingProfile(false)
  }

  const handleSaveProfile = async () => {
    const nextErrors = validateProfileForm()
    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors)
      razaoSocialRef.current?.focus()
      return
    }

    try {
      setIsSavingProfile(true)
      setPageError(null)
      setSuccessMessage(null)
      const updatedProfile = await companyProfileService.update(buildProfilePayload())
      setProfile(updatedProfile)
      setProfileForm(normalizeProfileForm(updatedProfile))
      setIsEditingProfile(false)
      setSuccessMessage('Perfil da empresa atualizado com sucesso.')
    } catch (err: any) {
      setPageError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao salvar o perfil da empresa.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  const requestConfirm = (title: string, message: string, onConfirm: () => Promise<void>) => {
    setConfirmState({
      open: true,
      title,
      message,
      onConfirm,
    })
  }

  const closeConfirm = () => {
    setConfirmState({
      open: false,
      title: '',
      message: '',
      onConfirm: null,
    })
  }

  const handleSetMain = (document: CompanyDocumentData) => {
    requestConfirm('Definir CNPJ principal', 'Definir este CNPJ como principal?', async () => {
      try {
        setBusyDocumentId(document.id)
        setDocumentError(null)
        setSuccessMessage(null)
        await CNPJService.setMain(String(document.id))
        await reloadDocumentsAndProfile()
        setSuccessMessage('CNPJ principal atualizado com sucesso.')
      } catch (err: any) {
        setDocumentError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao definir CNPJ principal.')
      } finally {
        setBusyDocumentId(null)
        closeConfirm()
      }
    })
  }

  const handleDelete = (document: CompanyDocumentData) => {
    requestConfirm('Remover CNPJ', `Remover o CNPJ ${formatCnpj(document.cnpj)}?`, async () => {
      try {
        setBusyDocumentId(document.id)
        setDocumentError(null)
        setSuccessMessage(null)
        await CNPJService.remove(String(document.id))
        await reloadDocumentsAndProfile()
        setSuccessMessage('CNPJ removido com sucesso.')
      } catch (err: any) {
        setDocumentError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao remover CNPJ.')
      } finally {
        setBusyDocumentId(null)
        closeConfirm()
      }
    })
  }

  const moduleColumns: DataGridColumn<CompanyServiceItem>[] = [
    {
      key: 'name',
      header: 'Módulo',
      sortable: true,
      accessor: (module) => module.name,
      render: (module) => (
        <div>
          <strong>{module.name}</strong>
          {module.description ? <div style={{ fontSize: 12, color: '#64748b' }}>{module.description}</div> : null}
        </div>
      ),
    },
    {
      key: 'slug',
      header: 'Slug',
      sortable: true,
      accessor: (module) => module.slug,
      render: (module) => module.slug,
    },
    {
      key: 'type',
      header: 'Tipo',
      sortable: true,
      accessor: (module) => module.type,
      render: (module) => module.type,
    },
    {
      key: 'status',
      header: 'Status na empresa',
      sortable: true,
      accessor: (module) => (module.is_enabled ? 'Habilitado' : 'Desabilitado'),
      render: (module) => (
        <span className={`badge ${module.is_enabled ? 'badge-active' : 'badge-inactive'}`}>
          {module.is_enabled ? 'Habilitado' : 'Desabilitado'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (module) => {
        if (module.is_required) {
          return <span style={{ fontSize: 12, color: '#64748b' }}>Módulo obrigatório</span>
        }

        if (!permissions.canUpdate) {
          return <span style={{ fontSize: 12, color: '#64748b' }}>Sem permissão</span>
        }

        return (
          <div className="table-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleToggleModule(module)}
              disabled={busyModuleId === module.id}
              title={module.is_enabled ? 'Desabilitar módulo para esta empresa' : 'Habilitar módulo para esta empresa'}
            >
              {module.is_enabled ? <NoSymbolIcon className="bi" /> : <CheckCircleIcon className="bi" />}
            </button>
          </div>
        )
      },
    },
  ]

  const moduleFilters: DataGridFilter<CompanyServiceItem>[] = [
    {
      key: 'status',
      label: 'Status',
      options: [
        { label: 'Habilitado', value: 'true' },
        { label: 'Desabilitado', value: 'false' },
      ],
      getValue: (module) => String(module.is_enabled),
    },
  ]

  if (isLoading) {
    return <LoadingOverlay />
  }

  if (!permissions.canView && !pageError) {
    return <ForbiddenAccess />
  }

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Administração / Configurações"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Configurações da Empresa</h1>
          <p>Revise o perfil da empresa, gerencie os CNPJs vinculados e consulte os módulos liberados pelo GPROS.</p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Configurações da Empresa" />
        </div>
      </div>

      <Tabs
        items={tabs}
        activeKey={activeTab}
        onChange={handleTabChange}
        ariaLabel="Abas de configurações da empresa"
      />

      {pageError ? <div className="alert alert-danger">{pageError}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}
      {documentError ? <div className="alert alert-danger">{documentError}</div> : null}
      {modulesError ? <div className="alert alert-danger">{modulesError}</div> : null}
      {modulesSuccessMessage ? <div className="alert alert-success">{modulesSuccessMessage}</div> : null}

      {!pageError ? (
        <>
          {activeTab === 'perfil' ? (
            <div className="form-card">
              <div className="form-card-header">
                <div>
                  <h3>Perfil da Empresa</h3>
                  <p>Dados institucionais da conta da empresa.</p>
                </div>

                <div className="header-actions">
                  {canManageProfile && !isEditingProfile ? (
                    <button type="button" className="btn btn-secondary" onClick={handleStartEditProfile}>
                      Editar
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="form-card-body">
                {profile ? (
                  isEditingProfile ? (
                    <>
                      <div className="form-grid">
                        <div className={`form-group${profileErrors.razao_social ? ' has-error' : ''}`}>
                          <label className="form-label">Razão social</label>
                          <input
                            ref={razaoSocialRef}
                            className="form-input"
                            value={profileForm.razao_social}
                            onChange={(event) => handleProfileFieldChange('razao_social', event.target.value)}
                          />
                          {profileErrors.razao_social ? <div className="form-error">{profileErrors.razao_social}</div> : null}
                        </div>

                        <div className="form-group">
                          <label className="form-label">Nome fantasia</label>
                          <input
                            className="form-input"
                            value={profileForm.nome_fantasia || ''}
                            onChange={(event) => handleProfileFieldChange('nome_fantasia', event.target.value)}
                          />
                        </div>

                        <div className={`form-group${profileErrors.name ? ' has-error' : ''}`}>
                          <label className="form-label">Nome da conta</label>
                          <input
                            className="form-input"
                            value={profileForm.name}
                            onChange={(event) => handleProfileFieldChange('name', event.target.value)}
                          />
                          {profileErrors.name ? <div className="form-error">{profileErrors.name}</div> : null}
                        </div>

                        <div className="form-group">
                          <label className="form-label">CNPJ principal</label>
                          <input className="form-input" value={formatCnpj(profile.cnpj_principal)} readOnly />
                        </div>

                        <div className={`form-group${profileErrors.email ? ' has-error' : ''}`}>
                          <label className="form-label">E-mail</label>
                          <input
                            className="form-input"
                            type="email"
                            value={profileForm.email || ''}
                            onChange={(event) => handleProfileFieldChange('email', event.target.value)}
                          />
                          {profileErrors.email ? <div className="form-error">{profileErrors.email}</div> : null}
                        </div>

                        <div className="form-group">
                          <label className="form-label">Telefone</label>
                          <input
                            className="form-input"
                            value={profileForm.telefone || ''}
                            onChange={(event) => handleProfileFieldChange('telefone', formatPhoneInput(event.target.value))}
                          />
                        </div>

                        <div className={`form-group${profileErrors.corporate_email ? ' has-error' : ''}`}>
                          <label className="form-label">E-mail corporativo</label>
                          <input
                            className="form-input"
                            type="email"
                            value={profileForm.corporate_email || ''}
                            onChange={(event) => handleProfileFieldChange('corporate_email', event.target.value)}
                          />
                          {profileErrors.corporate_email ? <div className="form-error">{profileErrors.corporate_email}</div> : null}
                        </div>

                        <div className="form-group">
                          <label className="form-label">Timezone</label>
                          <input
                            className="form-input"
                            value={profileForm.timezone || ''}
                            onChange={(event) => handleProfileFieldChange('timezone', event.target.value)}
                          />
                        </div>

                        <div className={`form-group${profileErrors['endereco.cep'] ? ' has-error' : ''}`}>
                          <label className="form-label">CEP</label>
                          <input
                            className="form-input"
                            value={profileForm.endereco.cep}
                            onChange={(event) => handleProfileAddressFieldChange('cep', formatCepInput(event.target.value))}
                          />
                          {profileErrors['endereco.cep'] ? <div className="form-error">{profileErrors['endereco.cep']}</div> : null}
                        </div>

                        <div className={`form-group${profileErrors['endereco.rua'] ? ' has-error' : ''}`}>
                          <label className="form-label">Rua</label>
                          <input
                            className="form-input"
                            value={profileForm.endereco.rua}
                            onChange={(event) => handleProfileAddressFieldChange('rua', event.target.value)}
                          />
                          {profileErrors['endereco.rua'] ? <div className="form-error">{profileErrors['endereco.rua']}</div> : null}
                        </div>

                        <div className={`form-group${profileErrors['endereco.numero'] ? ' has-error' : ''}`}>
                          <label className="form-label">Número</label>
                          <input
                            className="form-input"
                            value={profileForm.endereco.numero}
                            onChange={(event) => handleProfileAddressFieldChange('numero', event.target.value)}
                          />
                          {profileErrors['endereco.numero'] ? <div className="form-error">{profileErrors['endereco.numero']}</div> : null}
                        </div>

                        <div className="form-group">
                          <label className="form-label">Complemento</label>
                          <input
                            className="form-input"
                            value={profileForm.endereco.complemento}
                            onChange={(event) => handleProfileAddressFieldChange('complemento', event.target.value)}
                          />
                        </div>

                        <div className={`form-group${profileErrors['endereco.bairro'] ? ' has-error' : ''}`}>
                          <label className="form-label">Bairro</label>
                          <input
                            className="form-input"
                            value={profileForm.endereco.bairro}
                            onChange={(event) => handleProfileAddressFieldChange('bairro', event.target.value)}
                          />
                          {profileErrors['endereco.bairro'] ? <div className="form-error">{profileErrors['endereco.bairro']}</div> : null}
                        </div>

                        <div className={`form-group${profileErrors['endereco.cidade'] ? ' has-error' : ''}`}>
                          <label className="form-label">Cidade</label>
                          <input
                            className="form-input"
                            value={profileForm.endereco.cidade}
                            onChange={(event) => handleProfileAddressFieldChange('cidade', event.target.value)}
                          />
                          {profileErrors['endereco.cidade'] ? <div className="form-error">{profileErrors['endereco.cidade']}</div> : null}
                        </div>

                        <div className={`form-group${profileErrors['endereco.uf'] ? ' has-error' : ''}`}>
                          <label className="form-label">UF</label>
                          <input
                            className="form-input"
                            maxLength={2}
                            value={profileForm.endereco.uf}
                            onChange={(event) => handleProfileAddressFieldChange('uf', event.target.value.toUpperCase())}
                          />
                          {profileErrors['endereco.uf'] ? <div className="form-error">{profileErrors['endereco.uf']}</div> : null}
                        </div>
                      </div>

                      <div className="form-footer" style={{ marginTop: 24, paddingInline: 0, paddingBottom: 0 }}>
                        <div className="form-footer-actions">
                          <button type="button" className="btn btn-ghost" onClick={handleCancelEditProfile} disabled={isSavingProfile}>
                            Cancelar
                          </button>
                          <button type="button" className="btn btn-primary" onClick={() => void handleSaveProfile()} disabled={isSavingProfile}>
                            {isSavingProfile ? 'Salvando...' : 'Salvar'}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="form-grid">
                      <div className="form-group">
                        <label className="form-label">Razão social</label>
                        <input className="form-input" value={profile.razao_social || '-'} readOnly />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Nome fantasia</label>
                        <input className="form-input" value={profile.nome_fantasia || '-'} readOnly />
                      </div>

                      <div className="form-group">
                        <label className="form-label">CNPJ principal</label>
                        <input className="form-input" value={formatCnpj(profile.cnpj_principal)} readOnly />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Status</label>
                        <input className="form-input" value={companyStatusLabel(profile.status)} readOnly />
                      </div>

                      <div className="form-group">
                        <label className="form-label">E-mail corporativo</label>
                        <input className="form-input" value={profile.corporate_email || '-'} readOnly />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Timezone</label>
                        <input className="form-input" value={profile.timezone || '-'} readOnly />
                      </div>

                      <div className="form-group full-width">
                        <label className="form-label">Endereço</label>
                        <input className="form-input" value={formatAddress(profile.endereco)} readOnly />
                      </div>
                    </div>
                  )
                ) : null}
              </div>
            </div>
          ) : null}

          {activeTab === 'cnpjs' ? (
          <div className="table-card">
            <div className="form-card-header">
              <div>
                <h3>CNPJs Vinculados</h3>
                <p>Gerencie os documentos vinculados a esta empresa e defina qual deles é o principal.</p>
              </div>

              <div className="header-actions">
                {canCreateDocument ? (
                  <button type="button" className="btn btn-primary" onClick={() => router.push('/configuracoes/cnpj/novo')}>
                    + Novo CNPJ
                  </button>
                ) : null}
              </div>
            </div>

            <div className="table-toolbar">
              <div className="search-box">
                <input
                  type="text"
                  placeholder="Buscar CNPJ ou razão social..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
              <div className="filter-group">
                <select className="form-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="">Status</option>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>

                <select className="form-select" value={principalFilter} onChange={(event) => setPrincipalFilter(event.target.value)}>
                  <option value="">Principal</option>
                  <option value="sim">Sim</option>
                  <option value="nao">Não</option>
                </select>
              </div>
            </div>

            {filteredDocuments.length === 0 ? (
              <div className="empty-state">
                <p>Nenhum CNPJ cadastrado</p>
                {canCreateDocument ? (
                  <button type="button" className="btn btn-primary" onClick={() => router.push('/configuracoes/cnpj/novo')}>
                    + Novo CNPJ
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>CNPJ</th>
                      <th>Razão Social</th>
                      <th>Cidade/UF</th>
                      <th>Status</th>
                      <th>Principal</th>
                      <th>Ações</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredDocuments.map((document) => (
                      <tr key={document.id}>
                        <td>{formatCnpj(document.cnpj)}</td>
                        <td>{document.razao_social}</td>
                        <td>{[document.endereco_completo?.cidade, document.endereco_completo?.uf].filter(Boolean).join(' / ') || '-'}</td>
                        <td>
                          <span className={`badge ${document.status === 'ativo' ? 'badge-active' : 'badge-inactive'}`}>
                            {document.status}
                          </span>
                        </td>
                        <td>
                          {document.is_main ? (
                            <span className="badge badge-info">Principal</span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td>
                          <div className="table-actions">
                            {canUpdateDocument ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => router.push(`/configuracoes/cnpj/${document.id}`)}
                                disabled={busyDocumentId === document.id}
                                title="Editar CNPJ"
                                aria-label="Editar CNPJ"
                              >
                                <PencilSquareIcon className="bi" />
                              </button>
                            ) : null}

                            {canUpdateDocument ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleSetMain(document)}
                                disabled={busyDocumentId === document.id || document.is_main}
                                title={document.is_main ? 'Este CNPJ já é o principal.' : 'Definir este CNPJ como principal.'}
                                aria-label="Definir como principal"
                              >
                                <StarIcon className="bi" />
                              </button>
                            ) : null}

                            {canDeleteDocument ? (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDelete(document)}
                                disabled={busyDocumentId === document.id || document.is_main}
                                title={document.is_main ? 'O CNPJ principal não pode ser removido.' : 'Remover CNPJ vinculado.'}
                                aria-label="Remover CNPJ"
                              >
                                <NoSymbolIcon className="bi" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="table-footer">
              <span>{filteredDocuments.length === 0 ? '0 de 0' : `1–${filteredDocuments.length} de ${filteredDocuments.length}`}</span>

              <div className="pagination">
                <button type="button" className="page-btn">{'<'}</button>
                <button type="button" className="page-btn active">1</button>
                <button type="button" className="page-btn">{'>'}</button>
              </div>
            </div>
          </div>
          ) : null}

          {activeTab === 'modulos' ? (
            <div className="table-card">
              <div className="form-card-header">
                <div>
                  <h3>Módulos</h3>
                  <p>Módulos liberados pelo GPROS para esta empresa. O catálogo, o tipo e os itens obrigatórios são definidos pelo GPROS.</p>
                </div>
              </div>

              <DataGrid
                data={modules}
                columns={moduleColumns}
                rowKey={(module) => String(module.id)}
                searchable
                searchPlaceholder="Buscar módulo..."
                searchBy={[(module) => module.name, (module) => module.slug, (module) => module.type]}
                filters={moduleFilters}
                paginate={false}
                emptyMessage="Nenhum módulo habilitado para esta empresa."
              />
            </div>
          ) : null}

        </>
      ) : null}

      {confirmState.open && confirmState.onConfirm ? (
        <AlertDialog
          type="warning"
          title={confirmState.title}
          message={confirmState.message}
          confirmText="Confirmar"
          onClose={closeConfirm}
          onConfirm={() => void confirmState.onConfirm?.()}
        />
      ) : null}
    </>
  )
}
