// Test double for the browser WebSocket: records every instance and lets a test fire its events.
export class FakeSocket extends EventTarget {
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

export function fakeSocket(index: number): FakeSocket {
  const socket = FakeSocket.instances[index]
  if (!socket) throw new Error(`no socket #${index}`)
  return socket
}
