import { buttonClasses } from '@/components/atoms/Button/Button';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { ListingNarrowing } from '@/components/organisms/ListingNarrowing/ListingNarrowing';
import { getBrowseSummary } from '@/lib/data/browse-summary';
import { listCategories } from '@/lib/data/categories';
import { buildCategoryTree } from '@/lib/helpers/category-tree';
import { buildDepartmentTiles } from '@/lib/helpers/listing-narrowing';

/**
 * Shown instead of an empty grid: a way back out of the filters, and the
 * departments to carry on from.
 */
const ProductListingNoResultsView = async ({
  clearHref
}: {
  /** Where "Clear filters" leads; left out when nothing narrows the listing. */
  clearHref?: string;
}) => {
  const [{ allCategories }, summary] = await Promise.all([listCategories(), getBrowseSummary()]);
  const departments = buildDepartmentTiles(buildCategoryTree(allCategories), summary);

  return (
    <div className="my-10 w-full" data-testid="product-listing-no-results-view">
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 className="heading-lg text-primary">No products found</h2>
        <p className="text-lg text-secondary">
          {clearHref
            ? 'Nothing matches these filters. Try removing some, or browse a department.'
            : 'There is nothing here yet. Browse a department instead.'}
        </p>
        {clearHref && (
          <LocalizedClientLink
            href={clearHref}
            className={buttonClasses('filled', 'large')}
            data-testid="product-listing-clear-filters"
          >
            Clear filters
          </LocalizedClientLink>
        )}
      </div>
      <ListingNarrowing tilesLabel="Browse departments" tiles={departments} chipRows={[]} />
    </div>
  );
};

export default ProductListingNoResultsView;