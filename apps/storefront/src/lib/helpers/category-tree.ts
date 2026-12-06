import type { BrowseSummary, CategorySummary, Facet, FacetValue } from '@/lib/data/browse-summary';

export type TreeCategory = {
  id: string;
  handle: string;
  name: string;
  description?: string | null;
  rank?: number | null;
  parent_category_id?: string | null;
};

export type CategoryTree<T extends TreeCategory = TreeCategory> = {
  byId: Map<string, T>;
  byHandle: Map<string, T>;
  /** Direct children per parent id, in admin order; roots are under `null`. */
  children: Map<string | null, T[]>;
};

/** Indexes a flat category list so any depth can be walked. */
export const buildCategoryTree = <T extends TreeCategory>(categories: T[]): CategoryTree<T> => {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const byHandle = new Map(categories.map((category) => [category.handle, category]));
  const children = new Map<string | null, T[]>();

  for (const category of categories) {
    // A parent that is not in the list (inactive, say) leaves its children at the top.
    const parentId =
      category.parent_category_id && byId.has(category.parent_category_id)
        ? category.parent_category_id
        : null;
    const siblings = children.get(parentId);
    if (siblings) siblings.push(category);
    else children.set(parentId, [category]);
  }

  for (const siblings of children.values()) {
    siblings.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || a.name.localeCompare(b.name));
  }

  return { byId, byHandle, children };
};

export const getChildren = <T extends TreeCategory>(tree: CategoryTree<T>, id: string | null): T[] =>
  tree.children.get(id) ?? [];

/** From the department down to the category's parent. */
export const getAncestors = <T extends TreeCategory>(tree: CategoryTree<T>, id: string): T[] => {
  const ancestors: T[] = [];
  const seen = new Set([id]);
  let parentId = tree.byId.get(id)?.parent_category_id;

  while (parentId && !seen.has(parentId)) {
    const parent = tree.byId.get(parentId);
    if (!parent) break;
    ancestors.unshift(parent);
    seen.add(parentId);
    parentId = parent.parent_category_id;
  }

  return ancestors;
};

/** The category and everything beneath it. */
export const getSubtreeIds = (tree: CategoryTree, id: string): string[] => {
  const ids: string[] = [];
  const queue = [id];
  const seen = new Set<string>();

  while (queue.length) {
    const current = queue.shift()!;
    if (seen.has(current)) continue;
    seen.add(current);
    ids.push(current);
    queue.push(...getChildren(tree, current).map((child) => child.id));
  }

  return ids;
};

const compareValues = (a: FacetValue, b: FacetValue) =>
  b.count - a.count || a.value.localeCompare(b.value, undefined, { numeric: true });

const mergeFacets = (groups: Facet[][]): Facet[] => {
  const merged = new Map<string, Omit<Facet, 'values'> & { values: Map<string, FacetValue> }>();

  for (const facets of groups) {
    for (const facet of facets) {
      let target = merged.get(facet.handle);
      if (!target) {
        target = { ...facet, values: new Map() };
        merged.set(facet.handle, target);
      }
      for (const value of facet.values) {
        const existing = target.values.get(value.value);
        if (existing) {
          existing.count += value.count;
          existing.image_url ??= value.image_url;
        } else {
          target.values.set(value.value, { ...value });
        }
      }
    }
  }

  return [...merged.values()]
    .map((facet) => ({ ...facet, values: [...facet.values.values()].sort(compareValues) }))
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
};

export type SubtreeSummary = {
  productCount: number;
  /** Admin image of the category itself, else a product photo from its subtree. */
  imageUrl: string | null;
  facets: Facet[];
};

/**
 * Adds up a category and everything beneath it. A product sits in one category,
 * so the sums are exact.
 */
export const summariseSubtree = (
  tree: CategoryTree,
  summary: BrowseSummary,
  id: string
): SubtreeSummary => {
  const byId = new Map(summary.categories.map((entry) => [entry.id, entry]));
  const entries = getSubtreeIds(tree, id)
    .map((subtreeId) => byId.get(subtreeId))
    .filter((entry): entry is CategorySummary => Boolean(entry));

  return {
    productCount: entries.reduce((total, entry) => total + entry.product_count, 0),
    imageUrl:
      byId.get(id)?.image_url ??
      entries.find((entry) => entry.product_image_url)?.product_image_url ??
      null,
    facets: mergeFacets(entries.map((entry) => entry.facets))
  };
};

/**
 * Whether a category has anything to show. Without a summary nothing is known
 * to be empty, so everything stays visible.
 */
export const hasProducts = (
  tree: CategoryTree,
  summary: BrowseSummary | null,
  id: string
): boolean => !summary || summariseSubtree(tree, summary, id).productCount > 0;
