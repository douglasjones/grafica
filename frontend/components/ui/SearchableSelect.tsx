'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import styles from './SearchableSelect.module.css';

export interface SearchableSelectOption {
  value: number;
  label: string;
  /**
   * GRAF-UX-03-F3 (DP-05): agrupamento **visual** da lista. O valor persistido
   * continua sendo apenas `value`; o grupo vira um cabeçalho não selecionável.
   * Opcional e aditivo: sem `group` a lista permanece plana, como antes.
   */
  group?: string;
  /**
   * GRAF-UX-03-F3: metadado secundário da opção (ex.: código interno). Aparece
   * ao lado do rótulo, em segundo plano, e participa da busca — o nome continua
   * sendo o identificador principal (D-04).
   */
  description?: string;
}

interface SearchableSelectProps {
  id?: string;
  value: number | null;
  options: SearchableSelectOption[];
  placeholder?: string;
  /** Rótulo/placeholder do campo de busca (lido por tecnologia assistiva). */
  searchPlaceholder?: string;
  emptyMessage?: string;
  error?: boolean;
  disabled?: boolean;
  onChange: (value: number | null) => void;
}

/**
 * Mesma normalização aplicada pelo `DataGrid` (`normalizeValue`, linhas 41–53):
 * sem acento e sem caixa. Replicada aqui porque o helper do grid não é
 * exportado e importar o componente de grid dentro de um seletor custaria
 * bundle sem ganho.
 */
const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();


