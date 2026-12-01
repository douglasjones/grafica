/**
 * SPEC GRAF-COM-B2-DEV-01 — superfície de **Precificação**: porta de entrada
 * (`CB1-E12`) e listagem de políticas (`CB1-E13`).
 *
 * Este arquivo é o **núcleo puro** da tela: vocabulário fechado, tipos do
 * envelope do `PricingPolicyPresenter`, leitura defensiva da resposta,
 * ordenação, situação derivada, formatação e leitura da resposta de erro.
 * Nada aqui importa React nem o serviço de API, para que as decisões de
 * contrato sejam testáveis em `node:test` (`tests/pricingPolicy.test.mjs`).
 *
 * ## O que esta tela **não** faz (e é deliberado)
 *
 * - **não** calcula preço: `I-1` do `GRAF-COM-B2-UX-01` §2.3 — todo número é
 *   resultado do servidor, e a política nem contém preço (§5.7);
 * - **não** exibe campo que o schema não tem: vigência, piso, tributo,
 *   `is_active` de política (§5.7, `P-B1-24`);
 * - **não** inventa identificador: `name` é o **único** identificador humano
 *   (não há `code` em §5.7), e o nome não tem unicidade no schema — duas
 *   políticas podem se chamar igual, então a lista diferencia por `id`
 *   interno, versão e data, nunca por um rótulo fabricado;
 * - **não** oferece criar/editar/excluir: a escrita (`CB1-E15`/`CB1-E16`) é de
 *   outra etapa, e prometer uma tela inexistente contraria `P-B1-23`.
 *
 * ## Frases proibidas (§2.2)
 *
 * O vocabulário abaixo evita "margem" fora da forma negativa, "política
 * vigente"/"versão em vigor" (não há vigência: a versão é escolhida por id),
 * "ativar/desativar política" (`is_active` não existe) e "preço provisório".
 */

// ---------------------------------------------------------------------------
// Contrato do envelope (`PricingPolicyPresenter` / §5.7)
// ---------------------------------------------------------------------------

/**
 * Capacidades do usuário no escopo `commercial.pricing_policies` (`CB1-E12`).
 *
 * `delete` existe no envelope por consistência com os outros grupos comerciais
 * e é **sempre** `false`: não há `DELETE` nesta superfície. Nenhuma ação da
 * tela é escondida por `delete` (`CA-UX-14`).
 */
