/**
 * SPEC GRAF-COM-B1-FE-02 — regras de custo comercial (`CB1-E09` listagem,
 * `CB1-E10` escrita e `CB1-E11` estado).
 *
 * Este arquivo é o **núcleo puro** da seção "Regras de custo": vocabulário
 * fechado, estado do formulário, montagem do payload e leitura da resposta de
 * erro. Nada aqui importa React nem o serviço de API, para que as decisões de
 * contrato sejam testáveis em `node:test` (`tests/itemCostRule.test.mjs`).
 *
 * ## Por que o payload tem sempre 29 chaves
 *
 * `StoreItemCostRuleRequest::ACCEPTED_KEYS` é uma whitelist **fechada**: chave
 * fora dela é recusada (`D-9`) e chave omitida no `PUT` é **limpa** (`D-3`).
 * Logo o corpo precisa ser o conjunto completo das 29 chaves — as 27 colunas,
 * mais `precedence` e o conjunto `option_ids` — com `null` no que a
 * `condition_type`/`effect_type` escolhida não usa. Mandar só o que foi
 * preenchido apagaria o resto em silêncio.
 *
 * ## Espelho fiel, nunca interpretação
 *
 * Os valores e as exigências abaixo espelham `CostRuleVocabulary` e
 * `CostRuleValidator` (camada 2). A tela **não** decide regra de negócio: ela
 * impede o erro previsível de formulário e deixa o servidor recusar o resto —
 * por isso nenhuma checagem daqui substitui a resposta do backend.
 *
 * Dois pontos em que a tela é deliberadamente **mais estrita** que o backend,
 * ambos registrados no relatório da fase:
 *
 * 1. `set_material_consumption` exige `value_quantity` também quando a origem é
 *    `area` (o validador só cobra em `fixed`), porque
 *    `ItemCostEffectApplier::setMaterialConsumption()` recusa a regra sem
 *    quantidade em `422 rule_effect_unsupported` — cadastrar assim produziria
 *    uma regra que nunca é aplicada;
 * 2. `add_stage` e `has_customer_material` não são oferecidos: o primeiro está
 *    em `DISABLED_EFFECTS` (`D-B1-11`) e o segundo em
 *    `CONDITIONS_WITHOUT_DATA_SOURCE`.
 */

// ---------------------------------------------------------------------------
// Tipos do contrato (`ItemCostRulePresenter::toArray()`)
// ---------------------------------------------------------------------------

export type CostRuleConditionType =
  | 'always'
  | 'attribute_option_is'
  | 'attribute_option_in'
  | 'attribute_number_between'
  | 'attribute_boolean_is'
  | 'measure_between';

export type CostRuleEffectType =
  | 'replace_material'
  | 'set_material_consumption'
  | 'set_material_unit'
  | 'set_run_time'
  | 'set_setup_time'
  | 'remove_stage'
  | 'add_resource'
  | 'remove_resource';

/** Alvo estrutural do efeito (`CostRuleVocabulary::EFFECT_TARGETS`). */
export type CostRuleTarget = 'stage' | 'material_link';

export type CostRuleConsumptionSource = 'fixed' | 'area';

export type CostRuleMeasureField = 'width_m' | 'height_m' | 'area_m2';

export interface CostRuleCatalogItem {
  id: number;
  code: string | null;
  name: string | null;
  unit: string | null;
  unit_label: string | null;
  status: string | null;
}

export interface CostRuleTechnicalSheet {
  id: number;
  code: string | null;
  name: string | null;
  version_id: number;
  version: number;
  version_label: string;
  version_status: string;
}

/** Espelho de leitura de `item_cost_effect_rule_options` (`D-4`). */
export interface CostRuleOption {
  id: number;
  label: string | null;
}

/**
 * Corpo completo de uma regra (§5.6.2). Decimais saem como **string** na escala
 * da coluna (`D-B1-08`); `is_active` é somente leitura aqui (`D-8`).
 */
export interface CostRule {
  id: number;
  catalog_item: CostRuleCatalogItem | null;
  technical_sheet: CostRuleTechnicalSheet | null;
  code: string;
  name: string;
  notes: string | null;
  condition_type: CostRuleConditionType | string | null;
  catalog_item_attribute_id: number | null;
  compare_option_id: number | null;
  compare_number_min: string | null;
  compare_number_max: string | null;
  compare_boolean: boolean | null;
  measure_field: CostRuleMeasureField | string | null;
  options: CostRuleOption[];
  effect_type: CostRuleEffectType | string | null;
  target_stage_id: number | null;
  target_material_link_id: number | null;
  stage_key: string | null;
  value_material_id: number | null;
  value_resource_id: number | null;
  consumption_source: CostRuleConsumptionSource | string | null;
  value_quantity: string | null;
  value_unit: string | null;
  factor_material_unit: string | null;
  factor_base_unit: string | null;
  value_minutes: string | null;
  quantity: string | null;
  is_primary: boolean | null;
  effect_payload: Record<string, unknown> | null;
  precedence: number;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

/** Filtros aceitos por `ItemCostRuleIndexRequest` — só item e versão (§5.6.8). */
export interface CostRuleListFilters {
  catalog_item_id?: number
  technical_sheet_version_id?: number
  page?: number
  per_page?: number
}

export interface CostRuleListMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  from: number | null;
  to: number | null;
}

export interface CostRuleListResult {
  data: CostRule[];
  meta: CostRuleListMeta;
}

export const emptyCostRuleListMeta = (): CostRuleListMeta => ({
  current_page: 1,
  per_page: 100,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
});

// ---------------------------------------------------------------------------
// Vocabulário fechado (`CostRuleVocabulary`)
// ---------------------------------------------------------------------------

export type CostRuleConditionOption = {
  value: CostRuleConditionType;
  label: string;
  description: string;
  /** `CONDITIONS_REQUIRING_ATTRIBUTE`: exige `catalog_item_attribute_id`. */
  requiresAttribute: boolean;
};

