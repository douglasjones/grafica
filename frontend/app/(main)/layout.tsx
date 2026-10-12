'use client';

import packageJson from '../../package.json';
import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import Sidebar from '@/components/layout/Sidebar';
import { useLayout } from '@/hooks/useLayout';
import { useAuth } from '@/hooks/useAuth';
import AlertDialog from '@/components/ui/AlertDialog';
import LoadingOverlay from '@/components/ui/LoadingOverlay';

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const { isRouting, setIsRouting } = useLayout();
  const { isIdleWarningVisible, handleContinueSession } = useAuth();
  const [countdown, setCountdown] = useState(60);
  const pathname = usePathname();

  useEffect(() => {
    setIsRouting(false);
  }, [pathname, setIsRouting]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isIdleWarningVisible) {
      setCountdown(60);
      timer = setInterval(() => {
        setCountdown((prevCountdown) => {
          if (prevCountdown <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prevCountdown - 1;
        });
      }, 1000);
    }

    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [isIdleWarningVisible]);

  return (
    <AppLayout sidebar={<Sidebar version={packageJson.version} />}>
      {isRouting && <LoadingOverlay />}
      {children}

      {isIdleWarningVisible && (
        <AlertDialog
          type="warning"
          title="Você ainda está aí?"
          message={`Sua sessão será encerrada por inatividade em ${countdown} segundos. Deseja continuar?`}
          onConfirm={handleContinueSession}
          confirmText="Continuar Logado"
        />
      )}
    </AppLayout>
  );
};

export default MainLayout;
