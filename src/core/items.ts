import type { Currency, ItemDetails, PriceUpdate, PricedItem } from './types'

export interface PendingPrice {
  readonly price: number
  readonly currency: Currency
  readonly receivedAt: Date
}

/**
 * Everything we know about items. Never mutated: every change returns a new state,
 * and items that did not change keep the same object, so the UI can skip them.
 */
export interface ItemsState {
  readonly items: ReadonlyMap<string, PricedItem>
  readonly pending: ReadonlyMap<string, PendingPrice>
}

export const emptyItemsState: ItemsState = { items: new Map(), pending: new Map() }

export function applyPriceUpdate(state: ItemsState, { id, price, currency }: PriceUpdate, now: Date): ItemsState {
  const item = state.items.get(id)
  if (item !== undefined) {
    // Last update moves even when the price is the same: every message is an update event.
    return {
      items: new Map(state.items).set(id, { ...item, price, currency, updatedAt: now }),
      pending: state.pending,
    }
  }
  return {
    items: state.items,
    pending: new Map(state.pending).set(id, { price, currency, receivedAt: now }),
  }
}

export function addItemDetails(state: ItemsState, details: readonly ItemDetails[]): ItemsState {
  const items = new Map(state.items)
  const pending = new Map(state.pending)
  for (const detail of details) {
    const latest = pending.get(detail.id)
    if (latest === undefined) continue // without a price the row can't be shown
    items.set(detail.id, { ...detail, price: latest.price, currency: latest.currency, updatedAt: latest.receivedAt })
    pending.delete(detail.id)
  }
  return { items, pending }
}
