'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLayout } from '@/hooks/useLayout';
import { useAuth } from '@/hooks/useAuth';
import { useCompany } from '@/hooks/useCompany';
import type { MenuItem } from '@/types/menu';
import styles from './Sidebar.module.css';
import * as HeroIcons from '@heroicons/react/24/outline';

const {
  HomeIcon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Squares2X2Icon,
  BanknotesIcon,
  ArrowRightOnRectangleIcon,
  Cog6ToothIcon,
  ShieldCheckIcon,
  UsersIcon,
  ChartBarSquareIcon,
} = HeroIcons;

interface SidebarProps {
  version: string;
}

type SectionKey = 'principal' | 'gestao' | 'administracao';

const MENU_SECTIONS: Array<{ key: SectionKey; title: string }> = [
  { key: 'principal', title: 'Principal' },
  { key: 'gestao', title: 'Gestao' },
  { key: 'administracao', title: 'Administracao' },
];

const iconMap: Record<string, React.ElementType> = {
  dashboard: HomeIcon,
  home: HomeIcon,
  principal: Squares2X2Icon,
  comercial: BriefcaseIcon,
  crm: BriefcaseIcon,
  usuarios: UsersIcon,
  financeiro: BanknotesIcon,
  configuracoes: Cog6ToothIcon,
  settings: Cog6ToothIcon,
  adm: ShieldCheckIcon,
  cpanel: ShieldCheckIcon,
  administracao: ShieldCheckIcon,
  relatorios: ChartBarSquareIcon,
  empresas: BuildingOffice2Icon,
};

const routeIconMap: Array<{ matcher: string; icon: React.ElementType }> = [
  { matcher: '/dashboard', icon: HomeIcon },
  { matcher: '/comercial', icon: BriefcaseIcon },
  { matcher: '/usuarios', icon: UsersIcon },
  { matcher: '/financeiro', icon: BanknotesIcon },
  { matcher: '/configuracoes', icon: Cog6ToothIcon },
  { matcher: '/cpanel', icon: ShieldCheckIcon },
  { matcher: '/relatorios', icon: ChartBarSquareIcon },
  { matcher: '/empresas', icon: BuildingOffice2Icon },
];

const resolveSection = (item: MenuItem): SectionKey => {
  if (item.slug === 'dashboard') {
    return 'principal';
  }

  if (item.slug === 'adm' || item.slug === 'cpanel') {
    return 'administracao';
  }

  return 'gestao';
};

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

