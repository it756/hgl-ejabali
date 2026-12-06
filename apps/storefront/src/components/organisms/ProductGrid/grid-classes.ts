import { cn } from '@/lib/utils';

const columnClasses = {
  // Full-width grids: home, wishlist, similar items.
  wide: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
  // Grids that sit beside a filter sidebar.
  narrow: 'grid-cols-2 xl:grid-cols-3'
};

export type ProductGridColumns = keyof typeof columnClasses;

// Kept apart from ProductGrid so client components and skeletons can share the
// layout without importing its server-only data fetching.
export const productGridClasses = (columns: ProductGridColumns = 'wide') =>
  cn('grid gap-x-4 gap-y-10 md:gap-x-6', columnClasses[columns]);
