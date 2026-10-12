import api from './api'

type LoginPayload = {
  email: string
  password: string
  company_id?: number
}

export const authService = {
  login: (payload: LoginPayload) =>
    api.post('/auth/login', payload),

  me: () =>
    api.get('/auth/me'),

  logout: () =>
    api.post('/auth/logout'),

  switchCompany: (companyId: number) =>
    api.post('/auth/switch-company', { company_id: companyId }),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', {
      current_password: String(currentPassword),
      password: newPassword,
      password_confirmation: newPassword,
    }),
}

export default authService
