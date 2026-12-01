'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalculatorIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import type { ConfigurableItem, ItemConfiguration } from '@/lib/itemConfiguration';
import {
  PREVIEW_ACTION_BUSY_LABEL,
  PREVIEW_ACTION_HINT,
  PREVIEW_ACTION_LABEL,
  PREVIEW_BLOCKED_NOTE,
  PREVIEW_CARD_TITLE,
  PREVIEW_NO_PRICE_NOTE,
  PREVIEW_NOT_SALE_PRICE_NOTE,
  PREVIEW_READ_ONLY_NOTE,
  PREVIEW_STALE_LABEL,
  PREVIEW_STALE_NOTE,
  PREVIEW_TECHNICAL_DETAILS_LABEL,
  defaultPreviewQuantity,
  describePreviewError,
  formatPreviewInstant,
  formatPreviewMoney,
  formatPreviewQuantity,
  previewAppliedRuleLabel,
  previewHighlightRows,
  previewHighlightSummary,
  previewIsStale,
  previewMeasuresLabel,
  previewQuantityFromInput,
  previewQuantityWithUnit,
  previewSubstitutionLabel,
  previewTotalRows,
  type ItemCostPreview,
  type PreviewErrorInfo,
  type PreviewStage,
} from '@/lib/itemConfigurationPreview';
import itemConfigurationService from '@/services/itemConfigurationService';

type ItemConfigurationPreviewPanelProps = {
  /** Configuração aberta — a versão pinada vem dela (`D-B1-09`). */
  configuration: ItemConfiguration | null;
  /** Item de `CB1-E02`: só para o nome exibido. */
  item: ConfigurableItem | null;
  /**
   * `commercial.configurations,update`: a rota de prévia roda o motor para quem
   * já pode alterar a configuração (§5.2). Sem isso o botão não é oferecido —
   * o `403` do middleware não é provocado de propósito.
   */
  canPreview: boolean;
  /**
   * W2 (`GRAF-UX-COM-B1-IMP-02`): chave do estado atual do preenchimento. Quando
   * ela difere da chave gravada no momento da consulta, o resultado já não
   * corresponde ao formulário e o painel anuncia **resultado anterior** — sem
   * refazer a conta. Vazio = a tela não acompanha o formulário (sem marcação).
   */
  contextKey?: string;
};

/**
 * SPEC GRAF-COM-B1-F7-H3 — `CB1-E07`: **prévia de custo** do item comercial.
 *
 * O painel é um espelho do envelope de `POST /commercial/configurations/{id}/preview`
 * (§5.4). Não há conta aqui: nenhum total é somado, nenhuma regra é reavaliada,
 * nenhum bloqueio é reinterpretado e nenhum valor é arredondado além da
 * formatação de apresentação.
 *
 * Três decisões que valem registro:
 * 1. **sem preço** — só o que é custo é renderizado (§7.3). `price`, `margin` e
 *    `discount` sequer existem no tipo, e `readCostPreview` descarta chave
 *    desconhecida: um campo novo no corpo não aparece na tela por acidente;
 * 2. **bloqueio é causa, não resumo** (`T-HM-03`) — o `422 cost.blocked` mostra
 *    `code`, `message` e o caminho **como o motor enviou**, sem tradução;
 * 3. **nada é gravado** — `preview` é `read-only` (§5.4): o botão não altera a
 *    configuração, não cria snapshot e não muda a versão pinada.
 *
 * A quantidade inicial é o **lote base** da versão pinada, a mesma default da
 * cópia no servidor (§5.2) — nunca um número escolhido pela tela.
 */