/** `CONDITIONS` sem `has_customer_material` (sem fonte de dado no schema). */
export const COST_RULE_CONDITIONS: CostRuleConditionOption[] = [
  {
    value: 'always',
    label: 'Sempre',
    description: 'A regra vale para toda configuração desta versão.',
    requiresAttribute: false,
  },
  {
    value: 'attribute_option_is',
    label: 'Característica é a opção',
    description: 'Compara uma característica de seleção com uma opção específica.',
    requiresAttribute: true,
  },
  {
    value: 'attribute_option_in',
    label: 'Característica está entre as opções',
    description: 'Vale quando a característica assume qualquer uma das opções marcadas.',
    requiresAttribute: true,
  },
  {
    value: 'attribute_number_between',
    label: 'Característica numérica entre',
    description: 'Compara uma característica numérica com a faixa informada (inclusive).',
    requiresAttribute: true,
  },
  {
    value: 'attribute_boolean_is',
    label: 'Característica sim/não é',
    description: 'Vale quando a característica booleana está marcada como sim ou não.',
    requiresAttribute: true,
  },
  {
    value: 'measure_between',
    label: 'Medida entre',
    description: 'Compara largura, altura ou área da configuração com a faixa informada.',
    requiresAttribute: false,
  },
];

export type CostRuleEffectOption = {
  value: CostRuleEffectType;
  label: string;
  description: string;
  /** Alvo estrutural exigido: `target_stage_id` ou `target_material_link_id`. */
  target: CostRuleTarget;
};

/** `CostRuleVocabulary::EFFECTS` — `add_stage` fora (`D-B1-11`). */
export const COST_RULE_EFFECTS: CostRuleEffectOption[] = [
  {
    value: 'replace_material',
    label: 'Trocar material',
    description: 'Substitui o material do vínculo por outro da empresa.',
    target: 'material_link',
  },
  {
    value: 'set_material_consumption',
    label: 'Definir consumo do material',
    description: 'Sobrescreve a quantidade consumida do vínculo, fixa ou por área.',
    target: 'material_link',
  },
  {
    value: 'set_material_unit',
    label: 'Definir unidade do material',
    description: 'Sobrescreve a unidade de consumo do vínculo.',
    target: 'material_link',
  },
  {
    value: 'set_run_time',
    label: 'Definir tempo de execução',
    description: 'Sobrescreve o tempo de execução da etapa, em minutos.',
    target: 'stage',
  },
  {
    value: 'set_setup_time',
    label: 'Definir tempo de preparação',
    description: 'Sobrescreve o tempo de preparação da etapa, em minutos.',
    target: 'stage',
  },
  {
    value: 'remove_stage',
    label: 'Remover etapa',
    description: 'Retira a etapa inteira da composição avaliada.',
    target: 'stage',
  },
  {
    value: 'add_resource',
    label: 'Acrescentar recurso',
    description: 'Inclui um recurso na etapa, com quantidade opcional.',
    target: 'stage',
  },
  {
    value: 'remove_resource',
    label: 'Remover recurso',
    description: 'Retira um recurso da etapa.',
    target: 'stage',
  },
];

export const COST_RULE_CONSUMPTION_SOURCES: Array<{
  value: CostRuleConsumptionSource;
  label: string;
  description: string;
}> = [
  {
    value: 'fixed',
    label: 'Quantidade fixa',
    description: 'Vale a quantidade informada, por unidade do item.',
  },
  {
    value: 'area',
    label: 'Por área (m²)',
    description: 'A quantidade informada é multiplicada pela área da configuração.',
  },
];

export const COST_RULE_MEASURE_FIELDS: Array<{ value: CostRuleMeasureField; label: string }> = [
  { value: 'width_m', label: 'Largura (m)' },
  { value: 'height_m', label: 'Altura (m)' },
  { value: 'area_m2', label: 'Área (m²)' },
];

export const costRuleCondition = (
  value: string | null | undefined,
): CostRuleConditionOption | null =>
  COST_RULE_CONDITIONS.find((item) => item.value === value) ?? null;

export const costRuleEffect = (value: string | null | undefined): CostRuleEffectOption | null =>
  COST_RULE_EFFECTS.find((item) => item.value === value) ?? null;

export const costRuleConditionLabel = (value: string | null | undefined): string =>
  costRuleCondition(value)?.label ?? (value ? String(value) : '—');

export const costRuleEffectLabel = (value: string | null | undefined): string =>
  costRuleEffect(value)?.label ?? (value ? String(value) : '—');

/** Alvo estrutural do efeito (`null` quando o efeito não é do vocabulário). */
export const costRuleEffectTarget = (value: string | null | undefined): CostRuleTarget | null =>
  costRuleEffect(value)?.target ?? null;

export const conditionRequiresAttribute = (value: string | null | undefined): boolean =>
  costRuleCondition(value)?.requiresAttribute === true;

export const conditionUsesOptionSet = (value: string | null | undefined): boolean =>
  value === 'attribute_option_in';

export const conditionUsesSingleOption = (value: string | null | undefined): boolean =>
  value === 'attribute_option_is';

export const conditionUsesRange = (value: string | null | undefined): boolean =>
  value === 'attribute_number_between' || value === 'measure_between';

export const conditionUsesBoolean = (value: string | null | undefined): boolean =>
  value === 'attribute_boolean_is';

export const conditionUsesMeasureField = (value: string | null | undefined): boolean =>
  value === 'measure_between';

export const effectUsesConsumptionSource = (value: string | null | undefined): boolean =>
  value === 'set_material_consumption';

/**
 * `value_quantity` — exigida em `set_material_consumption`.
 *
 * A origem `area` também exige na tela (ver cabeçalho, item 1): o aplicador
 * recusa a regra sem quantidade mesmo quando ela vem da geometria.
 */
export const effectRequiresQuantity = (value: string | null | undefined): boolean =>
  value === 'set_material_consumption';

export const effectUsesUnit = (value: string | null | undefined): boolean =>
  value === 'set_material_unit';

export const effectUsesMinutes = (value: string | null | undefined): boolean =>
  value === 'set_run_time' || value === 'set_setup_time';

export const effectUsesMaterial = (value: string | null | undefined): boolean =>
  value === 'replace_material';

export const effectUsesResource = (value: string | null | undefined): boolean =>
  value === 'add_resource' || value === 'remove_resource';

export const effectUsesResourceQuantity = (value: string | null | undefined): boolean =>
  value === 'add_resource';

