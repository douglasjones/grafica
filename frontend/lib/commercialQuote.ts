/**
 * SPEC GRAF-COM-B2-ORC-02 — núcleo **puro** da tela de orçamento comercial.
 *
 * Espelha exclusivamente o contrato `GRAF-COM-B2-ORC-01`:
 *
 * | Rota | Operação | Resposta |
 * | --- | --- | --- |
 * | `POST /api/v1/commercial/quotes` | abre o rascunho | `201 {data, message}` |
 * | `GET /api/v1/commercial/quotes/{id}` | lê o rascunho e as linhas | `200 {data}` |
 * | `POST /api/v1/commercial/quotes/{id}/items` | inclui a linha | `201 {data:{quote,item},message}` |
 *
 * Nada aqui calcula preço, markup ou total: os valores são lidos do envelope e
 * apenas **formatados** para pt-BR. Este arquivo não importa React nem os
 * serviços (por isso roda em `node --test`), e é a única fonte de regra de
 * formulário da tela: validação de quantidade espelhando o `Request`, leitura do
 * `200`/`201`/`403`/`404`/`409`/`422` e vocabulário pt-BR.
 *
 * O **custo** da linha não vem do ORC-01 (a linha publica `cost_hash`, não o
 * valor): a tela lê o snapshot congelado já existente em
 * `GET /api/v1/commercial/cost-snapshots/{id}`, apontado por
 * `quote_item_cost_snapshot_id`. Nenhuma fórmula é aplicada — o valor exibido é
 * `result.totals` do envelope do motor, como veio.
 */

/* ---------------------------------------------------------------------------
 * Tipos do contrato (`QuotePresenter::toArray` / `itemToArray`)
 * ------------------------------------------------------------------------ */

/** Linha com os valores **congelados** (`QuotePresenter::itemToArray`). */
export interface CommercialQuoteItem {
  id: number
  catalog_item_id: number
  quote_item_configuration_id: number
  quote_item_cost_snapshot_id: number
  quote_item_price_snapshot_id: number
  /** Escala do snapshot de custo (`decimal(12,4)`), como string. */
  quantity: string | null
  /**
   * Medida **efetiva** da linha, publicada a partir do snapshot de custo
   * (`cost_snapshot.measures`) — a que o motor realmente usou, não a coluna
   * `quote_items.width_m` (declaração). `null` = a composição não tem medida.
   */
  width_m: string | null
  height_m: string | null
  /** Área derivada pelo motor (`decimal(10,4)`) — só leitura, nunca recalculada. */
  area_m2: string | null
  /**
   * De onde veio a geometria: `line` (declarada no item), `configuration`
   * (herdada da configuração) ou `none`. Snapshots anteriores ao Pacote 1A não
   * gravavam `source` e o apresentador devolve `configuration` — a tela repete o
   * que veio, sem inferir procedência do valor.
   */
  measure_source: string | null
  cost_hash: string | null
  price_hash: string | null
  pricing_policy_version_id: number | null
  markup_percent: string | null
  markup_source: string | null
  total_price: string | null
  unit_price: string | null
  commercial_unit_price: string | null
  /**
   * `D-AUD-11` — quando o custo foi congelado e quando custo/preço foram
   * calculados, como o servidor publicou (ISO). A tela só formata: sem elas um
   * rascunho antigo exibe preço sobre custo velho com a mesma aparência de um
   * cálculo de hoje.
   */
  cost_created_at: string | null
  cost_calculated_at: string | null
  price_calculated_at: string | null
}

/** Cabeçalho com as linhas (`QuotePresenter::toArray`). */
export interface CommercialQuote {
  id: number
  customer_id: number | null
  status: string
  currency: string
  subtotal: string
  total: string
  created_at: string | null
  updated_at: string | null
  items: CommercialQuoteItem[]
}

/**
 * Chaves aceitas por `POST /quotes/{id}/items` e pela prévia.
 *
 * As quatro originais mais a **medida da linha** (Task 5 / Pacote 1A), que é
 * opcional e só existe **em par**: `StoreQuoteItemRequest` recusa largura sem
 * altura (`required_with`) porque a medida declarada vale para o item inteiro.
 */
export interface CommercialQuoteItemPayload {
  quote_item_configuration_id: number
  catalog_item_id: number
  quantity: string
  pricing_policy_version_id?: number
  width_m?: string
  height_m?: string
}

/** Medida declarada na linha, já normalizada para o contrato. */
export interface QuoteMeasureInput {
  width: string
  height: string
}


/**
 * Resumo da **listagem** (`QuotePresenter::toSummaryArray`).
 *
 * Não traz linhas: a grade lista cabeçalhos e o detalhe é carregado só ao
 * "Continuar". `customer_name` é `null` quando não há cliente vinculado.
 */
export interface CommercialQuoteSummary {
  id: number
  customer_id: number | null
  customer_name: string | null
  status: string
  currency: string
  item_count: number
  subtotal: string
  total: string
  created_at: string | null
  updated_at: string | null
}

export interface CommercialQuoteListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
}

export interface CommercialQuoteListResult {
  data: CommercialQuoteSummary[]
  meta: CommercialQuoteListMeta
}

/** Bloqueio do motor de custo, como o envelope publica (§5.4). */
export interface CommercialQuoteBlocker {
  code: string
  message: string
  path: string
}

/** `cost` da **prévia** (`POST /quotes/preview`) — nada é congelado. */
export interface CommercialQuotePreviewCost {
  ready: boolean
  status: string
  blockers: CommercialQuoteBlocker[]
  total: string | null
  unit_cost: string | null
  calculated_at: string | null
}

/**
 * `price` da prévia. `price` é `null` quando o custo está bloqueado; os campos
 * espelham `PriceResult` **sem** `price_hash`/`policy_hash`: hash é prova de
 * registro e a prévia não é registro.
 */
export interface CommercialQuotePreviewPrice {
  pricing_policy_version_id: number
  pricing_policy_version: number | null
  markup_percent: string | null
  markup_source: string | null
  total_price: string | null
  unit_price: string | null
  commercial_unit_price: string | null
  base_quantity: string | null
  base_unit: string | null
  commercial_factor: string | null
  currency: string | null
}

/** Envelope de `POST /quotes/preview` (`QuoteItemPreviewService`). */
export interface CommercialQuotePreview {
  configuration_id: number
  catalog_item_id: number
  technical_sheet_id: number | null
  technical_sheet_version_id: number | null
  quantity: string | null
  persisted: boolean
  cost: CommercialQuotePreviewCost
  price: CommercialQuotePreviewPrice | null
}

/** Custo lido do snapshot congelado — só os dois totais de §3.9. */
export interface CommercialQuoteCost {
  /** `result.totals.total` — custo do lote informado. */
  total: string | null
  /** `result.totals.unit_cost` — custo por unidade. */
  unit_cost: string | null
}

/** Falha HTTP lida do envelope (§11.3): a causa não é traduzida. */
export interface QuoteErrorInfo {
  status: number | null
  code: string | null
  message: string
  /** Campos ancorados em `errors.<campo>`. */
  errorFields: string[]
  isForbidden: boolean
  isNotFound: boolean
  isConflict: boolean
  isValidation: boolean
}

/* ---------------------------------------------------------------------------
 * Leitura dos envelopes
 * ------------------------------------------------------------------------ */

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null

const asString = (value: unknown): string | null =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null

const asNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value

  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value)
  }

  return null
}

const positiveId = (value: unknown): number | null => {
  const parsed = asNumber(value)

  return parsed !== null && Number.isInteger(parsed) && parsed > 0 ? parsed : null
}

/**
 * Um item do envelope, ou `null` quando o registro não é identificável.
 *
 * Os ids que a tela usa para agir (`catalog_item_id`,
 * `quote_item_configuration_id`, `quote_item_cost_snapshot_id`) são
 * obrigatórios: sem eles a linha não é exibível como dado do contrato.
 */
