import type {
  NarrowingChipRow,
  NarrowingTile
} from '@/components/organisms/ListingNarrowing/ListingNarrowing';
import type { BrowseSummary, Facet } from '@/lib/data/browse-summary';

import {
  getChildren,
  getSubtreeIds,
  hasProducts,
  summariseSubtree,
  type CategoryTree,
  type TreeCategory
} from './category-tree';
import {
  firstValue,
  listingHref,
  scopeParams,
  splitValues,
  toggleValue,
  type ListingParams
} from './listing-params';

export type { ListingParams };

// Chips are shortcuts; the filter panel lists every value.
const MAX_CHIPS = 8;
const MAX_SHOP_BY_ROWS = 2;
const MAX_CATEGORY_CHIPS = 10;

const selectedValues = (params: ListingParams, handle: string) =>
  splitValues(firstValue(params[handle]));

const categoryPath = (category: TreeCategory) => `/categories/${category.handle}`;

/** A category's address, keeping the search words and collection the listing is narrowed to. */
const categoryHref = (category: TreeCategory, params: ListingParams) =>
  listingHref(categoryPath(category), scopeParams(params));

const categoryTiles = (
  tree: CategoryTree,
  summary: BrowseSummary | null,
  categories: TreeCategory[],
  params: ListingParams = {}
): NarrowingTile[] =>
  categories
    .filter((category) => hasProducts(tree, summary, category.id))
    .map((category) => {
      const subtree = summary ? summariseSubtree(tree, summary, category.id) : null;
      return {
        key: category.handle,
        href: categoryHref(category, params),
        name: category.name,
        imageUrl: subtree?.imageUrl ?? null,
        count: subtree?.productCount
      };
    });

/** A tile per department that has products, for pages with nothing else to offer. */
export const buildDepartmentTiles = (tree: CategoryTree, summary: BrowseSummary | null) =>
  categoryTiles(tree, summary, getChildren(tree, null));

/** A facet is worth offering only when it can split the listing. */
const canNarrow = (facet: Facet) => facet.values.length > 1;

/** One-tap chips for the first attributes: descriptive groups, then sizes and colours. */
const shopByRows = (facets: Facet[], params: ListingParams, path: string): NarrowingChipRow[] =>
  [...facets]
    .sort((a, b) => Number(a.kind === 'option') - Number(b.kind === 'option') || a.rank - b.rank)
    .slice(0, MAX_SHOP_BY_ROWS)
    .map((facet) => {
      const selected = selectedValues(params, facet.handle);
      return {
        key: facet.handle,
        label: `Shop by ${facet.name.toLowerCase()}`,
        chips: facet.values.slice(0, MAX_CHIPS).map((value) => ({
          key: value.value,
          href: listingHref(path, params, { [facet.handle]: toggleValue(selected, value.value) }),
          label: value.value,
          selected: selected.includes(value.value)
        }))
      };
    });

/**
 * The narrowing rows for a category page, or for the all-products page when no
 * category is given. Pass the summary of the listing as it is narrowed: the
 * whole catalogue, or only a search's or a collection's products.
 *
 * - With subcategories: a tile for each one that has products.
 * - Without: a tile for each value of the category's main group, the first
 *   descriptive attribute its products hold, in the admin panel's order.
 * - Then chips for sibling categories and for up to two more attributes.
 */
