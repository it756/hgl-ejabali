import type {
  NarrowingChipRow,
  NarrowingTile
} from '@/components/organisms/ListingNarrowing/ListingNarrowing';
import type { BrowseSummary, Facet } from '@/lib/data/browse-summary';

import {
  getChildren,
  hasProducts,
  summariseSubtree,
  type CategoryTree,
  type TreeCategory
} from './category-tree';

export type ListingParams = Record<string, string | string[] | undefined>;

// Chips are shortcuts; the filter panel lists every value.
const MAX_CHIPS = 8;
const MAX_SHOP_BY_ROWS = 2;

const selectedValues = (params: ListingParams, handle: string): string[] => {
  const raw = params[handle];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value ? value.split(',').filter(Boolean) : [];
};

/** The current listing address with one filter changed; paging starts over. */
const withFilter = (path: string, params: ListingParams, handle: string, values: string[]) => {
  const query = new URLSearchParams();
  for (const [key, raw] of Object.entries(params)) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value && key !== handle && key !== 'page') {
      query.set(key, value);
    }
  }
  if (values.length) {
    query.set(handle, values.join(','));
  }
  const search = query.toString();
  return search ? `${path}?${search}` : path;
};

const categoryPath = (category: TreeCategory) => `/categories/${category.handle}`;

const categoryTiles = (
  tree: CategoryTree,
  summary: BrowseSummary | null,
  categories: TreeCategory[]
): NarrowingTile[] =>
  categories
    .filter((category) => hasProducts(tree, summary, category.id))
    .map((category) => {
      const subtree = summary ? summariseSubtree(tree, summary, category.id) : null;
      return {
        key: category.handle,
        href: categoryPath(category),
        name: category.name,
        imageUrl: subtree?.imageUrl ?? null,
        count: subtree?.productCount
      };
    });

/** A facet is worth offering only when it can split the listing. */
const canNarrow = (facet: Facet) => facet.values.length > 1;

/**
 * The narrowing rows for a category page, or for the all-products page when no
 * category is given.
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

  const subcategories = categoryTiles(tree, summary, getChildren(tree, category?.id ?? null));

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
          href: withFilter(path, params, mainGroup.handle, isSelected ? [] : [value.value]),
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
        .map((sibling) => ({ key: sibling.handle, href: categoryPath(sibling), label: sibling.name }))
    });
  }

  // Descriptive groups first, then sizes and colours.
  const shopBy = [...remaining].sort(
    (a, b) => Number(a.kind === 'option') - Number(b.kind === 'option') || a.rank - b.rank
  );
  for (const facet of shopBy.slice(0, MAX_SHOP_BY_ROWS)) {
    const selected = selectedValues(params, facet.handle);
    chipRows.push({
      key: facet.handle,
      label: `Shop by ${facet.name.toLowerCase()}`,
      chips: facet.values.slice(0, MAX_CHIPS).map((value) => {
        const isSelected = selected.includes(value.value);
        return {
          key: value.value,
          href: withFilter(
            path,
            params,
            facet.handle,
            isSelected ? selected.filter((item) => item !== value.value) : [...selected, value.value]
          ),
          label: value.value,
          selected: isSelected
        };
      })
    });
  }

  return { tilesLabel, tiles, chipRows };
};
