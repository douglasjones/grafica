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
  customerService,
  type Customer,
  type CustomerListMeta,
  type CustomerPermissions,
  type CustomerPersonType,
  type CustomerStatus,
} from '@/services/customerService';
import type { MenuItem } from '@/types/menu';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const emptyMeta: CustomerListMeta = {
  current_page: 1,
  per_page: 10,
  total: 0,
  last_page: 1,
  from: null,
  to: null,
};

const emptyPermissions: CustomerPermissions = {
  view: false,
  create: false,
  update: false,
  delete: false,
};

const hasCommercialModuleAccess = (items: MenuItem[]): boolean =>
  items.some((item) => {
    const matchesCurrentItem =
      item.slug === 'commercial'
      || item.slug === 'commercial.customers'
      || item.route === '/clientes';

    return matchesCurrentItem || hasCommercialModuleAccess(item.children || []);
  });

const personTypeLabel = (personType: CustomerPersonType): string =>
  personType === 'pf' ? 'Pessoa física' : 'Pessoa jurídica';

const statusLabel = (status: CustomerStatus): string =>
  status === 'active' ? 'Ativo' : 'Inativo';

const cityLabel = (customer: Customer): string => {
  if (!customer.address) return '-';

  const location = [customer.address.city, customer.address.state].filter(Boolean).join(' / ');
  return location || '-';
};

const contactSummary = (customer: Customer): string => {
  if (customer.contacts_count === 0) return 'Sem contatos';
  if (customer.contacts_count === 1) return '1 contato';
  return `${customer.contacts_count} contatos`;
};

export default function ClientesPage() {
  return (
    <Suspense
      fallback={<PageSkeleton breadcrumb="Comercial / Clientes" title="Clientes" />}
    >
      <ClientesListPage />
    </Suspense>
  );
}

function ClientesListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const flashStatus = searchParams.get('status');
  const { user, menu, company } = useAuth();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [meta, setMeta] = useState<CustomerListMeta>(emptyMeta);
  const [permissions, setPermissions] = useState<CustomerPermissions>(emptyPermissions);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerStatus | ''>('');
  const [personTypeFilter, setPersonTypeFilter] = useState<CustomerPersonType | ''>('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [statusTarget, setStatusTarget] = useState<Customer | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const canView = permissions.view;
  const canCreate = permissions.create;
  const canUpdate = permissions.update;

  const loadPermissions = useCallback(async () => {
    const menuGrantsAccess = hasCommercialModuleAccess(menu);

    try {
      const nextPermissions = await customerService.permissions();

      if (!nextPermissions.view && menuGrantsAccess) {
        setPermissions({ ...emptyPermissions, view: true });
        return;
      }

      setPermissions(nextPermissions);
    } catch (err: any) {
      setPermissions(menuGrantsAccess ? { ...emptyPermissions, view: true } : emptyPermissions);
      setPageError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao carregar as permissões do cadastro de clientes.',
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
  }, [search, statusFilter, personTypeFilter, perPage]);

  const loadCustomers = useCallback(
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

        const result = await customerService.list({
          search,
          status: statusFilter,
          person_type: personTypeFilter,
          sort: 'name',
          direction: 'asc',
          page,
          per_page: perPage,
        });

        setCustomers(result.data);
        setMeta(result.meta);
      } catch (err: any) {
        setCustomers([]);
        setMeta(emptyMeta);
        setListError(
          err?.response?.data?.message || err?.message || 'Falha ao carregar a lista de clientes.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, perPage, permissions.view, personTypeFilter, search, statusFilter],
  );

  useEffect(() => {
    void loadCustomers(true);
  }, [loadCustomers]);

  useEffect(() => {
    if (flashStatus === 'created') {
      setSuccessMessage('Cliente cadastrado com sucesso.');
      router.replace('/clientes');
    } else if (flashStatus === 'updated') {
      setSuccessMessage('Cliente atualizado com sucesso.');
      router.replace('/clientes');
    }
  }, [flashStatus, router]);

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;

    const nextStatus: CustomerStatus = statusTarget.status === 'active' ? 'inactive' : 'active';

    try {
      setIsUpdatingStatus(true);
      setListError(null);
      setSuccessMessage(null);

      const updated = await customerService.updateStatus(statusTarget.id, nextStatus);

      setCustomers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setSuccessMessage(
        nextStatus === 'active'
          ? `Cliente "${updated.name}" reativado com sucesso.`
          : `Cliente "${updated.name}" inativado com sucesso.`,
      );
      setStatusTarget(null);

      // Recarrega a página atual para refletir o novo status nos filtros e no
      // contador (ex.: ao inativar com o filtro "Ativo", o registro sai da lista).
      await loadCustomers(false);
    } catch (err: any) {
      setListError(
        err?.response?.data?.message || err?.message || 'Falha ao alterar o status do cliente.',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const columns = useMemo<Array<DataGridColumn<Customer>>>(
    () => [
      {
        key: 'name',
        header: 'Cliente',
        width: '24%',
        render: (customer) => (
          <div>
            <strong>{customer.name}</strong>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {customer.document_formatted}
              {customer.trade_name ? ` · ${customer.trade_name}` : ''}
            </div>
          </div>
        ),
      },
      {
        key: 'person_type',
        header: 'Tipo',
        width: '10%',
        render: (customer) => personTypeLabel(customer.person_type),
      },
      {
        key: 'contact',
        header: 'Contato',
        width: '22%',
        render: (customer) => (
          <div>
            <div>{customer.email || '-'}</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
              {customer.phone || '-'}
            </div>
          </div>
        ),
      },
      {
        key: 'city',
        header: 'Cidade / UF',
        width: '14%',
        render: (customer) => cityLabel(customer),
      },
      {
        key: 'contacts',
        header: 'Contatos',
        width: '9%',
        render: (customer) => contactSummary(customer),
      },
      {
        key: 'status',
        header: 'Status',
        width: '7%',
        render: (customer) => (
          <span className={`badge ${customer.status === 'active' ? 'badge-active' : 'badge-inactive'}`}>
            {statusLabel(customer.status)}
          </span>
        ),
      },
      {
        key: 'actions',
        header: 'Ações',
        width: '14%',
        align: 'right',
        render: (customer) => (
          <div className="table-actions">
            {canUpdate ? (
              <IconActionButton
                tooltip="Editar cliente"
                aria-label={`Editar cliente ${customer.name}`}
                onClick={() => router.push(`/clientes/${customer.id}`)}
              >
                <PencilSquareIcon className="bi" />
              </IconActionButton>
            ) : null}

            {canUpdate ? (
              <IconActionButton
                tooltip={customer.status === 'active' ? 'Inativar cliente' : 'Reativar cliente'}
                aria-label={`${customer.status === 'active' ? 'Inativar' : 'Reativar'} cliente ${customer.name}`}
                onClick={() => setStatusTarget(customer)}
              >
                {customer.status === 'active' ? (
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
    return <PageSkeleton breadcrumb="Comercial / Clientes" title="Clientes" />;
  }

  if (!canView && !pageError) {
    return <ForbiddenAccess />;
  }

  return (
    <>
      <ContextualBreadcrumbBar breadcrumb="Comercial / Clientes" origin={contextualOrigin} />

      <div className="page-header">
        <div>
          <h1>Clientes</h1>
          <p>Cadastro comercial de clientes pessoa física e jurídica, com endereço e contatos.</p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Clientes" />

          {canCreate ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => router.push('/clientes/novo')}
            >
              <PlusIcon className="bi" /> Novo cliente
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
              placeholder="Buscar por nome, documento, e-mail ou contato..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              aria-label="Buscar clientes"
            />
          </div>

          <div className="filter-group">
            <select
              className="form-select"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as CustomerStatus | '')}
              aria-label="Filtrar por status"
            >
              <option value="">Status</option>
              <option value="active">Ativo</option>
              <option value="inactive">Inativo</option>
            </select>

            <select
              className="form-select"
              value={personTypeFilter}
              onChange={(event) =>
                setPersonTypeFilter(event.target.value as CustomerPersonType | '')
              }
              aria-label="Filtrar por tipo de pessoa"
            >
              <option value="">Tipo</option>
              <option value="pf">Pessoa física</option>
              <option value="pj">Pessoa jurídica</option>
            </select>

            <IconActionButton
              tooltip="Atualizar lista"
              onClick={() => void loadCustomers(false)}
              disabled={isRefreshing}
            >
              <ArrowPathIcon className="bi" />
            </IconActionButton>
          </div>
        </div>

        <DataGrid
          data={customers}
          columns={columns}
          rowKey={(customer) => String(customer.id)}
          showToolbar={false}
          paginate={false}
          emptyMessage="Nenhum cliente encontrado com os filtros atuais."
        />

        <div className="table-footer">
          <span>
            {meta.total === 0
              ? 'Nenhum registro'
              : `Mostrando ${meta.from ?? 0}-${meta.to ?? 0} de ${meta.total} registro(s)`}
          </span>

          <div className="pagination" role="group" aria-label="Paginação de clientes">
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
          title={statusTarget.status === 'active' ? 'Inativar cliente' : 'Reativar cliente'}
          message={
            statusTarget.status === 'active'
              ? `O cliente "${statusTarget.name}" ficará inativo. O histórico é preservado e o cadastro pode ser reativado depois.`
              : `O cliente "${statusTarget.name}" voltará a ficar ativo no cadastro comercial.`
          }
          confirmText={isUpdatingStatus ? 'Processando...' : 'Confirmar'}
          onClose={isUpdatingStatus ? undefined : () => setStatusTarget(null)}
          onConfirm={isUpdatingStatus ? undefined : () => void handleConfirmStatusChange()}
        />
      ) : null}
    </>
  );
}
