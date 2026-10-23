import api from './api'

/**
 * SPEC GRAF-BASE-02 — contrato de Recursos produtivos > Máquinas e equipamentos.
 *
 * Regras herdadas do núcleo (SPEC GRAF-BASE-01 / GRAF-COM-01 §4):
 * - `company_id` nunca é enviado; o backend resolve o tenant pelo `CompanyContext`;
 * - não existe exclusão: o encerramento do uso do equipamento é a inativação
 *   (`PATCH .../status`);
 * - o custo hora-máquina trafega como string decimal (`"45.5000"`) e o
 *   histórico é append-only (somente leitura na interface);
 * - a listagem é paginada no servidor e os filtros só aceitam os campos
 *   previstos pelos requests do backend.
 */

export type ProductiveResourceStatus = 'active' | 'inactive'

export type ProductiveResourceType =
  | 'prepress'
  | 'digital_printing'
  | 'offset_printing'
  | 'large_format'
  | 'cutting'
  | 'finishing'
  | 'binding'
  | 'other'

export type CapacityUnit =
  | 'sheets'
  | 'impressions'
  | 'linear_meters'
  | 'square_meters'
  | 'units'

/**
 * Unidades de velocidade nominal (SPEC GRAF-BASE-02.1 §3).
 *
 * É um subconjunto explícito de `CapacityUnit`: `impressions` não tem
 * equivalência determinística com as demais unidades e, por isso, não é aceita
 * como unidade de velocidade — cadastros legados nessa unidade permanecem
 * intactos e sinalizados por `capacity_review_required`.
 */
export type SpeedUnit = 'sheets' | 'linear_meters' | 'square_meters' | 'units'

export interface ProductiveResource {
  id: number
  code: string
  name: string
  description: string | null
  type: ProductiveResourceType
  type_label: string
  manufacturer: string | null
  model: string | null
  serial_number: string | null
  /** Envelope máximo de trabalho em milímetros (GRAF-BASE-02.1). */
  max_width_mm: string | null
  max_height_mm: string | null
  /** @deprecated representação legada (GRAF-BASE-02); usar `nominal_speed`. */
  capacity_per_hour: string | null
  /** @deprecated representação legada (GRAF-BASE-02); usar `speed_unit`. */
  capacity_unit: CapacityUnit | null
  capacity_unit_label: string | null
  /** Representação canônica de velocidade (GRAF-BASE-02.1). */
  nominal_speed: string | null
  speed_unit: SpeedUnit | null
  speed_unit_label: string | null
  setup_time_minutes: string | null
  /** Custo fixo de preparação por operação. */
  fixed_setup_cost: string
  /** Cadastro legado cuja unidade de capacidade precisa de revisão. */
  capacity_review_required: boolean
  hourly_cost: string
  cost_updated_at: string | null
  status: ProductiveResourceStatus
  status_label: string
  notes: string | null
  cost_history_count: number | null
  created_at: string | null
  updated_at: string | null
}

export interface ProductiveResourcePayload {
  code: string
  name: string
  description: string | null
  type: ProductiveResourceType
  manufacturer: string | null
  model: string | null
  serial_number: string | null
  max_width_mm: number | null
  max_height_mm: number | null
  /**
   * Campos legados (GRAF-BASE-02). Opcionais: quando AUSENTES o backend
   * preserva o valor gravado; quando enviados como `null` limpam o campo.
   * A interface atual não os envia para não sobrescrever cadastros legados.
   */
  capacity_per_hour?: number | null
  capacity_unit?: CapacityUnit | null
  nominal_speed: number | null
  speed_unit: SpeedUnit | null
  setup_time_minutes: number | null
  hourly_cost: number
  fixed_setup_cost: number
  cost_updated_at: string | null
  status: ProductiveResourceStatus
  notes: string | null
}

export interface ProductiveResourceCostHistoryEntry {
  id: number
  productive_resource_id: number
  /** Nulo apenas no registro inicial de cadastro. */
  previous_cost: string | null
  new_cost: string
  variation_percent: number | null
  /** Nulo nas linhas anteriores à GRAF-BASE-02.1 (sem histórico artificial). */
  previous_fixed_setup_cost: string | null
  new_fixed_setup_cost: string | null
  /** Componentes efetivamente alterados na linha. */
  changed_components: Array<'hourly_cost' | 'fixed_setup_cost'>
  changed_at: string | null
  user: { id: number; name: string } | null
  created_at: string | null
}

