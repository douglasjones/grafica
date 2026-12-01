/**
 * SPEC GRAF-COM-B1-F7-H3 — núcleo **puro** da prévia de custo do item comercial
 * (`CB1-E07`, `POST /api/v1/commercial/configurations/{id}/preview`).
 *
 * Sem React e sem HTTP de propósito, como `lib/itemConfiguration.ts`: a tela
 * (`ItemConfigurationPreviewPanel.tsx`), o serviço
 * (`services/itemConfigurationService.ts`) e os testes de `frontend/tests`
 * consomem as **mesmas** regras de leitura daqui.
 *
 * ## O que este módulo **não** faz (e por que)
 *
 * | Proibição | Origem |
 * | --- | --- |
 * | não calcula custo, não soma, não arredonda valores | `ARQ-02` §5.4 (“L2 acrescenta **zero** ao resultado”), `DA-03` |
 * | não deduz, não sintetiza e não traduz bloqueio para código próprio | `C-UI-01` §5.3 (`T-HM-03`) |
 * | não inventa `price`, `margin`, `discount` ou `total_with_tax` | `ARQ-02` §7.3 — a prévia é de **custo** |
 * | não persiste nada | §5.4 (“Escrita: **nenhuma**”) |
 *
 * Formatar é apresentação (`Intl`), nunca conta: os valores chegam do servidor
 * como **string decimal** (C7) e saem daqui com a mesma máscara da tela da ficha
 * técnica (dinheiro com 2 a 4 casas).
 *
 * ## Fronteira do incremento
 *
 * A prévia é a **única** operação do Comercial que toca o motor e é `read-only`
 * por construção (§5.4). A cópia (`CB1-E08`) continua fora: `C-UI-01-P02`
 * (UX de não escrita) não foi decidida.
 */

import type { ItemConfiguration } from './itemConfiguration'

/** `422` do contrato quando o motor devolve qualquer bloqueio (§5.4). */
export const PREVIEW_BLOCKED_CODE = 'cost.blocked'

/** `409` de D-5 quando a versão pinada não está ativa (§5.4). */
export const PREVIEW_VERSION_NOT_ACTIVE_CODE = 'version.not_active'

/**
 * Mesma máscara de `PreviewItemCostRequest`: decimal simples, até 10 dígitos
 * inteiros e 4 casas. Notação científica é recusada porque o motor trabalha com
 * string decimal (C7), nunca com `float`.
 */
export const PREVIEW_QUANTITY_PATTERN = /^\d{1,10}(\.\d{1,4})?$/

/** Título do painel — usado pela tela e pelos testes de contrato. */
export const PREVIEW_CARD_TITLE = 'Prévia de custo'

/** Natureza da operação: leitura pura, sem escrita e sem conta na tela. */
export const PREVIEW_READ_ONLY_NOTE =
  'Somente leitura: o custo é calculado pelo motor e exibido exatamente como o servidor devolveu. '
  + 'Esta prévia não calcula, não arredonda, não grava e não altera a configuração.'

/** Motivo de não haver preço no envelope (§7.3). */
export const PREVIEW_NO_PRICE_NOTE =
  'A prévia é de custo: não há preço, margem ou desconto — precificação é outra operação.'

/** Origem da causa quando o motor bloqueia (`P-B1-03`). */
export const PREVIEW_BLOCKED_NOTE =
  'A causa de cada pendência vem do motor; o código e o caminho são exibidos como o servidor enviou.'

/** Bloqueio do motor (`blockers[]` de §5.4): `code`, `message` e caminho. */
export interface PreviewBlocker {
  code: string
  /** Mensagem do servidor, exibida **sem** reescrita. */
  message: string
  /** Campo da ficha/insumo a que o bloqueio se refere — exibido verbatim. */
  path: string
  stage_sequence?: number | null
}

/** Regra aplicada, na forma reduzida de §5.4 (`code`/`name`/`precedence`). */
export interface PreviewAppliedRule {
  code: string
  name: string | null
  precedence: number | null
}

