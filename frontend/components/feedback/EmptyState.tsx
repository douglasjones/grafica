import React from 'react';
import styles from './Feedback.module.css';

type EmptyStateProps = {
  message: string;
  /**
   * Título opcional (GRAF-UI-02.1). Quando ausente, o componente mantém a
   * renderização anterior — apenas a mensagem.
   */
  title?: string;
  /**
   * Ícone opcional (GRAF-UI-02.1). Recebe o elemento já instanciado
   * (ex.: `<InboxIcon />`) e é renderizado como decoração, oculto de
   * leitores de tela.
   */
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
};

export default function EmptyState({ message, title, icon, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`${styles.empty} ${className}`.trim()}>
      {icon ? (
        <span className={styles.emptyIcon} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {title ? <p className={styles.emptyTitle}>{title}</p> : null}
      <p className={styles.message}>{message}</p>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
