'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import CnpjLookupField from '@/components/forms/CnpjLookupField'
import LoadingOverlay from '@/components/ui/LoadingOverlay'
import {
  cpanelCompanyService,
  CpanelAvailableServiceItem,
  CpanelCompanyDetailResponse,
  CpanelCompanyStatus,
  CpanelPlanItem,
  CreateCpanelCompanyPayload,
} from '@/services/cpanelCompanyService'
import { CnpjLookupData } from '@/services/cnpjLookupService'
import { formatCnpj } from '@/lib/cnpj'

export type CompanyFormState = {
  documents: Array<{
    id?: number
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
  }>
  company: {
    name: string
    razao_social: string
    nome_fantasia: string
    cnpj: string
    inscricao_estadual: string
    inscricao_municipal: string
    email: string
    telefone: string
    status: CpanelCompanyStatus
  }
  address: {
    cep: string
    rua: string
    numero: string
    complemento: string
    bairro: string
    cidade: string
    uf: string
  }
  settings: {
    plan_id: number | null
    services: number[]
    geolocation_radius_meters: number
    facial_recognition_enabled: boolean
    facial_recognition_threshold: number
  }
  admin: {
    name: string
    email: string
    password: string
  }
}

export type CompanyFormProps = {
  mode: 'create' | 'edit'
  initialData?: CompanyFormState
  companyId?: number
  embedded?: boolean
  showDocumentsSection?: boolean
  redirectToCnpjsAfterCreate?: boolean
  onDirtyChange?: (isDirty: boolean) => void
  onSaveSuccess?: () => void
}

type CompanyFormErrors = Record<string, string>

