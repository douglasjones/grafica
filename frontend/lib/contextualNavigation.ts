/**
 * Navegação contextual (GRAF-UI-02.2).
 *
 * "Meu Trabalho" é a entrada operacional do produto. Os acessos rápidos levam
 * funcionalidades reais e, nesta etapa, `/usuarios`, `/configuracoes` e
 * `/fichas-tecnicas` aceitam a origem contextual (`?from=%2Fmeu-trabalho`).
 *
 * A origem usa um parâmetro explícito e restrito: a validação de caminho
 * interno é reaproveitada de `authRedirect` (sem alterar o comportamento do
 * login) e o retorno só é liberado para a origem exata `/meu-trabalho`.
 */

import { isSafeInternalPath } from '@/lib/authRedirect'

/** Origem contextual autorizada nesta etapa. */
export const CONTEXTUAL_ORIGIN_MEU_TRABALHO = '/meu-trabalho'

/**
 * Destinos que aceitam a origem contextual.
 *
 * A comparação é feita pela rota exata, portanto o parâmetro nunca é
 * propagado para subrotas (`/usuarios/novo`, `/usuarios/[id]`) nem para
 * telas fora desta etapa.
 */
const CONTEXTUAL_ORIGIN_TARGETS = new Set<string>([
  '/usuarios',
  '/configuracoes',
  '/fichas-tecnicas',
])

/** `true` quando a rota autorizada pode carregar a origem contextual. */
export const acceptsContextualOrigin = (route: string): boolean =>
  CONTEXTUAL_ORIGIN_TARGETS.has(route)

/** Acrescenta `?from=%2Fmeu-trabalho` somente aos destinos autorizados. */
export const withContextualOrigin = (route: string): string =>
  acceptsContextualOrigin(route)
    ? `${route}?from=${encodeURIComponent(CONTEXTUAL_ORIGIN_MEU_TRABALHO)}`
    : route

/**
 * Destino de retorno válido, ou `null`.
 *
 * Só retorna `/meu-trabalho` quando o parâmetro é um caminho interno seguro
 * (`isSafeInternalPath`) E corresponde exatamente à origem autorizada —
 * URLs externas, caminhos de autenticação, separadores codificados e
 * destinos arbitrários são descartados silenciosamente.
 */
export const resolveContextualOrigin = (from: string | null | undefined): string | null => {
  const candidate = typeof from === 'string' ? from.trim() : ''

  if (!isSafeInternalPath(candidate)) return null

  return candidate === CONTEXTUAL_ORIGIN_MEU_TRABALHO ? CONTEXTUAL_ORIGIN_MEU_TRABALHO : null
}
