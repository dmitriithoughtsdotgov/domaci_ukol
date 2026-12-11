import { describe, expect, it } from 'vitest'
import { comparePrice, matchesText, tagLabels } from './display'
import { formatPrice } from './format'

describe('comparePrice', () => {
  it('orders by currency first, then by amount', () => {
    const prices = [
      { price: 5, currency: 'EUR' as const },
      { price: 100, currency: 'CZK' as const },
      { price: 2, currency: 'CZK' as const },
    ]
    expect(prices.toSorted(comparePrice)).toEqual([
      { price: 2, currency: 'CZK' },
      { price: 100, currency: 'CZK' },
      { price: 5, currency: 'EUR' },
    ])
  })
})

describe('matchesText', () => {
  it('is case-insensitive', () => {
    expect(matchesText('Vegan', 'VEG')).toBe(true)
  })

  it('matches a formatted price typed with a normal space', () => {
    expect(matchesText(formatPrice(1234, 'CZK'), '1 234 kč')).toBe(true)
  })

  it('rejects text that is not there', () => {
    expect(matchesText('Food', 'drink')).toBe(false)
  })
})

it('tagLabels lists every flag that is set', () => {
  expect(tagLabels({ isVegetarian: true, isVegan: true, isAlcoholic: false })).toEqual(['Vegetarian', 'Vegan'])
})
