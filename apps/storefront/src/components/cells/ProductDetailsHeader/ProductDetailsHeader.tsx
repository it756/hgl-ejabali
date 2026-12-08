"use client"

import { useState } from "react"
import { Button } from '@/components/atoms/Button/Button';
import { HttpTypes } from "@medusajs/types"
import { ProductVariants } from '@/components/molecules/ProductVariants/ProductVariants';
import useGetAllSearchParams from "@/hooks/useGetAllSearchParams"
import { getProductPrice } from "@/lib/helpers/get-product-price"
import { convertToLocale } from "@/lib/helpers/money"
import {
  getBuyboxWinner,
  getOfferAmount,
  getOfferStock,
  getVariantOffers,
  StoreOffer,
} from "@/lib/helpers/buybox"
import { Chat } from "@/components/organisms/Chat/Chat"
import { CompareOffersModal } from "@/components/organisms/CompareOffersModal/CompareOffersModal"
import { SellerDTO } from "@mercurjs/types"
import { toast } from "@/lib/helpers/toast"
import { useCartContext } from "@/components/providers"
import { useCartDrawer } from "@/components/providers/Cart/drawer"
import { MinusThinIcon, PlusIcon } from "@/icons"
import { StarRating } from "@/components/atoms/StarRating/StarRating"
import { WishlistButton } from "@/components/cells/WishlistButton/WishlistButton"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import type { ProductRating } from "@/lib/data/ratings"

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce(
    (
      acc: Record<string, string>,
      varopt: HttpTypes.StoreProductOptionValue
    ) => {
      acc[varopt.option?.title.toLowerCase() || ""] = varopt.value

      return acc
    },
    {}
  )
}

