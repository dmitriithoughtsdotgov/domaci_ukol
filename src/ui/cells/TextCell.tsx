import { memo } from 'react'

// Every cell is memoized with primitive props: a row re-renders when its item changes,
// but only the cells whose value actually changed re-render with it.
export const TextCell = memo(function TextCell({ text, numeric }: { text: string; numeric?: boolean }) {
  return <td className={numeric ? 'numeric' : undefined}>{text}</td>
})
