/**
 * SPEC GRAF-COM-B1-FE-01 — modelo **puro** da configuração do item comercial
 * (`CB1-E01`…`CB1-E06`).
 *
 * Sem React e sem HTTP de propósito: a tela
 * (`app/(main)/configuracoes-comerciais`) e o serviço
 * (`services/itemConfigurationService.ts`) consomem as **mesmas** regras de
 * leitura, de montagem de payload e de leitura de erro deste arquivo, e os
 * testes de `frontend/tests` exercitam o arquivo direto pelo Node.
 *
 * Fronteira do incremento (`GRAF-COM-B1-ARQ-02` §5.2.2, decisão `H-1` e
 * `C-HOM-01`): a tela consome `CB1-E01`…`CB1-E06` e, depois de UX própria,
 * `CB1-E07` (prévia, `F7-H3`) e `CB1-E08` (cópia, este incremento). A cópia
 * **não** reproduz regra alguma aqui: o corpo da confirmação, a leitura da
 * resposta e a tradução do erro estão nas funções `copy*` do fim do arquivo, e
 * quem copia — revalidando item, versão, escolhas e custo — é o servidor
 * (`D-B1-09`, §5.2, `P-B1-19`).
 *
 * Nada aqui calcula custo: a área (`area_m2`) é **derivada pelo servidor** e a
 * tela só exibe o que a API devolveu (`DA-03`, §5.5).
 */

/** Situações do contrato (`QuoteItemConfiguration::STATUSES`). */
export type ConfigurationStatus = 'draft' | 'ready' | 'archived'

/** Vocabulário de `catalog_item_attributes.value_type`. */
export type ConfigurationAttributeValueType = 'text' | 'number' | 'single_select' | 'boolean'

/**
 * Habilidades de `CB1-E01`. `delete` **não** existe: não há exclusão em L2
 * (§5.1) e anunciar uma ação impossível seria promessa indevida.
 */
export type ConfigurationPermissions = {
  view: boolean
  create: boolean
  update: boolean
}

export interface ConfigurationAttributeOption {
  id: number
  value: string
  position: number
}

export interface ConfigurationAttribute {
  id: number
  name: string
  is_required: boolean
  value_type: ConfigurationAttributeValueType
  value_type_label: string | null
  position: number
  options: ConfigurationAttributeOption[]
}

/**
 * Ficha/versão. Em `CB1-E02` a versão é a **candidata** (nula quando o item
 * tem 0 ou 2+ versões ativas); em `CB1-E05` é a versão **pinada** na criação,
 * com o estado atual dela (§5.5, `D-B1-09`).
 */
export interface ConfigurationTechnicalSheet {
  id: number
  code: string | null
  name: string | null
  version_id: number
  version: number
  version_label: string
  version_status: string
  base_quantity: string | null
  base_unit: string | null
}

export interface ConfigurationItemSummary {
  id: number
  code: string
  name: string
  unit: string
  unit_label: string
  status?: string
}

/** Item de `CB1-E02`: ativo, da empresa, com ficha técnica e atributos. */
export interface ConfigurableItem {
  id: number
  code: string
  name: string
  unit: string
  unit_label: string
  technical_sheet: ConfigurationTechnicalSheet | null
  active_versions_count: number
  attributes: ConfigurationAttribute[]
}

/** Escolha persistida (`CB1-E05`): valor na coluna que o tipo usa. */
export interface ConfigurationChoice {
  id: number
  catalog_item_attribute_id: number
  attribute: string | null
  value_type: ConfigurationAttributeValueType | null
  value_type_label: string | null
  option_id: number | string | null
  option: string | null
  value: string | boolean | null
}

export interface ItemConfiguration {
  id: number
  catalog_item: ConfigurationItemSummary | null
  technical_sheet: ConfigurationTechnicalSheet | null
  width_m: string | null
  height_m: string | null
  area_m2: string | null
  choices: ConfigurationChoice[]
  status: ConfigurationStatus
  linked_to_quote_item: boolean
  archived_at: string | null
  created_at: string | null
  updated_at: string | null
}

export interface ConfigurationListMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
  from: number | null
  to: number | null
}

export interface ConfigurationListResult {
  data: ItemConfiguration[]
  meta: ConfigurationListMeta
}

export interface ConfigurationListFilters {
  catalog_item_id?: number
  status?: ConfigurationStatus
  /**
   * `GRAF-COM-B2-ORC-FINAL-01` (`D-AUD-01`) — deixa fora as configurações
   * arquivadas. **Opt-in**: o padrão da listagem continua trazendo o conjunto
   * completo (histórico e tela de configurações dependem disso).
   */
  exclude_archived?: boolean
  page?: number
  per_page?: number
}

/**
 * Escolha no payload (§4.2): **exatamente uma** coluna de valor, conforme o
 * `value_type` do atributo. Atributo sem valor é **omitido** — o servidor
 * recusa a escolha vazia com `422 configuration.choice_type_mismatch`.
 */
export type ConfigurationChoicePayload =
  | { catalog_item_attribute_id: number; option_id: number }
  | { catalog_item_attribute_id: number; value_text: string }
  | { catalog_item_attribute_id: number; value_number: string }
  | { catalog_item_attribute_id: number; value_boolean: boolean }

/**
 * Payload de `POST`/`PUT`. `catalog_item_id` só existe na criação: no `PUT` o
 * item e a versão são imutáveis e o servidor **ignora** o campo (§5.5).
 */
export interface ItemConfigurationPayload {
  catalog_item_id?: number
  width_m: string | null
  height_m: string | null
  choices: ConfigurationChoicePayload[]
}

/** Estados do formulário: `''` = não informado. */
export type ConfigurationFormValues = Record<number, string>

export type ConfigurationFieldErrors = Record<string, string>

export const emptyConfigurationPermissions = (): ConfigurationPermissions => ({
  view: false,
  create: false,
  update: false,
})

export const emptyConfigurationMeta = (): ConfigurationListMeta => ({
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
})

/** Espelho de `decimal(12,4)` da medida (`StoreQuoteItemConfigurationRequest`). */
export const MEASURE_PATTERN = /^\d{1,6}(\.\d{1,4})?$/

/** Espelho de `decimal(15,4)` do `value_number` (`ItemConfigurationService`). */
export const NUMBER_PATTERN = /^-?\d{1,11}(\.\d{1,4})?$/

/** Espelho de `varchar(255)` do `value_text` — excedente é recusado, nunca cortado. */
export const MAX_TEXT_LENGTH = 255

/** Prefixo das chaves de erro ancoradas no formulário. */
export const ATTRIBUTE_ERROR_PREFIX = 'attribute:'

export const attributeErrorKey = (attributeId: number): string =>
  `${ATTRIBUTE_ERROR_PREFIX}${attributeId}`

export const isAttributeErrorKey = (key: string): boolean =>
  key.startsWith(ATTRIBUTE_ERROR_PREFIX)

export const attributeIdFromErrorKey = (key: string): number | null => {
  if (!isAttributeErrorKey(key)) return null

  const id = Number(key.slice(ATTRIBUTE_ERROR_PREFIX.length))

  return Number.isInteger(id) && id > 0 ? id : null
}

export const configurationStatusLabel = (status: ConfigurationStatus): string => {
  if (status === 'draft') return 'Rascunho'
  if (status === 'ready') return 'Pronta'
  return 'Arquivada'
}

export const configurationStatusBadgeClass = (status: ConfigurationStatus): string => {
  if (status === 'draft') return 'badge badge-suspended'
  if (status === 'ready') return 'badge badge-active'
  return 'badge badge-inactive'
}

export const configurationValueTypeLabel = (
  valueType: ConfigurationAttributeValueType,
): string => {
  if (valueType === 'text') return 'Texto'
  if (valueType === 'number') return 'Número'
  if (valueType === 'single_select') return 'Seleção única'
  return 'Sim/Não'
}

