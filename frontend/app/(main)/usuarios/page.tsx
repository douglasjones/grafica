'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useState, useEffect, useCallback } from 'react';
import { userService, User } from '@/services/userService';
import { useLayout } from '@/hooks/useLayout';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import IconActionButton from '@/components/ui/IconActionButton';
import PageSkeleton from '@/components/ui/PageSkeleton';
import { consumeFlashMessage } from '@/lib/flashMessage';
import AlertDialog from '@/components/ui/AlertDialog';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import TemporaryCredentialsModal from '@/components/users/TemporaryCredentialsModal';
import {
  ArrowDownTrayIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  UserCircleIcon,
  NoSymbolIcon,
  KeyIcon,
} from '@heroicons/react/24/outline';

export default function UsuariosPageWrapper() {
  return (
    <Suspense
      fallback={<PageSkeleton breadcrumb="Administração / Usuários" title="Usuários" />}
    >
      <UsuariosPage />
    </Suspense>
  );
}

function UsuariosPage() {
  const { setIsRouting } = useLayout();
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | 'Ativo' | 'Inativo' | 'Suspenso'>('Todos');
  const [profileFilter, setProfileFilter] = useState('Todos os perfis');
  const [errorMessage, setErrorMessage] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const [resettingUserId, setResettingUserId] = useState<number | null>(null);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    type: 'warning' | 'info';
    title: string;
    message: string;
    confirmText: string;
    onConfirm: (() => Promise<void> | void) | null;
  }>({
    isOpen: false,
    type: 'warning',
    title: '',
    message: '',
    confirmText: 'Confirmar',
    onConfirm: null,
  });
  const tabs: Array<TabsItem<'usuarios' | 'perfis'>> = [
    { key: 'usuarios', label: 'Usuários' },
    { key: 'perfis', label: 'Perfis de Acesso' },
  ];

  const fetchUsers = useCallback(async () => {
    try {
      const fetchedUsers = await userService.getUsers();
      setUsers(fetchedUsers);
      setErrorMessage('');
    } catch (error) {
      console.error('Erro ao carregar usuários', error);
      setErrorMessage('Não foi possível carregar os usuários.');
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Aviso vindo de /usuarios/novo ou /usuarios/[id] (consumo único).
  useEffect(() => {
    const flash = consumeFlashMessage();
    if (flash) {
      setToastMessage(flash);
    }
  }, []);

  useEffect(() => {
    router.prefetch('/usuarios/novo');
  }, [router]);

  const handleNewUser = useCallback(() => {
    setIsRouting(true);
    router.push('/usuarios/novo');
  }, [router, setIsRouting]);

  const handleEditUser = useCallback((id: number) => {
    setIsRouting(true);
    router.push(`/usuarios/${id}`);
  }, [router, setIsRouting]);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog((prev) => ({
      ...prev,
      isOpen: false,
      onConfirm: null,
    }));
  }, []);

  const handleDeleteUser = useCallback(async (id: number) => {
    try {
      await userService.deleteUser(id);
      setUsers((prevUsers) => prevUsers.filter((user) => user.pk !== id));
      setToastMessage('Usuário excluído com sucesso.');
    } catch (error: any) {
      console.error('Erro ao excluir usuário', error);
      setErrorMessage(error?.response?.data?.message || error?.message || 'Não foi possível excluir o usuário.');
    } finally {
      closeConfirmDialog();
    }
  }, [closeConfirmDialog]);

  const handleResetPassword = useCallback(async (user: User) => {
    try {
      setResettingUserId(user.pk);
      setErrorMessage('');
      const response = await userService.resetPassword(user.pk);
      const temporaryCredentials = response?.data?.temporary_credentials;

      if (temporaryCredentials?.email && temporaryCredentials?.password) {
        setCredentials({
          email: temporaryCredentials.email,
          password: temporaryCredentials.password,
        });
        setToastMessage(`Senha temporária redefinida para ${user.ds_usuario}.`);
      } else {
        setToastMessage(`Senha redefinida para ${user.ds_usuario}.`);
      }

      closeConfirmDialog();
      await fetchUsers();
    } catch (error: any) {
      console.error('Erro ao resetar senha do usuário', error);
      setErrorMessage(error?.response?.data?.message || error?.message || 'Não foi possível resetar a senha do usuário.');
    } finally {
      setResettingUserId(null);
    }
  }, [closeConfirmDialog, fetchUsers]);

  // SPEC GRAF-ESTAB-01 §5 — a confirmação permanece visível até ser fechada
  // pelo usuário (WCAG 2.2.1: nada desaparece sozinho antes de ser lido).
  // Para manter o padrão, a notificação só sai por ação explícita no "x".

  const totalUsers = users.length;
  const activeUsers = users.filter((user) => user.ic_status === 1).length;
  const inactiveUsers = users.filter((user) => user.ic_status === 0).length;
  const suspendedUsers = 0;

  const profileOptions = Array.from(
    new Set(users.map((user) => user.ds_grupo).filter(Boolean)),
  ) as string[];

  const filteredUsers = users.filter((user) => {
    const searchTerm = search.trim().toLowerCase();
    const matchesSearch =
      !searchTerm ||
      user.ds_usuario.toLowerCase().includes(searchTerm) ||
      user.ds_login.toLowerCase().includes(searchTerm);

    const matchesStatus =
      statusFilter === 'Todos' ||
      (statusFilter === 'Ativo' && user.ic_status === 1) ||
      (statusFilter === 'Inativo' && user.ic_status === 0) ||
      (statusFilter === 'Suspenso' && false);

    const matchesProfile =
      profileFilter === 'Todos os perfis' || (user.ds_grupo || 'Usuário') === profileFilter;

    return matchesSearch && matchesStatus && matchesProfile;
  });

  const getProfileLabel = (user: User) => user.ds_grupo || 'Usuário';
  const getProfileBadgeClass = (user: User) => {
    const profile = getProfileLabel(user).toLowerCase();
    if (profile.includes('admin')) {
      return 'badge-admin';
    }
    if (profile.includes('gerente')) {
      return 'badge-manager';
    }
    return 'badge-user';
  };

  const getStatusLabel = (user: User) => {
    if (user.ic_status === 1) {
      return 'Ativo';
    }
    return 'Inativo';
  };

  const getStatusBadgeClass = (user: User) => {
    if (user.ic_status === 1) {
      return 'badge-active';
    }
    return 'badge-inactive';
  };

  const getUserInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  const activePercent = totalUsers > 0 ? ((activeUsers / totalUsers) * 100).toFixed(1) : '0.0';
  const inactivePercent = totalUsers > 0 ? ((inactiveUsers / totalUsers) * 100).toFixed(1) : '0.0';
  const suspendedPercent = totalUsers > 0 ? ((suspendedUsers / totalUsers) * 100).toFixed(1) : '0.0';
  const statusTabs: Array<{ value: 'Todos' | 'Ativo' | 'Inativo'; label: string }> = [
    { value: 'Todos', label: 'Todos' },
    { value: 'Ativo', label: 'Ativos' },
    { value: 'Inativo', label: 'Inativos' },
  ];

  const handleExportUsers = useCallback(() => {
    const lines = [
      ['Nome', 'Login', 'Perfil', 'Status'],
      ...filteredUsers.map((user) => [
        user.ds_usuario,
        user.ds_login,
        getProfileLabel(user),
        getStatusLabel(user),
      ]),
    ];

    const csv = lines
      .map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'usuarios.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [filteredUsers]);

  return (
    <div>
      {toastMessage ? (
        <div className="toast-container">
          <div className="toast toast-success" role="status" aria-live="polite">
            <div>{toastMessage}</div>
            <button
              type="button"
              className="toast-close"
              aria-label="Fechar notificação"
              onClick={() => setToastMessage('')}
            >
              x
            </button>
          </div>
        </div>
      ) : null}

      {credentials ? (
        <TemporaryCredentialsModal
          credentials={credentials}
          title="Senha resetada com sucesso"
          description="Mostre esta senha temporária ao usuário. Ela será válida para um único primeiro acesso e o sistema exigirá a troca imediata da senha."
          confirmLabel="Fechar"
          onClose={() => setCredentials(null)}
        />
      ) : null}

      {confirmDialog.isOpen && confirmDialog.onConfirm ? (
        <AlertDialog
          type={confirmDialog.type}
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmText={confirmDialog.confirmText}
          onClose={closeConfirmDialog}
          onConfirm={() => void confirmDialog.onConfirm?.()}
        />
      ) : null}

      <ContextualBreadcrumbBar breadcrumb="Administração / Usuários" origin={contextualOrigin} />

      <div className="page-header">
        <div>
          <h1>Usuários</h1>
          <p>Gerencie acessos, perfis e status de usuários do sistema</p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger mode="contextual" pageTitle="Usuários" />
          <button type="button" className="btn btn-secondary" onClick={handleExportUsers}>
            <ArrowDownTrayIcon className="bi" />
            Exportar
          </button>
          <button type="button" className="btn btn-primary" onClick={handleNewUser}>
            <UserPlusIcon className="bi" />
            Novo Usuário
          </button>
        </div>
      </div>

      <Tabs
        items={tabs}
        activeKey="usuarios"
        onChange={(key) => {
          if (key === 'perfis') {
            router.push('/perfis');
          }
        }}
        ariaLabel="Navegação entre usuários e perfis"
      />

      {errorMessage ? <div className="alert alert-danger">{errorMessage}</div> : null}

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-label">Total</div>
          <div className="stat-value">{totalUsers}</div>
          <div className="stat-sub">Usuários cadastrados</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Ativos</div>
          <div className="stat-value">{activeUsers}</div>
          <div className="stat-sub">{activePercent}% da base</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Inativos</div>
          <div className="stat-value">{inactiveUsers}</div>
          <div className="stat-sub">{inactivePercent}% da base</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Suspensos</div>
          <div className="stat-value">{suspendedUsers}</div>
          <div className="stat-sub">{suspendedPercent}% da base</div>
        </div>
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <div className="search-box">
            <MagnifyingGlassIcon />
            <input
              type="text"
              placeholder="Buscar por nome ou login..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="filter-group">
            {statusTabs.map((status) => (
              <button
                key={status.value}
                type="button"
                className={`filter-chip ${statusFilter === status.value ? 'active' : ''}`}
                onClick={() => setStatusFilter(status.value)}
              >
                {status.label}
              </button>
            ))}

            <select
              className="form-select"
              value={profileFilter}
              onChange={(event) => setProfileFilter(event.target.value)}
              style={{ minWidth: 160 }}
            >
              <option>Todos os perfis</option>
              {profileOptions.map((profile) => (
                <option key={profile} value={profile}>
                  {profile}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="empty-state">
            <UserCircleIcon />
            <h3>Nenhum usuário encontrado</h3>
            <p>Cadastre o primeiro usuário ou ajuste os filtros para visualizar outros resultados.</p>
            <button type="button" className="btn btn-primary" onClick={handleNewUser}>
              + Novo Usuário
            </button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuário</th>
                  <th>Login</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th>Última ação</th>
                  <th className="center">Ações</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.pk}>
                    <td>
                      <div className="user-cell">
                        <div className="cell-avatar" style={{ background: user.ic_status === 1 ? 'linear-gradient(135deg, #4f8df7 0%, #7c8cff 100%)' : 'linear-gradient(135deg, #94a3b8 0%, #cbd5e1 100%)' }}>
                          {getUserInitials(user.ds_usuario)}
                        </div>
                        <div className="cell-info">
                          <h4>{user.ds_usuario}</h4>
                          <span>{getProfileLabel(user)}</span>
                        </div>
                      </div>
                    </td>
                    <td className="mono">{user.ds_login}</td>
                    <td>
                      <span className={`badge ${getProfileBadgeClass(user)}`}>
                        {getProfileLabel(user)}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${getStatusBadgeClass(user)}`}>
                        {getStatusLabel(user)}
                      </span>
                    </td>
                    <td>{user.ic_status === 1 ? 'Acesso habilitado' : 'Conta desativada'}</td>
                    <td className="center">
                        <div className="actions-cell">
                        <IconActionButton
                          tooltip="Editar usuário"
                          onClick={() => handleEditUser(user.pk)}
                        >
                          <PencilSquareIcon className="bi" />
                        </IconActionButton>
                        <IconActionButton
                          tooltip="Resetar senha do usuário"
                          className={resettingUserId === user.pk ? 'is-disabled' : ''}
                          disabled={resettingUserId === user.pk}
                          onClick={() =>
                            setConfirmDialog({
                              isOpen: true,
                              type: 'warning',
                              title: 'Resetar senha',
                              message: `Deseja resetar a senha do usuário ${user.ds_usuario}? O sistema vai gerar uma senha temporária e exigir troca no próximo login.`,
                              confirmText: 'Resetar senha',
                              onConfirm: () => handleResetPassword(user),
                            })
                          }
                        >
                          <KeyIcon className="bi" />
                        </IconActionButton>
                        <IconActionButton
                          tooltip="Permissões"
                        >
                          <ShieldCheckIcon className="bi" />
                        </IconActionButton>
                        <IconActionButton
                          tooltip="Excluir usuário"
                          className="btn-danger-outline"
                          onClick={() =>
                            setConfirmDialog({
                              isOpen: true,
                              type: 'warning',
                              title: 'Excluir usuário',
                              message: `Tem certeza que deseja excluir o usuário ${user.ds_usuario}?`,
                              confirmText: 'Excluir',
                              onConfirm: () => handleDeleteUser(user.pk),
                            })
                          }
                        >
                          <NoSymbolIcon className="bi" />
                        </IconActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-footer">
          <span>{filteredUsers.length === 0 ? '0 de 0 usuários' : `1–${filteredUsers.length} de ${filteredUsers.length} usuários`}</span>

          <div className="pagination">
            <button type="button" className="page-btn">
              {'<'}
            </button>
            <button type="button" className="page-btn active">
              1
            </button>
            <button type="button" className="page-btn">
              {'>'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
