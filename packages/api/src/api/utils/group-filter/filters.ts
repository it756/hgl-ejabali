export type AttributeSelection = Record<string, string[]>

type Filters = Record<string, unknown>

const isOptionClause = (clause: unknown): clause is { variants: { options: { value: string[] } } } => {
  const value = (clause as any)?.variants?.options?.value
  return Array.isArray(value)
}

const sameValues = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])

/** `attributes[style]=Casual,Formal` and repeated keys both become `["Casual", "Formal"]`. */
export const normaliseSelection = (attributes: unknown): AttributeSelection => {
  const selection: AttributeSelection = {}
  if (!attributes || typeof attributes !== "object") {
    return selection
  }

  for (const [handle, raw] of Object.entries(attributes as Record<string, unknown>)) {
    const values = (Array.isArray(raw) ? raw : String(raw).split(","))
      .map((value) => String(value).trim())
      .filter(Boolean)
    if (values.length) {
      selection[handle] = values
    }
  }

  return selection
}

/**
 * Takes the descriptive attributes out of the product filters, wherever the
 * core middleware has left them: still under `attributes` if it has not run,
 * or already rewritten into variant-option clauses under `$and` if it has.
 * Variant options cannot match a descriptive attribute, so left in place the
 * clause would empty the result.
 */
export const dropGroupSelections = (filters: Filters, groups: AttributeSelection): Filters => {
  const next: Filters = { ...filters }

  if (next.attributes && typeof next.attributes === "object") {
    const remaining = Object.fromEntries(
      Object.entries(next.attributes as Record<string, unknown>).filter(
        ([handle]) => !(handle in groups)
      )
    )
    if (Object.keys(remaining).length) {
      next.attributes = remaining
    } else {
      delete next.attributes
    }
  }

  if (Array.isArray(next.$and)) {
    const clauses = [...next.$and]
    for (const values of Object.values(groups)) {
      const index = clauses.findIndex(
        (clause) => isOptionClause(clause) && sameValues(clause.variants.options.value, values)
      )
      if (index !== -1) {
        clauses.splice(index, 1)
      }
    }
    if (clauses.length) {
      next.$and = clauses
    } else {
      delete next.$and
    }
  }

  return next
}

/**
 * Products that match every group: any of a group's values is enough, and all
 * groups must match. Kept within an `id` filter the request already carries.
 */
export const intersectProductIds = (
  idsPerGroup: string[][],
  existing: unknown
): string[] => {
  const sets = idsPerGroup.map((ids) => new Set(ids))
  if (typeof existing === "string") {
    sets.push(new Set([existing]))
  } else if (Array.isArray(existing)) {
    sets.push(new Set(existing.map(String)))
  }

  if (!sets.length) {
    return []
  }

  const [first, ...rest] = sets.sort((a, b) => a.size - b.size)
  return [...first].filter((id) => rest.every((set) => set.has(id)))
}
