import api from './api'

/**
 * SPEC GRAF-COM-02 — contrato do catálogo comercial
 * (categorias, itens e características técnicas).
 *
 * Regras herdadas do Núcleo Comercial (SPEC GRAF-COM-01):
 * - `company_id` nunca é enviado; o backend resolve o tenant pelo
 *   `CompanyContext` a partir do token.
 * - Não existe exclusão: o encerramento é feito por `status` (active/inactive),
 *   via `PATCH .../status`.
 * - A listagem é paginada no servidor; os filtros só aceitam os campos
 *   previstos pelos requests do backend.
 */

export type CatalogStatus = 'active' | 'inactive'

export type CatalogModality = 'standardized' | 'customizable'

export type CatalogUnit = 'unit' | 'thousand' | 'square_meter' | 'linear_meter' | 'service'

export interface CatalogCategory {
  id: number
  name: string
  description: string | null
  status: CatalogStatus
  items_count: number
  created_at: string | null
  updated_at: string | null
}

export interface CatalogCategoryPayload {
  name: string
  description: string | null
  status: CatalogStatus
}

export type CatalogAttributeValueType = 'text' | 'number' | 'single_select' | 'boolean'

export interface CatalogAttributeOption {
  id?: number
  value: string
  position?: number
}

export interface CatalogItemAttribute {
  id?: number
  name: string
  is_required: boolean
  value_type?: CatalogAttributeValueType
  value_type_label?: string
  position?: number
  options: CatalogAttributeOption[]
}

export interface CatalogItemCategorySummary {
  id: number
  name: string
  status: CatalogStatus
}

export interface CatalogItem {
  id: number
  catalog_category_id: number
  category: CatalogItemCategorySummary | null
  code: string
  name: string
  description: string | null
  modality: CatalogModality
  modality_label: string
  unit: CatalogUnit
  unit_label: string
  status: CatalogStatus
  notes: string | null
  attributes_count: number
  attributes: CatalogItemAttribute[]
  created_at: string | null
  updated_at: string | null
}

export interface CatalogAttributePayload {
  id?: number
  name: string
  is_required: boolean
  value_type?: CatalogAttributeValueType
  options: string[]
}

export interface CatalogItemPayload {
  catalog_category_id: number
  code: string
  name: string
  description: string | null
  modality: CatalogModality
  unit: CatalogUnit
  status: CatalogStatus
  notes: string | null
  attributes: CatalogAttributePayload[]
}

