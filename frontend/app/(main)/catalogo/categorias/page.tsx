'use client';

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowPathIcon,
  CheckCircleIcon,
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
  catalogCategoryService,
  catalogStatusLabel,
  emptyCatalogMeta,
  emptyCatalogPermissions,
  type CatalogCategory,
  type CatalogCategoryPayload,
  type CatalogPermissions,
  type CatalogStatus,
} from '@/services/catalogService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type CatalogSection = 'items' | 'categories';

const catalogSectionTabs: Array<TabsItem<CatalogSection>> = [
  { key: 'items', label: 'Itens do catálogo' },
  { key: 'categories', label: 'Categorias' },
];

type CategoryFormState = {
  name: string;
  description: string;
  status: CatalogStatus;
};

const emptyCategoryForm: CategoryFormState = {
  name: '',
  description: '',
  status: 'active',
};

/** O módulo comercial libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasCommercialModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'commercial'
      || item.slug === 'commercial.catalog'
      || item.route === '/catalogo'
      || item.route === '/catalogo/categorias';

    return matchesCurrentItem || hasCommercialModuleAccess(item.children || []);
  });

const extractFieldErrors = (err: any): Record<string, string> => {
  const errors = err?.response?.data?.errors;

  if (!errors || typeof errors !== 'object') {
    return {};
  }

  return Object.entries(errors).reduce<Record<string, string>>((accumulator, [key, value]) => {
    if (Array.isArray(value) && typeof value[0] === 'string') {
      accumulator[key] = value[0];
    }

    return accumulator;
  }, {});
};

export default function CategoriasCatalogoPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton breadcrumb="Comercial / Catálogo / Categorias" title="Categorias do catálogo" />
      }
    >
      <CategoriasCatalogoContent />
    </Suspense>
  );
}

function CategoriasCatalogoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const { menu, company, user } = useAuth();

  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [meta, setMeta] = useState(emptyCatalogMeta());
  const [permissions, setPermissions] = useState<CatalogPermissions>(emptyCatalogPermissions());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CatalogStatus | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [editingCategory, setEditingCategory] = useState<CatalogCategory | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<CategoryFormState>(emptyCategoryForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState<CatalogCategory | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasCommercialModuleAccess(menu);

    try {
      const nextPermissions = await catalogCategoryService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyCatalogPermissions(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(
        menuGrantsAccess ? { ...emptyCatalogPermissions(), view: true } : emptyCatalogPermissions(),
      );
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões das categorias do catálogo.',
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
  }, [search, statusFilter, perPage]);

  const loadCategories = useCallback(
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

        const result = await catalogCategoryService.list({
          search,
          status: statusFilter,
          sort: 'name',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setCategories(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setCategories([]);
        setMeta(emptyCatalogMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de categorias do catálogo.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, perPage, permissions.view, search, statusFilter],
  );

  useEffect(() => {
    void loadCategories(true);
  }, [loadCategories]);

  const openCreateForm = () => {
    setEditingCategory(null);
    setForm(emptyCategoryForm);
    setFormErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (category: CatalogCategory) => {
    setEditingCategory(category);
    setForm({
      name: category.name,
      description: category.description || '',
      status: category.status,
    });
    setFormErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    if (isSaving) return;

    setIsFormOpen(false);
    setEditingCategory(null);
    setFormErrors({});
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormError(null);
    setSuccessMessage(null);

    const payload: CatalogCategoryPayload = {
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      status: form.status,
    };

    try {
      setIsSaving(true);

      if (editingCategory) {
        const updated = await catalogCategoryService.update(editingCategory.id, payload);

        setSuccessMessage(`Categoria "${updated.name}" atualizada com sucesso.`);
      } else {
        const created = await catalogCategoryService.create(payload);

        setSuccessMessage(`Categoria "${created.name}" cadastrada com sucesso.`);
      }

      setIsFormOpen(false);
      setEditingCategory(null);
      setFormErrors({});
      await loadCategories(false);
    } catch (err: any) {
      setFormErrors(extractFieldErrors(err));
      setFormError(
        err?.response?.data?.message || err?.message || 'Falha ao salvar a categoria do catálogo.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: CatalogStatus = statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await catalogCategoryService.updateStatus(statusTarget.id, nextStatus);

      setCategories((current) =>
        current.map((category) => (category.id === updated.id ? updated : category)),
      );
      setSuccessMessage(
        nextStatus === 'active'
          ? `Categoria "${updated.name}" reativada com sucesso.`
          : `Categoria "${updated.name}" inativada com sucesso. Os itens vinculados preservam o próprio status.`,
      );
      setStatusTarget(null);

      await loadCategories(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message || err?.message || 'Falha ao alterar o status da categoria.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;

  const columns = useMemo<Array<DataGridColumn<CatalogCategory>>>(
    () => [
      {
        key: 'name',
        header: 'Categoria',
        width: '40%',
        render: (category) => (
          <div>
            <strong>{category.name}</strong>
            {category.description ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                {category.description}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        key: 'items_count',
        header: 'Itens vinculados',
        width: '20%',
        render: (category) =>
          category.items_count === 1 ? '1 item' : `${category.items_count} itens`,
      },
      {
        key: 'status',
        header: 'Status',
        width: '15%',
        render: (category) => (
          <span
            className={`badge ${category.status === 'active' ? 'badge-active' : 'badge-inactive'}`}
          >
            {catalogStatusLabel(category.status)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '25%',
        align: 'right',
        render: (category) => (
          <div className="table-actions">
            {canUpdate ? (
              <IconActionButton
                tooltip="Editar categoria"
                aria-label={`Editar categoria ${category.name}`}
                onClick={() => openEditForm(category)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={category.status === 'active' ? 'Inativar categoria' : 'Reativar categoria'}
                aria-label={`${category.status === 'active' ? 'Inativar' : 'Reativar'} categoria ${category.name}`}
                onClick={() => setStatusTarget(category)}
              >
                {category.status === 'active' ? (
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
        breadcrumb="Comercial / Catálogo / Categorias"
        title="Categorias do catálogo"
      />
    );
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Comercial / Catálogo / Categorias"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Categorias do catálogo</h1>
          <p>
            Agrupe os itens do catálogo comercial. Inativar uma categoria não altera o status dos
            itens vinculados.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Categorias do catálogo" />

          {canCreate ? (
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              <PlusIcon className="bi" /> Nova categoria
            </button>
          ) : null}
        </div>
      </div>

      <Tabs<CatalogSection>
        items={catalogSectionTabs}
        activeKey="categories"
        onChange={(key) => {
          if (key === 'items') {
            router.push('/catalogo');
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
              placeholder="Buscar por nome ou descrição..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar categorias do catálogo"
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

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadCategories(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={categories}
          columns={columns}
          rowKey={(category) => String(category.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhuma categoria encontrada com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação das categorias">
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

      {isFormOpen ? (
        <div className="modal-backdrop show">
          <div className="modal">
            <form onSubmit={(event) => void handleSubmit(event)}>
              <div className="modal-header">
                <h3>{editingCategory ? 'Editar categoria' : 'Nova categoria'}</h3>
              </div>

              <div className="modal-body">
                {formError ? <div className="alert alert-danger">{formError}</div> : null}

                <div className="form-grid">
                  <div className={`form-group full-width${formErrors.name ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="catalog-category-name">
                      Nome *
                    </label>
                    <input
                      id="catalog-category-name"
                      className="form-input"
                      type="text"
                      maxLength={120}
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                      required
                      autoFocus
                    />
                    {formErrors.name ? <div className="form-error">{formErrors.name}</div> : null}
                  </div>

                  <div
                    className={`form-group full-width${formErrors.description ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="catalog-category-description">
                      Descrição
                    </label>
                    <textarea
                      id="catalog-category-description"
                      className="form-textarea"
                      rows={3}
                      maxLength={255}
                      value={form.description}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, description: event.target.value }))
                      }
                    />
                    <div className="form-hint">
                      Opcional. Ajuda a equipe comercial a escolher a categoria correta.
                    </div>
                    {formErrors.description ? (
                      <div className="form-error">{formErrors.description}</div>
                    ) : null}
                  </div>

                  <div className={`form-group${formErrors.status ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="catalog-category-status">
                      Status *
                    </label>
                    <select
                      id="catalog-category-status"
                      className="form-select"
                      value={form.status}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          status: event.target.value as CatalogStatus,
                        }))
                      }
                    >
                      <option value="active">Ativo</option>
                      <option value="inactive">Inativo</option>
                    </select>
                    {formErrors.status ? <div className="form-error">{formErrors.status}</div> : null}
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeForm}
                  disabled={isSaving}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                  {isSaving ? 'Salvando...' : 'Salvar categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {statusTarget ? (
        <AlertDialog
          type="warning"
          title={statusTarget.status === 'active' ? 'Inativar categoria' : 'Reativar categoria'}
          message={
            statusTarget.status === 'active'
              ? `A categoria "${statusTarget.name}" ficará inativa. Os itens vinculados mantêm o próprio status e não são alterados automaticamente.`
              : `A categoria "${statusTarget.name}" voltará a ficar ativa para uso no catálogo comercial.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}
