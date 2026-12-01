'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import PageSkeleton from '@/components/ui/PageSkeleton';
import ItemConfigurationWorkspace from '../ItemConfigurationWorkspace';

const BREADCRUMB = 'Comercial / Catálogo / Configuração do item';

/**
 * Rota de **criação** da configuração de um item (`CB1-E04`).
 *
 * O item vem por `?item=<id>` — é o parâmetro que a ação "Configurar" do
 * catálogo envia. Sem ele (ou com valor inválido) o workspace mostra o estado
 * de erro com o caminho de volta, em vez de escolher um item por conta própria.
 */
function NewItemConfigurationContent() {
  const searchParams = useSearchParams();
  const rawItem = searchParams.get('item');
  const parsedItem = rawItem === null ? Number.NaN : Number(rawItem);
  const catalogItemId = Number.isInteger(parsedItem) && parsedItem > 0 ? parsedItem : null;

  return (
    <ItemConfigurationWorkspace
      mode="create"
      catalogItemId={catalogItemId}
      configurationId={null}
      contextualOrigin={searchParams.get('from')}
    />
  );
}

export default function NewItemConfigurationPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton
          breadcrumb={BREADCRUMB}
          title="Configuração do item"
          description="Carregando o item e as características configuráveis."
          blocks={2}
        />
      }
    >
      <NewItemConfigurationContent />
    </Suspense>
  );
}
