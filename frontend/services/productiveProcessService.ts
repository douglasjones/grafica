import api from './api'

/**
 * SPEC GRAF-BASE-03 — contrato de Cadastros técnicos > Processos produtivos.
 *
 * Regras herdadas do núcleo (SPEC GRAF-COM-01 / GRAF-BASE-03 §5):
 * - `company_id` nunca é enviado; o backend resolve o tenant pelo `CompanyContext`;
 * - não existe exclusão: o encerramento do uso é a inativação (`PATCH .../status`);
 * - decimais trafegam como string (`"10.00"`, `"0.5000"`) e a interface
 *   formata em pt-BR;
 * - a categoria do processo é enviada como `productive_process_category_id`;
 * - as operações concentram os vínculos com recursos produtivos e materiais —
 *   os acabamentos são operações de um processo de acabamento (sem entidade
 *   própria);
 * - a listagem é paginada no servidor e os filtros só aceitam os campos
 *   previstos pelos requests do backend.
 */

export type ProductiveProcessStatus = 'active' | 'inactive'

export interface ProductiveProcessCategory {
  id: number
  name: string
  description: string | null
  status: ProductiveProcessStatus
  status_label: string
  processes_count: number | null
  created_at: string | null
  updated_at: string | null
}

export interface ProductiveProcessCategoryPayload {
  name: string
  description: string | null
  status: ProductiveProcessStatus
}

export interface ProductiveProcessCategoryOption {
  id: number
  name: string
}

export interface ProductiveProcess {
  id: number
  code: string
  name: string
  description: string | null
  category_id: number | null
  category_name: string | null
  sequence: number
  status: ProductiveProcessStatus
  status_label: string
  notes: string | null
  operations_count: number | null
  created_at: string | null
  updated_at: string | null
}

export interface ProductiveProcessPayload {
  code: string
  name: string
  description: string | null
  productive_process_category_id: number | null
  sequence: number | null
  status: ProductiveProcessStatus
  notes: string | null
}

export interface ProductiveProcessOption {
  id: number
  code: string
  name: string
  sequence: number
}

export interface ProductiveOperationResourceLink {
  id: number
  code: string | null
  name: string | null
  type: string | null
  type_label: string | null
  hourly_cost: string | null
  status: ProductiveProcessStatus | null
  is_active: boolean
  quantity: string
  is_primary: boolean
}

export interface ProductiveOperationMaterialLink {
  id: number
  code: string | null
  name: string | null
  unit: string | null
  unit_label: string | null
  reference_cost: string | null
  status: ProductiveProcessStatus | null
  is_active: boolean
  quantity: string
}

export interface ProductiveOperation {
  id: number
  code: string
  name: string
  description: string | null
  process_id: number
  process_code: string | null
  process_name: string | null
  sequence: number
  setup_time_minutes: string
  run_time_minutes: string | null
  status: ProductiveProcessStatus
  status_label: string
  notes: string | null
  resources: ProductiveOperationResourceLink[]
  materials: ProductiveOperationMaterialLink[]
  resources_count: number
  materials_count: number
  created_at: string | null
  updated_at: string | null
}

export interface ProductiveOperationPayload {
  productive_process_id: number | null
  code: string
  name: string
  description: string | null
  sequence: number | null
  setup_time_minutes: number | null
  run_time_minutes: number | null
  status: ProductiveProcessStatus
  notes: string | null
  resources: Array<{ id: number; quantity: number | null; is_primary: boolean }>
  materials: Array<{ id: number; quantity: number | null; unit: string | null }>
}

export interface ProductiveOperationProcessOption {
  id: number
  code: string
  name: string
  sequence: number
}

export interface ProductiveOperationResourceOption {
  id: number
  code: string
  name: string
  type: string | null
  type_label: string | null
  hourly_cost: string
}

export interface ProductiveOperationMaterialOption {
  id: number
  code: string
  name: string
  unit: string | null
  unit_label: string | null
  reference_cost: string
}

export interface ProductiveOperationFormOptions {
  processes: ProductiveOperationProcessOption[]
  resources: ProductiveOperationResourceOption[]
  materials: ProductiveOperationMaterialOption[]
}

