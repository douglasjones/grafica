import api from './api'

/**
 * SPEC GRAF-BASE-01 — contrato de Recursos produtivos > Materiais e insumos.
 *
 * Regras herdadas do núcleo (SPEC GRAF-COM-01 / GRAF-BASE-01 §4):
 * - `company_id` nunca é enviado; o backend resolve o tenant pelo `CompanyContext`;
 * - não existe exclusão: o encerramento do uso é a inativação (`PATCH .../status`);
 * - o custo de referência trafega como string decimal (`"12.5000"`) e o
 *   histórico é append-only (somente leitura na interface);
 * - a listagem é paginada no servidor e os filtros só aceitam os campos
 *   previstos pelos requests do backend.
 */

export type MaterialStatus = 'active' | 'inactive'

export type MaterialType =
  | 'paper'
  | 'flexible_substrate'
  | 'ink_toner'
  | 'plate'
  | 'finishing_consumable'
  | 'packaging'
  | 'other'

export type MaterialUnit =
  | 'unit'
  | 'sheet'
  | 'ream'
  | 'kilogram'
  | 'gram'
  | 'liter'
  | 'milliliter'
  | 'linear_meter'
  | 'square_meter'

export interface MaterialCategorySummary {
  id: number
  name: string
  status: MaterialStatus
}

export interface MaterialCategory {
  id: number
  name: string
  description: string | null
  status: MaterialStatus
  status_label: string
  materials_count: number
  created_at: string | null
  updated_at: string | null
}

export interface MaterialCategoryPayload {
  name: string
  description: string | null
  status: MaterialStatus
}

export interface Material {
  id: number
  material_category_id: number
  category: MaterialCategorySummary | null
  code: string
  name: string
  description: string | null
  type: MaterialType
  type_label: string
  unit: MaterialUnit
  unit_label: string
  reference_cost: string
  cost_updated_at: string | null
  status: MaterialStatus
  status_label: string
  notes: string | null
  cost_history_count: number | null
  created_at: string | null
  updated_at: string | null
}

export interface MaterialPayload {
  material_category_id: number
  code: string
  name: string
  description: string | null
  type: MaterialType
  unit: MaterialUnit
  reference_cost: number
  cost_updated_at: string | null
  status: MaterialStatus
  notes: string | null
}

export interface MaterialCostHistoryEntry {
  id: number
  material_id: number
  /** Nulo apenas no registro inicial de cadastro. */
  previous_cost: string | null
  new_cost: string
  variation_percent: number | null
  changed_at: string | null
  user: { id: number; name: string } | null
  created_at: string | null
}

