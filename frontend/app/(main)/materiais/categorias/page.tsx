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
import { useAuth } from '@/hooks/useAuth';
import {
  emptyMaterialAbilities,
  emptyMaterialMeta,
  materialCategoryService,
  materialStatusLabel,
  type MaterialAbilities,
  type MaterialCategory,
  type MaterialCategoryPayload,
  type MaterialStatus,
} from '@/services/materialService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type MaterialSection = 'materials' | 'categories';

const materialSectionTabs: Array<TabsItem<MaterialSection>> = [
  { key: 'materials', label: 'Materiais e insumos' },
  { key: 'categories', label: 'Categorias' },
];

type CategoryFormState = {
  name: string;
  description: string;
  status: MaterialStatus;
};

const emptyCategoryForm: CategoryFormState = {
  name: '',
  description: '',
  status: 'active',
};

/** O módulo libera a rota mesmo quando o perfil não tem a permissão explícita. */
const hasProductiveModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'productive'
      || item.slug === 'productive.material_categories'
      || item.route === '/materiais/categorias';

    return matchesCurrentItem || hasProductiveModuleAccess(item.children || []);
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

export default function CategoriasMateriaisPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb="Recursos produtivos / Materiais e insumos / Categorias"
          title="Categorias de materiais"
        />
      }
    >
      <CategoriasMateriaisContent />
    </Suspense>
  );
}

function CategoriasMateriaisContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const { menu, company, user } = useAuth();

  const [categories, setCategories] = useState<MaterialCategory[]>([]);
  const [meta, setMeta] = useState(emptyMaterialMeta());
  const [permissions, setPermissions] = useState<MaterialAbilities>(emptyMaterialAbilities());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MaterialStatus | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [editingCategory, setEditingCategory] = useState<MaterialCategory | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [form, setForm] = useState<CategoryFormState>(emptyCategoryForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState<MaterialCategory | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasProductiveModuleAccess(menu);

    try {
      const nextPermissions = await materialCategoryService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyMaterialAbilities(), view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(
        menuGrantsAccess ? { ...emptyMaterialAbilities(), view: true } : emptyMaterialAbilities(),
      );
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões das categorias de materiais.',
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

        const result = await materialCategoryService.list({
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
        setMeta(emptyMaterialMeta());
        setListError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar a lista de categorias de materiais.',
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

  const openEditForm = (category: MaterialCategory) => {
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

    const payload: MaterialCategoryPayload = {
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      status: form.status,
    };

    try {
      setIsSaving(true);

      if (editingCategory) {
        const updated = await materialCategoryService.update(editingCategory.id, payload);

        setSuccessMessage(`Categoria "${updated.name}" atualizada com sucesso.`);
      } else {
        const created = await materialCategoryService.create(payload);

        setSuccessMessage(`Categoria "${created.name}" cadastrada com sucesso.`);
      }

      setIsFormOpen(false);
      setEditingCategory(null);
      setFormErrors({});
      await loadCategories(false);
    } catch (err: any) {
      setFormErrors(extractFieldErrors(err));
      setFormError(
        err?.response?.data?.message || err?.message || 'Falha ao salvar a categoria de material.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: MaterialStatus = statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await materialCategoryService.updateStatus(statusTarget.id, nextStatus);

      setSuccessMessage(
        nextStatus === 'active'
          ? `Categoria "${updated.name}" reativada com sucesso.`
          : `Categoria "${updated.name}" inativada com sucesso. Os materiais vinculados preservam o próprio status.`,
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

  const columns = useMemo<Array<DataGridColumn<MaterialCategory>>>(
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
        key: 'materials_count',
        header: 'Materiais vinculados',
        width: '20%',
        render: (category) =>
          category.materials_count === 1
            ? '1 material'
            : `${category.materials_count} materiais`,
      },
      {
        key: 'status',
        header: 'Status',
        width: '15%',
        render: (category) => (
          <span
            className={`badge ${category.status === 'active' ? 'badge-active' : 'badge-inactive'}`}
          >
            {materialStatusLabel(category.status)}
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
                onClick={() => openEditForm(category)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={category.status === 'active' ? 'Inativar categoria' : 'Reativar categoria'}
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
        breadcrumb="Recursos produtivos / Materiais e insumos / Categorias"
        title="Categorias de materiais"
      />
    );
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }


  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb="Recursos produtivos / Materiais e insumos / Categorias"
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>Categorias de materiais</h1>
          <p>
            Agrupamento de papéis, substratos, tintas e demais insumos gráficos utilizados na
            composição de custos produtivos.
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Categorias de materiais" />

          {canCreate ? (
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              <PlusIcon className="bi" /> Nova categoria
            </button>
          ) : null}
        </div>
      </div>

      <Tabs<MaterialSection>
        items={materialSectionTabs}
        activeKey="categories"
        onChange={(key) => {
          if (key === 'materials') {
            router.push('/materiais');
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
              placeholder="Buscar por nome ou descrição..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar categorias de materiais"
            />
          </div>

          <div className="filter-group">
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

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void loadCategories(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" /> Atualizar
            </button>
          </div>
        </div>

        <DataGrid
          data={categories}
          columns={columns}
          rowKey={(category) => String(category.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhuma categoria de material encontrada."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação das categorias de materiais">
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
        <div className="modal-backdrop show" onClick={closeForm}>
          <div className="modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingCategory ? 'Editar categoria' : 'Nova categoria'}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={closeForm}
                aria-label="Fechar"
              >
                <XMarkIcon className="bi" />
              </button>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} noValidate>
              <div className="modal-body">
                {formError ? <div className="alert alert-danger">{formError}</div> : null}

                <div className="form-grid">
                  <div className={`form-group full-width${formErrors.name ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="category_name">
                      Nome <span className="req">*</span>
                    </label>
                    <input
                      id="category_name"
                      type="text"
                      className="form-input"
                      placeholder="Ex.: Papéis e substratos"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                      maxLength={120}
                    />
                    {formErrors.name ? (
                      <div className="form-error">{formErrors.name}</div>
                    ) : null}
                  </div>

                  <div
                    className={`form-group full-width${formErrors.description ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="category_description">
                      Descrição
                    </label>
                    <textarea
                      id="category_description"
                      className="form-input"
                      rows={3}
                      placeholder="Detalhe o uso típico desta categoria dentro do processo produtivo."
                      value={form.description}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, description: event.target.value }))
                      }
                      maxLength={500}
                    />
                    {formErrors.description ? (
                      <div className="form-error">{formErrors.description}</div>
                    ) : null}
                  </div>

                  <div className={`form-group${formErrors.status ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="category_status">
                      Status <span className="req">*</span>
                    </label>
                    <select
                      id="category_status"
                      className="form-select"
                      value={form.status}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          status: event.target.value as MaterialStatus,
                        }))
                      }
                    >
                      <option value="active">Ativo</option>
                      <option value="inactive">Inativo</option>
                    </select>
                    {formErrors.status ? (
                      <div className="form-error">{formErrors.status}</div>
                    ) : (
                      <div className="form-hint">
                        Inativar a categoria não altera o status dos materiais vinculados.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeForm}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                  {isSaving ? 'Salvando...' : editingCategory ? 'Salvar alterações' : 'Cadastrar'}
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
              ? `A categoria "${statusTarget.name}" ficará inativa. Os materiais vinculados mantêm o próprio status e não são alterados automaticamente.`
              : `A categoria "${statusTarget.name}" voltará a ficar ativa para uso nos materiais e insumos.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}