/** Coloca o decimal na escala pedida **sem** aritmética de `float`. */
const padDecimal = (raw: string, scale: number): string => {
  const [integerPart, fractionalPart = ''] = raw.split('.')
  const padded = `${fractionalPart}${'0'.repeat(scale)}`.slice(0, scale)

  return `${integerPart}.${padded}`
}

/**
 * Aceita a vírgula decimal (o separador que o usuário digita) e devolve o
 * ponto do contrato. Ponto **e** vírgula no mesmo texto não são convertidos:
 * é separador de milhar, que o contrato proíbe.
 */
const normalizeDecimalSeparator = (raw: string): string => {
  const trimmed = raw.trim()

  if (trimmed.includes(',') && !trimmed.includes('.')) {
    return trimmed.replace(',', '.')
  }

  return trimmed
}

export type ParsedDecimalInput = {
  /** Decimal normalizado para o contrato (`null` quando o campo está vazio). */
  value: string | null
  error: string | null
}

/**
 * Medida da configuração (`width_m`/`height_m`). Campo vazio **limpa** a
 * medida (`null`), que é o único jeito de limpá-la no `PUT` substitutivo.
 */
export const parseMeasureInput = (raw: string, label: string): ParsedDecimalInput => {
  const candidate = normalizeDecimalSeparator(raw)

  if (candidate === '') {
    return { value: null, error: null }
  }

  if (!MEASURE_PATTERN.test(candidate)) {
    return {
      value: null,
      error: `Informe ${label} como decimal com até 4 casas e sem separador de milhar (ex.: 0.9000).`,
    }
  }

  if (/^0(\.0+)?$/.test(candidate)) {
    return { value: null, error: `A ${label} deve ser maior que zero.` }
  }

  return { value: padDecimal(candidate, 4), error: null }
}

/**
 * `value_number` de uma característica numérica. A quinta casa é **recusada**,
 * nunca truncada (`F3-CF-02D` C01/C02).
 */
export const parseNumberInput = (raw: string, label: string): ParsedDecimalInput => {
  const candidate = normalizeDecimalSeparator(raw)

  if (candidate === '') {
    return { value: null, error: null }
  }

  if (!NUMBER_PATTERN.test(candidate)) {
    return {
      value: null,
      error: `Informe ${label} como número decimal com até 4 casas, sem expoente (ex.: 12.5000).`,
    }
  }

  return { value: padDecimal(candidate, 4), error: null }
}

/** Decimal da API → texto do campo, sem zeros à direita (`0.9000` → `0.9`). */
export const decimalToInput = (value: string | null | undefined): string => {
  if (value === null || value === undefined) return ''

  const trimmed = String(value).trim()

  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed

  const [integerPart, fractionalPart = ''] = trimmed.split('.')
  const stripped = fractionalPart.replace(/0+$/, '')

  return stripped ? `${integerPart}.${stripped}` : integerPart
}

/** Formatação **de apresentação** (nunca entra em conta). */
export const formatDecimalPtBr = (
  value: string | null | undefined,
  scale = 4,
): string | null => {
  if (value === null || value === undefined || value === '') return null

  const numeric = Number(value)

  if (!Number.isFinite(numeric)) return String(value)

  return numeric.toFixed(scale).replace('.', ',')
}

/**
 * `GRAF-COM-B1-UX-ACEITE-01` — identificador **visível** da configuração.
 *
 * O `id` é a única identidade que o contrato expõe
 * (`QuoteItemConfigurationPresenter::toArray` devolve `id` e não a
 * configuração de origem de uma cópia), e é o mesmo número da rota
 * `/configuracoes-comerciais/<id>`. A lista de rascunhos passa a mostrar
 * `#1`/`#12` para que o usuário saiba qual configuração está abrindo — sem
 * zero-padding, sem truncamento e sem inventar numeração de exibição: o que a
 * tela mostra é o que a rota usa.
 */
export const formatConfigurationIdentifier = (id: number): string =>
  Number.isInteger(id) && id > 0 ? `#${id}` : '—'

export const formatConfigurationMeasures = (configuration: ItemConfiguration): string => {
  const width = formatDecimalPtBr(configuration.width_m)
  const height = formatDecimalPtBr(configuration.height_m)

  if (width === null && height === null) return 'Medidas não informadas'

  return `${width ?? '—'} × ${height ?? '—'} m`
}

export const formatConfigurationArea = (area: string | null | undefined): string => {
  const formatted = formatDecimalPtBr(area)

  return formatted === null ? '—' : `${formatted} m²`
}

export const formatConfigurationDateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—'

  const date = new Date(iso)

  if (Number.isNaN(date.getTime())) return '—'

  const pad = (value: number): string => String(value).padStart(2, '0')

  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

const missingChoiceMessage = (attribute: ConfigurationAttribute): string => {
  if (attribute.value_type === 'single_select') {
    return `Selecione uma opção para ${attribute.name}.`
  }

  if (attribute.value_type === 'boolean') {
    return `Informe Sim ou Não para ${attribute.name}.`
  }

  return `Informe ${attribute.name}.`
}

export type BuildPayloadInput = {
  mode: 'create' | 'edit'
  catalogItemId: number | null
  attributes: ConfigurationAttribute[]
  values: ConfigurationFormValues
  widthInput: string
  heightInput: string
}

export type BuildPayloadResult = {
  /** `null` quando há erro local: nada é enviado ao servidor. */
  payload: ItemConfigurationPayload | null
  errors: ConfigurationFieldErrors
  /** Ordem em que as escolhas entrariam no payload — ancora o `422`. */
  submittedAttributeIds: number[]
}

/**
 * Monta o payload **completo** de `POST`/`PUT` a partir do formulário.
 *
 * O `PUT` é **substitutivo** (§5.5): `choices` sempre vai inteiro (as escolhas
 * que não existem mais somem) e `width_m`/`height_m` sempre vão declarados
 * (`null` limpa). A validação local aqui é só de formato/presença — a
 * coerência (atributo do item, opção do atributo, coluna do tipo) é da camada 2
 * e continua chegando pelo `422` com o campo ancorado.
 */
export const buildItemConfigurationPayload = ({
  mode,
  catalogItemId,
  attributes,
  values,
  widthInput,
  heightInput,
}: BuildPayloadInput): BuildPayloadResult => {
  const errors: ConfigurationFieldErrors = {}
  const choices: ConfigurationChoicePayload[] = []
  const submittedAttributeIds: number[] = []

  const width = parseMeasureInput(widthInput, 'a largura')
  if (width.error !== null) errors.width_m = width.error

  const height = parseMeasureInput(heightInput, 'a altura')
  if (height.error !== null) errors.height_m = height.error

  attributes.forEach((attribute) => {
    const rawValue = (values[attribute.id] ?? '').trim()
    const key = attributeErrorKey(attribute.id)

    if (rawValue === '') {
      if (attribute.is_required) errors[key] = missingChoiceMessage(attribute)
      return
    }

    if (attribute.value_type === 'single_select') {
      const optionId = Number(rawValue)
      const known = attribute.options.some((option) => option.id === optionId)

      if (!Number.isInteger(optionId) || !known) {
        errors[key] = `Selecione uma das opções cadastradas em ${attribute.name}.`
        return
      }

      choices.push({ catalog_item_attribute_id: attribute.id, option_id: optionId })
    } else if (attribute.value_type === 'text') {
      if (rawValue.length > MAX_TEXT_LENGTH) {
        errors[key] = `Use no máximo ${MAX_TEXT_LENGTH} caracteres em ${attribute.name}.`
        return
      }

      choices.push({ catalog_item_attribute_id: attribute.id, value_text: rawValue })
    } else if (attribute.value_type === 'number') {
      const parsed = parseNumberInput(rawValue, attribute.name)

      if (parsed.value === null) {
        errors[key] = parsed.error ?? `Informe ${attribute.name}.`
        return
      }

      choices.push({ catalog_item_attribute_id: attribute.id, value_number: parsed.value })
    } else if (attribute.value_type === 'boolean') {
      if (rawValue !== 'true' && rawValue !== 'false') {
        errors[key] = `Informe Sim ou Não para ${attribute.name}.`
        return
      }

      choices.push({
        catalog_item_attribute_id: attribute.id,
        value_boolean: rawValue === 'true',
      })
    } else {
      errors[key] = `A característica ${attribute.name} tem um tipo não reconhecido.`
      return
    }

    submittedAttributeIds.push(attribute.id)
  })

  if (Object.keys(errors).length > 0) {
    return { payload: null, errors, submittedAttributeIds }
  }

  return {
    payload: {
      ...(mode === 'create' && typeof catalogItemId === 'number'
        ? { catalog_item_id: catalogItemId }
        : {}),
      width_m: width.value,
      height_m: height.value,
      choices,
    },
    errors,
    submittedAttributeIds,
  }
}