/** Substituição de material feita por uma regra (§5.4). */
export interface PreviewSubstitution {
  stage_sequence: number | null
  from_material_id: number | null
  to_material_id: number | null
  rule_code: string | null
}

/** Medidas que o motor **usou** (§5.4 `measures`): só as três do contrato. */
export interface PreviewMeasures {
  width_m: string | null
  height_m: string | null
  area_m2: string | null
}

/** Bloco descritivo `composition` — auditoria/UX, nunca insumo de conta. */
export interface PreviewComposition {
  configuration_id: number | null
  catalog_item_id: number | null
  technical_sheet_id: number | null
  technical_sheet_version_id: number | null
  applied_rules: PreviewAppliedRule[]
  substitutions: PreviewSubstitution[]
  measures: PreviewMeasures | null
}

/** Totais do envelope (§3.9) — exibidos como vieram, sem soma na tela. */
export interface PreviewTotals {
  materials: string | null
  time: string | null
  setup: string | null
  setup_stage: string | null
  setup_resource: string | null
  outsourced: string | null
  total: string | null
  unit_cost: string | null
}

/** Etapa do resultado. Só o que a prévia exibe; nada é derivado. */
export interface PreviewStage {
  sequence: number | null
  label: string | null
  materials_cost: string | null
  time_cost: string | null
  setup_cost: string | null
  outsourced_cost: string | null
  total: string | null
  unit_cost: string | null
}

/** `result` do envelope — forma congelada de §3.9/§5.4. */
export interface PreviewResult {
  technical_sheet_id: number | null
  technical_sheet_version_id: number | null
  version: number | null
  status: string | null
  status_label: string | null
  base_quantity: string | null
  base_unit: string | null
  base_unit_label: string | null
  quantity: string | null
  setup_batches: number | null
  commercial_unit: string | null
  commercial_unit_label: string | null
  commercial_unit_factor: string | null
  commercial_quantity: string | null
  totals: PreviewTotals
  stages: PreviewStage[]
  calculated_at: string | null
}

/** Envelope da prévia: `ready`/`status`/`blockers`/`result` + `composition`. */
export interface ItemCostPreview {
  ready: boolean
  status: string | null
  blockers: PreviewBlocker[]
  result: PreviewResult | null
  composition: PreviewComposition | null
}

/** Quantidade normalizada (ou o motivo de não ser válida) — sem requisição. */
export interface PreviewQuantityError {
  value: string | null
  error: string | null
}

/** Leitura do erro HTTP da prévia (`422`, `409`, `403`, `404`). */
export interface PreviewErrorInfo {
  status: number | null
  /** `cost.blocked` / `version.not_active` / código de §11.1. */
  code: string | null
  message: string
  /** `errors.calculation_blockers[]` — vazio quando o erro não é de motor. */
  blockers: PreviewBlocker[]
  isForbidden: boolean
  isNotFound: boolean
  isBlocked: boolean
  isVersionNotActive: boolean
}

/** Linha de total pronta para a tela: rótulo + valor **já formatado**. */
export interface PreviewTotalRow {
  key: keyof PreviewTotals
  label: string
  value: string
}

const decimalFormatter = (
  minimumFractionDigits: number,
  maximumFractionDigits: number,
): Intl.NumberFormat =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits, maximumFractionDigits })

const formatDecimal = (
  value: string | number | null | undefined,
  minimumFractionDigits: number,
  maximumFractionDigits: number,
): string => {
  if (value === null || value === undefined || value === '') return '—'

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed)) return String(value)

  return decimalFormatter(minimumFractionDigits, maximumFractionDigits).format(parsed)
}

/**
 * Dinheiro do motor (C7: 4 casas na saída) com a mesma máscara da tela da ficha
 * (`formatTechnicalSheetMoney`). Nenhum valor é recalculado aqui.
 */
export const formatPreviewMoney = (value: string | number | null | undefined): string =>
  formatDecimal(value, 2, 4)

