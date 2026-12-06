'use server';

import { HttpTypes } from '@medusajs/types';

import { sdk } from '../client';
import { getAuthHeaders } from './cookies';
import { PRODUCT_LIST_FIELDS } from './products';
import { getRegion } from './regions';

// Backed by the Mercur `wishlist` block: every route needs a signed-in customer.
const WISHLIST_PAGE_SIZE = 200;

type WishlistResponse = { products: HttpTypes.StoreProduct[]; count: number };

const fetchWishlist = async (
  headers: object,
  query: Record<string, unknown>
): Promise<HttpTypes.StoreProduct[]> => {
  const { products } = await (sdk.store.wishlist.query({
    limit: WISHLIST_PAGE_SIZE,
    ...query,
    fetchOptions: { headers, cache: 'no-store' }
  } as never) as unknown as Promise<WishlistResponse>);

  return products ?? [];
};

/** Ids of the saved products, or `null` when no customer is signed in. */
export async function retrieveWishlistProductIds(): Promise<string[] | null> {
  const headers = await getAuthHeaders();
  if (!('authorization' in headers)) return null;

  return fetchWishlist(headers, { fields: 'id' })
    .then((products) => products.map(({ id }) => id))
    .catch((error) => {
      console.error('Failed to retrieve wishlist', error);
      // An expired session reads as signed out, so the heart sends the shopper to log in again.
      return null;
    });
}

/** Saved products with the fields product cards need, or `null` when signed out. */
export async function listWishlistProducts(
  countryCode: string
): Promise<HttpTypes.StoreProduct[] | null> {
  const headers = await getAuthHeaders();
  if (!('authorization' in headers)) return null;

  const region = await getRegion(countryCode);

  return fetchWishlist(headers, {
    fields: PRODUCT_LIST_FIELDS,
    ...(region ? { region_id: region.id } : {})
  }).catch((error) => {
    console.error('Failed to list wishlist products', error);
    return null;
  });
}

export async function addToWishlist(productId: string): Promise<void> {
  const headers = await getAuthHeaders();
  if (!('authorization' in headers)) throw new Error('Sign in to save products');

  await sdk.store.wishlist.mutate({
    reference: 'product',
    reference_id: productId,
    fetchOptions: { headers }
  } as never);
}

export async function removeFromWishlist(productId: string): Promise<void> {
  const headers = await getAuthHeaders();
  if (!('authorization' in headers)) throw new Error('Sign in to manage your wishlist');

  await sdk.store.wishlist.product.$referenceId.delete({
    $referenceId: productId,
    fetchOptions: { headers }
  } as never);
}
