import { Suspense } from 'react';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import ProductListingNoResultsView from '@/components/molecules/ProductListingNoResultsView/ProductListingNoResultsView';
import { SkeletonProductCard } from '@/components/organisms/ProductCard/SkeletonProductCard';
import { ProductGrid } from '@/components/organisms/ProductGrid/ProductGrid';
import { productGridClasses } from '@/components/organisms/ProductGrid/grid-classes';
import { LISTING_MAX_PAGES, PRODUCT_LIMIT } from '@/const';
import { getListingSummary, type BrowseSummary } from '@/lib/data/browse-summary';
import { listCategories } from '@/lib/data/categories';
import { listCollections } from '@/lib/data/collections';
import { getSearchFacets, searchProducts } from '@/lib/data/products';
import { buildCategoryTree, summariseSubtree } from '@/lib/helpers/category-tree';
import {
  listingHref,
  parseListingParams,
  type ListingParams,
  type ParsedListingParams
} from '@/lib/helpers/listing-params';

import { ListingResultsBoundary } from './ListingResultsBoundary';
import { ListingToolbar, ListingToolbarSkeleton, type ListingFacet } from './ListingToolbar';
import { LoadMoreLink } from './LoadMoreLink';

export type ListingSearchParams = Promise<ListingParams>;

type ListingProps = {
  /** The page's address without the locale, for links that change the listing. */
  path: string;
  /** The category the page is for, when it is a category page. */
  category?: { id: string };
  /** That category and everything beneath it. */
  category_id?: string[];
  collection_id?: string;
  /** Lists this seller's products, each card showing the seller's own offer. */
  seller_id?: string;
  locale: string;
  searchParams: ListingSearchParams;
};

/**
 * What the address narrows the listing to, on top of what the page itself is
 * for. `?collection=` names a curated collection by handle.
 */
const resolveListing = async ({
  collection_id,
  searchParams
}: Pick<ListingProps, 'collection_id' | 'searchParams'>): Promise<
  ParsedListingParams & {
    collectionId?: string;
    narrowedTo: { handle: string; title: string } | null;
  }
> => {
  const parsed = parseListingParams(await searchParams);

  if (collection_id || !parsed.collection) {
    return { ...parsed, collectionId: collection_id, narrowedTo: null };
  }

  const { collections } = await listCollections();
  const match = collections.find(({ handle }) => handle === parsed.collection);

  return {
    ...parsed,
    collectionId: match?.id,
    narrowedTo: match ? { handle: match.handle, title: match.title } : null
  };
};

/**
 * The shared product listing: toolbar with filters and sort, the product grid
 * and "load more". Used by the all-products, category, collection, search and
 * seller pages.
 */
export const SearchProductsListing = (props: ListingProps) => (
  <div className="min-h-[70vh]" data-testid="product-listing-container">
    <Suspense fallback={<ListingToolbarSkeleton />}>
      <ListingControls {...props} />
    </Suspense>
    <Suspense fallback={<ListingResultsSkeleton />}>
      <ListingResultsBoundary fallback={<ListingResultsSkeleton />}>
        <ListingResults {...props} />
      </ListingResultsBoundary>
    </Suspense>
  </div>
);

const toListingFacets = (
  summary: BrowseSummary,
  tree: ReturnType<typeof buildCategoryTree>,
  categoryId: string | undefined,
  scoped: boolean
): ListingFacet[] => {
  // A scoped summary is already limited to the page's categories.
  const facets =
    categoryId && !scoped ? summariseSubtree(tree, summary, categoryId).facets : summary.facets;

  return facets.map(({ handle, name, kind, values }) => ({
    handle,
    name,
    kind,
    values: values.map(({ value, count }) => ({
      value,
      // Counts are for the listing before other filters are ticked.
      count: summary.complete ? count : undefined
    }))
  }));
};

