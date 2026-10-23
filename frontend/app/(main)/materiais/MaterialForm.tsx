'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ClockIcon, PlusIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import AlertDialog from '@/components/ui/AlertDialog';
import EmbeddedFormModal from '@/components/ui/EmbeddedFormModal';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import {
  MATERIAL_TYPE_OPTIONS,
  MATERIAL_UNIT_OPTIONS,
  formatMaterialCost,
  formatMaterialDate,
  materialCategoryService,
  materialService,
  type Material,
  type MaterialCategory,
  type MaterialPayload,
  type MaterialStatus,
  type MaterialType,
  type MaterialUnit,
} from '@/services/materialService';

export type MaterialFormMode = 'create' | 'edit';

type MaterialFormState = {
  material_category_id: string;
  code: string;
  name: string;
  description: string;
  type: MaterialType;
  unit: MaterialUnit;
  reference_cost: string;
  cost_updated_at: string;
  status: MaterialStatus;
  notes: string;
};

type FormErrors = Record<string, string>;

const today = (): string => new Date().toISOString().slice(0, 10);

const emptyForm = (): MaterialFormState => ({
  material_category_id: '',
  code: '',
  name: '',
  description: '',
  type: 'paper',
  unit: 'sheet',
  reference_cost: '',
  cost_updated_at: today(),
  status: 'active',
  notes: '',
});

const formFromMaterial = (material: Material): MaterialFormState => ({
  material_category_id: String(material.material_category_id),
  code: material.code,
  name: material.name,
  description: material.description || '',
  type: material.type,
  unit: material.unit,
  reference_cost: material.reference_cost,
  cost_updated_at: (material.cost_updated_at || today()).slice(0, 10),
  status: material.status,
  notes: material.notes || '',
});

/** Aceita `12,75` e `12.75` e devolve o número usado no payload. */
const parseCost = (value: string): number => {
  const normalized = value.trim().replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : Number.NaN;
};

const extractFieldErrors = (err: any): FormErrors => {
  const errors = err?.response?.data?.errors;

  if (!errors || typeof errors !== 'object') {
    return {};
  }

  return Object.entries(errors).reduce<FormErrors>((accumulator, [key, value]) => {
    if (Array.isArray(value) && typeof value[0] === 'string') {
      accumulator[key] = value[0];
    }

    return accumulator;
  }, {});
};

const firstErrorMessage = (err: any, fallback: string): string => {
  const firstFieldMessage = Object.values(extractFieldErrors(err))[0];

  if (firstFieldMessage) return firstFieldMessage;

  return err?.response?.data?.message || err?.message || fallback;
};

type MaterialFormProps = {
  mode: MaterialFormMode;
  material?: Material;
  /**
   * Modo controlado (SPEC GRAF-UX-03-F4 / DP-06): o formulário é hospedado
   * dentro de um modal já aberto, sem breadcrumb, sem título de página e sem
   * navegação. O registro salvo volta para `onSaved`.
   */
  embedded?: boolean;
  onClose?: () => void;
  onSaved?: (material: Material) => void;
};

