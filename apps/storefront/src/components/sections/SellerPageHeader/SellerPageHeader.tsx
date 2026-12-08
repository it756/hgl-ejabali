import { SellerFooter } from '@/components/organisms/SellerFooter/SellerFooter';
import { SellerHeading } from '@/components/organisms/SellerHeading/SellerHeading';
import { HttpTypes } from "@medusajs/types"
import { SellerDTO } from "@mercurjs/types"

export const SellerPageHeader = ({
  seller,
  user,
}: {
  seller: SellerDTO
  user: HttpTypes.StoreCustomer | null
}) => {
  return (
    <header className="border-b pb-4" data-testid="seller-page-header">
      <SellerHeading seller={seller} user={user} />
      <SellerFooter seller={seller} />
    </header>
  )
}