const emptyFormData: CompanyFormState = {
  documents: [],
  company: {
    name: '',
    razao_social: '',
    nome_fantasia: '',
    cnpj: '',
    inscricao_estadual: '',
    inscricao_municipal: '',
    email: '',
    telefone: '',
    status: 'active',
  },
  address: {
    cep: '',
    rua: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
  },
  settings: {
    plan_id: null,
    services: [],
    geolocation_radius_meters: 500,
    facial_recognition_enabled: true,
    facial_recognition_threshold: 80,
  },
  admin: {
    name: '',
    email: '',
    password: '',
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

const firstApiError = (error: any): string | null => {
  const errors = error?.response?.data?.errors
  if (!errors || typeof errors !== 'object') {
    return null
  }

  const firstGroup = Object.values(errors)[0]
  if (!Array.isArray(firstGroup)) {
    return null
  }

  return typeof firstGroup[0] === 'string' ? firstGroup[0] : null
}

const mapApiErrors = (error: any): CompanyFormErrors => {
  const apiErrors = error?.response?.data?.errors
  if (!apiErrors || typeof apiErrors !== 'object') {
    return {}
  }

  return Object.entries(apiErrors).reduce<CompanyFormErrors>((acc, [field, messages]) => {
    if (Array.isArray(messages) && typeof messages[0] === 'string') {
      acc[field] = messages[0]
    }

    return acc
  }, {})
}

export const mapToFormData = (data: CpanelCompanyDetailResponse): CompanyFormState => ({
  documents: Array.isArray(data.documents)
    ? data.documents.map((document) => ({
        id: document.id,
        cnpj: formatCnpj(document.cnpj ?? ''),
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
      }))
    : [],
  company: {
    name: data.company.name ?? '',
    razao_social: data.company.razao_social ?? '',
    nome_fantasia: data.company.nome_fantasia ?? '',
    cnpj: formatCnpj(data.document.cnpj ?? ''),
    inscricao_estadual: data.document.inscricao_estadual ?? '',
    inscricao_municipal: data.document.inscricao_municipal ?? '',
    email: data.company.email ?? '',
    telefone: formatPhone(data.company.telefone ?? ''),
    status: data.company.status ?? 'active',
  },
  address: {
    cep: formatCep(data.address.cep ?? ''),
    rua: data.address.rua ?? '',
    numero: data.address.numero ?? '',
    complemento: data.address.complemento ?? '',
    bairro: data.address.bairro ?? '',
    cidade: data.address.cidade ?? '',
    uf: data.address.uf ?? '',
  },
  settings: {
    plan_id: data.company.plan_id ?? null,
    services: Array.isArray(data.services) ? data.services : [],
    geolocation_radius_meters: data.settings?.geolocation_radius_meters ?? 500,
    facial_recognition_enabled: data.settings?.facial_recognition_enabled ?? true,
    facial_recognition_threshold: data.settings?.facial_recognition_threshold ?? 80,
  },
  admin: {
    name: data.admin.name ?? '',
    email: data.admin.email ?? '',
    password: '',
  },
})

export const buildPayload = (
  formData: CompanyFormState,
  mode: 'create' | 'edit',
  options?: { includeDocuments?: boolean },
): CreateCpanelCompanyPayload => {
  const includeDocuments = options?.includeDocuments ?? false
  const payload: CreateCpanelCompanyPayload = {
    ...(includeDocuments ? {
      documents: formData.documents.map((document) => ({
        ...(document.id ? { id: document.id } : {}),
        cnpj: document.cnpj,
        razao_social: document.razao_social.trim(),
        nome_fantasia: document.nome_fantasia.trim(),
        inscricao_estadual: document.inscricao_estadual.trim(),
        inscricao_municipal: document.inscricao_municipal.trim(),
        email: document.email.trim(),
        telefone: document.telefone,
        status: document.status,
        address: {
          cep: document.address.cep,
          rua: document.address.rua.trim(),
          numero: document.address.numero.trim(),
          complemento: document.address.complemento.trim(),
          bairro: document.address.bairro.trim(),
          cidade: document.address.cidade.trim(),
          uf: document.address.uf.trim().toUpperCase(),
        },
      })),
    } : {}),
    company: {
      name: formData.company.name.trim(),
      razao_social: formData.company.razao_social.trim(),
      nome_fantasia: formData.company.nome_fantasia.trim(),
      cnpj: formData.company.cnpj,
      inscricao_estadual: formData.company.inscricao_estadual.trim(),
      inscricao_municipal: formData.company.inscricao_municipal.trim(),
      email: formData.company.email.trim(),
      telefone: formData.company.telefone,
    },
    address: {
      cep: formData.address.cep,
      rua: formData.address.rua.trim(),
      numero: formData.address.numero.trim(),
      complemento: formData.address.complemento.trim(),
      bairro: formData.address.bairro.trim(),
      cidade: formData.address.cidade.trim(),
      uf: formData.address.uf.trim().toUpperCase(),
    },
    settings: {
      plan_id: formData.settings.plan_id,
      services: formData.settings.services,
      geolocation_radius_meters: formData.settings.geolocation_radius_meters,
      facial_recognition_enabled: formData.settings.facial_recognition_enabled,
      facial_recognition_threshold: formData.settings.facial_recognition_threshold,
    },
    admin: {
      name: formData.admin.name.trim(),
      email: formData.admin.email.trim(),
      password: formData.admin.password,
    },
  }

  if (mode === 'edit') {
    payload.company.status = formData.company.status
  }

  if (!formData.admin.password) {
    delete payload.admin.password
  }

  return payload
}

export default function CompanyForm({
  mode,
  initialData,
  companyId,
  embedded = false,
  showDocumentsSection = false,
  redirectToCnpjsAfterCreate = false,
  onDirtyChange,
  onSaveSuccess,
}: CompanyFormProps) {
  const router = useRouter()
  const [formData, setFormData] = useState<CompanyFormState>(initialData ?? emptyFormData)
  const [errors, setErrors] = useState<CompanyFormErrors>({})
  const [plans, setPlans] = useState<CpanelPlanItem[]>([])
  const [services, setServices] = useState<CpanelAvailableServiceItem[]>([])
  const [loadingInitial, setLoadingInitial] = useState(mode === 'edit')
  const [loadingData, setLoadingData] = useState(true)
  const [loadingSubmit, setLoadingSubmit] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [generatedCredentials, setGeneratedCredentials] = useState<{ email: string; password: string; companyId: number } | null>(null)
  const fieldRefs = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({})
  const initialSnapshotRef = useRef<string>('')

  const registerFieldRef = (field: string) => (element: HTMLInputElement | HTMLSelectElement | null) => {
    fieldRefs.current[field] = element
  }

  const focusFirstError = (nextErrors: CompanyFormErrors) => {
    const firstField = Object.keys(nextErrors)[0]
    if (!firstField) {
      return
    }

    const field = fieldRefs.current[firstField]
    if (!field) {
      return
    }

    field.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => field.focus(), 200)
  }

  const validateForm = (): CompanyFormErrors => {
    const nextErrors: CompanyFormErrors = {}

    if (!formData.company.name.trim()) nextErrors['company.name'] = 'Informe o nome da empresa.'
    if (!formData.company.razao_social.trim()) nextErrors['company.razao_social'] = 'Informe a razão social.'
    if (!formData.company.cnpj.trim()) nextErrors['company.cnpj'] = 'Informe o CNPJ.'
    if (!formData.company.email.trim()) {
      nextErrors['company.email'] = 'Informe o e-mail da empresa.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.company.email.trim())) {
      nextErrors['company.email'] = 'Informe um e-mail válido.'
    }

    if (!formData.address.cep.trim()) nextErrors['address.cep'] = 'Informe o CEP.'
    if (!formData.address.rua.trim()) nextErrors['address.rua'] = 'Informe a rua.'
    if (!formData.address.numero.trim()) nextErrors['address.numero'] = 'Informe o número.'
    if (!formData.address.bairro.trim()) nextErrors['address.bairro'] = 'Informe o bairro.'
    if (!formData.address.cidade.trim()) nextErrors['address.cidade'] = 'Informe a cidade.'
    if (formData.address.uf.trim().length !== 2) nextErrors['address.uf'] = 'Informe a UF com 2 letras.'

    if (!formData.settings.plan_id) nextErrors['settings.plan_id'] = 'Selecione o plano.'
    if (formData.settings.services.length === 0) nextErrors['settings.services'] = 'Selecione pelo menos um serviço.'
    if (!Number.isFinite(formData.settings.geolocation_radius_meters) || formData.settings.geolocation_radius_meters < 50 || formData.settings.geolocation_radius_meters > 100000) {
      nextErrors['settings.geolocation_radius_meters'] = 'Informe um raio entre 50 e 100000 metros.'
    }
    if (
      formData.settings.facial_recognition_enabled
      && (
        !Number.isFinite(formData.settings.facial_recognition_threshold)
        || formData.settings.facial_recognition_threshold < 50
        || formData.settings.facial_recognition_threshold > 100
      )
    ) {
      nextErrors['settings.facial_recognition_threshold'] = 'Informe uma acurácia entre 50% e 100%.'
    }

    if (!formData.admin.name.trim()) nextErrors['admin.name'] = 'Informe o nome do administrador.'
    if (!formData.admin.email.trim()) {
      nextErrors['admin.email'] = 'Informe o e-mail do administrador.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.admin.email.trim())) {
      nextErrors['admin.email'] = 'Informe um e-mail válido para o administrador.'
    }

    return nextErrors
  }

  const loadCompany = async (id: number) => {
    const response = await cpanelCompanyService.getById(id)
    return response
  }

  useEffect(() => {
    let active = true

    const loadInitialData = async () => {
      try {
        setLoadingData(true)
        setLoadingInitial(mode === 'edit')
        setError(null)
        setErrors({})

        const [plansResponse, servicesResponse, companyResponse] = await Promise.all([
          cpanelCompanyService.getPlans(),
          cpanelCompanyService.getAvailableServices(),
          mode === 'edit' && companyId ? loadCompany(companyId) : Promise.resolve(null),
        ])

        if (!active) {
          return
        }

        setPlans(plansResponse)
        setServices(servicesResponse)

        if (companyResponse) {
          const nextFormData = mapToFormData(companyResponse)
          setFormData(nextFormData)
          initialSnapshotRef.current = JSON.stringify(nextFormData)
        } else {
          const nextFormData: CompanyFormState = {
            ...emptyFormData,
            settings: {
              plan_id: plansResponse[0]?.id ?? null,
              services: servicesResponse
                .filter((service) => service.is_default)
                .map((service) => service.id),
              geolocation_radius_meters: emptyFormData.settings.geolocation_radius_meters,
              facial_recognition_enabled: emptyFormData.settings.facial_recognition_enabled,
              facial_recognition_threshold: emptyFormData.settings.facial_recognition_threshold,
            },
          }
          setFormData(nextFormData)
          initialSnapshotRef.current = JSON.stringify(nextFormData)
        }
      } catch (err: any) {
        if (!active) {
          return
        }

        setError(firstApiError(err) || err?.response?.data?.message || err?.message || 'Falha ao carregar dados da empresa.')
      } finally {
        if (active) {
          setLoadingInitial(false)
          setLoadingData(false)
        }
      }
    }

    void loadInitialData()

    return () => {
      active = false
    }
  }, [companyId, mode])

  useEffect(() => {
    if (!onDirtyChange || !initialSnapshotRef.current) {
      return
    }

    onDirtyChange(JSON.stringify(formData) !== initialSnapshotRef.current)
  }, [formData, onDirtyChange])

  const updateCompanyField = (field: keyof CompanyFormState['company'], value: string) => {
    setError(null)
    setSuccessMessage(null)
    setErrors((current) => ({ ...current, [`company.${field}`]: '' }))
    setFormData((current) => ({
      ...current,
      company: {
        ...current.company,
        [field]: value,
      },
    }))
  }

  const updateAddressField = (field: keyof CompanyFormState['address'], value: string) => {
    setError(null)
    setSuccessMessage(null)
    setErrors((current) => ({ ...current, [`address.${field}`]: '' }))
    setFormData((current) => ({
      ...current,
      address: {
        ...current.address,
        [field]: value,
      },
    }))
  }

  const updateAdminField = (field: keyof CompanyFormState['admin'], value: string) => {
    setError(null)
    setSuccessMessage(null)
    setErrors((current) => ({ ...current, [`admin.${field}`]: '' }))
    setFormData((current) => ({
      ...current,
      admin: {
        ...current.admin,
        [field]: value,
      },
    }))
  }

  const updateSettingsField = <K extends keyof CompanyFormState['settings']>(field: K, value: CompanyFormState['settings'][K]) => {
    setError(null)
    setSuccessMessage(null)
    setErrors((current) => ({ ...current, [`settings.${field}`]: '' }))
    setFormData((current) => ({
      ...current,
      settings: {
        ...current.settings,
        [field]: value,
      },
    }))
  }

  const toggleService = (serviceId: number) => {
    setError(null)
    setSuccessMessage(null)
    setErrors((current) => ({ ...current, 'settings.services': '' }))
    setFormData((current) => {
      const selected = current.settings.services.includes(serviceId)

      return {
        ...current,
        settings: {
          ...current.settings,
          services: selected
            ? current.settings.services.filter((id) => id !== serviceId)
            : [...current.settings.services, serviceId],
        },
      }
    })
  }

  const clearLookupAutofill = () => {
    setFormData((current) => ({
      ...current,
      company: {
        ...current.company,
        name: '',
        razao_social: '',
        nome_fantasia: '',
        email: '',
        telefone: '',
      },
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

  const applyCnpjLookup = (data: CnpjLookupData) => {
    setError(null)
    setFormData((current) => ({
      ...current,
      company: {
        ...current.company,
        name: data.nome_fantasia || data.razao_social,
        razao_social: data.razao_social,
        nome_fantasia: data.nome_fantasia,
        email: data.email || current.company.email,
        telefone: formatPhone(data.telefone_1 || current.company.telefone),
      },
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validateForm()
    if (Object.keys(nextErrors).length > 0) {
      setError(null)
      setErrors(nextErrors)
      focusFirstError(nextErrors)
      return
    }

    setLoadingSubmit(true)
    setError(null)
    setSuccessMessage(null)
    setErrors({})

    try {
      const payload = buildPayload(formData, mode, { includeDocuments: showDocumentsSection })

      if (mode === 'edit') {
        if (!companyId) {
          throw new Error('Empresa não informada para edição.')
        }

        await cpanelCompanyService.update(companyId, payload)
        initialSnapshotRef.current = JSON.stringify(formData)
        setSuccessMessage('Dados da empresa atualizados com sucesso.')
        onDirtyChange?.(false)
        onSaveSuccess?.()
      } else {
        const response = await cpanelCompanyService.create(payload)

        if (response?.data?.company_id && response?.data?.temporary_credentials) {
          setGeneratedCredentials({
            email: response.data.temporary_credentials.email,
            password: response.data.temporary_credentials.password,
            companyId: response.data.company_id,
          })
          return
        }

        if (redirectToCnpjsAfterCreate && response?.data?.company_id) {
          router.push(`/cpanel/empresas/${response.data.company_id}?aba=cnpjs&criada=1`)
          return
        }

        router.push('/cpanel/empresas')
      }
    } catch (err: any) {
      const fieldErrors = mapApiErrors(err)
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
        focusFirstError(fieldErrors)
      } else {
        setError(firstApiError(err) || err?.response?.data?.message || err?.message || 'Falha ao salvar empresa.')
      }
    } finally {
      setLoadingSubmit(false)
    }
  }

  if (loadingData || loadingInitial) {
    return <LoadingOverlay />
  }

  return (
    <div>
      {!embedded ? (
        <div className="breadcrumb">
        {mode === 'edit' ? 'Cpainel / Empresas / Editar Empresa' : 'Cpainel / Empresas / Nova Empresa'}
        </div>
      ) : null}

      {!embedded ? (
      <div className="page-header">
        <div>
          <h1>{mode === 'edit' ? 'Editar Empresa' : 'Nova Empresa'}</h1>
          <p>{mode === 'edit' ? 'Atualize os dados da empresa no SaaS' : 'Cadastre uma nova empresa no SaaS'}</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push('/cpanel/empresas')}>
            <ArrowLeftIcon className="bi" />
            Voltar
          </button>
        </div>
      </div>
      ) : null}

      {error ? <div className="alert alert-danger">{error}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Dados da Empresa</h3>
              <p>Informações cadastrais principais da empresa.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <CnpjLookupField
                ref={registerFieldRef('company.cnpj')}
                inputId="company_cnpj"
                value={formData.company.cnpj}
                required
                compact
                disabled={mode === 'edit'}
                error={errors['company.cnpj']}
                ignoreCompanyId={companyId}
                onValueChange={(value) => updateCompanyField('cnpj', value)}
                onLookupSuccess={applyCnpjLookup}
                onClearAutofill={clearLookupAutofill}
                onDuplicateFound={() => {
                  setError('Já existe uma empresa cadastrada com esse CNPJ.')
                }}
              />

              <div className={`form-group${errors['company.name'] ? ' has-error' : ''}`}>
                <label className="form-label">Nome <span className="req">*</span></label>
                <input ref={registerFieldRef('company.name')} className="form-input" value={formData.company.name} onChange={(event) => updateCompanyField('name', event.target.value)} />
                {errors['company.name'] ? <div className="form-error">{errors['company.name']}</div> : null}
              </div>

              <div className={`form-group${errors['company.razao_social'] ? ' has-error' : ''}`}>
                <label className="form-label">Razão social <span className="req">*</span></label>
                <input ref={registerFieldRef('company.razao_social')} className="form-input" value={formData.company.razao_social} onChange={(event) => updateCompanyField('razao_social', event.target.value)} />
                {errors['company.razao_social'] ? <div className="form-error">{errors['company.razao_social']}</div> : null}
              </div>

              <div className={`form-group${errors['company.nome_fantasia'] ? ' has-error' : ''}`}>
                <label className="form-label">Nome fantasia</label>
                <input className="form-input" value={formData.company.nome_fantasia} onChange={(event) => updateCompanyField('nome_fantasia', event.target.value)} />
                {errors['company.nome_fantasia'] ? <div className="form-error">{errors['company.nome_fantasia']}</div> : null}
              </div>

              <div className={`form-group${errors['company.inscricao_estadual'] ? ' has-error' : ''}`}>
                <label className="form-label">Inscrição estadual</label>
                <input className="form-input" value={formData.company.inscricao_estadual} onChange={(event) => updateCompanyField('inscricao_estadual', event.target.value)} />
                {errors['company.inscricao_estadual'] ? <div className="form-error">{errors['company.inscricao_estadual']}</div> : null}
              </div>

              <div className={`form-group${errors['company.inscricao_municipal'] ? ' has-error' : ''}`}>
                <label className="form-label">Inscrição municipal</label>
                <input className="form-input" value={formData.company.inscricao_municipal} onChange={(event) => updateCompanyField('inscricao_municipal', event.target.value)} />
                {errors['company.inscricao_municipal'] ? <div className="form-error">{errors['company.inscricao_municipal']}</div> : null}
              </div>

              {mode === 'edit' ? (
                <div className={`form-group${errors['company.status'] ? ' has-error' : ''}`}>
                  <label className="form-label">Status</label>
                  <select
                    ref={registerFieldRef('company.status')}
                    className="form-select"
                    value={formData.company.status}
                    onChange={(event) => updateCompanyField('status', event.target.value)}
                  >
                    <option value="active">Ativo</option>
                    <option value="suspended">Suspenso</option>
                    <option value="canceled">Cancelado</option>
                  </select>
                  {errors['company.status'] ? <div className="form-error">{errors['company.status']}</div> : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Endereço</h3>
              <p>Dados do endereço principal da empresa.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors['address.cep'] ? ' has-error' : ''}`}>
                <label className="form-label">CEP <span className="req">*</span></label>
                <input ref={registerFieldRef('address.cep')} className="form-input" value={formData.address.cep} onChange={(event) => updateAddressField('cep', formatCep(event.target.value))} />
                {errors['address.cep'] ? <div className="form-error">{errors['address.cep']}</div> : null}
              </div>

              <div className={`form-group full-width${errors['address.rua'] ? ' has-error' : ''}`}>
                <label className="form-label">Rua <span className="req">*</span></label>
                <input ref={registerFieldRef('address.rua')} className="form-input" value={formData.address.rua} onChange={(event) => updateAddressField('rua', event.target.value)} />
                {errors['address.rua'] ? <div className="form-error">{errors['address.rua']}</div> : null}
              </div>

              <div className={`form-group${errors['address.numero'] ? ' has-error' : ''}`}>
                <label className="form-label">Número <span className="req">*</span></label>
                <input ref={registerFieldRef('address.numero')} className="form-input" value={formData.address.numero} onChange={(event) => updateAddressField('numero', event.target.value)} />
                {errors['address.numero'] ? <div className="form-error">{errors['address.numero']}</div> : null}
              </div>

              <div className={`form-group${errors['address.complemento'] ? ' has-error' : ''}`}>
                <label className="form-label">Complemento</label>
                <input className="form-input" value={formData.address.complemento} onChange={(event) => updateAddressField('complemento', event.target.value)} />
                {errors['address.complemento'] ? <div className="form-error">{errors['address.complemento']}</div> : null}
              </div>

              <div className={`form-group${errors['address.bairro'] ? ' has-error' : ''}`}>
                <label className="form-label">Bairro <span className="req">*</span></label>
                <input ref={registerFieldRef('address.bairro')} className="form-input" value={formData.address.bairro} onChange={(event) => updateAddressField('bairro', event.target.value)} />
                {errors['address.bairro'] ? <div className="form-error">{errors['address.bairro']}</div> : null}
              </div>

              <div className={`form-group${errors['address.cidade'] ? ' has-error' : ''}`}>
                <label className="form-label">Cidade <span className="req">*</span></label>
                <input ref={registerFieldRef('address.cidade')} className="form-input" value={formData.address.cidade} onChange={(event) => updateAddressField('cidade', event.target.value)} />
                {errors['address.cidade'] ? <div className="form-error">{errors['address.cidade']}</div> : null}
              </div>

              <div className={`form-group${errors['address.uf'] ? ' has-error' : ''}`}>
                <label className="form-label">UF <span className="req">*</span></label>
                <input ref={registerFieldRef('address.uf')} className="form-input" value={formData.address.uf} onChange={(event) => updateAddressField('uf', event.target.value.toUpperCase().slice(0, 2))} />
                {errors['address.uf'] ? <div className="form-error">{errors['address.uf']}</div> : null}
              </div>
            </div>
          </div>
        </div>

        {showDocumentsSection ? <div className="alert alert-info">A gestão de CNPJs vinculados deve ser feita em uma etapa separada.</div> : null}

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Contato</h3>
              <p>Canais principais de contato da empresa.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors['company.email'] ? ' has-error' : ''}`}>
                <label className="form-label">Email <span className="req">*</span></label>
                <input ref={registerFieldRef('company.email')} type="email" className="form-input" value={formData.company.email} onChange={(event) => updateCompanyField('email', event.target.value)} />
                {errors['company.email'] ? <div className="form-error">{errors['company.email']}</div> : null}
              </div>

              <div className={`form-group${errors['company.telefone'] ? ' has-error' : ''}`}>
                <label className="form-label">Telefone</label>
                <input className="form-input" value={formData.company.telefone} onChange={(event) => updateCompanyField('telefone', formatPhone(event.target.value))} />
                {errors['company.telefone'] ? <div className="form-error">{errors['company.telefone']}</div> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Configuração</h3>
              <p>Defina o plano e os serviços habilitados.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors['settings.plan_id'] ? ' has-error' : ''}`}>
                <label className="form-label">Plano <span className="req">*</span></label>
                <select
                  ref={registerFieldRef('settings.plan_id')}
                  className="form-select"
                  value={formData.settings.plan_id ?? ''}
                  onChange={(event) => updateSettingsField('plan_id', Number(event.target.value))}
                >
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name}
                    </option>
                  ))}
                </select>
                {errors['settings.plan_id'] ? <div className="form-error">{errors['settings.plan_id']}</div> : null}
              </div>

              <div className={`form-group full-width${errors['settings.services'] ? ' has-error' : ''}`}>
                <label className="form-label">Serviços <span className="req">*</span></label>
                <div>
                  {services.map((service) => (
                    <label key={service.id} className="form-check">
                      <input
                        type="checkbox"
                        checked={formData.settings.services.includes(service.id)}
                        onChange={() => toggleService(service.id)}
                      />
                      <div>
                        <div className="form-check-label">{service.name}</div>
                        <div className="form-check-desc">
                          {service.is_default ? 'Serviço padrão habilitado por padrão.' : 'Serviço opcional para esta empresa.'}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
                {errors['settings.services'] ? <div className="form-error">{errors['settings.services']}</div> : null}
              </div>

              <div className={`form-group${errors['settings.geolocation_radius_meters'] ? ' has-error' : ''}`}>
                <label className="form-label">Raio de geolocalização (m) <span className="req">*</span></label>
                <input
                  ref={registerFieldRef('settings.geolocation_radius_meters')}
                  type="number"
                  min={50}
                  max={100000}
                  className="form-input"
                  value={formData.settings.geolocation_radius_meters}
                  onChange={(event) => updateSettingsField('geolocation_radius_meters', Number(event.target.value))}
                />
                <div className="form-hint">Parâmetro interno do GPROS exibido como somente leitura para a empresa.</div>
                {errors['settings.geolocation_radius_meters'] ? <div className="form-error">{errors['settings.geolocation_radius_meters']}</div> : null}
              </div>

              <div className="form-group">
                <label className="form-label">Reconhecimento facial</label>
                <label className="toggle-row" style={{ justifyContent: 'space-between', borderBottom: 'none', padding: '12px 0 0' }}>
                  <div>
                    <h4>Ativar validação facial</h4>
                    <p>Quando ativo, a empresa verá este parâmetro apenas para consulta.</p>
                  </div>
                  <span className="toggle">
                    <input
                      type="checkbox"
                      checked={formData.settings.facial_recognition_enabled}
                      onChange={(event) => updateSettingsField('facial_recognition_enabled', event.target.checked)}
                    />
                    <span className="toggle-track" />
                  </span>
                </label>
              </div>

              {formData.settings.facial_recognition_enabled ? (
                <div className={`form-group${errors['settings.facial_recognition_threshold'] ? ' has-error' : ''}`}>
                  <label className="form-label">Acurácia facial (%) <span className="req">*</span></label>
                  <input
                    ref={registerFieldRef('settings.facial_recognition_threshold')}
                    type="number"
                    min={50}
                    max={100}
                    className="form-input"
                    value={formData.settings.facial_recognition_threshold}
                    onChange={(event) => updateSettingsField('facial_recognition_threshold', Number(event.target.value))}
                  />
                  {errors['settings.facial_recognition_threshold'] ? <div className="form-error">{errors['settings.facial_recognition_threshold']}</div> : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Administrador</h3>
              <p>{mode === 'edit' ? 'Atualize os dados do usuário administrador.' : 'Usuário inicial que receberá acesso administrativo.'}</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors['admin.name'] ? ' has-error' : ''}`}>
                <label className="form-label">Nome <span className="req">*</span></label>
                <input ref={registerFieldRef('admin.name')} className="form-input" value={formData.admin.name} onChange={(event) => updateAdminField('name', event.target.value)} />
                {errors['admin.name'] ? <div className="form-error">{errors['admin.name']}</div> : null}
              </div>

              <div className={`form-group${errors['admin.email'] ? ' has-error' : ''}`}>
                <label className="form-label">Email <span className="req">*</span></label>
                <input ref={registerFieldRef('admin.email')} type="email" className="form-input" value={formData.admin.email} onChange={(event) => updateAdminField('email', event.target.value)} />
                {errors['admin.email'] ? <div className="form-error">{errors['admin.email']}</div> : null}
              </div>

              {mode === 'edit' ? null : (
                <div className="form-group full-width">
                  <label className="form-label">Senha de primeiro acesso</label>
                  <div className="form-hint">
                    O sistema irá gerar automaticamente uma senha temporária para o administrador e exigir a troca no primeiro acesso.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="form-footer">
          <div className="form-footer-hint">
            Campos com <span className="req">*</span> são obrigatórios
          </div>

          <div className="form-footer-actions">
            <button type="button" className="btn btn-ghost" disabled={loadingSubmit} onClick={() => router.push('/cpanel/empresas')}>
              Cancelar
            </button>

            <button type="submit" className="btn btn-primary" disabled={loadingSubmit}>
              {loadingSubmit ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>

      {generatedCredentials ? (
        <div className="modal-backdrop show">
          <div className="modal">
            <div className="modal-header">
              <h3>Credenciais de Primeiro Acesso</h3>
            </div>
            <div className="modal-body">
              <p>Envie ao administrador da empresa as credenciais abaixo. O usuário será obrigado a trocar a senha no primeiro acesso.</p>
              <div className="form-grid">
                <div className="form-group full-width">
                  <label className="form-label">E-mail</label>
                  <input className="form-input" value={generatedCredentials.email} readOnly />
                </div>
                <div className="form-group full-width">
                  <label className="form-label">Senha temporária</label>
                  <input className="form-input" value={generatedCredentials.password} readOnly />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(`Email: ${generatedCredentials.email} | Senha temporária: ${generatedCredentials.password}`)
                }}
              >
                Copiar credenciais
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const companyId = generatedCredentials.companyId
                  setGeneratedCredentials(null)
                  if (redirectToCnpjsAfterCreate) {
                    router.push(`/cpanel/empresas/${companyId}?aba=cnpjs&criada=1`)
                    return
                  }
                  router.push('/cpanel/empresas')
                }}
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
