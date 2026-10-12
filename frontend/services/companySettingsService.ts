import api from './api'

export type PayrollPeriodValue = 'mes_padrao' | 'meio_15' | 'meio_20' | 'meio_25'

export const PAYROLL_PERIOD_OPTIONS: Array<{ value: PayrollPeriodValue; label: string }> = [
  { value: 'mes_padrao', label: 'Mês padrão (dia 1 ao último dia do mês)' },
  { value: 'meio_15', label: 'Meio do mês — dia 15 a dia 15' },
  { value: 'meio_20', label: 'Meio do mês — dia 20 a dia 20' },
  { value: 'meio_25', label: 'Meio do mês — dia 25 a dia 25' },
]

export interface CompanySettingsPayload {
  max_late_minutes: number
  payroll_period: PayrollPeriodValue
}

export interface CompanySettingsData extends CompanySettingsPayload {
  id: number
  company_id: number
  geolocation_radius_meters: number
  facial_recognition_enabled: boolean
  facial_recognition_threshold: number
  payroll_period_options?: Array<{ value: PayrollPeriodValue; label: string }>
  readonly_source_label?: string
}

export const companySettingsService = {
  async get(): Promise<CompanySettingsData> {
    const response = await api.get('/company/settings')
    return response.data.data
  },

  async update(payload: CompanySettingsPayload): Promise<CompanySettingsData> {
    const response = await api.put('/company/settings', payload)
    return response.data.data
  },
}

export default companySettingsService
