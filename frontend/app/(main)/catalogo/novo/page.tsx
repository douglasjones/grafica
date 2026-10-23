'use client';

import { Suspense } from 'react';
import CatalogItemForm from '../CatalogItemForm';

export default function NovoItemCatalogoPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <CatalogItemForm mode="create" />
    </Suspense>
  );
}
