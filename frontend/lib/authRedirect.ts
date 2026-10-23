/**
 * Destinos do fluxo de autenticação (GRAF-UI-01.1).
 *
 * "Meu trabalho" é a entrada operacional aprovada do GPROS Gráfica. Este
 * módulo centraliza essa decisão e a validação do parâmetro `?from=`, que só
 * pode apontar para caminhos internos seguros.
 */

const INTERNAL_ORIGIN = 'http://internal.invalid'

/** Rotas de autenticação: nunca são destino pós-login (evitam laço). */
const AUTH_ROUTES = ['/login', '/esqueci-senha', '/change-password']

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/
const ENCODED_SEPARATOR = /%(2f|5c)/i

/** Entrada operacional aprovada para sessões autenticadas. */
export const DEFAULT_AUTHENTICATED_ROUTE = '/meu-trabalho'

/**
 * `true` somente para caminhos internos seguros:
 * - começa com uma única barra (`/rota`), nunca `//host`;
 * - não usa barra invertida (o browser normaliza `\` para `/`);
 * - não contém caracteres de controle nem separadores codificados;
 * - permanece na mesma origem depois de resolvido;
 * - não aponta para `/` nem para uma rota de autenticação.
 */
export const isSafeInternalPath = (value: string | null | undefined): value is string => {
  if (!value) return false
  if (!value.startsWith('/') || value.startsWith('//')) return false
  if (value.includes('\\') || CONTROL_CHARS.test(value) || ENCODED_SEPARATOR.test(value)) {
    return false
  }

  let url: URL

  try {
    url = new URL(value, INTERNAL_ORIGIN)
  } catch {
    return false
  }

  if (url.origin !== INTERNAL_ORIGIN) return false
  if (!url.pathname.startsWith('/') || url.pathname.startsWith('//')) return false
  if (url.pathname === '/') return false

  return !AUTH_ROUTES.some(
    (route) => url.pathname === route || url.pathname.startsWith(`${route}/`),
  )
}

/** Destino pós-login: `?from=` interno e seguro ou a entrada operacional padrão. */
export const resolvePostLoginRedirect = (from: string | null | undefined): string => {
  const candidate = typeof from === 'string' ? from.trim() : null

  return isSafeInternalPath(candidate) ? candidate : DEFAULT_AUTHENTICATED_ROUTE
}
