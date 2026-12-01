/**
 * GRAF-IA-DEMO-02 — núcleo determinístico do assistente do Super Agente.
 *
 * O que este módulo é: um roteador de intenções em português + formatador de
 * resposta. O que ele **não** é: IA generativa. Nenhuma frase de resposta
 * existe sem um dado devolvido pela API e nenhum valor monetário é fixado no
 * código — todos chegam por parâmetro, vindos dos serviços do produto.
 *
 * Regras herdadas do diagnóstico GRAF-IA-DEMO-01:
 *  - busca de ficha usa `q` e busca de material usa `search` (contratos
 *    distintos entre módulos — §2.2);
 *  - a versão ativa é resolvida por `status === 'active'`, nunca por
 *    `current_version` (achado A-01 / §2.3);
 *  - resultado ambíguo é apresentado ao usuário, nunca escolhido no chute
 *    (achado A-07);
 *  - pergunta fora do escopo não gera requisição e recebe a lista do que o
 *    assistente sabe consultar (§4.2).
 *
 * O módulo é **puro**: não importa React, axios nem os serviços. As consultas
 * entram por `SuperAgentDemoDeps`, o que mantém o núcleo testável em Node e a
 * orquestração de HTTP no componente (que usa `technicalSheetService` e
 * `materialService`, com o cliente autenticado do produto).
 */

/**
 * Tipos estruturais mínimos dos DTOs consumidos.
 *
 * São recortes dos contratos de `services/technicalSheetService.ts` e
 * `services/materialService.ts`: os objetos reais são atribuíveis a eles (o
 * componente passa a resposta dos serviços diretamente), e o núcleo não
 * depende de nenhum módulo de runtime.
 */
export type SuperAgentSheetSummaryLike = {
  id: number
  code: string
  name: string
  status: string
  status_label?: string | null
  catalog_item_code?: string | null
  notes?: string | null
}

export type SuperAgentSheetListLike = {
  data: SuperAgentSheetSummaryLike[]
  meta?: { total?: number } | null
}

export type SuperAgentSheetVersionLike = {
  id: number
  version: number
  status: string
  status_label?: string | null
}

export type SuperAgentSheetDetailLike = {
  id: number
  code: string
  name: string
  versions: SuperAgentSheetVersionLike[]
}

export type SuperAgentSheetCostLike = {
  version: number
  quantity: string
  base_quantity: string
  base_unit: string
  base_unit_label: string | null
  setup_batches: number
  totals: { total: string; unit_cost: string }
}

export type SuperAgentMaterialLike = {
  id: number
  code: string
  name: string
  unit_label: string
  reference_cost: string
}

export type SuperAgentMaterialListLike = {
  data: SuperAgentMaterialLike[]
  meta?: { total?: number } | null
}

/** Consultas de negócio no formato que o assistente precisa (somente `GET`). */
export type SuperAgentDemoDeps = {
  /** `GET /technical-sheets?status=active&per_page=100` */
  listActiveSheets: () => Promise<SuperAgentSheetListLike>
  /** `GET /technical-sheets?q=<termo>&per_page=100` */
  searchSheets: (term: string) => Promise<SuperAgentSheetListLike>
  /** `GET /technical-sheets/{id}` */
  findSheet: (sheetId: number) => Promise<SuperAgentSheetDetailLike>
  /** `GET /technical-sheets/{id}/versions/{versionId}/cost?quantity=N` */
  sheetCost: (
    sheetId: number,
    versionId: number,
    quantity: string,
  ) => Promise<SuperAgentSheetCostLike>
  /** `GET /materials?search=<termo>` */
  searchMaterials: (term: string) => Promise<SuperAgentMaterialListLike>
}

export type SuperAgentIntent = 'sheets.list' | 'sheets.cost' | 'materials.cost' | 'unknown'

/** Unidades que o apresentador pode dizer em voz alta (§7.3). */
export type SuperAgentQuantityUnit = 'lote' | 'tiragem' | 'milheiro'

export type SuperAgentQuery = {
  intent: SuperAgentIntent
  /** Termo de busca (até três palavras significativas após a palavra-chave). */
  term: string | null
  /** Primeira palavra do termo — usada como busca de reserva e no ranking. */
  termPrimary: string | null
  /** Quantidade declarada (1..99). Ausência → 1. */
  quantity: number
  /** Quantidade fora da faixa aceita (0 ou > 99) — o assistente pede para repetir. */
  quantityOutOfRange: boolean
  /** Unidade dita em voz alta; `null` quando o usuário não disse nenhuma. */
  quantityUnit: SuperAgentQuantityUnit | null
  /** Texto original da pergunta, preservado para exibição. */
  text: string
}

export type SuperAgentReplyStatus =
  | 'answered'
  | 'needs_refinement'
  | 'not_found'
  | 'unsupported'
  | 'error'

export type SuperAgentReply = {
  /** Frase exibida na conversa. */
  text: string
  /** Frase falada (hoje idêntica a `text`; separada para ajustes futuros). */
  speech: string
  status: SuperAgentReplyStatus
  /** Rodapé de origem com ids/parâmetros reais; `null` quando não houve consulta. */
  source: string | null
  intent: SuperAgentIntent
}

/** Resposta padrão para pergunta fora do escopo: sem requisição e sem número. */
export const SUPER_AGENT_OUT_OF_SCOPE_MESSAGE =
  'Não tenho esse dado no sistema. Posso mostrar as fichas técnicas ativas, o custo de uma ficha por lote e o custo de um material.'

/** Limite de itens citados quando a busca é ambígua (§7.3). */
export const SUPER_AGENT_MAX_MATCHES = 3

/** Limite máximo de lotes aceito em uma pergunta. */
export const SUPER_AGENT_MAX_QUANTITY = 99


/**
 * Normalização usada em toda comparação: sem acento, minúscula, espaço único.
 * A pontuação fica como está — quem tokeniza é `tokenizeSuperAgentText`.
 */
export const normalizeSuperAgentText = (value: string | null | undefined): string =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

/** Tokens alfanuméricos do texto (mesma segmentação para texto cru e normalizado). */
export const tokenizeSuperAgentText = (value: string | null | undefined): string[] =>
  (value ?? '').split(/[^\p{L}\p{N}]+/u).filter((token) => token !== '')

const NUMBER_WORDS: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
}

const SHEET_KEYWORDS = ['ficha', 'fichas']

const MATERIAL_KEYWORDS = [
  'material',
  'materiais',
  'placa',
  'placas',
  'papel',
  'papeis',
  'adesivo',
  'adesivos',
  'lona',
  'lonas',
  'vinil',
  'led',
  'leds',
  'insumo',
  'insumos',
]

const COST_KEYWORDS = ['custo', 'custos', 'custa', 'custam', 'preco', 'precos', 'valor', 'valores']

const LIST_KEYWORDS = [
  'quais',
  'quantas',
  'quantos',
  'lista',
  'listar',
  'listagem',
  'mostrar',
  'mostra',
]

const ACTIVE_KEYWORDS = ['ativa', 'ativas', 'ativo', 'ativos']

const UNIT_WORDS: Array<{ unit: SuperAgentQuantityUnit; tokens: string[] }> = [
  { unit: 'lote', tokens: ['lote', 'lotes'] },
  { unit: 'tiragem', tokens: ['tiragem', 'tiragens'] },
  { unit: 'milheiro', tokens: ['milheiro', 'milheiros'] },
]

