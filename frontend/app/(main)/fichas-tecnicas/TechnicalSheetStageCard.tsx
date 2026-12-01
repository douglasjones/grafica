'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import IconActionButton from '@/components/ui/IconActionButton';
import SearchableSelect, { type SearchableSelectOption } from '@/components/ui/SearchableSelect';
import {
  formatTechnicalSheetMoney,
  TECHNICAL_SHEET_CONSUMPTION_MODE_OPTIONS,
  technicalSheetUnitDimensionLabel,
  type TechnicalSheetCalculationBlocker,
  type TechnicalSheetConsumptionMode,
  type TechnicalSheetFormOptions,
  type TechnicalSheetSetupCostMode,
} from '@/services/technicalSheetService';
import {
  declaredSetupCostMoney,
  normalizeSetupCostMode,
  readSetupCostResources,
  setupCostModeChargesDeclaredCost,
  setupCostModeChargesResourceCost,
  setupCostModeOptions,
  type SetupCostResourceInput,
} from './technicalSheetSetupCost';

/**
 * Estado de edição de uma etapa do roteiro (SPEC GRAF-BASE-04.B, §6.4-B).
 *
 * Decimais permanecem como texto porque o usuário digita em pt-BR e o vazio
 * precisa continuar vazio (`null`), nunca `0` — R-04/§3.11.
 */
export type StageResourceRow = {
  key: string;
  id: number | null;
  productiveResourceId: string;
  /** Multiplicidade do vínculo (quantas unidades do recurso por lote/execução). */
  quantity: string;
  isPrimary: boolean;
  notes: string;
  /**
   * GRAF-BASE-04.R13-F2: espelho de leitura do custo fixo de preparação que veio
   * na versão carregada. `null` = recurso ainda não salvo (o valor é resolvido
   * pela lista de opções). Não vai ao payload: o vínculo continua enviando só o
   * id e a quantidade.
   */
  fixedSetupCost: string | null;
};

export type StageMaterialRow = {
  key: string;
  id: number | null;
  materialId: string;
  consumptionMode: TechnicalSheetConsumptionMode;
  quantity: string;
  unit: string;
  materialUnitFactor: string;
  baseUnitFactor: string;
  wastePercent: string;
  notes: string;
};

export type StageFormState = {
  key: string;
  id: number | null;
  sequence: number;
  productiveOperationId: string;
  /**
   * GRAF-UX-03-F3 (P-3.2): espelho de leitura do vínculo salvo. A lista de
   * opções só traz operações ativas; sem esse espelho um vínculo antigo
   * (operação inativa) apareceria como campo vazio — leitura que "desaparece".
   * Não vai ao payload: `toPayload` continua enviando apenas o id.
   */
  operationName: string;
  operationIsActive: boolean;
  label: string;
  setupTimeMinutes: string;
  setupCost: string;
  /**
   * GRAF-BASE-04.R13-F2: origem do custo de preparação (`stage`, `resource`,
   * `stage_plus_resource`). Sempre enviada; o padrão da etapa nova é `stage`,
   * o mesmo legado que o servidor aplica a dado sem modalidade.
   */
  setupCostMode: TechnicalSheetSetupCostMode;
  runTimeMinutes: string;
  isParallelizable: boolean;
  isOutsourced: boolean;
  outsourcedCost: string;
  outsourcedCostBasis: TechnicalSheetConsumptionMode;
  outsourcedSupplierName: string;
  notes: string;
  resources: StageResourceRow[];
  materials: StageMaterialRow[];
};

/** Chaves locais de linha: nunca vão ao backend, só ordenam o React. */
let rowSequence = 0;
export const nextRowKey = (prefix: string): string => {
  rowSequence += 1;

  return `${prefix}-${rowSequence}`;
};

/**
 * GRAF-UX-03-F4 (P-4): cadastros que podem ser criados a partir da etapa.
 * Processo e categoria de material entram como segundo nível, dentro dos
 * formulários de operação e de material (CA-UX-17).
 */
export type StageCreateKind = 'operation' | 'resource' | 'material';

/**
 * `true` = pode criar; `false` = sem permissão (orienta no ponto de uso);
 * `null`/ausente = ainda não consultada (nada é desenhado).
 */
export type StageCreateAvailability = Record<StageCreateKind, boolean | null>;


type Props = {
  stage: StageFormState;
  index: number;
  total: number;
  options: TechnicalSheetFormOptions;
  /** Unidade base da versão: define quando o fator de unidade base é exigido. */
  baseUnit: string;
  /** `true` quando a versão não é rascunho ou o perfil não pode alterar (§6.4-1). */
  readOnly: boolean;
  errors: Record<string, string>;
  /** GRAF-UX-03-F3 (P-3.3): pendências de cálculo cujo `path` é desta etapa. */
  blockers?: TechnicalSheetCalculationBlocker[];
  /**
   * GRAF-UX-03-F3: incrementa quando a resolução de uma pendência precisa dos
   * campos da camada 2. Abre os complementos (nunca fecha) para o foco existir.
   */
  revealToken?: number;
  /** GRAF-UX-03-F4 (P-4/CA-UX-16): criação contextual a partir desta etapa. */
  createAvailability?: StageCreateAvailability;
  /** Pede ao editor que abra o modal do cadastro correspondente. */
  onRequestCreate?: (kind: StageCreateKind) => void;
  onChange: (stage: StageFormState) => void;
  onMove: (direction: 'up' | 'down') => void;
  onRemove: () => void;
};

