import React from 'react'
import DataGrid, { type DataGridColumn, type DataGridFilter } from './DataGrid'

type Primitive = string | number | boolean | null | undefined

export type TableColumn<T> = {
  key: keyof T | string
  label: string
  render?: (row: T) => React.ReactNode
}

export type TableFilter<T> = {
  key: keyof T | string
  label: string
  options: { label: string; value: string }[]
}

type TableProps<T extends Record<string, any>> = {
  data: T[]
  columns: TableColumn<T>[]
  rowKey?: keyof T
  searchable?: boolean
  searchFields?: (keyof T)[]
  searchPlaceholder?: string
  filters?: TableFilter<T>[]
  selectable?: boolean
  onBulkDelete?: (ids: string[]) => void | Promise<void>
  pagination?: boolean
  pageSize?: number
  emptyState?: React.ReactNode
  loading?: boolean
  loadingMessage?: string
  className?: string
  wrapperClassName?: string
  emptyClassName?: string
}

function normalizeValue(value: Primitive) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function getRowValue<T extends Record<string, any>>(row: T, key: keyof T | string) {
  return row[key as keyof T]
}

export default function Table<T extends Record<string, any>>({
  data,
  columns,
  rowKey,
  searchable = false,
  searchFields = [],
  searchPlaceholder = 'Buscar...',
  filters = [],
  selectable = false,
  onBulkDelete,
  pagination = false,
  pageSize = 10,
  emptyState,
  loading = false,
  loadingMessage = 'Carregando...',
}: TableProps<T>) {
  const resolvedRowKey = (rowKey ?? ('id' as keyof T)) as keyof T

  const mappedColumns: DataGridColumn<T>[] = columns.map((column) => ({
    key: String(column.key),
    header: column.label,
    sortable: true,
    accessor: (row) => getRowValue(row, column.key),
    render: (row) => (column.render ? column.render(row) : getRowValue(row, column.key) ?? '-'),
  }))

  const mappedFilters: DataGridFilter<T>[] = filters.map((filter) => ({
    key: String(filter.key),
    label: filter.label,
    options: [{ label: `Todos`, value: 'all' }, ...filter.options],
    getValue: (row) => getRowValue(row, filter.key),
  }))

  if (selectable || onBulkDelete) {
    console.warn('Table selectable/onBulkDelete ainda nao foi migrado para o novo DataGrid padrao.')
  }

  if (loading) {
    return (
      <DataGrid
        data={[]}
        columns={mappedColumns}
        rowKey={() => ''}
        searchable={searchable}
        searchPlaceholder={searchPlaceholder}
        searchBy={searchFields.map((field) => (row) => getRowValue(row, field))}
        filters={mappedFilters}
        initialPageSize={pagination ? pageSize : Math.max(pageSize, 1000)}
        emptyMessage={loadingMessage}
      />
    )
  }

  return (
    <DataGrid
      data={data}
      columns={mappedColumns}
      rowKey={(row) => String(getRowValue(row, resolvedRowKey))}
      searchable={searchable}
      searchPlaceholder={searchPlaceholder}
      searchBy={searchFields.map((field) => (row) => normalizeValue(getRowValue(row, field)))}
      filters={mappedFilters}
      initialPageSize={pagination ? pageSize : Math.max(pageSize, data.length || 1)}
      pageSizeOptions={pagination ? [10, 25, 50, 100] : [Math.max(pageSize, data.length || 1)]}
      emptyMessage={typeof emptyState === 'string' ? emptyState : 'Nenhum registro encontrado'}
    />
  )
}
