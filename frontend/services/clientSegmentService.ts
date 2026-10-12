import api from './api'

export type ClientSegment = {
  id: number
  company_id?: number
  name: string
  is_active: boolean
}

export const clientSegmentService = {
  async list(): Promise<ClientSegment[]> {
    const response = await api.get<{ data: ClientSegment[] }>('/client-segments')
    return response.data.data ?? []
  },
}

export default clientSegmentService
