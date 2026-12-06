/** Attribute types whose values come from a fixed list, so they can be grouped on. */
const LIST_TYPES = new Set(["single_select", "multi_select", "toggle"])

export type SummaryProduct = {
  id: string
  thumbnail?: string | null
  collection_id?: string | null
  categories?: ({ id: string } | null)[] | null
  product_attribute_values?:
    | ({
        name: string
        attribute?: {
          handle?: string | null
          name: string
          type: string
          is_variant_axis?: boolean | null
          is_filterable?: boolean | null
          rank?: number | null
        } | null
      } | null)[]
    | null
}

export type FacetValue = {
  value: string
  count: number
  /** Photo of the newest product with this value. */
  image_url: string | null
}

export type Facet = {
  handle: string
  name: string
  /** `option` attributes create variants (size, colour); `group` attributes only describe. */
  kind: "group" | "option"
  rank: number
  values: FacetValue[]
}

export type CategoryCount = {
  id: string
  product_count: number
  /** Photo of the newest product in the category. */
  product_image_url: string | null
  facets: Facet[]
}

export type ProductSummary = {
  categories: CategoryCount[]
  collections: { id: string; product_count: number }[]
  facets: Facet[]
}

type FacetBuilder = Omit<Facet, "values"> & { values: Map<string, FacetValue> }
type FacetIndex = Map<string, FacetBuilder>

const compareValues = (a: FacetValue, b: FacetValue) =>
  b.count - a.count || a.value.localeCompare(b.value, undefined, { numeric: true })

const finishFacets = (index: FacetIndex): Facet[] =>
  [...index.values()]
    .map((facet) => ({ ...facet, values: [...facet.values.values()].sort(compareValues) }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))

const addToFacets = (index: FacetIndex, product: SummaryProduct) => {
  // A product can hold a value once only, however the link rows arrive.
  const seen = new Set<string>()

  for (const entry of product.product_attribute_values ?? []) {
    const attribute = entry?.attribute
    if (!entry || !attribute?.handle || !attribute.is_filterable || !LIST_TYPES.has(attribute.type)) {
      continue
    }

    const key = `${attribute.handle}\u0000${entry.name}`
    if (seen.has(key)) {
      continue
    }
    seen.add(key)

    let facet = index.get(attribute.handle)
    if (!facet) {
      facet = {
        handle: attribute.handle,
        name: attribute.name,
        kind: attribute.is_variant_axis ? "option" : "group",
        rank: attribute.rank ?? 0,
        values: new Map(),
      }
      index.set(attribute.handle, facet)
    }

    const value = facet.values.get(entry.name)
    if (value) {
      value.count++
      value.image_url ??= product.thumbnail ?? null
    } else {
      facet.values.set(entry.name, {
        value: entry.name,
        count: 1,
        image_url: product.thumbnail ?? null,
      })
    }
  }
}

/**
 * Counts products per category, collection and attribute value. Pass products
 * newest first: the first photo seen for a category or value is the one kept.
 */
export const summariseProducts = (products: SummaryProduct[]): ProductSummary => {
  const categories = new Map<
    string,
    { product_count: number; product_image_url: string | null; facets: FacetIndex }
  >()
  const collections = new Map<string, number>()
  const facets: FacetIndex = new Map()

  for (const product of products) {
    addToFacets(facets, product)

    if (product.collection_id) {
      collections.set(product.collection_id, (collections.get(product.collection_id) ?? 0) + 1)
    }

    for (const category of product.categories ?? []) {
      if (!category) {
        continue
      }
      let entry = categories.get(category.id)
      if (!entry) {
        entry = { product_count: 0, product_image_url: null, facets: new Map() }
        categories.set(category.id, entry)
      }
      entry.product_count++
      entry.product_image_url ??= product.thumbnail ?? null
      addToFacets(entry.facets, product)
    }
  }

  return {
    categories: [...categories].map(([id, entry]) => ({
      id,
      product_count: entry.product_count,
      product_image_url: entry.product_image_url,
      facets: finishFacets(entry.facets),
    })),
    collections: [...collections].map(([id, product_count]) => ({ id, product_count })),
    facets: finishFacets(facets),
  }
}

type MediaOwner = {
  media_images?: ({ url?: string | null; is_thumbnail?: boolean | null } | null)[] | null
  metadata?: Record<string, unknown> | null
}

/** Image set in the admin panel: the marked thumbnail, else the first image, else `metadata.image_url`. */
export const pickAdminImage = (owner: MediaOwner): string | null => {
  const images = (owner.media_images ?? []).filter(
    (image): image is { url: string; is_thumbnail?: boolean | null } => Boolean(image?.url)
  )
  const fromMedia = (images.find((image) => image.is_thumbnail) ?? images[0])?.url
  const fromMetadata = owner.metadata?.image_url

  return fromMedia ?? (typeof fromMetadata === "string" && fromMetadata ? fromMetadata : null)
}

const firstString = (value: unknown): string | undefined => {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === "string" && first.trim() ? first.trim() : undefined
}

export type BrowseSummaryScope = {
  q?: string
  collection_id?: string
  seller_id?: string
}

/** The listing a summary is for; empty means the whole catalogue. */
export const parseScope = (query: Record<string, unknown>): BrowseSummaryScope => {
  const scope: BrowseSummaryScope = {}
  for (const key of ["q", "collection_id", "seller_id"] as const) {
    const value = firstString(query[key])
    if (value) {
      scope[key] = value
    }
  }
  return scope
}
