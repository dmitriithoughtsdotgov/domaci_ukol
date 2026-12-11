import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ItemsState } from '@/core/items'
import { FakeSocket, fakeSocket } from './fake-socket'
import { startSync } from './sync'

// The server answers with details for every requested id.
const fetchMock = vi.fn<typeof fetch>((input) => {
  if (!(input instanceof URL)) throw new Error('expected a URL')
  const ids = input.searchParams.getAll('id')
  return Promise.resolve(
    Response.json(
      ids.map((id) => ({ id, name: id, type: 'food', cuisineCountry: 'ITA', createdAt: '2026-01-01T00:00:00Z' })),
    ),
  )
})

beforeEach(() => {
  // Fake only the clock and sleeps; Effect and fetch still need real setImmediate to make progress.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  FakeSocket.instances = []
  vi.stubGlobal('WebSocket', FakeSocket)
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('adds unknown items with their socket price and fetches at most once per 5 s', async () => {
  let latest: ItemsState | undefined
  const onConnection = vi.fn<(status: 'connected' | 'disconnected') => void>()
  const stop = startSync('http://test', {
    onItems: (state) => (latest = state),
    onConnection,
    onDropped: () => {},
  })
  await vi.waitFor(() => expect(fakeSocket(0).url).toBe('ws://test/'))

  fakeSocket(0).emit('open')
  fakeSocket(0).emit('message', { data: '[["item-1", 12, "CZK"]]' })
  await vi.waitFor(() =>
    expect(latest?.items.get('item-1')).toMatchObject({ name: 'item-1', price: 12, currency: 'CZK' }),
  )
  expect(onConnection).toHaveBeenLastCalledWith('connected')
  expect(fetchMock).toHaveBeenCalledOnce()

  // A second unknown id must wait for the 5 s window.
  fakeSocket(0).emit('message', { data: '[["item-2", 5, "CZK"]]' })
  await vi.advanceTimersByTimeAsync(4_900)
  expect(fetchMock).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(100)
  await vi.waitFor(() => expect(latest?.items.has('item-2')).toBe(true))
  expect(fetchMock).toHaveBeenCalledTimes(2)

  stop()
  await vi.waitFor(() => expect(fakeSocket(0).closed).toBe(true))
})