export type ConfigurationFormInitialValues = {
  widthInput: string
  heightInput: string
  values: ConfigurationFormValues
}

/**
 * `CB1-E05` → estado do formulário. A configuração guarda **o valor na coluna
 * do tipo**; a tela precisa do texto/opção equivalente para reeditar.
 */
export const initialConfigurationValues = (
  configuration: ItemConfiguration | null,
): ConfigurationFormInitialValues => {
  if (configuration === null) {
    return { widthInput: '', heightInput: '', values: {} }
  }

  const values: ConfigurationFormValues = {}

  configuration.choices.forEach((choice) => {
    if (choice.value_type === 'single_select') {
      if (choice.option_id !== null && choice.option_id !== undefined && String(choice.option_id) !== '') {
        values[choice.catalog_item_attribute_id] = String(choice.option_id)
      }

      return
    }

    if (choice.value_type === 'boolean') {
      if (typeof choice.value === 'boolean') {
        values[choice.catalog_item_attribute_id] = choice.value ? 'true' : 'false'
      }

      return
    }

    if (choice.value !== null && choice.value !== undefined) {
      values[choice.catalog_item_attribute_id] = String(choice.value)
    }
  })

  return {
    widthInput: decimalToInput(configuration.width_m),
    heightInput: decimalToInput(configuration.height_m),
    values,
  }
}

/* ---------------------------------------------------------------------------
 * SPEC GRAF-UX-COM-B1-IMP-02 (W2) — estado do preenchimento
 *
 * A tela passou a ser um **espaço de trabalho** ("dados e prévia"). Para isso
 * precisa distinguir, sem opinião do componente, quatro situações: *alterações
 * não salvas*, *salvando*, *dados salvos* e *falha ao salvar* — e precisa saber
 * quando a prévia de custo deixou de corresponder ao que está na tela.
 *
 * Nada aqui calcula custo, compara com o servidor ou bloqueia gravação: a
 * assinatura compara **o que o usuário digitou** antes e depois da última
 * gravação/leitura, e o custo continua sendo respondido pelo motor.
 * ------------------------------------------------------------------------ */

/** Retrato do formulário nos mesmos termos de `initialConfigurationValues`. */
export type ConfigurationFormSnapshot = ConfigurationFormInitialValues

/**
 * Normaliza um campo para comparação: espaço nas pontas, vírgula decimal e
 * zeros à direita não são "alteração" (`0,9000` e `0.9` são o mesmo valor). O
 * texto não numérico (opção, `true`/`false`, texto livre) é comparado como veio.
 */
const normalizeSnapshotValue = (raw: string): string => {
  const trimmed = raw.trim().replace(',', '.')

  if (trimmed === '' || !/^\d+(\.\d+)?$/.test(trimmed)) return trimmed

  const parsed = Number(trimmed)

  if (!Number.isFinite(parsed)) return trimmed

  return String(parsed)
}

/**
 * Assinatura estável do preenchimento. Ordenada por atributo para que a ordem
 * de digitação não conte como alteração; atributo ausente e atributo vazio são
 * equivalentes (o `PUT` é substitutivo e omite o que não foi escolhido).
 */
export const configurationFormSignature = (
  snapshot: ConfigurationFormSnapshot,
): string => {
  const choices = Object.keys(snapshot.values)
    .map((key) => Number(key))
    .filter((key) => Number.isFinite(key))
    .sort((left, right) => left - right)
    .map((key) => `${key}=${normalizeSnapshotValue(snapshot.values[key] ?? '')}`)

  return [
    normalizeSnapshotValue(snapshot.widthInput),
    normalizeSnapshotValue(snapshot.heightInput),
    ...choices,
  ].join('|')
}

/** Há diferença entre o que está na tela e o último estado lido/salvo? */
export const hasUnsavedConfigurationChanges = (
  current: ConfigurationFormSnapshot,
  baseline: ConfigurationFormSnapshot,
): boolean => configurationFormSignature(current) !== configurationFormSignature(baseline)

/**
 * As quatro situações pedidas pelo W2 (§2.3), em ordem de precedência: somente
 * leitura, salvando, falha, alterações não salvas, dados salvos e — no
 * preenchimento novo — nada digitado ainda.
 */
export type ConfigurationSaveStateKey =
  | 'read-only'
  | 'saving'
  | 'failure'
  | 'dirty'
  | 'saved'
  | 'empty'

export interface ConfigurationSaveState {
  key: ConfigurationSaveStateKey
  label: string
  hint: string
  /** Classe de `.badge` do kit, para não inventar token de cor na tela. */
  badgeClass: string
}

export const configurationSaveState = (input: {
  isReadOnly: boolean
  isSaving: boolean
  hasFailure: boolean
  isDirty: boolean
  /** Existe registro gravado (modo `edit`) por trás do formulário? */
  hasRecord: boolean
}): ConfigurationSaveState => {
  if (input.isReadOnly) {
    return {
      key: 'read-only',
      label: 'Somente leitura',
      hint: 'Nesta situação a tela não grava: os valores exibidos são os que o servidor tem.',
      badgeClass: 'badge badge-inactive',
    }
  }

  if (input.isSaving) {
    return {
      key: 'saving',
      label: 'Salvando...',
      hint: 'Aguarde a resposta do servidor: nada foi confirmado ainda.',
      badgeClass: 'badge badge-info',
    }
  }

  if (input.hasFailure) {
    return {
      key: 'failure',
      label: 'Falha ao salvar',
      hint: 'O servidor não confirmou a gravação. Revise a mensagem acima e tente de novo.',
      badgeClass: 'badge badge-danger',
    }
  }

  if (input.isDirty) {
    return {
      key: 'dirty',
      label: 'Alterações não salvas',
      hint: 'Estas alterações ainda não foram gravadas — e o custo exibido não as acompanha.',
      badgeClass: 'badge badge-suspended',
    }
  }

  if (input.hasRecord) {
    return {
      key: 'saved',
      label: 'Dados salvos',
      hint: 'O que está na tela é o que o servidor tem. Salvar não recalcula o custo.',
      badgeClass: 'badge badge-active',
    }
  }

  return {
    key: 'empty',
    label: 'Nada preenchido ainda',
    hint: 'Informe as medidas e as características e salve para criar o rascunho.',
    badgeClass: 'badge badge-inactive',
  }
}

/** Aviso fixo da tela: gravar dado de entrada não é recalcular custo. */
export const SAVE_ONLY_DATA_NOTE =
  'Salvar grava apenas os dados de entrada: o custo não é recalculado por isso — '
  + 'consulte o custo quando quiser o valor atual.'

/** Rótulo do atalho para a manutenção de regras (opcional, não é etapa). */
export const COST_RULES_ANCHOR_LABEL = 'Regras de custo'

/** Título do cartão de identificação do registro aberto. */
export const IDENTITY_CARD_TITLE = 'Identificação'