export const effectUsesPrimaryFlag = (value: string | null | undefined): boolean =>
  value === 'add_resource';

// ---------------------------------------------------------------------------
// Limites e formatos da camada 1 (`StoreItemCostRuleRequest`/`CostRuleValidator`)
// ---------------------------------------------------------------------------

export const COST_RULE_CODE_MAX = 40;
export const COST_RULE_NAME_MAX = 120;
export const COST_RULE_NOTES_MAX = 255;
export const COST_RULE_PRECEDENCE_MIN = 1;
export const COST_RULE_PRECEDENCE_MAX = 65535;

/** `StoreItemCostRuleRequest::DECIMAL_*` — mesmos dígitos, mesma escala. */
export const COST_RULE_DECIMAL_PATTERNS = {
  compare_number: /^-?\d{1,11}(\.\d{1,4})?$/,
  value_quantity: /^-?\d{1,8}(\.\d{1,4})?$/,
  value_minutes: /^-?\d{1,6}(\.\d{1,4})?$/,
  quantity: /^-?\d{1,6}(\.\d{1,4})?$/,
} as const;

export const COST_RULE_DECIMAL_HINTS = {
  compare_number: 'Até 11 dígitos inteiros e 4 casas (ex.: 10.5000), sem separador de milhar.',
  value_quantity: 'Até 8 dígitos inteiros e 4 casas (ex.: 0.1250), sem separador de milhar.',
  value_minutes: 'Até 6 dígitos inteiros e 4 casas (ex.: 12.5000).',
  quantity: 'Até 6 dígitos inteiros e 4 casas (ex.: 1.0000).',
} as const;

export type CostRuleDecimalField = keyof typeof COST_RULE_DECIMAL_PATTERNS;

/**
 * Rótulo e dica de `value_quantity` — o campo muda de **sentido** quando a
 * origem do consumo é `area` (TAREFA 13, item 8).
 *
 * Em `fixed` a quantidade vale **por unidade do item** e o texto do campo é o
 * mesmo desde a FE-02 (`Quantidade consumida`). Em `area` o aplicador
 * multiplica a quantidade pela **área da configuração** (`width_m × height_m`),
 * logo o número digitado é uma densidade: unidades de consumo por m² da peça.
 * Mantê-lo rotulado como "quantidade consumida" faria o vendedor digitar o
 * consumo do lote inteiro e receber esse consumo multiplicado pela área.
 *
 * O texto nasce aqui, e não na tela, porque o formulário é reconstruído a partir
 * do estado: uma frase que descreve a conta não pode ter duas fontes. `fixed`
 * continua com o texto original — nada muda para as regras já cadastradas.
 */
export const COST_RULE_QUANTITY_LABEL_FIXED = 'Quantidade consumida';
export const COST_RULE_QUANTITY_LABEL_AREA = 'Consumo por m²';
/** Dica adicional de `area`: o "por unidade" do texto padrão vira "por m²". */
export const COST_RULE_QUANTITY_AREA_HINT = 'Em unidades de consumo por m² da peça.';

export const costRuleQuantityLabel = (consumptionSource: string | null | undefined): string =>
  consumptionSource === 'area' ? COST_RULE_QUANTITY_LABEL_AREA : COST_RULE_QUANTITY_LABEL_FIXED;

export const costRuleQuantityHint = (consumptionSource: string | null | undefined): string =>
  consumptionSource === 'area'
    ? `${COST_RULE_QUANTITY_AREA_HINT} ${COST_RULE_DECIMAL_HINTS.value_quantity}`
    : COST_RULE_DECIMAL_HINTS.value_quantity;

// ---------------------------------------------------------------------------
// Estado do formulário
// ---------------------------------------------------------------------------

/**
 * Estado **de tela**: tudo texto (inclusive decimais e `precedence`), porque é
 * o que o `<input>` devolve. A conversão para o corpo do contrato acontece em
 * `buildCostRulePayload()` e é ela que garante `null` no que não se aplica.
 */
export type CostRuleFormValues = {
  code: string;
  name: string;
  notes: string;
  precedence: string;
  condition_type: string;
  catalog_item_attribute_id: string;
  compare_option_id: string;
  option_ids: number[];
  compare_number_min: string;
  compare_number_max: string;
  compare_boolean: string;
  measure_field: string;
  effect_type: string;
  target_stage_id: string;
  target_material_link_id: string;
  value_material_id: string;
  value_resource_id: string;
  consumption_source: string;
  value_quantity: string;
  value_unit: string;
  value_minutes: string;
  quantity: string;
  is_primary: string;
};

export type CostRuleFieldErrors = Record<string, string>;

/**
 * Regra nova: condição `always` (nenhum campo dependente) e efeito em branco —
 * o efeito **sempre** tem de ser escolhido, porque é ele que decide o alvo.
 */
export const emptyCostRuleFormValues = (precedence = 1): CostRuleFormValues => ({
  code: '',
  name: '',
  notes: '',
  precedence: String(precedence),
  condition_type: 'always',
  catalog_item_attribute_id: '',
  compare_option_id: '',
  option_ids: [],
  compare_number_min: '',
  compare_number_max: '',
  compare_boolean: '',
  measure_field: '',
  effect_type: '',
  target_stage_id: '',
  target_material_link_id: '',
  value_material_id: '',
  value_resource_id: '',
  consumption_source: '',
  value_quantity: '',
  value_unit: '',
  value_minutes: '',
  quantity: '',
  is_primary: '',
});

const idText = (value: number | null): string => (value === null ? '' : String(value));
const decimalText = (value: string | null): string => (value === null ? '' : String(value));

