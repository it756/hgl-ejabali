'use client';

import { Suspense, useEffect, useRef, useState } from 'react';

import Image from 'next/image';

import { buttonClasses } from '@/components/atoms/Button/Button';
import { StarRating } from '@/components/atoms/StarRating/StarRating';
import { WishlistButton } from '@/components/cells/WishlistButton/WishlistButton';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { useCartContext } from '@/components/providers';
import { useLocale } from '@/components/providers/Locale/LocaleProvider';
import { TickHeavyIcon } from '@/icons';
import { toast } from '@/lib/helpers/toast';
import { cn } from '@/lib/utils';
import type { ProductCardModel, ProductCardPurchase } from '@/types/product-card';

const SWIPE_THRESHOLD_PX = 30;
const ADDED_FEEDBACK_MS = 2000;
const IMAGE_SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw';

const actionClasses = cn(buttonClasses('filled'), 'flex h-10 w-full items-center justify-center gap-2 py-0');

const ProductCardImages = ({ card, priority }: { card: ProductCardModel; priority: boolean }) => {
  const [showSecondary, setShowSecondary] = useState(false);
  const pointerStartX = useRef<number | null>(null);
  const { primaryImage, secondaryImage, title } = card;

  // Touch has no hover, so a sideways swipe moves between the two images.
  const swipeHandlers = secondaryImage
    ? {
        onPointerDown: (event: React.PointerEvent) => {
          pointerStartX.current = event.pointerType === 'touch' ? event.clientX : null;
        },
        onPointerUp: (event: React.PointerEvent) => {
          if (pointerStartX.current === null) return;
          const distance = event.clientX - pointerStartX.current;
          pointerStartX.current = null;
          if (Math.abs(distance) >= SWIPE_THRESHOLD_PX) setShowSecondary(distance < 0);
        }
      }
    : {};

  return (
    <div
      className="relative h-full w-full touch-pan-y"
      data-testid="product-card-image-container"
      {...swipeHandlers}
    >
      {primaryImage ? (
        <Image
          src={decodeURIComponent(primaryImage)}
          alt={title}
          fill
          priority={priority}
          sizes={IMAGE_SIZES}
          className="object-cover"
          data-testid="product-card-image"
        />
      ) : (
        <Image
          src="/images/placeholder.svg"
          alt=""
          fill
          sizes={IMAGE_SIZES}
          className="object-contain p-10 opacity-40"
          data-testid="product-card-placeholder-image"
        />
      )}

      {secondaryImage && (
        <>
          <Image
            src={decodeURIComponent(secondaryImage)}
            alt=""
            fill
            loading="lazy"
            sizes={IMAGE_SIZES}
            className={cn(
              'object-cover opacity-0 transition-opacity duration-300 ease-out motion-reduce:transition-none',
              'group-has-[[data-card-image-link]:focus-visible]/card:opacity-100 [@media(hover:hover)]:group-hover/card:opacity-100',
              showSecondary && 'opacity-100'
            )}
            data-testid="product-card-secondary-image"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-3 hidden justify-center gap-1.5 [@media(hover:none)]:flex"
          >
            {[false, true].map((isSecondary) => (
              <span
                key={String(isSecondary)}
                className={cn(
                  'h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_2px_rgba(0,0,0,0.5)] transition-opacity',
                  showSecondary === isSecondary ? 'opacity-100' : 'opacity-50'
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const AddToCartButton = ({
  card,
  purchase
}: {
  card: ProductCardModel;
  purchase: Extract<ProductCardPurchase, { kind: 'add' }>;
}) => {
  const { addToCart, cart } = useCartContext();
  const locale = useLocale();
  const [status, setStatus] = useState<'idle' | 'adding' | 'added'>('idle');
  // State updates are asynchronous, so a ref is what actually stops a double click adding twice.
  const isSubmitting = useRef(false);
  const feedbackTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(feedbackTimer.current), []);

  const quantityInCart =
    cart?.items?.find((item) => item.metadata?.offer_id === purchase.offerId)?.quantity ?? 0;
  const isStockLimitReached = quantityInCart >= purchase.stock;

  const handleAdd = async () => {
    if (isSubmitting.current || isStockLimitReached) return;

    isSubmitting.current = true;
    setStatus('adding');

    try {
      await addToCart({
        offerId: purchase.offerId,
        quantity: 1,
        countryCode: locale,
        optimisticItem: {
          currencyCode: purchase.currencyCode,
          item: {
            thumbnail: card.primaryImage || '',
            product_title: card.title,
            product_id: card.id,
            variant_id: purchase.variantId,
            quantity: 1,
            subtotal: purchase.subtotal,
            total: purchase.total,
            tax_total: purchase.total - purchase.subtotal,
            metadata: { offer_id: purchase.offerId }
          }
        }
      });
      setStatus('added');
      feedbackTimer.current = window.setTimeout(() => setStatus('idle'), ADDED_FEEDBACK_MS);
    } catch {
      setStatus('idle');
      toast.error({
        title: 'Could not add to cart',
        description: 'Nothing was added. Please try again.'
      });
    } finally {
      isSubmitting.current = false;
    }
  };

  const label = isStockLimitReached
    ? 'Maximum in cart'
    : status === 'adding'
      ? 'Adding…'
      : status === 'added'
        ? 'Added to cart'
        : 'Add to cart';

  return (
    <button
      type="button"
      onClick={handleAdd}
      disabled={isStockLimitReached || status === 'adding'}
      aria-label={`${label}: ${card.title}`}
      className={actionClasses}
      data-testid="product-card-add-to-cart"
      data-status={status}
    >
      {status === 'added' && !isStockLimitReached && (
        <TickHeavyIcon
          size={16}
          color="rgba(var(--content-action-on-primary))"
        />
      )}
      <span aria-live="polite">{label}</span>
    </button>
  );
};

const PurchaseAction = ({ card }: { card: ProductCardModel }) => {
  const { purchase } = card;

  if (purchase.kind === 'options') {
    return (
      <LocalizedClientLink
        href={`/products/${card.handle}`}
        aria-label={`Choose options: ${card.title}`}
        className={cn(buttonClasses('outlined'), 'flex h-10 w-full items-center justify-center py-0')}
        data-testid="product-card-choose-options"
      >
        Choose options
      </LocalizedClientLink>
    );
  }

  if (purchase.kind === 'unavailable') {
    return (
      <button
        type="button"
        disabled
        className={actionClasses}
        data-testid="product-card-unavailable"
      >
        {purchase.label}
      </button>
    );
  }

  return (
    // The cart streams in after the page shell; until then the button is shown but inactive.
    <Suspense
      fallback={
        <button
          type="button"
          disabled
          className={actionClasses}
        >
          Add to cart
        </button>
      }
    >
      <AddToCartButton
        card={card}
        purchase={purchase}
      />
    </Suspense>
  );
};

export const ProductCard = ({
  card,
  priority = false,
  className
}: {
  card: ProductCardModel;
  /** Load the image eagerly; set for cards visible without scrolling. */
  priority?: boolean;
  className?: string;
}) => {
  const productHref = `/products/${card.handle}`;

  return (
    <article
      className={cn('group/card flex h-full flex-col', className)}
      data-testid="product-card"
      data-product-handle={card.handle}
    >
      <div className="relative aspect-square overflow-hidden rounded-lg bg-secondary">
        <LocalizedClientLink
          href={productHref}
          aria-label={`View ${card.title}`}
          className="block h-full w-full"
          data-card-image-link=""
          data-testid="product-card-link"
        >
          <ProductCardImages
            card={card}
            priority={priority}
          />
        </LocalizedClientLink>
        <WishlistButton
          productId={card.id}
          productTitle={card.title}
          className="absolute right-3 top-3"
        />
      </div>

      <div
        className="flex flex-1 flex-col px-1 pt-3"
        data-testid="product-card-info"
      >
        {card.seller && (
          <LocalizedClientLink
            href={`/sellers/${card.seller.handle}`}
            className="label-caps mb-1 w-fit text-secondary transition-colors hover:text-primary"
            data-testid="product-card-seller"
          >
            {card.seller.name}
          </LocalizedClientLink>
        )}

        <h3
          className="label-md line-clamp-2 text-primary"
          data-testid="product-card-title"
        >
          <LocalizedClientLink
            href={productHref}
            className="underline-offset-4 hover:underline"
          >
            {card.title}
          </LocalizedClientLink>
        </h3>

        {card.rating && (
          <div
            className="mt-1.5 flex items-center gap-1.5"
            role="img"
            aria-label={`Rated ${card.rating.value} out of 5 from ${card.rating.count} ${card.rating.count === 1 ? 'review' : 'reviews'}`}
            data-testid="product-card-rating"
          >
            <StarRating
              rate={card.rating.value}
              starSize={14}
            />
            <span className="text-sm text-secondary">
              {card.rating.value.toFixed(1)} ({card.rating.count})
            </span>
          </div>
        )}

        <div
          className="mt-1.5 flex flex-wrap items-baseline gap-x-2"
          data-testid="product-card-price"
        >
          {card.price ? (
            <>
              <p
                className={cn('label-lg', card.originalPrice ? 'text-accent' : 'text-primary')}
                data-testid="product-card-current-price"
              >
                {card.priceFrom && <span className="text-sm mr-1 font-normal text-secondary">From</span>}
                {card.price}
              </p>
              {card.originalPrice && (
                <p
                  className="text-md text-secondary line-through"
                  data-testid="product-card-original-price"
                >
                  {card.originalPrice}
                </p>
              )}
            </>
          ) : (
            <p className="text-md text-secondary">Price unavailable</p>
          )}
        </div>

        <div className="mt-auto pt-3">
          <PurchaseAction card={card} />
        </div>
      </div>
    </article>
  );
};
