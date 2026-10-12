'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CNPJApiPayload, CNPJService } from '@/services/cnpj.service';

type CNPJFormMode = 'create' | 'edit';

export type CNPJFormState = {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  email: string;
  telefone: string;
  status: 'ativo' | 'inativo';
  inscricao_estadual: string;
  inscricao_municipal: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
};

const emptyForm: CNPJFormState = {
  cnpj: '',
  razao_social: '',
  nome_fantasia: '',
  email: '',
  telefone: '',
  status: 'ativo',
  inscricao_estadual: '',
  inscricao_municipal: '',
  cep: '',
  rua: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

const digitsOnly = (value: string): string => value.replace(/\D/g, '');

const formatCnpjInput = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
};

const formatPhoneInput = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 11);

  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

const formatCepInput = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 8);
  return digits.replace(/^(\d{5})(\d)/, '$1-$2');
};

const firstValidationError = (err: any): string | null => {
  const errors = err?.response?.data?.errors;
  if (!errors || typeof errors !== 'object') {
    return null;
  }

  const firstGroup = Object.values(errors)[0];
  if (!Array.isArray(firstGroup)) {
    return null;
  }

  return typeof firstGroup[0] === 'string' ? firstGroup[0] : null;
};

export const mapFormToApi = (formData: CNPJFormState): CNPJApiPayload => ({
  cnpj: digitsOnly(formData.cnpj),
  razao_social: formData.razao_social,
  nome_fantasia: formData.nome_fantasia || null,
  email: formData.email || null,
  telefone: digitsOnly(formData.telefone) || null,
  status: formData.status,
  inscricao_estadual: formData.inscricao_estadual || null,
  inscricao_municipal: formData.inscricao_municipal || null,
  endereco_completo: {
    cep: digitsOnly(formData.cep),
    rua: formData.rua,
    numero: formData.numero,
    complemento: formData.complemento || null,
    bairro: formData.bairro,
    cidade: formData.cidade,
    uf: formData.uf,
  },
});

type CNPJFormPageProps = {
  mode: CNPJFormMode;
  documentId?: string;
  initialData?: Partial<CNPJFormState>;
};

export default function CNPJFormPage({ mode, documentId, initialData }: CNPJFormPageProps) {
  const router = useRouter();
  const settingsCnpjsPath = '/configuracoes?tab=cnpjs';
  const [formData, setFormData] = useState<CNPJFormState>(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditMode = mode === 'edit';

  useEffect(() => {
    if (!initialData) {
      setFormData(emptyForm);
      return;
    }

    setFormData((prev) => ({
      ...prev,
      ...initialData,
    }));
  }, [initialData]);

  const handleFieldChange = (field: keyof CNPJFormState, value: string) => {
    setError(null);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (mode === 'edit') {
        if (!documentId) {
          throw new Error('ID do CNPJ não informado.');
        }
        await CNPJService.update(documentId, mapFormToApi(formData));
      } else {
        await CNPJService.create(mapFormToApi(formData));
      }

      router.push(settingsCnpjsPath);
    } catch (err: any) {
      console.error(err);
      setError(firstValidationError(err) || err?.response?.data?.message || err?.message || 'Falha ao salvar CNPJ.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="breadcrumb">
        Administração / Configurações / CNPJ
      </div>

      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Editar CNPJ' : 'Novo CNPJ'}</h1>
          <p>{isEditMode ? 'Atualize os dados do CNPJ' : 'Cadastre um novo CNPJ vinculado à empresa'}</p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push(settingsCnpjsPath)}>
            Voltar
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      <form onSubmit={handleSubmit}>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Dados do CNPJ</h3>
              <p>Preencha os dados cadastrais do documento vinculado à empresa.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">CNPJ</label>
                <input
                  className="form-input"
                  placeholder="00.000.000/0000-00"
                  value={formData.cnpj}
                  onChange={(event) => handleFieldChange('cnpj', formatCnpjInput(event.target.value))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Razão social</label>
                <input
                  className="form-input"
                  placeholder="Razão social"
                  value={formData.razao_social}
                  onChange={(event) => handleFieldChange('razao_social', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Nome fantasia</label>
                <input
                  className="form-input"
                  placeholder="Nome fantasia"
                  value={formData.nome_fantasia}
                  onChange={(event) => handleFieldChange('nome_fantasia', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  className="form-input"
                  placeholder="email@empresa.com"
                  value={formData.email}
                  onChange={(event) => handleFieldChange('email', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Telefone</label>
                <input
                  className="form-input"
                  placeholder="(00) 00000-0000"
                  value={formData.telefone}
                  onChange={(event) => handleFieldChange('telefone', formatPhoneInput(event.target.value))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="form-select"
                  value={formData.status}
                  onChange={(event) => handleFieldChange('status', event.target.value as 'ativo' | 'inativo')}
                >
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Inscrição estadual</label>
                <input
                  className="form-input"
                  placeholder="Inscrição estadual"
                  value={formData.inscricao_estadual}
                  onChange={(event) => handleFieldChange('inscricao_estadual', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Inscrição municipal</label>
                <input
                  className="form-input"
                  placeholder="Inscrição municipal"
                  value={formData.inscricao_municipal}
                  onChange={(event) => handleFieldChange('inscricao_municipal', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">CEP</label>
                <input
                  className="form-input"
                  placeholder="00000-000"
                  value={formData.cep}
                  onChange={(event) => handleFieldChange('cep', formatCepInput(event.target.value))}
                />
              </div>

              <div className="form-group full-width">
                <label className="form-label">Rua</label>
                <input
                  className="form-input"
                  placeholder="Rua"
                  value={formData.rua}
                  onChange={(event) => handleFieldChange('rua', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Número</label>
                <input
                  className="form-input"
                  placeholder="Número"
                  value={formData.numero}
                  onChange={(event) => handleFieldChange('numero', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Complemento</label>
                <input
                  className="form-input"
                  placeholder="Complemento"
                  value={formData.complemento}
                  onChange={(event) => handleFieldChange('complemento', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Bairro</label>
                <input
                  className="form-input"
                  placeholder="Bairro"
                  value={formData.bairro}
                  onChange={(event) => handleFieldChange('bairro', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Cidade</label>
                <input
                  className="form-input"
                  placeholder="Cidade"
                  value={formData.cidade}
                  onChange={(event) => handleFieldChange('cidade', event.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">UF</label>
                <input
                  className="form-input"
                  placeholder="UF"
                  value={formData.uf}
                  onChange={(event) => handleFieldChange('uf', event.target.value.toUpperCase().slice(0, 2))}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="form-footer">
          <button type="button" className="btn btn-secondary" onClick={() => router.push(settingsCnpjsPath)}>
            Cancelar
          </button>

          <button type="submit" className={`btn btn-primary${loading ? ' loading' : ''}`} disabled={loading}>
            <span className="btn-text">{loading ? 'Salvando...' : 'Salvar'}</span>
            <div className="spinner" />
          </button>
        </div>
      </form>
    </div>
  );
}
