'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import { materialService, type Material } from '@/services/materialService';
import MaterialForm from '../MaterialForm';

export default function EditarMaterialPage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <EditarMaterialContent />
    </Suspense>
  );
}

function EditarMaterialContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const materialId = Number(rawId);

  const [material, setMaterial] = useState<Material | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadMaterial = async () => {
      if (!rawId || !Number.isInteger(materialId) || materialId <= 0) {
        if (!active) return;

        setLoadError('Identificador de material inválido.');
        setIsLoading(false);
        return;
      }

      try {
        const data = await materialService.get(materialId);

        if (!active) return;

        setMaterial(data);
      } catch (err: any) {
        if (!active) return;

        const status = err?.response?.status;

        setLoadError(
          status === 404
            ? 'Material não encontrado.'
            : err?.response?.data?.message
              || err?.message
              || 'Falha ao carregar o material.',
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadMaterial();

    return () => {
      active = false;
    };
  }, [materialId, rawId]);

  if (isLoading) {
    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando material...</div>;
  }

  if (loadError || !material) {
    return (
      <>
        <ContextualBreadcrumbBar
          breadcrumb="Recursos produtivos / Materiais e insumos"
          origin={contextualOrigin}
        />

        <div className="page-header">
          <div>
            <h1>Material indisponível</h1>
            <p>Não foi possível abrir o material solicitado.</p>
          </div>
        </div>

        <div className="alert alert-danger">{loadError || 'Material não encontrado.'}</div>

        <button type="button" className="btn btn-secondary" onClick={() => router.push('/materiais')}>
          Voltar para a lista de materiais
        </button>
      </>
    );
  }

  return <MaterialForm mode="edit" material={material} />;
}
