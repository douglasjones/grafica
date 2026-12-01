/**
 * SPEC GRAF-COM-B2-DEV-02 — **detalhe da política** (`CB1-E14`) e **histórico
 * de versões** da Precificação.
 *
 * Este arquivo é o **núcleo puro** da tela de detalhe: tipos do envelope de
 * `PricingPolicyPresenter::detail()`, leitura defensiva, seleção de versão,
 * cobertura de itens, vocabulário fechado e classificação da falha de leitura.
 * Nada aqui importa React nem o serviço de API — as decisões de contrato ficam
 * testáveis em `node:test` (`tests/pricingPolicyDetail.test.mjs`), como em
 * `lib/pricingPolicy.ts`.
 *
 * ## O que a tela de detalhe **não** faz (e é deliberado)
 *
 * - **não** calcula preço (`I-1` do `GRAF-COM-B2-UX-01` §2.3): o envelope traz
 *   markup e data prontos, e a política não contém preço (§5.7);
 * - **não** edita, exclui nem "ativa" versão: o histórico é *append-only*
 *   (§6.5) e a API não tem `PUT`/`DELETE`/rota de ativação (§5.7). Alterar é
 *   criar a próxima versão (`CB1-E16`), que **não** é desta etapa;
 * - **não** escolhe versão por aproximação: `?version=N` é o número sequencial
 *   e, se ele não existir, a resposta é `404` com âncora em `errors.version` —
 *   a tela informa e oferece a última versão, nunca "a mais próxima";
 * - **não** inventa situação: a política não tem `is_active`, `vigência`, piso
 *   ou tributo (§5.7, `P-B1-24`), então nenhum desses rótulos aparece.
 *
 * ## Frases proibidas (§2.2)
 *
 * "margem" só na forma negativa, nada de "política vigente"/"versão em vigor"
 * (não há vigência: a versão é escolhida pelo número), nada de "ativar/
 * desativar" e nada de prometer criação de versão sem tela.
 */

import {
  PRICING_POLICY_EMPTY_VALUE,
  PRICING_POLICY_RETRY_LABEL,
  describePricingPolicyError,
  formatPricingPolicyDate,
  formatPricingPolicyMarkup,
  formatPricingPolicyVersion,
  pricingPolicyMarkupCompleteness,
  readPricingPolicySummary,
  readPricingPolicyVersionSummary,
  type PricingPolicyCompleteness,
  type PricingPolicyErrorInfo,
  type PricingPolicySummary,
  type PricingPolicyVersionSummary,
} from './pricingPolicy.ts'

// ---------------------------------------------------------------------------
// Contrato do envelope (`PricingPolicyPresenter::detail()` / §5.7)
// ---------------------------------------------------------------------------

/**
 * Item do catálogo repetido em `item_markups[]`
 * (`PricingPolicyPresenter::catalogItem()`) — o mesmo resumo de §5.3 que a
 * configuração do item usa, para haver **um** vocabulário de item no comercial.
 */
export type PricingPolicyCatalogItem = {
  id: number
  code: string | null
  name: string
  unit: string | null
  unit_label: string | null
  status: string | null
}

/** Override de markup de um item dentro de uma versão (`item_markups[]`). */
export type PricingPolicyItemMarkup = {
  catalog_item_id: number
  /** `null` = item removido do catálogo (soft delete); o id continua saindo. */
  catalog_item: PricingPolicyCatalogItem | null
  markup_percent: string | null
}

/** Versão com **conteúdo**: o resumo de §5.7 mais `item_markups[]`. */
export type PricingPolicyVersionDetail = PricingPolicyVersionSummary & {
  item_markups: PricingPolicyItemMarkup[]
}

/**
 * `GET /commercial/pricing-policies/{id}` — `CB1-E14`.
 *
 * `policy.latest_version` é atalho de leitura do presenter (última versão por
 * número), e `version` é a versão **exibida**: a última quando `?version=`
 * está ausente, a pedida quando existe. `versions` é o histórico inteiro.
 */