export const buildCategoryNarrowing = ({
  tree,
  summary,
  category,
  params
}: {
  tree: CategoryTree;
  summary: BrowseSummary | null;
  category: TreeCategory | null;
  params: ListingParams;
}): { tilesLabel?: string; tiles: NarrowingTile[]; chipRows: NarrowingChipRow[] } => {
  const path = category ? categoryPath(category) : '/categories';
  const facets = !summary
    ? []
    : (category ? summariseSubtree(tree, summary, category.id).facets : summary.facets).filter(canNarrow);

  const subcategories = categoryTiles(tree, summary, getChildren(tree, category?.id ?? null), params);

  let tilesLabel: string | undefined;
  let tiles = subcategories;
  let remaining = facets;

  if (!subcategories.length) {
    const mainGroup = facets.find((facet) => facet.kind === 'group');
    if (mainGroup) {
      const selected = selectedValues(params, mainGroup.handle);
      tilesLabel = `Shop by ${mainGroup.name.toLowerCase()}`;
      tiles = mainGroup.values.map((value) => {
        const isSelected = selected.includes(value.value);
        return {
          key: `${mainGroup.handle}-${value.value}`,
          href: listingHref(path, params, { [mainGroup.handle]: isSelected ? [] : [value.value] }),
          name: value.value,
          imageUrl: value.image_url,
          count: value.count,
          selected: isSelected
        };
      });
      remaining = facets.filter((facet) => facet !== mainGroup);
    }
  }

  const chipRows: NarrowingChipRow[] = [];

  const parent = category?.parent_category_id ? tree.byId.get(category.parent_category_id) : undefined;
  if (category && parent) {
    chipRows.push({
      key: 'siblings',
      label: `More in ${parent.name}`,
      chips: getChildren(tree, parent.id)
        .filter((sibling) => sibling.id !== category.id && hasProducts(tree, summary, sibling.id))
        .map((sibling) => ({
          key: sibling.handle,
          href: categoryHref(sibling, params),
          label: sibling.name
        }))
    });
  }

  chipRows.push(...shopByRows(remaining, params, path));

  return { tilesLabel, tiles, chipRows };
};

/**
 * The narrowing rows for a listing that is not a category: search results or a
 * collection. Chips for the categories its products sit in, most products
 * first, then the usual attribute shortcuts.
 */
export const buildScopedNarrowing = ({
  tree,
  summary,
  params,
  path,
  carry
}: {
  tree: CategoryTree;
  /** Summary of this listing's products only. */
  summary: BrowseSummary;
  params: ListingParams;
  /** Where the attribute chips keep the shopper. */
  path: string;
  /** What a category chip takes along, so the listing stays narrowed there. */
  carry: ListingParams;
}): { tiles: NarrowingTile[]; chipRows: NarrowingChipRow[] } => {
  const categories = summary.categories
    .filter((entry) => entry.product_count > 0 && tree.byId.has(entry.id))
    .sort((a, b) => b.product_count - a.product_count)
    .slice(0, MAX_CATEGORY_CHIPS);

  return {
    tiles: [],
    chipRows: [
      {
        key: 'categories',
        label: 'Narrow by category',
        chips: categories.map((entry) => {
          const category = tree.byId.get(entry.id)!;
          return {
            key: category.handle,
            href: listingHref(categoryPath(category), carry),
            label: category.name,
            count: summary.complete ? entry.product_count : undefined
          };
        })
      },
      ...shopByRows(summary.facets.filter(canNarrow), params, path)
    ]
  };
};

/**
 * Chips for the curated collections that hold products of this listing. One
 * narrows the page to that collection without leaving it.
 */
export const buildCollectionsRow = ({
  tree,
  summary,
  category,
  collections,
  params
}: {
  tree: CategoryTree;
  /** Summary of the whole catalogue, so every collection stays on offer. */
  summary: BrowseSummary | null;
  category: TreeCategory | null;
  collections: { id: string; handle: string; title: string }[];
  params: ListingParams;
}): NarrowingChipRow | null => {
  if (!summary || !collections.length) {
    return null;
  }

  const counts = new Map<string, number>();
  if (category) {
    const subtree = new Set(getSubtreeIds(tree, category.id));
    for (const entry of summary.categories) {
      if (!subtree.has(entry.id)) continue;
      for (const collection of entry.collections ?? []) {
        counts.set(collection.id, (counts.get(collection.id) ?? 0) + collection.product_count);
      }
    }
  } else {
    for (const collection of summary.collections) {
      counts.set(collection.id, collection.product_count);
    }
  }

  const path = category ? categoryPath(category) : '/categories';
  const selected = firstValue(params.collection);
  const chips = collections
    .filter((collection) => (counts.get(collection.id) ?? 0) > 0)
    .sort((a, b) => counts.get(b.id)! - counts.get(a.id)! || a.title.localeCompare(b.title))
    .slice(0, MAX_CHIPS)
    .map((collection) => ({
      key: collection.handle,
      href: listingHref(path, params, {
        collection: collection.handle === selected ? null : collection.handle
      }),
      label: collection.title,
      selected: collection.handle === selected
    }));

  return chips.length ? { key: 'collections', label: 'Curated picks', chips } : null;
};