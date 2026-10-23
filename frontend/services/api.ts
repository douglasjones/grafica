import axios from 'axios'
import { resolveSessionExpiredMessage, setAuthFlashMessage } from '@/lib/authFlash'

const PUBLIC_ROUTES = ['/login', '/esqueci-senha', '/change-password']

const clearSessionStorage = () => {
  localStorage.removeItem('gpros_token')
  localStorage.removeItem('gpros_user')
  localStorage.removeItem('gpros_company')
  localStorage.removeItem('gpros_companies')
}

const isPublicRoute = (): boolean =>
  typeof window !== 'undefined' && PUBLIC_ROUTES.some((route) => window.location.pathname.startsWith(route))

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('gpros_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = String(error.config?.url || '')
    const isAuthLoginRequest = requestUrl.includes('/auth/login')
    const isAuthMeRequest = requestUrl.includes('/auth/me')
    const needsPasswordChange = error.response?.status === 423 && error.response?.data?.needsPasswordChange

    if (needsPasswordChange && !isPublicRoute()) {
      window.location.href = '/change-password'
    }

    // Deixa /auth/me falhar só no AuthContext (evita redirect duplo + permite mensagem coerente).
    if (
      error.response?.status === 401 &&
      !isAuthLoginRequest &&
      !isAuthMeRequest &&
      !isPublicRoute()
    ) {
      // Mensagem genérica do guard ("Não autenticado.") não explica nada ao
      // usuário; `resolveSessionExpiredMessage` troca por texto acionável
      // (SPEC GRAF-ESTAB-01 §5) e preserva mensagens específicas da API.
      const msg = resolveSessionExpiredMessage(error.response?.data?.message)
      setAuthFlashMessage(msg)
      clearSessionStorage()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export { api }
export default api
