'use client';

import { Suspense } from 'react';
import MaterialForm from '../MaterialForm';

export default function NovoMaterialPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <MaterialForm mode="create" />
    </Suspense>
  );
}
