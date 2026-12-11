import { Tag } from '@blueprintjs/core'
import { memo } from 'react'

export const TypeCell = memo(function TypeCell({ type }: { type: 'food' | 'drink' }) {
  return (
    <td>
      <Tag minimal intent={type === 'food' ? 'success' : 'primary'}>
        {type === 'food' ? 'Food' : 'Drink'}
      </Tag>
    </td>
  )
})
