import api from '@/services/api'
import { onlyDigits } from '@/lib/cnpj'

export type CnpjLookupData = {
  cnpj: string
  tipo: string
  porte: string
  abertura: string
  atividade_principal: string
  atividade_secundaria: string
  razao_social: string
  nome_fantasia: string
  socios: string[]
  email: string
  telefone_1: string
  telefone_2: string
  endereco: {
    cep: string
    logradouro: string
    numero: string
    complemento: string
    bairro: string
    cidade: string
    uf: string
  }
}

export type DuplicateCnpjResult = {
  exists: boolean
  company: {
    id: number
    name: string
    status: string
  } | null
  document_id?: number | null
  is_main?: boolean | null
}

export const cnpjLookupService = {
  async lookup(cnpj: string, scope: 'cpanel' | 'company' = 'cpanel'): Promise<CnpjLookupData> {
    const basePath = scope === 'company' ? '/company/cnpj' : '/cpanel/cnpj'
    const response = await api.get(`${basePath}/${onlyDigits(cnpj)}`)
    return response.data.data
  },

  async checkDuplicate(
    cnpj: string,
    options?: { ignoreCompanyId?: number; ignoreDocumentId?: number; scope?: 'cpanel' | 'company' },
  ): Promise<DuplicateCnpjResult> {
    const scope = options?.scope ?? 'cpanel'
    const url = scope === 'company' ? '/company/check-cnpj' : '/cpanel/companies/check-cnpj'
    const response = await api.post(url, {
      cnpj: onlyDigits(cnpj),
      ignore_company_id: options?.ignoreCompanyId,
      ignore_document_id: options?.ignoreDocumentId,
    })

    return response.data.data
  },
}
