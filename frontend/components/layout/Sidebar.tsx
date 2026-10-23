'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as HeroIcons from '@heroicons/react/24/outline';
import { useAuth } from '@/hooks/useAuth';
import { useCompany } from '@/hooks/useCompany';
import { useLayout } from '@/hooks/useLayout';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
  collectMenuRoutes,
  findActiveNavigation,
  isMenuRouteActive,
  splitMenu,
} from '@/lib/navigation';
import type { MenuItem } from '@/types/menu';
import styles from './Sidebar.module.css';

const {
  BriefcaseIcon,
  BuildingOffice2Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Cog6ToothIcon,
  CubeIcon,
  HomeIcon,
  QueueListIcon,
  ShieldCheckIcon,
  UsersIcon,
  WrenchScrewdriverIcon,
  XMarkIcon,
} = HeroIcons;

interface SidebarProps {
  version: string;
}

const iconMap: Record<string, React.ElementType> = {
  dashboard: HomeIcon,
  home: HomeIcon,
  usuarios: UsersIcon,
  configuracoes: Cog6ToothIcon,
  settings: Cog6ToothIcon,
  adm: ShieldCheckIcon,
  cpanel: ShieldCheckIcon,
  administracao: ShieldCheckIcon,
  empresas: BuildingOffice2Icon,
  clientes: UsersIcon,
  // SPEC GRAF-COM-01.1 §3 — agrupador retrátil "Comercial".
  comercial: BriefcaseIcon,
  commercial: BriefcaseIcon,
  // SPEC GRAF-BASE-01 §3.4 — agrupador "Recursos produtivos".
  productive: CubeIcon,
  recursosprodutivos: CubeIcon,
  productiveresources: CubeIcon,
  productivematerials: CubeIcon,
  productivematerialcategories: CubeIcon,
  // SPEC GRAF-BASE-03 §3.6 — processos e operações produtivas.
  productiveprocesses: QueueListIcon,
  productiveoperations: WrenchScrewdriverIcon,
};

const routeIconMap: Array<{ matcher: string; icon: React.ElementType }> = [
  { matcher: '/dashboard', icon: HomeIcon },
  { matcher: '/usuarios', icon: UsersIcon },
  { matcher: '/clientes', icon: UsersIcon },
  { matcher: '/configuracoes', icon: Cog6ToothIcon },
  { matcher: '/cpanel', icon: ShieldCheckIcon },
  { matcher: '/adm', icon: ShieldCheckIcon },
  { matcher: '/perfis', icon: UsersIcon },
  { matcher: '/empresas', icon: BuildingOffice2Icon },
];

const normalizeKey = (value?: string | null) =>
  value
    ?.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '') ?? '';

const resolveMenuIcon = (item: MenuItem): React.ElementType => {
  const slugKey = normalizeKey(item.slug);
  if (slugKey && iconMap[slugKey]) {
    return iconMap[slugKey];
  }

  const route = item.route?.toLowerCase() ?? '';
  const routeMatch = routeIconMap.find((candidate) => route.startsWith(candidate.matcher));
  return routeMatch?.icon ?? HomeIcon;
};

const MENU_ERROR_MESSAGES: Record<string, string> = {
  forbidden: 'Seu perfil não tem permissão para carregar o menu.',
  network: 'Sem conexão com o servidor.',
  server: 'Não foi possível carregar o menu.',
  unauthorized: 'Sua sessão precisa ser renovada.',
};

