export type CandidateOffer = {
  id: string
  product_id: string
  variant_id: string
  seller_id: string
  created_at: string | Date
  is_premium: boolean
  inventory_quantity: number
  /** Lowest listed unit price in the shopper's currency; null when the offer has none. */
  listed_amount: number | null
}

/** The cheapest offer of one variant, as the pricing module calculated it. */
export type VariantCheapest = { offer_id: string; amount: number }

export type ListedPrice = {
  amount: number | null
  currency_code: string
  min_quantity?: number | null
}

const createdTime = (offer: CandidateOffer) => new Date(offer.created_at).getTime()

// Premium sellers first, then the oldest offer; the id keeps equal offers in a fixed order.
const byPremiumThenAge = (a: CandidateOffer, b: CandidateOffer) =>
  Number(b.is_premium) - Number(a.is_premium) ||
  createdTime(a) - createdTime(b) ||
  a.id.localeCompare(b.id)

/** The unit price an offer lists for one item in a currency, ignoring bulk tiers. */
export const getListedAmount = (prices: ListedPrice[], currencyCode: string): number | null => {
  const amounts = prices
    .filter(
      (price) =>
        price.amount !== null &&
        price.currency_code.toLowerCase() === currencyCode.toLowerCase() &&
        (price.min_quantity ?? 1) <= 1
    )
    .map((price) => Number(price.amount))

  return amounts.length ? Math.min(...amounts) : null
}

/** A card picks from the offers in stock, or from all of them when none is. */
export const selectPool = (offers: CandidateOffer[]): CandidateOffer[] => {
  const inStock = offers.filter((offer) => offer.inventory_quantity > 0)
  return inStock.length ? inStock : offers
}

/**
 * The buybox rule: cheapest, then premium seller, then oldest.
 *
 * `cheapestByVariant` carries the exact calculated price of each variant's
 * cheapest offer. Offers that list the same price as that one are treated as
 * tied with it, so premium and age can decide between sellers.
 *
 * Returns the winner with its amount, or `null` amount when no offer in the
 * pool has a price.
 */
export const pickWinner = (
  pool: CandidateOffer[],
  cheapestByVariant: Map<string, VariantCheapest>
): { offer: CandidateOffer; amount: number | null } | null => {
  if (!pool.length) {
    return null
  }

  const byId = new Map(pool.map((offer) => [offer.id, offer]))
  const priced = [...new Set(pool.map((offer) => offer.variant_id))]
    .map((variantId) => cheapestByVariant.get(variantId))
    .filter((entry): entry is VariantCheapest => Boolean(entry && byId.has(entry.offer_id)))

  if (!priced.length) {
    return { offer: [...pool].sort(byPremiumThenAge)[0], amount: null }
  }

  const amount = Math.min(...priced.map((entry) => entry.amount))
  const candidates = new Map<string, CandidateOffer>()

  for (const entry of priced) {
    if (entry.amount !== amount) {
      continue
    }
    const cheapest = byId.get(entry.offer_id)!
    candidates.set(cheapest.id, cheapest)

    if (cheapest.listed_amount === null) {
      continue
    }
    for (const offer of pool) {
      if (offer.variant_id === cheapest.variant_id && offer.listed_amount === cheapest.listed_amount) {
        candidates.set(offer.id, offer)
      }
    }
  }

  return { offer: [...candidates.values()].sort(byPremiumThenAge)[0], amount }
}

/** Whether any offer of the product, in stock or not, lists a higher price than the winner. */
export const hasHigherPrice = (offers: CandidateOffer[], winner: CandidateOffer): boolean => {
  const winnerAmount = winner.listed_amount
  return (
    winnerAmount !== null &&
    offers.some((offer) => offer.listed_amount !== null && offer.listed_amount > winnerAmount)
  )
}

const toArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]

/** Unique, non-empty ids from a query value. */
export const parseIds = (value: unknown): string[] => [
  ...new Set(
    toArray(value)
      .filter((id): id is string => typeof id === "string")
      .map((id) => id.trim())
      .filter(Boolean)
  ),
]
