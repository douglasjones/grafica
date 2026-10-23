'use client';

import React from 'react';
import AppHeader from '@/components/layout/AppHeader';
import AuthGuard from '@/components/shared/AuthGuard';
import { useLayout } from '@/hooks/useLayout';
import styles from './AppShell.module.css';

interface AppLayoutProps {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}

export default function AppLayout({ sidebar, children }: AppLayoutProps) {
  const { isSidebarCollapsed } = useLayout();

  return (
    <>
      <a href="#conteudo" className={styles.skipLink}>
        Ir para o conteúdo principal
      </a>

      {sidebar}

      <div className={styles.shell} data-sidebar-collapsed={isSidebarCollapsed}>
        <AppHeader />

        <main id="conteudo" tabIndex={-1} className="main">
          <AuthGuard>{children}</AuthGuard>
        </main>
      </div>
    </>
  );
}

