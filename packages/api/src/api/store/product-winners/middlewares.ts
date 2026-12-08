import { validateAndTransformQuery } from "@medusajs/framework"
import { authenticate, MiddlewareRoute } from "@medusajs/medusa"
import {
  normalizeDataForContext,
  setPricingContext,
  setTaxContext,
} from "@medusajs/medusa/api/utils/middlewares/index"

import { StoreGetProductWinnersParams } from "./validators"

// The price is the only computed field, and it is always wanted. Naming it as
// the default field makes Medusa's own middlewares build the pricing and tax
// context exactly as they do for `/store/offers`.
const PRICE_FIELD = "calculated_price"
const priceOptions = { priceFieldPaths: [PRICE_FIELD] }

export const storeProductWinnersMiddlewares: MiddlewareRoute[] = [
  {
    method: ["GET"],
    matcher: "/store/product-winners",
    middlewares: [
      validateAndTransformQuery(StoreGetProductWinnersParams, {
        defaults: [PRICE_FIELD],
        allowed: [PRICE_FIELD],
        isList: false,
      }),
      authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
      normalizeDataForContext(priceOptions),
      setPricingContext(priceOptions),
      setTaxContext(priceOptions),
    ],
  },
]