/**
 * Palavras ignoradas ao extrair o nome/código que segue a palavra-chave.
 * Evita que "da ficha técnica ativa" vire uma busca por "técnica".
 */
const TERM_STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'da', 'do', 'das', 'dos', 'de', 'em', 'na', 'no', 'nas', 'nos',
  'num', 'numa', 'para', 'pra', 'por', 'pelo', 'pela', 'com', 'e', 'ou', 'que', 'qual',
  'quais', 'quanto', 'quantos', 'quantas', 'custa', 'custam', 'custo', 'custos', 'preco',
  'precos', 'valor', 'valores', 'tecnica', 'tecnicas', 'tecnico', 'tecnicos', 'numero',
  'codigo', 'chamada', 'chamado', 'esta', 'estao', 'sao', 'tem', 'ativa', 'ativas',
  'ativo', 'ativos', 'lote', 'lotes', 'tiragem', 'tiragens', 'milheiro', 'milheiros',
  'um', 'uma', 'dois', 'duas', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito',
  'nove', 'dez',
])

const hasKeyword = (tokens: string[], keywords: string[]): boolean =>
  tokens.some((token) => keywords.includes(token))

const firstUnitToken = (tokens: string[]): SuperAgentQuantityUnit | null => {
  for (const token of tokens) {
    const found = UNIT_WORDS.find((entry) => entry.tokens.includes(token))

    if (found) return found.unit
  }

  return null
}

/**
 * Quantidade pedida na pergunta.
 *
 * Aceita algarismo (`3`) e palavra (`três`), de 1 a 99. Um número que aparece
 * **logo depois** de "ficha" é o identificador da ficha (`ficha 32`) e por isso
 * não conta como quantidade.
 */
export const parseSuperAgentQuantity = (
  tokens: string[],
): {
  quantity: number
  quantityOutOfRange: boolean
  quantityUnit: SuperAgentQuantityUnit | null
} => {
  const sheetIndex = tokens.findIndex((token) => SHEET_KEYWORDS.includes(token))
  let quantity = 1
  let declared = false

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]

    if (sheetIndex >= 0 && index === sheetIndex + 1) continue

    if (/^\d{1,4}$/.test(token)) {
      quantity = Number(token)
      declared = true
      break
    }

    if (NUMBER_WORDS[token] !== undefined) {
      quantity = NUMBER_WORDS[token]
      declared = true
      break
    }
  }

  return {
    quantity: declared ? quantity : 1,
    quantityOutOfRange: declared && (quantity < 1 || quantity > SUPER_AGENT_MAX_QUANTITY),
    quantityUnit: firstUnitToken(tokens),
  }
}

/**
 * Palavras do texto separadas **só por espaço**, preservando o que está dentro
 * da palavra.
 *
 * Motivo: `tokenizeSuperAgentText` quebra códigos com hífen
 * (`HML04B-LUM-407447` → `hml04b`, `lum`, `407447`), o que estragaria a busca
 * na API, que espera o código inteiro. A rota/intenção continua sendo decidida
 * pelos tokens; só o termo de busca usa as palavras inteiras.
 */
const splitSuperAgentWords = (value: string): string[] =>
  (value ?? '').split(/\s+/).filter((word) => word !== '')

/** Remove pontuação nas pontas (`"ACM?"` → `"ACM"`), sem tocar no meio. */
const stripWordEdges = (word: string): string =>
  word.replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{N}]+$/u, '')

/**
 * Termo de busca depois da palavra-chave: até três palavras significativas,
 * preservando a caixa e os separadores internos (`LUM`, `ACM 3mm`,
 * `HML04B-LUM-407447`) para a busca da API.
 */
const extractTermAfterKeyword = (rawWords: string[], keywords: string[]): string | null => {
  const normalizedWords = rawWords.map((word) => normalizeSuperAgentText(stripWordEdges(word)))
  const index = normalizedWords.findIndex((word) => keywords.includes(word))

  if (index < 0) return null

  const collected: string[] = []

  for (let cursor = index + 1; cursor < normalizedWords.length; cursor += 1) {
    const normalized = normalizedWords[cursor]

    if (!normalized || TERM_STOPWORDS.has(normalized)) continue

    collected.push(stripWordEdges(rawWords[cursor]) || normalized)

    if (collected.length >= 3) break
  }

  return collected.length > 0 ? collected.join(' ') : null
}

/**
 * Termo + palavra primária, no formato esperado por `SuperAgentQuery`.
 */
const buildTermFields = (
  rawWords: string[],
  keywords: string[],
): { term: string | null; termPrimary: string | null } => {
  const term = extractTermAfterKeyword(rawWords, keywords)

  return { term, termPrimary: term ? term.split(' ')[0] : null }
}

/**
 * Roteador de intenções — a primeira regra que casa vence.
 *
 * Ordem (espelha a §7.3 do diagnóstico): custo de ficha → custo de material →
 * lista de fichas ativas → fora do escopo.
 */
export const resolveSuperAgentQuery = (text: string): SuperAgentQuery => {
  const raw = typeof text === 'string' ? text : ''
  const normalizedTokens = tokenizeSuperAgentText(normalizeSuperAgentText(raw))
  const rawWords = splitSuperAgentWords(raw)
  const quantity = parseSuperAgentQuantity(normalizedTokens)

  const mentionsSheet = hasKeyword(normalizedTokens, SHEET_KEYWORDS)
  const mentionsMaterial = hasKeyword(normalizedTokens, MATERIAL_KEYWORDS)
  const mentionsCost = hasKeyword(normalizedTokens, COST_KEYWORDS)
  const mentionsList = hasKeyword(normalizedTokens, LIST_KEYWORDS)
  const mentionsActive = hasKeyword(normalizedTokens, ACTIVE_KEYWORDS)

  const base = {
    text: raw,
    quantity: quantity.quantity,
    quantityOutOfRange: quantity.quantityOutOfRange,
    quantityUnit: quantity.quantityUnit,
  }

  if (mentionsSheet && (mentionsCost || quantity.quantityUnit !== null)) {
    return {
      ...base,
      ...buildTermFields(rawWords, SHEET_KEYWORDS),
      intent: 'sheets.cost',
    }
  }

  if (mentionsMaterial && mentionsCost) {
    return {
      ...base,
      ...buildTermFields(rawWords, MATERIAL_KEYWORDS),
      intent: 'materials.cost',
    }
  }

  if (mentionsSheet && (mentionsList || mentionsActive)) {
    return { ...base, intent: 'sheets.list', term: null, termPrimary: null }
  }

  return { ...base, intent: 'unknown', term: null, termPrimary: null }
}


/* -------------------------------------------------------------------------
 * Formatação pt-BR (determinística, sem arredondar além do que a API entrega)
 * ---------------------------------------------------------------------- */

const MONEY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/**
 * Converte o decimal da API (`"1369.6800"`) em número, aceitando também o
 * formato pt-BR (`"1.369,68"`). Devolve `null` em vez de `0` quando o valor não
 * é numérico, para nenhuma resposta inventar um número que a API não mandou.
 */
export const parseSuperAgentDecimal = (
  value: string | number | null | undefined,
): number | null => {
  if (value === null || value === undefined || value === '') return null

  const raw = typeof value === 'number' ? String(value) : value.trim()

  if (raw === '') return null

  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw
  const amount = Number.parseFloat(normalized)

  return Number.isFinite(amount) ? amount : null
}