export type PricingPolicyDetail = {
  policy: PricingPolicySummary
  versions: PricingPolicyVersionSummary[]
  version: PricingPolicyVersionDetail | null
}


// ---------------------------------------------------------------------------
// Vocabulário da tela (§8.4)
// ---------------------------------------------------------------------------

/** Trilha do detalhe: um nível abaixo da listagem, sem menu próprio. */
export const PRICING_POLICY_DETAIL_BREADCRUMB = 'Comercial / Precificação / Política'

/** Título usado enquanto o nome da política ainda não chegou do servidor. */
export const PRICING_POLICY_DETAIL_FALLBACK_TITLE = 'Política de precificação'

export const PRICING_POLICY_DETAIL_LOADING_DESCRIPTION =
  'Carregando a política e o histórico de versões.'

/**
 * Descrição do cabeçalho quando não há política em tela (`404`/`403`/falha de
 * carga). A trilha já está na barra acima, então repeti-la aqui só polui.
 */
export const PRICING_POLICY_DETAIL_UNAVAILABLE_DESCRIPTION =
  'Detalhe da política e do histórico de versões.'

export const PRICING_POLICY_DETAIL_IDENTIFICATION_TITLE = 'Identificação'

export const PRICING_POLICY_DETAIL_NAME_LABEL = 'Nome'

export const PRICING_POLICY_DETAIL_POLICY_CREATED_LABEL = 'Política criada em'

export const PRICING_POLICY_DETAIL_VERSIONS_COUNT_LABEL = 'Versões registradas'

export const PRICING_POLICY_DETAIL_LATEST_VERSION_LABEL = 'Última versão'

export const PRICING_POLICY_DETAIL_INTERNAL_ID_LABEL = 'Identificador interno'

export const PRICING_POLICY_DETAIL_INTERNAL_ID_NOTE =
  'O nome é o único identificador humano da política; o número acima é interno e serve para suporte.'

export const PRICING_POLICY_DETAIL_VERSIONS_TITLE = 'Versões'

export const PRICING_POLICY_DETAIL_VERSIONS_NOTE =
  'Histórico append-only: uma versão publicada não é editada nem excluída.'

export const PRICING_POLICY_DETAIL_SELECTION_NOTE =
  'A versão exibida é a escolhida pelo número. Não existe versão “vigente”: o preço gravado guarda a versão que o formou.'

export const PRICING_POLICY_DETAIL_LATEST_MARKER = 'última'

export const PRICING_POLICY_DETAIL_CURRENT_MARKER = 'exibida'

export const PRICING_POLICY_DETAIL_NO_VERSIONS =
  'Esta política não tem versão registrada: não há markup a aplicar.'

export const PRICING_POLICY_DETAIL_CONTENT_TITLE = 'Conteúdo da versão'

export const PRICING_POLICY_DETAIL_DEFAULT_MARKUP_LABEL = 'Markup padrão'

export const PRICING_POLICY_DETAIL_PUBLISHED_AT_LABEL = 'Publicada em'

/**
 * Contagem de itens com markup próprio — número de linhas que a empresa
 * declarou, **não** cobertura de catálogo (§8.4). O catálogo não é lido por
 * esta tela: o que está fora da lista usa o markup padrão, e é isso que a nota
 * de cobertura diz por extenso.
 */
export const PRICING_POLICY_DETAIL_ITEMS_WITH_MARKUP_LABEL = 'Itens com markup próprio'

export const PRICING_POLICY_DETAIL_HASH_LABEL = 'policy_hash'

export const PRICING_POLICY_DETAIL_HASH_NOTE =
  'Identifica o conteúdo exato desta versão; muda só quando nasce outra versão.'

export const PRICING_POLICY_DETAIL_COPY_HASH_LABEL = 'Copiar policy_hash'