/** Quantidades do motor (6 casas na saída): `commercial_quantity`, lote, fator. */
export const formatPreviewQuantity = (value: string | number | null | undefined): string =>
  formatDecimal(value, 0, 6)

/** `calculated_at` (ISO) → data/hora local pt-BR. */
export const formatPreviewInstant = (value: string | null | undefined): string => {
  if (!value) return '—'

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) return '—'

  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(parsed)
}

/**
 * Quantidade inicial do campo: o **lote base** da versão pinada.
 *
 * É a quantidade oficial da versão (`base_quantity`) e o mesmo default que a
 * cópia usa no servidor (§5.2). Sem versão pinada o campo nasce vazio — a tela
 * não escolhe um número por conta própria.
 *
 * A normalização (`'1000.0000'` → `'1000'`) repete `decimalToInput` de
 * `lib/itemConfiguration.ts` de propósito: este módulo é **sem dependência de
 * runtime** para rodar em `node --test` (mesma razão de `itemCostRule.ts` não
 * importar nada), e a única importação que sobra é `import type`, apagada pelo
 * Node ao remover os tipos. O que se prova nos dois lados é a mesma regra —
 * zeros à direita não são informação.
 */
const decimalToInput = (value: string | null | undefined): string => {
  if (value === null || value === undefined) return ''

  const trimmed = String(value).trim()

  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed

  const [integerPart, fractionalPart = ''] = trimmed.split('.')
  const stripped = fractionalPart.replace(/0+$/, '')

  return stripped ? `${integerPart}.${stripped}` : integerPart
}

export const defaultPreviewQuantity = (configuration: ItemConfiguration | null): string =>
  decimalToInput(configuration?.technical_sheet?.base_quantity ?? null)

/**
 * Normaliza e valida a quantidade digitada **antes** de chamar a API.
 *
 * Aceita a vírgula decimal do teclado pt-BR e devolve a string com ponto, como
 * `PreviewItemCostRequest` exige. As mensagens espelham as do `Request`: a tela
 * antecipa o mesmo texto que o servidor devolveria, sem inventar regra nova.
 */
export const previewQuantityFromInput = (input: string): PreviewQuantityError => {
  const trimmed = String(input ?? '').trim()

  if (trimmed === '') {
    return { value: null, error: 'Informe a quantidade a produzir.' }
  }

  const normalized = trimmed.replace(/\s+/g, '').replace(',', '.')

  if (normalized.includes(',')) {
    return { value: null, error: 'Use uma única vírgula decimal (ex.: 1000,5).' }
  }

  if (!PREVIEW_QUANTITY_PATTERN.test(normalized)) {
    return {
      value: null,
      error: 'A quantidade deve ser um número decimal com até 4 casas (ex.: 1000 ou 250.5).',
    }
  }

  if (Number(normalized) <= 0) {
    return { value: null, error: 'A quantidade deve ser maior que zero.' }
  }

  return { value: normalized, error: null }
}

const asString = (value: unknown): string | null =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : null

const asNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value

  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value)
  }

  return null
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null

/**
 * Bloqueios do motor: `code` e `message` são obrigatórios no contrato (§5.4,
 * mesma forma do `GET .../cost`), o caminho pode vir como `path` ou
 * `stage_sequence`. Nada é sintetizado: sem `code` **e** `message` o item não é
 * um bloqueio e é descartado — a tela nunca inventa causa.
 */
export const readPreviewBlockers = (value: unknown): PreviewBlocker[] => {
  if (!Array.isArray(value)) return []

  return value.flatMap((candidate) => {
    const record = asRecord(candidate)

    if (record === null) return []

    const code = asString(record.code)
    const message = asString(record.message)

    if (code === null || message === null) return []

    const blocker: PreviewBlocker = { code, message, path: asString(record.path) ?? '' }
    const stageSequence = asNumber(record.stage_sequence)

    if (stageSequence !== null) blocker.stage_sequence = stageSequence

    return [blocker]
  })
}

