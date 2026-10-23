'use client';

import React from 'react';

// Ícones SVG para cada tipo de alerta
const icons = {
  success: (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  error: (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  ),
  warning: (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  ),
  info: (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
    </svg>
  ),
};

export type AlertDialogType = 'success' | 'error' | 'warning' | 'info';

interface AlertDialogProps {
  type?: AlertDialogType;
  title?: string;
  message: string;
  onClose?: () => void;
  onConfirm?: () => void;
  confirmText?: string;
  /**
   * Rótulo do botão secundário (o que mantém a ação em andamento). O padrão
   * continua "Cancelar" para os diálogos que só confirmam uma operação.
   */
  cancelText?: string;
  backdropClassName?: string;
}

const AlertDialog: React.FC<AlertDialogProps> = ({
  type = 'info',
  title,
  message,
  onClose,
  onConfirm,
  confirmText,
  cancelText,
  backdropClassName,
}) => {
  const variantClass = `app-alert-dialog-${type}`;

  return (
    <div className={`modal-backdrop show ${backdropClassName || ''}`.trim()} onClick={onClose}>
      <div
        className={`modal app-alert-dialog ${variantClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header app-alert-dialog-header">
          <div className={`app-alert-dialog-icon ${variantClass}`}>
            {icons[type]}
          </div>
          {title ? <h3>{title}</h3> : null}
        </div>

        <div className="modal-body app-alert-dialog-body">
          <p>{message}</p>
        </div>

        <div className="modal-footer app-alert-dialog-footer">
          {onClose && onConfirm ? (
            <button
              onClick={onClose}
              className="btn btn-secondary"
            >
              {cancelText || 'Cancelar'}
            </button>
          ) : null}

          {onConfirm ? (
            <button
              onClick={onConfirm}
              className="btn btn-primary"
            >
              {confirmText || 'Confirmar'}
            </button>
          ) : null}

          {onClose && !onConfirm ? (
            <button
              onClick={onClose}
              className="btn btn-primary"
            >
              OK
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default AlertDialog;
