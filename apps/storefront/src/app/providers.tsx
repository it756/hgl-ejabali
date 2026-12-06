"use client"

import { CartProvider } from "@/components/providers"
import { WishlistProvider } from "@/components/providers/Wishlist/WishlistProvider"
import { Cart } from "@/types/cart"
import type React from "react"

import { PropsWithChildren } from "react"

interface ProvidersProps extends PropsWithChildren {
  cartPromise: Promise<Cart | null>
  wishlistPromise: Promise<string[] | null>
}

export function Providers({ children, cartPromise, wishlistPromise }: ProvidersProps) {
  return (
    <CartProvider cartPromise={cartPromise}>
      <WishlistProvider wishlistPromise={wishlistPromise}>{children}</WishlistProvider>
    </CartProvider>
  )
}
