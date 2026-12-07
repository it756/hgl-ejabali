import { HttpTypes } from '@medusajs/types';
import { cacheLife, cacheTag } from 'next/cache';

import type { ListingSort } from '@/lib/helpers/listing-params';

import { sdk } from '../client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { getRegion, retrieveRegion } from './regions';

// *categories lets a product page pick its category theme.
export const PRODUCT_LIST_FIELDS =
  '*variants.calculated_price,+variants.inventory_quantity,*variants.options,*attribute_values,*attribute_values.attribute,*categories';

/**
 * What a product card shows. Price, seller and variant count come from
 * `/store/product-winners`, so the list carries no variants: with them, and a
 * region to price them, the same request is about ten times slower.
 */
export const PRODUCT_CARD_FIELDS = 'id,title,handle,thumbnail,created_at,*images';

// The API reads the seller from `attributes`: its validator rejects unknown query fields.
const SELLER_FILTER_KEY = '_seller_id';

const SORT_ORDER: Record<ListingSort, string> = {
  created_at: '-created_at',
  title: 'title'
};

export type SearchFacetBucket = { value: string };

/**
 * Every filterable attribute value in the catalogue, without counts. Only the
 * fallback for the filter panel when the browse summary cannot be read. Backed
 * by `GET /store/product-attributes`.
 */
export type SearchFacets = {
  attributes: Record<string, { name: string; isOption: boolean; values: SearchFacetBucket[] }>;
};

type StoreProductAttribute = {
  handle: string;
  name: string;
  is_variant_axis: boolean;
  values?: { name: string; rank?: number }[];
};

type ProductQueryParams = HttpTypes.FindParams &
  HttpTypes.StoreProductParams & { handle?: string[] };

type ProductListResult = {
  response: { products: HttpTypes.StoreProduct[]; count: number };
  nextPage: number | null;
  queryParams?: ProductQueryParams;
};

const queryProducts = (query: Record<string, unknown>) =>
  sdk.store.products.query({
    fields: PRODUCT_LIST_FIELDS,
    ...query,
    fetchOptions: { cache: 'no-store' },
  } as never) as unknown as Promise<{ products: HttpTypes.StoreProduct[]; count: number }>;

export const getSearchFacets = async (): Promise<SearchFacets> => {
  'use cache';
  cacheLife('hours');
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.attributes);

  const { product_attributes } = await (
    sdk.store.productAttributes.query({
      is_filterable: true,
      limit: 100,
      fields: 'handle,name,is_variant_axis,values.name,values.rank',
      fetchOptions: { cache: 'no-store' },
    } as never) as unknown as Promise<{
      product_attributes: StoreProductAttribute[];
    }>
  ).catch(() => {
    cacheFailedRead();
    return { product_attributes: [] as StoreProductAttribute[] };
  });

  const attributes: SearchFacets['attributes'] = {};
  for (const attribute of product_attributes) {
    attributes[attribute.handle] = {
      name: attribute.name,
      isOption: attribute.is_variant_axis,
      values: (attribute.values ?? [])
        .slice()
        .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
        .map((value) => ({ value: value.name }))
    };
  }

  return { attributes };
};

/**
 * Products in Mercur are master products from a single shared catalog — they are
 * not owned by a seller. Seller-scoped listings and per-seller price/inventory
 * come from offers, not from a product→seller relation; use `lib/data/offers.ts`.
 *
 * Catalog reads are anonymous so every shopper shares one cache entry; prices
 * that depend on the customer's groups are applied by the cart, not the catalog.
 */
