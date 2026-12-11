// Decides which unknown item ids to fetch over HTTP and when. Pure: no timers, no I/O.
// The network layer asks `nextRequest` what to do and reports each response back.

export const REQUEST_INTERVAL_MS = 5000
export const MAX_BATCH_SIZE = 100
export const MAX_ATTEMPTS = 3
/** A dropped id may be tried again after this long, in case the server learns it later. */
export const DROPPED_RETRY_MS = 5 * 60_000

export interface SchedulerState {
  readonly queue: readonly string[]
  /** Halves of batches that got a 400. Kept apart so a bad id never poisons new ids. */
  readonly suspect: readonly (readonly string[])[]
  /** The batch being requested right now; `fromSuspect` says where to put it back on failure. */
  readonly inFlight: { readonly ids: readonly string[]; readonly fromSuspect: boolean } | null
  /** When the last request was sent (ms). Failed requests count too. */
  readonly lastRequestAt: number | null
  /** When both lists wait, take turns, so new items wait at most one extra interval. */
  readonly suspectTurn: boolean
  /** How many 200 responses an id was missing from. */
  readonly attempts: ReadonlyMap<string, number>
  /** Ids given up on (the bad id of a 400, or missing from MAX_ATTEMPTS responses) → when (ms). */
  readonly dropped: ReadonlyMap<string, number>
}

export const emptySchedulerState: SchedulerState = {
  queue: [],
  suspect: [],
  inFlight: null,
  lastRequestAt: null,
  suspectTurn: false,
  attempts: new Map(),
  dropped: new Map(),
}

export type Decision =
  | { readonly kind: 'send'; readonly ids: readonly string[]; readonly state: SchedulerState }
  | { readonly kind: 'wait'; readonly ms: number }
  | { readonly kind: 'idle' }

/**
 * A price arrived for an item we don't have: queue its id unless the scheduler already tracks it.
 * A dropped id is ignored for DROPPED_RETRY_MS, so it cannot poison every new batch, then gets another try.
 */
export function enqueue(state: SchedulerState, id: string, now: number): SchedulerState {
  const droppedAt = state.dropped.get(id)
  const known =
    (droppedAt !== undefined && now - droppedAt < DROPPED_RETRY_MS) ||
    state.queue.includes(id) ||
    state.inFlight?.ids.includes(id) === true ||
    state.suspect.some((batch) => batch.includes(id))
  if (known) return state
  const queued = { ...state, queue: [...state.queue, id] }
  if (droppedAt === undefined) return queued
  const dropped = new Map(state.dropped)
  dropped.delete(id)
  return { ...queued, dropped }
}

export function nextRequest(state: SchedulerState, now: number): Decision {
  if (state.inFlight !== null) return { kind: 'idle' }
  if (state.queue.length === 0 && state.suspect.length === 0) return { kind: 'idle' }

  if (state.lastRequestAt !== null) {
    const waited = now - state.lastRequestAt
    if (waited < REQUEST_INTERVAL_MS) return { kind: 'wait', ms: REQUEST_INTERVAL_MS - waited }
  }

  const [firstSuspect, ...restSuspect] = state.suspect
  const fromSuspect = firstSuspect !== undefined && (state.suspectTurn || state.queue.length === 0)
  if (fromSuspect) {
    return {
      kind: 'send',
      ids: firstSuspect,
      state: {
        ...state,
        suspect: restSuspect,
        inFlight: { ids: firstSuspect, fromSuspect: true },
        lastRequestAt: now,
        suspectTurn: false,
      },
    }
  }
  const ids = state.queue.slice(0, MAX_BATCH_SIZE)
  return {
    kind: 'send',
    ids,
    state: {
      ...state,
      queue: state.queue.slice(MAX_BATCH_SIZE),
      inFlight: { ids, fromSuspect: false },
      lastRequestAt: now,
      suspectTurn: true,
    },
  }
}

/** The ban starts when the request was sent; lastRequestAt is always set while a batch is in flight. */
const requestSentAt = (state: SchedulerState) => state.lastRequestAt ?? 0

/** 200: ids missing from the response are retried, up to MAX_ATTEMPTS times. */
export function onSuccess(state: SchedulerState, receivedIds: readonly string[]): SchedulerState {
  if (state.inFlight === null) return state
  const received = new Set(receivedIds)
  const attempts = new Map(state.attempts)
  const dropped = new Map(state.dropped)
  const retry: string[] = []
  for (const id of state.inFlight.ids) {
    if (received.has(id)) {
      attempts.delete(id)
      continue
    }
    const count = (attempts.get(id) ?? 0) + 1
    if (count >= MAX_ATTEMPTS) {
      attempts.delete(id)
      dropped.set(id, requestSentAt(state))
    } else {
      attempts.set(id, count)
      retry.push(id)
    }
  }
  return { ...state, inFlight: null, queue: [...state.queue, ...retry], attempts, dropped }
}

/** 400: some id in the batch is invalid. Split the batch until the bad id is alone, then drop it. */
export function onBadRequest(state: SchedulerState): SchedulerState {
  if (state.inFlight === null) return state
  const { ids } = state.inFlight
  if (ids.length === 1) {
    const dropped = new Map(state.dropped)
    for (const id of ids) dropped.set(id, requestSentAt(state))
    return { ...state, inFlight: null, dropped }
  }
  const middle = Math.ceil(ids.length / 2)
  return { ...state, inFlight: null, suspect: [...state.suspect, ids.slice(0, middle), ids.slice(middle)] }
}

/** Network error, timeout or 5xx: not the ids' fault, so put the batch back without counting an attempt. */
export function onFailure(state: SchedulerState): SchedulerState {
  if (state.inFlight === null) return state
  const { ids, fromSuspect } = state.inFlight
  return fromSuspect
    ? { ...state, inFlight: null, suspect: [ids, ...state.suspect] }
    : { ...state, inFlight: null, queue: [...ids, ...state.queue] }
}