export default function Sidebar({ version }: SidebarProps) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const { isSidebarCollapsed, toggleSidebar, isSidebarOpen, closeSidebar } = useLayout();
  const { user, menu, menuState, menuErrorReason, reloadMenu } = useAuth();
  const { company, companies, switchCompany, isSwitchingCompany } = useCompany();

  const asideRef = useRef<HTMLElement | null>(null);
  const previousPathname = useRef(pathname);
  const [expandedMenu, setExpandedMenu] = useState<number | null>(null);

  // A media query só é confiável depois da hidratação; o layout em si é
  // controlado por CSS, esta flag decide apenas comportamento e ARIA.
  const isMobileViewport = useMediaQuery('(max-width: 1024px)');
  const [isViewportResolved, setIsViewportResolved] = useState(false);

  useEffect(() => {
    setIsViewportResolved(true);
  }, []);

  const isDrawer = isViewportResolved && isMobileViewport;
  // O recolhimento é um estado do desktop; na gaveta o menu sempre abre completo.
  const isCollapsedDesktop = !isDrawer && isSidebarCollapsed;

  const { features, administration } = useMemo(() => splitMenu(menu), [menu]);

  // SPEC GRAF-COM-02.1 §2 — apenas UM item é ativo por rota: o de rota mais
  // específica. O ramo aberto e o destaque dos agrupadores derivam desse
  // resultado único, o que impede que `/catalogo` e `/catalogo/categorias`
  // fiquem marcados ao mesmo tempo.
  const activeNavigation = useMemo(
    () => findActiveNavigation(menu, pathname),
    [menu, pathname],
  );

  const activeItemId = activeNavigation?.item.id ?? null;

  const activeAncestorIds = useMemo(
    () => new Set((activeNavigation?.ancestors ?? []).map((item) => item.id)),
    [activeNavigation],
  );

  const activeBranchId = activeNavigation?.ancestors[0]?.id ?? null;

  const closeDrawer = useCallback(() => {
    closeSidebar();
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-menu-trigger]')?.focus();
    });
  }, [closeSidebar]);

  const handleNavigate = useCallback(() => {
    if (!isDrawer) return;

    closeSidebar();
    window.requestAnimationFrame(() => {
      document.getElementById('conteudo')?.focus({ preventScroll: true });
    });
  }, [isDrawer, closeSidebar]);

  const handleParentToggle = useCallback(
    (item: MenuItem) => {
      if (!isDrawer && isSidebarCollapsed) {
        toggleSidebar();
        setExpandedMenu(item.id);
        return;
      }

      setExpandedMenu((current) => (current === item.id ? null : item.id));
    },
    [isDrawer, isSidebarCollapsed, toggleSidebar],
  );

  const handleCompanyChange = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCompanyId = Number(event.target.value);
    if (Number.isNaN(nextCompanyId) || !nextCompanyId) return;
    await switchCompany(nextCompanyId);
  };

  // Pré-carrega as primeiras rotas reais liberadas para o perfil.
  useEffect(() => {
    if (menu.length === 0) return;

    const hrefs = collectMenuRoutes(menu).slice(0, 8);
    hrefs.forEach((href) => router.prefetch(href));
  }, [menu, router]);

  // Mantém aberto apenas o ramo do item ativo (rota mais específica).
  useEffect(() => {
    if (activeBranchId !== null) {
      setExpandedMenu(activeBranchId);
    }
  }, [activeBranchId]);

  // No recolhimento do desktop os submenus deixam de existir visualmente.
  useEffect(() => {
    if (!isDrawer && isSidebarCollapsed) {
      setExpandedMenu(null);
    }
  }, [isDrawer, isSidebarCollapsed]);

  // Navegação fecha a gaveta e devolve o foco ao conteúdo.
  useEffect(() => {
    if (previousPathname.current === pathname) return;

    previousPathname.current = pathname;

    if (!isDrawer) return;

    closeSidebar();
    window.requestAnimationFrame(() => {
      document.getElementById('conteudo')?.focus({ preventScroll: true });
    });
  }, [pathname, isDrawer, closeSidebar]);

  // Trava o scroll do documento enquanto a gaveta está aberta.
  useEffect(() => {
    if (!isDrawer) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = isSidebarOpen ? 'hidden' : previousOverflow;

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isDrawer, isSidebarOpen]);


  // Foco preso na gaveta + Escape para fechar.
  useEffect(() => {
    if (!isDrawer || !isSidebarOpen) return;

    const node = asideRef.current;
    if (!node) return;

    const focusableSelector =
      'a[href], button:not([disabled]), select, input, textarea, [tabindex]:not([tabindex="-1"])';

    const getFocusable = () =>
      Array.from(node.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) => element.offsetParent !== null,
      );

    getFocusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawer, isSidebarOpen, closeDrawer]);

  const renderMenuItem = (item: MenuItem, level = 0): React.ReactNode => {
    const hasChildren = item.children.length > 0;
    const isOpen = expandedMenu === item.id;
    const Icon = resolveMenuIcon(item);

    // Destaque derivado de UM único item ativo (rota mais específica).
    const isLeafActive = !hasChildren && activeItemId === item.id;
    const isParentActive = hasChildren && activeAncestorIds.has(item.id);

    const linkClasses = [
      styles.navLink,
      level > 0 ? styles.submenuLink : '',
      isLeafActive ? styles.active : '',
      isParentActive ? styles.parentActive : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (hasChildren) {
      return (
        <li key={item.id} className={styles.navItem}>
          <button
            type="button"
            className={linkClasses}
            onClick={() => handleParentToggle(item)}
            aria-expanded={isOpen}
            aria-controls={isOpen ? `menu-sub-${item.id}` : undefined}
            data-tooltip={isCollapsedDesktop ? item.name : undefined}
            title={isCollapsedDesktop ? item.name : undefined}
          >
            <span className={styles.iconWrap}>
              <Icon className={styles.icon} aria-hidden="true" />
            </span>
            <span className={styles.name}>{item.name}</span>
            <ChevronDownIcon
              className={`${styles.chevronIcon} ${isOpen ? styles.chevronOpen : ''}`}
              aria-hidden="true"
            />
          </button>

          {isOpen && (!isSidebarCollapsed || isDrawer) ? (
            <ul id={`menu-sub-${item.id}`} className={styles.submenu}>
              {item.children.map((child) => renderMenuItem(child, level + 1))}
            </ul>
          ) : null}
        </li>
      );
    }

    if (!item.route) {
      return (
        <li key={item.id} className={styles.navItem}>
          <span className={`${styles.navLink} ${styles.navLinkStatic}`}>
            <span className={styles.iconWrap}>
              <Icon className={styles.icon} aria-hidden="true" />
            </span>
            <span className={styles.name}>{item.name}</span>
          </span>
        </li>
      );
    }

    return (
      <li key={item.id} className={styles.navItem}>
        <Link
          href={item.route}
          className={linkClasses}
          aria-current={isLeafActive ? 'page' : undefined}
          data-tooltip={isCollapsedDesktop ? item.name : undefined}
          title={isCollapsedDesktop ? item.name : undefined}
          onClick={handleNavigate}
        >
          <span className={styles.iconWrap}>
            <Icon className={styles.icon} aria-hidden="true" />
          </span>
          <span className={styles.name}>{item.name}</span>
        </Link>
      </li>
    );
  };


  const isMeuTrabalhoActive = isMenuRouteActive(pathname, '/meu-trabalho');

  const asideClasses = [
    styles.sidebar,
    isDrawer ? styles.drawer : '',
    !isDrawer && isSidebarCollapsed ? styles.collapsed : '',
    isDrawer && isSidebarOpen ? styles.sidebarOpen : '',
  ]
    .filter(Boolean)
    .join(' ');

  const menuErrorMessage =
    (menuErrorReason && MENU_ERROR_MESSAGES[menuErrorReason]) || MENU_ERROR_MESSAGES.server;

  return (
    <>
      {isDrawer ? (
        <div
          className={`${styles.backdrop} ${isSidebarOpen ? styles.backdropOpen : ''}`}
          onClick={closeDrawer}
          aria-hidden="true"
        />
      ) : null}

      <aside
        id="app-sidebar"
        ref={asideRef}
        className={asideClasses}
        aria-label="Menu lateral"
        aria-hidden={isDrawer && !isSidebarOpen ? true : undefined}
        {...(isDrawer ? { role: 'dialog' as const, 'aria-modal': true } : {})}
      >
        {!isDrawer ? (
          <button
            type="button"
            onClick={toggleSidebar}
            className={`${styles.toggleButton} ${isSidebarCollapsed ? styles.toggleButtonCollapsed : ''}`}
            aria-label={isSidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
            aria-expanded={!isSidebarCollapsed}
            aria-controls="app-sidebar"
            title={isSidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            {isSidebarCollapsed ? (
              <ChevronRightIcon aria-hidden="true" />
            ) : (
              <ChevronLeftIcon aria-hidden="true" />
            )}
          </button>
        ) : null}

        <div className={styles.top}>
          <div className={styles.brand}>
            <div className={styles.brandIdentity}>
              <div className={styles.brandMark} aria-hidden="true">
                <img src="/images/logo_g_branco.png" alt="" className={styles.brandMarkImage} />
              </div>
              <div className={styles.brandText}>
                <span className={styles.brandTitle}>GPROS Gráfica</span>
                <span className={styles.brandSubtitle}>
                  {user?.ds_usuario ?? user?.name ?? 'Sessão ativa'}
                </span>
              </div>
            </div>

            {isDrawer ? (
              <button
                type="button"
                className={styles.closeButton}
                onClick={closeDrawer}
                aria-label="Fechar menu"
              >
                <XMarkIcon aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className={styles.tenantSelectorWrap}>
            <label htmlFor="tenant-selector" className={styles.tenantLabel}>
              Empresa ativa
            </label>
            <select
              id="tenant-selector"
              className={styles.tenantSelector}
              value={company?.company_id ?? ''}
              onChange={handleCompanyChange}
              disabled={isSwitchingCompany}
            >
              {companies.length === 0 ? <option value="">Empresa não definida</option> : null}
              {companies.map((item) => (
                <option key={item.company_id} value={item.company_id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>


        <nav className={styles.nav} aria-label="Navegação principal">
          <ul className={styles.navList}>
            <li className={styles.navItem}>
              <Link
                href="/meu-trabalho"
                className={`${styles.navLink} ${isMeuTrabalhoActive ? styles.active : ''}`}
                aria-current={isMeuTrabalhoActive ? 'page' : undefined}
                data-tooltip={isCollapsedDesktop ? 'Meu Trabalho' : undefined}
                title={isSidebarCollapsed ? 'Meu Trabalho' : undefined}
                onClick={handleNavigate}
              >
                <span className={styles.iconWrap}>
                  <BriefcaseIcon className={styles.icon} aria-hidden="true" />
                </span>
                <span className={styles.name}>Meu Trabalho</span>
              </Link>
            </li>
          </ul>

          {menuState === 'loading' ? (
            <p className={styles.navState} role="status">
              Carregando menu…
            </p>
          ) : null}

          {menuState === 'error' ? (
            <div className={styles.navError} role="alert">
              <span>{menuErrorMessage}</span>
              <button
                type="button"
                className={styles.retryButton}
                onClick={() => {
                  void reloadMenu();
                }}
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          {menuState === 'empty' ? (
            <p className={styles.navState}>Nenhuma funcionalidade liberada para o seu perfil.</p>
          ) : null}

          {menuState === 'ready' && features.length > 0 ? (
            <section className={styles.section} aria-labelledby="nav-funcionalidades">
              <h2 id="nav-funcionalidades" className={styles.sectionTitle}>
                Funcionalidades
              </h2>
              <ul className={styles.navList}>{features.map((item) => renderMenuItem(item))}</ul>
            </section>
          ) : null}

          {menuState === 'ready' && administration.length > 0 ? (
            <section className={styles.section} aria-labelledby="nav-administracao">
              <h2 id="nav-administracao" className={styles.sectionTitle}>
                Administração
              </h2>
              <ul className={styles.navList}>
                {administration.map((item) => renderMenuItem(item))}
              </ul>
            </section>
          ) : null}
        </nav>

        <div className={styles.footer}>
          <div className={styles.footerContent}>
            <div className={styles.logoBox}>
              <img src="/images/logo-gpros.png" alt="GPROS" className={styles.logoImage} />
            </div>
            <span className={styles.footerBrand}>GPROS</span>
            <span className={styles.version}>v{version}</span>
          </div>
        </div>
      </aside>
    </>
  );
}