const ListingControls = async ({
  category,
  category_id,
  collection_id,
  seller_id,
  searchParams
}: ListingProps) => {
  const { query, collectionId, narrowedTo } = await resolveListing({ collection_id, searchParams });
  const scoped = Boolean(query || collectionId || seller_id);

  const [summary, { allCategories }] = await Promise.all([
    getListingSummary({ query, collectionId, sellerId: seller_id, categoryIds: category_id }),
    listCategories()
  ]);

  let facets: ListingFacet[];
  if (summary) {
    facets = toListingFacets(summary, buildCategoryTree(allCategories), category?.id, scoped);
  } else {
    // Without a summary every value in the catalogue is offered, uncounted.
    const { attributes } = await getSearchFacets();
    facets = Object.entries(attributes).map(([handle, attribute]) => ({
      handle,
      name: attribute.name,
      kind: attribute.isOption ? ('option' as const) : ('group' as const),
      values: attribute.values
    }));
  }

  return (
    <ListingToolbar
      facets={facets.filter((facet) => facet.values.length > 0)}
      collection={narrowedTo}
    />
  );
};

const ListingResults = async ({
  path,
  category_id,
  collection_id,
  seller_id,
  locale,
  searchParams
}: ListingProps) => {
  const [params, listing] = await Promise.all([
    searchParams,
    resolveListing({ collection_id, searchParams })
  ]);
  const { query, page, sortBy, attributes, collectionId } = listing;

  // "Load more" shows every page up to the current one. Past a point the
  // earliest pages drop off, so one request never reads the whole catalogue.
  const firstPage = Math.max(page - LISTING_MAX_PAGES + 1, 1);
  const offset = (firstPage - 1) * PRODUCT_LIMIT;

  const { products, count } = await searchProducts({
    query,
    countryCode: locale,
    category_id,
    collection_id: collectionId,
    seller_id,
    attributes,
    offset,
    limit: (page - firstPage + 1) * PRODUCT_LIMIT,
    sortBy
  });

  if (!products.length) {
    const narrowed = Boolean(
      query || listing.collection || Object.keys(attributes).length || page > 1
    );

    return (
      <>
        <p className="label-md my-4 text-secondary" data-testid="product-listing-count">
          0 products
        </p>
        <ProductListingNoResultsView clearHref={narrowed ? path : undefined} />
      </>
    );
  }

  const shown = offset + products.length;

  return (
    <>
      <p className="label-md my-4 text-secondary" data-testid="product-listing-count">
        {`${count} ${count === 1 ? 'product' : 'products'}`}
      </p>
      {firstPage > 1 && (
        <p className="mb-6 text-center">
          <LocalizedClientLink
            href={listingHref(path, params, { page: null })}
            className="label-md text-primary underline underline-offset-4"
          >
            Back to the first products
          </LocalizedClientLink>
        </p>
      )}
      <ProductGrid
        products={products}
        locale={locale}
        sellerId={seller_id}
        priorityCount={4}
        data-testid="product-listing-grid"
      />
      <div className="mt-10 flex flex-col items-center gap-4" data-testid="listing-pagination">
        <p className="label-md text-secondary" aria-live="polite" data-testid="listing-shown-count">
          {offset > 0
            ? `Showing ${offset + 1} to ${shown} of ${count}`
            : `Showing ${shown} of ${count}`}
        </p>
        {shown < count && (
          <LoadMoreLink href={`/${locale}${listingHref(path, params, { page: String(page + 1) })}`} />
        )}
      </div>
    </>
  );
};

const ListingResultsSkeleton = () => (
  <div aria-busy="true" data-testid="product-listing-results-skeleton">
    <div className="my-4 h-5 w-24 animate-pulse rounded-sm bg-secondary" />
    <ul className={productGridClasses('wide')}>
      {Array.from({ length: 8 }, (_, index) => (
        <li key={index}>
          <SkeletonProductCard />
        </li>
      ))}
    </ul>
  </div>
);