export interface ProductiveResourceAbilities {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

export interface ProductiveResourceListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface ProductiveResourceListFilters {
  search?: string
  status?: ProductiveResourceStatus | ''
  type?: ProductiveResourceType | ''
  capacity_unit?: CapacityUnit | ''
  sort?: 'code' | 'name' | 'hourly_cost' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface ProductiveResourceListResult {
  data: ProductiveResource[]
  meta: ProductiveResourceListMeta
}

export interface ProductiveResourceCostHistoryResult {
  data: ProductiveResourceCostHistoryEntry[]
  meta: ProductiveResourceListMeta
}

export const PRODUCTIVE_RESOURCE_TYPE_OPTIONS: Array<{
  value: ProductiveResourceType
  label: string
}> = [
  { value: 'prepress', label: 'Pré-impressão' },
  { value: 'digital_printing', label: 'Impressão digital' },
  { value: 'offset_printing', label: 'Impressão offset' },
  { value: 'large_format', label: 'Formato amplo' },
  { value: 'cutting', label: 'Corte e vinco' },
  { value: 'finishing', label: 'Acabamento' },
  { value: 'binding', label: 'Encadernação' },
  { value: 'other', label: 'Outro' },
]

export const CAPACITY_UNIT_OPTIONS: Array<{ value: CapacityUnit; label: string }> = [
  { value: 'sheets', label: 'Folhas por hora' },
  { value: 'impressions', label: 'Impressões por hora' },
  { value: 'linear_meters', label: 'Metros lineares por hora' },
  { value: 'square_meters', label: 'Metros quadrados por hora' },
  { value: 'units', label: 'Unidades por hora' },
]

/** Unidades aceitas para a velocidade nominal (GRAF-BASE-02.1 §3). */
export const SPEED_UNIT_OPTIONS: Array<{ value: SpeedUnit; label: string }> = [
  { value: 'sheets', label: 'Folhas por hora' },
  { value: 'units', label: 'Unidades por hora' },
  { value: 'linear_meters', label: 'Metros lineares por hora' },
  { value: 'square_meters', label: 'Metros quadrados por hora' },
]

export const PRODUCTIVE_RESOURCE_STATUS_OPTIONS: Array<{
  value: ProductiveResourceStatus
  label: string
}> = [
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
]

export const productiveResourceTypeLabel = (type: ProductiveResourceType | string): string =>
  PRODUCTIVE_RESOURCE_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type

export const capacityUnitLabel = (unit: CapacityUnit | string | null): string => {
  if (!unit) return '-'
  return CAPACITY_UNIT_OPTIONS.find((option) => option.value === unit)?.label ?? unit
}

export const speedUnitLabel = (unit: SpeedUnit | string | null): string => {
  if (!unit) return '-'
  return SPEED_UNIT_OPTIONS.find((option) => option.value === unit)?.label ?? unit
}

/**
 * Velocidade nominal com a unidade no mesmo texto (`"3.600 folhas/hora"`).
 * Usa a representação canônica e, quando ela não existe, cai para os campos
 * legados (`capacity_per_hour`/`capacity_unit`) para não perder a leitura dos
 * registros anteriores.
 */
export const formatSpeed = (
  resource: Pick<
    ProductiveResource,
    'nominal_speed' | 'speed_unit' | 'capacity_per_hour' | 'capacity_unit'
  >,
): string => {
  const speed = resource.nominal_speed ?? resource.capacity_per_hour

  if (speed === null || speed === undefined || speed === '') return '-'

  const value = formatCapacity(speed)
  const label = resource.speed_unit
    ? speedUnitLabel(resource.speed_unit)
    : resource.capacity_unit
      ? capacityUnitLabel(resource.capacity_unit)
      : ''

  return label ? `${value} ${label.toLowerCase()}` : value
}

/** Envelope máximo de trabalho (`"330 × 487 mm"`). */
export const formatDimensions = (
  width: string | number | null | undefined,
  height: string | number | null | undefined,
): string => {
  const hasWidth = width !== null && width !== undefined && width !== ''
  const hasHeight = height !== null && height !== undefined && height !== ''

  if (!hasWidth && !hasHeight) return '-'
  if (!hasWidth || !hasHeight) return `${formatCapacity(hasWidth ? width : height)} mm`

  return `${formatCapacity(width)} × ${formatCapacity(height)} mm`
}

export const emptyProductiveResourceMeta = (): ProductiveResourceListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

export const emptyProductiveResourceAbilities = (): ProductiveResourceAbilities => ({
  view: false,
  create: false,
  update: false,
  delete: false,
})

/** Custo hora-máquina em pt-BR com até 4 casas decimais (contrato do backend). */
export const formatHourlyCost = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '-'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return '-'

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(parsed)
}

/** Capacidade nominal em pt-BR com até 2 casas decimais. */
export const formatCapacity = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '-'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return '-'

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(parsed)
}

