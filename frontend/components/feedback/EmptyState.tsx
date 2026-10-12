import React from 'react';
import styles from './Feedback.module.css';

type EmptyStateProps = {
  message: string;
  action?: React.ReactNode;
  className?: string;
};

export default function EmptyState({ message, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`${styles.empty} ${className}`.trim()}>
      <p className={styles.message}>{message}</p>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