export const readCommercialQuoteItem = (payload: unknown): CommercialQuoteItem | null => {
  const record = asRecord(payload)

  if (record === null) return null

  const id = positiveId(record.id)
  const catalogItemId = positiveId(record.catalog_item_id)
  const configurationId = positiveId(record.quote_item_configuration_id)
  const costSnapshotId = positiveId(record.quote_item_cost_snapshot_id)
  const priceSnapshotId = positiveId(record.quote_item_price_snapshot_id)

  if (
    id === null ||
    catalogItemId === null ||
    configurationId === null ||
    costSnapshotId === null ||
    priceSnapshotId === null
  ) {
    return null
  }

  return {
    id,
    catalog_item_id: catalogItemId,
    quote_item_configuration_id: configurationId,
    quote_item_cost_snapshot_id: costSnapshotId,
    quote_item_price_snapshot_id: priceSnapshotId,
    quantity: asString(record.quantity),
    width_m: asString(record.width_m),
    height_m: asString(record.height_m),
    area_m2: asString(record.area_m2),
    // O apresentador já resolve o legado (`configuration`); repetir o padrão aqui
    // só cobre envelope sem a chave, sem inventar procedência nova.
    measure_source: asString(record.measure_source) ?? QUOTE_MEASURE_SOURCE_CONFIGURATION,
    cost_hash: asString(record.cost_hash),
    price_hash: asString(record.price_hash),
    pricing_policy_version_id: positiveId(record.pricing_policy_version_id),
    markup_percent: asString(record.markup_percent),
    markup_source: asString(record.markup_source),
    total_price: asString(record.total_price),
    unit_price: asString(record.unit_price),
    commercial_unit_price: asString(record.commercial_unit_price),
    cost_created_at: asString(record.cost_created_at),
    cost_calculated_at: asString(record.cost_calculated_at),
    price_calculated_at: asString(record.price_calculated_at),
  }
}

/**
 * O orçamento, ou `null` quando o envelope não traz um registro identificável.
 *
 * `status` e `currency` vêm do servidor como estão: a tela não presume `draft`
 * nem `BRL` — ela exibe o que a API publicou (esta etapa só produz esses dois
 * valores, mas quem afirma isso é o backend).
 */
export const readCommercialQuote = (payload: unknown): CommercialQuote | null => {
  const record = asRecord(payload)

  if (record === null) return null

  const id = positiveId(record.id)
  const status = asString(record.status)
  const currency = asString(record.currency)

  if (id === null || status === null || currency === null) return null

  const items = Array.isArray(record.items)
    ? record.items.reduce<CommercialQuoteItem[]>((rows, entry) => {
        const item = readCommercialQuoteItem(entry)

        if (item !== null) rows.push(item)

        return rows
      }, [])
    : []

  return {
    id,
    customer_id: positiveId(record.customer_id),
    status,
    currency,
    subtotal: asString(record.subtotal) ?? '0.00',
    total: asString(record.total) ?? '0.00',
    created_at: asString(record.created_at),
    updated_at: asString(record.updated_at),
    items,
  }
}

/**
 * `201` de `POST /quotes/{id}/items`: **dois** recursos (`quote` + `item`).
 *
 * Exige os dois — devolver só o orçamento deixaria a tela sem a linha recém
 * criada, e devolver só a linha não atualizaria os totais do cabeçalho.
 */
export const readCommercialQuoteItemWrite = (
  payload: unknown,
): { quote: CommercialQuote; item: CommercialQuoteItem } | null => {
  const record = asRecord(payload)

  if (record === null) return null

  const quote = readCommercialQuote(record.quote)
  const item = readCommercialQuoteItem(record.item)

  if (quote === null || item === null) return null

  return { quote, item }
}

/**
 * Resumo da listagem, ou `null` quando o registro não é identificável.
 *
 * `item_count` e o dinheiro vêm do servidor como estão; um envelope sem eles
 * não vira `0` silencioso — a linha é descartada da grade.
 */
export const readCommercialQuoteSummary = (payload: unknown): CommercialQuoteSummary | null => {
  const record = asRecord(payload)

  if (record === null) return null

  const id = positiveId(record.id)
  const status = asString(record.status)
  const currency = asString(record.currency)
  const itemCount = asNumber(record.item_count)

  if (id === null || status === null || currency === null || itemCount === null) return null

  return {
    id,
    customer_id: positiveId(record.customer_id),
    customer_name: asString(record.customer_name),
    status,
    currency,
    item_count: itemCount,
    subtotal: asString(record.subtotal) ?? '0.00',
    total: asString(record.total) ?? '0.00',
    created_at: asString(record.created_at),
    updated_at: asString(record.updated_at),
  }
}

/** `GET /quotes` — `{ data: resumos, meta }`. */
export const readCommercialQuoteList = (payload: unknown): CommercialQuoteListResult => {
  const record = asRecord(payload)
  const rows = Array.isArray(record?.data)
    ? record.data.reduce<CommercialQuoteSummary[]>((list, entry) => {
        const summary = readCommercialQuoteSummary(entry)

        if (summary !== null) list.push(summary)

        return list
      }, [])
    : []

  const meta = asRecord(record?.meta)

  return {
    data: rows,
    meta: {
      current_page: asNumber(meta?.current_page) ?? 1,
      per_page: asNumber(meta?.per_page) ?? rows.length,
      total: asNumber(meta?.total) ?? rows.length,
      last_page: asNumber(meta?.last_page) ?? 1,
    },
  }
}

/**
 * `POST /quotes/preview` — custo e preço **sem** gravação.
 *
 * `price` é lido como está: `null` quando o custo está bloqueado. A tela nunca
 * deriva preço de `cost` — se o servidor não formou preço, não há preço a
 * mostrar.
 */
export const readCommercialQuotePreview = (payload: unknown): CommercialQuotePreview | null => {
  const record = asRecord(payload)
  const cost = asRecord(record?.cost)

  if (record === null || cost === null) return null

  const configurationId = positiveId(record.configuration_id)
  const catalogItemId = positiveId(record.catalog_item_id)

  if (configurationId === null || catalogItemId === null) return null

  const blockers = Array.isArray(cost.blockers)
    ? cost.blockers.reduce<CommercialQuoteBlocker[]>((list, entry) => {
        const blocker = asRecord(entry)
        const code = asString(blocker?.code)
        const message = asString(blocker?.message)

        if (code !== null && message !== null) {
          list.push({ code, message, path: asString(blocker?.path) ?? '' })
        }

        return list
      }, [])
    : []

  const price = asRecord(record.price)

  return {
    configuration_id: configurationId,
    catalog_item_id: catalogItemId,
    technical_sheet_id: positiveId(record.technical_sheet_id),
    technical_sheet_version_id: positiveId(record.technical_sheet_version_id),
    quantity: asString(record.quantity),
    persisted: record.persisted === true,
    cost: {
      ready: cost.ready === true,
      status: asString(cost.status) ?? '',
      blockers,
      total: asString(cost.total),
      unit_cost: asString(cost.unit_cost),
      calculated_at: asString(cost.calculated_at),
    },
    price:
      price === null
        ? null
        : {
            pricing_policy_version_id: positiveId(price.pricing_policy_version_id) ?? 0,
            pricing_policy_version: asNumber(price.pricing_policy_version),
            markup_percent: asString(price.markup_percent),
            markup_source: asString(price.markup_source),
            total_price: asString(price.total_price),
            unit_price: asString(price.unit_price),
            commercial_unit_price: asString(price.commercial_unit_price),
            base_quantity: asString(price.base_quantity),
            base_unit: asString(price.base_unit),
            commercial_factor: asString(price.commercial_factor),
            currency: asString(price.currency),
          },
  }
}

/**
 * `DELETE /quotes/{id}/items/{item}` — `{ quote, removed_item_id }`.
 *
 * O cabeçalho que volta é o **recalculado pelo servidor**: a tela adota os
 * totais em vez de subtrair por conta própria.
 */
export const readCommercialQuoteItemRemoval = (
  payload: unknown,
): { quote: CommercialQuote; removed_item_id: number } | null => {
  const record = asRecord(payload)

  if (record === null) return null

  const quote = readCommercialQuote(record.quote)
  const removedId = positiveId(record.removed_item_id)

  if (quote === null || removedId === null) return null

  return { quote, removed_item_id: removedId }
}

/**
 * `result.totals` do snapshot (envelope do motor, §3.9) — só os dois totais.
 *
 * Snapshot com `result` nulo (bloqueio de custo D-2) devolve os dois campos em
 * `null`: a tela mostra `—` em vez de inventar zero.
 */
export const readQuoteCost = (payload: unknown): CommercialQuoteCost => {
  const record = asRecord(payload)
  const result = asRecord(record?.result)
  const totals = asRecord(result?.totals)

  return {
    total: asString(totals?.total),
    unit_cost: asString(totals?.unit_cost),
  }
}

