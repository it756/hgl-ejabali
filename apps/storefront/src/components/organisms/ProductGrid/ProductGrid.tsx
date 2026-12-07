import { HttpTypes } from '@medusajs/types';

import { ProductCard } from '@/components/organisms/ProductCard/ProductCard';
import { buildProductCards } from '@/lib/data/product-cards';
import { cn } from '@/lib/utils';

import { productGridClasses, type ProductGridColumns } from './grid-classes';

/**
 * The one product grid. It resolves offers and ratings for all its products in
 * two requests and hands each card a ready-to-render model.
 */
export async function ProductGrid({
  products,
  locale,
  columns = 'wide',
  priorityCount = 0,
  sellerId,
  className,
  'data-testid': dataTestId = 'product-grid'
}: {
  products: HttpTypes.StoreProduct[];
  locale: string;
  columns?: ProductGridColumns;
  /** Number of leading cards whose image loads eagerly. */
  priorityCount?: number;
  /** Cards show this seller's own offer instead of the buybox winner. */
  sellerId?: string;
  className?: string;
  'data-testid'?: string;
}) {
  const cards = await buildProductCards(products, locale, sellerId);

  return (
    <ul
      className={cn(productGridClasses(columns), className)}
      data-testid={dataTestId}
    >
      {cards.map((card, index) => (
        <li key={card.id}>
          <ProductCard
            card={card}
            priority={index < priorityCount}
          />
        </li>
      ))}
    </ul>
  );
}
