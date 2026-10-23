'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import AlertDialog from '@/components/ui/AlertDialog';
import Tabs, { type TabsItem } from '@/components/ui/Tabs';
import {
  CATALOG_ATTRIBUTE_VALUE_TYPE_OPTIONS,
  CATALOG_MODALITY_OPTIONS,
  CATALOG_UNIT_OPTIONS,
  catalogAttributeValueTypeHint,
  catalogItemService,
  type CatalogAttributeValueType,
  type CatalogCategory,
  type CatalogItem,
  type CatalogItemPayload,
  type CatalogModality,
  type CatalogStatus,
  type CatalogUnit,
} from '@/services/catalogService';

export type CatalogItemFormMode = 'create' | 'edit';

type FormTab = 'dados' | 'caracteristicas' | 'observacoes';

type AttributeFormState = {
  key: string;
  id?: number;
  name: string;
  is_required: boolean;
  value_type: CatalogAttributeValueType;
  options: string[];
};

type ItemFormState = {
  catalog_category_id: string;
  code: string;
  name: string;
  description: string;
  modality: CatalogModality;
  unit: CatalogUnit;
  status: CatalogStatus;
  notes: string;
  attributes: AttributeFormState[];
};

type FormErrors = Record<string, string>;

const MAX_ATTRIBUTES = 20;
const MAX_OPTIONS = 30;

let attributeSequence = 0;

const newAttributeKey = (): string => {
  attributeSequence += 1;
  return `attr-${attributeSequence}`;
};

const emptyForm: ItemFormState = {
  catalog_category_id: '',
  code: '',
  name: '',
  description: '',
  modality: 'standardized',
  unit: 'unit',
  status: 'active',
  notes: '',
  attributes: [],
};

const formFromItem = (item: CatalogItem): ItemFormState => ({
  catalog_category_id: String(item.catalog_category_id),
  code: item.code,
  name: item.name,
  description: item.description || '',
  modality: item.modality,
  unit: item.unit,
  status: item.status,
  notes: item.notes || '',
  attributes: (item.attributes || []).map((attribute) => ({
    key: newAttributeKey(),
    id: attribute.id,
    name: attribute.name,
    is_required: Boolean(attribute.is_required),
    value_type: attribute.value_type ?? 'text',
    options: (attribute.options || []).map((option) => option.value),
  })),
});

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
  const fieldErrors = extractFieldErrors(err);
  const firstFieldMessage = Object.values(fieldErrors)[0];

  if (firstFieldMessage) return firstFieldMessage;

  return err?.response?.data?.message || err?.message || fallback;
};

const errorTab = (key: string): FormTab => {
  if (key.startsWith('attributes')) return 'caracteristicas';
  if (key.startsWith('notes')) return 'observacoes';
  return 'dados';
};

/**
 * Monta o payload do item preservando a ordem das características — o backend
 * usa o índice do array para reportar erros (`attributes.N.name`), então linhas
 * vazias são enviadas e descartadas pelo serviço.
 *
 * `value_type` decide o contrato da característica: opções só existem em
 * `single_select`, as demais tipagens trafegam com lista vazia para que o
 * backend não rejeite combinações inválidas.
 */
const buildPayload = (form: ItemFormState): CatalogItemPayload => ({
  catalog_category_id: Number(form.catalog_category_id) || 0,
  code: form.code.trim().toUpperCase(),
  name: form.name.trim(),
  description: form.description.trim() ? form.description.trim() : null,
  modality: form.modality,
  unit: form.unit,
  status: form.status,
  notes: form.notes.trim() ? form.notes.trim() : null,
  attributes: form.attributes.slice(0, MAX_ATTRIBUTES).map((attribute) => ({
    ...(attribute.id ? { id: attribute.id } : {}),
    name: attribute.name.trim(),
    is_required: Boolean(attribute.is_required),
    value_type: attribute.value_type,
    options:
      attribute.value_type === 'single_select'
        ? attribute.options.slice(0, MAX_OPTIONS).map((option) => option.trim())
        : [],
  })),
});

const tabs: Array<TabsItem<FormTab>> = [
  { key: 'dados', label: 'Dados gerais' },
  { key: 'caracteristicas', label: 'Características técnicas' },
  { key: 'observacoes', label: 'Observações' },
];

type CatalogItemFormProps = {
  mode: CatalogItemFormMode;
  item?: CatalogItem;
};