export type PricingPolicyPermissions = {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

/** Resumo de versão (`PricingPolicyPresenter::versionSummary()`). */
export type PricingPolicyVersionSummary = {
  id: number
  version: number
  /** `decimal(9,4)` em string na escala da coluna; `null` = sem markup padrão. */
  default_markup_percent: string | null
  policy_hash: string
  created_at: string | null
}

/** Cabeçalho da política com a **última** versão (`CB1-E13`). */
export type PricingPolicySummary = {
  id: number
  name: string
  latest_version: PricingPolicyVersionSummary | null
  created_at: string | null
  updated_at: string | null
}

/** Informação de falha lida da resposta da API (§11.3). */
export type PricingPolicyErrorInfo = {
  status: number | null
  code: string | null
  message: string
  isForbidden: boolean
  isNotFound: boolean
  /**
   * Campos ancorados em `errors.<campo>` (`§11.3`/`§11.4`).
   *
   * O detalhe (`CB1-E14`) usa a âncora para distinguir **versão inexistente**
   * (`404` + `errors.version`) de **parâmetro de versão inválido** (`422` +
   * `errors.version`) sem depender do texto da mensagem. A listagem ignora o
   * campo; ela existe aqui para haver uma única leitura do envelope de erro.
   */
  errorFields: string[]
}

// ---------------------------------------------------------------------------
// Vocabulário da tela (§8.1, §8.2, §8.3)
// ---------------------------------------------------------------------------

/** Trilha da tela — a rota continua fora do menu (`route = NULL`). */
export const PRICING_POLICY_BREADCRUMB = 'Comercial / Precificação'

export const PRICING_POLICY_PAGE_TITLE = 'Precificação'

/** §8.1: a superfície é **configuração** — tudo do motor fica fora dela. */
export const PRICING_POLICY_PAGE_SUBTITLE =
  'Defina markup sobre o custo. A política não contém preço.'

/** Rodapé do §8.1 — fórmula única do contrato (§4.12). */
export const PRICING_POLICY_FORMULA_NOTE =
  'Markup é acréscimo sobre o custo: preço = custo × (1 + markup ÷ 100).'

/** `CA-UX-02`: a palavra "margem" só aparece na forma negativa. */
export const PRICING_POLICY_NOT_MARGIN_NOTE =
  'Markup não é margem: incide sobre o custo, não sobre o preço.'

/** `name` é o único identificador; não existe código de política (§5.7). */
export const PRICING_POLICY_IDENTIFIER_NOTE =
  'O nome é o único identificador da política: não existe código, e nomes podem se repetir.'

export const PRICING_POLICY_SEARCH_PLACEHOLDER = 'Buscar por nome'

export const PRICING_POLICY_LOADING_DESCRIPTION =
  'Carregando as políticas de precificação da empresa.'

export const PRICING_POLICY_RETRY_LABEL = 'Tentar novamente'

export const PRICING_POLICY_BACK_LABEL = 'Voltar ao catálogo'

/** §8.2 — estado de acesso restrito (`403` é o próprio estado). */
export const PRICING_POLICY_RESTRICTED_TITLE = 'Acesso restrito'

export const PRICING_POLICY_RESTRICTED_TEXT =
  'Seu perfil não tem permissão para ver a precificação desta empresa.'

export const PRICING_POLICY_RESTRICTED_OWNER =
  'A política de markup é definida pelo gestor comercial.'

export const PRICING_POLICY_RESTRICTED_HELP =
  'Precisa de acesso? Solicite ao administrador a permissão "Precificação" (commercial.pricing_policies).'

/** §8.2 — falha de leitura que **não** é `403`: falha fechada, nunca `view = true`. */
export const PRICING_POLICY_PERMISSION_CHECK_ERROR =
  'Não foi possível verificar suas permissões.'

/** §8.3.3 — erro de leitura da lista. */
export const PRICING_POLICY_LIST_ERROR = 'Não foi possível carregar as políticas.'

/** §8.3.3 — vazio: nomeia a consequência em vez de dizer só "nada aqui". */
export const PRICING_POLICY_EMPTY_TITLE = 'Nenhuma política de precificação ainda.'

export const PRICING_POLICY_EMPTY_TEXT =
  'Sem política, o sistema não forma preço: a precificação de item responde que falta política.'

export const PRICING_POLICY_EMPTY_OWNER_HINT =
  'Peça ao gestor comercial para criar a política.'

/**
 * Nota do vazio para quem **não** pode criar (`GRAF-COM-B2-DEV-03`): com a tela
 * de criação entregue, a ação vive no CTA (`PRICING_POLICY_CREATE_FIRST_LABEL`)
 * e esta frase ficou restrita a quem não tem `create`.
 *
 * Histórico: `GRAF-COM-B2-DEV-01` publicava `PRICING_POLICY_CREATE_UNAVAILABLE`
 * ("a criação entra em uma etapa seguinte") porque não havia `CB1-E15`. A
 * constante saiu quando a tela passou a existir — nenhuma tela pode repetir
 * essa promessa.
 */

/** Cabeçalhos das cinco colunas do §8.3. */
export const PRICING_POLICY_COLUMNS = {
  policy: 'Política',
  latestVersion: 'Última versão',
  defaultMarkup: 'Markup padrão',
  completeness: 'Situação',
  publishedAt: 'Publicada',
} as const

/** Rótulo do marcador de ausência de valor — nunca `0 %` para `null`. */
export const PRICING_POLICY_EMPTY_VALUE = '—'

/**
 * Ação da linha (`CB1-E13` → `CB1-E14`).
 *
 * O nome da política **é** o link — a linha não ganha coluna de ação nem
 * botão extra: a coluna "Política" continua sendo a única de identificação
 * (`§8.3`, cinco colunas). O detalhe nasce em `GRAF-COM-B2-DEV-02`.
 */
export const PRICING_POLICY_OPEN_LABEL = 'Abrir a política e o histórico de versões'

// ---------------------------------------------------------------------------
// Normalização do envelope
// ---------------------------------------------------------------------------

/** Capacidades padrão: **tudo negado** (falha fechada). */
export const emptyPricingPolicyPermissions = (): PricingPolicyPermissions => ({
  view: false,
  create: false,
  update: false,
  delete: false,
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** `true` apenas para booleano `true` — nenhuma coerção de texto/número. */
const isTrue = (value: unknown): boolean => value === true

/**
 * `CB1-E12` — capacidades do envelope `{ data: { view, create, update, delete } }`.
 *
 * `delete` é forçado a `false` mesmo que o servidor mude de ideia: sem rota de
 * exclusão, `delete: true` faria a tela oferecer uma operação recusada.
 */
export const readPricingPolicyPermissions = (
  payload: unknown,
): PricingPolicyPermissions => {
  if (!isRecord(payload)) return emptyPricingPolicyPermissions()

  return {
    view: isTrue(payload.view),
    create: isTrue(payload.create),
    update: isTrue(payload.update),
    delete: false,
  }
}

/**
 * Decimal do contrato em string: o cast `decimal:4` do model entrega `"12.0000"`,
 * mas número também é aceito (o presenter não reescreve a escala).
 */
const toDecimalString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : null
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()

    return trimmed === '' ? null : trimmed
  }

  return null
}

/** Resumo de versão, ou `null` quando o mínimo exigido pela tela não existe. */
export const readPricingPolicyVersionSummary = (
  payload: unknown,
): PricingPolicyVersionSummary | null => {
  if (!isRecord(payload)) return null

  const id = payload.id
  const version = payload.version

  if (typeof id !== 'number' || !Number.isFinite(id)) return null
  if (typeof version !== 'number' || !Number.isFinite(version)) return null

  return {
    id,
    version,
    default_markup_percent: toDecimalString(payload.default_markup_percent),
    policy_hash: typeof payload.policy_hash === 'string' ? payload.policy_hash : '',
    created_at: typeof payload.created_at === 'string' ? payload.created_at : null,
  }
}

/**
 * Linha da lista (`CB1-E13`).
 *
 * `id` numérico e `name` não vazio são **obrigatórios** (`I-4`: toda política e
 * toda versão exibida tem identificação vinda do envelope). Linha sem eles é
 * descartada — nunca completada com texto inventado.
 */
export const readPricingPolicySummary = (payload: unknown): PricingPolicySummary | null => {
  if (!isRecord(payload)) return null

  const id = payload.id
  const name = payload.name

  if (typeof id !== 'number' || !Number.isFinite(id)) return null
  if (typeof name !== 'string' || name.trim() === '') return null

  return {
    id,
    name,
    latest_version: readPricingPolicyVersionSummary(payload.latest_version),
    created_at: typeof payload.created_at === 'string' ? payload.created_at : null,
    updated_at: typeof payload.updated_at === 'string' ? payload.updated_at : null,
  }
}

/**
 * `CB1-E13` — `{ data: [...] }` **sem paginação** (§8.3.1).
 *
 * Qualquer coisa diferente de lista vira lista vazia: a tela mostra o estado
 * vazio em vez de quebrar, e a resposta crua continua na aba de rede.
 */
export const readPricingPolicyList = (payload: unknown): PricingPolicySummary[] => {
  if (!Array.isArray(payload)) return []

  return payload.reduce<PricingPolicySummary[]>((rows, entry) => {
    const row = readPricingPolicySummary(entry)

    if (row !== null) rows.push(row)

    return rows
  }, [])
}

// ---------------------------------------------------------------------------
// Ordenação (§8.3.1: `name` ascendente por padrão)
// ---------------------------------------------------------------------------

/**
 * Ordena por `name` (sem acento e sem caixa, pt-BR) e desempata por `id`.
 *
 * O servidor já entrega `orderBy('name')`, mas a collation do banco não é a do
 * usuário ("Ácido" antes de "Aço"); a reordenação no cliente deixa a lista
 * coerente com a busca local, que também ignora acento. Nada é renomeado — só
 * a ordem muda.
 */
export const sortPricingPolicies = (
  policies: PricingPolicySummary[],
): PricingPolicySummary[] => {
  const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

  return [...policies].sort((left, right) => {
    const byName = collator.compare(left.name, right.name)

    return byName !== 0 ? byName : left.id - right.id
  })
}

// ---------------------------------------------------------------------------
// Situação derivada (§8.3.2)
// ---------------------------------------------------------------------------

export type PricingPolicyCompletenessKey = 'complete' | 'incomplete' | 'unknown'

export type PricingPolicyCompleteness = {
  key: PricingPolicyCompletenessKey
  label: string
  /** Classe de selo já existente no `ui-kit.css` (nenhum CSS novo). */
  badgeClass: string
  note: string
}

/**
 * Situação derivada de uma **versão** — a mesma conta da listagem, aplicada à
 * última versão da política.
 *
 * O contrato não tem campo de completude; ele define o **efeito**
 * (`422 pricing.policy_incomplete`). `null` = não há versão registrada.
 */
export const pricingPolicyMarkupCompleteness = (
  latest: PricingPolicyVersionSummary | null,
): PricingPolicyCompleteness => {
  if (latest === null) {
    return {
      key: 'unknown',
      label: PRICING_POLICY_EMPTY_VALUE,
      badgeClass: 'badge badge-inactive',
      note: 'A política não tem versão registrada: não há markup a aplicar.',
    }
  }

  if (latest.default_markup_percent !== null) {
    return {
      key: 'complete',
      label: 'Completa',
      badgeClass: 'badge badge-active',
      note: 'Markup padrão definido: aplica-se a todo item sem markup próprio.',
    }
  }

  return {
    key: 'incomplete',
    label: 'Incompleta',
    badgeClass: 'badge badge-suspended',
    note: 'Sem markup padrão: a versão precifica somente os itens com markup próprio.',
  }
}

/**
 * Situação da política — **derivada**, porque o contrato não tem campo de
 * completude; ele define o **efeito** (`422 pricing.policy_incomplete`).
 *
 * `L-UX-01`: a listagem não traz `item_markups`, então "incompleta com
 * override" e "incompleta sem nada" são indistinguíveis aqui. A lista usa
 * **dois** rótulos (`Completa` / `Incompleta`) e **nenhuma** chamada extra por
 * linha — a distinção fina pertence ao detalhe (`E14`), que usa
 * `lib/pricingPolicyDetail.ts` sobre o mesmo vocabulário.
 */
export const pricingPolicyCompleteness = (
  policy: PricingPolicySummary,
): PricingPolicyCompleteness => pricingPolicyMarkupCompleteness(policy.latest_version)

// ---------------------------------------------------------------------------
// Formatação (apresentação pura — nada é recalculado)
// ---------------------------------------------------------------------------

const EMPTY = PRICING_POLICY_EMPTY_VALUE

const pad2 = (value: number): string => String(value).padStart(2, '0')

/**
 * Markup do contrato: **4 casas, vírgula decimal, sem arredondar** (`I-2`).
 *
 * A 5ª casa não é arredondada nem truncada — o backend a recusa na escrita,
 * mas, se aparecer num dado já gravado, ela é exibida como veio: esconder
 * dígito de um valor publicado seria pior do que mostrar um número fora do
 * formato padrão.
 */
export const formatPricingPolicyMarkup = (
  value: string | number | null | undefined,
): string => {
  const raw = toDecimalString(value)

  if (raw === null) return EMPTY

  const normalized = raw.replace(',', '.')
  const parsed = Number(normalized)

  if (!Number.isFinite(parsed)) return EMPTY

  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [integerPart, fractionPart = ''] = unsigned.split('.')
  const integer = (integerPart === '' ? '0' : integerPart).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    '.',
  )
  const fraction = fractionPart.length > 4 ? fractionPart : `${fractionPart}0000`.slice(0, 4)

  return `${negative ? '-' : ''}${integer},${fraction} %`
}