/** Regra persistida → estado de tela (edição). `null` vira campo vazio. */
export const costRuleFormValues = (rule: CostRule): CostRuleFormValues => ({
  code: rule.code ?? '',
  name: rule.name ?? '',
  notes: rule.notes ?? '',
  precedence: String(rule.precedence),
  condition_type: rule.condition_type ?? 'always',
  catalog_item_attribute_id: idText(rule.catalog_item_attribute_id),
  compare_option_id: idText(rule.compare_option_id),
  option_ids: rule.options.map((option) => option.id),
  compare_number_min: decimalText(rule.compare_number_min),
  compare_number_max: decimalText(rule.compare_number_max),
  compare_boolean: rule.compare_boolean === null ? '' : String(rule.compare_boolean),
  measure_field: rule.measure_field ?? '',
  effect_type: rule.effect_type ?? '',
  target_stage_id: idText(rule.target_stage_id),
  target_material_link_id: idText(rule.target_material_link_id),
  value_material_id: idText(rule.value_material_id),
  value_resource_id: idText(rule.value_resource_id),
  consumption_source: rule.consumption_source ?? '',
  value_quantity: decimalText(rule.value_quantity),
  value_unit: rule.value_unit ?? '',
  value_minutes: decimalText(rule.value_minutes),
  quantity: decimalText(rule.quantity),
  is_primary: rule.is_primary === null ? '' : String(rule.is_primary),
});

/** Precedência sugerida para uma regra nova: a próxima livre (`max + 1`). */
export const nextCostRulePrecedence = (rules: CostRule[]): number => {
  const highest = rules.reduce((carry, rule) => Math.max(carry, Number(rule.precedence) || 0), 0);

  return Math.min(highest + 1, COST_RULE_PRECEDENCE_MAX);
};

// ---------------------------------------------------------------------------
// Corpo do contrato — as 29 chaves aceitas (`D-9`)
// ---------------------------------------------------------------------------

/**
 * `StoreItemCostRuleRequest::ACCEPTED_KEYS`, na ordem da tabela: 27 colunas +
 * `precedence` + `option_ids`. O teste garante a contagem e a presença de todas
 * no corpo montado.
 */
export const COST_RULE_PAYLOAD_KEYS = [
  'catalog_item_id',
  'technical_sheet_version_id',
  'code',
  'name',
  'notes',
  'condition_type',
  'catalog_item_attribute_id',
  'compare_option_id',
  'compare_number_min',
  'compare_number_max',
  'compare_boolean',
  'measure_field',
  'effect_type',
  'target_stage_id',
  'target_material_link_id',
  'stage_key',
  'value_material_id',
  'value_resource_id',
  'consumption_source',
  'value_quantity',
  'value_unit',
  'factor_material_unit',
  'factor_base_unit',
  'value_minutes',
  'quantity',
  'is_primary',
  'effect_payload',
  'precedence',
  'option_ids',
] as const;

export type CostRulePayloadKey = (typeof COST_RULE_PAYLOAD_KEYS)[number];

export type CostRulePayload = Record<CostRulePayloadKey, unknown>;

export type CostRulePayloadInput = {
  catalogItemId: number;
  technicalSheetVersionId: number;
  values: CostRuleFormValues;
};

export type CostRulePayloadResult = {
  payload: CostRulePayload;
  errors: CostRuleFieldErrors;
  valid: boolean;
};

const blankToNull = (value: string): string | null => {
  const trimmed = value.trim();

  return trimmed === '' ? null : trimmed;
};

const integerOrNull = (value: string): number | null => {
  const trimmed = value.trim();

  if (trimmed === '') return null;

  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : null;
};

const booleanOrNull = (value: string): boolean | null => {
  if (value === 'true') return true;
  if (value === 'false') return false;

  return null;
};

/**
 * Compara dois decimais **sem** `parseFloat` no caminho do dinheiro: aqui não há
 * dinheiro, mas a faixa invertida (`min > max`) é recusada pelo validador com
 * `422 rule_condition_invalid`, e repetir a checagem na tela evita o round-trip.
 * A comparação é feita nos inteiros escalados por 10^4 (a escala das colunas).
 */
const decimalScaled = (value: string): number | null => {
  const trimmed = value.trim();

  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;

  const negative = trimmed.startsWith('-');
  const [whole, fraction = ''] = trimmed.replace('-', '').split('.');
  const scaled = Number(`${whole}${fraction.padEnd(4, '0').slice(0, 4)}`);

  if (!Number.isFinite(scaled)) return null;

  return negative ? -scaled : scaled;
};

const isPositive = (value: string, allowZero: boolean): boolean => {
  const scaled = decimalScaled(value);

  if (scaled === null) return false;

  return allowZero ? scaled >= 0 : scaled > 0;
};

const decimalMatches = (field: CostRuleDecimalField, value: string): boolean =>
  COST_RULE_DECIMAL_PATTERNS[field].test(value.trim());

/**
 * Checagem de formulário — espelha `CostRuleValidator` na ordem em que ele
 * recusa: identificação → condição → efeito. O que depende de dado do servidor
 * (atributo do item, opção do atributo, pertença do alvo) **não** é checado
 * aqui: é o `404`/`422` do backend que decide.
 */