export default function CatalogItemForm({ mode, item }: CatalogItemFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');
  const isEditMode = mode === 'edit';

  const [form, setForm] = useState<ItemFormState>(() => (item ? formFromItem(item) : emptyForm));
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FormTab>('dados');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [permissionState, setPermissionState] = useState<'loading' | 'allowed' | 'denied'>('loading');
  const [accessError, setAccessError] = useState<string | null>(null);

  // Mudança de tipagem pendente de confirmação (descartaria as opções da linha).
  const [pendingTypeChange, setPendingTypeChange] = useState<{
    index: number;
    valueType: CatalogAttributeValueType;
  } | null>(null);

  const requiredAbility = isEditMode ? 'update' : 'create';

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      try {
        const permissions = await catalogItemService.permissions();

        if (!active) return;

        if (permissions[requiredAbility]) {
          setPermissionState('allowed');
          return;
        }

        setPermissionState('denied');
      } catch (err: any) {
        if (!active) return;

        setAccessError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao validar as permissões do catálogo comercial.',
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
        const options = await catalogItemService.categories();

        if (!active) return;

        const current = item?.category;
        const hasCurrent = current ? options.some((option) => option.id === current.id) : true;

        setCategories(
          current && !hasCurrent
            ? [
                {
                  id: current.id,
                  name: `${current.name} (inativa)`,
                  description: null,
                  status: current.status,
                  items_count: 0,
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
            || 'Falha ao carregar as categorias do catálogo.',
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
  }, [item]);

  useEffect(() => {
    if (item) {
      setForm(formFromItem(item));
    }
  }, [item]);

  const fieldErrors = useMemo(() => errors, [errors]);

  const fieldError = (key: string): string | null => fieldErrors[key] || null;

  const clearError = (key: string) => {
    setErrors((current) => {
      if (!current[key]) return current;

      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const updateField = <Key extends keyof ItemFormState>(key: Key, value: ItemFormState[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key as string);
  };

  const handleAddAttribute = () => {
    setForm((current) => {
      if (current.attributes.length >= MAX_ATTRIBUTES) return current;

      return {
        ...current,
        attributes: [
          ...current.attributes,
          { key: newAttributeKey(), name: '', is_required: false, value_type: 'text', options: [] },
        ],
      };
    });
  };

  const handleRemoveAttribute = (index: number) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.filter((_, attributeIndex) => attributeIndex !== index),
    }));
    setErrors({});
  };

  const handleAttributeChange = (
    index: number,
    key: 'name' | 'is_required',
    value: string | boolean,
  ) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attribute, attributeIndex) =>
        attributeIndex === index ? { ...attribute, [key]: value } : attribute,
      ),
    }));
    clearError(`attributes.${index}.${key === 'name' ? 'name' : 'is_required'}`);
  };

  /**
   * Aplica a nova tipagem e descarta opções quando o tipo deixa de ser
   * `single_select`.
   */
  const applyAttributeTypeChange = (index: number, valueType: CatalogAttributeValueType) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((currentAttribute, attributeIndex) => {
        if (attributeIndex !== index) return currentAttribute;

        return {
          ...currentAttribute,
          value_type: valueType,
          options: valueType === 'single_select' ? currentAttribute.options : [],
        };
      }),
    }));

    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !key.startsWith(`attributes.${index}.`)),
      ),
    );
  };

  /**
   * Troca a tipagem da característica.
   *
   * SPEC GRAF-COM-02.1 §3.3 — ao sair de `single_select` as opções seriam
   * descartadas silenciosamente pelo backend; por isso pedimos confirmação
   * explícita antes de limpar a lista já cadastrada.
   */
  const handleAttributeTypeChange = (index: number, valueType: CatalogAttributeValueType) => {
    const attribute = form.attributes[index];

    if (!attribute || attribute.value_type === valueType) return;

    const willDiscardOptions = valueType !== 'single_select' && attribute.options.length > 0;

    if (willDiscardOptions) {
      setPendingTypeChange({ index, valueType });
      return;
    }

    applyAttributeTypeChange(index, valueType);
  };

  const handleAddOption = (index: number) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attribute, attributeIndex) => {
        if (attributeIndex !== index || attribute.options.length >= MAX_OPTIONS) {
          return attribute;
        }

        return { ...attribute, options: [...attribute.options, ''] };
      }),
    }));
  };

  const handleOptionChange = (attributeIndex: number, optionIndex: number, value: string) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attribute, index) => {
        if (index !== attributeIndex) return attribute;

        return {
          ...attribute,
          options: attribute.options.map((option, position) =>
            position === optionIndex ? value : option,
          ),
        };
      }),
    }));
    clearError(`attributes.${attributeIndex}.options.${optionIndex}`);
  };

  const handleRemoveOption = (attributeIndex: number, optionIndex: number) => {
    setForm((current) => ({
      ...current,
      attributes: current.attributes.map((attribute, index) => {
        if (index !== attributeIndex) return attribute;

        return {
          ...attribute,
          options: attribute.options.filter((_, position) => position !== optionIndex),
        };
      }),
    }));
    setErrors({});
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormError(null);
    setSuccessMessage(null);

    const payload = buildPayload(form);

    try {
      setIsSaving(true);

      if (isEditMode) {
        if (!item) return;

        const updated = await catalogItemService.update(item.id, payload);

        setErrors({});
        setForm(formFromItem(updated));
        setSuccessMessage('Item de catálogo atualizado com sucesso.');
        return;
      }

      await catalogItemService.create(payload);
      router.push('/catalogo?status=created');
    } catch (err: any) {
      const nextErrors = extractFieldErrors(err);
      const firstKey = Object.keys(nextErrors)[0];

      setErrors(nextErrors);
      setFormError(firstErrorMessage(err, 'Falha ao salvar o item do catálogo.'));

      if (firstKey) {
        setActiveTab(errorTab(firstKey));
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (permissionState === 'loading') {
    return (
      <div style={{ padding: '80px', textAlign: 'center' }}>Carregando item do catálogo...</div>
    );
  }

  if (permissionState === 'denied') {
    return (
      <>
        <ContextualBreadcrumbBar breadcrumb="Comercial / Catálogo" origin={contextualOrigin} />
        {accessError ? <div className="alert alert-danger">{accessError}</div> : null}
        <ForbiddenAccess />
      </>
    );
  }

  return (
    <>
      <ContextualBreadcrumbBar
        breadcrumb={
          isEditMode ? 'Comercial / Catálogo / Editar item' : 'Comercial / Catálogo / Novo item'
        }
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Editar item do catálogo' : 'Novo item do catálogo'}</h1>
          <p>
            {isEditMode
              ? 'Atualize os dados gerais, as características técnicas e as observações do item.'
              : 'Cadastre um item padronizado ou personalizável com características técnicas e opções.'}
          </p>
        </div>

        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => router.push('/catalogo')}>
            Voltar
          </button>
        </div>
      </div>

      {formError ? <div className="alert alert-danger">{formError}</div> : null}
      {successMessage ? <div className="alert alert-success">{successMessage}</div> : null}

      <form onSubmit={handleSubmit} noValidate>
        <Tabs<FormTab>
          items={tabs}
          activeKey={activeTab}
          onChange={setActiveTab}
          ariaLabel="Seções do item do catálogo"
        />

        {activeTab === 'dados' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Dados gerais</h3>
                <p>Identificação do item, categoria, modalidade e unidade de medida.</p>
              </div>
            </div>

            <div className="form-card-body">
              <div className="form-grid">
                <div
                  className={`form-group${fieldError('catalog_category_id') ? ' has-error' : ''}`}
                >
                  <label className="form-label" htmlFor="catalog_category_id">
                    Categoria <span className="req">*</span>
                  </label>
                  <select
                    id="catalog_category_id"
                    className="form-select"
                    value={form.catalog_category_id}
                    onChange={(event) => updateField('catalog_category_id', event.target.value)}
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
                  {fieldError('catalog_category_id') ? (
                    <div className="form-error">{fieldError('catalog_category_id')}</div>
                  ) : (
                    <div className="form-hint">
                      Somente categorias ativas ficam disponíveis para novos itens.
                    </div>
                  )}
                </div>

                <div className={`form-group${fieldError('status') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="status">
                    Status <span className="req">*</span>
                  </label>
                  <select
                    id="status"
                    className="form-select"
                    value={form.status}
                    onChange={(event) => updateField('status', event.target.value as CatalogStatus)}
                  >
                    <option value="active">Ativo</option>
                    <option value="inactive">Inativo</option>
                  </select>
                  {fieldError('status') ? (
                    <div className="form-error">{fieldError('status')}</div>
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
                    placeholder="Ex.: CART-001"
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

                <div className={`form-group${fieldError('name') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="name">
                    Nome do item <span className="req">*</span>
                  </label>
                  <input
                    id="name"
                    type="text"
                    className="form-input"
                    placeholder="Ex.: Cartão de visita 300g"
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    maxLength={150}
                  />
                  {fieldError('name') ? <div className="form-error">{fieldError('name')}</div> : null}
                </div>

                <div className={`form-group${fieldError('modality') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="modality">
                    Modalidade <span className="req">*</span>
                  </label>
                  <select
                    id="modality"
                    className="form-select"
                    value={form.modality}
                    onChange={(event) =>
                      updateField('modality', event.target.value as CatalogModality)
                    }
                  >
                    {CATALOG_MODALITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {fieldError('modality') ? (
                    <div className="form-error">{fieldError('modality')}</div>
                  ) : null}
                </div>

                <div className={`form-group${fieldError('unit') ? ' has-error' : ''}`}>
                  <label className="form-label" htmlFor="unit">
                    Unidade de medida <span className="req">*</span>
                  </label>
                  <select
                    id="unit"
                    className="form-select"
                    value={form.unit}
                    onChange={(event) => updateField('unit', event.target.value as CatalogUnit)}
                  >
                    {CATALOG_UNIT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {fieldError('unit') ? <div className="form-error">{fieldError('unit')}</div> : null}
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
                    placeholder="Descrição comercial resumida do item"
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
        ) : null}

        {activeTab === 'caracteristicas' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Características técnicas</h3>
                <p>
                  Defina atributos como material, formato ou acabamento, o tipo de valor aceito e,
                  quando for seleção única, as opções permitidas.
                </p>
              </div>

              <div className="form-footer-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAddAttribute}
                  disabled={isSaving || form.attributes.length >= MAX_ATTRIBUTES}
                >
                  <PlusIcon className="bi" /> Adicionar característica
                </button>
              </div>
            </div>

            <div className="form-card-body">
              {fieldError('attributes') ? (
                <div className="form-error" style={{ marginBottom: 16 }}>
                  {fieldError('attributes')}
                </div>
              ) : null}

              {form.attributes.length === 0 ? (
                <div className="empty-state">
                  <h3>Nenhuma característica técnica</h3>
                  <p>
                    Adicione características como material, formato ou acabamento para orientar a
                    personalização do item.
                  </p>
                  <button type="button" className="btn btn-secondary" onClick={handleAddAttribute}>
                    <PlusIcon className="bi" /> Adicionar característica
                  </button>
                </div>
              ) : null}

              {form.attributes.map((attribute, index) => (
                <div
                  key={attribute.key}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 18,
                    marginTop: index === 0 ? 0 : 16,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      marginBottom: 16,
                      flexWrap: 'wrap',
                    }}
                  >
                    <strong style={{ fontSize: 14 }}>
                      Característica {index + 1}
                      {attribute.name ? ` — ${attribute.name}` : ''}
                    </strong>

                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => handleRemoveAttribute(index)}
                      disabled={isSaving}
                      title="Remover característica"
                    >
                      <TrashIcon className="bi" /> Remover
                    </button>
                  </div>

                  <div className="form-grid">
                    <div
                      className={`form-group${fieldError(`attributes.${index}.name`) ? ' has-error' : ''}`}
                    >
                      <label className="form-label" htmlFor={`attribute_name_${index}`}>
                        Característica <span className="req">*</span>
                      </label>
                      <input
                        id={`attribute_name_${index}`}
                        type="text"
                        className="form-input"
                        placeholder="Ex.: Acabamento"
                        value={attribute.name}
                        onChange={(event) =>
                          handleAttributeChange(index, 'name', event.target.value)
                        }
                        maxLength={120}
                      />
                      {fieldError(`attributes.${index}.name`) ? (
                        <div className="form-error">{fieldError(`attributes.${index}.name`)}</div>
                      ) : null}
                    </div>

                    <div
                      className={`form-group${fieldError(`attributes.${index}.value_type`) ? ' has-error' : ''}`}
                    >
                      <label className="form-label" htmlFor={`attribute_value_type_${index}`}>
                        Tipo de valor <span className="req">*</span>
                      </label>
                      <select
                        id={`attribute_value_type_${index}`}
                        className="form-select"
                        value={attribute.value_type}
                        onChange={(event) =>
                          handleAttributeTypeChange(
                            index,
                            event.target.value as CatalogAttributeValueType,
                          )
                        }
                      >
                        {CATALOG_ATTRIBUTE_VALUE_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {fieldError(`attributes.${index}.value_type`) ? (
                        <div className="form-error">
                          {fieldError(`attributes.${index}.value_type`)}
                        </div>
                      ) : (
                        <div className="form-hint">
                          {catalogAttributeValueTypeHint(attribute.value_type)}
                        </div>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-check" htmlFor={`attribute_required_${index}`}>
                        <input
                          id={`attribute_required_${index}`}
                          type="checkbox"
                          checked={attribute.is_required}
                          onChange={(event) =>
                            handleAttributeChange(index, 'is_required', event.target.checked)
                          }
                        />
                        <span className="form-check-label">Obrigatória no orçamento</span>
                      </label>
                      <div className="form-hint">
                        Marque quando o orçamento exigir o preenchimento desta característica.
                      </div>
                    </div>

                    {attribute.value_type === 'single_select' ? (
                      <div
                        className={`form-group full-width${fieldError(`attributes.${index}.options`) ? ' has-error' : ''}`}
                      >
                        <label className="form-label">Opções</label>

                        {attribute.options.length === 0 ? (
                          <div className="form-hint">
                            Sem opções cadastradas para esta característica.
                          </div>
                        ) : null}

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {attribute.options.map((option, optionIndex) => (
                            <div
                              key={`${attribute.key}-option-${optionIndex}`}
                              style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                            >
                              <input
                                type="text"
                                className="form-input"
                                style={{ flex: 1 }}
                                placeholder="Ex.: Fosco"
                                value={option}
                                onChange={(event) =>
                                  handleOptionChange(index, optionIndex, event.target.value)
                                }
                                aria-label={`Opção ${optionIndex + 1} da característica ${attribute.name || index + 1}`}
                                maxLength={120}
                              />
                              <button
                                type="button"
                                className="btn btn-icon-only danger"
                                onClick={() => handleRemoveOption(index, optionIndex)}
                                aria-label={`Remover opção ${optionIndex + 1}`}
                                title="Remover opção"
                              >
                                <TrashIcon className="bi" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="form-group-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleAddOption(index)}
                            disabled={attribute.options.length >= MAX_OPTIONS}
                          >
                            <PlusIcon className="bi" /> Adicionar opção
                          </button>
                        </div>

                        {fieldError(`attributes.${index}.options`) ? (
                          <div className="form-error">
                            {fieldError(`attributes.${index}.options`)}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="form-group full-width">
                        <div className="form-hint">
                          {catalogAttributeValueTypeHint(attribute.value_type)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === 'observacoes' ? (
          <div className="form-card">
            <div className="form-card-header">
              <div>
                <h3>Observações</h3>
                <p>Informações internas sobre produção, acabamento ou restrições comerciais.</p>
              </div>
            </div>

            <div className="form-card-body">
              <div className={`form-group${fieldError('notes') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="notes">
                  Observações internas
                </label>
                <textarea
                  id="notes"
                  className="form-textarea"
                  placeholder="Ex.: Produção em lote mínimo de 100 unidades."
                  value={form.notes}
                  onChange={(event) => updateField('notes', event.target.value)}
                  maxLength={1000}
                  rows={6}
                />
                {fieldError('notes') ? (
                  <div className="form-error">{fieldError('notes')}</div>
                ) : (
                  <div className="form-hint">
                    Campo opcional. Visível apenas para a equipe comercial.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        <div className="form-footer">
          <div className="form-footer-hint">
            Campos com <span className="req">*</span> são obrigatórios
          </div>

          <div className="form-footer-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => router.push('/catalogo')}
              disabled={isSaving}
            >
              Cancelar
            </button>

            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Salvando...' : isEditMode ? 'Salvar alterações' : 'Cadastrar item'}
            </button>
          </div>
        </div>
      </form>

      {pendingTypeChange ? (
        <AlertDialog
          type="warning"
          title="Remover opções desta característica?"
          message="As opções cadastradas nesta característica serão removidas porque o novo tipo de valor não usa lista de opções. Deseja continuar?"
          confirmText="Remover opções e continuar"
          onClose={() => setPendingTypeChange(null)}
          onConfirm={() => {
            applyAttributeTypeChange(pendingTypeChange.index, pendingTypeChange.valueType);
            setPendingTypeChange(null);
          }}
        />
      ) : null}
    </>
  );
}