export default function TechnicalSheetStageCard({
  stage,
  index,
  total,
  options,
  baseUnit,
  readOnly,
  errors,
  blockers = [],
  revealToken = 0,
  createAvailability,
  onRequestCreate,
  onChange,
  onMove,
  onRemove,
}: Props) {
  /**
   * P-3.3: recém-adicionada (`id === null`) ou com pendência abre já expandida;
   * etapa completa abre recolhida. Leitura (versão ativa) mostra tudo.
   */
  const [complementsExpanded, setComplementsExpanded] = useState<boolean>(
    () => blockers.length > 0 || stage.id === null,
  );

  useEffect(() => {
    if (revealToken > 0) {
      setComplementsExpanded(true);
    }
  }, [revealToken]);

  const errorFor = (suffix: string): string | undefined =>
    errors[`stages.${index}.${suffix}`];

  const update = (patch: Partial<StageFormState>) => onChange({ ...stage, ...patch });

  /**
   * GRAF-UX-03-F4 (P-4/CA-UX-16): gatilho de criação contextual no ponto de uso.
   * Em leitura some (não há vínculo a fazer); com permissão negada vira
   * orientação — o botão que resultaria em 403 nunca é desenhado.
   */
  const createAction = (
    kind: StageCreateKind,
    id: string,
    label: string,
    hint: string,
  ) => {
    const availability = createAvailability?.[kind];

    if (readOnly || availability === null || availability === undefined) return null;

    if (!availability) {
      return (
        <span className="contextual-create-hint" id={`${id}-hint`}>
          {hint}
        </span>
      );
    }

    return (
      <button
        id={id}
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => onRequestCreate?.(kind)}
      >
        <PlusIcon className="bi" aria-hidden="true" /> {label}
      </button>
    );
  };

  const updateResource = (key: string, patch: Partial<StageResourceRow>) =>
    update({
      resources: stage.resources.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    });

  const addResource = () =>
    update({
      resources: [
        ...stage.resources,
        {
          key: nextRowKey('resource'),
          id: null,
          productiveResourceId: '',
          quantity: '1',
          isPrimary: stage.resources.length === 0,
          notes: '',
          fixedSetupCost: null,
        },
      ],
    });

  /** INV-08: o recurso principal é exclusivo por etapa. */
  const markPrimary = (key: string) =>
    update({
      resources: stage.resources.map((row) => ({ ...row, isPrimary: row.key === key })),
    });

  const removeResource = (key: string) =>
    update({ resources: stage.resources.filter((row) => row.key !== key) });

  /**
   * GRAF-UX-03-F3: a camada 1 oferece o recurso principal como campo essencial.
   * Criar por aqui mantém a exclusividade de INV-08 mesmo quando já existem
   * recursos adicionais (sem principal).
   */
  const addPrimaryResource = () =>
    update({
      resources: [
        ...stage.resources.map((row) => ({ ...row, isPrimary: false })),
        {
          key: nextRowKey('resource'),
          id: null,
          productiveResourceId: '',
          quantity: '1',
          isPrimary: true,
          notes: '',
          fixedSetupCost: null,
        },
      ],
    });

  const materialUnitOf = (materialId: string): string =>
    options.materials.find((material) => String(material.id) === materialId)?.unit ?? '';

  const materialNameOf = (materialId: string): string =>
    options.materials.find((material) => String(material.id) === materialId)?.name ?? '';

