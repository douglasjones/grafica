'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  Cog6ToothIcon,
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
  ALL_CONFIGURATIONS_ENTRY_LABEL,
  emptyConfigurationPermissions,
  type ConfigurationPermissions,
} from '@/lib/itemConfiguration';
import {
  CATALOG_MODALITY_OPTIONS,
  CATALOG_UNIT_OPTIONS,
  catalogItemService,
  catalogStatusLabel,
  emptyCatalogMeta,
  emptyCatalogPermissions,
  type CatalogCategory,
  type CatalogItem,
  type CatalogModality,
  type CatalogPermissions,
  type CatalogStatus,
  type CatalogUnit,
} from '@/services/catalogService';
import itemConfigurationService from '@/services/itemConfigurationService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type CatalogSection = 'items' | 'categories';

const catalogSectionTabs: Array<TabsItem<CatalogSection>> = [
  { key: 'items', label: 'Itens do catálogo' },
  { key: 'categories', label: 'Categorias' },
];

/** O módulo comercial libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasCommercialModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'commercial'
      || item.slug === 'commercial.catalog'
      || item.route === '/catalogo';

    return matchesCurrentItem || hasCommercialModuleAccess(item.children || []);
  });

const attributesSummary = (item: CatalogItem): string => {
  if (item.attributes_count === 0) return 'Sem características';
  if (item.attributes_count === 1) return '1 característica';
  return `${item.attributes_count} características`;
};

export default function CatalogoPage() {
  return (
    <Suspense
      fallback={<PageSkeleton breadcrumb="Comercial / Catálogo" title="Catálogo comercial" />}
    >
      <CatalogoListPage />
    </Suspense>
  );
}

function CatalogoListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const flashStatus = searchParams.get('status');
  const { user, menu, company } = useAuth();

  const [items, setItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [meta, setMeta] = useState(emptyCatalogMeta());
  const [permissions, setPermissions] = useState<CatalogPermissions>(emptyCatalogPermissions());
  /**
   * `commercial.configurations` (GRAF-COM-B1-FE-01) é escopo **próprio**: ter
   * `catalogo.*` não implica poder configurar o item. A ação "Configurar" só
   * aparece quando o servidor confirma `view` em `CB1-E01`.
   */
  const [configurationPermissions, setConfigurationPermissions] =
    useState<ConfigurationPermissions>(emptyConfigurationPermissions());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CatalogStatus | ''>('');
  const [modalityFilter, setModalityFilter] = useState<CatalogModality | ''>('');
  const [unitFilter, setUnitFilter] = useState<CatalogUnit | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<number | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [statusTarget, setStatusTarget] = useState<CatalogItem | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);


  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasCommercialModuleAccess(menu);

    try {
      const nextPermissions = await catalogItemService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyCatalogPermissions(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(menuGrantsAccess ? { ...emptyCatalogPermissions(), view: true } : emptyCatalogPermissions());
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões do catálogo comercial.',
      );
    }
  }, [menu]);

  /**
   * Habilidades da configuração comercial do item.
   *
   * Falha aqui **não** é erro da tela de catálogo: sem o escopo o usuário
   * simplesmente não vê a ação. O 403 do middleware vira conjunto vazio.
   */
  const loadConfigurationPermissions = useCallback(async () => {
    try {
      setConfigurationPermissions(await itemConfigurationService.permissions());
    } catch {
      setConfigurationPermissions(emptyConfigurationPermissions());
    }
  }, []);

  useEffect(() => {
    void loadPermissions();
  }, [loadPermissions, company?.company_id, user?.group_id]);

  useEffect(() => {
    void loadConfigurationPermissions();
  }, [loadConfigurationPermissions, company?.company_id, user?.group_id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, modalityFilter, unitFilter, categoryFilter, perPage]);

  const loadCategoryOptions = useCallback(async () => {
    try {
      const options = await catalogItemService.categories();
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

  const loadItems = useCallback(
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

        const result = await catalogItemService.list({
          search,
          status: statusFilter,
          modality: modalityFilter,
          unit: unitFilter,
          catalog_category_id: categoryFilter,
          sort: 'name',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setItems(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setItems([]);
        setMeta(emptyCatalogMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de itens do catálogo.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [categoryFilter, modalityFilter, page, perPage, permissions.view, search, statusFilter, unitFilter],
  );

  useEffect(() => {
    void loadItems(true);
  }, [loadItems]);

  useEffect(() => {
    if (flashStatus === 'created') {
      setSuccessMessage('Item de catálogo cadastrado com sucesso.');
      router.replace('/catalogo');
    } else if (flashStatus === 'updated') {
      setSuccessMessage('Item de catálogo atualizado com sucesso.');
      router.replace('/catalogo');
    }
  }, [flashStatus, router]);

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: CatalogStatus = statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await catalogItemService.updateStatus(statusTarget.id, nextStatus);

      setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setSuccessMessage(
        nextStatus === 'active'
          ? `Item "${updated.name}" reativado com sucesso.`
          : `Item "${updated.name}" inativado com sucesso.`,
      );
      setStatusTarget(null);

      await loadItems(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message || err?.message || 'Falha ao alterar o status do item.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;

  const columns = useMemo<Array<DataGridColumn<CatalogItem>>>(
    () => [
      {
        key: 'name',
        header: 'Item',
        width: '26%',
        render: (item) => (
          <div>
            <strong>{item.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {item.code}
              {item.description ? ` · ${item.description}` : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'category',
        header: 'Categoria',
        width: '16%',
        render: (item) => item.category?.name ?? '-',
      },
      {
        key: 'modality',
        header: 'Modalidade',
        width: '13%',
        render: (item) => item.modality_label,
      },
      {
        key: 'unit',
        header: 'Unidade',
        width: '13%',
        render: (item) => item.unit_label,
      },
      {
        key: 'attributes',
        header: 'Características',
        width: '12%',
        render: (item) => attributesSummary(item),
      },
      {
        key: 'status',
        header: 'Status',
        width: '7%',
        render: (item) => (
          <span className={`badge ${item.status === 'active' ? 'badge-active' : 'badge-inactive'}`}>
            {catalogStatusLabel(item.status)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '13%',
        align: 'right',
        render: (item) => (
          <div className="table-actions">
            {configurationPermissions.view && item.status === 'active' ? (
              <IconActionButton
                tooltip="Configurar item"
                aria-label={`Configurar item ${item.name}`}
                onClick={() => router.push(`/configuracoes-comerciais/nova?item=${item.id}`)}
              >
                <Cog6ToothIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip="Editar item"
                aria-label={`Editar item ${item.name}`}
                onClick={() => router.push(`/catalogo/${item.id}`)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={item.status === 'active' ? 'Inativar item' : 'Reativar item'}
                aria-label={`${item.status === 'active' ? 'Inativar' : 'Reativar'} item ${item.name}`}
                onClick={() => setStatusTarget(item)}
              >
                {item.status === 'active' ? (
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
    [canUpdate, configurationPermissions.view, router],
  );

  if (isLoading) {
    return <PageSkeleton breadcrumb="Comercial / Catálogo" title="Catálogo comercial" />;
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb="Comercial / Catálogo" origin={contextualOrigin} />

      <div className="page-header">
        <div>
          <h1>Catálogo comercial</h1>
          <p>
            Itens padronizados e personalizáveis com características técnicas e opções de
            acabamento.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Catálogo comercial" />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.push('/catalogo/categorias')}
          >
            Categorias
          </button>

          {/* Atalho contextual da Precificação (`CB1-E12`/`CB1-E13`): o escopo
              `commercial.pricing_policies` nasce com `route = NULL`, então não há
              item de menu — a entrada é daqui. O atalho aparece sempre; quem não
              tem o escopo cai no estado restrito explicativo da própria tela. */}
          <button
            type="button"
            className="btn btn-secondary"
            id="catalog-pricing-link"
            onClick={() => router.push('/configuracoes-comerciais/precificacao')}
          >
            Precificação
          </button>

          {/* Atalho do orçamento comercial (SPEC GRAF-COM-B2-ORC-02). O escopo
              `commercial.quotes` nasce com `route = NULL`
              (`2026_11_25_120100_*`) e ganha item de menu em
              `2026_11_25_120200_*`, que publica `/orcamentos` — logo o atalho
              **não** é a única entrada: ele existe porque o orçamento quase
              sempre começa no item de catálogo, e some da dúvida de qual item
              foi escolhido. Vale o critério do atalho da Precificação: aparece
              sempre e a tela explica o estado restrito de quem não tem o
              escopo. */}
          <button
            type="button"
            className="btn btn-secondary"
            id="catalog-quotes-link"
            onClick={() => router.push('/orcamentos')}
          >
            Orçamentos
          </button>

          {/* Entrada da listagem consolidada de configurações (`CB1-E03`): o
              escopo `commercial.configurations` não tem item de menu, então a
              porta fica aqui — a mesma tela onde a configuração nasce. */}
          <button
            type="button"
            className="btn btn-secondary"
            id="catalog-configurations-link"
            onClick={() => router.push('/configuracoes-comerciais')}
          >
            {ALL_CONFIGURATIONS_ENTRY_LABEL}
          </button>

          {canCreate ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => router.push('/catalogo/novo')}
            >
              <PlusIcon className="bi" /> Novo item
            </button>
          ) : null}
        </div>
      </div>

      <Tabs<CatalogSection>
        items={catalogSectionTabs}
        activeKey="items"
        onChange={(key) => {
          if (key === 'categories') {
            router.push('/catalogo/categorias');
          }
        }}
        ariaLabel="Seções do catálogo comercial"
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
              aria-label="Buscar itens do catálogo"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as CatalogStatus | '')}
              aria-label="Filtrar por status"
            >
              <option value="">Status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>

            <select
              className="form-select"
              value={modalityFilter}
              onChange={(event) => setModalityFilter(event.target.value as CatalogModality | '')}
              aria-label="Filtrar por modalidade"
            >
              <option value="">Modalidade</option>
              {CATALOG_MODALITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={unitFilter}
              onChange={(event) => setUnitFilter(event.target.value as CatalogUnit | '')}
              aria-label="Filtrar por unidade de medida"
            >
              <option value="">Unidade</option>
              {CATALOG_UNIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              className="form-select"
              value={categoryFilter === '' ? '' : String(categoryFilter)}
              onChange={(event) =>
                setCategoryFilter(event.target.value === '' ? '' : Number(event.target.value))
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

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadItems(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={items}
          columns={columns}
          rowKey={(item) => String(item.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhum item de catálogo encontrado com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação do catálogo">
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
          title={statusTarget.status === 'active' ? 'Inativar item' : 'Reativar item'}
          message={
            statusTarget.status === 'active'
              ? `O item "${statusTarget.name}" ficará inativo no catálogo. O histórico é preservado e o item pode ser reativado depois.`
              : `O item "${statusTarget.name}" voltará a ficar ativo no catálogo comercial.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}
