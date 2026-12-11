import { Cause, Data, Duration, Effect, Queue, Schedule, Stream } from 'effect'
import type { PriceUpdate } from '@/core/types'
import { decodePriceMessage } from './schema'

export type SocketEvent =
  | { readonly kind: 'open' } // connected; also resets the reconnect delay
  | { readonly kind: 'prices'; readonly updates: PriceUpdate[] }

class SocketClosed extends Data.TaggedError('SocketClosed')<{ readonly code: number }> {}

/** One connection: emits events until the socket closes, then fails with SocketClosed. */
function connect(url: string): Stream.Stream<SocketEvent, SocketClosed> {
  return Stream.callback<SocketEvent, SocketClosed>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const socket = new WebSocket(url)
        socket.addEventListener('open', () => Queue.offerUnsafe(queue, { kind: 'open' }))
        socket.addEventListener('message', (event: MessageEvent<unknown>) => {
          if (typeof event.data !== 'string') return console.warn('Ignored non-text message', event.data)
          const { valid, invalid } = decodePriceMessage(event.data)
          if (invalid.length > 0) console.warn('Ignored invalid price updates', invalid)
          if (valid.length > 0) Queue.offerUnsafe(queue, { kind: 'prices', updates: valid })
        })
        // A failed connect or a dropped one always ends in 'close' (after 'error', if any).
        socket.addEventListener('close', (event) =>
          Queue.failCauseUnsafe(queue, Cause.fail(new SocketClosed({ code: event.code }))),
        )
        return socket
      }),
      // Runs when the stream stops (unmount). The queue is already shut then, so the 'close' event is a no-op.
      (socket) => Effect.sync(() => socket.close()),
    ),
  )
}

const MAX_RECONNECT_DELAY = Duration.seconds(10)

// 0.5 s, 1 s, 2 s, … each ±jitter so many clients don't reconnect in lockstep, never more than 10 s.
const reconnectSchedule = Schedule.exponential('500 millis').pipe(
  Schedule.jittered,
  Schedule.modifyDelay(({ duration }) => Effect.succeed(Duration.min(duration, MAX_RECONNECT_DELAY))),
)

/**
 * Price events from the server, reconnecting forever. `onDisconnect` runs each time the socket closes,
 * so the UI can mark prices as stale until the next 'open'. The error stays in the type only because
 * `retry` keeps it; the schedule never ends, so the stream never fails.
 */
export function priceEvents(url: string, onDisconnect: () => void): Stream.Stream<SocketEvent, SocketClosed> {
  return connect(url).pipe(
    Stream.tapError((error) =>
      Effect.sync(() => {
        console.warn('WebSocket closed, reconnecting', error.code)
        onDisconnect()
      }),
    ),
    Stream.retry(reconnectSchedule),
  )
}
