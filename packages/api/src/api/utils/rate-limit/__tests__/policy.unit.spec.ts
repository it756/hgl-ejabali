import { selectRateLimitChecks, type RequestFacts } from "../policy"

const SECRET = "shared-secret"

const facts = (overrides: Partial<RequestFacts>): RequestFacts => ({
  method: "GET",
  path: "/store/products",
  callerAddress: "203.0.113.9",
  sharedSecret: SECRET,
  ...overrides,
})

const fromStorefront = (overrides: Partial<RequestFacts>) =>
  facts({ secretHeader: SECRET, shopperIpHeader: "198.51.100.7", ...overrides })

describe("selectRateLimitChecks", () => {
  it("does not limit catalogue reads from the storefront", () => {
    expect(selectRateLimitChecks(fromStorefront({}))).toEqual([])
    expect(selectRateLimitChecks(fromStorefront({ shopperIpHeader: undefined }))).toEqual([])
  })

  it("counts storefront cart and wishlist writes per shopper address", () => {
    for (const [method, path] of [
      ["POST", "/store/carts"],
      ["POST", "/store/carts/cart_1/line-items"],
      ["DELETE", "/store/wishlist/product/prod_1"],
    ]) {
      expect(selectRateLimitChecks(fromStorefront({ method, path }))).toEqual([
        { rule: "write", key: "198.51.100.7" },
      ])
    }
    expect(
      selectRateLimitChecks(fromStorefront({ method: "GET", path: "/store/carts/cart_1" }))
    ).toEqual([])
  })

  it("counts sign-in attempts per shopper address and email", () => {
    expect(
      selectRateLimitChecks(
        fromStorefront({
          method: "POST",
          path: "/auth/customer/emailpass",
          email: " Shopper@Example.com ",
        })
      )
    ).toEqual([{ rule: "auth", key: "198.51.100.7:shopper@example.com" }])
  })

  it("ignores the shopper header without the right secret", () => {
    for (const secretHeader of [undefined, "wrong", `${SECRET}x`]) {
      expect(
        selectRateLimitChecks(
          facts({
            method: "POST",
            path: "/store/carts",
            secretHeader,
            shopperIpHeader: "198.51.100.7",
          })
        )
      ).toEqual([
        { rule: "outside", key: "203.0.113.9" },
        { rule: "write", key: "203.0.113.9" },
      ])
    }
  })

  it("limits nothing when the API has no secret configured", () => {
    expect(
      selectRateLimitChecks(
        facts({
          method: "POST",
          path: "/store/carts",
          sharedSecret: "",
          secretHeader: "",
          shopperIpHeader: "198.51.100.7",
        })
      )
    ).toEqual([])
  })

  it("does not treat look-alike paths as cart writes", () => {
    expect(
      selectRateLimitChecks(fromStorefront({ method: "POST", path: "/store/carts-export" }))
    ).toEqual([])
  })
})
