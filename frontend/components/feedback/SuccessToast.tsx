'use client';

import React, { useEffect } from 'react';
import styles from './Feedback.module.css';

type SuccessToastProps = {
  message: string;
  visible: boolean;
  onClose?: () => void;
  duration?: number;
};

export default function SuccessToast({
  message,
  visible,
  onClose,
  duration = 1800,
}: SuccessToastProps) {
  useEffect(() => {
    if (!visible || !onClose) return;

    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [duration, onClose, visible]);

  if (!visible) return null;

  return (
    <div className={`${styles.toast} ${styles.success}`} role="status" aria-live="polite">
      {message}
    </div>
  );
}
