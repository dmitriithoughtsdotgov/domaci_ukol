import { describe, expect, it } from 'vitest'
import { decodeItems, decodePriceMessage } from './schema'

describe('decodePriceMessage', () => {
  it('decodes an array of tuples', () => {
    expect(decodePriceMessage('[["item-1", 160.32, "CZK"], ["item-2", 9.9412, "EUR"]]')).toEqual({
      valid: [
        { id: 'item-1', price: 160.32, currency: 'CZK' },
        { id: 'item-2', price: 9.9412, currency: 'EUR' },
      ],
      invalid: [],
    })
  })

  it('decodes a single tuple', () => {
    expect(decodePriceMessage('["item-1", 12, "CZK"]').valid).toEqual([{ id: 'item-1', price: 12, currency: 'CZK' }])
  })

  it('accepts an empty message', () => {
    expect(decodePriceMessage('[]')).toEqual({ valid: [], invalid: [] })
  })

  it('keeps the good tuples when some are bad', () => {
    const bad = [
      ['item-2', '12', 'CZK'], // price as a string
      ['item-3', 12, 'USD'], // unknown currency
      ['', 12, 'CZK'], // empty id
      ['item-4', 12], // missing currency
      null,
      'item-5',
    ]
    const { valid, invalid } = decodePriceMessage(JSON.stringify([['item-1', 12, 'CZK'], ...bad]))
    expect(valid).toEqual([{ id: 'item-1', price: 12, currency: 'CZK' }])
    expect(invalid).toEqual(bad)
  })

  it('keeps a good tuple after a garbage first element', () => {
    expect(decodePriceMessage('["garbage", ["item-1", 12, "CZK"]]')).toEqual({
      valid: [{ id: 'item-1', price: 12, currency: 'CZK' }],
      invalid: ['garbage'],
    })
  })

  it('rejects an infinite price', () => {
    // JSON can't write Infinity, but JSON.parse turns 1e999 into it.
    expect(decodePriceMessage('[["item-1", 1e999, "CZK"]]').valid).toEqual([])
  })

  it.each(['not json', '{"id": "item-1"}', '42', 'null', '"text"'])('rejects %s without throwing', (text) => {
    const { valid, invalid } = decodePriceMessage(text)
    expect(valid).toEqual([])
    expect(invalid).toHaveLength(1)
  })
})

describe('decodeItems', () => {
  const item = {
    id: 'item-10',
    name: 'Pavlova',
    description: 'Meringue-based dessert.',
    type: 'food',
    cuisineCountry: 'AUS',
    createdAt: '2026-12-11T07:57:22.677Z',
    isVegetarian: true,
  }

  it('decodes an item, drops unused fields and defaults missing flags to false', () => {
    expect(decodeItems([item])).toEqual({
      valid: [
        {
          id: 'item-10',
          name: 'Pavlova',
          type: 'food',
          cuisineCountry: 'AUS',
          createdAt: new Date('2026-12-11T07:57:22.677Z'),
          isVegetarian: true,
          isVegan: false,
          isAlcoholic: false,
        },
      ],
      invalid: [],
    })
  })

  it('keeps the good items when some are bad', () => {
    const bad = [
      { ...item, id: 'item-11', createdAt: 'yesterday' },
      { ...item, id: 'item-12', type: 'dessert' },
      { ...item, id: 'item-13', name: undefined },
      { ...item, id: 'item-14', isVegan: 'yes' },
    ]
    const { valid, invalid } = decodeItems([item, ...bad])
    expect(valid.map((i) => i.id)).toEqual(['item-10'])
    expect(invalid).toEqual(bad)
  })

  it('rejects a body that is not an array', () => {
    expect(decodeItems({ error: 'oops' })).toEqual({ valid: [], invalid: [{ error: 'oops' }] })
  })
})