export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
  category_id,
  collection_id,
  forCards = false,
}: {
  pageParam?: number;
  queryParams?: ProductQueryParams;
  category_id?: string | string[];
  collection_id?: string;
  countryCode?: string;
  regionId?: string;
  /** Fetch only what product cards and thumbnails show, without variants or prices. */
  forCards?: boolean;
}): Promise<ProductListResult> => {
  'use cache';
  cacheLife('max');
  cacheTag(CACHE_TAGS.products);

  if (!countryCode && !regionId) {
    throw new Error('Country code or region ID is required');
  }

  const limit = queryParams?.limit || 12;
  const _pageParam = Math.max(pageParam, 1);
  const offset = (_pageParam - 1) * limit;

  const region = countryCode
    ? await getRegion(countryCode)
    : await retrieveRegion(regionId!);

  if (!region) {
    cacheFailedRead();
    return { response: { products: [], count: 0 }, nextPage: null };
  }

  for (const handle of queryParams?.handle ?? []) {
    cacheTag(CACHE_TAGS.product(handle));
  }

  return queryProducts({
    category_id,
    collection_id,
    limit,
    offset,
    // A region makes the API price every variant, which cards do not need.
    ...(forCards ? { fields: PRODUCT_CARD_FIELDS } : { region_id: region.id }),
    ...queryParams,
  })
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null;

      return {
        response: { products, count },
        nextPage,
        queryParams,
      };
    })
    .catch(() => {
      cacheFailedRead();
      return {
        response: { products: [], count: 0 },
        nextPage: null,
        queryParams,
      };
    });
};

export type ProductSearchParams = {
  query?: string;
  countryCode?: string;
  regionId?: string;
  category_id?: string | string[];
  collection_id?: string | string[];
  seller_id?: string;
  attributes?: Record<string, string | string[]>;
  /** Products to skip. Listings that "load more" read from the start, so this is usually 0. */
  offset?: number;
  limit?: number;
  sortBy?: ListingSort;
};

export type ProductSearchResult = {
  products: HttpTypes.StoreProduct[];
  count: number;
};

export const isDefaultProductSearch = ({ query, attributes, offset = 0, sortBy }: ProductSearchParams) =>
  !query &&
  offset <= 0 &&
  (!sortBy || sortBy === 'created_at') &&
  !Object.keys(attributes ?? {}).length;

const fetchProductSearch = async ({
  query,
  countryCode,
  regionId,
  category_id,
  collection_id,
  seller_id,
  attributes,
  offset = 0,
  limit = 12,
  sortBy = 'created_at',
}: ProductSearchParams): Promise<ProductSearchResult & { failed?: boolean }> => {
  const region = countryCode ? await getRegion(countryCode) : { id: regionId };

  if (!region?.id) {
    return { products: [], count: 0, failed: true };
  }

  const filters = {
    ...attributes,
    ...(seller_id ? { [SELLER_FILTER_KEY]: seller_id } : {}),
  };

  const result = await queryProducts({
    ...(query ? { q: query } : {}),
    // Cards take price and seller from the winners route, so no region is sent.
    fields: PRODUCT_CARD_FIELDS,
    category_id,
    collection_id,
    ...(Object.keys(filters).length ? { attributes: filters } : {}),
    order: SORT_ORDER[sortBy] ?? SORT_ORDER.created_at,
    limit,
    offset: Math.max(offset, 0),
  }).catch(() => null);

  if (!result) {
    return { products: [], count: 0, failed: true };
  }

  return { products: result.products, count: result.count };
};

// Only unfiltered listings in the default order are cached: each filter, sort
// and query combination would be a rarely reused cache entry.
const getDefaultProductSearch = async (
  params: ProductSearchParams
): Promise<ProductSearchResult> => {
  'use cache';
  cacheLife('max');
  cacheTag(CACHE_TAGS.products);

  const { failed, ...result } = await fetchProductSearch(params);
  if (failed) {
    cacheFailedRead();
  }
  return result;
};

export const searchProducts = async (
  params: ProductSearchParams
): Promise<ProductSearchResult> => {
  if (isDefaultProductSearch(params)) {
    const { countryCode, regionId, category_id, collection_id, seller_id, limit } = params;
    return getDefaultProductSearch({ countryCode, regionId, category_id, collection_id, seller_id, limit });
  }

  const { failed: _failed, ...result } = await fetchProductSearch(params);
  return result;
};