export const validateCostRuleValues = (values: CostRuleFormValues): CostRuleFieldErrors => {
  const errors: CostRuleFieldErrors = {};

  const code = blankToNull(values.code);
  const name = blankToNull(values.name);

  if (code === null) {
    errors.code = 'Informe o código da regra.';
  } else if (code.length > COST_RULE_CODE_MAX) {
    errors.code = `O código aceita no máximo ${COST_RULE_CODE_MAX} caracteres.`;
  }

  if (name === null) {
    errors.name = 'Informe o nome da regra.';
  } else if (name.length > COST_RULE_NAME_MAX) {
    errors.name = `O nome aceita no máximo ${COST_RULE_NAME_MAX} caracteres.`;
  }

  if ((values.notes ?? '').trim().length > COST_RULE_NOTES_MAX) {
    errors.notes = `As observações aceitam no máximo ${COST_RULE_NOTES_MAX} caracteres.`;
  }

  const precedence = integerOrNull(values.precedence);

  if (precedence === null) {
    errors.precedence = 'Informe a precedência como número inteiro.';
  } else if (precedence < COST_RULE_PRECEDENCE_MIN || precedence > COST_RULE_PRECEDENCE_MAX) {
    errors.precedence =
      `A precedência vai de ${COST_RULE_PRECEDENCE_MIN} a ${COST_RULE_PRECEDENCE_MAX}.`;
  }

  const condition = values.condition_type;

  if (costRuleCondition(condition) === null) {
    errors.condition_type = 'Selecione o tipo de condição.';
  } else {
    if (
      conditionRequiresAttribute(condition)
      && integerOrNull(values.catalog_item_attribute_id) === null
    ) {
      errors.catalog_item_attribute_id = 'Selecione a característica da condição.';
    }

    if (conditionUsesSingleOption(condition) && integerOrNull(values.compare_option_id) === null) {
      errors.compare_option_id = 'Selecione a opção comparada.';
    }

    if (conditionUsesOptionSet(condition) && values.option_ids.length === 0) {
      errors.option_ids = 'Selecione ao menos uma opção.';
    }

    if (conditionUsesRange(condition)) {
      if (conditionUsesMeasureField(condition) && blankToNull(values.measure_field) === null) {
        errors.measure_field = 'Selecione a medida comparada.';
      }

      const min = blankToNull(values.compare_number_min);
      const max = blankToNull(values.compare_number_max);

      if (min === null) {
        errors.compare_number_min = 'Informe o início da faixa.';
      } else if (!decimalMatches('compare_number', min)) {
        errors.compare_number_min = 'A faixa aceita até 11 dígitos inteiros e 4 casas decimais.';
      }

      if (max === null) {
        errors.compare_number_max = 'Informe o fim da faixa.';
      } else if (!decimalMatches('compare_number', max)) {
        errors.compare_number_max = 'A faixa aceita até 11 dígitos inteiros e 4 casas decimais.';
      }

      if (
        !errors.compare_number_min
        && !errors.compare_number_max
        && (decimalScaled(min as string) ?? 0) > (decimalScaled(max as string) ?? 0)
      ) {
        errors.compare_number_min = 'O início da faixa não pode ser maior que o fim.';
      }
    }

    if (conditionUsesBoolean(condition) && booleanOrNull(values.compare_boolean) === null) {
      errors.compare_boolean = 'Selecione se a característica é sim ou não.';
    }
  }

  const effect = values.effect_type;
  const effectOption = costRuleEffect(effect);

  if (effectOption === null) {
    errors.effect_type = 'Selecione o tipo de efeito.';

    return errors;
  }

  if (effectOption.target === 'stage' && integerOrNull(values.target_stage_id) === null) {
    errors.target_stage_id = 'Selecione a etapa alvo do efeito.';
  }

  if (
    effectOption.target === 'material_link'
    && integerOrNull(values.target_material_link_id) === null
  ) {
    errors.target_material_link_id = 'Selecione o material alvo do efeito.';
  }

  if (effectUsesMaterial(effect) && integerOrNull(values.value_material_id) === null) {
    errors.value_material_id = 'Selecione o material que substitui o vínculo.';
  }

  if (effectUsesConsumptionSource(effect)) {
    const source = blankToNull(values.consumption_source);

    if (source !== 'fixed' && source !== 'area') {
      errors.consumption_source = 'Selecione a origem do consumo.';
    }

    const consumed = blankToNull(values.value_quantity);

    if (consumed === null) {
      errors.value_quantity = 'Informe a quantidade consumida.';
    } else if (!decimalMatches('value_quantity', consumed)) {
      errors.value_quantity = 'A quantidade aceita até 8 dígitos inteiros e 4 casas decimais.';
    } else if (!isPositive(consumed, false)) {
      errors.value_quantity = 'A quantidade consumida deve ser maior que zero.';
    }
  }

  if (effectUsesUnit(effect) && blankToNull(values.value_unit) === null) {
    errors.value_unit = 'Selecione a unidade de consumo.';
  }

  if (effectUsesMinutes(effect)) {
    const minutes = blankToNull(values.value_minutes);

    if (minutes === null) {
      errors.value_minutes = 'Informe os minutos.';
    } else if (!decimalMatches('value_minutes', minutes)) {
      errors.value_minutes = 'Os minutos aceitam até 6 dígitos inteiros e 4 casas decimais.';
    } else if (!isPositive(minutes, true)) {
      errors.value_minutes = 'Os minutos não podem ser negativos.';
    }
  }

  if (effectUsesResource(effect) && integerOrNull(values.value_resource_id) === null) {
    errors.value_resource_id = 'Selecione o recurso do efeito.';
  }

  const resourceQuantity = blankToNull(values.quantity);

  if (effectUsesResourceQuantity(effect) && resourceQuantity !== null) {
    if (!decimalMatches('quantity', resourceQuantity)) {
      errors.quantity = 'A quantidade aceita até 6 dígitos inteiros e 4 casas decimais.';
    } else if (!isPositive(resourceQuantity, false)) {
      errors.quantity = 'A quantidade do recurso deve ser maior que zero.';
    }
  }

  return errors;
};

/**
 * Monta o corpo completo do contrato a partir do estado de tela.
 *
 * Devolve `payload` **e** `errors`: a mesma função serve para validar antes de
 * enviar e para montar o corpo, o que impede a tela de enviar algo que ela não
 * validou (ou de validar uma versão diferente da que envia). `precedence` sai
 * como `0` só quando inválida — e nesse caso `valid` é `false` e nada é enviado.
 */
