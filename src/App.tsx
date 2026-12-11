import { H1 } from '@blueprintjs/core'
import { useSync } from '@/state/useSync'
import { useMidnightRollover } from '@/state/today'
import { ErrorBoundary } from '@/ui/ErrorBoundary'
import { ItemsTable } from '@/ui/ItemsTable'
import { StatusBar } from '@/ui/StatusBar'
import '@/ui/app.css'

export function App() {
  useSync()
  useMidnightRollover()
  return (
    <main className="app">
      <H1>Menu prices</H1>
      <StatusBar />
      <ErrorBoundary>
        <ItemsTable />
      </ErrorBoundary>
    </main>
  )
}
