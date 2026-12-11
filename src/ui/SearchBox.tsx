import { InputGroup } from '@blueprintjs/core'
import { useEffect, useState } from 'react'

const DEBOUNCE_MS = 200

export function SearchBox({ onSearch }: { onSearch: (query: string) => void }) {
  const [value, setValue] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => onSearch(value.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [value, onSearch])
  return (
    <InputGroup
      type="search"
      placeholder="Filter by any column…"
      aria-label="Filter items"
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  )
}
