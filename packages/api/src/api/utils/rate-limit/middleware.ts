import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import Redis from "ioredis"
import {
  RateLimiterAbstract,
  RateLimiterMemory,
  RateLimiterRedis,
  RateLimiterRes,
} from "rate-limiter-flexible"

import {
  RATE_LIMITS,
  SHOPPER_IP_HEADER,
  STOREFRONT_SECRET_HEADER,
  selectRateLimitChecks,
  type RateLimitRule,
} from "./policy"

const FAILURE_LOG_INTERVAL_MS = 60_000

let limiters: Record<RateLimitRule, RateLimiterAbstract> | undefined
let storeReady: Promise<unknown> = Promise.resolve()
let lastFailureLog = 0
let warnedNoSecret = false

// Redis keeps one count for every API instance; without it each process counts alone.
const getLimiters = () => {
  if (limiters) {
    return limiters
  }

  const redisUrl =
    process.env.REDIS_ENABLED === "true" ? process.env.REDIS_URL : undefined
  const storeClient = redisUrl
    ? new Redis(redisUrl, {
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        lazyConnect: true,
      })
    : undefined

  if (storeClient) {
    // ioredis emits connection errors; unhandled they would crash the process.
    storeClient.on("error", () => undefined)
    // Requests wait for the first connection, so none slips through uncounted.
    storeReady = storeClient.connect().catch(() => undefined)
  }

  const build = (rule: RateLimitRule) => {
    const options = { keyPrefix: `ratelimit:${rule}`, ...RATE_LIMITS[rule] }
    return storeClient
      ? new RateLimiterRedis({ storeClient, ...options })
      : new RateLimiterMemory(options)
  }

  limiters = { auth: build("auth"), write: build("write"), outside: build("outside") }
  return limiters
}

const headerValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value

export const rateLimit = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  if (!process.env.STOREFRONT_SHARED_SECRET && !warnedNoSecret) {
    warnedNoSecret = true
    console.warn(
      "[rate-limit] STOREFRONT_SHARED_SECRET is not set, so requests are not rate limited."
    )
  }

  const body = (req.body ?? {}) as { email?: unknown; identifier?: unknown }
  const email = [body.email, body.identifier].find(
    (value): value is string => typeof value === "string"
  )

  const checks = selectRateLimitChecks({
    method: req.method,
    path: req.baseUrl + req.path,
    callerAddress: req.ip ?? req.socket?.remoteAddress ?? "unknown",
    secretHeader: headerValue(req.headers[STOREFRONT_SECRET_HEADER]),
    shopperIpHeader: headerValue(req.headers[SHOPPER_IP_HEADER]),
    sharedSecret: process.env.STOREFRONT_SHARED_SECRET,
    email,
  })

  try {
    for (const { rule, key } of checks) {
      const limiter = getLimiters()[rule]
      await storeReady
      await limiter.consume(key)
    }
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.max(1, Math.ceil(error.msBeforeNext / 1000))
      res.setHeader("Retry-After", String(retryAfter))
      res.status(429).json({
        type: "rate_limited",
        message: `Too many requests. Try again in ${retryAfter} seconds.`,
      })
      return
    }

    // The limiter's store is down: let shoppers through rather than block the shop.
    if (Date.now() - lastFailureLog > FAILURE_LOG_INTERVAL_MS) {
      lastFailureLog = Date.now()
      console.error("[rate-limit] store unavailable, requests are not limited:", error)
    }
  }

  next()
}
