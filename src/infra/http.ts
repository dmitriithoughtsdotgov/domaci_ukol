import { Effect } from 'effect'
import type { ItemDetails } from '@/core/types'
import { decodeItems } from './schema'

const REQUEST_TIMEOUT = '10 seconds'

export type ItemsResponse =
  | { readonly kind: 'ok'; readonly items: ItemDetails[] }
  | { readonly kind: 'badRequest' } // some id is unknown: the whole batch is rejected
  | { readonly kind: 'failure' } // network error, timeout, 5xx, or a body that is not JSON

/** `GET /items?id=a&id=b`. Never fails: every outcome is a value the scheduler handles. */
export function fetchItems(baseUrl: string, ids: readonly string[]): Effect.Effect<ItemsResponse> {
  const url = new URL('/items', baseUrl)
  for (const id of ids) url.searchParams.append('id', id)

  return Effect.tryPromise(async (signal): Promise<ItemsResponse> => {
    // `signal` aborts the fetch when the effect is interrupted (timeout or unmount).
    const response = await fetch(url, { signal })
    if (response.status === 400) return { kind: 'badRequest' }
    // Error bodies are HTML: check before calling .json().
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Response is not JSON')

    const json: unknown = await response.json()
    const { valid, invalid } = decodeItems(json)
    if (invalid.length > 0) console.warn('Ignored invalid items', invalid)
    return { kind: 'ok', items: valid }
  }).pipe(
    Effect.timeout(REQUEST_TIMEOUT),
    Effect.catch((error) => {
      console.warn('GET /items failed', error)
      return Effect.succeed({ kind: 'failure' } as const)
    }),
  )
}
