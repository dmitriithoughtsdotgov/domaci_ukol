import { Effect, Fiber, Stream } from 'effect'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { priceEvents, type SocketEvent } from './websocket'

class FakeSocket extends EventTarget {
  static instances: FakeSocket[] = []
  closed = false
  constructor(readonly url: string) {
    super()
    FakeSocket.instances.push(this)
  }
  close() {
    this.closed = true
  }
  emit(type: string, props: object = {}) {
    this.dispatchEvent(Object.assign(new Event(type), props))
  }
}

const socket = (index: number) => {
  const s = FakeSocket.instances[index]
  if (!s) throw new Error(`no socket #${index}`)
  return s
}

beforeEach(() => {
  FakeSocket.instances = []
  vi.stubGlobal('WebSocket', FakeSocket)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('emits decoded prices, reconnects after a close and closes the socket when stopped', async () => {
  const events: SocketEvent[] = []
  const onDisconnect = vi.fn<() => void>()
  const fiber = Effect.runFork(
    Stream.runForEach(priceEvents('ws://test', onDisconnect), (event) => Effect.sync(() => events.push(event))),
  )

  await vi.waitFor(() => expect(FakeSocket.instances).toHaveLength(1))
  socket(0).emit('open')
  socket(0).emit('message', { data: '[["item-1", 12, "CZK"], ["garbage"]]' })
  await vi.waitFor(() =>
    expect(events).toEqual([
      { kind: 'open' },
      { kind: 'prices', updates: [{ id: 'item-1', price: 12, currency: 'CZK' }] },
    ]),
  )

  socket(0).emit('close', { code: 1006 })
  await vi.waitFor(() => expect(onDisconnect).toHaveBeenCalledOnce())
  await vi.waitFor(() => expect(FakeSocket.instances).toHaveLength(2), { timeout: 2000 })

  await Effect.runPromise(Fiber.interrupt(fiber))
  expect(socket(1).closed).toBe(true)
})