export const PRICING_POLICY_DETAIL_COPY_OK = 'policy_hash copiado.'

export const PRICING_POLICY_DETAIL_COPY_FAILED =
  'Não foi possível copiar. Selecione o código e copie manualmente.'

export const PRICING_POLICY_DETAIL_ZERO_MARKUP_NOTE = '0 significa vender pelo custo.'

export const PRICING_POLICY_DETAIL_ITEM_MARKUPS_TITLE = 'Markups por item'

export const PRICING_POLICY_DETAIL_ITEM_MARKUPS_COLUMNS = {
  item: 'Item',
  code: 'Código',
  markup: 'Markup',
} as const

export const PRICING_POLICY_DETAIL_REMOVED_ITEM = 'Item removido do catálogo'

export const PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE =
  'Nenhum markup por item nesta versão. Todos os itens usam o markup padrão.'

export const PRICING_POLICY_DETAIL_OVERRIDE_NOTE =
  'Estas linhas substituem o markup padrão; os demais itens usam o padrão.'

export const PRICING_POLICY_DETAIL_ONLY_OVERRIDE_NOTE =
  'Sem markup padrão: somente as linhas abaixo são precificadas por esta versão.'

export const PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE =
  'Sem markup padrão e sem markup por item: esta versão não precifica nenhum item.'

export const PRICING_POLICY_DETAIL_IMMUTABILITY_NOTE =
  'Alterações posteriores exigem uma nova versão.'

// A abertura da criação de versão deixou de ser nota em `CB1-E16`: o detalhe
// oferece a ação `[Nova versão]` a quem tem `update` e, sem ela, mostra
// `PRICING_POLICY_VERSION_READONLY_NOTE` (ver `lib/pricingPolicyVersion.ts`).

/** Selo de versão incompleta — texto do deck de §8.8. */
export const PRICING_POLICY_DETAIL_INCOMPLETE_BADGE =
  'Incompleta — não precifica itens sem markup próprio.'

/** Título do bloco de publicação da versão exibida. */
export const PRICING_POLICY_DETAIL_PUBLISHED_TITLE = 'Publicação da versão'

export const PRICING_POLICY_DETAIL_BACK_LABEL = 'Voltar para a precificação'

export const PRICING_POLICY_DETAIL_REFRESH_LABEL = 'Atualizar'

export const PRICING_POLICY_DETAIL_ERROR = 'Não foi possível carregar a política.'

export const PRICING_POLICY_DETAIL_RETRY_LABEL = PRICING_POLICY_RETRY_LABEL

export const PRICING_POLICY_DETAIL_NOT_FOUND_TITLE = 'Política não encontrada.'

export const PRICING_POLICY_DETAIL_NOT_FOUND_TEXT =
  'A política não existe ou não pertence a esta empresa. Nenhum dado de outra empresa é exibido.'

export const PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TITLE =
  'Esta versão não existe nesta política.'

export const PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TEXT =
  'O histórico não é aproximado: escolha uma das versões da lista ou abra a última.'

export const PRICING_POLICY_DETAIL_OPEN_LATEST_LABEL = 'Abrir a última versão'

export const PRICING_POLICY_DETAIL_INVALID_VERSION_TITLE = 'Número de versão inválido.'

export const PRICING_POLICY_DETAIL_INVALID_VERSION_TEXT =
  'O parâmetro de versão precisa ser um número a partir de 1. Nada foi aproximado: escolha uma versão da lista.'

export const PRICING_POLICY_DETAIL_UPDATING = 'Atualizando a versão exibida…'

// ---------------------------------------------------------------------------
// Leitura defensiva do envelope
// ---------------------------------------------------------------------------

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toText = (value: unknown): string | null => {
  if (typeof value !== 'string') return null

  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
}

/** Decimal do contrato (string na escala da coluna); número também é aceito. */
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

