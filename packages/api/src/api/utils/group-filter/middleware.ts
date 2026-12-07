import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, useCache } from "@medusajs/framework/utils"

import {
  dropGroupSelections,
  intersectProductIds,
  normaliseSelection,
  type AttributeSelection,
} from "./filters"

// An id no product has: the selection matched nothing.
const NO_MATCH = ["__no_matching_product__"]

/**
 * `attributes[_seller_id]=sel_1` keeps the products a seller has offers for.
 * It travels under `attributes` because the core validator rejects any query
 * field it does not know, and no attribute handle starts with an underscore.
 */
export const SELLER_FILTER_KEY = "_seller_id"
const MAX_SELLER_OFFERS = 20000
const SELLER_PRODUCTS_TTL_SECONDS = 60

/**
 * The products a seller has offers for. Kept for a minute: every page of a
 * seller's listing asks for it, and a seller can hold thousands of offers.
 */
const readSellerProductIds = (req: MedusaRequest, sellerIds: string[]): Promise<string[]> =>
  useCache(
    async () => {
      const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "offer",
        fields: ["product_id"],
        filters: { seller_id: sellerIds },
        pagination: { take: MAX_SELLER_OFFERS },
      })
      return [...new Set((data as { product_id: string }[]).map((offer) => offer.product_id))]
    },
    {
      enable: true,
      key: ["store:seller-product-ids", ...[...sellerIds].sort()],
      ttl: SELLER_PRODUCTS_TTL_SECONDS,
      container: req.scope,
    }
  )

/**
 * Lets `GET /store/products?attributes[<handle>]=a,b` filter on descriptive
 * attributes (Style, Occasion) as well as on the ones that create variants,
 * and on a seller.
 *
 * Core only matches variant options, which descriptive attributes do not have.
 * Their values are linked to the product instead, so this resolves each
 * selection to product ids. The rules stay the same: values of one attribute
 * widen the result, different attributes narrow it.
 */
export const applyGroupAttributeFilters = async (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const selection = normaliseSelection(
    (req.validatedQuery as Record<string, unknown> | undefined)?.attributes ??
      (req.query as Record<string, unknown>).attributes
  )
  const handles = Object.keys(selection)

  if (!handles.length) {
    return next()
  }

  try {
    await resolveGroups(req, selection, handles)
    next()
  } catch (error) {
    next(error)
  }
}

const resolveGroups = async (
  req: MedusaRequest,
  selection: AttributeSelection,
  handles: string[]
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const sellerIds = selection[SELLER_FILTER_KEY]

  const [{ data: attributes }, sellerProductIds] = await Promise.all([
    query.graph({
      entity: "product_attribute",
      fields: ["handle", "is_variant_axis", "values.id", "values.name"],
      filters: { handle: handles, product_id: null },
    }),
    sellerIds ? readSellerProductIds(req, sellerIds) : null,
  ])

  const groups: AttributeSelection = {}
  const valueIdsPerGroup: string[][] = []
  for (const attribute of attributes as {
    handle: string
    is_variant_axis?: boolean
    values?: { id: string; name: string }[]
  }[]) {
    if (attribute.is_variant_axis) {
      continue
    }
    const wanted = new Set(selection[attribute.handle])
    groups[attribute.handle] = selection[attribute.handle]
    valueIdsPerGroup.push(
      (attribute.values ?? []).filter((value) => wanted.has(value.name)).map((value) => value.id)
    )
  }

  if (sellerIds) {
    groups[SELLER_FILTER_KEY] = sellerIds
  }

  if (!Object.keys(groups).length) {
    return
  }

  const idsPerGroup = await Promise.all(
    valueIdsPerGroup.map(async (valueIds) => {
      if (!valueIds.length) {
        return []
      }
      const { data: values } = await query.graph({
        entity: "product_attribute_value",
        fields: ["id", "products.id"],
        filters: { id: valueIds },
      })
      return (values as { products?: ({ id: string } | null)[] }[]).flatMap((value) =>
        (value.products ?? []).flatMap((product) => (product ? [product.id] : []))
      )
    })
  )

  if (sellerProductIds) {
    idsPerGroup.push(sellerProductIds)
  }

  const filters = dropGroupSelections(req.filterableFields ?? {}, groups)
  const ids = intersectProductIds(idsPerGroup, filters.id)
  req.filterableFields = { ...filters, id: ids.length ? ids : NO_MATCH }
}