/* ---------------------------------------------------------------------------
 * Formatação pt-BR (apresentação, nunca recálculo)
 * ------------------------------------------------------------------------ */

/** Valor ausente ou ilegível — nunca `0`. */
export const QUOTE_EMPTY_VALUE = '—'

const decimalFormatter = (minimumFractionDigits: number, maximumFractionDigits: number) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits, maximumFractionDigits })

const formatDecimal = (
  value: string | number | null | undefined,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
): string => {
  if (value === null || value === undefined || value === '') return QUOTE_EMPTY_VALUE

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return String(value)

  return decimalFormatter(minimumFractionDigits, maximumFractionDigits).format(parsed)
}

/** Dinheiro de 2 casas (`total_price`, `subtotal`, `total`). */
export const formatQuoteMoney = (value: string | number | null | undefined): string => {
  const formatted = formatDecimal(value, 2, 2)

  return formatted === QUOTE_EMPTY_VALUE ? formatted : `R$ ${formatted}`
}

/**
 * Preço unitário com a escala do contrato (`decimal(16,6)`): não é arredondado
 * para 2 casas, porque o valor publicado é o que vale.
 */
export const formatQuoteUnitPrice = (value: string | number | null | undefined): string => {
  const formatted = formatDecimal(value, 2, 6)

  return formatted === QUOTE_EMPTY_VALUE ? formatted : `R$ ${formatted}`
}

/** Markup publicado (`decimal(9,4)`) em percentual legível: `12.5000` → `12,5%`. */
export const formatQuoteMarkup = (value: string | number | null | undefined): string => {
  const formatted = formatDecimal(value, 0, 4)

  return formatted === QUOTE_EMPTY_VALUE ? formatted : `${formatted}%`
}

/** Quantidade na escala do snapshot (`decimal(12,4)`): `1000.0000` → `1.000`. */
export const formatQuoteQuantity = (value: string | number | null | undefined): string =>
  formatDecimal(value, 0, 4)

/**
 * Medida em metros (`decimal(10,4)`) sem zero à direita:
 * `0.9000` → `0,9`. Nada é arredondado — a escala do contrato é 4 casas.
 */
export const formatQuoteMeasure = (value: string | number | null | undefined): string =>
  formatDecimal(value, 0, 4)

/** Área derivada pelo motor (`decimal(10,4)`), com a unidade. */
export const quoteMeasureAreaLabel = (area: string | null | undefined): string => {
  const formatted = formatQuoteMeasure(area)

  return formatted === QUOTE_EMPTY_VALUE ? formatted : `${formatted} m²`
}

/**
 * Procedência da geometria, como o snapshot gravou.
 *
 * `line`/`configuration`/`none` são os três valores do resolvedor do servidor
 * (`QuoteItemMeasureResolver::SOURCE_*`); qualquer outro vem **cru**, porque
 * adivinhar de onde veio a medida é exatamente o que a tela não pode fazer.
 */
export const quoteMeasureSourceLabel = (source: string | null | undefined): string => {
  if (source === null || source === undefined || source === '') return QUOTE_EMPTY_VALUE

  if (source === QUOTE_MEASURE_SOURCE_LINE) return QUOTE_MEASURE_LINE_LABEL
  if (source === QUOTE_MEASURE_SOURCE_CONFIGURATION) return QUOTE_MEASURE_CONFIGURATION_LABEL
  if (source === QUOTE_MEASURE_SOURCE_NONE) return QUOTE_MEASURE_NONE_LABEL

  return source
}

/**
 * O que a configuração escolhida traz de medida — texto de referência do
 * formulário, para o operador decidir se declara uma medida na linha.
 *
 * Não é decoração: quando a configuração **não** tem o par completo, a área não
 * é calculada, e a inclusão só passa se a linha declarar a sua — mas **apenas**
 * quando o custo do item depende de área (`requireArea()` só roda para regra com
 * `measure_field`). Por isso os textos de ausência são condicionais: dizem o
 * risco e o código do `422`, sem afirmar uma recusa que a tela não pode prever.
 *
 * Três estados, distinguidos como o servidor os distingue:
 *
 * - par ausente (`width_m` **e** `height_m` nulos) → `REFERENCE_NONE`;
 * - par incompleto (uma das duas) → `REFERENCE_PARTIAL`, nomeando o que falta;
 * - par completo → `REFERENCE_WITH`/`REFERENCE_WITH_AREA`.
 */
export const quoteConfigurationMeasureReference = (
  configuration: {
    id: number
    width_m: string | null
    height_m: string | null
    area_m2: string | null
  } | null,
): string => {
  if (configuration === null) return QUOTE_ITEM_MEASURE_REFERENCE_EMPTY

  const hasWidth = configuration.width_m !== null && configuration.width_m !== ''
  const hasHeight = configuration.height_m !== null && configuration.height_m !== ''

  if (!hasWidth && !hasHeight) {
    return QUOTE_ITEM_MEASURE_REFERENCE_NONE.replace('{id}', String(configuration.id))
  }

  // Medida meio publicada não é geometria: `area_m2` é `null` e a frase precisa
  // dizer **qual** dimensão falta, em vez de repetir "não tem medida".
  if (!hasWidth || !hasHeight) {
    const missing = hasWidth ? QUOTE_MEASURE_HEIGHT_FIELD_LABEL : QUOTE_MEASURE_WIDTH_FIELD_LABEL
    const informed = hasWidth ? QUOTE_MEASURE_WIDTH_FIELD_LABEL : QUOTE_MEASURE_HEIGHT_FIELD_LABEL

    return QUOTE_ITEM_MEASURE_REFERENCE_PARTIAL.replace('{id}', String(configuration.id))
      .replace('{informed}', informed)
      .replace('{missing}', missing)
  }

  const measure = `${formatQuoteMeasure(configuration.width_m)} × ${formatQuoteMeasure(configuration.height_m)} m`
  const area = quoteMeasureAreaLabel(configuration.area_m2)

  return area === QUOTE_EMPTY_VALUE
    ? QUOTE_ITEM_MEASURE_REFERENCE_WITH.replace('{id}', String(configuration.id)).replace(
        '{measure}',
        measure,
      )
    : QUOTE_ITEM_MEASURE_REFERENCE_WITH_AREA.replace('{id}', String(configuration.id))
        .replace('{measure}', measure)
        .replace('{area}', area)
}

/**
 * `0,9 × 0,5 m` — a medida **efetiva** publicada pela linha.
 *
 * Sem as duas dimensões não há medida a mostrar (`Sem medida`), e a tela não
 * completa a que falta com traço: medida meio publicada não é geometria.
 */
export const quoteMeasureLabel = (item: {
  width_m: string | null
  height_m: string | null
}): string => {
  if (item.width_m === null || item.height_m === null) return QUOTE_MEASURE_ABSENT

  return `${formatQuoteMeasure(item.width_m)} × ${formatQuoteMeasure(item.height_m)} m`
}

/** `created_at`/`updated_at` (ISO) → data/hora local pt-BR. */
export const formatQuoteInstant = (value: string | null | undefined): string => {
  if (!value) return QUOTE_EMPTY_VALUE

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) return QUOTE_EMPTY_VALUE

  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(parsed)
}

/** Data (sem hora) do congelamento — `D-AUD-11`. */
export const formatQuoteDate = (value: string | null | undefined): string => {
  if (!value) return QUOTE_EMPTY_VALUE

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) return QUOTE_EMPTY_VALUE

  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(parsed)
}

/**
 * Rótulo de situação. `draft` e `discarded` são os estados desta fase; qualquer
 * outro valor vem **cru** — a tela não inventa nome para estado que o backend
 * não publica.
 */
export const quoteStatusLabel = (status: string | null | undefined): string => {
  if (status === null || status === undefined || status === '') return QUOTE_EMPTY_VALUE

  if (status === QUOTE_STATUS_DRAFT) return QUOTE_STATUS_DRAFT_LABEL
  if (status === QUOTE_STATUS_DISCARDED) return QUOTE_STATUS_DISCARDED_LABEL

  return status
}

/**
 * Origem do markup aplicado (`PriceResult::markupSource`), sem inferência.
 *
 * `item_override` e `policy_default` são os dois valores do motor; qualquer
 * outro vem cru, porque adivinhar a origem é justamente o que a tela não pode
 * fazer (`P-UX-2`).
 */
