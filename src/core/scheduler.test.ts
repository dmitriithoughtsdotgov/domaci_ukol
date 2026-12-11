import { describe, expect, it } from 'vitest'
import {
  emptySchedulerState,
  enqueue,
  DROPPED_RETRY_MS,
  MAX_ATTEMPTS,
  MAX_BATCH_SIZE,
  nextRequest,
  onBadRequest,
  onFailure,
  onSuccess,
  REQUEST_INTERVAL_MS,
  type SchedulerState,
} from './scheduler'

const ids = (count: number, from = 0) => Array.from({ length: count }, (_, i) => `item-${from + i}`)
const enqueueAll = (state: SchedulerState, list: readonly string[]) =>
  list.reduce((acc, id) => enqueue(acc, id, 0), state)

/** Sends the next batch and fails the test if the scheduler decides otherwise. */
function send(state: SchedulerState, now: number) {
  const decision = nextRequest(state, now)
  if (decision.kind !== 'send') throw new Error(`expected send, got ${JSON.stringify(decision)}`)
  return decision
}

describe('throttling', () => {
  it('sends the first batch at once', () => {
    expect(send(enqueueAll(emptySchedulerState, ['item-1']), 0).ids).toEqual(['item-1'])
  })

  it('waits until 5 s after the previous send, then sends', () => {
    const first = onSuccess(send(enqueue(emptySchedulerState, 'item-1', 0), 1000).state, ['item-1'])
    const state = enqueue(first, 'item-2', 0)
    expect(nextRequest(state, 1000 + 4999)).toEqual({ kind: 'wait', ms: 1 })
    expect(send(state, 1000 + REQUEST_INTERVAL_MS).ids).toEqual(['item-2'])
  })

  it('counts failed requests toward the limit', () => {
    const failed = onFailure(send(enqueue(emptySchedulerState, 'item-1', 0), 0).state)
    expect(nextRequest(failed, 100)).toEqual({ kind: 'wait', ms: REQUEST_INTERVAL_MS - 100 })
  })

  it('never has two requests in flight', () => {
    const inFlight = enqueue(send(enqueue(emptySchedulerState, 'item-1', 0), 0).state, 'item-2', 0)
    expect(nextRequest(inFlight, 60_000)).toEqual({ kind: 'idle' })
  })

  it('is idle with nothing to send', () => {
    expect(nextRequest(emptySchedulerState, 0)).toEqual({ kind: 'idle' })
  })
})

describe('batching', () => {
  it(`sends at most ${MAX_BATCH_SIZE} ids, the rest in the next batch`, () => {
    const all = ids(MAX_BATCH_SIZE + 20)
    const first = send(enqueueAll(emptySchedulerState, all), 0)
    expect(first.ids).toEqual(all.slice(0, MAX_BATCH_SIZE))
    expect(send(onSuccess(first.state, first.ids), REQUEST_INTERVAL_MS).ids).toEqual(all.slice(MAX_BATCH_SIZE))
  })

  it('does not queue an id twice, nor one that is in flight', () => {
    const queued = enqueueAll(emptySchedulerState, ['item-1', 'item-1'])
    expect(queued.queue).toEqual(['item-1'])
    const inFlight = send(queued, 0).state
    expect(enqueue(inFlight, 'item-1', 0).queue).toEqual([])
  })

  it('ids arriving during a request go to the next batch', () => {
    const { state } = send(enqueue(emptySchedulerState, 'item-1', 0), 0)
    const next = onSuccess(enqueue(state, 'item-2', 0), ['item-1'])
    expect(send(next, REQUEST_INTERVAL_MS).ids).toEqual(['item-2'])
  })
})

/** Plays requests until nothing is left; the server rejects any batch containing `bad`. */
function playUntilDone(start: SchedulerState, bad: string) {
  let state = start
  let now = 0
  const fetched: string[] = []
  for (let step = 0; step < 100; step++) {
    const decision = nextRequest(state, now)
    if (decision.kind === 'idle') return { state, fetched }
    if (decision.kind === 'wait') {
      now += decision.ms
      continue
    }
    const rejected = decision.ids.includes(bad)
    state = rejected ? onBadRequest(decision.state) : onSuccess(decision.state, decision.ids)
    if (!rejected) fetched.push(...decision.ids)
  }
  throw new Error('did not finish')
}

