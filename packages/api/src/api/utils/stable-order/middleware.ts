import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

type Order = Record<string, unknown>

/**
 * Adds the id as the last sort key. Products created together share a
 * `created_at`, and without a tie-breaker the database may return them in a
 * different order for each page size, so a listing reshuffles as it grows.
 */
export const withIdTieBreaker = (order: Order | undefined): Order | undefined =>
  !order || !Object.keys(order).length || "id" in order ? order : { ...order, id: "ASC" }

/** Makes the order of a sorted list route stable from one request to the next. */
export const stableListOrder = (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const pagination = req.queryConfig?.pagination as { order?: Order } | undefined
  if (pagination) {
    pagination.order = withIdTieBreaker(pagination.order)
  }
  next()
}