/**
 * Item do catálogo de `item_markups[]`.
 *
 * `id` numérico e `name` não vazio são obrigatórios (`I-4`: todo item exibido
 * tem identificação vinda do envelope). O resto é opcional e vira `null` em
 * vez de texto inventado.
 */
export const readPricingPolicyCatalogItem = (
  payload: unknown,
): PricingPolicyCatalogItem | null => {
  if (!isRecord(payload)) return null

  const id = payload.id
  const name = toText(payload.name)

  if (typeof id !== 'number' || !Number.isFinite(id)) return null
  if (name === null) return null

  return {
    id,
    code: toText(payload.code),
    name,
    unit: toText(payload.unit),
    unit_label: toText(payload.unit_label),
    status: toText(payload.status),
  }
}

/**
 * Linha de override.
 *
 * `catalog_item_id` é a identidade da regra: sem ele a linha é descartada. Com
 * `catalog_item` nulo (item removido do catálogo) a linha **continua** valendo —
 * o preço gravado aponta para ela.
 */
export const readPricingPolicyItemMarkup = (
  payload: unknown,
): PricingPolicyItemMarkup | null => {
  if (!isRecord(payload)) return null

  const catalogItemId = payload.catalog_item_id

  if (typeof catalogItemId !== 'number' || !Number.isFinite(catalogItemId)) return null

  return {
    catalog_item_id: catalogItemId,
    catalog_item: readPricingPolicyCatalogItem(payload.catalog_item),
    markup_percent: toDecimalString(payload.markup_percent),
  }
}

/** Versão com conteúdo, ou `null` quando nem `id`/`version` existem. */
export const readPricingPolicyVersionDetail = (
  payload: unknown,
): PricingPolicyVersionDetail | null => {
  const summary = readPricingPolicyVersionSummary(payload)

  if (summary === null) return null

  const rows = isRecord(payload) && Array.isArray(payload.item_markups)
    ? payload.item_markups
    : []

  return {
    ...summary,
    item_markups: rows.reduce<PricingPolicyItemMarkup[]>((acc, entry) => {
      const row = readPricingPolicyItemMarkup(entry)

      if (row !== null) acc.push(row)

      return acc
    }, []),
  }
}

/**
 * `CB1-E14` — `{ data: { policy, versions[], version } }`.
 *
 * `null` quando o envelope não traz uma política identificável: a tela então
 * mostra falha de leitura, nunca uma política inventada. `version: null` é
 * aceito (política sem histórico, que o contrato não produz — o `POST` cria
 * cabeçalho e versão 1 na mesma transação).
 */
export const readPricingPolicyDetail = (payload: unknown): PricingPolicyDetail | null => {
  if (!isRecord(payload)) return null

  const policy = readPricingPolicySummary(payload.policy)

  if (policy === null) return null

  const versions = Array.isArray(payload.versions)
    ? payload.versions.reduce<PricingPolicyVersionSummary[]>((rows, entry) => {
        const row = readPricingPolicyVersionSummary(entry)

        if (row !== null) rows.push(row)

        return rows
      }, [])
    : []

  return {
    policy,
    versions,
    version: readPricingPolicyVersionDetail(payload.version),
  }
}

// ---------------------------------------------------------------------------
// Seleção de versão (`?version=`)
// ---------------------------------------------------------------------------

/**
 * Valor do parâmetro `?version=` como o serviço deve enviar.
 *
 * - ausente/vazio → `null` (a API devolve a última versão);
 * - inteiro positivo → `number`;
 * - **qualquer outra coisa** → a string crua, para que a camada 1 do backend
 *   responda `422` com a mensagem de campo (`version.integer`/`version.min`).
 *
 * Validar localmente e descartar o parâmetro esconderia a mensagem prevista no
 * contrato (§8.4): a decisão fica onde o contrato a colocou.
 */
