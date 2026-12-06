import { ProductDetailsFooter } from '@/components/cells/ProductDetailsFooter/ProductDetailsFooter';
import { ProductDetailsHeader } from '@/components/cells/ProductDetailsHeader/ProductDetailsHeader';
import { ProductDetailsSeller } from '@/components/cells/ProductDetailsSeller/ProductDetailsSeller';
import { ProductDetailsShipping } from '@/components/cells/ProductDetailsShipping/ProductDetailsShipping';
import { ProductPageDetails } from '@/components/cells/ProductPageDetails/ProductPageDetails';

import type { ProductRating } from "@/lib/data/ratings"
import {
  getBuyboxWinner,
  rankOffers,
  StoreOffer,
} from "@/lib/helpers/buybox"
import { HttpTypes } from "@medusajs/types"

export const ProductDetails = ({
  product,
  locale,
  offers = [],
  user,
  rating,
}: {
  product: HttpTypes.StoreProduct
  locale: string
  offers?: StoreOffer[]
  user: HttpTypes.StoreCustomer | null
  rating?: ProductRating
}) => {
  // Master products have no seller; the seller shown comes from the buybox
  // winning offer.
  const seller = getBuyboxWinner(rankOffers(offers))?.seller

  return (
    <div>
      <ProductDetailsHeader
        product={product}
        locale={locale}
        user={user}
        offers={offers}
        seller={seller}
        rating={rating}
      />
      <div className="mt-8 border-t">
        <ProductPageDetails details={product?.description || ""} />
        <ProductDetailsShipping />
        <ProductDetailsSeller seller={seller} />
      </div>
      <ProductDetailsFooter
        tags={product?.tags || []}
        posted={product?.created_at}
      />
    </div>
  )
}
