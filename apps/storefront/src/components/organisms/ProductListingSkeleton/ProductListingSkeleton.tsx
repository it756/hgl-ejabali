import { SkeletonProductCard } from '@/components/organisms/ProductCard/SkeletonProductCard';
import { productGridClasses } from '@/components/organisms/ProductGrid/grid-classes';

export const ProductListingSkeleton = () => {
  return (
    <div
      className="py-4"
      data-testid="product-listing-skeleton"
    >
      <div className="h-10 w-56 animate-pulse rounded-sm bg-secondary" />
      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-4">
        <div className="hidden flex-col gap-4 md:flex">
          <div className="h-48 animate-pulse rounded-md bg-secondary" />
          <div className="h-48 animate-pulse rounded-md bg-secondary" />
        </div>
        <div className="md:col-span-3">
          <div className={productGridClasses('narrow')}>
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonProductCard key={index} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