const readTotals = (value: unknown): PreviewTotals => {
  const record = asRecord(value) ?? {}

  return {
    materials: asString(record.materials),
    time: asString(record.time),
    setup: asString(record.setup),
    setup_stage: asString(record.setup_stage),
    setup_resource: asString(record.setup_resource),
    outsourced: asString(record.outsourced),
    total: asString(record.total),
    unit_cost: asString(record.unit_cost),
  }
}

const readStages = (value: unknown): PreviewStage[] => {
  if (!Array.isArray(value)) return []

  return value.flatMap((candidate) => {
    const record = asRecord(candidate)

    if (record === null) return []

    return [{
      sequence: asNumber(record.sequence),
      label: asString(record.label),
      materials_cost: asString(record.materials_cost),
      time_cost: asString(record.time_cost),
      setup_cost: asString(record.setup_cost),
      outsourced_cost: asString(record.outsourced_cost),
      total: asString(record.total),
      unit_cost: asString(record.unit_cost),
    }]
  })
}

const readResult = (value: unknown): PreviewResult | null => {
  const record = asRecord(value)

  if (record === null) return null

  return {
    technical_sheet_id: asNumber(record.technical_sheet_id),
    technical_sheet_version_id: asNumber(record.technical_sheet_version_id),
    version: asNumber(record.version),
    status: asString(record.status),
    status_label: asString(record.status_label),
    base_quantity: asString(record.base_quantity),
    base_unit: asString(record.base_unit),
    base_unit_label: asString(record.base_unit_label),
    quantity: asString(record.quantity),
    setup_batches: asNumber(record.setup_batches),
    commercial_unit: asString(record.commercial_unit),
    commercial_unit_label: asString(record.commercial_unit_label),
    commercial_unit_factor: asString(record.commercial_unit_factor),
    commercial_quantity: asString(record.commercial_quantity),
    totals: readTotals(record.totals),
    stages: readStages(record.stages),
    calculated_at: asString(record.calculated_at),
  }
}

const readComposition = (value: unknown): PreviewComposition | null => {
  const record = asRecord(value)

  if (record === null) return null

  const applied = Array.isArray(record.applied_rules) ? record.applied_rules : []
  const substitutions = Array.isArray(record.substitutions) ? record.substitutions : []
  const measures = asRecord(record.measures)

  return {
    configuration_id: asNumber(record.configuration_id),
    catalog_item_id: asNumber(record.catalog_item_id),
    technical_sheet_id: asNumber(record.technical_sheet_id),
    technical_sheet_version_id: asNumber(record.technical_sheet_version_id),
    applied_rules: applied.flatMap((candidate) => {
      const entry = asRecord(candidate)
      const code = entry === null ? null : asString(entry.code)

      if (entry === null || code === null) return []

      return [{ code, name: asString(entry.name), precedence: asNumber(entry.precedence) }]
    }),
    substitutions: substitutions.flatMap((candidate) => {
      const entry = asRecord(candidate)

      if (entry === null) return []

      return [{
        stage_sequence: asNumber(entry.stage_sequence),
        from_material_id: asNumber(entry.from_material_id),
        to_material_id: asNumber(entry.to_material_id),
        rule_code: asString(entry.rule_code),
      }]
    }),
    measures: measures === null
      ? null
      : {
        width_m: asString(measures.width_m),
        height_m: asString(measures.height_m),
        area_m2: asString(measures.area_m2),
      },
  }
}

/**
 * Lê o `data` do `200` **sem** tocar em nada.
 *
 * A lista de chaves é fechada de propósito: `readCostPreview` só publica
 * `ready`, `status`, `blockers`, `result` e `composition`. Se o servidor algum
 * dia mandar `price`, `margin` ou `discount`, o campo **não** chega à tela — o
 * envelope de custo não passa a exibir preço por acidente (§7.3).
 */
