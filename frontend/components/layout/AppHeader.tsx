'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import {
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/hooks/useAuth';
import { useCompany } from '@/hooks/useCompany';
import { useLayout } from '@/hooks/useLayout';
import { resolveNavigationContext } from '@/lib/navigation';
import { resolveRoleLabel, resolveUserName } from '@/lib/userProfile';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import styles from './AppHeader.module.css';

const PAGE_CONTEXT_FALLBACK: Array<{ route: string; label: string }> = [
  { route: '/meu-trabalho', label: 'Meu Trabalho' },
  { route: '/dashboard', label: 'Dashboard' },
  { route: '/perfis', label: 'Administração' },
];

const resolveFallbackArea = (pathname: string): string =>
  PAGE_CONTEXT_FALLBACK.find(
    (entry) => pathname === entry.route || pathname.startsWith(`${entry.route}/`),
  )?.label ?? 'GPROS Gráfica';


export default function AppHeader() {
  const pathname = usePathname() ?? '';
  const { user, menu, logout } = useAuth();
  const { company } = useCompany();
  const { openSidebar, isSidebarOpen } = useLayout();

  const navigationContext = resolveNavigationContext(menu, pathname);
  const area = navigationContext.area ?? resolveFallbackArea(pathname);
  const pageName = navigationContext.item?.name ?? null;
  const companyName = company?.name ?? 'Nenhuma empresa ativa';

  return (
    <header className={styles.header} role="banner">
      <button
        type="button"
        className={styles.menuButton}
        onClick={openSidebar}
        aria-label="Abrir menu de navegação"
        aria-controls="app-sidebar"
        aria-expanded={isSidebarOpen}
        data-menu-trigger
      >
        <Bars3Icon aria-hidden="true" />
      </button>

      <div className={styles.context}>
        <span className={styles.contextArea}>{area}</span>
        {pageName ? (
          <span className={styles.contextPage} title={pageName}>
            {pageName}
          </span>
        ) : null}
      </div>

      <div className={styles.actions}>
        <SuperAgentTrigger mode="global" pageTitle={pageName ?? area} />

        <p className={styles.companyChip} title={`Empresa ativa: ${companyName}`}>
          <BuildingOffice2Icon aria-hidden="true" className={styles.companyIcon} />
          <span className={styles.srOnly}>Empresa ativa: </span>
          <span className={styles.companyName}>{companyName}</span>
        </p>

        <div className={styles.userBlock}>
          <span className={styles.userName}>{resolveUserName(user)}</span>
          <span className={styles.userRole}>{resolveRoleLabel(user?.role)}</span>
        </div>

        <button
          type="button"
          className={styles.logoutButton}
          onClick={() => {
            void logout();
          }}
          aria-label="Sair do sistema"
          title="Sair do sistema"
        >
          <ArrowRightOnRectangleIcon aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
