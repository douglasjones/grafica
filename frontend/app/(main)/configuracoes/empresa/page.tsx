'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { companyProfileService, CompanyProfileData, UpdateCompanyProfilePayload } from '@/services/companyProfileService';

type ProfileFormState = UpdateCompanyProfilePayload

type FormErrors = Record<string, string>

const emptyAddress = {
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
}

const emptyForm: ProfileFormState = {
  name: '',
  razao_social: '',
  nome_fantasia: '',
  email: '',
  telefone: '',
  endereco: emptyAddress,
}

const firstValidationError = (err: any): string | null => {
  const errors = err?.response?.data?.errors
  if (!errors || typeof errors !== 'object') {
    return null
  }

  const first = Object.values(errors).flat()[0]
  return typeof first === 'string' ? first : null
}

const digitsOnly = (value: string): string => value.replace(/\D/g, '')

const formatCnpj = (value: string | null | undefined): string => {
  const digits = digitsOnly(value || '').slice(0, 14)
  if (!digits) return '-'

  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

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

const normalizeForm = (profile: CompanyProfileData): ProfileFormState => ({
  name: profile.name || '',
  razao_social: profile.razao_social || '',
  nome_fantasia: profile.nome_fantasia || '',
  email: profile.email || '',
  telefone: profile.telefone || '',
  endereco: {
    cep: profile.endereco?.cep || '',
    rua: profile.endereco?.rua || '',
    numero: profile.endereco?.numero || '',
    complemento: profile.endereco?.complemento || '',
    bairro: profile.endereco?.bairro || '',
    cidade: profile.endereco?.cidade || '',
    uf: profile.endereco?.uf || '',
  },
})

export default function CompanyProfilePage() {
  const router = useRouter()
  const razaoSocialRef = useRef<HTMLInputElement | null>(null)
  const [profile, setProfile] = useState<CompanyProfileData | null>(null)
  const [formData, setFormData] = useState<ProfileFormState>(emptyForm)
  const [errors, setErrors] = useState<FormErrors>({})
  const [pageError, setPageError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setIsLoading(true)
        setPageError(null)
        const response = await companyProfileService.get()
        setProfile(response)
        setFormData(normalizeForm(response))
      } catch (err: any) {
        setPageError(err?.response?.data?.message || err?.message || 'Falha ao carregar o perfil da empresa.')
      } finally {
        setIsLoading(false)
      }
    }

    void loadProfile()
  }, [])

  const handleFieldChange = (field: keyof ProfileFormState, value: string) => {
    setErrors((prev) => ({ ...prev, [field]: '' }))
    setSuccessMessage(null)
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleAddressFieldChange = (field: keyof ProfileFormState['endereco'], value: string) => {
    setErrors((prev) => ({ ...prev, [`endereco.${field}`]: '' }))
    setSuccessMessage(null)
    setFormData((prev) => ({
      ...prev,
      endereco: {
        ...prev.endereco,
        [field]: value,
      },
    }))
  }

  const validateForm = (): FormErrors => {
    const nextErrors: FormErrors = {}

    if (!formData.name.trim()) nextErrors.name = 'Informe o nome da empresa.'
    if (!formData.razao_social.trim()) nextErrors.razao_social = 'Informe a razão social.'
    if (!formData.email.trim()) {
      nextErrors.email = 'Informe o e-mail.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = 'Informe um e-mail válido.'
    }

    if (digitsOnly(formData.endereco.cep).length !== 8) nextErrors['endereco.cep'] = 'Informe um CEP com 8 dígitos.'
    if (!formData.endereco.rua.trim()) nextErrors['endereco.rua'] = 'Informe a rua.'
    if (!formData.endereco.numero.trim()) nextErrors['endereco.numero'] = 'Informe o número.'
    if (!formData.endereco.bairro.trim()) nextErrors['endereco.bairro'] = 'Informe o bairro.'
    if (!formData.endereco.cidade.trim()) nextErrors['endereco.cidade'] = 'Informe a cidade.'
    if (formData.endereco.uf.trim().length !== 2) nextErrors['endereco.uf'] = 'Informe a UF com 2 letras.'

    return nextErrors
  }

  const buildPayload = (): UpdateCompanyProfilePayload => ({
    name: formData.name.trim(),
    razao_social: formData.razao_social.trim(),
    nome_fantasia: formData.nome_fantasia.trim() || null,
    email: formData.email.trim(),
    telefone: digitsOnly(formData.telefone) || null,
    endereco: {
      cep: digitsOnly(formData.endereco.cep),
      rua: formData.endereco.rua.trim(),
      numero: formData.endereco.numero.trim(),
      complemento: formData.endereco.complemento.trim() || null,
      bairro: formData.endereco.bairro.trim(),
      cidade: formData.endereco.cidade.trim(),
      uf: formData.endereco.uf.trim().toUpperCase(),
    },
  })

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors = validateForm()
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      razaoSocialRef.current?.focus()
      return
    }

    try {
      setIsSaving(true)
      setPageError(null)
      setSuccessMessage(null)

      const updatedProfile = await companyProfileService.update(buildPayload())
      setProfile(updatedProfile)
      setFormData(normalizeForm(updatedProfile))
      setSuccessMessage('Perfil da empresa atualizado com sucesso.')
    } catch (err: any) {
      setPageError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao salvar o perfil da empresa.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <div className="breadcrumb">
        Configurações / Empresa / Editar
      </div>

      <div className="page-header">
        <div>
          <h1>Editar Perfil da Empresa</h1>
          <p>Atualize os dados institucionais da conta</p>
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => router.push('/configuracoes')}
        >
          Voltar
        </button>
      </div>

      {pageError ? <div className="alert alert-danger">{pageError}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Dados da Empresa</h3>
              <p>Essas informacoes sao usadas no perfil principal da empresa.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors.razao_social ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="razao_social">
                  Razao social <span className="req">*</span>
                </label>
                <input
                  ref={razaoSocialRef}
                  id="razao_social"
                  type="text"
                  className="form-input"
                  value={formData.razao_social}
                  onChange={(event) => handleFieldChange('razao_social', event.target.value)}
                  placeholder="Razao social da empresa"
                />
                {errors.razao_social ? <div className="form-error">{errors.razao_social}</div> : null}
              </div>

              <div className={`form-group${errors.nome_fantasia ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="nome_fantasia">
                  Nome fantasia
                </label>
                <input
                  id="nome_fantasia"
                  type="text"
                  className="form-input"
                  value={formData.nome_fantasia || ''}
                  onChange={(event) => handleFieldChange('nome_fantasia', event.target.value)}
                  placeholder="Nome fantasia"
                />
                {errors.nome_fantasia ? <div className="form-error">{errors.nome_fantasia}</div> : null}
              </div>

              <div className={`form-group${errors.name ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="name">
                  Nome da conta <span className="req">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  className="form-input"
                  value={formData.name}
                  onChange={(event) => handleFieldChange('name', event.target.value)}
                  placeholder="Nome da conta"
                />
                {errors.name ? <div className="form-error">{errors.name}</div> : null}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cnpj_principal">
                  CNPJ principal
                </label>
                <input
                  id="cnpj_principal"
                  type="text"
                  className="form-input"
                  value={formatCnpj(profile?.cnpj_principal)}
                  readOnly
                />
              </div>

              <div className={`form-group${errors.email ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="email">
                  E-mail <span className="req">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  className="form-input"
                  value={formData.email}
                  onChange={(event) => handleFieldChange('email', event.target.value)}
                  placeholder="contato@empresa.com"
                />
                {errors.email ? <div className="form-error">{errors.email}</div> : null}
              </div>

              <div className={`form-group${errors.telefone ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="telefone">
                  Telefone
                </label>
                <input
                  id="telefone"
                  type="text"
                  className="form-input"
                  value={formData.telefone || ''}
                  onChange={(event) => handleFieldChange('telefone', formatPhoneInput(event.target.value))}
                  placeholder="(00) 00000-0000"
                />
                {errors.telefone ? <div className="form-error">{errors.telefone}</div> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Endereco</h3>
              <p>Informacoes de localizacao da empresa.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${errors['endereco.cep'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_cep">
                  CEP <span className="req">*</span>
                </label>
                <input
                  id="endereco_cep"
                  type="text"
                  className="form-input"
                  value={formData.endereco.cep}
                  onChange={(event) => handleAddressFieldChange('cep', formatCepInput(event.target.value))}
                  placeholder="00000-000"
                />
                {errors['endereco.cep'] ? <div className="form-error">{errors['endereco.cep']}</div> : null}
              </div>

              <div className={`form-group${errors['endereco.rua'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_rua">
                  Rua <span className="req">*</span>
                </label>
                <input
                  id="endereco_rua"
                  type="text"
                  className="form-input"
                  value={formData.endereco.rua}
                  onChange={(event) => handleAddressFieldChange('rua', event.target.value)}
                  placeholder="Rua"
                />
                {errors['endereco.rua'] ? <div className="form-error">{errors['endereco.rua']}</div> : null}
              </div>

              <div className={`form-group${errors['endereco.numero'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_numero">
                  Numero <span className="req">*</span>
                </label>
                <input
                  id="endereco_numero"
                  type="text"
                  className="form-input"
                  value={formData.endereco.numero}
                  onChange={(event) => handleAddressFieldChange('numero', event.target.value)}
                  placeholder="Numero"
                />
                {errors['endereco.numero'] ? <div className="form-error">{errors['endereco.numero']}</div> : null}
              </div>

              <div className={`form-group${errors['endereco.complemento'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_complemento">
                  Complemento
                </label>
                <input
                  id="endereco_complemento"
                  type="text"
                  className="form-input"
                  value={formData.endereco.complemento || ''}
                  onChange={(event) => handleAddressFieldChange('complemento', event.target.value)}
                  placeholder="Complemento"
                />
                {errors['endereco.complemento'] ? <div className="form-error">{errors['endereco.complemento']}</div> : null}
              </div>

              <div className={`form-group${errors['endereco.bairro'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_bairro">
                  Bairro <span className="req">*</span>
                </label>
                <input
                  id="endereco_bairro"
                  type="text"
                  className="form-input"
                  value={formData.endereco.bairro}
                  onChange={(event) => handleAddressFieldChange('bairro', event.target.value)}
                  placeholder="Bairro"
                />
                {errors['endereco.bairro'] ? <div className="form-error">{errors['endereco.bairro']}</div> : null}
              </div>

              <div className={`form-group${errors['endereco.cidade'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_cidade">
                  Cidade <span className="req">*</span>
                </label>
                <input
                  id="endereco_cidade"
                  type="text"
                  className="form-input"
                  value={formData.endereco.cidade}
                  onChange={(event) => handleAddressFieldChange('cidade', event.target.value)}
                  placeholder="Cidade"
                />
                {errors['endereco.cidade'] ? <div className="form-error">{errors['endereco.cidade']}</div> : null}
              </div>

              <div className={`form-group${errors['endereco.uf'] ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="endereco_uf">
                  UF <span className="req">*</span>
                </label>
                <input
                  id="endereco_uf"
                  type="text"
                  className="form-input"
                  value={formData.endereco.uf}
                  maxLength={2}
                  onChange={(event) => handleAddressFieldChange('uf', event.target.value.toUpperCase())}
                  placeholder="UF"
                />
                {errors['endereco.uf'] ? <div className="form-error">{errors['endereco.uf']}</div> : null}
              </div>
            </div>
          </div>

          <div className="form-footer">
            <div className="form-footer-hint">Campos com * sao obrigatorios</div>
            <div className="form-footer-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => router.push('/configuracoes')}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`btn btn-primary${isSaving ? ' loading' : ''}`}
                disabled={isSaving}
              >
                <span className="btn-text">{isSaving ? 'Salvando...' : 'Salvar alteracoes'}</span>
                <div className="spinner" />
              </button>
            </div>
          </div>
        </div>
      </form>

      {(isLoading || isSaving) ? <LoadingOverlay /> : null}
    </>
  )
}