export const markupSourceLabel = (source: string | null | undefined): string => {
  if (source === null || source === undefined || source === '') return QUOTE_EMPTY_VALUE

  if (source === 'item_override') return QUOTE_MARKUP_SOURCE_ITEM
  if (source === 'policy_default') return QUOTE_MARKUP_SOURCE_POLICY

  return source
}

/* ---------------------------------------------------------------------------
 * Validação de formulário (espelho do `Request`)
 * ------------------------------------------------------------------------ */

/**
 * Espelho de `StoreQuoteItemRequest`: `^\d{1,10}(\.\d{1,4})?$` e `gt:0`.
 *
 * Sem isso a tela mandaria um corpo que a camada 1 recusa — e a mensagem viria
 * depois de uma requisição perdida.
 */
export const QUOTE_QUANTITY_PATTERN = /^\d{1,10}(\.\d{1,4})?$/

export interface QuoteQuantityResult {
  value: string | null
  error: string | null
}

/**
 * Normaliza a vírgula do teclado pt-BR e valida antes de chamar a API.
 *
 * As mensagens repetem as regras do `Request` (`required`, `regex`, `gt`), para
 * a tela não inventar texto próprio para a mesma regra.
 */
export const quoteQuantityFromInput = (input: string): QuoteQuantityResult => {
  const trimmed = String(input ?? '').trim()

  if (trimmed === '') {
    return { value: null, error: QUOTE_ITEM_QUANTITY_REQUIRED }
  }

  const normalized = trimmed.replace(/\s+/g, '').replace(',', '.')

  if (!QUOTE_QUANTITY_PATTERN.test(normalized)) {
    return { value: null, error: QUOTE_ITEM_QUANTITY_INVALID }
  }

  if (Number(normalized) <= 0) {
    return { value: null, error: QUOTE_ITEM_QUANTITY_ZERO }
  }

  return { value: normalized, error: null }
}

/**
 * Espelho de `StoreQuoteItemRequest::MEASURE_PATTERN`: até 6 dígitos inteiros e
 * até 4 casas, sem separador de milhar e sem notação científica.
 *
 * É o mesmo vocabulário da medida da configuração — depois de resolvidas, as
 * duas medidas são indistinguíveis no snapshot.
 */
export const QUOTE_MEASURE_PATTERN = /^\d{1,6}(\.\d{1,4})?$/

const padMeasure = (raw: string, scale: number): string => {
  const [integer, fraction = ''] = raw.split('.')

  return fraction.length >= scale ? raw : `${integer}.${fraction.padEnd(scale, '0')}`
}

const isEmptyMeasure = (candidate: string): boolean => /^0(\.0+)?$/.test(candidate)

export interface QuoteMeasureResult {
  /** Largura normalizada (`null` quando a linha não declara medida). */
  width: string | null
  /** Altura normalizada (`null` quando a linha não declara medida). */
  height: string | null
  /** Uma mensagem para o par — a medida vale para o item inteiro. */
  error: string | null
}

/**
 * Medida **declarada na linha** (`width_m`/`height_m`), espelhando o `Request`.
 *
 * As duas chaves são **ambas ou nenhuma**: o servidor recusa o par incompleto
 * (`required_with`) porque uma medida meio declarada, meio herdada, tiraria da
 * área derivada uma origem única. Campo vazio nas duas é o caso legítimo de
 * **não declarar** — a linha herda a configuração (ou fica sem medida).
 *
 * A vírgula do teclado pt-BR é normalizada e o valor é completado em 4 casas,
 * como a tela da configuração faz: o que sai daqui é o que o servidor congela.
 */
export const quoteMeasureFromInput = (
  widthInput: string,
  heightInput: string,
): QuoteMeasureResult => {
  const width = String(widthInput ?? '').trim().replace(/\s+/g, '').replace(',', '.')
  const height = String(heightInput ?? '').trim().replace(/\s+/g, '').replace(',', '.')

  if (width === '' && height === '') {
    return { width: null, height: null, error: null }
  }

  if (width === '' || height === '') {
    return { width: null, height: null, error: QUOTE_MEASURE_PAIR_REQUIRED }
  }

  if (!QUOTE_MEASURE_PATTERN.test(width) || !QUOTE_MEASURE_PATTERN.test(height)) {
    return { width: null, height: null, error: QUOTE_MEASURE_INVALID }
  }

  if (isEmptyMeasure(width) || isEmptyMeasure(height)) {
    return { width: null, height: null, error: QUOTE_MEASURE_ZERO }
  }

  return { width: padMeasure(width, 4), height: padMeasure(height, 4), error: null }
}

/** Identificação interna de consulta: inteiro positivo. */
export const parseQuoteIdInput = (input: string): { value: number | null; error: string | null } => {
  const trimmed = String(input ?? '').trim()

  if (trimmed === '') {
    return { value: null, error: QUOTE_LOOKUP_REQUIRED }
  }

  if (!/^\d{1,10}$/.test(trimmed) || Number(trimmed) <= 0) {
    return { value: null, error: QUOTE_LOOKUP_INVALID }
  }

  return { value: Number(trimmed), error: null }
}

/**
 * Corpo de `POST /quotes/{id}/items` — **exatamente** as chaves aceitas.
 *
 * `pricing_policy_version_id` só entra quando escolhida: mandar `null` explícito
 * seria enviar um campo que o contrato trata como ausente, e a política é
 * obrigatória de fato na precificação (`422 pricing.policy_missing`).
 *
 * A medida entra **em par ou não entra** (`StoreQuoteItemRequest`: `required_with`
 * nas duas chaves). Linha sem medida declarada não envia nenhuma das duas: a
 * herança da configuração é resolvida no servidor, não aqui.
 */
export const buildQuoteItemPayload = (params: {
  configurationId: number
  catalogItemId: number
  quantity: string
  pricingPolicyVersionId: number | null
  measures?: QuoteMeasureInput | null
}): CommercialQuoteItemPayload => {
  const payload: CommercialQuoteItemPayload = {
    quote_item_configuration_id: params.configurationId,
    catalog_item_id: params.catalogItemId,
    quantity: params.quantity,
  }

  if (params.pricingPolicyVersionId !== null) {
    payload.pricing_policy_version_id = params.pricingPolicyVersionId
  }

  if (params.measures !== null && params.measures !== undefined) {
    payload.width_m = params.measures.width
    payload.height_m = params.measures.height
  }

  return payload
}

/* ---------------------------------------------------------------------------
 * Leitura do erro HTTP
 * ------------------------------------------------------------------------ */

/**
 * Lê `status`, `code`, `message` e `errors.<campo>` do envelope de erro.
 *
 * `409` aqui é `quote.not_draft` (o rascunho deixou de aceitar itens) e `422`
 * cobre `quote.*`, `pricing.*` e os campos de configuração. A tela não traduz
 * causa: mostra a mensagem do servidor e o `code` quando existir.
 */
export const describeQuoteError = (error: unknown, fallback: string): QuoteErrorInfo => {
  const response = asRecord(asRecord(error)?.response)
  const data = asRecord(response?.data)
  const status = asNumber(response?.status)
  const code = asString(data?.code)
  const message = asString(data?.message)
  const errors = asRecord(data?.errors)

  return {
    status,
    code,
    message: message !== null && message.trim() !== '' ? message : fallback,
    errorFields: errors === null ? [] : Object.keys(errors),
    isForbidden: status === 403,
    isNotFound: status === 404,
    isConflict: status === 409,
    isValidation: status === 422,
  }
}

/* ---------------------------------------------------------------------------
 * Vocabulário da tela
 * ------------------------------------------------------------------------ */

export const QUOTE_BREADCRUMB = 'Comercial / Orçamentos'

export const QUOTE_PAGE_TITLE = 'Orçamentos'

export const QUOTE_PAGE_SUBTITLE =
  'Inclua os produtos e acompanhe o total do orçamento enquanto monta.'

/** Ato principal da tela: abre um orçamento novo direto no formulário. */
export const QUOTE_NEW_LABEL = 'Novo orçamento'

/** Volta do formulário para a lista; o orçamento aberto continua na lista. */
export const QUOTE_EDITOR_BACK_LABEL = 'Voltar para a lista'

/** Estado do orçamento em elaboração (`Quote::STATUSES`). */
export const QUOTE_STATUS_DRAFT_LABEL = 'Em elaboração'

/**
 * Valores de `status` que o orçamento publica (`Quote::STATUSES`).
 *
 * A tela compara com a constante em vez de repetir o literal: estado novo no
 * backend aparece como valor cru na grade, sem a tela fingir que conhece.
 */
