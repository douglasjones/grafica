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
import companySettingsService, { CompanySettingsData, PAYROLL_PERIOD_OPTIONS } from '@/services/companySettingsService';
import { CNPJService } from '@/services/cnpj.service';
import { settingsPermissionService, SettingsPermissionFlags } from '@/services/settingsPermissionService';
import serviceCatalogService, { CompanyServiceCatalogItem } from '@/services/serviceCatalogService';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import { useAuth } from '@/hooks/useAuth';
import type { MenuItem } from '@/types/menu';

type ConfirmState = {
  open: boolean
  title: string
  message: string
  onConfirm: (() => Promise<void>) | null
}

type SettingsTab = 'perfil' | 'parametros' | 'cnpjs' | 'servicos'
type ProfileFormState = UpdateCompanyProfilePayload
type ProfileFormErrors = Record<string, string>
type ServiceFormState = {
  name: string
  description: string
}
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

const emptyServiceForm: ServiceFormState = {
  name: '',
  description: '',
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
  const { user, menu, company } = useAuth()
  const razaoSocialRef = useRef<HTMLInputElement | null>(null)
  const [profile, setProfile] = useState<CompanyProfileData | null>(null)
  const [profileForm, setProfileForm] = useState<ProfileFormState>(emptyProfileForm)
  const [profileErrors, setProfileErrors] = useState<ProfileFormErrors>({})
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [documents, setDocuments] = useState<CompanyDocumentData[]>([])
  const [settings, setSettings] = useState<CompanySettingsData | null>(null)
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
  const [settingsError, setSettingsError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [settingsSuccessMessage, setSettingsSuccessMessage] = useState<string | null>(null)
  const [isSavingSettings, setIsSavingSettings] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [principalFilter, setPrincipalFilter] = useState('')
  const [activeTab, setActiveTab] = useState<SettingsTab>('perfil')
  const [services, setServices] = useState<CompanyServiceCatalogItem[]>([])
  const [serviceError, setServiceError] = useState<string | null>(null)
  const [serviceSuccessMessage, setServiceSuccessMessage] = useState<string | null>(null)
  const [showServiceModal, setShowServiceModal] = useState(false)
  const [editingService, setEditingService] = useState<CompanyServiceCatalogItem | null>(null)
  const [serviceForm, setServiceForm] = useState<ServiceFormState>(emptyServiceForm)
  const [serviceFormError, setServiceFormError] = useState<string | null>(null)
  const [isSavingService, setIsSavingService] = useState(false)
  const [busyServiceId, setBusyServiceId] = useState<number | null>(null)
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
    { key: 'parametros', label: 'Parâmetros' },
    { key: 'cnpjs', label: 'CNPJs' },
    { key: 'servicos', label: 'Serviços' },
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

      const [nextProfile, nextDocuments, nextSettings, nextServices] = await Promise.all([
        companyProfileService.get(),
        companyDocumentService.list(),
        companySettingsService.get(),
        serviceCatalogService.list(true),
      ])

      setProfile(nextProfile)
      setProfileForm(normalizeProfileForm(nextProfile))
      setDocuments(nextDocuments)
      setSettings(nextSettings)
      setServices(nextServices)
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
    if (tab === 'perfil' || tab === 'parametros' || tab === 'cnpjs' || tab === 'servicos') {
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
    const [nextProfile, nextDocuments, nextSettings, nextServices] = await Promise.all([
      companyProfileService.get(),
      companyDocumentService.list(),
      companySettingsService.get(),
      serviceCatalogService.list(true),
    ])

    setProfile(nextProfile)
    setProfileForm(normalizeProfileForm(nextProfile))
    setDocuments(nextDocuments)
    setSettings(nextSettings)
    setServices(nextServices)
  }

  const reloadServices = async () => {
    const nextServices = await serviceCatalogService.list(true)
    setServices(nextServices)
  }

  const openCreateServiceModal = () => {
    setEditingService(null)
    setServiceForm(emptyServiceForm)
    setServiceFormError(null)
    setShowServiceModal(true)
  }

  const openEditServiceModal = (service: CompanyServiceCatalogItem) => {
    setEditingService(service)
    setServiceForm({
      name: service.name,
      description: service.description || '',
    })
    setServiceFormError(null)
    setShowServiceModal(true)
  }

  const closeServiceModal = () => {
    setShowServiceModal(false)
    setEditingService(null)
    setServiceForm(emptyServiceForm)
    setServiceFormError(null)
  }

  const handleSaveService = async () => {
    if (!serviceForm.name.trim()) {
      setServiceFormError('Informe o nome do serviço.')
      return
    }

    try {
      setIsSavingService(true)
      setServiceFormError(null)
      setServiceError(null)
      setServiceSuccessMessage(null)

      const payload = {
        name: serviceForm.name.trim(),
        description: serviceForm.description.trim() || null,
        is_active: editingService?.is_active ?? true,
      }

      if (editingService) {
        await serviceCatalogService.update(editingService.id, payload)
        setServiceSuccessMessage('Serviço atualizado com sucesso.')
      } else {
        await serviceCatalogService.create(payload)
        setServiceSuccessMessage('Serviço criado com sucesso.')
      }

      await reloadServices()
      closeServiceModal()
    } catch (err: any) {
      setServiceFormError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao salvar o serviço.')
    } finally {
      setIsSavingService(false)
    }
  }

  const handleToggleService = async (service: CompanyServiceCatalogItem) => {
    try {
      setBusyServiceId(service.id)
      setServiceError(null)
      setServiceSuccessMessage(null)

      if (service.is_active) {
        await serviceCatalogService.deactivate(service.id)
        setServiceSuccessMessage('Serviço desativado com sucesso.')
      } else {
        await serviceCatalogService.update(service.id, {
          name: service.name,
          description: service.description,
          is_active: true,
        })
        setServiceSuccessMessage('Serviço ativado com sucesso.')
      }

      await reloadServices()
    } catch (err: any) {
      setServiceError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao atualizar o serviço.')
    } finally {
      setBusyServiceId(null)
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

  const handleSaveSettings = async () => {
    if (!settings || !permissions.canUpdate) {
      return
    }

    try {
      setIsSavingSettings(true)
      setSettingsError(null)
      setSettingsSuccessMessage(null)

      const updated = await companySettingsService.update({
        max_late_minutes: settings.max_late_minutes,
        payroll_period: settings.payroll_period,
      })

      setSettings(updated)
      setSettingsSuccessMessage('Parâmetros operacionais atualizados com sucesso.')
    } catch (err: any) {
      setSettingsError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao salvar os parâmetros operacionais.')
    } finally {
      setIsSavingSettings(false)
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

  if (isLoading) {
    return <LoadingOverlay />
  }

  if (!permissions.canView && !pageError) {
    return <ForbiddenAccess />
  }

  return (
    <>
      <div className="breadcrumb">
        Administração / Configurações
      </div>

      <div className="page-header">
        <div>
          <h1>Configurações da Empresa</h1>
          <p>Revise o perfil da empresa, ajuste os parâmetros operacionais e gerencie os CNPJs vinculados.</p>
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
      {settingsError ? <div className="alert alert-danger">{settingsError}</div> : null}
      {settingsSuccessMessage ? <div className="alert alert-success">{settingsSuccessMessage}</div> : null}
      {serviceError ? <div className="alert alert-danger">{serviceError}</div> : null}
      {serviceSuccessMessage ? <div className="alert alert-success">{serviceSuccessMessage}</div> : null}

      {!pageError ? (
        <>
          {activeTab === 'perfil' ? (
            <div className="form-card">
              <div className="form-card-header">
                <div>
                  <h3>Perfil da Empresa</h3>
                  <p>Dados institucionais da conta, separados dos parâmetros operacionais.</p>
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

          {activeTab === 'parametros' && settings ? (
            <>
              <div className="form-card">
              <div className="form-card-header">
                <div>
                  <h3>Parâmetros Operacionais</h3>
                  <p>Ajuste as regras operacionais que a empresa pode alterar no dia a dia.</p>
                </div>
              </div>

                <div className="form-card-body">
                  <div className="form-grid" style={{ marginTop: 20 }}>
                    <div className="form-group">
                      <label className="form-label">Considerar falta após quantos minutos de atraso</label>
                      <input
                        type="number"
                        min={5}
                        max={120}
                        className="form-input"
                        value={settings.max_late_minutes}
                        disabled={!permissions.canUpdate || isSavingSettings}
                        onChange={(event) =>
                          setSettings((current) => current ? ({
                              ...current,
                              max_late_minutes: Number(event.target.value),
                            }) : current)
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Período de apuração da folha</label>
                      <select
                        className="form-select"
                        value={settings.payroll_period}
                        disabled={!permissions.canUpdate || isSavingSettings}
                        onChange={(event) =>
                          setSettings((current) => current ? ({
                            ...current,
                            payroll_period: event.target.value as CompanySettingsData['payroll_period'],
                          }) : current)
                        }
                      >
                        {(settings.payroll_period_options ?? PAYROLL_PERIOD_OPTIONS).map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {permissions.canUpdate ? (
                    <div className="form-footer" style={{ marginTop: 24, paddingInline: 0, paddingBottom: 0 }}>
                      <div className="form-footer-actions">
                        <button type="button" className="btn btn-primary" onClick={() => void handleSaveSettings()} disabled={isSavingSettings}>
                          {isSavingSettings ? 'Salvando...' : 'Salvar parâmetros'}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="form-card">
                <div className="form-card-header">
                  <div>
                    <h3>{settings.readonly_source_label || 'Definido pelo GPROS'}</h3>
                    <p>Esses parâmetros são geridos pelo GPROS e ficam disponíveis apenas para consulta.</p>
                  </div>
                </div>

                <div className="form-card-body" style={{ background: '#f8fafc', borderLeft: '4px solid #3b82f6' }}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Raio de geolocalização</label>
                      <input className="form-input" style={{ background: '#f1f5f9', borderColor: '#e2e8f0' }} value={`${settings.geolocation_radius_meters} metros`} readOnly />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Reconhecimento facial</label>
                      <input className="form-input" style={{ background: '#f1f5f9', borderColor: '#e2e8f0' }} value={settings.facial_recognition_enabled ? 'Ativo' : 'Inativo'} readOnly />
                    </div>
                    {settings.facial_recognition_enabled ? (
                      <div className="form-group">
                        <label className="form-label">Acurácia facial</label>
                        <input className="form-input" style={{ background: '#f1f5f9', borderColor: '#e2e8f0' }} value={`${settings.facial_recognition_threshold}%`} readOnly />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </>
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

          {activeTab === 'servicos' ? (
            <div className="table-card">
              <div className="form-card-header">
                <div>
                  <h3>Serviços</h3>
                  <p>Cadastre os serviços prestados pela empresa para uso em propostas, contratos e configurações comerciais.</p>
                </div>

                <div className="header-actions">
                  {permissions.canCreate ? (
                    <button type="button" className="btn btn-primary" onClick={openCreateServiceModal}>
                      + Novo Serviço
                    </button>
                  ) : null}
                </div>
              </div>

              {services.length === 0 ? (
                <div className="empty-state">
                  <p>Nenhum serviço cadastrado</p>
                  {permissions.canCreate ? (
                    <button type="button" className="btn btn-primary" onClick={openCreateServiceModal}>
                      + Novo Serviço
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nome</th>
                        <th>Descrição</th>
                        <th>Status</th>
                        <th>Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((service) => (
                        <tr key={service.id}>
                          <td>{service.name}</td>
                          <td>{service.description || '-'}</td>
                          <td>
                            <span className={`badge ${service.is_active ? 'badge-active' : 'badge-inactive'}`}>
                              {service.is_active ? 'Ativo' : 'Inativo'}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              {permissions.canUpdate ? (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => openEditServiceModal(service)}
                                  disabled={busyServiceId === service.id}
                                  title="Editar serviço"
                                >
                                  <PencilSquareIcon className="bi" />
                                </button>
                              ) : null}

                              {(permissions.canDelete || permissions.canUpdate) ? (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => void handleToggleService(service)}
                                  disabled={busyServiceId === service.id}
                                  title={service.is_active ? 'Desativar serviço' : 'Ativar serviço'}
                                >
                                  <CheckCircleIcon className="bi" />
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
            </div>
          ) : null}

        </>
      ) : null}

      <div className={`modal-backdrop ${showServiceModal ? 'show' : ''}`}>
        <div className="modal">
          <div className="modal-header">
            <h3>{editingService ? 'Editar Serviço' : 'Novo Serviço'}</h3>
            <button type="button" className="modal-close" onClick={closeServiceModal} aria-label="Fechar">
              ×
            </button>
          </div>

          <div className="modal-body">
            <div className="form-grid">
              <div className="form-group full-width">
                <label className="form-label">Nome <span className="req">*</span></label>
                <input
                  className="form-input"
                  value={serviceForm.name}
                  onChange={(event) => setServiceForm((prev) => ({ ...prev, name: event.target.value }))}
                />
              </div>

              <div className="form-group full-width">
                <label className="form-label">Descrição</label>
                <textarea
                  className="form-textarea"
                  rows={4}
                  value={serviceForm.description}
                  onChange={(event) => setServiceForm((prev) => ({ ...prev, description: event.target.value }))}
                />
              </div>
            </div>

            {serviceFormError ? (
              <div className="alert alert-danger" style={{ marginTop: 16 }}>
                {serviceFormError}
              </div>
            ) : null}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeServiceModal}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void handleSaveService()} disabled={isSavingService}>
              {isSavingService ? 'Salvando...' : 'Salvar Serviço'}
            </button>
          </div>
        </div>
      </div>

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
