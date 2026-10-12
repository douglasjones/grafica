import React from 'react';
import styles from './Loading.module.css';

type LoadingProps = {
  message?: string;
  className?: string;
};

export default function Loading({ message = 'Carregando...', className = '' }: LoadingProps) {
  return (
    <div className={`${styles.loading} ${className}`.trim()}>
      <div className={styles.spinner} />
      <span>{message}</span>
    </div>
  );
}