describe('400 Bad Request', () => {
  it('splits the batch until the bad id is alone, drops it and fetches all the others', () => {
    const all = ids(MAX_BATCH_SIZE)
    const { state, fetched } = playUntilDone(enqueueAll(emptySchedulerState, all), 'item-37')
    expect([...state.dropped.keys()]).toEqual(['item-37'])
    expect(new Set(fetched)).toEqual(new Set(all.filter((id) => id !== 'item-37')))
    expect(fetched).toHaveLength(all.length - 1) // each good id fetched exactly once
  })

  it('never mixes new ids into a suspect batch, and takes turns with them', () => {
    const rejected = onBadRequest(send(enqueueAll(emptySchedulerState, ['item-1', 'item-2', 'bad']), 0).state)
    const withNew = enqueue(rejected, 'item-new', 0)
    // The last batch came from the queue, so now it is a suspect half's turn...
    const first = send(withNew, REQUEST_INTERVAL_MS)
    expect(first.ids).toEqual(['item-1', 'item-2'])
    // ...then the new id's, alone: it never joins a suspect batch.
    const second = send(onSuccess(first.state, first.ids), 2 * REQUEST_INTERVAL_MS)
    expect(second.ids).toEqual(['item-new'])
  })

  it('ignores a dropped id when its price arrives again, until the retry delay has passed', () => {
    const dropped = onBadRequest(send(enqueue(emptySchedulerState, 'bad', 0), 1000).state)
    expect(enqueue(dropped, 'bad', 1000 + DROPPED_RETRY_MS - 1).queue).toEqual([])
    const retried = enqueue(dropped, 'bad', 1000 + DROPPED_RETRY_MS)
    expect(retried.queue).toEqual(['bad'])
    expect(retried.dropped.size).toBe(0)
  })
})

describe('ids missing from a 200 response', () => {
  it(`retries an id, then drops it after ${MAX_ATTEMPTS} misses`, () => {
    let state = enqueue(emptySchedulerState, 'ghost', 0)
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      state = onSuccess(send(state, attempt * REQUEST_INTERVAL_MS).state, [])
    }
    expect(state.dropped.has('ghost')).toBe(true)
    expect(nextRequest(state, 100 * REQUEST_INTERVAL_MS)).toEqual({ kind: 'idle' })
  })

  it('resets the counter once the id arrives', () => {
    let state = onSuccess(send(enqueue(emptySchedulerState, 'item-1', 0), 0).state, [])
    state = onSuccess(send(state, REQUEST_INTERVAL_MS).state, ['item-1'])
    expect(state.attempts.has('item-1')).toBe(false)
  })
})

describe('network failure', () => {
  it('puts the batch back at the front without counting an attempt', () => {
    const { state } = send(enqueue(emptySchedulerState, 'item-1', 0), 0)
    const failed = onFailure(enqueue(state, 'item-2', 0))
    expect(failed.queue).toEqual(['item-1', 'item-2'])
    expect(failed.attempts.size).toBe(0)
  })

  it('keeps a suspect batch apart from new ids', () => {
    const rejected = onBadRequest(send(enqueueAll(emptySchedulerState, ['item-1', 'bad']), 0).state)
    const half = send(rejected, REQUEST_INTERVAL_MS)
    const failed = onFailure(enqueue(half.state, 'item-new', 0))
    expect(failed.queue).toEqual(['item-new'])
    expect(failed.suspect).toContainEqual(half.ids)
  })

  it('drops nothing however long the server is down', () => {
    let state = enqueue(emptySchedulerState, 'item-1', 0)
    for (let i = 0; i < 20; i++) state = onFailure(send(state, i * REQUEST_INTERVAL_MS).state)
    expect(state.dropped.size).toBe(0)
    expect(state.queue).toEqual(['item-1'])
  })
})

it('does not mutate the previous state', () => {
  const before = enqueue(emptySchedulerState, 'item-1', 0)
  const snapshot = structuredClone(before)
  onFailure(send(before, 0).state)
  onBadRequest(send(before, 0).state)
  onSuccess(send(before, 0).state, [])
  expect(before).toEqual(snapshot)
})
