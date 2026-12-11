import { Tag } from '@blueprintjs/core'
import { useAtomValue } from 'jotai'
import { connectionStatusAtom, droppedCountAtom, idsAtom, type ConnectionStatus } from '@/state/atoms'

const STATUS: Record<ConnectionStatus, { text: string; intent: 'none' | 'success' | 'danger' }> = {
  connecting: { text: 'Connecting…', intent: 'none' },
  connected: { text: 'Live', intent: 'success' },
  disconnected: { text: 'Disconnected: prices may be stale, reconnecting…', intent: 'danger' },
}

export function StatusBar() {
  const status = STATUS[useAtomValue(connectionStatusAtom)]
  const count = useAtomValue(idsAtom).length
  const dropped = useAtomValue(droppedCountAtom)
  return (
    <div className="status-bar" role="status">
      <Tag intent={status.intent}>{status.text}</Tag>
      <span>{count} items</span>
      {dropped > 0 && <span title="Ids the server rejected or never returned">{dropped} unavailable</span>}
    </div>
  )
}
