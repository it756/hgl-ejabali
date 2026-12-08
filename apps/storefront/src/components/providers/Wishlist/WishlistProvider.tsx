'use client';

import { createContext, PropsWithChildren, use, useContext, useState } from 'react';

import { addToWishlist, removeFromWishlist } from '@/lib/data/wishlist';
import { toast } from '@/lib/helpers/toast';

interface WishlistContextValue {
  /** `undefined` until the first change: read the streamed seed, which a revalidated layout replaces. */
  ids: string[] | undefined;
  pendingIds: string[];
  toggle: (seededIds: string[], productId: string) => Promise<void>;
  wishlistPromise: Promise<string[] | null>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({
  children,
  wishlistPromise
}: PropsWithChildren<{ wishlistPromise: Promise<string[] | null> }>) {
  const [seed, setSeed] = useState(wishlistPromise);
  const [ids, setIds] = useState<string[] | undefined>(undefined);
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  if (seed !== wishlistPromise) {
    setSeed(wishlistPromise);
    setIds(undefined);
  }

  const toggle: WishlistContextValue['toggle'] = async (seededIds, productId) => {
    if (pendingIds.includes(productId)) return;

    const current = ids ?? seededIds;
    const wasSaved = current.includes(productId);
    const without = (list: string[]) => list.filter((id) => id !== productId);

    // Optimistic: the heart changes at once and is put back if the request fails.
    setIds(wasSaved ? without(current) : [...current, productId]);
    setPendingIds((pending) => [...pending, productId]);

    try {
      await (wasSaved ? removeFromWishlist(productId) : addToWishlist(productId));
    } catch {
      setIds((latest) => {
        const base = latest ?? current;
        return wasSaved ? [...without(base), productId] : without(base);
      });
      toast.error({
        title: wasSaved ? 'Could not remove from wishlist' : 'Could not save to wishlist',
        description: 'Please try again.'
      });
    } finally {
      setPendingIds((pending) => pending.filter((id) => id !== productId));
    }
  };

  return (
    <WishlistContext.Provider value={{ ids, pendingIds, toggle, wishlistPromise: seed }}>
      {children}
    </WishlistContext.Provider>
  );
}

// Suspends until the streamed wishlist resolves, so callers belong under a Suspense boundary.
export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }

  const seededIds = use(context.wishlistPromise);
  const ids = context.ids ?? seededIds ?? [];

  return {
    count: ids.length,
    has: (productId: string) => ids.includes(productId),
    isPending: (productId: string) => context.pendingIds.includes(productId),
    /** The wishlist lives on the customer's account, so signed-out shoppers have none. */
    isSignedIn: seededIds !== null,
    toggle: (productId: string) => context.toggle(seededIds ?? [], productId)
  };
}
