import type { Currency } from './types'

// Intl formatters are expensive to create, so build one per currency and reuse it.
const priceFormatters: Record<Currency, Intl.NumberFormat> = {
  CZK: priceFormatter('CZK'),
  EUR: priceFormatter('EUR'),
}

function priceFormatter(currency: Currency) {
  return new Intl.NumberFormat('cs-CZ', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2, // rounds: 56.123 → 56,12, float noise like 2.0300000000000002 → 2,03
  })
}

export function formatPrice(price: number, currency: Currency): string {
  return priceFormatters[currency].format(price)
}

const time = new Intl.DateTimeFormat('cs-CZ', { hour: '2-digit', minute: '2-digit' })
const timeWithSeconds = new Intl.DateTimeFormat('cs-CZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dayMonth = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric' })
const dayMonthYear = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' })

function formatRelative(date: Date, now: Date, todayFormat: Intl.DateTimeFormat): string {
  if (date.getFullYear() !== now.getFullYear()) return dayMonthYear.format(date)
  if (date.getMonth() === now.getMonth() && date.getDate() === now.getDate()) return todayFormat.format(date)
  return dayMonth.format(date)
}

/** Today → `23:59`, this year → `31. 12.`, otherwise → `31. 12. 2000`. Uses local time. */
export function formatCreatedAt(date: Date, now: Date): string {
  return formatRelative(date, now, time)
}

/** Today → `23:59:59`, this year → `31. 12.`, otherwise → `31. 12. 2000`. Uses local time. */
export function formatUpdatedAt(date: Date, now: Date): string {
  return formatRelative(date, now, timeWithSeconds)
}
