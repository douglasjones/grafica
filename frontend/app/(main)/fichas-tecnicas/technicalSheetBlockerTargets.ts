/**
 * GRAF-UX-03-F2 (P-2.4 / CA-UX-08): mapa `path` da pendência → campo do editor.
 *
 * O backend (`TechnicalSheetReadinessService`) devolve `code`, `message` e `path`,
 * mas não conhece os `id` do DOM nem a chave interna de cada linha do
 * formulário. A tradução acontece aqui, sem tocar em regra de cálculo: nenhuma
 * aptidão é recalculada no frontend (04.C), apenas se escolhe onde colocar o foco.
 */

/** Só o necessário para ligar `stages.{i}.…` à chave de linha do formulário. */
export type BlockerTargetStage = {
  key: string;
  resources: Array<{ key: string }>;
  materials: Array<{ key: string }>;
};

export type BlockerTarget = {
  /**
   * Ids candidatos, na ordem em que devem ser tentados: o primeiro que existir no
   * DOM recebe o foco (campos condicionais podem não estar renderizados).
   */
  ids: string[];
  /** O alvo fica dentro do bloco recolhível do lote base. */
  inLotBand: boolean;
  /**
   * GRAF-UX-03-F3: chave da etapa dona do campo, quando o alvo é `stages.{i}.…`.
   * O editor usa a chave para abrir os complementos antes de tentar o foco.
   */
  stageKey?: string;
  /**
   * GRAF-UX-03-F3: o campo vive na camada 2 (recolhível) do cartão da etapa —
   * recursos, materiais, terceirização e observações. Abrir a camada é
   * pré-requisito para o foco existir no DOM.
   */
  inComplements?: boolean;
  /**
   * Pendência que o editor da versão não consegue editar (ex.: item do catálogo
   * inativo): a navegação precisa sair para a Visão geral.
   */
  external?: 'identification';
};

/** Rótulo humano do campo, usado como complemento à mensagem do backend. */
const FIELD_LABELS: Record<string, string> = {
  base_unit: 'Unidade base',
  commercial_unit_factor: 'Fator comercial',
  catalog_item_id: 'Produto do catálogo (Visão geral)',
  stages: 'Roteiro da versão',
  productive_operation_id: 'Operação da etapa',
  setup_time_minutes: 'Tempo de preparação',
  setup_cost_mode: 'Modalidade do custo de preparação',
  setup_cost: 'Custo fixo da etapa',
  run_time_minutes: 'Tempo de execução por unidade',
  resources: 'Recursos da etapa',
  'resources.productive_resource_id': 'Recurso da etapa',
  'resources.quantity': 'Quantidade do recurso',
  material_id: 'Material consumido',
  'materials.material_id': 'Material consumido',
  'materials.quantity': 'Quantidade do material',
  'materials.unit': 'Unidade de consumo',
  'materials.waste_percent': 'Perda do material',
  material_unit_factor: 'Conversão de unidade do material',
  'materials.material_unit_factor': 'Conversão de unidade do material',
  base_unit_factor: 'Rendimento para o lote base',
  'materials.base_unit_factor': 'Rendimento para o lote base',
  outsourced_cost: 'Custo do serviço terceirizado',
  outsourced_cost_basis: 'Base de cobrança do serviço terceirizado',
  notes: 'Observações da etapa',
};

/** `stages.0.materials.1.base_unit_factor` → `materials.base_unit_factor`. */
const fieldKeyOf = (path: string): string => {
  const segments = path.split('.').filter((segment) => !/^\d+$/.test(segment));

  if (segments[0] === 'stages' && segments.length > 1) {
    return segments.slice(1).join('.');
  }

  return segments.join('.');
};

export const blockerFieldLabel = (path: string): string => {
  const key = fieldKeyOf(path);

  return FIELD_LABELS[key] ?? FIELD_LABELS[path] ?? 'Campo da versão';
};

const ledgerFallback = (): string[] => ['stage-add-stage', 'stages-section', 'version-blockers'];

