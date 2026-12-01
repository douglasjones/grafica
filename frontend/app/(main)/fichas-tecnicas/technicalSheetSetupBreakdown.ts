/**
 * GRAF-BASE-04.R13-F3 — leitura da decomposição **oficial** da preparação.
 *
 * Fonte única: `GET /technical-sheets/{id}/versions/{v}/cost` (motor E8). Este
 * módulo **não** soma, **não** multiplica e **não** arredonda dinheiro: ele
 * apenas reorganiza `totals.setup_stage`/`totals.setup_resource` e
 * `stages[].setup_breakdown`/`setup_cost_charged` para a tabela da Visão geral.
 *
 * Compatibilidade: uma resposta anterior ao R13-F1 (cache) não traz
 * `setup_breakdown`. Nesse caso a linha é montada com o que existe no contrato
 * antigo (`setup_cost`, `setup_cost_mode`) e a modalidade cai no legado `stage`,
 * como `TechnicalSheetStage::normalizeSetupCostMode()` no servidor. Nenhum
 * número é inventado para preencher lacuna.
 */
import {
  formatTechnicalSheetMoney,
  type TechnicalSheetCostStage,
  type TechnicalSheetCostTotals,
  type TechnicalSheetSetupCostMode,
} from '@/services/technicalSheetService';
import {
  normalizeSetupCostMode,
  setupCostModeChargesDeclaredCost,
  setupCostModeChargesResourceCost,
  setupCostModeLabel,
} from './technicalSheetSetupCost';

/** Selo da parcela que entra em `totals.setup`. */
export const SETUP_CHARGED_LABEL = 'Cobrado';

/** Selo da parcela exposta mas fora do total (o motor não a cobra). */
export const SETUP_INFORMATIVE_LABEL = 'Informativo';

/** Escopo da tabela: de onde vêm os números e o que a tela não faz. */
export const SETUP_BREAKDOWN_SCOPE_NOTE =
  'Decomposição devolvida pelo cálculo do backend (modalidade de cada etapa). '
  + 'Somente as parcelas marcadas como Cobrado entram em “Preparação e custo fixo”; '
  + 'as marcadas como Informativo existem no cadastro e nunca são somadas ao total.';

/** Regra de cada modalidade, em uma linha: reforça o rótulo vindo da API. */
export const SETUP_MODE_RULE_NOTES: Record<TechnicalSheetSetupCostMode, string> = {
  stage: 'Cobra só o custo fixo da etapa',
  resource: 'Cobra só o custo fixo dos recursos',
  stage_plus_resource: 'Cobra as duas parcelas',
};

/** Zero apurado ≠ dado ausente (requisito de apresentação do F3). */
export const SETUP_BREAKDOWN_ZERO_NOTE =
  'R$ 0,00 é um valor apurado pelo motor — não significa dado ausente.';

/**
 * `0`, `0.0000`, `0,00` → zero apurado. `null`/vazio/inválido → `false`: a tela
 * não afirma nada sobre valor que não recebeu.
 */
export const isSetupAmountZero = (value: string | null | undefined): boolean => {
  if (value === null || value === undefined) return false;

  const normalized = String(value).trim().replace(',', '.');

  if (normalized === '') return false;

  const parsed = Number(normalized);

  return Number.isFinite(parsed) && parsed === 0;
};

/**
 * A tela só alerta sobre parcela informativa quando o motor **declarou** o
 * valor: `null`/vazio é lacuna, não "R$ 0,00" e nem motivo de aviso.
 */
export const isSetupAmountKnown = (value: string | null | undefined): boolean => {
  if (value === null || value === undefined) return false;

  return String(value).trim() !== '';
};

/** Linha da tabela “Preparação do lote”: uma etapa do roteiro. */
export type SetupBreakdownRow = {
  stageId: number;
  sequence: number;
  label: string;
  mode: TechnicalSheetSetupCostMode;
  /** Rótulo do servidor; fallback local só quando a resposta antiga não trouxe. */
  modeLabel: string;
  /** Lotes inteiros pagos (`ceil(Q / BQ)`); `null` sem `setup_breakdown`. */
  batches: number | null;
  stagePerBatch: string | null;
  stageAmount: string | null;
  /** O motor cobra a parcela da etapa? */
  stageCharged: boolean;
  resourceCount: number | null;
  resourcePerBatch: string | null;
  resourceAmount: string | null;
  /** O motor cobra a parcela dos recursos? */
  resourceCharged: boolean;
  /** `charged_total` — idêntico a `stages[].setup_cost`. */
  chargedTotal: string | null;
  /** `not_charged_total` — informativo, fora do total. */
  notChargedTotal: string | null;
  /** A resposta trouxe `setup_breakdown` (e não o caminho legado)? */
  hasBreakdown: boolean;
};

/** Contagem de recursos exibível, sem inventar número. */
const resourceCountLabel = (count: number | null): string => {
  if (count === null) return 'recursos não informados';
  if (count === 0) return 'nenhum recurso vinculado';
  if (count === 1) return '1 recurso vinculado';

  return `${count} recursos vinculados`;
};


/**
 * Caminho legado: sem `setup_breakdown`, as parcelas vêm de
 * `setup_cost_stage`/`setup_cost_resource` (aditivos do R13-F1) e, na ausência
 * deles, do `setup_cost` já cobrado. Por lote e informativo ficam `null` —
 * melhor “não informado” do que um número calculado na tela.
 */
