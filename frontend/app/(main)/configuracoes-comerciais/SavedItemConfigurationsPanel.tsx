'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import {
  CHOICES_EMPTY_LABEL,
  CONTINUE_CONFIGURATION_LABEL,
  NEW_CONFIGURATION_TAB_LABEL,
  SAVED_CONFIGURATIONS_DESCRIPTION,
  SAVED_CONFIGURATIONS_EMPTY,
  SAVED_CONFIGURATIONS_LOADING,
  SAVED_CONFIGURATIONS_TITLE,
  SAVED_CONFIGURATION_SELECT_ACTION,
  SUMMARY_DETAILS_ACTION_LABEL,
  SUMMARY_DETAILS_LOADING,
  configurationChoiceSummary,
  configurationChoicesPreview,
  configurationPinnedSheetLabel,
  configurationStatusBadgeClass,
  configurationStatusLabel,
  describeConfigurationError,
  formatConfigurationArea,
  formatConfigurationDateTime,
  formatConfigurationIdentifier,
  formatConfigurationMeasures,
  pinnedVersionNotice,
  type ItemConfiguration,
} from '@/lib/itemConfiguration';
import itemConfigurationService from '@/services/itemConfigurationService';

// ---------------------------------------------------------------------------
// SPEC GRAF-UX-COM-B1-IMP-01 (W1) — "Configurações salvas"
//
// Uma única responsabilidade: permitir **identificar** o rascunho existente por
// dados reais (identificador, data de criação, medidas, características e versão
// fixada), ver o **resumo** do registro selecionado e **retomar o mesmo
// registro** pela rota individual (`/configuracoes-comerciais/{id}`).
//
// Nada aqui cria, altera ou descarta: as únicas chamadas de rede são de leitura
// — a listagem (`CB1-E06`, carregada pelo `ItemConfigurationWorkspace`) e a
// consulta individual (`CB1-E05`) **sob demanda**, quando o usuário pede os
// detalhes atualizados.
// ---------------------------------------------------------------------------

