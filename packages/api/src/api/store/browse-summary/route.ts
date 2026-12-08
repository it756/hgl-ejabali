import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  Modules,
  useCache,
} from "@medusajs/framework/utils"

import {
  parseScope,
  pickAdminImage,
  summariseProducts,
  type BrowseSummaryScope,
  type SummaryProduct,
} from "./helpers"

const BATCH_SIZE = 500
// A scoped summary (search, collection, seller) is built per request, so it is capped.
const MAX_SCOPED_PRODUCTS = 2000
const MAX_SELLER_OFFERS = 20000
const CACHE_TTL_SECONDS = 3600
const SCOPED_CACHE_TTL_SECONDS = 300
const SUMMARY_CACHE_TAGS = ["Product:list:*", "ProductCategory:list:*", "ProductCollection:list:*"]
const LOCK_KEY = "store-browse-summary"
const LOCK_TIMEOUT_SECONDS = 60

const PRODUCT_FIELDS = [
  "id",
  "thumbnail",
  "collection_id",
  "categories.id",
  "product_attribute_values.name",
  "product_attribute_values.attribute.handle",
  "product_attribute_values.attribute.name",
  "product_attribute_values.attribute.type",
  "product_attribute_values.attribute.is_variant_axis",
  "product_attribute_values.attribute.is_filterable",
  "product_attribute_values.attribute.rank",
]

type Query = {
  graph: (config: Record<string, unknown>) => Promise<{
    data: Record<string, any>[]
    metadata?: { count?: number }
  }>
}

const readProducts = async (
  query: Query,
  filters: Record<string, unknown>,
  limit?: number
) => {
  const products: SummaryProduct[] = []
  let total = 0

  for (let skip = 0; ; skip += BATCH_SIZE) {
    const { data, metadata } = await query.graph({
      entity: "product",
      fields: PRODUCT_FIELDS,
      filters,
      // Newest first, so the first photo seen for a category is its newest product's.
      // The id breaks ties: without it, products created together can be skipped
      // or read twice across batches.
      pagination: { take: BATCH_SIZE, skip, order: { created_at: "DESC", id: "ASC" } },
    })
    products.push(...(data as SummaryProduct[]))
    total = metadata?.count ?? products.length

    if (data.length < BATCH_SIZE || (limit && products.length >= limit)) {
      break
    }
  }

  return { products, total }
}

const buildSummary = async (query: Query, scope: BrowseSummaryScope) => {
  const filters: Record<string, unknown> = { status: "published" }
  const scoped = Object.keys(scope).length > 0

  if (scope.q) {
    filters.q = scope.q
  }
  if (scope.collection_id) {
    filters.collection_id = scope.collection_id
  }
  if (scope.category_id) {
    filters.categories = { id: scope.category_id }
  }
  if (scope.seller_id) {
    // A seller's products are the ones it has offers for.
    const { data: offers } = await query.graph({
      entity: "offer",
      fields: ["product_id"],
      filters: { seller_id: scope.seller_id },
      pagination: { take: MAX_SELLER_OFFERS },
    })
    filters.id = [...new Set(offers.map((offer) => offer.product_id as string))]
  }

  const noSellerProducts = Array.isArray(filters.id) && !filters.id.length
  const [{ products, total }, { data: categories }, { data: collections }] =
    await Promise.all([
      noSellerProducts
        ? { products: [] as SummaryProduct[], total: 0 }
        : readProducts(query, filters, scoped ? MAX_SCOPED_PRODUCTS : undefined),
      query.graph({
        entity: "product_category",
        fields: ["id", "metadata", "media_images.url", "media_images.is_thumbnail"],
        filters: { is_active: true, is_internal: false },
      }),
      query.graph({
        entity: "product_collection",
        fields: ["id", "media_images.url", "media_images.is_thumbnail"],
      }),
    ])

  const summary = summariseProducts(products)
  const countsByCategory = new Map(summary.categories.map((entry) => [entry.id, entry]))
  const countsByCollection = new Map(
    summary.collections.map((entry) => [entry.id, entry.product_count])
  )

  return {
    product_count: total,
    // False when the scope matched more products than were read; counts are then partial.
    complete: products.length >= total,
    // Only categories shoppers can see: inactive and internal ones are left out.
    categories: categories.map((category) => ({
      id: category.id as string,
      product_count: countsByCategory.get(category.id)?.product_count ?? 0,
      image_url: pickAdminImage(category),
      product_image_url: countsByCategory.get(category.id)?.product_image_url ?? null,
      collections: countsByCategory.get(category.id)?.collections ?? [],
      facets: countsByCategory.get(category.id)?.facets ?? [],
    })),
    collections: collections.map((collection) => ({
      id: collection.id as string,
      product_count: countsByCollection.get(collection.id) ?? 0,
      image_url: pickAdminImage(collection),
    })),
    facets: summary.facets,
  }
}

/**
 * GET /store/browse-summary
 * GET /store/browse-summary?q=boots | ?collection_id=pcol_1 | ?seller_id=sel_1
 *   each optionally narrowed with &category_id[]=pcat_1
 *
 * Product counts and pictures per category, collection and attribute value,
 * for the listing pages' narrowing tiles, chips and filter panel. The store
 * API has no counts, so this reads the published products once and adds up.
 *
 * Without a scope it covers the whole catalogue and is cached; product,
 * category and collection changes clear it. Seller and collection summaries
 * are cached the same way for a few minutes.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as unknown as Query
  const scope = parseScope(req.query as Record<string, unknown>)

  if (Object.keys(scope).length) {
    // A search is built on request; a seller's or a collection's summary is
    // asked for by every visitor of that page, so it is kept for a while.
    const browseSummary = scope.q
      ? await buildSummary(query, scope)
      : await useCache(() => buildSummary(query, scope), {
          enable: true,
          key: ["store:browse-summary", JSON.stringify(scope)],
          tags: SUMMARY_CACHE_TAGS,
          ttl: SCOPED_CACHE_TTL_SECONDS,
          container: req.scope,
        })

    res.json({ browse_summary: browseSummary })
    return
  }

  // One request rebuilds an expired summary; the rest wait and read its result.
  const browseSummary = await req.scope
    .resolve(Modules.LOCKING)
    .execute(
      LOCK_KEY,
      () =>
        useCache(() => buildSummary(query, {}), {
          enable: true,
          key: ["store:browse-summary"],
          tags: SUMMARY_CACHE_TAGS,
          ttl: CACHE_TTL_SECONDS,
          container: req.scope,
        }),
      { timeout: LOCK_TIMEOUT_SECONDS }
    )

  res.json({ browse_summary: browseSummary })
}