/** Usado quando a sessão não traz o nome da empresa. */
export const IDENTITY_COMPANY_FALLBACK = '—'

/**
 * P-W1-01: o código da ficha pode vir nulo do servidor (itens 3 e 5 de DEV)
 * mesmo com versão fixada. Exibir `—` nesse caso indicava "sem ficha" e era
 * enganoso; o rótulo usa o **nome** da ficha e, sem ele, o identificador dela.
 */
export const configurationSheetIdentityLabel = (
  sheet: ConfigurationTechnicalSheet | null,
): string => {
  if (sheet === null) return '—'

  const code = sheet.code?.trim() ?? ''

  if (code !== '') return code

  const name = sheet.name?.trim() ?? ''

  return name !== '' ? name : `Ficha #${sheet.id}`
}

/** Complemento do rótulo acima, dizendo **de onde** veio a identificação. */
export const configurationSheetIdentityHint = (
  sheet: ConfigurationTechnicalSheet | null,
): string => {
  if (sheet === null) {
    return 'Este item não tem uma única versão ativa de ficha técnica: o vínculo é fixado na criação do rascunho.'
  }

  const code = sheet.code?.trim() ?? ''

  return code !== ''
    ? `Versão fixada na criação: ${sheet.version_label}.`
    : `O servidor não devolveu o código desta ficha; versão fixada na criação: ${sheet.version_label}.`
}

/**
 * Chave de contexto da prévia: muda quando o preenchimento muda, quando o
 * registro é gravado (`updated_at` novo) ou quando uma regra de custo é alterada
 * nesta sessão. O painel guarda a chave do momento da consulta e mostra
 * "resultado anterior" quando ela deixa de bater — **sem** recalcular sozinho.
 */
export const configurationPreviewContextKey = (input: {
  signature: string
  savedAt: string | null
  costRulesVersion: number
}): string => `${input.signature}@${input.savedAt ?? '-'}#${input.costRulesVersion}`

const CHOICE_ERROR_PATTERN = /^choices\.(\d+)(?:\..+)?$/

/**
 * Traduz `errors["choices.<índice>.<campo>"]` para o atributo daquela posição
 * do payload **submetido** (§8.3: o `code`/campo vêm do servidor, mas a tela
 * ancora no controle certo).
 *
 * A chave `choices` sem índice (`422 required_choice_missing`) **não** é
 * mapeada: ela não identifica a escolha e vira mensagem geral.
 */
export const mapChoiceFieldErrors = (
  fieldErrors: ConfigurationFieldErrors,
  submittedAttributeIds: number[],
): ConfigurationFieldErrors => {
  const mapped: ConfigurationFieldErrors = {}

  Object.entries(fieldErrors).forEach(([key, message]) => {
    const match = CHOICE_ERROR_PATTERN.exec(key)

    if (match === null) return

    const attributeId = submittedAttributeIds[Number(match[1])]

    if (typeof attributeId !== 'number') return

    const target = attributeErrorKey(attributeId)

    if (mapped[target] === undefined) mapped[target] = message
  })

  return mapped
}

/** Erros de medida do servidor já estão nas chaves do formulário. */
export const pickMeasureFieldErrors = (
  fieldErrors: ConfigurationFieldErrors,
): ConfigurationFieldErrors => {
  const picked: ConfigurationFieldErrors = {}

  if (fieldErrors.width_m !== undefined) picked.width_m = fieldErrors.width_m
  if (fieldErrors.height_m !== undefined) picked.height_m = fieldErrors.height_m

  return picked
}

export type ConfigurationErrorInfo = {
  status: number | null
  /** `configuration.*` do envelope §11.3 (aditivo; pode faltar no 422 do Laravel). */
  code: string | null
  message: string
  fieldErrors: ConfigurationFieldErrors
  isForbidden: boolean
  isNotFound: boolean
  isLocked: boolean
  isValidation: boolean
}

/**
 * Leitura do erro HTTP do contrato: `403` (permissão), `404`
 * (`configuration.not_found`/`item_not_found`), `409` (`configuration.locked`)
 * e `422` (`errors.<campo>`). Nada é traduzido para outro código: a tela
 * mostra o estado que o servidor devolveu (`D-6` da `D-UX-02`).
 */
export const describeConfigurationError = (
  error: unknown,
  fallback: string,
): ConfigurationErrorInfo => {
  const response = (
    error as {
      response?: {
        status?: number
        data?: {
          message?: string
          code?: string
          errors?: Record<string, string[] | string>
        }
      }
    }
  )?.response

  const status = typeof response?.status === 'number' ? response.status : null
  const data = response?.data
  const fieldErrors: ConfigurationFieldErrors = {}

  if (data?.errors !== undefined && data.errors !== null && typeof data.errors === 'object') {
    Object.entries(data.errors).forEach(([key, value]) => {
      if (Array.isArray(value) && typeof value[0] === 'string') {
        fieldErrors[key] = value[0]
      } else if (typeof value === 'string') {
        fieldErrors[key] = value
      }
    })
  }

  const thrownMessage =
    error instanceof Error && typeof error.message === 'string' ? error.message : ''

  return {
    status,
    code: typeof data?.code === 'string' ? data.code : null,
    message:
      typeof data?.message === 'string' && data.message !== ''
        ? data.message
        : thrownMessage || fallback,
    fieldErrors,
    isForbidden: status === 403,
    isNotFound: status === 404,
    isLocked: status === 409,
    isValidation: status === 422,
  }
}

/**
 * Por que a configuração não pode ser alterada — `null` quando é rascunho livre.
 *
 * São os dois bloqueios que o servidor impõe ao `PUT` (`409 locked` e
 * `422 status`); a tela antecipa o estado em vez de prometer um salvamento que
 * o servidor vai recusar. **Não** existe descarte/arquivamento nesta tela
 * (`D-3` da `D-UX-02`).
 */
export const configurationLockReason = (
  configuration: ItemConfiguration | null,
): string | null => {
  if (configuration === null) return null

  if (configuration.linked_to_quote_item) {
    return 'Esta configuração está vinculada a um orçamento e não pode ser alterada.'
  }

  if (configuration.status === 'archived') {
    return 'Esta configuração está arquivada. O estado é terminal e não há reabertura nesta tela.'
  }

  if (configuration.status !== 'draft') {
    return 'Somente configurações em rascunho podem ser alteradas.'
  }

  return null
}

/* ------------------------------------------------------------------------- */
/* SPEC GRAF-COM-B1-FIX-02 · diagnóstico da inelegibilidade do item           */
/*                                                                           */
/* A tela de configuração só opera item listado por `CB1-E02` (ativo, com     */
/* ficha técnica de versão única e ativa). Antes, "não está em `CB1-E02`" era  */
/* um único texto genérico; aqui a condição é **classificada** em estados     */
/* distintos, cada um com a instrução que realmente libera a configuração.    */
/* Nada nesta camada cria, ativa ou altera dado: são leituras + navegação.    */
/* ------------------------------------------------------------------------- */

/** `configuration.item_not_found` (§11.1): `GET /catalog/items/{id}` deu 404. */
export const CONFIGURATION_ITEM_NOT_FOUND_MESSAGE = 'Item de catálogo não encontrado.'

/**
 * `configuration.item_without_active_version` (§11.1) — é a **regra** de
 * elegibilidade: `CB1-E02` lista somente itens com ficha técnica de uma única
 * versão ativa, então ausência na lista implica zero versões ativas.
 */
export const CONFIGURATION_ITEM_WITHOUT_ACTIVE_VERSION_MESSAGE =
  'O item não possui ficha técnica com versão ativa.'

/** `configuration.item_multiple_active_versions` (§11.1). */
export const CONFIGURATION_ITEM_MULTIPLE_ACTIVE_VERSIONS_MESSAGE =
  'O item possui mais de uma ficha técnica com versão ativa. Inative as versões excedentes antes de configurá-lo.'

