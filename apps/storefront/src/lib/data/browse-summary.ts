import { cacheLife, cacheTag } from 'next/cache';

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
  facets: Facet[];
};

export type BrowseSummary = {
  product_count: number;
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