export interface CatalogItemListFilters {
  search?: string
  status?: CatalogStatus | ''
  modality?: CatalogModality | ''
  unit?: CatalogUnit | ''
  catalog_category_id?: number | ''
  sort?: 'code' | 'name' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface CatalogCategoryListFilters {
  search?: string
  status?: CatalogStatus | ''
  sort?: 'name' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface CatalogListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface CatalogItemListResult {
  data: CatalogItem[]
  meta: CatalogListMeta
}

export interface CatalogCategoryListResult {
  data: CatalogCategory[]
  meta: CatalogListMeta
}

export interface CatalogPermissions {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

export const emptyCatalogMeta = (): CatalogListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

export const emptyCatalogPermissions = (): CatalogPermissions => ({
  view: false,
  create: false,
  update: false,
  delete: false,
})

export const CATALOG_MODALITY_OPTIONS: Array<{ value: CatalogModality; label: string }> = [
  { value: 'standardized', label: 'Padronizado' },
  { value: 'customizable', label: 'Personalizável' },
]

export const CATALOG_UNIT_OPTIONS: Array<{ value: CatalogUnit; label: string }> = [
  { value: 'unit', label: 'Unidade' },
  { value: 'thousand', label: 'Milheiro' },
  { value: 'square_meter', label: 'Metro quadrado (m²)' },
  { value: 'linear_meter', label: 'Metro linear (m)' },
  { value: 'service', label: 'Serviço' },
]

export const CATALOG_ATTRIBUTE_VALUE_TYPE_OPTIONS: Array<{
  value: CatalogAttributeValueType
  label: string
  hint: string
}> = [
  {
    value: 'text',
    label: 'Texto livre',
    hint: 'Valor informado livremente no orçamento, sem lista prévia de opções.',
  },
  {
    value: 'number',
    label: 'Numérico',
    hint: 'Valor numérico (quantidade, medida ou peso) informado no orçamento.',
  },
  {
    value: 'single_select',
    label: 'Seleção única',
    hint: 'O orçamento aceita apenas uma das opções cadastradas abaixo.',
  },
  {
    value: 'boolean',
    label: 'Sim/Não',
    hint: 'Marca a presença ou ausência da característica no item.',
  },
]

export const catalogAttributeValueTypeLabel = (
  valueType: CatalogAttributeValueType,
): string =>
  CATALOG_ATTRIBUTE_VALUE_TYPE_OPTIONS.find((option) => option.value === valueType)?.label
  ?? valueType

export const catalogAttributeValueTypeHint = (
  valueType: CatalogAttributeValueType,
): string =>
  CATALOG_ATTRIBUTE_VALUE_TYPE_OPTIONS.find((option) => option.value === valueType)?.hint ?? ''

export const catalogModalityLabel = (modality: CatalogModality): string =>
  CATALOG_MODALITY_OPTIONS.find((option) => option.value === modality)?.label ?? modality

export const catalogUnitLabel = (unit: CatalogUnit): string =>
  CATALOG_UNIT_OPTIONS.find((option) => option.value === unit)?.label ?? unit

export const catalogStatusLabel = (status: CatalogStatus): string =>
  status === 'active' ? 'Ativo' : 'Inativo'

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

const permissionsFromPayload = (
  payload: Partial<CatalogPermissions> | null | undefined,
): CatalogPermissions => ({
  view: Boolean(payload?.view),
  create: Boolean(payload?.create),
  update: Boolean(payload?.update),
  delete: Boolean(payload?.delete),
})

const metaFromPayload = (payload: Partial<CatalogListMeta> | null | undefined): CatalogListMeta => ({
  current_page: payload?.current_page ?? 1,
  per_page: payload?.per_page ?? 10,
  total: payload?.total ?? 0,
  last_page: payload?.last_page ?? 1,
  from: payload?.from ?? null,
  to: payload?.to ?? null,
})

export const catalogItemService = {
  async list(filters: CatalogItemListFilters = {}): Promise<CatalogItemListResult> {
    const response = await api.get('/catalog/items', {
      params: buildParams({
        search: filters.search,
        status: filters.status,
        modality: filters.modality,
        unit: filters.unit,
        catalog_category_id: filters.catalog_category_id,
        sort: filters.sort,
        direction: filters.direction,
        page: filters.page,
        per_page: filters.per_page,
      }),
    })

    return {
      data: Array.isArray(response.data?.data) ? (response.data.data as CatalogItem[]) : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<CatalogItem> {
    const response = await api.get(`/catalog/items/${id}`)
    return response.data.data as CatalogItem
  },

  async create(payload: CatalogItemPayload): Promise<CatalogItem> {
    const response = await api.post('/catalog/items', payload)
    return response.data.data as CatalogItem
  },

  async update(id: number | string, payload: CatalogItemPayload): Promise<CatalogItem> {
    const response = await api.put(`/catalog/items/${id}`, payload)
    return response.data.data as CatalogItem
  },

  /** O catálogo nunca exclui item: apenas alterna `status` (SPEC §3.3). */
  async updateStatus(id: number | string, status: CatalogStatus): Promise<CatalogItem> {
    const response = await api.patch(`/catalog/items/${id}/status`, { status })
    return response.data.data as CatalogItem
  },

  /** Categorias ativas da empresa — dados auxiliares do formulário de item. */
  async categories(): Promise<CatalogCategory[]> {
    const response = await api.get('/catalog/items/options')
    const categories = response.data?.data?.categories

    return Array.isArray(categories) ? (categories as CatalogCategory[]) : []
  },

  async permissions(): Promise<CatalogPermissions> {
    const response = await api.get('/catalog/items/permissions')
    return permissionsFromPayload(response.data?.data)
  },
}

export const catalogCategoryService = {
  async list(filters: CatalogCategoryListFilters = {}): Promise<CatalogCategoryListResult> {
    const response = await api.get('/catalog/categories', {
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
      data: Array.isArray(response.data?.data) ? (response.data.data as CatalogCategory[]) : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<CatalogCategory> {
    const response = await api.get(`/catalog/categories/${id}`)
    return response.data.data as CatalogCategory
  },

  async create(payload: CatalogCategoryPayload): Promise<CatalogCategory> {
    const response = await api.post('/catalog/categories', payload)
    return response.data.data as CatalogCategory
  },

  async update(id: number | string, payload: CatalogCategoryPayload): Promise<CatalogCategory> {
    const response = await api.put(`/catalog/categories/${id}`, payload)
    return response.data.data as CatalogCategory
  },

  /**
   * A inativação de categoria NÃO propaga para os itens vinculados
   * (SPEC §3.1): os itens existentes preservam o próprio status.
   */
  async updateStatus(id: number | string, status: CatalogStatus): Promise<CatalogCategory> {
    const response = await api.patch(`/catalog/categories/${id}/status`, { status })
    return response.data.data as CatalogCategory
  },

  /** Categorias ativas — usadas nos filtros da listagem de itens. */
  async options(): Promise<CatalogCategory[]> {
    const response = await api.get('/catalog/categories/options')
    const categories = response.data?.data

    return Array.isArray(categories) ? (categories as CatalogCategory[]) : []
  },

  async permissions(): Promise<CatalogPermissions> {
    const response = await api.get('/catalog/categories/permissions')
    return permissionsFromPayload(response.data?.data)
  },
}

export const catalogService = {
  items: catalogItemService,
  categories: catalogCategoryService,
}

export default catalogService
