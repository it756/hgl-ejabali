import { cacheLife, cacheTag } from 'next/cache';

import { sdk } from '../client';
import { CACHE_TAGS, cacheFailedRead } from './cache-tags';
import { getRegion } from './regions';

export type WinningOffer = {
  id: string;
  variant_id: string;
  seller_id: string;
  seller: { name: string; handle: string; is_premium: boolean } | null;
  inventory_quantity: number;
  in_stock: boolean;
  /** `null` when the offer has no price in the shopper's region. */
  calculated_price: {
    calculated_amount: number | null;
    original_amount: number | null;
    currency_code: string | null;
    calculated_amount_without_tax?: number | null;
  } | null;
};

export type ProductWinner = {
  product_id: string;
  variant_count: number;
  /** True when another offer of the product costs more than the winner. */
  has_higher_price: boolean;
  /** `null` when no visible seller offers the product. */
  winner: WinningOffer | null;
};

// The route accepts this many product ids per request.
const WINNERS_PAGE_SIZE = 100;

/**
 * The offer each product's card shows, keyed by product id, from the custom
 * `GET /store/product-winners` route. The API applies the buybox rule: in
 * stock first, then cheapest, then premium seller, then oldest.
 */
export const listProductWinners = async ({
  productIds,
  countryCode,
  sellerId
}: {
  productIds: string[];
  countryCode: string;
  /** Only this seller's offers compete, for a seller's own page. */
  sellerId?: string;
}): Promise<Record<string, ProductWinner>> => {
  'use cache';
  // Offer price and stock change with every order, which sends no webhook.
  cacheLife('minutes');
  cacheTag(CACHE_TAGS.offers);

  if (!productIds.length) return {};

  const region = await getRegion(countryCode);
  const winners: Record<string, ProductWinner> = {};

  for (let start = 0; start < productIds.length; start += WINNERS_PAGE_SIZE) {
    const result = await (
      sdk.store.productWinners.query({
        product_id: productIds.slice(start, start + WINNERS_PAGE_SIZE),
        region_id: region?.id,
        country_code: countryCode,
        seller_id: sellerId,
        fetchOptions: { cache: 'no-store' }
      } as never) as unknown as Promise<{ product_winners: ProductWinner[] }>
    ).catch(() => null);

    if (!result) {
      cacheFailedRead();
      break;
    }

    for (const entry of result.product_winners) {
      winners[entry.product_id] = entry;
    }
  }

  return winners;
};
