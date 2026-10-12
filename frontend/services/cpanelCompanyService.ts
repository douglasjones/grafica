import api from './api'

export type CpanelCompanyStatus = 'active' | 'suspended' | 'canceled'

export interface CpanelPlanItem {
  id: number
  name: string
  slug: string
}

export interface CpanelAvailableServiceItem {
  id: number
  name: string
  is_default: boolean
}

export interface CpanelCompanyItem {
  id: number
  name: string
  cnpj: string | null
  plan: string | null
  status: CpanelCompanyStatus
  users_count: number
  created_at: string | null
  last_access: string | null
}

export interface CpanelCompaniesResponse {
  data: CpanelCompanyItem[]
  meta: {
    page: number
    per_page: number
    total: number
  }
}

export interface CpanelCompaniesFilters {
  search?: string
  status?: string
  plan?: string
  page?: number
  per_page?: number
  sort?: 'name' | 'created_at' | 'last_access'
  direction?: 'asc' | 'desc'
}

export interface CpanelSecondaryCompanyDocumentPayload {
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
}

export interface CpanelCompanyLinkedDocumentItem {
  id: number
  cnpj: string
  razao_social: string
  nome_fantasia: string | null
  inscricao_estadual: string | null
  inscricao_municipal: string | null
  email: string | null
  telefone: string | null
  status: 'ativo' | 'inativo'
  is_main: boolean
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

export interface CreateCpanelCompanyPayload {
  documents?: CpanelSecondaryCompanyDocumentPayload[]
  company: {
    name: string
    razao_social: string
    nome_fantasia: string
    cnpj: string
    inscricao_estadual: string
    inscricao_municipal: string
    email: string
    telefone: string
    status?: CpanelCompanyStatus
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
    password?: string
  }
}

export interface CpanelCompanyDetailResponse {
  company: {
    id: number
    name: string
    razao_social: string
    nome_fantasia: string | null
    email: string
    telefone: string | null
    status: CpanelCompanyStatus
    plan_id: number
  }
  document: {
    id: number
    cnpj: string
    inscricao_estadual: string | null
    inscricao_municipal: string | null
  }
  documents: Array<{
    id: number
    cnpj: string
    razao_social: string
    nome_fantasia: string | null
    inscricao_estadual: string | null
    inscricao_municipal: string | null
    email: string | null
    telefone: string | null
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
  address: {
    cep: string
    rua: string
    numero: string
    complemento: string
    bairro: string
    cidade: string
    uf: string
  }
  services: number[]
  settings: {
    geolocation_radius_meters: number
    facial_recognition_enabled: boolean
    facial_recognition_threshold: number
  }
  admin: {
    id: number
    name: string
    email: string
  }
}

export interface CpanelDashboardResponse {
  totals: {
    companies: number
    active: number
    suspended: number
    canceled: number
    users: number
  }
  mrr: {
    total: number
    by_plan: Array<{
      plan: string
      count: number
      value: number
    }>
  }
}

export interface CreateCpanelCompanyResponse {
  message: string
  data: {
    company_id: number
    group_id: number
    admin_user_id: number
    plan: string
    temporary_credentials?: {
      email: string
      password: string
    }
  }
}

export const cpanelCompanyService = {
  async getPlans(): Promise<CpanelPlanItem[]> {
    const response = await api.get('/cpanel/plans')
    return response.data
  },

  async getAvailableServices(): Promise<CpanelAvailableServiceItem[]> {
    const response = await api.get('/cpanel/available-services')
    return response.data
  },

  async getDashboard(): Promise<CpanelDashboardResponse> {
    const response = await api.get('/cpanel/dashboard')
    return response.data
  },

  async list(filters: CpanelCompaniesFilters = {}): Promise<CpanelCompaniesResponse> {
    const response = await api.get('/cpanel/companies', {
      params: filters,
    })

    return response.data
  },

  async create(payload: CreateCpanelCompanyPayload): Promise<CreateCpanelCompanyResponse> {
    const response = await api.post('/cpanel/companies', payload)
    return response.data
  },

  async getById(id: number): Promise<CpanelCompanyDetailResponse> {
    const response = await api.get(`/cpanel/companies/${id}`)
    return response.data
  },

  async update(id: number, payload: CreateCpanelCompanyPayload) {
    const response = await api.put(`/cpanel/companies/${id}`, payload)
    return response.data
  },

  async listDocuments(companyId: number): Promise<CpanelCompanyLinkedDocumentItem[]> {
    const response = await api.get(`/cpanel/companies/${companyId}/documents`)
    return response.data.data
  },

  async createDocument(companyId: number, payload: CpanelSecondaryCompanyDocumentPayload): Promise<CpanelCompanyLinkedDocumentItem> {
    const response = await api.post(`/cpanel/companies/${companyId}/documents`, payload)
    return response.data.data
  },

  async updateDocument(companyId: number, documentId: number, payload: CpanelSecondaryCompanyDocumentPayload): Promise<CpanelCompanyLinkedDocumentItem> {
    const response = await api.put(`/cpanel/companies/${companyId}/documents/${documentId}`, payload)
    return response.data.data
  },

  async removeDocument(companyId: number, documentId: number) {
    const response = await api.delete(`/cpanel/companies/${companyId}/documents/${documentId}`)
    return response.data
  },

  async setMainDocument(companyId: number, documentId: number): Promise<CpanelCompanyLinkedDocumentItem> {
    const response = await api.put(`/cpanel/companies/${companyId}/documents/${documentId}/set-main`)
    return response.data.data
  },

  async suspend(id: number) {
    const response = await api.post(`/cpanel/companies/${id}/suspend`)
    return response.data
  },

  async reactivate(id: number) {
    const response = await api.post(`/cpanel/companies/${id}/reactivate`)
    return response.data
  },

  async cancel(id: number) {
    const response = await api.post(`/cpanel/companies/${id}/cancel`)
    return response.data
  },

  async impersonate(id: number): Promise<{ token: string; company_id: number }> {
    const response = await api.post(`/cpanel/companies/${id}/impersonate`)
    return response.data
  },
}

export default cpanelCompanyService
