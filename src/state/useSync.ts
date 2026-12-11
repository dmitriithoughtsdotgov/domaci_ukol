import { useStore } from 'jotai'
import { useEffect } from 'react'
import { startSync } from '@/infra/sync'
import { connectionStatusAtom, droppedCountAtom, publishItems } from './atoms'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export function useSync(): void {
  const store = useStore()
  // startSync returns its stop function, which is exactly what useEffect wants for cleanup.
  // Under StrictMode the first run is stopped (socket closed) before the second one starts.
  useEffect(
    () =>
      startSync(API_URL, {
        onItems: (state) => publishItems(store, state),
        onConnection: (status) => store.set(connectionStatusAtom, status),
        onDropped: (count) => store.set(droppedCountAtom, count),
      }),
    [store],
  )
}
