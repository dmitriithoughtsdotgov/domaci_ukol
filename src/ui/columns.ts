import {
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  type FilterFn,
  type SortFn,
} from '@tanstack/react-table'
import { comparePrice, matchesText, tagLabels, typeLabel } from '@/core/display'
import { cuisineLabel } from '@/core/flag'
import { formatCreatedAt, formatPrice, formatUpdatedAt } from '@/core/format'
import type { PricedItem } from '@/core/types'

export const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
})

type Features = typeof features

// Each column's value is the text shown on screen, so the filter matches what the user sees.
// Sorting uses the raw values where the text would sort wrongly (prices, dates).

// One collator for all comparisons: cheaper than localeCompare with a locale on every call.
const collator = new Intl.Collator('cs')

const byText: SortFn<Features, PricedItem> = (a, b, id) =>
  collator.compare(a.getValue<string>(id), b.getValue<string>(id))

const byTime =
  (date: (item: PricedItem) => Date): SortFn<Features, PricedItem> =>
  (a, b) =>
    date(a.original).getTime() - date(b.original).getTime()

export const matchesQuery: FilterFn<Features, PricedItem> = (row, id, query: string) =>
  matchesText(row.getValue<string>(id), query)

const helper = createColumnHelper<Features, PricedItem>()

/** Columns depend on today, because the date text does. */
export function makeColumns(today: Date) {
  return helper.columns([
    helper.accessor('name', { header: 'Name', sortFn: byText }),
    helper.accessor((item) => typeLabel(item.type), { id: 'type', header: 'Type', sortFn: byText }),
    // The flag can't be typed, so the column's text is the name behind it: "china" and "chn" both match.
    helper.accessor((item) => cuisineLabel(item.cuisineCountry), { id: 'cuisine', header: 'Cuisine', sortFn: byText }),
    helper.accessor((item) => tagLabels(item).join(' '), { id: 'tags', header: 'Tags', sortFn: byText }),
    helper.accessor((item) => formatPrice(item.price, item.currency), {
      id: 'price',
      header: 'Price',
      sortFn: (a, b) => comparePrice(a.original, b.original),
    }),
    helper.accessor((item) => formatCreatedAt(item.createdAt, today), {
      id: 'created',
      header: 'Creation date',
      sortFn: byTime((item) => item.createdAt),
    }),
    helper.accessor((item) => formatUpdatedAt(item.updatedAt, today), {
      id: 'updated',
      header: 'Last update',
      sortFn: byTime((item) => item.updatedAt),
    }),
  ])
}
