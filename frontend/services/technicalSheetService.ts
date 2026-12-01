import api from './api'

/**
 * SPEC GRAF-BASE-04.B — contrato de Cadastros técnicos > Fichas técnicas.
 *
 * Regras herdadas do contrato 04.B0:
 * - a ficha é a variante produtiva de um item do catálogo; todo conteúdo
 *   (etapas, recursos, materiais e variáveis) pertence a uma versão;
 * - `company_id` nunca é enviado — o backend resolve o tenant pelo contexto;
 * - decimais viajam como string na escala da coluna e `null` nunca vira `0`
 *   (R-04): "não declarado" e "zero" são diferentes;
 * - rótulos (`*_label`) vêm do backend; o frontend não duplica dicionário;
 * - nenhum fator de conversão é inferido (DA-07/R-05): unidade diferente sem
 *   fator declarado é recusada pela gravação, não corrigida na interface;
 * - não existe exclusão de versão ativa: descartar só vale para rascunho e
 *   inativar é a retirada de uso.
 */

export type TechnicalSheetStatus = 'active' | 'draft' | 'inactive'

export type TechnicalSheetVersionStatus = 'active' | 'draft' | 'inactive'

export type TechnicalSheetConsumptionMode = 'per_unit' | 'per_batch'

/**
 * GRAF-BASE-04.R13-F2 — origem do custo de preparação da etapa.
 *
 * Espelha `TechnicalSheetStage::SETUP_COST_MODES` (F1). O valor gravado é sempre
 * um destes três; a ausência (`null`) é lida pelo servidor como `stage`.
 */
export type TechnicalSheetSetupCostMode = 'stage' | 'resource' | 'stage_plus_resource'

export type TechnicalSheetVariableSource = 'manual' | 'catalog_attribute'

export type TechnicalSheetVariableValueType = 'text' | 'number' | 'boolean' | 'single_select'

export interface TechnicalSheetAbilities {
  view: boolean
  create: boolean
  update: boolean
  delete: boolean
}

export interface TechnicalSheetListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface TechnicalSheetUnitOption {
  code: string
  label: string
  /** Dimensão física (`count`, `mass`, `volume`, `length`, `area`, `service`). */
  dimension: string
}

export interface TechnicalSheetItemOption {
  id: number
  code: string
  name: string
  unit: string
  unit_label: string
}

export interface TechnicalSheetOperationOption {
  id: number
  code: string
  name: string
  process_id: number | null
  process_name: string | null
}

export interface TechnicalSheetResourceOption {
  id: number
  code: string
  name: string
  type: string | null
  type_label: string | null
  capacity_unit: string | null
  capacity_unit_label: string | null
  /** R13-F2: custo fixo de preparação do cadastro do recurso (por lote). */
  fixed_setup_cost: string | null
}

/** R13-F2: uma modalidade de preparação com o rótulo resolvido pelo servidor. */
export interface TechnicalSheetSetupCostModeOption {
  value: TechnicalSheetSetupCostMode
  label: string
}

export interface TechnicalSheetMaterialOption {
  id: number
  code: string
  name: string
  unit: string
  unit_label: string
}

export interface TechnicalSheetAttributeOptionValue {
  id: number
  value: string
}

export interface TechnicalSheetAttributeOption {
  id: number
  name: string
  value_type: string
  value_type_label: string
  options: TechnicalSheetAttributeOptionValue[]
}

export interface TechnicalSheetFormOptions {
  items: TechnicalSheetItemOption[]
  operations: TechnicalSheetOperationOption[]
  resources: TechnicalSheetResourceOption[]
  materials: TechnicalSheetMaterialOption[]
  units: TechnicalSheetUnitOption[]
  /** Só vem preenchido quando `/options?catalog_item_id=` é informado (§5.11). */
  attributes: TechnicalSheetAttributeOption[]
  /**
   * R13-F2: modalidades de preparação com os rótulos do modelo
   * (`TechnicalSheetStage::SETUP_COST_MODE_LABELS`). Lista vazia/ausente só
   * acontece em resposta antiga — o editor cai no vocabulário local.
   */
  setup_cost_modes: TechnicalSheetSetupCostModeOption[]
}