const SearchableSelect = React.forwardRef<HTMLButtonElement, SearchableSelectProps>(({
  id,
  value,
  options,
  placeholder = 'Selecione uma opção',
  searchPlaceholder = 'Buscar...',
  emptyMessage = 'Nenhum resultado',
  error = false,
  disabled = false,
  onChange,
}, ref) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const generatedId = useId();
  const listboxId = `${id ?? `searchable-${generatedId}`}-listbox`;
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlighted, setHighlighted] = useState(-1);

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const normalized = normalize(search);
    if (!normalized) return options;

    return options.filter(
      (option) =>
        normalize(option.label).includes(normalized)
        || normalize(option.description ?? '').includes(normalized)
    );
  }, [options, search]);

  /**
   * Grupos na ordem em que aparecem em `options` (o backend já ordena por
   * processo/operação). Opções sem grupo ficam no topo, sem cabeçalho.
   */
  const groups = useMemo(() => {
    const order: string[] = [];
    const buckets = new Map<string, SearchableSelectOption[]>();

    filteredOptions.forEach((option) => {
      const name = option.group ?? '';

      if (!buckets.has(name)) {
        buckets.set(name, []);
        order.push(name);
      }

      (buckets.get(name) as SearchableSelectOption[]).push(option);
    });

    return order.map((name) => ({
      name,
      options: buckets.get(name) as SearchableSelectOption[],
    }));
  }, [filteredOptions]);

  /** Índice de cada opção na lista filtrada — base da navegação por teclado. */
  const indexOf = useMemo(
    () => new Map(filteredOptions.map((option, index) => [option.value, index])),
    [filteredOptions]
  );

  /** Une o `ref` encaminhado ao consumidor com o ref interno de foco. */
  const setTriggerRef = (node: HTMLButtonElement | null) => {
    triggerRef.current = node;

    if (typeof ref === 'function') {
      ref(node);
    } else if (ref) {
      (ref as React.MutableRefObject<HTMLButtonElement | null>).current = node;
    }
  };

  const closeAndFocusTrigger = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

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
      setHighlighted(-1);
      return;
    }

    const selectedIndex = filteredOptions.findIndex((option) => option.value === value);

    setHighlighted(selectedIndex >= 0 ? selectedIndex : filteredOptions.length > 0 ? 0 : -1);
    // O destaque inicial só importa na abertura: a lista é recalculada a cada
    // busca e a segunda regra (abaixo) cuida desse caso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  /** Nova busca reposiciona o destaque na primeira opção encontrada. */
  useEffect(() => {
    if (!isOpen) return;

    setHighlighted(filteredOptions.length > 0 ? 0 : -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  /** Mantém a opção destacada visível sem animação (rolagem mínima). */
  useEffect(() => {
    if (!isOpen || highlighted < 0) return;

    const option = filteredOptions[highlighted];
    if (!option) return;

    document
      .getElementById(`${listboxId}-option-${option.value}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [highlighted, isOpen, filteredOptions, listboxId]);

  const handleSelect = (optionValue: number) => {
    onChange(optionValue);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  /** Setas/Home/End percorrem a lista filtrada; o grupo é só cabeçalho. */
  const moveHighlight = (delta: number) => {
    if (filteredOptions.length === 0) return;

    setHighlighted((current) => {
      if (current < 0) return delta > 0 ? 0 : filteredOptions.length - 1;

      return (current + delta + filteredOptions.length) % filteredOptions.length;
    });
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveHighlight(1);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveHighlight(-1);
      return;
    }

    if (event.key === 'Home') {
      event.preventDefault();
      setHighlighted(filteredOptions.length > 0 ? 0 : -1);
      return;
    }

    if (event.key === 'End') {
      event.preventDefault();
      setHighlighted(filteredOptions.length - 1);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const option = filteredOptions[highlighted] ?? filteredOptions[0];
      if (option) handleSelect(option.value);
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      closeAndFocusTrigger();
    }
  };

  const renderOption = (option: SearchableSelectOption) => {
    const isSelected = option.value === value;
    const index = indexOf.get(option.value) ?? -1;
    const isHighlighted = index === highlighted;

    return (
      <div
        key={option.value}
        id={`${listboxId}-option-${option.value}`}
        role="option"
        aria-selected={isSelected}
        className={`${styles.item} ${isSelected ? styles.itemSelected : ''} ${isHighlighted && !isSelected ? styles.itemHighlighted : ''}`}
        onMouseEnter={() => setHighlighted(index)}
        onClick={() => handleSelect(option.value)}
      >
        <span className={styles.itemLabel}>{option.label}</span>
        {option.description ? (
          <span className={styles.itemDescription}>{option.description}</span>
        ) : null}
      </div>
    );
  };

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        id={id}
        ref={setTriggerRef}
        className={`${styles.trigger} ${isOpen ? styles.triggerOpen : ''} ${error ? styles.triggerError : ''} ${disabled ? styles.triggerDisabled : ''}`}
        onClick={() => {
          if (!disabled) {
            setIsOpen((prev) => !prev);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isOpen) {
            event.preventDefault();
            closeAndFocusTrigger();
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-disabled={disabled}
        disabled={disabled}
      >
        <span className={styles.triggerValue}>
          <span className={selectedOption ? undefined : styles.placeholder}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.description ? (
            <span className={styles.triggerMeta}>{selectedOption.description}</span>
          ) : null}
        </span>
        <span aria-hidden="true">▾</span>
      </button>

      {isOpen && (
        <div className={styles.menu}>
          <div className={styles.searchRow}>
            <input
              type="text"
              className={styles.searchInput}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              role="combobox"
              aria-expanded="true"
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                highlighted >= 0 && filteredOptions[highlighted]
                  ? `${listboxId}-option-${filteredOptions[highlighted].value}`
                  : undefined
              }
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              autoFocus
            />
            <span className={styles.searchIcon}>⌕</span>
          </div>
          <div className={styles.list} role="listbox" id={listboxId} aria-label="Opções disponíveis">
            {filteredOptions.length === 0 && (
              <div className={styles.empty}>{emptyMessage}</div>
            )}
            {groups.map((group) =>
              group.name === '' ? (
                group.options.map((option) => renderOption(option))
              ) : (
                <div key={group.name} role="group" aria-label={group.name} className={styles.group}>
                  <div className={styles.groupHeader} aria-hidden="true">
                    {group.name}
                  </div>
                  {group.options.map((option) => renderOption(option))}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
});

SearchableSelect.displayName = 'SearchableSelect';

export default SearchableSelect;