export const readPricingPolicyVersionParam = (
  raw: string | null | undefined,
): number | string | null => {
  if (raw === null || raw === undefined) return null

  const trimmed = raw.trim()

  if (trimmed === '') return null

  if (/^\d+$/.test(trimmed)) {
    const parsed = Number(trimmed)

    // `0` não é versão válida (`version.min`): segue como texto para que o
    // `422` de campo do servidor apareça, em vez de a tela trocar o valor.
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : trimmed
  }

  return trimmed
}

/** Histórico do mais novo para o mais antigo (a API entrega crescente). */
export const sortPricingPolicyVersionsDescending = (
  versions: PricingPolicyVersionSummary[],
): PricingPolicyVersionSummary[] => [...versions].sort((left, right) => right.version - left.version)

/** Última versão do histórico, ou `null` quando não há nenhuma. */
export const latestPricingPolicyVersion = (
  versions: PricingPolicyVersionSummary[],
): PricingPolicyVersionSummary | null =>
  versions.reduce<PricingPolicyVersionSummary | null>(
    (latest, version) => (latest === null || version.version > latest.version ? version : latest),
    null,
  )

/** `true` quando a versão é a última do histórico (marcador da lista lateral). */
export const isLatestPricingPolicyVersion = (
  versions: PricingPolicyVersionSummary[],
  versionId: number | null,
): boolean => {
  const latest = latestPricingPolicyVersion(versions)

  return latest !== null && versionId !== null && latest.id === versionId
}

/** Rótulo curto da opção de versão: `v3 · 12/11/2026`. */
export const formatPricingPolicyVersionOption = (
  version: PricingPolicyVersionSummary,
): string => `${formatPricingPolicyVersion(version)} · ${formatPricingPolicyDate(version.created_at)}`

/** `policy_hash` abreviado para caber na tela; o completo vai em `title`. */
export const formatPricingPolicyHashShort = (hash: string | null | undefined): string => {
  if (typeof hash !== 'string' || hash.trim() === '') return PRICING_POLICY_EMPTY_VALUE

  const trimmed = hash.trim()

  return trimmed.length <= 16 ? trimmed : `${trimmed.slice(0, 12)}…`
}

// ---------------------------------------------------------------------------
// Cobertura da versão (§8.4: "dados ausentes ou incompletos")
// ---------------------------------------------------------------------------

export type PricingPolicyCoverageKey =
  | 'default-only'
  | 'override-with-default'
  | 'override-only'
  | 'none'

export type PricingPolicyCoverage = {
  key: PricingPolicyCoverageKey
  /** Quantos itens têm markup próprio nesta versão. */
  itemMarkups: number
  /** `true` quando a versão precifica ao menos um item. */
  pricesSomething: boolean
  note: string
}

/**
 * Cobertura **derivada** de `default_markup_percent` + `item_markups[]`.
 *
 * O contrato não tem campo de completude; ele define o **efeito**
 * (`422 pricing.policy_incomplete`). A tela apenas nomeia a consequência —
 * nunca calcula preço nem completa a versão com markup que ela não tem.
 */
export const pricingPolicyCoverage = (
  version: PricingPolicyVersionDetail | null,
): PricingPolicyCoverage => {
  if (version === null) {
    return {
      key: 'none',
      itemMarkups: 0,
      pricesSomething: false,
      note: PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE,
    }
  }

  const itemMarkups = version.item_markups.length
  const hasDefault = version.default_markup_percent !== null

  if (hasDefault && itemMarkups === 0) {
    return {
      key: 'default-only',
      itemMarkups,
      pricesSomething: true,
      note: PRICING_POLICY_DETAIL_ALL_ITEMS_DEFAULT_NOTE,
    }
  }

  if (hasDefault) {
    return {
      key: 'override-with-default',
      itemMarkups,
      pricesSomething: true,
      note: PRICING_POLICY_DETAIL_OVERRIDE_NOTE,
    }
  }

  if (itemMarkups > 0) {
    return {
      key: 'override-only',
      itemMarkups,
      pricesSomething: true,
      note: PRICING_POLICY_DETAIL_ONLY_OVERRIDE_NOTE,
    }
  }

  return {
    key: 'none',
    itemMarkups,
    pricesSomething: false,
    note: PRICING_POLICY_DETAIL_NO_COVERAGE_NOTE,
  }
}

