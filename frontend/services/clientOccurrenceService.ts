import api from './api'

export interface ClientOccurrence {
  id: number
  client_id: number
  type: string
  title: string
  description?: string | null
  source: 'manual' | 'system' | string
  status: 'open' | 'resolved' | string
  remind_at?: string | null
  resolved_at?: string | null
  created_at?: string | null
  created_by_name?: string | null
  updated_at?: string | null
  updated_by_name?: string | null
}

export interface ClientOccurrencePayload {
  type: string
  title: string
  description?: string | null
  source?: 'manual' | 'system'
  status?: 'open' | 'resolved'
  remind_at?: string | null
}

const clientOccurrenceService = {
  listByClient: (clientId: number) => api.get(`/clients/${clientId}/occurrences`),
  create: (clientId: number, data: ClientOccurrencePayload) => api.post(`/clients/${clientId}/occurrences`, data),
  update: (id: number, data: Partial<ClientOccurrencePayload>) => api.put(`/client-occurrences/${id}`, data),
}

export default clientOccurrenceService