export default function ItemConfigurationPreviewPanel({
  configuration,
  item,
  canPreview,
  contextKey = '',
}: ItemConfigurationPreviewPanelProps) {
  const configurationId = configuration?.id ?? null;
  const pinnedSheet = configuration?.technical_sheet ?? item?.technical_sheet ?? null;
  const baseQuantity = defaultPreviewQuantity(configuration);

  const [quantityInput, setQuantityInput] = useState(baseQuantity);
  const [preview, setPreview] = useState<ItemCostPreview | null>(null);
  const [error, setError] = useState<PreviewErrorInfo | null>(null);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  /**
   * Contexto do preenchimento **no instante da consulta** — a peça que permite
   * dizer "resultado anterior" sem que a tela recalcule nada (§2.3).
   */
  const [calculatedContextKey, setCalculatedContextKey] = useState<string | null>(null);

  /**
   * Trocar de configuração invalida o resultado anterior: um custo de A exibido
   * sobre B seria pior do que nenhum custo. O mesmo vale para o erro.
   */
  useEffect(() => {
    setQuantityInput(baseQuantity);
    setPreview(null);
    setError(null);
    setValidationMessage(null);
    setIsCalculating(false);
    setCalculatedContextKey(null);
  }, [configurationId, baseQuantity]);

  const handleCalculate = useCallback(async () => {
    if (configurationId === null) return;

    const parsed = previewQuantityFromInput(quantityInput);

    if (parsed.error !== null || parsed.value === null) {
      setValidationMessage(parsed.error);
      setPreview(null);
      setError(null);
      return;
    }

    setValidationMessage(null);
    setError(null);
    setIsCalculating(true);
    // A consulta é nomeada pelo contexto em que foi pedida: se o formulário
    // mudar durante a requisição, o resultado já nasce marcado como anterior.
    setCalculatedContextKey(contextKey);

    try {
      const result = await itemConfigurationService.previewItemCost(configurationId, parsed.value);

      setPreview(result);
    } catch (requestError) {
      // `422 cost.blocked` e `409 version.not_active` chegam **como erro** e são
      // exibidos com o código do servidor: converter em sucesso esconderia a
      // causa (`P-B1-03`).
      setPreview(null);
      setError(describePreviewError(requestError));
    } finally {
      setIsCalculating(false);
    }
  }, [configurationId, contextKey, quantityInput]);

  const handleClear = useCallback(() => {
    setPreview(null);
    setError(null);
    setValidationMessage(null);
    setCalculatedContextKey(null);
  }, []);

  const stageColumns: Array<DataGridColumn<PreviewStage>> = useMemo(
    () => [
      {
        key: 'stage',
        header: 'Etapa',
        width: '30%',
        render: (row) => (
          <span>
            <strong>{row.sequence ?? '—'}</strong>
            {row.label ? ` · ${row.label}` : ''}
          </span>
        ),
      },
      {
        key: 'materials',
        header: 'Materiais (R$)',
        width: '14%',
        align: 'right',
        render: (row) => formatPreviewMoney(row.materials_cost),
      },
      {
        key: 'time',
        header: 'Tempo (R$)',
        width: '14%',
        align: 'right',
        render: (row) => formatPreviewMoney(row.time_cost),
      },
      {
        key: 'setup',
        header: 'Preparação (R$)',
        width: '14%',
        align: 'right',
        render: (row) => formatPreviewMoney(row.setup_cost),
      },
      {
        key: 'outsourced',
        header: 'Terceirizado (R$)',
        width: '14%',
        align: 'right',
        render: (row) => formatPreviewMoney(row.outsourced_cost),
      },
      {
        key: 'total',
        header: 'Total (R$)',
        width: '14%',
        align: 'right',
        render: (row) => <strong>{formatPreviewMoney(row.total)}</strong>,
      },
    ],
    [],
  );

  if (configuration === null) return null;

  const result = preview?.result ?? null;
  /**
   * Rótulo da unidade base: **só** o que o servidor rotulou. A versão pinada
   * guarda apenas o **código** (`thousand`), e transformá-lo em texto na tela
   * seria inventar vocabulário — antes da primeira prévia o campo anuncia
   * `unidade base` e, depois da resposta, passa a mostrar o rótulo do motor
   * (`Milheiro`). Defeito `F7-H3-D1` apontado pela homologação em DEV.
   */
  const unitLabel = result?.base_unit_label ?? null;
  const blockers = error?.blockers ?? preview?.blockers ?? [];
  const totalRows = result ? previewTotalRows(result.totals) : [];
  const appliedRules = preview?.composition?.applied_rules ?? [];
  const substitutions = preview?.composition?.substitutions ?? [];
  const measures = preview?.composition?.measures ?? null;
  /** §2.3: o resultado guardado deixou de corresponder ao preenchimento atual. */
  const stale = contextKey !== '' && previewIsStale(calculatedContextKey, contextKey);
  const highlightRows = result ? previewHighlightRows(result.totals) : [];
  const highlightSummary = result ? previewHighlightSummary(result) : null;

  return (
    <div className="form-card" id="configuration-cost-preview" style={{ marginBottom: '16px' }}>
      <div className="form-card-header">
        <div>
          <h3>{PREVIEW_CARD_TITLE}</h3>
          <p>{PREVIEW_READ_ONLY_NOTE}</p>
        </div>
        {pinnedSheet?.version_label ? (
          <span className="badge badge-active">{pinnedSheet.version_label}</span>
        ) : null}
      </div>

      <div className="form-card-body">
        {!canPreview ? (
          <div className="alert alert-info" id="preview-forbidden" style={{ margin: 0 }}>
            A prévia de custo roda o motor para quem já pode alterar a configuração
            (<code>commercial.configurations,update</code>). Seu perfil não tem essa
            habilidade nesta funcionalidade.
          </div>
        ) : (
          <>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="preview-quantity">
                  Quantidade a produzir{unitLabel ? ` (${unitLabel})` : ' (unidade base)'}
                </label>
                <input
                  id="preview-quantity"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  autoComplete="off"
                  value={quantityInput}
                  onChange={(event) => setQuantityInput(event.target.value)}
                />
                <span className="form-hint">
                  Lote base da versão: {formatPreviewQuantity(
                    pinnedSheet?.base_quantity ?? result?.base_quantity ?? null,
                  )}
                  . A preparação é cobrada por lote inteiro iniciado — quem conta é o
                  servidor.
                </span>
                {validationMessage ? (
                  <span className="form-error" id="preview-quantity-error">
                    {validationMessage}
                  </span>
                ) : null}
              </div>

              <div className="form-group" style={{ alignSelf: 'end' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    id="preview-submit"
                    className="btn btn-primary"
                    disabled={isCalculating}
                    onClick={() => void handleCalculate()}
                  >
                    <CalculatorIcon className="bi" aria-hidden="true" />
                    {isCalculating ? PREVIEW_ACTION_BUSY_LABEL : PREVIEW_ACTION_LABEL}
                  </button>

                  {preview !== null || error !== null ? (
                    <button
                      type="button"
                      id="preview-clear"
                      className="btn btn-secondary"
                      onClick={handleClear}
                    >
                      Limpar
                    </button>
                  ) : null}
                </div>
                <span className="form-hint" id="preview-action-hint">
                  {PREVIEW_ACTION_HINT}
                </span>
              </div>
            </div>

            {stale ? (
              <div className="alert alert-warning" id="preview-stale" role="status">
                <div>
                  <strong>{PREVIEW_STALE_LABEL}</strong>
                  <div className="form-hint" style={{ margin: 0 }}>
                    {PREVIEW_STALE_NOTE}
                  </div>
                </div>
              </div>
            ) : null}

            {error !== null ? (
              <div className="alert alert-danger" id="preview-error" role="alert">
                <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <ExclamationTriangleIcon
                    className="bi"
                    aria-hidden="true"
                    style={{ width: 16, height: 16, marginTop: 2, flexShrink: 0 }}
                  />
                  <div>
                    <div>
                      <strong>{error.message}</strong>
                    </div>

                    {error.code !== null ? (
                      <div className="form-hint" style={{ margin: 0 }}>
                        Código do servidor: <code id="preview-error-code">{error.code}</code>
                        {error.status !== null ? ` · HTTP ${error.status}` : ''}
                      </div>
                    ) : null}

                    {error.isVersionNotActive ? (
                      <div className="form-hint" style={{ margin: 0 }}>
                        A versão pinada desta configuração não está mais ativa. Ative a versão ou
                        pine outra na ficha técnica — a prévia não altera a configuração.
                      </div>
                    ) : null}

                    {error.isForbidden ? (
                      <div className="form-hint" style={{ margin: 0 }}>
                        Seu perfil não tem a habilidade de alteração nesta funcionalidade
                        (<code>commercial.configurations</code>).
                      </div>
                    ) : null}

                    {error.isNotFound ? (
                      <div className="form-hint" style={{ margin: 0 }}>
                        A configuração não existe nesta empresa ou foi removida.
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {blockers.length > 0 ? (
              <div id="preview-blockers" style={{ marginTop: '12px' }}>
                <p className="form-hint" style={{ marginTop: 0 }}>
                  {PREVIEW_BLOCKED_NOTE}
                </p>
                <ul
                  aria-label="Pendências do motor de custo"
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  {blockers.map((blocker, index) => (
                    <li
                      key={`${blocker.code}-${blocker.path}-${index}`}
                      id={`preview-blocker-${index}`}
                      style={{
                        display: 'flex',
                        gap: '10px',
                        alignItems: 'flex-start',
                        padding: '10px 12px',
                        border: '1px solid var(--border)',
                        borderRadius: '10px',
                      }}
                    >
                      <ExclamationTriangleIcon
                        className="bi"
                        aria-hidden="true"
                        style={{
                          width: 16,
                          height: 16,
                          color: 'var(--warning)',
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      />
                      <div>
                        <div>
                          <code>{blocker.code}</code>
                        </div>
                        <div>{blocker.message}</div>
                        <div className="form-hint" style={{ margin: 0 }}>
                          {blocker.path !== '' ? (
                            <>
                              Campo: <code>{blocker.path}</code>
                            </>
                          ) : (
                            'Sem caminho informado pelo motor.'
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {preview !== null && result !== null ? (
              <div id="preview-ready" style={{ marginTop: '12px' }}>
                <div className="config-highlight-grid" id="preview-highlights">
                  {highlightRows.map((row) => (
                    <div className="config-highlight-card" key={row.key} id={`preview-highlight-${row.key}`}>
                      <div className="config-highlight-label">{row.label}</div>
                      <div className="config-highlight-value">{row.value}</div>
                      <div className="form-hint" style={{ margin: 0 }}>
                        {row.hint}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="config-total-card" id="preview-total-card">
                  <div>
                    <div className="config-highlight-label">Custo total</div>
                    <div className="config-total-value" id="preview-highlight-total">
                      {highlightSummary?.total ?? '—'}
                    </div>
                    <div className="form-hint" style={{ margin: 0 }}>
                      {previewQuantityWithUnit(result.quantity, result.base_unit_label)} ·{' '}
                      {result.setup_batches ?? '—'} lote(s) de preparação
                    </div>
                  </div>

                  <div>
                    <div className="config-highlight-label">Custo unitário</div>
                    <div className="config-total-value config-total-value-secondary" id="preview-highlight-unit-cost">
                      {highlightSummary?.unitCost ?? '—'}
                    </div>
                    <div className="form-hint" style={{ margin: 0 }}>
                      {highlightSummary?.unitCostBasis ?? 'Custo por unidade base'}
                    </div>
                  </div>
                </div>

                <div className="config-not-sale-price" id="preview-not-sale-price">
                  <strong>{PREVIEW_NOT_SALE_PRICE_NOTE}</strong>
                </div>

                <details className="config-technical-details" id="preview-technical-details">
                  <summary>{PREVIEW_TECHNICAL_DETAILS_LABEL}</summary>

                  <div className="form-grid">
                    <div className="form-group">
                      <span className="form-label">Versão calculada</span>
                      <div>
                        v{result.version ?? '—'} · {result.status_label ?? result.status ?? '—'}
                      </div>
                      <div className="form-hint" id="preview-version-ids">
                        Ficha {result.technical_sheet_id ?? '—'} · versão{' '}
                        {result.technical_sheet_version_id ?? '—'}
                      </div>
                    </div>

                    <div className="form-group">
                      <span className="form-label">Quantidade pedida</span>
                      <div id="preview-result-quantity">
                        {previewQuantityWithUnit(result.quantity, result.base_unit_label)}
                      </div>
                      <div className="form-hint">
                        Lote base:{' '}
                        {previewQuantityWithUnit(result.base_quantity, result.base_unit_label)} ·{' '}
                        {result.setup_batches ?? '—'} lote(s) de preparação
                      </div>
                    </div>

                    <div className="form-group">
                      <span className="form-label">Unidade comercial</span>
                      <div>{result.commercial_unit_label ?? result.commercial_unit ?? '—'}</div>
                      <div className="form-hint">
                        {previewQuantityWithUnit(result.commercial_quantity, null)} · fator{' '}
                        {formatPreviewQuantity(result.commercial_unit_factor)}
                      </div>
                    </div>

                    <div className="form-group">
                      <span className="form-label">Medidas usadas pelo motor</span>
                      <div id="preview-measures">{previewMeasuresLabel(measures)}</div>
                    </div>
                  </div>

                  <h4 style={{ marginBottom: '4px' }}>Totais do servidor</h4>
                  <div className="form-grid" id="preview-totals">
                    {totalRows.map((row) => (
                      <div className="form-group" key={row.key} id={`preview-total-${row.key}`}>
                        <span className="form-label">{row.label}</span>
                        <div>
                          <strong>{row.value}</strong>
                        </div>
                      </div>
                    ))}
                  </div>

                  {result.stages.length > 0 ? (
                    <div id="preview-stages" style={{ marginTop: '12px' }}>
                      <h4 style={{ marginBottom: '4px' }}>Custo por etapa</h4>
                      <DataGrid
                        data={result.stages}
                        columns={stageColumns}
                        rowKey={(row) => `${row.sequence ?? 0}-${row.label ?? ''}`}
                        showToolbar={false}
                        paginate={result.stages.length > 10}
                        initialPageSize={10}
                        emptyMessage="A versão não possui etapas no roteiro."
                      />
                    </div>
                  ) : null}

                  {appliedRules.length > 0 ? (
                    <div id="preview-applied-rules" style={{ marginTop: '12px' }}>
                      <h4 style={{ marginBottom: '4px' }}>Regras de custo aplicadas</h4>
                      <ul style={{ margin: 0, paddingLeft: '20px' }}>
                        {appliedRules.map((rule, index) => (
                          <li key={`${rule.code}-${index}`}>{previewAppliedRuleLabel(rule)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {substitutions.length > 0 ? (
                    <div id="preview-substitutions" style={{ marginTop: '12px' }}>
                      <h4 style={{ marginBottom: '4px' }}>Substituições de material</h4>
                      <ul style={{ margin: 0, paddingLeft: '20px' }}>
                        {substitutions.map((substitution, index) => (
                          <li key={`${substitution.stage_sequence ?? 0}-${index}`}>
                            {previewSubstitutionLabel(substitution)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <p className="form-hint" id="preview-calculated-at">
                    Calculado pelo servidor em {formatPreviewInstant(result.calculated_at)}. Nenhum
                    valor desta prévia foi gravado na configuração.
                  </p>
                </details>
              </div>
            ) : null}

            <p className="form-hint" id="preview-no-price-note" style={{ marginBottom: 0 }}>
              {PREVIEW_NO_PRICE_NOTE}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
