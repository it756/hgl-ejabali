import { Suspense } from 'react';

import { HttpTypes } from '@medusajs/types';
import Image from 'next/image';
import { connection } from 'next/server';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { ArrowRightIcon } from '@/icons';
import { collectCategorySubtreeIds } from '@/lib/data/categories';
import { listProducts } from '@/lib/data/products';

const NEW_IN_LIMIT = 3;

const ColumnLabel = ({ children }: { children: React.ReactNode }) => (
  <h3 className="label-caps mb-4 text-secondary">{children}</h3>
);

const NewInSkeleton = () => (
  <ul
    aria-busy="true"
    className="flex flex-col gap-4"
  >
    {Array.from({ length: NEW_IN_LIMIT }, (_, index) => (
      <li
        key={index}
        className="flex items-center gap-3"
      >
        <span className="h-16 w-16 shrink-0 animate-pulse rounded-sm bg-secondary" />
        <span className="h-4 w-32 animate-pulse rounded-xs bg-secondary" />
      </li>
    ))}
  </ul>
);

const NewIn = async ({
  category,
  params
}: {
  category: HttpTypes.StoreProductCategory;
  params: Promise<{ locale: string }>;
}) => {
  // The menu is on every page, so prerendering it would run one product query per department
  // and locale for each of them at build time. It is filled in at request time instead; the
  // query itself is still cached.
  await connection();
  const { locale } = await params;

  const {
    response: { products }
  } = await listProducts({
    countryCode: locale,
    category_id: collectCategorySubtreeIds(category),
    forCards: true,
    queryParams: { limit: NEW_IN_LIMIT, order: '-created_at' }
  });

  if (!products.length) {
    return <p className="text-md text-secondary">New arrivals will appear here.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {products.map((product) => (
        <li key={product.id}>
          <LocalizedClientLink
            href={`/products/${product.handle}`}
            className="group flex items-center gap-3"
          >
            <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-sm bg-secondary">
              {product.thumbnail && (
                <Image
                  src={decodeURIComponent(product.thumbnail)}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              )}
            </span>
            <span className="label-md min-w-0 truncate text-primary group-hover:underline">
              {product.title}
            </span>
          </LocalizedClientLink>
        </li>
      ))}
    </ul>
  );
};

export function MegaMenuPanel({
  category,
  collections,
  params
}: {
  category: HttpTypes.StoreProductCategory;
  collections: Pick<HttpTypes.StoreCollection, 'id' | 'handle' | 'title'>[];
  params: Promise<{ locale: string }>;
}) {
  const subcategories = category.category_children ?? [];

  return (
    <div className="mx-auto grid w-full max-w-[1280px] gap-x-10 gap-y-8 px-4 py-8 md:grid-cols-2 md:px-6 lg:grid-cols-[1.1fr_1.5fr_1.3fr_0.9fr] lg:px-8 lg:py-10">
      <div className="flex flex-col items-start gap-3">
        <ColumnLabel>Department</ColumnLabel>
        <p className="heading-lg -mt-2 text-primary">{category.name}</p>
        {category.description && (
          <p className="text-md max-w-xs text-secondary">{category.description}</p>
        )}
        <LocalizedClientLink
          href={`/categories/${category.handle}`}
          className="label-md mt-2 inline-flex items-center gap-2 text-primary underline-offset-4 hover:underline"
          data-testid={`mega-menu-shop-all-${category.handle}`}
        >
          Shop all {category.name}
          <ArrowRightIcon size={16} />
        </LocalizedClientLink>
      </div>

      {subcategories.length > 0 && (
        <div>
          <ColumnLabel>Categories</ColumnLabel>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-4">
            {subcategories.map((child) => (
              <li key={child.id}>
                <LocalizedClientLink
                  href={`/categories/${child.handle}`}
                  className="label-md text-primary underline-offset-4 hover:underline"
                >
                  {child.name}
                </LocalizedClientLink>
                {(child.category_children?.length ?? 0) > 0 && (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {child.category_children!.map((grandchild) => (
                      <li key={grandchild.id}>
                        <LocalizedClientLink
                          href={`/categories/${grandchild.handle}`}
                          className="text-md text-secondary transition-colors hover:text-primary"
                        >
                          {grandchild.name}
                        </LocalizedClientLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <ColumnLabel>New in</ColumnLabel>
        <Suspense fallback={<NewInSkeleton />}>
          <NewIn
            category={category}
            params={params}
          />
        </Suspense>
      </div>

      {collections.length > 0 && (
        <div>
          <ColumnLabel>Collections</ColumnLabel>
          <ul className="flex flex-col gap-2.5">
            {collections.map((collection) => (
              <li key={collection.id}>
                <LocalizedClientLink
                  href={`/collections/${collection.handle}`}
                  className="text-md text-secondary transition-colors hover:text-primary"
                >
                  {collection.title}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
