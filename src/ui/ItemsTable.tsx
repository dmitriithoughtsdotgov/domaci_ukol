import { HTMLTable, NonIdealState } from '@blueprintjs/core'
import { useAtomValue } from 'jotai'
import { connectionStatusAtom, idsAtom } from '@/state/atoms'
import { ItemRow } from './ItemRow'

const COLUMNS = ['Name', 'Type', 'Cuisine', 'Tags', 'Price', 'Created', 'Last update']

export function ItemsTable() {
  const ids = useAtomValue(idsAtom)
  const stale = useAtomValue(connectionStatusAtom) === 'disconnected'

  if (ids.length === 0) {
    return <NonIdealState title="Waiting for data…" description="Items appear as their prices arrive." />
  }
  return (
    // A stale price must never look live: dim the whole table while disconnected.
    <HTMLTable compact striped className={stale ? 'items stale' : 'items'} aria-busy={stale}>
      <thead>
        <tr>
          {COLUMNS.map((name) => (
            <th key={name}>{name}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ids.map((id) => (
          <ItemRow key={id} id={id} />
        ))}
      </tbody>
    </HTMLTable>
  )
}
