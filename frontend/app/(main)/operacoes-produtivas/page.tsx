'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  EyeIcon,
  MagnifyingGlassIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import IconActionButton from '@/components/ui/IconActionButton';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import { useAuth } from '@/hooks/useAuth';
import { materialUnitLabel } from '@/services/materialService';
import {
  PRODUCTIVE_STATUS_OPTIONS,
  emptyOperationFormOptions,
  emptyProductiveAbilities,
  emptyProductiveListMeta,
  formatMinutes,
  formatQuantity,
  formatUnitCost,
  processOptionLabel,
  productiveOperationService,
  productiveStatusLabel,
  type ProductiveAbilities,
  type ProductiveOperation,
  type ProductiveOperationFormOptions,
  type ProductiveProcessStatus,
} from '@/services/productiveProcessService';
import type { MenuItem } from '@/types/menu';
import OperationForm from './OperationForm';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/** O módulo libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasProductiveModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'productive'
      || item.slug === 'productive.operations'
      || item.route === '/operacoes-produtivas';

    return matchesCurrentItem || hasProductiveModuleAccess(item.children || []);
  });

const linksSummary = (resources: number, materials: number): string => {
  const parts: string[] = [];

  parts.push(resources === 1 ? '1 recurso' : `${resources} recursos`);
  parts.push(materials === 1 ? '1 material' : `${materials} materiais`);

  return parts.join(' · ');
};

export default function OperacoesProdutivasPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb="Recursos produtivos / Operações e acabamentos"
          title="Operações e acabamentos"
        />
      }
    >
      <OperacoesProdutivasContent />
    </Suspense>
  );
}

function OperacoesProdutivasContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const processIdParam = searchParams.get('process_id');
  const { menu, company, user } = useAuth();

  const [operations, setOperations] = useState<ProductiveOperation[]>([]);
  const [options, setOptions] = useState<ProductiveOperationFormOptions>(
    emptyOperationFormOptions(),
  );
  const [meta, setMeta] = useState(emptyProductiveListMeta());
  const [permissions, setPermissions] = useState<ProductiveAbilities>(emptyProductiveAbilities());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductiveProcessStatus | ''>('');
  const [processFilter, setProcessFilter] = useState<number | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [editingOperation, setEditingOperation] = useState<ProductiveOperation | null>(null);
  const [detailOperation, setDetailOperation] = useState<ProductiveOperation | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ProductiveOperation | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!processIdParam) return;

    const parsed = Number(processIdParam);

    if (Number.isFinite(parsed) && parsed > 0) {
      setProcessFilter(parsed);
    }
  }, [processIdParam]);

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasProductiveModuleAccess(menu);

    try {
      const nextPermissions = await productiveOperationService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyProductiveAbilities(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(
        menuGrantsAccess
          ? { ...emptyProductiveAbilities(), view: true }
          : emptyProductiveAbilities(),
      );
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões das operações produtivas.',
      );
    }
  }, [menu]);

  useEffect(() => {
    void loadPermissions();
  }, [loadPermissions, company?.company_id, user?.group_id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, processFilter, perPage]);

  const loadOptions = useCallback(async () => {
    try {
      const nextOptions = await productiveOperationService.options();
      setOptions(nextOptions);
    } catch {
      setOptions(emptyOperationFormOptions());
    }
  }, []);

  useEffect(() => {
    if (!permissions.view) return;

    void loadOptions();
  }, [loadOptions, permissions.view]);

  const loadOperations = useCallback(
    async (showFullLoading: boolean) => {
      if (!permissions.view) {
        setIsLoading(false);
        return;
      }

      try {
        if (showFullLoading) {
          setIsLoading(true);
        } else {
          setIsRefreshing(true);
        }

        setListError(null);

        const result = await productiveOperationService.list({
          search,
          status: statusFilter,
          process_id: processFilter,
          sort: 'sequence',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setOperations(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setOperations([]);
        setMeta(emptyProductiveListMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de operações produtivas.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, perPage, permissions.view, processFilter, search, statusFilter],
  );

  useEffect(() => {
    void loadOperations(true);
  }, [loadOperations]);


  const openCreateForm = () => {
    setEditingOperation(null);
    setIsFormOpen(true);
  };

  const openEditForm = (operation: ProductiveOperation) => {
    setEditingOperation(operation);
    setIsFormOpen(true);
  };

  /**
   * Fechar sem salvar descarta apenas o formulário: a lista e as opções
   * continuam como estavam (SPEC GRAF-UX-03-F4 / CA-UX-15).
   */
  const closeForm = () => {
    setIsFormOpen(false);
    setEditingOperation(null);
  };

  const handleOperationSaved = async (
    saved: ProductiveOperation,
    mode: 'create' | 'update',
  ) => {
    setSuccessMessage(
      mode === 'create'
        ? `Operação "${saved.name}" cadastrada com sucesso.`
        : `Operação "${saved.name}" atualizada com sucesso.`,
    );

    await loadOperations(false);
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: ProductiveProcessStatus =
      statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await productiveOperationService.updateStatus(statusTarget.id, nextStatus);

      setSuccessMessage(
        nextStatus === 'active'
          ? `Operação "${updated.name}" reativada com sucesso.`
          : `Operação "${updated.name}" inativada com sucesso. Os vínculos com recursos e materiais são preservados.`,
      );
      setStatusTarget(null);

      await loadOperations(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao alterar o status da operação produtiva.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  /**
   * Seletores usam apenas itens ativos, mas mantêm os vínculos atuais da
   * operação editada para não perder referências inativadas.
   */
  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;

  const columns = useMemo<Array<DataGridColumn<ProductiveOperation>>>(
    () => [
      {
        key: 'name',
        header: 'Operação produtiva',
        width: '24%',
        render: (operation) => (
          <div>
            <strong>{operation.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {operation.code}
              {operation.description ? ` · ${operation.description}` : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'process_name',
        header: 'Processo',
        width: '18%',
        render: (operation) => operation.process_name || '-',
      },
      {
        key: 'sequence',
        header: 'Ordem',
        width: '7%',
        align: 'center',
        render: (operation) => operation.sequence,
      },
      {
        key: 'setup_time_minutes',
        header: 'Preparação',
        width: '10%',
        align: 'right',
        render: (operation) => formatMinutes(operation.setup_time_minutes),
      },
      {
        key: 'run_time_minutes',
        header: 'Execução',
        width: '10%',
        align: 'right',
        render: (operation) => formatMinutes(operation.run_time_minutes),
      },
      {
        key: 'links',
        header: 'Vínculos',
        width: '13%',
        render: (operation) =>
          linksSummary(operation.resources_count, operation.materials_count),
      },
      {
        key: 'status',
        header: 'Status',
        width: '8%',
        render: (operation) => (
          <span
            className={`badge ${operation.status === 'active' ? 'badge-active' : 'badge-inactive'}`}
          >
            {productiveStatusLabel(operation.status)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '10%',
        align: 'right',
        render: (operation) => (
          <div className="table-actions">
            <IconActionButton
              tooltip="Detalhes da operação"
              aria-label={`Detalhes da operação ${operation.name}`}
              onClick={() => setDetailOperation(operation)}
            >
              <EyeIcon className="bi" />
            </IconActionButton>

            {canUpdate ? (
              <IconActionButton
                tooltip="Editar operação produtiva"
                aria-label={`Editar operação produtiva ${operation.name}`}
                onClick={() => openEditForm(operation)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={operation.status === 'active' ? 'Inativar operação' : 'Reativar operação'}
                aria-label={`${operation.status === 'active' ? 'Inativar' : 'Reativar'} operação ${operation.name}`}
                onClick={() => setStatusTarget(operation)}
              >
                {operation.status === 'active' ? (
                  <NoSymbolIcon className="bi" />
                ) : (
                  <CheckCircleIcon className="bi" />
                )}
              </IconActionButton>
            ) : null}
          </div>
        ),
      },
    ],
    [canUpdate],
  );

  if (isLoading) {
    return (
      <PageSkeleton
        breadcrumb="Recursos produtivos / Operações e acabamentos"
        title="Operações e acabamentos"
      />
    );
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }


  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Recursos produtivos / Operações e acabamentos"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Operações e acabamentos</h1>
          <p>
            Detalhamento operacional de cada processo produtivo, com tempos de preparação e
            execução e os vínculos com recursos produtivos e materiais.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Operações e acabamentos" />

          {canCreate ? (
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              <PlusIcon className="bi" /> Nova operação
            </button>
          ) : null}
        </div>
      </div>

      {pageError ? <div className="alert alert-danger">{pageError}</div> : null}
      {listError ? <div className="alert alert-danger">{listError}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

      <div className="table-card">
        <div className="table-toolbar">
          <div className="search-box">
            <MagnifyingGlassIcon className="bi" aria-hidden="true" />
            <input
              type="text"
              placeholder="Buscar por código, nome ou descrição..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar operações produtivas"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={processFilter === '' ? '' : String(processFilter)}
              onChange={(event) =>
                setProcessFilter(event.target.value === '' ? '' : Number(event.target.value))
              }
              aria-label="Filtrar por processo"
            >
              <option value="">Processo</option>
              {options.processes.map((option) => (
                <option key={option.id} value={option.id}>
                  {processOptionLabel(option)}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as ProductiveProcessStatus | '')
              }
              aria-label="Filtrar por status"
            >
              <option value="">Status</option>
              {PRODUCTIVE_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadOperations(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={operations}
          columns={columns}
          rowKey={(operation) => String(operation.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhuma operação produtiva encontrada com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação das operações produtivas">
            <button
              type="button"
              className="page-btn"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={meta.current_page <= 1}
              aria-label="Página anterior"
            >
              Anterior
            </button>

            <span className="page-indicator" aria-live="polite">
              Página {meta.current_page} de {Math.max(1, meta.last_page)}
            </span>

            <button
              type="button"
              className="page-btn"
              onClick={() =>
                setPage((current) => Math.min(Math.max(1, meta.last_page), current + 1))
              }
              disabled={meta.current_page >= meta.last_page}
              aria-label="Próxima página"
            >
              Próxima
            </button>

            <select
              className="form-select"
              value={String(perPage)}
              onChange={(event) => setPerPage(Number(event.target.value))}
              aria-label="Itens por página"
            >
              {PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option} / página
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>


      <OperationForm
        open={isFormOpen}
        operation={editingOperation}
        defaultProcessId={processFilter === '' ? null : processFilter}
        options={options}
        onClose={closeForm}
        onSaved={handleOperationSaved}
      />



      {detailOperation ? (
        <div className="modal-backdrop show" onClick={() => setDetailOperation(null)}>
          <div className="modal modal-lg" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {detailOperation.name} · {detailOperation.code}
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setDetailOperation(null)}
                aria-label="Fechar"
              >
                <XMarkIcon className="bi" />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <span className="form-label">Processo</span>
                  <strong>{detailOperation.process_name || '-'}</strong>
                </div>

                <div className="form-group">
                  <span className="form-label">Ordem</span>
                  <strong>{detailOperation.sequence}</strong>
                </div>

                <div className="form-group">
                  <span className="form-label">Tempo de preparação</span>
                  <strong>{formatMinutes(detailOperation.setup_time_minutes)}</strong>
                </div>

                <div className="form-group">
                  <span className="form-label">Tempo de execução</span>
                  <strong>{formatMinutes(detailOperation.run_time_minutes)}</strong>
                </div>

                <div className="form-group">
                  <span className="form-label">Status</span>
                  <span
                    className={`badge ${
                      detailOperation.status === 'active' ? 'badge-active' : 'badge-inactive'
                    }`}
                  >
                    {productiveStatusLabel(detailOperation.status)}
                  </span>
                </div>

                {detailOperation.description ? (
                  <div className="form-group full-width">
                    <span className="form-label">Descrição</span>
                    <span>{detailOperation.description}</span>
                  </div>
                ) : null}
              </div>


              <div className="form-section-soft" style={{ marginTop: '16px' }}>
                <h4 style={{ marginTop: 0 }}>Recursos produtivos vinculados</h4>

                {detailOperation.resources.length === 0 ? (
                  <p className="form-hint">Nenhum recurso vinculado a esta operação.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {detailOperation.resources.map((link) => (
                      <div
                        key={`detail-resource-${link.id}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          borderBottom: '1px solid var(--border-subtle)',
                          paddingBottom: '6px',
                        }}
                      >
                        <div>
                          <strong>
                            {link.code ? `${link.code} · ${link.name ?? ''}` : link.name || '-'}
                          </strong>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                            {link.type_label || 'Recurso produtivo'}
                            {link.is_primary ? ' · recurso principal' : ''}
                            {link.is_active ? '' : ' · inativo'}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', fontSize: '0.875rem' }}>
                          <div>Qtd.: {formatQuantity(link.quantity)}</div>
                          <div style={{ color: 'var(--text-secondary)' }}>
                            Custo/h: {formatUnitCost(link.hourly_cost)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-section-soft" style={{ marginTop: '16px' }}>
                <h4 style={{ marginTop: 0 }}>Materiais vinculados</h4>

                {detailOperation.materials.length === 0 ? (
                  <p className="form-hint">Nenhum material vinculado a esta operação.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {detailOperation.materials.map((link) => (
                      <div
                        key={`detail-material-${link.id}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          borderBottom: '1px solid var(--border-subtle)',
                          paddingBottom: '6px',
                        }}
                      >
                        <div>
                          <strong>
                            {link.code ? `${link.code} · ${link.name ?? ''}` : link.name || '-'}
                          </strong>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                            {link.unit ? materialUnitLabel(link.unit) : 'Unidade do material'}
                            {link.is_active ? '' : ' · inativo'}
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', fontSize: '0.875rem' }}>
                          <div>Qtd.: {formatQuantity(link.quantity)}</div>
                          <div style={{ color: 'var(--text-secondary)' }}>
                            Custo ref.: {formatUnitCost(link.reference_cost)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDetailOperation(null)}
              >
                Fechar
              </button>

              {canUpdate ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const operation = detailOperation;
                    setDetailOperation(null);
                    openEditForm(operation);
                  }}
                >
                  Editar operação
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}


      {statusTarget ? (
        <AlertDialog
          type="warning"
          title={statusTarget.status === 'active' ? 'Inativar operação' : 'Reativar operação'}
          message={
            statusTarget.status === 'active'
              ? `A operação "${statusTarget.name}" ficará inativa. Os vínculos com recursos produtivos e materiais são preservados, mas a operação deixa de compor o cálculo de custo e capacidade.`
              : `A operação "${statusTarget.name}" voltará a ficar ativa no processo ${statusTarget.process_name ?? ''}.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}

