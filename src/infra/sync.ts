import { Clock, Effect, Fiber, Queue, Ref, Stream } from 'effect'
import { addItemDetails, applyPriceUpdate, emptyItemsState, type ItemsState } from '@/core/items'
import {
  emptySchedulerState,
  enqueue,
  nextRequest,
  onBadRequest,
  onFailure,
  onSuccess,
  type SchedulerState,
} from '@/core/scheduler'
import { fetchItems, type ItemsResponse } from './http'
import { priceEvents } from './websocket'

/** How the sync engine reports to the app. The infra layer knows nothing about Jotai or React. */
export interface SyncHandlers {
  /** Called after every change. Unchanged items keep the same object, so the receiver can skip them. */
  readonly onItems: (state: ItemsState) => void
  readonly onConnection: (status: 'connected' | 'disconnected') => void
  readonly onDropped: (count: number) => void
}

function settle(state: SchedulerState, response: ItemsResponse): SchedulerState {
  if (response.kind === 'ok')
    return onSuccess(
      state,
      response.items.map((item) => item.id),
    )
  if (response.kind === 'badRequest') return onBadRequest(state)
  return onFailure(state)
}

function program(baseUrl: string, handlers: SyncHandlers) {
  return Effect.gen(function* () {
    const items = yield* Ref.make<ItemsState>(emptyItemsState)
    const scheduler = yield* Ref.make<SchedulerState>(emptySchedulerState)
    // Wakes the fetch loop when new ids arrive. Capacity 1: many wake-ups while it is busy count as one.
    const wakeUp = yield* Queue.sliding<void>(1)

    const wsUrl = new URL(baseUrl)
    wsUrl.protocol = wsUrl.protocol === 'https:' ? 'wss:' : 'ws:'

    const prices = Stream.runForEach(
      priceEvents(wsUrl.href, () => handlers.onConnection('disconnected')),
      (event) =>
        Effect.gen(function* () {
          if (event.kind === 'open') {
            handlers.onConnection('connected')
            return
          }
          const now = new Date(yield* Clock.currentTimeMillis)
          const next = yield* Ref.updateAndGet(items, (state) =>
            event.updates.reduce((acc, update) => applyPriceUpdate(acc, update, now), state),
          )
          handlers.onItems(next)
          const unknownIds = event.updates.map((u) => u.id).filter((id) => !next.items.has(id))
          if (unknownIds.length > 0) {
            yield* Ref.update(scheduler, (state) =>
              unknownIds.reduce((acc, id) => enqueue(acc, id, now.getTime()), state),
            )
            yield* Queue.offer(wakeUp, undefined)
          }
        }),
    )

    // One loop, so at most one request is ever in flight.
    const fetches = Effect.gen(function* () {
      while (true) {
        const now = yield* Clock.currentTimeMillis
        // Decide and claim the batch in one atomic step: the price loop may enqueue ids at any yield point,
        // and a separate get + set would overwrite them.
        const decision = yield* Ref.modify(scheduler, (state) => {
          const next = nextRequest(state, now)
          return [next, next.kind === 'send' ? next.state : state] as const
        })
        if (decision.kind === 'idle') {
          yield* Queue.take(wakeUp)
          continue
        }
        if (decision.kind === 'wait') {
          yield* Effect.sleep(decision.ms)
          continue
        }
        // lastRequestAt is already stored (above), so the 5 s throttle holds even if the request fails.
        const response = yield* fetchItems(baseUrl, decision.ids)
        if (response.kind === 'ok') {
          handlers.onItems(yield* Ref.updateAndGet(items, (state) => addItemDetails(state, response.items)))
        }
        const after = yield* Ref.updateAndGet(scheduler, (state) => settle(state, response))
        handlers.onDropped(after.dropped.size)
      }
    })

    // Run both loops side by side until the program is interrupted.
    yield* Effect.all([prices, fetches], { concurrency: 'unbounded', discard: true })
  })
}

/** Starts syncing with the data server. Returns a function that stops it and closes the socket. */
export function startSync(baseUrl: string, handlers: SyncHandlers): () => void {
  const fiber = Effect.runFork(program(baseUrl, handlers))
  return () => {
    Effect.runFork(Fiber.interrupt(fiber))
  }
}
