import { consumeFlashMessage, setFlashMessage } from '@/lib/flashMessage'

/**
 * Mensagens genéricas devolvidas pelo guard (Sanctum/Laravel) não explicam ao
 * usuário o que aconteceu. Quando a API responde apenas "Não autenticado." /
 * "Unauthenticated." a tela de login passa a mostrar um texto acionável
 * (SPEC GRAF-ESTAB-01 §5).
 */
export const SESSION_EXPIRED_MESSAGE =
  'Sua sessão foi encerrada. Entre novamente para continuar.'

const GENERIC_SESSION_MESSAGES = [
  'não autenticado',
  'nao autenticado',
  'unauthenticated',
  'unauthorized',
  'sessão inválida ou expirada',
  'sessao invalida ou expirada',
]

export function resolveSessionExpiredMessage(rawMessage?: unknown): string {
  const message = typeof rawMessage === 'string' ? rawMessage.trim() : ''
  if (!message) return SESSION_EXPIRED_MESSAGE

  const normalized = message.toLowerCase().replace(/\.$/, '').trim()
  const isGeneric = GENERIC_SESSION_MESSAGES.some((generic) => normalized === generic)

  return isGeneric ? SESSION_EXPIRED_MESSAGE : message
}

export function setAuthFlashMessage(message: string): void {
  setFlashMessage(message, 'auth')
}

export function consumeAuthFlashMessage(): string | null {
  const message = consumeFlashMessage('auth')
  return message ? message.trim() || null : null
}
