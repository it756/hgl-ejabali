import { withIdTieBreaker } from "../middleware"

describe("withIdTieBreaker", () => {
  it("adds the id after the requested sort key", () => {
    expect(withIdTieBreaker({ created_at: "DESC" })).toEqual({ created_at: "DESC", id: "ASC" })
    expect(Object.keys(withIdTieBreaker({ title: "ASC" })!)).toEqual(["title", "id"])
  })

  it("leaves an order that already sorts by id, and an unsorted list, alone", () => {
    expect(withIdTieBreaker({ id: "DESC" })).toEqual({ id: "DESC" })
    expect(withIdTieBreaker(undefined)).toBeUndefined()
    expect(withIdTieBreaker({})).toEqual({})
  })
})