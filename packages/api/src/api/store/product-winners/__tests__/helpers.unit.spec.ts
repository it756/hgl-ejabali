import {
  getListedAmount,
  hasHigherPrice,
  parseIds,
  pickWinner,
  selectPool,
  type CandidateOffer,
  type VariantCheapest,
} from "../helpers"

const offer = (id: string, overrides: Partial<CandidateOffer> = {}): CandidateOffer => ({
  id,
  product_id: "prod_1",
  variant_id: "variant_1",
  seller_id: `seller_${id}`,
  created_at: "2026-01-01T00:00:00.000Z",
  is_premium: false,
  inventory_quantity: 5,
  listed_amount: 100,
  ...overrides,
})

const cheapest = (entries: Record<string, VariantCheapest>) => new Map(Object.entries(entries))

describe("product winner helpers", () => {
  describe("selectPool", () => {
    it("keeps only offers in stock when there are any", () => {
      const offers = [offer("a", { inventory_quantity: 0 }), offer("b"), offer("c", { inventory_quantity: 0 })]

      expect(selectPool(offers).map(({ id }) => id)).toEqual(["b"])
    })

    it("falls back to every offer when none is in stock", () => {
      const offers = [offer("a", { inventory_quantity: 0 }), offer("b", { inventory_quantity: 0 })]

      expect(selectPool(offers)).toEqual(offers)
    })
  })

  describe("pickWinner", () => {
    it("takes the cheapest variant's cheapest offer", () => {
      const pool = [
        offer("a", { variant_id: "v1", listed_amount: 120 }),
        offer("b", { variant_id: "v2", listed_amount: 90 }),
        offer("c", { variant_id: "v2", listed_amount: 95 }),
      ]

      expect(
        pickWinner(pool, cheapest({ v1: { offer_id: "a", amount: 120 }, v2: { offer_id: "b", amount: 90 } }))
      ).toEqual({ offer: pool[1], amount: 90 })
    })

    it("uses the calculated amount, not the listed one, to find the cheapest", () => {
      // A price list has taken offer a below its listed price.
      const pool = [
        offer("a", { variant_id: "v1", listed_amount: 120 }),
        offer("b", { variant_id: "v2", listed_amount: 90 }),
      ]

      expect(
        pickWinner(pool, cheapest({ v1: { offer_id: "a", amount: 80 }, v2: { offer_id: "b", amount: 90 } }))?.offer.id
      ).toBe("a")
    })

    it("prefers a premium seller among offers tied on one variant", () => {
      const pool = [
        offer("a", { created_at: "2026-01-01T00:00:00.000Z" }),
        offer("b", { created_at: "2026-02-01T00:00:00.000Z", is_premium: true }),
        offer("c", { listed_amount: 101, is_premium: true }),
      ]

      expect(pickWinner(pool, cheapest({ variant_1: { offer_id: "a", amount: 100 } }))?.offer.id).toBe("b")
    })

    it("prefers the oldest offer when price and premium tie across variants", () => {
      const pool = [
        offer("a", { variant_id: "v1", created_at: "2026-03-01T00:00:00.000Z" }),
        offer("b", { variant_id: "v2", created_at: "2026-01-15T00:00:00.000Z" }),
        offer("c", { variant_id: "v3", created_at: "2026-02-01T00:00:00.000Z" }),
      ]
      const byVariant = cheapest({
        v1: { offer_id: "a", amount: 100 },
        v2: { offer_id: "b", amount: 100 },
        v3: { offer_id: "c", amount: 100 },
      })

      expect(pickWinner(pool, byVariant)?.offer.id).toBe("b")
    })

    it("gives the same winner whatever order the offers arrive in", () => {
      const pool = [offer("b"), offer("a"), offer("c")]
      const byVariant = cheapest({ variant_1: { offer_id: "c", amount: 100 } })

      expect(pickWinner(pool, byVariant)?.offer.id).toBe("a")
      expect(pickWinner([...pool].reverse(), byVariant)?.offer.id).toBe("a")
    })

    it("ignores a cheapest entry for an offer outside the pool", () => {
      const pool = [offer("a", { variant_id: "v1" })]

      expect(pickWinner(pool, cheapest({ v1: { offer_id: "gone", amount: 50 } }))).toEqual({
        offer: pool[0],
        amount: null,
      })
    })

    it("returns an unpriced winner when no offer has a price", () => {
      const pool = [
        offer("a", { listed_amount: null, created_at: "2026-02-01T00:00:00.000Z" }),
        offer("b", { listed_amount: null, created_at: "2026-01-01T00:00:00.000Z" }),
      ]

      expect(pickWinner(pool, new Map())).toEqual({ offer: pool[1], amount: null })
    })

    it("returns nothing for a product without offers", () => {
      expect(pickWinner([], new Map())).toBeNull()
    })
  })

  describe("hasHigherPrice", () => {
    it("is true when any offer, in stock or not, lists more than the winner", () => {
      const winner = offer("a")

      expect(hasHigherPrice([winner, offer("b", { listed_amount: 130, inventory_quantity: 0 })], winner)).toBe(true)
      expect(hasHigherPrice([winner, offer("b"), offer("c", { listed_amount: null })], winner)).toBe(false)
      expect(hasHigherPrice([offer("b", { listed_amount: 130 })], offer("a", { listed_amount: null }))).toBe(false)
    })
  })

  describe("getListedAmount", () => {
    it("takes the lowest single-unit price in the currency", () => {
      const prices = [
        { amount: 110, currency_code: "EUR" },
        { amount: 100, currency_code: "eur", min_quantity: 1 },
        { amount: 80, currency_code: "eur", min_quantity: 10 },
        { amount: 70, currency_code: "usd" },
        { amount: null, currency_code: "eur" },
      ]

      expect(getListedAmount(prices, "eur")).toBe(100)
      expect(getListedAmount(prices, "zmw")).toBeNull()
    })
  })

  describe("parseIds", () => {
    it("accepts one id or many, without blanks or repeats", () => {
      expect(parseIds("prod_1")).toEqual(["prod_1"])
      expect(parseIds(["prod_1", " prod_2 ", "prod_1", "", 7])).toEqual(["prod_1", "prod_2"])
      expect(parseIds(undefined)).toEqual([])
    })
  })
})
