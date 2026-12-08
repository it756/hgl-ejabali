export const MAX_PRODUCT_IDS = 100

export type ProductRating = {
  product_id: string
  /** Average of published reviews, rounded to one decimal place. */
  rating: number
  /** Number of published reviews. */
  count: number
}

type ReviewRow = { rating?: number | null; status?: string | null } | null

export type ProductWithReviews = {
  id: string
  reviews?: ReviewRow[] | null
}

/** Normalises `product_id`, `product_id[]` and `product_id[0]` query forms into unique ids. */
export const parseProductIds = (value: unknown): string[] => {
  const values = Array.isArray(value) ? value : value === undefined ? [] : [value]

  return [
    ...new Set(
      values.filter((id): id is string => typeof id === "string" && id.length > 0)
    ),
  ]
}

/**
 * Only published reviews count, so a pending or rejected review never moves a
 * product's rating. Products without a published review are left out rather
 * than reported as zero.
 */
export const summariseRatings = (products: ProductWithReviews[]): ProductRating[] =>
  products.flatMap((product) => {
    const ratings = (product.reviews ?? [])
      .filter((review) => review?.status === "published")
      .map((review) => Number(review?.rating))
      .filter((rating) => Number.isFinite(rating))

    if (!ratings.length) {
      return []
    }

    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length

    return [
      {
        product_id: product.id,
        rating: Math.round(average * 10) / 10,
        count: ratings.length,
      },
    ]
  })
