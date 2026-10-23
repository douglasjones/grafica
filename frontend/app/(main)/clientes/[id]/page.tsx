'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import { customerService, type Customer } from '@/services/customerService';
import CustomerForm from '../CustomerForm';

export default function EditarClientePage() {
  return (
    <Suspense fallback={<div style={{ padding: '80px', textAlign: 'center' }}>Carregando...</div>}>
      <EditarClienteContent />
    </Suspense>
  );
}

function EditarClienteContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const customerId = Number(rawId);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const loadCustomer = async () => {
      if (!rawId || !Number.isInteger(customerId) || customerId <= 0) {
        if (!active) return;

        setLoadError('Identificador de cliente inválido.');
        setIsLoading(false);
        return;
      }

      try {
        const data = await customerService.get(customerId);

        if (!active) return;

        setCustomer(data);
      } catch (err: any) {
        if (!active) return;

        const status = err?.response?.status;

        setLoadError(
          status === 404
            ? 'Cliente não encontrado.'
            : err?.response?.data?.message
              || err?.message
              || 'Falha ao carregar o cliente.',
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void loadCustomer();

    return () => {
      active = false;
    };
  }, [customerId, rawId]);

  if (isLoading) {
    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando cliente...</div>;
  }

  if (loadError || !customer) {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb="Comercial / Clientes" origin={contextualOrigin} />

        <div className="page-header">
          <div>
            <h1>Cliente indisponível</h1>
            <p>Não foi possível abrir o cadastro solicitado.</p>
          </div>
        </div>

        <div className="alert alert-danger">{loadError || 'Cliente não encontrado.'}</div>

        <button type="button" className="btn btn-secondary" onClick={() => router.push('/clientes')}>
          Voltar para a lista de clientes
        </button>
      </>
    );
  }

  return <CustomerForm mode="edit" customer={customer} />;
}
