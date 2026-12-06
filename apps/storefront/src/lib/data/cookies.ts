import 'server-only';
import { cookies as nextCookies, headers as nextHeaders } from 'next/headers';

/**
 * The API rate limits per shopper, but every request reaches it from this
 * server. These headers name the shopper's address; the API believes them only
 * alongside the shared secret. The address comes from the hosting proxy, which
 * must overwrite these headers rather than pass on what the browser sent.
 */
export const getShopperHeaders = async (): Promise<Record<string, string>> => {
  const secret = process.env.STOREFRONT_SHARED_SECRET;

  if (!secret) {
    return {};
  }

  const requestHeaders = await nextHeaders();
  const address =
    requestHeaders.get('x-real-ip')?.trim() ||
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim();

  return {
    'x-storefront-secret': secret,
    ...(address ? { 'x-shopper-ip': address } : {}),
  };
};

export const getAuthHeaders = async (): Promise<
  { authorization: string } | {}
> => {
  const cookies = await nextCookies();
  const token = cookies.get('_medusa_jwt')?.value;
  const shopperHeaders = await getShopperHeaders();

  if (!token) {
    return shopperHeaders;
  }

  return { authorization: `Bearer ${token}`, ...shopperHeaders };
};

export const getCacheTag = async (
  tag: string
): Promise<string> => {
  try {
    const cookies = await nextCookies();
    const cacheId = cookies.get('_medusa_cache_id')?.value;

    if (!cacheId) {
      return '';
    }

    return `${tag}-${cacheId}`;
  } catch (error) {
    return '';
  }
};

export const getCacheOptions = async (
  tag: string
): Promise<{ tags: string[] } | {}> => {
  if (typeof window !== 'undefined') {
    return {};
  }

  const cacheTag = await getCacheTag(tag);

  if (!cacheTag) {
    return {};
  }

  return { tags: [`${cacheTag}`] };
};

export const setAuthToken = async (token: string) => {
  const cookies = await nextCookies();
  cookies.set('_medusa_jwt', token, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
};

export const removeAuthToken = async () => {
  const cookies = await nextCookies();
  cookies.set('_medusa_jwt', '', {
    maxAge: -1,
  });
};

export const getCartId = async () => {
  const cookies = await nextCookies();
  return cookies.get('_medusa_cart_id')?.value;
};

export const setCartId = async (cartId: string) => {
  const cookies = await nextCookies();
  cookies.set('_medusa_cart_id', cartId, {
    maxAge: 60 * 60 * 24 * 7,
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  });
};

export const removeCartId = async () => {
  const cookies = await nextCookies();
  cookies.set('_medusa_cart_id', '', {
    maxAge: -1,
  });
};
