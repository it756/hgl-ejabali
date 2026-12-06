import { HttpTypes } from '@medusajs/types';

import { CategoryBar } from '@/components/cells/CategoryBar/CategoryBar';
import { MegaMenuPanel } from '@/components/cells/CategoryBar/MegaMenuPanel';
import { FloatingCart } from '@/components/cells/FloatingCart/FloatingCart';
import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { Sidebar } from '@/components/organisms/Sidebar/Sidebar';
import { SidebarProvider } from '@/components/providers/Sidebar/SidebarProvider';
import { getBrowseSummary } from '@/lib/data/browse-summary';
import { listCategories } from '@/lib/data/categories';
import { listCollections } from '@/lib/data/collections';
import { listRegions } from '@/lib/data/regions';
import { buildCategoryTree, hasProducts } from '@/lib/helpers/category-tree';
import type { NavCategory } from '@/types/navigation';

import { MarketplaceMain } from './MarketplaceMain';

type Category = HttpTypes.StoreProductCategory;

const MEGA_MENU_COLLECTIONS = 6;

const toNavCategory = (category: Category): NavCategory => ({
  id: category.id,
  handle: category.handle,
  name: category.name,
  children: (category.category_children ?? []).map(toNavCategory)
});

const mapHandlesToRoot = (roots: NavCategory[]) => {
  const rootByHandle: Record<string, string> = {};
  const walk = (category: NavCategory, root: string) => {
    rootByHandle[category.handle] = root;
    category.children.forEach((child) => walk(child, root));
  };
  roots.forEach((root) => walk(root, root.handle));
  return rootByHandle;
};

/**
 * The one shell every marketplace page shares: header, expandable sidebar,
 * category bar with mega menu, footer and floating cart. Pages only supply
 * their content and, optionally, a `PageTheme`.
 */
export async function MarketplaceLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const [regions, { parentCategories, categories, allCategories }, { collections }, summary] =
    await Promise.all([listRegions(), listCategories(), listCollections(), getBrowseSummary()]);

  // `categories` carries each second-level category with its own children attached.
  const grandchildrenById = new Map(categories.map((category) => [category.id, category.category_children ?? []]));

  // A category with nothing to sell, at any level, is left out of the navigation.
  const tree = buildCategoryTree(allCategories);
  const withProducts = (category: Category): Category[] =>
    hasProducts(tree, summary, category.id)
      ? [{ ...category, category_children: (category.category_children ?? []).flatMap(withProducts) }]
      : [];

  const departments: Category[] = [...parentCategories]
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((parent) => ({
      ...parent,
      category_children: (parent.category_children ?? []).map((child) => ({
        ...child,
        category_children: grandchildrenById.get(child.id) ?? child.category_children ?? []
      }))
    }))
    .flatMap(withProducts);

  const navCategories = departments.map(toNavCategory);

  const menuCollections = collections
    .slice(0, MEGA_MENU_COLLECTIONS)
    .map(({ id, handle, title }) => ({ id, handle, title }));

  const panels = Object.fromEntries(
    departments.map((department) => [
      department.id,
      <MegaMenuPanel
        key={department.id}
        category={department}
        collections={menuCollections}
        params={params}
      />
    ])
  );

  // The country selector only needs each region's id and countries.
  const selectorRegions = regions.map(({ id, countries }) => ({
    id,
    countries: (countries ?? []).map(({ iso_2, display_name }) => ({ iso_2, display_name }))
  })) as HttpTypes.StoreRegion[];

  return (
    <SidebarProvider>
      <div className="flex min-h-screen">
        <Sidebar
          categories={navCategories}
          regions={selectorRegions}
          vendorUrl={process.env.NEXT_PUBLIC_VENDOR_URL}
        />
        <MarketplaceMain>
          <div className="sticky top-0 z-40 bg-primary">
            <Header />
            <CategoryBar
              items={navCategories.map(({ id, handle, name }) => ({ id, handle, name }))}
              panels={panels}
              rootByHandle={mapHandlesToRoot(navCategories)}
            />
          </div>
          <div className="flex-1">{children}</div>
          <Footer />
        </MarketplaceMain>
      </div>
      <FloatingCart />
    </SidebarProvider>
  );
}
