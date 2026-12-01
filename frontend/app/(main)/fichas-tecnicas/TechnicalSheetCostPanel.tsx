'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalculatorIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import {
  formatTechnicalSheetMinutes,
  formatTechnicalSheetMoney,
  formatTechnicalSheetQuantity,
  isTechnicalSheetCostQuantityZero,
  isTechnicalSheetCostVersionNotActiveError,
  isTechnicalSheetCostZeroCostBlocker,
  isTechnicalSheetCostZeroCostOnly,
  TECHNICAL_SHEET_COST_QUANTITY_PATTERN,
  technicalSheetCostBlockersFromError,
  technicalSheetCostQuantityFromInput,
  technicalSheetService,
  type TechnicalSheetCalculationBlocker,
  type TechnicalSheetCostMaterial,
  type TechnicalSheetCostResource,
  type TechnicalSheetCostResult,
  type TechnicalSheetCostStage,
  type TechnicalSheetVersion,
  type TechnicalSheetVersionSummary,
} from '@/services/technicalSheetService';
import TechnicalSheetBlockerList from './TechnicalSheetBlockerList';
import {
  isSetupAmountZero,
  readSetupBreakdownRows,
  readSetupBreakdownSummary,
  SETUP_BREAKDOWN_SCOPE_NOTE,
  SETUP_BREAKDOWN_ZERO_NOTE,
  SETUP_CHARGED_LABEL,
  SETUP_INFORMATIVE_LABEL,
  setupModeRuleNote,
  setupPerBatchNote,
  setupResourceNote,
  type SetupBreakdownRow,
} from './technicalSheetSetupBreakdown';
import { COST_READINESS_GATE_NOTE } from './technicalSheetReadinessCopy';

type Props = {
  sheetId: number;
  /** Versão em foco na tela; só é precificada se estiver ativa (§6.5 / D-5). */
  version: TechnicalSheetVersion | null;
  versions: TechnicalSheetVersionSummary[];
  /** Leva a tela para a versão ativa quando a versão em foco é rascunho/inativa. */
  onSelectVersion?: (versionId: number) => void;
};

/** Linha achatada de material: o vínculo pertence à etapa, não à versão. */
type MaterialRow = TechnicalSheetCostMaterial & {
  stageId: number;
  stageSequence: number;
  stageLabel: string;
};

/** Linha achatada de recurso, pela mesma razão do material. */
type ResourceRow = TechnicalSheetCostResource & {
  stageId: number;
  stageSequence: number;
  stageLabel: string;
};

const money = (value: string | null | undefined): string =>
  value === null || value === undefined || value === ''
    ? '-'
    : `R$ ${formatTechnicalSheetMoney(value)}`;

const materialName = (row: TechnicalSheetCostMaterial): string =>
  row.material_name?.trim() || row.material_code || `Material #${row.material_id}`;

const resourceName = (row: TechnicalSheetCostResource): string =>
  row.name?.trim() || row.code || `Recurso #${row.productive_resource_id}`;

/** `calculated_at` (ISO do backend) → data/hora local pt-BR; vazio vira "-". */
const instantLabel = (value: string | null | undefined): string => {
  if (!value) return '-';

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return '-';

  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(parsed);
};

/** `12.5000` (payload) → `12,5` (entrada pt-BR), sem arredondar valores declarados. */
const quantityInputValue = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === '') return '';

  const trimmed = String(value).trim();
  const normalized = trimmed.includes('.')
    ? trimmed.replace(/0+$/, '').replace(/\.$/, '')
    : trimmed;

  return normalized.replace('.', ',');
};

/** Quantidade com a unidade que o backend já rotulou (`un`, `kg`, `Milheiro`). */
const quantityWithUnit = (
  value: string | null | undefined,
  unitLabel: string | null | undefined,
): string => (unitLabel ? `${formatTechnicalSheetQuantity(value)} ${unitLabel}` : formatTechnicalSheetQuantity(value));

