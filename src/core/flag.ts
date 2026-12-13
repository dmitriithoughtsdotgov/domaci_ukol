// Cuisine codes come as ISO 3166 alpha-3, but flag emoji are built from alpha-2.
// Only the codes present in the data; anything else falls back to the code itself.
// A Map, not an object: object lookup would also find inherited keys like "toString".
const ALPHA3_TO_ALPHA2: ReadonlyMap<string, string> = new Map(
  Object.entries({
    ARG: 'AR',
    AUS: 'AU',
    BRA: 'BR',
    CHE: 'CH',
    CHN: 'CN',
    CUB: 'CU',
    CZE: 'CZ',
    EGY: 'EG',
    ESP: 'ES',
    FRA: 'FR',
    GBR: 'GB',
    GEO: 'GE',
    GRC: 'GR',
    HUN: 'HU',
    IND: 'IN',
    IRL: 'IE',
    ISR: 'IL',
    ITA: 'IT',
    JPN: 'JP',
    KOR: 'KR',
    MEX: 'MX',
    PER: 'PE',
    POL: 'PL',
    PRI: 'PR',
    RUS: 'RU',
    THA: 'TH',
    TUR: 'TR',
    UKR: 'UA',
    USA: 'US',
    VNM: 'VN',
    ENG: 'GB', // not an ISO code (England); shown as the UK flag
  }),
)

const REGIONAL_INDICATOR_A = 0x1f1e6

/** `'CZE'` → `'🇨🇿'`; an unknown code is returned as is. */
export function cuisineFlag(alpha3: string): string {
  const alpha2 = ALPHA3_TO_ALPHA2.get(alpha3)
  if (alpha2 === undefined) return alpha3
  // A flag emoji is the pair of "regional indicator" letters for the alpha-2 code.
  const indicator = (index: number) => REGIONAL_INDICATOR_A + alpha2.charCodeAt(index) - 65
  return String.fromCodePoint(indicator(0), indicator(1))
}

const regionNames = new Intl.DisplayNames('en', { type: 'region' })

/**
 * `'CHN'` → `'China (CHN)'`: the text behind a flag, used for its tooltip, the filter and sorting.
 * An unknown code is returned as is.
 */
export function cuisineLabel(alpha3: string): string {
  const alpha2 = ALPHA3_TO_ALPHA2.get(alpha3)
  if (alpha2 === undefined) return alpha3
  // ENG shares the UK flag, but its name should still say England.
  const name = alpha3 === 'ENG' ? 'England' : (regionNames.of(alpha2) ?? alpha3)
  return `${name} (${alpha3})`
}
