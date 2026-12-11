import { useAtomValue } from 'jotai'
import { memo } from 'react'
import { formatCreatedAt, formatPrice, formatUpdatedAt } from '@/core/format'
import { itemAtomFamily } from '@/state/atoms'
import { todayAtom } from '@/state/today'
import { CuisineCell } from './cells/CuisineCell'
import { TagsCell } from './cells/TagsCell'
import { TextCell } from './cells/TextCell'
import { TypeCell } from './cells/TypeCell'

/** One table row. Subscribes only to its own item, so other items' price changes don't touch it. */
export const ItemRow = memo(function ItemRow({ id }: { id: string }) {
  const item = useAtomValue(itemAtomFamily(id))
  const today = new Date(useAtomValue(todayAtom))
  if (item === undefined) return null
  return (
    <tr>
      <TextCell text={item.name} />
      <TypeCell type={item.type} />
      <CuisineCell code={item.cuisineCountry} />
      <TagsCell isVegetarian={item.isVegetarian} isVegan={item.isVegan} isAlcoholic={item.isAlcoholic} />
      <TextCell text={formatPrice(item.price, item.currency)} numeric />
      <TextCell text={formatCreatedAt(item.createdAt, today)} />
      <TextCell text={formatUpdatedAt(item.updatedAt, today)} />
    </tr>
  )
})
