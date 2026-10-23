'use client';

import type { ReactNode } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { useModalEscape } from '@/hooks/useModalEscape';

export type EmbeddedFormModalProps = {
  open: boolean;
  /** Título visível no cabeçalho do modal. */
  title: string;
  /** `id` do título — usado em `aria-labelledby`. */
  titleId: string;
  size?: 'md' | 'lg';
  /** Enquanto grava, `Esc` e o clique no fundo não fecham o modal. */
  isBusy?: boolean;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Casca de modal para formulários reaproveitados em contexto (SPEC
 * GRAF-UX-03-F4 / DP-06). Os formulários de recurso e material já existem
 * como componentes, mas nasceram orientados a página (breadcrumb, título,
 * redirecionamento). No modo controlado eles entregam o corpo do formulário e
 * esta casca cuida do diálogo, do `Esc` com pilha e da restauração de foco
 * (CA-UX-17).
 */
export default function EmbeddedFormModal({
  open,
  title,
  titleId,
  size = 'lg',
  isBusy = false,
  onClose,
  children,
}: EmbeddedFormModalProps) {
  const close = () => {
    if (isBusy) return;

    onClose();
  };

  useModalEscape(open, close);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop show"
      onClick={(event) => {
        event.stopPropagation();
        close();
      }}
    >
      <div
        className={`modal${size === 'lg' ? ' modal-lg' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id={titleId}>{title}</h3>
          <button type="button" className="modal-close" onClick={close} aria-label="Fechar">
            <XMarkIcon className="bi" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