/**
 * Impedimento de cálculo (R-16). `path` aponta para o campo no payload da
 * versão, ex.: `stages.0.materials.1.base_unit_factor`.
 */
export interface TechnicalSheetCalculationBlocker {
  code: string
  message: string
  path: string
}

export interface TechnicalSheetStageResource {
  id: number
  productive_resource_id: number
  resource_code: string | null
  resource_name: string | null
  resource_type: string | null
  resource_is_active: boolean
  quantity: string
  is_primary: boolean
  /** R13-F2: custo fixo de preparação do recurso, por lote (`fixed × multiplicidade`). */
  fixed_setup_cost: string | null
  notes: string | null
}

export interface TechnicalSheetStageMaterial {
  id: number
  material_id: number
  material_code: string | null
  material_name: string | null
  material_unit: string | null
  material_unit_label: string | null
  material_is_active: boolean
  consumption_mode: TechnicalSheetConsumptionMode
  consumption_mode_label: string
  quantity: string
  unit: string
  unit_label: string | null
  material_unit_factor: string | null
  base_unit_factor: string | null
  waste_percent: string | null
  notes: string | null
}

export interface TechnicalSheetStage {
  id: number
  sequence: number
  label: string | null
  productive_operation_id: number
  operation_code: string | null
  operation_name: string | null
  operation_is_active: boolean
  setup_time_minutes: string | null
  setup_cost: string | null
  /** R13-F2: modalidade efetiva normalizada pelo servidor (nunca `null`). */
  setup_cost_mode: TechnicalSheetSetupCostMode
  setup_cost_mode_label: string
  run_time_minutes: string | null
  is_outsourced: boolean
  is_parallelizable: boolean
  outsourced_supplier_name: string | null
  outsourced_cost: string | null
  outsourced_cost_basis: TechnicalSheetConsumptionMode | null
  outsourced_cost_basis_label: string | null
  notes: string | null
  resources: TechnicalSheetStageResource[]
  materials: TechnicalSheetStageMaterial[]
}

export interface TechnicalSheetVariable {
  id: number
  name: string
  source: TechnicalSheetVariableSource
  source_label: string
  catalog_item_attribute_id: number | null
  attribute_name: string | null
  attribute_value_type: string | null
  value_type: TechnicalSheetVariableValueType
  value_type_label: string
  value: string
  unit: string | null
  unit_label: string | null
  position: number
  notes: string | null
}

export interface TechnicalSheetVersion {
  id: number
  technical_sheet_id: number
  version: number
  origin_version_id: number | null
  status: TechnicalSheetVersionStatus
  status_label: string
  is_editable: boolean
  base_quantity: string
  base_unit: string
  base_unit_label: string | null
  commercial_unit: string
  commercial_unit_label: string | null
  commercial_unit_factor: string | null
  notes: string | null
  effective_from: string | null
  activated_at: string | null
  inactivated_at: string | null
  calculation_ready: boolean
  calculation_blockers: TechnicalSheetCalculationBlocker[]
  stages: TechnicalSheetStage[]
  variables: TechnicalSheetVariable[]
  stages_count: number
  resources_count: number
  materials_count: number
  variables_count: number
  created_at: string | null
  updated_at: string | null
  created_by_name: string | null
}

export interface TechnicalSheetVersionSummary {
  id: number
  version: number
  status: TechnicalSheetVersionStatus
  status_label: string
  origin_version_id: number | null
  base_quantity: string
  base_unit: string
  base_unit_label: string | null
  stages_count: number
  calculation_ready: boolean
  activated_at: string | null
  inactivated_at: string | null
  created_at: string | null
  created_by_name: string | null
}

