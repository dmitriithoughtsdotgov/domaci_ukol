import { atom, useSetAtom } from 'jotai'
import { useEffect } from 'react'

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)

/**
 * Start of the local day (ms). Dates are shown relative to it ("23:59" today, "31. 12." this year),
 * so it changes once a day and the date cells re-render only at midnight.
 */
export const todayAtom = atom(startOfDay(Date.now()))

export function useMidnightRollover(): void {
  const setToday = useSetAtom(todayAtom)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      const nextMidnight = new Date().setHours(24, 0, 0, 0)
      timer = setTimeout(() => {
        setToday(startOfDay(Date.now()))
        schedule()
      }, nextMidnight - Date.now())
    }
    schedule()
    return () => clearTimeout(timer)
  }, [setToday])
}
