import { Tag } from '@blueprintjs/core'
import { memo } from 'react'

interface TagsProps {
  isVegetarian: boolean
  isVegan: boolean
  isAlcoholic: boolean
}

export const TagsCell = memo(function TagsCell({ isVegetarian, isVegan, isAlcoholic }: TagsProps) {
  return (
    <td className="tags">
      {isVegetarian && (
        <Tag minimal intent="success">
          Vegetarian
        </Tag>
      )}
      {isVegan && (
        <Tag minimal intent="success">
          Vegan
        </Tag>
      )}
      {isAlcoholic && (
        <Tag minimal intent="warning">
          Alcoholic
        </Tag>
      )}
    </td>
  )
})
