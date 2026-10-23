'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import AlertDialog from '@/components/ui/AlertDialog';
import { useModalEscape } from '@/hooks/useModalEscape';
import {
  PRODUCTIVE_STATUS_OPTIONS,
  productiveProcessCategoryService,
  productiveProcessService,
  type ProductiveProcess,
  type ProductiveProcessCategoryOption,
  type ProductiveProcessPayload,
  type ProductiveProcessStatus,
} from '@/services/productiveProcessService';

export type ProcessFormState = {
  code: string;
  name: string;
  categoryId: string;
  sequence: string;
  status: ProductiveProcessStatus;
  description: string;
  notes: string;
};

export const emptyProcessForm: ProcessFormState = {
  code: '',
  name: '',
  categoryId: '',
  sequence: '',
  status: 'active',
  description: '',
  notes: '',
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

export type ProcessFormProps = {
  open: boolean;
  /** `null` (ou ausente) cria um processo novo. */
  process?: ProductiveProcess | null;
  /** Categorias já carregadas pelo host; quando omitidas, o formulário busca. */
  categoryOptions?: ProductiveProcessCategoryOption[];
  /** Segundo nível da pilha (aberto a partir do formulário de operação). */
  stacked?: boolean;
  onClose: () => void;
  /** O host decide o que fazer depois de salvar (recarregar lista, selecionar…). */
  onSaved: (process: ProductiveProcess, mode: 'create' | 'update') => void | Promise<void>;
};

/**
 * Formulário de processo produtivo, extraído da página de processos
 * (SPEC GRAF-UX-03-F4 / DP-06) para ser usado pela própria página **e** pela
 * criação contextual da ficha técnica, sem duplicar regras de payload.
 */
export default function ProcessForm({
  open,
  process = null,
  categoryOptions,
  stacked = false,
  onClose,
  onSaved,
}: ProcessFormProps) {
  const [loadedCategories, setLoadedCategories] = useState<ProductiveProcessCategoryOption[]>([]);
  const [form, setForm] = useState<ProcessFormState>(emptyProcessForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const sequenceTouched = useRef(false);
  const initializedFor = useRef<string | null>(null);

  /**
   * GRAF-UX-03-F4.R1 (P-4.2-4): snapshot "limpo" aplicado ao abrir. A ordem
   * sugerida também entra nele — é padrão do sistema, não digitação, e sozinha
   * não deve pedir confirmação ao fechar.
   */
  const baselineRef = useRef<ProcessFormState | null>(null);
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
    if (!open) {
      initializedFor.current = null;
      return;
    }

    const signature = process ? `edit:${process.id}` : 'create';

    if (initializedFor.current === signature) return;

    initializedFor.current = signature;
    sequenceTouched.current = false;
    setFormErrors({});
    setFormError(null);
    setConfirmDiscard(false);

    const nextForm: ProcessFormState = process
      ? {
          code: process.code,
          name: process.name,
          categoryId: process.category_id ? String(process.category_id) : '',
          sequence: String(process.sequence),
          status: process.status,
          description: process.description ?? '',
          notes: process.notes ?? '',
        }
      : emptyProcessForm;

    baselineRef.current = nextForm;
    setForm(nextForm);

    if (process) return;

    void (async () => {
      try {
        const result = await productiveProcessService.list({
          sort: 'sequence',
          direction: 'desc',
          page: 1,
          per_page: 1,
        });

        const suggestion = String((result.data[0]?.sequence ?? 0) + 1);

        setForm((current) => {
          if (sequenceTouched.current || current.sequence.trim() !== '') {
            return current;
          }

          if (baselineRef.current && baselineRef.current.sequence.trim() === '') {
            baselineRef.current = { ...baselineRef.current, sequence: suggestion };
          }

          return { ...current, sequence: suggestion };
        });
      } catch {
        // Sem sugestão: o campo continua editável e vazio.
      }
    })();
  }, [open, process]);

  useEffect(() => {
    if (!open || categoryOptions) return;

    let active = true;

    void (async () => {
      try {
        const options = await productiveProcessCategoryService.options();

        if (active) {
          setLoadedCategories(options);
        }
      } catch {
        if (active) {
          setLoadedCategories([]);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [open, categoryOptions]);

  /**
   * Categorias ativas nos seletores; a categoria atual do processo é mantida
   * mesmo quando inativa para não sobrescrever o vínculo na edição.
   */
  const formCategoryOptions = useMemo<ProductiveProcessCategoryOption[]>(() => {
    const available = categoryOptions ?? loadedCategories;

    if (!process?.category_id || !process.category_name) {
      return available;
    }

    if (available.some((option) => option.id === process.category_id)) {
      return available;
    }

    return [
      ...available,
      { id: process.category_id, name: `${process.category_name} (inativa)` },
    ];
  }, [categoryOptions, loadedCategories, process]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormErrors({});
    setFormError(null);

    const payload: ProductiveProcessPayload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() ? form.description.trim() : null,
      productive_process_category_id: form.categoryId ? Number(form.categoryId) : null,
      sequence: form.sequence.trim() ? Number(form.sequence) : null,
      status: form.status,
      notes: form.notes.trim() ? form.notes.trim() : null,
    };

    try {
      setIsSaving(true);

      const saved = process
        ? await productiveProcessService.update(process.id, payload)
        : await productiveProcessService.create(payload);

      await onSaved(saved, process ? 'update' : 'create');

      setIsSaving(false);
      onClose();
    } catch (err: any) {
      setFormErrors(extractFieldErrors(err));
      setFormError(
        err?.response?.data?.message
          || err?.message
          || 'Falha ao salvar o processo produtivo.',
      );
      setIsSaving(false);
    }
  };

  if (!open) return null;

  return (
    <>
        <div className="modal-backdrop show" onClick={(event) => { event.stopPropagation(); closeForm(); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="process-form-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3 id="process-form-title">{process ? 'Editar processo produtivo' : 'Novo processo produtivo'}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={closeForm}
                aria-label="Fechar"
              >
                <XMarkIcon className="bi" />
              </button>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)} noValidate>
              <div className="modal-body">
                {formError ? <div className="alert alert-danger">{formError}</div> : null}

                {stacked ? (
                  <p className="form-hint" style={{ marginTop: 0 }}>
                    O processo é criado aqui e você volta para a operação em edição, sem perder o
                    que já preencheu.
                  </p>
                ) : null}

                <div className="form-grid">
                  <div className={`form-group${formErrors.code ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="process_code">
                      Código <span className="req">*</span>
                    </label>
                    <input
                      id="process_code"
                      type="text"
                      className="form-input"
                      placeholder="Ex.: IMP"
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

                  <div className={`form-group${formErrors.name ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="process_name">
                      Nome <span className="req">*</span>
                    </label>
                    <input
                      id="process_name"
                      type="text"
                      className="form-input"
                      placeholder="Ex.: Impressão offset"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                      maxLength={150}
                    />
                    {formErrors.name ? (
                      <div className="form-error">{formErrors.name}</div>
                    ) : (
                      <div className="form-hint">
                        Ex.: Impressão offset, Corte, Acabamento. Nomes repetidos — inclusive com
                        outra caixa, sem acento ou com espaços duplicados — são recusados.
                      </div>
                    )}
                  </div>

                  <div
                    className={`form-group${
                      formErrors.productive_process_category_id ? ' has-error' : ''
                    }`}
                  >
                    <label className="form-label" htmlFor="process_category">
                      Categoria
                    </label>
                    <select
                      id="process_category"
                      className="form-select"
                      value={form.categoryId}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, categoryId: event.target.value }))
                      }
                    >
                      <option value="">Sem categoria</option>
                      {formCategoryOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.productive_process_category_id ? (
                      <div className="form-error">{formErrors.productive_process_category_id}</div>
                    ) : (
                      <div className="form-hint">
                        Apenas categorias ativas ficam disponíveis para novos vínculos.
                      </div>
                    )}
                  </div>

                  <div className={`form-group${formErrors.sequence ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="process_sequence">
                      Ordem de execução
                    </label>
                    <input
                      id="process_sequence"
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
                        Sequência sugerida para ordenar as etapas no fluxo produtivo. Pode ser
                        ajustada sem renumerar as demais.
                      </div>
                    )}
                  </div>

                  <div
                    className={`form-group full-width${formErrors.description ? ' has-error' : ''}`}
                  >
                    <label className="form-label" htmlFor="process_description">
                      Descrição
                    </label>
                    <textarea
                      id="process_description"
                      className="form-input"
                      rows={2}
                      maxLength={500}
                      placeholder="Resuma o escopo desta etapa no fluxo produtivo."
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

                  <div className={`form-group full-width${formErrors.notes ? ' has-error' : ''}`}>
                    <label className="form-label" htmlFor="process_notes">
                      Observações
                    </label>
                    <textarea
                      id="process_notes"
                      className="form-input"
                      rows={3}
                      maxLength={2000}
                      placeholder="Informações internas sobre esta etapa (cuidados, restrições, responsáveis)."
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
                  {isSaving ? 'Salvando...' : process ? 'Salvar alterações' : 'Cadastrar'}
                </button>
              </div>
            </form>
          </div>
        </div>

      {/* GRAF-UX-03-F4.R1 (P-4.2-4): sair com dados digitados pede confirmação. */}
      {confirmDiscard ? (
        <AlertDialog
          type="warning"
          title="Descartar preenchimento"
          message="Os dados deste processo ainda não foram salvos. Fechar agora descarta o que você preencheu."
          cancelText="Continuar editando"
          confirmText="Descartar alterações"
          onClose={continueEditing}
          onConfirm={discardAndClose}
        />
      ) : null}
    </>
  );
}
