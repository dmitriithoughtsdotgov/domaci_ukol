import { createStore } from 'jotai'
import { expect, it, vi } from 'vitest'
import { addItemDetails, applyPriceUpdate, emptyItemsState } from '@/core/items'
import type { ItemDetails } from '@/core/types'
import { idsAtom, itemAtomFamily, publishItems } from './atoms'

const now = new Date('2026-01-01T12:00:00Z')
const details = (id: string): ItemDetails => ({
  id,
  name: id,
  type: 'food',
  cuisineCountry: 'ITA',
  createdAt: now,
  isVegetarian: false,
  isVegan: false,
  isAlcoholic: false,
})

it('notifies only the atom of the item that changed', () => {
  const store = createStore()
  let state = applyPriceUpdate(emptyItemsState, { id: 'a', price: 1, currency: 'CZK' }, now)
  state = applyPriceUpdate(state, { id: 'b', price: 2, currency: 'CZK' }, now)
  state = addItemDetails(state, [details('a'), details('b')])
  publishItems(store, state)
  expect(store.get(idsAtom)).toEqual(['a', 'b'])

  const onA = vi.fn<() => void>()
  const onB = vi.fn<() => void>()
  const onIds = vi.fn<() => void>()
  store.sub(itemAtomFamily('a'), onA)
  store.sub(itemAtomFamily('b'), onB)
  store.sub(idsAtom, onIds)

  publishItems(store, applyPriceUpdate(state, { id: 'b', price: 3, currency: 'CZK' }, now))
  expect(onA).not.toHaveBeenCalled()
  expect(onB).toHaveBeenCalledOnce()
  expect(onIds).not.toHaveBeenCalled()
  expect(store.get(itemAtomFamily('b'))?.price).toBe(3)
})
