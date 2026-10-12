import api from '@/services/api';

export type CNPJApiAddress = {
  cep: string;
  rua: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  uf: string;
};

export type CNPJApiDocument = {
  id: number;
  company_id: number;
  cnpj: string;
  razao_social: string;
  nome_fantasia: string | null;
  inscricao_estadual: string | null;
  inscricao_municipal: string | null;
  endereco_completo: CNPJApiAddress;
  telefone: string | null;
  email: string | null;
  is_main: boolean;
  status: 'ativo' | 'inativo';
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  created_by?: number | null;
  updated_by?: number | null;
};

export type CNPJApiPayload = {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string | null;
  email: string | null;
  telefone: string | null;
  status: 'ativo' | 'inativo';
  inscricao_estadual: string | null;
  inscricao_municipal: string | null;
  endereco_completo: CNPJApiAddress;
};

export const CNPJService = {
  async list(): Promise<CNPJApiDocument[]> {
    const response = await api.get('/company/documents');
    return response.data.data;
  },

  async getById(id: string): Promise<CNPJApiDocument | null> {
    const documents = await this.list();
    return documents.find((document) => String(document.id) === id) ?? null;
  },

  async create(payload: CNPJApiPayload): Promise<CNPJApiDocument> {
    const response = await api.post('/company/documents', payload);
    return response.data.data;
  },

  async update(id: string, payload: CNPJApiPayload): Promise<CNPJApiDocument> {
    const response = await api.put(`/company/documents/${id}`, payload);
    return response.data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/company/documents/${id}`);
  },

  async setMain(id: string): Promise<CNPJApiDocument> {
    const response = await api.put(`/company/documents/${id}/set-main`);
    return response.data.data;
  },
};
