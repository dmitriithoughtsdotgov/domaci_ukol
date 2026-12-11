import { Tag } from '@blueprintjs/core'
import { memo } from 'react'
import { tagLabels } from '@/core/display'

interface TagsProps {
  isVegetarian: boolean
  isVegan: boolean
  isAlcoholic: boolean
}

export const TagsCell = memo(function TagsCell(props: TagsProps) {
  return (
    <td className="tags">
      {tagLabels(props).map((label) => (
        <Tag key={label} minimal intent={label === 'Alcoholic' ? 'warning' : 'success'}>
          {label}
        </Tag>
      ))}
    </td>
  )
})