export interface TechnicalSheetSummary {
  id: number
  code: string
  name: string
  notes: string | null
  catalog_item_id: number
  catalog_item_code: string | null
  catalog_item_name: string | null
  catalog_item_unit: string | null
  /** Status derivado das versões: `active` > `draft` > `inactive` (§5.8). */
  status: TechnicalSheetStatus
  status_label: string
  current_version: TechnicalSheetVersionSummary | null
  draft_version: { id: number; version: number } | null
  last_version_number: number
  versions_count: number
  updated_at: string | null
  created_at: string | null
}

export interface TechnicalSheetDetail extends TechnicalSheetSummary {
  versions: TechnicalSheetVersionSummary[]
  current_version: TechnicalSheetVersion | null
}

/**
 * SPEC GRAF-BASE-04.C1 — composição de custo da versão ativa.
 *
 * O recorte é o mesmo da conta do backend: material (C1), tempo de máquina
 * (C2), preparação e custo fixo por lote inteiro (C3/D-3) e terceirizado
 * adicional (C5). Todos os valores chegam prontos, já arredondados na saída
 * (C7: dinheiro com 4 casas, quantidades com 6) — o frontend **não** recalcula
 * nenhum total.
 */
export interface TechnicalSheetCostMaterial {
  id: number
  material_id: number
  material_code: string | null
  material_name: string | null
  consumption_mode: TechnicalSheetConsumptionMode
  consumption_mode_label: string
  unit: string
  unit_label: string | null
  material_unit: string | null
  material_unit_label: string | null
  /** `f_m` (C6): único fator que converte consumo; `f_b` não entra na conta. */
  material_unit_factor: string | null
  declared_quantity: string
  consumed_base_quantity: string
  consumed_material_quantity: string
  consumed_with_waste_quantity: string
  waste_percent: string
  unit_cost: string
  cost: string
}

export interface TechnicalSheetCostResource {
  id: number
  productive_resource_id: number
  code: string | null
  name: string | null
  is_primary: boolean
  /** Multiplicidade do recurso na etapa (ex.: 2 operadores). */
  quantity: string
  hourly_cost: string
  minutes: string
  cost: string
  /*
   * R13-F1 — decomposição da preparação por recurso. Aditivo: respostas
   * anteriores a esta entrega (cache) não trazem as chaves, por isso são
   * opcionais e a tela só apresenta o que veio.
   */
  /** Custo fixo de preparação do cadastro (`productive_resources`). */
  fixed_setup_cost?: string
  /** `fixed_setup_cost × quantity` — preparação por lote do lote iniciado. */
  setup_per_batch?: string
  /** Preparação do recurso no período (`setup_per_batch × lotes`). */
  setup_cost?: string
  /** Essa parcela já entra em `totals.setup`? `false` = apenas informativa. */
  setup_cost_charged?: boolean
}

/** Parcela de preparação declarada **na etapa** (R13-F1). */
export interface TechnicalSheetCostSetupStageParcel {
  /** A etapa declarou `setup_cost`? `false` = campo vazio no cadastro. */
  declared: boolean
  per_batch: string
  /** Valor do período (`per_batch × lotes`). */
  amount: string
  /** A modalidade cobra esta parcela? `false` = apenas informativa. */
  charged: boolean
}

/** Parcela de preparação dos **recursos vinculados** (R13-F1). */
export interface TechnicalSheetCostSetupResourceParcel {
  per_batch: string
  amount: string
  charged: boolean
  /** Quantos recursos estão vinculados à etapa (`0` = nenhum). */
  count: number
}

/**
 * GRAF-BASE-04.R13-F1 — composição oficial da preparação de uma etapa.
 *
 * Quem decide o que é cobrado é o motor, a partir de `setup_cost_mode`; a tela
 * apenas lê `charged`/`not_charged_total` e nunca soma parcelas por conta.
 */
