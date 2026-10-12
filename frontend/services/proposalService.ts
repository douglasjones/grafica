import api from './api';

export interface Proposal {
  id: number;
  company_id: number;
  client_id: number;
  parent_id?: number | null;
  is_additive?: boolean;
  type: number; // 1=Proposta, 2=Contrato
  type_label?: string;
  title: string;
  start_date?: string | null;
  end_date?: string | null;
  validity_date?: string;
  closed_at?: string;
  total_value: number;
  observations?: string;
  status: string;
  status_label?: string;
  status_badge?: string;
  items?: ProposalItem[];
  parent?: Proposal | null;
  children?: Proposal[];
  created_by_name?: string;
  created_at?: string;
  updated_by_name?: string;
  updated_at?: string;
}

export interface ProposalItem {
  id: number;
  proposal_id: number;
  company_id?: number;
  service_id?: number | null;
  service_name: string;
  quantity: number;
  unit_value?: number;
  total_value?: number;
  notes?: string;
  service?: {
    id: number;
    name: string;
  };
}

export const proposalService = {
  listByClient: (clientId: number) =>
    api.get(`/clients/${clientId}/proposals`),
  get: (id: number) => api.get(`/client-proposals/${id}`),
  create: (clientId: number, data: Partial<Proposal>) =>
    api.post(`/clients/${clientId}/proposals`, data),
  update: (id: number, data: Partial<Proposal>) =>
    api.put(`/client-proposals/${id}`, data),
  delete: (id: number) => api.delete(`/client-proposals/${id}`),

  // Versionamento
  createVersion: (id: number, data?: Partial<Proposal>) =>
    api.post(`/client-proposals/${id}/create-version`, data),

  // Itens
  addItem: (proposalId: number, data: Partial<ProposalItem>) =>
    api.post(`/client-proposals/${proposalId}/items`, data),
  updateItem: (itemId: number, data: Partial<ProposalItem>) =>
    api.put(`/client-proposal-items/${itemId}`, data),
  deleteItem: (itemId: number) =>
    api.delete(`/client-proposal-items/${itemId}`),
};

export default proposalService;
