import { z } from "zod"

import { createSelectParams } from "@medusajs/medusa/api/utils/validators"

export type StoreGetProductWinnersParamsType = z.infer<typeof StoreGetProductWinnersParams>

export const StoreGetProductWinnersParams = createSelectParams().merge(
  z.object({
    product_id: z.union([z.string(), z.array(z.string())]),
    // Only this seller's offers compete, for a seller's own page.
    seller_id: z.string().optional(),
    region_id: z.string().optional(),
    country_code: z.string().optional(),
    province: z.string().optional(),
  })
)
