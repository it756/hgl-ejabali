import { SellerAvatar } from '@/components/cells/SellerAvatar/SellerAvatar';
import { SellerDTO } from "@mercurjs/types"
import { Chat } from "../Chat/Chat"
import { HttpTypes } from "@medusajs/types"

export const SellerHeading = ({
  seller,
  user,
}: {
  seller: SellerDTO
  user: HttpTypes.StoreCustomer | null
}) => {
  const isPremium = Boolean((seller as SellerDTO & { is_premium?: boolean }).is_premium)

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
            <SellerAvatar photo={seller.logo ?? ""} size={72} alt="" />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="heading-lg text-primary" data-testid="seller-name">{seller.name}</h1>
            {isPremium && <span className="label-caps text-secondary">Premium seller</span>}
          </div>
        </div>
        {user && (
          <Chat
            user={user}
            seller={seller}
            buttonClassNames="h-10"
            variant="filled"
            buttonSize="small"
          />
        )}
      </div>
      {seller.description && (
        <p
          dangerouslySetInnerHTML={{
            __html: seller.description,
          }}
          className="text-md mt-4 max-w-2xl text-secondary"
        />
      )}
    </div>
  )
}