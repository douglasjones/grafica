'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ClockIcon } from '@heroicons/react/24/outline';
import ContextualBreadcrumbBar from '@/components/layout/ContextualBreadcrumbBar';
import AlertDialog from '@/components/ui/AlertDialog';
import EmbeddedFormModal from '@/components/ui/EmbeddedFormModal';
import ForbiddenAccess from '@/components/shared/ForbiddenAccess';
import SuperAgentTrigger from '@/components/super-agent/SuperAgentTrigger';
import {
  PRODUCTIVE_RESOURCE_TYPE_OPTIONS,
  SPEED_UNIT_OPTIONS,
  capacityUnitLabel,
  formatCapacity,
  formatHourlyCost,
  formatResourceDate,
  parseDecimalInput,
  productiveResourceService,
  type ProductiveResource,
  type ProductiveResourcePayload,
  type ProductiveResourceStatus,
  type ProductiveResourceType,
  type SpeedUnit,
} from '@/services/productiveResourceService';

export type ResourceFormMode = 'create' | 'edit';

type ResourceFormState = {
  code: string;
  name: string;
  description: string;
  type: ProductiveResourceType;
  manufacturer: string;
  model: string;
  serial_number: string;
  max_width_mm: string;
  max_height_mm: string;
  nominal_speed: string;
  speed_unit: SpeedUnit | '';
  setup_time_minutes: string;
  hourly_cost: string;
  fixed_setup_cost: string;
  cost_updated_at: string;
  status: ProductiveResourceStatus;
  notes: string;
};

type FormErrors = Record<string, string>;

const today = (): string => new Date().toISOString().slice(0, 10);

/**
 * Lê um campo decimal opcional do formulário distinguindo "não informado" de um
 * valor inválido — o backend também distingue os dois casos (`null` limpa,
 * chave ausente preserva).
 */
const optionalNumber = (raw: string): { informed: boolean; value: number | null } => {
  if (raw.trim() === '') return { informed: false, value: null };

  return { informed: true, value: parseDecimalInput(raw) };
};

const emptyForm = (): ResourceFormState => ({
  code: '',
  name: '',
  description: '',
  type: 'digital_printing',
  manufacturer: '',
  model: '',
  serial_number: '',
  max_width_mm: '',
  max_height_mm: '',
  nominal_speed: '',
  speed_unit: '',
  setup_time_minutes: '',
  hourly_cost: '',
  fixed_setup_cost: '',
  cost_updated_at: today(),
  status: 'active',
  notes: '',
});

