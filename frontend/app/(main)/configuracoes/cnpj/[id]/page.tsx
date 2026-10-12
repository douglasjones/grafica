'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import LoadingOverlay from '@/components/ui/LoadingOverlay';
import CNPJFormPage, { CNPJFormState } from '../CNPJFormPage';
import { CNPJService } from '@/services/cnpj.service';

const mapApiDataToForm = (data: any): Partial<CNPJFormState> => ({
  cnpj: data?.cnpj || '',
  razao_social: data?.razao_social || '',
  nome_fantasia: data?.nome_fantasia || '',
  email: data?.email || '',
  telefone: data?.telefone || '',
  status: data?.status || 'ativo',
  inscricao_estadual: data?.inscricao_estadual || '',
  inscricao_municipal: data?.inscricao_municipal || '',
  cep: data?.endereco_completo?.cep || '',
  rua: data?.endereco_completo?.rua || '',
  numero: data?.endereco_completo?.numero || '',
  complemento: data?.endereco_completo?.complemento || '',
  bairro: data?.endereco_completo?.bairro || '',
  cidade: data?.endereco_completo?.cidade || '',
  uf: data?.endereco_completo?.uf || '',
});

export default function EditarCNPJPage() {
  const { id } = useParams<{ id: string }>();
  const [formData, setFormData] = useState<Partial<CNPJFormState> | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const document = await CNPJService.getById(id);
        setFormData(mapApiDataToForm(document));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      void load();
    }
  }, [id]);

  if (loading) {
    return <LoadingOverlay />;
  }

  return <CNPJFormPage mode="edit" documentId={id} initialData={formData} />;
}
