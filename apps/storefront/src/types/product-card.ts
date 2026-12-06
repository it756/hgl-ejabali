/**
 * Everything a product card renders, resolved on the server so the client
 * component receives a small serialisable object instead of catalogue records.
 */
export type ProductCardPurchase =
  /** One variant with a purchasable offer: the card can add it directly. */
  | {
      kind: 'add';
      offerId: string;
      variantId: string;
      currencyCode: string;
      /** Price of one unit, tax included when the region has tax-inclusive pricing. */
      total: number;
      subtotal: number;
      stock: number;
    }
  /** Several variants: the shopper picks one on the product page. */
  | { kind: 'options' }
  | { kind: 'unavailable'; label: 'Out of stock' | 'Not available' };

export type ProductCardModel = {
  id: string;
  handle: string;
  title: string;
  primaryImage: string | null;
  /** Shown on hover. `null` when the product has a single image. */
  secondaryImage: string | null;
  seller: { name: string; handle: string } | null;
  price: string | null;
  /** Set only when the offer is discounted. */
  originalPrice: string | null;
  /** True when other variants or sellers cost more than `price`. */
  priceFrom: boolean;
  /** `null` until the product has a published review. */
  rating: { value: number; count: number } | null;
  purchase: ProductCardPurchase;
};
