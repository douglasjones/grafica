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
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import { useAuth } from '@/hooks/useAuth';
import {
  MATERIAL_TYPE_OPTIONS,
  MATERIAL_UNIT_OPTIONS,
  emptyMaterialMeta,
  emptyMaterialPermissions,
  formatMaterialCost,
  formatMaterialDate,
  materialService,
  materialStatusLabel,
  type Material,
  type MaterialCategory,
  type MaterialPermissions,
  type MaterialStatus,
  type MaterialType,
  type MaterialUnit,
} from '@/services/materialService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type MaterialSection = 'materials' | 'categories';

const materialSectionTabs: Array<TabsItem<MaterialSection>> = [
  { key: 'materials', label: 'Materiais e insumos' },
  { key: 'categories', label: 'Categorias' },
];

/** O módulo libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasProductiveModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'productive'
      || item.slug === 'productive.materials'
      || item.route === '/materiais';

    return matchesCurrentItem || hasProductiveModuleAccess(item.children || []);
  });

const historySummary = (material: Material): string => {
  if (material.cost_history_count === null) return '-';
  if (material.cost_history_count === 0) return 'Sem histórico';
  if (material.cost_history_count === 1) return '1 registro';

  return `${material.cost_history_count} registros`;
};

export default function MateriaisPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb="Recursos produtivos / Materiais e insumos"
          title="Materiais e insumos"
        />
      }
    >
      <MateriaisListPage />
    </Suspense>
  );
}

function MateriaisListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const flashStatus = searchParams.get('status');
  const { user, menu, company } = useAuth();

  const [materials, setMaterials] = useState<Material[]>([]);
  const [categories, setCategories] = useState<MaterialCategory[]>([]);
  const [meta, setMeta] = useState(emptyMaterialMeta());
  const [permissions, setPermissions] = useState<MaterialPermissions>(emptyMaterialPermissions());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MaterialStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<MaterialType | ''>('');
  const [unitFilter, setUnitFilter] = useState<MaterialUnit | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<number | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [statusTarget, setStatusTarget] = useState<Material | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);


  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasProductiveModuleAccess(menu);

    try {
      const nextPermissions = await materialService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyMaterialPermissions(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(
        menuGrantsAccess
          ? { ...emptyMaterialPermissions(), view: true }
          : emptyMaterialPermissions(),
      );
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões de materiais e insumos.',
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
  }, [search, statusFilter, typeFilter, unitFilter, categoryFilter, perPage]);

  const loadCategoryOptions = useCallback(async () => {
    try {
      const options = await materialService.categories();
      setCategories(options);
    } catch {
      // Filtro auxiliar: a falha não deve impedir a listagem principal.
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    if (!permissions.view) return;

    void loadCategoryOptions();
  }, [loadCategoryOptions, permissions.view]);

  const loadMaterials = useCallback(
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

        const result = await materialService.list({
          search,
          status: statusFilter,
          type: typeFilter,
          unit: unitFilter,
          material_category_id: categoryFilter,
          sort: 'name',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setMaterials(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setMaterials([]);
        setMeta(emptyMaterialMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de materiais e insumos.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [
      categoryFilter,
      page,
      perPage,
      permissions.view,
      search,
      statusFilter,
      typeFilter,
      unitFilter,
    ],
  );

  useEffect(() => {
    void loadMaterials(true);
  }, [loadMaterials]);

  useEffect(() => {
    if (flashStatus === 'created') {
      setSuccessMessage('Material cadastrado com sucesso.');
      router.replace('/materiais');
    } else if (flashStatus === 'updated') {
      setSuccessMessage('Material atualizado com sucesso.');
      router.replace('/materiais');
    }
  }, [flashStatus, router]);

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: MaterialStatus = statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await materialService.updateStatus(statusTarget.id, nextStatus);

      setSuccessMessage(
        nextStatus === 'active'
          ? `Material "${updated.name}" reativado com sucesso.`
          : `Material "${updated.name}" inativado com sucesso. O histórico de custo é preservado.`,
      );
      setStatusTarget(null);

      await loadMaterials(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message || err?.message || 'Falha ao alterar o status do material.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;

  const categoriesById = useMemo(() => {
    const map = new Map<number, string>();
    categories.forEach((category) => map.set(category.id, category.name));

    return map;
  }, [categories]);

  const columns = useMemo<Array<DataGridColumn<Material>>>(
    () => [
      {
        key: 'name',
        header: 'Material / insumo',
        width: '14%',
        render: (material) => (
          <div>
            <strong>{material.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {material.code}
            </div>
          </div>
        ),
      },
      {
        key: 'category',
        header: 'Categoria',
        width: '10.8%',
        render: (material) =>
          material.category?.name
          || categoriesById.get(material.material_category_id)
          || '-',
      },
      {
        key: 'type',
        header: 'Tipo',
        width: '11%',
        render: (material) => material.type_label,
      },
      {
        key: 'unit',
        header: 'Unidade',
        width: '8.2%',
        render: (material) => material.unit_label,
      },
      {
        key: 'reference_cost',
        header: 'Custo de referência',
        width: '12.8%',
        align: 'right',
        render: (material) => (
          <span>{formatMaterialCost(material.reference_cost)}</span>
        ),
      },
      {
        key: 'cost_updated_at',
        header: 'Vigência do custo',
        width: '11.7%',
        render: (material) => formatMaterialDate(material.cost_updated_at),
      },
      {
        key: 'cost_history_count',
        header: 'Histórico',
        width: '9%',
        render: (material) => historySummary(material),
      },
      {
        key: 'status',
        header: 'Status',
        width: '7%',
        render: (material) => (
          <span
            className={`badge ${material.status === 'active' ? 'badge-active' : 'badge-inactive'}`}
          >
            {materialStatusLabel(material.status)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '15.5%',
        align: 'right',
        render: (material) => (
          <div className="table-actions">
            <IconActionButton
              tooltip="Histórico de custo"
              aria-label={`Ver histórico de custo de ${material.name}`}
              onClick={() => router.push(`/materiais/${material.id}/custos`)}
            >
              <ClockIcon className="bi" />
            </IconActionButton>

            {canUpdate ? (
              <IconActionButton
                tooltip="Editar material"
                aria-label={`Editar material ${material.name}`}
                onClick={() => router.push(`/materiais/${material.id}`)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={material.status === 'active' ? 'Inativar material' : 'Reativar material'}
                aria-label={`${material.status === 'active' ? 'Inativar' : 'Reativar'} material ${material.name}`}
                onClick={() => setStatusTarget(material)}
              >
                {material.status === 'active' ? (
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
    [canUpdate, categoriesById, router],
  );

  if (isLoading) {
    return (
      <PageSkeleton
        breadcrumb="Recursos produtivos / Materiais e insumos"
        title="Materiais e insumos"
      />
    );
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Recursos produtivos / Materiais e insumos"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Materiais e insumos</h1>
          <p>
            Cadastro central de papéis, substratos, tintas e demais insumos gráficos, com custo de
            referência versionado por empresa.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Materiais e insumos" />

          {canCreate ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => router.push('/materiais/novo')}
            >
              <PlusIcon className="bi" /> Novo material
            </button>
          ) : null}
        </div>
      </div>

      <Tabs<MaterialSection>
        items={materialSectionTabs}
        activeKey="materials"
        onChange={(key) => {
          if (key === 'categories') {
            router.push('/materiais/categorias');
          }
        }}
        ariaLabel="Seções de materiais e insumos"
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
              placeholder="Buscar por nome, código ou marca..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar materiais e insumos"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value ? Number(event.target.value) : '')
              }
              aria-label="Filtrar por categoria"
            >
              <option value="">Categoria</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as MaterialType | '')}
              aria-label="Filtrar por tipo"
            >
              <option value="">Tipo</option>
              {MATERIAL_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={unitFilter}
              onChange={(event) => setUnitFilter(event.target.value as MaterialUnit | '')}
              aria-label="Filtrar por unidade"
            >
              <option value="">Unidade</option>
              {MATERIAL_UNIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as MaterialStatus | '')}
              aria-label="Filtrar por status"
            >
              <option value="">Status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadMaterials(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={materials}
          columns={columns}
          rowKey={(material) => String(material.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhum material encontrado com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação dos materiais">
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
          title={statusTarget.status === 'active' ? 'Inativar material' : 'Reativar material'}
          message={
            statusTarget.status === 'active'
              ? `O material "${statusTarget.name}" ficará inativo e deixará de aparecer nas opções padrão. O histórico de custo é mantido integralmente.`
              : `O material "${statusTarget.name}" voltará a ficar ativo para uso nos processos produtivos.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}
