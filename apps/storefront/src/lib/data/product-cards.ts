import { HttpTypes } from '@medusajs/types';

import { convertToLocale } from '@/lib/helpers/money';
import type { ProductCardModel, ProductCardPurchase } from '@/types/product-card';

import { listProductWinners, type ProductWinner } from './product-winners';
import { listProductRatings, type ProductRating } from './ratings';

const getImages = (product: HttpTypes.StoreProduct) => {
  const urls = [...(product.images ?? [])]
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((image) => image.url)
    .filter(Boolean);

  // Sellers upload the product shot first and the in-use shot second.
  const primaryImage = urls[0] ?? product.thumbnail ?? null;
  const secondaryImage = urls.find((url) => url !== primaryImage) ?? null;

  return { primaryImage, secondaryImage };
};

const getPurchase = (entry: ProductWinner | undefined): ProductCardPurchase => {
  const winner = entry?.winner;
  const amount = winner?.calculated_price?.calculated_amount ?? null;
  const currencyCode = winner?.calculated_price?.currency_code;

  if (!entry || !winner || amount === null || !currencyCode) {
    return { kind: 'unavailable', label: 'Not available' };
  }

  if (!(winner.inventory_quantity > 0)) {
    return { kind: 'unavailable', label: 'Out of stock' };
  }

  if (entry.variant_count > 1) {
    return { kind: 'options' };
  }

  return {
    kind: 'add',
    offerId: winner.id,
    variantId: winner.variant_id,
    currencyCode,
    total: amount,
    subtotal: winner.calculated_price?.calculated_amount_without_tax ?? amount,
    stock: winner.inventory_quantity
  };
};

/**
 * Products are sold through offers, so the card shows the buybox winner's
 * seller and price. The API picks the winner; see `listProductWinners`.
 */
export const toProductCardModel = (
  product: HttpTypes.StoreProduct,
  entry: ProductWinner | undefined,
  rating?: ProductRating
): ProductCardModel => {
  const winner = entry?.winner;

  const amount = winner?.calculated_price?.calculated_amount ?? null;
  const currencyCode = winner?.calculated_price?.currency_code;
  const originalAmount = winner?.calculated_price?.original_amount ?? null;
  const format = (value: number) => convertToLocale({ amount: value, currency_code: currencyCode! });

  const hasPrice = amount !== null && Boolean(currencyCode);

  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    ...getImages(product),
    seller:
      winner?.seller?.name && winner.seller.handle
        ? { name: winner.seller.name, handle: winner.seller.handle }
        : null,
    price: hasPrice ? format(amount!) : null,
    originalPrice:
      hasPrice && originalAmount !== null && originalAmount > amount! ? format(originalAmount) : null,
    priceFrom: hasPrice && Boolean(entry?.has_higher_price),
    rating: rating && rating.count > 0 ? { value: rating.rating, count: rating.count } : null,
    purchase: getPurchase(entry)
  };
};

/**
 * Card models for a grid of products. Winners and ratings are each fetched once
 * for the whole grid rather than once per card.
 */
export async function buildProductCards(
  products: HttpTypes.StoreProduct[],
  countryCode: string,
  /** Show this seller's own offer on every card, for the seller's page. */
  sellerId?: string
): Promise<ProductCardModel[]> {
  if (!products.length) return [];

  // Sorted so the same set of products always hits the same cache entry.
  const productIds = products.map(({ id }) => id).sort();

  const [winners, ratings] = await Promise.all([
    listProductWinners({ productIds, countryCode, sellerId }),
    listProductRatings(productIds)
  ]);

  return products.map((product) =>
    toProductCardModel(product, winners[product.id], ratings[product.id])
  );
}