/** Condição medida que impede configurar o item. */
export type ConfigurationEligibilityReason =
  /** O item informado não existe nos itens da empresa (`404`). */
  | 'item_not_found'
  /** O item existe no catálogo, mas está inativo. */
  | 'item_inactive'
  /** O item não tem nenhuma ficha técnica. */
  | 'item_without_technical_sheet'
  /** A ficha existe, mas nenhuma versão dela está ativa. */
  | 'item_without_active_version'
  /** O item tem mais de uma ficha com versão ativa (a tela não escolhe uma). */
  | 'item_multiple_active_versions'
  /** As consultas de apoio não responderam: a regra vale, o motivo não é medido. */
  | 'eligibility_undetermined'

/** Retrato das fichas técnicas do item, quando consultáveis. */
export interface ConfigurationSheetSnapshot {
  /** Fichas técnicas do item, em qualquer situação (`meta.total`). */
  total: number
  /** Fichas técnicas do item com **alguma** versão ativa. */
  active: number
}

/** Leitura do item no catálogo (`GET /catalog/items/{id}`). */
export type ConfigurationCatalogItemLookup =
  | { outcome: 'found'; status: string | null }
  | { outcome: 'not_found' }
  | { outcome: 'unavailable' }

/** Diagnóstico pronto para a tela. */
export interface ConfigurationEligibilityNotice {
  reason: ConfigurationEligibilityReason
  /** Nomeia a condição que falta (título do aviso). */
  title: string
  /** Regra contratual (§11.1) ou texto de tela quando o caso não tem código. */
  message: string
  /** Instrução operacional: o que fazer para liberar a configuração. */
  guidance: string
  /** Versões ativas do item, quando o número é conhecido. */
  activeVersionsCount: number | null
}

/** Fatos medidos pela tela antes de classificar o impedimento. */
export interface ConfigurationEligibilityFacts {
  /** Item vindo de `CB1-E02`; `null` = o endpoint não o listou. */
  configurableItem: ConfigurableItem | null
  /** Leitura do item no catálogo. */
  catalogItemLookup: ConfigurationCatalogItemLookup
  /** Fichas do item; `null` = a consulta não respondeu. */
  sheets: ConfigurationSheetSnapshot | null
}

/**
 * Classifica por que o item não está configurável. Devolve `null` quando o item
 * é elegível (uma única versão ativa) — a tela segue para o formulário.
 *
 * FIX-02-A: o ramo `active_versions_count === 0` foi **eliminado**. Um item
 * listado por `CB1-E02` sempre tem exatamente uma versão ativa, logo esse ramo
 * era inalcançável; o caso "sem versão ativa" passou a ser medido pela ausência
 * na lista (`sheets`), que é o sinal realmente disponível para a tela.
 */
export const configurationEligibilityNotice = (
  facts: ConfigurationEligibilityFacts,
): ConfigurationEligibilityNotice | null => {
  const { configurableItem, catalogItemLookup, sheets } = facts

  if (configurableItem !== null) {
    if (configurableItem.active_versions_count > 1) {
      return {
        reason: 'item_multiple_active_versions',
        title: 'O item tem mais de uma versão ativa',
        message: CONFIGURATION_ITEM_MULTIPLE_ACTIVE_VERSIONS_MESSAGE,
        guidance: `Há ${configurableItem.active_versions_count} versões ativas de ficha técnica para este item. Abra as fichas deste item e inative as versões excedentes, deixando uma única ativa.`,
        activeVersionsCount: configurableItem.active_versions_count,
      }
    }

    return null
  }

  if (catalogItemLookup.outcome === 'not_found') {
    return {
      reason: 'item_not_found',
      title: 'Item não encontrado',
      message: CONFIGURATION_ITEM_NOT_FOUND_MESSAGE,
      guidance:
        'O item informado não está nos itens da sua empresa. Abra a configuração pela ação "Configurar" na lista do Catálogo.',
      activeVersionsCount: null,
    }
  }

  if (catalogItemLookup.outcome === 'found' && catalogItemLookup.status !== 'active') {
    return {
      reason: 'item_inactive',
      title: 'O item está inativo no catálogo',
      message: 'O item está inativo: ative-o no catálogo antes de configurá-lo.',
      guidance:
        'Configurar exige item ativo com ficha técnica de uma única versão ativa. Ative o item no catálogo e volte a configurá-lo.',
      activeVersionsCount: null,
    }
  }

  /**
   * Item ausente de `CB1-E02` e não descartado acima: a regra é certa (não há
   * versão ativa) e o que se mede é **qual** condição explica a ausência.
   */
  const rule = { message: CONFIGURATION_ITEM_WITHOUT_ACTIVE_VERSION_MESSAGE }

  if (sheets === null) {
    return {
      reason: 'eligibility_undetermined',
      ...rule,
      title: 'A ficha técnica do item precisa de uma versão ativa',
      guidance:
        'Confira em Fichas técnicas se existe uma ficha deste item com uma única versão ativa. Sem ela, a configuração comercial não é liberada.',
      activeVersionsCount: null,
    }
  }

  if (sheets.total === 0) {
    return {
      reason: 'item_without_technical_sheet',
      ...rule,
      title: 'Falta a ficha técnica do item',
      guidance:
        'Este item ainda não tem ficha técnica. Crie a ficha deste item, componha a versão (etapas, operação, tempos, recurso principal e materiais) e ative-a.',
      activeVersionsCount: 0,
    }
  }

  if (sheets.active === 0) {
    return {
      reason: 'item_without_active_version',
      ...rule,
      title: 'A ficha técnica do item não tem versão ativa',
      guidance:
        'A ficha deste item existe, mas nenhuma versão dela está ativa. Abra as fichas deste item, conclua a versão em aberto e ative-a.',
      activeVersionsCount: 0,
    }
  }

  /**
   * `CB1-E02` lista somente item com **uma** versão ativa, então duas ou mais
   * fichas com versão ativa são a outra causa real de ausência na lista — e a
   * tela não escolhe uma delas. A versão ativa é única por ficha, logo
   * `sheets.active > 1` significa versões ativas em fichas distintas.
   */
  if (sheets.active > 1) {
    return {
      reason: 'item_multiple_active_versions',
      title: 'O item tem mais de uma versão ativa',
      message: CONFIGURATION_ITEM_MULTIPLE_ACTIVE_VERSIONS_MESSAGE,
      guidance: `Há ${sheets.active} fichas deste item com versão ativa. Abra as fichas deste item e inative as versões excedentes, deixando uma única ativa.`,
      activeVersionsCount: sheets.active,
    }
  }

  return {
    reason: 'eligibility_undetermined',
    ...rule,
    title: 'A ficha técnica do item precisa de uma versão ativa',
    guidance:
      'Existe versão ativa registrada, mas o item não foi liberado para configuração. Abra as fichas deste item e confirme que existe uma única versão ativa.',
    activeVersionsCount: sheets.active,
  }
}

/** Permissões de Fichas técnicas relevantes para o diagnóstico. */
export interface ConfigurationSheetAccess {
  view: boolean
  create: boolean
}

/** Ação de saída do diagnóstico: sempre navegação, nunca escrita. */
export interface ConfigurationEligibilityAction {
  key: string
  label: string
  href: string
}

/**
 * Ações oferecidas pelo diagnóstico (FIX-02-B/C). Cada uma leva à tela onde a
 * condição é resolvida: a criação da ficha leva o **item de origem** e a marca
 * de retorno ao fluxo comercial. Ação que o perfil não pode executar não é
 * oferecida — nada aparece como disponível sem permissão.
 */
