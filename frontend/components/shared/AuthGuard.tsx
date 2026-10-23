'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Button from '@/components/ui/Button';
import ErrorState from '@/components/feedback/ErrorState';
import Loading from '@/components/feedback/Loading';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import { useAuth } from '@/hooks/useAuth';
import styles from './AuthGuard.module.css';

type AuthGuardProps = {
  children: React.ReactNode;
};

/**
 * Barreira de autenticação do shell.
 *
 * - Enquanto a sessão não foi validada, nada da página é renderizado
 *   (evita redirecionamento precoce e "flash" de conteúdo protegido).
 * - 403 não desloga: mostra o estado de permissão negada.
 * - Falha de rede/5xx mantém a sessão e oferece nova tentativa.
 * - Sem sessão válida, redireciona para `/login` preservando o destino.
 */
export default function AuthGuard({ children }: AuthGuardProps) {
  const { isAuthenticated, isSessionResolved, sessionError, refreshSession } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const mustRedirect = isSessionResolved && !isAuthenticated && !sessionError;

  useEffect(() => {
    if (!mustRedirect) return;

    const search = typeof window !== 'undefined' ? window.location.search : '';
    const target = `${pathname ?? '/'}${search}`;

    router.replace(`/login?from=${encodeURIComponent(target)}`);
  }, [mustRedirect, pathname, router]);

  if (!isSessionResolved) {
    return (
      <div className={styles.gate} role="status" aria-live="polite">
        <Loading message="Validando sua sessão..." />
      </div>
    );
  }

  if (sessionError?.reason === 'forbidden') {
    return <ForbiddenAccess />;
  }

  if (sessionError) {
    return (
      <div className={styles.errorPanel}>
        <ErrorState message={sessionError.message} />
        <Button
          variant="secondary"
          onClick={() => {
            refreshSession();
          }}
        >
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className={styles.gate} role="status" aria-live="polite">
        <Loading message="Redirecionando para o login..." />
      </div>
    );
  }

  return <>{children}</>;
}
