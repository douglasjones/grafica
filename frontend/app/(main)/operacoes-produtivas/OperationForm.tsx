'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import IconActionButton from '@/components/ui/IconActionButton';
import { useModalEscape } from '@/hooks/useModalEscape';
import {
  MATERIAL_UNIT_OPTIONS,
  materialUnitLabel,
  type MaterialUnit,
} from '@/services/materialService';
import {
  PRODUCTIVE_STATUS_OPTIONS,
  emptyOperationFormOptions,
  materialOptionLabel,
  processOptionLabel,
  productiveOperationService,
  productiveProcessService,
  resourceOptionLabel,
  type ProductiveOperation,
  type ProductiveOperationFormOptions,
  type ProductiveOperationPayload,
  type ProductiveProcess,
  type ProductiveProcessStatus,
} from '@/services/productiveProcessService';
import ProcessForm from '../processos-produtivos/ProcessForm';

export type ResourceRow = {
  key: string;
  id: string;
  quantity: string;
  isPrimary: boolean;
};

export type MaterialRow = {
  key: string;
  id: string;
  quantity: string;
  unit: MaterialUnit | '';
};

export type OperationFormState = {
  processId: string;
  code: string;
  name: string;
  description: string;
  sequence: string;
  setupTime: string;
  runTime: string;
  status: ProductiveProcessStatus;
  notes: string;
  resources: ResourceRow[];
  materials: MaterialRow[];
};

export const emptyOperationForm: OperationFormState = {
  processId: '',
  code: '',
  name: '',
  description: '',
  sequence: '',
  setupTime: '',
  runTime: '',
  status: 'active',
  notes: '',
  resources: [],
  materials: [],
};

let rowSequence = 0;

const nextRowKey = (): string => {
  rowSequence += 1;

  return `row-${rowSequence}`;
};

const extractFieldErrors = (err: any): Record<string, string> => {
  const errors = err?.response?.data?.errors;

  if (!errors || typeof errors !== 'object') {
    return {};
  }

  return Object.entries(errors).reduce<Record<string, string>>((accumulator, [key, value]) => {
    if (Array.isArray(value) && typeof value[0] === 'string') {
      accumulator[key] = value[0];
    }

    return accumulator;
  }, {});
};

const toNumber = (value: string): number | null => {
  const trimmed = value.trim();

  if (trimmed === '') return null;

  const parsed = Number(trimmed.replace(',', '.'));

  return Number.isFinite(parsed) ? parsed : null;
};

const buildForm = (
  operation: ProductiveOperation | null,
  defaultProcessId?: number | null,
): OperationFormState => {
  if (!operation) {
    return {
      ...emptyOperationForm,
      processId: defaultProcessId ? String(defaultProcessId) : '',
    };
  }

  return {
    processId: String(operation.process_id),
    code: operation.code,
    name: operation.name,
    description: operation.description ?? '',
    sequence: String(operation.sequence),
    setupTime: operation.setup_time_minutes ?? '',
    runTime: operation.run_time_minutes ?? '',
    status: operation.status,
    notes: operation.notes ?? '',
    resources: operation.resources.map((link) => ({
      key: nextRowKey(),
      id: String(link.id),
      quantity: link.quantity,
      isPrimary: link.is_primary,
    })),
    materials: operation.materials.map((link) => ({
      key: nextRowKey(),
      id: String(link.id),
      quantity: link.quantity,
      unit: (link.unit as MaterialUnit | null) ?? '',
    })),
  };
};

export type OperationFormProps = {
  open: boolean;
  /** `null` (ou ausente) cria uma operação nova. */
  operation?: ProductiveOperation | null;
  /** Processo já selecionado na criação (a ficha técnica envia o da etapa). */
  defaultProcessId?: number | null;
  /** Opções já carregadas pelo host, para não repetir a chamada. */
  options?: ProductiveOperationFormOptions;
  /**
   * Libera "+ Novo processo" dentro do seletor de processo (segundo nível da
   * pilha de modais — CA-UX-17). Quando omitido, o formulário consulta as
   * permissões do módulo de processos e decide sozinho.
   */
  canCreateProcess?: boolean;
  onClose: () => void;
  onSaved: (operation: ProductiveOperation, mode: 'create' | 'update') => void | Promise<void>;
};

