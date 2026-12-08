import { timingSafeEqual } from "crypto"

export const STOREFRONT_SECRET_HEADER = "x-storefront-secret"
export const SHOPPER_IP_HEADER = "x-shopper-ip"

export type RateLimitRule = "auth" | "write" | "outside"

/** Requests allowed per window, per key. */
export const RATE_LIMITS: Record<RateLimitRule, { points: number; duration: number }> = {
  // Login, register and password reset, per shopper address and email.
  auth: { points: 10, duration: 60 },
  // Cart and wishlist changes, per shopper address.
  write: { points: 60, duration: 60 },
  // Everything from callers other than the storefront, per caller address.
  outside: { points: 600, duration: 60 },
}

export type RequestFacts = {
  method: string
  path: string
  /** Address the request arrived from. */
  callerAddress: string
  secretHeader?: string
  shopperIpHeader?: string
  /** Shared secret configured on the API; empty when none is set. */
  sharedSecret?: string
  email?: string
}

export type RateLimitCheck = { rule: RateLimitRule; key: string }

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])
const WRITE_PATHS = ["/store/carts", "/store/wishlist"]
const AUTH_PATH = "/auth/customer"

const secretsMatch = (given: string | undefined, expected: string | undefined) => {
  if (!given || !expected) {
    return false
  }
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

const underPath = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`)

/**
 * The storefront calls the API from its own server, so every shopper arrives
 * from one address. It names the shopper's address in a header, which is
 * believed only alongside the shared secret.
 *
 * Without a configured secret the API cannot tell shoppers apart, and limiting
 * by address would throttle the whole storefront as one caller, so nothing is
 * limited.
 */
export const selectRateLimitChecks = (facts: RequestFacts): RateLimitCheck[] => {
  if (!facts.sharedSecret) {
    return []
  }

  const method = facts.method.toUpperCase()
  const trusted = secretsMatch(facts.secretHeader, facts.sharedSecret)
  const shopper = trusted ? facts.shopperIpHeader?.trim() || null : facts.callerAddress

  const checks: RateLimitCheck[] = []

  if (!trusted) {
    checks.push({ rule: "outside", key: facts.callerAddress })
  }

  if (method === "POST" && underPath(facts.path, AUTH_PATH)) {
    const email = facts.email?.trim().toLowerCase() || "unknown"
    checks.push({ rule: "auth", key: `${shopper ?? "unknown"}:${email}` })
  } else if (
    shopper &&
    WRITE_METHODS.has(method) &&
    WRITE_PATHS.some((prefix) => underPath(facts.path, prefix))
  ) {
    checks.push({ rule: "write", key: shopper })
  }

  return checks
}
