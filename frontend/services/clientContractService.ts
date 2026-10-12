import api from './api'

export interface ClientContractServiceItem {
  id: number
  company_id: number
  contract_id: number
  service_id: number | null
  service_name?: string | null
  role_id?: number | null
  quantity: number
  unit_value?: number | null
  total_value?: number | null
  service_value?: number | null
  notes?: string | null
  deleted_at?: string | null
  role?: {
    id: number
    name: string
  } | null
  service?: {
    id: number
    name: string
  } | null
}

export interface ClientContract {
  id: number
  company_id?: number
  client_id?: number | null
  source_proposal_id?: number | null
  linked_company_id?: number | null
  client_name: string
  status: string
  contract_type?: string | null
  contract_category?: string | null
  code_or_identifier?: string | null
  start_date: string
  end_date?: string | null
  monthly_value?: number | null
  created_at?: string
  source_proposal?: {
    id: number
    title: string
    closed_at?: string | null
  } | null
  linked_company?: {
    id?: number
    company_id?: number
    name: string
  } | null
  services?: ClientContractServiceItem[]
}

export interface ClientContractPayload {
  source_proposal_id?: number | null
  linked_company_id?: number | null
  contract_category: string
  status: string
  start_date: string
  end_date?: string | null
  monthly_value?: number | null
  items: Array<{
    service_id: number
    quantity: number
    unit_value?: number | null
    total_value?: number | null
    notes?: string | null
  }>
}

const clientContractService = {
  async listByClient(clientId: number): Promise<ClientContract[]> {
    const response = await api.get<{ data: ClientContract[] }>(`/clients/${clientId}/contracts`)
    return response.data.data ?? []
  },

  async create(clientId: number, data: ClientContractPayload): Promise<ClientContract> {
    const response = await api.post<{ data: ClientContract }>(`/clients/${clientId}/contracts`, data)
    return response.data.data
  },

  async update(id: number, data: ClientContractPayload): Promise<ClientContract> {
    const response = await api.put<{ data: ClientContract }>(`/client-contracts/${id}`, data)
    return response.data.data
  },

}

export default clientContractService