export const buildCostRulePayload = (input: CostRulePayloadInput): CostRulePayloadResult => {
  const { values } = input;
  const condition = values.condition_type;
  const effect = values.effect_type;
  const target = costRuleEffectTarget(effect);
  const precedence = integerOrNull(values.precedence);

  const payload: CostRulePayload = {
    catalog_item_id: input.catalogItemId,
    technical_sheet_version_id: input.technicalSheetVersionId,
    code: values.code.trim(),
    name: values.name.trim(),
    notes: blankToNull(values.notes),
    condition_type: blankToNull(condition),
    catalog_item_attribute_id: conditionRequiresAttribute(condition)
      ? integerOrNull(values.catalog_item_attribute_id)
      : null,
    compare_option_id: conditionUsesSingleOption(condition)
      ? integerOrNull(values.compare_option_id)
      : null,
    compare_number_min: conditionUsesRange(condition)
      ? blankToNull(values.compare_number_min)
      : null,
    compare_number_max: conditionUsesRange(condition)
      ? blankToNull(values.compare_number_max)
      : null,
    compare_boolean: conditionUsesBoolean(condition)
      ? booleanOrNull(values.compare_boolean)
      : null,
    measure_field: conditionUsesMeasureField(condition)
      ? blankToNull(values.measure_field)
      : null,
    effect_type: blankToNull(effect),
    target_stage_id: target === 'stage' ? integerOrNull(values.target_stage_id) : null,
    target_material_link_id:
      target === 'material_link' ? integerOrNull(values.target_material_link_id) : null,
    stage_key: null,
    value_material_id: effectUsesMaterial(effect)
      ? integerOrNull(values.value_material_id)
      : null,
    value_resource_id: effectUsesResource(effect)
      ? integerOrNull(values.value_resource_id)
      : null,
    consumption_source: effectUsesConsumptionSource(effect)
      ? blankToNull(values.consumption_source)
      : null,
    value_quantity: effectRequiresQuantity(effect) ? blankToNull(values.value_quantity) : null,
    value_unit: effectUsesUnit(effect) ? blankToNull(values.value_unit) : null,
    factor_material_unit: null,
    factor_base_unit: null,
    value_minutes: effectUsesMinutes(effect) ? blankToNull(values.value_minutes) : null,
    quantity: effectUsesResourceQuantity(effect) ? blankToNull(values.quantity) : null,
    is_primary: effectUsesPrimaryFlag(effect) ? booleanOrNull(values.is_primary) : null,
    effect_payload: null,
    precedence: precedence ?? 0,
    option_ids: conditionUsesOptionSet(condition) ? [...values.option_ids] : [],
  };

  const errors = validateCostRuleValues(values);

  return { payload, errors, valid: Object.keys(errors).length === 0 };
};

// ---------------------------------------------------------------------------
// Leitura legível da regra (a tela resolve os ids; aqui só a frase)
// ---------------------------------------------------------------------------

/** Rótulos que só a tela tem (nome da etapa, do material, da opção…). */
export type CostRuleLabelResolver = {
  attributeName?: (id: number) => string | null;
  optionLabel?: (id: number) => string | null;
  stageName?: (id: number) => string | null;
  materialLinkLabel?: (id: number) => string | null;
  materialName?: (id: number) => string | null;
  resourceName?: (id: number) => string | null;
  unitLabel?: (value: string) => string | null;
};

/** Decimal de coluna (`12.5000`) → texto curto de leitura (`12,5`). */
export const costRuleDecimalLabel = (value: string | null | undefined): string => {
  const trimmed = (value ?? '').trim();

  if (trimmed === '') return '—';

  const [whole, fraction = ''] = trimmed.split('.');
  const trimmedFraction = fraction.replace(/0+$/, '');

  return trimmedFraction === '' ? whole : `${whole},${trimmedFraction}`;
};

const namedOrId = (
  resolver: ((id: number) => string | null) | undefined,
  id: number,
  prefix: string,
): string => {
  const resolved = resolver?.(id) ?? null;

  return resolved !== null && resolved !== '' ? resolved : `${prefix} #${id}`;
};

/** Condição em pt-BR (`Sempre`, `Material é Papel couchê`…). */
export const costRuleConditionSummary = (
  rule: CostRule,
  resolve: CostRuleLabelResolver = {},
): string => {
  const condition = rule.condition_type;
  const attribute = rule.catalog_item_attribute_id === null
    ? 'característica'
    : namedOrId(resolve.attributeName, rule.catalog_item_attribute_id, 'característica');
  const min = costRuleDecimalLabel(rule.compare_number_min);
  const max = costRuleDecimalLabel(rule.compare_number_max);

  switch (condition) {
    case 'always':
      return 'Sempre';
    case 'attribute_option_is':
      return rule.compare_option_id === null
        ? `${attribute} é a opção`
        : `${attribute} é ${namedOrId(resolve.optionLabel, rule.compare_option_id, 'opção')}`;
    case 'attribute_option_in': {
      const labels = rule.options.map((option) =>
        resolve.optionLabel?.(option.id) ?? option.label ?? `opção #${option.id}`,
      );

      return labels.length === 0
        ? `${attribute} em (nenhuma opção)`
        : `${attribute} em ${labels.join(', ')}`;
    }
    case 'attribute_number_between':
      return `${attribute} entre ${min} e ${max}`;
    case 'attribute_boolean_is':
      return `${attribute} é ${rule.compare_boolean === true ? 'sim' : 'não'}`;
    case 'measure_between': {
      const field = COST_RULE_MEASURE_FIELDS.find((item) => item.value === rule.measure_field);

      return `${field?.label ?? rule.measure_field ?? 'medida'} entre ${min} e ${max}`;
    }
    default:
      return costRuleConditionLabel(condition);
  }
};

/** Efeito em pt-BR (`Trocar Papel A por Papel B`, `Tempo de execução…`). */
export const costRuleEffectSummary = (
  rule: CostRule,
  resolve: CostRuleLabelResolver = {},
): string => {
  const effect = rule.effect_type;
  const stage = rule.target_stage_id === null
    ? 'etapa'
    : namedOrId(resolve.stageName, rule.target_stage_id, 'etapa');
  const link = rule.target_material_link_id === null
    ? 'material'
    : namedOrId(resolve.materialLinkLabel, rule.target_material_link_id, 'material');
  const minutes = costRuleDecimalLabel(rule.value_minutes);

  switch (effect) {
    case 'replace_material': {
      const replacement = rule.value_material_id === null
        ? 'material'
        : namedOrId(resolve.materialName, rule.value_material_id, 'material');

      return `Trocar ${link} por ${replacement}`;
    }
    case 'set_material_consumption': {
      const source = rule.consumption_source === 'area' ? 'por m²' : 'fixo';

      return `Consumo de ${link}: ${costRuleDecimalLabel(rule.value_quantity)} (${source})`;
    }
    case 'set_material_unit': {
      const unit = rule.value_unit === null
        ? '—'
        : resolve.unitLabel?.(rule.value_unit) ?? rule.value_unit;

      return `Unidade de ${link}: ${unit}`;
    }
    case 'set_run_time':
      return `Tempo de execução de ${stage}: ${minutes} min`;
    case 'set_setup_time':
      return `Tempo de preparação de ${stage}: ${minutes} min`;
    case 'remove_stage':
      return `Remover ${stage}`;
    case 'add_resource': {
      const resource = rule.value_resource_id === null
        ? 'recurso'
        : namedOrId(resolve.resourceName, rule.value_resource_id, 'recurso');
      const quantity = rule.quantity === null
        ? ''
        : ` (${costRuleDecimalLabel(rule.quantity)})`;

      return `Acrescentar ${resource}${quantity} em ${stage}`;
    }
    case 'remove_resource': {
      const resource = rule.value_resource_id === null
        ? 'recurso'
        : namedOrId(resolve.resourceName, rule.value_resource_id, 'recurso');

      return `Remover ${resource} de ${stage}`;
    }
    default:
      return costRuleEffectLabel(effect);
  }
};

