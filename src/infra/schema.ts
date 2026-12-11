import { Effect, Result, Schema } from 'effect'
import type { ItemDetails, PriceUpdate } from '@/core/types'

// Everything from the server is untrusted: decode it here, at the edge, so the rest of the app
// only ever sees valid data. Each element is checked on its own, so one bad entry never drops the others.

export interface Decoded<T> {
  readonly valid: T[]
  readonly invalid: unknown[]
}

const PriceTuple = Schema.Tuple([
  Schema.NonEmptyString, // id
  Schema.Finite, // price; rejects NaN and Infinity, on which Intl would print nonsense
  Schema.Literals(['CZK', 'EUR']),
])
const decodePriceTuple = Schema.decodeUnknownResult(PriceTuple)

export function decodePriceMessage(text: string): Decoded<PriceUpdate> {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { valid: [], invalid: [text] }
  }
  if (!Array.isArray(json)) return { valid: [], invalid: [json] }

  // The spec calls the message "a tuple", but its example is an array of tuples: accept both.
  // A single tuple never contains arrays, so one garbage element can't make a list look like a tuple.
  const tuples: unknown[] = json.length > 0 && !json.some(Array.isArray) ? [json] : json

  const valid: PriceUpdate[] = []
  const invalid: unknown[] = []
  for (const tuple of tuples) {
    const result = decodePriceTuple(tuple)
    if (Result.isSuccess(result)) {
      const [id, price, currency] = result.success
      valid.push({ id, price, currency })
    } else {
      invalid.push(tuple)
    }
  }
  return { valid, invalid }
}

// The flags are optional in the API; a missing key means false.
const FlagDefaultFalse = Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false)))

// Fields the UI does not show (description) are not listed, so decoding drops them.
const Item = Schema.Struct({
  id: Schema.NonEmptyString,
  name: Schema.String,
  type: Schema.Literals(['food', 'drink']),
  cuisineCountry: Schema.String,
  createdAt: Schema.DateFromString, // an invalid date fails here instead of crashing Intl later
  isVegetarian: FlagDefaultFalse,
  isVegan: FlagDefaultFalse,
  isAlcoholic: FlagDefaultFalse,
})
const decodeItem = Schema.decodeUnknownResult(Item)

export function decodeItems(json: unknown): Decoded<ItemDetails> {
  if (!Array.isArray(json)) return { valid: [], invalid: [json] }

  const valid: ItemDetails[] = []
  const invalid: unknown[] = []
  for (const entry of json) {
    const result = decodeItem(entry)
    if (Result.isSuccess(result)) valid.push(result.success)
    else invalid.push(entry)
  }
  return { valid, invalid }
}