export const QUOTE_STATUS_DRAFT = 'draft'
export const QUOTE_STATUS_DISCARDED = 'discarded'

export const QUOTE_DRAFT_NOTE =
  'Inclua os produtos abaixo: o total é recalculado a cada item incluído.'

export const QUOTE_LOADING_DESCRIPTION = 'Carregando o orçamento e os itens.'

export const QUOTE_RETRY_LABEL = 'Tentar novamente'

export const QUOTE_DISMISS_LABEL = 'Ocultar aviso'

export const QUOTE_RESTRICTED_TITLE = 'Acesso restrito a orçamentos'

export const QUOTE_RESTRICTED_TEXT =
  'Seu perfil não tem permissão de orçamento comercial nesta empresa.'

export const QUOTE_RESTRICTED_OWNER = 'Fale com o gestor para solicitar a liberação do escopo.'

export const QUOTE_RESTRICTED_HELP =
  'Nenhum orçamento é exibido enquanto a permissão não existir.'

export const QUOTE_OPEN_ERROR = 'Não foi possível iniciar o orçamento.'

export const QUOTE_CUSTOMER_LABEL = 'Cliente'

export const QUOTE_CUSTOMER_OPTIONAL_LABEL = 'Cliente (opcional)'

export const QUOTE_CUSTOMER_NONE = 'Sem cliente'

export const QUOTE_CUSTOMER_HINT =
  'O cliente pode ser escolhido depois: ele não bloqueia a inclusão dos produtos.'

export const QUOTE_CUSTOMER_LOADING = 'Carregando clientes...'

export const QUOTE_CUSTOMER_UNAVAILABLE =
  'Lista de clientes indisponível: o orçamento segue sem cliente.'

export const QUOTE_CUSTOMER_BOUND_LABEL = 'Cliente deste orçamento'

export const QUOTE_CUSTOMER_NONE_BOUND = 'Sem cliente definido'

export const QUOTE_LOOKUP_REQUIRED = 'Informe o número do orçamento.'

export const QUOTE_LOOKUP_INVALID = 'O número do orçamento deve ser um inteiro maior que zero.'

export const QUOTE_LOOKUP_ERROR = 'Não foi possível abrir o orçamento.'

export const QUOTE_NOT_FOUND = 'Orçamento não encontrado nesta empresa.'

export const QUOTE_LOAD_ERROR = 'Não foi possível carregar o orçamento.'

export const QUOTE_ITEMS_TITLE = 'Itens do orçamento'

export const QUOTE_ITEMS_EMPTY = 'Nenhum item ainda. Escolha um produto abaixo.'

export const QUOTE_ITEM_ADD_TITLE = 'Adicionar produto'

export const QUOTE_ITEM_ADD_TEXT =
  'Escolha o produto, informe a quantidade e confira o valor antes de adicionar.'

/** O produto é a escolha do operador; a configuração comercial vem com ele. */
export const QUOTE_PRODUCT_LABEL = 'Produto'

export const QUOTE_PRODUCT_PLACEHOLDER = 'Escolha um produto'

export const QUOTE_PRODUCT_REQUIRED = 'Escolha o produto.'

export const QUOTE_PRODUCT_CATALOG_MISSING =
  'Este produto não tem item de catálogo: refaça o cadastro antes de adicionar.'

export const QUOTE_PRODUCT_LOADING = 'Carregando produtos...'

export const QUOTE_PRODUCT_EMPTY = 'Nenhum produto cadastrado ainda.'

export const QUOTE_PRODUCT_UNAVAILABLE = 'Não foi possível carregar os produtos.'

export const QUOTE_PRODUCT_TRUNCATED = 'A lista traz os produtos mais recentes.'

export const QUOTE_PRODUCT_CREATE_LABEL = 'Cadastrar produto'

export const QUOTE_PRODUCT_CREATE_PATH = '/configuracoes-comerciais/nova'

/* ── Opções legíveis do seletor de produto (TAREFA 16) ─────────────────────── */

/**
 * O seletor mostrava código interno e situação do cadastro
 * (`HML04B-LUM · Rascunho`), o que não ajuda o operador a escolher. A opção passou
 * a mostrar a **medida cadastrada** e o **identificador** da configuração: duas
 * configurações do mesmo produto só diferem pela medida real, e o `#id` é o que
 * permite citar a escolha numa conversa sem repetir o nome do produto.
 */
export const QUOTE_PRODUCT_MEASURE_ABSENT = 'sem medida cadastrada'

/** Separador entre a medida e o identificador da configuração. */
export const QUOTE_PRODUCT_OPTION_SEPARATOR = ' · '

/** Origem mínima de uma opção: a configuração comercial publicada pela API. */
export interface QuoteProductOptionSource {
  id: number
  width_m: string | null
  height_m: string | null
  created_at: string | null
  catalog_item: { name: string } | null
}

/** Uma opção do seletor: rótulo = produto, metadado = medida + `#id`. */
export interface QuoteProductOption {
  value: number
  label: string
  description: string
}

/** Medida só existe quando o par largura × altura está publicado e é positivo. */
const hasPublishedMeasure = (value: string | null): boolean =>
  value !== null && value !== '' && Number(value) > 0

/** Medida da configuração em metros (`0,85 × 0,45 m`) ou o texto de ausência. */
export const quoteProductMeasureText = (configuration: QuoteProductOptionSource): string => {
  if (!hasPublishedMeasure(configuration.width_m) || !hasPublishedMeasure(configuration.height_m)) {
    return QUOTE_PRODUCT_MEASURE_ABSENT
  }

  const width = formatQuoteMeasure(configuration.width_m)
  const height = formatQuoteMeasure(configuration.height_m)

  return `${width} × ${height} m`
}

/** Metadado da opção: `0,85 × 0,45 m · #16`. */
export const quoteProductOptionDescription = (configuration: QuoteProductOptionSource): string =>
  `${quoteProductMeasureText(configuration)}${QUOTE_PRODUCT_OPTION_SEPARATOR}#${configuration.id}`

/**
 * Desempate por data de criação: entra **só** quando dois produtos ficam com
 * rótulo *e* metadado idênticos. Como o metadado carrega o `#id`, o caso é
 * impossível no cadastro atual; a guarda existe para o texto nunca ficar ambíguo
 * se o formato do metadado mudar.
 */
export const appendCreationDateOnCollision = (
  options: QuoteProductOption[],
  createdAtById: Map<number, string | null>,
): QuoteProductOption[] => {
  const keyOf = (option: QuoteProductOption): string => `${option.label}|${option.description}`
  const counts = new Map<string, number>()

  options.forEach((option) => {
    const key = keyOf(option)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  })

  return options.map((option) => {
    if ((counts.get(keyOf(option)) ?? 0) < 2) return option

    const createdAt = formatQuoteDate(createdAtById.get(option.value) ?? null)

    return { ...option, description: `${option.description} · criado em ${createdAt}` }
  })
}

/**
 * Opções do seletor de produto: nome do produto no rótulo, medida + `#id` no
 * metadado, ordenadas por nome (sem diferenciar caixa nem acento) e, no empate,
 * pelo id — a data de criação fica como último critério.
 *
 * Configuração sem item de catálogo não vira opção: não há produto a nomear (o
 * formulário já barra esse caso com `QUOTE_PRODUCT_CATALOG_MISSING`).
 */
export const quoteProductOptions = (
  configurations: QuoteProductOptionSource[],
): QuoteProductOption[] => {
  const options = configurations.flatMap((configuration): QuoteProductOption[] => {
    const name = configuration.catalog_item?.name ?? null

    if (name === null || name.trim() === '') return []

    return [
      {
        value: configuration.id,
        label: name,
        description: quoteProductOptionDescription(configuration),
      },
    ]
  })

  const sorted = [...options].sort((left, right) => {
    const byName = left.label.localeCompare(right.label, 'pt-BR', { sensitivity: 'base' })

    return byName !== 0 ? byName : left.value - right.value
  })

  const createdAtById = new Map(
    configurations.map((configuration) => [configuration.id, configuration.created_at] as const),
  )

  return appendCreationDateOnCollision(sorted, createdAtById)
}

export const QUOTE_ITEM_POLICY_LABEL = 'Tabela de preço'

export const QUOTE_ITEM_POLICY_PLACEHOLDER = 'Selecione a tabela'

export const QUOTE_ITEM_POLICY_REQUIRED =
  'Selecione a tabela de preço para calcular o valor.'