export interface MaterialAbilities {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

export interface MaterialPermissions extends MaterialAbilities {
  /** Habilidades da aba interna de categorias de materiais. */
  categories: MaterialAbilities
}

export interface MaterialListFilters {
  search?: string
  status?: MaterialStatus | ''
  type?: MaterialType | ''
  unit?: MaterialUnit | ''
  material_category_id?: number | ''
  sort?: 'code' | 'name' | 'reference_cost' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface MaterialCategoryListFilters {
  search?: string
  status?: MaterialStatus | ''
  sort?: 'name' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface MaterialListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface MaterialListResult {
  data: Material[]
  meta: MaterialListMeta
}

export interface MaterialCategoryListResult {
  data: MaterialCategory[]
  meta: MaterialListMeta
}

export interface MaterialCostHistoryResult {
  data: MaterialCostHistoryEntry[]
  meta: MaterialListMeta
}

export const MATERIAL_TYPE_OPTIONS: Array<{ value: MaterialType; label: string }> = [
  { value: 'paper', label: 'Papel e cartão' },
  { value: 'flexible_substrate', label: 'Substrato flexível' },
  { value: 'ink_toner', label: 'Tinta e toner' },
  { value: 'plate', label: 'Chapa e clichê' },
  { value: 'finishing_consumable', label: 'Insumo de acabamento' },
  { value: 'packaging', label: 'Embalagem' },
  { value: 'other', label: 'Outro' },
]

export const MATERIAL_UNIT_OPTIONS: Array<{ value: MaterialUnit; label: string }> = [
  { value: 'unit', label: 'Unidade (un)' },
  { value: 'sheet', label: 'Folha' },
  { value: 'ream', label: 'Resma' },
  { value: 'kilogram', label: 'Quilograma (kg)' },
  { value: 'gram', label: 'Grama (g)' },
  { value: 'liter', label: 'Litro (L)' },
  { value: 'milliliter', label: 'Mililitro (mL)' },
  { value: 'linear_meter', label: 'Metro linear (m)' },
  { value: 'square_meter', label: 'Metro quadrado (m²)' },
]

export const MATERIAL_STATUS_OPTIONS: Array<{ value: MaterialStatus; label: string }> = [
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
]

export const materialTypeLabel = (type: MaterialType | string): string =>
  MATERIAL_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type

export const materialUnitLabel = (unit: MaterialUnit | string): string =>
  MATERIAL_UNIT_OPTIONS.find((option) => option.value === unit)?.label ?? unit

export const materialStatusLabel = (status: MaterialStatus): string =>
  status === 'active' ? 'Ativo' : 'Inativo'

export const emptyMaterialMeta = (): MaterialListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

export const emptyMaterialAbilities = (): MaterialAbilities => ({
  view: false,
  create: false,
  update: false,
  delete: false,
})

export const emptyMaterialPermissions = (): MaterialPermissions => ({
  ...emptyMaterialAbilities(),
  categories: emptyMaterialAbilities(),
})

/** Custo de referência em pt-BR com até 4 casas decimais (contrato do backend). */
export const formatMaterialCost = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '-'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return '-'

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(parsed)
}

/** Data `Y-m-d` (ou ISO) em `dd/mm/aaaa`; vazio vira `-`. */
export const formatMaterialDate = (value: string | null | undefined): string => {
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

const metaFromPayload = (payload: Partial<MaterialListMeta> | null | undefined): MaterialListMeta => ({
  current_page: payload?.current_page ?? 1,
  per_page: payload?.per_page ?? 10,
  total: payload?.total ?? 0,
  last_page: payload?.last_page ?? 1,
  from: payload?.from ?? null,
  to: payload?.to ?? null,
})

const abilitiesFromPayload = (
  payload: Partial<MaterialAbilities> | null | undefined,
): MaterialAbilities => ({
  view: Boolean(payload?.view),
  create: Boolean(payload?.create),
  update: Boolean(payload?.update),
  delete: Boolean(payload?.delete),
})

const permissionsFromPayload = (payload: any): MaterialPermissions => ({
  ...abilitiesFromPayload(payload),
  categories: abilitiesFromPayload(payload?.categories),
})

export const materialService = {
  async list(filters: MaterialListFilters = {}): Promise<MaterialListResult> {
    const response = await api.get('/materials', {
      params: buildParams({
        search: filters.search,
        status: filters.status,
        type: filters.type,
        unit: filters.unit,
        material_category_id: filters.material_category_id,
        sort: filters.sort,
        direction: filters.direction,
        page: filters.page,
        per_page: filters.per_page,
      }),
    })

    return {
      data: Array.isArray(response.data?.data) ? (response.data.data as Material[]) : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<Material> {
    const response = await api.get(`/materials/${id}`)
    return response.data.data as Material
  },

  async create(payload: MaterialPayload): Promise<Material> {
    const response = await api.post('/materials', payload)
    return response.data.data as Material
  },

  async update(id: number | string, payload: MaterialPayload): Promise<Material> {
    const response = await api.put(`/materials/${id}`, payload)
    return response.data.data as Material
  },

  /** O material nunca é excluído: apenas alterna `status` (SPEC §3.2). */
  async updateStatus(id: number | string, status: MaterialStatus): Promise<Material> {
    const response = await api.patch(`/materials/${id}/status`, { status })
    return response.data.data as Material
  },

  /** Materiais ativos da empresa — dados auxiliares de seletores. */
  async options(): Promise<Material[]> {
    const response = await api.get('/materials/options')
    const options = response.data?.data

    return Array.isArray(options) ? (options as Material[]) : []
  },

  /** Categorias ativas usadas nos filtros e no formulário do material. */
  async categories(): Promise<MaterialCategory[]> {
    const response = await api.get('/material-categories/options')
    const categories = response.data?.data

    return Array.isArray(categories) ? (categories as MaterialCategory[]) : []
  },

  async permissions(): Promise<MaterialPermissions> {
    const response = await api.get('/materials/permissions')
    return permissionsFromPayload(response.data?.data)
  },

  /** Histórico de custo append-only do material, do mais recente ao mais antigo. */
  async costHistory(
    id: number | string,
    filters: { page?: number; per_page?: number } = {},
  ): Promise<MaterialCostHistoryResult> {
    const response = await api.get(`/materials/${id}/cost-history`, {
      params: buildParams({ page: filters.page, per_page: filters.per_page }),
    })

    return {
      data: Array.isArray(response.data?.data)
        ? (response.data.data as MaterialCostHistoryEntry[])
        : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },
}

export const materialCategoryService = {
  async list(filters: MaterialCategoryListFilters = {}): Promise<MaterialCategoryListResult> {
    const response = await api.get('/material-categories', {
      params: buildParams({
        search: filters.search,
        status: filters.status,
        sort: filters.sort,
        direction: filters.direction,
        page: filters.page,
        per_page: filters.per_page,
      }),
    })

    return {
      data: Array.isArray(response.data?.data) ? (response.data.data as MaterialCategory[]) : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<MaterialCategory> {
    const response = await api.get(`/material-categories/${id}`)
    return response.data.data as MaterialCategory
  },

  async create(payload: MaterialCategoryPayload): Promise<MaterialCategory> {
    const response = await api.post('/material-categories', payload)
    return response.data.data as MaterialCategory
  },

  async update(id: number | string, payload: MaterialCategoryPayload): Promise<MaterialCategory> {
    const response = await api.put(`/material-categories/${id}`, payload)
    return response.data.data as MaterialCategory
  },

  /**
   * A inativação de categoria de material NÃO propaga para os materiais
   * vinculados (SPEC §3.1): os materiais preservam o próprio status.
   */
  async updateStatus(id: number | string, status: MaterialStatus): Promise<MaterialCategory> {
    const response = await api.patch(`/material-categories/${id}/status`, { status })
    return response.data.data as MaterialCategory
  },

  async options(): Promise<MaterialCategory[]> {
    const response = await api.get('/material-categories/options')
    const categories = response.data?.data

    return Array.isArray(categories) ? (categories as MaterialCategory[]) : []
  },

  async permissions(): Promise<MaterialAbilities> {
    const response = await api.get('/material-categories/permissions')
    return abilitiesFromPayload(response.data?.data)
  },
}

export const materials = {
  materials: materialService,
  categories: materialCategoryService,
}

export default materials