export const configurationEligibilityActions = (
  notice: ConfigurationEligibilityNotice,
  itemId: number | null,
  access: ConfigurationSheetAccess,
): ConfigurationEligibilityAction[] => {
  const actions: ConfigurationEligibilityAction[] = []
  const canOpenSheets = itemId !== null && access.view

  if (
    canOpenSheets
    && access.create
    && (notice.reason === 'item_without_technical_sheet'
      || notice.reason === 'eligibility_undetermined')
  ) {
    actions.push({
      key: 'create-sheet',
      label: 'Criar ficha técnica deste item',
      href: `/fichas-tecnicas/nova?item=${itemId}&retorno=comercial`,
    })
  }

  if (canOpenSheets) {
    actions.push({
      key: 'open-sheets',
      label: 'Ver fichas deste item',
      href: `/fichas-tecnicas?catalog_item_id=${itemId}&retorno=comercial`,
    })
  }

  if (itemId !== null && notice.reason === 'item_inactive') {
    actions.push({
      key: 'open-catalog-item',
      label: 'Abrir item no catálogo',
      href: `/catalogo/${itemId}`,
    })
  }

  actions.push({ key: 'open-catalog', label: 'Voltar ao catálogo', href: '/catalogo' })

  return actions
}

/**
 * Aviso de estado da versão **pinada** (§5.5): a configuração guarda a versão
 * da criação, que pode ter deixado de ser a ativa. A tela exibe o fato; não
 * troca a versão (`D-B1-09`).
 */
export const pinnedVersionNotice = (
  sheet: ConfigurationTechnicalSheet | null,
): string | null => {
  if (sheet === null) return null

  if (sheet.version_status === 'active') return null

  return `A versão fixada (${sheet.version_label}) não é mais a versão ativa da ficha técnica: a configuração pode não ser calculável enquanto isso durar.`
}

/** Texto curto de uma escolha persistida, para leitura quando não há edição. */
export const configurationChoiceLabel = (choice: ConfigurationChoice): string => {
  if (choice.option !== null && choice.option !== undefined) return choice.option

  if (typeof choice.value === 'boolean') return choice.value ? 'Sim' : 'Não'

  if (choice.value === null || choice.value === undefined) return '—'

  return String(choice.value)
}

// ---------------------------------------------------------------------------
// SPEC GRAF-UX-COM-B1-IMP-01 (W1) — identificação e retomada
//
// A entrada contextual `?item=<id>` passa a separar **duas ações**: consultar
// as configurações salvas (identificar → selecionar → continuar o **mesmo**
// registro) e preencher uma nova (registro independente, criado só no
// salvamento explícito). Todo texto e toda derivação abaixo usa **apenas**
// campos que `QuoteItemConfigurationPresenter::toArray` já devolve — nada aqui
// inventa nome, rótulo ou valor.
// ---------------------------------------------------------------------------

/** Rótulo da ação de consultar/retomar (aba 1). */
export const SAVED_CONFIGURATIONS_TAB_LABEL = 'Configurações salvas'

/** Rótulo da ação de novo preenchimento (aba 2). */
export const NEW_CONFIGURATION_TAB_LABEL = 'Preencher nova'

export const SAVED_CONFIGURATIONS_TITLE = 'Configurações salvas'

/**
 * Frase aprovada no `GRAF-COM-B1-UX-ACEITE-01` e mantida: ela descreve
 * exatamente o que a seção faz — abrir uma configuração para consultar ou
 * continuar. A mudança do W1 é **de organização e identificação**, não de
 * promessa.
 */
export const SAVED_CONFIGURATIONS_DESCRIPTION =
  'Configurações salvas deste produto. Abra uma configuração para consultar ou continuar seu preenchimento.'

export const SAVED_CONFIGURATIONS_EMPTY =
  'Nenhuma configuração salva deste item ainda. Use "Preencher nova" para iniciar a primeira.'

export const SAVED_CONFIGURATIONS_LOADING = 'Carregando as configurações salvas deste item…'

/** Ação de linha: abre o resumo antes de qualquer navegação. */
export const SAVED_CONFIGURATION_SELECT_ACTION = 'Ver resumo'

/** Ação do resumo: retoma o registro **existente**, sem criar outro. */
export const CONTINUE_CONFIGURATION_LABEL = 'Continuar configuração'

/** Consulta individual (`CB1-E05`) sob demanda — nunca em lote. */
export const SUMMARY_DETAILS_ACTION_LABEL = 'Ver detalhes atualizados'

export const SUMMARY_DETAILS_LOADING = 'Carregando os detalhes da configuração…'

export const CHOICES_EMPTY_LABEL = 'Nenhuma característica informada'

/**
 * Aviso da aba de novo preenchimento. Diz o fato que o servidor garante: o
 * `POST` cria um rascunho novo e não toca nas configurações existentes.
 */
export const existingConfigurationsNotice = (savedCount: number): string => {
  if (savedCount === 1) {
    return 'Este item já tem 1 configuração salva. O novo preenchimento cria um registro independente e não altera a existente.'
  }

  if (savedCount > 1) {
    return `Este item já tem ${savedCount} configurações salvas. O novo preenchimento cria um registro independente e não altera as existentes.`
  }

  return 'O novo preenchimento cria um registro independente. Nada é gravado até você clicar em "Criar rascunho".'
}

/**
 * Rótulo de **uma** característica persistida: `Atributo: valor`.
 *
 * O nome vem do atributo que o servidor devolveu e o valor é o que está gravado
 * (`configurationChoiceLabel`). Escolha sem valor gravado é dita "não
 * informada" — ausência de dado não é erro, e a tela não preenche nada por
 * conta própria.
 */
export const configurationChoiceSummary = (choice: ConfigurationChoice): string => {
  const attributeLabel = choice.attribute ?? `Característica ${choice.catalog_item_attribute_id}`
  const value = configurationChoiceLabel(choice)

  return value === '—' ? `${attributeLabel}: não informada` : `${attributeLabel}: ${value}`
}

/**
 * Rótulo da ficha fixada de um registro salvo: `código · versão` quando o
 * servidor devolve o código, e apenas a versão quando ele não vem — nunca
 * `— · v1` nem `v1 · v1`.
 */
export const configurationPinnedSheetLabel = (
  sheet: ConfigurationTechnicalSheet | null,
): string => {
  if (sheet === null) return '—'

  return sheet.code ? `${sheet.code} · ${sheet.version_label}` : sheet.version_label
}

/** Quantas características a célula da listagem mostra antes de resumir. */
export const CHOICES_PREVIEW_LIMIT = 2

export type ConfigurationChoicesPreview = {
  labels: string[]
  total: number
  remaining: number
  /** Texto da célula: nunca "0 preenchidas" — descreve o conteúdo real. */
  text: string
}

/**
 * Prévia das características **selecionadas** de uma configuração salva.
 *
 * Substitui a contagem ("1 preenchida"), que não permitia distinguir dois
 * rascunhos do mesmo item. Acima do limite o excedente vira `+N`, sempre com o
 * total real de escolhas gravadas.
 */
export const configurationChoicesPreview = (
  configuration: ItemConfiguration,
  limit = CHOICES_PREVIEW_LIMIT,
): ConfigurationChoicesPreview => {
  const total = configuration.choices.length

  if (total === 0) {
    return { labels: [], total: 0, remaining: 0, text: CHOICES_EMPTY_LABEL }
  }

  const labels = configuration.choices.slice(0, Math.max(limit, 0)).map(configurationChoiceSummary)
  const remaining = total - labels.length

  return {
    labels,
    total,
    remaining,
    text: remaining > 0 ? `${labels.join(' · ')} · +${remaining}` : labels.join(' · '),
  }
}

// ---------------------------------------------------------------------------
// Listagem consolidada da empresa — `/configuracoes-comerciais`
// `GET /commercial/configurations?exclude_archived=1` (§5.2, T-IS-02)
//
// É a **porta de entrada** da configuração de item: até aqui a tela existia
// apenas escopada a um item (`/nova?item=<id>` e `/{id}`), então quem tinha 14
// configurações salvas não tinha onde vê-las juntas. Tudo abaixo usa só campos
// que `QuoteItemConfigurationPresenter::toArray` já devolve; nada é calculado
// (área e medidas vêm do servidor, `DA-03`).
// ---------------------------------------------------------------------------

