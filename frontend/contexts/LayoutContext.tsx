'use client';

import { createContext, useState, ReactNode, useContext, Dispatch, SetStateAction } from 'react';

interface LayoutContextType {
  isSidebarCollapsed: boolean;
  toggleSidebar: () => void;
  isRouting: boolean;
  setIsRouting: Dispatch<SetStateAction<boolean>>;
  showToast: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider = ({ children }: { children: ReactNode }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => !prev);
  };

  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const value = {
    isSidebarCollapsed,
    toggleSidebar,
    isRouting,
    setIsRouting,
    showToast,
  };

  return (
    <LayoutContext.Provider value={value}>
      {children}
      {toast && (
        <div className={`toast-container show`}>
          <div className={`toast toast-${toast.type}`}>
            <div className="toast-content">
              {toast.message}
            </div>
          </div>
        </div>
      )}
    </LayoutContext.Provider>
  );
};
