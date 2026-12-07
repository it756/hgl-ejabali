import { HttpTypes } from '@medusajs/types';

import { SectionHeading } from '@/components/molecules/SectionHeading/SectionHeading';
import { ProductGrid } from '@/components/organisms/ProductGrid/ProductGrid';
import { listProducts } from '@/lib/data/products';

/**
 * A titled row of product cards. Pass `products` to show a specific set;
 * otherwise the newest products are shown.
 */
export const HomeProductSection = async ({
  heading,
  locale,
  products,
  limit = 4,
  link,
  priorityCount = 0
}: {
  heading: string;
  locale: string;
  products?: HttpTypes.StoreProduct[];
  limit?: number;
  link?: { href: string; label: string };
  priorityCount?: number;
}) => {
  const items =
    products ??
    (
      await listProducts({
        countryCode: locale,
        forCards: true,
        queryParams: { limit, order: '-created_at' }
      })
    ).response.products;

  if (!items.length) return null;

  return (
    <section
      className="w-full"
      data-testid="home-product-section"
    >
      <SectionHeading
        title={heading}
        link={link}
      />
      <ProductGrid
        products={items.slice(0, limit)}
        locale={locale}
        priorityCount={priorityCount}
      />
    </section>
  );
};
