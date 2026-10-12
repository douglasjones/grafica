'use client';

import React, { createContext, ReactNode, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';

interface Company {
  id?: number;
  company_id: number;
  name: string;
  cnpj?: string;
}

interface CompanyContextType {
  company: Company | null;
  companies: Company[];
  activeCompanyId: number | null;
  initializeFromLogin: (payload: any) => void;
  switchCompany: (companyId: number) => Promise<void>;
  clearCompanyContext: () => void;
  isSwitchingCompany: boolean;
}

export const CompanyContext = createContext<CompanyContextType | undefined>(undefined);

interface CompanyProviderProps {
  children: ReactNode;
}

export const CompanyProvider = ({ children }: CompanyProviderProps) => {
  const auth = useAuth();
  const [isSwitchingCompany, setIsSwitchingCompany] = useState(false);

  const switchCompany = async (companyId: number) => {
    setIsSwitchingCompany(true);
    try {
      await auth.switchCompany(companyId);
    } finally {
      setIsSwitchingCompany(false);
    }
  };

  const initializeFromLogin = () => {
    // AuthContext owns login/session state.
  };

  const clearCompanyContext = () => {
    localStorage.removeItem('gpros_company');
    localStorage.removeItem('gpros_companies');
  };

  const activeCompanyId = auth.company?.company_id ?? null;

  return (
    <CompanyContext.Provider value={{
      company: auth.company,
      companies: auth.companies,
      activeCompanyId,
      initializeFromLogin,
      switchCompany,
      clearCompanyContext,
      isSwitchingCompany,
    }}>
      {children}
    </CompanyContext.Provider>
  );
};