/** Selo de parcela cobrada/informativa reaproveitado nas tabelas. */
const ChargeBadge = ({ charged }: { charged: boolean }) => (
  <span className={charged ? 'badge badge-active' : 'badge badge-suspended'}>
    {charged ? SETUP_CHARGED_LABEL : SETUP_INFORMATIVE_LABEL}
  </span>
);

/**
 * Célula de parcela de preparação (R13-F3): valor oficial + selo do motor +
 * nota de contexto. Nenhum número é derivado aqui — `amount` vem do payload.
 */
const SetupParcelCell = ({
  amount,
  charged,
  note,
}: {
  amount: string | null;
  charged: boolean;
  note?: string | null;
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
    <strong style={charged ? undefined : { color: 'var(--text-secondary)' }}>{money(amount)}</strong>
    <ChargeBadge charged={charged} />
    {note ? (
      <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{note}</span>
    ) : null}
  </div>
);

/**
 * SPEC GRAF-BASE-04.C1 §9.5 — bloco "Custo estimado" da ficha técnica.
 *
 * A tela **não calcula**: envia a quantidade na unidade base para
 * `GET /technical-sheets/{id}/versions/{versionId}/cost` e apenas apresenta os
 * totais e a composição devolvidos pelo motor (C1/C2/C3/C5, sem `float` — C7).
 * Somente versão ativa é precificada (D-5): com rascunho em foco, o painel
 * oferece a versão ativa e explica a troca em vez de esconder o custo.
 */
export default function TechnicalSheetCostPanel({
  sheetId,
  version,
  versions,
  onSelectVersion,
}: Props) {
  const activeVersion = versions.find((item) => item.status === 'active') ?? null;

  /**
   * Alvo do cálculo: a versão em foco quando ativa; senão a versão ativa da
   * ficha. `isFallback` existe para a tela declarar que os números não são da
   * versão que o usuário está editando — nunca para precificar rascunho.
   */
  const target = useMemo(() => {
    if (version && version.status === 'active') {
      return {
        id: version.id,
        number: version.version,
        baseQuantity: version.base_quantity,
        baseUnitLabel: version.base_unit_label,
        isFallback: false,
      };
    }

    if (activeVersion) {
      return {
        id: activeVersion.id,
        number: activeVersion.version,
        baseQuantity: activeVersion.base_quantity,
        baseUnitLabel: activeVersion.base_unit_label,
        isFallback: true,
      };
    }

    return null;
  }, [activeVersion, version]);

  const targetVersionId = target?.id ?? null;
  const targetBaseQuantity = target?.baseQuantity ?? '';

  const [quantityInput, setQuantityInput] = useState(quantityInputValue(targetBaseQuantity));
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [blockers, setBlockers] = useState<TechnicalSheetCalculationBlocker[]>([]);
  const [result, setResult] = useState<TechnicalSheetCostResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  /** Trocar de versão invalida o custo anterior: os números eram de outra versão. */
  useEffect(() => {
    setQuantityInput(quantityInputValue(targetBaseQuantity));
    setResult(null);
    setBlockers([]);
    setErrorMessage(null);
    setValidationMessage(null);
  }, [targetBaseQuantity, targetVersionId]);

  const handleCalculate = async () => {
    if (!target) return;

    const quantity = technicalSheetCostQuantityFromInput(quantityInput);

    if (
      !TECHNICAL_SHEET_COST_QUANTITY_PATTERN.test(quantity)
      || isTechnicalSheetCostQuantityZero(quantity)
    ) {
      setResult(null);
      setBlockers([]);
      setErrorMessage(null);
      setValidationMessage(
        'Informe a quantidade a produzir na unidade base: número decimal maior que zero, com até 4 casas (ex.: 1000 ou 250,5).',
      );
      return;
    }

    setValidationMessage(null);
    setErrorMessage(null);
    setBlockers([]);
    setIsCalculating(true);

    try {
      setResult(await technicalSheetService.cost(sheetId, target.id, quantity));
    } catch (error) {
      setResult(null);

      if (isTechnicalSheetCostVersionNotActiveError(error)) {
        setErrorMessage(
          'Somente versões ativas podem ser usadas no cálculo de custo. Selecione a versão ativa da ficha.',
        );
      } else {
        const costBlockers = technicalSheetCostBlockersFromError(error);

        if (costBlockers.length > 0) {
          setBlockers(costBlockers);
          /**
           * GRAF-BASE-04.C1.A01: a mensagem descreve **o que** bloqueia. Custo
           * zero (D-2) é cadastro de material/recurso e convive com a estrutura
           * apta; pendência estrutural é do roteiro/lote. Nada é recalculado.
           */
          setErrorMessage(
            isTechnicalSheetCostZeroCostOnly(costBlockers)
              ? 'O custo não pode ser estimado enquanto houver material ou recurso com custo zero cadastrado (D-2).'
              : 'A versão tem pendências estruturais que impedem a estimativa. Resolva os itens abaixo.',
          );
        } else {
          setErrorMessage('Falha ao calcular o custo estimado. Tente novamente.');
        }
      }
    } finally {
      setIsCalculating(false);
    }
  };

  const materialRows = useMemo<MaterialRow[]>(
    () =>
      (result?.stages ?? []).flatMap((stage) =>
        stage.materials.map((material) => ({
          ...material,
          stageId: stage.id,
          stageSequence: stage.sequence,
          stageLabel: stage.label,
        })),
      ),
    [result],
  );

  const resourceRows = useMemo<ResourceRow[]>(
    () =>
      (result?.stages ?? []).flatMap((stage) =>
        stage.resources.map((resource) => ({
          ...resource,
          stageId: stage.id,
          stageSequence: stage.sequence,
          stageLabel: stage.label,
        })),
      ),
    [result],
  );

  /**
   * GRAF-BASE-04.R13-F3: uma linha por etapa com as parcelas de preparação que o
   * motor devolveu (`stages[].setup_breakdown`). A tela não soma nada — os
   * totais chegam prontos em `totals.setup_stage`/`totals.setup_resource`.
   */
  const setupRows = useMemo<SetupBreakdownRow[]>(
    () => readSetupBreakdownRows(result?.stages),
    [result],
  );

  const setupSummary = useMemo(
    () => readSetupBreakdownSummary(result?.totals, setupRows),
    [result, setupRows],
  );

  /**
   * GRAF-BASE-04.C1.A01: `material.zero_cost` / `stage.resource_zero_cost` são
   * pendências de **cadastro**, fora da ficha — a orientação da lista muda
   * quando é esse o bloqueio. O `code` vem pronto do backend; nada é avaliado
   * aqui.
   */
  const hasZeroCostBlocker = blockers.some(isTechnicalSheetCostZeroCostBlocker);

  const stageColumns: Array<DataGridColumn<TechnicalSheetCostStage>> = [
    {
      key: 'label',
      header: 'Etapa',
      width: '26%',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <strong>{row.label}</strong>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
            {row.operation_code ? `${row.operation_code} · ` : ''}
            {row.operation_name ?? 'operação não selecionada'}
            {row.is_outsourced ? ' · terceirizada' : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'minutes',
      header: 'Minutos',
      width: '10%',
      align: 'right',
      render: (row) => formatTechnicalSheetMinutes(row.total_minutes),
    },
    {
      key: 'materials',
      header: 'Materiais (R$)',
      width: '13%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.materials_cost),
    },
    {
      key: 'time',
      header: 'Tempo (R$)',
      width: '13%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.time_cost),
    },
    {
      key: 'setup',
      header: 'Preparação (R$)',
      width: '13%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.setup_cost),
    },
    {
      key: 'outsourced',
      header: 'Terceirizado (R$)',
      width: '13%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.outsourced_cost),
    },
    {
      key: 'total',
      header: 'Total (R$)',
      width: '12%',
      align: 'right',
      render: (row) => <strong>{formatTechnicalSheetMoney(row.total)}</strong>,
    },
  ];

  const materialColumns: Array<DataGridColumn<MaterialRow>> = [
    {
      key: 'stage',
      header: 'Etapa',
      width: '20%',
      render: (row) => (
        <span>
          <strong>{row.stageSequence}</strong> · {row.stageLabel}
        </span>
      ),
    },
    {
      key: 'material',
      header: 'Material',
      width: '24%',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <strong>{materialName(row)}</strong>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
            {row.material_code ?? '-'} · {row.consumption_mode_label}
          </span>
        </div>
      ),
    },
    {
      key: 'declared',
      header: 'Consumo declarado',
      width: '17%',
      align: 'right',
      render: (row) => quantityWithUnit(row.declared_quantity, row.unit_label ?? row.unit),
    },
    {
      key: 'consumed',
      header: 'Consumo com perda',
      width: '17%',
      align: 'right',
      render: (row) => (
        <span>
          {quantityWithUnit(
            row.consumed_with_waste_quantity,
            row.material_unit_label ?? row.material_unit,
          )}
          {isTechnicalSheetCostQuantityZero(row.waste_percent) ? null : (
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {' '}
              (+{formatTechnicalSheetQuantity(row.waste_percent)}%)
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'unit_cost',
      header: 'Custo unitário (R$)',
      width: '11%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.unit_cost),
    },
    {
      key: 'cost',
      header: 'Custo (R$)',
      width: '11%',
      align: 'right',
      render: (row) => <strong>{formatTechnicalSheetMoney(row.cost)}</strong>,
    },
  ];

  const resourceColumns: Array<DataGridColumn<ResourceRow>> = [
    {
      key: 'stage',
      header: 'Etapa',
      width: '17%',
      render: (row) => (
        <span>
          <strong>{row.stageSequence}</strong> · {row.stageLabel}
        </span>
      ),
    },
    {
      key: 'resource',
      header: 'Recurso',
      width: '25%',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <strong>{resourceName(row)}</strong>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
            {row.code ?? '-'}
            {row.is_primary ? ' · principal' : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'multiplicity',
      header: 'Multiplicidade',
      width: '9%',
      align: 'right',
      render: (row) => formatTechnicalSheetQuantity(row.quantity),
    },
    {
      key: 'hourly_cost',
      header: 'Custo/hora (R$)',
      width: '11%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.hourly_cost),
    },
    {
      key: 'minutes',
      header: 'Minutos',
      width: '9%',
      align: 'right',
      render: (row) => formatTechnicalSheetMinutes(row.minutes),
    },
    {
      key: 'cost',
      header: 'Custo (R$)',
      width: '11%',
      align: 'right',
      render: (row) => <strong>{formatTechnicalSheetMoney(row.cost)}</strong>,
    },
    {
      /** R13-F3: `fixed_setup_cost × quantity` — preparação de um lote. */
      key: 'setup_per_batch',
      header: 'Preparação/lote (R$)',
      width: '9%',
      align: 'right',
      render: (row) => formatTechnicalSheetMoney(row.setup_per_batch),
    },
    {
      /** R13-F3: preparação do recurso no período; o selo diz se entrou no total. */
      key: 'setup_cost',
      header: 'Preparação (R$)',
      width: '9%',
      align: 'right',
      render: (row) => (
        <div
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}
        >
          <strong
            style={row.setup_cost_charged === false ? { color: 'var(--text-secondary)' } : undefined}
          >
            {formatTechnicalSheetMoney(row.setup_cost)}
          </strong>
          {typeof row.setup_cost_charged === 'boolean' ? (
            <ChargeBadge charged={row.setup_cost_charged} />
          ) : null}
        </div>
      ),
    },
  ];


  /**
   * Tabela “Preparação do lote” (R13-F3): modalidade da etapa, as duas parcelas
   * com o selo do motor e o que ficou fora do total. Valores sempre do payload.
   */
  const setupColumns: Array<DataGridColumn<SetupBreakdownRow>> = [
    {
      key: 'stage',
      header: 'Etapa',
      width: '19%',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <strong>
            {row.sequence} · {row.label}
          </strong>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
            {row.batches === null
              ? 'lotes não informados'
              : `${row.batches} lote(s) pagos na preparação`}
          </span>
        </div>
      ),
    },
    {
      key: 'mode',
      header: 'Modalidade',
      width: '19%',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <strong>{row.modeLabel}</strong>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
            {setupModeRuleNote(row.mode)}
          </span>
        </div>
      ),
    },
    {
      key: 'stage_parcel',
      header: 'Custo da etapa (R$)',
      width: '17%',
      align: 'right',
      render: (row) => (
        <SetupParcelCell
          amount={row.stageAmount}
          charged={row.stageCharged}
          note={setupPerBatchNote(row.stagePerBatch, row.batches)}
        />
      ),
    },
    {
      key: 'resource_parcel',
      header: 'Custo dos recursos (R$)',
      width: '17%',
      align: 'right',
      render: (row) => (
        <SetupParcelCell
          amount={row.resourceAmount}
          charged={row.resourceCharged}
          note={setupResourceNote(row)}
        />
      ),
    },
    {
      key: 'charged_total',
      header: 'Cobrado na etapa (R$)',
      width: '14%',
      align: 'right',
      render: (row) => <strong>{money(row.chargedTotal)}</strong>,
    },
    {
      key: 'not_charged_total',
      header: 'Fora do total (R$)',
      width: '14%',
      align: 'right',
      render: (row) => (
        <span
          style={{
            color: !isSetupAmountZero(row.notChargedTotal) ? 'var(--warning)' : 'var(--text-secondary)',
          }}
        >
          {money(row.notChargedTotal)}
        </span>
      ),
    },
  ];


  return (
    <div className="form-card" id="cost-estimated" style={{ marginBottom: '16px' }}>
      <div className="form-card-header">
        <div>
          <h3>Custo estimado</h3>
          <p>
            Calculado pelo backend sobre a versão ativa: material, tempo de máquina, preparação
            por lote inteiro e terceirizados. A preparação é apresentada na modalidade de cada
            etapa e a interface não recalcula nenhum total.
          </p>
        </div>
        {target ? (
          <span className={target.isFallback ? 'badge badge-suspended' : 'badge badge-active'}>
            v{target.number} · {target.isFallback ? 'versão ativa' : 'versão em foco'}
          </span>
        ) : null}
      </div>

      <div className="form-card-body">
        {!target ? (
          <div className="alert alert-info" style={{ margin: 0 }}>
            Esta ficha ainda não possui versão ativa. Ative uma versão para calcular o custo
            estimado.
          </div>
        ) : (
          <>
            {/*
              GRAF-BASE-04.C1.A01 (risco A-01): a aptidão estrutural acima não
              garante custo disponível. A condição de custo é declarada aqui,
              antes do clique, para as duas mensagens não se contradizerem.
            */}
            <p className="form-hint" id="cost-readiness-gate" style={{ marginTop: 0 }}>
              {COST_READINESS_GATE_NOTE}
            </p>

            {target.isFallback ? (
              <div className="alert alert-info" id="cost-fallback-note">
                A versão em foco não está ativa e somente versões ativas entram no cálculo. Os
                números abaixo são da versão ativa v{target.number}.
                {onSelectVersion ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginLeft: '12px' }}
                    onClick={() => onSelectVersion(target.id)}
                  >
                    Abrir versão ativa
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="cost-quantity">
                  Quantidade a produzir{' '}
                  {target.baseUnitLabel ? `(${target.baseUnitLabel})` : '(unidade base)'}
                </label>
                <input
                  id="cost-quantity"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  value={quantityInput}
                  onChange={(event) => setQuantityInput(event.target.value)}
                />
                <span className="form-hint">
                  Lote base da versão: {quantityWithUnit(target.baseQuantity, target.baseUnitLabel)}.
                  A preparação é paga uma vez por lote inteiro iniciado.
                </span>
                {validationMessage ? (
                  <span className="form-hint" style={{ color: 'var(--danger)' }}>
                    {validationMessage}
                  </span>
                ) : null}
              </div>

              <div className="form-group" style={{ alignSelf: 'end' }}>
                <button
                  type="button"
                  id="cost-calculate"
                  className="btn btn-primary"
                  disabled={isCalculating}
                  onClick={() => void handleCalculate()}
                >
                  <CalculatorIcon className="bi" aria-hidden="true" />
                  {isCalculating ? 'Calculando...' : 'Calcular custo'}
                </button>
              </div>
            </div>

            {errorMessage ? (
              <div className="alert alert-warning" id="cost-error" style={{ marginTop: '16px' }}>
                {errorMessage}
              </div>
            ) : null}

            {blockers.length > 0 ? (
              <div id="cost-blockers" style={{ marginTop: '12px' }}>
                <h4 style={{ marginBottom: '8px' }}>
                  Pendências que impedem a estimativa ({blockers.length})
                </h4>
                <TechnicalSheetBlockerList blockers={blockers} />
                <p className="form-hint" id="cost-blockers-hint">
                  {hasZeroCostBlocker
                    ? 'O custo unitário dos materiais e o custo/hora dos recursos são mantidos nos cadastros de Materiais e de Recursos produtivos.'
                    : 'Resolva as pendências na aba Versão: elas pertencem ao roteiro ou ao lote base da versão.'}
                </p>
              </div>
            ) : null}

            {result ? (
              <>
                <div
                  id="cost-totals"
                  className="form-grid"
                  aria-live="polite"
                  style={{ marginTop: '16px' }}
                >
                  <div className="form-group">
                    <span className="form-label">Custo total estimado</span>
                    <strong id="cost-total" style={{ fontSize: '1.125rem' }}>
                      {money(result.totals.total)}
                    </strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Custo por unidade produzida</span>
                    <strong id="cost-unit">{money(result.totals.unit_cost)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Materiais</span>
                    <strong>{money(result.totals.materials)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Tempo de máquina</span>
                    <strong>{money(result.totals.time)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Preparação e custo fixo</span>
                    <strong id="cost-setup-total">{money(result.totals.setup)}</strong>
                    <span className="form-hint">Soma das parcelas marcadas como Cobrado.</span>
                  </div>
                  {/*
                    GRAF-BASE-04.R13-F3: as duas parcelas também chegam prontas do
                    motor (`totals.setup_stage` / `totals.setup_resource`). A tela
                    não as recalcula a partir das etapas.
                  */}
                  <div className="form-group">
                    <span className="form-label">Preparação da etapa</span>
                    <strong id="cost-setup-stage">{money(result.totals.setup_stage)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Preparação dos recursos</span>
                    <strong id="cost-setup-resource">{money(result.totals.setup_resource)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Terceirizados</span>
                    <strong>{money(result.totals.outsourced)}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Lotes de preparação</span>
                    <strong id="cost-setup-batches">{result.setup_batches}</strong>
                  </div>
                  <div className="form-group">
                    <span className="form-label">Quantidade calculada</span>
                    <strong id="cost-quantity-result">
                      {quantityWithUnit(result.quantity, result.base_unit_label ?? result.base_unit)}
                    </strong>
                  </div>
                </div>

                {result.commercial_unit_factor !== null ? (
                  <p className="form-hint" id="cost-commercial">
                    Unidade comercial: 1{' '}
                    {result.commercial_unit_label ?? result.commercial_unit ?? 'unidade'} ={' '}
                    {formatTechnicalSheetQuantity(result.commercial_unit_factor)}{' '}
                    {result.base_unit_label ?? result.base_unit}
                    {result.commercial_quantity === null
                      ? ''
                      : ` · quantidade equivalente: ${formatTechnicalSheetQuantity(result.commercial_quantity)}`}
                    .
                  </p>
                ) : (
                  <p className="form-hint" id="cost-commercial">
                    A versão não declara fator comercial: o custo é apresentado na unidade base.
                  </p>
                )}

                {/*
                  GRAF-BASE-04.R13-F3 — decomposição da preparação. A tabela usa
                  apenas `stages[].setup_breakdown`/`setup_cost_charged`; uma
                  resposta antiga (cache anterior ao R13-F1) não ganha linha nem
                  valor inventado, só a leitura legada do `setup_cost`.
                */}
                <div id="cost-setup-breakdown" style={{ marginTop: '24px' }}>
                  <h4 style={{ marginBottom: '4px' }}>Preparação do lote</h4>
                  <p className="form-hint" id="cost-setup-breakdown-note">
                    {SETUP_BREAKDOWN_SCOPE_NOTE}
                  </p>
                  <DataGrid
                    data={setupRows}
                    columns={setupColumns}
                    rowKey={(row) => String(row.stageId)}
                    showToolbar={false}
                    paginate={setupRows.length > 10}
                    initialPageSize={10}
                    emptyMessage="A versão não possui etapas no roteiro."
                  />
                  <p className="form-hint" id="cost-setup-breakdown-legend">
                    {SETUP_CHARGED_LABEL}: entra em “Preparação e custo fixo”.{' '}
                    {SETUP_INFORMATIVE_LABEL}: fica só para conferência do cadastro.{' '}
                    {SETUP_BREAKDOWN_ZERO_NOTE}
                  </p>
                  {setupSummary.hasInformativeAmount ? (
                    <p
                      className="form-hint"
                      id="cost-setup-informative-note"
                      style={{ color: 'var(--warning)' }}
                    >
                      Há parcela de preparação marcada como {SETUP_INFORMATIVE_LABEL}: ela existe no
                      cadastro, mas a modalidade da etapa não a cobra, então não entra no custo.
                    </p>
                  ) : null}
                </div>

                <div id="cost-stages" style={{ marginTop: '24px' }}>
                  <h4 style={{ marginBottom: '8px' }}>Composição por etapa</h4>
                  <DataGrid
                    data={result.stages}
                    columns={stageColumns}
                    rowKey={(row) => String(row.id)}
                    showToolbar={false}
                    paginate={result.stages.length > 10}
                    initialPageSize={10}
                    emptyMessage="A versão não possui etapas no roteiro."
                  />
                </div>

                <div id="cost-materials" style={{ marginTop: '24px' }}>
                  <h4 style={{ marginBottom: '8px' }}>Materiais consumidos</h4>
                  <DataGrid
                    data={materialRows}
                    columns={materialColumns}
                    rowKey={(row) => `${row.stageId}-${row.id}`}
                    showToolbar={false}
                    paginate={materialRows.length > 10}
                    initialPageSize={10}
                    emptyMessage="Nenhum material consumido nas etapas desta versão."
                  />
                </div>

                <div id="cost-resources" style={{ marginTop: '24px' }}>
                  <h4 style={{ marginBottom: '8px' }}>Recursos e tempo</h4>
                  <DataGrid
                    data={resourceRows}
                    columns={resourceColumns}
                    rowKey={(row) => `${row.stageId}-${row.id}`}
                    showToolbar={false}
                    paginate={resourceRows.length > 10}
                    initialPageSize={10}
                    emptyMessage="Nenhum recurso vinculado às etapas desta versão."
                  />
                </div>

                <p
                  className="form-hint"
                  id="cost-calculated-at"
                  style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <CheckCircleIcon
                    aria-hidden="true"
                    style={{ width: 14, height: 14, color: 'var(--success)' }}
                  />
                  Custo calculado sobre a versão v{result.version} ({result.status_label}) em{' '}
                  {instantLabel(result.calculated_at)}. Estimativa derivada dos cadastros — não é
                  preço de venda.
                </p>
              </>
            ) : null}

            {!result && !errorMessage && !validationMessage ? (
              <p
                className="form-hint"
                id="cost-idle"
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <ExclamationTriangleIcon aria-hidden="true" style={{ width: 14, height: 14 }} />
                Informe a quantidade e clique em Calcular custo para ver a estimativa.
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