export const QUOTE_ITEM_POLICY_LOADING = 'Carregando tabelas de preço...'

export const QUOTE_ITEM_POLICY_EMPTY = 'Nenhuma tabela de preço publicada.'

export const QUOTE_ITEM_POLICY_UNAVAILABLE = 'Não foi possível carregar as tabelas de preço.'

export const QUOTE_ITEM_POLICY_VERSION_REQUIRED =
  'A tabela de preço escolhida ainda não tem versão publicada.'

export const QUOTE_ITEM_POLICY_VERSION_MISSING =
  'A tabela de preço escolhida não tem versão publicada.'

/** Alternativa manual (§5.7) quando a lista de tabelas não está disponível. */
export const QUOTE_ITEM_POLICY_VERSION_INVALID =
  'O número da versão da tabela deve ser um inteiro maior que zero.'

/**
 * Campo manual da versão da tabela (`§5.7`).
 *
 * Existe para o perfil que não pode **listar** tabelas de preço: sem a lista, o
 * número da versão publicada é a única porta para o item sair com preço. Só
 * aparece quando a lista está indisponível ou não há versão publicada nela.
 */
export const QUOTE_ITEM_POLICY_VERSION_FIELD_LABEL = 'Nº da versão publicada'

export const QUOTE_ITEM_QUANTITY_LABEL = 'Quantidade'

export const QUOTE_ITEM_QUANTITY_PLACEHOLDER = 'Ex.: 10'

export const QUOTE_ITEM_QUANTITY_HINT = 'Na unidade do produto, com até 4 casas decimais.'

export const QUOTE_ITEM_QUANTITY_REQUIRED = 'Informe a quantidade do item.'

export const QUOTE_ITEM_QUANTITY_INVALID =
  'A quantidade deve ser um número decimal com até 4 casas (ex.: 10 ou 2,5).'

export const QUOTE_ITEM_QUANTITY_ZERO = 'A quantidade deve ser maior que zero.'

/**
 * Rótulo da quantidade conforme a unidade do produto (`CatalogItem::UNITS`).
 *
 * `m²` e metro linear não são contagem: pedir "quantidade" nesses casos deixa o
 * operador sem saber se digita peças ou metros. Milheiro deixa explícito que o
 * número é de milhares. Unidade desconhecida cai no rótulo genérico — a tela não
 * inventa nome para unidade que o servidor não publica.
 */
export const quoteQuantityFieldLabel = (unit: string | null | undefined): string => {
  if (unit === 'square_meter') return 'Área total (m²)'
  if (unit === 'linear_meter') return 'Comprimento (m)'
  if (unit === 'thousand') return 'Quantidade (milheiros)'

  return QUOTE_ITEM_QUANTITY_LABEL
}

/**
 * Dica da quantidade na unidade do produto (TAREFA 16).
 *
 * O rótulo já nomeia a unidade; a dica existe para o operador não converter nada
 * de cabeça — ela mostra, em linguagem simples, **o número que se digita** num
 * exemplo do dia a dia. Nada é convertido na tela: só se nomeia a unidade que o
 * servidor publica (`CatalogItem::UNITS`).
 */
export const QUOTE_ITEM_QUANTITY_HINT_SQUARE_METER =
  'Digite a área total em m², com até 4 casas decimais (uma placa de 1,08 m² → 1,08).'

export const QUOTE_ITEM_QUANTITY_HINT_LINEAR_METER =
  'Digite o comprimento em metros, com até 4 casas decimais (uma faixa de 2,5 m → 2,5).'

export const QUOTE_ITEM_QUANTITY_HINT_THOUSAND =
  'Digite a quantidade em milheiros, com até 4 casas decimais (dois milheiros → 2).'

export const QUOTE_ITEM_QUANTITY_HINT_UNIT =
  'Digite a quantidade de unidades, com até 4 casas decimais (três placas → 3).'

export const QUOTE_ITEM_QUANTITY_HINT_SERVICE =
  'Digite a quantidade de serviços, com até 4 casas decimais (um serviço executado → 1).'

/**
 * Dica do campo de quantidade: a mesma unidade do rótulo, agora com exemplo.
 * Unidade desconhecida (ou nenhum produto escolhido) cai na dica genérica — a
 * tela não inventa unidade que o servidor não publica.
 */
export const quoteQuantityHint = (unit: string | null | undefined): string => {
  if (unit === 'square_meter') return QUOTE_ITEM_QUANTITY_HINT_SQUARE_METER
  if (unit === 'linear_meter') return QUOTE_ITEM_QUANTITY_HINT_LINEAR_METER
  if (unit === 'thousand') return QUOTE_ITEM_QUANTITY_HINT_THOUSAND
  if (unit === 'unit') return QUOTE_ITEM_QUANTITY_HINT_UNIT
  if (unit === 'service') return QUOTE_ITEM_QUANTITY_HINT_SERVICE

  return QUOTE_ITEM_QUANTITY_HINT
}

/* ── Medida da linha (Task 5 / Pacote 1A) ──────────────────────────────────── */

/** Valores de `measure_source` no snapshot — os mesmos do resolvedor do servidor. */
export const QUOTE_MEASURE_SOURCE_LINE = 'line'

export const QUOTE_MEASURE_SOURCE_CONFIGURATION = 'configuration'

export const QUOTE_MEASURE_SOURCE_NONE = 'none'

export const QUOTE_MEASURE_LINE_LABEL = 'medida informada neste item'

export const QUOTE_MEASURE_CONFIGURATION_LABEL = 'medida do produto'

export const QUOTE_MEASURE_NONE_LABEL = 'sem medida'

/** Célula de medida vazia na grade (mesmo traço do valor ausente). */
export const QUOTE_MEASURE_ABSENT = '—'

export const QUOTE_ITEM_WIDTH_LABEL = 'Largura (m)'

export const QUOTE_ITEM_HEIGHT_LABEL = 'Altura (m)'

export const QUOTE_ITEM_WIDTH_PLACEHOLDER = 'Ex.: 0,9'

export const QUOTE_ITEM_HEIGHT_PLACEHOLDER = 'Ex.: 0,5'

/**
 * Rótulo do bloco de medida do item.
 *
 * `TAREFA 15`: o bloco deixou de viver dentro de "Ver detalhes" e passou a
 * aparecer no próprio formulário, logo abaixo de Produto — o rótulo precisa se
 * explicar sozinho, então diz o que são os campos e que são opcionais.
 */
export const QUOTE_ITEM_MEASURE_LEGEND = 'Medidas (opcional)'

export const QUOTE_ITEM_MEASURE_HINT =
  'Informe largura e altura para este item usar a sua própria medida. Em branco, o item usa a medida do produto.'

export const QUOTE_ITEM_MEASURE_PRECEDENCE =
  'A medida informada aqui vale mais que a medida do produto.'

export const QUOTE_ITEM_MEASURE_CLEAR = 'Limpar medidas'

export const QUOTE_MEASURE_CELL_NOTE = 'Medida usada no cálculo deste item.'

/**
 * Procedência da medida somada nas linhas do orçamento.
 *
 * Um orçamento pode ter, ao mesmo tempo, linha que **herdou** a medida da
 * configuração e linha que **declarou** a própria (`Task 5`, `Pacote 1A`). A
 * grade mostra a origem linha a linha; esta leitura existe para a tela poder
 * dizer isso no topo, sem que o operador conclua que todas as linhas medem
 * igual por estarem no mesmo orçamento.
 */
export interface QuoteMeasureProvenance {
  total: number
  /** Linhas com medida declarada na própria linha. */
  line: number
  /** Linhas que herdaram a medida da configuração. */
  configuration: number
  /** Linhas sem medida (o custo usou só a quantidade). */
  none: number
  /** Linhas com origem fora do vocabulário do resolvedor — valor cru na coluna. */
  other: number
  /** Há medida própria **e** medida herdada no mesmo orçamento. */
  mixed: boolean
}

export const readQuoteMeasureProvenance = (
  items: readonly { measure_source: string | null }[],
): QuoteMeasureProvenance => {
  const provenance: QuoteMeasureProvenance = {
    total: items.length,
    line: 0,
    configuration: 0,
    none: 0,
    other: 0,
    mixed: false,
  }

  items.forEach((item) => {
    if (item.measure_source === QUOTE_MEASURE_SOURCE_LINE) provenance.line += 1
    else if (item.measure_source === QUOTE_MEASURE_SOURCE_CONFIGURATION) provenance.configuration += 1
    else if (item.measure_source === QUOTE_MEASURE_SOURCE_NONE) provenance.none += 1
    else provenance.other += 1
  })

  provenance.mixed = provenance.line > 0 && provenance.configuration > 0

  return provenance
}