export const resolveBlockerTarget = (
  path: string,
  stages: BlockerTargetStage[],
): BlockerTarget => {
  if (path === 'base_unit') {
    return { ids: ['version-base-unit'], inLotBand: true };
  }

  if (path === 'commercial_unit_factor') {
    return { ids: ['version-commercial-factor', 'version-base-unit'], inLotBand: true };
  }

  if (path === 'catalog_item_id') {
    return { ids: [], inLotBand: false, external: 'identification' };
  }

  if (path !== 'stages' && !path.startsWith('stages.')) {
    return { ids: [], inLotBand: false };
  }

  const segments = path.split('.');
  const stageIndex = Number(segments[1]);
  const stage = Number.isInteger(stageIndex) ? stages[stageIndex] : undefined;

  if (!stage) {
    return { ids: ledgerFallback(), inLotBand: false };
  }

  /** Último recurso: o próprio cartão da etapa (sempre renderizado). */
  const stageFallback = [`stage-card-${stage.key}`, ...ledgerFallback()];
  /**
   * GRAF-UX-03-F3: todo alvo dentro da etapa informa a chave dela e se o campo
   * está na camada recolhível, para o editor abrir os complementos antes do foco.
   */
  const insideStage = (ids: string[], inComplements = false): BlockerTarget => ({
    ids,
    inLotBand: false,
    stageKey: stage.key,
    inComplements,
  });
  const rest = segments.slice(2);
  const tail = rest.join('.');
  const rowIndex = Number(rest[1]);
  const hasRowIndex = Number.isInteger(rowIndex) && rowIndex >= 0;

  if (rest[0] === 'resources') {
    const row = hasRowIndex ? stage.resources[rowIndex] : undefined;

    return insideStage([
      ...(row ? [`stage-resource-${row.key}`] : []),
      ...stage.resources.map((item) => `stage-resource-${item.key}`),
      `stage-add-resource-${stage.key}`,
      ...stageFallback,
    ], true);
  }

  if (rest[0] === 'materials') {
    const row = hasRowIndex ? stage.materials[rowIndex] : undefined;
    const rowId = row ? [`stage-material-${row.key}`] : [];

    if (tail.endsWith('base_unit_factor')) {
      return insideStage([
        ...(row ? [`stage-material-base-factor-${row.key}`] : []),
        ...rowId,
        ...stageFallback,
      ], true);
    }

    if (tail.endsWith('material_unit_factor')) {
      return insideStage([
        ...(row ? [`stage-material-factor-${row.key}`] : []),
        ...rowId,
        ...stageFallback,
      ], true);
    }

    return insideStage([
      ...rowId,
      `stage-add-material-${stage.key}`,
      ...stageFallback,
    ], true);
  }

  const byField: Record<string, string[]> = {
    productive_operation_id: [`stage-operation-${stage.key}`],
    setup_time_minutes: [`stage-setup-time-${stage.key}`],
    setup_cost_mode: [`stage-setup-cost-mode-${stage.key}`],
    setup_cost: [`stage-setup-cost-${stage.key}`],
    run_time_minutes: [`stage-run-time-${stage.key}`],
    outsourced_cost: [`stage-outsourced-cost-${stage.key}`],
    outsourced_cost_basis: [`stage-outsourced-basis-${stage.key}`],
    notes: [`stage-notes-${stage.key}`],
  };

  /** Terceirização e observações vivem na camada 2 do cartão (F3). */
  const inComplements = tail.startsWith('outsourced_') || tail === 'notes';

  return insideStage([...(byField[tail] ?? []), ...stageFallback], inComplements);
};

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Rola até o campo e devolve o foco a ele (`true` quando o elemento existe). */
export const focusElementById = (id: string): boolean => {
  if (typeof document === 'undefined' || id === '') return false;

  const element = document.getElementById(id);

  if (!element) return false;

  element.scrollIntoView({
    block: 'center',
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });

  if (typeof (element as HTMLElement).focus === 'function') {
    (element as HTMLElement).focus({ preventScroll: true });
  }

  return true;
};

/** Tenta os ids em ordem; o primeiro que existir recebe rolagem e foco. */
export const focusBlockerTarget = (target: BlockerTarget): boolean =>
  target.ids.some((id) => focusElementById(id));