/** Data `Y-m-d` (ou ISO) em `dd/mm/aaaa`; vazio vira `-`. */
export const formatResourceDate = (value: string | null | undefined): string => {
  if (!value) return '-'

  const datePart = value.slice(0, 10)
  const [year, month, day] = datePart.split('-')

  if (!year || !month || !day) return '-'

  return `${day}/${month}/${year}`
}

/** Variação percentual do histórico de custo com sinal explícito. */
export const formatVariationPercent = (value: number | null): string => {
  if (value === null || Number.isNaN(value)) return '-'

  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

  return `${value > 0 ? '+' : ''}${formatted}%`
}

/**
 * Converte texto digitado em pt-BR (`12,75`) ou en-US (`12.75`) para número.
 * Pontos de milhar (`1.234,50`) são removidos antes da troca da vírgula.
 * Retorna `null` quando o valor não é numérico.
 */
export const parseDecimalInput = (value: string): number | null => {
  const normalized = value.trim().replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')

  if (normalized === '') return null

  const parsed = Number(normalized)

  return Number.isFinite(parsed) ? parsed : null
}


const buildParams = (
  filters: Record<string, string | number | undefined>,
): Record<string, string | number> => {
  const params: Record<string, string | number> = {}

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return

    params[key] = value
  })

  return params
}

const metaFromPayload = (
  payload: Partial<ProductiveResourceListMeta> | null | undefined,
): ProductiveResourceListMeta => ({
  current_page: payload?.current_page ?? 1,
  per_page: payload?.per_page ?? 10,
  total: payload?.total ?? 0,
  last_page: payload?.last_page ?? 1,
  from: payload?.from ?? null,
  to: payload?.to ?? null,
})

const abilitiesFromPayload = (
  payload: Partial<ProductiveResourceAbilities> | null | undefined,
): ProductiveResourceAbilities => ({
  view: Boolean(payload?.view),
  create: Boolean(payload?.create),
  update: Boolean(payload?.update),
  delete: Boolean(payload?.delete),
})

export const productiveResourceService = {
  async list(
    filters: ProductiveResourceListFilters = {},
  ): Promise<ProductiveResourceListResult> {
    const response = await api.get('/productive-resources', {
      params: buildParams({
        search: filters.search,
        status: filters.status,
        type: filters.type,
        capacity_unit: filters.capacity_unit,
        sort: filters.sort,
        direction: filters.direction,
        page: filters.page,
        per_page: filters.per_page,
      }),
    })

    return {
      data: Array.isArray(response.data?.data)
        ? (response.data.data as ProductiveResource[])
        : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<ProductiveResource> {
    const response = await api.get(`/productive-resources/${id}`)
    return response.data.data as ProductiveResource
  },

  async create(payload: ProductiveResourcePayload): Promise<ProductiveResource> {
    const response = await api.post('/productive-resources', payload)
    return response.data.data as ProductiveResource
  },

  async update(
    id: number | string,
    payload: ProductiveResourcePayload,
  ): Promise<ProductiveResource> {
    const response = await api.put(`/productive-resources/${id}`, payload)
    return response.data.data as ProductiveResource
  },

  /** O recurso nunca é excluído: apenas alterna `status` (SPEC §3.2). */
  async updateStatus(
    id: number | string,
    status: ProductiveResourceStatus,
  ): Promise<ProductiveResource> {
    const response = await api.patch(`/productive-resources/${id}/status`, { status })
    return response.data.data as ProductiveResource
  },

  /** Recursos ativos da empresa — dados auxiliares de seletores. */
  async options(): Promise<ProductiveResource[]> {
    const response = await api.get('/productive-resources/options')
    const options = response.data?.data

    return Array.isArray(options) ? (options as ProductiveResource[]) : []
  },

  async permissions(): Promise<ProductiveResourceAbilities> {
    const response = await api.get('/productive-resources/permissions')
    return abilitiesFromPayload(response.data?.data)
  },

  /** Histórico de custo append-only, do mais recente ao mais antigo. */
  async costHistory(
    id: number | string,
    filters: { page?: number; per_page?: number } = {},
  ): Promise<ProductiveResourceCostHistoryResult> {
    const response = await api.get(`/productive-resources/${id}/cost-history`, {
      params: buildParams({ page: filters.page, per_page: filters.per_page }),
    })

    return {
      data: Array.isArray(response.data?.data)
        ? (response.data.data as ProductiveResourceCostHistoryEntry[])
        : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },
}

export default productiveResourceService