export interface TechnicalSheetCostSetupBreakdown {
  mode: TechnicalSheetSetupCostMode
  mode_label: string
  /** Lotes inteiros pagos na preparação (`ceil(Q / BQ)`, C3/D-3). */
  batches: number
  stage: TechnicalSheetCostSetupStageParcel
  resources: TechnicalSheetCostSetupResourceParcel
  /** Soma das parcelas cobradas — idêntica a `stages[].setup_cost`. */
  charged_total: string
  /** Soma das parcelas que a modalidade **não** cobra. */
  not_charged_total: string
}

export interface TechnicalSheetCostStage {
  id: number
  sequence: number
  label: string
  productive_operation_id: number
  operation_code: string | null
  operation_name: string | null
  is_outsourced: boolean
  outsourced_cost_basis: TechnicalSheetConsumptionMode | null
  outsourced_cost_basis_label: string | null
  run_minutes: string
  setup_minutes: string
  total_minutes: string
  materials: TechnicalSheetCostMaterial[]
  resources: TechnicalSheetCostResource[]
  materials_cost: string
  time_cost: string
  /** Preparação **cobrada** na etapa (soma das parcelas da modalidade). */
  setup_cost: string
  outsourced_cost: string
  total: string
  /*
   * R13-F1 — parcelas de preparação da etapa (aditivas e opcionais pelo mesmo
   * motivo dos campos de `TechnicalSheetCostResource`).
   */
  /** `setup_cost` declarado na etapa, sem multiplicar por lotes. */
  setup_cost_declared?: string
  /** Parcela da etapa cobrada no período (`0` quando a modalidade não cobra). */
  setup_cost_stage?: string
  /** Parcela dos recursos cobrada no período (`0` quando não cobra). */
  setup_cost_resource?: string
  setup_cost_mode?: TechnicalSheetSetupCostMode
  /** Rótulo vindo do servidor (`TechnicalSheetStage::SETUP_COST_MODE_LABELS`). */
  setup_cost_mode_label?: string
  setup_breakdown?: TechnicalSheetCostSetupBreakdown
}

export interface TechnicalSheetCostTotals {
  materials: string
  time: string
  setup: string
  /** R13-F1: `setup` decomposto — `setup_stage + setup_resource = setup`. */
  setup_stage?: string
  setup_resource?: string
  outsourced: string
  total: string
  /** Custo por unidade produzida (`total / Q`), já dividido no backend. */
  unit_cost: string
}

export interface TechnicalSheetCostResult {
  technical_sheet_id: number
  technical_sheet_version_id: number
  version: number
  status: TechnicalSheetVersionStatus
  status_label: string
  base_quantity: string
  base_unit: string
  base_unit_label: string | null
  quantity: string
  /** `ceil(Q / BQ)` — lotes inteiros que pagam preparação (C3/D-3). */
  setup_batches: number
  commercial_unit: string | null
  commercial_unit_label: string | null
  commercial_unit_factor: string | null
  /** Quantidade na unidade comercial; `null` quando não há fator declarado. */
  commercial_quantity: string | null
  totals: TechnicalSheetCostTotals
  stages: TechnicalSheetCostStage[]
  calculated_at: string | null
}

export interface TechnicalSheetListFilters {
  q?: string
  catalog_item_id?: number | ''
  status?: TechnicalSheetStatus | ''
  sort?: 'code' | 'name' | 'created_at' | 'updated_at'
  direction?: 'asc' | 'desc'
  page?: number
  per_page?: number
}

export interface TechnicalSheetListResult {
  data: TechnicalSheetSummary[]
  meta: TechnicalSheetListMeta
}

export interface TechnicalSheetVersionListResult {
  data: TechnicalSheetVersionSummary[]
  meta: TechnicalSheetListMeta
}

export interface TechnicalSheetStageResourcePayload {
  id?: number
  productive_resource_id: number
  quantity: number | null
  is_primary: boolean
  notes: string | null
}

export interface TechnicalSheetStageMaterialPayload {
  id?: number
  material_id: number
  consumption_mode: TechnicalSheetConsumptionMode
  quantity: number | null
  unit: string
  material_unit_factor?: number | null
  base_unit_factor?: number | null
  waste_percent: number | null
  notes: string | null
}