const rowFromLegacyStage = (stage: TechnicalSheetCostStage): SetupBreakdownRow => {
  const mode = normalizeSetupCostMode(stage.setup_cost_mode);
  const stageCharged = setupCostModeChargesDeclaredCost(mode);
  const resourceCharged = setupCostModeChargesResourceCost(mode);

  return {
    stageId: stage.id,
    sequence: stage.sequence,
    label: stage.label,
    mode,
    modeLabel: stage.setup_cost_mode_label?.trim() || setupCostModeLabel(mode),
    batches: null,
    stagePerBatch: null,
    stageAmount: stageCharged ? stage.setup_cost_stage ?? stage.setup_cost ?? null : null,
    stageCharged,
    resourceCount: stage.resources.length,
    resourcePerBatch: null,
    resourceAmount: resourceCharged ? stage.setup_cost_resource ?? null : null,
    resourceCharged,
    chargedTotal: stage.setup_cost ?? null,
    notChargedTotal: null,
    hasBreakdown: false,
  };
};

const rowFromBreakdown = (stage: TechnicalSheetCostStage): SetupBreakdownRow => {
  const breakdown = stage.setup_breakdown;

  if (!breakdown || !breakdown.stage || !breakdown.resources) {
    return rowFromLegacyStage(stage);
  }

  const mode = normalizeSetupCostMode(breakdown.mode ?? stage.setup_cost_mode);

  /**
   * `charged` é booleano no contrato; se uma resposta parcial o omitir, a
   * decisão volta para a regra da modalidade — nunca para o palpite da tela.
   */
  const stageCharged = typeof breakdown.stage.charged === 'boolean'
    ? breakdown.stage.charged
    : setupCostModeChargesDeclaredCost(mode);
  const resourceCharged = typeof breakdown.resources.charged === 'boolean'
    ? breakdown.resources.charged
    : setupCostModeChargesResourceCost(mode);

  return {
    stageId: stage.id,
    sequence: stage.sequence,
    label: stage.label,
    mode,
    modeLabel: breakdown.mode_label?.trim()
      || stage.setup_cost_mode_label?.trim()
      || setupCostModeLabel(mode),
    batches: Number.isFinite(breakdown.batches) ? breakdown.batches : null,
    stagePerBatch: breakdown.stage.per_batch ?? null,
    stageAmount: breakdown.stage.amount ?? null,
    stageCharged,
    resourceCount: Number.isFinite(breakdown.resources.count)
      ? breakdown.resources.count
      : stage.resources.length,
    resourcePerBatch: breakdown.resources.per_batch ?? null,
    resourceAmount: breakdown.resources.amount ?? null,
    resourceCharged,
    chargedTotal: breakdown.charged_total ?? stage.setup_cost ?? null,
    notChargedTotal: breakdown.not_charged_total ?? null,
    hasBreakdown: true,
  };
};

/** Etapas do cálculo → linhas da tabela de decomposição (ordem do roteiro). */
export const readSetupBreakdownRows = (
  stages: TechnicalSheetCostStage[] | null | undefined,
): SetupBreakdownRow[] => (stages ?? []).map(rowFromBreakdown);

/** Leitura dos totais decompostos — passthrough, sem aritmética. */
export type SetupBreakdownSummary = {
  /** `totals.setup`: total oficial cobrado. */
  total: string | null;
  /** `totals.setup_stage`: parcela da etapa efetivamente cobrada. */
  stage: string | null;
  /** `totals.setup_resource`: parcela dos recursos efetivamente cobrada. */
  resource: string | null;
  /** Existe parcela informativa **com valor** em alguma etapa? */
  hasInformativeAmount: boolean;
  /** A resposta trouxe a decomposição por etapa? */
  hasBreakdown: boolean;
};

export const readSetupBreakdownSummary = (
  totals: TechnicalSheetCostTotals | null | undefined,
  rows: SetupBreakdownRow[],
): SetupBreakdownSummary => ({
  total: totals?.setup ?? null,
  stage: totals?.setup_stage ?? null,
  resource: totals?.setup_resource ?? null,
  hasInformativeAmount: rows.some((row) => (
    (!row.stageCharged && isSetupAmountKnown(row.stageAmount) && !isSetupAmountZero(row.stageAmount))
    || (!row.resourceCharged
      && isSetupAmountKnown(row.resourceAmount)
      && !isSetupAmountZero(row.resourceAmount))
  )),
  hasBreakdown: rows.some((row) => row.hasBreakdown),
});

/** “R$ 45,00 por lote × 19 lote(s)” — só com os dois valores do motor. */
export const setupPerBatchNote = (
  perBatch: string | null | undefined,
  batches: number | null | undefined,
): string | null => {
  if (perBatch === null || perBatch === undefined) return null;
  if (batches === null || batches === undefined || !Number.isFinite(batches)) return null;

  return `R$ ${formatTechnicalSheetMoney(perBatch)} por lote × ${batches} lote(s)`;
};

/** Nota de contexto da parcela de recursos (contagem + valor por lote). */
export const setupResourceNote = (row: SetupBreakdownRow): string => {
  const count = resourceCountLabel(row.resourceCount);
  const perBatch = setupPerBatchNote(row.resourcePerBatch, row.batches);

  return perBatch === null ? count : `${count} · ${perBatch}`;
};

/** Complemento do rótulo da modalidade na tabela. */
export const setupModeRuleNote = (mode: TechnicalSheetSetupCostMode | null | undefined): string =>
  SETUP_MODE_RULE_NOTES[normalizeSetupCostMode(mode)];
