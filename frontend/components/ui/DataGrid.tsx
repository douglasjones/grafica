import React, { useEffect, useMemo, useState } from 'react'
import Button from './Button'
import Select from './Select'
import styles from './DataGrid.module.css'

type Primitive = string | number | boolean | null | undefined

export type DataGridColumn<T> = {
  key: string
  header: string
  width?: string
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
  accessor?: (row: T) => Primitive | Date
  render: (row: T) => React.ReactNode
}

export type DataGridFilter<T> = {
  key: string
  label: string
  options: Array<{ label: string; value: string }>
  getValue: (row: T) => Primitive
}

type DataGridProps<T> = {
  data: T[]
  columns: DataGridColumn<T>[]
  rowKey: (row: T) => string
  searchable?: boolean
  showToolbar?: boolean
  paginate?: boolean
  searchPlaceholder?: string
  searchBy?: Array<(row: T) => Primitive>
  filters?: DataGridFilter<T>[]
  initialPageSize?: number
  pageSizeOptions?: number[]
  emptyMessage?: string
  maxBodyHeight?: string
  /**
   * TAREFA 15 — linha com ação primária (ex.: abrir o registro).
   *
   * Aditivo e opcional: sem o prop o grid continua exatamente como antes. Com
   * ele, a linha inteira vira alvo de clique **e** de teclado (`Enter`/`Espaço`
   * quando o foco está nela), porque uma listagem que só abre no botão da última
   * coluna obriga o operador a mirar um alvo pequeno. Botões dentro da linha
   * continuam funcionando: quem os usa chama `stopPropagation`, e o clique na
   * célula não deve disparar duas ações.
   */
  onRowClick?: (row: T) => void
}

function normalizeValue(value: Primitive | Date) {
  if (value instanceof Date) {
    return value.getTime()
  }

  if (typeof value === 'number') return value

  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function alignClassName(align?: 'left' | 'center' | 'right') {
  if (align === 'center') return styles.alignCenter
  if (align === 'right') return styles.alignRight
  return ''
}

export default function DataGrid<T>({
  data,
  columns,
  rowKey,
  searchable = false,
  showToolbar = true,
  paginate = true,
  searchPlaceholder = 'Buscar...',
  searchBy = [],
  filters = [],
  initialPageSize = 10,
  pageSizeOptions = [10, 25, 50, 100],
  emptyMessage = 'Nenhum registro encontrado.',
  maxBodyHeight = '720px',
  onRowClick,
}: DataGridProps<T>) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>(
    Object.fromEntries(filters.map((filter) => [filter.key, 'all'])),
  )

  useEffect(() => {
    setPage(1)
  }, [search, pageSize, sortKey, sortDirection, data, activeFilters])

  const filteredRows = useMemo(() => {
    const normalizedSearch = normalizeValue(search)

    return data.filter((row) => {
      const matchesSearch =
        !searchable ||
        !String(normalizedSearch) ||
        searchBy.some((resolver) => String(normalizeValue(resolver(row))).includes(String(normalizedSearch)))

      const matchesFilters = filters.every((filter) => {
        const activeValue = activeFilters[filter.key] ?? 'all'

        if (activeValue === 'all') return true

        return String(normalizeValue(filter.getValue(row))) === String(normalizeValue(activeValue))
      })

      return matchesSearch && matchesFilters
    })
  }, [activeFilters, data, filters, search, searchBy, searchable])

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows

    const targetColumn = columns.find((column) => column.key === sortKey)
    if (!targetColumn?.accessor) return filteredRows

    return [...filteredRows].sort((left, right) => {
      const leftValue = normalizeValue(targetColumn.accessor?.(left) ?? '')
      const rightValue = normalizeValue(targetColumn.accessor?.(right) ?? '')

      if (leftValue < rightValue) return sortDirection === 'asc' ? -1 : 1
      if (leftValue > rightValue) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [columns, filteredRows, sortDirection, sortKey])

  const totalItems = sortedRows.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const currentPage = Math.min(page, totalPages)
  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const rangeEnd = totalItems === 0 ? 0 : Math.min(currentPage * pageSize, totalItems)

  const visibleRows = useMemo(() => {
    if (!paginate) return sortedRows
    const start = (currentPage - 1) * pageSize
    return sortedRows.slice(start, start + pageSize)
  }, [currentPage, paginate, pageSize, sortedRows])

  const toggleSort = (column: DataGridColumn<T>) => {
    if (!column.sortable) return

    if (sortKey !== column.key) {
      setSortKey(column.key)
      setSortDirection('asc')
      return
    }

    setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
  }

  return (
    <div className={styles.container}>
      {showToolbar ? (
        <div className={styles.toolbar}>
          <div className={styles.toolbarStart}>
            {searchable ? (
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={searchPlaceholder}
                className={`form-input ${styles.searchField}`}
              />
            ) : null}

            {filters.map((filter) => (
              <Select
                key={filter.key}
                label={filter.label}
                hideLabel
                value={activeFilters[filter.key] ?? 'all'}
                onChange={(event) =>
                  setActiveFilters((current) => ({
                    ...current,
                    [filter.key]: event.target.value,
                  }))
                }
                options={filter.options}
                containerClassName={styles.filterField}
              />
            ))}
          </div>

          <div className={styles.toolbarEnd}>
            <span className={styles.meta}>{totalItems} registro(s)</span>
            {paginate ? (
              <Select
                label="Itens por página"
                hideLabel
                value={String(pageSize)}
                onChange={(event) => setPageSize(Number(event.target.value))}
                options={pageSizeOptions.map((option) => ({
                  label: `${option} / página`,
                  value: String(option),
                }))}
                containerClassName={styles.selectField}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <div className={styles.gridWrap} style={{ maxHeight: maxBodyHeight }}>
        <table className={styles.table}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={alignClassName(column.align)}
                  style={column.width ? { width: column.width } : undefined}
                >
                  {column.sortable ? (
                    <button type="button" className={styles.thButton} onClick={() => toggleSort(column)}>
                      <span>{column.header}</span>
                      <span className={styles.sortMark}>
                        {sortKey === column.key ? (sortDirection === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className={styles.empty}>
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className={onRowClick ? styles.rowClickable : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={
                    onRowClick
                      ? (event) => {
                          // Botão/select dentro da linha age sozinho: sem isto o
                          // clique na célula abriria o registro **e** dispararia
                          // a ação local.
                          if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) {
                            return
                          }

                          onRowClick(row)
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.target !== event.currentTarget) return
                          if (event.key !== 'Enter' && event.key !== ' ') return

                          event.preventDefault()
                          onRowClick(row)
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => (
                    <td key={column.key} className={alignClassName(column.align)}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {paginate ? <div className={styles.footer}>
        <span className={styles.footerMeta} aria-live="polite">
          {rangeStart}-{rangeEnd} de {totalItems}
        </span>

        <div className={styles.pagination} role="group" aria-label="Paginação">
          <Button
            variant="secondary"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={currentPage === 1}
            aria-label="Página anterior"
          >
            Anterior
          </Button>
          <span className={styles.pageIndicator} aria-live="polite">
            Página {currentPage} de {totalPages}
          </span>
          <Button
            variant="secondary"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={currentPage === totalPages}
            aria-label="Próxima página"
          >
            Próxima
          </Button>
        </div>
      </div> : null}
    </div>
  )
}
