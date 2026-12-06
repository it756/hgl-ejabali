import { HttpTypes } from '@medusajs/types';

import {
  getBuyboxWinner,
  getOfferAmount,
  getOfferStock,
  isPurchasable,
  rankOffers,
  type StoreOffer
} from '@/lib/helpers/buybox';
import { convertToLocale } from '@/lib/helpers/money';
import type { ProductCardModel, ProductCardPurchase } from '@/types/product-card';

import { listOffersForProducts } from './offers';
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

const getPurchase = (
  product: HttpTypes.StoreProduct,
  winner: StoreOffer | undefined
): ProductCardPurchase => {
  const amount = winner ? getOfferAmount(winner) : null;
  const currencyCode = winner?.calculated_price?.currency_code;

  if (!winner || amount === null || !currencyCode) {
    return { kind: 'unavailable', label: 'Not available' };
  }

  if (!isPurchasable(winner)) {
    return { kind: 'unavailable', label: 'Out of stock' };
  }

  if ((product.variants?.length ?? 0) > 1) {
    return { kind: 'options' };
  }

  return {
    kind: 'add',
    offerId: winner.id,
    variantId: winner.variant_id,
    currencyCode,
    total: amount,
    subtotal: winner.calculated_price?.calculated_amount_without_tax ?? amount,
    stock: getOfferStock(winner)
  };
};

export const toProductCardModel = (
  product: HttpTypes.StoreProduct,
  offers: StoreOffer[],
  rating?: ProductRating
): ProductCardModel => {
  const ranked = rankOffers(offers);
  // Products are sold through offers, so the card shows the buybox winner's seller and price.
  const winner = getBuyboxWinner(ranked);

  const amount = winner ? getOfferAmount(winner) : null;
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
    priceFrom: hasPrice && ranked.some((offer) => (getOfferAmount(offer) ?? amount!) > amount!),
    rating: rating && rating.count > 0 ? { value: rating.rating, count: rating.count } : null,
    purchase: getPurchase(product, winner)
  };
};

/**
 * Card models for a grid of products. Offers and ratings are each fetched once
 * for the whole grid rather than once per card.
 */
export async function buildProductCards(
  products: HttpTypes.StoreProduct[],
  countryCode: string
): Promise<ProductCardModel[]> {
  if (!products.length) return [];

  // Sorted so the same set of products always hits the same cache entry.
  const productIds = products.map(({ id }) => id).sort();

  const [offers, ratings] = await Promise.all([
    listOffersForProducts({ productIds, countryCode }),
    listProductRatings(productIds)
  ]);

  const offersByProduct = new Map<string, StoreOffer[]>();
  for (const offer of offers as StoreOffer[]) {
    const list = offersByProduct.get(offer.product_id);
    if (list) list.push(offer);
    else offersByProduct.set(offer.product_id, [offer]);
  }

  return products.map((product) =>
    toProductCardModel(product, offersByProduct.get(product.id) ?? [], ratings[product.id])
  );
}
