'use client';

import { Suspense } from 'react';
import ResourceForm from '../ResourceForm';

export default function NovoRecursoProdutivoPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <ResourceForm mode="create" />
    </Suspense>
  );
}
