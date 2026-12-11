import { Tag } from '@blueprintjs/core'
import { memo } from 'react'
import { typeLabel } from '@/core/display'

export const TypeCell = memo(function TypeCell({ type }: { type: 'food' | 'drink' }) {
  return (
    <td>
      <Tag minimal intent={type === 'food' ? 'success' : 'primary'}>
        {typeLabel(type)}
      </Tag>
    </td>
  )
})
