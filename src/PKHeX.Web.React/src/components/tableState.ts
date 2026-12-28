import type { TableColumnsType, TableProps } from 'antd'
import type { FilterValue, SortOrder } from 'antd/es/table/interface'

export interface TableState {
  page: number
  pageSize: number
  filters: Record<string, FilterValue | null>
  sortColumn: string | null
  sortOrder: SortOrder
}

export const initialTableState = (pageSize: number): TableState => ({
  page: 1,
  pageSize,
  filters: {},
  sortColumn: null,
  sortOrder: null,
})

export function tableColumns<T>(columns: TableColumnsType<T>, state: TableState): TableColumnsType<T> {
  return columns.map((column) => {
    const key = column.key ?? ('dataIndex' in column && typeof column.dataIndex === 'string' ? column.dataIndex : undefined)
    if (key === undefined) return column
    const name = String(key)
    return {
      ...column,
      ...('sorter' in column && column.sorter ? { sortOrder: state.sortColumn === name ? state.sortOrder : null } : {}),
      ...('onFilter' in column && column.onFilter ? { filteredValue: state.filters[name] ?? null } : {}),
    }
  })
}

export function nextTableState<T>(...args: Parameters<NonNullable<TableProps<T>['onChange']>>): TableState {
  const [pagination, filters, sorter] = args
  const selected = Array.isArray(sorter) ? sorter[0] : sorter
  return {
    page: pagination.current ?? 1,
    pageSize: pagination.pageSize ?? 10,
    filters,
    sortColumn: selected?.order && selected.columnKey !== undefined ? String(selected.columnKey) : null,
    sortOrder: selected?.order ?? null,
  }
}