export interface TechnicalSheetStagePayload {
  id?: number
  sequence: number
  productive_operation_id: number
  label: string | null
  setup_time_minutes: number | null
  setup_cost: number | null
  /** R13-F2: sempre enviado — a modalidade é decisão explícita da etapa. */
  setup_cost_mode: TechnicalSheetSetupCostMode
  run_time_minutes: number | null
  is_parallelizable: boolean
  is_outsourced: boolean
  outsourced_cost: number | null
  outsourced_cost_basis: TechnicalSheetConsumptionMode | null
  outsourced_supplier_name: string | null
  notes: string | null
  resources: TechnicalSheetStageResourcePayload[]
  materials: TechnicalSheetStageMaterialPayload[]
}

export interface TechnicalSheetVariablePayload {
  id?: number
  name: string
  source: TechnicalSheetVariableSource
  catalog_item_attribute_id: number | null
  value_type: TechnicalSheetVariableValueType
  value: string
  unit: string | null
  position: number | null
  notes: string | null
}

export interface TechnicalSheetVersionPayload {
  base_quantity: number | null
  base_unit: string
  commercial_unit_factor: number | null
  effective_from: string | null
  notes: string | null
  stages: TechnicalSheetStagePayload[]
  variables: TechnicalSheetVariablePayload[]
}

export interface TechnicalSheetPayload {
  catalog_item_id: number
  code: string
  name: string
  notes: string | null
  version: TechnicalSheetVersionPayload
}

export interface TechnicalSheetIdentityPayload {
  catalog_item_id: number
  code: string
  name: string
  notes: string | null
}

export const TECHNICAL_SHEET_STATUS_OPTIONS: Array<{
  value: TechnicalSheetStatus
  label: string
}> = [
  { value: 'active', label: 'Ativa' },
  { value: 'draft', label: 'Rascunho' },
  { value: 'inactive', label: 'Inativa' },
]

export const TECHNICAL_SHEET_CONSUMPTION_MODE_OPTIONS: Array<{
  value: TechnicalSheetConsumptionMode
  label: string
}> = [
  { value: 'per_unit', label: 'Por unidade produzida' },
  { value: 'per_batch', label: 'Por lote base' },
]

export const TECHNICAL_SHEET_VARIABLE_SOURCE_OPTIONS: Array<{
  value: TechnicalSheetVariableSource
  label: string
}> = [
  { value: 'manual', label: 'Manual' },
  { value: 'catalog_attribute', label: 'Característica do item' },
]

/** Tipos aceitos por variável manual (P-B0-04: sem lista fechada não há `single_select`). */
export const TECHNICAL_SHEET_MANUAL_VALUE_TYPE_OPTIONS: Array<{
  value: TechnicalSheetVariableValueType
  label: string
}> = [
  { value: 'text', label: 'Texto' },
  { value: 'number', label: 'Número' },
  { value: 'boolean', label: 'Sim/Não' },
]

export const emptyTechnicalSheetAbilities = (): TechnicalSheetAbilities => ({
  view: false,
  create: false,
  update: false,
  delete: false,
})

export const emptyTechnicalSheetListMeta = (): TechnicalSheetListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

export const technicalSheetStatusLabel = (status: string): string =>
  TECHNICAL_SHEET_STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status

/**
 * Dimensões físicas do vocabulário de unidades (`/options` → `units[].dimension`).
 * GRAF-UX-03-F2 (P-2.3): usadas para explicar por que um fator é (ou não é)
 * exigido — nenhuma conversão acontece no frontend.
 */
export const TECHNICAL_SHEET_UNIT_DIMENSION_LABELS: Record<string, string> = {
  count: 'contagem',
  mass: 'massa',
  volume: 'volume',
  length: 'comprimento',
  area: 'área',
  service: 'serviço',
}