export interface ProductiveAbilities {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

export interface ProductiveListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface ProductiveProcessCategoryListFilters {
  search?: string
  status?: ProductiveProcessStatus | ''
  sort?: 'name' | 'created_at' | 'status'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface ProductiveProcessListFilters {
  search?: string
  status?: ProductiveProcessStatus | ''
  category_id?: number | ''
  sort?: 'code' | 'name' | 'sequence' | 'status' | 'created_at'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface ProductiveOperationListFilters {
  search?: string
  status?: ProductiveProcessStatus | ''
  process_id?: number | ''
  sort?: 'code' | 'name' | 'sequence' | 'status' | 'created_at'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface ProductiveListResult<T> {
  data: T[]
  meta: ProductiveListMeta
}

export const PRODUCTIVE_STATUS_OPTIONS: Array<{
  value: ProductiveProcessStatus
  label: string
}> = [
  { value: 'active', label: 'Ativo' },
  { value: 'inactive', label: 'Inativo' },
]

export const productiveStatusLabel = (status: ProductiveProcessStatus | string): string =>
  PRODUCTIVE_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status

export const emptyProductiveListMeta = (): ProductiveListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

export const emptyProductiveAbilities = (): ProductiveAbilities => ({
  view: false,
  create: false,
  update: false,
  delete: false,
})

export const emptyOperationFormOptions = (): ProductiveOperationFormOptions => ({
  processes: [],
  resources: [],
  materials: [],
})

const formatDecimal = (
  value: string | number | null | undefined,
  maximumFractionDigits: number,
): string => {
  if (value === null || value === undefined || value === '') return '-'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return '-'

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(parsed)
}

/** Tempo em minutos (`"10.00"` → `"10 min"`, `"0.5000"` → `"0,5 min"`). */
export const formatMinutes = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '-'

  const formatted = formatDecimal(value, 2)

  return formatted === '-' ? '-' : `${formatted} min`
}

/** Quantidade dos vínculos de operação, com até 4 casas decimais. */
export const formatQuantity = (value: string | number | null | undefined): string =>
  formatDecimal(value, 4)

/** Custo unitário (recurso/matéria-prima) com até 4 casas decimais. */
export const formatUnitCost = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '-'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return '-'

  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(parsed)
}

/** Rótulo do seletor de processo (`"IMP · Impressão offset"`). */
export const processOptionLabel = (
  process: Pick<ProductiveOperationProcessOption, 'code' | 'name'>,
): string => (process.code ? `${process.code} · ${process.name}` : process.name)

/** Rótulo do seletor de recurso produtivo (`"IMP-01 · Impressora offset"`). */
export const resourceOptionLabel = (
  resource: Pick<ProductiveOperationResourceOption, 'code' | 'name'>,
): string => (resource.code ? `${resource.code} · ${resource.name}` : resource.name)

/** Rótulo do seletor de material (`"PAP-300 · Couché 300g"`). */
export const materialOptionLabel = (
  material: Pick<ProductiveOperationMaterialOption, 'code' | 'name'>,
): string => (material.code ? `${material.code} · ${material.name}` : material.name)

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
  payload: Partial<ProductiveListMeta> | null | undefined,
): ProductiveListMeta => ({
  current_page: payload?.current_page ?? 1,
  per_page: payload?.per_page ?? 10,
  total: payload?.total ?? 0,
  last_page: payload?.last_page ?? 1,
  from: payload?.from ?? null,
  to: payload?.to ?? null,
})

const abilitiesFromPayload = (
  payload: Partial<ProductiveAbilities> | null | undefined,
): ProductiveAbilities => ({
  view: Boolean(payload?.view),
  create: Boolean(payload?.create),
  update: Boolean(payload?.update),
  delete: Boolean(payload?.delete),
})
export const productiveProcessCategoryService = {
  async list(
    filters: ProductiveProcessCategoryListFilters = {},
  ): Promise<ProductiveListResult<ProductiveProcessCategory>> {
    const response = await api.get('/productive-process-categories', {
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
      data: Array.isArray(response.data?.data)
        ? (response.data.data as ProductiveProcessCategory[])
        : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<ProductiveProcessCategory> {
    const response = await api.get(`/productive-process-categories/${id}`)
    return response.data.data as ProductiveProcessCategory
  },

  async create(payload: ProductiveProcessCategoryPayload): Promise<ProductiveProcessCategory> {
    const response = await api.post('/productive-process-categories', payload)
    return response.data.data as ProductiveProcessCategory
  },

  async update(
    id: number | string,
    payload: ProductiveProcessCategoryPayload,
  ): Promise<ProductiveProcessCategory> {
    const response = await api.put(`/productive-process-categories/${id}`, payload)
    return response.data.data as ProductiveProcessCategory
  },

  /** Categorias nunca são excluídas: apenas alternam `status` (SPEC §4.1). */
  async updateStatus(
    id: number | string,
    status: ProductiveProcessStatus,
  ): Promise<ProductiveProcessCategory> {
    const response = await api.patch(`/productive-process-categories/${id}/status`, { status })
    return response.data.data as ProductiveProcessCategory
  },

  /** Categorias ativas da empresa — dados auxiliares de seletores. */
  async options(): Promise<ProductiveProcessCategoryOption[]> {
    const response = await api.get('/productive-process-categories/options')
    const options = response.data?.data

    return Array.isArray(options) ? (options as ProductiveProcessCategoryOption[]) : []
  },

  async permissions(): Promise<ProductiveAbilities> {
    const response = await api.get('/productive-process-categories/permissions')
    return abilitiesFromPayload(response.data?.data)
  },
}


export const productiveProcessService = {
  async list(
    filters: ProductiveProcessListFilters = {},
  ): Promise<ProductiveListResult<ProductiveProcess>> {
    const response = await api.get('/productive-processes', {
      params: buildParams({
        search: filters.search,
        status: filters.status,
        category_id: filters.category_id,
        sort: filters.sort,
        direction: filters.direction,
        page: filters.page,
        per_page: filters.per_page,
      }),
    })

    return {
      data: Array.isArray(response.data?.data)
        ? (response.data.data as ProductiveProcess[])
        : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<ProductiveProcess> {
    const response = await api.get(`/productive-processes/${id}`)
    return response.data.data as ProductiveProcess
  },

  async create(payload: ProductiveProcessPayload): Promise<ProductiveProcess> {
    const response = await api.post('/productive-processes', payload)
    return response.data.data as ProductiveProcess
  },

  async update(
    id: number | string,
    payload: ProductiveProcessPayload,
  ): Promise<ProductiveProcess> {
    const response = await api.put(`/productive-processes/${id}`, payload)
    return response.data.data as ProductiveProcess
  },

  /** Processos nunca são excluídos: apenas alternam `status` (SPEC §4.2). */
  async updateStatus(
    id: number | string,
    status: ProductiveProcessStatus,
  ): Promise<ProductiveProcess> {
    const response = await api.patch(`/productive-processes/${id}/status`, { status })
    return response.data.data as ProductiveProcess
  },

  /** Processos ativos da empresa — dados auxiliares de seletores. */
  async options(): Promise<ProductiveProcessOption[]> {
    const response = await api.get('/productive-processes/options')
    const options = response.data?.data

    return Array.isArray(options) ? (options as ProductiveProcessOption[]) : []
  },

  async permissions(): Promise<ProductiveAbilities> {
    const response = await api.get('/productive-processes/permissions')
    return abilitiesFromPayload(response.data?.data)
  },
}


export const productiveOperationService = {
  async list(
    filters: ProductiveOperationListFilters = {},
  ): Promise<ProductiveListResult<ProductiveOperation>> {
    const response = await api.get('/productive-operations', {
      params: buildParams({
        search: filters.search,
        status: filters.status,
        process_id: filters.process_id,
        sort: filters.sort,
        direction: filters.direction,
        page: filters.page,
        per_page: filters.per_page,
      }),
    })

    return {
      data: Array.isArray(response.data?.data)
        ? (response.data.data as ProductiveOperation[])
        : [],
      meta: metaFromPayload(response.data?.meta),
    }
  },

  async get(id: number | string): Promise<ProductiveOperation> {
    const response = await api.get(`/productive-operations/${id}`)
    return response.data.data as ProductiveOperation
  },

  async create(payload: ProductiveOperationPayload): Promise<ProductiveOperation> {
    const response = await api.post('/productive-operations', payload)
    return response.data.data as ProductiveOperation
  },

  async update(
    id: number | string,
    payload: ProductiveOperationPayload,
  ): Promise<ProductiveOperation> {
    const response = await api.put(`/productive-operations/${id}`, payload)
    return response.data.data as ProductiveOperation
  },

  /** Operações nunca são excluídas: apenas alternam `status` (SPEC §4.3). */
  async updateStatus(
    id: number | string,
    status: ProductiveProcessStatus,
  ): Promise<ProductiveOperation> {
    const response = await api.patch(`/productive-operations/${id}/status`, { status })
    return response.data.data as ProductiveOperation
  },

  /** Processos, recursos e materiais ativos — seletores do formulário. */
  async options(): Promise<ProductiveOperationFormOptions> {
    const response = await api.get('/productive-operations/options')
    const payload = response.data?.data

    return {
      processes: Array.isArray(payload?.processes)
        ? (payload.processes as ProductiveOperationProcessOption[])
        : [],
      resources: Array.isArray(payload?.resources)
        ? (payload.resources as ProductiveOperationResourceOption[])
        : [],
      materials: Array.isArray(payload?.materials)
        ? (payload.materials as ProductiveOperationMaterialOption[])
        : [],
    }
  },

  async permissions(): Promise<ProductiveAbilities> {
    const response = await api.get('/productive-operations/permissions')
    return abilitiesFromPayload(response.data?.data)
  },
}

export default productiveProcessService

