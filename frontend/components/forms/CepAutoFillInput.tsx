'use client';

import { useRef, useState } from 'react';
import { lookupCep, CepLookupResult } from '@/services/cepService';
import styles from './CepAutoFillInput.module.css';

const onlyDigits = (value: string): string => value.replace(/\D+/g, '');

const formatCep = (value: string): string => {
  const digits = onlyDigits(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
};

type CepAutoFillInputProps = {
  value: string;
  disabled?: boolean;
  placeholder?: string;
  onValueChange: (value: string) => void;
  onAddressFound: (result: CepLookupResult) => void;
  onInvalidCep?: (message: string) => void;
  onNotFound?: (message: string) => void;
  onLookupError?: (message: string) => void;
};

export default function CepAutoFillInput({
  value,
  disabled,
  placeholder = '00000-000',
  onValueChange,
  onAddressFound,
  onInvalidCep,
  onNotFound,
  onLookupError,
}: CepAutoFillInputProps) {
  const [isLookingUp, setIsLookingUp] = useState(false);
  const lastLookupCepRef = useRef<string | null>(null);

  const runLookup = async (rawValue: string) => {
    const digits = onlyDigits(rawValue);
    if (digits.length === 0) {
      lastLookupCepRef.current = null;
      return;
    }
    if (digits.length !== 8) {
      onInvalidCep?.('Formato de CEP inválido. Informe 8 dígitos.');
      return;
    }
    if (lastLookupCepRef.current === digits) {
      return;
    }

    setIsLookingUp(true);
    try {
      const result = await lookupCep(digits);
      lastLookupCepRef.current = digits;
      if (!result) {
        onNotFound?.('CEP não encontrado.');
        return;
      }
      onAddressFound(result);
    } catch (error: any) {
      onLookupError?.(error?.message || 'Falha ao consultar CEP.');
    } finally {
      setIsLookingUp(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <input
        value={value}
        inputMode="numeric"
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          const masked = formatCep(e.target.value);
          onValueChange(masked);

          const digits = onlyDigits(masked);
          if (digits.length < 8) {
            lastLookupCepRef.current = null;
            return;
          }

          void runLookup(masked);
        }}
        onBlur={() => {
          void runLookup(value);
        }}
      />
      {isLookingUp && <p className={styles.hint}>Buscando endereço pelo CEP...</p>}
    </div>
  );
}