export const technicalSheetUnitDimensionLabel = (dimension: string): string =>
  TECHNICAL_SHEET_UNIT_DIMENSION_LABELS[dimension] ?? dimension

export const technicalSheetStatusBadgeClass = (status: string): string => {
  if (status === 'active') return 'badge badge-active'
  if (status === 'draft') return 'badge badge-suspended'

  return 'badge badge-inactive'
}

/** `2026-10-21T12:00:00-03:00` / `2026-10-21` → `21/10/2026`. */
export const formatTechnicalSheetDate = (value: string | null | undefined): string => {
  if (!value) return '-'

  const datePart = value.slice(0, 10)
  const [year, month, day] = datePart.split('-')

  if (!year || !month || !day) return '-'

  return `${day}/${month}/${year}`
}

/**
 * Quantidade base da versão com a unidade já rotulada pelo backend. Nenhuma
 * conversão acontece aqui: a conta de custo pertence à 04.C.
 */
export const formatBaseQuantity = (
  quantity: string | null | undefined,
  unitLabel: string | null | undefined,
): string => {
  if (quantity === null || quantity === undefined || quantity === '') return '-'

  const normalized = quantity.includes('.')
    ? quantity.replace(/0+$/, '').replace(/\.$/, '')
    : quantity

  return unitLabel ? `${normalized} ${unitLabel}` : normalized
}

const decimalFormatter = (minimumFractionDigits: number, maximumFractionDigits: number) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits, maximumFractionDigits })

const formatDecimalToString = (
  value: string | number | null | undefined,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
): string => {
  if (value === null || value === undefined || value === '') return '-'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return '-'

  return decimalFormatter(minimumFractionDigits, maximumFractionDigits).format(parsed)
}

/**
 * Dinheiro do motor de custo (C7: 4 casas na saída). A formatação é apenas
 * de apresentação — nenhum valor é recalculado ou re-arredondado aqui.
 */
export const formatTechnicalSheetMoney = (value: string | number | null | undefined): string =>
  formatDecimalToString(value, 2, 4)

/** Quantidades do motor de custo (6 casas na saída): consumo, perda, multiplicidade. */
export const formatTechnicalSheetQuantity = (value: string | number | null | undefined): string =>
  formatDecimalToString(value, 0, 6)

/** Minutos do motor de custo (4 casas na saída): execução, preparação e total. */
export const formatTechnicalSheetMinutes = (value: string | number | null | undefined): string =>
  formatDecimalToString(value, 0, 4)

/**
 * Mesma máscara aceita por `TechnicalSheetCostRequest` (§9.5): decimal simples,
 * no máximo 10 dígitos inteiros e 4 casas. Notação científica é recusada porque
 * o motor trabalha com string decimal (C7), nunca com `float`.
 */
export const TECHNICAL_SHEET_COST_QUANTITY_PATTERN = /^\d{1,10}(\.\d{1,4})?$/

/** Vírgula decimal do teclado pt-BR vira ponto antes de sair para a API. */
export const technicalSheetCostQuantityFromInput = (raw: string): string =>
  raw.trim().replace(',', '.')

/** `0`, `0.0000`, `000` — quantidade que não produz nada (sem passar por `float`). */
export const isTechnicalSheetCostQuantityZero = (quantity: string): boolean =>
  quantity.replace(/[0.]/g, '') === ''

type TechnicalSheetApiErrorPayload = {
  response?: {
    status?: number
    data?: {
      code?: string
      message?: string
      errors?: Record<string, unknown>
    }
  }
}

const technicalSheetApiErrorPayload = (error: unknown): TechnicalSheetApiErrorPayload | null =>
  typeof error === 'object' && error !== null ? (error as TechnicalSheetApiErrorPayload) : null

/** Status HTTP do erro da API (409 = versão não ativa; 422 = pendências). */
export const technicalSheetCostErrorStatus = (error: unknown): number | null =>
  technicalSheetApiErrorPayload(error)?.response?.status ?? null

