'use client';

import { Suspense } from 'react';
import CustomerForm from '../CustomerForm';

export default function NovoClientePage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <CustomerForm mode="create" />
    </Suspense>
  );
}
