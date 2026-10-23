'use client';

import { createContext, useState, ReactNode, useEffect, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import { resolveSessionExpiredMessage, setAuthFlashMessage } from '@/lib/authFlash';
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

export type MenuLoadState = 'loading' | 'ready' | 'empty' | 'error';
export type MenuErrorReason = 'forbidden' | 'unauthorized' | 'network' | 'server';
export type SessionErrorReason = 'forbidden' | 'network' | 'server';

export interface SessionError {
  reason: SessionErrorReason;
  message: string;
}

interface AuthContextType {
  user: User | null;
  company: Company | null;
  companies: Company[];
  menu: MenuItem[];
  /** Derivado de `menuState` e mantido por compatibilidade com telas existentes. */
  menuLoading: boolean;
  menuState: MenuLoadState;
  menuErrorReason: MenuErrorReason | null;
  reloadMenu: () => Promise<void>;
  /** `false` enquanto a sessão ainda não foi validada (evita redirecionamento precoce). */
  isSessionResolved: boolean;
  sessionError: SessionError | null;
  refreshSession: () => void;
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
  const [menuState, setMenuState] = useState<MenuLoadState>('loading');
  const [menuErrorReason, setMenuErrorReason] = useState<MenuErrorReason | null>(null);
  const menuLoading = menuState === 'loading';
  const [isSessionResolved, setIsSessionResolved] = useState<boolean>(false);
  const [sessionError, setSessionError] = useState<SessionError | null>(null);
  const [sessionKey, setSessionKey] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [isIdleWarningVisible, setIsIdleWarningVisible] = useState<boolean>(false);

  // SPEC GRAF-ESTAB-01 §3.1 — token cuja sessão já foi validada contra a API.
  // Enquanto o token não mudar, a navegação interna entre módulos NÃO refaz
  // `/auth/me` nem `/me/modules` (isso custava 2 requisições + refetch de
  // permissões + piscar do menu a cada clique). A invalidação continua sendo
  // detectada pela primeira resposta 401 de qualquer requisição (interceptor
  // de `services/api.ts`) ou por `refreshSession()`.
  const validatedTokenRef = useRef<string | null>(null);

  const idleTimer = useRef<NodeJS.Timeout>();

  const warningTimer = useRef<NodeJS.Timeout>();

  const clearTimers = () => {
    if (warningTimer.current) clearTimeout(warningTimer.current);
    if (idleTimer.current) clearTimeout(idleTimer.current);
  };

  const clearStorage = () => {
    validatedTokenRef.current = null;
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
    setMenuState('loading');
    setMenuErrorReason(null);

    try {
      const data = await menuService.getMenu();
      const items = Array.isArray(data) ? data : [];
      setMenu(items);
      setMenuState(items.length > 0 ? 'ready' : 'empty');
    } catch (error: any) {
      const status = error?.response?.status;
      setMenu([]);

      if (status === 403) {
        setMenuErrorReason('forbidden');
        setMenuState('error');
        return;
      }

      if (status === 401 || status === 423) {
        setMenuErrorReason('unauthorized');
        setMenuState('empty');
        return;
      }

      setMenuErrorReason(status ? 'server' : 'network');
      setMenuState('error');
    }
  }, []);

  const reloadMenu = useCallback(async () => {
    await loadMenu();
  }, [loadMenu]);

  const refreshSession = useCallback(() => {
    // Revalidação explícita (troca de senha, reentrada, retry): libera o cache
    // de validação e força um novo ciclo de `/auth/me` + menu.
    validatedTokenRef.current = null;
    setSessionKey((current) => current + 1);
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
          validatedTokenRef.current = originToken;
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
      setMenuState('empty');
      setMenuErrorReason(null);
      setSessionError(null);
      setIsSessionResolved(true);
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

    try {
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
      setIsSessionResolved(true);
      setSessionError(null);
      setMenuErrorReason(null);
      // O login já devolve usuário/empresas; o menu lateral continua vindo de
      // `/me/modules`, carregado aqui para que o cache de validação (abaixo) só
      // seja considerado completo quando token E menu estiverem prontos
      // (SPEC GRAF-ESTAB-01 §3.1). Sem isso, a primeira navegação pularia a
      // validação e o menu lateral ficaria vazio.
      await loadMenu();
      validatedTokenRef.current = rawToken;
      if (data.user?.id ?? data.user?.pk) {
        localStorage.setItem('user_pk', String(data.user.id ?? data.user.pk));
      }

      resetTimers();
      return data;
    } finally {
      // SPEC GRAF-ESTAB-02.D2 — o overlay "Entrando no sistema..." pertence a
      // este provider. Sem liberar a transição em sucesso, erro e exceção, a
      // tela permanecia bloqueada após o login: ao navegar para a rota
      // protegida o efeito de validação retorna cedo (token já validado) e
      // ninguém mais desligava `isTransitioning`.
      setIsTransitioning(false);
    }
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

    // `switchCompany` já revalida a sessão com `/auth/me`; o token resultante
    // entra no cache para não repetir a validação na navegação seguinte.
    validatedTokenRef.current =
      (typeof switchData.token === 'string' && switchData.token)
      || localStorage.getItem('gpros_token');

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
      validatedTokenRef.current = null;
      setToken(null);
      setUser(null);
      setCompany(null);
      setCompanies([]);
      setMenu([]);
      setMenuState('empty');
      setMenuErrorReason(null);
      setSessionError(null);
      setIsSessionResolved(true);
      setIsLoading(false);
      setIsTransitioning(false);
      setIsIdleWarningVisible(false);
      clearTimers();
      return;
    }

    const storedToken = localStorage.getItem('gpros_token');
    if (!storedToken) {
      validatedTokenRef.current = null;
      setMenuState('empty');
      setMenuErrorReason(null);
      setSessionError(null);
      setIsSessionResolved(true);
      setIsTransitioning(false);
      return;
    }

    // Sessão já validada para este mesmo token: navegação interna segue sem
    // refazer `/auth/me` + `/me/modules`. Evita 2 requisições (e o refetch de
    // permissões que depende de `menu`) a cada troca de módulo.
    if (validatedTokenRef.current === storedToken) {
      // SPEC GRAF-ESTAB-02.D2 — a navegação interna continua sem refazer
      // `/auth/me`, mas a transição iniciada no login precisa terminar aqui.
      // Antes deste ajuste o retorno antecipado mantinha o overlay ativo de
      // forma permanente.
      setIsTransitioning(false);
      return;
    }

    setIsLoading(true);
    setSessionError(null);
    authService.me()
      .then(async (response) => {
        const data = responsePayload(response);
        setUser(data.user);
        setCompany(normalizeCompany(data.company));
        setCompanies(normalizeCompanies(data.companies));
        setToken(storedToken);
        setIsSessionResolved(true);
        // Marca a sessão como validada para este token: as próximas navegações
        // internas não repetem `/auth/me` nem `/me/modules`.
        validatedTokenRef.current = storedToken;
        resetTimers();
        await loadMenu();
      })
      .catch((error) => {
        const status = error?.response?.status;

        if (status === 423 && error?.response?.data?.needsPasswordChange) {
          setMenuState('empty');
          setMenuErrorReason(null);
          setIsLoading(false);
          setIsTransitioning(false);
          window.location.href = '/change-password';
          return;
        }

        const apiMessage =
          typeof error?.response?.data?.message === 'string' ? error.response.data.message : null;

        // 403 não significa sessão inválida: o token segue válido, mas o
        // contexto/empresa atual não está autorizado. Não deslogamos.
        if (status === 403) {
          setSessionError({
            reason: 'forbidden',
            message: apiMessage || 'Acesso negado para esta empresa ou contexto.',
          });
          setMenu([]);
          setMenuState('empty');
          setMenuErrorReason('forbidden');
          setIsSessionResolved(true);
          setIsLoading(false);
          setIsTransitioning(false);
          return;
        }

        // Falhas transitórias (rede/5xx) também preservam a sessão; a tela
        // oferece nova tentativa em vez de expulsar o usuário.
        if (!status || status >= 500) {
          setSessionError({
            reason: status ? 'server' : 'network',
            message:
              apiMessage
              || 'Não foi possível validar a sessão agora. Verifique a conexão e tente novamente.',
          });
          setMenu([]);
          setMenuState('error');
          setMenuErrorReason(status ? 'server' : 'network');
          setIsSessionResolved(true);
          setIsLoading(false);
          setIsTransitioning(false);
          return;
        }

        const fallback = resolveSessionExpiredMessage(apiMessage);

        clearStorage();
        setToken(null);
        setUser(null);
        setCompany(null);
        setCompanies([]);
        setMenu([]);
        setMenuState('empty');
        setMenuErrorReason(null);
        setSessionError(null);
        setIsSessionResolved(true);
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
  }, [pathname, sessionKey, loadMenu, resetTimers]);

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
    menuState,
    menuErrorReason,
    reloadMenu,
    isSessionResolved,
    sessionError,
    refreshSession,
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
