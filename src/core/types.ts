export type Currency = 'CZK' | 'EUR'

export interface PriceUpdate {
  readonly id: string
  readonly price: number
  readonly currency: Currency
}

/** Item details from `GET /items`. The price is not part of it; it only comes from the WebSocket. */
export interface ItemDetails {
  readonly id: string
  readonly name: string
  readonly type: 'food' | 'drink'
  readonly cuisineCountry: string
  readonly createdAt: Date
  readonly isVegetarian: boolean
  readonly isVegan: boolean
  readonly isAlcoholic: boolean
}

export interface PricedItem extends ItemDetails {
  readonly price: number
  readonly currency: Currency
  readonly updatedAt: Date
}