// ---------------------------------------------------------------------------
// Leitura do erro HTTP (envelope §11.3: `message` + `code` + `errors.<campo>`)
// ---------------------------------------------------------------------------

/** Códigos do catálogo que a superfície de regras pode devolver (`ItemCostCodes`). */
export const COST_RULE_ERROR_CODES = {
  rule_not_found: 'configuration.rule_not_found',
  reference_not_found: 'configuration.reference_not_found',
  rule_effect_unsupported: 'configuration.rule_effect_unsupported',
  rule_target_foreign: 'configuration.rule_target_foreign',
  rule_condition_invalid: 'configuration.rule_condition_invalid',
  rule_conflict: 'configuration.rule_conflict',
  rule_money_forbidden: 'configuration.rule_money_forbidden',
  rule_precedence_duplicated: 'configuration.rule_precedence_duplicated',
  rule_code_duplicated: 'configuration.rule_code_duplicated',
} as const;

/** Rótulos curtos dos campos — usados quando o erro não vem ancorado. */
export const COST_RULE_FIELD_LABELS: Record<string, string> = {
  code: 'Código',
  name: 'Nome',
  notes: 'Observações',
  precedence: 'Precedência',
  condition_type: 'Condição',
  catalog_item_attribute_id: 'Característica',
  compare_option_id: 'Opção comparada',
  option_ids: 'Opções da condição',
  compare_number_min: 'Início da faixa',
  compare_number_max: 'Fim da faixa',
  compare_boolean: 'Valor sim/não',
  measure_field: 'Medida',
  effect_type: 'Efeito',
  target_stage_id: 'Etapa alvo',
  target_material_link_id: 'Material alvo',
  value_material_id: 'Material substituto',
  value_resource_id: 'Recurso',
  consumption_source: 'Origem do consumo',
  value_quantity: 'Quantidade consumida',
  value_unit: 'Unidade',
  value_minutes: 'Minutos',
  quantity: 'Quantidade do recurso',
  is_primary: 'Recurso principal',
  technical_sheet_version_id: 'Versão da ficha',
  catalog_item_id: 'Item',
};

export type CostRuleErrorInfo = {
  status: number | null
  /** `configuration.*` do envelope (aditivo; pode faltar no 422 do Laravel). */
  code: string | null
  /** Texto que a tela pode mostrar (nunca a exceção do servidor). */
  message: string
  /** Texto original do servidor, para diagnóstico — não renderizado. */
  serverMessage: string | null
  fieldErrors: CostRuleFieldErrors
  isForbidden: boolean
  isNotFound: boolean
  isConflict: boolean
  isValidation: boolean
  isServerFailure: boolean
};

/**
 * Leitura do erro das quatro rotas: `403` (permissão), `404`
 * (`rule_not_found`/`reference_not_found`), `409` (`rule_conflict`) e `422`
 * (`errors.<campo>`, inclusive `code`/`precedence` duplicados).
 *
 * Nada é traduzido para outro código: a tela mostra o que o servidor devolveu —
 * este helper só separa o que ela precisa (status, código, mensagem e o mapa
 * campo → mensagem) para ancorar o destaque no campo certo.
 *
 * Única exceção, por segurança: em `5xx` o `message` do Laravel é a exceção
 * (`SQLSTATE…`, caminho de arquivo), então `message` recebe o `fallback` e o
 * texto original fica em `serverMessage` (diagnóstico, nunca renderizado).
 */
export const describeCostRuleError = (error: unknown, fallback: string): CostRuleErrorInfo => {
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
  )?.response;

  const status = typeof response?.status === 'number' ? response.status : null;
  const data = response?.data;
  const fieldErrors: CostRuleFieldErrors = {};

  if (data?.errors !== undefined && data.errors !== null && typeof data.errors === 'object') {
    Object.entries(data.errors).forEach(([key, value]) => {
      if (Array.isArray(value) && typeof value[0] === 'string') {
        fieldErrors[key] = value[0];
      } else if (typeof value === 'string') {
        fieldErrors[key] = value;
      }
    });
  }

  const thrownMessage = error instanceof Error && typeof error.message === 'string'
    ? error.message
    : '';

  const serverMessage = typeof data?.message === 'string' && data.message !== ''
    ? data.message
    : (thrownMessage !== '' ? thrownMessage : null)

  /**
   * Falha **interna** não vira texto de tela: o `message` de um `5xx` é a
   * exceção do servidor (SQLSTATE, caminho de arquivo, trecho da consulta).
   * A tela mostra o `fallback`, que diz o que fazer, e o original fica em
   * `serverMessage` para diagnóstico — o mesmo cuidado de §11.3 com o que a
   * tela exibe.
   */
  const isServerFailure = status !== null && status >= 500

  const userMessage = isServerFailure
    ? fallback
    : (typeof data?.message === 'string' && data.message !== ''
        ? data.message
        : thrownMessage || fallback)

  return {
    status,
    code: typeof data?.code === 'string' ? data.code : null,
    message: userMessage,
    serverMessage,
    fieldErrors,
    isForbidden: status === 403,
    isNotFound: status === 404,
    isConflict: status === 409,
    isValidation: status === 422,
    isServerFailure,
  };
};

/** Mesma ordem da listagem (`orderBy('precedence')->orderBy('id')`). */
export const sortCostRules = (rules: CostRule[]): CostRule[] =>
  [...rules].sort((left, right) => {
    if (left.precedence !== right.precedence) return left.precedence - right.precedence;

    return left.id - right.id;
  });

/** Rótulo da ação de `CB1-E11` — o estado de destino, não o atual. */
export const costRuleStatusActionLabel = (isActive: boolean): string =>
  isActive ? 'Inativar' : 'Ativar';

