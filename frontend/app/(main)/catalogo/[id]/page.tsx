'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import { catalogItemService, type CatalogItem } from '@/services/catalogService';
import CatalogItemForm from '../CatalogItemForm';

export default function EditarItemCatalogoPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <EditarItemCatalogoContent />
    </Suspense>
  );
}

function EditarItemCatalogoContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const itemId = Number(rawId);

  const [item, setItem] = useState<CatalogItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadItem = async () => {
      if (!rawId || !Number.isInteger(itemId) || itemId <= 0) {
        if (!active) return;

        setLoadError('Identificador de item inválido.');
        setIsLoading(false);
        return;
      }

      try {
        const data = await catalogItemService.get(itemId);

        if (!active) return;

        setItem(data);
      } catch (err: any) {
        if (!active) return;

        const status = err?.response?.status;

        setLoadError(
          status === 404
            ? 'Item de catálogo não encontrado.'
            : err?.response?.data?.message
              || err?.message
              || 'Falha ao carregar o item do catálogo.',
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadItem();

    return () => {
      active = false;
    };
  }, [itemId, rawId]);

  if (isLoading) {
    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando item do catálogo...</div>;
  }

  if (loadError || !item) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb="Comercial / Catálogo" origin={contextualOrigin} />

        <div className="page-header">
          <div>
            <h1>Item indisponível</h1>
            <p>Não foi possível abrir o item de catálogo solicitado.</p>
          </div>
        </div>

        <div className="alert alert-danger">
          {loadError || 'Item de catálogo não encontrado.'}
        </div>

        <button type="button" className="btn btn-secondary" onClick={() => router.push('/catalogo')}>
          Voltar para a lista do catálogo
        </button>
      </>
    );
  }

  return <CatalogItemForm mode="edit" item={item} />;
}
