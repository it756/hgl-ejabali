import { SectionHeading } from '@/components/molecules/SectionHeading/SectionHeading';
import { CategoryCard } from '@/components/organisms/CategoryCard/CategoryCard';
import { getBrowseSummary } from '@/lib/data/browse-summary';
import { listCategories } from '@/lib/data/categories';
import { buildCategoryTree, hasProducts } from '@/lib/helpers/category-tree';

// Pictures shipped in /public/images/categories; other categories use `metadata.image_url` when set.
const BUNDLED_CATEGORY_IMAGES = new Set(['accessories', 'boots', 'sandals', 'shirt', 'sneakers', 'sport']);

const MAX_CATEGORIES = 12;

export const HomeCategories = async ({ heading }: { heading: string }) => {
  const [{ parentCategories, allCategories }, summary] = await Promise.all([
    listCategories(),
    getBrowseSummary()
  ]);
  const tree = buildCategoryTree(allCategories);

  const categories = [...parentCategories]
    // A department with nothing to sell would lead to an empty page.
    .filter(({ id }) => hasProducts(tree, summary, id))
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .slice(0, MAX_CATEGORIES)
    .map(({ handle, name, metadata }) => ({
      handle,
      name,
      image:
        (typeof metadata?.image_url === 'string' && metadata.image_url) ||
        (BUNDLED_CATEGORY_IMAGES.has(handle) ? `/images/categories/${handle}.png` : null)
    }));

  if (!categories.length) return null;

  return (
    <section
      className="w-full"
      data-testid="home-categories"
    >
      <SectionHeading
        title={heading}
        link={{ href: '/categories', label: 'View all products' }}
      />
      <ul className="grid grid-cols-3 gap-x-4 gap-y-8 sm:grid-cols-4 md:gap-x-8 lg:grid-cols-6">
        {categories.map((category) => (
          <li key={category.handle}>
            <CategoryCard category={category} />
          </li>
        ))}
      </ul>
    </section>
  );
};