/** `version.not_active` — espelho do código do backend para não duplicar string. */
export const TECHNICAL_SHEET_COST_CODE_VERSION_NOT_ACTIVE = 'version.not_active'

/**
 * 409 de `version.not_active` (D-5): conflito de estado, não erro de campo —
 * a tela deve oferecer a versão ativa, nunca exibir como pendência do roteiro.
 */
export const isTechnicalSheetCostVersionNotActiveError = (error: unknown): boolean => {
  const payload = technicalSheetApiErrorPayload(error)

  if (payload?.response?.status !== 409) return false

  return payload.response?.data?.code === TECHNICAL_SHEET_COST_CODE_VERSION_NOT_ACTIVE
}

/**
 * Pendências do cálculo (422, envelope `errors.calculation_blockers`).
 *
 * Reaproveita o mesmo formato de `calculation_blockers` da aptidão do 04.B, para
 * a tela usar o mesmo componente (`TechnicalSheetBlockerList`). A mensagem vem
 * pronta do backend; o frontend não reavalia nem reordena.
 */
export const technicalSheetCostBlockersFromError = (
  error: unknown,
): TechnicalSheetCalculationBlocker[] => {
  const blockers = technicalSheetApiErrorPayload(error)?.response?.data?.errors
    ?.calculation_blockers

  if (!Array.isArray(blockers)) return []

  return blockers.filter(
    (blocker): blocker is TechnicalSheetCalculationBlocker =>
      typeof blocker === 'object'
      && blocker !== null
      && typeof (blocker as TechnicalSheetCalculationBlocker).code === 'string'
      && typeof (blocker as TechnicalSheetCalculationBlocker).message === 'string',
  )
}

/**
 * D-2 — espelho dos códigos de `TechnicalSheetCostService` (`material.zero_cost`
 * e `stage.resource_zero_cost`). Servem **apenas** para a tela saber que o
 * bloqueio é de cadastro de custo, não do roteiro; nenhum valor é reavaliado.
 */
export const TECHNICAL_SHEET_COST_CODE_MATERIAL_ZERO_COST = 'material.zero_cost'

export const TECHNICAL_SHEET_COST_CODE_RESOURCE_ZERO_COST = 'stage.resource_zero_cost'

const TECHNICAL_SHEET_COST_ZERO_COST_CODES: string[] = [
  TECHNICAL_SHEET_COST_CODE_MATERIAL_ZERO_COST,
  TECHNICAL_SHEET_COST_CODE_RESOURCE_ZERO_COST,
]

/** Pendência de custo zero (D-2): corrigida no cadastro do material/recurso. */
export const isTechnicalSheetCostZeroCostBlocker = (
  blocker: TechnicalSheetCalculationBlocker,
): boolean => TECHNICAL_SHEET_COST_ZERO_COST_CODES.includes(blocker.code)

/**
 * O 422 traz **somente** pendências de custo zero. O motor de custo só chega a
 * essa verificação quando a aptidão estrutural está limpa
 * (`TechnicalSheetCostService::calculate`), então a tela pode afirmar que o
 * bloqueio é de cadastro de custo — a estrutura segue apta.
 */
export const isTechnicalSheetCostZeroCostOnly = (
  blockers: TechnicalSheetCalculationBlocker[],
): boolean => blockers.length > 0 && blockers.every(isTechnicalSheetCostZeroCostBlocker)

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

