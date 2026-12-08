import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http"
import type { MedusaPricingContext } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import {
  wrapOffersWithInventoryQuantityForSalesChannel,
  wrapOffersWithTaxPrices,
} from "@mercurjs/core/api/store/offers/helpers"
import { storeSellerVisibilityFilter } from "@mercurjs/core/api/utils/sellers"
import OfferInventoryItemLink from "@mercurjs/core/links/offer-inventory-item-link"
import OfferPriceLink from "@mercurjs/core/links/offer-price-link"

import {
  getListedAmount,
  hasHigherPrice,
  parseIds,
  pickWinner,
  selectPool,
  type CandidateOffer,
  type ListedPrice,
  type VariantCheapest,
} from "./helpers"

export const MAX_PRODUCT_IDS = 100

type Row = Record<string, any>
type Query = { graph: (config: Record<string, unknown>) => Promise<{ data: Row[] }> }
type CoreRequest = Parameters<typeof wrapOffersWithTaxPrices>[0]
type CalculatedPrice = Record<string, unknown> & {
  id: string
  calculated_amount: number | null
  calculated_price?: { id?: string | null } | null
}

const group = <T>(rows: T[], key: (row: T) => string): Map<string, T[]> => {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const list = groups.get(key(row))
    if (list) list.push(row)
    else groups.set(key(row), [row])
  }
  return groups
}

const unique = (values: string[]) => [...new Set(values)]

// Only what a product card shows.
const toCardPrice = (price: Row) => ({
  calculated_amount: price.calculated_amount,
  original_amount: price.original_amount,
  currency_code: price.currency_code,
  calculated_amount_with_tax: price.calculated_amount_with_tax,
  calculated_amount_without_tax: price.calculated_amount_without_tax,
  original_amount_with_tax: price.original_amount_with_tax,
  original_amount_without_tax: price.original_amount_without_tax,
  is_calculated_price_tax_inclusive: price.is_calculated_price_tax_inclusive,
})

