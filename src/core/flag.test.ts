import { describe, expect, it } from 'vitest'
import { cuisineFlag, cuisineLabel } from './flag'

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

describe('cuisineLabel', () => {
  it.each([
    ['CHN', 'China (CHN)'],
    ['USA', 'United States (USA)'],
    ['ENG', 'England (ENG)'],
    ['XYZ', 'XYZ'],
  ])('%s → %s', (code, label) => {
    expect(cuisineLabel(code)).toBe(label)
  })
})
