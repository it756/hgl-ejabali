import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import {
  MAX_PRODUCT_IDS,
  parseProductIds,
  summariseRatings,
  type ProductWithReviews,
} from "./helpers"

/**
 * GET /store/product-ratings?product_id[]=prod_1&product_id[]=prod_2
 *
 * Average rating and review count per product, for product cards. Mercur core
 * ships no public rating endpoint, so this reads the product -> review link.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productIds = parseProductIds(req.query.product_id)

  if (productIds.length > MAX_PRODUCT_IDS) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `product_id accepts at most ${MAX_PRODUCT_IDS} ids`
    )
  }

  if (!productIds.length) {
    res.json({ product_ratings: [] })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "reviews.rating", "reviews.status"],
    filters: { id: productIds },
  })

  res.json({
    product_ratings: summariseRatings(products as ProductWithReviews[]),
  })
}
