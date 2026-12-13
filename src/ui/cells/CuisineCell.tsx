import { memo } from 'react'
import { cuisineFlag, cuisineLabel } from '@/core/flag'

export const CuisineCell = memo(function CuisineCell({ code }: { code: string }) {
  // Unknown codes come back unchanged and are shown as text.
  return (
    <td className="cuisine" title={cuisineLabel(code)}>
      {cuisineFlag(code)}
    </td>
  )
})