/**
 * Formulário de operação produtiva extraído da página de operações
 * (SPEC GRAF-UX-03-F4 / DP-06). É o mesmo formulário usado pela biblioteca e
 * pela criação contextual na ficha técnica, sem duplicar payload nem validação.
 */
export default function OperationForm({
  open,
  operation = null,
  defaultProcessId = null,
  options: optionsProp,
  canCreateProcess,
  onClose,
  onSaved,
}: OperationFormProps) {
  const [loadedOptions, setLoadedOptions] = useState<ProductiveOperationFormOptions>(
    optionsProp ?? emptyOperationFormOptions(),
  );
  const [form, setForm] = useState<OperationFormState>(
    () => buildForm(operation, defaultProcessId),
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isProcessFormOpen, setIsProcessFormOpen] = useState(false);
  const [canCreateProcessResolved, setCanCreateProcessResolved] = useState<boolean | null>(
    canCreateProcess ?? null,
  );

  const sequenceTouched = useRef(false);
  const initializedFor = useRef<string | null>(null);

  // Host que não informa a permissão: o próprio formulário pergunta ao
  // módulo de processos, em vez de exibir um botão que resultaria em 403.
  useEffect(() => {
    if (canCreateProcess !== undefined) {
      setCanCreateProcessResolved(canCreateProcess);
      return;
    }

    if (!open) return;

    let active = true;

    void productiveProcessService
      .permissions()
      .then((abilities) => {
        if (active) setCanCreateProcessResolved(abilities.create);
      })
      .catch(() => {
        if (active) setCanCreateProcessResolved(false);
      });

    return () => {
      active = false;
    };
  }, [open, canCreateProcess]);

  const showCreateProcess = canCreateProcessResolved === true;

  /**
   * GRAF-UX-03-F4.R1 (P-4.2-4): "estado limpo" é o snapshot aplicado ao abrir —
   * o formulário serve à biblioteca e à criação contextual da ficha, e o que
   * importa para o aviso é o que foi digitado depois disso.
   */
  const baselineRef = useRef<OperationFormState | null>(null);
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

  const closeForm = () => {
    if (isSaving) return;

    // Diálogo aberto: Esc e clique no fundo continuam editando (topo da pilha).
    if (confirmDiscard) {
      continueEditing();
      return;
    }

    if (!hasUnsavedChanges()) {
      onClose();
      return;
    }

    openDiscardConfirm();
  };

  useModalEscape(open, closeForm);

  const discardAndClose = () => {
    discardTriggerRef.current = null;
    setConfirmDiscard(false);
    onClose();
  };

  useEffect(() => {
    if (optionsProp) {
      setLoadedOptions(optionsProp);
    }
  }, [optionsProp]);

  const loadOptions = useCallback(async () => {
    if (optionsProp) return;

    try {
      const nextOptions = await productiveOperationService.options();
      setLoadedOptions(nextOptions);
    } catch {
      setLoadedOptions(emptyOperationFormOptions());
    }
  }, [optionsProp]);

  /**
   * SPEC GRAF-BASE-03-FIX-01 (FIX-04) — próxima ordem sugerida = maior
   * `sequence` do processo selecionado + 1. Usa a própria listagem ordenada
   * (desc, 1 registro) e nunca renumera registros existentes.
   */
  const applySuggestedSequence = useCallback(async (processId: string) => {
    const parsed = Number(processId);

    if (!Number.isFinite(parsed) || parsed <= 0) return;

    try {
      const result = await productiveOperationService.list({
        process_id: parsed,
        sort: 'sequence',
        direction: 'desc',
        page: 1,
        per_page: 1,
      });

      const suggestion = String((result.data[0]?.sequence ?? 0) + 1);

      setForm((current) => {
        if (
          current.processId !== processId
          || sequenceTouched.current
          || current.sequence.trim() !== ''
        ) {
          return current;
        }

        const next = { ...current, sequence: suggestion };

        /**
         * A ordem sugerida é padrão do sistema, não digitação: entra também no
         * snapshot "limpo" para fechar o formulário sem perguntar (P-4.2-4).
         */
        if (baselineRef.current) {
          baselineRef.current = { ...baselineRef.current, sequence: suggestion };
        }

        return next;
      });
    } catch {
      // Sem sugestão: o campo continua editável e vazio.
    }
  }, []);

  useEffect(() => {
    if (!open) {
      initializedFor.current = null;
      return;
    }

    const signature = operation
      ? `edit:${operation.id}`
      : `create:${defaultProcessId ?? ''}`;

    if (initializedFor.current === signature) return;

    initializedFor.current = signature;
    sequenceTouched.current = false;
    setIsProcessFormOpen(false);
    setFormErrors({});
    setFormError(null);
    setConfirmDiscard(false);

    const nextForm = buildForm(operation, defaultProcessId);
    baselineRef.current = nextForm;
    setForm(nextForm);

    void loadOptions();

    if (!operation && nextForm.processId !== '') {
      void applySuggestedSequence(nextForm.processId);
    }
  }, [open, operation, defaultProcessId, loadOptions, applySuggestedSequence]);

  const handleProcessChange = (processId: string) => {
    // Trocar o processo invalida a ordem anterior: a numeração é por processo.
    sequenceTouched.current = false;
    setForm((current) => ({ ...current, processId, sequence: '' }));

    if (processId !== '') {
      void applySuggestedSequence(processId);
    }
  };

  /** "+ Novo processo" (segundo nível): ao salvar, já fica selecionado. */
  const handleProcessCreated = async (created: ProductiveProcess) => {
    const freshOptions = await productiveOperationService
      .options()
      .catch(() => loadedOptions);

    setLoadedOptions({
      ...freshOptions,
      processes: freshOptions.processes.some((option) => option.id === created.id)
        ? freshOptions.processes
        : [
            ...freshOptions.processes,
            {
              id: created.id,
              code: created.code,
              name: created.name,
              sequence: created.sequence,
            },
          ],
    });

    sequenceTouched.current = false;
    setForm((current) => ({ ...current, processId: String(created.id), sequence: '' }));
    setIsProcessFormOpen(false);
    void applySuggestedSequence(String(created.id));
  };

  const addResourceRow = () => {
    setForm((current) => ({
      ...current,
      resources: [
        ...current.resources,
        {
          key: nextRowKey(),
          id: '',
          quantity: '1',
          isPrimary: current.resources.length === 0,
        },
      ],
    }));
  };

  const addMaterialRow = () => {
    setForm((current) => ({
      ...current,
      materials: [
        ...current.materials,
        { key: nextRowKey(), id: '', quantity: '1', unit: '' },
      ],
    }));
  };

  const updateResourceRow = (key: string, patch: Partial<ResourceRow>) => {
    setForm((current) => ({
      ...current,
      resources: current.resources.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  };

  const updateMaterialRow = (key: string, patch: Partial<MaterialRow>) => {
    setForm((current) => ({
      ...current,
      materials: current.materials.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  };

  const removeResourceRow = (key: string) => {
    setForm((current) => ({
      ...current,
      resources: current.resources.filter((row) => row.key !== key),
    }));
  };

  const removeMaterialRow = (key: string) => {
    setForm((current) => ({
      ...current,
      materials: current.materials.filter((row) => row.key !== key),
    }));
  };

  /** Somente um recurso principal por operação (regra do serviço). */
  const markPrimaryResource = (key: string) => {
    setForm((current) => ({
      ...current,
      resources: current.resources.map((row) => ({
        ...row,
        isPrimary: row.key === key,
      })),
    }));
  };

  /**
   * Seletores usam apenas itens ativos, mas mantêm os vínculos atuais da
   * operação editada para não perder referências inativadas.
   */
  const resourceSelectOptions = useMemo(() => {
    const linked = operation?.resources ?? [];

    if (linked.length === 0) return loadedOptions.resources;

    const known = new Set(loadedOptions.resources.map((option) => option.id));

    return [
      ...loadedOptions.resources,
      ...linked
        .filter((link) => !known.has(link.id))
        .map((link) => ({
          id: link.id,
          code: link.code ?? '',
          name: link.name ?? `Recurso #${link.id}`,
          type: link.type,
          type_label: link.type_label,
          hourly_cost: link.hourly_cost ?? '0.0000',
        })),
    ];
  }, [operation, loadedOptions.resources]);

  const materialSelectOptions = useMemo(() => {
    const linked = operation?.materials ?? [];

    if (linked.length === 0) return loadedOptions.materials;

    const known = new Set(loadedOptions.materials.map((option) => option.id));

    return [
      ...loadedOptions.materials,
      ...linked
        .filter((link) => !known.has(link.id))
        .map((link) => ({
          id: link.id,
          code: link.code ?? '',
          name: link.name ?? `Material #${link.id}`,
          unit: link.unit,
          unit_label: link.unit_label,
          reference_cost: link.reference_cost ?? '0.0000',
        })),
    ];
  }, [operation, loadedOptions.materials]);

  const processSelectOptions = useMemo(() => {
    if (
      !operation
      || loadedOptions.processes.some((option) => option.id === operation.process_id)
    ) {
      return loadedOptions.processes;
    }

    return [
      ...loadedOptions.processes,
      {
        id: operation.process_id,
        code: operation.process_code ?? '',
        name: operation.process_name ?? `Processo #${operation.process_id}`,
        sequence: operation.sequence,
      },
    ];
  }, [operation, loadedOptions.processes]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormErrors({});
    setFormError(null);

    const payload: ProductiveOperationPayload = {
      productive_process_id: form.processId ? Number(form.processId) : null,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      sequence: form.sequence.trim() ? Number(form.sequence) : null,
      setup_time_minutes: toNumber(form.setupTime),
      run_time_minutes: toNumber(form.runTime),
      status: form.status,
      notes: form.notes.trim() ? form.notes.trim() : null,
      resources: form.resources
        .filter((row) => row.id !== '')
        .map((row) => ({
          id: Number(row.id),
          quantity: toNumber(row.quantity),
          is_primary: row.isPrimary,
        })),
      materials: form.materials
        .filter((row) => row.id !== '')
        .map((row) => ({
          id: Number(row.id),
          quantity: toNumber(row.quantity),
          unit: row.unit === '' ? null : row.unit,
        })),
    };

    try {
      setIsSaving(true);

      const saved = operation
        ? await productiveOperationService.update(operation.id, payload)
        : await productiveOperationService.create(payload);

      await onSaved(saved, operation ? 'update' : 'create');

      setIsSaving(false);
      onClose();
    } catch (err: any) {
      setFormErrors(extractFieldErrors(err));
      setFormError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao salvar a operação produtiva.',
      );
      setIsSaving(false);
    }
  };

  if (!open) return null;

  return (
    <>

        <div className="modal-backdrop show" onClick={(event) => { event.stopPropagation(); closeForm(); }}>
          <div className="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="operation-form-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3 id="operation-form-title">{operation ? 'Editar operação' : 'Nova operação'}</h3>
              <button type="button" className="modal-close" onClick={closeForm} aria-label="Fechar">
                <XMarkIcon className="bi" />
              </button>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} noValidate>
              <div className="modal-body">
                {formError ? <div className="alert alert-danger">{formError}</div> : null}

                <div className="form-grid">
                  <div
                    className={`form-group${formErrors.productive_process_id ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="operation_process">
                      Processo <span className="req">*</span>
                    </label>
                    <select
                      id="operation_process"
                      className="form-select"
                      value={form.processId}
                      onChange={(event) => handleProcessChange(event.target.value)}
                    >
                      <option value="">Selecione o processo</option>
                      {processSelectOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {processOptionLabel(option)}
                        </option>
                      ))}
                    </select>
                    {showCreateProcess ? (
                      <button
                        type="button"
                        id="operation-create-process"
                        className="btn btn-secondary btn-sm contextual-create-inline"
                        onClick={() => setIsProcessFormOpen(true)}
                      >
                        <PlusIcon className="bi" /> Novo processo
                      </button>
                    ) : null}
                    {formErrors.productive_process_id ? (
                      <div className="form-error">{formErrors.productive_process_id}</div>
                    ) : (
                      <div className="form-hint">
                        O código da operação é único dentro do processo selecionado.
                      </div>
                    )}
                  </div>

                  <div className={`form-group${formErrors.code ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_code">
                      Código <span className="req">*</span>
                    </label>
                    <input
                      id="operation_code"
                      type="text"
                      className="form-input"
                      placeholder="Ex.: IMP-01"
                      value={form.code}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, code: event.target.value }))
                      }
                      maxLength={40}
                    />
                    {formErrors.code ? (
                      <div className="form-error">{formErrors.code}</div>
                    ) : (
                      <div className="form-hint">Letras, números, ponto, hífen e sublinhado.</div>
                    )}
                  </div>

                  <div className={`form-group full-width${formErrors.name ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_name">
                      Nome <span className="req">*</span>
                    </label>
                    <input
                      id="operation_name"
                      type="text"
                      className="form-input"
                      placeholder="Ex.: Impressão frente"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                      maxLength={150}
                    />
                    {formErrors.name ? <div className="form-error">{formErrors.name}</div> : null}
                  </div>

                  <div className={`form-group${formErrors.sequence ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_sequence">
                      Ordem
                    </label>
                    <input
                      id="operation_sequence"
                      type="number"
                      min={1}
                      max={65535}
                      className="form-input"
                      placeholder="Ex.: 10"
                      value={form.sequence}
                      onChange={(event) => {
                        sequenceTouched.current = true;
                        setForm((current) => ({ ...current, sequence: event.target.value }));
                      }}
                    />
                    {formErrors.sequence ? (
                      <div className="form-error">{formErrors.sequence}</div>
                    ) : (
                      <div className="form-hint">
                        {form.processId === ''
                          ? 'A próxima ordem do processo é sugerida ao selecioná-lo.'
                          : 'Ordem sugerida dentro do processo; pode ser ajustada sem renumerar as demais.'}
                      </div>
                    )}
                  </div>

                  <div className={`form-group${formErrors.setup_time_minutes ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_setup_time">
                      Tempo de preparação (min)
                    </label>
                    <input
                      id="operation_setup_time"
                      type="text"
                      inputMode="decimal"
                      className="form-input"
                      placeholder="Ex.: 15"
                      value={form.setupTime}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, setupTime: event.target.value }))
                      }
                    />
                    {formErrors.setup_time_minutes ? (
                      <div className="form-error">{formErrors.setup_time_minutes}</div>
                    ) : (
                      <div className="form-hint">
                        Tempo fixo de preparação por execução da operação, independente da
                        quantidade produzida.
                      </div>
                    )}
                  </div>

                  <div className={`form-group${formErrors.run_time_minutes ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_run_time">
                      Tempo de execução (min)
                    </label>
                    <input
                      id="operation_run_time"
                      type="text"
                      inputMode="decimal"
                      className="form-input"
                      placeholder="Ex.: 0,5"
                      value={form.runTime}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, runTime: event.target.value }))
                      }
                    />
                    {formErrors.run_time_minutes ? (
                      <div className="form-error">{formErrors.run_time_minutes}</div>
                    ) : (
                      <div className="form-hint">
                        Tempo variável por 1 unidade produzida da operação; aceita até 4 casas
                        decimais. A base por item (peça, lote, m²) é definida na ficha técnica
                        (BASE-04).
                      </div>
                    )}
                  </div>

                  <div
                    className={`form-group full-width${formErrors.description ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="operation_description">
                      Descrição
                    </label>
                    <textarea
                      id="operation_description"
                      className="form-input"
                      rows={2}
                      maxLength={500}
                      placeholder="Descreva o que a operação executa no processo."
                      value={form.description}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, description: event.target.value }))
                      }
                    />
                    {formErrors.description ? (
                      <div className="form-error">{formErrors.description}</div>
                    ) : null}
                    <div
                      className="form-hint"
                      style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}
                    >
                      <span>Texto exibido abaixo do nome na listagem e usado na busca.</span>
                      <span>{form.description.length}/500</span>
                    </div>
                  </div>
                </div>

                <div className="form-section-soft">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      marginBottom: '12px',
                    }}
                  >
                    <h4 style={{ margin: 0 }}>Recursos produtivos</h4>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={addResourceRow}
                      disabled={form.resources.length >= 50}
                    >
                      <PlusIcon className="bi" /> Vincular recurso
                    </button>
                  </div>

                  {formErrors.resources ? (
                    <div className="alert alert-danger">{formErrors.resources}</div>
                  ) : null}

                  <p className="form-hint" style={{ marginTop: 0 }}>
                    A quantidade é quantas unidades deste recurso a operação utiliza por execução
                    padrão. A base por item (peça, lote, m²) é definida na ficha técnica (BASE-04).
                  </p>

                  {form.resources.length === 0 ? (
                    <p className="form-hint">
                      Nenhum recurso vinculado. A operação pode ser cadastrada sem recursos e os
                      vínculos podem ser adicionados depois.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {form.resources.map((row) => (
                        <div
                          key={row.key}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr) auto auto',
                            gap: '10px',
                            alignItems: 'end',
                          }}
                        >
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" htmlFor={`resource_${row.key}`}>
                              Recurso
                            </label>
                            <select
                              id={`resource_${row.key}`}
                              className="form-select"
                              value={row.id}
                              onChange={(event) =>
                                updateResourceRow(row.key, { id: event.target.value })
                              }
                            >
                              <option value="">Selecione o recurso</option>
                              {resourceSelectOptions.map((option) => (
                                <option key={option.id} value={option.id}>
                                  {resourceOptionLabel(option)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" htmlFor={`resource_qty_${row.key}`}>
                              Quantidade
                            </label>
                            <input
                              id={`resource_qty_${row.key}`}
                              type="text"
                              inputMode="decimal"
                              className="form-input"
                              value={row.quantity}
                              onChange={(event) =>
                                updateResourceRow(row.key, { quantity: event.target.value })
                              }
                            />
                          </div>

                          <label
                            className="form-check"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', height: '42px' }}
                          >
                            <input
                              type="checkbox"
                              checked={row.isPrimary}
                              onChange={() => markPrimaryResource(row.key)}
                            />
                            Principal
                          </label>

                          <IconActionButton
                            tooltip="Remover vínculo"
                            aria-label="Remover vínculo com recurso produtivo"
                            onClick={() => removeResourceRow(row.key)}
                          >
                            <TrashIcon className="bi" />
                          </IconActionButton>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-section-soft" style={{ marginTop: '16px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      marginBottom: '12px',
                    }}
                  >
                    <h4 style={{ margin: 0 }}>Materiais consumidos</h4>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={addMaterialRow}
                      disabled={form.materials.length >= 100}
                    >
                      <PlusIcon className="bi" /> Vincular material
                    </button>
                  </div>

                  {formErrors.materials ? (
                    <div className="alert alert-danger">{formErrors.materials}</div>
                  ) : null}

                  <p className="form-hint" style={{ marginTop: 0 }}>
                    A quantidade é quanto deste material a operação consome por execução padrão. A
                    base por item (peça, lote, m²) é definida na ficha técnica (BASE-04).
                  </p>

                  {form.materials.length === 0 ? (
                    <p className="form-hint">
                      Nenhum material vinculado. O consumo pode ser informado depois, sem bloquear
                      o cadastro da operação.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {form.materials.map((row) => (
                        <div
                          key={row.key}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto',
                            gap: '10px',
                            alignItems: 'end',
                          }}
                        >
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" htmlFor={`material_${row.key}`}>
                              Material
                            </label>
                            <select
                              id={`material_${row.key}`}
                              className="form-select"
                              value={row.id}
                              onChange={(event) =>
                                updateMaterialRow(row.key, { id: event.target.value })
                              }
                            >
                              <option value="">Selecione o material</option>
                              {materialSelectOptions.map((option) => (
                                <option key={option.id} value={option.id}>
                                  {materialOptionLabel(option)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" htmlFor={`material_qty_${row.key}`}>
                              Quantidade
                            </label>
                            <input
                              id={`material_qty_${row.key}`}
                              type="text"
                              inputMode="decimal"
                              className="form-input"
                              value={row.quantity}
                              onChange={(event) =>
                                updateMaterialRow(row.key, { quantity: event.target.value })
                              }
                            />
                          </div>

                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" htmlFor={`material_unit_${row.key}`}>
                              Unidade
                            </label>
                            <select
                              id={`material_unit_${row.key}`}
                              className="form-select"
                              value={row.unit}
                              onChange={(event) =>
                                updateMaterialRow(row.key, {
                                  unit: event.target.value as MaterialUnit | '',
                                })
                              }
                            >
                              <option value="">Unidade do material</option>
                              {MATERIAL_UNIT_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <IconActionButton
                            tooltip="Remover vínculo"
                            aria-label="Remover vínculo com material"
                            onClick={() => removeMaterialRow(row.key)}
                          >
                            <TrashIcon className="bi" />
                          </IconActionButton>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-grid" style={{ marginTop: '16px' }}>
                  <div className={`form-group${formErrors.status ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_status">
                      Status <span className="req">*</span>
                    </label>
                    <select
                      id="operation_status"
                      className="form-select"
                      value={form.status}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          status: event.target.value as ProductiveProcessStatus,
                        }))
                      }
                    >
                      {PRODUCTIVE_STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {formErrors.status ? (
                      <div className="form-error">{formErrors.status}</div>
                    ) : (
                      <div className="form-hint">
                        Inativar a operação não remove os vínculos já cadastrados.
                      </div>
                    )}
                  </div>

                  <div className={`form-group full-width${formErrors.notes ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="operation_notes">
                      Observações
                    </label>
                    <textarea
                      id="operation_notes"
                      className="form-input"
                      rows={2}
                      maxLength={2000}
                      placeholder="Informações internas sobre esta operação."
                      value={form.notes}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, notes: event.target.value }))
                      }
                    />
                    {formErrors.notes ? (
                      <div className="form-error">{formErrors.notes}</div>
                    ) : null}
                    <div
                      className="form-hint"
                      style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}
                    >
                      <span>Uso interno: não aparece na listagem.</span>
                      <span>{form.notes.length}/2000</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeForm}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSaving}>
                  {isSaving ? 'Salvando...' : operation ? 'Salvar alterações' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      <ProcessForm
        open={isProcessFormOpen}
        stacked
        onClose={() => setIsProcessFormOpen(false)}
        onSaved={handleProcessCreated}
      />

      {/* GRAF-UX-03-F4.R1 (P-4.2-4): sair com dados digitados pede confirmação. */}
      {confirmDiscard ? (
        <AlertDialog
          type="warning"
          title="Descartar preenchimento"
          message="Os dados desta operação ainda não foram salvos. Fechar agora descarta o que você preencheu."
          cancelText="Continuar editando"
          confirmText="Descartar alterações"
          onClose={continueEditing}
          onConfirm={discardAndClose}
        />
      ) : null}
    </>
  );
}
