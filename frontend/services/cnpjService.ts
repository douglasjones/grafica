import api from './api'

export const cnpjService = {
  lookup: async (cnpj: string) => {
    const response = await api.post('/cnpj/lookup', { cnpj })
    return response.data.data
  },

  validate: async (cnpj: string, excludeId?: number) => {
    const response = await api.post('/cnpj/validate', {
      cnpj,
      exclude_id: excludeId,
    })

    return response.data.data as { valid: boolean; unique: boolean; cnpj: string }
  },

  format: (cnpj: string) => {
    const n = cnpj.replace(/\D/g, '').slice(0, 14)
    return n
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2')
  },

  clean: (cnpj: string) => cnpj.replace(/\D/g, ''),
}

export default cnpjService
