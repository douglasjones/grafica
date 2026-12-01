/**
 * GRAF-BASE-04.R13-F2 — leitura da modalidade de preparação no editor da etapa.
 *
 * O que este módulo **não** faz: recalcular custo. As fórmulas do motor
 * (`TechnicalSheetCostService`, F1) continuam sendo a única autoridade sobre
 * `setup`/`setup_stage`/`setup_resource`. Aqui existe apenas a leitura **por
 * lote** que a tela mostra enquanto o usuário escolhe a modalidade — na mesma
 * escala de 4 casas das colunas decimais e sem nunca ser enviada à API.
 */
import {
  formatTechnicalSheetQuantity,
  type TechnicalSheetFormOptions,
  type TechnicalSheetSetupCostMode,
  type TechnicalSheetSetupCostModeOption,
} from '@/services/technicalSheetService';

/**
 * Vocabulário local, usado apenas quando a resposta de `/options` não traz
 * `setup_cost_modes` (cache antigo). Os rótulos são os mesmos de
 * `TechnicalSheetStage::SETUP_COST_MODE_LABELS`.
 */
export const TECHNICAL_SHEET_SETUP_COST_MODE_FALLBACK_OPTIONS: TechnicalSheetSetupCostModeOption[] = [
  { value: 'stage', label: 'Somente custo da etapa' },
  { value: 'resource', label: 'Somente custo dos recursos' },
  { value: 'stage_plus_resource', label: 'Etapa + recursos' },
];

/**
 * Modalidade efetiva: valor desconhecido cai no legado `stage`, exatamente como
 * `TechnicalSheetStage::normalizeSetupCostMode()` no servidor. O editor nunca
 * inventa cobrança de recurso para dado que não a declarou.
 */
export const normalizeSetupCostMode = (
  mode: string | null | undefined,
): TechnicalSheetSetupCostMode =>
  mode === 'resource' || mode === 'stage_plus_resource' ? mode : 'stage';

/** Modalidades com rótulo do servidor; fallback quando a lista não veio. */
export const setupCostModeOptions = (
  options: TechnicalSheetFormOptions | null | undefined,
): TechnicalSheetSetupCostModeOption[] => {
  const provided = options?.setup_cost_modes ?? [];

  return provided.length > 0 ? provided : TECHNICAL_SHEET_SETUP_COST_MODE_FALLBACK_OPTIONS;
};

export const setupCostModeLabel = (
  mode: string | null | undefined,
  options?: TechnicalSheetFormOptions | null,
): string => {
  const normalized = normalizeSetupCostMode(mode);
  const list = setupCostModeOptions(options);

  return (
    list.find((option) => option.value === normalized)?.label
    ?? TECHNICAL_SHEET_SETUP_COST_MODE_FALLBACK_OPTIONS.find(
      (option) => option.value === normalized,
    )?.label
    ?? normalized
  );
};

/**
 * A modalidade cobra o `setup_cost` declarado na etapa? É a mesma pergunta que
 * `TechnicalSheetStage::chargesDeclaredSetupCost()` responde na aptidão — em
 * `resource` o campo não é exigido e o valor, se existir, é informativo.
 */
export const setupCostModeChargesDeclaredCost = (
  mode: string | null | undefined,
): boolean => normalizeSetupCostMode(mode) !== 'resource';

/** A modalidade cobra o custo fixo de preparação dos recursos vinculados? */
export const setupCostModeChargesResourceCost = (
  mode: string | null | undefined,
): boolean => normalizeSetupCostMode(mode) !== 'stage';

/** Escala das colunas decimais (`setup_cost`, `quantity`, `fixed_setup_cost`). */
const SCALE = 10000;

/**
 * Valor do formulário (texto pt-BR, vírgula decimal) → entrada de
 * `formatTechnicalSheetMoney`.
 *
 * O campo é digitado com vírgula (`25,5`); `Number('25,5')` é `NaN` e a máscara
 * devolveria `-`. Aqui a vírgula vira ponto **antes** da formatação — nada é
 * recalculado nem enviado à API.
 */
export const declaredSetupCostMoney = (raw: string | null | undefined): string | null => {
  if (raw === null || raw === undefined) return null;

  const trimmed = String(raw).trim();

  if (trimmed === '') return null;

  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;

  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? String(parsed) : null;
};

/** `12.5000` → inteiro escalado (4 casas); `null`/vazio/inválido → `null`. */
const scaledValue = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined) return null;

  const normalized = String(value).trim().replace(',', '.');

  if (normalized === '') return null;

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) return null;

  return Math.round(parsed * SCALE);
};

/** Inteiro escalado → string de 4 casas (`25` → `0.0025`). */
const fromScaled = (value: number): string => (value / SCALE).toFixed(4);

export type SetupCostResourceInput = {
  key: string;
  name: string;
  /** Multiplicidade do vínculo (`resources[].quantity`) como texto do formulário. */
  quantity: string;
  /** Custo fixo de preparação do cadastro; `null` quando não é conhecido. */
  fixedSetupCost: string | null;
};

export type SetupCostResourceReading = {
  key: string;
  name: string;
  /** Multiplicidade exibível (`2`, `1,5`); vazio quando não declarada. */
  multiplicity: string;
  fixedSetupCost: string | null;
  /** `fixed × multiplicidade` (4 casas) ou `null` quando algum fator falta. */
  perBatch: string | null;
  /** Custo fixo conhecido e igual a zero — o vínculo não acrescenta nada ao lote. */
  isZero: boolean;
};

export type SetupCostReading = {
  rows: SetupCostResourceReading[];
  /** Soma por lote dos vínculos conhecidos (4 casas); `null` sem vínculo. */
  perBatchTotal: string | null;
  /** Vínculos com custo fixo zero: alimentam o aviso da modalidade. */
  zeroCostRows: SetupCostResourceReading[];
  /** Existe vínculo cujo custo fixo não é conhecido (recurso fora da lista de ativos). */
  hasUnknownCost: boolean;
};

/**
 * Traduz os vínculos da etapa em custo **por lote**.
 *
 * Multiplicidade vazia assume `1`, que é o padrão do vínculo sem quantidade.
 * A conta é a do motor (custo fixo × multiplicidade) na escala de 4 casas — o
 * resultado é só de apresentação e nunca volta para a API.
 */
export const readSetupCostResources = (
  resources: SetupCostResourceInput[],
): SetupCostReading => {
  let total = 0;
  let knownCount = 0;

  const rows = resources.map((resource) => {
    const fixed = scaledValue(resource.fixedSetupCost);
    const quantity = scaledValue(resource.quantity) ?? SCALE;
    const perBatch = fixed === null ? null : fromScaled(Math.round((fixed * quantity) / SCALE));

    if (fixed !== null && perBatch !== null) {
      knownCount += 1;
      total += (fixed * quantity) / SCALE;
    }

    return {
      key: resource.key,
      name: resource.name,
      multiplicity: formatTechnicalSheetQuantity(fromScaled(quantity)),
      fixedSetupCost: resource.fixedSetupCost,
      perBatch,
      isZero: fixed !== null && fixed === 0,
    };
  });

  return {
    rows,
    perBatchTotal: knownCount === 0 ? null : fromScaled(Math.round(total * SCALE)),
    zeroCostRows: rows.filter((row) => row.isZero),
    hasUnknownCost: rows.some((row) => row.fixedSetupCost === null),
  };
};
