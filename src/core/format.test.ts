import { describe, expect, it } from 'vitest'
import { formatCreatedAt, formatPrice, formatUpdatedAt } from './format'

const NBSP = ' '

describe('formatPrice', () => {
  it.each([
    [12, 'CZK', '12 Kč'],
    [4.2, 'EUR', '4,2 €'],
    [0.69, 'CZK', '0,69 Kč'],
    [56.123, 'CZK', '56,12 Kč'],
    [1234, 'CZK', '1 234 Kč'],
    [9876543.2, 'EUR', '9 876 543,2 €'],
    [2.0300000000000002, 'CZK', '2,03 Kč'],
  ] as const)('%s %s → %s', (price, currency, expected) => {
    // Intl separates thousands and the currency sign with a no-break space.
    expect(formatPrice(price, currency)).toBe(expected.replaceAll(' ', NBSP))
  })
})

describe('date formatting', () => {
  const now = new Date(2026, 11, 31, 23, 59, 59) // local time

  it('today → time', () => {
    const date = new Date(2026, 11, 31, 9, 5, 7)
    expect(formatCreatedAt(date, now)).toBe('09:05')
    expect(formatUpdatedAt(date, now)).toBe('09:05:07')
  })

  it('earlier this year → day and month', () => {
    const date = new Date(2026, 0, 1, 12, 0)
    expect(formatCreatedAt(date, now)).toBe('1. 1.')
    expect(formatUpdatedAt(date, now)).toBe('1. 1.')
  })

  it('same day of month in another month is not today', () => {
    expect(formatCreatedAt(new Date(2026, 10, 30, 12), new Date(2026, 11, 30, 12))).toBe('30. 11.')
  })

  it('other year → full date', () => {
    const date = new Date(2000, 11, 31, 23, 59)
    expect(formatCreatedAt(date, now)).toBe('31. 12. 2000')
    expect(formatUpdatedAt(date, now)).toBe('31. 12. 2000')
  })

  it('same day and month of another year → full date', () => {
    expect(formatCreatedAt(new Date(2025, 11, 31, 12), now)).toBe('31. 12. 2025')
  })
})
