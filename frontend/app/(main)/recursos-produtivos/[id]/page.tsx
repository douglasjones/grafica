'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import {
  productiveResourceService,
  type ProductiveResource,
} from '@/services/productiveResourceService';
import ResourceForm from '../ResourceForm';

export default function EditarRecursoProdutivoPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <EditarRecursoProdutivoContent />
    </Suspense>
  );
}

function EditarRecursoProdutivoContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const resourceId = Number(rawId);

  const [resource, setResource] = useState<ProductiveResource | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadResource = async () => {
      if (!rawId || !Number.isInteger(resourceId) || resourceId <= 0) {
        if (!active) return;

        setLoadError('Identificador de recurso produtivo inválido.');
        setIsLoading(false);
        return;
      }

      try {
        const data = await productiveResourceService.get(resourceId);

        if (!active) return;

        setResource(data);
      } catch (err: any) {
        if (!active) return;

        const status = err?.response?.status;

        setLoadError(
          status === 404
            ? 'Recurso produtivo não encontrado.'
            : err?.response?.data?.message
              || err?.message
              || 'Falha ao carregar o recurso produtivo.',
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadResource();

    return () => {
      active = false;
    };
  }, [rawId, resourceId]);

  if (isLoading) {
    return (
      <div style={{ padding: '80px', textAlign: 'center' }}>Carregando recurso produtivo...</div>
    );
  }

  if (loadError || !resource) {
    return (
      <>
        <ContextualBreadcrumbBar
          breadcrumb="Recursos produtivos / Máquinas e equipamentos"
          origin={contextualOrigin}
        />

        <div className="page-header">
          <div>
            <h1>Recurso produtivo indisponível</h1>
            <p>Não foi possível abrir o recurso produtivo solicitado.</p>
          </div>
        </div>

        <div className="alert alert-danger">
          {loadError || 'Recurso produtivo não encontrado.'}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => router.push('/recursos-produtivos')}
        >
          Voltar para a lista de recursos produtivos
        </button>
      </>
    );
  }

  return <ResourceForm mode="edit" resource={resource} />;
}
