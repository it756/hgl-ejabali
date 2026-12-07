export type ListingParams = Record<string, string | string[] | undefined>;

export type ListingSort = 'created_at' | 'title';

// Price is not offered: the store API cannot order by it.
export const LISTING_SORTS: { value: ListingSort; label: string }[] = [
  { value: 'created_at', label: 'Newest' },
  { value: 'title', label: 'Name A to Z' }
];

/** Address params that drive the listing itself; every other one is an attribute filter. */
export const RESERVED_LISTING_PARAMS = new Set(['query', 'page', 'sortBy', 'collection']);

export const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export const splitValues = (value: string | undefined) =>
  value ? value.split(',').filter(Boolean) : [];

export type ParsedListingParams = {
  query?: string;
  page: number;
  sortBy: ListingSort;
  /** Handle of the collection the listing is narrowed to. */
  collection?: string;
  attributes: Record<string, string[]>;
};

export const parseListingParams = (params: ListingParams): ParsedListingParams => {
  const attributes: Record<string, string[]> = {};
  for (const [key, raw] of Object.entries(params)) {
    const values = splitValues(firstValue(raw));
    if (!RESERVED_LISTING_PARAMS.has(key) && values.length) {
      attributes[key] = values;
    }
  }

  const sortBy = firstValue(params.sortBy);

  return {
    query: firstValue(params.query)?.trim() || undefined,
    page: Math.max(Math.floor(Number(firstValue(params.page))) || 1, 1),
    sortBy: LISTING_SORTS.some(({ value }) => value === sortBy) ? (sortBy as ListingSort) : 'created_at',
    collection: firstValue(params.collection) || undefined,
    attributes
  };
};

/**
 * A listing address with some params changed. Paging starts over unless `page`
 * is one of the changes; `null` or an empty list removes a param.
 */
export const listingHref = (
  path: string,
  params: ListingParams | URLSearchParams,
  changes: Record<string, string | string[] | null> = {}
) => {
  const query = new URLSearchParams();
  const entries: [string, string | string[] | undefined][] =
    params instanceof URLSearchParams ? [...params.entries()] : Object.entries(params);

  for (const [key, raw] of entries) {
    const value = firstValue(raw);
    if (value && key !== 'page' && !(key in changes)) {
      query.set(key, value);
    }
  }

  for (const [key, raw] of Object.entries(changes)) {
    const value = Array.isArray(raw) ? raw.join(',') : raw;
    if (value) {
      query.set(key, value);
    }
  }

  const search = query.toString();
  return search ? `${path}?${search}` : path;
};

/** The search words and collection a listing is narrowed to, to carry to another category. */
export const scopeParams = (params: ListingParams): ListingParams => ({
  query: firstValue(params.query),
  collection: firstValue(params.collection)
});

/** One value of a filter switched on or off. */
export const toggleValue = (values: string[], value: string) =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
