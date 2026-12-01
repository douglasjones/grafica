'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  ChevronRightIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import IconActionButton from '@/components/ui/IconActionButton';
import {
  parseDecimalInput,
  productiveResourceService,
  type ProductiveResource,
} from '@/services/productiveResourceService';
import {
  materialService,
  type Material,
} from '@/services/materialService';
import { productiveOperationService, type ProductiveOperation } from '@/services/productiveProcessService';
import MaterialForm from '../materiais/MaterialForm';
import OperationForm from '../operacoes-produtivas/OperationForm';
import ResourceForm from '../recursos-produtivos/ResourceForm';
import TechnicalSheetBlockerList from './TechnicalSheetBlockerList';
import TechnicalSheetStageCard, {
  nextRowKey,
  type StageCreateAvailability,
  type StageCreateKind,
  type StageFormState,
} from './TechnicalSheetStageCard';
import {
  focusBlockerTarget,
  resolveBlockerTarget,
  type BlockerTarget,
} from './technicalSheetBlockerTargets';
import {
  READINESS_EMPTY_NOTE,
  READINESS_READY_LABEL,
  READINESS_READY_TITLE,
} from './technicalSheetReadinessCopy';
import { normalizeSetupCostMode } from './technicalSheetSetupCost';
import {
  TECHNICAL_SHEET_MANUAL_VALUE_TYPE_OPTIONS,
  TECHNICAL_SHEET_VARIABLE_SOURCE_OPTIONS,
  formatTechnicalSheetDate,
  technicalSheetService,
  technicalSheetUnitDimensionLabel,
  type TechnicalSheetCalculationBlocker,
  type TechnicalSheetFormOptions,
  type TechnicalSheetVariableSource,
  type TechnicalSheetVariableValueType,
  type TechnicalSheetVersion,
  type TechnicalSheetVersionPayload,
} from '@/services/technicalSheetService';

export type VariableFormState = {
  key: string;
  id: number | null;
  name: string;
  source: TechnicalSheetVariableSource;
  attributeId: string;
  valueType: TechnicalSheetVariableValueType;
  value: string;
  unit: string;
  position: string;
  notes: string;
};

export type VersionFormState = {
  baseQuantity: string;
  baseUnit: string;
  commercialUnitFactor: string;
  effectiveFrom: string;
  notes: string;
  stages: StageFormState[];
  variables: VariableFormState[];
};

type Props = {
  sheetId: number;
  version: TechnicalSheetVersion;
  /** Unidade do item do catálogo: define a exibição do fator comercial (§6.4-A). */
  itemUnit: string;
  options: TechnicalSheetFormOptions;
  canUpdate: boolean;
  /** Existe mais de uma versão: único caso em que descartar rascunho é permitido. */
  hasOtherVersions: boolean;
  onChanged: (message?: string) => void | Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
  /**
   * GRAF-UX-03-F2 (CA-UX-08): pedido de foco vindo da Visão geral. `path` é o
   * mesmo das `calculation_blockers`; `token` garante novo disparo quando o
   * usuário clica duas vezes na mesma pendência.
   */
  focusRequest?: { path: string; token: number } | null;
  onFocusRequestHandled?: () => void;
  /** Pendência sem campo no editor (ex.: item do catálogo inativo). */
  onGoToIdentification?: () => void;
  /** Habilita "Nova versão" na faixa de somente leitura (CA-UX-10). */
  canCreateVersion?: boolean;
  onRequestNewVersion?: () => void;
  /**
   * GRAF-UX-03-F4 (P-4): recarrega `/technical-sheets/options` para que o
   * cadastro criado em contexto apareça no seletor e fique já selecionado.
   * Sem isso o item recém-criado não teria rótulo na etapa.
   */
  onRefreshOptions?: () => Promise<TechnicalSheetFormOptions | null>;
};

/**
 * Lote base completo = quantidade positiva + unidade escolhida. GRAF-UX-03-F2
 * (P-2.3): decide se a faixa do lote abre recolhida (completo) ou expandida.
 */
const lotIsComplete = (version: TechnicalSheetVersion): boolean =>
  version.base_unit !== '' && !!version.base_quantity && Number(version.base_quantity) > 0;

/** `12.5000` (payload) → `12,5` (entrada pt-BR), sem arredondar valores declarados. */
export const toDecimalDisplay = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '';

  const trimmed = String(value).trim();
  const normalized = trimmed.includes('.') ? trimmed.replace(/0+$/, '').replace(/\.$/, '') : trimmed;

  return normalized.replace('.', ',');
};

export const toDecimalPayload = (value: string): number | null => {
  if (value.trim() === '') return null;

  const parsed = parseDecimalInput(value);

  return parsed === null ? null : parsed;
};

/**
 * GRAF-UX-03-F3: o alvo está pronto para receber foco?
 *
 * Campo da camada 2 (`inComplements`) só existe no DOM depois que o cartão abre
 * os complementos. Em leitura não há botão de alternância — a camada já está
 * sempre visível, então o alvo está pronto.
 */
const complementsReady = (target: BlockerTarget): boolean => {
  if (!target.inComplements || !target.stageKey || typeof document === 'undefined') {
    return true;
  }

  const toggle = document.getElementById(
    `stage-complements-toggle-${target.stageKey}`,
  );

  return toggle === null || toggle.getAttribute('aria-expanded') === 'true';
};