/** `v{n}` da última versão; `null` = a política não tem versão (§8.3). */
export const formatPricingPolicyVersion = (
  latest: PricingPolicyVersionSummary | null | undefined,
): string => {
  if (!latest) return EMPTY

  return `v${latest.version}`
}

/**
 * Data `dd/mm/aaaa`, sem hora (§8.3: "data da versão, não da política").
 *
 * O envelope entrega ISO 8601 com fuso (`toIso8601String()`); a leitura usa o
 * fuso do navegador, como as demais telas comerciais, e nada além disso é
 * convertido.
 */
export const formatPricingPolicyDate = (iso: string | null | undefined): string => {
  if (typeof iso !== 'string' || iso.trim() === '') return EMPTY

  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) return EMPTY

  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** Data/hora `dd/mm/aaaa hh:mm` — usada só em `title`, nunca como coluna. */
export const formatPricingPolicyDateTime = (iso: string | null | undefined): string => {
  if (typeof iso !== 'string' || iso.trim() === '') return EMPTY

  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) return EMPTY

  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${pad2(
    date.getHours(),
  )}:${pad2(date.getMinutes())}`
}

/** Coluna "Publicada": data de criação da **última versão**. */
export const formatPricingPolicyPublishedAt = (policy: PricingPolicySummary): string =>
  formatPricingPolicyDate(policy.latest_version?.created_at ?? null)

// ---------------------------------------------------------------------------
// Leitura da resposta de erro (§11.3)
// ---------------------------------------------------------------------------

type ApiErrorShape = {
  response?: {
    status?: number
    data?: {
      message?: string
      code?: string
      errors?: Record<string, unknown>
    }
  }
}

/**
 * Campos ancorados em `errors`, na ordem em que o servidor mandou.
 *
 * O envelope de §11.3 é o `ValidationException` do Laravel (`campo → [msgs]`)
 * mais o `code` aditivo; só as **chaves** interessam à tela.
 */
const readErrorFields = (errors: Record<string, unknown> | undefined): string[] => {
  if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) return []

  return Object.keys(errors).filter((key) => key !== '')
}

/**
 * Lê `status`/`code`/`message` do erro do axios.
 *
 * A `message` do servidor é exibida **como veio** (`CA-UX-13`); a tela só usa
 * texto próprio quando não há mensagem de domínio — e nunca troca
 * `403`/`404`/`422` por "erro desconhecido".
 */
export const describePricingPolicyError = (
  error: unknown,
  fallback: string,
): PricingPolicyErrorInfo => {
  const response = (error as ApiErrorShape)?.response
  const status = typeof response?.status === 'number' ? response.status : null
  const data = response?.data
  const thrownMessage = error instanceof Error && typeof error.message === 'string' ? error.message : ''

  return {
    status,
    code: typeof data?.code === 'string' ? data.code : null,
    message:
      typeof data?.message === 'string' && data.message !== ''
        ? data.message
        : thrownMessage || fallback,
    isForbidden: status === 403,
    isNotFound: status === 404,
    errorFields: readErrorFields(data?.errors),
  }
}
