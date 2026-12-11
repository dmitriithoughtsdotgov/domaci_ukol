import { Effect } from 'effect'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchItems } from './http'

const item = {
  id: 'item-1',
  name: 'Pizza',
  type: 'food',
  cuisineCountry: 'ITA',
  createdAt: '2026-01-01T00:00:00.000Z',
}

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const run = (ids: string[] = ['item-1']) => Effect.runPromise(fetchItems('http://localhost:3000', ids))

describe('fetchItems', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sends every id as a repeated query parameter', async () => {
    const fetchMock = stubFetch(Response.json([]))
    await run(['item-1', 'item-2'])
    expect(fetchMock.mock.calls[0]?.[0]).toEqual(new URL('http://localhost:3000/items?id=item-1&id=item-2'))
  })

  it('decodes a 200 response and drops invalid items', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    stubFetch(Response.json([item, { id: 'item-2' }]))
    const result = await run()
    expect(result.kind).toBe('ok')
    expect(result.kind === 'ok' && result.items.map((i) => i.id)).toEqual(['item-1'])
    expect(warn).toHaveBeenCalledOnce()
  })

  it('reports a 400 as badRequest', async () => {
    stubFetch(new Response('<html>Bad</html>', { status: 400, headers: { 'content-type': 'text/html' } }))
    expect(await run()).toEqual({ kind: 'badRequest' })
  })

  it.each([
    ['a 500 with an HTML body', new Response('<html>Oops</html>', { status: 500 })],
    ['a 200 that is not JSON', new Response('<html>Hi</html>', { headers: { 'content-type': 'text/html' } })],
    ['a network error', new TypeError('Failed to fetch')],
  ])('reports %s as failure', async (_, response) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    stubFetch(response)
    expect(await run()).toEqual({ kind: 'failure' })
  })
})
