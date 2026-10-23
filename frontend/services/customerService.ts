import api from './api'

/**
 * SPEC GRAF-COM-01 §4 — contrato do cadastro de clientes (Núcleo Comercial).
 *
 * O documento é trafegado apenas com dígitos; a versão mascarada
 * (`document_formatted`) vem pronta da API e é usada somente para exibição.
 * O `company_id` nunca é enviado: o backend resolve o tenant pelo
 * `CompanyContext` a partir do token.
 */

export type CustomerPersonType = 'pf' | 'pj'

export type CustomerStatus = 'active' | 'inactive'

export interface CustomerAddress {
  id?: number
  zip_code: string
  street: string
  number: string
  complement: string | null
  district: string
  city: string
  state: string
  is_primary?: boolean
}

export interface CustomerContact {
  id?: number
  name: string
  role: string | null
  email: string
  phone: string
  is_primary: boolean
}

export interface Customer {
  id: number
  person_type: CustomerPersonType
  name: string
  trade_name: string | null
  document: string
  document_formatted: string
  email: string
  phone: string
  status: CustomerStatus
  notes: string | null
  contacts_count: number
  address: CustomerAddress | null
  contacts: CustomerContact[]
  created_at: string | null
  updated_at: string | null
}

export interface CustomerAddressPayload {
  zip_code: string
  street: string
  number: string
  complement: string | null
  district: string
  city: string
  state: string
}

export interface CustomerContactPayload {
  id?: number
  name: string
  role: string | null
  email: string
  phone: string
  is_primary: boolean
}

export interface CustomerPayload {
  person_type: CustomerPersonType
  name: string
  trade_name: string | null
  document: string
  email: string
  phone: string
  status: CustomerStatus
  notes: string | null
  address: CustomerAddressPayload | null
  contacts: CustomerContactPayload[]
}

export interface CustomerListFilters {
  search?: string
  status?: CustomerStatus | ''
  person_type?: CustomerPersonType | ''
  sort?: 'name' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface CustomerListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface CustomerListResult {
  data: Customer[]
  meta: CustomerListMeta
}

export interface CustomerPermissions {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

const emptyMeta = (): CustomerListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

const permissionsFromPayload = (payload: Partial<CustomerPermissions> | null | undefined): CustomerPermissions => ({
  view: Boolean(payload?.view),
  create: Boolean(payload?.create),
  update: Boolean(payload?.update),
  delete: Boolean(payload?.delete),
})

export const customerService = {
  async list(filters: CustomerListFilters = {}): Promise<CustomerListResult> {
    const params: Record<string, string | number> = {}

    if (filters.search) params.search = filters.search
    if (filters.status) params.status = filters.status
    if (filters.person_type) params.person_type = filters.person_type
    if (filters.sort) params.sort = filters.sort
    if (filters.direction) params.direction = filters.direction
    if (filters.page) params.page = filters.page
    if (filters.per_page) params.per_page = filters.per_page

    const response = await api.get('/customers', { params })

    return {
      data: Array.isArray(response.data?.data) ? (response.data.data as Customer[]) : [],
      meta: (response.data?.meta as CustomerListMeta | undefined) ?? emptyMeta(),
    }
  },

  async get(id: number | string): Promise<Customer> {
    const response = await api.get(`/customers/${id}`)
    return response.data.data as Customer
  },

  async create(payload: CustomerPayload): Promise<Customer> {
    const response = await api.post('/customers', payload)
    return response.data.data as Customer
  },

  async update(id: number | string, payload: CustomerPayload): Promise<Customer> {
    const response = await api.put(`/customers/${id}`, payload)
    return response.data.data as Customer
  },

  /**
   * Encerramento do vínculo: a interface nunca exclui cliente, apenas
   * alterna `status` (SPEC §3.3).
   */
  async updateStatus(id: number | string, status: CustomerStatus): Promise<Customer> {
    const response = await api.patch(`/customers/${id}/status`, { status })
    return response.data.data as Customer
  },

  async permissions(): Promise<CustomerPermissions> {
    const response = await api.get('/customers/permissions')
    return permissionsFromPayload(response.data?.data)
  },
}

export const emptyCustomerPermissions = (): CustomerPermissions => permissionsFromPayload(null)

export default customerService
