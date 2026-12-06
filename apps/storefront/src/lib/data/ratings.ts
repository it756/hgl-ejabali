import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '../client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';

export type ProductRating = {
  /** Average of published reviews, rounded to one decimal place. */
  rating: number;
  /** Number of published reviews. */
  count: number;
};

type ProductRatingsResponse = {
  product_ratings: (ProductRating & { product_id: string })[];
};

/**
 * Ratings keyed by product id, from the custom `GET /store/product-ratings`
 * route. Products without a published review have no entry.
 */
export const listProductRatings = async (
  productIds: string[]
): Promise<Record<string, ProductRating>> => {
  'use cache';
  cacheLife('minutes');
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.ratings);

  if (!productIds.length) return {};

  return (
    sdk.store.productRatings.query({
      product_id: productIds,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<ProductRatingsResponse>
  )
    .then(({ product_ratings }) =>
      Object.fromEntries(
        product_ratings.map(({ product_id, rating, count }) => [product_id, { rating, count }])
      )
    )
    .catch(() => {
      cacheFailedRead();
      return {};
    });
};