/**
 * Dinheiro com duas casas (§2 do GRAF-IA-DEMO-02): `"1369.6800"` → `R$ 1.369,68`.
 */
export const formatSuperAgentMoney = (value: string | number | null | undefined): string | null => {
  const amount = parseSuperAgentDecimal(value)

  if (amount === null) return null

  return `R$ ${MONEY_FORMATTER.format(amount)}`
}

const QUANTITY_FORMATTER = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 })

/** Quantidade legível sem zeros à direita: `"3.0000"` → `3`; `"1000.5"` → `1.000,5`. */
export const formatSuperAgentQuantityValue = (
  value: string | number | null | undefined,
): string | null => {
  const amount = parseSuperAgentDecimal(value)

  if (amount === null) return null

  return QUANTITY_FORMATTER.format(amount)
}

const UNIT_LABELS: Record<SuperAgentQuantityUnit, [string, string]> = {
  lote: ['lote', 'lotes'],
  tiragem: ['tiragem', 'tiragens'],
  milheiro: ['milheiro', 'milheiros'],
}

/** `lote` → `lotes`; `lote` (quantidade 1) → `lote`. */
export const formatSuperAgentUnit = (
  unit: SuperAgentQuantityUnit,
  quantity: number,
): string => {
  const [singular, plural] = UNIT_LABELS[unit]

  return quantity === 1 ? singular : plural
}

/* -------------------------------------------------------------------------
 * Ranking de entidades (achado A-07)
 * ---------------------------------------------------------------------- */

export type SuperAgentRankedCandidate<T> = { item: T; score: number }

/**
 * Pontuação da §7.3: código idêntico (4) > código contém (3) > nome contém (2)
 * > todas as palavras do termo presentes (1) > produto/notas (1).
 * Zero significa que a API devolveu o item por outro motivo e ele não deve ser
 * respondido automaticamente (achado A-07).
 */
export const scoreSuperAgentCandidate = (
  term: string,
  fields: { code?: string | null; name?: string | null; extras?: Array<string | null | undefined> },
): number => {
  const normalizedTerm = normalizeSuperAgentText(term)

  if (!normalizedTerm) return 0

  const code = normalizeSuperAgentText(fields.code)
  const name = normalizeSuperAgentText(fields.name)
  const extras = (fields.extras ?? []).map((extra) => normalizeSuperAgentText(extra))
  const termTokens = tokenizeSuperAgentText(normalizedTerm)

  if (code !== '' && code === normalizedTerm) return 4
  if (code.includes(normalizedTerm)) return 3
  if (name.includes(normalizedTerm)) return 2

  const haystack = [code, name, ...extras].join(' ')

  if (termTokens.length > 1 && termTokens.every((token) => haystack.includes(token))) return 1
  if (extras.some((extra) => extra !== '' && extra.includes(normalizedTerm))) return 1

  return 0
}