/** `1 recurso` / `2 recursos` — resumo do cabeçalho, sem abreviação ambígua. */
const plural = (count: number, singular: string, pluralForm: string): string =>
  `${count} ${count === 1 ? singular : pluralForm}`;

  /**
   * Dimensão da unidade (R-05/DA-07): fatores só descrevem relação dentro da
   * mesma dimensão. Unidades de dimensões diferentes não se convertem nem
   * rendem — o backend recusa o fator e a tela não deve pedi-lo.
   */
  const unitDimensionOf = (unit: string): string =>
    options.units.find((option) => option.code === unit)?.dimension ?? '';

  const sameDimension = (left: string, right: string): boolean => {
    const leftDimension = unitDimensionOf(left);
    const rightDimension = unitDimensionOf(right);

    return leftDimension !== '' && leftDimension === rightDimension;
  };

  /**
   * GRAF-UX-03-F2 (P-2.3): as dicas de conversão falam a unidade por extenso
   * (`milheiro`, `quilograma`) em vez do código, e a dimensão fica visível para
   * deixar claro por que o sistema pede — ou não pede — fator.
   */
  const unitLabelOf = (unit: string): string =>
    options.units.find((option) => option.code === unit)?.label ?? unit;

  const dimensionLabelOf = (unit: string): string => {
    const dimension = unitDimensionOf(unit);

    return dimension === '' ? '' : technicalSheetUnitDimensionLabel(dimension);
  };

  const updateMaterial = (key: string, patch: Partial<StageMaterialRow>) =>
    update({
      materials: stage.materials.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    });

  const addMaterial = () =>
    update({
      materials: [
        ...stage.materials,
        {
          key: nextRowKey('material'),
          id: null,
          materialId: '',
          consumptionMode: 'per_unit',
          quantity: '',
          unit: '',
          materialUnitFactor: '',
          baseUnitFactor: '',
          wastePercent: '',
          notes: '',
        },
      ],
    });

  const removeMaterial = (key: string) =>
    update({ materials: stage.materials.filter((row) => row.key !== key) });

  /**
   * DP-05: operações agrupadas pelo processo produtivo (`process_name` já vem
   * do endpoint de opções). O grupo é apenas cabeçalho visual; o valor gravado
   * continua sendo `productive_operation_id`.
   */
  const operationOptions = useMemo<SearchableSelectOption[]>(() => {
    const grouped = new Map<string, SearchableSelectOption[]>();

    options.operations.forEach((operation) => {
      const group = operation.process_name ?? 'Sem processo definido';
      const bucket = grouped.get(group) ?? [];

      bucket.push({
        value: operation.id,
        label: operation.name,
        group,
        description: operation.code,
      });
      grouped.set(group, bucket);
    });

    const list = Array.from(grouped.values()).flat();

    /** P-3.2: vínculo salvo fora da lista de ativas continua legível no campo. */
    const isLinked = list.some(
      (option) => String(option.value) === stage.productiveOperationId,
    );

    if (stage.productiveOperationId !== '' && !isLinked) {
      list.push({
        value: Number(stage.productiveOperationId),
        label: stage.operationName || 'Operação vinculada',
        group: 'Vínculo atual',
        description: stage.operationIsActive ? 'fora da lista de ativas' : 'inativa',
      });
    }

    return list;
  }, [
    options.operations,
    stage.productiveOperationId,
    stage.operationName,
    stage.operationIsActive,
  ]);

  /** Nome primeiro, código como metadado — mesma regra de busca das operações. */
  const resourceOptions = useMemo<SearchableSelectOption[]>(
    () =>
      options.resources.map((resource) => ({
        value: resource.id,
        label: resource.name,
        description: resource.code ?? undefined,
      })),
    [options.resources],
  );

  const materialOptions = useMemo<SearchableSelectOption[]>(
    () =>
      options.materials.map((material) => ({
        value: material.id,
        label: material.name,
        description: material.code ?? undefined,
      })),
    [options.materials],
  );

  const primaryResource = stage.resources.find((row) => row.isPrimary) ?? null;
  const additionalResources = stage.resources.filter((row) => !row.isPrimary);

  /** Resumo do cabeçalho: o essencial sem abrir nada (P-3.3). */
  const summaryParts = [
    stage.setupTimeMinutes.trim() === ''
      ? 'preparação não declarada'
      : `preparação ${stage.setupTimeMinutes.trim()} min`,
    stage.resources.length === 0
      ? 'sem recurso'
      : plural(stage.resources.length, 'recurso', 'recursos'),
    stage.materials.length === 0
      ? 'sem material'
      : plural(stage.materials.length, 'material', 'materiais'),
    stage.isOutsourced ? 'terceirizada' : null,
    stage.isParallelizable ? 'em paralelo' : null,
  ].filter((part): part is string => part !== null);

  /** O que está guardado na camada 2 — motivo para abrir, não para adivinhar. */
  const complementsSummary = [
    plural(additionalResources.length, 'recurso adicional', 'recursos adicionais'),
    plural(stage.materials.length, 'material', 'materiais'),
    stage.isOutsourced ? 'terceirização' : null,
    stage.notes.trim() === '' ? null : 'observações',
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

  /** Leitura (versão ativa) não recolhe nada: o dado precisa estar visível. */
  const complementsVisible = readOnly || complementsExpanded;
  const complementsId = `stage-complements-${stage.key}`;
  const complementsToggleId = `stage-complements-toggle-${stage.key}`;


  const primaryResourceIndex = primaryResource
    ? stage.resources.findIndex((row) => row.key === primaryResource.key)
    : -1;

  /**
   * GRAF-BASE-04.R13-F2: a modalidade decide qual preparação entra no lote.
   * `normalizeSetupCostMode` mantém resposta sem o campo exatamente como antes
   * (`stage`), então versão antiga abre sem prometer cobrança nova.
   */
  const setupCostMode = normalizeSetupCostMode(stage.setupCostMode);
  const chargesDeclaredSetupCost = setupCostModeChargesDeclaredCost(setupCostMode);
  const chargesResourceSetupCost = setupCostModeChargesResourceCost(setupCostMode);

  /**
   * Custo fixo por lote dos vínculos: o espelho carregado da versão vence (um
   * recurso hoje inativo continua legível) e a lista de ativos responde pelo
   * vínculo novo. A multiplicidade é a do próprio vínculo — a mesma do motor.
   */
  const setupReading = readSetupCostResources(
    stage.resources
      .filter((row) => row.productiveResourceId !== '')
      .map<SetupCostResourceInput>((row) => {
        const option = options.resources.find(
          (resource) => String(resource.id) === row.productiveResourceId,
        );

        return {
          key: row.key,
          name: option?.name ?? `Recurso #${row.productiveResourceId}`,
          quantity: row.quantity,
          fixedSetupCost: row.fixedSetupCost ?? option?.fixed_setup_cost ?? null,
        };
      }),
  );

  const setupZeroCostNames = setupReading.zeroCostRows.map((row) => row.name).join(', ');

  /**
   * Leitura por lote dos recursos vinculados. É apresentação: o total mostrado
   * não é enviado à API e não substitui o cálculo do servidor (§9.5).
   */
  const setupCostResourcesBlock = (
    <>
      {stage.resources.length === 0 ? (
        <p className="form-hint" style={{ margin: '14px 0 0' }}>
          {chargesResourceSetupCost
            ? 'Nenhum recurso vinculado: esta modalidade não soma custo de preparação de recurso ao lote.'
            : 'Vincule o recurso principal para ver o custo fixo de preparação dele por lote.'}
        </p>
      ) : (
        <div className="stage-setup-cost-resources">
          <h6 className="stage-setup-cost-subtitle">
            Custo fixo dos recursos por lote
            <span className="stage-setup-cost-subtitle-hint">
              {chargesResourceSetupCost
                ? 'soma cobrada nesta modalidade'
                : 'informativo — não cobrado nesta modalidade'}
            </span>
          </h6>

          <ul className="stage-setup-cost-list">
            {setupReading.rows.map((row) => (
              <li key={row.key} className="stage-setup-cost-row">
                <span className="stage-setup-cost-name">{row.name}</span>
                {row.perBatch === null ? (
                  <span className="stage-setup-cost-math">
                    custo fixo de preparação não disponível
                  </span>
                ) : (
                  <span className="stage-setup-cost-math">
                    R$ {formatTechnicalSheetMoney(row.fixedSetupCost)} × {row.multiplicity} ={' '}
                    <strong>R$ {formatTechnicalSheetMoney(row.perBatch)}</strong>
                  </span>
                )}
              </li>
            ))}
          </ul>

          {setupReading.rows.length === 0 ? (
            <p className="form-hint" style={{ margin: '8px 0 0' }}>
              Selecione o recurso para ver o custo fixo de preparação dele por lote.
            </p>
          ) : null}

          {setupReading.rows.length > 1 && setupReading.perBatchTotal !== null ? (
            <p className="stage-setup-cost-total">
              Total dos recursos por lote:{' '}
              <strong>R$ {formatTechnicalSheetMoney(setupReading.perBatchTotal)}</strong>
            </p>
          ) : null}

          {setupReading.hasUnknownCost ? (
            <p className="form-hint" style={{ margin: '8px 0 0' }}>
              Recurso sem custo fixo conhecido (possivelmente inativo no cadastro): confira o
              valor no cadastro do recurso.
            </p>
          ) : null}
        </div>
      )}

      {chargesResourceSetupCost && setupReading.zeroCostRows.length > 0 ? (
        <p className="stage-setup-cost-warning" role="status">
          <ExclamationTriangleIcon className="bi" aria-hidden="true" />
          <span>
            {setupZeroCostNames}: custo fixo de preparação R$ 0,00 no cadastro do recurso —{' '}
            {setupReading.zeroCostRows.length === 1
              ? 'não acrescenta custo ao lote nesta modalidade.'
              : 'não acrescentam custo ao lote nesta modalidade.'}
          </span>
        </p>
      ) : null}
    </>
  );

  return (
    <div
      id={`stage-card-${stage.key}`}
      tabIndex={-1}
      className="form-card"
      style={{ marginBottom: '16px' }}
    >
      <div className="form-card-header">
        <div className="stage-card-header-text">
          <div className="stage-card-title">
            <strong>Etapa {index + 1}</strong>
            {stage.label ? <span className="stage-card-label">{stage.label}</span> : null}
          </div>
          <span className="stage-card-summary">{summaryParts.join(' · ')}</span>
        </div>

        {readOnly ? null : (
          <div className="table-actions">
            <IconActionButton
              tooltip="Mover etapa para cima"
              aria-label={`Mover etapa ${index + 1} para cima`}
              onClick={() => onMove('up')}
              disabled={index === 0}
            >
              <ArrowUpIcon className="bi" />
            </IconActionButton>

            <IconActionButton
              tooltip="Mover etapa para baixo"
              aria-label={`Mover etapa ${index + 1} para baixo`}
              onClick={() => onMove('down')}
              disabled={index === total - 1}
            >
              <ArrowDownIcon className="bi" />
            </IconActionButton>

            <IconActionButton
              tooltip="Remover etapa"
              aria-label={`Remover etapa ${index + 1}`}
              onClick={onRemove}
            >
              <TrashIcon className="bi" />
            </IconActionButton>
          </div>
        )}
      </div>

      <div className="form-card-body">
        <h4 className="stage-layer-title">
          O que esta etapa faz
          <span className="stage-layer-hint">— o essencial para o cálculo</span>
        </h4>

        <div className="form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor={`stage-operation-${stage.key}`}>
              Operação produtiva
              <span className="req" aria-hidden="true">*</span>
            </label>
            <SearchableSelect
              id={`stage-operation-${stage.key}`}
              value={
                stage.productiveOperationId === ''
                  ? null
                  : Number(stage.productiveOperationId)
              }
              options={operationOptions}
              placeholder="Selecione a operação"
              searchPlaceholder="Buscar operação por nome ou código"
              emptyMessage="Nenhuma operação encontrada"
              error={!!errorFor('productive_operation_id')}
              disabled={readOnly}
              onChange={(value) =>
                update({ productiveOperationId: value === null ? '' : String(value) })
              }
            />
            <span className="form-hint">
              Agrupadas pelo processo produtivo; a busca continua por nome ou código.
            </span>
            {errorFor('productive_operation_id') ? (
              <span className="form-hint" style={{ color: 'var(--danger)' }}>
                {errorFor('productive_operation_id')}
              </span>
            ) : null}
            <div className="contextual-create-actions">
              {createAction(
                'operation',
                `stage-create-operation-${stage.key}`,
                'Criar operação',
                'Sem permissão para criar operações. Peça a um administrador para cadastrar e volte a esta etapa.',
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor={`stage-label-${stage.key}`}>
              Rótulo da etapa
            </label>
            <input
              id={`stage-label-${stage.key}`}
              type="text"
              className="form-input"
              value={stage.label}
              disabled={readOnly}
              maxLength={120}
              placeholder="Ex.: Impressão digital"
              onChange={(event) => update({ label: event.target.value })}
            />
            {errorFor('label') ? (
              <span className="form-hint" style={{ color: 'var(--danger)' }}>
                {errorFor('label')}
              </span>
            ) : null}
          </div>
        </div>


        <div className="form-grid" style={{ marginTop: '20px' }}>
          <div className="form-group">
            <label className="form-label" htmlFor={`stage-setup-time-${stage.key}`}>
              Preparação (min)
            </label>
            <input
              id={`stage-setup-time-${stage.key}`}
              type="text"
              inputMode="decimal"
              className="form-input"
              value={stage.setupTimeMinutes}
              disabled={readOnly}
              onChange={(event) => update({ setupTimeMinutes: event.target.value })}
            />
            <span className="form-hint">Tempo fixo de preparação, uma vez por lote.</span>
            {errorFor('setup_time_minutes') ? (
              <span className="form-hint" style={{ color: 'var(--danger)' }}>
                {errorFor('setup_time_minutes')}
              </span>
            ) : null}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor={`stage-run-time-${stage.key}`}>
              Execução por unidade (min)
            </label>
            <input
              id={`stage-run-time-${stage.key}`}
              type="text"
              inputMode="decimal"
              className="form-input"
              value={stage.runTimeMinutes}
              disabled={readOnly}
              onChange={(event) => update({ runTimeMinutes: event.target.value })}
            />
            <span className="form-hint">Tempo por unidade produzida, sem a preparação.</span>
            {errorFor('run_time_minutes') ? (
              <span className="form-hint" style={{ color: 'var(--danger)' }}>
                {errorFor('run_time_minutes')}
              </span>
            ) : null}
          </div>
        </div>

        {/* GRAF-BASE-04.R13-F2: a modalidade decide qual custo de preparação entra no lote. */}
        <div
          className="stage-block"
          id={`stage-setup-cost-block-${stage.key}`}
          style={{ marginTop: '16px' }}
        >
          <div className="stage-block-header">
            <h5 className="stage-block-title">Custo de preparação do lote</h5>
            <span className="stage-block-meta">cobrado uma vez por lote</span>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor={`stage-setup-cost-mode-${stage.key}`}>
                De onde sai o custo de preparação
              </label>
              <select
                id={`stage-setup-cost-mode-${stage.key}`}
                className="form-select"
                value={setupCostMode}
                disabled={readOnly}
                onChange={(event) =>
                  update({ setupCostMode: event.target.value as TechnicalSheetSetupCostMode })
                }
              >
                {setupCostModeOptions(options).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="form-hint" id={`stage-setup-cost-mode-hint-${stage.key}`}>
                {chargesResourceSetupCost
                  ? 'Soma o custo fixo cadastrado em cada recurso vinculado, multiplicado pela quantidade do vínculo.'
                  : 'Usa somente o valor declarado aqui na etapa.'}
              </span>
              {errorFor('setup_cost_mode') ? (
                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                  {errorFor('setup_cost_mode')}
                </span>
              ) : null}
            </div>

            {chargesDeclaredSetupCost ? (
              <div className="form-group">
                <label className="form-label" htmlFor={`stage-setup-cost-${stage.key}`}>
                  Custo fixo da etapa (R$)
                  <span className="req" aria-hidden="true">*</span>
                </label>
                <input
                  id={`stage-setup-cost-${stage.key}`}
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  value={stage.setupCost}
                  disabled={readOnly}
                  onChange={(event) => update({ setupCost: event.target.value })}
                />
                <span className="form-hint">
                  Valor por lote. Exigido nesta modalidade: sem ele a etapa fica pendente de cálculo.
                </span>
                {errorFor('setup_cost') ? (
                  <span className="form-hint" style={{ color: 'var(--danger)' }}>
                    {errorFor('setup_cost')}
                  </span>
                ) : null}
              </div>
            ) : (
              <div className="form-group">
                <span className="form-label">Custo fixo da etapa (R$)</span>
                <p
                  className="form-hint"
                  id={`stage-setup-cost-not-charged-${stage.key}`}
                  style={{ margin: 0 }}
                >
                  Não cobrado nesta modalidade.{' '}
                  {stage.setupCost.trim() === ''
                    ? 'Nenhum valor declarado.'
                    : `Valor declarado mantido em R$ ${formatTechnicalSheetMoney(declaredSetupCostMoney(stage.setupCost))} — volta a valer se a modalidade mudar.`}
                </p>
                {errorFor('setup_cost') ? (
                  <span className="form-hint" style={{ color: 'var(--danger)' }}>
                    {errorFor('setup_cost')}
                  </span>
                ) : null}
              </div>
            )}
          </div>

          {setupCostResourcesBlock}
        </div>

        <p className="form-hint" style={{ margin: '10px 0 0' }}>
          Campos vazios são gravados como “não declarado”, nunca como zero.
        </p>


        <div className="form-group" style={{ marginTop: '20px' }}>
          <h5 className="stage-block-title">Recurso principal</h5>

          {primaryResource ? (
            <>
              <div className="stage-primary-resource">
                <div className="form-group">
                  <label
                    className="form-label"
                    htmlFor={`stage-resource-${primaryResource.key}`}
                  >
                    Recurso
                  </label>
                  <SearchableSelect
                    id={`stage-resource-${primaryResource.key}`}
                    value={
                      primaryResource.productiveResourceId === ''
                        ? null
                        : Number(primaryResource.productiveResourceId)
                    }
                    options={resourceOptions}
                    placeholder="Selecione o recurso"
                    searchPlaceholder="Buscar recurso por nome ou código"
                    emptyMessage="Nenhum recurso encontrado"
                    error={
                      !!errorFor(`resources.${primaryResourceIndex}.productive_resource_id`)
                    }
                    disabled={readOnly}
                    onChange={(value) =>
                      updateResource(primaryResource.key, {
                        productiveResourceId: value === null ? '' : String(value),
                        /** R13-F2: troca de recurso descarta o espelho do custo fixo. */
                        fixedSetupCost: null,
                      })
                    }
                  />
                  {errorFor(`resources.${primaryResourceIndex}.productive_resource_id`) ? (
                    <span className="form-hint" style={{ color: 'var(--danger)' }}>
                      {errorFor(`resources.${primaryResourceIndex}.productive_resource_id`)}
                    </span>
                  ) : null}
                </div>

                <div className="form-group">
                  <label
                    className="form-label"
                    htmlFor={`stage-resource-qty-${primaryResource.key}`}
                  >
                    Quantidade
                  </label>
                  <input
                    id={`stage-resource-qty-${primaryResource.key}`}
                    type="text"
                    inputMode="decimal"
                    className="form-input"
                    value={primaryResource.quantity}
                    disabled={readOnly}
                    onChange={(event) =>
                      updateResource(primaryResource.key, { quantity: event.target.value })
                    }
                  />
                  {errorFor(`resources.${primaryResourceIndex}.quantity`) ? (
                    <span className="form-hint" style={{ color: 'var(--danger)' }}>
                      {errorFor(`resources.${primaryResourceIndex}.quantity`)}
                    </span>
                  ) : null}
                </div>
              </div>
              <span className="form-hint">
                Os recursos adicionais ficam em “Complementos desta etapa”.
              </span>
            </>
          ) : (
            <>
              <p className="form-hint" style={{ marginTop: 0 }}>
                Nenhum recurso principal definido — a etapa fica pendente para cálculo.
              </p>
              {readOnly ? null : (
                <span className="stage-inline-action">
                  <button
                    id={`stage-add-primary-resource-${stage.key}`}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={addPrimaryResource}
                  >
                    <PlusIcon className="bi" /> Definir recurso principal
                  </button>
                </span>
              )}
              <div className="contextual-create-actions">
                {createAction(
                  'resource',
                  `stage-create-primary-resource-${stage.key}`,
                  'Criar recurso',
                  'Sem permissão para criar recursos produtivos. Peça a um administrador para cadastrar e volte a esta etapa.',
                )}
              </div>
            </>
          )}
        </div>

        {blockers.length > 0 ? (
          <div
            className="stage-blockers"
            role="group"
            aria-label={`Pendências da etapa ${index + 1}`}
          >
            <p className="stage-blockers-title">
              <ExclamationTriangleIcon aria-hidden="true" />
              O que falta para esta etapa ser calculável
            </p>
            <ul>
              {blockers.map((blocker) => (
                <li key={`${blocker.code}-${blocker.path}`}>{blocker.message}</li>
              ))}
            </ul>
          </div>
        ) : null}


        <div className="stage-complements">
          {readOnly ? (
            <div className="stage-complements-static">Complementos desta etapa</div>
          ) : (
            <button
              type="button"
              id={complementsToggleId}
              className="stage-complements-toggle"
              aria-expanded={complementsExpanded}
              aria-controls={complementsId}
              onClick={() => setComplementsExpanded((current) => !current)}
            >
              <ChevronRightIcon className="bi" aria-hidden="true" />
              Complementos desta etapa
              <span className="stage-complements-summary">{complementsSummary}</span>
              <span className="stage-complements-action">
                {complementsExpanded ? 'Ocultar' : 'Mostrar'}
              </span>
            </button>
          )}

          {complementsVisible ? (
            <div
              id={complementsId}
              role="group"
              aria-labelledby={readOnly ? undefined : complementsToggleId}
              aria-label={readOnly ? 'Complementos desta etapa' : undefined}
              className="stage-complements-body"
            >
              <div className="stage-block">
                <div className="stage-block-header">
                  <h5 className="stage-block-title">Como esta etapa se comporta</h5>
                </div>

                <div className="stage-checkboxes">
                  <label className="form-check">
                    <input
                      id={`stage-parallel-${stage.key}`}
                      type="checkbox"
                      checked={stage.isParallelizable}
                      disabled={readOnly}
                      onChange={(event) =>
                        update({ isParallelizable: event.target.checked })
                      }
                    />
                    <span className="form-check-label">Pode ocorrer em paralelo</span>
                  </label>

                  <label className="form-check">
                    <input
                      id={`stage-outsourced-${stage.key}`}
                      type="checkbox"
                      checked={stage.isOutsourced}
                      disabled={readOnly}
                      onChange={(event) => update({ isOutsourced: event.target.checked })}
                    />
                    <span className="form-check-label">Serviço terceirizado</span>
                  </label>
                </div>

                <span className="form-hint">
                  Marque “em paralelo” quando a etapa pode rodar ao mesmo tempo que outra.
                  Desmarcar a terceirização limpa fornecedor, custo e base.
                </span>
              </div>


              {stage.isOutsourced ? (
                <div className="stage-block">
                  <div className="stage-block-header">
                    <h5 className="stage-block-title">Terceirização</h5>
                    <span className="stage-block-meta">custo declarado pelo fornecedor</span>
                  </div>

                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label" htmlFor={`stage-supplier-${stage.key}`}>
                        Fornecedor
                      </label>
                      <input
                        id={`stage-supplier-${stage.key}`}
                        type="text"
                        className="form-input"
                        value={stage.outsourcedSupplierName}
                        disabled={readOnly}
                        onChange={(event) =>
                          update({ outsourcedSupplierName: event.target.value })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label
                        className="form-label"
                        htmlFor={`stage-outsourced-cost-${stage.key}`}
                      >
                        Custo terceirizado (R$)
                      </label>
                      <input
                        id={`stage-outsourced-cost-${stage.key}`}
                        type="text"
                        inputMode="decimal"
                        className="form-input"
                        value={stage.outsourcedCost}
                        disabled={readOnly}
                        onChange={(event) => update({ outsourcedCost: event.target.value })}
                      />
                      {errorFor('outsourced_cost') ? (
                        <span className="form-hint" style={{ color: 'var(--danger)' }}>
                          {errorFor('outsourced_cost')}
                        </span>
                      ) : null}
                    </div>

                    <div className="form-group">
                      <label
                        className="form-label"
                        htmlFor={`stage-outsourced-basis-${stage.key}`}
                      >
                        Base do custo
                      </label>
                      <select
                        id={`stage-outsourced-basis-${stage.key}`}
                        className="form-select"
                        value={stage.outsourcedCostBasis}
                        disabled={readOnly}
                        onChange={(event) =>
                          update({
                            outsourcedCostBasis: event.target
                              .value as TechnicalSheetConsumptionMode,
                          })
                        }
                      >
                        {TECHNICAL_SHEET_CONSUMPTION_MODE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {errorFor('outsourced_cost_basis') ? (
                        <span className="form-hint" style={{ color: 'var(--danger)' }}>
                          {errorFor('outsourced_cost_basis')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}


              <div className="stage-block">
                <div className="stage-block-header">
                  <h5 className="stage-block-title">Recursos adicionais</h5>
                  <span className="stage-block-meta">
                    {plural(additionalResources.length, 'recurso', 'recursos')}
                  </span>
                </div>

                {additionalResources.length === 0 ? (
                  <p className="form-hint" style={{ marginTop: 0 }}>
                    Nenhum recurso adicional. O recurso principal fica em “O que esta
                    etapa faz”.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {additionalResources.map((row) => {
                      const resourceIndex = stage.resources.findIndex(
                        (item) => item.key === row.key,
                      );

                      return (
                        <div key={row.key} className="form-grid">
                          <div className="form-group">
                            <label className="form-label" htmlFor={`stage-resource-${row.key}`}>
                              Recurso
                            </label>
                            <SearchableSelect
                              id={`stage-resource-${row.key}`}
                              value={
                                row.productiveResourceId === ''
                                  ? null
                                  : Number(row.productiveResourceId)
                              }
                              options={resourceOptions}
                              placeholder="Selecione o recurso"
                              searchPlaceholder="Buscar recurso por nome ou código"
                              emptyMessage="Nenhum recurso encontrado"
                              error={
                                !!errorFor(
                                  `resources.${resourceIndex}.productive_resource_id`,
                                )
                              }
                              disabled={readOnly}
                              onChange={(value) =>
                                updateResource(row.key, {
                                  productiveResourceId:
                                    value === null ? '' : String(value),
                                  /** R13-F2: troca de recurso descarta o espelho do custo fixo. */
                                  fixedSetupCost: null,
                                })
                              }
                            />
                            {errorFor(`resources.${resourceIndex}.productive_resource_id`) ? (
                              <span className="form-hint" style={{ color: 'var(--danger)' }}>
                                {errorFor(`resources.${resourceIndex}.productive_resource_id`)}
                              </span>
                            ) : null}
                          </div>

                          <div className="form-group">
                            <label
                              className="form-label"
                              htmlFor={`stage-resource-qty-${row.key}`}
                            >
                              Quantidade
                            </label>
                            <input
                              id={`stage-resource-qty-${row.key}`}
                              type="text"
                              inputMode="decimal"
                              className="form-input"
                              value={row.quantity}
                              disabled={readOnly}
                              onChange={(event) =>
                                updateResource(row.key, { quantity: event.target.value })
                              }
                            />
                            {errorFor(`resources.${resourceIndex}.quantity`) ? (
                              <span className="form-hint" style={{ color: 'var(--danger)' }}>
                                {errorFor(`resources.${resourceIndex}.quantity`)}
                              </span>
                            ) : null}
                          </div>

                          <div className="form-group">
                            <label className="form-check">
                              <input
                                type="checkbox"
                                checked={row.isPrimary}
                                disabled={readOnly}
                                onChange={() => markPrimary(row.key)}
                              />
                              <span className="form-check-label">
                                Recurso principal da etapa
                              </span>
                            </label>

                            {readOnly ? null : (
                              <IconActionButton
                                tooltip="Remover recurso"
                                aria-label="Remover recurso da etapa"
                                onClick={() => removeResource(row.key)}
                              >
                                <TrashIcon className="bi" />
                              </IconActionButton>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {readOnly ? null : (
                  <div className="contextual-create-actions">
                    <button
                      id={`stage-add-resource-${stage.key}`}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={addResource}
                    >
                      <PlusIcon className="bi" /> Adicionar recurso
                    </button>
                    {createAction(
                      'resource',
                      `stage-create-resource-${stage.key}`,
                      'Criar recurso',
                      'Sem permissão para criar recursos produtivos. Peça a um administrador para cadastrar e volte a esta etapa.',
                    )}
                  </div>
                )}
              </div>


              <div className="stage-block">
                <div className="stage-block-header">
                  <h5 className="stage-block-title">Materiais consumidos</h5>
                  <span className="stage-block-meta">
                    {plural(stage.materials.length, 'material', 'materiais')}
                  </span>
                </div>

                {stage.materials.length === 0 ? (
                  <p className="form-hint" style={{ marginTop: 0 }}>
                    Nenhum material vinculado a esta etapa.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {stage.materials.map((row, materialIndex) => {
                      const materialUnit = materialUnitOf(row.materialId);
                      const showMaterialFactor =
                        materialUnit !== ''
                        && row.unit !== ''
                        && row.unit !== materialUnit
                        && sameDimension(row.unit, materialUnit);
                      const showBaseFactor =
                        baseUnit !== ''
                        && row.unit !== ''
                        && row.unit !== baseUnit
                        && sameDimension(row.unit, baseUnit);

                      /**
                       * GRAF-UX-03-F2 (P-2.3): explica a relação de dimensão que
                       * decide a existência dos fatores — sem pedir conta ao usuário.
                       */
                      const dimensionHint =
                        row.unit !== '' && materialUnit !== ''
                          ? sameDimension(row.unit, materialUnit)
                            ? `Mesma dimensão de ${unitLabelOf(materialUnit)} (${dimensionLabelOf(row.unit) || 'sem dimensão'}): a conversão é declarada abaixo.`
                            : `Dimensões diferentes de ${unitLabelOf(materialUnit)} (${dimensionLabelOf(materialUnit) || 'sem dimensão'}): não há conversão entre elas.`
                          : dimensionLabelOf(row.unit) !== ''
                            ? `Dimensão: ${dimensionLabelOf(row.unit)}.`
                            : '';

                      const consumptionLabel =
                        TECHNICAL_SHEET_CONSUMPTION_MODE_OPTIONS.find(
                          (option) => option.value === row.consumptionMode,
                        )?.label ?? '';

                      const rowMeta = [
                        consumptionLabel,
                        row.quantity !== '' && row.unit !== ''
                          ? `${row.quantity} ${unitLabelOf(row.unit)}`
                          : null,
                      ]
                        .filter((part): part is string => part !== null)
                        .join(' · ');

                      return (
                        <div key={row.key} className="stage-block">
                          <div className="stage-block-header">
                            <h5 className="stage-block-title">
                              {materialNameOf(row.materialId) || `Material ${materialIndex + 1}`}
                            </h5>
                            <div
                              style={{ display: 'flex', alignItems: 'center', gap: '12px' }}
                            >
                              {rowMeta ? (
                                <span className="stage-block-meta">{rowMeta}</span>
                              ) : null}
                              {readOnly ? null : (
                                <IconActionButton
                                  tooltip="Remover material"
                                  aria-label="Remover material da etapa"
                                  onClick={() => removeMaterial(row.key)}
                                >
                                  <TrashIcon className="bi" />
                                </IconActionButton>
                              )}
                            </div>
                          </div>


                          <div className="form-grid">
                            <div className="form-group">
                              <label
                                className="form-label"
                                htmlFor={`stage-material-${row.key}`}
                              >
                                Material
                              </label>
                              <SearchableSelect
                                id={`stage-material-${row.key}`}
                                value={row.materialId === '' ? null : Number(row.materialId)}
                                options={materialOptions}
                                placeholder="Selecione o material"
                                searchPlaceholder="Buscar material por nome ou código"
                                emptyMessage="Nenhum material encontrado"
                                error={!!errorFor(`materials.${materialIndex}.material_id`)}
                                disabled={readOnly}
                                onChange={(value) => {
                                  const nextUnit = materialUnitOf(
                                    value === null ? '' : String(value),
                                  );

                                  updateMaterial(row.key, {
                                    materialId: value === null ? '' : String(value),
                                    unit: nextUnit,
                                    materialUnitFactor: '',
                                    baseUnitFactor: '',
                                  });
                                }}
                              />
                              {errorFor(`materials.${materialIndex}.material_id`) ? (
                                <span
                                  className="form-hint"
                                  style={{ color: 'var(--danger)' }}
                                >
                                  {errorFor(`materials.${materialIndex}.material_id`)}
                                </span>
                              ) : null}
                            </div>

                            <div className="form-group">
                              <label
                                className="form-label"
                                htmlFor={`stage-material-mode-${row.key}`}
                              >
                                Modo de consumo
                              </label>
                              <select
                                id={`stage-material-mode-${row.key}`}
                                className="form-select"
                                value={row.consumptionMode}
                                disabled={readOnly}
                                onChange={(event) =>
                                  updateMaterial(row.key, {
                                    consumptionMode: event.target
                                      .value as TechnicalSheetConsumptionMode,
                                  })
                                }
                              >
                                {TECHNICAL_SHEET_CONSUMPTION_MODE_OPTIONS.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>


                            <div className="form-group">
                              <label
                                className="form-label"
                                htmlFor={`stage-material-qty-${row.key}`}
                              >
                                Quantidade
                              </label>
                              <input
                                id={`stage-material-qty-${row.key}`}
                                type="text"
                                inputMode="decimal"
                                className="form-input"
                                value={row.quantity}
                                disabled={readOnly}
                                onChange={(event) =>
                                  updateMaterial(row.key, { quantity: event.target.value })
                                }
                              />
                              {errorFor(`materials.${materialIndex}.quantity`) ? (
                                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                                  {errorFor(`materials.${materialIndex}.quantity`)}
                                </span>
                              ) : null}
                            </div>

                            <div className="form-group">
                              <label
                                className="form-label"
                                htmlFor={`stage-material-unit-${row.key}`}
                              >
                                Unidade de consumo
                              </label>
                              <select
                                id={`stage-material-unit-${row.key}`}
                                className="form-select"
                                value={row.unit}
                                disabled={readOnly}
                                onChange={(event) =>
                                  updateMaterial(row.key, {
                                    unit: event.target.value,
                                    materialUnitFactor: '',
                                    baseUnitFactor: '',
                                  })
                                }
                              >
                                <option value="">Selecione a unidade</option>
                                {options.units.map((unit) => (
                                  <option key={unit.code} value={unit.code}>
                                    {unit.label}
                                  </option>
                                ))}
                              </select>
                              {dimensionHint ? (
                                <span className="form-hint">{dimensionHint}</span>
                              ) : null}
                              {errorFor(`materials.${materialIndex}.unit`) ? (
                                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                                  {errorFor(`materials.${materialIndex}.unit`)}
                                </span>
                              ) : null}
                            </div>

                            <div className="form-group">
                              <label
                                className="form-label"
                                htmlFor={`stage-material-waste-${row.key}`}
                              >
                                Perda (%)
                              </label>
                              <input
                                id={`stage-material-waste-${row.key}`}
                                type="text"
                                inputMode="decimal"
                                className="form-input"
                                value={row.wastePercent}
                                disabled={readOnly}
                                onChange={(event) =>
                                  updateMaterial(row.key, { wastePercent: event.target.value })
                                }
                              />
                              {errorFor(`materials.${materialIndex}.waste_percent`) ? (
                                <span className="form-hint" style={{ color: 'var(--danger)' }}>
                                  {errorFor(`materials.${materialIndex}.waste_percent`)}
                                </span>
                              ) : null}
                            </div>
                          </div>


                          {showMaterialFactor || showBaseFactor ? (
                            <fieldset
                              className="stage-conversions"
                              style={{ marginTop: '16px' }}
                            >
                              <legend>Conversões de unidade</legend>

                              <div className="form-grid">
                                {showMaterialFactor ? (
                                  <div className="form-group">
                                    <label
                                      className="form-label"
                                      htmlFor={`stage-material-factor-${row.key}`}
                                    >
                                      Fator de conversão
                                    </label>
                                    <input
                                      id={`stage-material-factor-${row.key}`}
                                      type="text"
                                      inputMode="decimal"
                                      className="form-input"
                                      value={row.materialUnitFactor}
                                      disabled={readOnly}
                                      onChange={(event) =>
                                        updateMaterial(row.key, {
                                          materialUnitFactor: event.target.value,
                                        })
                                      }
                                    />
                                    <span className="form-hint">
                                      Quantas {unitLabelOf(materialUnit)} existem em 1{' '}
                                      {unitLabelOf(row.unit)}. O sistema não infere o fator.
                                    </span>
                                    {errorFor(
                                      `materials.${materialIndex}.material_unit_factor`,
                                    ) ? (
                                      <span
                                        className="form-hint"
                                        style={{ color: 'var(--danger)' }}
                                      >
                                        {errorFor(
                                          `materials.${materialIndex}.material_unit_factor`,
                                        )}
                                      </span>
                                    ) : null}
                                  </div>
                                ) : null}

                                {showBaseFactor ? (
                                  <div className="form-group">
                                    <label
                                      className="form-label"
                                      htmlFor={`stage-material-base-factor-${row.key}`}
                                    >
                                      Fator para o lote base
                                    </label>
                                    <input
                                      id={`stage-material-base-factor-${row.key}`}
                                      type="text"
                                      inputMode="decimal"
                                      className="form-input"
                                      value={row.baseUnitFactor}
                                      disabled={readOnly}
                                      onChange={(event) =>
                                        updateMaterial(row.key, {
                                          baseUnitFactor: event.target.value,
                                        })
                                      }
                                    />
                                    <span className="form-hint">
                                      Quantas unidades do produto saem de 1{' '}
                                      {unitLabelOf(row.unit)}. Declarado pelo usuário,
                                      nunca inferido.
                                    </span>
                                    {errorFor(
                                      `materials.${materialIndex}.base_unit_factor`,
                                    ) ? (
                                      <span
                                        className="form-hint"
                                        style={{ color: 'var(--danger)' }}
                                      >
                                        {errorFor(
                                          `materials.${materialIndex}.base_unit_factor`,
                                        )}
                                      </span>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>
                            </fieldset>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}


                {readOnly ? null : (
                  <div className="contextual-create-actions">
                    <button
                      id={`stage-add-material-${stage.key}`}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={addMaterial}
                    >
                      <PlusIcon className="bi" /> Adicionar material
                    </button>
                    {createAction(
                      'material',
                      `stage-create-material-${stage.key}`,
                      'Criar material',
                      'Sem permissão para criar materiais. Peça a um administrador para cadastrar e volte a esta etapa.',
                    )}
                  </div>
                )}
              </div>

              <div className="stage-block">
                <div className="form-group">
                  <label className="form-label" htmlFor={`stage-notes-${stage.key}`}>
                    Observações da etapa
                  </label>
                  <textarea
                    id={`stage-notes-${stage.key}`}
                    className="form-input"
                    rows={2}
                    value={stage.notes}
                    disabled={readOnly}
                    onChange={(event) => update({ notes: event.target.value })}
                  />
                  <span className="form-hint">Texto de apoio, sem efeito no cálculo.</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

