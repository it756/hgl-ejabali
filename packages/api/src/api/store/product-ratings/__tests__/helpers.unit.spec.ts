import { parseProductIds, summariseRatings } from "../helpers"

describe("product ratings helpers", () => {
  describe("summariseRatings", () => {
    it("averages published reviews only", () => {
      const result = summariseRatings([
        {
          id: "prod_1",
          reviews: [
            { rating: 5, status: "published" },
            { rating: 4, status: "published" },
            { rating: 1, status: "pending" },
            { rating: 1, status: "rejected" },
          ],
        },
      ])

      expect(result).toEqual([{ product_id: "prod_1", rating: 4.5, count: 2 }])
    })

    it("leaves out products without a published review", () => {
      const result = summariseRatings([
        { id: "prod_none" },
        { id: "prod_empty", reviews: [] },
        { id: "prod_pending", reviews: [{ rating: 5, status: "pending" }, null] },
      ])

      expect(result).toEqual([])
    })

    it("rounds the average to one decimal place", () => {
      const result = summariseRatings([
        {
          id: "prod_1",
          reviews: [
            { rating: 5, status: "published" },
            { rating: 4, status: "published" },
            { rating: 4, status: "published" },
          ],
        },
      ])

      expect(result).toEqual([{ product_id: "prod_1", rating: 4.3, count: 3 }])
    })
  })

  describe("parseProductIds", () => {
    it("accepts a single id or a list and removes duplicates and blanks", () => {
      expect(parseProductIds("prod_1")).toEqual(["prod_1"])
      expect(parseProductIds(["prod_1", "prod_2", "prod_1", ""])).toEqual(["prod_1", "prod_2"])
      expect(parseProductIds(undefined)).toEqual([])
      expect(parseProductIds([{ nested: "prod_1" }])).toEqual([])
    })
  })
})
