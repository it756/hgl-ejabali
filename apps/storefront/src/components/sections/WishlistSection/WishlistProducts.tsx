'use client';

import { Suspense } from 'react';

import { buttonClasses } from '@/components/atoms/Button/Button';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { ProductCard } from '@/components/organisms/ProductCard/ProductCard';
import { productGridClasses } from '@/components/organisms/ProductGrid/grid-classes';
import { useWishlist } from '@/components/providers/Wishlist/WishlistProvider';
import { cn } from '@/lib/utils';
import type { ProductCardModel } from '@/types/product-card';

export const WishlistMessage = ({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action: { href: string; label: string };
}) => (
  <div
    className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center"
    data-testid="wishlist-message"
  >
    <h2 className="heading-md text-primary">{title}</h2>
    <p className="text-lg text-secondary">{description}</p>
    <LocalizedClientLink
      href={action.href}
      className={cn(buttonClasses('filled', 'large'), 'mt-3 inline-flex h-12 items-center py-0')}
    >
      {action.label}
    </LocalizedClientLink>
  </div>
);

const Grid = ({ cards }: { cards: ProductCardModel[] }) => (
  <ul
    className={productGridClasses()}
    data-testid="wishlist-grid"
  >
    {cards.map((card, index) => (
      <li key={card.id}>
        <ProductCard
          card={card}
          priority={index < 4}
        />
      </li>
    ))}
  </ul>
);

// A product leaves the page as soon as its heart is cleared, without a reload.
const SavedGrid = ({ cards }: { cards: ProductCardModel[] }) => {
  const { has } = useWishlist();
  const saved = cards.filter((card) => has(card.id));

  if (!saved.length) {
    return (
      <WishlistMessage
        title="Your wishlist is empty"
        description="Tap the heart on any product to save it here for later."
        action={{ href: '/categories', label: 'Browse products' }}
      />
    );
  }

  return <Grid cards={saved} />;
};

export function WishlistProducts({ cards }: { cards: ProductCardModel[] }) {
  return (
    <Suspense fallback={<Grid cards={cards} />}>
      <SavedGrid cards={cards} />
    </Suspense>
  );
}
