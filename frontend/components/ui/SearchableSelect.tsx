'use client';

import React, { useMemo, useEffect, useRef, useState } from 'react';
import styles from './SearchableSelect.module.css';

export interface SearchableSelectOption {
  value: number;
  label: string;
}

interface SearchableSelectProps {
  id?: string;
  value: number | null;
  options: SearchableSelectOption[];
  placeholder?: string;
  error?: boolean;
  disabled?: boolean;
  onChange: (value: number | null) => void;
}

const SearchableSelect = React.forwardRef<HTMLButtonElement, SearchableSelectProps>(({
  id,
  value,
  options,
  placeholder = 'Selecione uma opção',
  error = false,
  disabled = false,
  onChange,
}, ref) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return options;
    return options.filter((option) => option.label.toLowerCase().includes(normalized));
  }, [options, search]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
    }
  }, [isOpen]);

  const handleSelect = (optionValue: number) => {
    onChange(optionValue);
    setIsOpen(false);
  };

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        id={id}
        ref={ref}
        className={`${styles.trigger} ${isOpen ? styles.triggerOpen : ''} ${error ? styles.triggerError : ''} ${disabled ? styles.triggerDisabled : ''}`}
        onClick={() => {
          if (!disabled) {
            setIsOpen((prev) => !prev)
          }
        }}
        aria-disabled={disabled}
        disabled={disabled}
      >
        <span className={selectedOption ? undefined : styles.placeholder}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span aria-hidden="true">▾</span>
      </button>

      {isOpen && (
        <div className={styles.menu} role="listbox">
          <div className={styles.searchRow}>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Buscar..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              autoFocus
            />
            <span className={styles.searchIcon}>⌕</span>
          </div>
          <div className={styles.list}>
            {filteredOptions.length === 0 && (
              <div className={styles.empty}>Nenhum resultado</div>
            )}
            {filteredOptions.map((option) => (
              <div
                key={option.value}
                className={`${styles.item} ${option.value === value ? styles.itemSelected : ''}`}
                role="option"
                aria-selected={option.value === value}
                onClick={() => handleSelect(option.value)}
              >
                {option.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

export default SearchableSelect;
