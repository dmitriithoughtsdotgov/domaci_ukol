import { atom, type createStore } from 'jotai'
import { atomFamily } from 'jotai-family'
import type { ItemsState } from '@/core/items'
import type { PricedItem } from '@/core/types'

type Store = ReturnType<typeof createStore>

/** One atom per item, so a price change re-renders only that item's row. */
export const itemAtomFamily = atomFamily((_id: string) => atom<PricedItem | undefined>(undefined))

/** Ids of the items in the table, in arrival order. Changes only when an item is added. */
export const idsAtom = atom<readonly string[]>([])

/** All items in arrival order: the table's data. A new array whenever any item changes. */
export const itemListAtom = atom((get) =>
  get(idsAtom).flatMap((id) => {
    const item = get(itemAtomFamily(id))
    return item === undefined ? [] : [item]
  }),
)

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected'
export const connectionStatusAtom = atom<ConnectionStatus>('connecting')

/** Ids the server could not give us (bad id or never returned), shown in the status bar. */
export const droppedCountAtom = atom(0)

/** Copies a new items state into the atoms. Jotai skips a set with the same object, so unchanged rows stay quiet. */
export function publishItems(store: Store, state: ItemsState): void {
  for (const [id, item] of state.items) store.set(itemAtomFamily(id), item)
  // Items are only ever added, so a different size means new ids.
  if (state.items.size !== store.get(idsAtom).length) store.set(idsAtom, [...state.items.keys()])
}