export default function MaterialForm({
  mode,
  material,
  embedded = false,
  onClose,
  onSaved,
}: MaterialFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const isEditMode = mode === 'edit';
  const requiredAbility = isEditMode ? 'update' : 'create';

  const [permissionState, setPermissionState] = useState<'loading' | 'allowed' | 'denied'>(
    'loading',
  );
  const [accessError, setAccessError] = useState<string | null>(null);
  const [categories, setCategories] = useState<MaterialCategory[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [form, setForm] = useState<MaterialFormState>(
    material ? formFromMaterial(material) : emptyForm(),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  /**
   * GRAF-UX-03-F4.R1 (P-4.2-4): o modo controlado (`embedded`, criação a partir
   * da ficha técnica) monta o formulário a cada abertura, então o snapshot
   * "limpo" é o estado inicial. No modo página o fechamento continua sendo
   * navegação e nada muda.
   */
  const baselineRef = useRef<MaterialFormState | null>(form);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /** Elemento que pediu a saída: recebe o foco de volta em "Continuar editando". */
  const discardTriggerRef = useRef<HTMLElement | null>(null);

  const hasUnsavedChanges = (): boolean =>
    baselineRef.current !== null
    && JSON.stringify(form) !== JSON.stringify(baselineRef.current);

  const openDiscardConfirm = () => {
    discardTriggerRef.current = document.activeElement as HTMLElement | null;
    setConfirmDiscard(true);
  };

  const continueEditing = () => {
    const trigger = discardTriggerRef.current;

    discardTriggerRef.current = null;
    setConfirmDiscard(false);

    // Sem o gatilho na tela, o foco fica onde está.
    if (trigger && document.contains(trigger)) {
      requestAnimationFrame(() => trigger.focus());
    }
  };

  const requestClose = () => {
    if (isSaving) return;

    if (!embedded) {
      onClose?.();
      return;
    }

    // Diálogo aberto: Esc e clique no fundo continuam editando.
    if (confirmDiscard) {
      continueEditing();
      return;
    }

    if (!hasUnsavedChanges()) {
      onClose?.();
      return;
    }

    openDiscardConfirm();
  };

  const discardAndClose = () => {
    discardTriggerRef.current = null;
    setConfirmDiscard(false);
    onClose?.();
  };
  /**
   * GRAF-UX-03-F4 (P-4): "+ Nova categoria" dentro do modal de material —
   * segundo nível da pilha. Só existe em contexto (a biblioteca já tem a aba
   * de categorias) e só com `materialCategoryService` liberado para criar.
   */
  const [canCreateCategory, setCanCreateCategory] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' });
  const [categoryErrors, setCategoryErrors] = useState<FormErrors>({});
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [categoryNotice, setCategoryNotice] = useState<string | null>(null);
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      try {
        const permissions = await materialService.permissions();

        if (!active) return;

        setPermissionState(permissions[requiredAbility] ? 'allowed' : 'denied');
        setCanCreateCategory(Boolean(permissions.categories?.create));
      } catch (err: any) {
        if (!active) return;

        setAccessError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao validar as permissões de materiais e insumos.',
        );
        setPermissionState('denied');
      }
    };

    void checkAccess();

    return () => {
      active = false;
    };
  }, [requiredAbility]);

  useEffect(() => {
    let active = true;

    const loadCategories = async () => {
      try {
        const options = await materialService.categories();

        if (!active) return;

        const current = material?.category;
        const hasCurrent = current ? options.some((option) => option.id === current.id) : true;

        setCategories(
          current && !hasCurrent
            ? [
                {
                  id: current.id,
                  name: `${current.name} (inativa)`,
                  description: null,
                  status: current.status,
                  status_label: current.status === 'active' ? 'Ativo' : 'Inativo',
                  materials_count: 0,
                  created_at: null,
                  updated_at: null,
                },
                ...options,
              ]
            : options,
        );
      } catch (err: any) {
        if (!active) return;

        setCategories([]);
        setFormError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao carregar as categorias de materiais.',
        );
      } finally {
        if (active) {
          setIsLoadingCategories(false);
        }
      }
    };

    void loadCategories();

    return () => {
      active = false;
    };
  }, [material]);

  useEffect(() => {
    if (material) {
      const next = formFromMaterial(material);

      baselineRef.current = next;
      setForm(next);
    }
  }, [material]);

  const fieldError = (key: string): string | null => errors[key] || null;

  const clearError = (key: string) => {
    setErrors((current) => {
      if (!current[key]) return current;

      const next = { ...current };
      delete next[key];

      return next;
    });
  };

  const updateField = <Key extends keyof MaterialFormState>(
    key: Key,
    value: MaterialFormState[Key],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key as string);
  };

  const currentCost = useMemo(() => formatMaterialCost(material?.reference_cost), [material]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormError(null);
    setErrors({});

    const parsedCost = parseCost(form.reference_cost);

    if (!form.material_category_id) {
      setErrors({ material_category_id: 'Selecione a categoria do material.' });
      return;
    }

    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      setErrors({ reference_cost: 'Informe um custo de referência numérico e não negativo.' });
      return;
    }

    const payload: MaterialPayload = {
      material_category_id: Number(form.material_category_id),
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      type: form.type,
      unit: form.unit,
      reference_cost: parsedCost,
      cost_updated_at: form.cost_updated_at || null,
      status: form.status,
      notes: form.notes.trim() ? form.notes.trim() : null,
    };

    try {
      setIsSaving(true);

      if (isEditMode && material) {
        const saved = await materialService.update(material.id, payload);

        if (embedded) {
          onSaved?.(saved);
          return;
        }

        router.push('/materiais?status=updated');
        return;
      }

      const created = await materialService.create(payload);

      if (embedded) {
        onSaved?.(created);
        return;
      }

      router.push('/materiais?status=created');
    } catch (err: any) {
      setErrors(extractFieldErrors(err));
      setFormError(
        firstErrorMessage(err, 'Falha ao salvar o material. Revise os dados e tente novamente.'),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const openCategoryModal = () => {
    setCategoryForm({ name: '', description: '' });
    setCategoryErrors({});
    setCategoryError(null);
    setCategoryNotice(null);
    setIsCategoryModalOpen(true);
  };

  const closeCategoryModal = () => {
    if (isSavingCategory) return;

    setIsCategoryModalOpen(false);
  };

  /**
   * Cria a categoria de material sem sair do modal do material (P-4): a
   * categoria nasce ativa, entra na lista local e já vem selecionada — o
   * material em preenchimento não perde nada.
   */
  const handleCreateCategory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setCategoryError(null);
    setCategoryErrors({});

    const name = categoryForm.name.trim();

    if (!name) {
      setCategoryErrors({ name: 'Informe o nome da categoria.' });
      return;
    }

    try {
      setIsSavingCategory(true);

      const created = await materialCategoryService.create({
        name,
        description: categoryForm.description.trim() ? categoryForm.description.trim() : null,
        status: 'active',
      });

      setCategories((current) => [
        ...current.filter((category) => category.id !== created.id),
        created,
      ]);
      updateField('material_category_id', String(created.id));
      setCategoryNotice(`Categoria "${created.name}" criada e já selecionada neste material.`);
      setIsCategoryModalOpen(false);
      setCategoryForm({ name: '', description: '' });
    } catch (err: any) {
      setCategoryErrors(extractFieldErrors(err));
      setCategoryError(firstErrorMessage(err, 'Falha ao criar a categoria do material.'));
    } finally {
      setIsSavingCategory(false);
    }
  };


  if (permissionState === 'loading') {
    // Em contexto (GRAF-UX-03-F4) o formulário já está dentro do modal.
    if (embedded) {
      return (
        <EmbeddedFormModal
          open
          title="Novo material"
          titleId="material-embedded-form-title"
          onClose={() => onClose?.()}
        >
          <div className="modal-body" style={{ textAlign: 'center' }}>
            Carregando material...
          </div>
        </EmbeddedFormModal>
      );
    }

    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando material...</div>;
  }

  if (permissionState === 'denied') {
    /**
     * GRAF-UX-03-F4 (CA-UX-16): em contexto a negação acontece dentro do
     * diálogo — nunca troca a página por `ForbiddenAccess` por cima da ficha.
     */
    if (embedded) {
      return (
        <EmbeddedFormModal
          open
          title="Novo material"
          titleId="material-embedded-form-title"
          onClose={() => onClose?.()}
        >
          <div className="modal-body">
            {accessError ? <div className="alert alert-danger">{accessError}</div> : null}
            <p className="form-hint" style={{ marginTop: 0 }}>
              Sem permissão para cadastrar materiais. Peça a um administrador para cadastrar o
              material e volte a esta etapa.
            </p>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => onClose?.()}>
              Fechar
            </button>
          </div>
        </EmbeddedFormModal>
      );
    }

    return (
      <>
        <ContextualBreadcrumbBar
          breadcrumb="Recursos produtivos / Materiais e insumos"
          origin={contextualOrigin}
        />
        {accessError ? <div className="alert alert-danger">{accessError}</div> : null}
        <ForbiddenAccess />
      </>
    );
  }

  const content = (
    <>
      {embedded ? null : (
      <>
      <ContextualBreadcrumbBar
        breadcrumb={
          isEditMode
            ? 'Recursos produtivos / Materiais e insumos / Editar material'
            : 'Recursos produtivos / Materiais e insumos / Novo material'
        }
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Editar material' : 'Novo material'}</h1>
          <p>
            {isEditMode
              ? 'Atualize os dados do material. Alterar o custo de referência gera um novo registro no histórico append-only.'
              : 'Cadastre um material ou insumo gráfico com tipo, unidade e custo de referência por empresa.'}
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger
            mode="contextual"
            pageTitle={isEditMode ? 'Editar material' : 'Novo material'}
          />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.push('/materiais')}
          >
            Voltar
          </button>
        </div>
      </div>

      </>
      )}

      {formError ? <div className="alert alert-danger">{formError}</div> : null}

      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Identificação</h3>
              <p>Categoria, código, nome e classificação do material ou insumo.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">

              <div
                className={`form-group${fieldError('material_category_id') ? ' has-error' : ''}`}
              >
                <label className="form-label" htmlFor="material_category_id">
                  Categoria <span className="req">*</span>
                </label>
                <select
                  id="material_category_id"
                  className="form-select"
                  value={form.material_category_id}
                  onChange={(event) => updateField('material_category_id', event.target.value)}
                  disabled={isLoadingCategories}
                >
                  <option value="">
                    {isLoadingCategories ? 'Carregando categorias...' : 'Selecione a categoria'}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                {fieldError('material_category_id') ? (
                  <div className="form-error">{fieldError('material_category_id')}</div>
                ) : (
                  <div className="form-hint">
                    Somente categorias ativas ficam disponíveis para novos materiais.
                  </div>
                )}
                {categoryNotice ? (
                  <div className="form-hint" role="status" style={{ color: 'var(--success)' }}>
                    {categoryNotice}
                  </div>
                ) : null}
                {embedded && canCreateCategory ? (
                  <div className="contextual-create-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      id="material-create-category"
                      onClick={openCategoryModal}
                    >
                      <PlusIcon className="bi" aria-hidden="true" /> Nova categoria
                    </button>
                  </div>
                ) : null}
              </div>

              <div className={`form-group${fieldError('code') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="code">
                  Código <span className="req">*</span>
                </label>
                <input
                  id="code"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: PAP-COUCHE-300"
                  value={form.code}
                  onChange={(event) => updateField('code', event.target.value.toUpperCase())}
                  maxLength={40}
                />
                {fieldError('code') ? (
                  <div className="form-error">{fieldError('code')}</div>
                ) : (
                  <div className="form-hint">
                    Único por empresa. Aceita letras, números, ponto, hífen, sublinhado e barra.
                  </div>
                )}
              </div>

              <div className={`form-group full-width${fieldError('name') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="name">
                  Nome <span className="req">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: Papel couché 300g"
                  value={form.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  maxLength={150}
                />
                {fieldError('name') ? <div className="form-error">{fieldError('name')}</div> : null}
              </div>

              <div className={`form-group${fieldError('type') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="type">
                  Tipo <span className="req">*</span>
                </label>
                <select
                  id="type"
                  className="form-select"
                  value={form.type}
                  onChange={(event) => updateField('type', event.target.value as MaterialType)}
                >
                  {MATERIAL_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError('type') ? <div className="form-error">{fieldError('type')}</div> : null}
              </div>

              <div className={`form-group${fieldError('unit') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="unit">
                  Unidade de medida <span className="req">*</span>
                </label>
                <select
                  id="unit"
                  className="form-select"
                  value={form.unit}
                  onChange={(event) => updateField('unit', event.target.value as MaterialUnit)}
                >
                  {MATERIAL_UNIT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError('unit') ? <div className="form-error">{fieldError('unit')}</div> : null}
              </div>

              <div className={`form-group${fieldError('status') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="status">
                  Status <span className="req">*</span>
                </label>
                <select
                  id="status"
                  className="form-select"
                  value={form.status}
                  onChange={(event) => updateField('status', event.target.value as MaterialStatus)}
                >
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                </select>
                {fieldError('status') ? (
                  <div className="form-error">{fieldError('status')}</div>
                ) : null}
              </div>


              <div
                className={`form-group full-width${fieldError('description') ? ' has-error' : ''}`}
              >
                <label className="form-label" htmlFor="description">
                  Descrição
                </label>
                <textarea
                  id="description"
                  className="form-textarea"
                  placeholder="Descrição técnica resumida do material"
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                  maxLength={500}
                  rows={3}
                />
                {fieldError('description') ? (
                  <div className="form-error">{fieldError('description')}</div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Custo de referência</h3>
              <p>
                Base de cálculo dos processos produtivos. Cada alteração relevante fica registrada
                no histórico append-only do material.
              </p>
            </div>

            {isEditMode && material ? (
              <div className="form-footer-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => router.push(`/materiais/${material.id}/custos`)}
                >
                  <ClockIcon className="bi" /> Ver histórico
                </button>
              </div>
            ) : null}
          </div>

          <div className="form-card-body">
            {isEditMode && material ? (
              <div className="alert alert-info">
                Custo atual: <strong>{currentCost}</strong> · vigência{' '}
                {formatMaterialDate(material.cost_updated_at)} ·{' '}
                {material.cost_history_count === null
                  ? 'histórico não informado'
                  : `${material.cost_history_count} registro(s) de histórico`}
              </div>
            ) : null}

            <div className="form-grid">
              <div className={`form-group${fieldError('reference_cost') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="reference_cost">
                  Custo de referência <span className="req">*</span>
                </label>
                <input
                  id="reference_cost"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 12,7500"
                  value={form.reference_cost}
                  onChange={(event) => updateField('reference_cost', event.target.value)}
                />
                {fieldError('reference_cost') ? (
                  <div className="form-error">{fieldError('reference_cost')}</div>
                ) : (
                  <div className="form-hint">
                    Aceita até 4 casas decimais. Use vírgula ou ponto como separador.
                  </div>
                )}
              </div>

              <div className={`form-group${fieldError('cost_updated_at') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="cost_updated_at">
                  Vigência do custo
                </label>
                <input
                  id="cost_updated_at"
                  type="date"
                  className="form-input"
                  value={form.cost_updated_at}
                  onChange={(event) => updateField('cost_updated_at', event.target.value)}
                />
                {fieldError('cost_updated_at') ? (
                  <div className="form-error">{fieldError('cost_updated_at')}</div>
                ) : (
                  <div className="form-hint">
                    Data a partir da qual o custo informado passa a valer.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Observações</h3>
              <p>Informações de compra, fornecedor preferencial ou particularidades de uso.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className={`form-group${fieldError('notes') ? ' has-error' : ''}`}>
              <label className="form-label" htmlFor="notes">
                Observações
              </label>
              <textarea
                id="notes"
                className="form-textarea"
                placeholder="Observações internas sobre o material"
                value={form.notes}
                onChange={(event) => updateField('notes', event.target.value)}
                maxLength={2000}
                rows={4}
              />
              {fieldError('notes') ? <div className="form-error">{fieldError('notes')}</div> : null}
            </div>
          </div>
        </div>

        <div className="form-footer">
          <div className="form-footer-hint">
            Campos com <span className="req">*</span> são obrigatórios
          </div>

          <div className="form-footer-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => (embedded ? requestClose() : router.push('/materiais'))}
              disabled={isSaving}
            >
              Cancelar
            </button>

            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Salvando...' : isEditMode ? 'Salvar alterações' : 'Cadastrar material'}
            </button>
          </div>
        </div>
      </form>

      {/* P-4.2: segundo nível da pilha — "+ Nova categoria" do material. */}
      <EmbeddedFormModal
        open={isCategoryModalOpen}
        title="Nova categoria de material"
        titleId="material-category-embedded-title"
        size="md"
        isBusy={isSavingCategory}
        onClose={closeCategoryModal}
      >
        <form onSubmit={(event) => void handleCreateCategory(event)} noValidate>
          <div className="modal-body">
            {categoryError ? <div className="alert alert-danger">{categoryError}</div> : null}

            <div className="form-grid">
              <div
                className={`form-group full-width${categoryErrors.name ? ' has-error' : ''}`}
              >
                <label className="form-label" htmlFor="embedded_category_name">
                  Nome <span className="req">*</span>
                </label>
                <input
                  id="embedded_category_name"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: Papéis e substratos"
                  value={categoryForm.name}
                  onChange={(event) =>
                    setCategoryForm((current) => ({ ...current, name: event.target.value }))
                  }
                  maxLength={120}
                />
                {categoryErrors.name ? (
                  <div className="form-error">{categoryErrors.name}</div>
                ) : null}
              </div>

              <div
                className={`form-group full-width${categoryErrors.description ? ' has-error' : ''}`}
              >
                <label className="form-label" htmlFor="embedded_category_description">
                  Descrição
                </label>
                <textarea
                  id="embedded_category_description"
                  className="form-input"
                  rows={3}
                  placeholder="Detalhe o uso típico desta categoria dentro do processo produtivo."
                  value={categoryForm.description}
                  onChange={(event) =>
                    setCategoryForm((current) => ({ ...current, description: event.target.value }))
                  }
                  maxLength={500}
                />
                {categoryErrors.description ? (
                  <div className="form-error">{categoryErrors.description}</div>
                ) : null}
              </div>
            </div>

            <p className="form-hint" style={{ marginTop: 12 }}>
              A categoria é criada ativa e já fica selecionada neste material, sem perder o que você
              preencheu.
            </p>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={closeCategoryModal}
              disabled={isSavingCategory}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSavingCategory}>
              {isSavingCategory ? 'Salvando...' : 'Cadastrar categoria'}
            </button>
          </div>
        </form>
      </EmbeddedFormModal>
    </>
  );

  if (!embedded) return content;

  return (
    <>
      <EmbeddedFormModal
        open
        title={isEditMode ? 'Editar material' : 'Novo material'}
        titleId="material-embedded-form-title"
        isBusy={isSaving}
        onClose={requestClose}
      >
        {content}
      </EmbeddedFormModal>

      {/* GRAF-UX-03-F4.R1 (P-4.2-4): sair com dados digitados pede confirmação. */}
      {confirmDiscard ? (
        <AlertDialog
          type="warning"
          title="Descartar preenchimento"
          message="Os dados deste material ainda não foram salvos. Fechar agora descarta o que você preencheu."
          cancelText="Continuar editando"
          confirmText="Descartar alterações"
          onClose={continueEditing}
          onConfirm={discardAndClose}
        />
      ) : null}
    </>
  );
}

