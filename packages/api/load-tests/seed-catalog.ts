import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  ProductStatus,
  type CreateOfferDTO,
  type CreateProductDTO,
} from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"

/**
 * Grows the seeded catalogue so load tests run against realistic table sizes.
 * Run the normal seed first, then:
 *
 *   node load-tests/run-medusa.mjs exec ./load-tests/seed-catalog.ts 2000
 *
 * Products get `lt-<n>` handles. Re-running skips the ones that already exist,
 * so a larger number tops the catalogue up.
 */

const DEFAULT_PRODUCT_COUNT = 2000
const BATCH_SIZE = 50
const HANDLE_PREFIX = "lt-"
const SIZES = ["40", "41", "42", "43", "44", "45"]
const COLORS = ["Black", "White", "Grey", "Brown", "Beige", "Green", "Blue", "Red"]
const CONDITIONS = ["New", "New", "New", "Like New", "Used"]
const BRANDS = ["Northwind", "Halden", "Koru", "Vexa", "Ostra", "Brightwell", "Tamsin", "Quill"]
const MODELS = ["Trail", "Court", "Drift", "Summit", "Harbor", "Pulse", "Ridge", "Vista", "Ember", "Glide"]
const IMAGE_NAMES = [
  "meridian-twin-strap-buckle-sandal-1",
  "meridian-clog-slide-1",
  "cloudpeak-golden-slide-1",
  "apex-pool-slides-1",
  "apex-pool-slides-2",
  "strive-mule-slides-1",
  "nimbus-classic-clog-1",
  "cityline-canvas-high-top-1",
  "vantage-204-runner-1",
]
const imageUrl = (name: string) =>
  `https://cdn.jsdelivr.net/gh/mercurjs/mercur@main/static/${name}.png`

type Attribute = { id: string; handle: string; values: { id: string; name: string }[] }
type Seller = { id: string; memberId: string; stockLocationId: string }

// Deterministic PRNG (mulberry32) so every run produces the same catalogue.
const createRandom = (seed: number) => {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export default async function seedLoadTestCatalog({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const target = Number(args?.[0]) || DEFAULT_PRODUCT_COUNT

  const { data: sellerRows } = await query.graph({
    entity: "seller",
    fields: ["id", "email", "stock_locations.id"],
  })
  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id", "email"],
    filters: { email: sellerRows.map((seller) => seller.email) },
  })
  const memberByEmail = new Map(members.map((member) => [member.email, member.id]))
  const sellers: Seller[] = sellerRows
    .map((seller) => ({
      id: seller.id as string,
      memberId: memberByEmail.get(seller.email) as string,
      stockLocationId: seller.stock_locations?.[0]?.id as string,
    }))
    .filter((seller) => seller.memberId && seller.stockLocationId)

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: { name: "Marketplace Shipping" },
  })
  const shippingProfileId = profiles[0]?.id as string | undefined

  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "name", "parent_category_id"],
  })
  const leafCategories = categories.filter((category) => category.parent_category_id)

  const { data: attributeRows } = await query.graph({
    entity: "product_attribute",
    fields: ["id", "handle", "values.id", "values.name"],
    filters: { handle: ["size", "color", "condition"], product_id: null },
  })
  const attributes = new Map((attributeRows as Attribute[]).map((a) => [a.handle, a]))
  const size = attributes.get("size")
  const color = attributes.get("color")
  const condition = attributes.get("condition")

  if (!sellers.length || !shippingProfileId || !leafCategories.length || !size || !color || !condition) {
    throw new Error("Run the base seed (src/scripts/seed.ts) before seeding the load-test catalogue.")
  }

  const valueId = (attribute: Attribute, name: string) =>
    attribute.values.find((value) => value.name === name)!.id

  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["handle"],
    filters: { handle: { $like: `${HANDLE_PREFIX}%` } },
  })
  const existingHandles = new Set(existing.map((product) => product.handle))

  const pending: number[] = []
  for (let n = 1; n <= target; n++) {
    if (!existingHandles.has(`${HANDLE_PREFIX}${n}`)) {
      pending.push(n)
    }
  }
  logger.info(
    `Load-test catalogue: ${existingHandles.size} present, creating ${pending.length} to reach ${target}.`
  )

  let offersCreated = 0

  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE)

    const products: CreateProductDTO[] = batch.map((n) => {
      const handle = `${HANDLE_PREFIX}${n}`
      const category = leafCategories[n % leafCategories.length]
      const colorName = COLORS[n % COLORS.length]
      const conditionName = CONDITIONS[n % CONDITIONS.length]
      const brand = BRANDS[n % BRANDS.length]
      const model = MODELS[Math.floor(n / BRANDS.length) % MODELS.length]
      // Every tenth product comes in one size, so cards can add it to the cart directly.
      const sizes = n % 10 === 0 ? [SIZES[2]] : SIZES
      const images = [
        { url: imageUrl(IMAGE_NAMES[n % IMAGE_NAMES.length]) },
        ...(n % 2 ? [{ url: imageUrl(IMAGE_NAMES[(n + 3) % IMAGE_NAMES.length]) }] : []),
      ]

      return {
        title: `${brand} ${model} ${category.name} ${n}`,
        handle,
        description: `${brand} ${model} in ${colorName}. Generated for load testing.`,
        category_ids: [category.id],
        weight: 1200,
        status: ProductStatus.PUBLISHED,
        thumbnail: images[0].url,
        images,
        attributes: [
          { id: size.id, value_ids: sizes.map((name) => valueId(size, name)) },
          { id: color.id, value_ids: [valueId(color, colorName)] },
          { id: condition.id, value_ids: [valueId(condition, conditionName)] },
        ],
        variants: sizes.map((name) => ({
          title: `EU ${name}`,
          sku: `LT${n}-EU${name}`,
          options: { Size: name, Color: colorName, Condition: conditionName },
        })),
      }
    })

    await createProductsWorkflow(container).run({
      input: { created_by: sellers[0].memberId, products },
    })

    const { data: created } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "variants.id", "variants.sku"],
      filters: { handle: products.map((product) => product.handle as string) },
    })

    const offers: CreateOfferDTO[] = []
    for (const product of created) {
      const n = Number(String(product.handle).slice(HANDLE_PREFIX.length))
      const random = createRandom(n)
      const basePrice = 40 + Math.floor(random() * 200)
      const sellerCount = 1 + Math.floor(random() * sellers.length)
      const firstSeller = Math.floor(random() * sellers.length)

      for (let s = 0; s < sellerCount; s++) {
        const seller = sellers[(firstSeller + s) % sellers.length]
        const eur = Math.max(1, Math.round(basePrice * (0.85 + random() * 0.3)))

        for (const variant of product.variants as { id: string; sku: string }[]) {
          const sku = `OFFER-${seller.id.slice(-4)}-${variant.sku}`
          offers.push({
            seller_id: seller.id,
            created_by: seller.memberId,
            sku,
            variant_id: variant.id,
            shipping_profile_id: shippingProfileId,
            inventory_items: [
              {
                sku,
                stock_levels: [
                  { location_id: seller.stockLocationId, stocked_quantity: 1000000 },
                ],
              },
            ],
            prices: [
              { amount: eur, currency_code: "eur" },
              { amount: Math.round(eur * 1.08), currency_code: "usd" },
            ],
          })
        }
      }
    }

    await createOffersWorkflow(container).run({ input: { offers } })
    offersCreated += offers.length

    logger.info(
      `Load-test catalogue: ${Math.min(start + BATCH_SIZE, pending.length)}/${pending.length} products, ${offersCreated} offers.`
    )
  }

  logger.info("Load-test catalogue finished.")
}
