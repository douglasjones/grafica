import type { MenuItem } from '@/types/menu';

/**
 * Segmentos de rota que pertencem à área administrativa do produto.
 *
 * A classificação é feita SEMPRE pelo primeiro segmento da rota
 * (ex.: `/cpanel/empresas` -> `cpanel`), nunca por substring, para evitar que
 * rotas de negócio como `/empresas` caiam no grupo de administração.
 */
export const ADMINISTRATION_ROUTE_SEGMENTS = [
  'cpanel',
  'adm',
  'usuarios',
  'perfis',
  'configuracoes',
] as const;

const ADMINISTRATION_SEGMENT_SET = new Set<string>(ADMINISTRATION_ROUTE_SEGMENTS);

export const FEATURES_AREA_LABEL = 'Funcionalidades';
export const ADMINISTRATION_AREA_LABEL = 'Administração';

/**
 * Itens estruturais ocultos da navegação (SPEC GRAF-UI-01.4).
 *
 * "Meu Trabalho" é a entrada operacional única do produto. O Dashboard
 * permanece disponível na API e acessível por URL direta, mas não é destacado
 * no menu lateral nem nos acessos rápidos.
 *
 * A ocultação usa exclusivamente o identificador estável do item (`slug`) —
 * nunca nome, título ou URL — e não constitui um filtro genérico de rotas.
 */
export const HIDDEN_NAVIGATION_SLUGS = ['dashboard'] as const;

const HIDDEN_NAVIGATION_SLUG_SET = new Set<string>(HIDDEN_NAVIGATION_SLUGS);

/** `true` quando o item estrutural está oculto da navegação. */
export const isNavigationItemHidden = (item: MenuItem): boolean =>
  HIDDEN_NAVIGATION_SLUG_SET.has(item.slug);

export type MenuSplit = {
  features: MenuItem[];
  administration: MenuItem[];
};

export type NavigationContext = {
  area: string | null;
  item: MenuItem | null;
};

export type MenuShortcut = {
  id: number;
  name: string;
  route: string;
};