/** Ordena por pontuação decrescente preservando a ordem da API em caso de empate. */
export const rankSuperAgentCandidates = <T>(
  items: T[],
  term: string,
  toFields: (item: T) => {
    code?: string | null
    name?: string | null
    extras?: Array<string | null | undefined>
  },
): SuperAgentRankedCandidate<T>[] =>
  items
    .map((item) => ({ item, score: scoreSuperAgentCandidate(term, toFields(item)) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)

/**
 * Só responde automaticamente quando o primeiro colocado tem pontuação
 * **estritamente** maior que o segundo. Caso contrário o resultado é ambíguo e
 * o assistente pede refinamento.
 */
export const pickUnambiguousSuperAgentMatch = <T>(
  ranked: SuperAgentRankedCandidate<T>[],
): T | null => {
  if (ranked.length === 0) return null
  if (ranked.length > 1 && ranked[1].score === ranked[0].score) return null

  return ranked[0].item
}

/* -------------------------------------------------------------------------
 * Leitura tolerante do código ditado (GRAF-IA-DEMO-04A)
 *
 * O que o microfone entrega não é o que a pessoa falou: na homologação de 04 o
 * `SpeechRecognition` devolveu `lmu` e `mll` para a ficha `HML04B-LUM-407447`.
 * A busca do backend é literal (`?q=lmu` → 0 resultados), então a demo recebia
 * zero candidatas e respondia "não encontrei".
 *
 * Aqui o reparo é **local e conservador**: só entra quando a busca não devolveu
 * NADA, só compara com fichas **ativas** do acervo, nunca substitui texto por
 * conta própria (o acerto é anunciado na resposta) e empate continua virando
 * pergunta — o achado A-07 ("nunca escolher no chute") segue valendo.
 * ---------------------------------------------------------------------- */

/** Menor trecho ditado que vale reparo: `LUM` (3 letras) sim, `MO`/`um` não. */
export const SUPER_AGENT_SPOKEN_MIN_TOKEN_LENGTH = 3

/** Abaixo deste tamanho o termo só vale como **pista** (`mu`), nunca como resposta. */
export const SUPER_AGENT_SPOKEN_FRAGMENT_LENGTH = 2

/** Abaixo desta diferença de pontuação duas fichas são consideradas empate. */
export const SUPER_AGENT_SPOKEN_AMBIGUITY_MARGIN = 0.0001

/**
 * Vantagem mínima para aceitar uma **interpretação** com concorrente na mesma
 * faixa (GRAF-IA-DEMO-04B §3): `typo` (0,9) só vence `similar` (0,6) quando
 * nenhum outro trecho chega a 0,55. Evidência distintiva **e** sem concorrente
 * relevante — caso contrário a resposta é uma pergunta.
 */
export const SUPER_AGENT_SPOKEN_SAFE_MARGIN = 0.35

export type SuperAgentSpokenMatchKind = 'exact' | 'compact' | 'typo' | 'similar'

export type SuperAgentSpokenMatch = { kind: SuperAgentSpokenMatchKind; score: number }

/**
 * Confiança da identificação da ficha (GRAF-IA-DEMO-04B §3):
 *
 *  - `exact` — o ditado é o código (ou uma palavra do cadastro): responde;
 *  - `interpretation` — variante reconhecida, com evidência **distintiva** e sem
 *    concorrente próximo: responde anunciando a interpretação;
 *  - `uncertain` — termo curto, incompleto ou com candidatos plausíveis:
 *    **pergunta** e não calcula custo;
 *  - `none` — nada no acervo responde ao ditado.
 */
export type SuperAgentSpokenConfidence = 'exact' | 'interpretation' | 'uncertain' | 'none'

/**
 * Motivo da incerteza, usado pela frase de esclarecimento:
 * `competitors` (trecho em mais de uma ficha), `fragment` (termo curto que só
 * sugere candidatas) e `short_term` (curto demais, sem candidata sequer).
 */
export type SuperAgentSpokenUncertainty = 'competitors' | 'fragment' | 'short_term'

export type SuperAgentSpokenResolution = {
  /** Ficha do acervo que corresponde ao que foi ditado (nula quando não há). */
  sheet: SuperAgentSheetSummaryLike | null
  kind: SuperAgentSpokenMatchKind | 'none'
  /** Trecho ditado que precisou de interpretação (ex.: `mll`). */
  spoken: string | null
  /** Trecho do cadastro que casou (ex.: `lum`). */
  matched: string | null
  score: number
  /** Fichas empatadas: vira pergunta, nunca escolha automática (A-07). */
  alternatives: SuperAgentSheetSummaryLike[]
  /** Frase para anunciar a interpretação; `null` quando o acerto foi literal. */
  note: string | null
  /** Política de confiança da GRAF-IA-DEMO-04B (§3). */
  confidence: SuperAgentSpokenConfidence
  /** Motivo de `confidence === 'uncertain'`; `null` nos demais casos. */
  uncertain: SuperAgentSpokenUncertainty | null
}

const SPOKEN_STOPWORDS = new Set([
  'em',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'no',
  'na',
  'nos',
  'nas',
  'com',
  'por',
  'para',
  'que',
  'uma',
])

/** Mesmas letras sem separador: `LUM-407447` e `lum407447` são o mesmo código. */
const compactSuperAgentToken = (value: string | null | undefined): string =>
  normalizeSuperAgentText(value).replace(/[^a-z0-9]+/g, '')

const splitSpokenSegments = (value: string | null | undefined): string[] =>
  normalizeSuperAgentText(value)
    .split(/[^a-z0-9]+/)
    .filter((segment) => segment !== '')

/**
 * Distância de Damerau (variante OSA: transposição de vizinhos custa 1).
 *
 * Importa porque o erro típico do reconhecedor é **trocar duas letras**
 * (`lmu` ↔ `lum`), que na distância de Levenshtein pura custa 2 e ficaria fora
 * do limite de reparo.
 */
export const spokenTokenDistance = (left: string, right: string): number => {
  const source = left ?? ''
  const target = right ?? ''

  if (source === target) return 0
  if (source === '') return target.length
  if (target === '') return source.length
  if (Math.abs(source.length - target.length) > 2) {
    return Math.abs(source.length - target.length)
  }

  let beforePrevious: number[] = []
  let previous: number[] = Array.from({ length: target.length + 1 }, (_, index) => index)

  for (let row = 1; row <= source.length; row += 1) {
    const current: number[] = [row]

    for (let column = 1; column <= target.length; column += 1) {
      const cost = source[row - 1] === target[column - 1] ? 0 : 1
      let value = Math.min(
        current[column - 1] + 1,
        previous[column] + 1,
        previous[column - 1] + cost,
      )

      if (
        row > 1 &&
        column > 1 &&
        source[row - 1] === target[column - 2] &&
        source[row - 2] === target[column - 1]
      ) {
        value = Math.min(value, beforePrevious[column - 2] + 1)
      }

      current[column] = value
    }

    beforePrevious = previous
    previous = current
  }

  return previous[target.length]
}

/**
 * Fração das letras do cadastro que aparecem no que foi ditado (mínimo de duas
 * em comum). `mll` cobre `lum` (l e m de 3) mas não cobre `acm` (só o m).
 */
const spokenLetterCoverage = (spoken: string, target: string): number => {
  const spokenLetters = new Set(spoken.split(''))
  const targetLetters = Array.from(new Set(target.split('')))

  if (targetLetters.length === 0) return 0

  const shared = targetLetters.filter((letter) => spokenLetters.has(letter)).length

  return shared >= 2 ? shared / targetLetters.length : 0
}

/**
 * Pontua o par (ditado, trecho do cadastro). `null` = não há evidência.
 *
 * Faixas: idêntico (1) > mesmo código sem separador (0,97) > troca de 1 letra
 * (0,9) > letras em comum (0,6). Número ditado nunca é reparado: `407447` é
 * item de catálogo compartilhado por várias fichas e não identifica nenhuma.
 */
export const scoreSpokenToken = (
  spoken: string | null | undefined,
  target: string | null | undefined,
): SuperAgentSpokenMatch | null => {
  const token = normalizeSuperAgentText(spoken)
  const segment = normalizeSuperAgentText(target)

  if (token.length < SUPER_AGENT_SPOKEN_MIN_TOKEN_LENGTH) return null
  if (segment.length < 2) return null
  if (!/[a-z]/.test(token)) return null
  if (/^\d+$/.test(token)) return null

  if (token === segment) return { kind: 'exact', score: 1 }

  const compactToken = compactSuperAgentToken(token)

  if (compactToken !== '' && compactToken === compactSuperAgentToken(segment)) {
    return { kind: 'compact', score: 0.97 }
  }

  if (segment.length < SUPER_AGENT_SPOKEN_MIN_TOKEN_LENGTH) return null

  if (spokenTokenDistance(token, segment) <= 1) return { kind: 'typo', score: 0.9 }

  if (spokenLetterCoverage(token, segment) >= 0.6) return { kind: 'similar', score: 0.6 }

  return null
}

/** Trechos que identificam uma ficha: pedaços do código + palavras do nome. */
export const spokenSheetSegments = (sheet: SuperAgentSheetSummaryLike): string[] => {
  const words = splitSpokenSegments(sheet?.name).filter(
    (word) => word.length >= 3 && !SPOKEN_STOPWORDS.has(word),
  )
  const segments = [...splitSpokenSegments(sheet?.code), ...words]

  return Array.from(new Set(segments.filter((segment) => segment.length >= 2)))
}

/** Palavras inteiras de um campo: `HML04B-LUM-407447` → hml04b, lum, 407447. */
const wholeWordsOf = (value: string | null | undefined): string[] =>
  normalizeSuperAgentText(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')

/**
 * Evidência do termo ditado **na ficha**, com fronteira de palavra.
 *
 * Por que existe (GRAF-IA-DEMO-04B): a busca do backend é `LIKE %termo%`
 * (`TechnicalSheetService::applySearch`), então voltar um registro **não** prova
 * que ele é o dono do termo. `q=mu` devolve a ficha do ACM porque
 * "co**mu**nicação" contém essas duas letras no meio da palavra — e o ranking
 * antigo (`name.includes(term)`) tratava isso como evidência e respondia o custo
 * do ACM, sem aviso e sem alternativa.
 *
 * Aqui só identifica quem casa por **código completo**, **palavra inteira do
 * código** ou **palavra inteira do nome/notas**. O acidente de substring fica
 * registrado (`substring`) para ordenar candidatos, mas nunca responde sozinho.
 */
export type SuperAgentSheetEvidence = {
  kind: 'code' | 'word' | 'substring' | 'none'
  score: number
  /** `true` = evidência suficiente para responder sem perguntar. */
  decisive: boolean
}

export const scoreSheetTermEvidence = (
  term: string | null | undefined,
  sheet: SuperAgentSheetSummaryLike,
): SuperAgentSheetEvidence => {
  const normalized = normalizeSuperAgentText(term)
  const tokens = tokenizeSuperAgentText(normalized)

  if (normalized === '' || tokens.length === 0) {
    return { kind: 'none', score: 0, decisive: false }
  }

  const code = normalizeSuperAgentText(sheet?.code)
  const name = normalizeSuperAgentText(sheet?.name)
  const extras = [sheet?.catalog_item_code, sheet?.notes].map((extra) =>
    normalizeSuperAgentText(extra),
  )

  // Código inteiro ditado, com ou sem separador (`HML04B-LUM-407447`).
  if (code !== '' && compactSuperAgentToken(code) === compactSuperAgentToken(normalized)) {
    return { kind: 'code', score: 4, decisive: true }
  }

  const codeWords = wholeWordsOf(sheet?.code)
  const textWords = [...wholeWordsOf(sheet?.name), ...extras.flatMap((extra) => wholeWordsOf(extra))]

  const missing = tokens.filter(
    (token) => !codeWords.includes(token) && !textWords.includes(token),
  )

  if (missing.length === 0) {
    const onCode = tokens.every((token) => codeWords.includes(token))

    return { kind: onCode ? 'code' : 'word', score: onCode ? 3 : 2.5, decisive: true }
  }

  // Daqui para baixo é acidente do `LIKE %termo%` (`mu` ⊂ comunicação).
  if (code.includes(normalized) || name.includes(normalized)) {
    return { kind: 'substring', score: 2, decisive: false }
  }

  if (extras.some((extra) => extra !== '' && extra.includes(normalized))) {
    return { kind: 'substring', score: 1.5, decisive: false }
  }

  const haystack = [code, name, ...extras].join(' ')

  if (tokens.length > 1 && tokens.every((token) => haystack.includes(token))) {
    return { kind: 'substring', score: 1, decisive: false }
  }

  return { kind: 'none', score: 0, decisive: false }
}

const emptySpokenResolution = (): SuperAgentSpokenResolution => ({
  sheet: null,
  kind: 'none',
  spoken: null,
  matched: null,
  score: 0,
  alternatives: [],
  note: null,
  confidence: 'none',
  uncertain: null,
})

/**
 * Candidatas de **termo curto** (`mu`, `mo`, `ac`).
 *
 * O termo curto não identifica ficha nenhuma — `scoreSpokenToken` exige três
 * letras —, mas as letras que sobraram ainda podem apontar **para perguntar**.
 * A régua é a continência: as letras ditadas precisam estar todas dentro de um
 * trecho do cadastro (`mu` ⊂ `lum`) **e** cobrir ao menos 60% dele, o que exclui
 * acidente de substring (`mu` ⊂ comunicação, 2 de 8 letras = 25%).
 *
 * O resultado desta função nunca responde: ele só alimenta a frase de
 * esclarecimento (GRAF-IA-DEMO-04B §3).
 */
const spokenFragmentCandidates = (
  tokens: string[],
  segmentsBySheet: Array<{ sheet: SuperAgentSheetSummaryLike; segments: string[] }>,
): SuperAgentSheetSummaryLike[] => {
  const fragments = tokens.filter(
    (token) =>
      token.length >= SUPER_AGENT_SPOKEN_FRAGMENT_LENGTH &&
      token.length < SUPER_AGENT_SPOKEN_MIN_TOKEN_LENGTH &&
      /[a-z]/.test(token),
  )

  if (fragments.length === 0) return []

  const best = new Map<number, { sheet: SuperAgentSheetSummaryLike; coverage: number }>()

  for (const { sheet, segments } of segmentsBySheet) {
    for (const fragment of fragments) {
      const letters = new Set(fragment.split(''))

      for (const segment of segments) {
        const segmentLetters = Array.from(new Set(segment.split('')))

        if (segmentLetters.length === 0) continue
        if (!Array.from(letters).every((letter) => segmentLetters.includes(letter))) continue

        const coverage = letters.size / segmentLetters.length

        if (coverage < 0.6) continue

        const previous = best.get(sheet.id)

        if (!previous || coverage > previous.coverage) best.set(sheet.id, { sheet, coverage })
      }
    }
  }

  return Array.from(best.values())
    .sort((left, right) => right.coverage - left.coverage)
    .slice(0, SUPER_AGENT_MAX_MATCHES)
    .map((entry) => entry.sheet)
}

/**
 * Procura no acervo de fichas ativas a que corresponde ao que foi ditado.
 *
 * Trecho presente em **mais de uma** ficha não identifica nenhuma delas: o
 * prefixo `hml`, o código de produto compartilhado `407447` e o `r13f42` das
 * três fichas da série aparecem em várias. Por isso a primeira passada ignora
 * esses trechos — sem essa regra, `mll` casaria com `hml` (uma letra de
 * diferença) nas três fichas da série e a pergunta viraria uma lista inútil em
 * vez de chegar ao LUM, que é o único com o trecho `lum`. Se nada distintivo
 * servir, a segunda passada aceita os trechos compartilhados e aí a resposta
 * correta é perguntar qual delas.
 *
 * O retorno carrega a **confiança** da identificação (GRAF-IA-DEMO-04B §3), e
 * custo só é calculado com `exact` ou `interpretation`:
 *
 *  1. `exact` — o ditado é o próprio trecho do cadastro e só uma ficha o tem;
 *  2. `interpretation` — variante reconhecida em trecho **distintivo** e nenhum
 *     concorrente dentro de `SUPER_AGENT_SPOKEN_SAFE_MARGIN`;
 *  3. `uncertain` — todo o resto: trecho exato compartilhado, concorrente
 *     próximo, pista de termo curto (`fragment`) ou termo curto sem candidata.
 *
 * Sem um concorrente próximo, `lmu` (0,9) e `mll` (0,6) continuam chegando ao
 * LUM; com concorrente, a mesma pontuação passa a perguntar.
 */
export const resolveSpokenSheetReference = (
  term: string | null | undefined,
  sheets: SuperAgentSheetSummaryLike[],
): SuperAgentSpokenResolution => {
  const active = (sheets ?? []).filter(
    (sheet) => typeof sheet?.code === 'string' && (sheet.status ?? 'active') === 'active',
  )

  if (active.length === 0) return emptySpokenResolution()

  const tokens = Array.from(new Set(tokenizeSuperAgentText(normalizeSuperAgentText(term))))

  if (tokens.length === 0) return emptySpokenResolution()

  const segmentsBySheet = active.map((sheet) => ({ sheet, segments: spokenSheetSegments(sheet) }))
  const segmentFrequency = new Map<string, number>()

  for (const { segments } of segmentsBySheet) {
    for (const segment of segments) {
      segmentFrequency.set(segment, (segmentFrequency.get(segment) ?? 0) + 1)
    }
  }

  const isSharedSegment = (segment: string): boolean => (segmentFrequency.get(segment) ?? 0) > 1

  type ScoredSheet = {
    sheet: SuperAgentSheetSummaryLike
    kind: SuperAgentSpokenMatchKind
    score: number
    spoken: string
    matched: string
  }

  const rankSheets = (allowShared: boolean): ScoredSheet[] => {
    const ranked: ScoredSheet[] = []

    for (const { sheet, segments } of segmentsBySheet) {
      let best: Omit<ScoredSheet, 'sheet'> | null = null

      for (const token of tokens) {
        for (const segment of segments) {
          const scored = scoreSpokenToken(token, segment)

          if (!scored) continue
          if (scored.kind !== 'exact' && !allowShared && isSharedSegment(segment)) continue
          if (!best || scored.score > best.score) {
            best = { ...scored, spoken: token, matched: segment }
          }
        }
      }

      if (best) ranked.push({ sheet, ...best })
    }

    return ranked
  }

  let ranked = rankSheets(false)
  let onlySharedEvidence = false

  if (ranked.length === 0) {
    ranked = rankSheets(true)
    onlySharedEvidence = ranked.length > 0
  }

  if (ranked.length === 0) {
    // Nenhuma evidência tolerante: resta a pista de termo curto (`mu` → LUM).
    const fragments = spokenFragmentCandidates(tokens, segmentsBySheet)

    if (fragments.length > 0) {
      return {
        ...emptySpokenResolution(),
        spoken: tokens.join(' '),
        confidence: 'uncertain',
        uncertain: 'fragment',
        alternatives: fragments,
      }
    }

    if (tokens.some((token) => token.length < SUPER_AGENT_SPOKEN_MIN_TOKEN_LENGTH)) {
      return {
        ...emptySpokenResolution(),
        spoken: tokens.join(' '),
        confidence: 'uncertain',
        uncertain: 'short_term',
      }
    }

    return emptySpokenResolution()
  }

  ranked.sort((left, right) => right.score - left.score)

  const top = ranked[0]
  const exact = ranked.filter((entry) => entry.kind === 'exact')

  // 1) Identificação exata: o ditado é o trecho do cadastro e só uma ficha o tem.
  if (exact.length === 1 && exact[0] === top) {
    return {
      ...emptySpokenResolution(),
      sheet: top.sheet,
      kind: top.kind,
      spoken: top.spoken,
      matched: top.matched,
      score: top.score,
      confidence: 'exact',
    }
  }

  // 2) Trecho exato em mais de uma ficha (`r13f42`, `led`): pergunta.
  if (exact.length > 1) {
    return {
      ...emptySpokenResolution(),
      spoken: top.spoken,
      matched: top.matched,
      score: top.score,
      confidence: 'uncertain',
      uncertain: 'competitors',
      alternatives: exact.slice(0, SUPER_AGENT_MAX_MATCHES).map((entry) => entry.sheet),
    }
  }

  const close = ranked.filter((entry) => top.score - entry.score < SUPER_AGENT_SPOKEN_SAFE_MARGIN)

  // 3) Interpretação só com evidência distintiva e **sem** concorrente próximo.
  if (!onlySharedEvidence && close.length === 1) {
    return {
      sheet: top.sheet,
      kind: top.kind,
      spoken: top.spoken,
      matched: top.matched,
      score: top.score,
      alternatives: [],
      note: `Interpretei "${top.spoken}" como ${top.sheet.code} (${top.sheet.name}).`,
      confidence: 'interpretation',
      uncertain: null,
    }
  }

  // 4) Concorrente próximo (ou só trechos compartilhados): pergunta.
  return {
    ...emptySpokenResolution(),
    spoken: top.spoken,
    matched: top.matched,
    score: top.score,
    confidence: 'uncertain',
    uncertain: 'competitors',
    alternatives: close.slice(0, SUPER_AGENT_MAX_MATCHES).map((entry) => entry.sheet),
  }
}

const listCodes = (codes: string[]): string => {
  if (codes.length === 1) return codes[0]

  return `${codes.slice(0, -1).join(', ')} e ${codes[codes.length - 1]}`
}


/* -------------------------------------------------------------------------
 * Respostas (Q1, Q2, Q4) e desambiguação
 * ---------------------------------------------------------------------- */

const sheetItems = (result: SuperAgentSheetListLike | null | undefined): SuperAgentSheetSummaryLike[] =>
  Array.isArray(result?.data) ? result.data : []

const materialItems = (
  result: SuperAgentMaterialListLike | null | undefined,
): SuperAgentMaterialLike[] => (Array.isArray(result?.data) ? result.data : [])

const reply = (
  intent: SuperAgentIntent,
  status: SuperAgentReplyStatus,
  text: string,
  source: string | null,
): SuperAgentReply => ({ intent, status, text, speech: text, source })

/**
 * Q1 — quantas fichas técnicas ativas existem e quais são (até três).
 *
 * A quantidade vem de `meta.total` (contagem real do backend); a lista usa os
 * registros devolvidos. Se a API devolver menos itens do que o total, a frase
 * continua correta porque só cita o que existe no payload.
 */
export const buildSheetListReply = (result: SuperAgentSheetListLike): SuperAgentReply => {
  const items = sheetItems(result)
  const total = typeof result?.meta?.total === 'number' ? result.meta.total : items.length
  const source = `GET /technical-sheets?status=active&per_page=100 · ${total} registro(s)`

  if (total === 0) {
    return reply(
      'sheets.list',
      'answered',
      'Nenhuma ficha técnica está ativa nesta empresa agora.',
      source,
    )
  }

  const codes = items.slice(0, SUPER_AGENT_MAX_MATCHES).map((item) => item.code)

  if (codes.length === 0) {
    return reply(
      'sheets.list',
      'answered',
      `São ${total} fichas técnicas ativas.`,
      source,
    )
  }

  if (total <= SUPER_AGENT_MAX_MATCHES) {
    const opening = total === 1 ? 'Há 1 ficha técnica ativa' : `São ${total} fichas técnicas ativas`

    return reply('sheets.list', 'answered', `${opening}: ${listCodes(codes)}.`, source)
  }

  return reply(
    'sheets.list',
    'answered',
    `São ${total} fichas técnicas ativas. As três primeiras são ${listCodes(codes)}.`,
    source,
  )
}

/** Q2 — custo de N lotes da versão **ativa** da ficha. */
export const buildSheetCostReply = (params: {
  sheet: { id: number; code: string }
  versionId: number
  quantityUnit: SuperAgentQuantityUnit
  cost: SuperAgentSheetCostLike
}): SuperAgentReply => {
  const { sheet, versionId, quantityUnit, cost } = params
  const total = formatSuperAgentMoney(cost?.totals?.total)
  const unitCost = formatSuperAgentMoney(cost?.totals?.unit_cost)
  const quantity = formatSuperAgentQuantityValue(cost?.quantity)
  const singularUnit = formatSuperAgentUnit(quantityUnit, 1)
  const pluralUnit = formatSuperAgentUnit(quantityUnit, 2)

  if (total === null || unitCost === null || quantity === null) {
    return reply(
      'sheets.cost',
      'error',
      'A consulta de custo respondeu sem os totais. Tente de novo em alguns segundos.',
      null,
    )
  }

  const quantityLabel = quantity === '1' ? singularUnit : pluralUnit
  const text =
    `A ficha ${sheet.code}, versão ${cost.version}, custa ${total} para ` +
    `${quantity} ${quantityLabel} — ${unitCost} por ${singularUnit}.`

  const source =
    `ficha ${sheet.id} · versão ${versionId} (nº ${cost.version}) · ` +
    `Q=${quantity} · lote base ${formatSuperAgentQuantityValue(cost.base_quantity) ?? cost.base_quantity} ` +
    `${cost.base_unit}`

  return reply('sheets.cost', 'answered', text, source)
}

/** Q4 — custo de referência de um material (R$ por unidade do material). */
export const buildMaterialCostReply = (material: SuperAgentMaterialLike): SuperAgentReply => {
  const money = formatSuperAgentMoney(material?.reference_cost)
  const source = `material ${material.id} · ${material.code}`

  if (money === null) {
    return reply(
      'materials.cost',
      'error',
      `O material ${material.code} está sem custo de referência cadastrado.`,
      source,
    )
  }

  return reply(
    'materials.cost',
    'answered',
    `${material.name} está a ${money} por ${material.unit_label}.`,
    source,
  )
}


/**
 * Pergunta de esclarecimento quando a busca devolve mais de um registro com a
 * mesma força — o assistente nunca escolhe no chute (achado A-07).
 */
export const buildSheetAmbiguousReply = (
  term: string,
  matches: SuperAgentSheetSummaryLike[],
): SuperAgentReply => {
  const shown = matches
    .slice(0, SUPER_AGENT_MAX_MATCHES)
    .map((match) => `${match.code} (${match.name})`)

  return reply(
    'sheets.cost',
    'needs_refinement',
    `Encontrei ${matches.length} fichas para "${term}": ${listCodes(shown)}. Qual delas você quer?`,
    `GET /technical-sheets?q=${term} · ${matches.length} resultado(s)`,
  )
}

export const buildMaterialAmbiguousReply = (
  term: string,
  matches: SuperAgentMaterialLike[],
): SuperAgentReply => {
  const shown = matches
    .slice(0, SUPER_AGENT_MAX_MATCHES)
    .map((match) => `${match.name} (${match.code})`)

  return reply(
    'materials.cost',
    'needs_refinement',
    `Encontrei ${matches.length} materiais com "${term}": ${listCodes(shown)}. Qual deles você quer?`,
    `GET /materials?search=${term} · ${matches.length} resultado(s)`,
  )
}

export const buildSheetNotFoundReply = (term: string): SuperAgentReply =>
  reply(
    'sheets.cost',
    'not_found',
    `Não encontrei ficha técnica para "${term}". Diga o código ou o nome do produto.`,
    `GET /technical-sheets?q=${term} · 0 resultado(s)`,
  )

/**
 * A busca não achou nada, mas o acervo tem fichas **parecidas** com o que foi
 * ditado: pergunta em vez de escolher no chute (A-07 segue valendo).
 */
export const buildSpokenReferenceAmbiguousReply = (
  term: string,
  matches: SuperAgentSheetSummaryLike[],
): SuperAgentReply => {
  const shown = matches
    .slice(0, SUPER_AGENT_MAX_MATCHES)
    .map((match) => `${match.code} (${match.name})`)

  return reply(
    'sheets.cost',
    'needs_refinement',
    `Não encontrei ficha para "${term}", e mais de uma do acervo poderia ser a certa: ` +
      `${listCodes(shown)}. Repita o código da que você quer.`,
    `GET /technical-sheets?q=${term} · 0 resultado(s) · ${matches.length} parecida(s) no acervo`,
  )
}

/**
 * Esclarecimento da **identificação incerta** (GRAF-IA-DEMO-04B §3).
 *
 * Sem evidência suficiente a resposta é uma pergunta: nenhum custo é calculado e
 * nenhuma ficha é escolhida. Quando a pista fundamentada existe (`mu` sugere o
 * LUM), ela é citada para a pessoa reconhecer o nome — e o pedido do código
 * completo fica explícito, porque o assistente não adivinha.
 */
export const buildSpokenUncertainReply = (
  term: string,
  alternatives: SuperAgentSheetSummaryLike[],
  reason: SuperAgentSpokenUncertainty,
  source: string | null = null,
): SuperAgentReply => {
  const shown = alternatives
    .slice(0, SUPER_AGENT_MAX_MATCHES)
    .map((match) => `${match.code} (${match.name})`)

  const opening =
    reason === 'short_term'
      ? `"${term}" é curto demais para eu saber qual ficha é.`
      : `Não tenho certeza de qual ficha é "${term}".`

  const hint =
    shown.length === 1
      ? ` Pelo que foi ditado, poderia ser ${shown[0]}.`
      : shown.length > 1
        ? ` As candidatas são ${listCodes(shown)}.`
        : ''

  return reply(
    'sheets.cost',
    'needs_refinement',
    `${opening}${hint} Repita o código completo ou o nome do produto — eu não calculo custo sem ter certeza da ficha.`,
    source,
  )
}

export const buildMaterialNotFoundReply = (term: string): SuperAgentReply =>
  reply(
    'materials.cost',
    'not_found',
    `Não encontrei material com "${term}". Diga o nome ou o código do material.`,
    `GET /materials?search=${term} · 0 resultado(s)`,
  )

/** Ficha sem versão ativa: o motor só calcula sobre a versão ativa (D-5). */
export const buildNoActiveVersionReply = (
  sheet: { id: number; code: string },
  versionsCount: number,
): SuperAgentReply =>
  reply(
    'sheets.cost',
    'needs_refinement',
    `A ficha ${sheet.code} não tem versão ativa, então não há custo para calcular. Ative uma versão e pergunte de novo.`,
    `ficha ${sheet.id} · ${versionsCount} versão(ões) · 0 com status "active"`,
  )

export const buildMissingTermReply = (intent: SuperAgentIntent): SuperAgentReply =>
  reply(
    intent,
    'needs_refinement',
    intent === 'materials.cost'
      ? 'Qual material você quer consultar? Diga o nome ou o código, como ACM.'
      : 'Qual ficha você quer consultar? Diga o código ou o nome do produto, como LUM.',
    null,
  )

export const buildQuantityOutOfRangeReply = (intent: SuperAgentIntent): SuperAgentReply =>
  reply(
    intent,
    'needs_refinement',
    `Consigo calcular de 1 a ${SUPER_AGENT_MAX_QUANTITY} lotes por pergunta. Quantos lotes você quer?`,
    null,
  )

/**
 * Traduz o erro de HTTP/serviço numa frase honesta. Nenhum caso inventa dado:
 * quando não é possível responder, o assistente diz o que aconteceu.
 */
export const describeSuperAgentError = (error: unknown): string => {
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  const code = (error as { code?: string } | null)?.code

  if (status === 401) return 'Sua sessão expirou. Entre novamente para eu consultar o sistema.'
  if (status === 403) return 'Seu perfil não tem permissão para consultar esse dado.'
  if (status === 404) return 'O registro não existe mais nesta empresa (a consulta respondeu 404).'
  if (status === 409) {
    return 'A ficha não tem versão ativa, então o custo não pode ser calculado. Ative uma versão e pergunte de novo.'
  }
  if (status === 422) {
    return 'O motor de custo recusou o cálculo: há pendência na ficha, como material sem custo. Resolva a pendência na ficha técnica.'
  }
  if (status === 429) return 'Muitas perguntas em pouco tempo. Aguarde alguns segundos e tente de novo.'
  if (typeof status === 'number' && status >= 500) {
    return `O servidor falhou ao responder (HTTP ${status}). Nada foi alterado.`
  }
  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT' || code === 'ECONNREFUSED') {
    return 'A consulta não completou. Verifique a conexão com o servidor e tente de novo.'
  }

  return 'Não consegui consultar o sistema agora. Verifique a conexão e tente de novo.'
}


/* -------------------------------------------------------------------------
 * Execução das intenções (Q1, Q2, Q4)
 * ---------------------------------------------------------------------- */

type SuperAgentLookup<T> = { candidates: T[]; term: string }

/**
 * Busca pelo termo completo e, se não houver resultado, pela palavra primária.
 *
 * Motivo: a fala chega com palavras extras ("placa ACM por favor"). Buscar
 * "ACM por favor" devolve zero; cair para "ACM" mantém a demo funcionando sem
 * inventar dado nenhum — a segunda consulta é feita na API, não no cliente.
 */
const lookupCandidates = async <T>(
  term: string,
  primary: string | null,
  search: (term: string) => Promise<{ data?: T[] } | null | undefined>,
): Promise<SuperAgentLookup<T>> => {
  const first = await search(term)
  const firstCandidates = Array.isArray(first?.data) ? first.data : []

  if (firstCandidates.length > 0 || !primary || primary === term) {
    return { candidates: firstCandidates, term }
  }

  const second = await search(primary)

  return { candidates: Array.isArray(second?.data) ? second.data : [], term: primary }
}

/** Q2 — resolve a ficha, exige versão ativa e consulta o motor de custo. */
const answerSheetCost = async (
  query: SuperAgentQuery,
  sheet: { id: number; code?: string | null },
  deps: SuperAgentDemoDeps,
  interpretation: { note: string; spoken: string; matchedCode: string } | null = null,
): Promise<SuperAgentReply> => {
  const detail = await deps.findSheet(sheet.id)
  const versions = Array.isArray(detail?.versions) ? detail.versions : []
  /** A versão ativa é resolvida por `status`, nunca por `current_version` (A-01). */
  const active = versions.find((version) => version.status === 'active') ?? null
  const code = detail?.code || sheet.code || ''

  if (!active) return buildNoActiveVersionReply({ id: sheet.id, code }, versions.length)

  const cost = await deps.sheetCost(sheet.id, active.id, String(query.quantity))
  const built = buildSheetCostReply({
    sheet: { id: sheet.id, code },
    versionId: active.id,
    quantityUnit: query.quantityUnit ?? 'lote',
    cost,
  })

  if (!interpretation) return built

  return {
    ...built,
    // A interpretação vem **antes** do número: quem ouve/ler sabe exatamente
    // qual ficha respondeu, mesmo que o microfone tenha errado o código.
    text: `${interpretation.note} ${built.text}`,
    speech: `${interpretation.note} ${built.speech}`,
    source: built.source
      ? `${built.source} · interpretação "${interpretation.spoken}" → ${interpretation.matchedCode}`
      : `interpretação "${interpretation.spoken}" → ${interpretation.matchedCode}`,
  }
}

/**
 * Acervo de fichas ativas usado só quando a busca devolveu **zero** resultado.
 *
 * É uma `GET` a mais na demonstração (nunca escrita) e a única forma de saber
 * que `lmu`/`mll` existem: o backend compara literalmente o termo ditado.
 */
const resolveSpokenSheetFromCatalog = async (
  term: string | null,
  deps: SuperAgentDemoDeps,
): Promise<SuperAgentSpokenResolution> => {
  if (!term) return resolveSpokenSheetReference(term, [])

  return resolveSpokenSheetReference(term, sheetItems(await deps.listActiveSheets()))
}

const runSheetCost = async (
  query: SuperAgentQuery,
  deps: SuperAgentDemoDeps,
): Promise<SuperAgentReply> => {
  if (!query.term) return buildMissingTermReply('sheets.cost')

  const lookup = await lookupCandidates(query.term, query.termPrimary, (term) =>
    deps.searchSheets(term),
  )

  /**
   * A busca da API é `LIKE %termo%` (`TechnicalSheetService::applySearch`):
   * devolver registro **não** é evidência. `q=mu` devolve a ficha do ACM porque
   * "comunicação" contém `mu` no meio da palavra — responder aí era o defeito da
   * GRAF-IA-DEMO-04B. Só identifica quem casa por código completo ou por palavra
   * inteira do código/nome; o resto cai na leitura tolerante do acervo.
   */
  const evidenced = lookup.candidates
    .map((sheet) => ({ sheet, evidence: scoreSheetTermEvidence(lookup.term, sheet) }))
    .filter((entry) => entry.evidence.decisive)
    .sort((left, right) => right.evidence.score - left.evidence.score)

  if (evidenced.length > 0) {
    const best = evidenced.filter((entry) => entry.evidence.score === evidenced[0].evidence.score)

    if (best.length === 1) return answerSheetCost(query, best[0].sheet, deps)

    /**
     * Ficha em rascunho não tem versão ativa, logo não tem custo: ela só entra na
     * pergunta quando é a **única** candidata empatada (aí a resposta honesta é
     * "não tem versão ativa", não "não encontrei").
     */
    const tied = best.map((entry) => entry.sheet)
    const activeTied = tied.filter((sheet) => (sheet.status ?? 'active') === 'active')

    return buildSheetAmbiguousReply(lookup.term, activeTied.length > 0 ? activeTied : tied)
  }

  const resolution = await resolveSpokenSheetFromCatalog(lookup.term, deps)

  if (resolution.confidence === 'uncertain') {
    if (resolution.alternatives.length > 1) {
      return buildSpokenReferenceAmbiguousReply(lookup.term, resolution.alternatives)
    }

    const source =
      `GET /technical-sheets?q=${lookup.term} · ${lookup.candidates.length} resultado(s) · ` +
      `identificação incerta (${resolution.uncertain ?? 'short_term'})`

    return buildSpokenUncertainReply(
      lookup.term,
      resolution.alternatives,
      resolution.uncertain ?? 'short_term',
      source,
    )
  }

  if (!resolution.sheet) return buildSheetNotFoundReply(lookup.term)

  return answerSheetCost(
    query,
    resolution.sheet,
    deps,
    resolution.confidence === 'interpretation' && resolution.note
      ? {
          note: resolution.note,
          spoken: resolution.spoken ?? lookup.term,
          matchedCode: resolution.sheet.code,
        }
      : null,
  )
}

/** Q4 — resolve o material e responde o custo de referência. */
const runMaterialCost = async (
  query: SuperAgentQuery,
  deps: SuperAgentDemoDeps,
): Promise<SuperAgentReply> => {
  if (!query.term) return buildMissingTermReply('materials.cost')

  const lookup = await lookupCandidates(query.term, query.termPrimary, (term) =>
    deps.searchMaterials(term),
  )

  if (lookup.candidates.length === 0) return buildMaterialNotFoundReply(query.term)

  const ranked = rankSuperAgentCandidates(lookup.candidates, lookup.term, (material) => ({
    code: material.code,
    name: material.name,
    extras: [],
  }))

  const match = pickUnambiguousSuperAgentMatch(ranked)

  if (!match) {
    const matches = ranked.length > 0 ? ranked.map((entry) => entry.item) : lookup.candidates

    return buildMaterialAmbiguousReply(lookup.term, matches)
  }

  return buildMaterialCostReply(match)
}

/**
 * Ponto de entrada do assistente: pergunta em texto → intenção → consulta real
 * → resposta com origem. Nunca lança: erro de API vira frase de erro.
 */
export const runSuperAgentQuestion = async (
  text: string,
  deps: SuperAgentDemoDeps,
): Promise<SuperAgentReply> => {
  const query = resolveSuperAgentQuery(text)

  if (query.intent === 'unknown') {
    return reply('unknown', 'unsupported', SUPER_AGENT_OUT_OF_SCOPE_MESSAGE, null)
  }

  if (query.quantityOutOfRange) {
    return buildQuantityOutOfRangeReply(query.intent)
  }

  try {
    if (query.intent === 'sheets.list') {
      return buildSheetListReply(await deps.listActiveSheets())
    }

    if (query.intent === 'materials.cost') {
      return await runMaterialCost(query, deps)
    }

    return await runSheetCost(query, deps)
  } catch (error) {
    return reply(query.intent, 'error', describeSuperAgentError(error), null)
  }
}

