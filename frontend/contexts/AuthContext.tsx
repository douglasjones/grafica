'use client';

import { createContext, useState, ReactNode, useEffect, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { setAuthFlashMessage } from '@/lib/authFlash';
import { authService } from '@/services/authService';
import { menuService } from '@/services/menuService';
import type { MenuItem } from '@/types/menu';

const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const WARNING_DURATION_MS = 1 * 60 * 1000;
const PUBLIC_ROUTES = ['/login', '/esqueci-senha', '/change-password'];
const IMPERSONATION_ORIGIN_TOKEN_KEY = 'gpros_impersonation_origin_token';
const IMPERSONATION_ACTIVE_KEY = 'gpros_impersonation_active';

interface User {
  id?: number;
  pk?: number;
  group_id?: number | null;
  name?: string;
  email?: string;
  role?: string;
  ds_usuario?: string;
}

interface Company {
  id?: number;
  company_id: number;
  name: string;
  cnpj?: string;
}

interface AuthContextType {
  user: User | null;
  company: Company | null;
  companies: Company[];
  menu: MenuItem[];
  menuLoading: boolean;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isTransitioning: boolean;
  isIdleWarningVisible: boolean;
  login: (payload: { email: string; password: string; company_id?: number }) => Promise<any>;
  logout: () => Promise<void>;
  switchCompany: (companyId: number) => Promise<void>;
  handleContinueSession: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const isPublicPathname = (pathname: string | null) =>
  Boolean(pathname && PUBLIC_ROUTES.some((route) => pathname.startsWith(route)));

const normalizeCompany = (company: any): Company | null => {
  if (!company) return null;
  const companyId = Number(company.company_id ?? company.id);
  if (!Number.isFinite(companyId) || companyId <= 0) return null;

  return {
    ...company,
    id: company.id ?? companyId,
    company_id: companyId,
  };
};

const normalizeCompanies = (companies: any): Company[] => {
  if (!Array.isArray(companies)) return [];
  return companies.map(normalizeCompany).filter(Boolean) as Company[];
};

const responsePayload = (response: any) => response?.data?.data ?? response?.data ?? response;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname();
  // Browser storage is only available after hydration; loading it here would
  // make the client render differ from the server-rendered fallback.
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [isIdleWarningVisible, setIsIdleWarningVisible] = useState<boolean>(false);

  const idleTimer = useRef<NodeJS.Timeout>();
  const warningTimer = useRef<NodeJS.Timeout>();

  const clearTimers = () => {
    if (warningTimer.current) clearTimeout(warningTimer.current);
    if (idleTimer.current) clearTimeout(idleTimer.current);
  };

  const clearStorage = () => {
    localStorage.removeItem('gpros_token');
    localStorage.removeItem('gpros_user');
    localStorage.removeItem('gpros_company');
    localStorage.removeItem('gpros_companies');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('companies');
    localStorage.removeItem('active_company_id');
    localStorage.removeItem('user_pk');
    localStorage.removeItem(IMPERSONATION_ORIGIN_TOKEN_KEY);
    localStorage.removeItem(IMPERSONATION_ACTIVE_KEY);
  };

  const loadMenu = useCallback(async () => {
    try {
      setMenuLoading(true);
      const data = await menuService.getMenu();
      setMenu(Array.isArray(data) ? data : []);
    } catch {
      setMenu([]);
    } finally {
      setMenuLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const originToken = localStorage.getItem(IMPERSONATION_ORIGIN_TOKEN_KEY);

    try {
      await authService.logout();
    } finally {
      clearTimers();

      if (originToken) {
        try {
          localStorage.setItem('gpros_token', originToken);
          localStorage.removeItem(IMPERSONATION_ORIGIN_TOKEN_KEY);
          localStorage.removeItem(IMPERSONATION_ACTIVE_KEY);

          const response = await authService.me();
          const data = responsePayload(response);

          localStorage.setItem('gpros_user', JSON.stringify(data.user ?? null));
          localStorage.setItem('gpros_company', JSON.stringify(data.company ?? null));
          localStorage.setItem('gpros_companies', JSON.stringify(data.companies ?? []));

          setToken(originToken);
          setUser(data.user);
          setCompany(normalizeCompany(data.company));
          setCompanies(normalizeCompanies(data.companies));
          setIsIdleWarningVisible(false);
          await loadMenu();
          window.location.href = '/cpanel/empresas';
          return;
        } catch {
          clearStorage();
        }
      } else {
        clearStorage();
      }

      setToken(null);
      setUser(null);
      setCompany(null);
      setCompanies([]);
      setMenu([]);
      setMenuLoading(false);
      setIsTransitioning(false);
      setIsIdleWarningVisible(false);
      window.location.href = '/login';
    }
  }, [loadMenu]);

  const startTimers = useCallback(() => {
    warningTimer.current = setTimeout(() => {
      setIsIdleWarningVisible(true);
    }, IDLE_TIMEOUT_MS - WARNING_DURATION_MS);

    idleTimer.current = setTimeout(() => {
      void logout();
    }, IDLE_TIMEOUT_MS);
  }, [logout]);

  const resetTimers = useCallback(() => {
    clearTimers();
    startTimers();
  }, [startTimers]);

  const handleContinueSession = () => {
    setIsIdleWarningVisible(false);
    resetTimers();
  };

  const login = async (payload: { email: string; password: string; company_id?: number }) => {
    setIsTransitioning(true);
    const response = await authService.login(payload);
    const data = responsePayload(response);

    const rawToken = data?.token;
    if (typeof rawToken !== 'string' || !rawToken.trim()) {
      throw new Error('Resposta de autenticação inválida (token ausente).');
    }

    localStorage.setItem('gpros_token', rawToken);
    localStorage.setItem('gpros_user', JSON.stringify(data.user ?? null));
    localStorage.setItem('gpros_company', JSON.stringify(data.company ?? null));
    localStorage.setItem('gpros_companies', JSON.stringify(data.companies ?? []));

    setToken(rawToken);
    setUser(data.user);
    setCompany(normalizeCompany(data.company));
    setCompanies(normalizeCompanies(data.companies));
    if (data.user?.id ?? data.user?.pk) {
      localStorage.setItem('user_pk', String(data.user.id ?? data.user.pk));
    }

    resetTimers();
    return data;
  };

  const switchCompany = async (companyId: number) => {
    const switchResponse = await authService.switchCompany(companyId);
    const switchData = responsePayload(switchResponse);

    if (switchData.token) {
      localStorage.setItem('gpros_token', switchData.token);
      setToken(switchData.token);
    }

    const response = await authService.me();
    const data = responsePayload(response);
    const nextCompany = normalizeCompany(data.company);

    localStorage.setItem('gpros_company', JSON.stringify(nextCompany));
    setCompany(nextCompany);

    if (data.user) {
      localStorage.setItem('gpros_user', JSON.stringify(data.user));
      setUser(data.user);
    }

    if (data.companies) {
      const nextCompanies = normalizeCompanies(data.companies);
      localStorage.setItem('gpros_companies', JSON.stringify(nextCompanies));
      setCompanies(nextCompanies);
    }

    await loadMenu();
  };

  useEffect(() => {
    const path = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : null);

    if (isPublicPathname(path)) {
      setToken(null);
      setUser(null);
      setCompany(null);
      setCompanies([]);
      setMenu([]);
      setMenuLoading(false);
      setIsLoading(false);
      setIsTransitioning(false);
      setIsIdleWarningVisible(false);
      clearTimers();
      return;
    }

    const storedToken = localStorage.getItem('gpros_token');
    if (!storedToken) {
      setMenuLoading(false);
      setIsTransitioning(false);
      return;
    }

    setIsLoading(true);
    authService.me()
      .then(async (response) => {
        const data = responsePayload(response);
        setUser(data.user);
        setCompany(normalizeCompany(data.company));
        setCompanies(normalizeCompanies(data.companies));
        setToken(storedToken);
        resetTimers();
        await loadMenu();
      })
      .catch((error) => {
        if (error?.response?.status === 423 && error?.response?.data?.needsPasswordChange) {
          setMenuLoading(false);
          setIsLoading(false);
          setIsTransitioning(false);
          window.location.href = '/change-password';
          return;
        }

        const apiMessage =
          typeof error?.response?.data?.message === 'string' ? error.response.data.message : null;
        const fallback =
          error?.response?.status === 403
            ? apiMessage || 'Acesso negado para esta empresa ou contexto.'
            : apiMessage || 'Não foi possível validar a sessão. Entre novamente.';

        clearStorage();
        setToken(null);
        setUser(null);
        setCompany(null);
        setCompanies([]);
        setMenu([]);
        setMenuLoading(false);
        setIsTransitioning(false);

        if (!isPublicPathname(path)) {
          setAuthFlashMessage(fallback);
          window.location.href = '/login';
        }
      })
      .finally(() => {
        setIsLoading(false);
        setIsTransitioning(false);
      });
  }, [pathname, loadMenu, resetTimers]);

  useEffect(() => {
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    const eventListener = () => {
      if (token) resetTimers();
    };

    events.forEach(event => window.addEventListener(event, eventListener));

    return () => {
      events.forEach(event => window.removeEventListener(event, eventListener));
      clearTimers();
    };
  }, [token, resetTimers]);

  const value = {
    user,
    company,
    companies,
    menu,
    menuLoading,
    token,
    isAuthenticated: Boolean(token),
    isLoading,
    isTransitioning,
    isIdleWarningVisible,
    login,
    logout,
    switchCompany,
    handleContinueSession,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {isTransitioning ? (
        <LoadingOverlay
          message="Entrando no sistema..."
          detail="Estamos validando sua sessao e preparando o painel inicial."
        />
      ) : null}
    </AuthContext.Provider>
  );
};
