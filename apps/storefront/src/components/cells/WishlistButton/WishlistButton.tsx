'use client';

import { Suspense } from 'react';

import { usePathname, useRouter } from 'next/navigation';

import { useLocale } from '@/components/providers/Locale/LocaleProvider';
import { useWishlist } from '@/components/providers/Wishlist/WishlistProvider';
import { HeartFilledIcon, HeartIcon } from '@/icons';
import { cn } from '@/lib/utils';

type WishlistButtonProps = {
  productId: string;
  productTitle: string;
  className?: string;
};

const buttonClasses =
  'flex h-9 w-9 items-center justify-center rounded-full bg-primary shadow-[0_1px_4px_rgba(0,0,0,0.16)] transition-transform duration-150 hover:scale-110 active:scale-95 motion-reduce:transition-none';

const ResolvedWishlistButton = ({ productId, productTitle, className }: WishlistButtonProps) => {
  const { has, isPending, isSignedIn, toggle } = useWishlist();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const isSaved = has(productId);

  const handleClick = () => {
    if (!isSignedIn) {
      // Saving needs an account; come back to this page after logging in.
      router.push(`/${locale}/login?redirectTo=${encodeURIComponent(pathname)}`);
      return;
    }
    toggle(productId);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isSaved}
      aria-busy={isPending(productId) || undefined}
      aria-label={isSaved ? `Remove ${productTitle} from wishlist` : `Save ${productTitle} to wishlist`}
      className={cn(buttonClasses, className)}
      data-testid="wishlist-button"
      data-saved={isSaved}
    >
      {isSaved ? (
        <HeartFilledIcon
          size={18}
          color="rgba(var(--accent))"
        />
      ) : (
        <HeartIcon size={18} />
      )}
    </button>
  );
};

export const WishlistButton = (props: WishlistButtonProps) => (
  <Suspense
    fallback={
      <span
        aria-hidden="true"
        className={cn(buttonClasses, props.className)}
      >
        <HeartIcon size={18} />
      </span>
    }
  >
    <ResolvedWishlistButton {...props} />
  </Suspense>
);

const ResolvedWishlistIndicator = () => {
  const { count } = useWishlist();
  if (!count) return null;

  return (
    <span
      className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent ring-2 ring-[rgba(var(--bg-primary))]"
      data-testid="wishlist-indicator"
    >
      <span className="sr-only">
        {count} saved {count === 1 ? 'item' : 'items'}
      </span>
    </span>
  );
};

/** Dot on the header wishlist icon when something is saved. */
export const WishlistIndicator = () => (
  <Suspense fallback={null}>
    <ResolvedWishlistIndicator />
  </Suspense>
);
