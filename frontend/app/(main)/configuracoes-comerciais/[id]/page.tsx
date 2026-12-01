'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ItemConfigurationWorkspace from '../ItemConfigurationWorkspace';

const BREADCRUMB = 'Comercial / Catálogo / Configuração do item';

/**
 * Rota de **edição/retomada** da configuração (`CB1-E05` + `CB1-E06`).
 *
 * É também o destino de "retomar rascunho" na rota de criação: o rascunho
 * existente é aberto em vez de um segundo ser criado (R8 `C-HOM-01b`).
 */
function EditItemConfigurationContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const parsedId = rawId === undefined ? Number.NaN : Number(rawId);
  const configurationId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : null;

  return (
    <ItemConfigurationWorkspace
      mode="edit"
      catalogItemId={null}
      configurationId={configurationId}
      contextualOrigin={searchParams.get('from')}
    />
  );
}

export default function EditItemConfigurationPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb={BREADCRUMB}
          title="Configuração do item"
          description="Carregando a configuração e as características do item."
          blocks={2}
        />
      }
    >
      <EditItemConfigurationContent />
    </Suspense>
  );
}
