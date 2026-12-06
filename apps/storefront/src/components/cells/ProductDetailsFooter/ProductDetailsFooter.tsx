import { ProductPostedDate } from '@/components/molecules/ProductPostedDate/ProductPostedDate';
import { ProductReportButton } from '@/components/molecules/ProductReportButton/ProductReportButton';
import { ProductTags } from '@/components/molecules/ProductTags/ProductTags';
import { HttpTypes } from '@medusajs/types';

export const ProductDetailsFooter = ({
  tags = [],
  posted,
}: {
  tags?: HttpTypes.StoreProductTag[];
  posted: HttpTypes.StoreProduct['created_at'];
}) => {
  return (
    <div className='pt-5' data-testid="product-details-footer">
      <ProductTags tags={tags} />
      <div className='mt-4 flex items-center justify-between'>
        <ProductPostedDate posted={posted} />
        <ProductReportButton />
      </div>
    </div>
  );
};
