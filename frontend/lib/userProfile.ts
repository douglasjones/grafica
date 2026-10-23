/**
 * Rótulos de exibição derivados do perfil autenticado.
 * Centralizado para que cabeçalho, menu e páginas falem a mesma língua.
 */

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Super administrador',
  super_admin: 'Super administrador',
  admin: 'Administrador',
  administrator: 'Administrador',
  administrador: 'Administrador',
  manager: 'Gestor',
  gestor: 'Gestor',
  user: 'Usuário',
  usuario: 'Usuário',
};

export const resolveRoleLabel = (role?: string | null): string => {
  if (!role) return 'Usuário';

  const normalized = role.trim().toLowerCase();
  return ROLE_LABELS[normalized] ?? role;
};

export const resolveUserName = (
  user?: { ds_usuario?: string; name?: string } | null,
): string => user?.ds_usuario ?? user?.name ?? 'Usuário';