/** Trilha da listagem consolidada (a mesma família de "Catálogo"). */
export const ALL_CONFIGURATIONS_BREADCRUMB = 'Comercial / Configurações de item'

export const ALL_CONFIGURATIONS_TITLE = 'Configurações de item'

export const ALL_CONFIGURATIONS_SUBTITLE =
  'Configurações comerciais salvas pela empresa. Abra uma para consultar ou continuar o preenchimento.'

export const ALL_CONFIGURATIONS_CARD_TITLE = 'Configurações salvas da empresa'

/**
 * O que a lista é — e o que ela **não** traz. As arquivadas saem do conjunto e
 * da contagem por `exclude_archived` (`D-AUD-01`): a tela não filtra o arquivado
 * no cliente, ela pede o conjunto vivo ao servidor.
 */
export const ALL_CONFIGURATIONS_CARD_DESCRIPTION =
  'Lista consolidada das configurações de item da empresa. As arquivadas ficam fora da lista e da contagem.'

export const ALL_CONFIGURATIONS_LOADING = 'Carregando as configurações salvas da empresa…'

/**
 * Contagem do cabeçalho: `meta.total` do envelope, não `data.length`.
 *
 * A lista chega truncada em `PAGE_SIZE`, então contar as linhas em tela diria
 * "100 configurações" para uma empresa com 140 — e a contagem é justamente o
 * número que a tela usa para avisar do truncamento.
 */
export const ALL_CONFIGURATIONS_COUNT_SINGULAR = '1 configuração'

export const ALL_CONFIGURATIONS_COUNT_PLURAL = '{total} configurações'

export const allConfigurationsCountLabel = (total: number): string =>
  total === 1
    ? ALL_CONFIGURATIONS_COUNT_SINGULAR
    : ALL_CONFIGURATIONS_COUNT_PLURAL.replace('{total}', String(total))

/**
 * Nota de truncamento — só aparece quando `meta.total` é maior que o que veio.
 *
 * Silenciar seria pior: o operador veria 100 linhas e concluiria que são todas.
 */
export const ALL_CONFIGURATIONS_TRUNCATED = 'Exibindo {shown} de {total} configurações.'

export const allConfigurationsTruncatedLabel = (shown: number, total: number): string =>
  ALL_CONFIGURATIONS_TRUNCATED.replace('{shown}', String(shown)).replace('{total}', String(total))

/** Título do card de falha de leitura das capacidades (falha fechada). */
export const ALL_CONFIGURATIONS_CHECK_ERROR_TITLE = 'Permissões não verificadas'

export const ALL_CONFIGURATIONS_EMPTY =
  'Nenhuma configuração salva nesta empresa ainda. A configuração nasce de um item do catálogo, pela ação "Configurar".'

export const ALL_CONFIGURATIONS_EMPTY_SEARCH = 'Nenhuma configuração corresponde aos filtros.'

export const ALL_CONFIGURATIONS_EMPTY_ACTION_LABEL = 'Ir para o catálogo'

/**
 * Quem tem `view` mas não `create` continua vendo a lista; o caminho de criação
 * é explicado, não escondido atrás de um botão morto.
 */
export const ALL_CONFIGURATIONS_EMPTY_OWNER_HINT =
  'Seu perfil pode consultar configurações, mas não criar novas. A criação é feita no catálogo, pela ação "Configurar", por quem tem permissão de criação.'

export const ALL_CONFIGURATIONS_RESTRICTED_TITLE = 'Acesso restrito'

export const ALL_CONFIGURATIONS_RESTRICTED_TEXT =
  'Esta tela exige a permissão de visualização das configurações comerciais.'

export const ALL_CONFIGURATIONS_RESTRICTED_HELP =
  'Peça a quem administra os perfis da empresa para conceder a permissão de visualização das configurações comerciais ao seu perfil.'

/**
 * Escopo nomeado na tela restrita: quem vai pedir a permissão precisa saber
 * **qual** pedir. O código é o mesmo da rota (`module.permission:`).
 */
export const ALL_CONFIGURATIONS_RESTRICTED_SCOPE_NOTE =
  'Seu perfil não tem permissão para visualizar configurações de item (commercial.configurations.view).'

export const ALL_CONFIGURATIONS_RESTRICTED_CODE_NOTE =
  'Sem essa permissão, nenhuma configuração é listada — nem a contagem é exibida.'

export const ALL_CONFIGURATIONS_CHECK_ERROR =
  'Falha ao verificar as permissões de configuração de item.'

export const ALL_CONFIGURATIONS_CHECK_CLOSED_NOTE =
  'A tela não assume acesso liberado: enquanto as permissões não puderem ser lidas, nenhuma configuração é exibida.'

export const ALL_CONFIGURATIONS_LIST_ERROR =
  'Falha ao carregar as configurações salvas da empresa.'

/** Prefixo do código de erro (`code` do envelope) nas duas telas de falha. */
export const ALL_CONFIGURATIONS_ERROR_CODE_LABEL = 'Código'

export const ALL_CONFIGURATIONS_RETRY_LABEL = 'Tentar novamente'

export const ALL_CONFIGURATIONS_RELOAD_LABEL = 'Atualizar'

export const ALL_CONFIGURATIONS_BACK_LABEL = 'Voltar ao catálogo'

/**
 * Atalho de entrada da listagem consolidada, no cabeçalho do catálogo.
 *
 * O escopo `commercial.configurations` nasce com `route = NULL`
 * (`2026_11_04_120000_*`, decisão do F3: a matriz de perfis não publica menu),
 * então a listagem não tem item de menu. Sem este atalho a rota existiria e
 * ninguém chegaria nela — a entrada fica onde a configuração nasce, ao lado de
 * Precificação e Orçamentos.
 */
export const ALL_CONFIGURATIONS_ENTRY_LABEL = 'Configurações salvas'

/** Ação de linha: abre a configuração **existente** (não cria outra). */
export const ALL_CONFIGURATIONS_OPEN_ACTION = 'Abrir'

export const ALL_CONFIGURATIONS_SEARCH_PLACEHOLDER =
  'Buscar por item, código ou configuração…'

/** Rótulos das colunas da listagem consolidada. */
export const ALL_CONFIGURATION_COLUMNS = {
  item: 'Item',
  identifier: 'Configuração',
  status: 'Situação',
  measures: 'Medidas',
  area: 'Área',
  sheet: 'Ficha fixada',
  createdAt: 'Criada em',
  actions: 'Ações',
} as const

/**
 * Rótulo do item de catálogo na listagem consolidada: `código · nome`.
 *
 * Usa **apenas** o que o presenter devolve. Código ausente cai para o nome e
 * nome ausente cai para o código; sem os dois, o texto diz que o item é o da
 * configuração — a tela não inventa item nem esconde a linha.
 */
export const configurationCatalogItemLabel = (
  item: ConfigurationItemSummary | null,
  configurationId?: number,
): string => {
  const code = item?.code?.trim() ?? ''
  const name = item?.name?.trim() ?? ''

  if (code !== '' && name !== '') return `${code} · ${name}`
  if (name !== '') return name
  if (code !== '') return code

  return configurationId !== undefined && configurationId > 0
    ? `Item de catálogo da configuração ${formatConfigurationIdentifier(configurationId)}`
    : 'Item de catálogo'
}

/**
 * Situação que a listagem consolidada pode exibir: só as **vivas**. Arquivada
 * não aparece porque o conjunto pedido ao servidor já a exclui — se ela chegar
 * mesmo assim (resposta antiga em cache), a linha continua legível.
 */
