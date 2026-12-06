import { HttpTypes } from "@medusajs/types"

import { ProductGrid } from "@/components/organisms/ProductGrid/ProductGrid"

interface Props {
  products: HttpTypes.StoreProduct[]
  locale: string
}

const ProductListingProductsView = ({ products, locale }: Props) => (
  <ProductGrid
    products={products}
    locale={locale}
    columns="narrow"
    priorityCount={3}
    data-testid="product-listing-grid"
  />
)

export default ProductListingProductsView
