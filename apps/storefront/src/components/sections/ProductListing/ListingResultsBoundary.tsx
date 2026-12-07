"use client"

import { useSearchParams } from "next/navigation"
import { ReactNode, Suspense } from "react"

// Keyed by the filters, sort and search words, so changing one shows the
// results fallback while the toolbar stays mounted. The page number is left
// out: "load more" keeps the products on screen while the next ones arrive.
export function ListingResultsBoundary({
  children,
  fallback,
}: {
  children: ReactNode
  fallback: ReactNode
}) {
  const searchParams = useSearchParams()
  const key = new URLSearchParams(searchParams.toString())
  key.delete("page")
  key.sort()

  return (
    <Suspense key={key.toString()} fallback={fallback}>
      {children}
    </Suspense>
  )
}