// ---------------------------------------------------------------------------
// Apresentação da manutenção (SPEC GRAF-UX-COM-B1-IMP-03 — onda W3)
// ---------------------------------------------------------------------------

/**
 * W3 — a **manutenção** das regras é secundária.
 *
 * O fluxo principal do produto é *selecionar produto → continuar ou criar
 * configuração → informar dados → consultar custo*. As regras já são aplicadas
 * pelo motor; abrir, criar ou editar uma regra é ato de **manutenção**, e nada
 * aqui muda o cálculo, a precedência ou os efeitos.
 *
 * As constantes abaixo são **texto de tela** e vivem neste módulo puro para que
 * a cópia seja testável em `node:test` — o componente não inventa frase.
 */

/** Título único da área — o mesmo texto do atalho do cabeçalho. */
export const COST_RULE_SECTION_TITLE = 'Regras de custo';

/** Subtítulo da área: diz o que é e que é opcional. */
export const COST_RULE_SECTION_PURPOSE =
  'Regras que o motor aplica sobre a ficha técnica quando a configuração corresponde à condição. '
  + 'Manutenção opcional: consultar o custo não exige abrir esta área.';

/** Dica exibida enquanto a área está recolhida (estado padrão). */
export const COST_RULE_PANEL_CLOSED_HINT =
  'A prévia de custo usa as regras ativas desta versão. Abra a manutenção apenas para criar, '
  + 'alterar, ativar ou desativar uma regra.';

export const COST_RULE_OPEN_LABEL = 'Abrir manutenção';
export const COST_RULE_CLOSE_LABEL = 'Recolher manutenção';

/**
 * Ordem de aplicação, na mesma fonte do motor (`ItemCostRuleMatcher::load`):
 * `precedence`, depois `effect_type`, depois `id` — ordem total, sem empate.
 * Texto de **leitura**; não é regra nova.
 */
export const COST_RULE_PRECEDENCE_NOTE =
  'O motor aplica as regras ativas da menor para a maior precedência; em caso de empate '
  + 'decidem o tipo de efeito e o identificador da regra.';

export const COST_RULE_MAINTENANCE_NOTE =
  'Regras não são excluídas: inativar mantém o histórico e suspende o efeito. O cálculo e a '
  + 'prévia são do motor (ficha técnica) e não acontecem nesta tela.';

/** Grupos de apresentação do cadastro/edição (W3 §3.3). */
export type CostRuleFormStepId = 'identification' | 'application' | 'effect';

export type CostRuleFormStep = {
  id: CostRuleFormStepId;
  /** Número exibido no marcador do grupo (1, 2, 3). */
  index: number;
  title: string;
  description: string;
  /**
   * Chaves de `CostRuleFormValues` que o grupo apresenta. Nenhuma opção de
   * condição/efeito fica de fora e nenhuma chave é apresentada em dois grupos —
   * o teste `W3` trava as duas propriedades.
   */
  fields: string[];
};

/**
 * Três grupos, na ordem em que a decisão é tomada: **o que é** a regra, **quando**
 * ela vale e **o que** ela altera. Só apresentação: os campos, os nomes e as
 * validações continuam exatamente os do contrato (`CB1-E10`).
 */
export const COST_RULE_FORM_STEPS: CostRuleFormStep[] = [
  {
    id: 'identification',
    index: 1,
    title: 'Identificação',
    description: 'Como a regra é reconhecida na listagem e no histórico.',
    fields: ['name', 'code', 'notes'],
  },
  {
    id: 'application',
    index: 2,
    title: 'Quando aplicar',
    description:
      'A condição decide quando a regra vale; a precedência decide a ordem de aplicação '
      + 'quando mais de uma regra vale ao mesmo tempo.',
    fields: [
      'condition_type',
      'catalog_item_attribute_id',
      'compare_option_id',
      'option_ids',
      'measure_field',
      'compare_number_min',
      'compare_number_max',
      'compare_boolean',
      'precedence',
    ],
  },
  {
    id: 'effect',
    index: 3,
    title: 'O que alterar',
    description:
      'O efeito escolhe o alvo na composição e os valores que substituem o que veio da ficha técnica.',
    fields: [
      'effect_type',
      'target_stage_id',
      'target_material_link_id',
      'value_material_id',
      'value_resource_id',
      'consumption_source',
      'value_quantity',
      'value_unit',
      'value_minutes',
      'quantity',
      'is_primary',
    ],
  },
];

/** Grupo que apresenta a chave, ou `null` se ela não é campo de formulário. */
export const costRuleFormStepOf = (field: string): CostRuleFormStepId | null => {
  const step = COST_RULE_FORM_STEPS.find((candidate) => candidate.fields.includes(field));

  return step?.id ?? null;
};

/**
 * Ordem das colunas da listagem (W3 §3.2): a **descrição funcional** primeiro
 * (nome, quando se aplica, o que altera) e só depois situação e ações. Código e
 * precedência ficam como metadado do próprio nome — acessíveis, sem competir com
 * a leitura funcional.
 */
export const COST_RULE_LIST_COLUMNS = [
  { key: 'name', header: 'Regra' },
  { key: 'condition', header: 'Quando se aplica' },
  { key: 'effect', header: 'O que altera' },
  { key: 'status', header: 'Situação' },
  { key: 'actions', header: 'Ações' },
] as const;

export type CostRuleListColumnKey = (typeof COST_RULE_LIST_COLUMNS)[number]['key'];

/** Resumo da listagem em pt-BR — contagens do que já veio do servidor. */
export const costRuleListSummary = (rules: CostRule[]): string => {
  if (rules.length === 0) return 'Nenhuma regra cadastrada nesta versão.';

  const active = rules.filter((rule) => rule.is_active).length;
  const inactive = rules.length - active;
  const plural = rules.length === 1 ? 'regra' : 'regras';

  return inactive === 0
    ? `${rules.length} ${plural} · ${active} ativa(s)`
    : `${rules.length} ${plural} · ${active} ativa(s) · ${inactive} inativa(s)`;
};

/** Metadado técnico do nome da regra: `código R-001 · precedência 1`. */
export const costRuleTechnicalLabel = (rule: CostRule): string =>
  `código ${rule.code} · precedência ${rule.precedence}`;

