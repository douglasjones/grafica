import api from './api';

export interface Client {
  id: number;
  name: string;
  registration_type?: 'simple' | 'group';
  cnpj?: string;
  razao_social?: string;
  nome_fantasia?: string;
  segment?: { id: number; name: string };
  group?: { id: number; name: string } | null;
  segment_id?: number;
  status: string;
  zip_code?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
  notes?: string;
  contacts_count?: number;
  proposals_count?: number;
  created_by_name?: string;
  created_at?: string;
  updated_by_name?: string;
  updated_at?: string;
}

export interface ClientDashboard {
  prospeccao: number;
  em_negociacao: number;
  fechado: number;
  em_implantacao: number;
  implantado: number;
  sem_interesse: number;
  cancelado: number;
}

export const clientService = {
  list: (params?: any) => api.get('/clients', { params }),
  dashboard: () => api.get('/clients/dashboard'),
  get: (id: number) => api.get(`/clients/${id}`),
  create: (data: Partial<Client>) => api.post('/clients', data),
  update: (id: number, data: Partial<Client>) => api.put(`/clients/${id}`, data),
  delete: (id: number) => api.delete(`/clients/${id}`),
  changeStatus: (id: number, status: string) =>
    api.put(`/clients/${id}/status`, { status }),
};

export default clientService;
