import api from './api'

export interface CompanyServiceCatalogItem {
  id: number
  company_id: number
  name: string
  description: string | null
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface CompanyServiceCatalogPayload {
  name: string
  description?: string | null
  is_active?: boolean
}

export const serviceCatalogService = {
  async list(includeInactive = false): Promise<CompanyServiceCatalogItem[]> {
    const response = await api.get('/services', {
      params: includeInactive ? { include_inactive: true } : undefined,
    })

    return response.data.data ?? []
  },

  async create(payload: CompanyServiceCatalogPayload): Promise<CompanyServiceCatalogItem> {
    const response = await api.post('/services', payload)
    return response.data.data
  },

  async update(id: number, payload: CompanyServiceCatalogPayload): Promise<CompanyServiceCatalogItem> {
    const response = await api.put(`/services/${id}`, payload)
    return response.data.data
  },

  async deactivate(id: number): Promise<void> {
    await api.delete(`/services/${id}`)
  },
}

export default serviceCatalogService
