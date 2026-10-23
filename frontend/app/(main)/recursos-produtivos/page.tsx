'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import DataGrid, { type DataGridColumn } from '@/components/ui/DataGrid';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import IconActionButton from '@/components/ui/IconActionButton';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import { useAuth } from '@/hooks/useAuth';
import {
  CAPACITY_UNIT_OPTIONS,
  PRODUCTIVE_RESOURCE_TYPE_OPTIONS,
  emptyProductiveResourceAbilities,
  emptyProductiveResourceMeta,
  formatHourlyCost,
  formatResourceDate,
  formatSpeed,
  productiveResourceService,
  type CapacityUnit,
  type ProductiveResource,
  type ProductiveResourceAbilities,
  type ProductiveResourceStatus,
  type ProductiveResourceType,
} from '@/services/productiveResourceService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

/** O módulo libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasProductiveModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'productive'
      || item.slug === 'productive.resources'
      || item.route === '/recursos-produtivos';

    return matchesCurrentItem || hasProductiveModuleAccess(item.children || []);
  });

const historySummary = (resource: ProductiveResource): string => {
  if (resource.cost_history_count === null) return '-';
  if (resource.cost_history_count === 0) return 'Sem histórico';
  if (resource.cost_history_count === 1) return '1 registro';

  return `${resource.cost_history_count} registros`;
};

const capacitySummary = (resource: ProductiveResource): string => formatSpeed(resource);

const manufacturerSummary = (resource: ProductiveResource): string => {
  const parts = [resource.manufacturer, resource.model].filter(
    (part): part is string => Boolean(part && part.trim()),
  );

  return parts.length > 0 ? parts.join(' · ') : '-';
};

export default function RecursosProdutivosPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb="Recursos produtivos / Máquinas e equipamentos"
          title="Máquinas e equipamentos"
        />
      }
    >
      <RecursosProdutivosListPage />
    </Suspense>
  );
}

function RecursosProdutivosListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const flashStatus = searchParams.get('status');
  const { user, menu, company } = useAuth();

  const [resources, setResources] = useState<ProductiveResource[]>([]);
  const [meta, setMeta] = useState(emptyProductiveResourceMeta());
  const [permissions, setPermissions] = useState<ProductiveResourceAbilities>(
    emptyProductiveResourceAbilities(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductiveResourceStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<ProductiveResourceType | ''>('');
  const [capacityUnitFilter, setCapacityUnitFilter] = useState<CapacityUnit | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [statusTarget, setStatusTarget] = useState<ProductiveResource | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasProductiveModuleAccess(menu);

    try {
      const nextPermissions = await productiveResourceService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyProductiveResourceAbilities(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(
        menuGrantsAccess
          ? { ...emptyProductiveResourceAbilities(), view: true }
          : emptyProductiveResourceAbilities(),
      );
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões de recursos produtivos.',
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
  }, [search, statusFilter, typeFilter, capacityUnitFilter, perPage]);

  const loadResources = useCallback(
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

        const result = await productiveResourceService.list({
          search,
          status: statusFilter,
          type: typeFilter,
          capacity_unit: capacityUnitFilter,
          sort: 'name',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setResources(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setResources([]);
        setMeta(emptyProductiveResourceMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de recursos produtivos.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [
      capacityUnitFilter,
      page,
      perPage,
      permissions.view,
      search,
      statusFilter,
      typeFilter,
    ],
  );

  useEffect(() => {
    void loadResources(true);
  }, [loadResources]);

  useEffect(() => {
    if (flashStatus === 'created') {
      setSuccessMessage('Recurso produtivo cadastrado com sucesso.');
      router.replace('/recursos-produtivos');
    } else if (flashStatus === 'updated') {
      setSuccessMessage('Recurso produtivo atualizado com sucesso.');
      router.replace('/recursos-produtivos');
    }
  }, [flashStatus, router]);

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: ProductiveResourceStatus =
      statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await productiveResourceService.updateStatus(statusTarget.id, nextStatus);

      setSuccessMessage(
        nextStatus === 'active'
          ? `Recurso produtivo "${updated.name}" reativado com sucesso.`
          : `Recurso produtivo "${updated.name}" inativado com sucesso. O histórico de custo é preservado.`,
      );
      setStatusTarget(null);

      await loadResources(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao alterar o status do recurso produtivo.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;

  const columns = useMemo<Array<DataGridColumn<ProductiveResource>>>(
    () => [
      {
        key: 'name',
        header: 'Recurso produtivo',
        width: '13%',
        render: (resource) => (
          <div>
            <strong>{resource.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {resource.code}
            </div>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Tipo',
        width: '8.8%',
        render: (resource) => resource.type_label,
      },
      {
        key: 'manufacturer',
        header: 'Fabricante / modelo',
        width: '12.9%',
        render: (resource) => manufacturerSummary(resource),
      },
      {
        key: 'capacity_per_hour',
        header: 'Capacidade',
        width: '9.2%',
        render: (resource) => (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
            <span>{capacitySummary(resource)}</span>
            {resource.capacity_review_required ? (
              <span
                className="badge badge-suspended"
                title="Unidade de capacidade legada — revisar cadastro"
              >
                Revisar
              </span>
            ) : null}
          </div>
        ),
      },
      {
        key: 'hourly_cost',
        header: 'Custo hora-máquina',
        width: '13.3%',
        align: 'right',
        render: (resource) => <span>{formatHourlyCost(resource.hourly_cost)}</span>,
      },
      {
        key: 'cost_updated_at',
        header: 'Vigência do custo',
        width: '11.7%',
        render: (resource) => formatResourceDate(resource.cost_updated_at),
      },
      {
        key: 'cost_history_count',
        header: 'Histórico',
        width: '8.8%',
        render: (resource) => historySummary(resource),
      },
      {
        key: 'status',
        header: 'Status',
        width: '6.8%',
        render: (resource) => (
          <span
            className={`badge ${resource.status === 'active' ? 'badge-active' : 'badge-inactive'}`}
          >
            {resource.status_label}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '15.5%',
        align: 'right',
        render: (resource) => (
          <div className="table-actions">
            <IconActionButton
              tooltip="Histórico de custo"
              aria-label={`Ver histórico de custo de ${resource.name}`}
              onClick={() => router.push(`/recursos-produtivos/${resource.id}/custos`)}
            >
              <ClockIcon className="bi" />
            </IconActionButton>

            {canUpdate ? (
              <IconActionButton
                tooltip="Editar recurso produtivo"
                aria-label={`Editar recurso produtivo ${resource.name}`}
                onClick={() => router.push(`/recursos-produtivos/${resource.id}`)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={
                  resource.status === 'active'
                    ? 'Inativar recurso produtivo'
                    : 'Reativar recurso produtivo'
                }
                aria-label={`${resource.status === 'active' ? 'Inativar' : 'Reativar'} recurso produtivo ${resource.name}`}
                onClick={() => setStatusTarget(resource)}
              >
                {resource.status === 'active' ? (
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
        breadcrumb="Recursos produtivos / Máquinas e equipamentos"
        title="Máquinas e equipamentos"
      />
    );
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }


  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Recursos produtivos / Máquinas e equipamentos"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Máquinas e equipamentos</h1>
          <p>
            Cadastro central dos recursos produtivos da gráfica, com capacidade nominal e custo
            hora-máquina versionado por empresa.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Máquinas e equipamentos" />

          {canCreate ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => router.push('/recursos-produtivos/novo')}
            >
              <PlusIcon className="bi" /> Novo recurso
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
              placeholder="Buscar por nome, código, fabricante ou modelo..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar recursos produtivos"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={typeFilter}
              onChange={(event) =>
                setTypeFilter(event.target.value as ProductiveResourceType | '')
              }
              aria-label="Filtrar por tipo"
            >
              <option value="">Tipo</option>
              {PRODUCTIVE_RESOURCE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={capacityUnitFilter}
              onChange={(event) => setCapacityUnitFilter(event.target.value as CapacityUnit | '')}
              aria-label="Filtrar por unidade de capacidade"
            >
              <option value="">Unidade de capacidade</option>
              {CAPACITY_UNIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as ProductiveResourceStatus | '')
              }
              aria-label="Filtrar por status"
            >
              <option value="">Status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadResources(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>


        <DataGrid
          data={resources}
          columns={columns}
          rowKey={(resource) => String(resource.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhum recurso produtivo encontrado com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação dos recursos produtivos">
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

      {statusTarget ? (
        <AlertDialog
          type="warning"
          title={
            statusTarget.status === 'active'
              ? 'Inativar recurso produtivo'
              : 'Reativar recurso produtivo'
          }
          message={
            statusTarget.status === 'active'
              ? `O recurso produtivo "${statusTarget.name}" ficará inativo e deixará de aparecer nas opções padrão. O histórico de custo é mantido integralmente.`
              : `O recurso produtivo "${statusTarget.name}" voltará a ficar ativo para uso nos processos produtivos.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}

