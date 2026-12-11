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

  it('returns an unknown code unchanged', () => {
    expect(cuisineFlag('XYZ')).toBe('XYZ')
  })
})
