import React from 'react';
import styles from './Feedback.module.css';

type ErrorStateProps = {
  message: string;
  className?: string;
};

export default function ErrorState({ message, className = '' }: ErrorStateProps) {
  return (
    <div className={`${styles.error} ${className}`.trim()} role="alert">
      <span>{message}</span>
    </div>
  );
}
