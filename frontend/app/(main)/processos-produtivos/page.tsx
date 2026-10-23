'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  PlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import IconActionButton from '@/components/ui/IconActionButton';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import ProcessForm from './ProcessForm';
import { useAuth } from '@/hooks/useAuth';
import {
  PRODUCTIVE_STATUS_OPTIONS,
  emptyProductiveAbilities,
  emptyProductiveListMeta,
  productiveProcessCategoryService,
  productiveProcessService,
  productiveStatusLabel,
  type ProductiveAbilities,
  type ProductiveProcess,
  type ProductiveProcessCategoryOption,
  type ProductiveProcessStatus,
} from '@/services/productiveProcessService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type ProcessSection = 'processes' | 'categories';

const processSectionTabs: Array<TabsItem<ProcessSection>> = [
  { key: 'processes', label: 'Processos produtivos' },
  { key: 'categories', label: 'Categorias' },
];

/** O módulo libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasProductiveModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'productive'
      || item.slug === 'productive.processes'
      || item.route === '/processos-produtivos'
      || item.route === '/processos-produtivos/categorias';

    return matchesCurrentItem || hasProductiveModuleAccess(item.children || []);
  });

const operationsSummary = (process: ProductiveProcess): string => {
  if (process.operations_count === null) return '-';
  if (process.operations_count === 0) return 'Sem operações';
  if (process.operations_count === 1) return '1 operação';

  return `${process.operations_count} operações`;
};

export default function ProcessosProdutivosPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton breadcrumb="Processos produtivos / Cadastros técnicos" title="Processos produtivos" />
      }
    >
      <ProcessosProdutivosContent />
    </Suspense>
  );
}

function ProcessosProdutivosContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const { menu, company, user } = useAuth();

  const [processes, setProcesses] = useState<ProductiveProcess[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<ProductiveProcessCategoryOption[]>([]);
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
  const [categoryFilter, setCategoryFilter] = useState<number | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [editingProcess, setEditingProcess] = useState<ProductiveProcess | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [statusTarget, setStatusTarget] = useState<ProductiveProcess | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasProductiveModuleAccess(menu);

    try {
      const nextPermissions = await productiveProcessService.permissions();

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
          || 'Falha ao carregar as permissões dos processos produtivos.',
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
  }, [search, statusFilter, categoryFilter, perPage]);

  const loadCategoryOptions = useCallback(async () => {
    try {
      const options = await productiveProcessCategoryService.options();
      setCategoryOptions(options);
    } catch {
      setCategoryOptions([]);
    }
  }, []);

  useEffect(() => {
    if (!permissions.view) return;

    void loadCategoryOptions();
  }, [loadCategoryOptions, permissions.view]);

  const loadProcesses = useCallback(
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

        const result = await productiveProcessService.list({
          search,
          status: statusFilter,
          category_id: categoryFilter,
          sort: 'sequence',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setProcesses(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setProcesses([]);
        setMeta(emptyProductiveListMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de processos produtivos.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [categoryFilter, page, perPage, permissions.view, search, statusFilter],
  );

  useEffect(() => {
    void loadProcesses(true);
  }, [loadProcesses]);



  const openCreateForm = () => {
    setEditingProcess(null);
    setIsFormOpen(true);
  };

  const openEditForm = (process: ProductiveProcess) => {
    setEditingProcess(process);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingProcess(null);
  };

  /**
   * SPEC GRAF-UX-03-F4 (DP-06) - o formulario extraido devolve o registro
   * salvo; a pagina apenas recarrega as listas e informa o resultado.
   */
  const handleProcessSaved = async (
    saved: ProductiveProcess,
    mode: 'create' | 'update',
  ) => {
    setSuccessMessage(
      mode === 'create'
        ? `Processo "${saved.name}" cadastrado com sucesso.`
        : `Processo "${saved.name}" atualizado com sucesso.`,
    );

    await loadCategoryOptions();
    await loadProcesses(false);
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: ProductiveProcessStatus =
      statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await productiveProcessService.updateStatus(statusTarget.id, nextStatus);

      setSuccessMessage(
        nextStatus === 'active'
          ? `Processo "${updated.name}" reativado com sucesso.`
          : `Processo "${updated.name}" inativado com sucesso. As operações vinculadas são preservadas.`,
      );
      setStatusTarget(null);

      await loadProcesses(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao alterar o status do processo produtivo.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;


  const columns = useMemo<Array<DataGridColumn<ProductiveProcess>>>(
    () => [
      {
        key: 'name',
        header: 'Processo produtivo',
        width: '26%',
        render: (process) => (
          <div>
            <strong>{process.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {process.code}
              {process.description ? ` · ${process.description}` : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'category_name',
        header: 'Categoria',
        width: '17%',
        render: (process) => process.category_name || '-',
      },
      {
        key: 'sequence',
        header: 'Ordem',
        width: '8%',
        align: 'center',
        render: (process) => process.sequence,
      },
      {
        key: 'operations_count',
        header: 'Operações',
        width: '14%',
        render: (process) => operationsSummary(process),
      },
      {
        key: 'status',
        header: 'Status',
        width: '10%',
        render: (process) => (
          <span
            className={`badge ${process.status === 'active' ? 'badge-active' : 'badge-inactive'}`}
          >
            {productiveStatusLabel(process.status)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '25%',
        align: 'right',
        render: (process) => (
          <div className="table-actions">
            <IconActionButton
              tooltip="Ver operações do processo"
              aria-label={`Ver operações do processo ${process.name}`}
              onClick={() => router.push(`/operacoes-produtivas?process_id=${process.id}`)}
            >
              <MagnifyingGlassIcon className="bi" />
            </IconActionButton>

            {canUpdate ? (
              <IconActionButton
                tooltip="Editar processo produtivo"
                aria-label={`Editar processo produtivo ${process.name}`}
                onClick={() => openEditForm(process)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={process.status === 'active' ? 'Inativar processo' : 'Reativar processo'}
                aria-label={`${process.status === 'active' ? 'Inativar' : 'Reativar'} processo ${process.name}`}
                onClick={() => setStatusTarget(process)}
              >
                {process.status === 'active' ? (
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
    [canUpdate, router],
  );

  if (isLoading) {
    return (
      <PageSkeleton
        breadcrumb="Processos produtivos / Cadastros técnicos"
        title="Processos produtivos"
      />
    );
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }


  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Processos produtivos / Cadastros técnicos"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Processos produtivos</h1>
          <p>
            Cadastro das etapas produtivas da gráfica, com categoria, ordem de execução e
            operações que descrevem o trabalho em cada etapa.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Processos produtivos" />

          {canCreate ? (
            <button type="button" className="btn btn-primary" onClick={() => void openCreateForm()}>
              <PlusIcon className="bi" /> Novo processo
            </button>
          ) : null}
        </div>
      </div>

      <Tabs<ProcessSection>
        items={processSectionTabs}
        activeKey="processes"
        onChange={(key) => {
          if (key === 'categories') {
            router.push('/processos-produtivos/categorias');
          }
        }}
        ariaLabel="Seções de processos produtivos"
      />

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
              aria-label="Buscar processos produtivos"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={categoryFilter === '' ? '' : String(categoryFilter)}
              onChange={(event) =>
                setCategoryFilter(event.target.value === '' ? '' : Number(event.target.value))
              }
              aria-label="Filtrar por categoria"
            >
              <option value="">Categoria</option>
              {categoryOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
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
              onClick={() => void loadProcesses(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={processes}
          columns={columns}
          rowKey={(process) => String(process.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhum processo produtivo encontrado com os filtros atuais."
        />


        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação dos processos produtivos">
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




      <ProcessForm
        open={isFormOpen}
        process={editingProcess}
        categoryOptions={categoryOptions}
        onClose={closeForm}
        onSaved={handleProcessSaved}
      />

      {statusTarget ? (
        <AlertDialog
          type="warning"
          title={statusTarget.status === 'active' ? 'Inativar processo' : 'Reativar processo'}
          message={
            statusTarget.status === 'active'
              ? `O processo "${statusTarget.name}" ficará inativo. As operações vinculadas são preservadas e o processo deixa de aparecer como disponível para novas etapas.`
              : `O processo "${statusTarget.name}" voltará a ficar ativo para uso no fluxo produtivo.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}

