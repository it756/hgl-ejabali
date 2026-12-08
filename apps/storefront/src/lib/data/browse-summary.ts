import { cacheLife, cacheTag } from 'next/cache';
import { cache } from 'react';

import { sdk } from '../client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';

export type FacetValue = {
  value: string;
  count: number;
  /** Photo of the newest product with this value. */
  image_url: string | null;
};

export type Facet = {
  handle: string;
  name: string;
  /** `option` attributes create variants (size, colour); `group` attributes only describe. */
  kind: 'group' | 'option';
  rank: number;
  values: FacetValue[];
};

export type CategorySummary = {
  id: string;
  /** Products directly in this category, not in its subcategories. */
  product_count: number;
  /** Image set in the admin panel. */
  image_url: string | null;
  /** Photo of the newest product in the category. */
  product_image_url: string | null;
  /** Collections the category's own products belong to. */
  collections?: { id: string; product_count: number }[];
  facets: Facet[];
};

export type BrowseSummary = {
  product_count: number;
  /** False when a scoped listing matched more products than were counted. */
  complete: boolean;
  categories: CategorySummary[];
  collections: { id: string; product_count: number; image_url: string | null }[];
  facets: Facet[];
};

/**
 * Product counts and pictures per category and attribute value, from the custom
 * `GET /store/browse-summary` route. `null` when it cannot be read: callers
 * then show everything without counts rather than hide categories.
 */
export const getBrowseSummary = async (): Promise<BrowseSummary | null> => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.browseSummary, CACHE_TAGS.products, CACHE_TAGS.categories);

  return (
    sdk.store.browseSummary.query({
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{ browse_summary: BrowseSummary }>
  )
    .then(({ browse_summary }) => browse_summary)
    .catch(() => {
      cacheFailedRead();
      return null;
    });
};

export type BrowseSummaryScope = {
  query?: string;
  collectionId?: string;
  sellerId?: string;
  /** Narrows the scope to these categories. */
  categoryIds?: string[];
};

const readScopedSummary = async (key: string): Promise<BrowseSummary | null> => {
  'use cache';
  // Short-lived: a shopper ticking filters on one search reads the same summary each time.
  cacheLife('minutes');
  cacheTag(CACHE_TAGS.browseSummary, CACHE_TAGS.products, CACHE_TAGS.categories);

  const { query, collectionId, sellerId, categoryIds } = JSON.parse(key) as BrowseSummaryScope;

  return (
    sdk.store.browseSummary.query({
      q: query,
      collection_id: collectionId,
      seller_id: sellerId,
      category_id: categoryIds,
      fetchOptions: { cache: 'no-store' }
    } as never) as unknown as Promise<{ browse_summary: BrowseSummary }>
  )
    .then(({ browse_summary }) => browse_summary)
    .catch(() => {
      cacheFailedRead();
      return null;
    });
};

// One request per render, however many parts of the page ask.
const readScopedSummaryOnce = cache(readScopedSummary);

/**
 * The summary for one listing: the whole catalogue, or only the products of a
 * search, a collection or a seller, which the API counts on request.
 */
export const getListingSummary = (scope: BrowseSummaryScope): Promise<BrowseSummary | null> => {
  const { query, collectionId, sellerId, categoryIds } = scope;

  if (!query && !collectionId && !sellerId) {
    return getBrowseSummary();
  }

  return readScopedSummaryOnce(
    JSON.stringify({
      query,
      collectionId,
      sellerId,
      categoryIds: categoryIds?.length ? [...categoryIds].sort() : undefined
    })
  );
};
