import { describe, expect, it } from 'vitest'
import { cuisineFlag } from './flag'

describe('cuisineFlag', () => {
  it.each([
    ['CZE', '🇨🇿'],
    ['USA', '🇺🇸'],
    ['UKR', '🇺🇦'],
    ['GBR', '🇬🇧'],
    ['ENG', '🇬🇧'],
  ])('%s → %s', (code, flag) => {
    expect(cuisineFlag(code)).toBe(flag)
  })

  it.each(['XYZ', 'toString', 'constructor', '__proto__'])('returns unknown code %s unchanged', (code) => {
    expect(cuisineFlag(code)).toBe(code)
  })
})