export const readCostPreview = (value: unknown): ItemCostPreview | null => {
  const record = asRecord(value)

  if (record === null) return null

  if (typeof record.ready !== 'boolean') return null

  return {
    ready: record.ready,
    status: asString(record.status),
    blockers: readPreviewBlockers(record.blockers),
    result: readResult(record.result),
    composition: readComposition(record.composition),
  }
}

/**
 * Leitura do erro HTTP da prévia (§5.4 e §11).
 *
 * `422 cost.blocked` traz a causa **só** em `errors.calculation_blockers`
 * (`P-B1-03`); `409 version.not_active` diz que a versão pinada deixou de ser
 * ativa e se corrige na ficha técnica, não aqui. Nenhum dos dois é
 * reinterpretado: `code` e `message` vêm do servidor como estão.
 */
export const describePreviewError = (
  error: unknown,
  fallback = 'Falha ao calcular a prévia de custo.',
): PreviewErrorInfo => {
  const response = (
    error as {
      response?: {
        status?: number
        data?: {
          message?: string
          code?: string
          errors?: { calculation_blockers?: unknown }
        }
      }
    }
  )?.response

  const status = typeof response?.status === 'number' ? response.status : null
  const code = asString(response?.data?.code)
  const message = asString(response?.data?.message) ?? fallback
  const blockers = readPreviewBlockers(response?.data?.errors?.calculation_blockers)

  return {
    status,
    code,
    message,
    blockers,
    isForbidden: status === 403,
    isNotFound: status === 404,
    isBlocked: status === 422 && code === PREVIEW_BLOCKED_CODE,
    isVersionNotActive: status === 409 && code === PREVIEW_VERSION_NOT_ACTIVE_CODE,
  }
}

/**
 * SPEC GRAF-UX-COM-B1-IMP-02 (W2) — a prévia é **sob demanda**.
 *
 * A tela passou a ter uma ação explícita ("Consultar custo"): consultar é um
 * ato do usuário, não consequência de digitar. O painel guarda a chave de
 * contexto da consulta e mostra "resultado anterior" quando o preenchimento, o
 * registro gravado ou as regras de custo mudam depois dela — **sem** refazer a
 * conta e **sem** recalcular sozinho.
 */
export const PREVIEW_ACTION_LABEL = 'Consultar custo'

/** Rótulo da ação enquanto a requisição está em andamento. */
export const PREVIEW_ACTION_BUSY_LABEL = 'Consultando...'

/** Dica fixa sob a ação: nada é automático. */
export const PREVIEW_ACTION_HINT =
  'A consulta é uma ação explícita: a tela não recalcula o custo sozinha quando os dados mudam.'

/** Fronteira de responsabilidade do número exibido (§7.3/`DA-03`). */
export const PREVIEW_NOT_SALE_PRICE_NOTE = 'Custo calculado não é preço de venda.'

/** Marca do resultado que já não corresponde ao formulário atual. */
export const PREVIEW_STALE_LABEL = 'Resultado anterior'

/** Texto do aviso de resultado desatualizado. */
export const PREVIEW_STALE_NOTE =
  'Os dados ou as regras de custo mudaram depois desta consulta. '
  + 'Consulte o custo novamente para ver o valor atual.'

/** Resumo técnico fica disponível, mas recolhido (§2.4). */
export const PREVIEW_TECHNICAL_DETAILS_LABEL = 'Detalhes técnicos e regras aplicadas'

/**
 * A consulta guardada corresponde ao estado atual? Chave `null` = nunca
 * consultado (não é "desatualizado", é "não consultado").
 */
export const previewIsStale = (
  calculatedContextKey: string | null,
  currentContextKey: string,
): boolean => calculatedContextKey !== null && calculatedContextKey !== currentContextKey

/** Linha de destaque do resultado: rótulo curto, valor formatado e origem. */
export interface PreviewHighlightRow {
  key: keyof PreviewTotals
  label: string
  value: string
  hint: string
}

/**
 * Os quatro componentes em destaque (§2.4) — mesmos valores de
 * `previewTotalRows`, reorganizados para leitura rápida. Nenhum valor é somado,
 * arredondado ou derivado aqui.
 */