export const ProductDetailsHeader = ({
  product,
  locale,
  user,
  offers = [],
  seller,
  rating,
}: {
  product: HttpTypes.StoreProduct
  locale: string
  user: HttpTypes.StoreCustomer | null
  offers?: StoreOffer[]
  seller?: SellerDTO
  rating?: ProductRating
}) => {
  const { addToCart, cart, isAddingItem } = useCartContext()
  const { allSearchParams } = useGetAllSearchParams()
  const { openDrawer } = useCartDrawer()
  const [isCompareOpen, setIsCompareOpen] = useState(false)
  const [quantity, setQuantity] = useState(1)

  const { cheapestVariant, cheapestPrice } = getProductPrice({
    product,
  })

  const hasAnyPrice = cheapestPrice !== null && cheapestVariant !== null

  const selectedVariant = hasAnyPrice
    ? {
        ...optionsAsKeymap(cheapestVariant.options ?? null),
        ...allSearchParams,
      }
    : allSearchParams

  const variantId =
    product.variants?.find(({ options }: { options: any }) =>
      options?.every((option: any) =>
        selectedVariant[option.option?.title.toLowerCase() || ""]?.includes(
          option.value
        )
      )
    )?.id || ""

  const { variantPrice } = getProductPrice({
    product,
    variantId,
  })

  // Buybox: the winning offer for the selected variant sets the price shown and
  // the offer that add-to-cart uses. Products are sold through offers, not the
  // variant's base price.
  const variantOffers = getVariantOffers(offers, variantId)
  const winnerOffer = getBuyboxWinner(variantOffers)
  const otherOffersCount = Math.max(variantOffers.length - 1, 0)

  const offerAmount = winnerOffer ? getOfferAmount(winnerOffer) : null
  const offerCurrency =
    winnerOffer?.calculated_price?.currency_code ||
    variantPrice?.currency_code ||
    "eur"
  const offerStock = winnerOffer ? getOfferStock(winnerOffer) : 0
  const hasOffer = !!winnerOffer && offerAmount !== null

  const displayPrice = hasOffer
    ? convertToLocale({ amount: offerAmount as number, currency_code: offerCurrency })
    : variantPrice?.calculated_price

  const quantityInCart =
    cart?.items?.find((item) => item.metadata?.offer_id === winnerOffer?.id)
      ?.quantity ?? 0
  const isStockMaxLimitReached = quantityInCart >= offerStock

  const isAddToCartDisabled =
    !hasOffer || !offerStock || isStockMaxLimitReached

  const maxQuantity = Math.max(1, Math.min(99, offerStock - quantityInCart))
  const selectedQuantity = Math.min(quantity, maxQuantity)

  const handleAddToCart = async () => {
    if (!winnerOffer || isAddToCartDisabled) return

    const total = offerAmount as number
    const subtotal =
      winnerOffer.calculated_price?.calculated_amount_without_tax ?? total

    const storeCartLineItem = {
      thumbnail: product.thumbnail || "",
      product_title: product.title,
      quantity: selectedQuantity,
      subtotal: subtotal * selectedQuantity,
      total: total * selectedQuantity,
      tax_total: (total - subtotal) * selectedQuantity,
      variant_id: variantId,
      product_id: product.id,
      variant: product.variants?.find(({ id }) => id === variantId),
      metadata: { offer_id: winnerOffer.id },
    }

    openDrawer()
    setQuantity(1)

    try {
      await addToCart({
        offerId: winnerOffer.id,
        quantity: selectedQuantity,
        countryCode: locale,
        optimisticItem: { item: storeCartLineItem, currencyCode: offerCurrency },
      })
    } catch (error) {
      toast.error({
        title: "Error adding to cart",
        description: "This offer does not have the required inventory",
      })
    }
  }

  return (
    <div data-testid="product-details-header">
      {seller && (
        <LocalizedClientLink
          href={`/sellers/${seller.handle}`}
          className="label-caps mb-3 inline-block text-secondary transition-colors hover:text-primary"
          data-testid="product-seller-link"
        >
          {seller.name}
        </LocalizedClientLink>
      )}
      <div className="flex items-start justify-between gap-4">
        <h1 className="heading-xl text-primary" data-testid="product-title">{product.title}</h1>
        <WishlistButton
          productId={product.id}
          productTitle={product.title}
          className="mt-1 shrink-0 border"
        />
      </div>
      {product.subtitle && (
        <p className="text-lg mt-1 text-secondary" data-testid="product-subtitle">{product.subtitle}</p>
      )}
      {rating && rating.count > 0 && (
        <div
          className="mt-3 flex items-center gap-2"
          role="img"
          aria-label={`Rated ${rating.rating} out of 5 from ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}
          data-testid="product-rating"
        >
          <StarRating rate={rating.rating} starSize={16} />
          <span className="text-md text-secondary">
            {rating.rating.toFixed(1)} ({rating.count})
          </span>
        </div>
      )}
      <div className="mt-5" data-testid="product-price-container">
        {hasOffer ? (
          <span className="text-[32px] font-semibold leading-10 tracking-tight text-primary" data-testid="product-price-current">
            {displayPrice}
          </span>
        ) : hasAnyPrice && variantPrice ? (
          <span className="text-[32px] font-semibold leading-10 tracking-tight text-primary" data-testid="product-price-current">
            {variantPrice.calculated_price}
          </span>
        ) : (
          <span className="label-md text-secondary" data-testid="product-price-unavailable">
            Not available in your region
          </span>
        )}
      </div>
      {hasAnyPrice && (
        <ProductVariants product={product} selectedVariant={selectedVariant} />
      )}
      <div className="mb-3 mt-6 flex gap-3">
        <div
          aria-label="Item quantity"
          role="group"
          className="flex h-12 shrink-0 items-center rounded-sm border"
          data-testid="product-quantity-picker"
        >
          <button
            type="button"
            aria-label="Decrease quantity"
            className="flex h-full w-11 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
            disabled={isAddToCartDisabled || selectedQuantity <= 1}
            onClick={() => setQuantity(Math.max(1, selectedQuantity - 1))}
            data-testid="product-quantity-decrease"
          >
            <MinusThinIcon size={16} />
          </button>
          <span
            aria-live="polite"
            role="status"
            className="label-md w-8 text-center tabular-nums text-primary"
            data-testid="product-quantity-value"
          >
            {selectedQuantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            className="flex h-full w-11 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
            disabled={isAddToCartDisabled || selectedQuantity >= maxQuantity}
            onClick={() => setQuantity(Math.min(maxQuantity, selectedQuantity + 1))}
            data-testid="product-quantity-increase"
          >
            <PlusIcon size={16} />
          </button>
        </div>
        <Button
          onClick={handleAddToCart}
          disabled={isAddToCartDisabled}
          loading={isAddingItem}
          className="flex h-12 w-full items-center justify-center py-0"
          size="large"
          data-testid="product-add-to-cart-button"
        >
          {!hasOffer
            ? "Not available"
            : offerStock
            ? "Add to cart"
            : "Out of stock"}
        </Button>
      </div>
      {otherOffersCount > 0 && (
        <Button
          variant="outlined"
          onClick={() => setIsCompareOpen(true)}
          className="mb-3 h-12 w-full py-0"
          data-testid="compare-offers-button"
        >
          {`Compare ${otherOffersCount} other ${otherOffersCount === 1 ? "offer" : "offers"}`}
        </Button>
      )}
      {isCompareOpen && (
        <CompareOffersModal
          offers={variantOffers}
          locale={locale}
          variantLabel={
            product.variants?.find(({ id }) => id === variantId)?.title ||
            undefined
          }
          onClose={() => setIsCompareOpen(false)}
        />
      )}
      {user && seller && (
        <Chat
          user={user}
          seller={seller}
          variant="outlined"
          buttonClassNames="h-12 w-full py-0"
          product={product}
        />
      )}
    </div>
  )
}
