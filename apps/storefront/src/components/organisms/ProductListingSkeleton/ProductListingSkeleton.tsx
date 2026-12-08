import { SkeletonProductCard } from '@/components/organisms/ProductCard/SkeletonProductCard';
import { productGridClasses } from '@/components/organisms/ProductGrid/grid-classes';

/** Holds the place of a listing page: heading, toolbar and a full-width grid. */
export const ProductListingSkeleton = () => {
  return (
    <div
      className="py-4"
      data-testid="product-listing-skeleton"
    >
      <div className="h-10 w-56 animate-pulse rounded-sm bg-secondary" />
      <div className="mt-6 flex items-center justify-between border-y py-3">
        <div className="h-10 w-28 animate-pulse rounded-full bg-secondary" />
        <div className="h-10 w-40 animate-pulse rounded-full bg-secondary" />
      </div>
      <div className={productGridClasses('wide') + ' mt-8'}>
        {Array.from({ length: 8 }, (_, index) => (
          <SkeletonProductCard key={index} />
        ))}
      </div>
    </div>
  );
};