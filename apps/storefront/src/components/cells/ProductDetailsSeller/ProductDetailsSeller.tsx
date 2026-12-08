import { SellerInfo } from '@/components/molecules/SellerInfo/SellerInfo';
import { SellerDTO } from "@mercurjs/types"

export const ProductDetailsSeller = ({ seller }: { seller?: SellerDTO }) => {
  if (!seller) return null

  return (
    <div className="border-b py-2" data-testid="product-details-seller">
      <SellerInfo seller={seller} showArrow showReviews={false} />
    </div>
  )
}
