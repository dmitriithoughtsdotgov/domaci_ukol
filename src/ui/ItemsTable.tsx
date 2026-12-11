import { HTMLTable, NonIdealState } from '@blueprintjs/core'
import { useTable } from '@tanstack/react-table'
import { useAtomValue } from 'jotai'
import { useCallback, useMemo } from 'react'
import { connectionStatusAtom, itemListAtom } from '@/state/atoms'
import { todayAtom } from '@/state/today'
import { features, makeColumns, matchesQuery } from './columns'
import { ItemRow } from './ItemRow'
import { SearchBox } from './SearchBox'

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const

export function ItemsTable() {
  const data = useAtomValue(itemListAtom)
  const today = useAtomValue(todayAtom)
  const columns = useMemo(() => makeColumns(new Date(today)), [today])
  const stale = useAtomValue(connectionStatusAtom) === 'disconnected'

  // TanStack only decides order and visibility. It re-runs on every price change, but rows are memoized
  // by id, so this re-render does not reach the cells.
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (item) => item.id,
    globalFilterFn: matchesQuery,
    getColumnCanGlobalFilter: () => true,
  })

  // A stable callback, so the search box's debounce effect does not restart on every price update.
  const onSearch = useCallback((query: string) => table.setGlobalFilter(query), [table])

  if (data.length === 0) {
    return <NonIdealState title="Waiting for data…" description="Items appear as their prices arrive." />
  }
  const rows = table.getRowModel().rows
  return (
    <>
      <SearchBox onSearch={onSearch} />
      {/* A stale price must never look live: dim the whole table while disconnected. */}
      <HTMLTable compact striped className={stale ? 'items stale' : 'items'}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted()
                return (
                  <th key={header.id} aria-sort={sorted ? ARIA_SORT[sorted] : undefined}>
                    <button type="button" className="sort-button" onClick={header.column.getToggleSortingHandler()}>
                      <table.FlexRender header={header} />
                      {sorted === 'asc' ? ' ▲' : sorted === 'desc' ? ' ▼' : ''}
                    </button>
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((row) => (
            <ItemRow key={row.id} id={row.id} />
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length}>No items match the filter.</td>
            </tr>
          )}
        </tbody>
      </HTMLTable>
    </>
  )
}