const formFromResource = (resource: ProductiveResource): ResourceFormState => ({
  code: resource.code,
  name: resource.name,
  description: resource.description || '',
  type: resource.type,
  manufacturer: resource.manufacturer || '',
  model: resource.model || '',
  serial_number: resource.serial_number || '',
  max_width_mm: resource.max_width_mm ?? '',
  max_height_mm: resource.max_height_mm ?? '',
  nominal_speed: resource.nominal_speed ?? '',
  speed_unit: resource.speed_unit ?? '',
  setup_time_minutes: resource.setup_time_minutes ?? '',
  hourly_cost: resource.hourly_cost,
  fixed_setup_cost: resource.fixed_setup_cost,
  cost_updated_at: (resource.cost_updated_at || today()).slice(0, 10),
  status: resource.status,
  notes: resource.notes || '',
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
  const firstFieldMessage = Object.values(extractFieldErrors(err))[0];

  if (firstFieldMessage) return firstFieldMessage;

  return err?.response?.data?.message || err?.message || fallback;
};

type ResourceFormProps = {
  mode: ResourceFormMode;
  resource?: ProductiveResource;
  /**
   * Modo controlado (SPEC GRAF-UX-03-F4 / DP-06): o formulário é hospedado
   * dentro de um modal já aberto, sem breadcrumb, sem título de página e sem
   * navegação. O registro salvo volta para `onSaved`.
   */
  embedded?: boolean;
  onClose?: () => void;
  onSaved?: (resource: ProductiveResource) => void;
};

export default function ResourceForm({
  mode,
  resource,
  embedded = false,
  onClose,
  onSaved,
}: ResourceFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contextualOrigin = searchParams.get('from');

  const isEditMode = mode === 'edit';
  const requiredAbility = isEditMode ? 'update' : 'create';

  const [permissionState, setPermissionState] = useState<'loading' | 'allowed' | 'denied'>(
    'loading',
  );
  const [accessError, setAccessError] = useState<string | null>(null);
  const [form, setForm] = useState<ResourceFormState>(
    resource ? formFromResource(resource) : emptyForm(),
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
  const baselineRef = useRef<ResourceFormState | null>(form);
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

  useEffect(() => {
    let active = true;

    const checkAccess = async () => {
      try {
        const permissions = await productiveResourceService.permissions();

        if (!active) return;

        setPermissionState(permissions[requiredAbility] ? 'allowed' : 'denied');
      } catch (err: any) {
        if (!active) return;

        setAccessError(
          err?.response?.data?.message
            || err?.message
            || 'Falha ao validar as permissões de recursos produtivos.',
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
    if (resource) {
      const next = formFromResource(resource);

      baselineRef.current = next;
      setForm(next);
    }
  }, [resource]);

  const fieldError = (key: string): string | null => errors[key] || null;

  const clearError = (key: string) => {
    setErrors((current) => {
      if (!current[key]) return current;

      const next = { ...current };
      delete next[key];

      return next;
    });
  };

  const updateField = <Key extends keyof ResourceFormState>(
    key: Key,
    value: ResourceFormState[Key],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key as string);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormError(null);
    setErrors({});

    const trimmedCode = form.code.trim().toUpperCase();
    const trimmedName = form.name.trim();
    const parsedCost = parseDecimalInput(form.hourly_cost);

    const maxWidth = optionalNumber(form.max_width_mm);
    const maxHeight = optionalNumber(form.max_height_mm);
    const nominalSpeed = optionalNumber(form.nominal_speed);
    const setupTime = optionalNumber(form.setup_time_minutes);
    const setupCost = optionalNumber(form.fixed_setup_cost);

    if (!trimmedCode) {
      setErrors({ code: 'Informe o código do recurso produtivo.' });
      return;
    }

    if (!trimmedName) {
      setErrors({ name: 'Informe o nome do recurso produtivo.' });
      return;
    }

    if (parsedCost === null || parsedCost < 0) {
      setErrors({ hourly_cost: 'Informe um custo hora-máquina numérico e não negativo.' });
      return;
    }

    if (maxWidth.informed && (maxWidth.value === null || maxWidth.value < 0)) {
      setErrors({ max_width_mm: 'Informe uma largura máxima numérica e não negativa.' });
      return;
    }

    if (maxHeight.informed && (maxHeight.value === null || maxHeight.value < 0)) {
      setErrors({ max_height_mm: 'Informe uma altura máxima numérica e não negativa.' });
      return;
    }

    if (nominalSpeed.informed && (nominalSpeed.value === null || nominalSpeed.value < 0)) {
      setErrors({ nominal_speed: 'Informe uma velocidade nominal numérica e não negativa.' });
      return;
    }

    if (nominalSpeed.informed && !form.speed_unit) {
      setErrors({ speed_unit: 'Selecione a unidade da velocidade nominal.' });
      return;
    }

    if (!nominalSpeed.informed && form.speed_unit) {
      setErrors({ nominal_speed: 'Informe a velocidade nominal para a unidade selecionada.' });
      return;
    }

    if (setupTime.informed && (setupTime.value === null || setupTime.value < 0)) {
      setErrors({
        setup_time_minutes: 'Informe um tempo de preparação numérico e não negativo.',
      });
      return;
    }

    if (setupCost.informed && (setupCost.value === null || setupCost.value < 0)) {
      setErrors({
        fixed_setup_cost: 'Informe um custo fixo de preparação numérico e não negativo.',
      });
      return;
    }

    /**
     * Os campos legados `capacity_per_hour`/`capacity_unit` (GRAF-BASE-02) não
     * são enviados: o backend preserva o valor gravado quando a chave está
     * ausente (`array_key_exists`) e a interface os exibe apenas como leitura.
     */
    const payload: ProductiveResourcePayload = {
      code: trimmedCode,
      name: trimmedName,
      description: form.description.trim() ? form.description.trim() : null,
      type: form.type,
      manufacturer: form.manufacturer.trim() ? form.manufacturer.trim() : null,
      model: form.model.trim() ? form.model.trim() : null,
      serial_number: form.serial_number.trim() ? form.serial_number.trim() : null,
      max_width_mm: maxWidth.value,
      max_height_mm: maxHeight.value,
      nominal_speed: nominalSpeed.value,
      speed_unit: nominalSpeed.informed && form.speed_unit ? form.speed_unit : null,
      setup_time_minutes: setupTime.value,
      hourly_cost: parsedCost,
      fixed_setup_cost: setupCost.value ?? 0,
      cost_updated_at: form.cost_updated_at || null,
      status: form.status,
      notes: form.notes.trim() ? form.notes.trim() : null,
    };

    try {
      setIsSaving(true);

      if (isEditMode && resource) {
        const saved = await productiveResourceService.update(resource.id, payload);

        if (embedded) {
          onSaved?.(saved);
          return;
        }

        router.push('/recursos-produtivos?status=updated');
        return;
      }

      const created = await productiveResourceService.create(payload);

      if (embedded) {
        onSaved?.(created);
        return;
      }

      router.push('/recursos-produtivos?status=created');
    } catch (err: any) {
      setErrors(extractFieldErrors(err));
      setFormError(
        firstErrorMessage(
          err,
          'Falha ao salvar o recurso produtivo. Revise os dados e tente novamente.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const currentCost = useMemo(() => formatHourlyCost(resource?.hourly_cost), [resource]);
  const currentSetupCost = useMemo(
    () => formatHourlyCost(resource?.fixed_setup_cost),
    [resource],
  );
  const currentCostDate = useMemo(
    () => formatResourceDate(resource?.cost_updated_at),
    [resource],
  );

  /** Capacidade legada (GRAF-BASE-02) preservada e somente leitura na interface. */
  const legacyCapacityLabel = useMemo(() => {
    if (!resource || resource.capacity_per_hour === null) return null;

    const value = formatCapacity(resource.capacity_per_hour);
    const unit = capacityUnitLabel(resource.capacity_unit);

    return unit === '-' ? value : `${value} · ${unit}`;
  }, [resource]);


  if (permissionState === 'loading') {
    // Em contexto (GRAF-UX-03-F4) o formulário já está dentro do modal: o
    // carregamento ocupa o corpo do diálogo em vez de deslocar a página.
    if (embedded) {
      return (
        <EmbeddedFormModal
          open
          title="Novo recurso produtivo"
          titleId="resource-embedded-form-title"
          onClose={() => onClose?.()}
        >
          <div className="modal-body" style={{ textAlign: 'center' }}>
            Carregando recurso produtivo...
          </div>
        </EmbeddedFormModal>
      );
    }

    return <div style={{ padding: '80px', textAlign: 'center' }}>Carregando recurso produtivo...</div>;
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
          title="Novo recurso produtivo"
          titleId="resource-embedded-form-title"
          onClose={() => onClose?.()}
        >
          <div className="modal-body">
            {accessError ? <div className="alert alert-danger">{accessError}</div> : null}
            <p className="form-hint" style={{ marginTop: 0 }}>
              Sem permissão para cadastrar recursos produtivos. Peça a um administrador para
              cadastrar o recurso e volte a esta etapa.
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
          breadcrumb="Recursos produtivos / Máquinas e equipamentos"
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
            ? 'Recursos produtivos / Máquinas e equipamentos / Editar recurso'
            : 'Recursos produtivos / Máquinas e equipamentos / Novo recurso'
        }
        origin={contextualOrigin}
      />

      <div className="page-header">
        <div>
          <h1>{isEditMode ? 'Editar recurso produtivo' : 'Novo recurso produtivo'}</h1>
          <p>
            {isEditMode
              ? 'Atualize os dados do equipamento. Alterar o custo hora-máquina ou o custo fixo de preparação gera um novo registro no histórico append-only.'
              : 'Cadastre uma máquina ou equipamento com tipo, envelope de trabalho, velocidade nominal e custos por empresa.'}
          </p>
        </div>

        <div className="header-actions">
          <SuperAgentTrigger
            mode="contextual"
            pageTitle={isEditMode ? 'Editar recurso produtivo' : 'Novo recurso produtivo'}
          />

          {isEditMode && resource ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => router.push(`/recursos-produtivos/${resource.id}/custos`)}
            >
              <ClockIcon className="bi" /> Histórico de custo
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.push('/recursos-produtivos')}
          >
            Voltar
          </button>
        </div>
      </div>

      </>
      )}

      {formError ? <div className="alert alert-danger">{formError}</div> : null}

      {isEditMode && resource ? (
        <div className="alert alert-info">
          <span>
            Custo hora-máquina atual: <strong>{currentCost}</strong> · custo fixo de preparação:{' '}
            <strong>{currentSetupCost}</strong> · vigência {currentCostDate}. Alterações de custo
            são registradas em histórico e não sobrescrevem os valores anteriores.
          </span>
        </div>
      ) : null}

      {isEditMode && resource?.capacity_review_required ? (
        <div className="alert alert-warning">
          <span>
            A capacidade legada deste recurso está em uma unidade sem equivalência com as unidades
            de velocidade (por exemplo, impressões por hora) ou sem unidade informada. O valor
            original foi preservado e <strong>não foi convertido</strong>; informe a velocidade
            nominal na unidade compatível para completar o cadastro.
          </span>
        </div>
      ) : null}

      <form onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Identificação</h3>
              <p>Código, nome, tipo e status do equipamento no parque produtivo.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${fieldError('code') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="code">
                  Código <span className="req">*</span>
                </label>
                <input
                  id="code"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: IMP-DIG-01"
                  value={form.code}
                  onChange={(event) => updateField('code', event.target.value.toUpperCase())}
                  maxLength={40}
                />
                {fieldError('code') ? (
                  <div className="form-error">{fieldError('code')}</div>
                ) : (
                  <div className="form-hint">
                    Único por empresa. Aceita letras, números, ponto, hífen e sublinhado.
                  </div>
                )}
              </div>

              <div className={`form-group${fieldError('name') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="name">
                  Nome <span className="req">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: Impressora digital Konica C4080"
                  value={form.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  maxLength={150}
                />
                {fieldError('name') ? (
                  <div className="form-error">{fieldError('name')}</div>
                ) : null}
              </div>

              <div className={`form-group${fieldError('type') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="type">
                  Tipo <span className="req">*</span>
                </label>
                <select
                  id="type"
                  className="form-select"
                  value={form.type}
                  onChange={(event) =>
                    updateField('type', event.target.value as ProductiveResourceType)
                  }
                >
                  {PRODUCTIVE_RESOURCE_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError('type') ? <div className="form-error">{fieldError('type')}</div> : null}
              </div>

              <div className={`form-group${fieldError('status') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="status">
                  Status <span className="req">*</span>
                </label>
                <select
                  id="status"
                  className="form-select"
                  value={form.status}
                  onChange={(event) =>
                    updateField('status', event.target.value as ProductiveResourceStatus)
                  }
                >
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                </select>
                {fieldError('status') ? (
                  <div className="form-error">{fieldError('status')}</div>
                ) : (
                  <div className="form-hint">
                    Recursos inativos permanecem no histórico e deixam de aparecer nas opções
                    padrão.
                  </div>
                )}
              </div>

              <div className={`form-group full-width${fieldError('description') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="description">
                  Descrição
                </label>
                <input
                  id="description"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: Impressora digital de produção com acabamento inline"
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                  maxLength={500}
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
              <h3>Equipamento</h3>
              <p>Fabricante, modelo e número de série para rastreabilidade do ativo.</p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${fieldError('manufacturer') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="manufacturer">
                  Fabricante
                </label>
                <input
                  id="manufacturer"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: Konica Minolta"
                  value={form.manufacturer}
                  onChange={(event) => updateField('manufacturer', event.target.value)}
                  maxLength={100}
                />
                {fieldError('manufacturer') ? (
                  <div className="form-error">{fieldError('manufacturer')}</div>
                ) : null}
              </div>

              <div className={`form-group${fieldError('model') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="model">
                  Modelo
                </label>
                <input
                  id="model"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: AccurioPress C4080"
                  value={form.model}
                  onChange={(event) => updateField('model', event.target.value)}
                  maxLength={100}
                />
                {fieldError('model') ? (
                  <div className="form-error">{fieldError('model')}</div>
                ) : null}
              </div>

              <div className={`form-group${fieldError('serial_number') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="serial_number">
                  Número de série
                </label>
                <input
                  id="serial_number"
                  type="text"
                  className="form-input"
                  placeholder="Ex.: A7K3001234"
                  value={form.serial_number}
                  onChange={(event) => updateField('serial_number', event.target.value)}
                  maxLength={60}
                />
                {fieldError('serial_number') ? (
                  <div className="form-error">{fieldError('serial_number')}</div>
                ) : (
                  <div className="form-hint">Identificação física do equipamento na gráfica.</div>
                )}
              </div>
            </div>
          </div>
        </div>


        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Capacidade nominal e envelope de trabalho</h3>
              <p>
                Envelope máximo em milímetros e velocidade nominal usada no cálculo de capacidade
                das operações.
              </p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${fieldError('max_width_mm') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="max_width_mm">
                  Largura máxima (mm)
                </label>
                <input
                  id="max_width_mm"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 330"
                  value={form.max_width_mm}
                  onChange={(event) => updateField('max_width_mm', event.target.value)}
                />
                {fieldError('max_width_mm') ? (
                  <div className="form-error">{fieldError('max_width_mm')}</div>
                ) : (
                  <div className="form-hint">Envelope máximo de trabalho do equipamento.</div>
                )}
              </div>

              <div className={`form-group${fieldError('max_height_mm') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="max_height_mm">
                  Altura máxima (mm)
                </label>
                <input
                  id="max_height_mm"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 487"
                  value={form.max_height_mm}
                  onChange={(event) => updateField('max_height_mm', event.target.value)}
                />
                {fieldError('max_height_mm') ? (
                  <div className="form-error">{fieldError('max_height_mm')}</div>
                ) : (
                  <div className="form-hint">Formato máximo aceito em milímetros.</div>
                )}
              </div>

              <div className={`form-group${fieldError('nominal_speed') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="nominal_speed">
                  Velocidade nominal
                </label>
                <input
                  id="nominal_speed"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 3600"
                  value={form.nominal_speed}
                  onChange={(event) => updateField('nominal_speed', event.target.value)}
                />
                {fieldError('nominal_speed') ? (
                  <div className="form-error">{fieldError('nominal_speed')}</div>
                ) : (
                  <div className="form-hint">
                    Opcional. Informe junto com a unidade de velocidade.
                  </div>
                )}
              </div>

              <div className={`form-group${fieldError('speed_unit') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="speed_unit">
                  Unidade de velocidade
                </label>
                <select
                  id="speed_unit"
                  className="form-select"
                  value={form.speed_unit}
                  onChange={(event) =>
                    updateField('speed_unit', event.target.value as SpeedUnit | '')
                  }
                >
                  <option value="">Não informada</option>
                  {SPEED_UNIT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {fieldError('speed_unit') ? (
                  <div className="form-error">{fieldError('speed_unit')}</div>
                ) : (
                  <div className="form-hint">
                    Unidades com equivalência direta de medida. Impressões por hora não é aceita.
                  </div>
                )}
              </div>

              <div className={`form-group${fieldError('setup_time_minutes') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="setup_time_minutes">
                  Tempo de preparação (min)
                </label>
                <input
                  id="setup_time_minutes"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 15"
                  value={form.setup_time_minutes}
                  onChange={(event) => updateField('setup_time_minutes', event.target.value)}
                />
                {fieldError('setup_time_minutes') ? (
                  <div className="form-error">{fieldError('setup_time_minutes')}</div>
                ) : (
                  <div className="form-hint">Tempo médio de setup por operação, em minutos.</div>
                )}
              </div>

              {legacyCapacityLabel ? (
                <div className="form-group">
                  <label className="form-label" htmlFor="legacy_capacity">
                    Capacidade legada (GRAF-BASE-02)
                  </label>
                  <input
                    id="legacy_capacity"
                    type="text"
                    className="form-input"
                    value={legacyCapacityLabel}
                    readOnly
                  />
                  <div className="form-hint">
                    Preservada e somente leitura: não é convertida para a velocidade nominal.
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>


        <div className="form-card">
          <div className="form-card-header">
            <div>
              <h3>Custos do recurso</h3>
              <p>
                Custo operacional por hora e custo fixo de preparação por operação. Alterações são
                registradas no histórico append-only.
              </p>
            </div>
          </div>

          <div className="form-card-body">
            <div className="form-grid">
              <div className={`form-group${fieldError('hourly_cost') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="hourly_cost">
                  Custo hora-máquina <span className="req">*</span>
                </label>
                <input
                  id="hourly_cost"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 45,5000"
                  value={form.hourly_cost}
                  onChange={(event) => updateField('hourly_cost', event.target.value)}
                />
                {fieldError('hourly_cost') ? (
                  <div className="form-error">{fieldError('hourly_cost')}</div>
                ) : (
                  <div className="form-hint">
                    Aceita até 4 casas decimais. Use vírgula ou ponto como separador.
                  </div>
                )}
              </div>

              <div className={`form-group${fieldError('fixed_setup_cost') ? ' has-error' : ''}`}>
                <label className="form-label" htmlFor="fixed_setup_cost">
                  Custo fixo de preparação
                </label>
                <input
                  id="fixed_setup_cost"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Ex.: 12,5000"
                  value={form.fixed_setup_cost}
                  onChange={(event) => updateField('fixed_setup_cost', event.target.value)}
                />
                {fieldError('fixed_setup_cost') ? (
                  <div className="form-error">{fieldError('fixed_setup_cost')}</div>
                ) : (
                  <div className="form-hint">
                    Opcional. Custo fixo aplicado a cada operação do recurso; vazio equivale a zero.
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
              <p>Manutenção, contrato de assistência ou particularidades de operação.</p>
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
                placeholder="Observações internas sobre o recurso produtivo"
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
              onClick={() => (embedded ? requestClose() : router.push('/recursos-produtivos'))}
              disabled={isSaving}
            >
              Cancelar
            </button>

            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Salvando...' : isEditMode ? 'Salvar alterações' : 'Cadastrar recurso'}
            </button>
          </div>
        </div>
      </form>
    </>
  );

  if (!embedded) return content;

  return (
    <>
      <EmbeddedFormModal
        open
        title={isEditMode ? 'Editar recurso produtivo' : 'Novo recurso produtivo'}
        titleId="resource-embedded-form-title"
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
          message="Os dados deste recurso ainda não foram salvos. Fechar agora descarta o que você preencheu."
          cancelText="Continuar editando"
          confirmText="Descartar alterações"
          onClose={continueEditing}
          onConfirm={discardAndClose}
        />
      ) : null}
    </>
  );
}

