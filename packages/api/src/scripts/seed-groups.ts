import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { AttributeType } from "@mercurjs/types"
import {
  createAndLinkProductAttributesToProductWorkflow,
  createProductAttributesWorkflow,
} from "@mercurjs/core/workflows"

/**
 * Example descriptive attributes that group products below the category tree.
 * They are filterable but create no variants. Sellers pick from these lists in
 * the vendor panel; this script gives existing products a value so listings
 * have something to group by.
 *
 *   medusa exec ./src/scripts/seed-groups.ts
 *
 * Safe to re-run: attributes that exist are kept, and only products without a
 * value for a group get one.
 */
const GROUP_DEFS = [
  {
    name: "Style",
    handle: "style",
    type: AttributeType.SINGLE_SELECT,
    values: ["Casual", "Sport", "Formal", "Outdoor"],
  },
  {
    name: "Occasion",
    handle: "occasion",
    type: AttributeType.MULTI_SELECT,
    values: ["Everyday", "Work", "Party", "Travel"],
  },
  {
    name: "Gender",
    handle: "gender",
    type: AttributeType.SINGLE_SELECT,
    values: ["Men", "Women", "Unisex", "Kids"],
  },
]
// After the seeded Size, Color and Condition (ranks 0 to 2).
const FIRST_RANK = 3
const PAGE_SIZE = 200

type GroupAttribute = {
  id: string
  handle: string
  values: { id: string; name: string }[]
}

type Container = ExecArgs["container"]

// The same product always gets the same values, whichever database it is in.
const hash = (text: string) => {
  let value = 0
  for (let i = 0; i < text.length; i++) {
    value = (value * 31 + text.charCodeAt(i)) >>> 0
  }
  return value
}

const loadGroups = async (container: Container) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_attribute",
    fields: ["id", "handle", "values.id", "values.name"],
    filters: { handle: GROUP_DEFS.map((group) => group.handle), product_id: null },
  })
  return new Map((data as GroupAttribute[]).map((attribute) => [attribute.handle, attribute]))
}

export async function seedProductGroups(container: Container) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  let groups = await loadGroups(container)
  const missing = GROUP_DEFS.filter((group) => !groups.has(group.handle))

  if (missing.length) {
    await createProductAttributesWorkflow(container).run({
      input: {
        attributes: missing.map((group) => ({
          name: group.name,
          handle: group.handle,
          type: group.type,
          is_variant_axis: false,
          is_filterable: true,
          rank: FIRST_RANK + GROUP_DEFS.indexOf(group),
          values: group.values.map((name, rank) => ({ name, rank })),
        })),
      },
    })
    groups = await loadGroups(container)
    logger.info(`Created group attributes: ${missing.map((group) => group.name).join(", ")}.`)
  }

  let updated = 0
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "product_attribute_values.attribute.handle"],
      // Ids are unique, so pages never overlap or skip (creation times can tie).
      pagination: { take: PAGE_SIZE, skip, order: { id: "ASC" } },
    })

    for (const product of products) {
      const held = new Set(
        (product.product_attribute_values ?? []).map((value) => value?.attribute?.handle)
      )
      const add = GROUP_DEFS.filter((group) => !held.has(group.handle)).map((group) => {
        const attribute = groups.get(group.handle)!
        // Hashed per group, so a product's style says nothing about its gender.
        const seed = hash(`${product.handle ?? product.id}:${group.handle}`)
        const pick = (offset: number) =>
          attribute.values.find(
            (value) => value.name === group.values[(seed + offset) % group.values.length]
          )!.id
        const valueIds = [pick(0)]
        // Some products suit two occasions.
        if (group.type === AttributeType.MULTI_SELECT && seed % 3 === 0) {
          valueIds.push(pick(1))
        }
        return { id: attribute.id, value_ids: valueIds }
      })

      if (add.length) {
        await createAndLinkProductAttributesToProductWorkflow(container).run({
          input: { product_id: product.id, add },
        })
        updated++
      }
    }

    if (products.length < PAGE_SIZE) {
      break
    }
    logger.info(`Group attributes: ${skip + products.length} products checked, ${updated} updated.`)
  }

  logger.info(`Group attributes finished: ${updated} products updated.`)
}

export default async function seedGroups({ container }: ExecArgs) {
  await seedProductGroups(container)
}
