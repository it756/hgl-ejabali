import { parseScope, pickAdminImage, summariseProducts, type SummaryProduct } from "../helpers"

const attribute = (handle: string, overrides: Record<string, unknown> = {}) => ({
  handle,
  name: handle.charAt(0).toUpperCase() + handle.slice(1),
  type: "multi_select",
  is_variant_axis: false,
  is_filterable: true,
  rank: 0,
  ...overrides,
})

const product = (
  id: string,
  categoryId: string | null,
  values: [handle: string, value: string, overrides?: Record<string, unknown>][],
  extra: Partial<SummaryProduct> = {}
): SummaryProduct => ({
  id,
  thumbnail: `${id}.png`,
  categories: categoryId ? [{ id: categoryId }] : [],
  product_attribute_values: values.map(([handle, name, overrides]) => ({
    name,
    attribute: attribute(handle, overrides),
  })),
  ...extra,
})

describe("browse summary helpers", () => {
  describe("summariseProducts", () => {
    it("counts products per category and keeps the newest photo", () => {
      const { categories } = summariseProducts([
        product("newest", "cat_a", []),
        product("older", "cat_a", []),
        product("other", "cat_b", [], { thumbnail: null }),
        product("loose", null, []),
      ])

      expect(categories.map(({ facets, ...rest }) => rest)).toEqual([
        { id: "cat_a", product_count: 2, product_image_url: "newest.png", collections: [] },
        { id: "cat_b", product_count: 1, product_image_url: null, collections: [] },
      ])
    })

    it("counts attribute values per category and overall", () => {
      const summary = summariseProducts([
        product("p1", "cat_a", [["style", "Casual"], ["size", "42", { is_variant_axis: true, rank: 1 }]]),
        product("p2", "cat_a", [["style", "Formal"], ["size", "42", { is_variant_axis: true, rank: 1 }]]),
        product("p3", "cat_b", [["style", "Casual"]]),
      ])

      expect(summary.facets).toEqual([
        {
          handle: "style",
          name: "Style",
          kind: "group",
          rank: 0,
          values: [
            { value: "Casual", count: 2, image_url: "p1.png" },
            { value: "Formal", count: 1, image_url: "p2.png" },
          ],
        },
        {
          handle: "size",
          name: "Size",
          kind: "option",
          rank: 1,
          values: [{ value: "42", count: 2, image_url: "p1.png" }],
        },
      ])

      const catB = summary.categories.find(({ id }) => id === "cat_b")
      expect(catB?.facets).toEqual([
        {
          handle: "style",
          name: "Style",
          kind: "group",
          rank: 0,
          values: [{ value: "Casual", count: 1, image_url: "p3.png" }],
        },
      ])
    })

    it("leaves out attributes that are not filterable lists", () => {
      const { facets } = summariseProducts([
        product("p1", "cat_a", [
          ["care", "Hand wash", { type: "text" }],
          ["material", "Cotton", { is_filterable: false }],
          ["weight", "400", { type: "unit" }],
          ["vegan", "true", { type: "toggle" }],
        ]),
      ])

      expect(facets.map(({ handle }) => handle)).toEqual(["vegan"])
    })

    it("counts a value once per product and skips broken link rows", () => {
      const { facets } = summariseProducts([
        {
          id: "p1",
          product_attribute_values: [
            { name: "Casual", attribute: attribute("style") },
            { name: "Casual", attribute: attribute("style") },
            { name: "Orphan", attribute: null },
            null,
          ],
        },
      ])

      expect(facets[0].values).toEqual([{ value: "Casual", count: 1, image_url: null }])
    })

    it("orders values by count, then naturally", () => {
      const { facets } = summariseProducts([
        product("p1", null, [["size", "10"], ["size", "9"], ["size", "41"]]),
        product("p2", null, [["size", "41"]]),
      ])

      expect(facets[0].values.map(({ value }) => value)).toEqual(["41", "9", "10"])
    })

    it("counts products per collection", () => {
      const { collections } = summariseProducts([
        product("p1", null, [], { collection_id: "col_a" }),
        product("p2", null, [], { collection_id: "col_a" }),
        product("p3", null, []),
      ])

      expect(collections).toEqual([{ id: "col_a", product_count: 2 }])
    })

    it("counts each category's collections", () => {
      const { categories } = summariseProducts([
        product("p1", "cat_a", [], { collection_id: "col_a" }),
        product("p2", "cat_a", [], { collection_id: "col_a" }),
        product("p3", "cat_a", [], { collection_id: "col_b" }),
        product("p4", "cat_b", []),
      ])

      expect(categories.map(({ id, collections }) => ({ id, collections }))).toEqual([
        {
          id: "cat_a",
          collections: [
            { id: "col_a", product_count: 2 },
            { id: "col_b", product_count: 1 },
          ],
        },
        { id: "cat_b", collections: [] },
      ])
    })
  })

  describe("pickAdminImage", () => {
    it("prefers the marked thumbnail, then the first image, then metadata", () => {
      expect(
        pickAdminImage({
          media_images: [{ url: "first.png" }, { url: "thumb.png", is_thumbnail: true }],
          metadata: { image_url: "meta.png" },
        })
      ).toBe("thumb.png")
      expect(pickAdminImage({ media_images: [null, { url: "first.png" }] })).toBe("first.png")
      expect(pickAdminImage({ media_images: [], metadata: { image_url: "meta.png" } })).toBe("meta.png")
      expect(pickAdminImage({ metadata: { image_url: 42 } })).toBeNull()
    })
  })

  describe("parseScope", () => {
    it("keeps only the listing filters that are set", () => {
      expect(parseScope({ q: " boots ", collection_id: ["col_1", "col_2"], seller_id: "", limit: "5" })).toEqual({
        q: "boots",
        collection_id: "col_1",
      })
      expect(parseScope({})).toEqual({})
    })

    it("narrows a scope to categories, but categories alone are not a scope", () => {
      expect(parseScope({ q: "boots", category_id: ["cat_a", " ", "cat_b"] })).toEqual({
        q: "boots",
        category_id: ["cat_a", "cat_b"],
      })
      expect(parseScope({ seller_id: "sel_1", category_id: "cat_a" })).toEqual({
        seller_id: "sel_1",
        category_id: ["cat_a"],
      })
      expect(parseScope({ category_id: ["cat_a"] })).toEqual({})
    })
  })
})
