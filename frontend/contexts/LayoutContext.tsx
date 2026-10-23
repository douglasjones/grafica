'use client';

import { createContext, useState, ReactNode, useContext, Dispatch, SetStateAction, useCallback } from 'react';

interface LayoutContextType {
  /** Recolhimento do menu lateral no desktop (somente em memória de sessão). */
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  /** Gaveta do menu lateral em telas menores que 1024px. */
  isSidebarOpen: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  isRouting: boolean;
  setIsRouting: Dispatch<SetStateAction<boolean>>;
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider = ({ children }: { children: ReactNode }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);
  }, []);

  const openSidebar = useCallback(() => {
    setIsSidebarOpen(true);
  }, []);

  const closeSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  // SPEC GRAF-ESTAB-01 §5 — o toast do layout não expira sozinho: permanece
  // até o usuário fechar (WCAG 2.2.1) e é anunciado por leitores de tela.
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'success') => {
    setToast({ message, type });
  };

  const value = {
    isSidebarCollapsed,
    toggleSidebar,
    isSidebarOpen,
    openSidebar,
    closeSidebar,
    isRouting,
    setIsRouting,
    showToast,
  };

  return (
    <LayoutContext.Provider value={value}>
      {children}
      {toast && (
        <div className={`toast-container show`}>
          <div
            className={`toast toast-${toast.type}`}
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          >
            <div className="toast-content">
              {toast.message}
            </div>
            <button
              type="button"
              className="toast-close"
              aria-label="Fechar notificação"
              onClick={() => setToast(null)}
            >
              x
            </button>
          </div>
        </div>
      )}
    </LayoutContext.Provider>
  );
};

