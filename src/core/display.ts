import type { Currency, ItemDetails } from './types'

// Labels shared by the cells and the filter, so the filter matches exactly what the user sees.

export const typeLabel = (type: ItemDetails['type']): string => (type === 'food' ? 'Food' : 'Drink')

export function tagLabels(item: Pick<ItemDetails, 'isVegetarian' | 'isVegan' | 'isAlcoholic'>): string[] {
  const labels: string[] = []
  if (item.isVegetarian) labels.push('Vegetarian')
  if (item.isVegan) labels.push('Vegan')
  if (item.isAlcoholic) labels.push('Alcoholic')
  return labels
}

/** Currency first, then amount: there is no exchange rate, so CZK and EUR amounts are never compared. */
export function comparePrice(
  a: { price: number; currency: Currency },
  b: { price: number; currency: Currency },
): number {
  return a.currency.localeCompare(b.currency) || a.price - b.price
}

// Intl puts a no-break space in "1 234 Kč"; the user types a normal one.
const normalize = (text: string) => text.replaceAll('\u00A0', ' ').toLowerCase()

/** Case-insensitive "contains", treating a no-break space as a space. */
export const matchesText = (text: string, query: string): boolean => normalize(text).includes(normalize(query))
