import api from './api'

export type ClientAddressType = 'sede' | 'filial' | 'correspondencia' | 'outro'

export type ClientAddress = {
  id: number
  type: ClientAddressType
  zip_code: string
  street: string
  number: string
  complement: string | null
  district: string
  city: string
  state: string
  is_main: boolean
  created_by_name?: string | null
  created_at?: string | null
  updated_by_name?: string | null
  updated_at?: string | null
}

export type ClientAddressPayload = Omit<ClientAddress, 'id' | 'created_by_name' | 'created_at' | 'updated_by_name' | 'updated_at'>

export const clientAddressService = {
  async list(clientId: number): Promise<ClientAddress[]> {
    const response = await api.get<{ data: ClientAddress[] }>(`/clients/${clientId}/addresses`)
    return response.data.data ?? []
  },

  async create(clientId: number, data: ClientAddressPayload): Promise<ClientAddress> {
    const response = await api.post<{ data: ClientAddress }>(`/clients/${clientId}/addresses`, data)
    return response.data.data
  },

  async update(id: number, data: ClientAddressPayload): Promise<ClientAddress> {
    const response = await api.put<{ data: ClientAddress }>(`/client-addresses/${id}`, data)
    return response.data.data
  },

  async delete(id: number): Promise<void> {
    await api.delete(`/client-addresses/${id}`)
  },

  async setMain(id: number): Promise<ClientAddress> {
    const response = await api.put<{ data: ClientAddress }>(`/client-addresses/${id}/set-main`)
    return response.data.data
  },
}

export default clientAddressService
