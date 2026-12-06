'use client';

import { Suspense } from 'react';

import { usePathname } from 'next/navigation';

import { Tooltip } from '@/components/atoms/Tooltip/Tooltip';
import { useCartContext } from '@/components/providers';
import { useCartDrawer } from '@/components/providers/Cart/drawer';
import { CartIcon } from '@/icons';

const FloatingCartButton = () => {
  const { cart } = useCartContext();
  const { openDrawer } = useCartDrawer();
  const pathname = usePathname();

  // The cart page already shows the cart, so the button would only cover its controls.
  if (/\/cart\/?$/.test(pathname)) return null;

  const count = cart?.items?.reduce((total, item) => total + item.quantity, 0) || 0;

  return (
    <div className="fixed bottom-5 right-5 z-30 md:bottom-8 md:right-8 print:hidden">
      <Tooltip
        label="Cart"
        side="left"
      >
        <button
          type="button"
          onClick={openDrawer}
          aria-label={count > 0 ? `Open cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Open cart'}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-action shadow-[0_8px_24px_rgba(0,0,0,0.25)] transition-transform duration-150 hover:scale-105 active:scale-95 motion-reduce:transition-none"
          data-testid="floating-cart-button"
        >
          <CartIcon
            size={24}
            color="rgba(var(--content-action-on-primary))"
          />
          {count > 0 && (
            <span
              className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold leading-none text-accent-on ring-2 ring-[rgba(var(--bg-primary))]"
              data-testid="floating-cart-count"
            >
              {count > 99 ? '99+' : count}
            </span>
          )}
        </button>
      </Tooltip>
    </div>
  );
};

// The cart streams in after the page shell, so nothing is rendered until it resolves.
export const FloatingCart = () => (
  <Suspense fallback={null}>
    <FloatingCartButton />
  </Suspense>
);
