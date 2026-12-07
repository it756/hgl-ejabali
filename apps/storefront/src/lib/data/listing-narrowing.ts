import type {
  NarrowingChipRow,
  NarrowingTile
} from '@/components/organisms/ListingNarrowing/ListingNarrowing';
import { buildCategoryTree, type CategoryTree, type TreeCategory } from '@/lib/helpers/category-tree';
import {
  buildCategoryNarrowing,
  buildCollectionsRow,
  buildScopedNarrowing
} from '@/lib/helpers/listing-narrowing';
import { parseListingParams, scopeParams, type ListingParams } from '@/lib/helpers/listing-params';

import { getBrowseSummary, getListingSummary } from './browse-summary';
import { listCategories } from './categories';
import { listCollections } from './collections';

export type ListingNarrowingRows = {
  tilesLabel?: string;
  tiles: NarrowingTile[];
  chipRows: NarrowingChipRow[];
};

/**
 * The narrowing rows above the all-products page (no category) or a category
 * page, following what the address narrows the listing to:
 *
 * - search words on the all-products page: chips for the categories the matches sit in;
 * - search words or a collection on a category page: its usual tiles and chips,
 *   counted over the matching products only;
 * - otherwise the usual tiles and chips, plus the curated collections on offer.
 */
export const getCategoryListingNarrowing = async ({
  tree,
  category,
  categoryIds,
  params
}: {
  tree: CategoryTree;
  category: TreeCategory | null;
  /** The category and everything beneath it. */
  categoryIds?: string[];
  params: ListingParams;
}): Promise<ListingNarrowingRows> => {
  const { query, collection } = parseListingParams(params);
  const { collections } = await listCollections();
  const collectionId = collection
    ? collections.find(({ handle }) => handle === collection)?.id
    : undefined;

  const [catalogue, listing] = await Promise.all([
    getBrowseSummary(),
    getListingSummary({ query, collectionId, categoryIds })
  ]);

  if (query && !category && listing) {
    return buildScopedNarrowing({
      tree,
      summary: listing,
      params,
      path: '/categories',
      carry: scopeParams(params)
    });
  }

  const narrowing = buildCategoryNarrowing({ tree, summary: listing ?? catalogue, category, params });

  // Search results are narrowed by category first; collections would crowd the page.
  const collectionsRow = query
    ? null
    : buildCollectionsRow({ tree, summary: catalogue, category, collections, params });

  return collectionsRow
    ? { ...narrowing, chipRows: [...narrowing.chipRows, collectionsRow] }
    : narrowing;
};

/** Chips for the categories a collection's products sit in, then attribute shortcuts. */
export const getCollectionListingNarrowing = async ({
  collection,
  params
}: {
  collection: { id: string; handle: string };
  params: ListingParams;
}): Promise<ListingNarrowingRows> => {
  const [{ allCategories }, summary] = await Promise.all([
    listCategories(),
    getListingSummary({ collectionId: collection.id })
  ]);

  if (!summary) {
    return { tiles: [], chipRows: [] };
  }

  return buildScopedNarrowing({
    tree: buildCategoryTree(allCategories),
    summary,
    params,
    path: `/collections/${collection.handle}`,
    // A category chip opens that category, still narrowed to this collection.
    carry: { collection: collection.handle }
  });
};
