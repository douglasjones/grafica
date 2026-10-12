import api from './api'

export interface CompanyServiceItem {
  id: number
  name: string
  description?: string | null
  slug: string
  type: string
  is_active: boolean
  is_enabled: boolean
  is_required: boolean
}

export const companyService = {
  async list(): Promise<CompanyServiceItem[]> {
    const response = await api.get('/company/services')
    return response.data.data
  },

  async update(id: number, is_enabled: boolean): Promise<void> {
    await api.put(`/company/services/${id}`, { is_enabled })
  },
}

export default companyService
