import { describe, expect, it } from 'vitest'
import { addItemDetails, applyPriceUpdate, emptyItemsState, type ItemsState } from './items'
import type { ItemDetails } from './types'

const t1 = new Date(2026, 11, 11, 12, 0, 0)
const t2 = new Date(2026, 11, 11, 12, 0, 1)
const t3 = new Date(2026, 11, 11, 12, 0, 2)

const details = (id: string): ItemDetails => ({
  id,
  name: `Item ${id}`,
  type: 'food',
  cuisineCountry: 'CZE',
  createdAt: new Date(2026, 11, 11, 8, 0),
  isVegetarian: false,
  isVegan: false,
  isAlcoholic: false,
})

/** A state with item-1 in the table at 100 CZK, updated at t1. */
const withItem1 = (): ItemsState =>
  addItemDetails(applyPriceUpdate(emptyItemsState, { id: 'item-1', price: 100, currency: 'CZK' }, t1), [
    details('item-1'),
  ])

describe('applyPriceUpdate', () => {
  it('updates the price and Last update of a known item', () => {
    const state = applyPriceUpdate(withItem1(), { id: 'item-1', price: 120.5, currency: 'EUR' }, t2)
    expect(state.items.get('item-1')).toMatchObject({ price: 120.5, currency: 'EUR', updatedAt: t2 })
    expect(state.pending.size).toBe(0)
  })

  it('moves Last update even when the same price arrives again', () => {
    const state = applyPriceUpdate(withItem1(), { id: 'item-1', price: 100, currency: 'CZK' }, t2)
    expect(state.items.get('item-1')?.updatedAt).toBe(t2)
  })

  it('keeps only the latest price of an unknown item', () => {
    let state = emptyItemsState
    state = applyPriceUpdate(state, { id: 'item-2', price: 1, currency: 'CZK' }, t1)
    state = applyPriceUpdate(state, { id: 'item-2', price: 2, currency: 'CZK' }, t2)
    state = applyPriceUpdate(state, { id: 'item-2', price: 3, currency: 'EUR' }, t3)
    expect(state.pending.get('item-2')).toEqual({ price: 3, currency: 'EUR', receivedAt: t3 })
    expect(state.items.size).toBe(0)
  })

  it('keeps unchanged items as the same object', () => {
    const before = addItemDetails(applyPriceUpdate(withItem1(), { id: 'item-2', price: 5, currency: 'CZK' }, t1), [
      details('item-2'),
    ])
    const after = applyPriceUpdate(before, { id: 'item-1', price: 999, currency: 'CZK' }, t2)
    expect(after.items.get('item-2')).toBe(before.items.get('item-2'))
  })

  it('does not mutate the previous state', () => {
    const before = withItem1()
    applyPriceUpdate(before, { id: 'item-1', price: 999, currency: 'CZK' }, t2)
    applyPriceUpdate(before, { id: 'item-9', price: 1, currency: 'CZK' }, t2)
    expect(before.items.get('item-1')?.price).toBe(100)
    expect(before.pending.size).toBe(0)
  })
})

describe('addItemDetails', () => {
  it('adds an item with its latest pending price and removes it from pending', () => {
    let state = applyPriceUpdate(emptyItemsState, { id: 'item-1', price: 100, currency: 'CZK' }, t1)
    state = applyPriceUpdate(state, { id: 'item-1', price: 110, currency: 'CZK' }, t2)
    state = addItemDetails(state, [details('item-1')])
    expect(state.items.get('item-1')).toEqual({ ...details('item-1'), price: 110, currency: 'CZK', updatedAt: t2 })
    expect(state.pending.size).toBe(0)
  })

  it('skips details without a pending price', () => {
    const state = addItemDetails(emptyItemsState, [details('item-1')])
    expect(state.items.size).toBe(0)
  })

  it('does not overwrite an item already in the table', () => {
    const before = applyPriceUpdate(withItem1(), { id: 'item-1', price: 120, currency: 'CZK' }, t2)
    const after = addItemDetails(before, [{ ...details('item-1'), name: 'Duplicate' }])
    expect(after.items.get('item-1')).toBe(before.items.get('item-1'))
  })

  it('does not mutate the previous state', () => {
    const before = applyPriceUpdate(emptyItemsState, { id: 'item-1', price: 100, currency: 'CZK' }, t1)
    addItemDetails(before, [details('item-1')])
    expect(before.items.size).toBe(0)
    expect(before.pending.size).toBe(1)
  })
})
