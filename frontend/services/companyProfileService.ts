import api from './api'

export interface CompanyProfileData {
  id: number
  name: string
  razao_social: string
  nome_fantasia: string | null
  email: string | null
  telefone: string | null
  corporate_email: string | null
  timezone: string | null
  endereco: {
    cep: string
    rua: string
    numero: string
    complemento: string
    bairro: string
    cidade: string
    uf: string
  }
  cnpj_principal: string | null
  plano: string | null
  status: string
}

export type UpdateCompanyProfilePayload = Omit<
  CompanyProfileData,
  'id' | 'cnpj_principal' | 'plano' | 'status' | 'corporate_email' | 'timezone'
> & {
  corporate_email?: string | null
  timezone?: string | null
}

export const companyProfileService = {
  async get(): Promise<CompanyProfileData> {
    const response = await api.get('/company/profile')
    return response.data.data
  },

  async update(payload: UpdateCompanyProfilePayload): Promise<CompanyProfileData> {
    const response = await api.put('/company/profile', payload)
    return response.data.data
  },
}

export default companyProfileService