const isMenuRouteActive = (pathname: string, href?: string | null) => {
  if (!href) return false;

  if (href === '/cpanel') {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
};

export default function Sidebar({ version }: SidebarProps) {
  const { isSidebarCollapsed, toggleSidebar } = useLayout();
  const { user, logout, menu, menuLoading } = useAuth();
  const { company, companies, switchCompany, isSwitchingCompany } = useCompany();
  const pathname = usePathname();
  const router = useRouter();
  const [expandedMenu, setExpandedMenu] = useState<number | null>(null);

  const effectiveMenu = useMemo(() => {
    return menu.map((item) => {
      if (item.slug !== 'cpanel') {
        return item;
      }

      const companyChild = item.children.find(
        (child) => child.route === '/cpanel/empresas' || child.route === '/cpanel/companies',
      );
      const globalSettingsChild = item.children.find(
        (child) =>
          child.route === '/cpanel/configuracoes-globais' || child.route === '/cpanel/settings',
      );

      return {
        ...item,
        route: null,
        children: [
          {
            id: item.id * 1000 + 1,
            name: 'Dashboard',
            slug: 'cpanel-dashboard',
            route: '/cpanel',
            icon: 'chart-bar',
            children: [],
          },
          {
            id: companyChild?.id ?? item.id * 1000 + 2,
            name: 'Gerenciar Empresas',
            slug: companyChild?.slug ?? 'manage-companies',
            route: '/cpanel/empresas',
            icon: companyChild?.icon ?? 'database',
            children: [],
          },
          {
            id: globalSettingsChild?.id ?? item.id * 1000 + 3,
            name: 'Configurações Globais',
            slug: globalSettingsChild?.slug ?? 'global-settings',
            route: '/cpanel/settings',
            icon: globalSettingsChild?.icon ?? 'sliders',
            children: [],
          },
        ],
      };
    });
  }, [menu]);

  const groupedMenu = useMemo(() => {
    const grouped: Record<SectionKey, MenuItem[]> = {
      principal: [],
      gestao: [],
      administracao: [],
    };

    effectiveMenu.forEach((item) => {
      grouped[resolveSection(item)].push(item);
    });

    return grouped;
  }, [effectiveMenu]);

  const toggleSubmenu = useCallback((pk: number) => {
    setExpandedMenu((current) => (current === pk ? null : pk));
  }, []);

  useEffect(() => {
    if (effectiveMenu.length === 0) return;

    const hrefs = new Set<string>();

    const collectHrefs = (items: MenuItem[]) => {
      items.forEach((item) => {
        if (item.route?.startsWith('/')) {
          hrefs.add(item.route);
        }
        if (item.children.length > 0) {
          collectHrefs(item.children);
        }
      });
    };

    collectHrefs(effectiveMenu);

    let count = 0;
    Array.from(hrefs).some((href) => {
      if (count >= 8) return true;
      router.prefetch(href);
      count += 1;
      return false;
    });
  }, [effectiveMenu, router]);

  useEffect(() => {
    for (const item of effectiveMenu) {
      if (item.children.some((child) => isMenuRouteActive(pathname, child.route))) {
        setExpandedMenu(item.id);
        return;
      }
    }
  }, [pathname, effectiveMenu]);

  const handleCompanyChange = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCompanyId = Number(event.target.value);
    if (Number.isNaN(nextCompanyId) || !nextCompanyId) return;
    await switchCompany(nextCompanyId);
  };

  const renderMenuItem = (item: MenuItem, level = 0) => {
    const hasChildren = item.children.length > 0;
    const isOpen = expandedMenu === item.id;
    const Icon = resolveMenuIcon(item);

    const hasActiveChild =
      hasChildren && item.children.some((child) => isMenuRouteActive(pathname, child.route));
    const isChildActive = !hasChildren && isMenuRouteActive(pathname, item.route);
    const isParentExpanded = hasChildren && (isOpen || hasActiveChild);

    const containerClasses = [
      styles.navLinkContainer,
      level > 0 ? styles.submenuItemContainer : '',
      hasChildren ? styles.parentContainer : '',
      isChildActive ? styles.active : '',
      isParentExpanded ? styles.expanded : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <li key={item.id} className={styles.navItem}>
        <div className={containerClasses}>
          {item.route ? (
            <Link
              href={item.route}
              className={styles.navLink}
              data-tooltip={isSidebarCollapsed ? item.name : undefined}
              title={isSidebarCollapsed ? item.name : undefined}
              onClick={(event) => {
                if (hasChildren) {
                  event.preventDefault();
                  toggleSubmenu(item.id);
                }
              }}
            >
              <span className={styles.iconWrap}>
                <Icon className={styles.icon} />
              </span>
              <span className={styles.name}>{item.name}</span>
            </Link>
          ) : (
            <button
              type="button"
              className={styles.navLink}
              data-tooltip={isSidebarCollapsed ? item.name : undefined}
              title={isSidebarCollapsed ? item.name : undefined}
              onClick={() => {
                if (hasChildren) {
                  toggleSubmenu(item.id);
                }
              }}
            >
              <span className={styles.iconWrap}>
                <Icon className={styles.icon} />
              </span>
              <span className={styles.name}>{item.name}</span>
            </button>
          )}

          {hasChildren && !isSidebarCollapsed ? (
            <button
              type="button"
              onClick={() => toggleSubmenu(item.id)}
              className={`${styles.submenuToggle} ${isOpen ? styles.submenuToggleOpen : ''}`}
            >
              <ChevronDownIcon className={styles.chevronIcon} />
            </button>
          ) : null}
        </div>

        {hasChildren && isOpen && !isSidebarCollapsed ? (
          <ul className={styles.submenu}>{item.children.map((child) => renderMenuItem(child, level + 1))}</ul>
        ) : null}
      </li>
    );
  };

  return (
    <aside className={`${styles.sidebar} ${isSidebarCollapsed ? styles.collapsed : ''}`}>
      <button
        type="button"
        onClick={toggleSidebar}
        className={`${styles.toggleButton} ${isSidebarCollapsed ? styles.toggleButtonCollapsed : ''}`}
      >
        {isSidebarCollapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
      </button>

      <div className={styles.top}>
        <div className={styles.brand}>
          <div className={styles.brandIdentity}>
            <div className={styles.brandMark}>AG</div>
            <div className={styles.brandText}>
              <span className={styles.brandTitle}>{user?.ds_usuario ?? 'Usuario'}</span>
              <span className={styles.brandSubtitle}>{company?.name ?? 'Empresa nao definida'}</span>
            </div>
          </div>

          <button type="button" className={styles.logoutButton} title="Sair" onClick={logout}>
            <ArrowRightOnRectangleIcon />
          </button>
        </div>

        <div className={styles.tenantSelectorWrap}>
          <label htmlFor="tenant-selector" className={styles.tenantLabel}>
            Tenant
          </label>
          <select
            id="tenant-selector"
            className={styles.tenantSelector}
            value={company?.company_id ?? ''}
            onChange={handleCompanyChange}
            disabled={isSwitchingCompany}
          >
            {companies.length === 0 ? <option value="">Empresa nao definida</option> : null}
            {companies.map((item) => (
              <option key={item.company_id} value={item.company_id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

      </div>

      <nav className={styles.nav}>
        {menuLoading ? (
          <div className={styles.navState}>Carregando...</div>
        ) : !effectiveMenu.length ? (
          <div className={styles.navState}>Sem acesso</div>
        ) : (
          MENU_SECTIONS.map((section) => {
            const items = groupedMenu[section.key];
            if (items.length === 0) return null;

            return (
              <section key={section.key} className={styles.section}>
                <h2 className={styles.sectionTitle}>{section.title}</h2>
                <ul className={styles.navList}>{items.map((item) => renderMenuItem(item))}</ul>
              </section>
            );
          })
        )}
      </nav>

      <div className={styles.footer}>
        <div className={styles.footerContent}>
          <div className={styles.logoBox}>
            <img
              src="/images/logo-gpros.png"
              alt="GPROS"
              className={styles.logoImage}
            />
          </div>
          <span className={styles.footerBrand}>GPROS</span>
          <span className={styles.version}>v{version}</span>
        </div>
      </div>
    </aside>
  );
}