export const QUOTE_MEASURE_PROVENANCE_MIXED =
  'Este orçamento mistura medida informada e medida do produto.'

export const QUOTE_MEASURE_PROVENANCE_HEAD = 'Medidas nas linhas:'

export const QUOTE_MEASURE_PROVENANCE_LINE = '{count} com medida informada'

export const QUOTE_MEASURE_PROVENANCE_CONFIGURATION = '{count} com a medida do produto'

export const QUOTE_MEASURE_PROVENANCE_NONE = '{count} sem medida'

export const QUOTE_MEASURE_PROVENANCE_OTHER = '{count} com origem não reconhecida'

/** Frase do resumo; vazio quando não há linha (nada a resumir). */
export const quoteMeasureProvenanceNote = (provenance: QuoteMeasureProvenance): string => {
  if (provenance.total === 0) return ''

  const parts: string[] = []

  if (provenance.line > 0) {
    parts.push(QUOTE_MEASURE_PROVENANCE_LINE.replace('{count}', String(provenance.line)))
  }

  if (provenance.configuration > 0) {
    parts.push(
      QUOTE_MEASURE_PROVENANCE_CONFIGURATION.replace('{count}', String(provenance.configuration)),
    )
  }

  if (provenance.none > 0) {
    parts.push(QUOTE_MEASURE_PROVENANCE_NONE.replace('{count}', String(provenance.none)))
  }

  if (provenance.other > 0) {
    parts.push(QUOTE_MEASURE_PROVENANCE_OTHER.replace('{count}', String(provenance.other)))
  }

  const head = provenance.mixed
    ? `${QUOTE_MEASURE_PROVENANCE_MIXED} ${QUOTE_MEASURE_PROVENANCE_HEAD}`
    : QUOTE_MEASURE_PROVENANCE_HEAD

  return `${head} ${parts.join(' · ')}.`
}

export const QUOTE_ITEM_MEASURE_REFERENCE_EMPTY =
  'Escolha o produto para ver a medida cadastrada.'

/**
 * Configuração **sem** largura e **sem** altura.
 *
 * O primeiro período é fato (`width_m` e `height_m` nulos). O segundo é
 * **condicional** de propósito: `422 configuration.measure_missing` não é
 * consequência de a configuração não ter medida — ele nasce de
 * `QuoteItemMeasureResolver::requireArea()`, que só é chamado quando uma regra
 * de custo do item consome geometria (`measure_field`). Prometer recusa
 * incondicional seria falso para item cujo custo não depende de área, e a tela
 * não tem esse dado: a frase diz o risco, não o veredito.
 */
export const QUOTE_ITEM_MEASURE_REFERENCE_NONE =
  'O produto #{id} não tem medida informada. Se o custo deste item depender de área, informe largura e altura.'

/**
 * Configuração com **metade** do par (`width_m` ou `height_m`, nunca os dois).
 *
 * `area_m2` fica `null` nesse caso (`QuoteItemMeasureResolver::measures()`), e a
 * regra que consome por área recusa do mesmo jeito — mas dizer "não tem medida"
 * aqui seria impreciso: uma das dimensões está lá. A frase nomeia o que falta.
 */
export const QUOTE_ITEM_MEASURE_REFERENCE_PARTIAL =
  'O produto #{id} tem medida incompleta: {informed} informada e {missing} em falta, então a área não é calculada. Se o custo deste item depender de área, informe largura e altura.'

/**
 * Nome do campo de medida como o formulário o chama (`quote_items.width_m`).
 * Existe para a frase da medida incompleta dizer **qual** dimensão falta, sem
 * repetir a lista de rótulos em dois lugares.
 */
export const QUOTE_MEASURE_WIDTH_FIELD_LABEL = 'largura'

/** Nome do campo de medida como o formulário o chama (`quote_items.height_m`). */
export const QUOTE_MEASURE_HEIGHT_FIELD_LABEL = 'altura'

export const QUOTE_ITEM_MEASURE_REFERENCE_WITH =
  'O produto #{id} traz {measure}; a medida informada aqui a substitui.'

export const QUOTE_ITEM_MEASURE_REFERENCE_WITH_AREA =
  'O produto #{id} traz {measure} ({area}); a medida informada aqui a substitui.'

export const QUOTE_MEASURE_PAIR_REQUIRED =
  'Informe largura e altura juntas, ou nenhuma das duas.'

export const QUOTE_MEASURE_INVALID =
  'A medida deve ser um número decimal com até 4 casas e sem separador de milhar (ex.: 0.9000).'

export const QUOTE_MEASURE_ZERO = 'A medida deve ser maior que zero.'

export const QUOTE_ITEM_SUBMIT = 'Adicionar ao orçamento'

export const QUOTE_ITEM_SUBMITTING = 'Adicionando...'

export const QUOTE_ITEM_ERROR = 'Não foi possível adicionar o produto ao orçamento.'

export const QUOTE_TOTAL_LABEL = 'Total do orçamento'

export const QUOTE_TOTALS_NOTE =
  'O total é a soma que o servidor calculou a partir do valor de cada item.'

export const QUOTE_STATUS_LABEL = 'Situação'

export const QUOTE_COLUMNS = {
  item: 'Produto',
  measure: 'Medidas',
  quantity: 'Quantidade',
  unitPrice: 'Valor unitário',
  totalPrice: 'Total',
  actions: 'Ações',
} as const

export const QUOTE_SEARCH_PLACEHOLDER = 'Buscar produto'

export const QUOTE_RELOAD_LABEL = 'Atualizar orçamento'

/** Valor do item em destaque no formulário. */
export const QUOTE_ITEM_VALUE_LABEL = 'Valor'

export const QUOTE_ITEM_VALUE_HINT =
  'Calculado pelo servidor para a quantidade informada neste produto.'

export const QUOTE_ITEM_VALUE_LOADING = 'Calculando...'

/**
 * Alternância dos detalhes do item.
 *
 * `TAREFA 15`: sobrou **só a tabela de preço** aqui dentro — a medida própria
 * subiu para o formulário e custo/percentual são resultado da prévia, não
 * campo de entrada. O rótulo continua neutro ("detalhes") porque é isso que o
 * operador vê: o que não é do caminho comum.
 */
export const QUOTE_ITEM_DETAILS_SHOW = 'Ver detalhes'

export const QUOTE_ITEM_DETAILS_HIDE = 'Ocultar detalhes'

/** Rodapé da grade de itens. */
export const quoteItemCountNote = (count: number): string =>
  count === 1 ? '1 item no orçamento' : `${count} itens no orçamento`

/* ---------------------------------------------------------------------------
 * Ciclo de vida do orçamento
 *
 * Vocabulário das operações da tela: listar (`D-AUD-04`), remover linha
 * (`D-AUD-05`), descartar (`D-AUD-06`), conferir o cálculo (`D-AUD-07`/`08`),
 * mostrar a data do custo (`D-AUD-11`) e a origem do percentual (`D-AUD-12`) e
 * oferecer o próximo passo quando falta pré-requisito (`D-AUD-02`).
 *
 * A cópia fala a língua do operador: "rascunho" virou "em elaboração",
 * "política de precificação" virou "tabela de preço" e "configuração"
 * desapareceu da tela — o produto é o que se escolhe.
 * ------------------------------------------------------------------------ */

export const QUOTE_STATUS_DISCARDED_LABEL = 'Descartado'

/** `PriceResult::markupSource` — origem do percentual aplicado, sem inferência. */
export const QUOTE_MARKUP_SOURCE_ITEM = 'ajustado neste item'
export const QUOTE_MARKUP_SOURCE_POLICY = 'padrão da tabela'

/** Lista de orçamentos (`GET /quotes`). */
export const QUOTE_LIST_TITLE = 'Todos os orçamentos'
export const QUOTE_LIST_TEXT = 'Abra um orçamento para continuar de onde parou.'
export const QUOTE_LIST_LOADING = 'Carregando orçamentos...'
export const QUOTE_LIST_UNAVAILABLE = 'Não foi possível carregar a lista de orçamentos.'
export const QUOTE_LIST_EMPTY = 'Nenhum orçamento ainda. Clique em "Novo orçamento" para começar.'