export const ALL_CONFIGURATION_STATUS_FILTERS = [
  { value: 'draft', label: configurationStatusLabel('draft') },
  { value: 'ready', label: configurationStatusLabel('ready') },
] as const

/**
 * Opção "sem filtro" do filtro de situação.
 *
 * `DataGrid` guarda `'all'` como valor inicial de todo filtro, mas **não**
 * acrescenta a opção correspondente ao `<select>` (o legado `Table.tsx`
 * acrescentava). Sem esta opção o controle abre em branco — parecendo um filtro
 * ativo — e, depois de escolher "Rascunho", não há como voltar ao conjunto
 * completo sem recarregar a tela. A opção nasce aqui, na página, para que a
 * constante `ALL_CONFIGURATION_STATUS_FILTERS` continue descrevendo apenas as
 * situações que o servidor devolve.
 */
export const ALL_CONFIGURATIONS_STATUS_FILTER_ALL = 'Todas as situações'

// ---------------------------------------------------------------------------
// `CB1-E08` — cópia para rascunho
// `POST /commercial/configurations/{id}/copy` (§5.2)
// ---------------------------------------------------------------------------

/** Rótulo único da ação: botão, título do diálogo, confirmação e sucesso. */
export const COPY_ACTION_LABEL = 'Copiar para rascunho'

/** Código do `409` de D-5 (`guardEngineOutcome`). */
export const COPY_CODE_VERSION_NOT_ACTIVE = 'version.not_active'

/** Código do `422` de R-16 (`guardEngineOutcome`), com `calculation_blockers`. */
export const COPY_CODE_COST_BLOCKED = 'cost.blocked'

const CONFIGURATION_STATUSES: ConfigurationStatus[] = ['draft', 'ready', 'archived']

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0

const asNullableString = (value: unknown): string | null =>
  typeof value === 'string' ? value : null

/**
 * Por que a cópia não pode ser oferecida — `null` quando pode.
 *
 * A cópia **cria** configuração nova: a permissão exigida pela rota é `create`
 * (§5.2), não `update`. O estado da origem não bloqueia nada, porque o `copy` do
 * servidor só faz leitura nela — origem vinculada a orçamento ou arquivada
 * continua copiável, e a tela não pode esconder isso por conta própria.
 */
export const configurationCopyBlockReason = (
  configuration: ItemConfiguration | null,
  permissions: ConfigurationPermissions,
): string | null => {
  if (!permissions.create) {
    return 'Seu perfil não tem permissão para criar configurações, e a cópia cria uma.'
  }

  if (configuration === null) {
    return 'A configuração de origem precisa estar carregada para ser copiada.'
  }

  return null
}

/**
 * Texto da confirmação — só o que o contrato garante (`P-B1-19`):
 *
 * - nasce uma configuração **nova**, em rascunho, sem vínculo com orçamento;
 * - a origem **não** é alterada (o `copy` apenas a lê);
 * - versão da ficha e opções das escolhas são as **vigentes**, revalidadas pelo
 *   servidor — a cópia não herda o pin da origem (`D-B1-09`);
 * - as regras de custo pertencem ao item e à versão da ficha e **não** são
 *   copiadas por esta ação.
 */
export const configurationCopyConfirmation = (configuration: ItemConfiguration): string =>
  `Será criada uma configuração nova, em rascunho, a partir da #${configuration.id}, com as mesmas medidas e escolhas. ` +
  'A configuração original não é alterada. ' +
  'O servidor revalida a cópia contra a versão ativa atual da ficha técnica e as opções vigentes do catálogo. ' +
  'As regras de custo do item não são copiadas por esta ação.'

/** Confirmação do resultado, com os dois identificadores visíveis. */
export const copiedConfigurationMessage = (copiedId: number, sourceId: number): string =>
  `Rascunho #${copiedId} criado a partir da configuração #${sourceId}. A configuração original segue inalterada.`

/**
 * Leitura do `data` da resposta `201`: o mesmo payload do `show`
 * (`QuoteItemConfigurationPresenter::toArray`), com `id`, `status` e `choices`
 * obrigatórios — sem eles não há como abrir o rascunho criado.
 *
 * Resposta fora do contrato vira `null` (erro explícito em quem chamou) em vez
 * de um objeto meio preenchido navegando para uma tela quebrada.
 */
export const readCopiedConfiguration = (value: unknown): ItemConfiguration | null => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null

  const record = value as Record<string, unknown>
  const { id, status } = record

  if (!isPositiveInteger(id)) return null
  if (typeof status !== 'string') return null
  if (!CONFIGURATION_STATUSES.includes(status as ConfigurationStatus)) return null
  if (!Array.isArray(record.choices)) return null

  return {
    id,
    catalog_item: (record.catalog_item ?? null) as ItemConfiguration['catalog_item'],
    technical_sheet: (record.technical_sheet ?? null) as ItemConfiguration['technical_sheet'],
    width_m: asNullableString(record.width_m),
    height_m: asNullableString(record.height_m),
    area_m2: asNullableString(record.area_m2),
    choices: record.choices as ConfigurationChoice[],
    status: status as ConfigurationStatus,
    linked_to_quote_item: record.linked_to_quote_item === true,
    archived_at: asNullableString(record.archived_at),
    created_at: asNullableString(record.created_at),
    updated_at: asNullableString(record.updated_at),
  }
}

/** `errors.calculation_blockers[].message` do `422 cost.blocked`. */
const readCopyBlockerMessages = (error: unknown): string[] => {
  const errors = (
    error as { response?: { data?: { errors?: Record<string, unknown> } } }
  )?.response?.data?.errors

  const blockers = errors?.calculation_blockers

  if (!Array.isArray(blockers)) return []

  return blockers
    .map((blocker) => {
      if (typeof blocker === 'string') return blocker
      if (blocker !== null && typeof blocker === 'object') {
        const message = (blocker as { message?: unknown }).message
        if (typeof message === 'string' && message !== '') return message
      }
      return ''
    })
    .filter((message) => message !== '')
}

export type ConfigurationCopyFailure = ConfigurationErrorInfo & {
  /** Pendências do motor que barraram a cópia (`422 cost.blocked`). */
  blockers: string[]
}

/**
 * Erro da cópia: o mesmo envelope do resto da tela (§11.3) mais as pendências
 * do motor, que `describeConfigurationError` não lê por serem objetos.
 */
export const describeConfigurationCopyError = (error: unknown): ConfigurationCopyFailure => {
  const base = describeConfigurationError(error, 'Falha ao copiar a configuração do item.')

  return { ...base, blockers: readCopyBlockerMessages(error) }
}

/**
 * Texto para o usuário. Os desfechos conhecidos da rota são nomeados (`403`
 * permissão, `404` origem, `409` versão não ativa, `422` do motor ou de
 * validação) e todos terminam na transação desfeita pelo servidor: nada foi
 * criado. Falha sem resposta (rede) **não** afirma rollback, porque o pedido
 * pode ter chegado ao servidor.
 */
export const configurationCopyFailureMessage = (failure: ConfigurationCopyFailure): string => {
  const nothingCreated = 'Nenhum rascunho foi criado.'

  if (failure.isForbidden) {
    return `Seu perfil não tem permissão para criar configurações. ${nothingCreated}`
  }

  if (failure.isNotFound) {
    return `A configuração de origem não existe mais ou pertence a outra empresa. ${nothingCreated}`
  }

  if (
    failure.code === COPY_CODE_VERSION_NOT_ACTIVE ||
    failure.fieldErrors.status !== undefined
  ) {
    return `A versão ativa da ficha técnica mudou durante a cópia e a operação foi desfeita. ${nothingCreated} Revise o item e tente de novo.`
  }

  if (failure.blockers.length > 0) {
    return `${failure.message} ${failure.blockers.join(' ')} ${nothingCreated}`
  }

  if (failure.isValidation) {
    return `${failure.message} ${nothingCreated}`
  }

  return failure.message
}