export const previewHighlightRows = (totals: PreviewTotals): PreviewHighlightRow[] => [
  {
    key: 'materials',
    label: 'Materiais',
    value: formatPreviewMoney(totals.materials),
    hint: 'Insumos consumidos na produção',
  },
  {
    key: 'time',
    label: 'Tempo de execução',
    value: formatPreviewMoney(totals.time),
    hint: 'Horas dos recursos produtivos',
  },
  {
    key: 'setup',
    label: 'Preparação',
    value: formatPreviewMoney(totals.setup),
    hint: 'Setup por lote inteiro iniciado',
  },
  {
    key: 'outsourced',
    label: 'Terceirizado',
    value: formatPreviewMoney(totals.outsourced),
    hint: 'Etapas terceirizadas',
  },
]

/** Cartão de total: custo total e custo unitário, ambos como vieram. */
export interface PreviewHighlightSummary {
  total: string
  unitCost: string
  /** Base do unitário, com a unidade rotulada pelo servidor. */
  unitCostBasis: string
}

export const previewHighlightSummary = (result: PreviewResult): PreviewHighlightSummary => ({
  total: formatPreviewMoney(result.totals.total),
  unitCost: formatPreviewMoney(result.totals.unit_cost),
  unitCostBasis: result.base_unit_label
    ? `Custo por ${result.base_unit_label}`
    : 'Custo por unidade base',
})

/** Linhas de total na ordem do contrato (§3.9) — só apresentação. */
export const previewTotalRows = (totals: PreviewTotals): PreviewTotalRow[] => [
  { key: 'materials', label: 'Materiais', value: formatPreviewMoney(totals.materials) },
  { key: 'time', label: 'Tempo', value: formatPreviewMoney(totals.time) },
  { key: 'setup', label: 'Preparação', value: formatPreviewMoney(totals.setup) },
  { key: 'outsourced', label: 'Terceirizado', value: formatPreviewMoney(totals.outsourced) },
  { key: 'total', label: 'Total', value: formatPreviewMoney(totals.total) },
  { key: 'unit_cost', label: 'Custo unitário', value: formatPreviewMoney(totals.unit_cost) },
]

/** `code — name (precedência n)` com as três partes como vieram. */
export const previewAppliedRuleLabel = (rule: PreviewAppliedRule): string => {
  const precedence = rule.precedence === null ? null : `(precedência ${rule.precedence})`

  return [rule.code, rule.name, precedence].filter((part) => part !== null && part !== '').join(' — ')
}

/** `Etapa 2 · material 21 → 25 · regra R-LAM`. */
export const previewSubstitutionLabel = (substitution: PreviewSubstitution): string => {
  const stage = substitution.stage_sequence === null ? 'Etapa' : `Etapa ${substitution.stage_sequence}`
  const from = substitution.from_material_id === null ? '—' : String(substitution.from_material_id)
  const to = substitution.to_material_id === null ? '—' : String(substitution.to_material_id)
  const rule = substitution.rule_code === null ? 'sem regra' : `regra ${substitution.rule_code}`

  return [stage, `material ${from} → ${to}`, rule].join(' · ')
}

/** Medidas que o motor usou — largura, altura e área, na escala do servidor. */
export const previewMeasuresLabel = (measures: PreviewMeasures | null): string => {
  if (measures === null) return '—'

  const width = formatDecimal(measures.width_m, 0, 4)
  const height = formatDecimal(measures.height_m, 0, 4)
  const area = formatDecimal(measures.area_m2, 0, 4)

  return `${width} × ${height} m · área ${area} m²`
}

/** Quantidade com a unidade rotulada pelo servidor (`base_unit_label`). */
export const previewQuantityWithUnit = (
  value: string | null,
  unitLabel: string | null,
): string => {
  const formatted = formatPreviewQuantity(value)

  return unitLabel ? `${formatted} ${unitLabel}` : formatted
}