/** Situação da versão exibida — mesmo vocabulário da listagem (`L-UX-01`). */
export const pricingPolicyVersionCompleteness = (
  version: PricingPolicyVersionSummary | null,
): PricingPolicyCompleteness => pricingPolicyMarkupCompleteness(version)

/** `0 %` é valor legítimo e **não** vira travessão (`P-B1-25`). */
export const pricingPolicyMarkupIsZero = (value: string | null | undefined): boolean => {
  if (typeof value !== 'string' && typeof value !== 'number') return false

  // Texto vazio não é zero declarado: `Number('')` também dá `0`, e a nota do
  // `0 %` não pode aparecer onde o envelope não trouxe valor nenhum.
  const text = String(value).trim()

  if (text === '') return false

  const parsed = Number(text.replace(',', '.'))

  return Number.isFinite(parsed) && parsed === 0
}

// ---------------------------------------------------------------------------
// Classificação da falha de leitura (§8.2/§8.4)
// ---------------------------------------------------------------------------

export type PricingPolicyDetailFailure =
  | 'forbidden'
  | 'policy-not-found'
  | 'version-not-found'
  | 'invalid-version'
  | 'other'

/**
 * Traduz o erro do serviço no estado que a tela sabe mostrar.
 *
 * A distinção entre "versão não existe" e "versão inválida" vem do **envelope**
 * (§11.3/§11.4), não do texto: `404` + âncora `errors.version` é versão
 * inexistente, `422` + âncora `errors.version` é parâmetro inválido e `404`
 * sozinho é política inexistente ou de outra empresa (§8.6).
 */
export const classifyPricingPolicyDetailFailure = (
  info: PricingPolicyErrorInfo,
): PricingPolicyDetailFailure => {
  const anchoredOnVersion = info.errorFields.includes('version')

  if (info.status === 403) return 'forbidden'
  if (info.status === 404) return anchoredOnVersion ? 'version-not-found' : 'policy-not-found'
  if (info.status === 422 && anchoredOnVersion) return 'invalid-version'

  return 'other'
}

/**
 * Lê o erro de leitura já classificado — atalho da tela para não repetir
 * `describePricingPolicyError` + `classifyPricingPolicyDetailFailure`.
 */
export const describePricingPolicyDetailError = (
  error: unknown,
  fallback: string = PRICING_POLICY_DETAIL_ERROR,
): { info: PricingPolicyErrorInfo; failure: PricingPolicyDetailFailure } => {
  const info = describePricingPolicyError(error, fallback)

  return { info, failure: classifyPricingPolicyDetailFailure(info) }
}

/**
 * Texto que veio **do envelope** de erro (§11.3/§11.4).
 *
 * `describePricingPolicyError` cai em `error.message` do cliente HTTP quando o
 * servidor não mandou `message` — e esse texto é do transporte
 * (`Request failed with status code 404`), não do contrato. Só conta como
 * mensagem do servidor quando o envelope trouxe `code`, que é o que separa uma
 * resposta do backend de um erro de rede/axios.
 */
const serverMessageFor = (info: PricingPolicyErrorInfo | null): string => {
  if (info === null || info === undefined) return ''
  if (info.code === null || info.code.trim() === '') return ''

  return typeof info.message === 'string' ? info.message.trim() : ''
}

/**
 * Título e texto do aviso de falha.
 *
 * A mensagem do servidor vem **primeiro** (`CA-UX-13`): a tela só escreve por
 * conta própria quando o envelope não trouxe texto.
 */
