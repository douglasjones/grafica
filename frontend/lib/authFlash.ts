const FLASH_KEY = 'gpros_auth_flash'

export function setAuthFlashMessage(message: string): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message }))
  } catch {
    // ignore quota / private mode
  }
}

export function consumeAuthFlashMessage(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(FLASH_KEY)
    if (!raw) return null
    sessionStorage.removeItem(FLASH_KEY)
    const parsed = JSON.parse(raw) as { message?: string }
    const msg = parsed?.message
    return typeof msg === 'string' && msg.trim() ? msg.trim() : null
  } catch {
    return null
  }
}
