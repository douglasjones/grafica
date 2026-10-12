import api from './api'

export interface CompanyDocumentAddress {
  cep: string
  rua: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
}

export interface CompanyDocumentData {
  id: number
  company_id: number
  cnpj: string
  razao_social: string
  nome_fantasia: string | null
  inscricao_estadual: string | null
  inscricao_municipal: string | null
  endereco_completo: CompanyDocumentAddress
  telefone: string | null
  email: string | null
  is_main: boolean
  status: 'ativo' | 'inativo'
}

export interface CompanyDocumentPayload {
  cnpj: string
  razao_social: string
  nome_fantasia: string | null
  inscricao_estadual: string | null
  inscricao_municipal: string | null
  endereco_completo: CompanyDocumentAddress
  telefone: string | null
  email: string | null
  status: 'ativo' | 'inativo'
}

export const companyDocumentService = {
  async list(): Promise<CompanyDocumentData[]> {
    const response = await api.get('/company/documents')
    return response.data.data
  },

  async create(payload: CompanyDocumentPayload): Promise<CompanyDocumentData> {
    const response = await api.post('/company/documents', payload)
    return response.data.data
  },

  async update(id: number, payload: CompanyDocumentPayload): Promise<CompanyDocumentData> {
    const response = await api.put(`/company/documents/${id}`, payload)
    return response.data.data
  },

  async remove(id: number): Promise<void> {
    await api.delete(`/company/documents/${id}`)
  },

  async setMain(id: number): Promise<CompanyDocumentData> {
    const response = await api.put(`/company/documents/${id}/set-main`)
    return response.data.data
  },
}

export default companyDocumentService
