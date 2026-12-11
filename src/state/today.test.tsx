// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { createStore, Provider } from 'jotai'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { todayAtom, useMidnightRollover } from './today'

afterEach(() => {
  vi.useRealTimers()
})

it('moves to the next day at every local midnight', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59))
  const store = createStore()
  store.set(todayAtom, new Date(2026, 11, 31).getTime())
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>
  renderHook(() => useMidnightRollover(), { wrapper })

  act(() => {
    vi.advanceTimersByTime(999)
  })
  expect(store.get(todayAtom)).toBe(new Date(2026, 11, 31).getTime())

  act(() => {
    vi.advanceTimersByTime(1)
  })
  expect(store.get(todayAtom)).toBe(new Date(2027, 0, 1).getTime())

  // The timer re-arms itself for the following midnight.
  act(() => {
    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
  })
  expect(store.get(todayAtom)).toBe(new Date(2027, 0, 2).getTime())
})