export const technicalSheetService = {
  async permissions(): Promise<TechnicalSheetAbilities> {
    const response = await api.get('/technical-sheets/permissions')

    return response.data?.data ?? emptyTechnicalSheetAbilities()
  },

  async options(catalogItemId?: number | null): Promise<TechnicalSheetFormOptions> {
    const response = await api.get('/technical-sheets/options', {
      params: buildParams({ catalog_item_id: catalogItemId ?? undefined }),
    })

    const data = response.data?.data ?? {}

    return {
      items: data.items ?? [],
      operations: data.operations ?? [],
      resources: data.resources ?? [],
      materials: data.materials ?? [],
      units: data.units ?? [],
      attributes: data.attributes ?? [],
      /** R13-F2: lista vazia cai no vocabulário local do editor da etapa. */
      setup_cost_modes: data.setup_cost_modes ?? [],
    }
  },

  async list(filters: TechnicalSheetListFilters = {}): Promise<TechnicalSheetListResult> {
    const response = await api.get('/technical-sheets', { params: buildParams({ ...filters }) })

    return {
      data: response.data?.data ?? [],
      meta: response.data?.meta ?? emptyTechnicalSheetListMeta(),
    }
  },

  async find(id: number): Promise<TechnicalSheetDetail> {
    const response = await api.get(`/technical-sheets/${id}`)

    return response.data?.data
  },

  async create(
    payload: TechnicalSheetPayload,
  ): Promise<{ data: TechnicalSheetDetail; message?: string }> {
    const response = await api.post('/technical-sheets', payload)

    return { data: response.data?.data, message: response.data?.message }
  },

  async update(
    id: number,
    payload: TechnicalSheetIdentityPayload,
  ): Promise<{ data: TechnicalSheetDetail; message?: string }> {
    const response = await api.put(`/technical-sheets/${id}`, payload)

    return { data: response.data?.data, message: response.data?.message }
  },

  async destroy(id: number): Promise<string | undefined> {
    const response = await api.delete(`/technical-sheets/${id}`)

    return response.data?.message
  },

  async versions(
    id: number,
    params: { page?: number; per_page?: number } = {},
  ): Promise<TechnicalSheetVersionListResult> {
    const response = await api.get(`/technical-sheets/${id}/versions`, {
      params: buildParams({ ...params }),
    })

    return {
      data: response.data?.data ?? [],
      meta: response.data?.meta ?? emptyTechnicalSheetListMeta(),
    }
  },

  async findVersion(id: number, versionId: number): Promise<TechnicalSheetVersion> {
    const response = await api.get(`/technical-sheets/${id}/versions/${versionId}`)

    return response.data?.data
  },

  /**
   * SPEC GRAF-BASE-04.C1: custo estimado de uma versão **ativa** para `quantity`
   * na unidade base. Leitura pura — não grava, não ativa e não altera a versão.
   * Erros: 409 `version.not_active` (D-5) e 422 `cost.blocked` com
   * `errors.calculation_blockers` (aptidão do 04.B + custo zero do D-2).
   */
  async cost(id: number, versionId: number, quantity: string): Promise<TechnicalSheetCostResult> {
    const response = await api.get(`/technical-sheets/${id}/versions/${versionId}/cost`, {
      params: { quantity },
    })

    return response.data?.data
  },

  async createVersion(
    id: number,
    payload: Partial<TechnicalSheetVersionPayload> & { origin_version_id?: number | null } = {},
  ): Promise<{ data: TechnicalSheetVersion; message?: string }> {
    const response = await api.post(`/technical-sheets/${id}/versions`, payload)

    return { data: response.data?.data, message: response.data?.message }
  },

  async updateVersion(
    id: number,
    versionId: number,
    payload: TechnicalSheetVersionPayload,
  ): Promise<{ data: TechnicalSheetVersion; message?: string }> {
    const response = await api.put(`/technical-sheets/${id}/versions/${versionId}`, payload)

    return { data: response.data?.data, message: response.data?.message }
  },

  async changeVersionStatus(
    id: number,
    versionId: number,
    status: 'active' | 'inactive',
  ): Promise<{ data: TechnicalSheetVersion; message?: string }> {
    const response = await api.patch(`/technical-sheets/${id}/versions/${versionId}/status`, {
      status,
    })

    return { data: response.data?.data, message: response.data?.message }
  },

  async discardVersion(id: number, versionId: number): Promise<string | undefined> {
    const response = await api.delete(`/technical-sheets/${id}/versions/${versionId}`)

    return response.data?.message
  },
}