export const QUOTE_LIST_SEARCH_PLACEHOLDER = 'Buscar por cliente ou número'
export const QUOTE_LIST_OPEN = 'Abrir'
export const QUOTE_LIST_STATUS_LABEL = 'Situação'
export const QUOTE_LIST_STATUS_ALL = 'Todas as situações'
export const QUOTE_LIST_STATUS_DRAFT = 'Em elaboração'
export const QUOTE_LIST_STATUS_DISCARDED = 'Descartados'

/** `meta.total` maior que o que veio: a lista está incompleta e a tela avisa. */
export const quoteListCountNote = (total: number, shown: number): string =>
  `Mostrando ${shown} de ${total} orçamentos.`

/**
 * Orçamento **sem produto** não é trabalho em andamento: ele nasce a cada
 * abertura do formulário e morre no descarte. A lista esconde esse caso por
 * padrão e diz o que está oculto, com o botão que revela.
 */
export const quoteListHiddenNote = (count: number): string =>
  count === 1
    ? '1 orçamento sem produtos está oculto.'
    : `${count} orçamentos sem produtos estão ocultos.`

export const QUOTE_LIST_SHOW_EMPTY = 'Mostrar os sem produtos'
export const QUOTE_LIST_HIDE_EMPTY = 'Ocultar os sem produtos'

export const QUOTE_LIST_COLUMNS = {
  id: 'Nº',
  customer: 'Cliente',
  items: 'Itens',
  total: 'Total',
  status: 'Situação',
  actions: 'Abrir',
} as const

/** Remoção de linha (`DELETE /quotes/{id}/items/{item}`). */
export const QUOTE_ITEM_REMOVE_LABEL = 'Remover'

/** Enquanto o `DELETE` da linha está em curso. */
export const QUOTE_ITEM_REMOVING = 'Removendo...'
export const QUOTE_ITEM_REMOVE_ERROR = 'Não foi possível remover o item.'
export const QUOTE_ITEM_REMOVED_NOTE =
  'Produto removido: o total acima é a soma que o servidor recalculou.'

/** Descarte lógico (`PATCH /quotes/{id}/discard`). */
export const QUOTE_DISCARD_LABEL = 'Descartar orçamento'
export const QUOTE_DISCARD_CONFIRM_LABEL = 'Descartar'
export const QUOTE_DISCARD_CANCEL_LABEL = 'Cancelar'
export const QUOTE_DISCARD_TEXT = 'O orçamento sai da lista e não aceita novos itens.'
export const QUOTE_DISCARD_ERROR = 'Não foi possível descartar o orçamento.'
export const QUOTE_DISCARDED_NOTE = 'Orçamento descartado: somente leitura.'

/** Conferência do cálculo (`POST /quotes/preview`) — custo e valor sem gravar. */
export const QUOTE_PREVIEW_TITLE = 'Cálculo deste item'
export const QUOTE_PREVIEW_RUNNING = 'Calculando...'
export const QUOTE_PREVIEW_ERROR = 'Não foi possível calcular o valor deste item.'
export const QUOTE_PREVIEW_NOT_PERSISTED = 'Conferência do cálculo: nada foi gravado.'
export const QUOTE_PREVIEW_QUANTITY = 'Quantidade'
export const QUOTE_PREVIEW_COST_TOTAL = 'Custo do lote'
export const QUOTE_PREVIEW_COST_UNIT = 'Custo por unidade'
export const QUOTE_PREVIEW_COST_DATE = 'Calculado em'
export const QUOTE_PREVIEW_PRICE_TOTAL = 'Valor do lote'
export const QUOTE_PREVIEW_PRICE_UNIT = 'Valor unitário'
export const QUOTE_PREVIEW_MARKUP = 'Percentual aplicado'
export const QUOTE_PREVIEW_POLICY = 'Tabela de preço'
/** O cálculo do valor é automático: roda depois da última alteração. */
export const QUOTE_PREVIEW_AUTO_NOTE =
  'O valor é recalculado automaticamente a cada alteração.'
/** Número na tela de uma seleção que já mudou — correto, mas não é o atual. */
export const QUOTE_PREVIEW_STALE_NOTE =
  'Este cálculo é de uma seleção anterior: complete os campos para calcular de novo.'

/**
 * Inclusão recusada **antes** da requisição: o cálculo atual da própria
 * seleção já disse que o custo está bloqueado.
 *
 * Sem este portão o operador clicava em "Adicionar ao orçamento" com o custo
 * bloqueado e só descobria o motivo depois de um `422` que fala do mesmo
 * bloqueio — o valor não existiria e a linha não seria criada.
 */
export const QUOTE_ITEM_BLOCKED_ADD =
  'Inclusão indisponível: o valor deste item não foi calculado.'

/** Motivo do bloqueio como a tela mostra: a mensagem do motor e o código. */
export const quoteBlockerLabel = (blocker: { code: string; message: string }): string =>
  `${blocker.message} (${blocker.code})`

/** Motivos do bloqueio em uma linha, na ordem publicada pelo motor. */
export const quoteBlockersSummary = (
  blockers: readonly { code: string; message: string }[],
): string => blockers.map(quoteBlockerLabel).join('; ')

/**
 * Tabela de preço inicial do formulário de item.
 *
 * A lista pode trazer tabela sem versão publicada (a que ainda não pode
 * precificar). Pré-selecionar essa deixaria o operador com um erro de
 * `pricing.policy_version_missing` que ele não causou; por isso o padrão é a
 * **primeira tabela com versão publicada**, e a escolha do operador sempre
 * vence (o chamador só aplica o padrão quando nada foi escolhido).
 */
export const defaultQuotePolicyId = (
  policies: readonly { id: number; latest_version: { id: number } | null }[],
): number | null => {
  const priced = policies.find((policy) => policy.latest_version !== null)

  return priced === undefined ? null : priced.id
}

/**
 * Quantas tabelas de preço o operador precisa ver.
 *
 * Uma só publicada não é escolha: mostrar o seletor com uma opção única ocupa
 * espaço do formulário e sugere uma decisão que não existe. O selecionador
 * aparece quando há mais de uma tabela com versão publicada.
 */
export const quotePolicyNeedsChoice = (
  policies: readonly { id: number; latest_version: { id: number } | null }[],
): boolean => policies.filter((policy) => policy.latest_version !== null).length > 1

/**
 * O que fazer quando a inclusão do item falha (§ `D-AUD-05`/`D-AUD-06`).
 *
 * `403` tira a capacidade — a tela inteira sai. Qualquer outro erro deixa o
 * orçamento **aberto e vazio, como estava**: nada foi gravado, a seleção
 * digitada continua no formulário e o operador corrige e reenvia sem reabrir o
 * orçamento do zero.
 */
export const quoteItemFailureAction = (info: QuoteErrorInfo): 'keep-draft' | 'leave-quote' =>
  info.isForbidden ? 'leave-quote' : 'keep-draft'

/** Aviso de que a falha não descartou o orçamento nem a seleção. */
export const QUOTE_ITEM_KEPT_DRAFT =
  'O orçamento continua aberto e o produto não entrou: nada foi gravado. Corrija o motivo acima e adicione de novo.'

/** Rótulo do reenvio depois de uma falha — a mesma ação, sem reabrir nada. */
export const QUOTE_ITEM_RETRY = 'Adicionar de novo'

/** Data do custo na grade de itens (`D-AUD-11`). */
export const QUOTE_COST_DATE_PREFIX = 'Custo calculado em'
export const QUOTE_POLICY_VERSION_PREFIX = 'Tabela'

/** `Tabela v{n}` — o rótulo mínimo que a grade consegue montar. */
export const quotePolicyVersionLabel = (versionId: number | null, version: number | null): string => {
  if (version !== null) return `${QUOTE_POLICY_VERSION_PREFIX} v${version}`

  if (versionId !== null) return `${QUOTE_POLICY_VERSION_PREFIX} #${versionId}`

  return QUOTE_EMPTY_VALUE
}

/** Próximo passo quando falta pré-requisito (`D-AUD-02`, `P-UX-7`). */
export const QUOTE_POLICY_CREATE_LABEL = 'Criar tabela de preço'
export const QUOTE_POLICY_CREATE_PATH = '/configuracoes-comerciais/precificacao'
export const QUOTE_ITEM_POLICY_MISSING_CTA =
  'Sem tabela de preço publicada não há valor: crie ou publique uma versão antes de adicionar produtos.'


