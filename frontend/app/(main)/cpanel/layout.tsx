'use client';

import { ReactNode } from 'react';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import { useAuth } from '@/hooks/useAuth';

export default function CpanelLayout({ children }: { children: ReactNode }) {
  const { user, isLoading, menuLoading } = useAuth();

  if (isLoading || menuLoading) {
    return <LoadingOverlay />;
  }

  if (user?.role !== 'superadmin') {
    return <ForbiddenAccess />;
  }

  return <>{children}</>;
}
