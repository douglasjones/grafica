/**
 * Super Agente — entradas e contexto (GRAF-UI-02.3).
 *
 * Esta etapa entrega somente a entrada global/contextual e um painel
 * informativo. Nenhuma requisição é feita: o contexto abaixo serve apenas
 * para apresentação e fica limitado a modo, rota e título da página.
 */

export type SuperAgentMode = 'global' | 'contextual'

export type SuperAgentContext = {
  mode: SuperAgentMode
  route: string
  pageTitle: string
}

/** Nome público do recurso. */
export const SUPER_AGENT_NAME = 'Super Agente'

/**
 * Indicador de disponibilidade exibido na entrada e no painel.
 *
 * GRAF-IA-DEMO-04: era `Em breve`, rótulo legado de quando o assistente ainda
 * não respondia (o painel já responde desde o GRAF-IA-DEMO-02). O gatilho,
 * global e contextual, passa a anunciar o mesmo que o painel: demonstração
 * controlada em funcionamento.
 */
export const SUPER_AGENT_STATUS_LABEL = 'Demonstração'

/** Identificador do diálogo usado por `aria-controls` no gatilho. */
export const SUPER_AGENT_PANEL_ID = 'super-agent-panel'

/** Limite de segurança para o título apresentado no painel. */
const MAX_PAGE_TITLE_LENGTH = 80

const FALLBACK_PAGE_TITLE = 'Página atual'

/**
 * Rota apresentável: somente o caminho, sem query string nem hash.
 *
 * O `from` contextual (GRAF-UI-02.2) e qualquer outro parâmetro de URL ficam
 * fora do contexto, assim como tokens ou identificadores eventualmente
 * presentes na query string.
 */
export const normalizeSuperAgentRoute = (pathname: string | null | undefined): string => {
  const raw = typeof pathname === 'string' ? pathname.trim() : ''

  if (!raw) return '/'

  const [path] = raw.split(/[?#]/)

  if (!path || !path.startsWith('/')) return '/'

  const normalized = path.replace(/\/+$/, '')

  return normalized || '/'
}

const normalizePageTitle = (pageTitle: string | null | undefined): string => {
  const raw = typeof pageTitle === 'string' ? pageTitle.replace(/\s+/g, ' ').trim() : ''

  if (!raw) return FALLBACK_PAGE_TITLE

  return raw.length > MAX_PAGE_TITLE_LENGTH
    ? `${raw.slice(0, MAX_PAGE_TITLE_LENGTH - 1).trimEnd()}…`
    : raw
}

/**
 * Contexto exibido no painel: modo, rota e título da página. Nada além disso.
 */
export const buildSuperAgentContext = (params: {
  mode: SuperAgentMode
  pathname: string | null | undefined
  pageTitle?: string | null
}): SuperAgentContext => ({
  mode: params.mode,
  route: normalizeSuperAgentRoute(params.pathname),
  pageTitle: normalizePageTitle(params.pageTitle),
})

/** Rótulo humano do modo de entrada. */
export const superAgentModeLabel = (mode: SuperAgentMode): string =>
  mode === 'contextual' ? 'Nesta tela' : 'Global'
