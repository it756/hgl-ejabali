import { Suspense } from 'react';

import type { Metadata } from 'next';

import { SkeletonProductCard } from '@/components/organisms/ProductCard/SkeletonProductCard';
import { productGridClasses } from '@/components/organisms/ProductGrid/grid-classes';
import {
  WishlistMessage,
  WishlistProducts
} from '@/components/sections/WishlistSection/WishlistProducts';
import { buildProductCards } from '@/lib/data/product-cards';
import { listWishlistProducts } from '@/lib/data/wishlist';

export const metadata: Metadata = {
  title: 'Wishlist',
  robots: { index: false, follow: false }
};

type WishlistParams = Promise<{ locale: string }>;

export default function WishlistPage({ params }: { params: WishlistParams }) {
  return (
    <main
      className="container"
      data-testid="wishlist-page"
    >
      <h1 className="heading-xl mb-8 text-primary">Wishlist</h1>
      <Suspense
        fallback={
          <div
            aria-busy="true"
            className={productGridClasses()}
            data-testid="wishlist-loading"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <SkeletonProductCard key={index} />
            ))}
          </div>
        }
      >
        <WishlistContent params={params} />
      </Suspense>
    </main>
  );
}

async function WishlistContent({ params }: { params: WishlistParams }) {
  const { locale } = await params;
  const products = await listWishlistProducts(locale);

  // The wishlist is saved on the shopper's account.
  if (products === null) {
    return (
      <WishlistMessage
        title="Log in to see your wishlist"
        description="Your saved products are kept on your account, so they follow you to any device."
        action={{ href: `/login?redirectTo=${encodeURIComponent(`/${locale}/wishlist`)}`, label: 'Log in' }}
      />
    );
  }

  const cards = await buildProductCards(products, locale);

  return <WishlistProducts cards={cards} />;
}
