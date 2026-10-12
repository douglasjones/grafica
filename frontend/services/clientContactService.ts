import api from './api'

export type ClientContact = {
  id: number
  name: string
  role: string
  email: string | null
  phone: string | null
  mobile: string | null
  is_whatsapp: boolean
  is_main: boolean
  notes: string | null
  created_by_name?: string | null
  created_at?: string | null
  updated_by_name?: string | null
  updated_at?: string | null
}

export type ClientContactPayload = Omit<ClientContact, 'id' | 'created_by_name' | 'created_at' | 'updated_by_name' | 'updated_at'>

export const clientContactService = {
  async list(clientId: number): Promise<ClientContact[]> {
    const response = await api.get<{ data: ClientContact[] }>(`/clients/${clientId}/contacts`)
    return response.data.data ?? []
  },

  async create(clientId: number, data: ClientContactPayload): Promise<ClientContact> {
    const response = await api.post<{ data: ClientContact }>(`/clients/${clientId}/contacts`, data)
    return response.data.data
  },

  async update(id: number, data: ClientContactPayload): Promise<ClientContact> {
    const response = await api.put<{ data: ClientContact }>(`/client-contacts/${id}`, data)
    return response.data.data
  },

  async delete(id: number): Promise<void> {
    await api.delete(`/client-contacts/${id}`)
  },

  async setMain(id: number): Promise<ClientContact> {
    const response = await api.put<{ data: ClientContact }>(`/client-contacts/${id}/set-main`)
    return response.data.data
  },
}

export default clientContactService