/**
 * GET /store/product-winners?product_id[]=prod_1&region_id=reg_1&country_code=de
 *
 * The offer a product card shows for each product: among the offers in stock,
 * the cheapest, then a premium seller, then the oldest. With nothing in stock
 * it is the cheapest offer, marked out of stock.
 *
 * `/store/offers` prices every offer on its own, which costs seconds for one
 * grid. This reads the offers slimly and asks the pricing module once for the
 * cheapest offer of every variant.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const filters = (req.filterableFields ?? {}) as { product_id?: unknown; seller_id?: string }
  const productIds = parseIds(filters.product_id)

  if (productIds.length > MAX_PRODUCT_IDS) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `product_id accepts at most ${MAX_PRODUCT_IDS} ids`
    )
  }

  const pricingContext = (req as unknown as { pricingContext?: MedusaPricingContext }).pricingContext
  if (!pricingContext?.currency_code) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A region is required to price offers")
  }

  if (!productIds.length) {
    res.json({ product_winners: [] })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as unknown as Query
  const pricing = req.scope.resolve(Modules.PRICING)
  const inventory = req.scope.resolve(Modules.INVENTORY)

  const [{ data: products }, { data: offerRows }] = await Promise.all([
    query.graph({
      entity: "product",
      fields: ["id", "variants.id"],
      filters: { id: productIds, status: "published" },
    }),
    query.graph({
      entity: "offer",
      fields: ["id", "product_id", "variant_id", "seller_id", "created_at"],
      filters: {
        product_id: productIds,
        ...(filters.seller_id ? { seller_id: filters.seller_id } : {}),
      },
    }),
  ])

  const publishedIds = new Set(products.map((product) => product.id as string))
  const publishedOffers = offerRows.filter((offer) => publishedIds.has(offer.product_id))
  const offerIds = publishedOffers.map((offer) => offer.id as string)
  const sellerIds = unique(publishedOffers.map((offer) => offer.seller_id as string))

  const [{ data: sellers }, { data: stockLinks }, { data: priceLinks }] = offerIds.length
    ? await Promise.all([
        // Offers of closed or suspended sellers do not compete.
        query.graph({
          entity: "seller",
          fields: ["id", "name", "handle", "is_premium"],
          filters: { id: sellerIds, ...storeSellerVisibilityFilter() },
        }),
        query.graph({
          entity: OfferInventoryItemLink.entryPoint,
          fields: ["offer_id", "inventory_item_id", "required_quantity"],
          filters: { offer_id: offerIds },
        }),
        query.graph({
          entity: OfferPriceLink.entryPoint,
          fields: ["offer_id", "price_id"],
          filters: { offer_id: offerIds },
        }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }]

  const itemIds = unique(stockLinks.map((link) => link.inventory_item_id as string))
  const priceIds = unique(priceLinks.map((link) => link.price_id as string))

  const [levels, prices] = await Promise.all([
    itemIds.length
      ? inventory.listInventoryLevels(
          { inventory_item_id: itemIds },
          {
            select: ["inventory_item_id", "location_id", "stocked_quantity", "reserved_quantity"],
            take: null,
          }
        )
      : [],
    priceIds.length
      ? pricing.listPrices(
          // Other currencies cannot win or tie, so they are not read.
          { id: priceIds, currency_code: [pricingContext.currency_code] },
          {
            select: ["id", "amount", "currency_code", "min_quantity", "price_set_id"],
            take: null,
          }
        )
      : [],
  ])

  const sellerById = new Map(sellers.map((seller) => [seller.id as string, seller]))
  const levelsByItem = group(levels as Row[], (level) => level.inventory_item_id)
  const stockLinksByOffer = group(stockLinks, (link) => link.offer_id)
  const priceById = new Map((prices as Row[]).map((price) => [price.id as string, price]))
  const priceIdToOffer = new Map(priceLinks.map((link) => [link.price_id as string, link.offer_id as string]))
  const pricesByOffer = new Map<string, Row[]>()
  for (const link of priceLinks) {
    const price = priceById.get(link.price_id)
    if (!price) continue
    const list = pricesByOffer.get(link.offer_id)
    if (list) list.push(price)
    else pricesByOffer.set(link.offer_id, [price])
  }

  // Stock goes through Mercur's own helper, so it is counted exactly as on `/store/offers`.
  const stock = publishedOffers
    .filter((offer) => sellerById.has(offer.seller_id))
    .map((offer) => ({
      id: offer.id as string,
      inventory_quantity: 0,
      inventory_item_link: (stockLinksByOffer.get(offer.id) ?? []).map((link) => ({
        required_quantity: link.required_quantity,
        inventory_item: { location_levels: levelsByItem.get(link.inventory_item_id) ?? [] },
      })),
    }))
  await wrapOffersWithInventoryQuantityForSalesChannel(
    req as unknown as CoreRequest,
    stock as Parameters<typeof wrapOffersWithInventoryQuantityForSalesChannel>[1]
  )
  const quantityByOffer = new Map(stock.map((offer) => [offer.id, offer.inventory_quantity ?? 0]))

  const candidates: CandidateOffer[] = publishedOffers
    .filter((offer) => sellerById.has(offer.seller_id))
    .map((offer) => ({
      id: offer.id,
      product_id: offer.product_id,
      variant_id: offer.variant_id,
      seller_id: offer.seller_id,
      created_at: offer.created_at,
      is_premium: Boolean(sellerById.get(offer.seller_id)?.is_premium),
      inventory_quantity: quantityByOffer.get(offer.id) ?? 0,
      listed_amount: getListedAmount(
        (pricesByOffer.get(offer.id) ?? []) as ListedPrice[],
        pricingContext.currency_code!
      ),
    }))
  const candidateById = new Map(candidates.map((offer) => [offer.id, offer]))
  const candidatesByProduct = group(candidates, (offer) => offer.product_id)

  // One pricing call: with the pool's offer ids as context, each variant's
  // price set resolves to its cheapest offer.
  const calculatedByVariant = new Map<string, CalculatedPrice>()
  const findCheapest = async (pool: CandidateOffer[]) => {
    const cheapest = new Map<string, VariantCheapest>()
    const priceSetIds = unique(
      pool.flatMap((offer) => (pricesByOffer.get(offer.id) ?? []).map((price) => price.price_set_id as string))
    )
    if (!priceSetIds.length) {
      return cheapest
    }

    const calculated = (await pricing.calculatePrices(
      { id: priceSetIds },
      { context: { ...pricingContext, offer_id: pool.map((offer) => offer.id) } as never }
    )) as unknown as CalculatedPrice[]

    for (const price of calculated) {
      const offerId = price.calculated_price?.id ? priceIdToOffer.get(price.calculated_price.id) : undefined
      const offer = offerId ? candidateById.get(offerId) : undefined
      if (!offer || price.calculated_amount === null || price.calculated_amount === undefined) {
        continue
      }
      cheapest.set(offer.variant_id, { offer_id: offer.id, amount: Number(price.calculated_amount) })
      calculatedByVariant.set(offer.variant_id, price)
    }
    return cheapest
  }

  const pools = new Map(
    [...candidatesByProduct].map(([productId, offers]) => [productId, selectPool(offers)])
  )
  let cheapest = await findCheapest([...pools.values()].flat())

  // In-stock offers without a price cannot win: those products fall back to all their offers.
  const unpriced = [...pools].filter(
    ([productId, pool]) =>
      pool.length < candidatesByProduct.get(productId)!.length &&
      !pool.some((offer) => cheapest.get(offer.variant_id)?.offer_id === offer.id)
  )
  if (unpriced.length) {
    for (const [productId] of unpriced) {
      pools.set(productId, candidatesByProduct.get(productId)!)
    }
    const fallback = await findCheapest(unpriced.flatMap(([productId]) => pools.get(productId)!))
    cheapest = new Map([...cheapest, ...fallback])
  }

  const picks = new Map(
    [...pools].map(([productId, pool]) => [productId, pickWinner(pool, cheapest)])
  )

  // Tax is worked out for the winners only.
  const priced = [...picks.values()].flatMap((pick) => {
    const calculated = pick && pick.amount !== null ? calculatedByVariant.get(pick.offer.variant_id) : undefined
    return pick && calculated
      ? [{ id: pick.offer.id, product_id: pick.offer.product_id, calculated_price: { ...calculated } }]
      : []
  })
  await wrapOffersWithTaxPrices(req as unknown as CoreRequest, priced)
  const priceByOffer = new Map(priced.map((offer) => [offer.id, offer.calculated_price]))

  res.json({
    product_winners: products.map((product) => {
      const pick = picks.get(product.id)
      const seller = pick ? sellerById.get(pick.offer.seller_id) : undefined
      const price = pick ? priceByOffer.get(pick.offer.id) : undefined

      return {
        product_id: product.id as string,
        variant_count: (product.variants ?? []).length as number,
        has_higher_price: pick ? hasHigherPrice(candidatesByProduct.get(product.id) ?? [], pick.offer) : false,
        winner: pick
          ? {
              id: pick.offer.id,
              variant_id: pick.offer.variant_id,
              seller_id: pick.offer.seller_id,
              seller: seller
                ? { name: seller.name, handle: seller.handle, is_premium: Boolean(seller.is_premium) }
                : null,
              inventory_quantity: pick.offer.inventory_quantity,
              in_stock: pick.offer.inventory_quantity > 0,
              calculated_price: price ? toCardPrice(price) : null,
            }
          : null,
      }
    }),
  })
}