const buildFormState = (version: TechnicalSheetVersion): VersionFormState => ({
  baseQuantity: toDecimalDisplay(version.base_quantity),
  baseUnit: version.base_unit ?? '',
  commercialUnitFactor: toDecimalDisplay(version.commercial_unit_factor),
  effectiveFrom: version.effective_from ? version.effective_from.slice(0, 10) : '',
  notes: version.notes ?? '',
  stages: [...version.stages]
    .sort((left, right) => left.sequence - right.sequence)
    .map((stage) => ({
      key: nextRowKey('stage'),
      id: stage.id,
      sequence: stage.sequence,
      productiveOperationId: String(stage.productive_operation_id),
      /** GRAF-UX-03-F3: espelho de leitura do vínculo (operação inativa inclusa). */
      operationName: stage.operation_name ?? '',
      operationIsActive: stage.operation_is_active,
      label: stage.label ?? '',
      setupTimeMinutes: toDecimalDisplay(stage.setup_time_minutes),
      setupCost: toDecimalDisplay(stage.setup_cost),
      /** R13-F2: modalidade gravada; ausente em resposta antiga cai em `stage`. */
      setupCostMode: normalizeSetupCostMode(stage.setup_cost_mode),
      runTimeMinutes: toDecimalDisplay(stage.run_time_minutes),
      isParallelizable: stage.is_parallelizable,
      isOutsourced: stage.is_outsourced,
      outsourcedCost: toDecimalDisplay(stage.outsourced_cost),
      outsourcedCostBasis: stage.outsourced_cost_basis ?? 'per_unit',
      outsourcedSupplierName: stage.outsourced_supplier_name ?? '',
      notes: stage.notes ?? '',
      resources: stage.resources.map((resource) => ({
        key: nextRowKey('resource'),
        id: resource.id,
        productiveResourceId: String(resource.productive_resource_id),
        quantity: toDecimalDisplay(resource.quantity),
        isPrimary: resource.is_primary,
        notes: resource.notes ?? '',
        /** R13-F2: espelho do custo fixo por lote para a leitura da modalidade. */
        fixedSetupCost: resource.fixed_setup_cost ?? null,
      })),
      materials: stage.materials.map((material) => ({
        key: nextRowKey('material'),
        id: material.id,
        materialId: String(material.material_id),
        consumptionMode: material.consumption_mode,
        quantity: toDecimalDisplay(material.quantity),
        unit: material.unit ?? '',
        materialUnitFactor: toDecimalDisplay(material.material_unit_factor),
        baseUnitFactor: toDecimalDisplay(material.base_unit_factor),
        wastePercent: toDecimalDisplay(material.waste_percent),
        notes: material.notes ?? '',
      })),
    })),
  variables: [...version.variables]
    .sort((left, right) => left.position - right.position)
    .map((variable) => ({
      key: nextRowKey('variable'),
      id: variable.id,
      name: variable.name,
      source: variable.source,
      attributeId: variable.catalog_item_attribute_id
        ? String(variable.catalog_item_attribute_id)
        : '',
      valueType: variable.value_type,
      value: variable.value ?? '',
      unit: variable.unit ?? '',
      position: String(variable.position),
      notes: variable.notes ?? '',
    })),
});

const trimmedOrNull = (value: string): string | null => {
  const trimmed = value.trim();

  return trimmed === '' ? null : trimmed;
};

/**
 * Monta o documento completo da versão (§5.6): o PUT substitui etapas,
 * vínculos e variáveis. Fatores só viajam quando as unidades diferem —
 * nenhuma conversão é inferida (DA-07/R-05).
 */
export const buildVersionPayload = (
  form: VersionFormState,
  options: TechnicalSheetFormOptions,
  itemUnit: string,
): TechnicalSheetVersionPayload => {
  const materialUnitOf = (materialId: string): string =>
    options.materials.find((material) => String(material.id) === materialId)?.unit ?? '';

  /**
   * Dimensão da unidade (R-05/DA-07): `material_unit_factor` (conversão) e
   * `base_unit_factor` (rendimento) só existem dentro da mesma dimensão. Com
   * dimensões diferentes o vínculo é de consumo e o fator viaja como `null` —
   * o backend recusa qualquer fator declarado nesse caso.
   */
  const dimensionOf = (unit: string): string =>
    options.units.find((option) => option.code === unit)?.dimension ?? '';

  const sameDimension = (left: string, right: string): boolean => {
    const leftDimension = dimensionOf(left);
    const rightDimension = dimensionOf(right);

    return leftDimension !== '' && leftDimension === rightDimension;
  };

  return {
    base_quantity: toDecimalPayload(form.baseQuantity),
    base_unit: form.baseUnit,
    commercial_unit_factor:
      form.baseUnit !== '' && form.baseUnit !== itemUnit
        ? toDecimalPayload(form.commercialUnitFactor)
        : null,
    effective_from: trimmedOrNull(form.effectiveFrom),
    notes: trimmedOrNull(form.notes),
    stages: form.stages.map((stage, index) => ({
      id: stage.id ?? undefined,
      sequence: index + 1,
      productive_operation_id: Number(stage.productiveOperationId),
      label: trimmedOrNull(stage.label),
      setup_time_minutes: toDecimalPayload(stage.setupTimeMinutes),
      setup_cost: toDecimalPayload(stage.setupCost),
      /** R13-F2: modalidade sempre explícita — nunca depende do default do servidor. */
      setup_cost_mode: stage.setupCostMode,
      run_time_minutes: toDecimalPayload(stage.runTimeMinutes),
      is_parallelizable: stage.isParallelizable,
      is_outsourced: stage.isOutsourced,
      /** Desligar a terceirização limpa os três campos (§6.4-B.3). */
      outsourced_cost: stage.isOutsourced ? toDecimalPayload(stage.outsourcedCost) : null,
      outsourced_cost_basis: stage.isOutsourced ? stage.outsourcedCostBasis : null,
      outsourced_supplier_name: stage.isOutsourced
        ? trimmedOrNull(stage.outsourcedSupplierName)
        : null,
      notes: trimmedOrNull(stage.notes),
      resources: stage.resources
        .filter((resource) => resource.productiveResourceId !== '')
        .map((resource) => ({
          id: resource.id ?? undefined,
          productive_resource_id: Number(resource.productiveResourceId),
          quantity: toDecimalPayload(resource.quantity),
          is_primary: resource.isPrimary,
          notes: trimmedOrNull(resource.notes),
        })),
      materials: stage.materials
        .filter((material) => material.materialId !== '')
        .map((material) => {
          const materialUnit = materialUnitOf(material.materialId);
          const sameAsMaterial = materialUnit !== '' && material.unit === materialUnit;
          const sameAsBase = form.baseUnit !== '' && material.unit === form.baseUnit;

          return {
            id: material.id ?? undefined,
            material_id: Number(material.materialId),
            consumption_mode: material.consumptionMode,
            quantity: toDecimalPayload(material.quantity),
            unit: material.unit,
            material_unit_factor:
              sameAsMaterial || !sameDimension(material.unit, materialUnit)
                ? null
                : toDecimalPayload(material.materialUnitFactor),
            base_unit_factor:
              sameAsBase || !sameDimension(material.unit, form.baseUnit)
                ? null
                : toDecimalPayload(material.baseUnitFactor),
            waste_percent: toDecimalPayload(material.wastePercent),
            notes: trimmedOrNull(material.notes),
          };
        }),
    })),
    variables: form.variables
      .filter((variable) => variable.name.trim() !== '')
      .map((variable, index) => ({
        id: variable.id ?? undefined,
        name: variable.name.trim(),
        source: variable.source,
        catalog_item_attribute_id:
          variable.source === 'catalog_attribute' && variable.attributeId !== ''
            ? Number(variable.attributeId)
            : null,
        value_type: variable.valueType,
        value: variable.value,
        unit: trimmedOrNull(variable.unit),
        position: variable.position === '' ? index + 1 : Number(variable.position),
        notes: trimmedOrNull(variable.notes),
      })),
  };
};


