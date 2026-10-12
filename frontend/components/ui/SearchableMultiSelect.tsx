'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import styles from './SearchableMultiSelect.module.css';

export interface SearchableMultiSelectOption {
  value: number;
  label: string;
}

interface SearchableMultiSelectProps {
  id?: string;
  values: number[];
  options: SearchableMultiSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  onChange: (values: number[]) => void;
}

const SearchableMultiSelect = ({
  id,
  values,
  options,
  placeholder = 'Selecione uma ou mais opções',
  disabled = false,
  onChange,
}: SearchableMultiSelectProps) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selectedSet = useMemo(() => new Set(values), [values]);

  const filteredOptions = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return options;
    return options.filter((o) => o.label.toLowerCase().includes(normalized));
  }, [options, search]);

  const selectedSummary = useMemo(() => {
    if (values.length <= 0) return placeholder;
    if (values.length === 1) {
      const opt = options.find((o) => o.value === values[0]);
      return opt ? opt.label : '1 selecionado';
    }
    return `${values.length} selecionados`;
  }, [options, placeholder, values]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) setSearch('');
  }, [isOpen]);

  const toggleValue = (optionValue: number) => {
    const next = new Set(values);
    if (next.has(optionValue)) next.delete(optionValue);
    else next.add(optionValue);
    onChange(Array.from(next));
  };

  const handleTriggerClick = () => {
    if (disabled) return;
    setIsOpen((prev) => !prev);
  };

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        id={id}
        className={`${styles.trigger} ${isOpen ? styles.triggerOpen : ''} ${disabled ? styles.triggerDisabled : ''}`}
        onClick={handleTriggerClick}
        disabled={disabled}
        aria-expanded={isOpen}
      >
        <span className={values.length <= 0 ? styles.placeholder : undefined}>{selectedSummary}</span>
        <span aria-hidden="true">▾</span>
      </button>

      {isOpen && !disabled && (
        <div className={styles.menu} role="listbox" aria-multiselectable>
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
            {filteredOptions.length <= 0 && <div className={styles.empty}>Nenhum resultado</div>}

            {filteredOptions.map((option) => {
              const isSelected = selectedSet.has(option.value);
              return (
                <div
                  key={option.value}
                  className={`${styles.item} ${isSelected ? styles.itemSelected : ''}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => toggleValue(option.value)}
                >
                  <span className={styles.itemCheck} aria-hidden="true">
                    {isSelected ? '✓' : ' '}
                  </span>
                  <span>{option.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchableMultiSelect;

