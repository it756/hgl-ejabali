import { dropGroupSelections, intersectProductIds, normaliseSelection } from "../filters"

const optionClause = (...values: string[]) => ({ variants: { options: { value: values } } })

describe("group filter helpers", () => {
  describe("normaliseSelection", () => {
    it("accepts comma lists and repeated keys, and drops blanks", () => {
      expect(
        normaliseSelection({ style: "Casual, Formal", size: ["42", " "], empty: "", color: ",," })
      ).toEqual({ style: ["Casual", "Formal"], size: ["42"] })
      expect(normaliseSelection(undefined)).toEqual({})
    })
  })

  describe("dropGroupSelections", () => {
    it("removes group clauses the core middleware already wrote, keeping the rest", () => {
      const filters = {
        status: "published",
        $and: [optionClause("42"), optionClause("Casual", "Formal"), { title: "x" }],
      }

      expect(dropGroupSelections(filters, { style: ["Casual", "Formal"] })).toEqual({
        status: "published",
        $and: [optionClause("42"), { title: "x" }],
      })
      expect(filters.$and).toHaveLength(3)
    })

    it("removes one clause per group when two selections look alike", () => {
      const filters = { $and: [optionClause("true"), optionClause("true")] }

      expect(dropGroupSelections(filters, { vegan: ["true"] })).toEqual({
        $and: [optionClause("true")],
      })
    })

    it("removes groups from the raw attributes when core has not run yet", () => {
      expect(
        dropGroupSelections(
          { attributes: { style: "Casual", size: "42" } },
          { style: ["Casual"] }
        )
      ).toEqual({ attributes: { size: "42" } })
      expect(dropGroupSelections({ attributes: { style: "Casual" } }, { style: ["Casual"] })).toEqual({})
    })

    it("drops an emptied $and", () => {
      expect(dropGroupSelections({ $and: [optionClause("Casual")] }, { style: ["Casual"] })).toEqual({})
    })
  })

  describe("intersectProductIds", () => {
    it("keeps products that match every group", () => {
      expect(intersectProductIds([["a", "b", "c"], ["b", "c", "d"]], undefined).sort()).toEqual(["b", "c"])
    })

    it("stays within an id filter the request already has", () => {
      expect(intersectProductIds([["a", "b"]], ["b", "z"])).toEqual(["b"])
      expect(intersectProductIds([["a", "b"]], "a")).toEqual(["a"])
    })

    it("returns nothing when one group matches nothing", () => {
      expect(intersectProductIds([["a"], []], undefined)).toEqual([])
    })
  })
})