export const pricingPolicyDetailFailureCopy = (
  failure: PricingPolicyDetailFailure,
  info: PricingPolicyErrorInfo | null,
): { title: string; text: string } => {
  const serverMessage = serverMessageFor(info)

  switch (failure) {
    case 'version-not-found':
      return {
        title: PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TITLE,
        text: serverMessage !== '' ? serverMessage : PRICING_POLICY_DETAIL_VERSION_NOT_FOUND_TEXT,
      }
    case 'invalid-version':
      return {
        title: PRICING_POLICY_DETAIL_INVALID_VERSION_TITLE,
        text: serverMessage !== '' ? serverMessage : PRICING_POLICY_DETAIL_INVALID_VERSION_TEXT,
      }
    case 'policy-not-found':
      return {
        title: PRICING_POLICY_DETAIL_NOT_FOUND_TITLE,
        text: serverMessage !== '' ? serverMessage : PRICING_POLICY_DETAIL_NOT_FOUND_TEXT,
      }
    case 'forbidden':
      return {
        title: PRICING_POLICY_DETAIL_NOT_FOUND_TITLE,
        text: serverMessage !== '' ? serverMessage : PRICING_POLICY_DETAIL_NOT_FOUND_TEXT,
      }
    default:
      return {
        title: PRICING_POLICY_DETAIL_ERROR,
        text: serverMessage !== '' ? serverMessage : PRICING_POLICY_DETAIL_ERROR,
      }
  }
}

/**
 * `true` quando o histórico **continua** visível e utilizável apesar da falha.
 *
 * Versão inexistente/inválida e falha de rede não derrubam a lista lateral: o
 * usuário escolhe outra versão dali, sem perder a política já carregada.
 */
export const keepsVersionHistoryVisible = (failure: PricingPolicyDetailFailure): boolean =>
  failure === 'version-not-found' || failure === 'invalid-version' || failure === 'other'

/**
 * Falha que só pode ser mostrada em tela cheia: sem política (ou sem acesso a
 * ela) não existe histórico nem identificação para exibir.
 */
export const blocksWholePage = (failure: PricingPolicyDetailFailure): boolean =>
  failure === 'forbidden' || failure === 'policy-not-found'

/** Rótulo do item removido, com o id interno que ainda identifica a regra. */
export const formatPricingPolicyRemovedItem = (catalogItemId: number): string =>
  `${PRICING_POLICY_DETAIL_REMOVED_ITEM} · ${catalogItemId}`

/** Markup de uma linha de override (`—` quando o envelope não trouxe valor). */
export const formatPricingPolicyItemMarkup = (value: string | null | undefined): string =>
  formatPricingPolicyMarkup(value)

/** `{n} versões` com singular correto (`1 versão`) — subtítulo de `CB1-E14`. */
export const formatPricingPolicyVersionsCount = (count: number): string => {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0

  return safe === 1 ? '1 versão' : `${safe} versões`
}

/** `Markups por item (2)` — o título carrega a contagem, como no wireframe. */
export const formatPricingPolicyItemMarkupsTitle = (count: number): string =>
  `${PRICING_POLICY_DETAIL_ITEM_MARKUPS_TITLE} (${Number.isFinite(count) ? count : 0})`

/**
 * Nota da situação da versão exibida.
 *
 * Completa: explica que o padrão alcança todo item sem markup próprio.
 * Incompleta: usa a frase do deck (`§8.8`) — o selo e a nota dizem a mesma
 * coisa, porque a consequência é de **precificação**, não de cadastro.
 */
export const pricingPolicyVersionStatusNote = (
  version: PricingPolicyVersionSummary | null,
): string => {
  const state = pricingPolicyVersionCompleteness(version)

  if (state.key === 'incomplete') return PRICING_POLICY_DETAIL_INCOMPLETE_BADGE

  return state.note
}