export default function TechnicalSheetVersionEditor({
  sheetId,
  version,
  itemUnit,
  options,
  canUpdate,
  hasOtherVersions,
  onChanged,
  onDirtyChange,
  focusRequest = null,
  onFocusRequestHandled,
  onGoToIdentification,
  canCreateVersion = false,
  onRequestNewVersion,
  onRefreshOptions,
}: Props) {
  const [form, setForm] = useState<VersionFormState>(() => buildFormState(version));
  const [snapshot, setSnapshot] = useState<VersionFormState>(() => buildFormState(version));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [statusAction, setStatusAction] = useState<'active' | 'inactive' | 'discard' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  /**
   * GRAF-UX-03-F2 (P-2.3): a faixa do lote abre recolhida quando o lote está
   * completo — o resumo mostra quantidade, saída e vigência e o usuário escolhe
   * editar. Lote incompleto abre expandido para não esconder o campo pendente.
   */
  const [lotExpanded, setLotExpanded] = useState<boolean>(() => !lotIsComplete(version));
  /** Alvo de foco pendente: o efeito abaixo tenta de novo quando o DOM muda. */
  const [pendingFocus, setPendingFocus] = useState<BlockerTarget | null>(null);
  /**
   * GRAF-UX-03-F3: quando a pendência cai na camada 2 (materiais, recursos,
   * terceirização), o cartão precisa abrir os complementos antes do foco. O
   * token por etapa é o sinal — nunca fecha o que o usuário abriu.
   */
  const [stageRevealTokens, setStageRevealTokens] = useState<Record<string, number>>({});
  /**
   * GRAF-UX-03-F4 (P-4): criação contextual. A permissão de cada cadastro é
   * consultada uma única vez por editor em rascunho editável — em leitura não
   * há criação e nenhuma chamada é feita. `null` = desconhecida (nada desenhado),
   * `false` = orientação no ponto de uso (CA-UX-16).
   */
  const [createAvailability, setCreateAvailability] = useState<StageCreateAvailability>({
    operation: null,
    resource: null,
    material: null,
  });
  /** Cadastro pedido por uma etapa específica (a etapa é quem recebe o item). */
  const [createRequest, setCreateRequest] = useState<{
    kind: StageCreateKind;
    stageKey: string;
  } | null>(null);

  /**
   * GRAF-UX-03-F4.R1 (§3.6.2-3): depois de criar um componente, o foco volta ao
   * campo da etapa que recebeu o item (a seleção automática continua). O cartão
   * pode montar esse campo só no commit seguinte — por isso o efeito abaixo
   * tenta focar por alguns quadros, em vez de uma vez só.
   */
  const [focusAfterCreate, setFocusAfterCreate] = useState<{ id: string } | null>(null);

  /** A versão só editável é o rascunho; qualquer outro estado é leitura (§6.4-1). */
  const readOnly = !version.is_editable || !canUpdate;

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(snapshot),
    [form, snapshot],
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    const next = buildFormState(version);

    setForm(next);
    setSnapshot(next);
    setErrors({});
    setFormMessage(null);
    setFormError(null);
    setLotExpanded(!lotIsComplete(version));
    setPendingFocus(null);
    setFocusAfterCreate(null);
    setStageRevealTokens({});
  }, [version.id, version.updated_at]);

  /** Pedido de foco vindo da Visão geral (CA-UX-08/CA-UX-09). */
  /**
   * GRAF-UX-03-F3/F4: abre os complementos da etapa (nunca fecha). Usado pela
   * resolução de pendência e pelo cadastro contextual, quando o campo que
   * recebe o item vive na camada 2.
   */
  const revealStageComplements = (stageKey: string) => {
    setStageRevealTokens((current) => ({
      ...current,
      [stageKey]: (current[stageKey] ?? 0) + 1,
    }));
  };

  /**
   * GRAF-UX-03-F3: abre os complementos da etapa dona da pendência. Só faz
   * sentido quando o campo vive na camada 2 — abrir por precaução esconderia
   * nada e mudaria o estado visual sem motivo.
   */
  const revealComplements = (target: BlockerTarget) => {
    if (!target.inComplements || !target.stageKey) return;

    revealStageComplements(target.stageKey);
  };

  useEffect(() => {
    if (!focusRequest) return;

    const target = resolveBlockerTarget(focusRequest.path, form.stages);

    onFocusRequestHandled?.();

    if (target.external === 'identification') {
      onGoToIdentification?.();
      return;
    }

    if (target.inLotBand) setLotExpanded(true);

    revealComplements(target);
    setPendingFocus(target);
  }, [focusRequest, form.stages, onFocusRequestHandled, onGoToIdentification]);

  /**
   * Rola e foca o campo da pendência. Reexecuta quando o bloco do lote abre ou o
   * roteiro muda de tamanho — o alvo pode passar a existir depois do primeiro
   * render. Sem alvo encontrado, `version-blockers` é o último recurso.
   *
   * GRAF-UX-03-F3: campo da camada 2 só existe com os complementos abertos, e o
   * cartão abre no efeito dele (commit seguinte). Por isso o efeito tenta de novo
   * por alguns quadros em vez de aceitar o cartão da etapa como foco final.
   */
  useEffect(() => {
    if (!pendingFocus) return;

    let frame = 0;
    let attempts = 24;

    const attempt = () => {
      frame = requestAnimationFrame(() => {
        if (complementsReady(pendingFocus)) {
          if (focusBlockerTarget(pendingFocus)) {
            setPendingFocus(null);
            return;
          }
        }

        attempts -= 1;
        if (attempts > 0) attempt();
      });
    };

    attempt();

    return () => cancelAnimationFrame(frame);
  }, [pendingFocus, lotExpanded, form.stages.length]);

  /**
   * GRAF-UX-03-F4.R1 (§3.6.2-3): foco no campo que recebeu o item criado. Roda
   * em `requestAnimationFrame` porque o modal desmonta no mesmo commit e o
   * `useModalEscape` devolve o foco ao gatilho — o foco do campo precisa
   * acontecer depois disso. Sem o campo no DOM (cartão recolhido), tenta por
   * alguns quadros e desiste: o vínculo e a mensagem já foram aplicados.
   */
  useEffect(() => {
    if (!focusAfterCreate) return;

    let frame = 0;
    let attempts = 24;

    const attempt = () => {
      frame = requestAnimationFrame(() => {
        const field = document.getElementById(focusAfterCreate.id);

        if (field) {
          field.focus();
          setFocusAfterCreate(null);
          return;
        }

        attempts -= 1;
        if (attempts > 0) attempt();
      });
    };

    attempt();

    return () => cancelAnimationFrame(frame);
  }, [focusAfterCreate, form.stages.length]);

  /** Pendências resolvidas de dentro do editor (sem trocar de aba). */
  const handleResolveBlocker = (path: string) => {
    const target = resolveBlockerTarget(path, form.stages);

    if (target.external === 'identification') {
      onGoToIdentification?.();
      return;
    }

    if (target.inLotBand) setLotExpanded(true);

    revealComplements(target);
    setPendingFocus(target);
  };

  const baseUnitOptions = useMemo(() => {
    const itemDimension = options.units.find((unit) => unit.code === itemUnit)?.dimension;

    if (!itemDimension) return options.units;

    const sameDimension = options.units.filter((unit) => unit.dimension === itemDimension);

    return sameDimension.length > 0 ? sameDimension : options.units;
  }, [itemUnit, options.units]);

  const updateStage = (index: number, stage: StageFormState) =>
    setForm((current) => ({
      ...current,
      stages: current.stages.map((item, itemIndex) => (itemIndex === index ? stage : item)),
    }));

  const moveStage = (index: number, direction: 'up' | 'down') =>
    setForm((current) => {
      const target = direction === 'up' ? index - 1 : index + 1;

      if (target < 0 || target >= current.stages.length) return current;

      const stages = [...current.stages];
      const [moved] = stages.splice(index, 1);
      stages.splice(target, 0, moved);

      return { ...current, stages };
    });

  const removeStage = (index: number) =>
    setForm((current) => ({
      ...current,
      stages: current.stages.filter((_, itemIndex) => itemIndex !== index),
    }));

  const addStage = () =>
    setForm((current) => ({
      ...current,
      stages: [
        ...current.stages,
        {
          key: nextRowKey('stage'),
          id: null,
          sequence: current.stages.length + 1,
          productiveOperationId: '',
          operationName: '',
          operationIsActive: true,
          label: '',
          setupTimeMinutes: '',
          setupCost: '',
          /** R13-F2: etapa nova nasce no legado `stage` (custo declarado na etapa). */
          setupCostMode: 'stage',
          runTimeMinutes: '',
          isParallelizable: false,
          isOutsourced: false,
          outsourcedCost: '',
          outsourcedCostBasis: 'per_unit',
          outsourcedSupplierName: '',
          notes: '',
          resources: [],
          materials: [],
        },
      ],
    }));

  // ---------------------------------------------------------------------------
  // GRAF-UX-03-F4 (P-4) — criação contextual sem sair da ficha
  // ---------------------------------------------------------------------------

  /**
   * A permissão de criação vem do módulo dono de cada cadastro, nunca inferida
   * do menu. Uma consulta por editor em rascunho editável; em leitura, nenhuma.
   */
  useEffect(() => {
    if (readOnly) {
      setCreateAvailability({ operation: false, resource: false, material: false });
      return;
    }

    let active = true;

    const loadAvailability = async () => {
      const [operations, resources, materials] = await Promise.all([
        productiveOperationService.permissions().catch(() => null),
        productiveResourceService.permissions().catch(() => null),
        materialService.permissions().catch(() => null),
      ]);

      if (!active) return;

      setCreateAvailability({
        operation: operations ? operations.create === true : null,
        resource: resources ? resources.create === true : null,
        material: materials ? materials.create === true : null,
      });
    };

    void loadAvailability();

    return () => {
      active = false;
    };
  }, [readOnly]);

  /** Gatilho vindo de uma etapa: a etapa pedida é quem recebe o item criado. */
  const requestCreate = (stageKey: string) => (kind: StageCreateKind) =>
    setCreateRequest({ kind, stageKey });

  const closeCreate = () => setCreateRequest(null);

  /**
   * Contexto do cadastro: a etapa que pediu e, quando ela já tem operação,
   * o processo dessa operação — o novo registro nasce pré-vinculado.
   */
  const createStage = createRequest
    ? form.stages.find((stage) => stage.key === createRequest.stageKey) ?? null
    : null;

  const createStageProcessId = createStage?.productiveOperationId
    ? options.operations.find(
        (operation) => String(operation.id) === createStage.productiveOperationId,
      )?.process_id ?? null
    : null;

  /**
   * Sem recarga das opções o item criado não tem rótulo no seletor (a etapa
   * guarda só o id). Falha aqui não desfaz o cadastro: o vínculo é aplicado de
   * qualquer forma e o seletor cai no rótulo de leitura da própria etapa.
   */
  const refreshOptionsAfterCreate = async (): Promise<void> => {
    try {
      await onRefreshOptions?.();
    } catch {
      // Sem opções novas o vínculo continua válido; nada a corrigir na tela.
    }
  };

  const handleOperationCreated = async (operation: ProductiveOperation) => {
    const stageKey = createRequest?.stageKey;

    if (!stageKey) return;

    await refreshOptionsAfterCreate();

    setForm((current) => ({
      ...current,
      stages: current.stages.map((stage) =>
        stage.key === stageKey
          ? {
              ...stage,
              productiveOperationId: String(operation.id),
              operationName: operation.name,
              operationIsActive: operation.status === 'active',
            }
          : stage,
      ),
    }));

    setCreateRequest(null);
    setFocusAfterCreate({ id: `stage-operation-${stageKey}` });
    setFormError(null);
    setFormMessage(`Operação “${operation.name}” criada e já selecionada nesta etapa.`);
  };

  /**
   * O recurso criado ocupa o recurso principal vazio quando existe; sem
   * principal, o novo passa a ser o principal (INV-08 permanece exclusivo).
   */
  const handleResourceCreated = async (resource: ProductiveResource) => {
    const stageKey = createRequest?.stageKey;

    if (!stageKey) return;

    await refreshOptionsAfterCreate();

    /**
     * Foco (GRAF-UX-03-F4.R1): o destino do item é decidido aqui para o foco
     * apontar exatamente para a linha que recebeu o recurso — a principal vazia
     * ou a linha nova no fim da etapa.
     */
    const stageSnapshot = form.stages.find((item) => item.key === stageKey) ?? null;
    const primaryRow = stageSnapshot?.resources.find((row) => row.isPrimary) ?? null;
    const fillsPrimary = !!primaryRow && primaryRow.productiveResourceId === '';
    const appendedKey = nextRowKey('resource');
    const focusRowKey = fillsPrimary && primaryRow ? primaryRow.key : appendedKey;

    setForm((current) => ({
      ...current,
      stages: current.stages.map((stage) => {
        if (stage.key !== stageKey) return stage;

        const primaryIndex = stage.resources.findIndex((row) => row.isPrimary);
        const primaryIsEmpty =
          primaryIndex >= 0 && stage.resources[primaryIndex].productiveResourceId === '';

        if (primaryIsEmpty) {
          return {
            ...stage,
            resources: stage.resources.map((row, position) =>
              position === primaryIndex
                ? {
                  ...row,
                  productiveResourceId: String(resource.id),
                  /** R13-F2: custo fixo do recurso recém-criado, por lote. */
                  fixedSetupCost: resource.fixed_setup_cost ?? null,
                }
                : row,
            ),
          };
        }

        return {
          ...stage,
          resources: [
            ...stage.resources.map((row) => (primaryIndex < 0 ? row : { ...row, isPrimary: false })),
            {
              key: appendedKey,
              id: null,
              productiveResourceId: String(resource.id),
              quantity: '1',
              isPrimary: primaryIndex < 0,
              notes: '',
              /** R13-F2: custo fixo do recurso recém-criado, por lote. */
              fixedSetupCost: resource.fixed_setup_cost ?? null,
            },
          ],
        };
      }),
    }));

    // Recurso adicional fica na camada 2: abre os complementos para o foco existir.
    if (!fillsPrimary) {
      revealStageComplements(stageKey);
    }

    setCreateRequest(null);
    setFocusAfterCreate({ id: `stage-resource-${focusRowKey}` });
    setFormError(null);
    setFormMessage(`Recurso “${resource.name}” criado e já vinculado a esta etapa.`);
  };

  /** Material criado preenche a primeira linha vazia; senão entra como nova. */
  const handleMaterialCreated = async (material: Material) => {
    const stageKey = createRequest?.stageKey;

    if (!stageKey) return;

    await refreshOptionsAfterCreate();

    // Foco (GRAF-UX-03-F4.R1): mesma decisão de destino aplicada ao formulário.
    const stageSnapshot = form.stages.find((item) => item.key === stageKey) ?? null;
    const emptyRow = stageSnapshot?.materials.find((row) => row.materialId === '') ?? null;
    const appendedKey = nextRowKey('material');
    const focusRowKey = emptyRow ? emptyRow.key : appendedKey;

    setForm((current) => ({
      ...current,
      stages: current.stages.map((stage) => {
        if (stage.key !== stageKey) return stage;

        const emptyIndex = stage.materials.findIndex((row) => row.materialId === '');
        const selected = { materialId: String(material.id), unit: material.unit };

        if (emptyIndex >= 0) {
          return {
            ...stage,
            materials: stage.materials.map((row, position) =>
              position === emptyIndex ? { ...row, ...selected } : row,
            ),
          };
        }

        return {
          ...stage,
          materials: [
            ...stage.materials,
            {
              key: appendedKey,
              id: null,
              ...selected,
              consumptionMode: 'per_unit',
              quantity: '',
              materialUnitFactor: '',
              baseUnitFactor: '',
              wastePercent: '',
              notes: '',
            },
          ],
        };
      }),
    }));

    // Materiais vivem na camada 2: abre os complementos para o foco existir.
    revealStageComplements(stageKey);

    setCreateRequest(null);
    setFocusAfterCreate({ id: `stage-material-${focusRowKey}` });
    setFormError(null);
    setFormMessage(`Material “${material.name}” criado e já vinculado a esta etapa.`);
  };

  const updateVariable = (index: number, patch: Partial<VariableFormState>) =>
    setForm((current) => ({
      ...current,
      variables: current.variables.map((variable, variableIndex) =>
        variableIndex === index ? { ...variable, ...patch } : variable,
      ),
    }));

  const addVariable = () =>
    setForm((current) => ({
      ...current,
      variables: [
        ...current.variables,
        {
          key: nextRowKey('variable'),
          id: null,
          name: '',
          source: 'manual',
          attributeId: '',
          valueType: 'text',
          value: '',
          unit: '',
          position: String(current.variables.length + 1),
          notes: '',
        },
      ],
    }));

  const removeVariable = (index: number) =>
    setForm((current) => ({
      ...current,
      variables: current.variables.filter((_, variableIndex) => variableIndex !== index),
    }));

  const applyServerErrors = (err: any) => {
    const serverErrors = err?.response?.data?.errors;

    if (serverErrors && typeof serverErrors === 'object') {
      const mapped: Record<string, string> = {};

      Object.entries(serverErrors).forEach(([key, value]) => {
        const message = Array.isArray(value) ? String(value[0]) : String(value);
        mapped[key] = message;

        /** O bloco `version` chega sem prefixo em algumas validações (§5.9). */
        if (key.startsWith('version.')) {
          mapped[key.replace(/^version\./, '')] = message;
        }
      });

      setErrors(mapped);

      return;
    }

    setErrors({});
  };


  const handleSave = async () => {
    if (readOnly) return;

    const payload = buildVersionPayload(form, options, itemUnit);

    if (payload.base_quantity === null || payload.base_quantity <= 0) {
      setErrors({ base_quantity: 'Informe a quantidade do lote base (maior que zero).' });
      setFormError('Revise o lote base antes de salvar.');
      return;
    }

    if (payload.base_unit === '') {
      setErrors({ base_unit: 'Selecione a unidade base.' });
      setFormError('Revise o lote base antes de salvar.');
      return;
    }

    try {
      setIsSaving(true);
      setFormMessage(null);
      setFormError(null);
      setErrors({});

      const result = await technicalSheetService.updateVersion(sheetId, version.id, payload);

      setSnapshot(buildFormState(result.data));
      setForm(buildFormState(result.data));
      setFormMessage(result.message || 'Rascunho salvo com sucesso.');
      await onChanged(result.message || 'Rascunho salvo com sucesso.');
    } catch (err: any) {
      applyServerErrors(err);
      setFormError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao salvar o rascunho da versão.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!statusAction) return;

    try {
      setIsProcessing(true);
      setFormMessage(null);
      setFormError(null);

      if (statusAction === 'discard') {
        const message = await technicalSheetService.discardVersion(sheetId, version.id);

        setStatusAction(null);
        await onChanged(message || 'Rascunho descartado com sucesso.');
        return;
      }

      const result = await technicalSheetService.changeVersionStatus(
        sheetId,
        version.id,
        statusAction,
      );

      setStatusAction(null);
      setFormMessage(result.message || 'Situação da versão atualizada.');
      await onChanged(result.message);
    } catch (err: any) {
      setStatusAction(null);
      setFormError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao alterar a situação da versão.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const blockers = version.calculation_blockers ?? [];
  const canActivate = version.status === 'draft' && version.calculation_ready && canUpdate;

  /**
   * GRAF-UX-03-F3 (P-3.3): pendências por etapa, para o cartão mostrar o que
   * falta e abrir já expandido quando há algo a resolver. O `path` é a fonte
   * (`stages.{i}.…`); não há reavaliação de cálculo no frontend (04.C).
   */
  const blockersByStageKey = useMemo(() => {
    const map = new Map<string, TechnicalSheetCalculationBlocker[]>();

    form.stages.forEach((stage, index) => {
      const prefix = `stages.${index}.`;
      const stageBlockers = blockers.filter((blocker) =>
        blocker.path.startsWith(prefix)
      );

      if (stageBlockers.length > 0) map.set(stage.key, stageBlockers);
    });

    return map;
  }, [blockers, form.stages]);

  /** Rótulos de unidade por extenso: `options.units` é a fonte, `version` é o plano B. */
  const unitLabelOf = (unit: string): string => {
    if (unit === '') return '';

    return options.units.find((option) => option.code === unit)?.label
      ?? (version.base_unit === unit ? version.base_unit_label : null)
      ?? unit;
  };

  const baseUnitDimension = technicalSheetUnitDimensionLabel(
    options.units.find((option) => option.code === form.baseUnit)?.dimension ?? '',
  );

  /**
   * GRAF-UX-03-F2 (P-2.3): resumo de uma linha do lote — quantidade, unidade de
   * saída e vigência. Nenhum cálculo: apenas a leitura do que está declarado.
   */
  const lotSummary = [
    form.baseQuantity !== '' && form.baseUnit !== ''
      ? `${form.baseQuantity} ${unitLabelOf(form.baseUnit)}`
      : 'lote não definido',
    form.effectiveFrom !== ''
      ? `vigência a partir de ${formatTechnicalSheetDate(form.effectiveFrom)}`
      : 'sem vigência definida',
    version.commercial_unit_factor && form.baseUnit !== itemUnit
      ? `1 ${unitLabelOf(itemUnit)} = ${version.commercial_unit_factor} ${unitLabelOf(form.baseUnit)}`
      : null,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');


  return (
    <div>
      {readOnly ? (
        <div
          className="alert alert-info"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span>
            Versão {version.version} · {version.status_label} — somente leitura. Para alterar,
            crie uma nova versão.
          </span>

          {canCreateVersion ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={onRequestNewVersion}>
              <PlusIcon className="bi" aria-hidden="true" /> Nova versão
            </button>
          ) : null}
        </div>
      ) : null}

      {formMessage ? <div className="alert alert-success">{formMessage}</div> : null}
      {formError ? <div className="alert alert-danger">{formError}</div> : null}

      <div className="form-card" style={{ marginBottom: '16px' }}>
        <div className="form-card-header">
          <div>
            <strong>Lote base e vigência</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginTop: '2px' }}>
              {lotSummary}
            </div>
          </div>

          <div className="table-actions">
            {/*
              GRAF-BASE-04.C1.A01 (risco A-01): o selo vem de
              `calculation_ready`, que é estrutural. Anunciar "pronto para
              cálculo" contradizia o 422 por custo zero (D-2) exibido no painel
              de custo da Visão geral.
            */}
            <span
              id="version-readiness-badge"
              className={version.calculation_ready ? 'badge badge-active' : 'badge badge-suspended'}
              title={version.calculation_ready ? READINESS_READY_TITLE : undefined}
            >
              {version.calculation_ready ? (
                <>
                  <CheckCircleIcon
                    className="bi"
                    aria-hidden="true"
                    style={{ width: 16, height: 16 }}
                  />{' '}
                  {READINESS_READY_LABEL}
                </>
              ) : (
                <>
                  <ExclamationTriangleIcon
                    className="bi"
                    aria-hidden="true"
                    style={{ width: 16, height: 16 }}
                  />{' '}
                  {blockers.length} pendência(s)
                </>
              )}
            </span>

            {readOnly ? null : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-expanded={lotExpanded}
                aria-controls="version-lot-fields"
                onClick={() => setLotExpanded((current) => !current)}
              >
                <ChevronRightIcon
                  className="bi"
                  aria-hidden="true"
                  style={{
                    transform: lotExpanded ? 'rotate(90deg)' : 'none',
                    transition: 'transform 120ms ease',
                  }}
                />
                {lotExpanded ? 'Recolher lote' : 'Editar lote'}
              </button>
            )}
          </div>
        </div>

        {readOnly || lotExpanded ? (
          <div className="form-card-body" id="version-lot-fields">
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="version-base-quantity">Lote base *</label>
              <input
                id="version-base-quantity"
                type="text"
                inputMode="decimal"
                className="form-input"
                value={form.baseQuantity}
                disabled={readOnly}
                onChange={(event) =>
                  setForm((current) => ({ ...current, baseQuantity: event.target.value }))
                }
              />
              {errors.base_quantity || errors['version.base_quantity'] ? (
                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                  {errors.base_quantity || errors['version.base_quantity']}
                </span>
              ) : null}
            </div>

            <div className="form-group">
              <label htmlFor="version-base-unit">Unidade base *</label>
              <select
                id="version-base-unit"
                className="form-select"
                value={form.baseUnit}
                disabled={readOnly}
                onChange={(event) =>
                  setForm((current) => ({ ...current, baseUnit: event.target.value }))
                }
              >
                <option value="">Selecione a unidade</option>
                {baseUnitOptions.map((unit) => (
                  <option key={unit.code} value={unit.code}>
                    {unit.label}
                  </option>
                ))}
              </select>
              {errors.base_unit || errors['version.base_unit'] ? (
                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                  {errors.base_unit || errors['version.base_unit']}
                </span>
              ) : null}
            </div>

            {form.baseUnit !== '' && form.baseUnit !== itemUnit ? (
              <div className="form-group">
                <label htmlFor="version-commercial-factor">Fator comercial *</label>
                <input
                  id="version-commercial-factor"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  value={form.commercialUnitFactor}
                  disabled={readOnly}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      commercialUnitFactor: event.target.value,
                    }))
                  }
                />
                <span className="form-hint">
                  1 {unitLabelOf(itemUnit)} = {form.commercialUnitFactor || '?'}{' '}
                  {unitLabelOf(form.baseUnit)}. O fator é declarado, nunca inferido.
                </span>
                {errors.commercial_unit_factor ? (
                  <span className="form-hint" style={{ color: 'var(--danger)' }}>
                    {errors.commercial_unit_factor}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div className="form-group">
              <label htmlFor="version-effective-from">Vigência a partir de</label>
              <input
                id="version-effective-from"
                type="date"
                className="form-input"
                value={form.effectiveFrom}
                disabled={readOnly}
                onChange={(event) =>
                  setForm((current) => ({ ...current, effectiveFrom: event.target.value }))
                }
              />
              {errors.effective_from ? (
                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                  {errors.effective_from}
                </span>
              ) : null}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="version-notes">Observações da versão</label>
            <textarea
              id="version-notes"
              className="form-input"
              rows={2}
              value={form.notes}
              disabled={readOnly}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
            />
          </div>
        </div>
        ) : null}
      </div>

      <div id="version-blockers" tabIndex={-1} className="form-card" style={{ marginBottom: '16px' }}>
        {blockers.length > 0 ? (
          <>
            <div className="form-card-header">
              <div>
                <strong>Pendências para cálculo</strong>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem', marginTop: '2px' }}>
                  Resolva os itens para habilitar a ativação — cada um leva ao campo que falta.
                </div>
              </div>
              <span className="badge badge-suspended">{blockers.length}</span>
            </div>

            <div className="form-card-body">
              <TechnicalSheetBlockerList blockers={blockers} onResolve={handleResolveBlocker} />
              <p className="form-hint">
                Aptidão estrutural derivada pelo backend (R-16): o cálculo de custo ainda depende do
                custo cadastrado em cada material e recurso (04.C, D-2).
              </p>
            </div>
          </>
        ) : (
          <div
            className="form-card-body"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: 'var(--text-secondary)',
            }}
          >
            <CheckCircleIcon
              className="bi"
              aria-hidden="true"
              style={{ width: 16, height: 16, color: 'var(--success)' }}
            />
            <span>{READINESS_EMPTY_NOTE}</span>
          </div>
        )}
      </div>

      <div id="stages-section" tabIndex={-1} className="form-card" style={{ marginBottom: '16px' }}>
        <div className="form-card-header">
          <div>
            <strong>Etapas do roteiro</strong>
            <span style={{ color: 'var(--text-secondary)', marginLeft: '8px' }}>
              {form.stages.length} etapa(s)
            </span>
          </div>

          {readOnly ? null : (
            <button
              id="stage-add-stage"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={addStage}
            >
              <PlusIcon className="bi" /> Adicionar etapa
            </button>
          )}
        </div>

        <div className="form-card-body">
          {form.stages.length === 0 ? (
            <p className="form-hint">
              Nenhuma etapa declarada. A versão fica pendente de cálculo até que o roteiro
              tenha ao menos uma etapa.
            </p>
          ) : (
            form.stages.map((stage, index) => (
              <TechnicalSheetStageCard
                key={stage.key}
                stage={stage}
                index={index}
                total={form.stages.length}
                options={options}
                baseUnit={form.baseUnit}
                readOnly={readOnly}
                errors={errors}
                blockers={blockersByStageKey.get(stage.key) ?? []}
                revealToken={stageRevealTokens[stage.key] ?? 0}
                createAvailability={createAvailability}
                onRequestCreate={requestCreate(stage.key)}
                onChange={(next) => updateStage(index, next)}
                onMove={(direction) => moveStage(index, direction)}
                onRemove={() => removeStage(index)}
              />
            ))
          )}

          {errors.stages ? (
            <span className="form-hint" style={{ color: 'var(--danger)' }}>
              {errors.stages}
            </span>
          ) : null}
        </div>
      </div>


      <div className="form-card" style={{ marginBottom: '16px' }}>
        <div className="form-card-header">
          <div>
            <strong>Variáveis da versão</strong>
            <span style={{ color: 'var(--text-secondary)', marginLeft: '8px' }}>
              {form.variables.length} variável(is)
            </span>
          </div>

          {readOnly ? null : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={addVariable}>
              <PlusIcon className="bi" /> Adicionar variável
            </button>
          )}
        </div>

        <div className="form-card-body">
          {form.variables.length === 0 ? (
            <p className="form-hint">
              Nenhuma variável declarada. Elas são consumidas na formação de preço, não no
              cálculo de custo desta versão.
            </p>
          ) : null}

          {form.variables.map((variable, index) => {
            const attribute = options.attributes.find(
              (item) => String(item.id) === variable.attributeId,
            );

            return (
              <div
                key={variable.key}
                id={`variable-card-${variable.key}`}
                tabIndex={-1}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  padding: '12px',
                  marginBottom: '12px',
                }}
              >
                {/*
                 * GRAF-UX-03-F2 (P-2.3): cabeçalho de leitura da variável — nome,
                 * origem, tipo e unidade visíveis sem abrir os campos.
                 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    marginBottom: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ fontSize: '0.875rem' }}>
                    {variable.name.trim() !== '' ? variable.name : `Variável ${index + 1}`}
                  </strong>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="badge badge-inactive">
                      {TECHNICAL_SHEET_VARIABLE_SOURCE_OPTIONS.find(
                        (option) => option.value === variable.source,
                      )?.label ?? variable.source}
                    </span>
                    <span className="badge badge-inactive">
                      {TECHNICAL_SHEET_MANUAL_VALUE_TYPE_OPTIONS.find(
                        (option) => option.value === variable.valueType,
                      )?.label ?? variable.valueType}
                    </span>
                    {variable.unit.trim() !== '' ? (
                      <span className="badge badge-inactive">{variable.unit}</span>
                    ) : null}
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor={`variable-name-${variable.key}`}>Nome *</label>
                    <input
                      id={`variable-name-${variable.key}`}
                      type="text"
                      className="form-input"
                      value={variable.name}
                      disabled={readOnly}
                      onChange={(event) =>
                        updateVariable(index, { name: event.target.value })
                      }
                    />
                    {errors[`variables.${index}.name`] ? (
                      <span className="form-hint" style={{ color: 'var(--danger)' }}>
                        {errors[`variables.${index}.name`]}
                      </span>
                    ) : null}
                  </div>

                  <div className="form-group">
                    <label htmlFor={`variable-source-${variable.key}`}>Origem *</label>
                    <select
                      id={`variable-source-${variable.key}`}
                      className="form-select"
                      value={variable.source}
                      disabled={readOnly}
                      onChange={(event) =>
                        updateVariable(index, {
                          source: event.target.value as TechnicalSheetVariableSource,
                          attributeId:
                            event.target.value === 'manual' ? '' : variable.attributeId,
                        })
                      }
                    >
                      {TECHNICAL_SHEET_VARIABLE_SOURCE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {variable.source === 'catalog_attribute' ? (
                    <div className="form-group">
                      <label htmlFor={`variable-attribute-${variable.key}`}>
                        Característica *
                      </label>
                      <select
                        id={`variable-attribute-${variable.key}`}
                        className="form-select"
                        value={variable.attributeId}
                        disabled={readOnly}
                        onChange={(event) => {
                          const selected = options.attributes.find(
                            (item) => String(item.id) === event.target.value,
                          );

                          updateVariable(index, {
                            attributeId: event.target.value,
                            valueType: selected
                              ? (selected.value_type as TechnicalSheetVariableValueType)
                              : variable.valueType,
                          });
                        }}
                      >
                        <option value="">Selecione</option>
                        {options.attributes.map((item) => (
                          <option key={item.id} value={String(item.id)}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                      {options.attributes.length === 0 ? (
                        <span className="form-hint">
                          Nenhuma característica cadastrada para o item do catálogo.
                        </span>
                      ) : null}
                      {errors[`variables.${index}.catalog_item_attribute_id`] ? (
                        <span className="form-hint" style={{ color: 'var(--danger)' }}>
                          {errors[`variables.${index}.catalog_item_attribute_id`]}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="form-group">
                    <label htmlFor={`variable-type-${variable.key}`}>Tipo *</label>
                    <select
                      id={`variable-type-${variable.key}`}
                      className="form-select"
                      value={variable.valueType}
                      disabled={readOnly || variable.source === 'catalog_attribute'}
                      onChange={(event) =>
                        updateVariable(index, {
                          valueType: event.target.value as TechnicalSheetVariableValueType,
                        })
                      }
                    >
                      {TECHNICAL_SHEET_MANUAL_VALUE_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor={`variable-value-${variable.key}`}>Valor *</label>
                    {attribute && attribute.options.length > 0 ? (
                      <select
                        id={`variable-value-${variable.key}`}
                        className="form-select"
                        value={variable.value}
                        disabled={readOnly}
                        onChange={(event) =>
                          updateVariable(index, { value: event.target.value })
                        }
                      >
                        <option value="">Selecione</option>
                        {attribute.options.map((option) => (
                          <option key={option.id} value={option.value}>
                            {option.value}
                          </option>
                        ))}
                      </select>
                    ) : variable.valueType === 'boolean' ? (
                      <select
                        id={`variable-value-${variable.key}`}
                        className="form-select"
                        value={variable.value}
                        disabled={readOnly}
                        onChange={(event) =>
                          updateVariable(index, { value: event.target.value })
                        }
                      >
                        <option value="">Selecione</option>
                        <option value="1">Sim</option>
                        <option value="0">Não</option>
                      </select>
                    ) : (
                      <input
                        id={`variable-value-${variable.key}`}
                        type="text"
                        inputMode={variable.valueType === 'number' ? 'decimal' : 'text'}
                        className="form-input"
                        value={variable.value}
                        disabled={readOnly}
                        onChange={(event) =>
                          updateVariable(index, { value: event.target.value })
                        }
                      />
                    )}
                    {errors[`variables.${index}.value`] ? (
                      <span className="form-hint" style={{ color: 'var(--danger)' }}>
                        {errors[`variables.${index}.value`]}
                      </span>
                    ) : null}
                  </div>

                  <div className="form-group">
                    <label htmlFor={`variable-unit-${variable.key}`}>Unidade</label>
                    <input
                      id={`variable-unit-${variable.key}`}
                      type="text"
                      className="form-input"
                      value={variable.unit}
                      disabled={readOnly}
                      onChange={(event) =>
                        updateVariable(index, { unit: event.target.value })
                      }
                    />
                    <span className="form-hint">
                      Medida da variável (ex.: mm, g). Não altera o lote base.
                    </span>
                  </div>

                  <div className="form-group">
                    <label htmlFor={`variable-position-${variable.key}`}>Ordem</label>
                    <input
                      id={`variable-position-${variable.key}`}
                      type="number"
                      min={1}
                      className="form-input"
                      value={variable.position}
                      disabled={readOnly}
                      onChange={(event) =>
                        updateVariable(index, { position: event.target.value })
                      }
                    />
                  </div>

                  {readOnly ? null : (
                    <div className="form-group">
                      <span className="form-hint">&nbsp;</span>
                      <IconActionButton
                        tooltip="Remover variável"
                        aria-label="Remover variável"
                        onClick={() => removeVariable(index)}
                      >
                        <TrashIcon className="bi" />
                      </IconActionButton>
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor={`variable-notes-${variable.key}`}>Observações</label>
                  <input
                    id={`variable-notes-${variable.key}`}
                    type="text"
                    className="form-input"
                    value={variable.notes}
                    disabled={readOnly}
                    onChange={(event) =>
                      updateVariable(index, { notes: event.target.value })
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {version.status === 'draft' && (!version.calculation_ready || isDirty) ? (
        <p className="form-hint" style={{ textAlign: 'right', marginBottom: '8px' }}>
          {!version.calculation_ready
            ? 'Para ativar, resolva as pendências de cálculo listadas acima.'
            : 'Para ativar, salve o rascunho primeiro.'}
        </p>
      ) : null}

      <div
        style={{
          display: 'flex',
          gap: '8px',
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
        }}
      >
        {/* §5.2: descartar rascunho exige `update`, e não `delete` (R-10 é exclusão de ficha). */}
        {version.status === 'draft' && canUpdate && hasOtherVersions ? (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={isProcessing}
            onClick={() => setStatusAction('discard')}
          >
            <TrashIcon className="bi" /> Descartar rascunho
          </button>
        ) : null}

        {version.status === 'active' && canUpdate ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={isProcessing}
            onClick={() => setStatusAction('inactive')}
          >
            Inativar versão
          </button>
        ) : null}

        {version.status === 'draft' ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!canActivate || isProcessing || isDirty}
            title={
              !version.calculation_ready
                ? 'Resolva as pendências de cálculo antes de ativar a versão.'
                : isDirty
                  ? 'Salve o rascunho antes de ativar a versão.'
                  : undefined
            }
            onClick={() => setStatusAction('active')}
          >
            Ativar versão
          </button>
        ) : null}

        {readOnly ? null : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isSaving || !isDirty}
            onClick={() => void handleSave()}
          >
            {isSaving ? 'Salvando...' : 'Salvar rascunho'}
          </button>
        )}
      </div>

      {/*
        GRAF-UX-03-F4 (P-4 / CA-UX-16) — cadastro contextual. O modal abre por
        cima do rascunho: nada do que está digitado na ficha é desmontado, e o
        item salvo volta já vinculado à etapa que pediu a criação.
      */}
      {createRequest?.kind === 'operation' ? (
        <OperationForm
          open
          defaultProcessId={createStageProcessId}
          onClose={closeCreate}
          onSaved={(operation) => void handleOperationCreated(operation)}
        />
      ) : null}

      {createRequest?.kind === 'resource' ? (
        <ResourceForm
          mode="create"
          embedded
          onClose={closeCreate}
          onSaved={(resource) => void handleResourceCreated(resource)}
        />
      ) : null}

      {createRequest?.kind === 'material' ? (
        <MaterialForm
          mode="create"
          embedded
          onClose={closeCreate}
          onSaved={(material) => void handleMaterialCreated(material)}
        />
      ) : null}

      {statusAction === 'active' ? (
        <AlertDialog
          type="warning"
          title="Ativar versão"
          message={`A versão ${version.version} será ativada e passará a ser a versão vigente da ficha. Versões ativadas não podem ser editadas nem excluídas.`}
          confirmText={isProcessing ? 'Ativando...' : 'Ativar versão'}
          onClose={isProcessing ? undefined : () => setStatusAction(null)}
          onConfirm={isProcessing ? undefined : () => void handleConfirmStatus()}
        />
      ) : null}

      {statusAction === 'inactive' ? (
        <AlertDialog
          type="warning"
          title="Inativar versão"
          message={`A versão ${version.version} será inativada e deixará de ser a versão vigente. O histórico é preservado e a versão não volta a ser editável.`}
          confirmText={isProcessing ? 'Inativando...' : 'Inativar versão'}
          onClose={isProcessing ? undefined : () => setStatusAction(null)}
          onConfirm={isProcessing ? undefined : () => void handleConfirmStatus()}
        />
      ) : null}

      {statusAction === 'discard' ? (
        <AlertDialog
          type="warning"
          title="Descartar rascunho"
          message={`O rascunho da versão ${version.version} será excluído definitivamente. As demais versões da ficha não são afetadas.`}
          confirmText={isProcessing ? 'Descartando...' : 'Descartar rascunho'}
          onClose={isProcessing ? undefined : () => setStatusAction(null)}
          onConfirm={isProcessing ? undefined : () => void handleConfirmStatus()}
        />
      ) : null}
    </div>
  );
}

