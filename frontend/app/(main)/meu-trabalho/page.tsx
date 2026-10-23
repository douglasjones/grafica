'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowUpRightIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentListIcon,
  LockClosedIcon,
  RectangleStackIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import PageHeader from '@/components/layout/PageHeader';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/feedback/EmptyState';
import ErrorState from '@/components/feedback/ErrorState';
import Loading from '@/components/feedback/Loading';
import { useAuth } from '@/hooks/useAuth';
import { useCompany } from '@/hooks/useCompany';
import { withContextualOrigin } from '@/lib/contextualNavigation';
import { collectMenuShortcuts } from '@/lib/navigation';
import { resolveUserName } from '@/lib/userProfile';
import styles from './page.module.css';

const resolveCompanyName = (name?: string | null): string =>
  name && name.trim() ? name.trim() : 'não informada';

const MENU_ERROR_MESSAGES: Record<string, string> = {
  forbidden: 'Seu perfil não tem permissão para carregar as funcionalidades.',
  network: 'Sem conexão com o servidor. Verifique sua rede e tente novamente.',
  unauthorized: 'Sua sessão precisa ser renovada para carregar as funcionalidades.',
  server: 'Não foi possível carregar as funcionalidades do seu perfil.',
};

export default function MeuTrabalhoPage() {
  const { user, menu, menuState, menuErrorReason, reloadMenu } = useAuth();
  const { company } = useCompany();

  const shortcuts = useMemo(() => collectMenuShortcuts(menu), [menu]);
  const isLoading = menuState === 'loading';
  const isError = menuState === 'error';
  const isForbidden = isError && menuErrorReason === 'forbidden';
  const hasShortcuts = !isLoading && !isError && shortcuts.length > 0;
  const shortcutCountLabel =
    shortcuts.length === 1 ? '1 funcionalidade' : `${shortcuts.length} funcionalidades`;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Meu Trabalho"
        subtitle={`Olá, ${resolveUserName(user)}. Empresa ativa: ${resolveCompanyName(company?.name)}. Este é o seu ponto de partida no GPROS Gráfica.`}
        breadcrumb={['Início', 'Meu Trabalho']}
        actions={<SuperAgentTrigger mode="contextual" pageTitle="Meu Trabalho" />}
      />

      <section className={styles.section} aria-labelledby="meu-trabalho-pendencias">
        <div className={styles.sectionHeader}>
          <h2 id="meu-trabalho-pendencias" className={styles.sectionTitle}>
            Pendências
          </h2>
        </div>

        <div className={styles.panel}>
          <EmptyState
            icon={<ClipboardDocumentCheckIcon />}
            title="Nenhuma pendência no momento"
            message="As pendências dos módulos operacionais aparecerão aqui quando exigirem ação do seu perfil."
          />
        </div>
      </section>

      <div className={styles.columnGrid}>
        <section className={styles.section} aria-labelledby="meu-trabalho-atividades">
          <div className={styles.sectionHeader}>
            <h2 id="meu-trabalho-atividades" className={styles.sectionTitle}>
              Minhas atividades
            </h2>
          </div>

          <div className={styles.panel}>
            <EmptyState
              icon={<ClipboardDocumentListIcon />}
              title="Nenhuma atividade atribuída"
              message="As atividades designadas ao seu perfil aparecerão aqui quando forem criadas."
            />
          </div>
        </section>

        <section className={styles.section} aria-labelledby="meu-trabalho-processos">
          <div className={styles.sectionHeader}>
            <h2 id="meu-trabalho-processos" className={styles.sectionTitle}>
              Processos em acompanhamento
            </h2>
          </div>

          <div className={styles.panel}>
            <EmptyState
              icon={<RectangleStackIcon />}
              title="Nenhum processo em acompanhamento"
              message="Os processos dos módulos operacionais aparecerão aqui quando estiverem disponíveis"
            />
          </div>
        </section>
      </div>

      <section className={styles.section} aria-labelledby="meu-trabalho-acessos">
        <div className={styles.sectionHeader}>
          <h2 id="meu-trabalho-acessos" className={styles.sectionTitle}>
            Acessos rápidos
          </h2>
          {hasShortcuts ? <span className={styles.sectionHint}>{shortcutCountLabel}</span> : null}
        </div>

        {isLoading ? (
          <div className={styles.panel}>
            <div className={styles.panelBody} role="status" aria-live="polite">
              <Loading message="Carregando suas funcionalidades..." />
            </div>
          </div>
        ) : null}

        {isForbidden ? (
          <div className={styles.panel}>
            <EmptyState
              icon={<LockClosedIcon />}
              title="Acesso não liberado"
              message={MENU_ERROR_MESSAGES.forbidden}
            />
          </div>
        ) : null}

        {isError && !isForbidden ? (
          <div className={styles.panel}>
            <div className={styles.panelBody}>
              <ErrorState message={MENU_ERROR_MESSAGES[menuErrorReason ?? 'server']} />
              <Button
                variant="secondary"
                onClick={() => {
                  void reloadMenu();
                }}
              >
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : null}

        {!isLoading && !isError && shortcuts.length === 0 ? (
          <div className={styles.panel}>
            <EmptyState
              icon={<Squares2X2Icon />}
              title="Nenhuma funcionalidade liberada"
              message="Para obter acesso, contate o administrador responsável pelas permissões."
            />
          </div>
        ) : null}

        {hasShortcuts ? (
          <div className={`${styles.panel} ${styles.panelList}`}>
            <ul className={styles.shortcutGrid}>
              {shortcuts.map((shortcut) => (
                <li key={shortcut.route}>
                  <Link href={withContextualOrigin(shortcut.route)} className={styles.shortcut}>
                    <span className={styles.shortcutName}>{shortcut.name}</span>
                    <ArrowUpRightIcon className={styles.shortcutIcon} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}