/** Primeiro segmento de uma rota interna, em minúsculas. */
export const firstRouteSegment = (route?: string | null): string | null => {
  if (!route || !route.startsWith('/')) return null;

  const path = route.split(/[?#]/)[0];
  const segment = path.split('/').filter(Boolean)[0];

  return segment ? segment.toLowerCase() : null;
};

/** `true` quando a rota pertence à área administrativa. */
export const isAdministrationDestination = (route?: string | null): boolean => {
  const segment = firstRouteSegment(route);
  return segment ? ADMINISTRATION_SEGMENT_SET.has(segment) : false;
};

/** Rotas navegáveis de uma árvore de menu. */
export const collectMenuRoutes = (items: MenuItem[]): string[] => {
  const routes: string[] = [];

  const walk = (list: MenuItem[]) => {
    list.forEach((item) => {
      if (item.route?.startsWith('/')) {
        routes.push(item.route);
      }

      if (item.children?.length) {
        walk(item.children);
      }
    });
  };

  walk(items);

  return routes;
};

/**
 * `true` quando TODOS os destinos do ramo são administrativos.
 * Nós sem rota (agrupadores) herdam a classificação dos descendentes.
 */
export const isAdministrationBranch = (item: MenuItem): boolean => {
  const routes = collectMenuRoutes([item]);

  if (routes.length === 0) return false;

  return routes.every((route) => isAdministrationDestination(route));
};

/**
 * Remove os itens ocultos da navegação preservando a árvore original.
 *
 * A regra é aplicada na composição compartilhada (`splitMenu`,
 * `resolveNavigationContext` e `collectMenuShortcuts`), de modo que menu
 * lateral, acessos rápidos e contexto de navegação usem a mesma decisão, sem
 * filtros duplicados nos componentes. O menu bruto da API não é alterado.
 */
export const filterNavigationItems = (items: MenuItem[]): MenuItem[] =>
  items
    .filter((item) => !isNavigationItemHidden(item))
    .map((item) =>
      item.children?.length
        ? { ...item, children: filterNavigationItems(item.children) }
        : item,
    );

/**
 * Composição de navegação do shell: menu da API já sem os itens ocultos.
 *
 * SPEC GRAF-COM-B2-ORC-FIX-02 — **não há mais composição local**: o escopo
 * `commercial.quotes` passou a ter rota própria (`/orcamentos`) por migration
 * (`2026_11_25_120200`), então `MenuService::getUserMenu` publica o item em
 * `GET /api/v1/me/modules` e a árvore da API é a única fonte de verdade para o
 * menu lateral, o destaque do item ativo, o contexto de navegação e os acessos
 * rápidos. Entradas sintéticas no frontend foram removidas.
 */
const composeNavigation = (items: MenuItem[]): MenuItem[] => filterNavigationItems(items);

/** Divide o menu da API nas entradas arquiteturais do shell, sem os itens ocultos. */
export const splitMenu = (items: MenuItem[]): MenuSplit => {
  const features: MenuItem[] = [];
  const administration: MenuItem[] = [];

  composeNavigation(items).forEach((item) => {
    if (isAdministrationBranch(item)) {
      administration.push(item);
    } else {
      features.push(item);
    }
  });

  return { features, administration };
};

/** Rota ativa considerando a hierarquia de caminhos. */
export const isMenuRouteActive = (pathname: string, href?: string | null): boolean => {
  if (!pathname || !href) return false;

  if (href === '/cpanel') {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
};

/** Item mais específico da árvore que corresponde à rota atual. */
export const findMenuItemByRoute = (items: MenuItem[], pathname: string): MenuItem | null => {
  let best: MenuItem | null = null;

  const walk = (list: MenuItem[]) => {
    list.forEach((item) => {
      if (item.route && isMenuRouteActive(pathname, item.route)) {
        const bestLength = best?.route?.length ?? 0;

        if (item.route.length > bestLength) {
          best = item;
        }
      }

      if (item.children?.length) {
        walk(item.children);
      }
    });
  };

  walk(items);

  return best;
};

/** Entrada de menu ativa com a cadeia de agrupadores que a contém. */
export type ActiveNavigationEntry = {
  item: MenuItem;
  /** Agrupadores da raiz até o pai direto do item ativo. */
  ancestors: MenuItem[];
};

/**
 * Entrada de menu efetivamente ativa para a rota atual (SPEC GRAF-COM-02.1 §2).
 *
 * A decisão é ÚNICA: vence sempre o item de rota mais específica (maior
 * prefixo). Uma rota genérica como `/catalogo` não é marcada quando uma entrada
 * mais profunda (`/catalogo/categorias`) corresponde à rota atual — é essa
 * exclusividade que elimina o duplo destaque no menu lateral.
 *
 * A cadeia `ancestors` permite que apenas o item ativo e seus agrupadores
 * recebam destaque visual, sem varrer a árvore de novo no componente.
 */
export const findActiveNavigation = (
  items: MenuItem[],
  pathname: string,
): ActiveNavigationEntry | null => {
  let best: ActiveNavigationEntry | null = null;

  const walk = (list: MenuItem[], ancestors: MenuItem[]) => {
    list.forEach((item) => {
      if (item.route && isMenuRouteActive(pathname, item.route)) {
        const bestLength = best?.item.route?.length ?? 0;

        if (item.route.length > bestLength) {
          best = { item, ancestors };
        }
      }

      if (item.children?.length) {
        walk(item.children, [...ancestors, item]);
      }
    });
  };

  walk(composeNavigation(items), []);

  return best;
};

/** Área + item de menu correspondentes à rota atual. */
export const resolveNavigationContext = (
  items: MenuItem[],
  pathname: string,
): NavigationContext => {
  const { features, administration } = splitMenu(items);
  const groups: Array<[string, MenuItem[]]> = [
    [FEATURES_AREA_LABEL, features],
    [ADMINISTRATION_AREA_LABEL, administration],
  ];

  for (const [area, group] of groups) {
    const item = findMenuItemByRoute(group, pathname);

    if (item) {
      return { area, item };
    }
  }

  return { area: null, item: null };
};

/** Atalhos reais (rotas internas, sem duplicidade) liberados para o perfil, sem itens ocultos. */
export const collectMenuShortcuts = (items: MenuItem[]): MenuShortcut[] => {
  const shortcuts: MenuShortcut[] = [];
  const seen = new Set<string>();

  const walk = (list: MenuItem[]) => {
    list.forEach((item) => {
      if (item.route?.startsWith('/') && !seen.has(item.route)) {
        seen.add(item.route);
        shortcuts.push({ id: item.id, name: item.name, route: item.route });
      }

      if (item.children?.length) {
        walk(item.children);
      }
    });
  };

  walk(filterNavigationItems(items));

  return shortcuts;
};