type SavedItemConfigurationsPanelProps = {
  drafts: ItemConfiguration[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  /** Leva o usuário ao preenchimento de um registro independente. */
  onRequestNewConfiguration: () => void;
};

const RETRY_LABEL = 'Tentar novamente';

export default function SavedItemConfigurationsPanel({
  drafts,
  isLoading,
  error,
  onRetry,
  onRequestNewConfiguration,
}: SavedItemConfigurationsPanelProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<ItemConfiguration | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Seleção que deixou de existir na lista (recarga/alteração) é descartada,
  // para o resumo nunca exibir um registro que a listagem não confirma.
  useEffect(() => {
    if (selectedId === null) {
      return;
    }

    if (!drafts.some((draft) => draft.id === selectedId)) {
      setSelectedId(null);
      setDetail(null);
      setDetailError(null);
      setIsLoadingDetail(false);
    }
  }, [drafts, selectedId]);

  const selected = useMemo(
    () => drafts.find((draft) => draft.id === selectedId) ?? null,
    [drafts, selectedId],
  );

  const handleSelect = useCallback((configurationId: number) => {
    setSelectedId(configurationId);
    // Detalhe de outro registro nunca é reaproveitado.
    setDetail(null);
    setDetailError(null);
    setIsLoadingDetail(false);
  }, []);

  const handleLoadDetails = useCallback(async () => {
    if (selectedId === null || isLoadingDetail) {
      return;
    }

    setDetailError(null);
    setIsLoadingDetail(true);

    try {
      const loaded = await itemConfigurationService.get(selectedId);
      setDetail(loaded);
    } catch (requestError) {
      const info = describeConfigurationError(requestError, 'Falha ao consultar a configuração selecionada.');
      setDetailError(
        info.isNotFound
          ? `A configuração ${formatConfigurationIdentifier(selectedId)} não existe mais ou pertence a outra empresa.`
          : info.message,
      );
    } finally {
      setIsLoadingDetail(false);
    }
  }, [isLoadingDetail, selectedId]);

  const columns = useMemo<Array<DataGridColumn<ItemConfiguration>>>(
    () => [
      {
        key: 'id',
        header: 'Configuração',
        width: '14%',
        render: (draft) => (
          <span>
            <strong>{formatConfigurationIdentifier(draft.id)}</strong>
            {draft.id === selectedId ? <div className="form-hint">selecionada</div> : null}
          </span>
        ),
      },
      {
        key: 'created_at',
        header: 'Criado em',
        width: '18%',
        render: (draft) => formatConfigurationDateTime(draft.created_at),
      },
      {
        key: 'technical_sheet',
        header: 'Ficha técnica fixada',
        width: '16%',
        render: (draft) => configurationPinnedSheetLabel(draft.technical_sheet),
      },
      {
        key: 'measures',
        header: 'Medidas',
        width: '16%',
        render: (draft) => formatConfigurationMeasures(draft),
      },
      {
        key: 'choices',
        header: 'Características',
        width: '24%',
        render: (draft) => {
          const preview = configurationChoicesPreview(draft);

          return <span title={preview.text}>{preview.text}</span>;
        },
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '12%',
        align: 'right',
        render: (draft) => (
          <div className="table-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-label={`${SAVED_CONFIGURATION_SELECT_ACTION} da configuração ${formatConfigurationIdentifier(draft.id)}`}
              onClick={() => handleSelect(draft.id)}
            >
              {SAVED_CONFIGURATION_SELECT_ACTION}
            </button>
          </div>
        ),
      },
    ],
    [handleSelect, selectedId],
  );

  const showList = !isLoading && error === null && drafts.length > 0;
  // O resumo lê a listagem e, quando o usuário pedir, o registro atualizado.
  const source = detail ?? selected;
  const pinnedNotice = source === null ? null : pinnedVersionNotice(source.technical_sheet);
  const measuresMissing = source !== null && source.width_m === null && source.height_m === null;

  return (
    <>
      <div className="form-card">
        <div className="form-card-header">
          <div>
            <h3>
              <ClipboardDocumentListIcon style={{ width: 18, height: 18 }} aria-hidden="true" /> {SAVED_CONFIGURATIONS_TITLE}
            </h3>
            <p>{SAVED_CONFIGURATIONS_DESCRIPTION}</p>
          </div>
        </div>
        <div className="form-card-body">
          {isLoading ? (
            <div className="form-hint" id="saved-configurations-loading" role="status">
              {SAVED_CONFIGURATIONS_LOADING}
            </div>
          ) : null}

          {!isLoading && error !== null ? (
            <>
              <div className="alert alert-danger" id="saved-configurations-error" role="alert">
                <span>{error}</span>
              </div>
              <div className="form-group-actions">
                <button type="button" className="btn btn-secondary" id="saved-configurations-retry" onClick={onRetry}>
                  {RETRY_LABEL}
                </button>
              </div>
            </>
          ) : null}

          {!isLoading && error === null && drafts.length === 0 ? (
            <>
              <div className="alert alert-info" id="saved-configurations-empty">
                <span>{SAVED_CONFIGURATIONS_EMPTY}</span>
              </div>
              <div className="form-group-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  id="saved-configurations-start-new"
                  onClick={onRequestNewConfiguration}
                >
                  {NEW_CONFIGURATION_TAB_LABEL}
                </button>
              </div>
            </>
          ) : null}

          {showList ? (
            <DataGrid
              data={drafts}
              columns={columns}
              rowKey={(draft) => String(draft.id)}
              searchable={false}
              showToolbar={false}
              paginate={false}
              emptyMessage={SAVED_CONFIGURATIONS_EMPTY}
            />
          ) : null}
        </div>
      </div>

      {source !== null ? (
        <div className="form-card" id={`configuration-summary-${source.id}`} style={{ marginTop: '16px' }}>
          <div className="form-card-header">
            <div>
              <h3>Resumo da configuração {formatConfigurationIdentifier(source.id)}</h3>
              <p>
                Dados do registro selecionado. Nada aqui é editável: para mudar o preenchimento, continue por este
                mesmo registro.
              </p>
            </div>
            <span className={configurationStatusBadgeClass(source.status)}>{configurationStatusLabel(source.status)}</span>
          </div>
          <div className="form-card-body">
            {isLoadingDetail ? (
              <div className="alert alert-info" id={`configuration-details-loading-${source.id}`} role="status">
                <span>{SUMMARY_DETAILS_LOADING}</span>
              </div>
            ) : null}

            {detailError !== null ? (
              <>
                <div className="alert alert-danger" id={`configuration-details-error-${source.id}`} role="alert">
                  <span>{detailError}</span>
                </div>
                <div className="form-group-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    id={`configuration-details-retry-${source.id}`}
                    onClick={() => void handleLoadDetails()}
                  >
                    {RETRY_LABEL}
                  </button>
                </div>
              </>
            ) : null}

            {pinnedNotice !== null ? (
              <div className="alert alert-warning" id={`configuration-summary-pinned-${source.id}`}>
                <span>{pinnedNotice}</span>
              </div>
            ) : null}

            <div className="form-grid">
              <div className="form-group">
                <span className="form-label">Configuração</span>
                <div>
                  <strong>{formatConfigurationIdentifier(source.id)}</strong>
                </div>
                <div className="form-hint">Identificador do registro que será retomado.</div>
              </div>

              <div className="form-group">
                <span className="form-label">Criado em</span>
                <div id={`configuration-summary-created-${source.id}`}>{formatConfigurationDateTime(source.created_at)}</div>
                <div className="form-hint">Data de criação gravada pelo servidor.</div>
              </div>

              <div className="form-group">
                <span className="form-label">Medidas informadas</span>
                <div>{formatConfigurationMeasures(source)}</div>
                <div className="form-hint">
                  {measuresMissing
                    ? 'Largura e altura não informadas neste registro.'
                    : 'Largura × altura em metros.'}
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">Área calculada pelo servidor</span>
                <div>{formatConfigurationArea(source.area_m2)}</div>
                <div className="form-hint">
                  {source.area_m2 === null
                    ? 'Sem área calculada: as duas medidas precisam estar informadas.'
                    : 'Valor calculado no backend, não editável nesta tela.'}
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">Ficha técnica fixada</span>
                <div id={`configuration-summary-sheet-${source.id}`}>
                  {configurationPinnedSheetLabel(source.technical_sheet)}
                </div>
                <div className="form-hint">
                  {source.technical_sheet === null
                    ? 'Sem versão fixada neste registro.'
                    : `Situação da versão: ${source.technical_sheet.version_status}.`}
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">Características selecionadas</span>
                {source.choices.length === 0 ? (
                  <div>{CHOICES_EMPTY_LABEL}</div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {source.choices.map((choice) => (
                      <li key={choice.id}>{configurationChoiceSummary(choice)}</li>
                    ))}
                  </ul>
                )}
                <div className="form-hint">
                  {detail === null
                    ? 'Lido da listagem. Use "Ver detalhes atualizados" para confirmar no servidor.'
                    : 'Confirmado pela consulta individual desta configuração.'}
                </div>
              </div>
            </div>

            <div className="form-group-actions">
              <button
                type="button"
                className="btn btn-primary"
                id={`configuration-continue-${source.id}`}
                onClick={() => router.push(`/configuracoes-comerciais/${source.id}`)}
              >
                {CONTINUE_CONFIGURATION_LABEL}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                id={`configuration-details-${source.id}`}
                disabled={isLoadingDetail}
                onClick={() => void handleLoadDetails()}
              >
                {SUMMARY_DETAILS_ACTION_LABEL}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

